// 정오의 오케스트라 — 오프라인 저장 & 자동 캐시 Service Worker (2026-12-22 나래)
// iOS Safari <audio>의 Range(206 Partial Content) 요청을 캐시에서 직접 응답해
// 오프라인·셀룰러 재재생 시 데이터 0 MB로 즉시 재생·탐색이 동작한다.

const SHELL_CACHE = 'orch-shell-v1';
const SAVED_CACHE = 'orch-saved-v1';
const AUTO_CACHE = 'orch-auto-v1';
const PLAY_CACHE = 'orch-play-v1'; // 지금 재생이 네트워크로 시작했는지 적어 두는 곳(워커가 쉬었다 깨도 남게)
const KEEP = new Set([SHELL_CACHE, SAVED_CACHE, AUTO_CACHE, PLAY_CACHE]);

const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-180.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(SHELL_CACHE)
      .then((c) => c.addAll(SHELL_URLS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 캐시된 오디오 응답을 HTTP Range(206 Partial Content)로 정확히 잘라 반환
async function serveAudioWithRange(req, cachedRes) {
  const range = req.headers.get('range');
  if (!range) return cachedRes;

  const body = await cachedRes.blob(), total = body.size; // 통째로 펼치지 않고 필요한 만큼만 떼어 준다
  const m = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!m || (!m[1] && !m[2])) return new Response(body, { headers: cachedRes.headers });

  const start = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
  if (start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }
  const slice = body.slice(start, end + 1);
  return new Response(slice, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cachedRes.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(slice.size),
      'X-Orchestra-Cache': 'HIT',
    },
  });
}

// 한 화면에서 네트워크로 틀기 시작한 음원은 끝까지 네트워크로 잇는다.
// 재생 도중 자동 저장이 끝났다고 저장본으로 바꿔 주면 크롬 계열이 다른 파일로 보고 재생을 멈춘다(PIPELINE_ERROR_READ).
const netPlay = new Set();
const playMark = (id) => new Request(`${self.location.origin}/__play/${encodeURIComponent(id)}`);
async function startedOnNet(id) {
  if (netPlay.has(id)) return true;
  const hit = await (await caches.open(PLAY_CACHE)).match(playMark(id));
  if (hit) netPlay.add(id);
  return Boolean(hit);
}
async function markNet(id) {
  if (netPlay.has(id)) return;
  netPlay.add(id);
  const c = await caches.open(PLAY_CACHE);
  await c.put(playMark(id), new Response('net'));
  // 닫힌 화면의 표시는 치운다
  for (const k of await c.keys()) {
    const cid = decodeURIComponent(k.url.split('/__play/')[1] || '').split('|')[0];
    if (cid && !(await self.clients.get(cid))) await c.delete(k);
  }
}

// 연결이 느리면(끊긴 것이 아니라) 앱을 여는 데 끝없이 기다리지 않는다. 이 시간이 지나면 저장해 둔 같은 버전의 파일을 쓴다
const PATIENCE = 3500;
const later = (ms) => new Promise((r) => { setTimeout(r, ms, null); });

// 저장본을 먼저 보여 주고, 뒤에서 새 파일이 있는지 확인해 바꿔 둔다(다음에 열 때 새것)
async function refreshShell(shell, key) {
  try {
    const net = await fetch(new Request(key.url, { cache: 'no-cache' }));
    if (net.ok) await shell.put(key, net);
  } catch (_) { /* 오프라인 */ }
}

// 앱의 파일은 주소 끝의 ?v= 가 오르면 이름이 모두 바뀐다. 내용까지 바뀐 것은 몇 개뿐이므로, 들고 있던 것의 표식(ETag)을 보여 주고 서버가 '그대로'(304)라고 하면 그것을 쓴다(2026-12-27)
// 줄여 보낸 것은 표식 끝에 방식(-br, -gzip)이 붙는다. 이 브라우저가 받는 방식은 늘 같고, 다르면 서버가 새로 보내므로 틀린 것을 쓰는 일은 없다
async function askShell(shell, req, url, baseKey) {
  if (req.mode === 'navigate' || !url.search) return fetch(req);
  const had = (await shell.match(req)) || (await shell.match(baseKey)), tag = had && had.headers.get('ETag'); if (!tag) return fetch(req);
  const net = await fetch(new Request(req.url, { headers: { 'If-None-Match': tag }, credentials: 'same-origin' })); return net.status === 304 ? had : net;
}

async function matchAudioCaches(urlKey) {
  const saved = await caches.open(SAVED_CACHE);
  const hit1 = await saved.match(urlKey, { ignoreSearch: true });
  if (hit1) return hit1;
  const auto = await caches.open(AUTO_CACHE);
  const hit2 = await auto.match(urlKey, { ignoreSearch: true });
  return hit2 || null;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.get('x-fresh')) return; // 저장·새것 확인은 서버와 직접

  const p = url.pathname;
  if (p.startsWith('/api/export/')) return; // 내보내는 곡 파일은 브라우저가 바로 내려받는다. 여기 담지 않는다

  // 1. 오디오 파일(/api/audio/*): 저장 캐시 → 자동 캐시 우선(Range 206 지원), 없으면 네트워크
  if (p.startsWith('/api/audio/')) {
    e.respondWith((async () => {
      const key = new Request(url.origin + p);
      if (url.searchParams.has('local')) { // 화면이 '저장본으로 틀라'고 했다. 인터넷으로 틀기 시작한 곡이었어도 저장본에서만 꺼낸다
        const own = await matchAudioCaches(key);
        return own ? serveAudioWithRange(req, own) : fetch(req);
      }
      const id = `${e.clientId || ''}|${p}`;
      if (await startedOnNet(id)) {
        try { return await fetch(req); } catch (_) { /* 연결이 끊기면 아래에서 저장본으로 */ }
      }
      const cached = await matchAudioCaches(key);
      if (cached) return serveAudioWithRange(req, cached);
      await markNet(id).catch(() => {});
      return fetch(req);
    })());
    return;
  }

  // 2. MIDI 악보(/api/scores/<file>) & 표지(/covers/*) & 악기 사진(/instruments/*) & 무대 글꼴(/fonts/*): 캐시 우선 → 네트워크 후 셸 캐시
  if ((p.startsWith('/api/scores/') && p.length > '/api/scores/'.length) || p.startsWith('/covers/') || p.startsWith('/instruments/') || p.startsWith('/fonts/')) {
    e.respondWith((async () => {
      const key = new Request(url.origin + p);
      const hit = await matchAudioCaches(key);
      if (hit) return hit;
      const shell = await caches.open(SHELL_CACHE);
      const sHit = await shell.match(key);
      if (sHit) { e.waitUntil(refreshShell(shell, key)); return sHit; }
      const net = await fetch(req).catch(() => null);
      if (!net) return new Response(null, { status: 504 }); // 인터넷이 없고 저장본도 없다
      if (net.ok) shell.put(key, net.clone()).catch(() => {});
      return net;
    })());
    return;
  }

  // 3. 동적 목록·메모(/api/scores, /api/store, /api/kept): 네트워크 우선(최신 동기화), 오프라인일 때 마지막 캐시 반환
  if (p === '/api/scores' || p === '/api/store' || p === '/api/kept') {
    e.respondWith((async () => {
      const shell = await caches.open(SHELL_CACHE);
      const key = new Request(url.origin + p);
      try {
        const net = await fetch(req);
        if (net.ok) shell.put(key, net.clone()).catch(() => {});
        return net;
      } catch (_) {
        const hit = await shell.match(key);
        if (hit) return hit;
        return new Response(JSON.stringify({ ok: false, offline: true }), {
          status: 503,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
    })());
    return;
  }

  // 해설과 이야기(/texts/*): 주소 끝의 r 이 내용의 지문이라, 같은 주소를 들고 있으면 묻지 않고 쓴다. 없으면 받고, 인터넷이 없으면 앞의 것이라도 보여 준다
  if (p.startsWith('/texts/')) {
    e.respondWith((async () => {
      const shell = await caches.open(SHELL_CACHE), baseKey = new Request(url.origin + p), own = await shell.match(req); if (own) return own;
      try {
        const net = await fetch(req);
        if (net.ok) { const a = net.clone(), b = net.clone(); e.waitUntil((async () => { for (const k of await shell.keys(baseKey, { ignoreSearch: true })) await shell.delete(k); await shell.put(baseKey, a); await shell.put(req, b); })().catch(() => {})); }
        return net;
      } catch (_) { return (await shell.match(baseKey)) || Response.error(); }
    })());
    return;
  }

  // 4. 앱 셸(탐색 요청, /, *.js, *.css, /library-data.json): 네트워크 우선 → 실패 시 캐시
  if (req.mode === 'navigate' || p === '/' || p === '/index.html' || p.endsWith('.js') || p.endsWith('.css') || p.endsWith('.json') || p.endsWith('.png')) {
    if (p === '/sw.js') return;
    e.respondWith((async () => {
      const shell = await caches.open(SHELL_CACHE);
      const baseKey = new Request(url.origin + (p === '/' ? '/' : p));
      try {
        const going = askShell(shell, req, url, baseKey); going.catch(() => {});
        let net = await Promise.race([going, later(PATIENCE)]);
        if (!net) { const same = await shell.match(req.mode === 'navigate' ? baseKey : req); if (same) return same; net = await going; }
        if (net.ok) {
          shell.put(baseKey, net.clone()).catch(() => {});
          if (url.search) shell.put(req, net.clone()).catch(() => {});
        }
        return net;
      } catch (_) {
        return (await shell.match(req))
          || (await shell.match(baseKey))
          || (req.mode === 'navigate' ? (await shell.match(new Request(url.origin + '/'))) || (await shell.match(new Request(url.origin + '/index.html'))) : null)
          || Response.error();
      }
    })());
  }
});
