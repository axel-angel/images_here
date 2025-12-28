let clickedElement = null;

document.addEventListener('contextmenu', (e) => {
  clickedElement = e.target;
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "findImages" && clickedElement) {
    let $el = clickedElement;
    while ($el) {
      const imageUrls = findImages($el);
      if (imageUrls.length > 0) {
        createImagePopup(imageUrls);
        return; // done
      }
      $el = $el.parentElement;
    }
  }
});

function findImages($el) {
  const imageUrls = new Set(); // Use Set to avoid duplicates

  // 1. Regular <img> tags
  const $imgs = $el.querySelectorAll('img');
  $imgs.forEach(img => {
    if (img.src) imageUrls.add(img.src);
    if (img.dataset.src) imageUrls.add(img.dataset.src); // lazy loading
  });

  // 2. CSS background images
  const allElements = $el.querySelectorAll('*');
  [... allElements, $el].forEach(el => {
    const style = window.getComputedStyle(el);
    const bgImage = style.backgroundImage;
    if (bgImage && bgImage !== 'none') {
      [...bgImage.matchAll(/url\(['"]?([^'"]+)['"]?\)/g)].forEach(([_, url]) => {
        imageUrls.add(url);
      });
    }
  });

  // 3. SVG images and picture elements
  $el.querySelectorAll('svg image, picture source, picture img').forEach(el => {
    if (el.href?.baseVal) imageUrls.add(el.href.baseVal); // SVG
    if (el.srcset) imageUrls.add(el.srcset.split(',')[0].trim().split(' ')[0]); // srcset
  });

  return Array.from(imageUrls);
}

function createImagePopup(imageUrls) {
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
      <div style="display: flex; justify-content: space-between; align-items: center; 
                  padding: 20px 20px 15px 20px; border-bottom: 1px solid #eee; flex-shrink: 0;">
        <h3 style="margin: 0;">Found ${imageUrls.length} Images</h3>
        <button id="close-popup" style="background: #ff4444; color: white; border: none; 
                border-radius: 4px; padding: 5px 10px; cursor: pointer;">✕</button>
      </div>
      <div id="image-list" style="overflow-y: auto; padding: 0 20px 20px 20px; flex: 1;">
        ${imageUrls.map((url, index) => `
          <div style="margin-bottom: 15px; padding: 8px; text-align: center;">
            <a href="${url}" target="_blank">
              <img src="${url}" style="max-width: 80%; max-height: 100%; border-radius: 4p; xcursor: pointer; display: block; margin: 0 auto;">
            </a>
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
}
