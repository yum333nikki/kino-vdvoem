// Запоминаем адреса видеопотоков (m3u8 / mp4 / webm), которые запрашивает каждая вкладка.
const RE = /\.(m3u8|mp4|webm|mov)(\?|#|$)/i;
const key = tabId => 'tab' + tabId;

chrome.webRequest.onBeforeRequest.addListener(async d => {
  if (d.tabId < 0 || !RE.test(d.url)) return;
  const k = key(d.tabId);
  const got = (await chrome.storage.session.get(k))[k] || [];
  if (got.includes(d.url)) return;
  got.push(d.url);
  await chrome.storage.session.set({ [k]: got.slice(-30) });
  chrome.action.setBadgeText({ tabId: d.tabId, text: String(Math.min(got.length, 30)) });
  chrome.action.setBadgeBackgroundColor({ tabId: d.tabId, color: '#ff5a5f' });
}, { urls: ['<all_urls>'] });

// Новая страница во вкладке — старые находки сбрасываем.
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.url) { chrome.storage.session.remove(key(tabId)); chrome.action.setBadgeText({ tabId, text: '' }); }
});
chrome.tabs.onRemoved.addListener(tabId => chrome.storage.session.remove(key(tabId)));
