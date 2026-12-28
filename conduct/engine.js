/* 지휘 앱 실험용 소리 만들기. 악보 + 지휘 + 소리 묶음 → 음원.
   (2026-12-24 여기 바꾸기: king-conduct 의 엔진에 덧대기용 셋만 더함. ease 있는 표시, pulse, opt.over. 덧대기가 없으면 결과가 한 표본도 다르지 않다)
   브라우저(Web Worker)와 Node 에서 같은 코드가 돈다. 바깥 라이브러리 없음. */
(function (root) {
const SR = 44100;
// 무대 자리: [왼쪽 -1 ~ 오른쪽 1, 음 시작이 흔들리는 정도(초), 울림 보내기 dB, 낮은 소리 자르기 Hz]
const SEAT = {
  'Picc.': [-.08, 0, -4, 95], 'Fl. 1': [-.06, 0, -4, 95], 'Fl. 2': [-.03, 0, -4, 95], 'Ob.': [.08, 0, -4, 95], 'Cl.': [-.12, 0, -4, 95],
  'Bsn. 1': [.16, 0, -4, 50], 'Bsn. 2': [.2, 0, -4, 50], 'Hn. 1-2': [-.38, 0, -2, 95], 'Hn. 3-4': [-.44, 0, -2, 95], 'Tpt.': [.2, 0, -3, 95],
  'Tbn. 1-2': [.34, 0, -3, 55], 'Tbn. 3': [.4, 0, -3, 55], 'Tba.': [.48, .016, -3.5, 32], 'Timp.': [.1, 0, -3.5, 32],
  'Vln. I': [-.55, 0, -4, 95], 'Vln. II': [-.3, 0, -4, 95], 'Vla.': [.18, 0, -4, 95], 'Vc.': [.42, 0, -5.5, 55], 'Cb.': [.55, 0, -8.5, 32],
  'B.D.': [.28, 0, -3.5, 32], 'Cym.': [.2, 0, -2.5, 95]
};
const STR = new Set(['Vln. I', 'Vln. II', 'Vla.', 'Vc.', 'Cb.']);
const dB = (x) => Math.pow(10, x / 20), tc = (c) => c <= -11999 ? 0 : Math.pow(2, c / 1200);

function rng(seed) { // 정해진 씨앗의 난수(정규분포). 같은 지휘면 늘 같은 연주가 나온다
  let a = seed >>> 0, keep = null;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return (sd) => { if (keep !== null) { const k = keep; keep = null; return k * sd; } const r = Math.sqrt(-2 * Math.log(u() + 1e-12)), w = 2 * Math.PI * u(); keep = r * Math.sin(w); return r * Math.cos(w) * sd; };
}
// "50.1" = 50마디 첫 박. "50.1-" = 그 바로 앞. 돌려주는 값은 마디(소수)
function at(s) { s = String(s); const pre = s.endsWith('-'); if (pre) s = s.slice(0, -1); const i = s.indexOf('.'); const b = i < 0 ? +s : +s.slice(0, i), k = i < 0 ? 1 : +s.slice(i + 1); return b + (k - 1) / 4 - (pre ? .01 : 0); }
const span = (s) => String(s).split(',').map((x) => { const m = x.trim().split(/(?<=\d)-(?=\d)/); return m.length > 1 ? [at(m[0]), m[1].includes('.') ? at(m[1]) : +m[1] + 1] : [at(m[0]), m[0].includes('.') ? at(m[0]) + .25 : +m[0] + 1]; });
function curve(pts, key) { const x = pts.map((p) => p.b ?? at(p.at)), y = pts.map((p) => p[key]); return (b) => { if (b <= x[0]) return y[0]; let i = 1; while (i < x.length && x[i] < b) i++; if (i >= x.length) return y[y.length - 1]; const w = (b - x[i - 1]) / (x[i] - x[i - 1] || 1); return y[i - 1] + (y[i] - y[i - 1]) * w; }; }

// 지휘 → 박마다의 시각(초)
function beatMap(score, con) {
  const bpm = curve(con.tempo, 'bpm'), B = [], n = score.bars, lead = .9; let t = lead;
  const st = (con.marks || []).filter((m) => m.mark === 'allargando' || m.mark === 'caesura' || m.mark === 'breath-mark').flatMap((m) => span(m.at).map((r) => [r, m]));
  const ferm = (con.marks || []).filter((m) => m.mark === 'fermata');
  for (let b = 1; b <= n; b++) {
    const f = ferm.find((m) => Math.floor(at(m.at)) === b);
    for (let k = 0; k < 4; k++) {
      B.push(t); const p = b + k / 4;
      if (f) { t += f.seconds / 4; continue; }
      let d = 60 / bpm(p);
      for (const [[a, z], m] of st) if (p >= a - 1e-6 && p < z - 1e-6) d *= m.beats ? m.beats[k] : m.stretch || 1;
      t += d;
    }
  }
  B.push(t); return Float64Array.from(B);
}
const timeOf = (B, q) => { if (q <= 0) return B[0]; const i = Math.min(B.length - 2, Math.floor(q)); return B[i] + (B[i + 1] - B[i]) * (q - i); };

// 다른 소리 묶음을 이어 붙인다(록 악기 등)
function addPack(pack, json, buf) { const x = new Int16Array(buf, 44, (buf.byteLength - 44) >> 1), n = pack.pcm.length, pcm = new Int16Array(n + x.length); pcm.set(pack.pcm); pcm.set(x, n); pack.pcm = pcm; for (const k in json.voices) { const v = json.voices[k]; pack.voices['+' + k] = { ...v, zones: v.zones.map((z) => ({ ...z, at: z.at + n })) }; } pack.instruments = { ...(pack.instruments || {}), ...json.instruments }; return pack; }
function openPack(json, buf) { return { ...json, pcm: new Int16Array(buf, 44, (buf.byteLength - 44) >> 1) }; }

// 소리 하나
function voice(out, pack, z, key, vel, t0, dur, gain) {
  const m = {}; for (const [src, dst, amt] of z.mod) {
    if (src === 1282) { m[dst] = (m[dst] || 0) + Math.min(amt, amt / 960 * 400 * Math.log10(127 / vel)); continue; }
    if (src >> 10) continue; const i = src & 127; if (src & 128 || (i !== 2 && i !== 3)) continue;
    let x = (i === 2 ? vel : key) / 128; if (src & 256) x = 1 - x; if (src & 512) x = 2 * x - 1; m[dst] = (m[dst] || 0) + x * amt;
  }
  const g = (d) => m[d] || 0, kk = 60 - key;
  const del = tc(z.env[0] + g(33)), atk = Math.max(.001, tc(z.env[1] + g(34))), hold = tc(z.env[2] + g(35) + z.kh * kk), dec = Math.max(.001, tc(z.env[3] + g(36) + z.kd * kk)), sus = Math.min(100, Math.max(0, (z.env[4] + g(37)) / 10)), rel = Math.max(.01, tc(z.env[5] + g(38)));
  const mdel = tc(z.menv[0] + g(25)), matk = Math.max(.001, tc(z.menv[1] + g(26))), mhold = tc(z.menv[2]), mdec = Math.max(.001, tc(z.menv[3])), msus = 1 - Math.min(1, Math.max(0, z.menv[4] / 1000));
  const fc0 = z.fc + g(8), m2 = z.m2fc + g(11), Q = Math.pow(10, ((z.q + g(9)) / 10 - 3.01) / 20), filt = fc0 < 13400 || m2;
  let amp = gain * dB(-(z.att / 10) - g(48) / 10) / 32768 / Math.sqrt(Math.max(1, Q));
  const step = Math.pow(2, ((key - z.root) * z.scale + z.tune) / 1200) * z.sr / SR, pcm = pack.pcm, base = z.at, L = z.loop, end = z.n - 3;
  const i0 = Math.max(0, Math.round(t0 * SR)), nOff = Math.round(dur * SR), nMax = Math.min(out.length - i0, nOff + Math.ceil(rel * SR));
  const L0 = L ? L[0] : 0, L1 = L ? L[1] : 0, LN = L1 - L0; let pos = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, relDb = null, prev = 0;
  const level = (t) => { if (t < del) return 0; t -= del; if (t < atk) return t / atk; t -= atk; if (t < hold) return 1; t -= hold; return dB(-Math.min(sus, 100 * t / dec)); };
  for (let n = 0; n < nMax; n += 64) {
    const t = n / SR, e = Math.min(64, nMax - n), tn = (n + e) / SR; let a;
    if (n + e <= nOff) a = level(tn); else { if (relDb === null) relDb = level(Math.max(nOff / SR, .002)); const fall = 100 * (tn - nOff / SR) / rel; if (fall > 66) return; a = relDb * dB(-fall); }
    a *= amp;
    if (filt) {
      let me = 0; if (m2) { let u = t - mdel; me = u < 0 ? 0 : u < matk ? u / matk : u < matk + mhold ? 1 : Math.max(msus, 1 - (u - matk - mhold) / mdec); }
      const f = Math.min(SR * .45, 8.176 * Math.pow(2, Math.max(1500, fc0 + m2 * me) / 1200)), w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * Q), n0 = 1 / (1 + al);
      b1 = (1 - c) * n0; b0 = b2 = b1 / 2; a1 = -2 * c * n0; a2 = (1 - al) * n0;
    }
    const da = (a - prev) / e;
    for (let j = 0; j < e; j++) {
      if (L) { while (pos >= L1) pos -= LN; } else if (pos >= end) return;
      const i = pos | 0, f = pos - i, p = base + i, s1 = pcm[p]; let s0, s2, s3;
      if (i > 0 && (!L || i + 2 < L1)) { s0 = pcm[p - 1]; s2 = pcm[p + 1]; s3 = pcm[p + 2]; }
      else { s0 = i > 0 ? pcm[p - 1] : s1; s2 = L && i + 1 >= L1 ? pcm[base + L0 + i + 1 - L1] : pcm[p + 1]; s3 = L && i + 2 >= L1 ? pcm[base + L0 + i + 2 - L1] : pcm[p + 2]; }
      let v = s1 + .5 * f * (s2 - s0 + f * (2 * s0 - 5 * s1 + 4 * s2 - s3 + f * (3 * (s1 - s2) + s3 - s0)));
      if (filt) { const y = b0 * (v + 2 * x1 + x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; v = y; }
      prev += da; out[i0 + n + j] += v * prev; pos += step;
    }
    prev = a;
  }
}
// 세기 자리(vf): 앞뒤 세기의 녹음을 겹쳐 이어 준다. 소리 길이(d)와 번갈아 쓰기(rr)로도 고른다
const layer = (f, k) => k <= f[0] && f[1] > f[0] || k >= f[3] && f[2] < f[3] ? 0 : k < f[1] ? Math.sqrt((k - f[0]) / (f[1] - f[0])) : k > f[2] ? Math.sqrt((f[3] - k) / (f[3] - f[2])) : 1;
function play(out, pack, id, notes) { const v = pack.voices[id]; let c = 0; for (const [t, e, p, vel] of notes) { const k = Math.min(127, Math.max(1, vel)) | 0, d = e - t; c++; for (const z of v.zones) { if (p < z.k[0] || p > z.k[1] || k < z.v[0] || k > z.v[1] || (z.d && (d < z.d[0] || d >= z.d[1])) || (z.rr && c % z.rr[1] !== z.rr[0])) continue; const g = z.vf ? layer(z.vf, k) : 1; if (g) voice(out, pack, z, p, k, t, Math.max(.03, d), g); } } }
// 세기별로 녹음한 한 번 치는 소리. 크기는 모두 같게 맞추고 음색만 세기를 따른다
function hit(pack, id, vel, c) {
  const k = Math.min(127, Math.max(1, vel)) | 0, M = (pack.struck = pack.struck || {}), L = pack.voices[id].zones.filter((z) => c % z.rr[1] === z.rr[0]).map((z) => [z, layer(z.vf, k)]).filter((a) => a[1]);
  const X = L.map(([z, g]) => { if (!M[z.at]) { const o = new Float32Array(SR * 4); let r = 0; for (let i = 0; i < z.n; i++) o[i] = pack.pcm[z.at + i]; for (let i = 0; i < SR * .3; i++) r += o[i] * o[i]; r = Math.sqrt(r / (SR * .3)); for (let i = 0; i < z.n; i++) o[i] /= r; M[z.at] = o; } return [M[z.at], g]; });
  if (X.length === 1) return X[0][0]; const o = new Float32Array(SR * 4), n = Math.max(...L.map((a) => a[0].n)); for (const [x, g] of X) for (let i = 0; i < n; i++) o[i] += x[i] * g; return o;
}
// 울리는 부분의 평균 크기(dB)
function loud(x) { const h = 8820, n = Math.floor(x.length / h), e = []; let mx = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = i * h; j < i * h + h; j++) s += x[j] * x[j]; s = Math.sqrt(s / h); e.push(s); if (s > mx) mx = s; } if (mx < 1e-7) return null; let s = 0, c = 0; for (const v of e) if (v > mx * .1) { s += v * v; c++; } return 10 * Math.log10(s / c + 1e-18); }
function biquad(x, c) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = c[0] * v + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x; }
function hp(f, q = Math.SQRT1_2) { const w = 2 * Math.PI * f / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q), n = 1 / (1 + a); return [(1 + c) / 2 * n, -(1 + c) * n, (1 + c) / 2 * n, -2 * c * n, (1 - a) * n]; }
function bp(f, q) { const w = 2 * Math.PI * f / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q), n = 1 / (1 + a); return [a * n, 0, -a * n, -2 * c * n, (1 - a) * n]; }

function lp(f, q) { const w = 2 * Math.PI * f / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q), n = 1 / (1 + a); return [(1 - c) / 2 * n, (1 - c) * n, (1 - c) / 2 * n, -2 * c * n, (1 - a) * n]; }
function peak(f, q, g) { const w = 2 * Math.PI * f / SR, A = Math.pow(10, g / 40), c = Math.cos(w), a = Math.sin(w) / (2 * q), n = 1 / (1 + a / A); return [(1 + a * A) * n, -2 * c * n, (1 - a * A) * n, -2 * c * n, (1 - a / A) * n]; }
// 기타 앰프: 낮은 소리를 덜고, 찌그러뜨리고, 스피커 통을 지나게 한다
function chain(x, C, k, bias) { // 필터 여럿을 한 번에. k 가 있으면 끝에서 찌그러뜨린다
  const n = C.length, c = new Float64Array(n * 5), z = new Float64Array(n * 2); C.forEach((q, i) => c.set(q, i * 5)); const off = k ? Math.tanh(bias) : 0;
  for (let i = 0; i < x.length; i++) { let v = x[i]; for (let m = 0; m < n; m++) { const o = m * 5, t = m * 2, y = c[o] * v + z[t]; z[t] = c[o + 1] * v - c[o + 3] * y + z[t + 1]; z[t + 1] = c[o + 2] * v - c[o + 4] * y; v = y; } if (k) { v = v * k + bias; const q = v * v; v = (v > 3 ? 1 : v < -3 ? -1 : v * (27 + q) / (27 + 9 * q)) - off; } x[i] = v; }
}
function amplify(x, A) { const l = loud(x); if (l === null) return; chain(x, [hp(A.low), lp(7000, .7)], A.drive * dB(-l) * .7, .12); chain(x, [hp(A.low * .7), lp(A.cab, .8), lp(A.cab * 1.15, .65), ...(A.mid ? [peak(2100, .8, A.mid)] : [])]); }
function fft(re, im, inv) {
  const n = re.length, T = fft.t && fft.t.n === n ? fft.t : (fft.t = (() => { const c = new Float64Array(n / 2), s = new Float64Array(n / 2), r = new Uint32Array(n), lg = Math.log2(n); for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(2 * Math.PI * i / n); s[i] = -Math.sin(2 * Math.PI * i / n); } for (let i = 0; i < n; i++) r[i] = (r[i >> 1] >> 1) | ((i & 1) << (lg - 1)); return { n, c, s, r }; })());
  for (let i = 0; i < n; i++) { const j = T.r[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, st = n / len; for (let i = 0; i < n; i += len) for (let k = 0, w = 0; k < h; k++, w += st) { const wr = T.c[w], wi = inv ? -T.s[w] : T.s[w], u = i + k, j = u + h, a = re[j] * wr - im[j] * wi, b = re[j] * wi + im[j] * wr; re[j] = re[u] - a; im[j] = im[u] - b; re[u] += a; im[u] += b; } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
// 홀 울림을 더한다
function hall(pack, sL, sR, oL, oR) {
  const H = pack.hall, n = sL.length; let N = 1024; while (N < H.n * 2) N <<= 1; const step = N - H.n;
  const hr = new Float64Array(N), hi = new Float64Array(N); for (let i = 0; i < H.n; i++) { hr[i] = pack.pcm[H.at + i] * H.gain; hi[i] = pack.pcm[H.at + H.n + i] * H.gain; } fft(hr, hi);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let a = 0; a < n; a += step) {
    re.fill(0); im.fill(0); const e = Math.min(step, n - a); for (let i = 0; i < e; i++) { const l = sL[a + i], r = sR[a + i]; re[i] = .75 * l + .25 * r; im[i] = .75 * r + .25 * l; }
    fft(re, im);
    for (let k = 0; k <= N / 2; k++) {
      const j = (N - k) & (N - 1);
      // 한 번에 돌린 두 채널을 나눈다
      const ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2, pr = (hr[k] + hr[j]) / 2, pi = (hi[k] - hi[j]) / 2, qr = (hi[k] + hi[j]) / 2, qi = (hr[j] - hr[k]) / 2;
      const yr = ar * pr - ai * pi, yi = ar * pi + ai * pr, zr = br * qr - bi * qi, zi = br * qi + bi * qr;
      re[k] = yr - zi; im[k] = yi + zr; re[j] = yr + zi; im[j] = -yi + zr;
    }
    fft(re, im, true); const m = Math.min(N, n - a); for (let i = 0; i < m; i++) { oL[a + i] += re[i]; oR[a + i] += im[i]; }
  }
}
function lufs(L, R) {
  const w = 2 * Math.PI * 1681.974 / SR, A = Math.pow(10, 3.99984 / 40), c = Math.cos(w), al = Math.sin(w) / (2 * .70718), s = 2 * Math.sqrt(A) * al, n = (A + 1) - (A - 1) * c + s;
  const sh = [A * ((A + 1) + (A - 1) * c + s) / n, -2 * A * ((A - 1) + (A + 1) * c) / n, A * ((A + 1) + (A - 1) * c - s) / n, 2 * ((A - 1) - (A + 1) * c) / n, ((A + 1) - (A - 1) * c - s) / n], hh = hp(38.135, .50033), hop = 4410, k = Math.floor(L.length / hop), e = new Float64Array(k);
  for (const X of [L, R]) { let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, d1 = 0, d2 = 0; for (let i = 0; i < k * hop; i++) { const v = X[i], y = sh[0] * v + sh[1] * a1 + sh[2] * a2 - sh[3] * b1 - sh[4] * b2; a2 = a1; a1 = v; b2 = b1; b1 = y; const z = y - 2 * c1 + c2 - hh[3] * d1 - hh[4] * d2; c2 = c1; c1 = y; d2 = d1; d1 = z; e[(i / hop) | 0] += z * z; } }
  const P = []; for (let i = 0; i + 4 <= k; i++) P.push((e[i] + e[i + 1] + e[i + 2] + e[i + 3]) / (4 * hop)); const l = (p) => -.691 + 10 * Math.log10(p + 1e-15), mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  let q = P.filter((p) => l(p) > -70); const th = l(mean(q)) - 10; q = q.filter((p) => l(p) > th); return l(mean(q));
}
function limit(L, R, ceil) { // 튀는 곳만 앞서 눌러 준다
  const n = L.length, w = Math.round(.004 * SR), W = 2 * w + 1, r = Math.exp(-1 / (.12 * SR)), need = new Float32Array(n); let lo = 1; for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])); need[i] = p > ceil ? ceil / p : 1; if (need[i] < lo) lo = need[i]; }
  if (lo === 1) return 0; const dq = new Int32Array(n); let h = 0, t = 0, d = 0, sum = 0; const g = new Float32Array(n);
  for (let i = 0; i < n + w; i++) { if (i < n) { while (t > h && need[dq[t - 1]] >= need[i]) t--; dq[t++] = i; } const c = i - w; if (c < 0) continue; while (dq[h] < i - W + 1) h++; const v = 1 - need[dq[h]]; d = d * r + v * (1 - r); g[c] = 1 - Math.max(v, d); }
  const hw = w >> 1; for (let i = 0; i < Math.min(n, hw); i++) sum += g[i]; let cnt = Math.min(n, hw); for (let i = 0; i < n; i++) { if (i + hw < n) { sum += g[i + hw]; cnt++; } if (i - hw - 1 >= 0) { sum -= g[i - hw - 1]; cnt--; } const v = sum / cnt; L[i] *= v; R[i] *= v; }
  return 20 * Math.log10(lo);
}

function render(score, con, pack, opt = {}) {
  const t00 = Date.now(), B = beatMap(score, con), tq = (q) => timeOf(B, q), from = opt.from || 1, to = opt.to || score.bars + 1, off = Math.max(0, tq((from - 1) * 4) - .4), total = tq((to - 1) * 4) + 2.4 - off, NN = Math.ceil(total * SR);
  const oL = new Float32Array(NN), oR = new Float32Array(NN), sL = new Float32Array(NN), sR = new Float32Array(NN);
  const dyn = curve(con.dynamics, 'db'), marks = (con.marks || []).flatMap((m) => span(m.at).map(([a, z]) => ({ ...m, a, z })));
  const has = (m, part) => !m.who || m.who === 'tutti' || m.who.some((w) => part.startsWith(w));
  // 지휘가 이 줄, 이 자리에 주는 크기(dB)
  const edge = (m, b) => Math.max(0, Math.min(1, (b - m.a) / m.ease + 1, (m.z - b) / m.ease)); // 앞 음표가 잘리지 않게 구간 바로 앞에서 열고, 끝 안쪽에서 닫는다
  const beatOpen = (m, b) => { const q = ((b - 1) * 4 + .1) % 4, k = Math.floor(q), u = q - k; if (!m.on.includes(k)) return -m.off; const w = u < .5 ? 1 : u < .6 ? 1 - (u - .5) * 10 : 0; return m.up * w - m.down * (1 - w); };
  const shape = (part) => { const M = marks.filter((m) => m.db && !m.ease && has(m, part)), X = marks.filter((m) => m.ease && (m.db || m.mark === 'pulse') && has(m, part)); return (b) => { let v = dyn(b); for (const m of X) if (b >= m.a - m.ease && b < m.z) v += edge(m, b) * (m.mark === 'pulse' ? beatOpen(m, b) : m.db * (m.fall ? 1 - (b - m.a) / (m.z - m.a) : 1)); for (const m of M) { if (b < m.a || b >= m.z) continue; const u = (b - m.a) / (m.z - m.a); v += m.db * (m.mark === 'tutti' ? 1 - u : m.mark === 'meno-forte' ? Math.min(1, (b - m.a) / .75) : Math.min(1, (b - m.a) / .1 + .2)); } return v; }; };
  const len = (part, b) => { let k = 1; for (const m of marks) if (m.mark === 'tenuto' && b >= m.a && b < m.z && has(m, part)) k *= m.length; return k; };
  const acc = (part, b) => { let k = 0; for (const m of marks) if (m.mark === 'marcato' && b >= m.a && b < m.z && has(m, part)) k += m.accent; return k; };
  const eff = (part, b) => { let k = 0; for (const m of marks) if (m.mark === 'cuivre' && b >= m.a && b < m.z && has(m, part)) k += m.effort || 0; return k; }; // 쇳소리 나게(cuivré): 더 센 녹음을 고르게 한다
  const vx = [-29, -24, -19, -14, -10, -6], vy = [38, 50, 66, 84, 102, 116], velo = (l) => { if (l <= vx[0]) return vy[0]; for (let i = 1; i < 6; i++) if (l <= vx[i]) return vy[i - 1] + (vy[i] - vy[i - 1]) * (l - vx[i - 1]) / (vx[i] - vx[i - 1]); return vy[5]; };
  const secs = score.balance.map((s, i) => ({ a: at(s.at), z: i + 1 < score.balance.length ? at(score.balance[i + 1].at) : score.bars + 1, db: s.db })), by = {}; for (const n of score.notes) (by[n[0]] = by[n[0]] || []).push(n);
  let count = 0, done = 0; const parts = Object.keys(by).filter((p) => !opt.parts || opt.parts.includes(p));
  const over = opt.over || [], cut0 = over.map((o) => [o.a, o.z]), seats = (cast, only) => parts.flatMap((part) => { const cp = cast && cast.parts, c = cp && (cp[part] || cp[part.split(' ')[0]]), ins = c && c.play && pack.instruments[c.play]; if (!ins) return [[part, SEAT[part], null, c ? c.level : 0]]; const seat = (p) => [p, 0, ins.send, ins.cut]; return ins.double ? [[part, seat(-Math.abs(c.pan)), ins, c.level - 3, 1], [part, seat(Math.abs(c.pan)), ins, c.level - 3, 2]] : [[part, seat(c.pan), ins, c.level, 0]]; }).map(([p, s, i, l, k]) => [p, s, i, l, k || 0, only]), jobs = [...seats(opt.cast, null), ...over.flatMap((o) => seats(o.cast, [o.a, o.z]))];
  for (const [part, seat, ins, trim0, take, only] of jobs) { const trim = trim0 + (only ? over.find((o) => o.a === only[0]).db || 0 : 0), mine = (n) => { const b = n[1] / 4 + 1; return only ? b >= only[0] && b < only[1] : !cut0.some(([a, z]) => b >= a && b < z); };
    const cut = hp(seat[3]), send = dB(seat[2]), th = (seat[0] + 1) * Math.PI / 4, gl = Math.cos(th) * 1.414, gr = Math.sin(th) * 1.414, amp = shape(part), str = STR.has(part), strike = ins && ins.strikes, drum = ins ? !!(ins.hits || strike) : part === 'B.D.' || part === 'Cym.', num = (v) => ins ? '+' + v : v, V0 = strike ? null : ins ? num(ins.voice) : pack.parts[part], VP = ins ? num(ins.mute) : (pack.parts[part] || '').split(':')[0] + ':45';
    for (const S of secs) {
      if (S.z <= from || S.a >= to) continue; if (only && (S.z <= only[0] || S.a >= only[1])) continue; const notes = by[part].filter((n) => n[1] / 4 + 1 >= S.a && n[1] / 4 + 1 < S.z && (!over.length || mine(n))); if (!notes.length) continue;
      const V1 = ins && ins.stopped && part === 'Hn. 1-2' && S.a < 26 ? num(ins.stopped) : V0; // 첫머리 호른은 손으로 막는다
      const T0 = tq((S.a - 1) * 4) - .4, T = tq((S.z - 1) * 4) - T0 + 1.8, nd = rng((take || 0) * 977 + S.a * 31 + [...part].reduce((x, c) => x + c.charCodeAt(0) * 7, 0)), ev = { arco: [], pz: [], tr: [] }; let shift = 0, soft = 0;
      if (ins && ins.range) { const K = notes.flatMap((n) => n[3]), hi = Math.max(...K), lo = Math.min(...K); while (hi + shift > ins.range[1]) shift -= 12; while (lo + shift < ins.range[0]) shift += 12; }
      for (const [, q, d, ps, f, grace] of notes) {
        const b = q / 4 + 1, bt = q % 4, dur = tq(q + d) - tq(q), k = len(part, b);
        let v = velo(amp(b)) + (bt === 0 ? 4 : bt === 2 ? 1.5 : bt % 1 === 0 ? 0 : -4) + nd(2.2); if (f.includes('a')) v += 10 + acc(part, b); else if (bt === 0) v += acc(part, b) / 2; v += eff(part, b);
        const mode = f.includes('p') ? 'pz' : 'arco', id = drum ? '128:48' : mode === 'pz' ? VP : V1, lead = pack.voices[id].lead, lag = (p, m) => ((m || lead)[p] ?? .003) * (mode === 'pz' && !m ? 1 : .85) + seat[1], t0 = tq(q) - T0 + nd(.0045);
        if (drum && ins && !strike) { // 드럼: 악보의 큰북·심벌·팀파니 자리를 그대로 친다
          const roll = f.includes('r'), solo = roll && !(by['B.D.'] || []).some((n) => n[1] / 4 + 1 >= S.a && n[1] / 4 + 1 < S.z), first = Math.floor(b) === S.a && bt === 1, set = roll && !solo ? ins.roll : ins.accent && (f.includes('a') || first) ? ins.accent : ins.hits, times = roll ? Math.round(d * 4) : 1;
          for (let z = 0; z < times; z++) for (const [key0, lv] of set) {
            const key = ins.high && !roll && ps[0] > 44 ? ins.high[0][0] : key0, c = (pack.hits = pack.hits || {}); if (!c[key]) { const o = new Float32Array(SR * 4); play(o, pack, '+128:16', [[0, 5, key, 110]]); let r = 0; for (let i = 0; i < SR * .12; i++) r += o[i] * o[i]; r = Math.sqrt(r / (SR * .12)); for (let i = 0; i < o.length; i++) o[i] /= r; c[key] = o; }
            const u = roll ? z * .25 : 0, bb = b + u / 4, g = dB(amp(bb) + (S.db[part] ?? -8) + trim + lv + (f.includes('a') ? 1.5 : 0) - (roll && z % 4 ? 2 : 0) + nd(.5)), i0 = Math.round((tq(q + u) + nd(.002) - off) * SR), x = c[key]; count++;
            const m = Math.min(x.length, NN - i0); for (let i = Math.max(0, -i0); i < m; i++) { const v = x[i] * g, j = i0 + i; oL[j] += v * gl; oR[j] += v * gr; sL[j] += v * gl * send; sR[j] += v * gr * send; }
          }
          continue;
        }
        if (drum) { // 큰북·심벌: 한 번 친 소리를 크기 맞춰 놓고 손으로 멈춘다
          const key = part === 'B.D.' ? 36 : 57, H = (render.hit = render.hit || {}); if (!strike && !H[key]) { const o = new Float32Array(SR * 4); play(o, pack, '128:48', [[0, 5, key, 105]]); let r = 0; for (let i = 0; i < SR * .3; i++) r += o[i] * o[i]; r = Math.sqrt(r / (SR * .3)); for (let i = 0; i < o.length; i++) o[i] /= r; H[key] = o; }
          const g = dB(amp(b) + (S.db[part] ?? -8) + trim + (f.includes('a') ? 1.5 + acc(part, b) * .15 : 0) + nd(.4)), big = b >= 74 && b < 84 && Math.floor(b) % 4 >= 2, last = b >= 88, ho = part === 'B.D.' ? .4 : last ? 1.6 : big ? .45 : .16, de = part === 'B.D.' ? .35 : last ? 1.3 : big ? .45 : .28, i0 = Math.round((tq(q) + nd(.003) - off) * SR), x = strike ? hit(pack, '+' + strike, v, count) : H[key]; count++;
          for (let i = 0; i < x.length; i++) { const j = i0 + i; if (j < 0 || j >= NN) continue; const u = i / SR, v = x[i] * g * (u > ho ? Math.exp(-(u - ho) / de) : 1) * (i > x.length - 4000 ? (x.length - i) / 4000 : 1); oL[j] += v * gl; oR[j] += v * gr; sL[j] += v * gl * send; sR[j] += v * gr * send; }
          continue;
        }
        ps.forEach((p0, j) => { const p = p0 + shift;
          if (f.includes('r')) { const n = Math.floor(dur * 13.5); for (let z = 0; z < n; z++) { const u = z / n, a = tq(q) + u * dur - T0 + nd(.004); ev.arco.push([a, a + .5, p, velo(amp(b + u * d / 4)) - 10 + nd(3) + (z ? 0 : 9)]); } return; }
          if (f.includes('t')) {
            const n = Math.round(d * 4); for (let z = 0; z < n; z++) { const a = tq(q + z * .25) - T0 - lag(p) + nd(.005); ev.arco.push([Math.max(.005, a), a + (tq(q + .25) - tq(q)) * .9, p, v - (z === 0 ? 0 : ins ? 4 : z % 2 ? 12 : 7)]); }
            if (ins) return;
            const tl = pack.voices[pack.parts[part].split(':')[0] + ':44'].lead, a = Math.max(.005, t0 - lag(p, tl)); ev.tr.push([a, a + Math.max(dur * .98, .05), p, v]); return;
          }
          let e = mode === 'pz' ? (ins ? Math.max(.07, dur * .8) : Math.max(dur, .5)) : part === 'Timp.' ? Math.max(dur, .7) : f.includes('s') ? (dur > .2 ? Math.max(.075, dur * .5 * k) : Math.max(.065, dur * .62 * Math.min(k, 1.3))) : f.includes('q') ? dur * 1.03 : f.includes('l') ? dur * .72 : str ? dur * Math.min(.97, (dur < .45 ? .8 : .9) * k) : dur * Math.min(.97, (dur < .5 ? .72 : .93) * k);
          const a = Math.max(.005, t0 - lag(p)); ev[mode].push([a + j * .004, a + Math.max(e, .05), p, v]);
          if (j === 0 && grace) grace.forEach((g, z) => { const s = Math.max(.005, a - .048 * (grace.length - z)); ev[mode].push([s, s + .05, g + shift, v - 14 + 3 * z]); });
        });
      }
      const bed = (L, id) => { // 같은 음이 겹치면 앞 음을 먼저 놓는다
        if (!L.length) return null; L.sort((x, y) => x[0] - y[0]); const last = {}; for (const x of L) { const l = last[x[2]]; if (l && l[1] > x[0] - .018) l[1] = Math.max(l[0] + .03, x[0] - .018); last[x[2]] = x; }
        const o = new Float32Array(Math.ceil(T * SR)); play(o, pack, id, L); count += L.length; return o;
      };
      const mixAt = (X, Y, g) => { for (let i = 0; i < X.length; i++) X[i] += Y[i] * g; };
      if (drum) continue;
      const bank = (pack.parts[part] || '').split(':')[0]; let X = bed(ev.arco, V1); const Z = bed(ev.tr, bank + ':44'), P = bed(ev.pz, VP);
      if (ins && ins.amp) { if (X) amplify(X, ins.amp); soft = P && !X ? ins.muted || 0 : 0; if (P) amplify(P, { ...ins.amp, low: ins.amp.low * 1.7, drive: ins.amp.drive * .8 }); } // 막은 음은 짧게, 낮은 울림은 덜어 엉기지 않게
      if (Z) mixAt(X, Z, dB(loud(X) - loud(Z) - 2.5));
      if (!ins && part === 'Hn. 1-2' && S.a < 26) { const y = biquad(X, hp(420)), z = biquad(Float32Array.from(y), bp(2040, 1.07)); mixAt(X, z, 2.2); } // 손으로 막은 호른
      if (P) { if (X) { const g = dB(-loud(X)), h = dB(-loud(P)); for (let i = 0; i < X.length; i++) X[i] = X[i] * g + P[i] * h; } else X = P; }
      const lv = loud(X); if (lv === null) continue; biquad(X, cut);
      const w = (S.db[part] ?? -8) + trim + soft, i0 = Math.round((T0 - off) * SR), fade = 8820; let g = 0, dg = 0;
      let qi = 0; const barAt = (t) => { while (qi < B.length - 2 && B[qi + 1] <= t) qi++; const u = B[qi] > t ? 0 : Math.min(1, (t - B[qi]) / (B[qi + 1] - B[qi])); return Math.min(S.z - .002, Math.max(S.a, (qi + u) / 4 + 1)); };
      const G = (n) => { const t = T0 + n / SR; let v = dB(amp(barAt(t)) + w - lv); if (S.a === 1) { const u = t - .9; v *= u < 0 ? .5 : u < .5 ? .5 + u : u < 2.2 ? 1 - .2 * (u - .5) / 1.7 : Math.max(.35, .8 - .45 * (u - 2.2) / .8); } return v; };
      g = G(0);
      for (let n = 0; n < X.length; n += 128) { const e = Math.min(128, X.length - n), g1 = G(n + e); dg = (g1 - g) / e; for (let j = 0; j < e; j++) { const i = i0 + n + j; g += dg; if (i < 0 || i >= NN) continue; const l = X.length - n - j, x = X[n + j] * g * (l < fade ? l / fade : 1), a = x * gl, c = x * gr; oL[i] += a; oR[i] += c; sL[i] += a * send; sR[i] += c * send; } g = g1; }
    }
    if (opt.progress) opt.progress(++done / jobs.length * .85);
  }
  const t1 = Date.now(); hall(pack, sL, sR, oL, oR); const t2 = Date.now(); if (opt.progress) opt.progress(.95);
  const I = opt.gain === undefined ? lufs(oL, oR) : null, gain = opt.gain === undefined ? (opt.lufs ?? -14.6) - I : opt.gain, k = dB(gain); for (let i = 0; i < NN; i++) { oL[i] *= k; oR[i] *= k; }
  const sq = limit(oL, oR, dB(-2.2)), f = Math.round(1.2 * SR); for (let i = 0; i < f; i++) { const u = Math.pow(i / f, 1.5); oL[NN - 1 - i] *= u; oR[NN - 1 - i] *= u; }
  return { L: oL, R: oR, sr: SR, beats: Array.from(B, (t) => +(t - off).toFixed(4)), seconds: total, voices: count, gain, squeeze: sq, ms: { sound: t1 - t00, hall: t2 - t1, all: Date.now() - t00 } };
}
function wav(L, R) { const n = L.length, b = new ArrayBuffer(44 + n * 4), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }; s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true); const o = new Int16Array(b, 44); for (let i = 0; i < n; i++) { o[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } return b; }

const api = { render, play, addPack, amplify, limit, beatMap, openPack, wav, lufs, at, SR }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Conduct = api;
if (typeof importScripts === 'function') root.onmessage = (e) => { const d = e.data; if (d.add) { addPack(root.P, d.add, d.pcm); postMessage({ ready: 1 }); return; } if (d.pack) { root.P = openPack(d.pack, d.pcm); root.S = d.score; postMessage({ ready: 1 }); return; } const r = render(root.S, d.conduct, root.P, { ...d.opt, progress: (p) => postMessage({ id: d.id, p }) }); if (d.raw) { postMessage({ id: d.id, L: r.L, R: r.R, beats: r.beats, ms: r.ms, seconds: r.seconds }, [r.L.buffer, r.R.buffer]); return; } const w = wav(r.L, r.R); postMessage({ id: d.id, wav: w, beats: r.beats, ms: r.ms, voices: r.voices, seconds: r.seconds }, [w]); };
})(typeof self !== 'undefined' ? self : this);
