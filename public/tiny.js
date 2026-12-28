// 작은 창 (2026-12-23 마루): 표지만 나와 연주에 맞춰 떨린다
// 1) 크롬의 '항상 위' 창(Document Picture-in-Picture)으로 띄우거나 2) 설치한 앱의 창을 작게 줄이면 이 모습이 된다
// 창이 세로로 길면 표지 아래에 재생 목록이 함께 보이고, 아니면 단추를 눌러 겹쳐 본다
const Tiny = (() => {
  const T = { root: null, cv: null, win: null, inline: false, J: null, snap: null, from: 0, list: false, sec: -1 };
  const can = () => 'documentPictureInPicture' in window, q = (s) => T.root.querySelector(s), on = () => Boolean(T.win) || T.inline;
  function make() {
    const d = document.createElement('div'); d.id = 'tiny'; d.innerHTML = `<div class="art"><canvas aria-hidden="true"></canvas><div class="bar"><span class="t"><b></b><span></span></span>
      <button type="button" data-act="prev" aria-label="${tr('앞 곡', 'Previous piece')}"><svg viewBox="0 0 26 26"><path class="f" d="M20 6v14L10 13z"/><path d="M6 6v14"/></svg></button><button class="p" type="button" data-act="play" aria-label="${tr('재생', 'Play')}"><svg viewBox="0 0 28 28"><path d=""/></svg></button>
      <button type="button" data-act="next" aria-label="${tr('다음 곡', 'Next piece')}"><svg viewBox="0 0 26 26"><path class="f" d="M6 6v14l10-7z"/><path d="M20 6v14"/></svg></button><button class="ls" type="button" data-act="tiny-list" aria-label="${tr('재생 목록', 'Queue')}" aria-expanded="false">${plIcon(PI.last)}</button></div></div><div class="under"></div>`;
    T.root = d; T.cv = d.querySelector('canvas');
    d.querySelector('.art').addEventListener('dblclick', (e) => { if (!e.target.closest('button') && T.win) { T.win.close(); window.focus(); } }); // 두 번 누르면 큰 화면으로
  }
  function shape() { // 창 모양에 맞춘다
    if (!on()) return; const w = T.win || window, W = w.innerWidth, H = w.innerHeight, tall = H > W + 150; T.root.classList.toggle('tall', tall); T.root.classList.toggle('open', T.list && !tall); T.tall = tall; refresh(); draw();
  }
  function refresh() {
    if (!on()) return; const t = track(curKey()); q('.t b').textContent = t ? t.p.short : ''; q('.p path').setAttribute('d', state.playing ? 'M8 6h4v16H8zM16 6h4v16h-4z' : 'M9 5.5v17l14-8.5z'); q('.p').setAttribute('aria-label', state.playing ? tr('잠시 멈춤', 'Pause') : tr('재생', 'Play'));
    T.root.classList.toggle('rest', !state.playing); q('.ls').setAttribute('aria-expanded', String(T.list)); T.sec = -1; const u = q('.under'); if (T.tall || T.list) Playlist.fill(u); else u.innerHTML = '';
  }
  function draw() {
    if (!on() || !T.cv.clientWidth) return; const s = Math.floor(state.t); if (s !== T.sec) { T.sec = s; q('.t span').textContent = state.parsed ? `${mm(state.t)} / ${mm(state.parsed.durationSec)}` : ''; }
    if (!state.parsed) return; // 다음 곡을 받아 오는 동안에는 앞 표지를 그대로 둔다
    const J = jacketData(), k = jacketPlay(), now = performance.now();
    if (T.J && T.J !== J && T.cv.width) { const c = T.snap = document.createElement('canvas'); c.width = T.cv.width; c.height = T.cv.height; c.getContext('2d').drawImage(T.cv, 0, 0); T.from = now; } T.J = J;
    const [g, W, H] = fit(T.cv), S = Math.min(W, H), x = (W - S) / 2, y = (H - S) / 2, o = { k, only: focusInst(), r: Math.min(2, window.devicePixelRatio || 1), box: [-x, -y, W, H] }, p = T.snap ? Math.min(1, (now - T.from) / 850) : 1, e = 1 - Math.pow(1 - p, 3);
    if (T.snap) { g.drawImage(T.snap, -W * 0.22 * e, 0, W, H); g.fillStyle = `rgba(0,0,0,${0.55 * e})`; g.fillRect(0, 0, W, H); g.save(); g.translate(W * 1.08 * (1 - e) + W / 2, H / 2); g.rotate((1 - e) * 0.16); g.translate(-W / 2, -H / 2); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26; g.fillStyle = window.Jacket.tone(J); g.fillRect(0, 0, W, H); g.shadowColor = 'transparent'; } // 새 표지가 판을 갈아 끼우듯 위로 덮인다
    g.save(); g.translate(x, y); window.Jacket.draw(g, J, stageTime(), S, o); g.restore();
    if (T.snap) { g.restore(); if (p >= 1) T.snap = null; else if (!state.playing) raf(draw); }
  }
  function show(host) { if (!T.root) make(); T.J = null; T.snap = null; host.append(T.root); }
  async function pop() { // 항상 위에 떠 있는 창
    if (T.win) { T.win.close(); return; } if (!can()) { toast(tr('이 브라우저에서는 항상 위에 띄우는 창을 쓸 수 없습니다. 크롬에서 열어 주세요.', 'This browser cannot keep a window on top. Please open the app in Chrome.'), 4000); return; }
    let w; try { w = await window.documentPictureInPicture.requestWindow({ width: 300, height: 300 }); } catch (e) { toast(tr('작은 창을 열지 못했습니다.', 'Could not open the small window.')); return; }
    const d = w.document; document.querySelectorAll('link[rel=stylesheet]').forEach((l) => { const c = d.createElement('link'); c.rel = 'stylesheet'; c.href = l.href; c.addEventListener('load', shape); d.head.append(c); });
    d.documentElement.lang = document.documentElement.lang; d.title = tr('오픈카펠', 'OpenKapell'); d.body.className = 'tiny'; d.body.dataset.play = state.playing ? '1' : '0'; T.inline = false; show(d.body); T.win = w; T.list = false;
    d.addEventListener('click', onAct); d.addEventListener('keydown', (e) => { if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); togglePlay(); } if (e.key === 'ArrowRight') skip(1); if (e.key === 'ArrowLeft') skip(-1); });
    w.addEventListener('resize', shape); w.addEventListener('pagehide', () => { T.win = null; T.root.remove(); kick(); auto(); mark(); if (state.parsed) renderFrame(true); }); mark(); shape(); kick();
  }
  const mark = () => { const b = $('b-tiny'); if (b) b.setAttribute('aria-pressed', String(Boolean(T.win))); };
  function auto() { // 설치한 앱의 창을 작게 줄였을 때. 손가락으로 쓰는 기기는 해당하지 않는다
    const small = window.innerWidth <= 460 && window.innerHeight <= 700 && window.matchMedia('(hover:hover) and (pointer:fine)').matches && !T.win; if (small === T.inline) { if (small) shape(); return; }
    T.inline = small; document.body.classList.toggle('tiny', small); if (small) { if (anyFull()) setFull(false); show(document.body); shape(); } else if (T.root && !T.win) T.root.remove();
  }
  const acts = { tiny: pop, 'tiny-list': () => { T.list = !T.list; shape(); } };
  return { draw, refresh, auto, acts, can, get win() { return T.win && !T.win.closed ? T.win : null; } };
})();
window.Tiny = Tiny;
