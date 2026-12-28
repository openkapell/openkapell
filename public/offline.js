// 정오의 오케스트라 — 기기 오프라인 저장 + 자동 캐시 관리자 (2026-12-22 나래)
// - orch-saved-v1: 사람이 '기기에 저장'으로 직접 담아 둔 곡 (영구 보관)
// - orch-auto-v1: 최근 재생한 곡 자동 보관 (최대 6곡 · 120 MB LRU, 셀룰러 재다운로드 방지)
//   + 악기 하나만 들을 때 받은 음원 (최대 12개 · 80 MB). 저장한 곡의 것이면 그 곡과 함께 영구 보관한다
// 받아 둔 곡은 화면이 주소 끝에 ?local=1 을 붙여 튼다(src). 그러면 서비스 워커가 인터넷을 거치지 않는다
// player.js 다음, app.js 이전에 로드된다.

(function () {
  const SAVED_CACHE = 'orch-saved-v1';
  const AUTO_CACHE = 'orch-auto-v1';
  const META_KEY = 'orchestra-offline-v1';
  const MAX_AUTO_TRACKS = 6;
  const MAX_AUTO_BYTES = 120 * 1024 * 1024;
  const MAX_SOLOS = 12, MAX_SOLO_BYTES = 80 * 1024 * 1024;
  const PIECE = 768 * 1024, SILENCE = 10000; // 큰 파일은 조각으로 받고, 10초 동안 아무것도 안 오면 끊고 다시 잇는다

  const supported = typeof window !== 'undefined' && 'caches' in window;
  let db = loadDb();

  // ----- 작은 소리(96k, 2026-12-24): 처음 듣는 곡을 작게 받아 데이터를 아낀다. 굽는 도구는 tools/small.py -----
  // small.json: 원래 음원 이름 → 크기와 고친 때(서버 ETag 와 같은 값). 지금 음원과 다르면 옛것이므로 쓰지 않는다
  const AUDIO = '/api/audio/', nfc = (s) => s.normalize('NFC'), nameOf = (url) => decodeURIComponent(url.slice(AUDIO.length));
  let small = false, list = null; try { small = localStorage.getItem('orchestra-small') === '1'; } catch (_) {}
  const isSmall = (url) => Boolean(url) && url.startsWith(`${AUDIO}small--`), smallOf = (url) => `${AUDIO}${encodeURIComponent(`small--${nameOf(url).replace(/\.mp3$/i, '.m4a')}`)}`, bigOf = (url) => `${AUDIO}${encodeURIComponent(nameOf(url).replace(/^small--/, '').replace(/\.m4a$/i, '.mp3'))}`;
  let listing = null; const extra = {}; // extra: small.json 에 없는 작은 소리(내 버전). 서버가 녹음에 적어 준다
  const learn = (name, tag) => { extra[nfc(name)] = tag; if (list) list[nfc(name)] = tag; };
  function readySmall() { return listing || (listing = fetch('/small.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((x) => { list = { ...(x.f || {}), ...extra }; }).catch(() => { listing = null; })); }
  // 원래 음원의 주소를 주면 실제로 틀 주소를 돌려준다. 기기에 있는 것이 먼저다: 원래 소리 → 저장한 작은 소리 → 고른 소리
  function pick(url) {
    if (!url || !url.startsWith(AUDIO) || !/\.mp3$/i.test(nameOf(url)) || has(url)) return url;
    const s = smallOf(url); if (has(s) && (small || navigator.onLine === false || Object.values(db.saved).some((v) => v.audio === s))) return s;
    return small && list && list[nfc(nameOf(url))] ? s : url;
  }
  // 작은 소리가 지금 음원에서 구운 것인지 받기 전에 확인한다. 옛것이면 목록에서 빼고 원래 주소를 돌려준다. 2.5초 안에 모르면 그대로 쓴다
  const trust = (url) => (isSmall(url) ? Promise.race([check(url), new Promise((r) => setTimeout(r, 2500, url))]) : Promise.resolve(url));
  async function check(url) {
    const big = bigOf(url), key = nfc(nameOf(big)); if (!list) await readySmall(); if (!list || !list[key]) return list ? big : url; if (window.Trial) return url; // 체험판은 큰 소리와 함께 묶어 옛것이 없다
    let tag = ''; try { tag = await serverTag(big); } catch (_) { return url; }
    if (!tag || tag.includes(list[key])) return url; delete list[key]; return big;
  }
  async function setSmall(on) { small = Boolean(on); try { localStorage.setItem('orchestra-small', small ? '1' : '0'); } catch (_) {} if (small) await readySmall(); return !small || Boolean(list); }
  const busy = new Map(); // key -> { pct, label }
  let batch = null; // { done, total, cancel }

  function loadDb() {
    try {
      const x = JSON.parse(localStorage.getItem(META_KEY));
      if (x && typeof x === 'object') return { saved: x.saved || {}, auto: x.auto || {}, solo: x.solo || {}, heard: x.heard || {} };
    } catch (_) {}
    return { saved: {}, auto: {}, solo: {}, heard: {} };
  }
  function persist() {
    try { localStorage.setItem(META_KEY, JSON.stringify(db)); } catch (_) {}
  }

  function fmtMB(bytes) {
    const b = Math.max(0, Number(bytes) || 0);
    if (!b) return '0 MB';
    if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
    const mb = b / (1024 * 1024);
    return mb >= 100 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
  }

  function trackUrls(key, withSolos = false) {
    const [file, rid] = String(key).split('|');
    const p = typeof pieceOf === 'function' ? pieceOf(file) : null;
    const m = typeof metaOf === 'function' ? metaOf(file) : null;
    const rec = rid && typeof recordings === 'function' ? recordings(file).find((r) => r.id === rid) : null;

    let audioFile = null;
    let syncFile = null;
    if (rec) {
      audioFile = rec.audioFile;
      syncFile = rec.syncFile || null;
    } else if (m) {
      const by = m.synthByPiano || {};
      audioFile = by[state.preset] || by.steinway || m.synthFile || null;
    }
    const urls = {
      audio: audioFile ? pick(`/api/audio/${encodeURIComponent(audioFile)}`) : null,
      midi: `/api/scores/${encodeURIComponent(file)}`,
      sync: syncFile ? `/api/audio/${encodeURIComponent(syncFile)}` : null,
      cover: p && p.img && p.img.startsWith('/') ? p.img : null,
      solos: [],
    };
    if (withSolos && !rec && typeof state !== 'undefined' && state.data[file] && Array.isArray(state.data[file].solo)) {
      const base = file.replace(/\.midi?$/i, '');
      urls.solos = state.data[file].solo.map((inst) => `/api/audio/${encodeURIComponent(`solo-${base}--${inst}.mp3`)}`);
    }
    return urls;
  }

  // 실제 Cache Storage와 메타데이터 동기화 (브라우저가 캐시를 비웠을 때도 정확히 표시)
  async function syncMeta() {
    if (!supported) return;
    try {
      const [sc, ac] = await Promise.all([caches.open(SAVED_CACHE), caches.open(AUTO_CACHE)]);
      let changed = false;
      for (const [k, v] of Object.entries(db.saved)) {
        if (!v.audio || !(await sc.match(v.audio))) { delete db.saved[k]; changed = true; continue; }
        const have = []; for (const u of v.solos || []) if (await sc.match(u)) have.push(u);
        if (have.length !== (v.solos || []).length) { v.solos = have; changed = true; }
      }
      for (const [k, v] of Object.entries(db.auto)) {
        if (!v.audio || !(await ac.match(v.audio))) { delete db.auto[k]; changed = true; }
      }
      for (const u of Object.keys(db.solo)) if (!(await ac.match(u))) { delete db.solo[u]; changed = true; }
      if (changed) { persist(); notifyUi(); }
    } catch (_) {}
  }

  function notifyUi() {
    try {
      if (typeof renderLibrary === 'function') renderLibrary();
      if (typeof renderPlayer === 'function') renderPlayer();
    } catch (_) {}
  }

  // 서버에 있는 파일의 현재 표식(ETag). 첫 1바이트만 받아 확인한다. x-fresh는 서비스 워커의 저장본을 건너뛰라는 표시
  async function serverTag(url) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 5000);
    try {
      const r = await fetch(url, { cache: 'no-store', headers: { Range: 'bytes=0-0', 'x-fresh': '1' }, signal: stop.signal });
      if (!r.ok) throw new Error(String(r.status));
      await r.arrayBuffer();
      return r.headers.get('ETag') || '';
    } finally { clearTimeout(timer); }
  }

  // ----- 이어 받기: 조각으로 받아 두고, 끊기면 받은 데부터 잇는다. 같은 파일을 여러 곳에서 찾으면 한 번만 받는다 -----
  // opt: { onPct(퍼센트, 받은 바이트, 전체), onWait(퍼센트), signal, tries: 잇달아 몇 번 실패하면 그만둘지, lazy: 듣는 데 방해되면 미룬다 }
  const jobs = new Map(); // url -> 받는 중이거나 받다 만 것
  const nap = (ms) => new Promise((r) => { const done = () => { clearTimeout(t); window.removeEventListener('online', done); r(); }, t = setTimeout(done, ms); window.addEventListener('online', done); });
  const pctOf = (j) => (j.total ? Math.min(99, Math.floor(j.got / j.total * 100)) : 0);
  const hungry = () => typeof streamHungry === 'function' && streamHungry();
  function grab(url, opt = {}) {
    let j = jobs.get(url); if (j) jobs.delete(url); else j = { list: [], got: 0, total: 0, tag: '', type: '', users: new Set(), on: false, stop: null };
    jobs.set(url, j); for (const [k, x] of jobs) { if (jobs.size <= 4) break; if (!x.on) jobs.delete(k); } // 받다 만 것은 몇 개만 들고 있는다
    return new Promise((resolve, reject) => {
      const u = { tries: 3, ...opt, resolve };
      u.quit = (e) => { if (!j.users.delete(u)) return; reject(e); if (!j.users.size && j.stop) j.stop.abort(); };
      if (opt.signal) { if (opt.signal.aborted) { reject(new Error(tr('그만둠', 'Cancelled'))); return; } opt.signal.addEventListener('abort', () => u.quit(new Error(tr('그만둠', 'Cancelled'))), { once: true }); }
      j.users.add(u); if (u.onPct && j.total) u.onPct(pctOf(j), j.got, j.total);
      if (!j.on) pump(url, j);
    });
  }
  async function pump(url, j) {
    j.on = true; let miss = 0;
    while (j.users.size && !j.done) {
      while (j.users.size && [...j.users].every((u) => u.lazy) && hungry()) await nap(1200);
      if (!j.users.size) break;
      const had = j.got;
      try { await piece(url, j); miss = 0; } catch (e) {
        miss = j.got > had ? 1 : miss + 1;
        for (const u of [...j.users]) { if (e.fatal || miss >= u.tries) u.quit(e); else if (u.onWait && miss > 1) u.onWait(pctOf(j)); }
        if (j.users.size) await nap(Math.min(10000, 500 * 2 ** miss));
      }
    }
    j.on = false; if (!j.done) return;
    if (jobs.get(url) === j) jobs.delete(url);
    const x = { blob: new Blob(j.list, { type: j.type }), tag: j.tag, type: j.type }; for (const u of j.users) u.resolve(x); j.users.clear();
  }
  async function piece(url, j) {
    const stop = j.stop = new AbortController(); let timer = 0; const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), SILENCE); };
    try {
      alive();
      const res = await fetch(url, { cache: 'no-store', headers: { Range: `bytes=${j.got}-${j.got + PIECE - 1}`, 'x-fresh': '1' }, signal: stop.signal });
      const tag = res.headers.get('ETag') || '', restart = () => { j.list = []; j.got = 0; j.total = 0; j.tag = ''; };
      if (res.status === 416) { restart(); throw new Error('416'); }
      if (!res.ok) { const e = new Error(`${tr(`다운로드 실패 (${res.status})`, `Download failed (${res.status})`)}`); e.fatal = res.status === 404; throw e; }
      if (j.got && j.tag !== tag) { restart(); if (res.status === 206) throw new Error(tr('받는 사이에 파일이 바뀜', 'The file changed while downloading')); }
      if (res.status === 200) restart();
      j.tag = tag; j.type = res.headers.get('Content-Type') || 'application/octet-stream';
      j.total = res.status === 206 ? Number((res.headers.get('Content-Range') || '').split('/')[1]) || 0 : Number(res.headers.get('Content-Length')) || 0;
      const reader = res.body.getReader();
      for (;;) { const { done, value } = await reader.read(); if (done) break; alive(); j.list.push(value); j.got += value.length; for (const u of j.users) if (u.onPct && j.total) u.onPct(pctOf(j), j.got, j.total); }
      if (j.total ? j.got >= j.total : res.status === 200) j.done = true;
      else if (res.status === 200) throw new Error(tr('덜 받음', 'Incomplete download'));
    } finally { clearTimeout(timer); }
  }
  const at = (url) => new Request(location.origin + url);
  const pack = (x) => new Response(x.blob, { status: 200, headers: { 'Content-Type': x.type, 'Content-Length': String(x.blob.size), 'Accept-Ranges': 'bytes', 'X-Src-Tag': x.tag } });

  // ----- 기기에 있는 것 -----
  function has(url) {
    if (!supported || !url) return false; if (db.solo[url]) return true;
    return Object.values(db.saved).some((v) => v.audio === url || (v.solos || []).includes(url)) || Object.values(db.auto).some((v) => v.audio === url);
  }
  const src = (url) => (has(url) && navigator.serviceWorker && navigator.serviceWorker.controller ? `${url}?local=1` : url);
  async function cached(url) { return (await (await caches.open(SAVED_CACHE)).match(at(url))) || (await (await caches.open(AUTO_CACHE)).match(at(url))) || null; }
  async function blob(url) { const r = supported ? await cached(url) : null; return r ? r.blob() : null; }
  async function drop(url) { // 저장본이 없어졌거나 상했다. 표시를 지우고, 직접 저장한 곡이면 다시 받는다
    if (!supported) return; const again = [];
    try { await (await caches.open(SAVED_CACHE)).delete(at(url)); await (await caches.open(AUTO_CACHE)).delete(at(url)); } catch (_) {}
    delete db.solo[url]; for (const [k, v] of Object.entries(db.auto)) if (v.audio === url) delete db.auto[k];
    for (const [k, v] of Object.entries(db.saved)) { if (v.audio === url) { delete db.saved[k]; again.push([k, v]); } else if ((v.solos || []).includes(url)) v.solos = v.solos.filter((x) => x !== url); }
    persist(); notifyUi(); again.forEach(([k, v]) => saveTrack(k, { silent: true, withSolos: v.all === true, lazy: true }));
  }
  const sizeOf = (r) => Number(r && r.headers.get('Content-Length')) || 0;
  async function ensure(cache, url, opt) { // 이미 있고 서버 것과 같으면 그대로, 아니면 받아서 넣는다. 크기를 돌려준다
    const old = await cached(url);
    if (old) {
      let tag = ''; try { tag = await serverTag(url); } catch (_) { /* 확인을 못 하면 있는 것을 쓴다 */ }
      if (!tag || tag === old.headers.get('X-Src-Tag')) { const n = sizeOf(old); if (!(await cache.match(at(url)))) await cache.put(at(url), old); return n; }
    }
    const x = await grab(url, opt); await cache.put(at(url), pack(x)); return x.blob.size;
  }

  // 저장해 둔 곡의 음원이 서버에서 새것으로 바뀌었는지 재생할 때 확인해 표시만 해 둔다(듣는 중에는 바꾸지 않는다)
  async function checkChanged(cacheName, entry) {
    if (!entry || !entry.audio || entry.stale || navigator.onLine === false) return;
    try {
      const old = await (await caches.open(cacheName)).match(new Request(location.origin + entry.audio));
      const tag = await serverTag(entry.audio);
      if ((old && tag && old.headers.get('X-Src-Tag') !== tag) || await trust(entry.audio) !== entry.audio) { entry.stale = true; persist(); } // 뒤쪽: 원래 음원이 바뀌었는데 작은 소리는 아직 옛것이다
    } catch (_) { /* 다음에 다시 */ }
  }

  // 표시된 곡은 앱을 새로 열거나 다른 곡을 틀 때 음원·악보·표지를 한꺼번에 다시 받는다
  // (따로 바꾸면 음표와 소리가 어긋난다)
  let renewing = false;
  async function refreshStale(playing) {
    if (navigator.onLine === false || renewing) return;
    renewing = true;
    try {
      for (const [cacheName, group] of [[SAVED_CACHE, db.saved], [AUTO_CACHE, db.auto]]) {
        for (const [k, e] of Object.entries(group)) {
          if (!e.stale || k === playing || busy.has(k)) continue;
          try {
            if (await trust(e.audio) !== e.audio) { await drop(e.audio); continue; } // 작은 소리를 아직 새로 굽지 않았다. 지우고 원래 소리로 받는다
            // 다 받은 다음에 한꺼번에 바꾼다. 받다가 끊겨도 있던 것은 그대로 들을 수 있다
            const c = await caches.open(cacheName), fresh = [], solos = e.solos || [], every = e.all !== false && cacheName === SAVED_CACHE;
            for (const u of [e.audio, e.midi, e.sync, e.cover].filter(Boolean)) fresh.push([u, await grab(u, { lazy: true })]);
            if (group[k] !== e || (playing && typeof curKey === 'function' && curKey() === k)) continue;
            let bytes = 0; for (const [u, x] of fresh) { await c.put(at(u), pack(x)); bytes += x.blob.size; }
            for (const u of solos) await c.delete(at(u)); // 악기별 소리도 옛것이다. 모두 저장해 둔 곡만 다시 받는다
            e.solos = []; e.bytes = bytes; delete e.stale; persist();
            if (every) for (const u of solos) { const x = await grab(u, { lazy: true }); await c.put(at(u), pack(x)); e.solos.push(u); e.bytes += x.blob.size; persist(); }
          } catch (_) { /* 다음에 다시 */ }
        }
      }
    } finally { renewing = false; }
  }

  // 저장해 둔 모든 곡을 서버와 견주고, 바뀐 곡을 새로 받는다. 받은 곡이 있으면 true
  async function refreshAll(playing) {
    if (!supported) return false;
    const all = () => [...Object.values(db.saved), ...Object.values(db.auto)];
    await Promise.all([...Object.values(db.saved).map((e) => checkChanged(SAVED_CACHE, e)), ...Object.values(db.auto).map((e) => checkChanged(AUTO_CACHE, e))]);
    const n = all().filter((e) => e.stale).length;
    if (n) await refreshStale(playing);
    return all().filter((e) => e.stale).length < n;
  }

  async function fetchToCache(cache, url, onBytes) {
    if (!url) return 0;
    const res = await fetch(url, { cache: 'no-cache', headers: { 'x-fresh': '1' } }); // 바뀐 게 없으면 304로 끝난다
    if (!res.ok) throw new Error(`${tr(`다운로드 실패 (${res.status})`, `Download failed (${res.status})`)}`);
    const clone = res.clone();
    const buf = await res.arrayBuffer();
    const size = buf.byteLength;
    const clean = new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': clone.headers.get('Content-Type') || 'application/octet-stream',
        'Content-Length': String(size),
        'Accept-Ranges': 'bytes',
        'X-Src-Tag': clone.headers.get('ETag') || '',
      },
    });
    await cache.put(new Request(location.origin + url), clean);
    if (onBytes) onBytes(size);
    return size;
  }

  async function saveTrack(key, opts = {}) {
    if (!supported) { toast(tr('이 브라우저에서는 기기 저장을 지원하지 않습니다.', 'This browser cannot save pieces on the device.')); return false; }
    if (busy.has(key)) return false;
    if (small) await readySmall(); const u = trackUrls(key, Boolean(opts.withSolos)); u.audio = await trust(u.audio);
    if (!u.audio) { toast(tr('아직 음원이 없는 곡입니다. 먼저 한 번 재생해 주세요.', 'This piece has no sound yet. Please play it once first.')); return false; }

    busy.set(key, { pct: 0 });
    notifyUi();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (_) {} // 기기가 저장본을 마음대로 비우지 않게
    try {
      const sc = await caches.open(SAVED_CACHE), n = u.solos.length + 1;
      const get = (i, url) => ensure(sc, url, { tries: 6, lazy: Boolean(opts.lazy), onPct: (p) => busy.set(key, { pct: Math.round((i + p / 100) / n * 100) }) });
      await get(0, u.audio); // 자동 보관해 둔 것이 있으면 인터넷 없이 옮긴다
      await ensure(sc, u.midi, { tries: 6 });
      if (u.sync) await ensure(sc, u.sync, { tries: 6 });
      if (u.cover) { try { await ensure(sc, u.cover, { tries: 2 }); } catch (_) {} }

      const prev = db.saved[key], e = { bytes: 0, savedAt: Date.now(), audio: u.audio, midi: u.midi, sync: u.sync, cover: u.cover, solos: prev ? [...(prev.solos || [])] : [], all: Boolean(prev && prev.all) };
      const total = async () => { let b = 0; for (const x of [e.audio, e.midi, e.sync, e.cover, ...e.solos].filter(Boolean)) b += sizeOf(await sc.match(at(x))); e.bytes = b; };
      // 이 곡에서 이미 받아 둔 악기 소리도 함께 옮긴다
      const mine = `/api/audio/${encodeURIComponent(`solo-${key.replace(/\.midi?$/i, '')}--`)}`, ac = await caches.open(AUTO_CACHE);
      for (const url of Object.keys(db.solo)) if (url.startsWith(mine)) { const r = await ac.match(at(url)); if (r) { await sc.put(at(url), r); if (!e.solos.includes(url)) e.solos.push(url); } await ac.delete(at(url)); delete db.solo[url]; }
      await total(); db.saved[key] = e; // 전체 연주는 여기서부터 인터넷 없이 들을 수 있다
      // 영구 저장으로 올라간 곡은 자동 캐시 중복 정리
      if (db.auto[key]) {
        await removeAutoUrls(db.auto[key]);
        delete db.auto[key];
      }
      persist();

      let got = 0;
      for (; got < u.solos.length; got++) {
        const url = u.solos[got];
        try { await get(got + 1, url); } catch (x) { if (x.fatal) continue; break; } // 서버에 없는 소리는 건너뛴다
        if (!e.solos.includes(url)) e.solos.push(url);
        persist();
      }
      if (u.solos.length) e.all = got === u.solos.length;
      await total(); persist();
      busy.delete(key);
      notifyUi();
      await beside([key]);
      if (!opts.silent) {
        const t = typeof track === 'function' ? track(key) : null, name = t ? t.p.short : tr('곡', 'Piece'), solos = (typeof state !== 'undefined' && !key.includes('|') && state.data[key] && state.data[key].solo) || [];
        if (got < u.solos.length) toast(`${tr(`연결이 끊겨 악기 소리는 ${got}종까지 받았습니다. 다시 누르면 이어서 받습니다.`, `The connection was cut off after ${tr.n(got, 'instrument sound')}. Press again to continue.`)}`, 5000);
        else toast(`${tr(`${name} 저장 완료 (${fmtMB(e.bytes)}) · 인터넷 없이 들을 수 있습니다.${solos.length > e.solos.length ? tr(' 악기 하나만 듣는 소리는 처음 누를 때 받습니다.', ' Single-instrument sounds load the first time you press them.') : ''}`, `${name} is saved (${fmtMB(e.bytes)}) · You can listen without the internet.${solos.length > e.solos.length ? tr(' 악기 하나만 듣는 소리는 처음 누를 때 받습니다.', ' Single-instrument sounds load the first time you press them.') : ''}`)}`, 5000);
      }
      return true;
    } catch (e) {
      busy.delete(key);
      notifyUi();
      if (!opts.silent) toast(tr('저장하지 못했습니다. 연결을 확인하고 다시 눌러 주세요. 받은 데부터 이어서 받습니다.', 'Could not save. Check your connection and press again. It will continue from where it stopped.'), 5000);
      return false;
    }
  }

  // 내 버전은 고칠 때마다 음원 이름이 바뀐다. 이 기기에 둔 것이 옛것이면 치우고, 직접 저장한 것이면 새것을 받아 둔다
  async function follow(key) {
    if (!supported) return; const [file, rid] = key.split('|'), rec = recordings(file).find((r) => r.id === rid), same = (e) => rec && [rec.audioFile, `small--${rec.audioFile.replace(/\.mp3$/i, '.m4a')}`].some((n) => e.audio === `${AUDIO}${encodeURIComponent(n)}`);
    const a = db.auto[key]; if (a && !same(a)) { delete db.auto[key]; persist(); await removeAutoUrls({ audio: a.audio, sync: a.sync }); }
    const s = db.saved[key]; if (!s || same(s)) return; if (!rec) { await removeTrack(key, true); return; }
    if (await saveTrack(key, { silent: true, lazy: true }) && db.saved[key] !== s) { try { const c = await caches.open(SAVED_CACHE); for (const u of [s.audio, s.sync].filter(Boolean)) await c.delete(at(u)); } catch (_) { /* 다음에 */ } }
  }
  const followAll = () => { for (const k of new Set([...Object.keys(db.saved), ...Object.keys(db.auto)])) if (k.endsWith('|mine')) follow(k).catch(() => {}); };

  async function removeAutoUrls(entry) {
    if (!supported || !entry) return;
    try {
      const ac = await caches.open(AUTO_CACHE);
      const urls = [entry.audio, entry.midi, entry.sync, entry.cover].filter(Boolean);
      for (const u of urls) await ac.delete(new Request(location.origin + u));
    } catch (_) {}
  }

  async function removeTrack(key, silent = false) {
    if (!supported) return;
    const entry = db.saved[key];
    if (!entry) return;
    try {
      const sc = await caches.open(SAVED_CACHE);
      // 다른 저장된 곡이 같은 MIDI/표지를 쓰지 않을 때만 삭제
      const others = Object.entries(db.saved).filter(([k]) => k !== key).map(([, v]) => v);
      const shared = (u) => others.some((o) => o.audio === u || o.midi === u || o.cover === u);
      const urls = [entry.audio, entry.midi, entry.sync, entry.cover, ...(entry.solos || [])].filter(Boolean);
      for (const u of urls) {
        if (!shared(u)) await sc.delete(new Request(location.origin + u));
      }
    } catch (_) {}
    delete db.saved[key];
    persist();
    notifyUi();
    if (!silent) toast(tr('기기 저장을 지웠습니다.', 'Deleted from this device.'), 2000);
  }

  // 처음 듣는 곡은 app.js 의 first()가 다 받아서 틀므로 여기 오면 이미 보관돼 있다.
  // 연결이 느려 인터넷으로 바로 튼 곡은 처음에는 그대로 두고(한 번만 받기), 또 들으면 그때 뒤에서 받아 보관한다
  const autoInFlight = new Set();
  async function autoCacheTrack(key, sure = false) {
    if (!supported || !key) return;
    if (db.saved[key]) { refreshStale(key); checkChanged(SAVED_CACHE, db.saved[key]); return; } // 이미 영구 저장됨
    if (db.auto[key]) {
      db.auto[key].usedAt = Date.now();
      persist();
      refreshStale(key); checkChanged(AUTO_CACHE, db.auto[key]);
      return;
    }
    if (autoInFlight.has(key) || busy.has(key)) return;
    const again = db.heard[key]; db.heard[key] = Date.now(); const H = Object.keys(db.heard); if (H.length > 200) H.sort((a, b) => db.heard[a] - db.heard[b]).slice(0, H.length - 200).forEach((k) => delete db.heard[k]);
    persist(); if (!again && !sure) return;
    if (!trackUrls(key, false).audio) return;
    autoInFlight.add(key);
    try { await keep(key, { lazy: true }); } catch (_) { /* 오프라인이거나 중단 시 조용히 무시 */ } finally { autoInFlight.delete(key); }
  }
  // 자동 보관함에 담는다. 소리가 들어오면 바로 돌아오고, 악보와 표지는 뒤에서 마저 받는다
  async function keep(key, opt) {
    const u = trackUrls(key, false); if (!u.audio) throw new Error(tr('음원이 없습니다', 'No sound')); u.audio = await trust(u.audio);
    const ac = await caches.open(AUTO_CACHE), bytes = await ensure(ac, u.audio, opt), was = db.auto[key], e = { bytes, usedAt: Date.now(), audio: u.audio, midi: u.midi, sync: u.sync, cover: u.cover };
    if (was && was.audio !== u.audio) await ac.delete(at(was.audio)); // 크기를 바꿔 받았으면 앞의 것은 버린다
    if (db.saved[key]) return; db.auto[key] = e; await pruneAuto(); persist(); notifyUi();
    (async () => { for (const x of [u.midi, u.sync, u.cover].filter(Boolean)) { try { e.bytes += await fetchToCache(ac, x); } catch (_) {} } persist(); await beside([key]); })();
  }

  async function pruneAuto() {
    const entries = Object.entries(db.auto).sort((a, b) => (a[1].usedAt || 0) - (b[1].usedAt || 0));
    let total = entries.reduce((s, [, v]) => s + (v.bytes || 0), 0);
    while (entries.length > MAX_AUTO_TRACKS || (total > MAX_AUTO_BYTES && entries.length > 1)) {
      const [oldKey, oldVal] = entries.shift();
      total -= oldVal.bytes || 0;
      await removeAutoUrls(oldVal);
      delete db.auto[oldKey];
    }
  }

  // 악기 하나만 들을 때: 그 음원을 기기에 다 받아 둔 뒤에 튼다. 틀어도 되면 true
  async function prepareSolo(url, key, onPct) {
    if (!supported) return true;
    try {
      const own = db.saved[key], old = await cached(url), sc = await caches.open(SAVED_CACHE), ac = await caches.open(AUTO_CACHE);
      if (old && own && (own.solos || []).includes(url)) return true;
      let x = null;
      if (old) { // 받아 둔 것이 서버 것과 같은지 잠깐만 물어본다
        const tag = navigator.onLine === false ? '' : await Promise.race([serverTag(url), new Promise((r) => setTimeout(r, 1500, ''))]).catch(() => '');
        if (tag && tag !== old.headers.get('X-Src-Tag')) x = await grab(url, { onPct, tries: 4 });
      } else x = await grab(url, { onPct, tries: 4 });
      const bytes = x ? x.blob.size : sizeOf(old);
      if (own && db.saved[key] === own) { // 저장한 곡이면 이 악기도 그 곡과 함께 계속 둔다
        await sc.put(at(url), x ? pack(x) : old); if (own.all === undefined) own.all = Boolean((own.solos || []).length);
        own.solos = [...new Set([...(own.solos || []), url])]; own.bytes = (own.bytes || 0) + bytes; if (db.solo[url]) { delete db.solo[url]; await ac.delete(at(url)); }
      } else {
        if (x) await ac.put(at(url), pack(x)); db.solo[url] = { bytes, usedAt: Date.now() };
        const L = Object.entries(db.solo).sort((a, b) => a[1].usedAt - b[1].usedAt); let sum = L.reduce((s, [, v]) => s + v.bytes, 0);
        while (L.length > 1 && (L.length > MAX_SOLOS || sum > MAX_SOLO_BYTES)) { const [u, v] = L.shift(); sum -= v.bytes; delete db.solo[u]; await ac.delete(at(u)); }
      }
      persist(); return true;
    } catch (_) { return false; }
  }

  async function saveBatch(keys, label) {
    if (batch) { batch.cancel = true; toast(tr('묶음 저장을 멈추고 있습니다.', 'Stopping the downloads.'), 1800); return; }
    const todo = keys.filter((k) => !db.saved[k] && trackUrls(k).audio);
    if (!todo.length) { toast(tr('이미 모두 기기에 저장되어 있습니다.', 'Everything is already saved on this device.'), 2000); return; }
    batch = { done: 0, total: todo.length, cancel: false, label };
    notifyUi();
    toast(`${tr(`${label} ${todo.length}곡 저장을 시작합니다...`, `${label}: saving ${tr.n(todo.length, 'piece')}…`)}`, 2200);
    let ok = 0;
    for (const k of todo) {
      if (batch.cancel) break;
      const done = await saveTrack(k, { silent: true });
      if (done) ok++;
      batch.done++;
      notifyUi();
    }
    const cancelled = batch.cancel;
    batch = null;
    notifyUi();
    toast(cancelled ? `${tr(`${ok}곡 저장 후 멈췄습니다.`, `Stopped after saving ${tr.n(ok, 'piece')}.`)}` : `${tr(`${label} ${ok}곡을 기기에 저장했습니다!`, `${label}: ${tr.n(ok, 'piece')} saved on this device.`)}`, 2800);
  }

  async function clearAll(onlyAuto = false) {
    if (!supported) return;
    if (onlyAuto) {
      await caches.delete(AUTO_CACHE);
      db.auto = {}; db.solo = {};
      persist();
      notifyUi();
      toast(tr('자동 보관 캐시를 비웠습니다.', 'Automatic copies cleared.'), 2000);
      return;
    }
    await Promise.all([caches.delete(SAVED_CACHE), caches.delete(AUTO_CACHE)]);
    db = { saved: {}, auto: {}, solo: {}, heard: {} };
    persist();
    notifyUi();
    toast(tr('기기에 저장된 음악을 모두 지웠습니다.', 'All music saved on this device is deleted.'), 2200);
  }

  function stats() {
    const savedKeys = Object.keys(db.saved).filter((k) => typeof track !== 'function' || track(k));
    const savedBytes = savedKeys.reduce((s, k) => s + (db.saved[k].bytes || 0), 0);
    const autoKeys = Object.keys(db.auto);
    const autoBytes = [...autoKeys.map((k) => db.auto[k]), ...Object.values(db.solo)].reduce((s, v) => s + (v.bytes || 0), 0);
    return { savedKeys, savedBytes, autoKeys, autoBytes, totalBytes: savedBytes + autoBytes };
  }

  const DL_SVG = {
    dl: '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M11 4v10M7.2 10.5L11 14.3l3.8-3.8M4.5 16.5v1.2A1.3 1.3 0 0 0 5.8 19h10.4a1.3 1.3 0 0 0 1.3-1.3v-1.2"/></svg>',
    ok: '<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="M7.5 11.2l2.4 2.5 4.8-5.2"/></svg>',
    spin: '<svg class="spin" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="7.5" stroke-dasharray="32 16"/></svg>',
  };

  function btnHtml(key, name) {
    if (!supported) return '';
    const isBusy = busy.has(key);
    const isSaved = Boolean(db.saved[key]);
    const cls = isBusy ? 'dl busy' : isSaved ? 'dl on' : 'dl';
    const label = isBusy ? `${tr(`${name} 저장 중`, `Saving ${name}`)}` : isSaved ? `${tr(`${name} 기기에 저장됨 · 누르면 관리`, `${name} is saved on this device · Press to manage`)}` : `${tr(`${name} 기기에 저장`, `Save ${name} on this device`)}`;
    return `<button class="ib ${cls}" type="button" data-act="off-toggle" data-v="${esc(key)}" aria-pressed="${isSaved}" aria-label="${esc(label)}">${isBusy ? DL_SVG.spin : isSaved ? DL_SVG.ok : DL_SVG.dl}</button>`;
  }

  // 저장한 곡의 해설, 이야기, 작곡가 글, 스페셜 무대도 함께 둔다. 첫 화면에서 받지 않는 것들이다(texts.js, specials.js). 이미 같은 것이 있으면 받지 않는다
  async function beside(keys) {
    const F = [...new Set(keys.map((k) => String(k).split('|')[0]))], L = new Set(F.flatMap((f) => [...(window.Texts ? window.Texts.urls(f) : []), ...(window.Specials ? window.Specials.urls(f) : [])])); if (!L.size) return;
    if (window.Texts) L.add(window.Texts.url('all')); const c = await caches.open('orch-shell-v1');
    for (const u of L) try {
      if (await c.match(at(u))) continue; const r = await fetch(u, { headers: { 'x-fresh': '1' } }); if (r.status === 404) continue; if (!r.ok) return;
      await c.put(at(u.split('?')[0]), r.clone()); await c.put(at(u), r);
    } catch (_) { return; /* 연결되면 다음에 */ }
  }

  function init() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .then((reg) => { reg.update().catch(() => {}); })
        .catch((e) => console.warn('SW register failed', e));
    }
    if (supported) setTimeout(async () => { // 앱을 이루는 파일이 하나라도 빠져 있으면 받아 둔다. 그래야 인터넷 없이도 앱이 열린다(받은 것은 서비스 워커가 넣는다)
      try {
        const c = await caches.open('orch-shell-v1'), need = [`${location.origin}/`, ...[...document.querySelectorAll('script[src],link[rel="stylesheet"]')].map((x) => x.src || x.href)];
        for (const u of need) if (u.startsWith(location.origin) && !(await c.match(u))) await fetch(u);
        await beside([...Object.keys(db.saved), ...Object.keys(db.auto)]);
      } catch (_) { /* 다음에 다시 */ }
    }, 5000);
    syncMeta().then(() => refreshStale(typeof curKey === 'function' ? curKey() : null)).catch(() => {});
  }

  window.Offline = {
    supported,
    init,
    isSaved: (k) => Boolean(db.saved[k]),
    isAuto: (k) => Boolean(db.auto[k]),
    isBusy: (k) => busy.has(k),
    info: (k) => db.saved[k] || null,
    batchState: () => batch,
    stats,
    fmtMB,
    saveTrack,
    removeTrack,
    autoCacheTrack,
    learn, follow, followAll,
    fetchNow: keep,
    pick, trust, isSmall, readySmall, setSmall, smallOn: () => small,
    has, src, blob, drop,
    prepareSolo,
    saveBatch,
    clearAll,
    refreshAll,
    working: () => busy.size > 0 || Boolean(batch),
    btnHtml,
    svg: DL_SVG,
    syncMeta,
  };
})();
