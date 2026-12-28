// 곡 패키지를 앱에 잇는다 (2026-12-27 마루, 전환 계획 3단계). 화면이 부르는 이름은 예전 그대로이고, 그 이름이 가리키는 파일만 packages/ 와 people/ 에서 찾는다
// 이름을 그대로 두는 까닭: 기기에 저장한 곡이 /api/audio/<이름> 으로 기억된다. 이름이 바뀌면 모두 다시 받아야 한다
// 패키지에 없는 이름, 목차가 상한 곡, packages/order.json 의 off 에 적은 곡은 null 을 준다. 그러면 server.js 가 예전 자리(scores/, audio/, public/covers/)에서 찾는다
// 목차가 바뀌면 다시 읽으므로 서버를 다시 켜지 않아도 된다. 글(제목, 해설, 곡 이야기)은 tools/package/list.py 가 만든 public/songs.js 에 있다
const fs = require('fs'), path = require('path');
module.exports = ({ root }) => {
  const dir = path.join(root, 'packages'), who = path.join(root, 'people'), nfc = (s) => String(s).normalize('NFC'), json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const inside = (home, f) => { const x = path.resolve(home, String(f)); if (!x.startsWith(home + path.sep)) throw new Error(`패키지 밖을 가리킵니다: ${f}`); return x; };
  let files = new Map(), pics = new Map(), scores = [], key = '', at = 0;

  function song(id) { // 곡 하나의 이름표. 하나라도 어긋나면 그 곡은 통째로 예전 자리에서 읽는다
    const home = path.join(dir, id), M = json(path.join(home, 'manifest.json')), F = new Map(), S = []; if (M.id !== id) throw new Error('이름이 폴더와 다릅니다');
    for (const p of M.performances) {
      if (!p.legacyId) continue; const name = nfc(p.legacyId), stem = name.replace(/\.midi?$/i, ''), d = inside(home, `performances/${p.id}`), A = p.audio;
      S.push(name); F.set(name, path.join(d, 'score.mid')); F.set(`synth-${stem}.mp3`, inside(d, A.main.file)); if (A.small) F.set(`small--synth-${stem}.m4a`, inside(d, A.small.file));
      for (const [k, head] of [['solo', 'solo'], ['seat', 'seat'], ['piano', 'synth'], ['pianoSmall', 'small--synth']]) if (A[k]) for (const f of fs.readdirSync(inside(d, A[k].dir))) if (!f.startsWith('.')) F.set(`${head}-${stem}--${nfc(f)}`, path.join(inside(d, A[k].dir), f));
      if (A.walk) for (const f of fs.readdirSync(inside(d, A.walk.dir))) if (f.startsWith('s-')) F.set(`walk-${stem}-${f.slice(2)}`, path.join(inside(d, A.walk.dir), f)); // s-<판>-<번호>.mp3
    }
    const pic = M.cover && M.cover.name ? [`/covers/${M.cover.name}.webp`, inside(home, M.cover.file)] : null;
    for (const f of [...F.values(), ...(pic ? [pic[1]] : [])]) fs.accessSync(f, fs.constants.R_OK); return { F, S, pic };
  }
  function read(ids) {
    files = new Map(); pics = new Map(); scores = []; let off = []; try { off = json(path.join(dir, 'order.json')).off || []; } catch (e) { console.warn(`[openkapell] packages/order.json 을 읽지 못해 모든 곡을 패키지에서 읽습니다: ${e.message}`); }
    for (const id of ids) {
      if (off.includes(id)) continue;
      try { const x = song(id), twice = [...x.F.keys()].find((n) => files.has(n)); if (twice) throw new Error(`다른 곡과 이름이 겹칩니다: ${twice}`); for (const [n, f] of x.F) files.set(n, f); scores.push(...x.S); if (x.pic) pics.set(...x.pic); } catch (e) { console.warn(`[openkapell] 패키지를 읽지 못해 예전 자리에서 읽습니다 (${id}): ${e.message}`); }
    }
    for (const f of fs.existsSync(who) ? fs.readdirSync(who) : []) if (/^[a-z0-9-]+\.webp$/.test(f)) pics.set(`/covers/faces/${f}`, path.join(who, f));
  }
  function fresh() { // 목차의 고친 때를 1초에 한 번까지만 본다
    const now = Date.now(); if (now - at < 1000) return; at = now; const tick = (f) => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };
    const ids = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => /^[a-z0-9-]+$/.test(d) && tick(path.join(dir, d, 'manifest.json'))).sort() : [], k = JSON.stringify([tick(path.join(dir, 'order.json')), tick(who), ids.map((d) => [d, tick(path.join(dir, d, 'manifest.json'))])]);
    if (k !== key) { key = k; read(ids); }
  }
  const get = (map, name) => { fresh(); const f = map.get(nfc(name)); return f && fs.existsSync(f) ? f : null; };
  fresh();
  return { file: (name) => get(files, name), pic: (url) => get(pics, url), scores: () => { fresh(); return [...scores]; }, names: () => { fresh(); return new Map([...files, ...pics]); } };
};

// 앱의 글을 한 번에(에이전트 통로, 도구): songs.js 를 돌린 w 에 public/texts/ 의 해설과 이야기를 채운다. 화면은 그 곡을 열 때 하나씩 받는다(public/texts.js). 읽지 못한 글은 건너뛴다
module.exports.whole = (pub, w) => {
  const S = w.SONGS, get = (n) => { try { return JSON.parse(fs.readFileSync(path.join(pub, 'texts', `${n}.json`), 'utf8')); } catch (e) { console.warn(`[openkapell] 글을 읽지 못했습니다: ${n}`); return {}; } }; if (!S || !S.texts) return w;
  S.essays = get('all').essays || {}; for (const id of Object.keys(S.about.pieces)) Object.assign(S.about.pieces[id], get(id).about); for (const c of Object.keys(S.about.people)) S.about.people[c] = get(`who-${c}`); // face 자리표를 그림의 정보로 바꾼다
  w.ABOUT = S.about; w.DEFAULT_ESSAYS = S.essays; return w;
};
