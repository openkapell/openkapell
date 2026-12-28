#!/usr/bin/env node
// 사람이 앱에 남긴 메모와 표시를 읽고, 고친 뒤 '고침' 표시를 남긴다 (2026-12-25 마루). 하는 일은 ../agent.js 와 같다
//   node tools/marks.js list [곡 이름의 일부] [--all]              기다리는 것(--all: 고침, 끝, 좋아요까지)
//   node tools/marks.js fixed <메모 id> "무엇을 고쳤는지 한글 한두 문장" --by 내이름 [--commit 해시]
//   node tools/marks.js check                                     public/fixes.json 점검
// data/store.json 은 읽기만 한다. 고친 기록은 public/fixes.json 에만 적는다. 음원을 앱에 넣은 뒤에 적는다(적는 순간 사람에게 '고침'으로 보인다).
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), A = require('../agent').core(R), die = (s) => { console.error(s); process.exit(1); };
const store = () => { const j = JSON.parse(fs.readFileSync(path.join(R, 'data', 'store.json'), 'utf8')); return { memos: j.memos || {}, essays: j.essays || {}, recordings: j.recordings || {} }; };
const [cmd, ...a] = process.argv.slice(2), opt = (n) => { const i = a.indexOf(n); if (i < 0) return ''; const v = a[i + 1]; a.splice(i, 2); return v || ''; };
if (cmd === 'list') {
  const s = store(), r = A.AREAS.marks.run({ q: a.filter((x) => !x.startsWith('--')).join(' '), filter: a.includes('--all') ? '전체' : '', limit: 200 }, s); if (r.message) die(r.message);
  for (const m of r.marks) {
    console.log(`[${m.state}] ${m.layer}${m.writtenAt ? ` (${m.writtenAt}에 적음)` : ''}  ${m.song}${m.version ? ` (${m.version})` : ''}  ${m.file}  id=${m.id}\n  ${m.at} (${[].concat(m.seconds).map((x) => Number(x).toFixed(2)).join('~')}초)${m.hint ? ` ${m.hint}` : ''}${m.pitch ? ` 음높이 ${m.pitch.join('~')}` : ''}${m.recording ? ` 실제 연주 ${m.recording}` : ''}`);
    if (m.why) console.log(`  까닭: ${m.why.join(', ')}`); if (m.pickedInstrument) console.log(`  사람이 고른 악기: ${m.pickedInstrument}`); else if (m.soundingInstruments) console.log(`  울리던 악기(앱이 붙임): ${m.soundingInstruments}`); if (m.text) console.log(`  글: ${m.text.replace(/\n/g, ' / ')}`); for (const x of m.fixes || []) console.log(`  고친 기록: ${x.at} ${x.by} ${x.text}`);
  }
  const rev = A.AREAS.taste.run({}, s).reviews; if (rev.length) { console.log('\n전체 감상'); rev.forEach((x) => console.log(`  ${x.song}: ${x.text.replace(/\n/g, ' / ')}`)); } console.log(`\n${r.total}개`);
} else if (cmd === 'fixed') {
  const by = opt('--by'), commit = opt('--commit'), [id, text] = a; if (!id || !text || !by) die('쓰는 법: node tools/marks.js fixed <메모 id> "무엇을 고쳤는지" --by 마루 [--commit 해시]'); const r = A.fixed({ id, text, by, commit }, store()); if (!r.saved) die(r.message); console.log(`고침으로 적었습니다: ${r.song} ${id}${r.already ? ' (이미 있음)' : ''}`);
} else if (cmd === 'check') { const bad = A.checkFixes(A.fixes()); if (bad.length) die(bad.join('\n')); console.log(`이상 없음 (${A.fixes().length}개)`); } else die('list, fixed, check 가운데 하나');
