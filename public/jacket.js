// 표지 보기: 앨범 표지를 음표로 다시 그리고, 지금 울리는 음의 고리를 현처럼 떨게 한다 (2026-12-23 마루)
// 표지는 곡 전체의 악보다. 12시에서 시작해 시계 방향이 시간, 중심에서 멀수록 높은 음, 색이 악기 무리.
// 음이 울리면 그 높이의 고리 전체가 현이 되어, 지금 자리(바늘)에서 물결이 양쪽으로 퍼지며 잦아든다.
// 연주하는 동안에는 지나온 자리만 또렷하고 남은 자리는 옅다. 곡이 끝나면 표지가 완성된다. 멈추면 온전한 표지로 돌아온다.
window.Jacket = (() => {
  const TAU = Math.PI * 2, TOP = -Math.PI / 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), hex = (c) => '#' + c.map((x) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hex(p.map((x, i) => x + (q[i] - x) * clamp(k, 0, 1))); };
  const ramp = (L, k) => { const x = clamp(k, 0, 0.9999) * (L.length - 1), i = Math.floor(x); return mix(L[i], L[i + 1], x - i); };
  const light = (c) => { const [r, g, b] = rgb(c); return (r * 0.3 + g * 0.59 + b * 0.11) / 255 > 0.55; };
  const FAMILY = ['solo', 's', 'w', 'b', 'p'], ORDER = { p: 0, s: 1, w: 2, b: 3, solo: 4 };

  // ===== 표지마다의 색과 모양 (표지를 처음 그린 값: tools/*/cover*.py, make_covers.cjs) =====
  // bg 바탕, glow 가운데 빛, c 악기 무리의 색, at 중심, r 안쪽·바깥쪽 반지름, w 굵기(720 기준), a 진하기, hi/lo 피아노 독주의 센 음·여린 음
  // 값은 패키지의 cover.bg 와 cover.draw 에 있고 songs.js 로 온다. make 는 아래 MAKE 의 이름이다(없으면 ring)
  const R = (window.SONGS || {}).covers || {};

  // ===== 음표를 획으로 =====
  // 획: a 시작 각, b 끝 각, r 반지름, w 굵기(한 변=1), al 진하기, c 색, k 고리 번호, on 또렷해지는 때
  function ring(D, q, J) { // 음표를 한 바퀴로 감은 보통의 표지
    const [r0, r1] = q.r || [0.09, 0.46], T = D.T, few = D.N.length < 2000, cap = q.cap || 4, B = q.band || {}, inBand = (n) => B[n.inst];
    let lo = 127, hi = 0; const L = {}; for (const n of D.N) { const b = inBand(n); if (b) { const x = L[n.inst] || (L[n.inst] = [127, 0]); x[0] = Math.min(x[0], n.note); x[1] = Math.max(x[1], n.note); } else { lo = Math.min(lo, n.note); hi = Math.max(hi, n.note); } }
    const bands = Object.keys(B);
    D.N.forEach((n, i) => {
      const b = inBand(n), [x0, x1] = b || [r0, r1], [l, h] = b ? L[n.inst] : [lo, hi], r = x0 + (h > l ? (n.note - l) / (h - l) : 0.5) * (x1 - x0), fam = D.fam(n.inst), v = n.vel;
      let c, w, al, z;
      if (q.th) { c = v > q.th ? q.hi : q.lo; w = q.w * 1.35 * (0.68 + 0.62 * v); al = q.a * (0.42 + 0.58 * v); z = v; }
      else if (q.hi) { const m = clamp((v * 127 - 28) / 38, 0, 1); c = m > 0.5 ? q.hi : q.lo; w = q.w * (0.55 + m); al = (0.35 + 0.6 * m) * q.a; z = m; }
      else { const f = n.inst === 'harp' && q.c.harp ? 'harp' : fam; c = (q.own && q.own[n.inst]) || q.c[f] || q.c.s || q.c.solo; w = q.w * 1.45 * (fam === 'solo' || few ? 1.5 : 1) * (0.7 + 0.6 * v) * ((q.fat && q.fat[n.inst]) || 1); al = q.a * (0.45 + 0.55 * v); z = ORDER[fam] ?? 1; if (q.fat && q.fat[n.inst]) al = Math.max(al, 0.9); }
      const a = TOP + n.start / T * TAU, e = TOP + Math.max(n.start + 0.12, Math.min(n.end, n.start + cap) - 0.03) / T * TAU;
      J.items.push({ a, b: Math.max(e, a + 0.0015), r, w: w / 720, al, c, k: b ? 200 + bands.indexOf(n.inst) * 130 + n.note : n.note, on: n.start, z, i });
    });
    J.hue = (n) => (q.hi ? q.hi : (q.own && q.own[n.inst]) || q.c[D.fam(n.inst)] || q.c.s || q.c.solo);
    J.keyOf = (n) => (inBand(n) ? 200 + bands.indexOf(n.inst) * 130 + n.note : n.note);
    J.rOf = (n) => { const b = inBand(n), [x0, x1] = b || [r0, r1], [l, h] = b ? L[n.inst] : [lo, hi]; return x0 + (h > l ? (n.note - l) / (h - l) : 0.5) * (x1 - x0); };
  }
  function star(D, q, J) { // 쇼팽 연습곡: 손이 오르내린 자취를 한 줄로 이은 별
    const T = D.T, hand = D.N.filter((n) => n.end - n.start < 0.3), bass = D.N.filter((n) => n.end - n.start >= 0.3), ends = (L) => [Math.min(...L.map((n) => n.note)), Math.max(...L.map((n) => n.note))], [lo, hi] = ends(hand), [bl, bh] = ends(bass), S = 1080;
    const r = (p) => (190 + (p - lo) / (hi - lo) * 305) / S, rb = (p) => (70 + (p - bl) / Math.max(1, bh - bl) * 95) / S;
    J.lines.push({ w: 3.4 / S, halo: 9 / S, gap: 1, P: hand.map((n) => ({ a: TOP + n.start / T * TAU, r: r(n.note), k: n.note, on: n.start, c: ramp(['#c2566b', '#f0a06a', '#ffe6a8'], (n.note - lo) / (hi - lo)) })) });
    bass.forEach((n) => J.items.push({ a: TOP + (n.start / T + 0.0008) * TAU, b: TOP + (n.end / T - 0.0012) * TAU, r: rb(n.note), w: 3.4 / S, al: 0.75, c: '#8fb8c9', k: 200 + n.note, on: n.start }));
    const low = new Set(bass); J.keyOf = (n) => (low.has(n) ? 200 + n.note : n.note); J.rOf = (n) => (low.has(n) ? rb(n.note) : r(n.note)); J.hue = (n) => (low.has(n) ? '#8fb8c9' : '#ffe6a8');
  }
  function rounds(D, q, J) { // 파헬벨 캐논: 가운데 꽃은 되풀이되는 저음, 바깥 세 띠는 뒤따르는 세 바이올린
    const T = D.T, S = 1080, V = { strings_ens: [175, 115, ['#2f7fc0', '#a5e4f2'], 1], violin2: [285, 115, ['#b8336a', '#ffaec0'], 2], violin1: [395, 118, ['#e0922a', '#ffe9ad'], 3] };
    const up = D.N.filter((n) => V[n.inst]), lo = Math.min(...up.map((n) => n.note)), hi = Math.max(...up.map((n) => n.note)), g = D.N.filter((n) => n.inst === 'contrabass'), gl = Math.min(...g.map((n) => n.note)), gh = Math.max(...g.map((n) => n.note));
    const fold = (p) => { while (p > gh) p -= 12; while (p < gl) p += 12; return p; }; // 첼로와 베이스는 옥타브로 같은 저음을 짚는다
    const rg = (p) => (55 + (clamp(p, gl, gh) - gl) / Math.max(1, gh - gl) * 105) / S, rv = (n) => (V[n.inst][0] + (n.note - lo) / (hi - lo) * V[n.inst][1]) / S, col = (n) => ramp(V[n.inst][2], (n.note - lo) / (hi - lo));
    J.lines.push({ w: 4 / S, halo: 11 / S, gap: 9, close: true, P: g.map((n) => ({ a: TOP + (n.start + n.end) / 2 / T * TAU, r: rg(n.note), k: n.note, on: n.start, c: '#efe6fa' })) });
    for (const id of Object.keys(V)) { const L = D.N.filter((n) => n.inst === id); J.lines.push({ w: 3 / S, al: 0.5, gap: 1.2, P: L.map((n) => ({ a: TOP + (n.start + n.end) / 2 / T * TAU, r: rv(n), k: V[id][3] * 200 + n.note, on: n.start, c: col(n) })) }); }
    up.forEach((n) => J.items.push({ a: TOP + (n.start / T + 0.0008) * TAU, b: TOP + (Math.max(n.end, n.start + 0.15) / T - 0.0014) * TAU, r: rv(n), w: 8 / S, al: 1, c: col(n), k: V[n.inst][3] * 200 + n.note, on: n.start }));
    J.keyOf = (n) => (V[n.inst] ? V[n.inst][3] * 200 + n.note : n.inst === 'contrabass' ? n.note : n.inst === 'cello' ? fold(n.note) : -1);
    J.rOf = (n) => (V[n.inst] ? rv(n) : n.inst === 'contrabass' ? rg(n.note) : null); J.hue = (n) => (V[n.inst] ? V[n.inst][2][1] : '#efe6fa');
  }
  function butterfly(D, q, J) { // 게 카논: 앞뒤로 똑같은 두 성부의 나비. 두 번 연주하므로 두 바퀴 돈다
    const S = 1080, V = { violin1: '#b5432e', viola: '#1f5a78' }, L = D.N.filter((n) => V[n.inst]);
    if (L.length) {
      const t2 = L[0].start, t1 = D.N[0].start, P = Math.max(...L.map((n) => n.end)) - t2, lo = Math.min(...L.map((n) => n.note)), hi = Math.max(...L.map((n) => n.note)), r = (p) => (120 + (clamp(p, lo, hi) - lo) / (hi - lo) * 370) / S;
      J.angle = (t) => TOP + clamp((t < t2 - 0.3 ? t - t1 : t - t2) / P, 0, 1) * TAU; J.done = (t) => t >= t2 - 0.3;
      for (const id of Object.keys(V)) { const X = L.filter((n) => n.inst === id); J.fills.push({ c: V[id], P: X.map((n) => [TOP + (n.start - t2) / P * TAU, TOP + (n.end - t2) / P * TAU, r(n.note)]) }); }
      L.forEach((n) => J.items.push({ a: TOP + ((n.start - t2) / P + 0.002) * TAU, b: TOP + (Math.max(n.end - t2, n.start - t2 + 0.2) / P - 0.002) * TAU, r: r(n.note), w: 8 / S, al: 0.95, c: V[n.inst], k: n.note, on: n.start - t2 + t1 }));
      J.rOf = (n) => r(n.note); J.hue = (n) => V[n.inst] || '#7a5a4a';
      return;
    }
    if (!D.N.length) return;
    const t1 = D.N[0].start, tEnd = Math.max(...D.N.map((n) => n.end)), t2 = t1 + (tEnd - t1) / 2, P = Math.max(1, tEnd - t2);
    const M = D.N.filter((n) => n.start < t2 - 0.1), lo = Math.min(...D.N.map((n) => n.note)), hi = Math.max(...D.N.map((n) => n.note)), span = Math.max(1, hi - lo);
    const r = (p) => (120 + (clamp(p, lo, hi) - lo) / span * 370) / S;
    const ids = [...new Set(M.map((n) => n.inst))];
    const colOf = ids.length >= 2 ? (n) => (n.inst === ids[0] ? '#b5432e' : '#1f5a78') : (n) => ((n.end - n.start) >= 0.7 ? '#b5432e' : '#1f5a78');
    J.angle = (t) => TOP + clamp((t < t2 - 0.3 ? t - t1 : t - t2) / P, 0, 1) * TAU; J.done = (t) => t >= t2 - 0.3;
    const groups = ids.length >= 2 ? [ids[0], ids[1]].map((id) => [colOf({ inst: id }), M.filter((n) => n.inst === id)]) : [['#b5432e', M.filter((n) => n.end - n.start >= 0.7)], ['#1f5a78', M.filter((n) => n.end - n.start < 0.7)]];
    for (const [col, X] of groups) { if (X.length) J.fills.push({ c: col, P: X.map((n) => [TOP + (n.start - t1) / P * TAU, TOP + (n.end - t1) / P * TAU, r(n.note)]) }); }
    M.forEach((n) => J.items.push({ a: TOP + ((n.start - t1) / P + 0.002) * TAU, b: TOP + (Math.max(n.end - t1, n.start - t1 + 0.2) / P - 0.002) * TAU, r: r(n.note), w: 8 / S, al: 0.95, c: colOf(n), k: n.note, on: n.start }));
    J.rOf = (n) => r(n.note); J.hue = colOf;
  }
  const KING = [0.9, 10.4, 18.6, 26.8, 34.8, 42.8, 50.6, 58.1, 65.3, 72.3, 79.1, 85.6, 91.8, 97.8, 103.6, 109.2, 114.8, 120.1, 125.1, 129.9, 134.8, 139.5, 145.1]; // 열여섯 박마다의 초
  function chase(D, q, J) { // 산왕의 궁전: 서른두 박에 한 바퀴, 안에서 바깥으로 점점 굵고 뜨겁게
    const S = 1080, beat = (t) => { let i = 0; while (i < KING.length - 2 && KING[i + 1] <= t) i++; return 16 * (i + (t - KING[i]) / (KING[i + 1] - KING[i])); }, lo = Math.min(...D.N.map((n) => n.note)), hi = Math.max(...D.N.map((n) => n.note)), END = 350, turn = 32;
    const at = (n) => { const k = clamp(beat(n.start) / END, 0, 1); return [k, (40 + k * 405 + ((n.note - lo) / (hi - lo) - 0.5) * (26 + 62 * k)) / S]; };
    const G = new Map(); D.N.forEach((n) => { if (/timpani|drum|cymbal|snare/.test(n.inst)) return; const g = Math.round(n.start * 14), x = G.get(g); if (!x) G.set(g, [n, n]); else { if (n.note < x[0].note) x[0] = n; if (n.note > x[1].note) x[1] = n; } });
    new Set([...G.values()].flat()).forEach((n) => { // 때마다 가장 낮은 음과 높은 음만: 다 그리면 뭉친다
      const b = beat(n.start), [k, r] = at(n), d = Math.max(0.1, Math.min(beat(n.end) - b, 2)); J.items.push({ a: TOP + b / turn * TAU, b: TOP + (b + d * 0.7) / turn * TAU, r, w: (2.0 + Math.pow(k, 1.4) * 5.6) / S, al: 0.5 + 0.45 * k, c: ramp(['#3d5a4c', '#7a8f3c', '#e0a02c', '#e8501f', '#ffd9a0'], k), k: n.note, on: n.start }); });
    J.angle = (t) => TOP + Math.max(0, beat(t)) / turn * TAU; J.rOf = (n) => at(n)[1]; J.hue = (n) => ramp(['#7a8f3c', '#e0a02c', '#ff7a3c', '#ffd9a0'], at(n)[0]); J.turns = true;
  }
  function crescendo(D, q, J) { // 볼레로: 작은북 리듬이 스무 마디에 한 바퀴. 지금 도는 바퀴가 북의 가죽처럼 떨린다
    const S = 720, drum = D.N.filter((n) => n.inst === 'snare'), s0 = drum[0].start, bar = (D.T - s0) / 340, at = (t) => clamp((t - s0) / bar, 0, 340), col = (k) => (k < 0.55 ? mix('#c7a88c', '#db6b33', k / 0.55) : mix('#db6b33', '#9e121a', (k - 0.55) / 0.45)), rad = (b) => (14 + b / 340 * 322) / S;
    drum.forEach((n, i) => { const b = at(n.start), k = b / 340, gap = (i + 1 < drum.length ? drum[i + 1].start : n.start + 0.3) - n.start, long = gap > 0.3; J.items.push({ a: TOP + b / 20 * TAU, b: TOP + (b + Math.min(gap, 0.45) / bar * 0.62) / 20 * TAU, r: rad(b), w: (1.3 + Math.pow(k, 1.5) * 13 * (long ? 1 : 0.62)) / S, al: 0.55 + 0.45 * k, c: col(k), k: Math.floor(b / 10), on: n.start }); });
    J.angle = (t) => TOP + at(t) / 20 * TAU; J.keyOf = (n) => (n.inst === 'snare' ? Math.floor(at(n.start) / 10) : -1); J.also = (k) => [k - 1, k - 2, k - 3]; J.rOf = (n) => (n.inst === 'snare' ? rad(at(n.start)) : null); J.hue = (n) => col(at(n.start) / 340); J.turns = true; J.gain = (n) => 0.45 + 0.9 * at(n.start) / 340;
  }

  // ===== 준비 =====
  const PLUCK = /piano|harp|celesta|glock|xylo|vibra|timpani|drum|snare|cymbal|triangle|percussion|tamtam|harpsichord|guitar/;
  const MAKE = { star, rounds, butterfly, chase, crescendo };
  function prep(N, T, cover, catalog, fallback) {
    const q = R[cover] || fallback, J = { q, T, items: [], lines: [], fills: [], at: q.at || [0.5, 0.5], sizes: new Map(), light: light(q.bg), amp: 1 };
    const D = { N, T, fam: (id) => FAMILY[(catalog[id] || { row: 1 }).row] || 's' };
    J.angle = (t) => TOP + clamp(t / T, 0, 1) * TAU; J.keyOf = (n) => n.note; J.gain = () => 1; (MAKE[q.make] || ring)(D, q, J);
    J.items.forEach((it) => { it.b = Math.max(it.b, it.a + 0.0015); }); J.items.sort((x, y) => (x.z ?? 0) - (y.z ?? 0)); J.byTime = [...J.items].sort((x, y) => x.on - y.on);
    J.keys = new Map(); J.items.forEach((it) => { (J.keys.get(it.k) || J.keys.set(it.k, []).get(it.k)).push(it); });
    J.lineKeys = J.lines.map((l) => { const m = new Map(); l.P.forEach((p, i) => { (m.get(p.k) || m.set(p.k, []).get(p.k)).push(i); }); return m; });
    // 고리마다 울린 때: 지금 떨림은 이것만으로 정해지므로 어느 자리로 옮겨도 같은 그림이 나온다
    J.rings = new Map(); let lo = 127, hi = 0; for (const n of N) { lo = Math.min(lo, n.note); hi = Math.max(hi, n.note); }
    for (const n of N) { const k = J.keyOf(n); if (k < 0) continue; const e = { s: n.start, e: n.end, v: n.vel * J.gain(n), i: n.inst, p: PLUCK.test(n.inst), h: (n.note - lo) / Math.max(1, hi - lo), n }; (J.rings.get(k) || J.rings.set(k, []).get(k)).push(e); }
    J.rings.forEach((L) => L.sort((x, y) => x.s - y.s));
    J.reach = Math.max(...J.items.map((x) => x.r + x.w / 2), ...J.lines.flatMap((l) => l.P.map((x) => x.r + l.w)));
    J.thump = N.filter((n) => /timpani|bass_drum|tamtam/.test(n.inst)).map((n) => [n.start, n.vel]);
    J.loud = loudness(N, T);
    return J;
  }
  function loudness(N, T) { // 0.25초마다의 크기(0~1). 큰 소리일수록 물결이 멀리 간다
    const m = Math.ceil(T * 4) + 2, a = new Float32Array(m); for (const n of N) { const i = Math.floor(n.start * 4), j = Math.min(m - 1, Math.max(i, Math.floor(Math.min(n.end, n.start + 2) * 4))); for (let x = i; x <= j; x++) a[x] += n.vel * n.vel; }
    const s = [...a].sort((x, y) => x - y), top = s[Math.floor(m * 0.97)] || 1; const o = new Float32Array(m); let v = 0; for (let i = 0; i < m; i++) { v += (Math.sqrt(Math.min(1, a[i] / top)) - v) * 0.5; o[i] = v; } return o;
  }
  const loudAt = (J, t) => { const x = clamp(t * 4, 0, J.loud.length - 2), i = Math.floor(x); return J.loud[i] + (J.loud[i + 1] - J.loud[i]) * (x - i); };
  const last = (L, t, f) => { let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (f(L[m]) <= t) a = m + 1; else b = m; } return a - 1; };

  // ===== 그리기 =====
  const canvas = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  function strokeItem(g, it, S, x, y, dr) { g.moveTo(x + (it.r + (dr || 0)) * S * Math.cos(it.a), y + (it.r + (dr || 0)) * S * Math.sin(it.a)); g.arc(x, y, Math.max(0.1, (it.r + (dr || 0)) * S), it.a, it.b); }
  function paintItem(g, it, S, x, y) { g.globalAlpha = it.al; g.strokeStyle = it.c; g.lineWidth = Math.max(0.7, it.w * S); g.beginPath(); strokeItem(g, it, S, x, y); g.stroke(); }
  const pt = (p, S, x, y, d) => [x + (p.r + (d || 0)) * S * Math.cos(p.a), y + (p.r + (d || 0)) * S * Math.sin(p.a)];
  function paintSeg(g, l, i, S, x, y, d0, d1) { const p = l.P[i], q = l.P[i + 1]; if (!q || q.on - p.on > l.gap) return; const [x0, y0] = pt(p, S, x, y, d0), [x1, y1] = pt(q, S, x, y, d1); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  function paintLine(g, l, S, x, y, from, to) { for (const pass of l.halo ? [0, 1] : [1]) { g.lineWidth = Math.max(0.8, (pass ? l.w : l.halo) * S); for (let i = from; i < to; i++) { g.globalAlpha = pass ? l.al || 0.95 : 0.12; g.strokeStyle = l.P[i].c; paintSeg(g, l, i, S, x, y); } } }
  // 가운데가 모서리에 있는 표지(1812년 서곡 등)는 연주하는 동안 원 전체가 보이게 물러난다. 멈추면 원래 구도로 돌아온다
  function cam(J, k, S) { const z1 = Math.min(1, 0.47 / J.reach), e = k * k * (3 - 2 * k), z = Math.pow(z1, e), m = e; return { x: (J.at[0] + (0.5 - J.at[0]) * m) * S, y: (J.at[1] + (0.5 - J.at[1]) * m) * S, z }; }
  function size(J, S, r) { // 크기마다 온전한 표지와 지금까지 지나온 표지를 따로 둔다. 가운데를 기준으로 원 전체를 담는다
    const key = Math.round(S * r), had = J.sizes.get(key); if (had) return had; if (J.sizes.size > 2) J.sizes.delete(J.sizes.keys().next().value);
    const E = J.reach + 0.03, n = Math.min(1500, Math.round(2 * E * key)), u = n / (2 * E), V = { n, E, u, all: canvas(n), lit: J.turns ? canvas(n) : null, it: 0, t: -1, cx: n / 2, cy: n / 2 }, a = V.all.getContext('2d'); a.lineCap = a.lineJoin = 'round';
    if (J.q.hub) { a.strokeStyle = J.q.hub; for (const [w, al] of [[0.05, 0.12], [0.028, 0.25], [0.01, 0.95]]) { a.globalAlpha = al; a.lineWidth = u * w; a.beginPath(); a.arc(V.cx, V.cy, u * 0.1, 0, 7); a.stroke(); } a.lineWidth = u * 0.004; for (const x of [0.22, 0.3, 0.475]) { a.globalAlpha = 0.12; a.beginPath(); a.arc(V.cx, V.cy, u * x, 0, 7); a.stroke(); } }
    for (const f of J.fills) { a.beginPath(); f.P.forEach(([p, q, r1]) => a.arc(V.cx, V.cy, r1 * u, p, q)); a.closePath(); a.globalAlpha = 0.13; a.fillStyle = f.c; a.fill(); a.globalAlpha = 0.4; a.strokeStyle = f.c; a.lineWidth = u * 0.0017; a.stroke(); }
    J.lines.forEach((l) => paintLine(a, l, u, V.cx, V.cy, 0, l.P.length - 1)); J.items.forEach((it) => paintItem(a, it, u, V.cx, V.cy));
    if (V.lit) { V.g = V.lit.getContext('2d'); V.g.lineCap = V.g.lineJoin = 'round'; } J.sizes.set(key, V); return V;
  }
  function ground(g, J, S, C, B) { // 바탕색과 가운데 빛, 별
    const q = J.q; g.fillStyle = q.bg; g.fillRect(...B); if (q.glow) { const G = g.createRadialGradient(C.x, C.y, 0, C.x, C.y, S * 0.56); G.addColorStop(0, q.glow); G.addColorStop(1, q.bg); g.fillStyle = G; g.fillRect(...B); }
    if (q.stars) { let z = 7; const rnd = () => (z = z * 16807 % 2147483647) / 2147483647; g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = 0.08 + rnd() * 0.3; const x = B[0] + rnd() * B[2], y = B[1] + rnd() * B[3], r = S * 0.0016 * (1 + rnd()); g.fillRect(x, y, r, r); } g.globalAlpha = 1; }
  }
  function lit(J, V, t) { // 여러 바퀴 도는 표지: 지나온 음표만 쌓아 간다. 뒤로 가면 다시 쌓는다
    if (!V.lit) return;
    if (t < V.t - 0.001) { V.g.clearRect(0, 0, V.n, V.n); V.it = 0; } V.t = t;
    const L = J.byTime; while (V.it < L.length && L[V.it].on <= t) paintItem(V.g, L[V.it++], V.u, V.cx, V.cy);
  }
  function ringing(J, t, only) { // 지금 떨고 있는 고리들: [고리, 세기, 울리기 시작한 때, 높이]
    const O = []; J.rings.forEach((L, k) => {
      let best = 0, at = 0, h = 0, m = null; for (let i = last(L, t, (x) => x.s), c = 0; i >= 0 && c < 4; i--, c++) {
        const n = L[i]; if (only && n.i !== only) continue; const age = t - n.s; if (age > 14) break; const rise = Math.min(1, age / 0.035), off = Math.max(0, t - n.e);
        const x = n.v * rise * (n.p ? Math.exp(-age / 0.75) : (0.5 + 0.5 * Math.exp(-age / 0.7)) * Math.exp(-off / 0.3)); if (x > best) { best = x; at = n.s; h = n.h; m = n; }
      }
      if (best > 0.03) { O.push([k, best, at, h, m]); if (J.also) J.also(k).forEach((q, i) => O.push([q, best * [0.5, 0.25, 0.12][i], at, h, null])); }
    }); return O;
  }
  // 한 변이 S인 표지를 (0,0)에 그린다. o: { k 연주 중 0~1, only 이 악기만, r 해상도 }
  function draw(g, J, t, S, o = {}) {
    const V = size(J, S, o.r || 2), k = o.k ?? 1, C = cam(J, k, S), side = S; // S는 아래에서 물러난 만큼 줄어든 배율로 쓴다
    const [bx, by, bw, bh] = o.box || [0, 0, S, S]; if (k > 0.001) lit(J, V, t); g.save(); g.beginPath(); if (o.round) g.roundRect(bx, by, bw, bh, o.round); else g.rect(bx, by, bw, bh); g.clip(); g.imageSmoothingQuality = 'high'; ground(g, J, S, C, [bx, by, bw, bh]);
    let beat = 0; if (k && J.thump.length) for (let i = last(J.thump, t, (x) => x[0]), c = 0; i >= 0 && c < 3; i--, c++) beat = Math.max(beat, J.thump[i][1] * Math.exp(-(t - J.thump[i][0]) / 0.16));
    S *= C.z * (1 + 0.012 * beat * k); const cx = C.x, cy = C.y, loud = loudAt(J, t), put = (cv) => g.drawImage(cv, cx - V.E * S, cy - V.E * S, V.E * 2 * S, V.E * 2 * S); // 큰북과 팀파니에는 표지 전체가 북 가죽처럼 움찔한다
    const faint = J.light ? 0.3 : 0.27; g.globalAlpha = (1 + (faint - 1) * k) * (o.only ? 0.6 : 1); put(V.all); if (k > 0) { g.globalAlpha = k * (o.only ? 0.35 : 0.92); if (V.lit) put(V.lit); else { const to = J.done && J.done(t) ? TOP + TAU : J.angle(t); if (to > TOP + 0.0005) { g.save(); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, S * 3, TOP, to); g.closePath(); g.clip(); put(V.all); g.restore(); } } }
    if (k > 0.02) {
      const now = J.angle(t), O = ringing(J, t, o.only), far = 0.5 + 1.5 * loud, thin = O.length > 24 ? 0.12 : 0.05; g.lineCap = g.lineJoin = 'round'; g.globalAlpha = 1;
      const wave = (a, w) => { let d = a - now; d -= TAU * Math.round(d / TAU); const x = Math.abs(d), age = t - w.at, front = 0.12 + age * 3.2; if (x > front) return 0; const fall = Math.exp(-x / far) * Math.min(1, (front - x) * 6); w.f = fall; return w.A * fall * Math.sin(w.kx * x - w.om * age); };
      for (const [key, e, at, h] of O) {
        const w = { at, A: 0.0155 * Math.pow(e, 0.8) * (1.15 - 0.55 * h) * k, kx: 11 + 13 * h, om: TAU * (3.1 + 3.4 * h), f: 0 }, L = J.keys.get(key);
        if (L) { const bins = new Map(); for (const it of L) {
          const mid = (it.a + it.b) / 2; let d = mid - now; d -= TAU * Math.round(d / TAU); const x = Math.abs(d); if (x > far * 2.8 && it.b - it.a < 1) continue; const past = it.on <= t, dr = wave(mid, w); if (w.f * e < thin) continue;
          const b = Math.min(2, Math.floor(w.f * 3)), id = it.c + b + (past ? 'p' : 'f'); let B = bins.get(id); if (!B) bins.set(id, B = { c: it.c, b, past, w: it.w, L: [] }); B.L.push([it, dr]); }
          bins.forEach((B) => { g.strokeStyle = J.light ? B.c : mix(B.c, '#ffffff', 0.18 + 0.2 * B.b); g.globalAlpha = Math.min(1, (0.35 + 0.65 * e) * [0.4, 0.68, 1][B.b] * (B.past ? 1 : 0.62)) * k; g.lineWidth = Math.max(0.9, B.w * S * (1 + 0.25 * B.b)); g.beginPath();
            for (const [it, dr] of B.L) { const long = it.b - it.a; if (long < 0.05) { strokeItem(g, it, S, cx, cy, dr); continue; } const m = Math.ceil(long / 0.04); for (let j = 0; j <= m; j++) { const a = it.a + long * j / m, R0 = (it.r + wave(a, w)) * S, X = cx + R0 * Math.cos(a), Y = cy + R0 * Math.sin(a); if (j) g.lineTo(X, Y); else g.moveTo(X, Y); } } g.stroke(); }); }
      }
      if (J.lines.length) { const W = new Map(O.map(([key, e, at, h]) => [key, { e, at, A: 0.02 * Math.pow(e, 0.8) * (1.1 - 0.4 * h) * k, kx: 9 + 9 * h, om: TAU * (3.1 + 3 * h), f: 0 }])); // 이어진 선: 떨리는 음의 꼭짓점만 움직인다
        J.lines.forEach((l, x) => { g.lineWidth = Math.max(1, l.w * S * 1.15); const seen = new Set(); W.forEach((w, key) => (J.lineKeys[x].get(key) || []).forEach((i) => { let d = l.P[i].a - now; d -= TAU * Math.round(d / TAU); if (Math.abs(d) < far * 3) { seen.add(i); if (i) seen.add(i - 1); } }));
          const off = (p) => { const w = W.get(p.k); return w ? wave(p.a, w) : 0; }; seen.forEach((i) => { const p = l.P[i], b = l.P[i + 1]; if (!b) return; const wa = W.get(p.k), wb = W.get(b.k), d0 = off(p), f0 = wa ? wa.f * wa.e : 0, d1 = off(b), f1 = wb ? wb.f * wb.e : 0, f = Math.max(f0, f1); if (f < 0.05) return; g.globalAlpha = Math.min(1, 0.25 + f * 1.2) * k * (p.on <= t ? 1 : 0.6); g.strokeStyle = J.light ? p.c : mix(p.c, '#ffffff', 0.3); paintSeg(g, l, i, S, cx, cy, d0, d1); }); }); }
      // 바늘과 지금 울리는 음
      const live = O.filter((x) => x[4] && t < x[4].e + 0.12 && t - x[4].s < 6); if (!J.light) g.globalCompositeOperation = 'lighter';
      const many = 1 / Math.sqrt(1 + live.length / 5), seen = new Set();
      for (const [, e, , , m] of live) { const R0 = J.rOf(m.n), spot = Math.round((R0 || 0) * 400); if (R0 === null || R0 === undefined || seen.has(spot)) continue; seen.add(spot); const X = cx + R0 * S * Math.cos(now), Y = cy + R0 * S * Math.sin(now), c = J.hue(m.n), s = side * (0.004 + 0.007 * e) * (0.55 + 0.45 * many);
        if (J.light) { g.globalAlpha = Math.min(1, 0.5 + e) * k; g.fillStyle = c; g.beginPath(); g.arc(X, Y, s * 1.25, 0, 7); g.fill(); g.globalAlpha *= 0.35; g.strokeStyle = c; g.lineWidth = side * 0.0025; g.beginPath(); g.arc(X, Y, s * 2.6, 0, 7); g.stroke(); continue; }
        const G = g.createRadialGradient(X, Y, 0, X, Y, s * 3.4); G.addColorStop(0, '#ffffff'); G.addColorStop(0.18, c); G.addColorStop(0.45, c + '40'); G.addColorStop(1, c + '00'); g.globalAlpha = Math.min(1, 0.4 + e) * 0.9 * many * k; g.fillStyle = G; g.beginPath(); g.arc(X, Y, s * 3.4, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
  }
  function timeAt(J, S, x, y, k) { // 누른 자리에 가장 가까운 음표의 시각
    const C = cam(J, k, S), dx = (x - C.x) / S / C.z, dy = (y - C.y) / S / C.z, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx); let best = null, d = 0.05;
    const look = (p, a0, a1) => { const m = (a0 + a1) / 2; let q = a - m; q -= TAU * Math.round(q / TAU); const e = Math.hypot(p.r - r, Math.max(0, Math.abs(q) - (a1 - a0) / 2) * r); if (e < d) { d = e; best = p.on; } };
    J.items.forEach((p) => look(p, p.a, p.b)); J.lines.forEach((l) => l.P.forEach((p) => look(p, p.a, p.a))); return best;
  }
  const plain = ([bg, main, sub], n) => ({ bg, c: { solo: sub, s: sub, w: main, b: main, p: main }, r: [0.1, 0.46], w: n < 2500 ? 3.2 : n < 9000 ? 2.9 : 2.2, a: 0.8 }); // 새로 올린 악보: library.js의 drawCover와 같은 색
  return { plain, prep, draw, timeAt, has: (c) => Boolean(R[c]), tone: (J) => J.q.bg, R };
})();
