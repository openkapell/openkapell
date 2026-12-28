// 여기 바꾸기 (2026-12-24 마루): 곡의 몇 마디를 잡아 덧대기(orchestra-patch/0)로 바꾸고, 그 대목만 이 서버가 다시 만들어 준다.
// 저장하면 전곡에 이어 붙여 '내 버전' 녹음 하나로 둔다. 원래 음원과 악보는 건드리지 않는다.
// songs/<곡>/song.json 이 있는 곡만 된다. 만든 대목은 data/here/ 에 두고 이레가 지나면 지운다
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { Worker } = require('worker_threads');
const DO = { 'meno-forte': 3, marcato: 3, stringendo: 3, hauptstimme: 3, basso: 3, casting: 1 }, IDLE = 10 * 60 * 1000, KEEP = 7 * 86400000;
module.exports = ({ root, audioDir, dataDir, bin, run, readStore, writeStore, readBody, sendJson, stream }) => {
  const out = path.join(dataDir, 'here'), songs = new Map(); fs.mkdirSync(out, { recursive: true });
  try { for (const d of fs.readdirSync(path.join(root, 'songs'))) { try { const s = JSON.parse(fs.readFileSync(path.join(root, 'songs', d, 'song.json'), 'utf8')); if ([...s.packs, ...s.rock].every((p) => fs.existsSync(path.join(root, 'packs', `${p}.flac`)))) s.scores.forEach((f) => songs.set(f, s)); else console.warn(`[openkapell] 여기 바꾸기: ${d} 의 소리 묶음(packs/*.flac)이 없어 쉽니다.`); } catch (e) { console.warn(`[openkapell] 여기 바꾸기: ${d} 를 열지 못했습니다. ${e.message}`); } } } catch (e) { /* 곡 자료가 없으면 이 기능만 쉰다 */ }

  // ── 일꾼. 한 번에 하나씩 하고, 10분 쉬면 내보내 메모리를 비운다
  let worker = null, line = Promise.resolve(), idle = null, no = 0; const wait = new Map();
  const drop = (e) => { const w = worker; worker = null; for (const [, r] of wait) r(new Error(e || '소리를 만들던 일꾼이 멈췄습니다.')); wait.clear(); if (w) w.terminate(); };
  function ask(m) {
    const job = line.then(() => new Promise((ok, bad) => {
      clearTimeout(idle); if (!worker) { const w = worker = new Worker(path.join(root, 'conduct', 'worker.js'), { workerData: { root, out, bin } }); w.on('message', (x) => { const r = wait.get(x.id); wait.delete(x.id); if (r) r(null, x); }); w.on('error', (e) => { if (worker === w) drop(e.message); }); w.on('exit', () => { if (worker === w) drop(); }); w.unref(); }
      const id = ++no, late = setTimeout(() => drop('너무 오래 걸려 그만두었습니다.'), 120000); wait.set(id, (e, x) => { clearTimeout(late); idle = setTimeout(() => drop(), IDLE); idle.unref(); if (e) bad(e); else if (!x.ok) bad(new Error(x.error)); else ok(x); }); worker.postMessage({ ...m, id });
    })); line = job.catch(() => {}); return job;
  }
  const encode = async (wav, to, how) => { await run('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', ...how, `${to}.part`]); fs.renameSync(`${to}.part`, to); };
  const MP3 = (k) => ['-c:a', 'libmp3lame', '-b:a', `${k}k`, '-f', 'mp3'], AAC = ['-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-f', 'mp4'], rm = (f) => { try { fs.unlinkSync(f); } catch (e) { /* 없다 */ } };
  function sweep() { const t = Date.now(); for (const f of fs.readdirSync(out)) { if (f.startsWith('base-') && !f.endsWith('.part')) continue; const p = path.join(out, f); try { if (t - fs.statSync(p).mtimeMs > KEEP) fs.unlinkSync(p); } catch (e) { /* 다음에 */ } } }

  // ── 들어온 값은 모두 확인한다
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  function clean(p, s) {
    const n = s.level.length / 16, err = (t) => Object.assign(new Error(t), { status: 400 }); if (!p || !Array.isArray(p.bars) || !int(p.bars[0], 2, n) || !int(p.bars[1], p.bars[0] + 2, Math.min(n + 1, p.bars[0] + 16))) throw err('구간이 맞지 않습니다.');
    const [a, z] = p.bars, moves = Array.isArray(p.moves) ? p.moves : []; if (moves.length > 6 || moves.some((m) => !m || !DO[m.do] || !int(m.how, 0, DO[m.do] - 1)) || new Set(moves.map((m) => m.do)).size !== moves.length) throw err('바꾸는 법이 맞지 않습니다.');
    return { format: 'orchestra-patch/0', base: `${s.id}.${path.parse(s.conduct).name}`, bars: [a, z], burst: int(p.burst, a + 1, z - 1) ? p.burst : a + ((z - a) >> 1), moves: moves.map((m) => ({ do: m.do, how: m.how })), on: p.on !== false };
  }
  const body = async (req) => { if (!/^application\/json/.test(req.headers['content-type'] || '')) throw Object.assign(new Error('JSON만 받습니다.'), { status: 415 }); return JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}'); };
  const songOf = (f) => { const s = songs.get(path.basename(String(f || ''))); if (!s) throw Object.assign(new Error('이 곡은 아직 바꿀 수 없습니다.'), { status: 404 }); return s; };

  const making = new Map();
  function clip(s, p) { // 같은 것을 또 고르면 만들어 둔 것을 준다
    const id = crypto.createHash('sha1').update(JSON.stringify([s.id, s.gain, p.bars, p.moves.length ? p.burst : 0, p.moves])).digest('hex').slice(0, 16), mp3 = path.join(out, `${id}.mp3`), info = path.join(out, `${id}.json`);
    if (making.has(id)) return making.get(id); const job = (async () => {
      if (fs.existsSync(mp3) && fs.existsSync(info)) { const t = new Date(); fs.utimesSync(mp3, t, t); fs.utimesSync(info, t, t); return { ...JSON.parse(fs.readFileSync(info, 'utf8')), cached: true }; }
      const wav = path.join(out, `${id}.wav`); try { const r = await ask({ do: 'clip', song: s.id, bars: p.bars, patches: p.moves.length ? [p] : [], file: wav }); await encode(wav, mp3, MP3(112)); const v = { url: `/api/here/clip/${id}.mp3`, f: r.f, t: r.t, to: r.to, beats: r.beats, level: r.level, seconds: r.seconds, ms: r.ms }; fs.writeFileSync(info, JSON.stringify(v)); return v; } finally { rm(wav); }
    })(); making.set(id, job); const end = () => making.delete(id); job.then(end, end); return job;
  }
  async function save(s, score, patches) {
    const stem = `mine-${s.id}-${Date.now().toString(36)}`, wav = path.join(out, `${stem}.wav`), mp3 = path.join(audioDir, `${stem}.mp3`), small = path.join(audioDir, `small--${stem}.m4a`), sync = path.join(audioDir, `${stem}.sync.json`); let rec = null;
    if (patches.length) { try {
      const r = await ask({ do: 'whole', song: s.id, patches: patches.filter((p) => p.on), file: wav }); await Promise.all([encode(wav, mp3, MP3(160)), encode(wav, small, AAC)]); const st = fs.statSync(mp3), last = s.beats[s.beats.length - 1];
      fs.writeFileSync(sync, JSON.stringify({ ok: true, mode: 'beats', audioDuration: r.seconds, midiDuration: last, points: [[0, 0], ...r.beats.map((t, i) => [Math.round(t * 1e4) / 1e4, s.beats[i]])] })); // [소리의 시각, 악보의 시각]
      rec = { id: 'mine', kind: 'mine', label: '내 버전', audioFile: `${stem}.mp3`, syncFile: `${stem}.sync.json`, small: `${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}`, audioDuration: Math.round(r.seconds * 100) / 100, midiDuration: last, patches, createdAt: Date.now() };
    } finally { rm(wav); } }
    const store = readStore(), L = (store.recordings[score] || []).filter((x) => x.id !== 'mine'); store.recordings[score] = rec ? [rec, ...L] : L; writeStore(store);
    const re = new RegExp(`^(small--)?mine-${s.id}-([a-z0-9]+)\\.`), gens = [...new Set(fs.readdirSync(audioDir).map((f) => (re.exec(f) || [])[2]).filter(Boolean))].sort((x, y) => parseInt(y, 36) - parseInt(x, 36)); // 방금 듣던 기기가 있을 수 있어 앞의 두 벌은 남긴다
    for (const f of fs.readdirSync(audioDir)) { const m = re.exec(f); if (m && gens.indexOf(m[2]) > 2) rm(path.join(audioDir, f)); } sweep(); return rec;
  }
  async function handle(req, res, url) {
    const p = url.pathname; try {
      if (req.method === 'GET' && p === '/api/here/song') { const s = songOf(url.searchParams.get('score')); sendJson(res, 200, { ok: true, beats: s.beats, level: s.level, bars: s.level.length / 16 }); return; }
      if (req.method === 'GET' && /^\/api\/here\/clip\/[0-9a-f]{16}\.mp3$/.test(p)) { stream(req, res, path.join(out, path.basename(p))); return; }
      if (req.method === 'POST' && p === '/api/here/make') { const b = await body(req), s = songOf(b.score), v = await clip(s, clean(b.patch, s)); sendJson(res, 200, { ok: true, ...v }); if (!fs.existsSync(path.join(out, `base-${s.id}.wav`))) setTimeout(() => ask({ do: 'base', song: s.id }).catch(() => {}), 4000).unref(); return; } // 저장할 때 쓸 전곡을 미리 만들어 둔다
      if (req.method === 'POST' && p === '/api/here/save') {
        const b = await body(req), s = songOf(b.score); if (!Array.isArray(b.patches) || b.patches.length > 24) throw Object.assign(new Error('바꾼 곳이 너무 많습니다.'), { status: 400 });
        const L = b.patches.map((x) => clean(x, s)).filter((x) => x.moves.length).sort((x, y) => x.bars[0] - y.bars[0]); if (L.some((x, i) => i && x.bars[0] < L[i - 1].bars[1])) throw Object.assign(new Error('바꾼 곳이 겹칩니다.'), { status: 400 });
        sendJson(res, 200, { ok: true, rec: await save(s, path.basename(b.score), L) }); return;
      }
      sendJson(res, 404, { ok: false, error: 'Not found' });
    } catch (e) { if (!e.status) console.warn(`[openkapell] 여기 바꾸기: ${e.message}`); sendJson(res, e.status || 500, { ok: false, error: e.message }); }
  }
  return { can: (f) => songs.has(f), handle };
};
