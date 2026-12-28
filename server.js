const http = require('http');
const fs = require('fs');
const { pipeline } = require('stream');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const openHere = require('./here');
const openKept = require('./kept');
const openPackages = require('./packages');
const openExport = require('./export');
const openGate = require('./gate');

const PORT = Number(process.env.PORT || 3890);
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const SCORES_DIR = path.join(ROOT, 'scores');
const AUDIO_DIR = path.join(ROOT, 'audio');
const SF2_PRIMARY = path.join(ROOT, 'soundfonts', 'TimbresOfHeaven.sf2');
const SF2_FALLBACK = path.join(ROOT, 'soundfonts', 'MuseScore_General.sf2');
const PIANO_PRESETS = {
  steinway: { label: '스타인웨이 그랜드', file: path.join(ROOT, 'soundfonts', 'SteinwayGrand.sf2') },
  yamaha: { label: '야마하 C5 그랜드', file: path.join(ROOT, 'soundfonts', 'YamahaC5.sf2') },
  musesounds: { label: 'MuseSounds 그랜드', file: path.join(process.env.HOME || '', 'Library', 'Application Support', 'MuseSampler', 'lib', 'libMuseSamplerCoreLib.dylib'), engine: 'musescore' },
  classic: { label: '클래식 홀 피아노', file: path.join(ROOT, 'soundfonts', 'MuseScore_General.sf2') },
};
const DATA_DIR = path.join(ROOT, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const VENV_PY = path.join(ROOT, '.venv', 'bin', 'python');
const ALIGN_SCRIPT = path.join(ROOT, 'scripts', 'align_dtw.py');
const RENDER_SCRIPT = path.join(ROOT, 'scripts', 'render_orchestra.py');

function getActiveSf2() {
  if (fs.existsSync(SF2_PRIMARY) && fs.statSync(SF2_PRIMARY).size > 10 * 1024 * 1024) return SF2_PRIMARY;
  if (fs.existsSync(SF2_FALLBACK) && fs.statSync(SF2_FALLBACK).size > 10 * 1024 * 1024) return SF2_FALLBACK;
  return null;
}

const BIN_PATH = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin';

fs.mkdirSync(PUBLIC_DIR, { recursive: true });
fs.mkdirSync(SCORES_DIR, { recursive: true });
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mid': 'audio/midi',
  '.midi': 'audio/midi',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

// 진행 중인 비동기 작업 (렌더링 / 유튜브 추출 / DTW 정렬)
const jobs = new Map();

// 메모·즐겨찾기·고친 해설. git 에 들어가지 않으므로 여기서 스스로 백업한다(2026-12-24)
// - 하루에 한 번, 그날 처음 바뀌기 전의 것을 data/backup/ 에 남긴다(120일치). ORCH_BACKUP_DIR 에 폴더를 적으면 거기에도 남긴다. 바뀔 때마다 store-latest.json 도 새로 쓴다
// - 다 쓴 다음에 이름을 바꿔 끼우므로, 쓰다가 꺼져도 반쪽 파일이 되지 않는다
// - 파일을 읽지 못하면 빈 것으로 보고 덮어쓰지 않는다. 가장 새 백업으로 되살린다
const BACKUP_DIRS = [path.join(DATA_DIR, 'backup'), ...(process.env.ORCH_BACKUP_DIR ? [process.env.ORCH_BACKUP_DIR] : [])];
const KEEP_DAYS = 120, LATEST = 'store-latest.json';
const dayName = () => `store-${new Date().toLocaleDateString('sv-SE')}.json`;
const parseStore = (text) => {
  const x = JSON.parse(text);
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error('메모 파일의 모양이 다릅니다.');
  return { memos: x.memos || {}, essays: x.essays || {}, recordings: x.recordings || {} };
};
function backupStore() {
  let text; try { text = fs.readFileSync(STORE_FILE, 'utf8'); parseStore(text); } catch (e) { return; } // 상한 것은 백업하지 않는다
  for (const dir of BACKUP_DIRS) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, dayName()); if (fs.existsSync(file)) continue;
      fs.writeFileSync(`${file}.tmp`, text, 'utf8'); fs.renameSync(`${file}.tmp`, file);
      const old = fs.readdirSync(dir).filter((f) => /^store-\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
      old.slice(0, Math.max(0, old.length - KEEP_DAYS)).forEach((f) => fs.unlinkSync(path.join(dir, f)));
    } catch (e) { console.warn(`[openkapell] 메모 백업 실패 (${dir}): ${e.message}`); }
  }
}
function newestBackup() {
  const L = BACKUP_DIRS.flatMap((dir) => { try { return fs.readdirSync(dir).filter((f) => /^store-\d{4}-\d\d-\d\d\.json$/.test(f)).map((f) => path.join(dir, f)); } catch (e) { return []; } });
  for (const f of [...BACKUP_DIRS.map((dir) => path.join(dir, LATEST)), ...L.sort((a, b) => path.basename(b).localeCompare(path.basename(a)))]) { try { return { file: f, store: parseStore(fs.readFileSync(f, 'utf8')) }; } catch (e) { /* 다음 것 */ } }
  return null;
}
function readStore() {
  if (!fs.existsSync(STORE_FILE)) return { memos: {}, essays: {}, recordings: {} };
  const text = fs.readFileSync(STORE_FILE, 'utf8');
  try { return parseStore(text); } catch (e) {
    const b = newestBackup(); if (!b) throw new Error('메모 파일을 읽지 못했고 백업도 없습니다. data/store.json 을 확인해 주세요.');
    fs.renameSync(STORE_FILE, path.join(DATA_DIR, `store.broken-${Date.now()}.json`));
    console.warn(`[openkapell] 메모 파일이 상해 백업으로 되살렸습니다: ${b.file}`);
    writeStore(b.store); return b.store;
  }
}

function writeStore(data) {
  backupStore();
  fs.writeFileSync(`${STORE_FILE}.tmp`, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(`${STORE_FILE}.tmp`, STORE_FILE);
  for (const dir of BACKUP_DIRS) { try { fs.copyFileSync(STORE_FILE, path.join(dir, LATEST)); } catch (e) { /* 날짜별 백업 때 다시 만든다 */ } }
}

// 글로 된 파일(.js .css .html .json .svg)은 줄여서 보낸다(2026-12-27). 첫 화면의 스크립트 1.4MB가 0.4MB쯤으로 준다.
// 줄인 것은 파일이 바뀔 때까지 기억해 둔다. 소리와 그림은 이미 줄어 있어 그대로 보낸다.
const SQUEEZE_EXT = new Set(['.html', '.js', '.css', '.json', '.svg']), SQUEEZE_MIN = 1024, squeezed = new Map();
function squeezeKind(req) { // 브라우저가 받을 수 있다고 한 방식 가운데 하나: 'br', 'gzip', 없으면 ''
  const ok = (name) => String(req.headers['accept-encoding'] || '').split(',').some((x) => { const [n, q] = x.trim().toLowerCase().split(';'); return n === name && !/^q=0(\.0*)?$/.test((q || '').trim()); });
  return ok('br') ? 'br' : ok('gzip') ? 'gzip' : '';
}
function squeeze(filePath, stat, kind) {
  const key = `${kind}|${filePath}`, mark = `${stat.size}-${Math.floor(stat.mtimeMs)}`, hit = squeezed.get(key);
  if (hit && hit.mark === mark) return hit.body;
  const body = fs.promises.readFile(filePath).then((raw) => new Promise((ok, no) => {
    const done = (e, out) => (e ? no(e) : ok(out));
    if (kind === 'br') zlib.brotliCompress(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }, done);
    else zlib.gzip(raw, { level: 9 }, done);
  }));
  squeezed.set(key, { mark, body }); body.catch(() => squeezed.delete(key));
  return body;
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(obj));
}

function readBody(req, maxBytes = 80 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function safeName(name, fallbackExt = '.mid') {
  const base = path.basename(String(name || '')).replace(/[^a-zA-Z0-9._가-힣-]/g, '_');
  if (!path.extname(base)) return `${base}${fallbackExt}`;
  return base;
}

function runProcess(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      env: { ...process.env, PATH: BIN_PATH },
      ...opts,
    });
    let stdout = '';
    let stderr = '';
    if (child.stdout) child.stdout.on('data', (d) => { stdout += d.toString(); });
    if (child.stderr) child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr.slice(-400) || `${cmd} exited with code ${code}`));
    });
  });
}

// 악보와 소리가 있는 곳. 내 음악에 넣은 곡 파일(kept.js), 곡 패키지(packages.js), 예전 자리(scores/, audio/)의 차례로 찾는다
const songFile = (name) => kept.file(name) || packs.file(name), scoreAt = (name) => songFile(name) || path.join(SCORES_DIR, name), audioAt = (name) => songFile(name) || path.join(AUDIO_DIR, name);

// 콘서트홀 3단 하이브리드 렌더링 (피아노 프리셋 선택 지원)
async function renderOrchestraMp3(scoreName, pianoPreset = 'steinway', force = false) {
  const presetKey = PIANO_PRESETS[pianoPreset] ? pianoPreset : 'steinway';
  const midiPath = scoreAt(scoreName);
  const baseName = scoreName.replace(/\.(mid|midi)$/i, '');
  const outName = presetKey === 'steinway' ? `synth-${baseName}.mp3` : `synth-${baseName}--${presetKey}.mp3`;
  const outPath = path.join(AUDIO_DIR, outName);

  if (packs.file(outName)) return { cached: true, audioFile: outName, pianoPreset: presetKey }; // 패키지의 소리는 다시 만들어 덮지 않는다
  if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 10000) {
    return { cached: true, audioFile: outName, pianoPreset: presetKey };
  }
  if (PIANO_PRESETS[presetKey].engine === 'musescore') {
    await runProcess('mscore', ['-o', outPath, midiPath]);
    return { cached: false, audioFile: outName, pianoPreset: presetKey, sf2: 'MuseSounds' };
  }
  const sf2 = getActiveSf2();
  if (!sf2) {
    throw new Error('소리 묶음이 없습니다. 앱 폴더의 soundfonts 에 MuseScore_General.sf2 를 넣어 주세요.');
  }
  const renderArgs = [RENDER_SCRIPT, '--midi', midiPath, '--sf2', sf2, '--out', outPath];
  if (fs.existsSync(SF2_FALLBACK) && sf2 !== SF2_FALLBACK) {
    renderArgs.push('--sf2-winds', SF2_FALLBACK);
  }
  const pianoSf2 = PIANO_PRESETS[presetKey].file;
  if (fs.existsSync(pianoSf2)) {
    renderArgs.push('--sf2-piano', pianoSf2);
  }
  await runProcess(VENV_PY, renderArgs);
  return { cached: false, audioFile: outName, pianoPreset: presetKey, sf2: path.basename(sf2) };
}

// Range + HTTP 캐시(ETag/Cache-Control) 지원 오디오 스트리밍 (브라우저 재요청·셀룰러 절약)
function streamFileWithRange(req, res, filePath, more = {}) {
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    return res.end('Not Found');
  }
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const etag = `W/"${total.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const lastMod = stat.mtime.toUTCString();
  const baseHeaders = {
    'Accept-Ranges': 'bytes',
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=604800',
    'ETag': etag,
    'Last-Modified': lastMod,
    ...more,
  };
  const range = req.headers.range;

  if (!range && req.headers['if-none-match'] === etag) {
    res.writeHead(304, baseHeaders);
    return res.end();
  }

  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
      if (start > end || start >= total) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        return res.end();
      }
      res.writeHead(206, {
        ...baseHeaders,
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Content-Length': end - start + 1,
      });
      return pour(fs.createReadStream(filePath, { start, end }), res);
    }
  }
  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': total,
  });
  pour(fs.createReadStream(filePath), res);
}
// 받다가 그만두면 읽던 파일도 닫는다. pipe 만으로는 열린 채 남아, 지운 파일의 자리가 돌아오지 않는다
function pour(from, res) { pipeline(from, res, () => {}); }

// 유튜브 또는 업로드 오디오 → 자동 DTW 정렬 백그라운드 잡
// 올린 파일이 정말 소리인지 앞머리로 가린다. 저장하는 이름의 끝은 파일 이름이 아니라 여기서 정한다: 코드나 화면 파일(.js, .html)이 앱의 주소에 놓이면 '앱 파일의 코드만 돈다'(gate.js)를 돌아갈 수 있다
function soundKind(b) {
  const at = (i, s) => b.length > i + s.length && b.toString('latin1', i, i + s.length) === s;
  if (at(0, 'ID3') || (b.length > 4 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x18) !== 0x08 && (b[1] & 0x06) !== 0 && (b[2] & 0xf0) !== 0xf0 && (b[2] & 0x0c) !== 0x0c)) return '.mp3';
  if (at(4, 'ftyp') && /^(M4A |M4B |mp4[12]|isom|iso[2-9]|dash|qt  )/.test(b.toString('latin1', 8, 12))) return '.m4a';
  if (at(0, 'RIFF') && at(8, 'WAVE')) return '.wav';
  return at(0, 'OggS') ? '.ogg' : at(0, 'fLaC') ? '.flac' : '';
}
const dropRecording = (stem) => { for (const f of fs.readdirSync(AUDIO_DIR)) if (f.startsWith(`${stem}.`)) fs.rmSync(path.join(AUDIO_DIR, f), { force: true }); }; // 맞추지 못한 녹음은 남기지 않는다. stem 은 방금 만든 rec-<때> 뿐이다

function startRecordingAlignJob({ scoreName, audioPath, audioFile, label, sourceUrl }) {
  const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const syncFile = `${path.parse(audioFile).name}.sync.json`;
  const syncPath = path.join(AUDIO_DIR, syncFile);
  const midiPath = scoreAt(scoreName);

  jobs.set(jobId, { id: jobId, status: 'aligning', message: '지휘자 템포와 악보를 자동 정렬(DTW)하는 중...' });

  (async () => {
    try {
      const synthRef = audioAt(`synth-${scoreName.replace(/\.(mid|midi)$/i, '')}.mp3`);
      let plain = audioPath; if (audioPath.endsWith('.m4a')) { // 맞추는 코드가 m4a 를 읽지 못해 잠깐 풀어 둔다
        plain = path.join(AUDIO_DIR, `${path.parse(audioFile).name}.align.wav`); await runProcess('ffmpeg', ['-v', 'error', '-nostdin', '-protocol_whitelist', 'file', '-f', 'mov', '-i', audioPath, '-vn', '-ac', '1', '-ar', '22050', '-y', plain]);
      }
      const alignArgs = [ALIGN_SCRIPT, '--midi', midiPath, '--audio', plain, '--out', syncPath];
      if (fs.existsSync(synthRef)) alignArgs.push('--ref-audio', synthRef);
      const { stdout } = await runProcess(VENV_PY, alignArgs);
      if (plain !== audioPath) fs.rmSync(plain, { force: true });
      const meta = JSON.parse(stdout.trim().split('\n').pop());
      const store = readStore();
      if (!store.recordings[scoreName]) store.recordings[scoreName] = [];
      const rec = {
        id: `rec-${Date.now()}`,
        label: label || path.parse(audioFile).name,
        audioFile,
        syncFile,
        audioDuration: meta.audioDuration,
        midiDuration: meta.midiDuration,
        sourceUrl: sourceUrl || '',
        createdAt: Date.now(),
      };
      store.recordings[scoreName].unshift(rec);
      writeStore(store);
      jobs.set(jobId, { id: jobId, status: 'done', message: '자동 싱크 완료!', recording: rec });
    } catch (e) {
      dropRecording(path.parse(audioFile).name); jobs.set(jobId, { id: jobId, status: 'error', message: `정렬 실패: ${e.message}` });
    }
  })();

  return jobId;
}

const packs = openPackages({ root: ROOT }); // 곡 패키지(packages/, people/)를 예전 이름으로 잇는다
const kept = openKept({ root: ROOT, run: runProcess, sendJson, taken: packs.scores }); // 내 음악에 넣은 곡 파일(.orchestra)
const agent = require('./agent').open({ root: ROOT, titleOf: kept.title, scoreAt, readStore, writeStore, readBody, sendJson }); // 에이전트용 통로
const here = openHere({ root: ROOT, audioDir: AUDIO_DIR, dataDir: DATA_DIR, bin: BIN_PATH, run: runProcess, readStore, writeStore, readBody, sendJson, stream: streamFileWithRange }); // 여기 바꾸기

const songOut = openExport({ root: ROOT, run: runProcess, readBody, sendJson, stream: streamFileWithRange }); // 곡 파일로 내보내기

const gate = openGate({ file: path.join(DATA_DIR, 'hosts.json') }); // 다른 웹 화면이 적거나 지우거나 읽지 못하게 한다(gate.js)

const server = http.createServer(async (req, res) => {
  try {
    if (gate(req, res)) return;
    const urlObj = new URL(req.url, `http://${HOST}:${PORT}`);
    const pathname = decodeURIComponent(urlObj.pathname);

    // 1. 악보 목록 (각 곡의 피아노 프리셋별 오케스트라 렌더링 MP3 존재 여부 포함)
    if (req.method === 'GET' && pathname === '/api/scores') {
      const store = readStore();
      const availablePianos = Object.entries(PIANO_PRESETS)
        .filter(([, p]) => fs.existsSync(p.file) && fs.statSync(p.file).size > 100 * 1024)
        .map(([key, p]) => ({ key, label: p.label }));

      const files = [...new Map([...fs.readdirSync(SCORES_DIR).filter((f) => /\.(mid|midi)$/i.test(f)), ...packs.scores()].map((f) => [f.normalize('NFC'), f])).values()]
        .sort()
        .map((f) => {
          const stat = fs.statSync(scoreAt(f));
          const baseName = f.replace(/\.(mid|midi)$/i, '');
          const synthByPiano = {};
          for (const key of Object.keys(PIANO_PRESETS)) {
            const fname = key === 'steinway' ? `synth-${baseName}.mp3` : `synth-${baseName}--${key}.mp3`;
            if (fs.existsSync(audioAt(fname))) synthByPiano[key] = fname;
          }
          const synthName = synthByPiano.steinway || Object.values(synthByPiano)[0] || null;
          return {
            name: f,
            size: stat.size,
            hasSynth: Boolean(synthName),
            synthFile: synthName,
            synthByPiano,
            recordingCount: (store.recordings[f] || []).length,
            here: here.can(f) || undefined,
          };
        });
      return sendJson(res, 200, {
        ok: true,
        sf2Ready: Boolean(getActiveSf2()),
        pianoPresets: availablePianos,
        scores: files,
      });
    }

    // 2. MIDI 업로드
    if (req.method === 'POST' && pathname === '/api/scores/upload') {
      const name = safeName(urlObj.searchParams.get('name') || `score-${Date.now()}.mid`, '.mid');
      const buf = await readBody(req, 15 * 1024 * 1024);
      if (buf.length < 14 || buf.slice(0, 4).toString('ascii') !== 'MThd') {
        return sendJson(res, 400, { ok: false, error: '올바른 표준 MIDI(.mid) 파일이 아닙니다.' });
      }
      const unit = buf.readUInt16BE(12); if (!unit || unit & 0x8000) return sendJson(res, 400, { ok: false, error: '이 MIDI 악보의 박자 단위는 읽을 수 없습니다.' }); // 화면(midi-parser.js)이 못 여는 악보는 두지 않는다
      if (packs.file(name)) return sendJson(res, 409, { ok: false, error: '이미 내 음악에 있는 곡과 파일 이름이 같습니다. 이름을 바꿔 다시 넣어 주세요.' }); // 패키지의 곡은 덮지 않는다
      const to = path.join(SCORES_DIR, name); if (fs.existsSync(to) && !fs.readFileSync(to).equals(buf)) return sendJson(res, 409, { ok: false, error: '이미 내 음악에 있는 곡과 파일 이름이 같습니다. 이름을 바꿔 다시 넣어 주세요.' }); // 덮으면 앞 악보가 사라지고, 앞 악보의 소리와 메모가 새 악보에 붙는다
      fs.writeFileSync(to, buf);
      return sendJson(res, 200, { ok: true, name, size: buf.length });
    }

    // 3. MIDI 다운로드 (ETag 캐시 지원)
    if (req.method === 'GET' && pathname.startsWith('/api/scores/')) {
      const fileName = path.basename(pathname.slice('/api/scores/'.length));
      const fullPath = scoreAt(fileName);
      if (!fs.existsSync(fullPath)) return sendJson(res, 404, { ok: false, error: 'Score not found' });
      const stat = fs.statSync(fullPath);
      const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
      const headers = { 'Content-Type': 'audio/midi', 'Cache-Control': 'public, max-age=86400', 'ETag': etag };
      if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
      res.writeHead(200, { ...headers, 'Content-Length': stat.size });
      return fs.createReadStream(fullPath).pipe(res);
    }

    // 4. ① 진짜 오케스트라 소리(SoundFont) 렌더링 요청 (피아노 프리셋 지원)
    if (req.method === 'POST' && pathname === '/api/render-orchestra') {
      const raw = await readBody(req, 64 * 1024);
      const body = JSON.parse(raw.toString('utf8') || '{}');
      const scoreName = path.basename(String(body.scoreName || ''));
      const pianoPreset = String(body.pianoPreset || 'steinway');
      if (!fs.existsSync(scoreAt(scoreName))) {
        return sendJson(res, 404, { ok: false, error: '악보를 찾을 수 없습니다.' });
      }
      const presetLabel = PIANO_PRESETS[pianoPreset]?.label || pianoPreset;
      const jobId = `render-${Date.now()}`;
      jobs.set(jobId, { id: jobId, status: 'rendering', message: `${presetLabel} 음원으로 렌더링 중... (5~20초)` });

      renderOrchestraMp3(scoreName, pianoPreset, Boolean(body.force))
        .then((r) => jobs.set(jobId, { id: jobId, status: 'done', message: `${presetLabel} 음원 준비 완료!`, ...r }))
        .catch((e) => jobs.set(jobId, { id: jobId, status: 'error', message: e.message }));

      return sendJson(res, 200, { ok: true, jobId });
    }

    // 6. ② 로컬 MP3/M4A 음원 업로드 + 자동 DTW 정렬
    if (req.method === 'POST' && pathname === '/api/recording/upload') {
      const scoreName = path.basename(urlObj.searchParams.get('score') || '');
      const origName = urlObj.searchParams.get('name') || 'recording.mp3';
      const label = (urlObj.searchParams.get('label') || path.parse(origName).name).slice(0, 200);
      if (!fs.existsSync(scoreAt(scoreName))) {
        return sendJson(res, 404, { ok: false, error: '악보를 찾을 수 없습니다.' });
      }
      const buf = await readBody(req, 80 * 1024 * 1024), ext = soundKind(buf);
      if (!ext) return sendJson(res, 415, { ok: false, error: '음악 파일이 아닙니다. mp3, m4a, wav, ogg, flac 파일을 골라 주세요.' });
      const audioFile = `rec-${Date.now()}${ext}`;
      const audioPath = path.join(AUDIO_DIR, audioFile);
      fs.writeFileSync(audioPath, buf);

      const jobId = startRecordingAlignJob({ scoreName, audioPath, audioFile, label });
      return sendJson(res, 200, { ok: true, jobId });
    }

    // 7. 작업 상태 조회
    if (req.method === 'GET' && pathname.startsWith('/api/jobs/')) {
      const id = pathname.slice('/api/jobs/'.length);
      const job = jobs.get(id);
      if (!job) return sendJson(res, 404, { ok: false, error: 'Job not found' });
      return sendJson(res, 200, { ok: true, job });
    }

    // 8. 오디오 / 싱크 JSON 스트리밍
    if (req.method === 'GET' && pathname.startsWith('/api/audio/')) {
      const fileName = path.basename(pathname.slice('/api/audio/'.length));
      const fullPath = audioAt(fileName);
      if (fileName.endsWith('.json')) {
        if (!fs.existsSync(fullPath)) return sendJson(res, 404, { ok: false, error: 'Not found' });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return fs.createReadStream(fullPath).pipe(res);
      }
      return streamFileWithRange(req, res, fullPath);
    }

    // 9. 메모·에세이·명반 목록 저장소
    if (req.method === 'GET' && pathname === '/api/store') {
      return sendJson(res, 200, { ok: true, store: readStore() });
    }
    if (req.method === 'POST' && pathname === '/api/store') {
      // 앱 화면만 적는다. 이 주소는 메모를 통째로 바꾸므로 AI 나 도구가 쓰면 사람의 글을 지우거나 사람이 쓴 것처럼 적을 수 있다. 에이전트는 /api/agent/memo 로 제 이름을 달고 더하기만 한다. 다른 화면에서 온 것은 gate.js 가 이미 막았다
      if (req.headers['sec-fetch-site'] !== 'same-origin' && !req.headers.origin) return sendJson(res, 403, { ok: false, error: '메모 저장은 앱 화면에서만 합니다. 에이전트는 /api/agent/memo 를 써 주세요.' });
      if (!/^application\/json/.test(req.headers['content-type'] || '')) return sendJson(res, 415, { ok: false, error: 'JSON만 받습니다.' });
      const raw = await readBody(req, 2 * 1024 * 1024);
      let body; try { body = JSON.parse(raw.toString('utf8') || '{}'); } catch (_) { return sendJson(res, 400, { ok: false, error: '읽을 수 없는 내용입니다.' }); }
      if (!body || typeof body !== 'object' || (body.scoreKey !== undefined && (typeof body.scoreKey !== 'string' || body.scoreKey.length > 300 || body.scoreKey in Object.prototype))) return sendJson(res, 400, { ok: false, error: '읽을 수 없는 내용입니다.' });
      if (['memos', 'essays', 'recordings'].some((k) => Array.isArray(body[k]) && body[k].some((x) => !x || (typeof x !== 'object' && typeof x !== 'string')))) return sendJson(res, 400, { ok: false, error: '읽을 수 없는 내용입니다.' });
      const current = readStore();
      if (body.scoreKey) {
        if (Array.isArray(body.memos)) current.memos[body.scoreKey] = body.memos;
        if (Array.isArray(body.essays)) current.essays[body.scoreKey] = body.essays;
        if (Array.isArray(body.recordings)) current.recordings[body.scoreKey] = body.recordings;
      }
      writeStore(current);
      return sendJson(res, 200, { ok: true });
    }

    // 11. 여기 바꾸기: 몇 마디를 다시 만들고, 내 버전으로 저장한다(here.js)
    if (pathname.startsWith('/api/here/')) return here.handle(req, res, urlObj);

    // 11-1. 에이전트용 통로: 표시 읽기, 메모 대신 적기, 고침 적기(agent.js)
    if (pathname === '/api/agent' || pathname.startsWith('/api/agent/')) return await agent.handle(req, res, urlObj);

    // 11-2. 내 음악에 넣은 곡 파일: 목록 읽기와 새로 넣기, 표지(kept.js)
    if (pathname === '/api/kept') return await kept.handle(req, res, urlObj);
    if (req.method === 'GET' && /^\/covers\/pkg--[a-z0-9-]+\.webp$/.test(pathname)) return streamFileWithRange(req, res, kept.file(path.basename(pathname)) || path.join(PUBLIC_DIR, pathname));

    // 11-3. 곡 파일로 내보내기: 크기 보기, 묶기, 내려받기(export.js)
    if (pathname.startsWith('/api/export/')) return await songOut.handle(req, res, pathname);

    // 11-4. 작은 소리의 목록: 패키지의 것은 목차의 지문으로 짝이 맞는지 확인된 것이라, 지금 파일의 크기와 때로 적어 준다(새로 받은 폴더에서는 때가 달라진다)
    if (req.method === 'GET' && pathname === '/small.json') {
      let T = { k: 96, f: {} }; try { T = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'small.json'), 'utf8')); } catch (e) { /* 아직 없다 */ }
      for (const [n, f] of packs.names()) if (/^synth-.*\.mp3$/.test(n) && packs.file(`small--${n.replace(/\.mp3$/, '.m4a')}`)) { const s = fs.statSync(f); T.f[n] = `${s.size.toString(16)}-${Math.floor(s.mtimeMs).toString(16)}`; }
      return sendJson(res, 200, T);
    }

    // 12. 정적 파일 서빙
    let relPath = pathname === '/' ? '/index.html' : pathname;
    const safeRel = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const own = path.join(PUBLIC_DIR, safeRel), filePath = (safeRel.startsWith('/covers/') && packs.pic(safeRel)) || own; // 표지와 초상은 패키지에서 먼저 찾는다
    if (!own.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const stat = fs.statSync(filePath);
    const kind = SQUEEZE_EXT.has(ext) && stat.size >= SQUEEZE_MIN ? squeezeKind(req) : '';
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}${kind ? `-${kind}` : ''}"`; // 줄인 것과 그대로인 것은 표식이 다르다
    const isSw = safeRel === '/sw.js';
    const isMedia = safeRel.startsWith('/covers/') || safeRel.startsWith('/instruments/');
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'ETag': etag,
      'Cache-Control': isSw ? 'no-cache' : isMedia ? 'public, max-age=604800' : 'public, max-age=300',
    };
    if (isSw) headers['Service-Worker-Allowed'] = '/';
    if (SQUEEZE_EXT.has(ext)) headers.Vary = 'Accept-Encoding';
    if (!isSw && req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    if (kind) {
      const small = await squeeze(filePath, stat, kind).catch(() => null); // 못 줄이면 아래에서 그대로 보낸다
      if (small) { res.writeHead(200, { ...headers, 'Content-Encoding': kind, 'Content-Length': small.length }); return res.end(small); }
    }
    res.writeHead(200, { ...headers, 'Content-Length': stat.size });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message });
  }
});

backupStore(); setInterval(backupStore, 6 * 3600 * 1000).unref();
server.requestTimeout = 60 * 60 * 1000; // 느린 연결에서도 곡 파일(5~150MB)과 악기별 소리(~1GB)를 다 받게. 기본은 5분
server.listen(PORT, HOST, () => {
  console.log(`[openkapell] http://${HOST}:${PORT} 에서 실행 중`);
});
