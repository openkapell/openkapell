// 영상 받기: 스페셜 무대와 모든 곡의 무대를 이 기기에서 mp4 로 만든다 (2026-12-27 마루, 2026-12-29 나래 전 곡 확장)
// 1. 스페셜 무대(def.clip)는 기존대로 '받는 사람' 옆에 금색 단추로 뜨고, 일반 곡은 무대 왼쪽 위에 차분한 단추로 뜬다. 전체 화면에서는 보이지 않는다
// 2. 무대를 화면 밖에 1920×1080 으로 한 장씩 그려 브라우저의 인코더(WebCodecs)로 옮긴다. 재생 빠르기와 상관없어 느린 기기에서도 장면이 빠지지 않는다
// 3. 소리는 완성 음원(main) 또는 선택한 녹음을 쓴다. 악기 하나 크게 듣기나 자리에서 듣기를 켜 두었어도 그렇다
// 4. 이름과 영상은 서버로 보내지 않는다. 홍보를 위해 오른쪽 아래에 openkapell.com 워터마크가 작게 들어간다
window.Clip = (() => {
  const W = 1920, H = 1080, FPS = 30, RATE = 48000, SITE = ['openkapell.com', 'github.com/openkapell'], me = { on: false }, S = () => window.Specials, SC = () => window.StageClip;
  const ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9M6.200 8.600 10 12.400l3.800-3.800M3.500 16.500h13"/></svg>', X = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15"/></svg>';
  const SOFT = /Chrome\//.test(navigator.userAgent) ? 'medium' : 'high'; // 앱 화면(app.js 의 SMOOTH)과 같게. 크롬은 high 에서 큰 그림을 한 장에 0.1초 가까이 걸려 줄인다
  const SANS = "-apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
  let def = null, who = '', view = '', was = false, job = null, part = null, fine = true, made = new Map();
  let mode = 'full', spanKey = '30', startSec = 0, totalSec = 0, songTitle = '', stageNote = '', pvTimer = 0; // 일반 곡 상태
  const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`, size = (n) => `${Math.max(1, Math.round(n / 1e6))}MB`;
  const mainFile = () => (SC() ? SC().audioFile() : null);
  const specialClip = () => { const d = spec.on && state.mode !== 'recording' ? specialHere() : null; return d && d.clip && d.clip.look === S().look(d, state.scoreName) && mainFile() ? d : null; };
  const generalReady = () => Boolean(state.parsed && !state.home && SC() && mainFile());
  const nameOf = (d) => S().answers(d)[d.ask[0].key] || '';

  // ----- mp4 상자 -----
  const u8 = (...a) => Uint8Array.from(a), u16 = (n) => u8(n >> 8 & 255, n & 255), u32 = (n) => u8(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255), str = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0)), zero = (n) => new Uint8Array(n);
  const join = (L) => { const o = new Uint8Array(L.reduce((a, x) => a + x.length, 0)); let p = 0; L.forEach((x) => { o.set(x, p); p += x.length; }); return o; };
  const box = (t, ...L) => { const b = join(L); return join([u32(b.length + 8), str(t), b]); }, list32 = (a) => { const o = new DataView(new ArrayBuffer(a.length * 4)); a.forEach((n, i) => o.setUint32(i * 4, n >>> 0)); return new Uint8Array(o.buffer); };
  const MAT = list32([65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824]);
  function trak(T, id, chunks) {
    const n = T.list.length, ms = Math.round(T.len / T.scale * 1000), off = T.video ? T.list.map((s, i) => s.pts - i * T.step) : [0], shift = Math.max(0, -Math.min(...off)), late = off.some((x) => x !== 0);
    const entry = T.video
      ? box('avc1', zero(6), u16(1), zero(16), u16(T.w), u16(T.h), u32(0x480000), u32(0x480000), zero(4), u16(1), zero(32), u16(24), u16(65535), box('avcC', T.conf), T.color ? box('colr', str('nclx'), u16(T.color[0]), u16(T.color[1]), u16(T.color[2]), u8(0)) : zero(0))
      : box('mp4a', zero(6), u16(1), zero(8), u16(2), u16(16), zero(4), u32(T.scale * 65536 % 4294967296), box('esds', zero(4), u8(3, 23 + T.conf.length, 0, id, 0, 4, 15 + T.conf.length, 0x40, 0x15, 0, 0, 0), u32(256000), u32(192000), u8(5, T.conf.length), T.conf, u8(6, 1, 2)));
    const stbl = box('stbl', box('stsd', zero(4), u32(1), entry), box('stts', zero(4), u32(1), u32(n), u32(T.step)),
      late ? box('ctts', zero(4), u32(n), list32(off.flatMap((x) => [1, x + shift]))) : zero(0),
      T.video ? box('stss', zero(4), u32(T.list.filter((s) => s.key).length), list32(T.list.flatMap((s, i) => (s.key ? [i + 1] : [])))) : zero(0),
      box('stsc', zero(4), u32(chunks.length), list32(chunks.flatMap((c, i) => [i + 1, c.n, 1]))), box('stsz', zero(8), u32(n), list32(T.list.map((s) => s.data.byteLength))), box('stco', zero(4), u32(chunks.length), list32(chunks.map((c) => c.at))));
    return box('trak', box('tkhd', u32(3), zero(8), u32(id), zero(4), u32(ms), zero(8), u16(0), u16(0), u16(T.video ? 0 : 256), zero(2), MAT, u32(T.video ? T.w * 65536 : 0), u32(T.video ? T.h * 65536 : 0)),
      box('edts', box('elst', zero(4), u32(1), u32(ms), u32((T.skip || 0) + shift), u32(65536))),
      box('mdia', box('mdhd', zero(12), u32(T.scale), u32(n * T.step), u16(0x55c4), zero(2)), box('hdlr', zero(8), str(T.video ? 'vide' : 'soun'), zero(13)),
        box('minf', T.video ? box('vmhd', u32(1), zero(8)) : box('smhd', zero(8)), box('dinf', box('dref', zero(4), u32(1), box('url ', u32(1)))), stbl)));
  }
  function mp4(v, a) { // 목차(moov)를 앞에 둔다. 다 받기 전에도 틀 수 있고, 메신저가 미리보기를 만들기 쉽다
    const cv = [], ca = [], order = []; let i = 0, j = 0;
    while (i < v.list.length || j < a.list.length) { const e = Math.min(v.list.length, i + 15), t = e < v.list.length ? e * v.step / v.scale : Infinity, k = i > 0 || e > 0 ? a.list.length : 0; if (e > i) { const c = { n: e - i, L: v.list.slice(i, e) }; cv.push(c); order.push(c); i = e; } let f = j; while (f < k && f * a.step / a.scale < t) f++; if (f > j) { const c = { n: f - j, L: a.list.slice(j, f) }; ca.push(c); order.push(c); j = f; } }
    const ms = Math.round(v.len / v.scale * 1000), head = () => join([box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), box('moov', box('mvhd', zero(12), u32(1000), u32(ms), u32(65536), u16(256), zero(10), MAT, zero(24), u32(3)), trak(v, 1, cv), trak(a, 2, ca))]);
    order.forEach((c) => { c.at = 0; }); let p = head().length + 8; const start = p; order.forEach((c) => { c.at = p; c.L.forEach((s) => { p += s.data.byteLength; }); });
    return new Blob([head(), u32(p - start + 8), str('mdat'), ...order.flatMap((c) => c.L.map((s) => s.data))], { type: 'video/mp4' });
  }

  // ----- 만들기 -----
  const gone = () => Object.assign(new Error(tr('그만둠', 'Cancelled')), { stop: true }), breath = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  const AUDIO = { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 192000 };
  async function able(high = true) { // 이 기기에서 쓸 수 있는 가장 좋은 크기. 없으면 null
    if (!window.VideoEncoder || !window.AudioEncoder || !window.VideoFrame || !window.AudioData) return null;
    try { if (!(await AudioEncoder.isConfigSupported(AUDIO)).supported) return null; } catch (e) { return null; }
    for (const [codec, w, h, bitrate] of [['avc1.640028', W, H, 6e6], ['avc1.4d0028', W, H, 6e6], ['avc1.64001f', 1280, 720, 3.5e6], ['avc1.42e01f', 1280, 720, 3.5e6]].filter((x) => high || x[1] < W)) {
      const c = { codec, width: w, height: h, bitrate, framerate: FPS, latencyMode: 'quality', avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (e) { /* 다음 크기 */ }
    }
    return null;
  }
  async function sound(url, from, len, sig, tailFade = 2.3) {
    const rise = from > 0 ? Math.min(0.3, len * 0.15) : 0.02, drop = Math.min(tailFade, Math.max(0.05, len * 0.25));
    const r = await fetch(url, { signal: sig }); if (!r.ok) throw new Error(tr('소리를 받지 못했습니다', 'Could not load the sound')); const raw = await r.arrayBuffer(), o = new OfflineAudioContext(2, Math.round(len * RATE), RATE), b = await o.decodeAudioData(raw);
    const s = o.createBufferSource(), g = o.createGain(); s.buffer = b; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, rise); g.gain.setValueAtTime(1, Math.max(rise, len - drop)); g.gain.linearRampToValueAtTime(0, Math.max(rise + 0.01, len - 0.02)); s.connect(g).connect(o.destination); s.start(0, from); return o.startRendering();
  }
  // AAC 인코더는 소리 앞에 빈 조각을 붙인다(애플 2112표본, 다른 기기는 다르다). 앞부분을 다시 풀어 원래 소리와 맞대어 얼마나 밀렸는지 잰다. 그만큼을 목차에서 건너뛴다
  async function lag(list, conf, L) {
    const n = Math.min(300, list.length), out = []; if (!window.AudioDecoder) return 2112;
    try {
      const dec = new AudioDecoder({ output: (d) => { const f = new Float32Array(d.numberOfFrames); d.copyTo(f, { planeIndex: 0, format: 'f32-planar' }); out.push(f); d.close(); }, error: () => {} });
      dec.configure({ codec: AUDIO.codec, sampleRate: RATE, numberOfChannels: 2, description: conf }); for (let i = 0; i < n; i++) dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: Math.round(i * 1024 / RATE * 1e6), data: list[i].data })); await dec.flush(); dec.close();
      const D = new Float32Array(out.reduce((a, f) => a + f.length, 0)); let p = 0; out.forEach((f) => { D.set(f, p); p += f.length; }); const cut = Math.max(0, n * 1024 - D.length), M = 8192, end = D.length - M - 4200; let at = 0, top = 0;
      for (let i = 0; i < end; i += 2048) { let e = 0; for (let j = 0; j < M; j += 8) e += L[i + j] * L[i + j]; if (e > top) { top = e; at = i; } }
      let best = 0, k = -1; for (let g = 0; g <= 4096; g++) { let xy = 0, yy = 0, xx = 0; for (let j = 0; j < M; j += 2) { const a = L[at + j], b = D[at + g + j]; xy += a * b; yy += b * b; xx += a * a; } const r = xy / Math.sqrt(xx * yy || 1); if (r > best) { best = r; k = g; } }
      return best > .9 ? k + cut : 2112;
    } catch (e) { return 2112; }
  }
  function asc(b) {
    if (b[0] !== 3) return b; let p = 0; const head = () => { const t = b[p++]; let n = 0, x; do { x = b[p++]; n = n << 7 | x & 127; } while (x & 128); return [t, n]; };
    head(); p += 3; while (p < b.length) { const [t, n] = head(); if (t === 5) return b.slice(p, p + n); p += t === 4 ? 13 : n; } return null;
  }
  async function encodeSound(buf) {
    const list = []; let conf = null, bad = null; const enc = new AudioEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); list.push({ data: d, key: true, pts: 0 }); if (m && m.decoderConfig && m.decoderConfig.description) conf = bytes(m.decoderConfig.description); }, error: (e) => { bad = e; } });
    enc.configure(AUDIO); const L = buf.getChannelData(0), R = buf.getChannelData(1), n = buf.length;
    for (let i = 0; i < n; i += 4800) { const k = Math.min(4800, n - i), d = new Float32Array(k * 2); d.set(L.subarray(i, i + k)); d.set(R.subarray(i, i + k), k); const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / RATE * 1e6), data: d }); enc.encode(a); a.close(); }
    await enc.flush(); enc.close(); if (bad) throw bad; if (!list.length) throw new Error(tr('소리를 옮기지 못했습니다', 'Could not convert the sound'));
    const own = (conf && asc(conf)) || u8(0x11, 0x90); return { video: false, scale: RATE, step: 1024, conf: own, list, len: n, skip: await lag(list, conf || own, L) };
  }
  const bytes = (d) => new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));

  function drawWatermark(g, alpha) {
    g.font = `500 30px ${SANS}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.globalAlpha = alpha; g.strokeStyle = 'rgba(8,10,16,.58)'; g.lineWidth = 5; g.strokeText(SITE[0], 1876, 1042);
    g.fillStyle = '#ffffff'; g.fillText(SITE[0], 1876, 1042);
  }
  function painterSpecial(d, to, q, w, h) { // 스페셜 무대 한 장 + 오른쪽 아래 openkapell.com + 끝 카드
    const N = state.syncedNotes || state.parsed.notes, at = S().beatOf(d, N), sec = (b) => S().secOf(d, N, b), c = d.clip, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { alpha: false });
    const inst = lanes.list.map((x) => { const r = lanes.range.get(x.id) || [60, 60]; return [x.id, x.short, x.tone, x.row, r[0], r[1], x.ord]; }), st = S().open(d, N, inst, W, H, state.scoreName, { clip: !q.guide }), k = w / W, from = q.from ? sec(q.from) : 0, end = state.parsed.durationSec, card = q.after ? end : sec(q.card), len = Math.round(((q.after ? end + q.after : sec(q.to)) - from) * FPS) / FPS;
    const say = (s, x, y, z, al, col, side = 'center') => { let q = z; g.font = `400 ${q}px ${c.font}, sans-serif`; const m = g.measureText(s).width; if (m > 1700) { q = z * 1700 / m; g.font = `400 ${q}px ${c.font}, sans-serif`; } g.globalAlpha = al; g.textAlign = side; g.lineWidth = q * .16; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
    return { cv, from, len, poster: sec(c.poster) - from, tailFade: 2.3, end: () => { cv.width = cv.height = 0; }, paint(t) {
      g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.imageSmoothingQuality = SOFT; g.save(); st.draw(g, from + t, -1, at(from + t)); g.restore();
      const u = Math.min(1, Math.max(0, (from + t - card) / .6)), e = u * u * (3 - 2 * u); g.save(); g.setTransform(k, 0, 0, k, 0, 0); g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(30,20,80,.55)';
      if (e < 1) say(SITE[0], 1884, 1042, 32, .72 * (1 - e), '#fff', 'right');
      if (e > 0) { g.globalAlpha = e * .93; g.fillStyle = '#0d1038'; g.fillRect(0, 0, W, H); say(c.title(to), 960, 455, 132, e, '#ffe08a'); say('Orchestra by OpenKapell', 960, 630, 58, e, '#fff7e6'); say(SITE[0], 960, 720, 54, e, '#cfd4ff'); say(SITE[1], 960, 796, 40, e * .7, '#cfd4ff'); }
      if (t < .4) { g.globalAlpha = 1 - t / .4; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } g.restore();
    } };
  }
  function painterGeneral(from, len, w, h) { // 일반 곡 무대 한 장 + 오른쪽 아래 은은한 openkapell.com 워터마크 (끝 카드 없음)
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { alpha: false });
    const st = SC().open(W, H), k = w / W, cleanLen = Math.max(1, Math.round(len * FPS) / FPS);
    return { cv, from, len: cleanLen, poster: Math.min(cleanLen * 0.25, 2), note: st.note || '', tailFade: 1.0, end: () => { cv.width = cv.height = 0; }, paint(t) {
      g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.imageSmoothingQuality = SOFT; g.save(); st.draw(g, from + t); g.restore();
      g.save(); g.setTransform(k, 0, 0, k, 0, 0);
      const fadeOut = cleanLen > 1 && t > cleanLen - 0.45 ? Math.min(1, (t - (cleanLen - 0.45)) / 0.45) : 0;
      const fadeIn = t < 0.35 ? 1 - t / 0.35 : 0;
      drawWatermark(g, 0.62 * (1 - Math.max(fadeIn, fadeOut)));
      if (fadeIn > 0) { g.globalAlpha = fadeIn; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
      else if (fadeOut > 0) { g.globalAlpha = fadeOut; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
      g.restore();
    } };
  }
  const soon = (p, ms) => { let k; return Promise.race([p, new Promise((_, no) => { k = setTimeout(() => no(new Error(tr('인코더가 답하지 않음', 'The encoder did not answer'))), ms); })]).finally(() => clearTimeout(k)); };
  async function modeOf(c) { // 사파리(WebKit)는 품질 우선(quality)으로 넣으면 그림이 나오지 않고 멈춘다. 몇 장을 넣어 보고 안 되면 실시간(realtime)으로 만든다
    const cv = document.createElement('canvas'); cv.width = c.width; cv.height = c.height; cv.getContext('2d').fillRect(0, 0, 8, 8); let n = 0, e = null;
    try { e = new VideoEncoder({ output: () => { n++; }, error: () => {} }); e.configure(c); for (let i = 0; i < 8; i++) { const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS) }); e.encode(f, { keyFrame: !i }); f.close(); } await soon(e.flush(), 1500); } catch (x) { n = 0; } finally { if (e && e.state !== 'closed') e.close(); cv.width = 0; }
    return n === 8 ? c : { ...c, latencyMode: 'realtime' };
  }
  async function build(specDef, to, q, genFrom, genLen, high, J, tell) {
    const ok = await able(high); if (!ok) throw Object.assign(new Error(tr('못 만드는 기기', 'Not supported on this device')), { cannot: true });
    if (specDef) { await S().letters(specDef, specDef.clip.look); if (J.stop) throw gone(); }
    const P = specDef ? painterSpecial(specDef, to, q, ok.width, ok.height) : painterGeneral(genFrom, genLen, ok.width, ok.height);
    const n = Math.round(P.len * FPS), step = 512, list = []; let enc = null, conf = null, color = null, bad = null, lock = null;
    try {
      try { lock = navigator.wakeLock && await navigator.wakeLock.request('screen'); } catch (e) { /* 화면이 꺼질 수 있다 */ }
      const a = await encodeSound(await sound(PKG.sound(J.file) || `/api/audio/${encodeURIComponent(J.file)}`, P.from, P.len, J.net.signal, P.tailFade)); if (J.stop) throw gone();
      enc = new VideoEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); list.push({ data: b, key: c.type === 'key', pts: Math.round(c.timestamp * FPS / 1e6) * step }); const x = m && m.decoderConfig; if (x && x.description) { conf = bytes(x.description); const s = x.colorSpace; color = s && [{ bt709: 1, bt470bg: 5, smpte170m: 6 }[s.primaries], { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }[s.transfer], { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 }[s.matrix]]; if (color && color.some((v) => v === undefined)) color = null; } }, error: (e) => { bad = e; } });
      enc.configure(await modeOf(ok)); let idle = 0;
      for (let i = 0; i < n; i++) {
        idle = 0; while (enc.encodeQueueSize > 6 && !J.stop && !bad) { if (++idle > 400) throw new Error(tr('인코더가 멈춤', 'The encoder stopped')); await new Promise((r) => { enc.addEventListener('dequeue', r, { once: true }); setTimeout(r, 50); }); }
        if (J.stop) throw gone(); if (bad) throw bad;
        P.paint(i / FPS); const f = new VideoFrame(P.cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS), alpha: 'discard' }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close(); tell(i + 1, n, P.cv, i === Math.round(P.poster * FPS)); await breath();
      }
      await soon(enc.flush(), 30000); if (J.stop) throw gone(); if (bad) throw bad; if (!conf || list.length !== n) throw new Error(`${tr(`그림 ${list.length}/${n}`, `Frame ${list.length}/${n}`)}`);
      return mp4({ video: true, w: ok.width, h: ok.height, scale: FPS * step, step, conf, color, list, len: n * step }, a);
    } finally { if (enc && enc.state !== 'closed') enc.close(); if (lock) lock.release().catch(() => {}); P.end(); }
  }

  // ----- 일반 곡 구간 계산 -----
  const genSpans = () => {
    const D = Math.max(1, Math.floor(totalSec));
    if (D <= 65) return [{ key: 'all', label: tr('전체 곡', 'Full piece'), len: totalSec }, ...(D >= 35 ? [{ key: '30', label: tr('30초', '30 sec'), len: 30 }] : [])];
    return [{ key: '30', label: tr('30초', '30 sec'), len: 30 }, { key: '60', label: tr('1분', '1 min'), len: 60 }, { key: 'all', label: tr('전체 곡', 'Full piece'), len: totalSec }];
  };
  const genLenNow = () => (spanKey === 'all' ? totalSec : Math.min(Number(spanKey) || 30, totalSec));
  const genMaxStart = () => Math.max(0, Math.floor(totalSec - genLenNow()));
  const genFromNow = () => (spanKey === 'all' ? 0 : Math.min(Math.max(0, Math.floor(startSec)), genMaxStart()));

  // ----- 화면 -----
  function place() { // 스페셜(def.clip)은 '받는 사람' 옆 금색, 일반 곡은 무대 왼쪽 위 차분한 단추. ask.js 가 자리를 잡을 때마다 부른다
    const b = $('clip-btn'), a = $('ask-btn'), d = specialClip(), any = !d && generalReady();
    b.hidden = (!d && !any) || (d && a.hidden);
    if (b.hidden || full.on) return;
    if (!b.firstChild) b.innerHTML = `${ICON}${tr('영상 받기', 'Get a video')}`;
    b.classList.toggle('plain', !d);
    const s = $('stream');
    if (d) {
      const x = a.offsetLeft + a.offsetWidth + 8, tight = x + b.offsetWidth > s.offsetLeft + s.offsetWidth - 54;
      b.style.left = `${tight ? a.offsetLeft : x}px`; b.style.top = `${a.offsetTop + (tight ? 46 : 0)}px`;
    } else {
      b.style.left = `${s.offsetLeft + 8}px`; b.style.top = `${s.offsetTop + 8}px`;
    }
  }
  const B = () => $('clip-box');
  const title = () => (def
    ? `${def.clip.name(who)}${part === def.clip.parts[0] ? '' : ` ${part.label}`}${fine ? '' : tr(' 저화질', ' low quality')}`
    : `${songTitle}${spanKey === 'all' ? '' : ` ${mmss(genFromNow()).replace(':', 'm')}s`}${fine ? '' : tr(' 저화질', ' low quality')}`);
  const id = () => (def
    ? `sp|${def.id}|${who}|${part.key}|${fine ? 'hd' : 'sd'}`
    : `gn|${SC().key()}|${spanKey}|${genFromNow()}|${fine ? 'hd' : 'sd'}`);
  const pic = '<div class="pv"><canvas width="960" height="540"></canvas><span class="ln"></span></div>';
  const act = (...L) => `<div class="act">${L.join('')}</div>`;
  const btn = (v, t, c = '') => `<button type="button" data-clip="${v}"${c && ` class="${c}"`}>${t}</button>`;
  const text = (sel, s) => { const e = B().querySelector(sel); if (e) e.textContent = s; };
  const show = (src) => { const c = B().querySelector('.pv canvas'); if (c && src.width) c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); };
  const shareable = (f) => { try { return matchMedia('(pointer:coarse)').matches && Boolean(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } };

  function previewGeneral() {
    if (!me.on || view !== 'ask' || def) return;
    try {
      const from = genFromNow(), len = genLenNow(), P = painterGeneral(from, len, 960, 540);
      stageNote = P.note; P.paint(Math.min(len * 0.25, 2)); show(P.cv); P.end();
    } catch (e) { console.error(tr('영상 미리보기', 'Video preview'), e); }
    mark();
  }
  function paint(v) { // 이름은 글자로만 넣는다(textContent)
    view = v; const b = B(); let first = '';
    if (v === 'ask' && def) {
      b.innerHTML = `<h3></h3>${pic}<div class="pk" role="group" aria-label="${tr('담을 부분', 'What to include')}">${def.clip.parts.map((q) => `<button type="button" data-clip="pick" data-part="${q.key}">${q.label}<i></i></button>`).join('')}</div><div class="pk ql" role="group" aria-label="${tr('화질', 'Quality')}">${btn('hd', `${tr('고화질', 'High')}<i></i>`)}${btn('sd', `${tr('저화질', 'Low')}<i></i>`)}</div><p class="sy"></p><p class="m">${tr('이 기기에서 만듭니다. 이름은 서버로 보내지 않습니다. 오른쪽 아래에 openkapell.com이 작게 들어가고 끝에 주소가 잠깐 나옵니다.', 'The video is made on this device. The name is not sent to a server. A small openkapell.com watermark appears in the bottom right, and the address shows briefly at the end.')}</p>${act(btn('close', tr('취소', 'Cancel')), btn('make', tr('영상 만들기', 'Make the video'), 'g'))}`;
      text('h3', `${tr(`${def.clip.name(who)} 영상`, `${def.clip.name(who)} video`)}`); mark(); first = 'make';
    }
    if (v === 'ask' && !def) {
      const spans = genSpans();
      b.innerHTML = `<h3></h3>${pic}<div class="pk" role="group" aria-label="${tr('담을 길이', 'Length')}">${spans.map((q) => `<button type="button" data-clip="span" data-span="${q.key}">${q.label}<i>${mmss(q.len)}</i></button>`).join('')}</div><div class="rg"><div class="rh"><span>${tr('시작 위치', 'Start time')}</span><b></b></div><input type="range" id="clip-from" min="0" max="0" step="1" value="0" aria-label="${tr('시작 위치', 'Start time')}"></div><div class="pk ql" role="group" aria-label="${tr('화질', 'Quality')}">${btn('hd', `${tr('고화질', 'High')}<i></i>`)}${btn('sd', `${tr('저화질', 'Low')}<i></i>`)}</div><p class="sy"></p><p class="m">${tr('이 기기에서 만듭니다. 오른쪽 아래에 openkapell.com이 작게 들어갑니다.', 'Made on this device. A small openkapell.com watermark appears in the bottom right.')}</p>${act(btn('close', tr('취소', 'Cancel')), btn('make', tr('영상 만들기', 'Make the video'), 'g'))}`;
      text('h3', `${tr(`${songTitle} 영상`, `${songTitle} video`)}`);
      const rng = b.querySelector('#clip-from');
      rng.addEventListener('input', () => { startSec = Number(rng.value); mark(); clearTimeout(pvTimer); pvTimer = setTimeout(previewGeneral, 80); });
      mark(); first = 'make';
    }
    if (v === 'make') { b.innerHTML = `<h3>${tr('영상을 만들고 있어요', 'Making your video')}</h3>${pic}<div class="pn"><span></span><b>0%</b></div><div class="bar" role="progressbar" aria-label="${tr('영상 만들기', 'Making the video')}" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="m">${tr('다 될 때까지 이 화면을 켜 두세요.', 'Please keep this screen on until it is done.')}</p>${act(btn('stop', tr('그만두기', 'Stop'), 'e'))}`; text('.pn span', `${tr(`${title()} 영상`, `${title()} video`)}`); first = 'stop'; }
    if (v === 'done') { const f = file(), s = shareable(f); b.innerHTML = `<h3>${tr('영상이 다 됐어요', 'Your video is ready')}</h3><button type="button" class="x" data-clip="close" aria-label="${tr('닫기', 'Close')}">${X}</button><div class="pv"><video controls playsinline preload="metadata"></video></div><p><span></span> <i></i></p>${s ? act(btn('save', tr('저장', 'Save'), 'e'), btn('send', tr('친구에게 보내기', 'Send to a friend'), 'g')) : act(btn('close', tr('닫기', 'Close')), btn('save', tr('내려받기', 'Download'), 'g'))}${act(btn('other', tr('다른 영상도 만들기', 'Make another video'), 'e'))}<p class="m">${s ? tr('친구에게 보내기를 누르면 공유 창이 열립니다.', '“Send to a friend” opens the share sheet.') : tr('메신저로 보낼 때 파일로 보내면 화질이 그대로입니다.', 'In a messenger, send it as a file to keep the quality.')}</p>`; text('p span', f.name); text('p i', `· ${size(f.size)}`); const e = b.querySelector('video'); const m = made.get(id()); if (m.poster) e.poster = m.poster; e.src = m.url; first = s ? 'send' : 'save'; }
    if (v === 'fail' || v === 'cannot') { b.innerHTML = v === 'fail' ? `<h3>${tr('영상을 만들지 못했어요', 'Could not make the video')}</h3><p>${tr('인터넷 연결을 확인하고 다시 해 보세요. 만드는 동안 다른 앱으로 가면 멈출 수 있습니다.', 'Check your connection and try again. It may stop if you switch to another app while it is being made.')}</p>${act(btn('close', tr('닫기', 'Close')), btn('make', tr('다시 하기', 'Try again'), 'g'))}` : `<h3>${tr('이 브라우저에서는 만들 수 없어요', 'This browser cannot make videos')}</h3><p>${tr('영상을 만드는 기능이 없는 브라우저입니다. 새 버전으로 올리거나 컴퓨터의 크롬에서 열어 주세요.', 'This browser has no video maker. Update it, or open the app in Chrome on a computer.')}</p>${act(btn('close', tr('닫기', 'Close'), 'e'))}`; first = v === 'fail' ? 'make' : 'close'; }
    const f = b.querySelector(`[data-clip=${first}]`); if (f) f.focus({ preventScroll: true });
  }
  const file = () => new File([made.get(id()).blob], `${title().replace(/[\\/:*?"<>|]/g, '')}.mp4`, { type: 'video/mp4' });
  function open() {
    if (me.on) return;
    const d = specialClip();
    if (d) {
      who = nameOf(d); if (!who) { window.Ask.open(open); return; }
      def = d; mode = 'special'; was = state.playing; if (was) audioEl.pause(); me.on = true;
      if (made.who !== who || made.def !== d) { drop(); part = null; }
      made.who = who; made.def = d;
      if (!part || !def.clip.parts.includes(part) || !made.has(id())) { part = def.clip.parts[0]; fine = true; }
      B().showModal(); if (made.has(id())) paint('done'); else ask();
      return;
    }
    if (!generalReady()) return;
    def = null; mode = 'general'; was = state.playing; if (was) audioEl.pause(); me.on = true;
    totalSec = Math.max(1, SC().duration()); songTitle = SC().title(); stageNote = '';
    const spans = genSpans(); spanKey = spans[0].key;
    const maxS = genMaxStart(); startSec = Math.min(Math.floor(SC().now()), maxS); fine = true;
    B().showModal(); if (made.has(id())) paint('done'); else ask();
  }
  function mark() {
    const b = B();
    if (def) {
      const on = { pick: (x) => x.dataset.part === part.key, hd: () => fine, sd: () => !fine }; b.querySelectorAll('.pk button').forEach((x) => x.setAttribute('aria-pressed', on[x.dataset.clip](x))); text('.sy', part.say); text('[data-clip=make]', made.has(id()) ? tr('만든 영상 보기', 'Watch the finished video') : tr('영상 만들기', 'Make a video'));
      const n = lens[part.key]; if (n) { text('.ln', mmss(n)); text('[data-clip=hd] i', `${tr(`최대 ${size((6e6 + 192e3) * n / 8)}`, `Up to ${size((6e6 + 192e3) * n / 8)}`)}`); text('[data-clip=sd] i', `${tr(`최대 ${size((3.5e6 + 192e3) * n / 8)}`, `Up to ${size((3.5e6 + 192e3) * n / 8)}`)}`); }
      return;
    }
    const on = { span: (x) => x.dataset.span === spanKey, hd: () => fine, sd: () => !fine };
    b.querySelectorAll('.pk button').forEach((x) => x.setAttribute('aria-pressed', on[x.dataset.clip](x)));
    const len = genLenNow(), from = genFromNow(), maxS = genMaxStart(), rg = b.querySelector('.rg'), rng = b.querySelector('#clip-from');
    if (rg && rng) {
      rg.hidden = spanKey === 'all' || maxS < 1;
      rng.max = String(maxS); rng.value = String(from);
      text('.rh b', `${mmss(from)} – ${mmss(Math.min(totalSec, from + len))}`);
    }
    text('.ln', mmss(len));
    text('[data-clip=hd] i', `${tr(`최대 ${size((6e6 + 192e3) * len / 8)}`, `Up to ${size((6e6 + 192e3) * len / 8)}`)}`);
    text('[data-clip=sd] i', `${tr(`최대 ${size((3.5e6 + 192e3) * len / 8)}`, `Up to ${size((3.5e6 + 192e3) * len / 8)}`)}`);
    const warn = len > 180 ? tr('긴 곡은 만드는 데 시간이 걸릴 수 있어요. 30초나 1분으로 자르면 빠릅니다.', 'Long pieces take longer to render. Try 30 sec or 1 min for a quicker video.') : '';
    const sy = b.querySelector('.sy');
    if (sy) { sy.textContent = [stageNote, warn].filter(Boolean).join(' '); sy.hidden = !sy.textContent; }
    text('[data-clip=make]', made.has(id()) ? tr('만든 영상 보기', 'Watch the finished video') : tr('영상 만들기', 'Make a video'));
  }
  const pick = (b) => { part = def.clip.parts.find((q) => q.key === b.dataset.part); mark(); };
  const span = (b) => { spanKey = b.dataset.span; startSec = Math.min(startSec, genMaxStart()); previewGeneral(); };
  const hd = () => { fine = true; mark(); }, sd = () => { fine = false; mark(); };
  const other = () => { if (def) part = def.clip.parts.find((q) => q !== part) || part; ask(); };
  let lens = {};
  function ask() {
    const d = def; paint('ask');
    able().then((ok) => { if (!me.on || view !== 'ask') return; if (!ok) paint('cannot'); else if (ok.width < W) { fine = false; B().querySelector('.ql').hidden = true; mark(); } });
    if (d) {
      S().letters(d, d.clip.look).then(() => { if (!me.on || view !== 'ask') return; d.clip.parts.forEach((q, i) => { const P = painterSpecial(d, who, q, 960, 540); if (!i) { P.paint(P.poster); show(P.cv); } lens[q.key] = P.len; text(`.pk [data-part=${q.key}] i`, mmss(P.len)); P.end(); }); mark(); }).catch((e) => { console.error(tr('영상 미리보기', 'Video preview'), e); });
    } else {
      previewGeneral();
    }
  }
  function drop() { made.forEach((m) => URL.revokeObjectURL(m.url)); made.clear(); }
  function halt() { clearTimeout(pvTimer); if (job) { job.stop = true; job.net.abort(); job = null; } }
  function close() { if (!me.on) return; halt(); const w = was; was = false; me.on = false; B().close(); B().innerHTML = ''; scene.key = ''; renderFrame(true); place(); $('clip-btn').focus({ preventScroll: true }); if (w && !state.playing && !held) togglePlay(); }
  async function make() {
    if (made.has(id())) { paint('done'); return; } halt();
    const J = job = { stop: false, net: new AbortController(), file: mainFile() }, specDef = def, to = who, q = part, gFrom = genFromNow(), gLen = genLenNow(), high = fine, key = id();
    paint('make'); let pct = -1, poster = '';
    try {
      const blob = await build(specDef, to, q, gFrom, gLen, high, J, (i, n, cv, best) => {
        if (J !== job) return;
        if (best) { const c = document.createElement('canvas'); c.width = 960; c.height = 540; c.getContext('2d').drawImage(cv, 0, 0, 960, 540); poster = c.toDataURL('image/jpeg', .85); }
        const p = Math.floor(i / n * 100);
        if (i % 6 === 1) { show(cv); text('.ln', `${mmss(i / FPS)} / ${mmss(n / FPS)}`); }
        if (p !== pct) { pct = p; text('.pn b', `${p}%`); const b = B().querySelector('.bar'); if (b) { b.setAttribute('aria-valuenow', p); b.firstChild.style.width = `${p}%`; } }
      });
      if (J !== job) return; job = null;
      for (const [k, m] of [...made].slice(0, Math.max(0, made.size - 1))) { URL.revokeObjectURL(m.url); made.delete(k); }
      made.set(key, { blob, poster, url: URL.createObjectURL(blob) }); paint('done');
    } catch (e) { if (J !== job) return; job = null; console.error(tr('영상 만들기', 'Make a video'), e); paint(e.cannot ? 'cannot' : 'fail'); }
  }
  function save() { const a = document.createElement('a'); a.href = made.get(id()).url; a.download = file().name; a.hidden = true; document.body.append(a); a.click(); a.remove(); }
  const send = () => navigator.share({ files: [file()] }).catch((e) => { if (e.name !== 'AbortError') { console.error(tr('공유', 'Share'), e); save(); } });
  document.addEventListener('click', (e) => {
    if (!me.on) return; const b = e.target.closest('#clip-box [data-clip]'); if (b) ({ close, make, save, send, pick, span, hd, sd, other, stop: close })[b.dataset.clip](b);
    else if (e.target === B() && view !== 'make') { const r = B().getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) close(); }
  });
  window.addEventListener('keydown', (e) => { if (!me.on) return; e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); if (view !== 'make') close(); } }, true);
  document.addEventListener('cancel', (e) => { if (e.target.id === 'clip-box') { e.preventDefault(); if (me.on && view !== 'make') close(); } }, true);
  document.addEventListener('play', (e) => { if (me.on && e.target === audioEl && !audioEl.paused) { was = true; audioEl.pause(); } }, true);
  return Object.assign(me, { open, close, place, able });
})();
