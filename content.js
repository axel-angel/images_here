let $clickedElement = null;

document.addEventListener('contextmenu', (e) => {
  $clickedElement = e.target;
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "findImages" && $clickedElement) {
    const belows = new Set();
    for (const $el of traverseDown($clickedElement)) {
      for (const i of elementImages($el)) {
        if (i in belows) continue;
        belows.add(i);
      }
    }
    const others = new Set();
    for (const $el of traverseUp($clickedElement.parentElement, $clickedElement)) {
      for (const i of elementImages($el)) {
        if (i in belows || i in others) continue;
        others.add(i);
      }
    }
    if (belows.size > 0 || others.size > 0)
      createImagePopup({belows, others}); // all together
  }
});

function* traverseDown($el) {
  yield $el;
  for (const $child of $el.children) {
    yield* traverseDown($child);
  }
}

function* traverseUp($el, $excludeChild) {
  if (!$el) return;
  yield $el;

  for (const $child of $el.children) {
    if ($child !== $excludeChild) {
      yield* traverseDown($child);
    }
  }

  yield* traverseUp($el.parentElement, $el);
}

function* elementImages($el) {
  // 1. Regular <img> tags
  if ($el.tagName.toLowerCase() == 'img') {
    if ($el.src)
      yield $el.src;
    if ($el.dataset.src)
      yield $el.dataset.src; // lazy loading
  }

  // 2. CSS background images
  const bgImage = window.getComputedStyle($el).backgroundImage;
  if (bgImage && bgImage !== 'none') {
    for (const [_, url] of bgImage.matchAll(/url\(['"]?([^'"]+)['"]?\)/g)) {
      yield url;
    };
  }

  // 3. SVG images and picture elements
  if (['svg image', 'picture source', 'picture img'].some(s => $el.matches(s))) {
    if ($el.href?.baseVal)
      yield $el.href.baseVal; // SVG
    if ($el.srcset) // TODO: should take biggest one
      yield $el.srcset.split(',')[0].trim().split(' ')[0]; // srcset
  }
}

function createImagePopup(urlsMap) {
  // Remove existing popup if any
  const existing = document.getElementById('image-detector-popup');
  if (existing) existing.remove();

  // Create popup container
  const popup = document.createElement('div');
  popup.id = 'image-detector-popup';
  popup.innerHTML = `
    <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
                color: white; background: black; border: 2px solid #ccc; border-radius: 8px;
                max-width: 90%; width: 1024px; height: 90%; z-index: 10000;
                box-shadow: 0 4px 20px rgba(0,0,0,0.3); display: flex; flex-direction: column;">
      <div style="display: flex; justify-content: flex-end; align-items: center;
                  padding: 20px 20px 15px 20px; border-bottom: 1px solid #eee; flex-shrink: 0;">
        <button id="close-popup" style="background: #ff4444; color: white; border: none;
                border-radius: 4px; padding: 10px 20px;">✕</button>
      </div>
      <div style="overflow-y: auto;">
        ${Object.entries(urlsMap).map(([name, urls]) => `
          <div style="display: flex; justify-content: space-between; align-items: center;
                      padding: 20px 20px 15px 20px; flex-shrink: 0;">
            <h3 style="margin: 0;">Found ${urls.size} images ${name}</h3>
          </div>
          <div id="image-list" style="padding: 0 20px 20px 20px; flex: 1;">
            ${[...urls].map((url, index) => `
              <div style="margin-bottom: 15px; padding: 8px; text-align: center;">
                <a href="${url}" target="_blank">
                  <img src="${url}" style="max-width: 80%; max-height: 100%; border-radius: 5px; display: block; margin: 0 auto;">
                </a>
              </div>
            `).join('')}
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.body.appendChild(popup);

  // Close button functionality
  document.getElementById('close-popup').addEventListener('click', () => {
    popup.remove();
  });

  function handleClickOutside(e) {
    if (!popup.contains(e.target)) {
      e.stopPropagation();
      popup.remove();
      document.removeEventListener('click', handleClickOutside);
    }
  }
  document.addEventListener('click', handleClickOutside);

  // close on Escape
  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      popup.remove();
      document.removeEventListener('keydown', onKeyDown);
    }
  };
  document.addEventListener('keydown', onKeyDown);

}
