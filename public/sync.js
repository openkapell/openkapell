// 새 곡 맞추기 — 목록을 아래로 당기거나 새로고침 단추를 누르면 서버와 맞춘다 (2026-12-22 마루)
// 듣지 않을 때는 앱을 통째로 새로 열고, 듣는 중에는 소리를 끊지 않고 곡 목록·해설만 바꾼다.
const Sync = (() => {
  const KEY = 'orchestra-synced', NEED = 64, HOLD = 46;
  let busy = false, ptr = null, pull = null;
  const pageV = () => ((document.querySelector('script[src*="/app.js"]') || {}).src || '').split('v=')[1] || '';
  const names = (ids) => { const L = pieces().filter((p) => ids.includes(p.id)).map((p) => p.short); return L.length > 2 ? `${tr(`${L.slice(0, 2).join(', ')} 외 ${L.length - 2}곡`, `${L.slice(0, 2).join(', ')} and ${L.length - 2} more`)}` : L.join(', '); };
  const say = (ids) => toast(ids.length ? `${tr(`새 곡 ${ids.length}곡이 왔어요 · ${names(ids)}`, `${tr.n(ids.length, 'new piece')} · ${names(ids)}`)}` : tr('모두 최신이에요.', 'Everything is up to date.'), ids.length ? 5000 : 2200);
  const files = () => pieces(true).flatMap((p) => p.files.map(([f]) => `${p.id}|${f}`));
  const fresh = (before) => [...new Set(files().filter((x) => !before.includes(x)).map((x) => x.split('|')[0]))];
  // 서비스 워커의 저장본 말고 서버 것을 받는다
  async function text(url) { const r = await fetch(url, { cache: 'no-cache', headers: { 'x-fresh': '1' } }); if (!r.ok) throw new Error(r.status); return r.text(); }

  // 새 목록(songs.js, library.js)을 읽고, 앱이 쓰던 것은 제자리에 돌려놓는다. 글을 코드로 바꾸는 길(new Function)은 gate.js 가 막는다
  const LIST = ['SONGS', 'ABOUT', 'BOWING', 'DEFAULT_ESSAYS', 'Library'];
  const code = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); no(new Error(src)); }; s.src = src; document.head.append(s); });
  async function list(v) {
    await Promise.all([text(`/songs.js?v=${v}`), text(`/library.js?v=${v}`)]); // 둘 다 받을 수 있을 때만 바꾸기 시작한다
    const old = LIST.map((k) => window[k]);
    try { await code(`/songs.js?v=${v}`); await code(`/library.js?v=${v}`); return { SONGS: window.SONGS, Library: window.Library }; } finally { LIST.forEach((k, i) => { window[k] = old[i]; }); }
  }

  async function run() {
    if (busy) return;
    busy = true; mark();
    try {
      const v = ((await text('/')).match(/app\.js\?v=([\w-]+)/) || [])[1] || pageV(), before = files();
      try { await storeQueue; await flushChanges(); } catch (e) { /* 메모는 저장 대기 그대로 */ }
      const calm = !state.playing && !state.lib.job && !unsaved.length && !(window.Offline && window.Offline.working());
      if (calm) {
        const swapped = window.Offline ? await window.Offline.refreshAll(null) : false; // 바뀐 음원을 먼저 받아 둔다
        if (v !== pageV() || swapped) {
          sessionStorage.setItem(KEY, JSON.stringify({ before, tab: state.lib.tab }));
          location.reload(); return; // 새로 열린 뒤 done()이 알린다
        }
      } else if (v !== pageV()) {
        const w = await list(v); Object.assign(LIB, w.Library); window.Texts.renew(w.SONGS); window.Texts.file(state.scoreName); // 해설과 이야기는 바뀐 것만 열 때 새로 받는다(texts.js)
      }
      await Promise.all([loadStore(), loadScoreList(), loadLibraryData()]);
      busy = false; settle(); applyStore(); renderLibrary(); say(fresh(before));
      if (!calm && window.Offline) window.Offline.refreshAll(curKey()); // 듣는 곡은 다음에 바꾼다
    } catch (e) {
      console.warn('sync failed', e);
      toast(navigator.onLine === false ? tr('인터넷에 연결되어 있지 않아요.', 'You are not connected to the internet.') : tr('서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.', 'Could not reach the server. Please try again shortly.'), 4000);
    } finally { busy = false; settle(); mark(); }
  }
  function mark() { document.querySelectorAll('[data-act="lib-sync"]').forEach((b) => { b.classList.toggle('busy', busy); b.setAttribute('aria-busy', busy); }); }
  const button = () => (window.Trial ? '' : `<button class="sz sy ${busy ? 'busy' : ''}" type="button" data-act="lib-sync" aria-label="${tr('새 곡 확인', 'Check for new pieces')}" title="${tr('새 곡 확인', 'Check for new pieces')}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.200 10a6.200 6.200 0 1 1-1.900-4.460"/><path d="M16.600 2.800v3.500h-3.500"/></svg></button>`); // 체험판은 맞출 서버가 없다. 다시 열면 새 판이다

  // ----- 아래로 당기기 -----
  function show(y, spin) {
    if (!pull) return;
    pull.body.style.transform = y ? `translateY(${y}px)` : '';
    ptr.style.top = `${pull.top}px`; ptr.style.left = `${pull.left}px`; ptr.style.width = `${pull.w}px`;
    ptr.style.height = `${HOLD}px`; ptr.style.opacity = Math.min(1, y / 40); ptr.hidden = !y;
    ptr.classList.toggle('busy', Boolean(spin)); ptr.classList.toggle('ready', y >= NEED * 0.72);
    ptr.querySelector('svg').style.transform = spin ? '' : `rotate(${y * 3.2}deg)`;
    ptr.querySelector('span').textContent = spin ? tr('새 곡을 확인하고 있어요', 'Checking for new pieces') : y >= NEED * 0.72 ? tr('놓으면 새 곡을 확인해요', 'Release to check for new pieces') : tr('아래로 당겨 새 곡 확인', 'Pull down to check for new pieces');
  }
  function settle() {
    if (!pull) return;
    const b = pull.body; b.style.transition = 'transform .22s ease-out'; show(0); pull = null;
    setTimeout(() => { b.style.transition = ''; }, 260);
  }
  function boot() {
    ptr = document.createElement('div'); ptr.id = 'ptr'; ptr.hidden = true; ptr.setAttribute('aria-hidden', 'true');
    ptr.innerHTML = '<svg viewBox="0 0 20 20"><path d="M16.200 10a6.200 6.200 0 1 1-1.900-4.460"/><path d="M16.600 2.800v3.500h-3.500"/></svg><span></span>'; document.body.append(ptr);
    let s = null;
    document.addEventListener('touchstart', (e) => {
      s = null; if (window.Trial || busy || pull || e.touches.length !== 1 || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      const body = e.target.closest('.lib .body.scroll'); if (body && body.scrollTop <= 0) s = { x: e.touches[0].clientX, y: e.touches[0].clientY, body };
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!s) return;
      if (e.touches.length !== 1) { s = null; settle(); return; }
      const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
      if (!pull) {
        if (dy < 0 || Math.abs(dx) > Math.max(8, dy) || s.body.scrollTop > 0) { s = null; return; }
        if (dy < 6) return;
        const r = s.body.getBoundingClientRect(); pull = { body: s.body, top: r.top, left: r.left, w: r.width };
      }
      if (e.cancelable) e.preventDefault();
      s.d = Math.max(0, 96 * (1 - Math.exp(-dy / 150))); show(s.d); // 끌수록 무거워진다
    }, { passive: false });
    const end = (ok) => { const d = s && s.d; s = null; if (!pull) return; if (ok && d >= NEED * 0.72) { pull.body.style.transition = 'transform .16s ease-out'; show(HOLD, true); run(); } else settle(); };
    document.addEventListener('touchend', () => end(true)); document.addEventListener('touchcancel', () => end(false));
    try { const x = JSON.parse(sessionStorage.getItem(KEY)); if (x && x.tab) state.lib.tab = x.tab; } catch (_) { /* 처음 */ }
  }
  function done() { // 새로 열린 뒤 무엇이 왔는지 알린다
    let x = null; try { x = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (_) { /* 없음 */ }
    if (x && Array.isArray(x.before)) say(fresh(x.before));
  }
  return { run, button, boot, done };
})();
