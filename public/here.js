// 여기 바꾸기 (2026-12-24 마루): 듣다가 몇 마디를 잡아 바꾸는 법을 고르면 서버가 그 대목만 다시 만들어 준다(서버의 here.js).
// 원래와 바꾼 것을 같은 자리에서 바꿔 듣고, 저장하면 '내 버전' 녹음 하나에 쌓인다: store.recordings[악보] = [{ id: 'mine', kind: 'mine', patches: [...] }]
// 여기서는 평소 화면의 소리(audioEl)를 멈춰 두고 따로 소리를 낸다. 짧은 대목을 끊김 없이 되풀이하고 바꿔 치기 위해서다. 닫으면 듣던 자리로 돌아간다
window.Here = (() => {
  const HOW = [tr('조금', 'A little'), tr('보통', 'Medium'), tr('많이', 'A lot')], PEN = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M4 18l1-4L15 4l3 3L8 17z"/></svg>', M = [ // 화면 이름 / 파일에 적는 음악 용어
    { k: 'meno-forte', n: `${tr('참았다', 'Hold back,')}<br>${tr('터뜨리기', 'then burst')}`, s: tr('참았다 터뜨리기', 'Hold back, then burst'), d: tr('터지는 곳 앞을 눌러 두고, 첫 박에 한꺼번에 풉니다', 'Holds the bars before the climax down, then lets everything go on the first beat'), t: 'meno-forte → tutti', how: HOW, svg: '<path d="M3 21h20"/><path d="M23 21V4l18 6"/>' },
    { k: 'marcato', n: tr('쿵짝 세게', 'Stronger oom-pah'), d: tr('쿵과 짝을 짧게 끊고 가락을 물려, 박이 튀게 합니다', 'Shortens the oom and the pah and pulls the melody back, so the beat bounces'), t: 'marcato', how: HOW, svg: '<path d="M6 22V5M16 22v-9M26 22V5M36 22v-9"/>' },
    { k: 'stringendo', n: tr('빠르기', 'Tempo'), d: tr('이 대목만 빠르기를 바꿉니다. 앞뒤 한 마디에서 이어집니다', 'Changes the tempo of this part only. It blends in over one bar on each side'), t: 'stringendo · allargando', how: [tr('느리게', 'Slower'), tr('빠르게', 'Faster'), tr('더 빠르게', 'Much faster')], svg: '<path d="M4 6v16M16 6v16M25 6v16M32 6v16M37 6v16M41 6v16"/>' },
    { k: 'hauptstimme', n: tr('가락 앞으로', 'Melody forward'), d: tr('가락을 맡은 악기를 앞세우고 나머지는 물립니다', 'Brings out the instruments with the melody and pulls the others back'), t: 'hauptstimme', how: HOW, svg: '<path d="M3 11c6-10 12 6 19-2s12-5 19-3" stroke-width="3"/><path d="M3 18h38M3 23h38" opacity=".35"/>' },
    { k: 'basso', n: tr('저음 더', 'More bass'), d: tr('낮은 악기로 바닥을 채우고 높은 악기는 물립니다', 'Fills the floor with the low instruments and pulls the high ones back'), t: 'basso', how: HOW, svg: '<path d="M3 5h38M3 11h38" opacity=".35"/><path d="M3 20c7-5 12 5 19 0s12 5 19 0" stroke-width="3.6"/>' },
    { k: 'casting', n: tr('메탈로', 'Make it metal'), d: tr('이 대목만 전기 기타와 드럼이 연주합니다', 'Electric guitars and drums play this part'), t: 'casting', how: null, svg: '<path d="M3 14l5-9 4 17 5-17 4 17 5-17 4 17 5-17 6 9"/>' }];
  const word = (m) => { const x = M.find((q) => q.k === m.do); return x ? (x.s || x.n) + (x.how ? ` · ${x.how[m.how]}` : '') : ''; }, words = (p) => p.moves.map(word).join(', ');
  const S = { on: false, saving: false }, songs = new Map(), clips = new Map(), box = () => $('sheet-here'), el = (k) => box().querySelector(`[data-k="${k}"]`); let D = null, G = null, token = 0;
  const can = () => Boolean((metaOf(state.scoreName) || {}).here), mine = (f = state.scoreName) => recordings(f).find((r) => r.kind === 'mine');
  const tOf = (B, x) => { const i = clamp(Math.floor(x), 0, B.length - 2); return B[i] + (B[i + 1] - B[i]) * (x - i); }, qOf = (B, t) => { let i = 0, j = B.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (B[m] <= t) i = m; else j = m; } return i + clamp((t - B[i]) / (B[i + 1] - B[i] || 1), 0, 1); };
  const T = (b) => tOf(D.beats, (b - 1) * 4), END = () => D.bars + 1;
  async function api(path, body) { const r = await fetch(`/api/here/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' }), j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(tr.said(j.error) || `${tr(`서버 응답 ${r.status}`, `Server replied ${r.status}`)}`); return j; }
  async function load(f) { if (!songs.has(f)) songs.set(f, await api(`song?score=${encodeURIComponent(f)}`)); return songs.get(f); }

  // ── 소리. 25밀리초 겹쳐 바꾼다. 무음 스위치가 켜져 있어도 들리게 재생용이라고 알린다
  let ac = null; const P = { on: false, node: null, g: null, B: null, at: 0, off: 0, end: null, q: 0, wait: 0 };
  function wake() { if (!ac) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 없는 브라우저 */ } ac = new (window.AudioContext || window.webkitAudioContext)(); } if (ac.state !== 'running') ac.resume().catch(() => {}); }
  function sleep() { cut(0); P.on = false; const c = ac; ac = null; if (c) setTimeout(() => c.close().catch(() => {}), 80); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* 없는 브라우저 */ } }
  function cut(s = 0.025) { clearTimeout(P.wait); if (!P.node) return; const n = P.node, g = P.g, t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + s); n.onended = null; n.stop(t + s + 0.01); P.node = null; }
  function sound(c, x, end) { // 박 x 에서 튼다. c.beats 는 c.f 마디 첫 박부터의 시각
    wake(); cut(); const n = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + 0.005, B = c.beats, o = (c.f - 1) * 4; n.buffer = c.buf; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.025); n.connect(g); g.connect(ac.destination);
    const off = clamp(tOf(B, x - o), 0, c.buf.duration - 0.05); n.start(t, off); Object.assign(P, { on: true, node: n, g, B, o, at: t, off, end }); n.onended = () => { if (P.node === n) { P.node = null; replay(); } };
  }
  const now = () => (P.on && P.node ? P.o + qOf(P.B, P.off + Math.max(0, ac.currentTime - P.at)) : P.q);

  // ── 만들기
  const draft = () => ({ bars: [S.a, S.z], burst: S.burst, moves: S.pick.map((k) => ({ do: k, how: S.how[k] || 0 })) }), key = (p) => JSON.stringify([state.scoreName, p.bars, p.moves.length ? p.burst : 0, p.moves]), bare = () => ({ bars: [S.a, S.z], moves: [] });
  const cur = () => (S.pick.length ? clips.get(key(draft())) : null), orig = () => clips.get(key(bare())), voice = () => (S.side ? cur() : orig());
  async function fetchClip(p) { const k = key(p); if (clips.has(k)) return clips.get(k); const v = await api('make', { score: state.scoreName, patch: p }), r = await fetch(v.url); if (!r.ok) throw new Error(`${tr(`소리를 받지 못했습니다 (${r.status})`, `Could not load the sound (${r.status})`)}`); const b = await r.arrayBuffer(); wake(); const buf = await new Promise((ok, no) => { const q = ac.decodeAudioData(b, ok, no); if (q && q.catch) q.catch(no); }); const c = { ...v, buf }; clips.set(k, c); while (clips.size > 8) clips.delete(clips.keys().next().value); return c; }
  async function make() { // 고른 대로 만들고, 다 되면 바로 들려준다. 견줄 원래 대목도 이어서 받아 둔다
    const my = ++token, alive = () => my === token && S.on; S.err = ''; if (!S.pick.length) { S.busy = false; S.side = 0; if (P.on) play0(); face(); return; } wake();
    if (!cur()) { S.busy = true; bar(); }
    try { const c = await fetchClip(draft()); if (!alive() || !c) return; S.busy = false; S.side = 1; replay(true); face(); fetchClip(bare()).catch(() => {}); }
    catch (e) { if (alive()) { S.busy = false; S.err = navigator.onLine === false ? tr('인터넷이 끊겨 만들지 못했습니다. 연결되면 다시 눌러 주세요.', 'The internet was cut off, so it was not made. Press again when you are back online.') : `${tr(`만들지 못했습니다. 다시 눌러 주세요. (${e.message})`, `Could not make it. Press again. (${e.message})`)}`; face(); } }
  }
  const ends = () => { const c = voice(); return [Math.max(c.f - 1, S.a - 2) * 4, Math.min(c.to - 1, S.z) * 4]; };
  function replay(top) { clearTimeout(P.wait); if (!voice()) return; const run = () => { if (!S.on || !voice()) return; const [a, z] = ends(); sound(voice(), a, z); face(); }; if (top) run(); else { P.q = ends()[0]; cut(0.06); P.on = true; P.wait = setTimeout(run, 450); } } // 바꾼 대목 한 마디 앞부터, 한 마디 뒤까지 되풀이한다
  async function play0(x = null) { // 원래 대목. 아직 없으면 받아서 듣던 자리에서 잇는다
    const my = token, go = () => { if (my !== token || !S.on || S.side) return; const [a, z] = ends(); S.b0 = false; sound(orig(), x === null ? a : clamp(x, a, z - 0.5), z); face(); }; S.side = 0; wake(); if (orig()) { go(); return; } if (x !== null) P.q = x; cut(); P.on = true; S.b0 = true; bar();
    try { await fetchClip(bare()); go(); } catch (e) { S.b0 = false; if (my === token && S.on) { P.on = false; toast(tr('원래 소리를 받지 못했습니다. 다시 눌러 주세요.', 'Could not load the original sound. Press again.'), 4000); face(); } }
  }
  function side(i) { if (S.busy && i) return; const x = P.on ? now() : null; if (!i) { if (P.on) play0(x); else { S.side = 0; face(); } return; } if (!cur()) return; S.side = 1; if (P.on) { const [a, z] = ends(); sound(cur(), clamp(x, a, z - 0.5), z); } face(); }
  function stop() { P.q = now(); cut(); P.on = false; }

  // ── 화면
  function bar() {
    const c = cur(); el('ab').innerHTML = [[tr('원래', 'Original'), S.b0, true, '#d3d8e2'], [tr('바꾼 것', 'Changed'), S.busy, Boolean(c), '#e8b86d']].map(([n, b, can1, t], i) => `<button type="button" data-h="side" data-v="${i}" aria-pressed="${S.side === i && (i === 0 || Boolean(c))}" class="${b ? 'busy' : ''}" ${can1 && !(i && b) ? '' : 'disabled'} style="--c:${t}"><span>${b ? tr('만드는 중', 'Working') : n}</span></button>`).join('');
    el('play').innerHTML = `<svg viewBox="0 0 28 28"><path d="${P.on ? 'M8 6h4v16H8zM16 6h4v16h-4z' : 'M9 5.5v17l14-8.5z'}"/></svg>`; el('play').setAttribute('aria-label', P.on ? tr('잠시 멈춤', 'Pause') : tr('이 대목 듣기', 'Hear this part')); el('save').disabled = !c || S.saving; el('save').textContent = S.saving ? tr('내 버전에 넣는 중', 'Saving to my version') : tr('내 버전에 저장', 'Save to my version');
  }
  function face() {
    if (!S.on) return; const m = M.find((x) => x.k === S.cur), n = S.z - S.a, L = S.list; el('range').textContent = `${mm(T(S.a))} ~ ${mm(T(S.z))}`; box().querySelectorAll('[data-h=len]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === n)));
    box().querySelectorAll('.ht').forEach((b) => { const x = M.find((q) => q.k === b.dataset.v), on = S.pick.includes(x.k); b.setAttribute('aria-pressed', String(on)); b.querySelector('i').textContent = on && x.how ? x.how[S.how[x.k]] : ''; });
    const low = m && m.k === 'basso' && S.a < 26 && state.scoreName.includes('mountain-king'); el('how').innerHTML = S.err ? `<p>${esc(S.err)}</p>` : m ? `<p>${low ? tr('이 대목은 거의 낮은 악기만 연주합니다. 그래서 조금 커지기만 합니다', 'Almost only low instruments play here, so it will just get a little louder') : m.d}<em>${m.t}</em></p>${m.how ? `<div class="hseg" role="group" aria-label="${tr('정도', 'Amount')}">${m.how.map((h, i) => `<button type="button" data-h="how" data-v="${i}" aria-pressed="${S.how[m.k] === i}">${h}</button>`).join('')}</div>` : ''}` : `<p>${tr('하나를 누르면 이 대목만 다시 만들어 바로 들려줍니다. 여러 개를 함께 골라도 됩니다.', 'Press one and this part is remade and played right away. You can combine several.')}</p>`;
    box().querySelector('.hs').dataset.tab = S.tab; box().querySelectorAll('.htab button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === S.tab))); el('tab2').hidden = !L.length; el('tab2').textContent = `${tr(`바꾼 곳 ${L.length}`, `Changes ${L.length}`)}`;
    el('list').hidden = !L.length; el('list').innerHTML = L.length ? `<h3>${tr('바꾼 곳', 'Changes')}</h3><p>${tr('끄면 그 대목만 원래대로 돌아갑니다. 이름을 누르면 다시 고칩니다.', 'Turn one off and that part goes back to the original. Press its name to edit it again.')}</p>${L.map((p, i) => `<div class="hrow"><button class="w" type="button" data-h="edit" data-v="${i}"><span class="num">${mm(T(p.bars[0]))}</span><span>${esc(words(p))}</span></button><button class="rm" type="button" data-h="rm" data-v="${i}">${tr('지우기', 'Delete')}</button><button class="sw" type="button" role="switch" data-h="sw" data-v="${i}" aria-checked="${p.on !== false}" aria-label="${tr(`${esc(words(p))} 켜기`, `Turn on ${esc(words(p))}`)}"><i></i></button></div>`).join('')}` : ''; bar(); draw();
  }
  function draw() {
    if (!S.on || !state.parsed) return; const [g, W, H] = fit(el('view')), n = S.z - S.a, pad = Math.max(2, Math.round(n * 0.3)), range = S.drag ? S.drag.range : [T(Math.max(1, S.a - pad)), T(Math.min(END(), S.z + pad))], [t0, t1] = range, X = (s) => (s - t0) / (t1 - t0) * W, xa = X(T(S.a)), xz = X(T(S.z)), xb = X(T(S.burst)), hc = Math.min(250, Math.round(H * 0.4)), hn = H - hc - 8, N = state.parsed.notes, Y = (p) => hn - 6 - (p - 26) / 80 * (hn - 30), hold = S.pick.includes('meno-forte'); G = { range, W, xa, xz, xb, hold };
    g.fillStyle = 'rgba(232,184,109,.075)'; g.fillRect(xa, 0, xz - xa, H); for (let b = 1; b <= END(); b++) { const x = X(T(b)); if (x >= 0 && x <= W) { g.fillStyle = (b - 2) % 4 === 0 ? '#2a3040' : '#1a1e29'; g.fillRect(x, 0, 1, H); } }
    const ta = T(S.a) - 0.03, tz = T(S.z) - 0.03; for (let i = at(N, t0 - 3); i < N.length && N[i].start < t1; i++) { const m = N[i], x = X(m.start), w = Math.max(2.4, X(m.end) - x - 1); g.globalAlpha = m.start >= ta && m.start < tz ? 0.95 : 0.22; g.fillStyle = CAT[m.inst].tone; g.beginPath(); g.roundRect(x, Y(m.note) - 1.7, w, 3.4, 1.7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = '#0e1119'; g.fillRect(0, H - hc, W, hc); g.fillStyle = 'rgba(232,184,109,.075)'; g.fillRect(xa, H - hc, xz - xa, hc); // 소리 크기: 회색은 원래, 금색은 바꾼 것
    const yy = (d) => H - 7 - clamp((d + 48) / 36, 0.03, 1) * (hc - 16), path = (L, a, shut) => { g.beginPath(); L.forEach((d, i) => { const x = X(tOf(D.beats, (a - 1) * 4 + (i + 0.5) / 4)); if (i) g.lineTo(x, yy(d)); else g.moveTo(x, yy(d)); }); if (shut) { g.lineTo(X(T(a + L.length / 16)), H); g.lineTo(X(T(a)), H); g.closePath(); } }, c = !S.drag && cur();
    path(D.level, 1, true); g.fillStyle = 'rgba(152,162,179,.17)'; g.fill(); path(D.level, 1); g.strokeStyle = '#98a2b3'; g.globalAlpha = c && S.side ? 0.55 : 0.9; g.lineWidth = 1.4; g.stroke(); g.globalAlpha = 1;
    if (c) { path(c.level, S.a, true); g.fillStyle = 'rgba(232,184,109,.2)'; g.fill(); path(c.level, S.a); g.strokeStyle = '#e8b86d'; g.globalAlpha = S.side ? 1 : 0.45; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke(); g.globalAlpha = 1; }
    const ft = '-apple-system,"Noto Sans KR",sans-serif'; g.font = `400 11.5px ${ft}`; g.textAlign = 'left'; g.fillStyle = '#98a2b3'; g.fillText(tr('소리 크기', 'Loudness'), 10, H - hc + 18);
    if (hold) { g.setLineDash([3, 4]); g.strokeStyle = '#e8b86d'; g.lineWidth = 1; g.beginPath(); g.moveTo(xb, 24); g.lineTo(xb, H); g.stroke(); g.setLineDash([]); g.font = `600 12px ${ft}`; g.textAlign = 'center'; g.fillStyle = '#e8b86d'; g.beginPath(); g.roundRect(xb - 37, 4, 74, 21, 10.5); g.fill(); g.fillStyle = '#1a1408'; g.fillText(tr('터지는 곳', 'Climax'), xb, 19); }
    for (const x of [xa, xz]) { g.fillStyle = '#e8b86d'; g.fillRect(x - 1, 0, 2, H); g.beginPath(); g.roundRect(x - 7, hn / 2 - 17, 14, 34, 7); g.fill(); g.fillStyle = '#1a1408'; g.fillRect(x - 2.6, hn / 2 - 6, 1.3, 12); g.fillRect(x + 1.3, hn / 2 - 6, 1.3, 12); }
    if (P.on) { g.fillStyle = '#fff'; g.fillRect(X(tOf(D.beats, now())) - 1, 0, 2, H); }
  }
  function tick() { if (!S.on) return; requestAnimationFrame(tick); if (!P.on) return; if (P.node && now() >= P.end - 0.02) replay(); if (!S.drag) draw(); }

  // ── 손잡이: 양 끝과 터지는 곳은 마디에 붙어 움직인다. 가운데를 밀면 구간째 옮기고, 톡 누르면 그 자리부터 듣는다
  function moved() { S.burst = clamp(S.burst, S.a + 1, S.z - 1); token++; S.busy = false; if (S.pick.length) make(); else if (P.on) play0(); face(); }
  function hands() {
    const v = el('view'), at1 = (e) => { const r = v.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, near1 = (x) => Math.round(qOf(D.beats, G.range[0] + x / G.W * (G.range[1] - G.range[0])) / 4) + 1; let id = null;
    v.addEventListener('pointerdown', (e) => { if (e.button || id !== null || !G) return; e.preventDefault(); id = e.pointerId; try { v.setPointerCapture(id); } catch (_) { /* 시험용 신호 */ } const [x, y] = at1(e), a = Math.abs(x - G.xa), z = Math.abs(x - G.xz); let w = Math.min(a, z) < 24 ? (a < z ? 'a' : 'z') : 'pan'; if (G.hold && Math.abs(x - G.xb) < (y < 34 ? 44 : 16)) w = 'burst'; S.drag = { w, x, b: near1(x), a0: S.a, z0: S.z, u0: S.burst, range: G.range, go: false }; });
    v.addEventListener('pointermove', (e) => {
      const d = S.drag; if (!d) { if (e.pointerType === 'mouse' && G) { const [x] = at1(e); v.style.cursor = Math.min(Math.abs(x - G.xa), Math.abs(x - G.xz)) < 14 || (G.hold && Math.abs(x - G.xb) < 14) ? 'ew-resize' : 'pointer'; } return; } if (e.pointerId !== id) return; const [x] = at1(e); if (!d.go && Math.abs(x - d.x) < 6) return; d.go = true; const b = near1(x);
      if (d.w === 'a') S.a = clamp(b, Math.max(2, S.z - 16), S.z - 2); else if (d.w === 'z') S.z = clamp(b, S.a + 2, Math.min(END(), S.a + 16)); else if (d.w === 'burst') S.burst = clamp(b, S.a + 1, S.z - 1); else { const k = clamp(b - d.b, 2 - d.a0, END() - d.z0); S.a = d.a0 + k; S.z = d.z0 + k; S.burst = d.u0 + k; } S.burst = clamp(S.burst, S.a + 1, S.z - 1); el('range').textContent = `${mm(T(S.a))} ~ ${mm(T(S.z))}`; draw(); });
    const up = (e) => { const d = S.drag; if (!d || e.pointerId !== id) return; id = null; S.drag = null; if (d.go) { if (S.a !== d.a0 || S.z !== d.z0 || S.burst !== d.u0) moved(); else draw(); return; } if (e.type === 'pointerup' && d.w === 'pan') { const x = qOf(D.beats, d.range[0] + d.x / G.W * (d.range[1] - d.range[0])); if (S.side && cur()) { const [a, z] = ends(); sound(cur(), clamp(x, a, z - 1), z); face(); } else play0(x); } else draw(); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => v.addEventListener(n, up));
  }

  // ── 열고 닫기
  const inside = (t = state.t) => { const r = state.rec && state.rec.kind === 'mine' ? state.rec : null; return r && D ? r.patches.find((p) => p.on !== false && t >= T(p.bars[0]) && t < T(p.bars[1])) || null : null; };
  function edit(p) { Object.assign(S, { a: p.bars[0], z: p.bars[1], burst: p.burst, pick: p.moves.map((m) => m.do), how: Object.fromEntries(p.moves.map((m) => [m.do, m.how])), cur: p.moves[p.moves.length - 1].do, was: p, tab: 'how', side: 0 }); }
  async function open() {
    if (S.on || !can()) return; const score = state.scoreName; try { D = await load(score); } catch (e) { toast(navigator.onLine === false ? tr('여기 바꾸기는 인터넷에 연결돼 있을 때 쓸 수 있습니다.', '“Change this part” works when you are online.') : `${tr(`여기 바꾸기를 열지 못했습니다. (${e.message})`, `Could not open “Change this part”. (${e.message})`)}`, 5000); return; } if (score !== state.scoreName || !state.parsed) return;
    if (state.solo || soloWant) setSolo(null); S.back = state.playing; if (state.playing) audioEl.pause(); const p = inside(), b = Math.max(2, Math.floor(qOf(D.beats, state.t) / 4) + 1), a = Math.min(END() - 8, b - ((b - 2) % 4)), r = mine(), pc = pieceOf(score), v = pc && pc.files.find(([f]) => f === score);
    Object.assign(S, { on: true, a, z: a + 8, burst: a + 4, pick: [], cur: '', how: {}, side: 0, tab: 'how', busy: false, b0: false, err: '', was: null, drag: null, dirty: false, saving: false, list: r ? r.patches.map((x) => ({ ...x })) : [] }); if (p) edit(S.list.find((x) => x.bars[0] === p.bars[0]) || p);
    box().innerHTML = `<div class="here"><div class="hd"><span class="t"><b>${tr('여기 바꾸기', 'Change this part')}</b><span>${esc(pc ? pc.title : '')}${v ? ` · ${esc(v[1])}` : ''}</span></span><button class="link" type="button" data-h="close">${tr('닫기', 'Close')}</button></div>
      <div class="hm"><div class="hb"><canvas data-k="view" tabindex="0" role="img" aria-label="${tr('잡은 구간의 음표와 소리 크기. 왼쪽 오른쪽 화살표로 구간을 한 마디씩 옮깁니다', 'Notes and loudness of the chosen bars. Use the left and right arrows to move by one bar')}"></canvas></div>
      <div class="hr"><b class="num" data-k="range"></b><span class="hl" role="group" aria-label="${tr('구간 길이', 'Length')}">${[4, 8, 16].map((n) => `<button type="button" data-h="len" data-v="${n}">${tr(`${n}마디`, `${tr.n(n, 'bar')}`)}</button>`).join('')}</span></div>
      <div class="hp"><button class="pl" type="button" data-k="play" data-h="play"></button><div class="cseg" data-k="ab" role="group" aria-label="${tr('바꿔 듣기', 'Switch what you hear')}"></div></div></div>
      <div class="hs" data-tab="how"><div class="htab"><button type="button" data-h="tab" data-v="how">${tr('어떻게 바꿀까요', 'How should it change?')}</button><button type="button" data-h="tab" data-v="list" data-k="tab2" hidden></button></div><div class="hg">${M.map((m) => `<button class="ht" type="button" data-h="pick" data-v="${m.k}"><svg viewBox="0 0 44 26" aria-hidden="true">${m.svg}</svg><span>${m.n}</span><i></i></button>`).join('')}</div><div class="hh" data-k="how"></div><button class="btn save" type="button" data-k="save" data-h="save"></button><div class="hq scroll" data-k="list" hidden></div></div></div>`;
    openSheet('sheet-here'); document.body.classList.add('comparing'); const f = box().firstElementChild; f.tabIndex = -1; f.focus({ preventScroll: true }); hands(); if (S.ro) S.ro.disconnect(); S.ro = new ResizeObserver(() => draw()); S.ro.observe(el('view')); lock(); face(); requestAnimationFrame(tick); if (S.pick.length) make();
  }
  function shut() { token++; if (P.on) stop(); S.on = false; sleep(); if (S.ro) S.ro.disconnect(); document.body.classList.remove('comparing'); closeSheet('sheet-here'); box().innerHTML = ''; }
  async function close() { // 끄고 켠 것이 있으면 내 버전을 다시 잇고 닫는다
    if (!S.on || S.saving) return; if (S.dirty) { await commit(S.list, null); return; } const on = S.back; shut(); if (on) startAudio(); renderNow(true); mediaInfo();
  }
  function save() { const n = draft(), hit = S.list.filter((p) => p !== S.was && p.bars[0] < n.bars[1] && n.bars[0] < p.bars[1]); commit([...S.list.filter((p) => p !== S.was && !hit.includes(p)), n], n, hit.length); }
  async function commit(list, fresh, over = 0) {
    S.saving = true; const score = state.scoreName; stop(); bar(); const t = state.t, was = S.back, onMine = state.rec && state.rec.kind === 'mine';
    try { const { rec } = await api('save', { score, patches: list }); state.store.recordings[score] = [...(rec ? [rec] : []), ...recordings(score).filter((r) => r.kind !== 'mine')]; learn(); S.saving = false; shut();
      if (rec && (fresh || onMine)) { heardFrom(`${score}|mine`); await openScore(score, { recId: 'mine', play: Boolean(fresh) || was, at: fresh ? T(Math.max(1, fresh.bars[0] - 2)) : t }); } else if (!rec && onMine) await openScore(score, { play: was, at: t }); else { renderHead(); renderNow(true); drawMap(); if (was) startAudio(); }
      toast(fresh ? (over ? `${tr(`저장했습니다. 겹치는 바꾼 곳 ${over}개를 대신합니다.`, `Saved. It replaces ${tr.n(over, 'overlapping change')}.`)}` : tr('내 버전에 저장했습니다. 바꾼 대목 두 마디 앞부터 들려드립니다.', 'Saved to my version. It plays from two bars before the change.')) : rec ? tr('내 버전을 고쳤습니다.', 'My version is updated.') : tr('바꾼 곳을 모두 지워 내 버전도 없앴습니다.', 'All changes are gone, so my version was removed too.'), 4000);
    } catch (e) { S.saving = false; if (S.on) { S.err = `${tr(`저장하지 못했습니다. 다시 눌러 주세요. (${e.message})`, `Could not save. Press again. (${e.message})`)}`; S.tab = 'how'; face(); } }
  }
  function learn() { for (const L of Object.values(state.store.recordings || {})) for (const r of L) if (r.kind === 'mine' && r.small && window.Offline) window.Offline.learn(r.audioFile, r.small); if (window.Offline && window.Offline.followAll) window.Offline.followAll(); } // 작은 소리로 듣는 폰이면 내 버전도 작은 것을 받는다
  function lock() { if (!('mediaSession' in navigator)) return; try { navigator.mediaSession.setActionHandler('play', () => { if (S.on && !P.on) toggle(); }); navigator.mediaSession.setActionHandler('pause', () => { if (S.on && P.on) toggle(); }); ['previoustrack', 'nexttrack', 'seekto'].forEach((n) => navigator.mediaSession.setActionHandler(n, null)); } catch (e) { /* 없는 브라우저 */ } }
  function toggle() { wake(); if (P.on) { stop(); face(); return; } P.on = true; if (S.side && cur()) replay(true); else play0(); face(); }
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target; if (!t) return; if (t.closest('[data-act=here]')) { open(); return; } const b = S.on && t.closest('#sheet-here [data-h]'); if (!b || b.disabled || S.saving) return; const h = b.dataset.h, v = b.dataset.v;
    if (h === 'close') close(); else if (h === 'save') save(); else if (h === 'tab') { S.tab = v; face(); } else if (h === 'side') side(Number(v)); else if (h === 'play') toggle();
    else if (h === 'pick') { if (S.pick.includes(v) && S.cur === v) { S.pick = S.pick.filter((x) => x !== v); S.cur = S.pick[S.pick.length - 1] || ''; make(); } else if (S.pick.includes(v)) S.cur = v; else { S.pick.push(v); S.cur = v; if (S.how[v] === undefined) S.how[v] = M.find((x) => x.k === v).how ? 1 : 0; make(); } face(); }
    else if (h === 'how') { S.how[S.cur] = Number(v); make(); face(); } else if (h === 'len') { const n = Number(v); S.z = Math.min(END(), S.a + n); S.a = Math.max(2, S.z - n); S.burst = S.a + (n >> 1); moved(); }
    else if (h === 'edit') { stop(); edit(S.list[v]); make(); face(); } else if (h === 'sw') { const p = S.list[v]; p.on = p.on === false; S.dirty = true; face(); } else if (h === 'rm') { const p = S.list.splice(v, 1)[0]; if (S.was === p) S.was = null; S.dirty = true; if (!S.list.length) S.tab = 'how'; face(); }
  });
  window.addEventListener('keydown', (e) => { // 이 화면이 열려 있는 동안에는 평소 화면의 단축키가 듣지 않게 먼저 받는다
    if (!S.on || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (e.key === 'Escape') close(); else if (e.key === ' ' && !(e.target.matches && e.target.matches('#sheet-here button:focus-visible:not([data-k=play])'))) toggle(); else if (k) { if (S.a + k >= 2 && S.z + k <= END()) { S.a += k; S.z += k; S.burst += k; moved(); } } else return; e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.on && ac && P.on && ac.state !== 'running') ac.resume().catch(() => {}); });
  // 평소 화면에서 쓰는 것: 지금 대목이 바꾼 곳이면 그 이름, 곡 지도에 칠할 자리
  const spans = () => { const r = mine(); if (!r || !can()) return []; if (!D || !songs.has(state.scoreName)) { load(state.scoreName).then((x) => { D = x; drawMap(); renderNow(true); }).catch(() => {}); return []; } D = songs.get(state.scoreName); return state.rec && state.rec.kind === 'mine' ? r.patches.filter((p) => p.on !== false).map((p) => [T(p.bars[0]), T(p.bars[1])]) : []; };
  return { can, open, close, learn, spans, PEN, name: () => { const p = inside(); return p ? words(p) : ''; }, get on() { return S.on; }, _: { S, P, clips, now, cur, orig, get D() { return D; } } };
})();
