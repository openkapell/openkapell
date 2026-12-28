// 지휘 전과 후 (2026-12-28 마루): 같은 악보와 같은 악기 소리를, 지휘 없이 만든 것과 지휘한 것으로 같은 자리에서 바꿔 듣는다
// 소리와 표는 tools/two.js 가 미리 만들어 둔다(public/two/). 여기서는 틀기만 한다. 앱이 도는 동안 AI를 부르지 않는다
// 두 소리를 한 시계로 함께 돌리지 않는다: 빠르기가 달라 같은 때에 다른 마디에 있다. 바꿀 때마다 지금 마디를 찾아 다른 소리의 그 마디로 옮긴다
window.Two = (() => {
  const HAVE = { 'grieg-king': tr('산속 마왕의 궁전에서', 'In the Hall of the Mountain King') }, TONE = { before: '#8fa3c4', after: '#e8b86d' }, SIDE = ['before', 'after'];
  const NAME = { before: tr('지휘 전', 'Before'), after: tr('지휘 후', 'After') }, SUB = { before: tr('기계가 음표만 읽은 소리', 'A machine reading only the notes'), after: tr('AI와 함께 지휘한 소리', 'Conducted with AI') };
  const PASS = [tr('살금살금', 'Tiptoe'), tr('들켰다', 'Found out'), tr('마지막', 'The end')], SAY = { // 대목마다 무엇이 다른지. 숫자는 표(two/<곡>.json)의 빠르기
    before: [tr('처음부터 보통 크기로 또박또박 읽습니다.', 'It reads evenly at a normal volume from the first note.'), tr('들켰는데도 빠르기가 그대로입니다.', 'They have been found out, yet the pace does not change.'), tr('끝까지 1분에 138박입니다.', 'Still 138 beats a minute at the very end.')],
    after: [tr('1분에 112박. 발소리를 죽이고 들어갑니다.', '112 beats a minute. It creeps in on tiptoe.'), tr('162박으로 몰아치고 금관과 큰북이 덮칩니다.', 'It surges to 162, and the brass and bass drum pounce.'), tr('212박까지 내달린 뒤 마지막 화음에서 버팁니다.', 'It races up to 212, then digs in on the last chords.')]
  };
  const S = { on: false, d: null, side: 'before', t: 0, play: false, busy: false, end: false, raf: 0, run: 0, ro: null }; let ac = null, node = null, buf = {}, heard = false;
  const box = () => $('sheet-two'), el = (k) => box().querySelector(`[data-k="${k}"]`), song = () => LIB.PIECES.find((p) => can(p) && p.files.some(([f]) => state.data[f]));
  const can = (p) => Boolean(p && Object.hasOwn(HAVE, p.id));

  // ── 자리: 마디 ↔ 그 소리의 초. map 은 대목마다 [마디, 초]
  const find = (L, x, i, o) => { let k = 1; while (k < L.length - 1 && L[k][i] < x) k++; const a = L[k - 1], b = L[k]; return a[o] + (b[o] - a[o]) * (x - a[i]) / (b[i] - a[i]); };
  function spot(side, t) { const M = S.d[side].map; let p = 0; while (p < M.length - 1 && t >= M[p + 1][0][1] - 0.03) p++; const L = M[p], z = L[L.length - 1]; return { p, bar: Math.min(z[0], Math.max(L[0][0], find(L, t, 1, 0))), over: Math.max(0, t - z[1]) }; } // over: 대목이 끝난 뒤의 울림(초)
  const secOf = (side, p, bar) => find(S.d[side].map[p], bar, 0, 1);

  // ── 소리
  function wake() { // 누른 순간에 깨워야 아이폰이 소리를 내 준다. 무음 스위치가 켜져 있어도 들리게 재생용이라고 알린다
    if (!ac) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 없는 브라우저 */ } ac = new (window.AudioContext || window.webkitAudioContext)(); } if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function load(side) { const x = S.d[side]; if (!buf[side]) { buf[side] = fetch(`/two/${x.file}?v=${x.rev}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); })); buf[side].catch(() => { delete buf[side]; }); } return buf[side]; }
  const now = () => (node ? Math.max(0, node.from + Math.max(0, ac.currentTime - node.at)) : S.t);
  function hush(sec) { if (!node) return; const { s, g } = node, t = ac.currentTime; s.onended = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + sec); s.stop(t + sec + 0.02); node = null; }
  function sound(b, from) { const s = ac.createBufferSource(), g = ac.createGain(), at = ac.currentTime + 0.02; s.buffer = b; s.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + 0.03); s.start(at, from); s.onended = () => { if (node && node.s === s) { node = null; S.t = 0; S.play = false; S.end = true; face(); } }; node = { s, g, at, from }; }
  async function start() { // 두 소리를 모두 받은 뒤에 튼다. 그래야 바꿀 때 기다리지 않는다
    wake(); const run = ++S.run; S.play = true; S.busy = true; face();
    try { const [a, b] = await Promise.all(SIDE.map(load)); if (!S.on || run !== S.run) return; S.busy = false; S.end = false; hush(0.03); sound(S.side === 'before' ? a : b, S.t); face(); tick(); } catch (e) { if (!S.on || run !== S.run) return; S.play = S.busy = false; face(); toast(tr('소리를 불러오지 못했습니다. 연결을 확인해 주세요.', 'Could not load the sound. Please check your connection.'), 5000); }
  }
  function pause() { S.t = now(); S.run++; S.play = S.busy = false; hush(0.05); face(); }
  function choose(side) { // 같은 마디에서 소리만 바꾼다. 멈춰 있으면 그 자리에서 튼다
    if (side !== S.side) { const x = spot(S.side, now()); S.side = side; S.t = S.end ? 0 : secOf(side, x.p, x.bar) + (x.over ? Math.min(x.over, 0.15) : 0); if (S.play && !S.busy) { const r = ++S.run; load(side).then((b) => { if (S.on && r === S.run) { hush(0.04); sound(b, S.t); } }); } }
    if (!S.play) { start(); return; } face();
  }
  function jump(p) { S.t = S.d[S.side].map[p][0][1] - 0.05; S.end = false; if (S.play && !S.busy) { hush(0.04); load(S.side).then((b) => { if (S.on && S.play && !node) sound(b, S.t); }); face(); } else start(); }

  // ── 그림: 위는 빠르기, 아래는 세기. 고른 쪽이 밝다. 들려주는 세 대목에만 바탕을 깐다
  function draw() {
    const c = el('view'); if (!c || !S.d) return; const W = c.clientWidth, H = c.clientHeight, r = Math.min(2, window.devicePixelRatio || 1); if (!W || !H) return; if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
    const g = c.getContext('2d'), n = S.d.bars, L = 6, X = (b) => L + (b - 2) / (n - 1) * (W - L * 2), gap = 16, h = (H - gap) / 2, at = spot(S.side, now()), small = W < 520; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); // 첫 마디는 늘여 부는 음이라 뺀다
    S.d.before.map.forEach((m, i) => { const a = X(m[0][0]), b = X(m[m.length - 1][0]); g.fillStyle = i === at.p ? 'rgba(255,255,255,.085)' : 'rgba(255,255,255,.04)'; g.beginPath(); if (g.roundRect) g.roundRect(a - 3, 0, b - a + 6, H, 6); else g.rect(a - 3, 0, b - a + 6, H); g.fill(); });
    const line = (V, per, lo, hi, y0, side) => { const y = (v) => y0 + h - 8 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (h - 34); g.beginPath(); for (let i = per; i < V.length; i++) { const x = X(1 + (i + 0.5) / per); if (i === per) g.moveTo(x, y(V[i])); else g.lineTo(x, y(V[i])); } g.strokeStyle = TONE[side]; g.globalAlpha = side === S.side ? 1 : 0.38; g.lineWidth = side === S.side ? 2.4 : 1.6; g.lineJoin = 'round'; g.stroke(); g.globalAlpha = 1; };
    const soft = (V) => V.map((v, i) => { const A = V.slice(Math.max(0, i - 2), i + 3); return A.reduce((a, b) => a + b, 0) / A.length; }); // 반 마디마다 들쭉날쭉한 것을 고른다
    [['bpm', 1, 100, 215, 0, (v) => v, tr('빠르기', 'Tempo')], ['db', 2, -36, -13, h + gap, soft, tr('세기', 'Loudness')]].forEach(([key, per, lo, hi, y0, f, name]) => { for (const side of [SIDE.find((x) => x !== S.side), S.side]) line(f(S.d[side][key]), per, lo, hi, y0, side); g.fillStyle = '#98a2b3'; g.font = `600 ${small ? 12 : 13}px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif`; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText(name, X(6) + 10, y0 + 5); });
    const x = X(Math.min(n + 1, at.bar)); g.fillStyle = TONE[S.side]; g.fillRect(x - 1, 0, 2, H);
  }
  function tick() { cancelAnimationFrame(S.raf); if (!S.on) return; draw(); words(); if (S.play) S.raf = requestAnimationFrame(tick); }
  function words() { const p = spot(S.side, now()).p, say = SAY[S.side][p], e = el('say'); if (e && e.textContent !== say) e.textContent = say; box().querySelectorAll('[data-two=pass]').forEach((b, i) => { const on = String(i === p); if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on); }); }
  function face() {
    if (!S.on || !S.d) return; const o = S.side === 'before' ? 'after' : 'before', b = el('play'); box().querySelectorAll('[data-two=side]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === S.side)));
    const again = S.end && !S.play; b.classList.toggle('busy', S.busy); b.dataset.next = again ? o : ''; b.innerHTML = `${S.play ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>'}<span>${S.busy ? tr('받는 중', 'Loading') : S.play ? tr('멈춤', 'Pause') : again ? (o === 'after' ? tr('이번에는 지휘 후로', 'Now hear “After”') : tr('다시 지휘 전으로', 'Back to “Before”')) : tr('들어 보기', 'Listen')}</span>`; draw(); words();
  }

  // ── 여닫기
  async function open() {
    if (S.on) return; const p = song(); if (!p) return; if (state.playing) audioEl.pause(); Object.assign(S, { on: true, d: null, side: 'before', t: 0, play: false, busy: false, end: false });
    const side = (x) => `<button type="button" data-two="side" data-v="${x}" aria-pressed="false" style="--c:${TONE[x]}"><b>${NAME[x]}</b><span>${SUB[x]}</span></button>`;
    box().innerHTML = `<div class="two"><div class="hd"><span class="t"><b>${tr('지휘 전과 후', 'Before and after conducting')}</b><span>${esc(HAVE[p.id])}</span></span><button class="link" type="button" data-two="close">${tr('닫기', 'Close')}</button></div>
      <p class="why">${tr('음표도 악기 소리도 같습니다. 지휘만 다릅니다.', 'Same notes, same instruments. Only the conducting differs.')}</p>
      <div class="pick" role="group" aria-label="${tr('듣는 소리', 'Sound playing')}">${SIDE.map(side).join('')}</div>
      <canvas data-k="view" role="img" aria-label="${tr('곡 전체의 빠르기와 세기. 지휘 전은 평평하고, 지휘 후는 점점 빨라지고 커진다', 'Tempo and loudness across the piece. Before is flat; after keeps getting faster and louder')}"></canvas>
      <p class="say" data-k="say" aria-live="polite"></p><div class="pass" role="group" aria-label="${tr('들을 대목', 'Passage')}">${PASS.map((x, i) => `<button type="button" data-two="pass" data-v="${i}" aria-pressed="false">${x}</button>`).join('')}</div>
      <div class="ctl"><button class="go" type="button" data-two="play" data-k="play"></button><button class="btn" type="button" data-two="whole">${tr('이 곡 전체 듣기', 'Whole piece')}</button></div></div>`;
    if (!heard) { heard = true; audioEl.addEventListener('play', () => { if (S.play) pause(); }); } // 이어폰 단추 따위로 원래 음악이 켜지면 이쪽이 멎는다
    openSheet('sheet-two'); const f = box().firstElementChild; f.tabIndex = -1; f.focus({ preventScroll: true });
    try { const r = await fetch(`/two/${p.id}.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); const d = await r.json(); if (!S.on) return; S.d = d; } catch (e) { if (S.on) { close(); toast(tr('비교할 소리를 불러오지 못했습니다. 연결을 확인해 주세요.', 'Could not load the comparison. Please check your connection.'), 5000); } return; }
    S.ro = new ResizeObserver(draw); S.ro.observe(el('view')); face();
  }
  function close() {
    if (!S.on) return; hush(0.05); S.on = S.play = S.busy = false; S.run++; cancelAnimationFrame(S.raf); if (S.ro) { S.ro.disconnect(); S.ro = null; } buf = {}; const c = ac; ac = null; if (c) setTimeout(() => c.close().catch(() => {}), 200);
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* 없는 브라우저 */ } closeSheet('sheet-two'); box().innerHTML = '';
  }
  const acts = {
    side: choose, pass: (v) => jump(Number(v)), close, play: (v, b) => { if (S.play) pause(); else if (b.dataset.next) choose(b.dataset.next); else start(); },
    whole: () => { const p = song(), f = p.files.find(([x]) => state.data[x])[0]; close(); if (state.scoreName === f) { closeSheet('sheet-lib'); if (!state.playing) togglePlay(); } else playList('all', f); }
  };
  document.addEventListener('click', (e) => { const b = S.on && e.target.closest('#sheet-two [data-two]'); if (b && (S.d || b.dataset.two === 'close')) acts[b.dataset.two](b.dataset.v, b); });
  function key(e) { // 덮여 있는 동안 뒤의 단축키가 듣지 않게(app.js). 왼쪽과 오른쪽은 지휘 전과 후
    if (!S.on) return false; if (e.key === 'Escape') { close(); return true; } if (!S.d) return true;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); choose(e.key === 'ArrowLeft' ? 'before' : 'after'); } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); acts.play('', el('play')); } return true;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.play) pause(); });
  return { can, song, open, close, key, acts: { two: open, 'st-two': () => { if (!window.Start.on) return; window.Start.leave(true, true); open(); } }, get on() { return S.on; }, _: S, _spot: spot, _now: now };
})();
