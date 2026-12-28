// 여기 바꾸기의 소리를 만드는 일꾼(worker_threads). 서버가 멈추지 않게 따로 돈다. 소리 묶음을 메모리에 들고 있고, 쓰지 않으면 here.js 가 내보낸다
const { parentPort, workerData } = require('worker_threads'), { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const C = require('./engine.js'), Patch = require('./patch.js'), { root, out, bin } = workerData, SR = C.SR, env = { ...process.env, PATH: bin };
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), songs = new Map(); let pack = null; const have = new Set();
function wavOf(name) { // FLAC 을 풀어 44바이트 머리를 붙인 16비트로
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(root, 'packs', `${name}.flac`), '-f', 's16le', '-ac', '1', '-ar', String(SR), '-'], { env, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`소리 묶음을 풀지 못했습니다(${name}). ${String(r.stderr || r.error || '').slice(-160)}`); const b = new ArrayBuffer(44 + r.stdout.length); new Uint8Array(b, 44).set(r.stdout); return b;
}
function packs(names) { for (const n of names) { if (have.has(n)) continue; const j = json(path.join(root, 'packs', `${n}.json`)); if (!pack) pack = C.openPack(j, wavOf(n)); else C.addPack(pack, j, wavOf(n)); have.add(n); } }
function song(id) { if (!songs.has(id)) { const d = path.join(root, 'songs', id), s = json(path.join(d, 'song.json')); for (const k of ['score', 'conduct', 'casting', 'metal']) s[k] = json(path.join(d, s[k])); s.B = s.beats.map((t) => t - s.pad); s.T = (b) => s.B[Math.round((b - 1) * 4)]; songs.set(id, s); } return songs.get(id); }
const tOf = (B, x) => { const i = Math.max(0, Math.min(B.length - 2, Math.floor(x))); return B[i] + (B[i + 1] - B[i]) * (x - i); };
const made = new Map(); // 방금 만든 대목 몇 개. 저장할 때 다시 만들지 않는다
function region(s, a, z, L) { // a~z 마디를 앞뒤 울림이 이어지게 넓혀 만든다
  const key = JSON.stringify([s.id, a, z, L.map((p) => [p.bars, p.burst, p.moves])]); if (made.has(key)) return made.get(key); packs([...s.packs, ...(L.some((p) => p.moves.some((m) => m.do === 'casting')) ? s.rock : [])]);
  let f = a, t = z; while (f > 1 && s.T(a) - s.T(f) < 2.6) f--; while (t < s.score.bars && s.T(t) - s.T(z) < 2.8) t++; const to = Math.min(s.score.bars + 1, t + 1), { conduct, over } = Patch.apply(s.score, s.conduct, L, s.metal);
  const r = C.render(s.score, conduct, pack, { cast: s.casting, over, from: f, to, gain: s.gain }), o = { L: r.L, R: r.R, beats: r.beats, f, t, to }; made.set(key, o); while (made.size > 6) made.delete(made.keys().next().value); return o;
}
function level(r, a, z) { const o = [], w = Math.round(.075 * SR); for (let k = 0; k < (z - a) * 16; k++) { const i = Math.round(tOf(r.beats, (a - 1) * 4 + (k + .5) / 4) * SR); let q = 0, n = 0; for (let j = Math.max(0, i - w); j < Math.min(r.L.length, i + w); j += 2) { q += r.L[j] ** 2 + r.R[j] ** 2; n += 2; } o.push(Math.round(100 * Math.log10(q / n + 1e-9)) / 10); } return o; }
function base(s) { // 바꾸지 않은 전곡. 한 번 만들어 두고 다시 쓴다
  const f = path.join(out, `base-${s.id}.wav`); if (!fs.existsSync(f)) { packs(s.packs); const r = C.render(s.score, s.conduct, pack, { cast: s.casting, gain: s.gain }); fs.writeFileSync(`${f}.part`, Buffer.from(C.wav(r.L, r.R))); fs.renameSync(`${f}.part`, f); }
  const b = fs.readFileSync(f), x = new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) >> 1), n = x.length >> 1, L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) { L[i] = x[2 * i] / 32768; R[i] = x[2 * i + 1] / 32768; } return [L, R];
}
function whole(s, patches) { // 바꾼 대목만 전곡에 이어 붙인다. 잇는 자리는 30밀리초 겹친다
  const G = [], X = 1323, end = s.score.bars * 4; [...patches].sort((x, y) => x.bars[0] - y.bars[0]).forEach((p) => { const g = G[G.length - 1]; if (g && p.bars[0] - g.z < 6) { g.z = Math.max(g.z, p.bars[1]); g.L.push(p); } else G.push({ a: p.bars[0], z: p.bars[1], L: [p] }); });
  const D = base(s), seg = [], B = s.B.slice(); let cur = 0, shift = 0;
  for (const g of G) {
    const r = region(s, g.a, g.z, g.L), qi = (g.a - 1) * 4 - .5, last = r.t >= s.score.bars, qo = last ? end : (r.t - 1) * 4 - .25, ib = Math.round(tOf(s.B, qi) * SR), ir = Math.round(tOf(r.beats, qi) * SR), jr = last ? r.L.length : Math.round(tOf(r.beats, qo) * SR), jb = last ? 0 : Math.round(tOf(s.B, qo) * SR);
    seg.push([D, cur, ib + X], [[r.L, r.R], ir, last ? jr : jr + X]); cur = last ? -1 : jb; const o = tOf(s.B, qi) + shift; for (let k = Math.ceil(qi); k <= Math.min(end, Math.floor(qo)); k++) B[k] = o + r.beats[k] - tOf(r.beats, qi);
    if (!last) { shift = o + tOf(r.beats, qo) - tOf(r.beats, qi) - tOf(s.B, qo); for (let k = Math.ceil(qo); k <= end; k++) B[k] = s.B[k] + shift; }
  }
  if (cur >= 0) seg.push([D, cur, D[0].length]); const pad = Math.round(s.pad * SR); let n = pad; seg.forEach(([, a, z], i) => { n += z - a - (i ? X : 0); }); const out2 = [0, 1].map(() => new Float32Array(n));
  for (let c = 0; c < 2; c++) { const o = out2[c]; let w = pad; seg.forEach(([S, a, z], i) => { if (i) { w -= X; for (let k = 0; k < X; k++) { const u = k / X; o[w + k] = o[w + k] * (1 - u) + S[c][a + k] * u; } o.set(S[c].subarray(a + X, z), w + X); } else o.set(S[c].subarray(a, z), w); w += z - a; }); }
  return { L: out2[0], R: out2[1], beats: B.map((t) => t + s.pad), seconds: n / SR };
}
parentPort.on('message', (m) => {
  const t0 = Date.now(); try {
    const s = song(m.song); let v = {};
    if (m.do === 'clip') { const [a, z] = m.bars, r = region(s, a, z, m.patches); fs.writeFileSync(m.file, Buffer.from(C.wav(r.L, r.R))); v = { f: r.f, t: r.t, to: r.to, beats: r.beats.slice((r.f - 1) * 4, (r.to - 1) * 4 + 1), level: level(r, a, z), seconds: r.L.length / SR }; }
    else if (m.do === 'base') base(s);
    else if (m.do === 'whole') { const r = whole(s, m.patches); fs.writeFileSync(m.file, Buffer.from(C.wav(r.L, r.R))); v = { beats: r.beats, seconds: r.seconds }; }
    parentPort.postMessage({ id: m.id, ok: true, ms: Date.now() - t0, ...v });
  } catch (e) { parentPort.postMessage({ id: m.id, ok: false, error: e.message }); }
});
