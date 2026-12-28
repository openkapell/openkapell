// 버전 비교 (2026-12-24 마루): 길이가 같은 두 버전을 같은 자리에서 바꿔 듣고, 다른 음만 색으로 보고, 이상한 곳에 동그라미를 친다.
// 평소 화면의 소리(audioEl)는 멈춰 두고 여기서는 따로 소리를 낸다. 닫으면 듣던 자리와 고른 버전으로 돌아간다.
// 동그라미는 그 버전의 메모로 바로 저장된다: memos[파일] = [{ id, time, insts, text, mark: { a, b, lo, hi, g, n, d, why, P } }]
window.Compare = (() => {
  const TONE = ['#6fb7ff', '#e8b86d', '#83dc8c', '#d7a6ff'], PEN = '#ff7a6b', LOST = 0.12; // 같은 악기의 같은 음이 0.12초 안에 없으면 그 버전에만 있는 음
  const WHY = [tr('너무 커요', 'Too loud'), tr('너무 작아요', 'Too quiet'), tr('음이 이상해요', 'Wrong note'), tr('소리가 거칠어요', 'Harsh sound'), tr('늦어요', 'Late'), tr('이 버전이 좋아요', 'I prefer this version')];
  const S = { on: false, V: [], cur: 0, prev: 1, t: 0, play: false, only: true, finger: false, loop: null, line: null, dirty: true, span: [36, 92], timer: 0 };
  const box = () => $('sheet-cmp'), el = (k) => box().querySelector(`[data-k="${k}"]`), dur = () => { const p = S.V[S.cur] && S.V[S.cur].p; return p ? p.durationSec : 1; };

  // ── 비교할 수 있는 버전: 악보로 만든 것 가운데 길이가 0.6초 안으로 같은 것
  function mates(p) {
    if (!p) return []; const d = (state.data[state.scoreName] || {}).dur, L = p.files.filter(([f]) => { const x = (state.data[f] || {}).dur; return d && x && Math.abs(x - d) < 0.6 && soundOf(f); });
    return L.length > 1 && L.some(([f]) => f === state.scoreName) ? L.map(([f, n], i) => { const v = LIB.versionOf(f); return { f, icon: v.icon || '', label: v.kind === 'agent' ? twinName(p, f) || v.who : L.filter(([x]) => LIB.versionOf(x).kind === 'score').length > 1 ? n : tr('오리지널', 'As written'), tone: TONE[i % TONE.length] }; }) : [];
  }
  const can = (p) => state.mode === 'orchestra' && mates(p).length > 1;
  function soundOf(f) { const m = metaOf(f), by = (m && m.synthByPiano) || {}, x = m && (by[state.preset] || by.steinway || m.synthFile); const u = x ? PKG.sound(x) || `/api/audio/${encodeURIComponent(x)}` : ''; return u && window.Offline ? window.Offline.pick(u) : u; }

  // ── 소리: 듣는 버전과 견줄 버전을 함께 틀고 한쪽만 들리게 한다. 그래서 바꾸는 순간에 끊기지 않는다
  // 숨기는 쪽을 음소거(muted)하지 않고 볼륨을 0으로 둔다. iOS 27.3 사파리는 소리를 끈 채 트는 곡을 바로 끝난 것으로 쳐서 비교가 0:00에 멈췄다(2026-12-28, 이력 142절).
  // 아이폰은 볼륨을 바꾸지 못하게 한다(BOTH 가 거짓). 거기서는 듣는 쪽만 틀고, 바꿀 때는 새 버전이 준비된 뒤에 앞의 것을 멈춘다
  // 바꾼 값은 조금 뒤에 다시 읽어야 한다. 아이폰은 바로 읽으면 바뀐 값을 주고 2ms 뒤에 1로 되돌린다(시뮬레이터에서 잼)
  let BOTH = false; { const a = document.createElement('audio'); a.volume = 0.5; setTimeout(() => { BOTH = a.volume === 0.5; }, 500); }
  const quiet = (v, on) => { v.a.volume = on ? 0 : 1; };
  function track(v) {
    if (v.a) return v; const a = v.a = new Audio(); a.preload = 'auto'; quiet(v, true); v.raw = true; v.want = null; const u = soundOf(v.f), src = window.Offline ? window.Offline.src(u) : u;
    if (window.Trial && src === u && !u.startsWith('blob:')) window.Trial.sound(a, u).then((on) => on && S.on && S.play && (BOTH ? pair().includes(v) : v === S.V[S.cur]) && go(v)).catch(() => a.dispatchEvent(new Event('error'))); else a.src = src; // 체험판은 다 받아서 튼다(trial.js). 받는 사이에 다른 버전을 골랐으면 틀지 않는다
    a.addEventListener('canplay', () => land(v)); a.addEventListener('ended', () => { if (v === S.V[S.cur] && S.play) { pause(); if (S.t > dur() - 8) S.t = 0; S.dirty = true; } });
    a.addEventListener('error', () => { if (S.on && v === S.V[S.cur]) toast(tr('소리를 불러오지 못했습니다. 연결을 확인해 주세요.', 'Could not load the sound. Please check your connection.'), 5000); }); return v;
  }
  function land(v) { v.raw = false; if (v.want === null) return; const w = v.want; v.want = null; if (Math.abs(v.a.currentTime - w) > 0.04) v.a.currentTime = w; }
  function put(v, x) { if (v.a.readyState < 3 && (v.raw || v.a.seeking)) v.want = x; else { v.want = null; v.a.currentTime = x; } } // 아이폰은 준비되기 전에 자리를 옮기면 고장 난다
  const ready = (v) => v.a && v.want === null && v.a.readyState >= 3 && !v.a.seeking;
  const go = (v) => { const q = v.a.play(); if (q) q.catch((e) => { if (e.name === 'NotAllowedError' && v === S.V[S.cur]) { S.play = false; face(); toast(tr('준비됐습니다. 재생을 눌러 주세요.', 'Ready. Press play.')); } }); };
  const now = () => { const v = S.V[S.cur]; return S.play && ready(v) ? v.a.currentTime : S.t; };
  function pair() { return [S.V[S.cur], S.V[S.prev]].filter((v, i, L) => v && L.indexOf(v) === i); }
  function start() {
    if (S.t > dur() - 0.4) S.t = 0; S.play = true;
    pair().forEach((v) => { track(v); v.a.playbackRate = 1; quiet(v, v !== S.V[S.cur]); if (v.raw || Math.abs(v.a.currentTime - S.t) > 0.04) put(v, S.t); if (v === S.V[S.cur] && v.want !== null) hushTill(v); if (BOTH || v === S.V[S.cur]) go(v); }); face();
  }
  function hushTill(v) { quiet(v, true); const f = () => { if (!ready(v)) return; ['seeked', 'canplay', 'playing', 'timeupdate'].forEach((n) => v.a.removeEventListener(n, f)); if (S.V[S.cur] === v) quiet(v, false); }; ['seeked', 'canplay', 'playing', 'timeupdate'].forEach((n) => v.a.addEventListener(n, f)); }
  function pause() { S.t = now(); S.play = false; S.V.forEach((v) => { if (v.a) v.a.pause(); }); face(); }
  function seekTo(x) { S.t = clamp(x, 0, dur() - 0.05); S.V.forEach((v) => { if (v.a && (S.play || !v.raw)) put(v, S.t); }); S.dirty = true; }
  function keep() { // 두 소리의 시각을 맞춘다. 조금 어긋나면 안 들리는 쪽의 빠르기를 살짝 바꾸고, 많이 어긋나면 옮긴다
    if (!S.play || !BOTH) return; const [A, B] = pair(); if (!B || !ready(A)) return; if (B.a.paused) { put(B, A.a.currentTime + 0.1); go(B); return; } if (!ready(B)) return;
    const d = B.a.currentTime - A.a.currentTime; if (Math.abs(d) > 0.45) put(B, A.a.currentTime + 0.12); else B.a.playbackRate = Math.abs(d) < 0.02 ? 1 : d > 0 ? 0.95 : 1.05;
  }
  function choose(i) {
    if (i === S.cur || !S.V[i]) return; const A = S.V[S.cur], B = S.V[i], at = now(); S.t = at; S.prev = S.cur; S.cur = i; S.V.forEach((v) => { if (v.a && v !== A && v !== B) v.a.pause(); });
    if (S.play) {
      track(B); B.a.playbackRate = 1; const swap = () => { quiet(B, false); quiet(A, true); if (!BOTH) S.V.forEach((v) => { if (v.a && v !== B) v.a.pause(); }); };
      if (ready(B) && !B.a.paused && Math.abs(B.a.currentTime - at) < 0.08) swap(); else { put(B, at + 0.05); go(B); let done = false; const f = () => { if (done || !ready(B)) return; done = true; if (S.V[S.cur] === B) swap(); }; ['seeked', 'canplay', 'playing', 'timeupdate'].forEach((n) => B.a.addEventListener(n, f)); setTimeout(() => ['seeked', 'canplay', 'playing', 'timeupdate'].forEach((n) => B.a.removeEventListener(n, f)), window.Trial ? 180000 : 15000); }
    }
    load(); heads(); S.dirty = true;
  }

  // ── 다른 음 찾기
  function diff(A, B) { // A의 음마다 1: A에만 있음
    A.d = A.d || {}; if (A.d[B.f]) return A.d[B.f]; const M = new Map(), any = new Map(), has = new Set(B.p.instruments.map((x) => x.id)), add = (m, k, s) => { const L = m.get(k); if (L) L.push(s); else m.set(k, [s]); };
    for (const n of B.p.notes) { add(M, `${n.inst}|${n.note}`, n.start); add(any, n.note, n.start); }
    const near = (L, s) => { if (!L) return false; let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m] < s) a = m + 1; else b = m; } return (a < L.length && L[a] - s < LOST) || (a > 0 && s - L[a - 1] < LOST); };
    const F = new Uint8Array(A.p.notes.length); let c = 0; A.p.notes.forEach((n, i) => { if (!near(has.has(n.inst) ? M.get(`${n.inst}|${n.note}`) : any.get(n.note), n.start)) { F[i] = 1; c++; } }); F.count = c; return (A.d[B.f] = F); // 악기가 바뀐 편곡은 높이만 본다
  }
  async function load() { // 듣는 버전과 견줄 버전의 악보
    const need = pair().filter((v) => !v.p); if (need.length) { try { await Promise.all(need.map(async (v) => { v.p = v.f === state.scoreName && state.parsed ? state.parsed : await fetchParsed(v.f); let m = 0; for (const n of v.p.notes) m = Math.max(m, n.end - n.start); v.max = Math.min(30, m); })); } catch (e) { toast(e.message); return; } }
    if (!S.on) return; let lo = 127, hi = 0; S.V.forEach((v) => { if (v.p) for (const n of v.p.notes) { if (n.note < lo) lo = n.note; if (n.note > hi) hi = n.note; } }); if (hi) S.span = [lo - 1, hi + 1]; tips(); marks(); S.dirty = true; S.strip = '';
  }

  // ── 그림
  const win = (W) => clamp(W / 118, 4.2, 9), geo = () => { const c = el('ink'); return { W: c.clientWidth, H: c.clientHeight, w: win(c.clientWidth) }; };
  const px = (s, t, G) => G.W * 0.25 + (s - t) * G.W / G.w, py = (p, H) => H - 14 - (p - S.span[0]) * (H - 44) / (S.span[1] - S.span[0]);
  const ts = (x, t, G) => t + (x - G.W * 0.25) * G.w / G.W, pp = (y, H) => S.span[0] + (H - 14 - y) * (S.span[1] - S.span[0]) / (H - 44);
  function rows(g, v, o, t0, t1, t, X, Y, r, ghost) { // v의 음을 그린다. ghost: 저쪽에만 있는 음의 테두리만
    if (!v || !v.p) return; const N = v.p.notes, F = o && o.p ? diff(v, o) : null;
    for (let i = at(N, t0 - v.max); i < N.length && N[i].start < t1; i++) {
      const n = N[i]; if (n.end < t0 || (ghost && !F[i])) continue; const x = X(n.start), w = Math.max(r * 2, X(n.end) - x - 1.5), y = Y(n.note), lit = n.start <= t && n.end > t; g.beginPath(); g.roundRect(x, y - r, w, r * 2, r);
      if (ghost) { g.globalAlpha = 0.8; g.strokeStyle = v.tone; g.stroke(); continue; }
      if (!S.only) { g.globalAlpha = lit ? 1 : 0.5; g.fillStyle = CAT[n.inst].tone; } else if (F && F[i]) { g.globalAlpha = 1; g.fillStyle = v.tone; } else { g.globalAlpha = lit ? 0.75 : 0.28; g.fillStyle = '#aeb8cc'; } g.fill();
    } g.globalAlpha = 1;
  }
  function both(g, v, o, t0, t1, t, X, Y, r) { rows(g, v, o, t0, t1, t, X, Y, r); if (S.only && o && o.p && v && v.p) { g.lineWidth = 1.4; g.setLineDash([3, 3]); rows(g, o, v, t0, t1, t, X, Y, r, true); g.setLineDash([]); } }
  function pen(g, P, X, Y, w) { g.strokeStyle = PEN; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); P.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.stroke(); }
  function frame() {
    if (!S.on) return; requestAnimationFrame(frame); const t = now(); if (S.play && S.loop && t > S.loop[1]) { seekTo(S.loop[0]); return; } if (!S.play && !S.dirty) return; S.dirty = false; if (S.play) S.t = t;
    const cv = el('view'); if (!cv.clientWidth) return; const [g, W, H] = fit(cv), G = { W, H, w: win(W) }, X = (s) => px(s, t, G), Y = (p) => py(p, H), t0 = t - G.w * 0.25, t1 = t + G.w * 0.75, V = S.V[S.cur];
    both(g, V, S.V[S.prev], t0, t1, t, X, Y, H < 330 ? 2.8 : 3.4); g.fillStyle = '#e8b86d'; g.fillRect(W * 0.25 - 0.75, 0, 1.5, H);
    const [k] = fit(el('ink')); for (const m of all()) if (m.mark.b > t0 && m.mark.a < t1 && m.f === V.f) pen(k, m.mark.P, X, Y, 3); if (S.line) pen(k, S.line, X, Y, 3.5);
    el('time').textContent = mm(t); bar(t);
  }
  function bar(t) { // 곡 전체: 다른 음의 비율이 높은 곳이 길고 진하다. 동그라미 친 곳은 붉은 테두리
    const cv = el('bar'), D = dur(), [g, W, H] = fit(cv), c = H / 2, A = S.V[S.cur], B = S.V[S.prev];
    if (A.p && B && B.p) { const key = `${A.f}|${B.f}|${W}`; if (S.strip !== key) { S.strip = key; const n = Math.floor(W / 3), make = (v, o) => { const L = new Float32Array(n), T = new Float32Array(n), F = diff(v, o); v.p.notes.forEach((x, i) => { const k = Math.min(n - 1, Math.floor(x.start / D * n)); T[k]++; if (F[i]) L[k]++; }); return L.map((x, k) => (x ? Math.min(1, 0.08 + x / T[k] * 1.6) : 0)); }; S.bins = [make(A, B), make(B, A)]; }
      S.bins.forEach((L, j) => { g.fillStyle = (j ? B : A).tone; L.forEach((x, i) => { if (!x) return; g.globalAlpha = 0.3 + 0.7 * x; const h = 2 + 11 * x; g.fillRect(i * 3, j ? c + 3 : c - 3 - h, 2, h); }); }); g.globalAlpha = 1; }
    g.fillStyle = '#2a3040'; g.fillRect(0, c - 2, W, 4); g.fillStyle = '#e8b86d'; g.fillRect(0, c - 2, t / D * W, 4); g.strokeStyle = PEN; g.lineWidth = 2; for (const m of all()) { const x = m.mark.a / D * W, w = Math.max(9, (m.mark.b - m.mark.a) / D * W); g.beginPath(); g.roundRect(clamp(x - 1, 1, W - w - 1), c - 8, w, 16, 7); g.stroke(); }
    g.fillStyle = '#fff'; g.fillRect(clamp(t / D * W - 1, 0, W - 2), 3, 2, H - 6); cv.setAttribute('aria-valuemax', Math.round(D)); cv.setAttribute('aria-valuenow', Math.round(t)); cv.setAttribute('aria-valuetext', mm(t));
  }

  // ── 표시(동그라미)
  const all = () => S.V.flatMap((v) => (state.store.memos[v.f] || []).filter((m) => m.mark && !m.good && Array.isArray(m.mark.P) && m.mark.P.length).map((m) => ({ ...m, mark: { ...m.mark, why: m.mark.why || [] }, f: v.f }))).sort((a, b) => a.mark.a - b.mark.a);
  const span = (m) => (mm(m.a) === mm(m.b) ? mm(m.a) : `${mm(m.a)}~${mm(m.b)}`), words = (v, m) => `${tr(`${m.why.length ? m.why.map((i) => WHY[i]).join(', ') : tr('이상한 곳', 'Something is off')} (${v.label} 버전 ${span(m)}, 동그라미 안의 음 ${m.n}개${m.d ? `${tr(`, 그중 ${m.d}개는 이 버전에만 있음`, `, ${m.d} only in this version`)}` : ''})`, `${m.why.length ? m.why.map((i) => WHY[i]).join(', ') : tr('이상한 곳', 'Something is off')} (${v.label} version, ${span(m)}, ${tr.n(m.n, 'note')} circled${m.d ? `${tr(`, 그중 ${m.d}개는 이 버전에만 있음`, `, ${m.d} only in this version`)}` : ''})`)}`;
  function add(P) {
    const V = S.V[S.cur]; if (!V.p) return; const a = Math.max(0, Math.min(...P.map((p) => p[0]))), b = Math.min(dur(), Math.max(...P.map((p) => p[0]))), lo = Math.min(...P.map((p) => p[1])), hi = Math.max(...P.map((p) => p[1])); if (b - a < 0.05 || hi - lo < 0.5) return;
    const O = S.V[S.prev], F = O && O.p ? diff(V, O) : null, c = new Map(); let n = 0, d = 0; const N = V.p.notes; for (let i = at(N, a - V.max); i < N.length && N[i].start < b; i++) { const x = N[i]; if (x.end <= a || x.note < lo || x.note > hi) continue; n++; if (F && F[i]) d++; c.set(x.inst, (c.get(x.inst) || 0) + 1); }
    const step = Math.max(1, Math.ceil(P.length / 48)), Q = P.filter((_, i) => i % step === 0 || i === P.length - 1).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 10) / 10]), mark = { a: Math.round(a * 100) / 100, b: Math.round(b * 100) / 100, lo: Math.round(lo), hi: Math.round(hi), g: O ? O.f : '', n, d, why: [], P: Q };
    const item = { id: newId(), time: Math.round(a * 10) / 10, insts: [...c.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([i]) => CAT[i].name).join(' + ') || tr('음이 없는 자리', 'No notes here'), text: words(V, mark), mark };
    mutateStore('memos', V.f, (l) => withItem(l, item, true)); marks(item.id);
  }
  function reason(id, i) { const m = all().find((x) => x.id === id); if (!m) return; const V = S.V.find((v) => v.f === m.f), why = m.mark.why.includes(i) ? m.mark.why.filter((x) => x !== i) : [...m.mark.why, i].sort(), mark = { ...m.mark, why }; mutateStore('memos', m.f, (l) => l.map((x) => (x.id === id ? { ...x, text: words(V, mark) + (x.note ? ` · ${x.note}` : ''), mark } : x))); marks(); }
  function drop(id) { const m = all().find((x) => x.id === id); if (!m) return; mutateStore('memos', m.f, (l) => l.filter((x) => x.id !== id)); S.loop = null; marks(); }
  function hear(id) { const m = all().find((x) => x.id === id); if (!m) return; const i = S.V.findIndex((v) => v.f === m.f), was = S.loopId === id && S.play; if (S.play) pause(); if (was) { S.loop = null; S.loopId = ''; marks(); return; } if (i !== S.cur) choose(i); S.loop = [Math.max(0, m.mark.a - 0.8), Math.min(dur() - 0.1, m.mark.b + 0.8)]; S.loopId = id; seekTo(S.loop[0]); start(); marks(); }
  function marks(fresh) {
    if (!S.on) return; const L = all(), top = el('list').scrollTop; S.dirty = true; el('none').hidden = L.length > 0; el('copy').hidden = !L.length;
    el('list').innerHTML = L.map((m) => { const V = S.V.find((v) => v.f === m.f); return `<div class="mk" data-id="${esc(m.id)}"><button class="go" type="button" data-c="hear" aria-label="${tr(`${span(m.mark)} 되풀이 듣기`, `Repeat ${span(m.mark)}`)}" aria-pressed="${S.loopId === m.id && S.play}"><canvas></canvas></button><b>${span(m.mark)}<span style="color:${V.tone}">${esc(V.label)}</span></b><span class="w">${tr(`${esc(m.insts)} · 음 ${esc(m.mark.n)}개${m.mark.d ? `${tr(`, 그중 ${esc(m.mark.d)}개는 이 버전에만 있음`, `, ${esc(m.mark.d)} only in this version`)}` : ''}`, `${esc(m.insts)} · ${tr.n(esc(m.mark.n), 'note')}${m.mark.d ? `${tr(`, 그중 ${esc(m.mark.d)}개는 이 버전에만 있음`, `, ${esc(m.mark.d)} only in this version`)}` : ''}`)}</span><div class="q">${WHY.map((w, i) => `<button type="button" data-c="why" data-i="${i}" aria-pressed="${m.mark.why.includes(i)}">${w}</button>`).join('')}<button class="rm" type="button" data-c="drop">${tr('지우기', 'Delete')}</button></div></div>`; }).join('');
    el('list').scrollTop = top; if (fresh) { const e = el('list').querySelector(`[data-id="${fresh}"]`); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    L.forEach((m) => { const e = el('list').querySelector(`[data-id="${CSS.escape(m.id)}"] canvas`), V = S.V.find((v) => v.f === m.f), O = S.V.find((v) => v.f === m.mark.g); if (!e || !V.p) return; const [g, W, H] = fit(e), z = Math.max(0.3, (m.mark.b - m.mark.a) * 0.25), a = m.mark.a - z, b = m.mark.b + z, l = m.mark.lo - 4, h = m.mark.hi + 4, X = (s) => (s - a) / (b - a) * W, Y = (p) => H - (p - l) / (h - l) * H; both(g, V, O, a, b, -1, X, Y, 2.4); pen(g, m.mark.P, X, Y, 2.5); });
  }
  async function copy() { const p = pieceOf(state.scoreName), s = `${tr(`## ${p ? p.title : ''} 비교하며 표시한 곳\n\n${all().map((m) => `- **[${span(m.mark)} · ${m.insts}]** ${m.text}`).join('\n')}`, `## Marks from comparing ${p ? p.title : ''}\n\n${all().map((m) => `- **[${span(m.mark)} · ${m.insts}]** ${m.text}`).join('\n')}`)}`; try { await navigator.clipboard.writeText(s); toast(tr('표시한 곳을 복사했습니다.', 'Marks copied.')); } catch (e) { toast(tr('이 브라우저에서는 복사할 수 없습니다.', 'This browser cannot copy.')); } }

  // ── 화면
  function face() { const e = el('play'); if (!e) return; e.innerHTML = `<svg viewBox="0 0 28 28"><path d="${S.play ? 'M8 6h4v16H8zM16 6h4v16h-4z' : 'M9 5.5v17l14-8.5z'}"/></svg>`; e.setAttribute('aria-label', S.play ? tr('잠시 멈춤', 'Pause') : tr('재생', 'Play')); S.dirty = true; }
  function heads() { el('seg').innerHTML = S.V.map((v, i) => `<button type="button" data-c="ver" data-i="${i}" aria-pressed="${i === S.cur}" style="--c:${v.tone}">${v.icon ? `<span aria-hidden="true">${v.icon}</span>` : ''}${esc(v.label)}</button>`).join(''); tips(); }
  function tips() { const A = S.V[S.cur], B = S.V[S.prev], e = el('tip'); if (!A.p || !B || !B.p) { e.textContent = tr('악보를 견주고 있습니다.', 'Comparing the scores.'); return; } const x = diff(A, B).count, y = diff(B, A).count; e.innerHTML = !S.only ? tr('악기 색으로 보고 있습니다.', 'Showing instrument colors.') : x + y === 0 ? tr('두 버전의 음은 모두 같습니다. 소리만 다릅니다.', 'Both versions have the same notes. Only the sound differs.') : `<b style="color:${A.tone}">${tr(`${esc(A.label)}에만 ${x.toLocaleString()}개</b>`, `${x.toLocaleString()} only in ${esc(A.label)}</b>`)}<b class="only2" style="color:${B.tone}">${tr(`${esc(B.label)}에만 ${y.toLocaleString()}개</b>`, `${y.toLocaleString()} only in ${esc(B.label)}</b>`)}`; }
  function open() {
    if (S.on) return; const p = pieceOf(state.scoreName), L = mates(p); if (L.length < 2) return; if (state.solo || soloWant) setSolo(null); S.back = state.playing; if (state.playing) audioEl.pause();
    Object.assign(S, { on: true, V: L, cur: L.findIndex((v) => v.f === state.scoreName), t: state.t, play: false, loop: null, loopId: '', line: null, dirty: true, strip: '' }); S.prev = S.cur ? 0 : 1;
    box().innerHTML = `<div class="cmp"><div class="hd"><span class="t"><b>${tr('버전 비교', 'Compare versions')}</b><span>${esc(p.title)}</span></span><div class="cseg" data-k="seg" role="group" aria-label="${tr('듣는 버전', 'Version playing')}"></div><button class="link" type="button" data-c="close">${tr('닫기', 'Close')}</button></div>
      <div class="main"><div class="board"><canvas data-k="view" role="img" aria-label="${tr('두 버전의 음표. 한쪽에만 있는 음은 그 버전의 색으로 보인다', 'Notes of both versions. Notes found in only one are shown in that version’s color')}"></canvas><canvas data-k="ink" aria-hidden="true"></canvas><span class="tip" data-k="tip"></span></div>
      <div class="ctl"><button class="pl" type="button" data-k="play" data-c="play"></button><span class="num" data-k="time">0:00</span><canvas data-k="bar" role="slider" tabindex="0" aria-label="${tr('들을 자리', 'Position')}" aria-valuemin="0"></canvas></div>
      <div class="opt"><button type="button" data-c="only" aria-pressed="${S.only}">${tr('다른 음만 색칠', 'Color only the differences')}</button><button type="button" data-c="finger" aria-pressed="${S.finger}">${tr('손가락으로 표시', 'Mark with a finger')}</button></div></div>
      <div class="marks"><h2>${tr('표시한 곳', 'Marks')}</h2><p data-k="none">${tr('이상한 곳에 동그라미를 쳐 보세요. 펜은 바로 그려지고, 손가락이나 마우스는 "손가락으로 표시"를 켠 뒤 그립니다. 표시한 곳은 메모에 저장됩니다.', 'Circle the place that sounds off. A pen draws right away. For a finger or mouse, turn on “Mark with a finger” first. Marks are saved in your memos.')}</p><div class="list scroll" data-k="list"></div><button class="btn" type="button" data-k="copy" data-c="copy" hidden>${tr('표시 모두 복사', 'Copy all marks')}</button></div></div>`;
    openSheet('sheet-cmp'); document.body.classList.add('comparing'); const f = box().firstElementChild; f.tabIndex = -1; f.focus({ preventScroll: true }); face(); heads(); pair().forEach(track); hands(); clearInterval(S.timer); S.timer = setInterval(keep, 400); if (S.ro) S.ro.disconnect(); S.ro = new ResizeObserver(() => { S.dirty = true; S.strip = ''; }); S.ro.observe(el('view'));
    lock(); load(); requestAnimationFrame(frame); if (S.back) start();
  }
  function close() {
    if (!S.on) return; const t = now(), was = S.play, f = S.V[S.cur].f; S.on = false; clearInterval(S.timer); if (S.ro) S.ro.disconnect();
    S.V.forEach((v) => { if (v.a) { if (window.Trial) window.Trial.drop(v.a); v.a.pause(); v.a.removeAttribute('src'); v.a.load(); v.a = null; } }); document.body.classList.remove('comparing'); closeSheet('sheet-cmp'); box().innerHTML = '';
    if (f !== state.scoreName) { heardFrom(f); openScore(f, { at: t, play: was }); } else { seek(t); if (was) startAudio(); renderNotes(); mediaInfo(); }
  }
  function lock() { // 잠금 화면의 단추도 이 화면의 소리를 움직인다
    if (!('mediaSession' in navigator)) return; try { navigator.mediaSession.setActionHandler('play', () => S.on && start()); navigator.mediaSession.setActionHandler('pause', () => S.on && pause()); navigator.mediaSession.setActionHandler('seekto', (d) => S.on && seekTo(d.seekTime)); ['previoustrack', 'nexttrack'].forEach((n) => navigator.mediaSession.setActionHandler(n, null)); } catch (e) { /* 지원하지 않는 기기 */ }
  }
  const toggle = () => { S.loop = null; if (S.loopId) { S.loopId = ''; marks(); } if (S.play) pause(); else start(); };
  function hands() { // 펜은 닿는 순간 멈추고 그린다. 손가락은 단추를 켰을 때만 그리고, 아니면 악보를 옆으로 민다
    const k = el('ink'), b = el('bar'); let drag = null, penAt = -1e9, id = null; const pos = (e) => { const r = k.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    k.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return; const isPen = e.pointerType === 'pen'; if (isPen) penAt = performance.now(); else if (performance.now() - penAt < 900 || id !== null) return; // 펜을 쓰는 동안 닿은 손바닥은 무시한다
      e.preventDefault(); id = e.pointerId; try { k.setPointerCapture(id); } catch (_) { /* 시험용 신호 */ } const [x, y] = pos(e);
      if (isPen || S.finger) { if (S.play) pause(); drag = null; const G = geo(); S.line = [[ts(x, S.t, G), pp(y, G.H)]]; S.dirty = true; } else drag = { x, t: now(), was: S.play, moved: false };
    });
    k.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return; if (e.pointerType === 'pen') penAt = performance.now(); if (e.pointerType === 'mouse' && !(e.buttons & 1)) { up(e); return; }
      if (S.line) { const G = geo(), L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of L.length ? L : [e]) { const [x, y] = pos(q); S.line.push([ts(x, S.t, G), pp(y, G.H)]); } S.dirty = true; return; }
      if (!drag) return; const [x] = pos(e); if (!drag.moved && Math.abs(x - drag.x) < 6) return; if (!drag.moved) { drag.moved = true; if (S.play) pause(); S.loop = null; } const G = geo(); S.t = clamp(drag.t - (x - drag.x) * G.w / G.W, 0, dur() - 0.05); S.dirty = true;
    });
    const up = (e) => { if (e.pointerId !== id) return; id = null; const P = S.line, d = drag; S.line = null; drag = null; S.dirty = true; if (P) { if (P.length > 4) add(P); return; } if (d && d.moved) { seekTo(S.t); if (d.was) start(); } };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => k.addEventListener(n, up)); ['touchstart', 'touchmove'].forEach((n) => k.addEventListener(n, (e) => e.preventDefault(), { passive: false }));
    let hold = false; const to = (e) => { const r = b.getBoundingClientRect(); S.loop = null; seekTo(clamp((e.clientX - r.left) / r.width, 0, 1) * dur()); };
    b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && (e.button !== 0 || e.ctrlKey)) return; hold = true; try { b.setPointerCapture(e.pointerId); } catch (_) { /* 시험용 신호 */ } to(e); }); b.addEventListener('pointermove', (e) => { if (hold && e.pointerType === 'mouse' && !(e.buttons & 1)) hold = false; if (hold) to(e); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => b.addEventListener(n, () => { hold = false; }));
  }
  document.addEventListener('click', (e) => {
    const b = S.on && e.target.closest && e.target.closest('#sheet-cmp [data-c]'); if (!b) return; const c = b.dataset.c, m = b.closest('.mk'), id = m && m.dataset.id;
    if (c === 'close') close(); else if (c === 'ver') choose(Number(b.dataset.i)); else if (c === 'play') toggle(); else if (c === 'only') { S.only = !S.only; b.setAttribute('aria-pressed', S.only); tips(); marks(); } else if (c === 'finger') { S.finger = !S.finger; b.setAttribute('aria-pressed', S.finger); } else if (c === 'hear') hear(id); else if (c === 'why') reason(id, Number(b.dataset.i)); else if (c === 'drop') { if (sure(b, tr('지우기', 'Delete'))) drop(id); } else if (c === 'copy') copy();
  });
  window.addEventListener('keydown', (e) => { // 이 화면이 열려 있는 동안에는 평소 화면의 단축키가 듣지 않게 먼저 받는다
    if (!S.on || e.metaKey || e.ctrlKey || e.altKey) return; const n = Number(e.key);
    if (e.key === 'Escape') close(); else if (e.key === ' ' && !(e.target.matches && e.target.matches('#sheet-cmp button:focus-visible:not([data-k=play])'))) toggle(); else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { S.loop = null; seekTo(now() + (e.key === 'ArrowRight' ? 5 : -5)); } else if (n >= 1 && n <= S.V.length) choose(n - 1); else return; e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  return { can, open, close, get on() { return S.on; }, _: S };
})();
