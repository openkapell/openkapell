/* 덧대기(orchestra-patch/0) → 지휘 표시. 원래 지휘는 고치지 않고 구간에만 얹는다. 브라우저와 Node 에서 같은 코드.
   { format: "orchestra-patch/0", on: "grieg-king.blaze", bars: [46, 54], burst: 50, moves: [{ do: "meno-forte", how: 2 }] }  bars 의 끝은 그 마디를 넣지 않는다 */
(function (root) {
const LOW = ['Vc.', 'Cb.', 'Bsn.', 'Timp.', 'B.D.', 'Tba.', 'Tbn. 3'];
const num = (s) => { s = String(s); const pre = s.endsWith('-'); if (pre) s = s.slice(0, -1); const [b, k] = s.split('.'); return +b + ((k ? +k : 1) - 1) / 4 - (pre ? .01 : 0); };
const val = (T, b) => { if (b <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (T[i][0] >= b) { const u = (b - T[i - 1][0]) / (T[i][0] - T[i - 1][0] || 1); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * u; } return T[T.length - 1][1]; };
// 이 마디에서 가락을 맡은 줄. 악보의 기본 균형(balance)에서 가장 앞선 줄이 가락이다
function leads(score, a, z) {
  const B = score.balance.map((s, i, L) => ({ a: num(s.at), z: i + 1 < L.length ? num(L[i + 1].at) : score.bars + 1, db: s.db })), out = [];
  for (const s of B) { const x = Math.max(a, s.a), y = Math.min(z, s.z); if (y <= x) continue; const all = Object.keys(s.db), top = Math.max(...Object.values(s.db)); let L = all.filter((p) => s.db[p] >= top - 2.05); if (s.a >= 50 && s.a < 76) L = all.filter((p) => /^(Vln|Vla|Picc|Fl|Ob|Cl)/.test(p)); if (s.a >= 74 && L.length > 8) L = all; const q = out[out.length - 1]; if (q && q.L.join() === L.join()) q.z = y; else out.push({ a: x, z: y, L, R: all.filter((p) => !L.includes(p)) }); }
  return out;
}
const V = { // 정도 셋의 값. 23절의 자로 재서 정했다 (tune.js, dist.py)
  hold: [{ db: -4, len: .85, up: 2, wait: 1.06 }, { db: -6.5, len: .7, up: 3, wait: 1.12 }, { db: -8.5, len: .6, up: 3.5, wait: 1.22 }],
  beat: [{ up: 2, down: 7, off: 5, lead: -2.5, len: .7 }, { up: 2.5, down: 11, off: 8, lead: -4, len: .55 }, { up: 3, down: 16, off: 12, lead: -6, len: .42 }],
  tempo: [.8, 1.16, 1.32], lead: [[3, -3], [4.5, -5], [6, -8]], bass: [[2.5, -3], [3.5, -5.5], [4.5, -8]]
};
function apply(score, base, patches, metal) {
  const con = { ...base, marks: [...base.marks] }, over = [], add = (a, z, mark, who, o) => con.marks.push({ at: `${a}-${z - 1}`, mark, who, ease: .06, ...o }), mid = (a, z, mark, who, o) => { const at = (b) => `${Math.floor(b)}.${Math.round((b % 1) * 4) + 1}`; con.marks.push({ at: `${at(a)}-${at(z)}`, mark, who, ease: .06, ...o }); };
  let T = base.tempo.map((x) => [num(x.at), x.bpm]);
  for (const p of patches) { const [a, z] = p.bars, many = p.moves.filter((m) => m.do !== 'stringendo' && m.do !== 'casting').length; if (many > 1) add(a, z, 'mezzo-forte', 'tutti', { db: -2 * (many - 1) }); /* 여럿을 겹치면 큰 곳이 눌려 거칠어진다 */ for (const m of p.moves) {
    if (m.do === 'meno-forte') { const v = V.hold[m.how], c = p.burst || a + Math.floor((z - a) / 2); add(a, c, 'meno-forte', 'tutti', { db: v.db }); con.marks.push({ at: `${a}-${c - 1}`, mark: 'tenuto', who: 'tutti', length: v.len }, { at: `${c - 1}.4`, mark: 'caesura', stretch: v.wait }); add(c, Math.min(z, c + 4), 'tutti', 'tutti', { db: v.up, fall: 1 }); con.marks.push({ at: `${c}-${Math.min(z, c + 2) - 1}`, mark: 'cuivre', who: ['Hn.', 'Tpt.', 'Tbn.', 'Tba.'], effort: 6 + m.how * 5 }); }
    if (m.do === 'marcato') { const v = V.beat[m.how]; add(a, z, 'mezzo-forte', 'tutti', { db: m.how ? 1.5 : 1 }); for (const s of leads(score, a, z)) { const acc = s.R.length ? s.R : s.L, low = acc.filter((q) => LOW.some((w) => q.startsWith(w))), back = acc.filter((q) => !low.includes(q));
      if (s.R.length) mid(s.a, s.z, 'accompaniment', s.L, { db: v.lead });
      if (low.length) mid(s.a, s.z, 'pulse', low, { on: [0, 2], up: v.up, down: v.down, off: v.off }); if (back.length) mid(s.a, s.z, 'pulse', back, { on: [1, 3], up: v.up, down: v.down, off: v.off });
      con.marks.push({ at: rng(s.a, s.z), mark: 'tenuto', who: acc, length: v.len }, { at: rng(s.a, s.z), mark: 'cuivre', who: ['Tbn.', 'Tba.', 'Tpt.', 'B.D.', 'Cym.', 'Timp.'], effort: 6 + m.how * 6 }); } }
    if (m.do === 'stringendo') { const k = V.tempo[m.how], cap = (x) => Math.min(x, 236), at = [...new Set([a, a + 1, ...T.map((x) => x[0]).filter((x) => x > a + 1 && x < z - 1), z - 1, z])].sort((x, y) => x - y), inn = at.map((x) => [x, x === a || x === z ? val(T, x) : cap(val(T, x) * k)]); T = [...T.filter((x) => x[0] < a), ...inn, ...T.filter((x) => x[0] > z)]; }
    if (m.do === 'hauptstimme') { const v = V.lead[m.how]; for (const s of leads(score, a, z)) if (s.R.length) { mid(s.a, s.z, 'hauptstimme', s.L, { db: v[0] }); mid(s.a, s.z, 'accompaniment', s.R, { db: v[1] }); } }
    if (m.do === 'basso') { const v = V.bass[m.how]; add(a, z, 'basso', LOW, { db: v[0] }); add(a, z, 'accompaniment', ['Vln.', 'Vla.', 'Picc.', 'Fl.', 'Ob.', 'Cl.', 'Hn.', 'Tpt.', 'Tbn. 1-2', 'Cym.'], { db: v[1] }); }
    if (m.do === 'casting') over.push({ a, z, cast: metal, db: 1.5 });
  } }
  con.tempo = T.map(([b, bpm]) => ({ b, bpm })); return { conduct: con, over };
}
const rng = (a, z) => { const at = (b) => `${Math.floor(b)}.${Math.round((b % 1) * 4) + 1}`; return Number.isInteger(a) && Number.isInteger(z) ? `${a}-${z - 1}` : `${at(a)}-${at(z)}`; };
const api = { apply, leads, V, num }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Patch = api;
})(typeof self !== 'undefined' ? self : this);
