// 악보(packages/ 의 곡과 scores/*.mid)를 읽어 앨범 화면이 쓰는 public/library-data.json 을 만든다.
// 실행: node tools/build-library.js   (악보를 바꾼 뒤 한 번. 새로 올린 악보는 앱이 스스로 계산하므로 안 돌려도 된다)
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const window = require('./app-tables.js')(ROOT), packs = require(path.join(ROOT, 'packages.js'))({ root: ROOT }), nfc = (s) => s.normalize('NFC'); // 서버와 같이 패키지에서 먼저 찾고, 없으면 예전 자리
const old = fs.existsSync(path.join(ROOT, 'scores')) ? fs.readdirSync(path.join(ROOT, 'scores')).filter((x) => /\.midi?$/i.test(x)) : [], had = new Set(old.map(nfc)), sound = (n) => packs.file(n) || (fs.existsSync(path.join(ROOT, 'audio', n)) ? n : null);
// added: 처음 넣은 때. '새로 들어온 곡'이 이 순서로 나온다. 이미 적힌 것은 그대로 두고, 처음 보는 악보에는 지금을 적는다
let was = {}; try { was = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/library-data.json'), 'utf8')); } catch (e) { /* 처음 */ }
const out = {};
for (const f of [...old, ...packs.scores().filter((n) => !had.has(nfc(n)))].sort()) {
  const b = fs.readFileSync(packs.file(f) || path.join(ROOT, 'scores', f));
  const p = window.parseMidiBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  // "이 악기만 크게" 음원(audio/solo-곡--악기.mp3)이 있는 악기
  const base = f.replace(/\.midi?$/i, ''), solo = p.instruments.map((i) => i.id).filter((id) => sound(`solo-${base}--${id}.mp3`));
  out[f] = { size: b.length, ...window.Library.summarize(p), solo, added: (was[f] || {}).added || new Date().toISOString() };
}
fs.writeFileSync(path.join(ROOT, 'public/library-data.json'), JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => `${k} ${v.dur}s ${Object.keys(v.act).length}종`).join('\n'));
