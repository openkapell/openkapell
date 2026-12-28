// 곡 파일로 내보내기 (2026-12-27 마루): 곡 패키지를 한 파일(.orchestra)로 묶어 브라우저가 내려받게 한다. 거꾸로 여는 쪽은 public/openfile.js 와 kept.js 다
// 묶는 일은 tools/package/pack.py 가 한다. 누를 때마다 지금의 패키지로 새로 묶으므로 늘 최신이다(가장 큰 곡이 1.4초)
// 두는 곳: exports/app/. 한 시간 동안 찾지 않은 파일과, 서버가 꺼질 때 남은 파일은 치운다. 이 서버가 방금 묶은 파일만 내준다
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ID = /^[a-z0-9-]+$/, MORE = ['solo', 'seat', 'walk', 'piano', 'pianoSmall'], TABLES = ['stage.json', 'activity.json', 'relay.json'], HOUR = 3600 * 1000; // MORE, TABLES: 추가 파일로 가는 소리와 표. pack.py 의 LAYERS, TABLES 와 같다
module.exports = ({ root, run, readBody, sendJson, stream, keep = HOUR }) => {
  const dir = path.join(root, 'exports', 'app'), made = new Map(); // made: 이름 -> 마지막으로 찾은 때
  const fail = (status, m) => { throw Object.assign(new Error(m), { status }); }, json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const home = (id) => (ID.test(id) ? [path.join(root, 'packages', id), path.join(root, 'imports', id, 'packages', id)] : []).find((d) => fs.existsSync(path.join(d, 'manifest.json'))) || fail(404, '곡 파일로 만들 수 없는 곡입니다'); // 앱의 곡, 내 음악에 넣은 곡
  const weigh = (f) => { const s = fs.statSync(f); return s.isDirectory() ? fs.readdirSync(f).filter((n) => !n.startsWith('.')).reduce((n, x) => n + weigh(path.join(f, x)), 0) : /\.(json|mid)$/.test(f) ? zlib.deflateRawSync(fs.readFileSync(f)).length : s.size; }; // 글과 악보는 압축해서, 소리와 그림은 그대로 담긴다

  function look(id) { // 묶지 않고 크기를 어림한다
    const h = home(id), M = json(path.join(h, 'manifest.json')), who = path.join(path.dirname(path.dirname(h)), 'people'), S = new Set(Object.values(M.rights || {}).map((r) => r.status)), kinds = new Set(); let extra = 0;
    for (const p of M.performances) {
      const d = path.join(h, 'performances', p.id), A = p.audio; for (const k of MORE) if (A[k]) { kinds.add(k); extra += weigh(path.join(d, A[k].dir)); }
      if (A.seat || A.walk) for (const f of [...TABLES, ...(A.walk ? [A.walk.file] : [])]) if (fs.existsSync(path.join(d, f))) extra += weigh(path.join(d, f));
    }
    const people = [`${M.composer.id}.ko.json`, `${M.composer.id}.webp`].map((n) => path.join(who, n)).filter((f) => M.about && fs.existsSync(f)).reduce((n, f) => n + weigh(f), 0);
    return { id, versions: M.performances.length, base: weigh(h) - extra + people, extra, solo: kinds.has('solo'), rights: ['private', 'unknown'].find((s) => S.has(s)) || 'open' };
  }
  async function make(id, kind) {
    const h = home(id), name = `${id}${kind === 'extra' ? '.extra' : ''}.orchestra`, f = path.join(dir, name);
    if (kind === 'extra' && !look(id).extra) fail(404, '악기별 소리가 없는 곡입니다');
    if (made.has(name)) made.set(name, Date.now()); // 묶는 동안 치우지 않게
    try { await run('python3', [path.join(root, 'tools/package/pack.py'), h, '--out', dir, '--replace', `--${kind}-only`]); } catch (e) { console.warn(`[openkapell] 곡 파일로 묶지 못했습니다 (${id}): ${e.message}`); fail(500, '앱이 설치된 컴퓨터에서 파일을 만들지 못했습니다'); }
    made.set(name, Date.now()); const s = fs.statSync(f); return { name, bytes: s.size, url: `/api/export/file/${name}?v=${Math.floor(s.mtimeMs).toString(36)}` };
  }
  function sweep() { for (const [n, t] of made) if (Date.now() - t > keep) { made.delete(n); fs.rmSync(path.join(dir, n), { force: true }); } }
  if (fs.existsSync(dir)) for (const n of fs.readdirSync(dir)) if (/\.orchestra(\.part)?$/.test(n)) fs.rmSync(path.join(dir, n), { force: true });
  setInterval(sweep, Math.min(keep, HOUR / 6)).unref();

  let line = Promise.resolve(); // 한 번에 하나씩 묶는다
  async function handle(req, res, pathname) {
    try {
      const [what, name] = pathname.slice('/api/export/'.length).split('/');
      if (req.method === 'GET' && what === 'file' && name) {
        if (!made.has(name)) fail(404, '파일을 치웠습니다. 앱에서 다시 내보내 주세요'); made.set(name, Date.now());
        return stream(req, res, path.join(dir, name), { 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="${name}"` });
      }
      if (name !== undefined) fail(404, '모르는 요청입니다');
      if (req.method === 'GET') return sendJson(res, 200, { ok: true, ...look(what) });
      if (req.method !== 'POST') fail(405, '모르는 요청입니다');
      if (!/^application\/json/.test(req.headers['content-type'] || '')) fail(415, 'JSON만 받습니다'); // 다른 사이트의 화면이 몰래 시키지 못하게 한다
      let kind; try { kind = JSON.parse((await readBody(req, 1024)).toString('utf8')).kind; } catch (_) { /* 아래에서 */ } if (!['base', 'extra'].includes(kind)) fail(400, '무엇을 묶을지 모르겠습니다');
      const job = line.then(() => make(what, kind)); line = job.catch(() => {}); return sendJson(res, 200, { ok: true, ...(await job) });
    } catch (e) { return sendJson(res, e.status || 500, { ok: false, error: e.status ? e.message : '곡 파일을 만들지 못했습니다' }); }
  }
  return { handle };
};
