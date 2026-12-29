import { buildSearchUrl } from './url.js';

const MENU_ID = 'ya-existe-buscar';

// Register inside onInstalled so MV3 service-worker wake-ups never duplicate the entry.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: '¿Ya existe? "%s"',
      contexts: ['selection'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== MENU_ID) return;
  const url = buildSearchUrl(info.selectionText);
  if (url) chrome.tabs.create({ url });
});
