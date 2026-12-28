#!/usr/bin/env node
// '지휘 전과 후'의 소리와 표를 만든다 → public/two/<곡>.json, <곡>-before.m4a, <곡>-after.m4a. ffmpeg 이 있어야 한다
//   node tools/two.js [--wav <폴더>]     --wav: 줄이기 전의 소리도 남긴다
// 같은 악보, 같은 소리 묶음, 같은 자리와 울림, 같은 악기 사이 크기로 두 번 만든다. 다른 것은 지휘 표 하나다(conduct-plain.json 과 그 곡의 지휘)
// 두 소리의 전체 크기는 같게 맞춘다(-14.6 LUFS). 그래서 화면의 세기 선은 크기를 키워서 생긴 차이가 아니다
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), C = require(path.join(ROOT, 'conduct/engine.js')), SR = C.SR, OUT = path.join(ROOT, 'public/two'), k = process.argv.indexOf('--wav'), KEEP = k < 0 ? '' : path.resolve(process.argv[k + 1]);
const SONG = 'grieg-king', PASS = [[2, 6], [46, 54], [82, 89]], GAP = 0.45; // 들려줄 대목(마디, 끝은 넣지 않음)과 그 사이의 쉼(초)
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'two-')); process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true })); // 내가 만든 임시 폴더만 치운다
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const song = json(`songs/${SONG}/song.json`), score = json(`songs/${SONG}/${song.score}`), cast = json(`songs/${SONG}/${song.casting}`);
const pcm = (n) => { const f = path.join(tmp, `${n}.wav`); ff('-i', path.join(ROOT, 'packs', `${n}.flac`), '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'pcm_s16le', f); const b = fs.readFileSync(f), x = Uint8Array.from(b.subarray(b.indexOf('data') - 36)); return x.buffer; };
const pack = C.openPack(json(`packs/${song.packs[0]}.json`), pcm(song.packs[0])); for (const n of song.packs.slice(1)) C.addPack(pack, json(`packs/${n}.json`), pcm(n));

fs.mkdirSync(OUT, { recursive: true }); const out = {};
for (const [id, file] of [['before', 'conduct-plain.json'], ['after', song.conduct]]) {
  const r = C.render(score, json(`songs/${SONG}/${file}`), pack, { cast }), at = (bar) => r.beats[Math.round((bar - 1) * 4)], n = score.bars;
  if (id === 'after' && Math.abs(r.gain - song.gain) > 0.01) throw new Error(`앱의 소리와 크기가 다르다: ${r.gain} ≠ ${song.gain}`); // 앱에서 듣는 그 연주여야 한다
  const db = [], bpm = []; for (let b = 1; b <= n; b++) { bpm.push(Math.round(240 / (at(b + 1) - at(b)))); for (let h = 0; h < 2; h++) { const i0 = Math.round(at(b + h / 2) * SR), i1 = Math.round(at(b + (h + 1) / 2) * SR); let s = 0; for (let i = i0; i < i1; i++) s += r.L[i] * r.L[i] + r.R[i] * r.R[i]; db.push(+(10 * Math.log10(s / (i1 - i0) / 2 + 1e-9)).toFixed(1)); } }
  const total = PASS.reduce((t, [a, z]) => t + (z > n ? r.seconds : at(z)) - at(a) + GAP, 0.25), L = new Float32Array(Math.ceil(total * SR)), R = new Float32Array(L.length), map = []; let t = 0.25; // map: 대목마다 [마디, 이 소리의 초]
  for (const [a, z] of PASS) {
    const last = z > n, t0 = at(a), t1 = last ? r.seconds : at(z), i0 = Math.round((t0 - 0.03) * SR), m = Math.round((t1 - t0 + 0.03 + (last ? 0 : 0.2)) * SR), o = Math.round((t - 0.03) * SR), up = 0.012 * SR, down = (last ? 0.02 : 0.24) * SR; // 끝은 울림이 끊기지 않게 0.24초에 걸쳐 줄인다
    for (let i = 0; i < m && o + i < L.length && i0 + i < r.L.length; i++) { const g = Math.min(1, i / up, (m - i) / down); L[o + i] += r.L[i0 + i] * g; R[o + i] += r.R[i0 + i] * g; }
    map.push(Array.from({ length: (z - a) * 2 + 1 }, (_, i) => [a + i / 2, +(t + at(a + i / 2) - t0).toFixed(3)])); t += t1 - t0 + GAP;
  }
  const wav = path.join(tmp, `${id}.wav`), m4a = `${SONG}-${id}.m4a`; fs.writeFileSync(wav, Buffer.from(C.wav(L, R))); if (KEEP) { fs.mkdirSync(KEEP, { recursive: true }); fs.copyFileSync(wav, path.join(KEEP, `${id}.wav`)); }
  ff('-i', wav, '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', path.join(OUT, m4a));
  out[id] = { file: m4a, rev: crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT, m4a))).digest('hex').slice(0, 8), seconds: +(L.length / SR).toFixed(2), bpm, db, map };
  console.log(`${id}: ${(L.length / SR).toFixed(1)}초, 빠르기 ${Math.min(...bpm.slice(1, -1))}~${Math.max(...bpm.slice(1, -1))}, 세기 ${Math.min(...db.slice(2))}~${Math.max(...db)}dB, ${(fs.statSync(path.join(OUT, m4a)).size / 1e6).toFixed(2)}MB`);
}
fs.writeFileSync(path.join(OUT, `${SONG}.json`), `${JSON.stringify({ format: 'openkapell-two/0', song: SONG, bars: score.bars, performance: 'blaze', license: 'CC0-1.0', audio: 'packages/grieg-king/manifest.json 의 mix-blaze 와 같음', ...out })}\n`);
