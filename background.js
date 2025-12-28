chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "detectImages",
    title: "List images here",
    contexts: ["all"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "detectImages") {
    chrome.tabs.sendMessage(tab.id, { action: "findImages" });
  }
});
