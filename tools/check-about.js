#!/usr/bin/env node
// 곡 이야기 검사기 (2026-12-25 마루). 패키지의 about.ko.json 과 people/ 로 만든 앱의 글(songs.js, texts/)을 견준다. 고친 뒤에는 python3 tools/package/list.py 를 먼저 돌린다.
//   node tools/check-about.js          검사하고, 이야기가 아직 없는 곡과 작곡가를 보여 준다
//   node tools/check-about.js --bump   검사를 통과하면 ?v= 를 하나 올린다(맨 마지막에. python3 tools/package/list.py --bump 와 같다)
// 사실이 맞는지는 보지 못한다. 출처를 읽고 견주는 일은 사람(에이전트)의 몫이다
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), { Library: LIB, ABOUT: A, DEFAULT_ESSAYS: E } = require('./app-tables.js')(ROOT), P = new Map(LIB.PIECES.map((p) => [p.id, p])), bad = [], note = [];
const no = (id, m) => bad.push(`${id}: ${m}`), len = (id, k, s, a, b) => { if (typeof s !== 'string' || !s.trim()) no(id, `${k} 가 비었습니다`); else if (s.length < a || s.length > b) note.push(`${id}: ${k} ${s.length}자 (보통 ${a}~${b}자)`); };
const noFace = []; // 얼굴을 넣지 못한 작곡가
const ORIG = /^(?=.*[A-Za-zÀ-ž])[^가-힣]+$/; // 원곡 이름: 로마자이고 한글이 없다
const WORD = /도슨트|마루|나래|지음|—/, words = (id, x) => { const s = JSON.stringify(x), m = WORD.exec(s); if (m) no(id, `글에 '${m[0]}'가 있습니다`); };
function road(id, L) { if (!Array.isArray(L) || L.length < 3) { no(id, 'path 는 셋 이상'); return; } L.forEach(([y, t], i) => { if (!Number.isInteger(y) || !t) no(id, `path ${i + 1}번째가 [해, 글] 이 아닙니다`); if (i && y < L[i - 1][0]) no(id, `path 의 해가 거꾸로입니다 (${L[i - 1][0]} 다음 ${y})`); }); }
function link(id, L, need) { if (!Array.isArray(L)) { no(id, 'links 가 없습니다'); return; } const host = new Set(); L.forEach((l) => { if (!l.n || !/^https:\/\/\S+$/.test(l.u || '')) no(id, `링크가 이상합니다: ${l.n || l.u}`); else if (l.k !== '악보') host.add(new URL(l.u).host.replace(/^www\.|^[a-z]{2}\.(?=wikipedia)/, '')); }); if (host.size < need) no(id, `출처가 서로 다른 곳 ${need}곳 이상이어야 견줄 수 있습니다 (지금 ${host.size})`); }

for (const [id, a] of Object.entries(A.pieces)) {
  const p = P.get(id); if (!p) { no(id, '목록에 없는 곡 id'); continue; }
  if (!Number.isInteger(a.year)) no(id, 'year 가 없습니다'); len(id, 'lead', a.lead, 25, 60); len(id, 'what', a.what, 80, 220); len(id, 'behind', a.behind, 80, 280); road(id, a.path); link(id, a.links, 2); words(id, a);
  if (!ORIG.test(a.orig || '')) no(id, "orig(원곡 이름)가 없거나 한글이 섞였습니다. 예: orig: 'Danse macabre, Op. 40', 빠르기말은 mov 에"); if (a.mov && !ORIG.test(a.mov)) no(id, 'mov 에 한글이 섞였습니다');
  if (!A.people[p.by]) no(id, `작곡가 ${p.by} 의 글(people)이 없습니다`);
  const f = a.listen && a.listen.file; if (!p.files.some(([x]) => x === f)) no(id, `listen.file 이 이 곡의 버전이 아닙니다: ${f}`);
  else { const L = E[f] || []; if (!a.listen.at.length) no(id, 'listen.at 이 비었습니다'); a.listen.at.forEach(([t, s]) => { if (!L.some((e) => Math.abs(e.time - t) < 0.6)) no(id, `${t}초에 해설이 없습니다. 있는 시각: ${L.map((e) => e.time).join(', ')}`); len(id, `들을 곳 ${t}초`, s, 10, 45); }); }
  for (const [k, y] of a.near || []) { if (!P.has(k) || k === id) no(id, `near 의 곡 id: ${k}`); if (Math.abs(y - a.year) > 10) no(id, `near ${k} ${y}: 앞뒤 10년을 넘습니다`); }
  for (const k of a.play || []) if (!['walk', 'king', 'here'].includes(k)) no(id, `play 에 모르는 값: ${k}`);
}
for (const [id, w] of Object.entries(A.people)) {
  if (!LIB.COMPOSERS[id]) { no(id, '목록에 없는 작곡가'); continue; }
  if (!w.from) no(id, 'from 이 없습니다'); len(id, 'lead', w.lead, 20, 60); len(id, 'who', w.who, 80, 280); road(id, w.path); link(id, w.links, 2); words(id, w); if (!Array.isArray(w.next)) no(id, 'next 가 없습니다(없으면 빈 목록)');
  else if (w.next.length !== (w.nextOrig || []).length || w.nextOrig.some((x) => !ORIG.test(x))) no(id, 'nextOrig 에 next 와 같은 차례로 원곡 이름을 하나씩 적습니다(한글 없이)'); if (!ORIG.test(w.find || '')) no(id, "find(복사할 때 앞에 붙는 작곡가 이름)가 없습니다. 예: find: 'Grieg'");
  if (!w.name || /[가-힣]/.test(w.name)) no(id, 'name 에 작곡가의 원래 이름을 알파벳으로 적습니다(나중의 영문판에 씁니다)');
  const pic = path.join(ROOT, 'people', `${id}.webp`), has = fs.existsSync(pic);
  if (w.face) { if (!has) no(id, `얼굴 그림이 없습니다: people/${id}.webp`); else if (fs.statSync(pic).size > 40960) no(id, '얼굴 그림이 40KB 를 넘습니다(320×320 webp)'); if (!w.face.by || !w.face.en || !w.face.y || !/^https:\/\/\S+$/.test(w.face.u || '')) no(id, "face 에 by(그린 이), en(그린 이의 원어 이름), y(해), u(원본 페이지)를 적습니다"); }
  else if (!w.noFace) no(id, '얼굴이 없습니다. face 를 넣거나, 넣을 수 없는 까닭을 noFace 에 적습니다(절차 문서 20-4절)');
  else { noFace.push(LIB.COMPOSERS[id][0]); if (has) no(id, '그림은 있는데 face 가 없습니다'); }
  for (const [, , k] of w.path) if (k && !P.has(k)) no(id, `path 가 가리키는 곡 id: ${k}`);
}
const left = LIB.PIECES.filter((p) => !A.pieces[p.id]), by = new Map(); left.forEach((p) => { const n = LIB.COMPOSERS[p.by] ? LIB.COMPOSERS[p.by][0] : p.by; by.set(n, [...(by.get(n) || []), `${p.short} [${p.id}]`]); });
console.log(`이야기 ${Object.keys(A.pieces).length}곡, 작곡가 ${Object.keys(A.people).length}명 · 남은 곡 ${left.length}`); [...by].sort((a, b) => b[1].length - a[1].length).forEach(([n, l]) => console.log(`  ${n}: ${l.join(', ')}`));
if (left.length) console.log('  곡 이름 적는 법(orig, mov, find, nextOrig): 절차 문서 20-3절(문서 맨 끝)');
if (noFace.length) console.log(`  얼굴이 없는 작곡가: ${noFace.join(', ')}`);
if (note.length) console.log(`\n길이 참고 (틀린 것은 아님)\n  ${note.join('\n  ')}`);
if (bad.length) { console.log(`\n✗ 고칠 것 ${bad.length}\n  ${bad.join('\n  ')}`); process.exit(1); }
console.log('\n통과');
if (process.argv.includes('--bump')) process.exit(require('child_process').spawnSync('python3', [path.join(ROOT, 'tools', 'package', 'list.py'), '--bump'], { stdio: 'inherit' }).status);
