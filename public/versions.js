// 같은 곡의 다른 버전으로 옮겨 가도 같은 대목에서 이어 듣게, 두 악보의 시간을 맞춘다 (2026-12-23, 마루)
// 음이름 열두 개의 세기를 짧은 토막으로 나눠 두 버전을 나란히 놓고, 가장 비슷한 길을 따라간다. 조가 달라도, 빠르기가 달라도 된다.
// 계산은 별도 일꾼(Worker)이 이 파일을 다시 읽어 뒤에서 한다. 재생 화면은 멈추지 않는다.
if (typeof document === 'undefined' && typeof importScripts === 'function') { self.window = self; importScripts(`/instruments-db.js${self.location.search}`, `/midi-parser.js${self.location.search}`); }
window.Versions = (() => {
  const HOP = 0.25, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function feat(notes, dur, hop) { // 토막마다 음이름 열두 개 (길이를 1로)
    const n = Math.max(2, Math.ceil(dur / hop)), F = new Float32Array(n * 12);
    for (const x of notes) { const a = Math.max(0, x.start), b = Math.min(x.end, a + 3), p = x.note % 12, v = Math.sqrt(x.vel || 0.5); for (let k = Math.floor(a / hop), e = Math.min(n - 1, Math.floor(b / hop)); k <= e; k++) F[k * 12 + p] += v * (Math.min(b, (k + 1) * hop) - Math.max(a, k * hop)) + (k === Math.floor(a / hop) ? 0.12 * v : 0); }
    for (let k = 0; k < n; k++) { let s = 0; for (let p = 0; p < 12; p++) { const v = Math.sqrt(F[k * 12 + p]); F[k * 12 + p] = v; s += v * v; } s = Math.sqrt(s) || 1; for (let p = 0; p < 12; p++) F[k * 12 + p] /= s; }
    return { n, F };
  }
  function path(A, B, rot, band) { // 가장 비슷한 길. 비스듬한 띠 안에서만 찾아 빠르게 끝낸다
    const n = A.n, m = B.n, w = Math.max(24, Math.ceil(m * band)), W = 2 * w + 1, back = new Uint8Array(n * W); let prev = new Float32Array(W + 2).fill(1e9), cur = new Float32Array(W + 2), pc = 0;
    for (let i = 0; i < n; i++) {
      const c = Math.round(i * (m - 1) / (n - 1)), d = c - pc; pc = c; cur.fill(1e9);
      for (let q = 0; q < W; q++) {
        const j = c - w + q; if (j < 0 || j >= m) continue; let s = 0; for (let p = 0; p < 12; p++) s += A.F[i * 12 + p] * B.F[j * 12 + (p + rot) % 12];
        const cost = 1 - s; if (!i && !j) { cur[q + 1] = cost; continue; }
        const up = q + d + 1 >= 0 && q + d + 1 < W + 2 ? prev[q + d + 1] : 1e9, dg = q + d >= 0 && q + d < W + 2 ? prev[q + d] : 1e9, lf = cur[q]; // up: i만, dg: 둘 다, lf: j만
        let b = dg, k = 0; if (up + 0.05 < b) { b = up + 0.05; k = 1; } if (lf + 0.05 < b) { b = lf + 0.05; k = 2; } cur[q + 1] = b + cost; back[i * W + q] = k;
      }
      const x = prev; prev = cur; cur = x;
    }
    const P = []; let i = n - 1, j = m - 1; while (i >= 0 && j >= 0) { P.push([i, j]); if (!i && !j) break; const k = back[i * W + (j - Math.round(i * (m - 1) / (n - 1)) + w)]; if (!i) j--; else if (!j) i--; else if (k === 1) i--; else if (k === 2) j--; else { i--; j--; } }
    return { P: P.reverse(), cost: prev[m - 1 - Math.round(m - 1) + w + 1] / (n + m) * 2 };
  }
  function align(a, b) { // a, b: { notes, durationSec } → [[a의 시각, b의 시각], …]
    const da = a.durationSec, db = b.durationSec, big = Math.max(da, db) / 150, A0 = feat(a.notes, da, big), B0 = feat(b.notes, db, big); let rot = 0, best = 1e9;
    for (let r = 0; r < 12; r++) { const c = path(A0, B0, r, 0.3).cost + (r ? 0.02 : 0); if (c < best) { best = c; rot = r; } }
    const hop = Math.max(HOP, Math.max(da, db) / 3600), R = path(feat(a.notes, da, hop), feat(b.notes, db, hop), rot, 0.16), pts = [[0, 0]]; let i = 0;
    const L = R.P, step = Math.max(2, Math.round(1 / hop)); while (i < L.length) { let j = i, x = 0, y = 0; while (j < L.length && L[j][0] < L[i][0] + step) { x += L[j][0]; y += L[j][1]; j++; } const k = j - i, p = [(x / k + 0.5) * hop, (y / k + 0.5) * hop], q = pts[pts.length - 1]; if (p[0] > q[0]) pts.push([p[0], Math.max(q[1], p[1])]); i = j; } // 1초쯤씩 묶어 매끈하게
    pts.push([Math.max(da, pts[pts.length - 1][0] + 0.01), db]); return { pts, rot, cost: R.cost };
  }
  // ── 화면 쪽: 미리 맞춰 두고, 누르면 바로 답한다
  const done = new Map(), asked = new Set(); let man = null;
  function warm(from, others) { // 지금 곡과 다른 버전들의 시간을 뒤에서 맞춰 둔다
    const L = others.filter((x) => x !== from && !asked.has(`${from}>${x}`)); if (!L.length || !window.Worker) return;
    if (!man) { try { const me = document.querySelector('script[src*="/versions.js"]'); man = new Worker(me ? me.getAttribute('src') : '/versions.js'); man.onmessage = (e) => { if (e.data.pts) done.set(e.data.key, e.data.pts); else asked.delete(e.data.key); }; man.onerror = () => { man = null; asked.clear(); }; } catch (e) { return; } }
    L.forEach((x) => { asked.add(`${from}>${x}`); man.postMessage({ from, to: x }); });
  }
  function time(from, to, t) { // from의 t초는 to의 몇 초인가. 아직 못 맞췄으면 null
    const P = done.get(`${from}>${to}`); if (!P) return null; let a = 0, b = P.length - 1; if (t <= P[0][0]) return P[0][1]; if (t >= P[b][0]) return P[b][1];
    while (a + 1 < b) { const m = (a + b) >> 1; if (P[m][0] <= t) a = m; else b = m; } const [x0, y0] = P[a], [x1, y1] = P[b]; return y0 + (y1 - y0) * (x1 > x0 ? (t - x0) / (x1 - x0) : 0);
  }
  return { align, warm, time };
})();
if (typeof document === 'undefined' && typeof importScripts === 'function') {
  const kept = new Map(), load = (f) => { if (!kept.has(f)) { kept.set(f, fetch(`/api/scores/${encodeURIComponent(f)}`).then((x) => { if (!x.ok) throw new Error(x.status); return x.arrayBuffer(); }).then((b) => self.parseMidiBuffer(b))); if (kept.size > 6) kept.delete(kept.keys().next().value); } return kept.get(f); };
  self.onmessage = async ({ data: { from, to } }) => {
    const key = `${from}>${to}`;
    try { const [a, b] = await Promise.all([load(from), load(to)]), R = self.Versions.align(a, b); self.postMessage({ key, pts: R.cost < 0.4 ? R.pts : [[0, 0], [a.durationSec, 0]] }); } // 같은 곡의 다른 연주는 0.05~0.26, 편곡이 다르면 0.5를 넘는다(캐러밴). 편곡이 다르면 어디서 눌러도 처음부터
    catch (e) { kept.delete(from); kept.delete(to); self.postMessage({ key }); }
  };
}
