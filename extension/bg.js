// Запоминаем адреса видеопотоков (m3u8 / mp4 / webm), которые запрашивает каждая вкладка,
// и с какого сайта-плеера шёл запрос (нужно, чтобы видеосервер потом отдал поток нашей странице).
const RE = /\.(m3u8|mp4|webm|mov)(\?|#|$)/i;
const SITE_HOST = 'yum333nikki.github.io';
const key = tabId => 'tab' + tabId;

chrome.webRequest.onBeforeRequest.addListener(async d => {
  if (d.tabId < 0 || !RE.test(d.url)) return;
  if (d.initiator && d.initiator.includes(SITE_HOST)) return;   // запросы самой «Кино вдвоём» не считаем
  const k = key(d.tabId);
  const got = (await chrome.storage.session.get(k))[k] || [];
  if (got.some(x => x.u === d.url)) return;
  got.push({ u: d.url, i: d.initiator || '' });
  await chrome.storage.session.set({ [k]: got.slice(-30) });
  chrome.action.setBadgeText({ tabId: d.tabId, text: String(Math.min(got.length, 30)) });
  chrome.action.setBadgeBackgroundColor({ tabId: d.tabId, color: '#ff5a5f' });
}, { urls: ['<all_urls>'] });

// Новая страница во вкладке — старые находки сбрасываем.
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.url) { chrome.storage.session.remove(key(tabId)); chrome.action.setBadgeText({ tabId, text: '' }); }
});
chrome.tabs.onRemoved.addListener(tabId => chrome.storage.session.remove(key(tabId)));
