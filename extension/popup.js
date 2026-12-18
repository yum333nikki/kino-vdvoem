const SITE = 'https://yum333nikki.github.io/kino-vdvoem/';
const info = document.getElementById('info'), list = document.getElementById('list');

const fmt = s => {
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

// Скачиваем плейлист и узнаём: главный ли он (со списком качеств) и сколько длится видео.
async function probe(url, depth = 0) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const t = await r.text();
    if (!t.trimStart().startsWith('#EXTM3U')) return null;
    if (t.includes('#EXT-X-STREAM-INF')) {
      const lines = t.split('\n').map(s => s.trim());
      const i = lines.findIndex(l => l.startsWith('#EXT-X-STREAM-INF'));
      const variant = lines.slice(i + 1).find(l => l && !l.startsWith('#'));
      const sub = variant && depth < 1 ? await probe(new URL(variant, url).href, depth + 1) : null;
      return { master: true, dur: sub ? sub.dur : null };
    }
    const dur = [...t.matchAll(/#EXTINF:([\d.]+)/g)].reduce((a, m) => a + Number(m[1]), 0);
    return { master: false, dur };
  } catch { return null; }
}

// Запросы со страницы «Кино вдвоём» выдаём за запросы родного плеера и разрешаем ей читать ответ.
async function allowPlayback(initiator) {
  const requestHeaders = initiator ? [
    { header: 'Referer', operation: 'set', value: initiator + '/' },
    { header: 'Origin', operation: 'set', value: initiator },
  ] : undefined;
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [1],
    addRules: [{
      id: 1, priority: 1,
      action: {
        type: 'modifyHeaders',
        ...(requestHeaders ? { requestHeaders } : {}),
        responseHeaders: [{ header: 'Access-Control-Allow-Origin', operation: 'set', value: '*' }],
      },
      condition: { initiatorDomains: [new URL(SITE).hostname], resourceTypes: ['xmlhttprequest', 'media', 'other'] },
    }],
  });
}

function button(url, title, primary, initiator) {
  const b = document.createElement('button');
  const head = document.createElement('b'); head.textContent = title;
  const sub = document.createElement('span'); sub.textContent = url;
  b.append(head, sub);
  if (primary) b.style.borderColor = '#ff5a5f';
  b.onclick = async () => {
    try { await allowPlayback(initiator); } catch (e) { console.warn(e); }
    chrome.tabs.create({ url: SITE + '?u=' + encodeURIComponent(url) });
  };
  return b;
}

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const k = 'tab' + tab.id;
  const items = ((await chrome.storage.session.get(k))[k] || []).map(x => typeof x === 'string' ? { u: x, i: '' } : x);
  const init = Object.fromEntries(items.map(x => [x.u, x.i]));
  const urls = items.map(x => x.u);
  if (!urls.length) {
    info.textContent = 'Видео пока не найдено. Запусти плеер на странице (нажми play) и открой это окошко снова.';
    return;
  }
  info.textContent = 'Проверяю потоки…';

  const m3u8 = urls.filter(u => /\.m3u8/i.test(u));
  const files = urls.filter(u => !/\.m3u8/i.test(u));
  const probed = await Promise.all(m3u8.map(async u => ({ u, p: await probe(u) })));

  // Настоящее видео — дольше 3 минут; реклама и заглушки короче. Берём самое свежее: его и играет плеер.
  const long = probed.filter(x => x.p && (x.p.dur === null || x.p.dur > 180));
  const best = [...long].reverse().find(x => x.p.master) || long[long.length - 1];

  const showAll = () => {
    for (const x of [...probed].reverse()) {
      if (best && x.u === best.u) continue;
      const tag = !x.p ? 'M3U8 · не открылся' : `M3U8 · ${x.p.master ? 'все качества' : 'одно качество'}${x.p.dur ? ' · ' + fmt(x.p.dur) : ''}`;
      list.appendChild(button(x.u, tag, false, init[x.u]));
    }
    for (const u of [...files].reverse()) list.appendChild(button(u, 'Файл ' + ((u.match(/\.(mp4|webm|mov)/i) || [])[1] || '').toUpperCase(), false, init[u]));
  };

  if (best) {
    info.textContent = best.p.dur
      ? `Сейчас играет видео длиной ${fmt(best.p.dur)}. Сверь с плеером и жми:`
      : 'Нашёл текущее видео:';
    list.appendChild(button(best.u, '▶ Смотреть вдвоём' + (best.p.dur ? ' · ' + fmt(best.p.dur) : ''), true, init[best.u]));
    const rest = urls.length - 1;
    if (rest > 0) {
      const more = document.createElement('a');
      more.textContent = `Не то? Показать остальные (${rest})`;
      more.href = '#';
      more.style.cssText = 'color:#8b8b99;font-size:12px';
      more.onclick = e => { e.preventDefault(); more.remove(); showAll(); };
      list.appendChild(more);
    }
  } else {
    info.textContent = 'Не смог определить текущее видео сам. Все находки, свежие сверху:';
    showAll();
  }
})();
