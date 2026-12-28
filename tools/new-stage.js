#!/usr/bin/env node
// 빈 무대를 한 곡에 붙인다. Puts an empty stage on a piece.
//   node tools/new-stage.js                       무대를 붙일 수 있는 곡 · pieces you can use
//   node tools/new-stage.js <곡 piece> <이름 name>   예 · e.g.: node tools/new-stage.js satie-gym1 my-garden
// 하는 일은 둘뿐이다: public/special-<이름>.js 를 만들고, public/specials.js 의 FILES 에 한 줄 더한다. 있는 파일은 덮어쓰지 않는다
// It does two things: makes public/special-<name>.js and adds one line to FILES in public/specials.js. It never overwrites a file
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const at = process.argv.indexOf('--root'), ROOT = path.resolve(at < 0 ? path.join(__dirname, '..') : process.argv[at + 1]), args = process.argv.slice(2).filter((x, i, L) => x !== '--root' && L[i - 1] !== '--root'); // --root: 시험이 쓴다
const die = (ko, en) => { console.error(`멈춤: ${ko}\nStopped: ${en}`); process.exit(1); }, PUB = path.join(ROOT, 'public'), LIST = path.join(PUB, 'specials.js');
const songs = fs.readdirSync(path.join(ROOT, 'packages')).flatMap((id) => { const f = path.join(ROOT, 'packages', id, 'manifest.json'); if (!fs.existsSync(f)) return []; const M = JSON.parse(fs.readFileSync(f, 'utf8')); return M.performances.map((p) => ({ id, perf: p.id, file: p.legacyId, mid: path.join(ROOT, 'packages', id, 'performances', p.id, 'score.mid') })).filter((x) => x.file && fs.existsSync(x.mid)); });
let list = fs.readFileSync(LIST, 'utf8'); const HEAD = 'const FILES = ['; if (list.split(HEAD).length !== 2) die('public/specials.js 에서 FILES 를 찾지 못했습니다', 'could not find FILES in public/specials.js');
const table = (() => { const i = list.indexOf(HEAD) + HEAD.length - 1; let k = 0, j = i, re = false; for (; j < list.length; j++) { const c = list[j]; if (re) { if (c === '\\') j++; else if (c === '/') re = false; } else if (c === '/') re = true; else if (c === '[') k++; else if (c === ']' && !--k) break; } return vm.runInNewContext(list.slice(i, j + 1)); })(), taken = (f) => (table.find(([, r]) => r.test(f.normalize('NFC'))) || [])[0];

const [want, name] = args; if (!want) { console.log('곡 · Pieces\n' + songs.map((s) => `  ${s.id}${songs.filter((x) => x.id === s.id).length > 1 ? `/${s.perf}` : ''}${taken(s.file) ? `  (이미 무대가 있음 · already has a stage: ${taken(s.file)})` : ''}`).join('\n')); process.exit(0); }
if (!/^[a-z][a-z0-9-]{1,30}$/.test(name || '')) die('무대 이름은 영어 소문자, 숫자, - 로 적어 주세요. 예: my-garden', 'use lowercase letters, digits and - for the name, e.g. my-garden');
const [id, perf] = want.split('/'), song = songs.find((s) => s.id === id && (!perf || s.perf === perf)); if (!song) die(`그런 곡이 없습니다: ${want}. 이름 없이 실행하면 목록이 나옵니다`, `no such piece: ${want}. Run without arguments to see the list`);
if (taken(song.file)) die(`이 곡에는 이미 무대가 있습니다(${taken(song.file)}). 다른 곡을 고르거나 public/specials.js 의 FILES 에서 그 줄을 빼세요`, `this piece already has a stage (${taken(song.file)}). Pick another, or take its line out of FILES in public/specials.js`);
const out = path.join(PUB, `special-${name}.js`); if (fs.existsSync(out) || table.some(([x]) => x === name)) die(`이미 있는 이름입니다: ${name}`, `that name is taken: ${name}`);

// 악보에서 자를 만든다: 곡의 처음부터 끝까지 나오는 악기 하나의 모든 음이 놓인 박. 음이 200개를 넘는 악기 가운데 가장 적은 것(파일이 작다)
const w = { console, TextDecoder, tr: (a) => a }; w.window = w; vm.createContext(w); for (const f of ['instruments-db.js', 'midi-parser.js']) vm.runInContext(fs.readFileSync(path.join(PUB, f), 'utf8'), w); const raw = fs.readFileSync(song.mid), M = w.parseMidiBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const ppq = raw.readUInt16BE(12), T = []; { let p = 8 + raw.readUInt32BE(4); while (p + 8 <= raw.length) { const end = p + 8 + raw.readUInt32BE(p + 4); let q = p + 8, tick = 0, run = 0; const vl = () => { let v = 0, b; do { b = raw[q++]; v = v << 7 | b & 127; } while (b & 128); return v; }; while (q < end) { tick += vl(); let s = raw[q]; if (s & 128) q++; else s = run; if (s === 255) { const k = raw[q++], n = vl(); if (k === 81) T.push([tick, raw.readUIntBE(q, 3)]); q += n; } else if (s === 240 || s === 247) { const n = vl(); q += n; } else { run = s; q += (s >> 4) === 12 || (s >> 4) === 13 ? 1 : 2; } } p = end; } }
T.sort((a, b) => a[0] - b[0]); if (!T.length || T[0][0]) T.unshift([0, 500000]); const steps = []; { let s = 0; T.forEach(([k, us], i) => { if (i) s += (k - T[i - 1][0]) * T[i - 1][1] / 1e6 / ppq; steps.push([s, k / ppq, us / 1e6]); }); }
const beat = (sec) => { let i = steps.length - 1; while (i && steps[i][0] > sec + 1e-9) i--; return steps[i][1] + (sec - steps[i][0]) / steps[i][2]; };
const by = new Map(); for (const n of M.notes) { if (!by.has(n.inst)) by.set(n.inst, []); by.get(n.inst).push(n.start); } const first = Math.min(...M.notes.map((n) => n.start)), last = Math.max(...M.notes.map((n) => n.start));
const pick = [...by].map(([inst, L]) => ({ inst, L: L.sort((a, b) => a - b), span: (Math.max(...L) - Math.min(...L)) / Math.max(0.001, last - first) })).filter((x) => new Set(x.L).size >= 8).sort((a, b) => (b.span > 0.9) - (a.span > 0.9) || (a.span > 0.9 ? (b.L.length >= 200) - (a.L.length >= 200) || (a.L.length >= 200 ? a.L.length - b.L.length : b.L.length - a.L.length) : b.span - a.span))[0]; if (!pick) die('음이 너무 적어 빠르기를 읽을 수 없습니다', 'too few notes to read the tempo');
const ruler = pick.L.map((s) => +beat(s).toFixed(3)), sig = /\xff\x58\x04([\s\S])/.exec(raw.toString('latin1')), per = sig ? sig[1].charCodeAt(0) : 4, real = T.length > 1;

const fill = (s, a, b) => { if (s.split(a).length !== 2) die(`specials/_template/stage.js 가 바뀌어 채울 자리를 찾지 못했습니다: ${a}`, `specials/_template/stage.js has changed; could not find: ${a}`); return s.replace(a, () => b); };
let code = fs.readFileSync(path.join(ROOT, 'specials/_template/stage.js'), 'utf8'); for (const [a, b] of [["id: 'my-stage', beats: 4,", `id: '${name}', beats: ${per},`], ["file === 'my-piece.mid'", `file === ${JSON.stringify(song.file)}`], ["insts: ['piano'], at: []", `insts: ['${pick.inst}'], at: [${ruler.join(',')}]`]]) code = fill(code, a, b);
fs.writeFileSync(out, code, { flag: 'wx' }); list = list.replace(HEAD, () => `${HEAD}['${name}', /^${song.file.normalize('NFC').replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}$/], `); fs.writeFileSync(LIST, list);
console.log(`만들었습니다 · Made: public/special-${name}.js
곡 · Piece: ${song.id}/${song.perf}

1. 앱을 새로고침하고 그 곡을 열어 '스페셜 무대'를 누르세요 · Reload the app, open the piece and press "Special stage"
2. 그 파일을 고치고 새로고침하면 바로 보입니다. 바뀌지 않으면 5분 뒤에 다시 하거나 강력 새로고침(Shift)을 하세요 · Edit that file and reload to see it. If nothing changes, hard-reload (Shift)
3. AI에게 맡길 때 · When you ask an AI: "public/special-${name}.js 의 무대를 … 로 바꿔 줘. 파일 맨 위의 지킬 것을 지켜 줘" / "Change the stage in public/special-${name}.js to … Follow the rules at the top of the file"
${real ? '' : '\n이 곡의 악보에는 박자가 적혀 있지 않습니다. 무대의 1박은 0.5초입니다 · This score has no beats written in it, so one beat on the stage is 0.5 seconds\n'}
없애려면 · To remove it: public/specials.js 의 FILES 에서 '${name}' 칸을 빼고 그 파일을 지웁니다 · take '${name}' out of FILES in public/specials.js and delete the file`);
