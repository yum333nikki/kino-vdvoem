const SITE = 'https://yum333nikki.github.io/kino-vdvoem/';

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const k = 'tab' + tab.id;
  const urls = (await chrome.storage.session.get(k))[k] || [];
  const info = document.getElementById('info'), list = document.getElementById('list');
  if (!urls.length) {
    info.textContent = 'Видео пока не найдено. Запусти плеер на странице (нажми play) и открой это окошко снова.';
    return;
  }
  info.textContent = 'Найдено. Обычно нужен первый m3u8 — жми, откроется «Кино вдвоём»:';
  // m3u8 вперёд: первый запрошенный — как правило, главный плейлист со всеми качествами
  const sorted = [...urls.filter(u => /\.m3u8/i.test(u)), ...urls.filter(u => !/\.m3u8/i.test(u))];
  for (const u of sorted) {
    const b = document.createElement('button');
    const type = (u.match(/\.(m3u8|mp4|webm|mov)/i) || [])[1] || 'video';
    const title = document.createElement('b'); title.textContent = type.toUpperCase();
    const sub = document.createElement('span'); sub.textContent = u;
    b.append(title, sub);
    b.onclick = () => chrome.tabs.create({ url: SITE + '?u=' + encodeURIComponent(u) });
    list.appendChild(b);
  }
})();
