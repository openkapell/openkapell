// 내 음악에 넣은 곡 파일 (2026-12-27 마루): 화면에서 연 곡 파일(.orchestra)을 서버에 두어 폰, 아이패드, PC 에서 함께 듣게 한다.
// 받은 파일은 화면을 믿지 않고 여기서 다시 검사한다(tools/package/keep.py). 하나라도 걸리면 아무것도 남기지 않는다. 앱의 곡(scores, audio, public)은 건드리지 않는다
// 악기별 소리(추가 파일, .extra.orchestra)가 함께 오면 두 파일을 이어 붙인 것이고, 주소의 base 에 앞 파일의 크기가 적혀 있다. 악기별 소리는 solo-, 피아노 음색은 synth-…--<음색> 으로 부른다
// 두는 곳: imports/<곡>/ 의 packages/<곡>/, people/, kept.json. 저장소에 넣지 않는다. 화면이 부르는 이름은 pkg--<곡>--<공연>.mid 와 앱의 규칙대로 synth-, small--synth- 를 붙인 것
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), fsp = require('fs/promises');
const MB = 1024 * 1024, LIMIT = 300 * MB, MORE = 1024 * MB, ID = /^[a-z0-9-]+$/;
module.exports = ({ root, run, sendJson, taken = () => [] }) => { // taken: 앱의 곡 패키지가 쓰는 악보 이름
  const dir = path.join(root, 'imports'), pub = path.join(root, 'public'); let songs = [], files = new Map(), body = '', etag = '';
  const fail = (status, m) => { throw Object.assign(new Error(m), { status }); }, stem = (id, p) => `pkg--${id}--${p}`, nfc = (s) => String(s).normalize('NFC');
  const tag = (f) => { const s = fs.statSync(f); return `${s.size.toString(16)}-${Math.floor(s.mtimeMs).toString(16)}`; }; // server.js 의 ETag 와 같은 값. 작은 소리를 고를 때 화면이 견준다(offline.js)

  function read() { // 폴더를 읽어 화면에 줄 목록과 이름표를 만든다. 상한 것은 건너뛴다
    songs = []; files = new Map();
    for (const id of fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => ID.test(d)).sort() : []) {
      try {
        const k = JSON.parse(fs.readFileSync(path.join(dir, id, 'kept.json'), 'utf8')), home = path.join(dir, id, 'packages', id), M = k.manifest, sound = {}, solo = {}, tones = {}, mine = new Map(); if (M.id !== id) throw new Error('이름이 다릅니다');
        for (const p of M.performances) {
          const d = path.join(home, 'performances', p.id), s = stem(id, p.id), a = path.join(d, p.audio.main.file); mine.set(`${s}.mid`, path.join(d, 'score.mid')); mine.set(`synth-${s}.mp3`, a); sound[p.id] = tag(a);
          if (p.audio.small) mine.set(`small--synth-${s}.m4a`, path.join(d, p.audio.small.file)); else sound[p.id] = '';
          const set = (k, head, ext) => { const A = p.audio[k]; if (!A) return []; const at = path.join(d, A.dir), L = fs.readdirSync(at).filter((n) => /^[a-z0-9_-]+\.[a-z0-9]+$/.test(n) && n.endsWith(ext)).sort(); for (const n of L) mine.set(`${head}-${s}--${n}`, path.join(at, n)); return L.map((n) => n.slice(0, -ext.length)); };
          solo[p.id] = set('solo', 'solo', '.mp3'); const T = set('piano', 'synth', '.mp3'); set('pianoSmall', 'small--synth', '.m4a'); if (T.length) tones[p.id] = T;
        }
        if (M.cover) mine.set(`pkg--${id}.webp`, path.join(home, M.cover.file)); const pic = path.join(dir, id, 'people', `${path.basename(M.composer.id)}.webp`), face = Boolean(k.person && k.person.face && fs.existsSync(pic)); if (face) mine.set(`pkg--${id}--who.webp`, pic);
        for (const f of mine.values()) fs.accessSync(f);
        for (const [n, f] of mine) files.set(n, f); songs.push({ ...k, data: Object.fromEntries(Object.entries(k.data).map(([q, x]) => [q, { ...x, solo: solo[q] || [] }])), ...(Object.keys(tones).length ? { tones } : {}), sound, ...(face ? { face } : {}) });
      } catch (e) { console.warn(`[openkapell] 넣은 곡을 읽지 못했습니다 (${id}): ${e.message}`); }
    }
    body = JSON.stringify({ ok: true, kept: songs }); etag = `W/"${crypto.createHash('sha1').update(body).digest('hex').slice(0, 16)}"`;
  }
  // 앱의 곡 목록과 악보 읽기를 그대로 쓴다. 길이, 악기, 울리는 자리는 새로 올린 악보와 같은 셈이다
  function app() { const w = { TextDecoder }; w.window = w; const c = vm.createContext(w); for (const f of ['instruments-db.js', 'midi-parser.js', 'songs.js', 'library.js']) vm.runInContext(fs.readFileSync(path.join(pub, f), 'utf8'), c, { filename: f, timeout: 3000 }); return w; }

  async function take(req, name, cut) { // cut: 추가 파일이 함께 왔을 때 앞(기본) 파일의 크기
    fs.mkdirSync(dir, { recursive: true }); const stage = fs.mkdtempSync(path.join(dir, '.in-')), up = [path.join(stage, 'up.orchestra'), path.join(stage, 'more.orchestra')], box = path.join(stage, 'box'), got = [0, 0], out = [];
    try {
      const put = async (i, c) => { got[i] += c.length; const most = i ? MORE : LIMIT; if (got[i] > most) fail(413, `파일이 너무 큽니다(한도 ${most / MB}MB)`); out[i] = out[i] || await fsp.open(up[i], 'w'); await out[i].appendFile(c); };
      try { for await (const c of req) { const a = cut ? c.subarray(0, Math.max(0, cut - got[0])) : c; if (a.length) await put(0, a); if (a.length < c.length) await put(1, c.subarray(a.length)); } } finally { for (const f of out) if (f) await f.close(); }
      if (!got[0] || cut && !got[1]) fail(400, '받은 파일이 비어 있습니다');
      try { await run('python3', [path.join(root, 'tools/package/keep.py'), up[0], '--root', box, '--name', name, ...(cut ? ['--extra', up[1]] : [])]); } catch (e) { const m = /✗ ([^\n]+(?:\n {2}[^\n]+)?)/.exec(e.message); if (!m) console.warn(`[openkapell] 곡 파일을 넣지 못했습니다: ${e.message}`); fail(m ? 422 : 500, m ? m[1].replace(/\s*\n\s*/, ': ').replaceAll(`${stage}/`, '').replace(/: (?:up|more)\.orchestra.*$/, '').replaceAll(`${root}/`, '') : '앱이 설치된 컴퓨터에서 파일을 확인하지 못했습니다'); }
      const k = JSON.parse(fs.readFileSync(path.join(box, 'kept.json'), 'utf8')), M = k.manifest, id = M.id, w = app(), had = new Set([...fs.readdirSync(path.join(root, 'scores')), ...taken()].map(nfc));
      if (fs.existsSync(path.join(dir, id)) || w.Library.PIECES.some((p) => p.id === id) || M.performances.some((p) => p.legacyId && had.has(nfc(p.legacyId)))) fail(409, '이미 내 음악에 있는 곡입니다');
      k.at = new Date().toISOString(); k.data = {};
      for (const p of M.performances) {
        const b = fs.readFileSync(path.join(box, 'packages', id, 'performances', p.id, 'score.mid')); let x; try { x = w.Library.summarize(w.parseMidiBuffer(new Uint8Array(b).buffer)); } catch (e) { fail(422, '악보를 읽지 못했습니다'); }
        k.data[p.id] = { size: b.length, ...x, solo: [], added: k.at };
      }
      fs.writeFileSync(path.join(box, 'kept.json'), JSON.stringify(k)); fs.renameSync(box, path.join(dir, id)); read(); return id; // 다 갖춘 폴더를 한 번에 제자리에 놓는다
    } finally { fs.rmSync(stage, { recursive: true, force: true }); }
  }

  let line = Promise.resolve(); // 한 번에 하나씩
  async function handle(req, res, url) {
    if (req.method === 'GET') { const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', ETag: etag }; if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); return res.end(); } res.writeHead(200, h); return res.end(body); }
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: '모르는 요청입니다' });
    if (req.headers['content-type'] !== 'application/octet-stream') return sendJson(res, 415, { ok: false, error: '곡 파일만 받습니다' }); // 다른 사이트의 화면이 몰래 보내지 못하게 한다
    const name = path.basename(String(url.searchParams.get('name') || '')).replace(/[\x00-\x1f]/g, '').slice(0, 120) || '곡.orchestra', at = url.searchParams.get('base'), cut = Number(at); if (at !== null && !(Number.isInteger(cut) && cut > 0 && cut <= LIMIT)) return sendJson(res, 400, { ok: false, error: '앞 파일의 크기가 잘못됐습니다' }); const job = line.then(() => take(req, name, cut)); line = job.catch(() => {});
    try { return sendJson(res, 200, { ok: true, id: await job }); } catch (e) { if (res.destroyed) return undefined; if (!req.complete) res.setHeader('Connection', 'close'); return sendJson(res, e.status || 500, { ok: false, error: e.status ? e.message : '앱이 설치된 컴퓨터에 넣지 못했습니다' }); }
  }
  // 꺼질 때 하다 만 것을 치운다
  if (fs.existsSync(dir)) for (const d of fs.readdirSync(dir)) if (d.startsWith('.in-')) fs.rmSync(path.join(dir, d), { recursive: true, force: true });
  read();
  return { handle, file: (name) => files.get(nfc(name)) || null, title: (name) => { const s = songs.find((x) => name.startsWith(`pkg--${x.manifest.id}--`)); return s ? s.manifest.title.ko : ''; } };
};
