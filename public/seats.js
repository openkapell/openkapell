// 자리 고르기(2026-12-25 마루): 같은 연주를 지휘자 자리, 객석, 첼로 옆에서 듣고 본다. 자리마다 따로 만든 음원이고, 악보와 시각은 원래 연주와 같다
// 약속: 원래 소리가 늘 기본값이고 고른 자리를 저장하지 않는다. 고른 자리의 소리만 받는다. 3D 가 안 되면 평소 무대로 돌아가고 음악은 계속된다
// 소리: audio/seat-<곡>--<자리>.mp3 (app.js 의 orchestraFile 이 state.seat 를 본다). 3D: seat-stage.js 와 seats/<곡>.json 은 처음 고를 때만 불러온다
window.Seats = (() => {
  const SONGS = { 'grieg-mountain-king-blaze-maru.mid': { data: '/seats/grieg-king.json', pad: 0.5, king: true, walk: 'grieg-king' },
    'ravel-bolero-maru.mid': { data: '/seats/ravel-bolero.json', pad: 0, walk: 'ravel-bolero', ears: [], view: 'hall' } }; // ears: 따로 만든 소리가 있는 자리(없으면 셋 다). view: 처음 보는 자리
  const heard = (k) => { const S = song(); return !S || !S.ears || S.ears.includes(k); }; // pad: 앱 음원의 첫머리 쉼(초). 자료의 시각은 그 뒤부터다. walk: 걸어 다니기 자료(seats/<이름>-walk.json, 가락을 이어받는 차례는 -relay.json)와 12초 칸 음원(audio/walk-<곡>-<지문>-000.mp3 …)이 있는 곡
  const SEAT = {
    podium: { n: tr('지휘자', 'Conductor'), eye: [0, 2.1, -0.95], dir: [0, 0.02, 1], fov: 76, say: tr('지휘자 자리입니다. 바이올린이 왼쪽, 첼로와 베이스가 오른쪽에서 감쌉니다.', 'You are at the conductor’s stand. Violins wrap around from the left, cellos and basses from the right.') },
    hall: { n: tr('객석', 'Audience'), eye: [0, 2.5, -10.5], dir: [0, 0.115, 1], fov: 54, say: tr('객석입니다. 무대가 앞에 모이고 홀의 울림이 함께 들립니다.', 'You are in the audience. The stage gathers in front of you, with the sound of the hall around it.') },
    cello: { n: tr('첼로 옆', 'By the cellos'), eye: [3.05, 1.45, 1.5], dir: [-3.05, 0.1, -1.6], fov: 76, say: tr('첼로 사이입니다. 금관과 북은 오른쪽 뒤에서 납니다. 끌어서 돌아보세요.', 'You are among the cellos. Brass and drums sound from behind on the right. Drag to look around.') } };
  const me = { on: false, view: 'podium', want: '' }, still = () => matchMedia('(prefers-reduced-motion:reduce)').matches, mix = (a, b, w) => a + (b - a) * w, dead = new Set();
  let G = null, D = null, raw = null, ver = '', opening = 0, prev = 'note', gpu = null, seg = null;
  const song = () => SONGS[(state.scoreName || '').normalize('NFC')], can = () => Boolean(song() && !state.rec && navigator.gpu && !dead.has('gpu'));
  const file = (score, seat) => `seat-${score.replace(/\.midi?$/i, '')}--${seat}.mp3`;

  // ── 소리: 다 받을 때까지 지금 소리를 그대로 들려주고, 받으면 듣던 자리에서 바꾼다(악기 하나만 듣기와 같은 길)
  function swap(id) { me.want = ''; state.seat = id; connectAudio(state.playing, state.t); if (typeof mediaInfo === 'function') mediaInfo(); face(); }
  async function pick(id) { // '' 는 원래 소리
    if (state.solo || soloWant) setSolo(null); if (id) { if (me.view !== id) fly(id); } if (id === (state.seat || '')) { me.want = ''; face(); return; } if (!id) { swap(''); return; }
    const score = state.scoreName; me.want = id; face(); const say = (pct) => { const b = seg && seg.querySelector(`[data-v="${id}"] i`); if (b && me.want === id) b.textContent = `${pct}%`; };
    const ok = window.Offline ? await window.Offline.prepareSolo(`/api/audio/${encodeURIComponent(file(score, id))}`, curKey(), say) : true; if (me.want !== id || state.scoreName !== score || !me.on) return;
    if (!ok) { me.want = ''; face(); toast(tr('이 자리의 소리를 다 받지 못했습니다. 다시 누르면 받은 데부터 이어서 받습니다.', 'The sound for this seat has not fully loaded. Press again to continue from where it stopped.'), 5000); return; } swap(id); toast(SEAT[id].say, 4200);
  }

  // ── 켜고 끄기
  async function open(seat = 'podium') {
    if (me.on || !can()) return; if (seat && !heard(seat)) seat = ''; const S = song(), my = ++opening; if (spec.on) setSpecial(false); prev = state.streamStyle; me.on = true; state.streamStyle = 'fall'; me.view = seat || S.view || 'podium'; view = pose(); look = [0, 0]; document.body.dataset.seats = '1'; document.body.dataset.special = '1'; scene.key = ''; full.key = ''; build(); applyFlow(); renderHead(); renderFrame(true); if (seat) pick(seat);
    try {
      const v = (document.querySelector('script[src*="/seats.js"]') || { src: '' }).src.split('?')[1] || '', [m, d] = await Promise.all([import(`/seat-stage.js?${v}`), D && ver === S.data ? D : fetch(`${S.data}?${v}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })]);
      if (my !== opening || !me.on) return; D = d; ver = S.data; raw = Uint8Array.from(atob(D.env), (c) => c.charCodeAt(0)); hue = m.hue; apps = D.parts.map((p, i) => m.appOf(D, i)); K3 = m; if (lv.length < D.parts.length) { lv = new Float32Array(D.parts.length); lx = new Float32Array(D.parts.length); } lv.fill(0); const g = await m.makeStage(gpu, D); if (my !== opening || !me.on) { g.destroy(); return; } G = g; G.errors((x) => console.error(tr('자리 무대', 'Seat stage'), x)); mark(); gpu.classList.add('ok'); run();
    } catch (e) { fail(e); }
  }
  function close(keep) { // keep: 다른 보기로 옮기는 중이면 보기는 그대로 둔다
    if (!me.on) return; opening++; me.on = false; me.want = ''; cancelAnimationFrame(loopId); loopId = 0; if (G) G.destroy(); G = null; if (gpu) { gpu.remove(); gpu = null; } document.body.dataset.seats = '0'; document.body.dataset.special = '0'; scene.key = ''; full.key = ''; if (seg) seg.hidden = true;
    if (!keep) state.streamStyle = prev; if (state.seat) { state.seat = ''; connectAudio(state.playing, state.t); } if (!keep) { applyFlow(); renderHead(); renderFrame(true); }
  }
  function fail(e) { console.error(tr('자리 무대', 'Seat stage'), e); if (!me.on) return; dead.add('gpu'); close(); toast(tr('3D 무대를 켜지 못해 평소 무대로 돌아왔습니다. 음악은 그대로 이어집니다.', 'The 3D stage could not start, so the regular stage is back. The music goes on.'), 5000); }
  function left() { gone(); opening++; state.seat = ''; me.want = ''; if (me.on) { const p = prev; close(true); state.streamStyle = p; } } // 다른 곡이나 버전으로 갈 때. 소리는 openScore 가 다시 잇는다

  // ── 걸어 다니기(walk.html): 자리에서 일어나 무대를 돌아다닌다. 소리를 그 창이 직접 만들므로 앱의 소리와 3D 는 멈추고, 마치면 고르던 자리와 걷다 만 대목으로 돌아온다
  let W = null; const edge = document.createElement('div'); edge.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  function inset() { const f = W && W.el.contentWindow; if (!f || !f.Walk) return; const c = getComputedStyle(edge), v = (k) => parseFloat(c[`padding${k}`]) || 0; f.Walk.inset(v('Left'), v('Top'), v('Right'), v('Bottom')); }
  function walk() {
    const S = song(); if (W || !me.on || !S || !S.walk) return; const seat = state.seat || me.want || '', t = Math.max(0, state.t - S.pad), v = (document.querySelector('script[src*="/seats.js"]') || { src: '' }).src.split('v=')[1] || '';
    if (held) release(); audioEl.pause(); state.playing = false; renderPlay(); close(); const el = document.createElement('iframe'); el.id = 'walk'; el.title = tr('오케스트라 속을 걷기', 'Walk through the orchestra'); el.allow = 'autoplay; gamepad; screen-wake-lock';
    el.src = `/walk.html?s=${S.walk}&a=${encodeURIComponent(state.scoreName.replace(/\.midi?$/i, ''))}&t=${t.toFixed(2)}&v=${v}`; W = { el, seat, score: state.scoreName, sleep: typeof Sleep !== 'undefined' ? Sleep.state.at : 0, tick: setInterval(() => { inset(); if (W && W.sleep && Date.now() >= W.sleep) { W.sleep = 0; const f = el.contentWindow; if (f && f.Walk) f.Walk.pause(tr('잠들기 타이머로 멈췄습니다', 'Paused by the sleep timer')); } }, 1000) };
    document.body.append(edge, el); el.addEventListener('load', () => { inset(); el.contentWindow.focus(); });
  }
  function gone() { if (!W) return null; const w = W; W = null; clearInterval(w.tick); w.el.remove(); edge.remove(); return w; }
  function walked(t) { const w = gone(); if (!w || state.scoreName !== w.score) return; if (Number.isFinite(t) && t > 0.5) seek(t + song().pad); window.focus(); open(w.seat); } // walk.html 이 부른다
  // 내 지휘(손짓을 시각과 함께 적은 것): 메모와 같은 곳에 두어 기기마다 같은 것을 본다. memos['#conduct:<자료>'] = [{ id, name, at, tr }]
  const takeKey = (s) => `#conduct:${s}`, takes = (s) => JSON.parse(JSON.stringify(state.store.memos[takeKey(s)] || []));
  async function putTake(s, fn) { await Promise.race([mutateStore('memos', takeKey(s), fn), new Promise((r) => { setTimeout(r, 4000); })]); return !unsaved.length; } // 못 보낸 것은 앱이 들고 있다가 연결되면 다시 보낸다
  const keepTake = (s, x) => { const y = JSON.parse(JSON.stringify(x)); return putTake(s, (l) => (l.some((q) => q.id === y.id) ? l.map((q) => (q.id === y.id ? y : q)) : [y, ...l])); }, dropTake = (s, id) => putTake(s, (l) => l.filter((q) => q.id !== id));
  addEventListener('resize', inset); document.getElementById('main-audio').addEventListener('play', () => { if (W) audioEl.pause(); }); // 잠금 화면에서 재생을 눌러 두 소리가 겹치지 않게

  // ── 화면: 악보 자리(#stream) 바로 아래에 같은 크기로 깐다
  function build() {
    if (!seg) { seg = document.createElement('div'); seg.id = 'seat-seg'; seg.className = 'seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', tr('들을 자리', 'Where to listen from')); $('stage').after(seg); }
    seg.hidden = false; if (gpu) gpu.remove(); gpu = document.createElement('canvas'); gpu.id = 'seat3d'; gpu.setAttribute('aria-hidden', 'true'); $('stream').before(gpu); face();
  }
  let btn = null; function button(top, right) { // 평소 화면: 전체 화면 단추 왼쪽의 '자리'. 차지한 너비를 돌려준다
    const ok = me.on || can(); if (!btn) { if (!ok) return 0; btn = document.createElement('button'); btn.id = 'seat-btn'; btn.type = 'button'; btn.dataset.act = 'seats'; btn.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.500 3v7.500h8.500a2 2 0 0 1 2 2V17M5.500 10.500V17M5.500 13.500H16"/></svg><span>${tr('자리', 'Seat')}</span>`; $('full-btn').before(btn); }
    btn.hidden = !ok; btn.style.top = top; btn.style.right = `${right}px`; btn.setAttribute('aria-pressed', String(me.on)); btn.setAttribute('aria-label', me.on ? tr('자리에서 일어나 평소 무대로', 'Leave the seat and go back to the regular stage') : tr('들을 자리 고르기', 'Choose where to listen from')); return ok ? 72 : 0;
  }
  function face() {
    if (!seg || !me.on) return; const now = state.seat || '', L = [['', tr('원래 소리', 'Original sound')], ...Object.entries(SEAT).filter(([k]) => heard(k)).map(([k, v]) => [k, v.n])], id = L.map((x) => x[0]).join(); if (seg.dataset.k !== id) seg.dataset.k = id, seg.innerHTML = L.map(([k, n]) => `<button type="button" data-act="seat-pick" data-v="${k}"><span>${n}</span><i></i></button>`).join('') + `<button type="button" class="walk" data-act="seat-walk" aria-label="${tr('오케스트라 속을 걸어 다니며 듣기', 'Walk through the orchestra while you listen')}"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="11" cy="3.6" r="1.6"/><path d="M10.500 7l-1.200 5 2.700 2.300.8 3.700M9.300 12l-1 3-2.300 2.500M10.500 7L7 8.700 6.300 11.500M10.500 7l2 2.700 2.700.9"/></svg><span>${tr('걷기', 'Walk')}</span></button>`; seg.lastChild.hidden = !(song() && song().walk);
    [...seg.querySelectorAll('[data-v]')].forEach((b) => { const k = b.dataset.v, w = me.want === k && k; b.setAttribute('aria-pressed', String(k === now)); b.classList.toggle('wait', Boolean(w)); if (!w) b.querySelector('i').textContent = ''; });
  }
  function box() { const s = $('stream'), c = gpu.style; if (full.on) { box.k = ''; c.cssText = ''; seg.style.cssText = `--bar:${full.bar}px`; } else { const k = `${s.offsetLeft}|${s.offsetTop}|${s.offsetWidth}|${s.offsetHeight}`; if (box.k !== k || !c.width) { box.k = k; c.left = `${s.offsetLeft}px`; c.top = `${s.offsetTop}px`; c.width = `${s.offsetWidth}px`; c.height = `${s.offsetHeight}px`; } const y = `${s.offsetTop + s.offsetHeight - 50}px`; if (seg.style.top !== y) { seg.style.top = y; seg.style.left = `${s.offsetLeft + s.offsetWidth / 2}px`; } } }
  function draw(g, W, H) { // 음표 자리에는 자막이 읽히게 하는 그늘만 그린다
    if (full.on && full.cap > 0.01) { const h = H * (W < 900 ? 0.34 : 0.3), v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(5,7,11,.7)'); v.addColorStop(0.6, 'rgba(5,7,11,.5)'); v.addColorStop(1, 'rgba(5,7,11,0)'); g.globalAlpha = full.cap; g.fillStyle = v; g.fillRect(0, 0, W, h); g.globalAlpha = 1; }
    if (me.on && gpu) box();
  }

  // ── 눈의 자리
  let look = [0, 0], from = null, T0 = -9, clock = 0, hue = null; const pose = () => { const s = SEAT[me.view]; return { eye: s.eye, yaw: Math.atan2(s.dir[0], s.dir[2]), pit: Math.atan2(s.dir[1], Math.hypot(s.dir[0], s.dir[2])), fov: s.fov }; }; let view = pose();
  function fly(id) { from = { ...view, eye: [...view.eye], yaw: view.yaw + look[0], pit: view.pit + look[1] }; me.view = id; look = [0, 0]; T0 = still() ? -9 : clock; awake = 3; run(); }
  function eyeNow() { const b = pose(), u = clamp((clock - T0) / 1.6, 0, 1); if (u >= 1 || !from) { view = b; from = null; return b; } const w = u * u * (3 - 2 * u); let d = b.yaw - from.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; view = { eye: b.eye.map((v, i) => mix(from.eye[i], v, w) + (i === 1 ? Math.sin(w * Math.PI) * 0.9 : 0)), yaw: from.yaw + d * w, pit: mix(from.pit, b.pit, w), fov: mix(from.fov, b.fov, w) }; return view; }
  let drag = null, moved = 0; const area = (e) => me.on && G && (e.target === $('stream') || e.target.id === 'full-tap');
  document.addEventListener('pointerdown', (e) => { if (!area(e) || (e.pointerType === 'mouse' && e.button)) return; drag = [e.clientX, e.clientY]; moved = 0; }, true);
  document.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return; const k = 2.3 / Math.max(320, gpu ? gpu.clientWidth : 320); look[0] -= dx * k; look[1] = clamp(look[1] + dy * k * 0.7, -0.6, 0.9); drag = [e.clientX, e.clientY]; awake = 2; run(); }, true);
  for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { drag = null; }, true);
  document.addEventListener('click', (e) => { if (!me.on || !area(e)) return; if (moved >= 8) { moved = 0; e.stopPropagation(); e.preventDefault(); return; } if (e.target === $('stream')) { e.stopPropagation(); tap(e); } }, true); // 끌어 본 뒤의 누름은 삼킨다
  function tap(e) { // 누른 곳에 가장 가까운 악기
    const r = gpu.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, V = last; if (!V) return; let best = null, bd = 0.16; const asp = r.height / r.width, sy = 1 / Math.tan(V.fov / 2), sx = sy * asp, F = V.dir, R = [F[2], 0, -F[0]], n = Math.hypot(...R); R.forEach((v, i) => { R[i] = v / n; }); const U = [F[1] * R[2], F[2] * R[0] - F[0] * R[2], -F[1] * R[0]];
    D.players.forEach((P, i) => P.forEach((q) => { const p = [q[0] - V.eye[0], q[2] + 0.95 - V.eye[1], q[1] - V.eye[2]], z = p[0] * F[0] + p[1] * F[1] + p[2] * F[2]; if (z < 0.4) return; const px = (p[0] * R[0] + p[1] * R[1] + p[2] * R[2]) * sx / z, py = (p[0] * U[0] + p[1] * U[1] + p[2] * U[2]) * sy / z, d = Math.hypot((px - x) / asp * Math.min(1, asp), py - y) - Math.min(0.12, 0.5 / z) ; if (d < bd) { bd = d; best = apps[i]; } }));
    const id = best; if (!id || !state.parsed.instruments.some((c) => c.id === id)) { if (state.sel) { if (state.solo || soloWant) setSolo(null); state.sel = null; renderInst(); } return; } actions.seat(id); awake = 1; run(); }

  // ── 그리기. 앱의 시계(state.t)를 보고 따로 돈다. 멈춰 있고 아무것도 움직이지 않으면 쉰다
  const FORM = [[1, 0.045], [10, 0.05], [26, 0.2], [34, 0.42], [46, 0.66], [49.7, 0.72], [50, 1], [88, 1]], BIG = [[1, 6.4], [26, 6.8], [49.7, 7.2], [50, 8.2], [62, 8.8], [74, 9.8], [88, 10.8]], tab = (L, b) => { if (b <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (b < L[i][0]) return mix(L[i - 1][1], L[i][1], (b - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1]; };
  let lv = new Float32Array(24), lx = new Float32Array(24), apps = [], K3 = null, loopId = 0, was = 0, awake = 0, ni = 0, tw = 0, hit = 0, last = null, scale = 0.85, fr = 0, ft = 0, seen = 0, slow = 0;
  const qOf = (t) => { const B = D.beats; let i = 0, j = B.length - 1; if (t <= B[0]) return 0; if (t >= B[j]) return j; while (j - i > 1) { const m = (i + j) >> 1; if (B[m] <= t) i = m; else j = m; } return i + (t - B[i]) / (B[i + 1] - B[i]); };
  function mark(t = state.t - (song() ? song().pad : 0)) { const N = D.notes; let a = 0, b = N.length; while (a < b) { const m = (a + b) >> 1; if (N[m][0] < t * 100) a = m + 1; else b = m; } ni = a; tw = t; }
  function frame(ms, dt, how) {
    const t = clamp(state.t - song().pad, 0, D.seconds), q = qOf(t), W3 = D.world, BPB = D.beatsPerBar || 4, bar = q / BPB + 1, f = clamp(Math.floor(t * D.fps), 0, D.frames - 1), sel = focusInst(), run = state.playing || how; clock += dt; if (Math.abs(t - tw) > 0.6) mark(t);
    for (let p = 0; p < D.parts.length; p++) { let v = run ? raw[p * D.frames + f] / 255 : 0; if (sel) v = apps[p] === sel ? Math.max(v, 0.42) : v * 0.22; lv[p] += (v - lv[p]) * (1 - Math.exp(-dt * (v > lv[p] ? 30 : 6))); }
    const e = eyeNow(), w = gpu.clientWidth, h = gpu.clientHeight; if (!w || !h) return null; const dpr = Math.min(2, devicePixelRatio || 1), r = dpr * scale * Math.min(1, Math.sqrt(1.9e6 / (w * h * dpr * dpr))); G.size(w * r, h * r);
    if (run) { const L = []; while (ni < D.notes.length && D.notes[ni][0] <= t * 100) { const n = D.notes[ni++]; if (t * 100 - n[0] < 40 && !still() && (!sel || apps[n[1]] === sel)) L.push([n[1], n[2], lv[n[1]]]); } G.spawn(L); } tw = t;
    const over = t > D.beats[D.beats.length - 1] - 0.1, k = Math.floor(q) % BPB, u = q % 1, live = run && !over; hit = live && (W3 ? k === 0 : bar >= 50 && (k === 0 || k === 2)) ? Math.exp(-u * 4.5) : hit * Math.exp(-dt * 8); const y = e.yaw + look[0], p = clamp(e.pit + look[1], -1.2, 1.2), asp = h / w, fov = clamp(2 * Math.atan(Math.tan(e.fov * Math.PI / 360) * clamp(asp, 0.62, 1.12)), 0.5, 1.62), dir = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)]; last = { eye: e.eye, dir, fov };
    const F = { eye: e.eye, dir, fov, t: clock, beat: live ? q : 0, playing: live ? 1 : 0, dt, levels: K3.fold(D, lv, lx), king: W3 ? K3.sceneAt(W3, bar, still() ? 0 : hit) : [over ? 0 : tab(FORM, bar), tab(BIG, bar), still() ? 0 : hit, clamp((bar - 40) / 34, 0, 1) * 1.5], conductor: Math.hypot(e.eye[0], e.eye[2] + 0.2) > 1.4, simOnly: how === 'sim' };
    if (how === 'grab') return G.grab(F); G.draw(F); return null;
  }
  function run() { if (me.on && G && !loopId) { was = ft = performance.now(); fr = 0; loopId = requestAnimationFrame(loop); } }
  function loop(ms) {
    loopId = 0; if (!me.on || !G) return; const dt = clamp((ms - was) / 1000, 0.001, 0.05); was = ms;
    if (!document.hidden && !G.busy) { try { box(); frame(ms, dt); } catch (e) { fail(e); return; } }
    awake = state.playing || from || drag ? 4 : awake - dt; if (G.count !== seen) { seen = G.count; fr++; } if (ms - ft > 1000) { const fps = fr * 1000 / (ms - ft); slow = state.playing && !document.hidden && fps < 42 ? slow + 1 : 0; fr = 0; ft = ms; if (slow > 1 && scale > 0.5) { scale *= 0.85; slow = 0; } }
    if (awake > 0) loopId = requestAnimationFrame(loop);
  }
  const wake = () => { awake = 4; run(); }; ['playing', 'seeked', 'pause'].forEach((n) => document.getElementById('main-audio').addEventListener(n, wake)); addEventListener('resize', wake); document.addEventListener('visibilitychange', wake);
  return { can, open, close, left, walk, walked, takes, keepTake, dropTake, pick, draw, file, wake, button, get on() { return me.on; }, get ready() { return Boolean(G); }, get seat() { return me.on ? SEAT[state.seat] && SEAT[state.seat].n : ''; }, _: { me, frame, set(v, l) { me.view = v; from = null; look = l || [0, 0]; view = pose(); }, stop() { cancelAnimationFrame(loopId); loopId = 0; awake = 0; }, get G() { return G; }, get loop() { return loopId; } } };
})();
