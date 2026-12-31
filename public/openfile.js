// 곡 파일 열기 (2026-12-27 마루): 소리, 표지, 해설이 다 든 한 파일(.orchestra)을 골라 바로 듣는다. 앱에 넣는 것은 '내 음악에 넣기'를 누를 때뿐이다
// 연 곡과 넣은 곡(서버의 kept.js 가 주는 목록)을 같은 꼴의 카드로 만들어 앱의 곡 목록(library.js), 해설, 곡 이야기에 더한다. 화면은 앱의 것을 그대로 쓴다
// 부르는 이름: pkg--<곡>--<공연>.mid. 소리는 앱의 규칙대로 synth- 를 붙인다. 넣기 전과 뒤의 이름이 같아 그사이 적은 메모가 이어진다. 이미 넣은 곡의 파일을 또 열면 again-- 으로 부른다
// 악기별 소리(추가 파일, .extra.orchestra)는 곡 파일과 함께 고르거나 뒤따라 고른다. 그러면 파일로 연 곡에서도 '이 악기만 크게'와 피아노 음색 고르기가 된다. 자리와 걷기는 앱에 원래 있는 곡에서만 된다
window.PKG = (() => {
/* ===== 여는 코드. tools/package/player.html 과 글자까지 같다(시험이 견준다). 고칠 때는 둘을 함께 고친다 ===== */
const MB = 1 << 20, LIMIT = { files: 2000, text: 8 * MB, sound: 256 * MB, total: 2048 * MB, ratio: 200, path: 240, deep: 12 };
const TYPE = { mp3: 'audio/mpeg', m4a: 'audio/mp4', webp: 'image/webp' };                       // 압축하지 않고 담는 것
const chars = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));
const HEAD = { json: (b) => /^\s*[[{]/.test(chars(b, 0, 64)), mid: (b) => chars(b, 0, 4) === 'MThd', mp3: (b) => chars(b, 0, 3) === 'ID3' || (b[0] === 255 && (b[1] & 224) === 224), m4a: (b) => chars(b, 4, 4) === 'ftyp', webp: (b) => chars(b, 0, 4) === 'RIFF' && chars(b, 8, 4) === 'WEBP' };
class Stop extends Error {}
const stop = (why) => { throw new Stop(why); }, need = (ok, why) => { if (!ok) stop(why); };
const hidden = (n) => n.startsWith('__MACOSX/') || /(^|\/)(\.DS_Store|\._[^/]*)$/.test(n);
const GHOST = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0d\ufeff\uffa0\ufff0-\ufffb\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]|(?:^|[^\u2190-\u2bff\ufe0f\u{1f000}-\u{1faff}])\u200d|[\ufe0e\ufe0f]{2}/u;   // 보이지 않는 글자. 사람 눈에는 안 보이고 AI 는 읽는 지시를 숨기거나 글의 차례를 뒤집는 데 쓰인다. 그림 글자를 잇는 것만 둔다. check.py 의 GHOST 와 같다
const ghost = (x) => (typeof x === 'string' ? GHOST.test(x) : !!x && typeof x === 'object' && (Array.isArray(x) ? x.some(ghost) : Object.entries(x).some(([k, v]) => GHOST.test(k) || ghost(v))));
const safe = (n) => typeof n === 'string' && n !== '' && !GHOST.test(n) && n.length <= LIMIT.path && !/[\\\x00-\x1f]|^[A-Za-z]:|^[a-z]+:\/\//.test(n) && n.split('/').every((s) => s !== '' && s !== '.' && s !== '..');
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (b) => hex(await crypto.subtle.digest('SHA-256', b));

/** ZIP 의 목록. 풀기 전에 이름, 크기, 압축률, 자리를 모두 본다 */
async function listing(file) {
  const view = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer()), cut = tr('파일이 깨졌거나 중간에 끊겼습니다', 'The file is damaged or incomplete');
  const base = Math.max(0, file.size - 65557), T = await view(base, file.size); let e = T.byteLength - 22;
  while (e >= 0 && !(T.getUint32(e, true) === 0x06054b50 && e + 22 + T.getUint16(e + 20, true) === T.byteLength)) e--;
  need(e >= 0, tr('곡 파일이 아니거나 중간에 끊겼습니다', 'This is not a piece file, or it is incomplete'));
  const count = T.getUint16(e + 10, true), size = T.getUint32(e + 12, true), start = T.getUint32(e + 16, true);
  need(count <= LIMIT.files, `${tr(`파일이 너무 많습니다: ${count}개(한도 ${LIMIT.files}개)`, `Too many files inside: ${count} (limit ${LIMIT.files})`)}`);
  need(!T.getUint16(e + 4, true) && T.getUint16(e + 8, true) === count && start + size === base + e, cut);
  const D = await view(start, start + size), raw = new Uint8Array(D.buffer), utf = new TextDecoder('utf-8', { fatal: true }), all = [], seen = new Set(); let i = 0, total = 0;
  for (let k = 0; k < count; k++) {
    need(i + 46 <= D.byteLength && D.getUint32(i, true) === 0x02014b50, cut);
    const u16 = (x) => D.getUint16(i + x, true), u32 = (x) => D.getUint32(i + x, true), label = raw.slice(i + 46, i + 46 + u16(28)); let name;
    try { name = utf.decode(label).normalize('NFC'); } catch { stop(tr('파일 이름을 읽지 못했습니다', 'Could not read a file name')); }
    all.push({ name, label, flags: u16(8), method: u16(10), packed: u32(20), size: u32(24), mode: u32(38) >>> 16 & 0xf000, at: u32(42) }); i += 46 + u16(28) + u16(30) + u16(32);
  }
  const L = all.filter((x) => !hidden(x.name) && !x.name.endsWith('/'));
  need(L.length && L[0].name === 'manifest.json', tr('곡 파일이 아닙니다: 맨 앞이 목차가 아님', 'Not a piece file: it does not begin with a table of contents'));
  for (const x of L) {
    const n = x.name, ext = x.ext = (/\.([a-z0-9]+)$/.exec(n) || [])[1], cap = TYPE[ext] ? LIMIT.sound : LIMIT.text;
    need(safe(n), `${tr(`잘못된 경로가 들어 있습니다: ${n.slice(0, 80)}`, `It contains an invalid path: ${n.slice(0, 80)}`)}`);
    need(x.mode === 0 || x.mode === 0x8000, `${tr(`심볼릭 링크나 특별한 파일은 열지 않습니다: ${n}`, `Symbolic links and special files are not opened: ${n}`)}`);
    need(Object.hasOwn(HEAD, ext || ''), `${tr(`허용하지 않는 종류의 파일이 들어 있습니다: ${n}`, `It contains a type of file that is not allowed: ${n}`)}`);
    need(!(x.flags & 1), `${tr(`암호가 걸린 파일은 열지 않습니다: ${n}`, `Encrypted files are not opened: ${n}`)}`);
    need(x.method === 0 || (x.method === 8 && !TYPE[ext]), `${tr(`모르는 압축 방법입니다: ${n}`, `Unknown compression method: ${n}`)}`);
    need(!seen.has(n.toLowerCase()), `${tr(`이름이 겹칩니다: ${n}`, `Duplicate name: ${n}`)}`); seen.add(n.toLowerCase());
    need(x.size <= cap, `${tr(`파일이 너무 큽니다: ${n}`, `The file is too large: ${n}`)}`); need(x.size <= LIMIT.ratio * Math.max(x.packed, 1), `${tr(`압축률이 지나칩니다(압축 폭탄): ${n}`, `Compressed far too much (zip bomb): ${n}`)}`); total += x.size;
  }
  need(total <= LIMIT.total, tr('다 풀면 너무 큽니다', 'Too large once unpacked'));
  let end = 0;
  for (const x of [...all].sort((a, b) => a.at - b.at)) { need(x.at >= end, `${tr(`파일 자리가 서로 겹칩니다: ${x.name}`, `Files overlap each other: ${x.name}`)}`); end = x.at + 30 + x.packed; }
  need(end <= start, cut);
  return { L, limit: start };
}

/** 파일 하나를 푼다. 풀리는 크기를 직접 세며 간다 */
async function peel(file, x, limit) {
  const bad = `${tr(`파일이 깨졌거나 중간에 끊겼습니다: ${x.name}`, `The file is damaged or incomplete: ${x.name}`)}`, h = new DataView(await file.slice(x.at, x.at + 30 + x.label.length).arrayBuffer());
  need(h.byteLength === 30 + x.label.length && h.getUint32(0, true) === 0x04034b50 && h.getUint16(8, true) === x.method && h.getUint16(26, true) === x.label.length && x.label.every((c, i) => h.getUint8(30 + i) === c), bad);
  const from = x.at + 30 + x.label.length + h.getUint16(28, true), body = file.slice(from, from + x.packed); let out;
  need(from + x.packed <= limit, bad);
  if (x.method === 0) out = new Uint8Array(await body.arrayBuffer());
  else {
    out = new Uint8Array(x.size); let n = 0; const r = body.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    try { for (;;) { const { done, value } = await r.read(); if (done) break; if (n + value.length > x.size) { r.cancel().catch(() => {}); stop(`${tr(`적힌 것보다 크게 풀립니다(압축 폭탄): ${x.name}`, `Unpacks larger than stated (zip bomb): ${x.name}`)}`); } out.set(value, n); n += value.length; } } catch (e) { throw e instanceof Stop ? e : new Stop(bad); }
    need(n === x.size, bad);
  }
  need(out.length === x.size, bad); need(HEAD[x.ext](out), `${tr(`확장자와 실제 내용이 다릅니다: ${x.name}`, `The extension does not match the content: ${x.name}`)}`);
  return out;
}

function json(bytes, name) {
  let text, deep = 0, quoted = false; try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { stop(`${tr(`글을 읽지 못했습니다: ${name}`, `Could not read the text: ${name}`)}`); }
  for (let i = 0; i < text.length; i++) {                                 // 풀기 전에 깊이부터 잰다
    const c = text[i]; if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; continue; }
    if (c === '"') quoted = true; else if (c === '[' || c === '{') need(++deep <= LIMIT.deep, `${tr(`글이 너무 깊게 겹쳐 있습니다: ${name}`, `The text is nested too deeply: ${name}`)}`); else if (c === ']' || c === '}') deep--;
  }
  let x; try { x = JSON.parse(text); } catch { stop(`${tr(`글을 읽지 못했습니다: ${name}`, `Could not read the text: ${name}`)}`); }
  need(!ghost(x), `${tr(`보이지 않는 글자가 숨어 있습니다: ${name}`, `It hides invisible characters: ${name}`)}`); return x;
}

/** 곡 파일 -> 화면에 쓸 것. 하나라도 어긋나면 Stop */
async function open(file) {
  need(window.DecompressionStream && crypto.subtle, tr('이 브라우저로는 열 수 없습니다. 크롬이나 사파리의 새 판을 써 주세요', 'This browser cannot open it. Please use a recent version of Chrome or Safari'));
  const { L, limit } = await listing(file), F = new Map(), J = {}, got = {};
  for (const x of L) { const b = await peel(file, x, limit); if (x.ext === 'json') J[x.name] = json(b, x.name); got[x.name] = { bytes: b.length, sha256: await sha(b) }; if (TYPE[x.ext]) F.set(x.name, new Blob([b], { type: TYPE[x.ext] })); else if (x.ext === 'mid') F.set(x.name, b); }
  const N = J['bundle.json']; need(N, tr('곡 파일이 아닙니다: 쪽지(bundle.json)가 없음', 'Not a piece file: bundle.json is missing')); delete got['bundle.json'];
  need(N.format === 'orchestra-bundle/0', tr('모르는 형식의 곡 파일입니다', 'Unknown piece file format')); need(N.kind !== 'extra', tr('악기별 소리만 든 추가 파일입니다. 짝이 되는 기본 파일을 열어 주세요', 'This extra file holds only instrument sounds. Open the matching piece file'));
  need(N.kind === 'base' && typeof N.personal === 'boolean' && N.files && typeof N.files === 'object' && /^[a-z0-9-]+$/.test(N.id), tr('쪽지의 칸이 빠졌거나 잘못됐습니다', 'A field in bundle.json is missing or wrong'));
  const names = Object.keys(got).sort();
  need(Object.keys(N.files).length === names.length && names.every((n) => N.files[n] && N.files[n].bytes === got[n].bytes && N.files[n].sha256 === got[n].sha256), tr('쪽지에 적힌 파일과 담긴 파일이 다릅니다', 'The files inside do not match the list in bundle.json'));
  need(N.content === await sha(new TextEncoder().encode(names.map((n) => `${got[n].sha256} ${n}\n`).join(''))), tr('쪽지의 내용 지문이 다릅니다', 'The fingerprint in bundle.json does not match'));
  const M = J['manifest.json']; need(M.format === 'orchestra-package/0' && M.id === N.id && Array.isArray(M.performances) && M.performances.length, tr('모르는 형식의 목차입니다', 'Unknown manifest format'));
  try { return read(M, N, J, F, file, names.length); } catch (e) { if (e instanceof Stop) throw e; console.warn(e); stop(tr('담긴 글이나 표의 모양이 규격과 다릅니다', 'A text or table inside does not follow the format')); }
}

/** 마디 글자 '5.4.94'(5마디, 4.94박) -> 초. check.py 의 seconds 와 같은 셈 */
function seconds(B, at) {
  need(B && /^\d+(\.\d+(\.\d+)?)?$/.test(at), `${tr(`마디를 시각으로 바꾸지 못했습니다: ${at}`, `Could not turn a bar into a time: ${at}`)}`);
  const [, bar, beat] = /^(\d+)\.?(.*)$/.exec(at), left = (x) => { const i = B.beats.findIndex((b) => b >= x); return i < 0 ? B.beats.length : i; };
  need(+bar >= 1 && +bar < B.bars_at.length, `${tr(`곡 밖의 마디입니다: ${at}`, `A bar outside the piece: ${at}`)}`);
  const x = left(B.bars_at[bar - 1]) + (beat ? +beat : 1) - 1, i = Math.min(Math.floor(x), B.beats.length - 2); return B.beats[i] + (B.beats[i + 1] - B.beats[i]) * (x - i);
}

function read(M, N, J, F, file, count) {
  const say = (x) => (x ? String((tr.en ? x.en ?? x.ko : x.ko ?? x.en) ?? '') : ''), words = (n) => (tr.en && J[`${n}.en.json`]) || J[`${n}.ko.json`], sound = (d, a) => { const n = `${d}/${a.file}`; need(safe(a.file) && F.has(n) && /\.(mp3|m4a)$/.test(n), `${tr(`목차에 있는 소리가 파일에 없습니다: ${n}`, `A sound in the manifest is missing from the file: ${n}`)}`); return F.get(n); };
  const used = new Set(['story', M.score && M.score.rights, M.cover && M.cover.rights, 'tables']);
  const P = M.performances.map((p) => {
    need(/^[a-z0-9-]+$/.test(p.id), tr('공연 이름이 잘못됐습니다', 'A performance has an invalid name')); const d = `performances/${p.id}`, B = J[`${d}/beats.json`], S = words(`${d}/story`), when = (e) => ('at' in e ? seconds(B, e.at) : Number(e.atSec));
    if (p.audio.small) sound(d, p.audio.small); used.add(p.audio.main.rights); if (p.score) used.add(p.score.rights);
    return { id: p.id, name: say(p.title), note: say(p.note), tag: say(p.tagline), blob: sound(d, p.audio.main), seconds: Number(p.seconds) || 0, when, story: (S ? S.entries : []).map((e, i) => ({ t: i ? when(e) : 0, title: String(e.title), body: String(e.body) })) };
  });
  const who = M.composer.id, wrong = Object.keys(N.files).filter((n) => n.startsWith('people/') && n !== `people/${who}.ko.json` && !(n === `people/${who}.en.json` && J[`people/${who}.ko.json`]) && !(n === `people/${who}.webp` && F.has(n) && (J[`people/${who}.ko.json`] || {}).face)); need(!wrong.length, `${tr(`이 곡의 작곡가 글이 아닙니다: ${wrong[0]}`, `This is not the text of this piece’s composer: ${wrong[0]}`)}`);
  const A = words('about'), Q = A && P.find((p) => p.id === (A.listen || {}).performance), cover = M.cover && F.get(M.cover.file); need(!M.cover || cover, tr('목차에 있는 표지가 파일에 없습니다', 'The cover in the manifest is missing from the file'));
  return { M, J, F, title: say(M.title), en: String((M.title || {}).en || ''), by: say(M.composer), cover, bg: M.cover && /^#[0-9a-f]{6}$/i.test(M.cover.bg) ? M.cover.bg : null, P, first: Math.max(0, P.findIndex((p) => p.id === M.appMain)), about: A,
    listen: Q ? A.listen.at.map((e) => ({ t: Q.when(e), title: String(e.say), body: '' })) : [], person: words(`people/${who}`), face: F.get(`people/${who}.webp`) || null,
    rights: [...used].filter((k) => k && M.rights[k]).map((k) => [k, M.rights[k]]), personal: N.personal, file: file.name, size: file.size, count };
}
/* ===== 여기까지 ===== */

  const SNAP = 'orchestra-snap-kept', BIG = 300 * MB, MORE = 1024 * MB; let kept = [], loose = null, busy = null, spare = null, ticket = 0, opening = 0, flight = null; // spare: 짝을 기다리는 추가 파일. ticket: 고른 차례. opening: 지금 여는 것의 차례. flight: 앞서 고른 것이 끝나는 때
  const own = new Map(), blobs = new Map(), drawn = new Map(); // own: 연 파일의 악보와 소리(이름 -> 바이트나 blob 주소). blobs: 그 소리의 알맹이. drawn: 표지가 없는 곡에 그려 준 표지
  const lay = (n, b) => { if (b instanceof Blob) { blobs.set(n, b); own.set(n, URL.createObjectURL(b)); } else own.set(n, b); };
  const str = (x) => (typeof x === 'string' ? x : ''), int = (x) => (Number.isInteger(x) ? x : ''), list = (x) => (Array.isArray(x) ? x.filter(Boolean) : []), ko = (x) => str((x || {}).ko) || str((x || {}).en), say = (x) => (tr.en && str((x || {}).en)) || ko(x), has = Object.hasOwn; // say: 화면의 언어로. 없으면 있는 쪽
  const links = (L) => list(L).filter((x) => /^https:\/\/[^\s<>"]+$/.test(x.u)).map((x) => ({ k: x.k === '악보' ? '악보' : '글', n: str(x.n), s: str(x.s), u: x.u })), steps = (L) => list(L).map(([y, t]) => [int(y), str(t)]);
  const isLoose = (f) => Boolean(loose && loose.names.has(f)), idOf = (c) => `${c.tag || 'pkg'}--${c.manifest.id}`;

  // ----- 카드를 앱의 목록에 더한다. 남이 준 파일의 글이므로 꼴을 다시 본다 -----
  function credit(M, p) { // 앱의 출처 글과 같은 꼴
    const R = M.rights || {}, a = R[p.audio.main.rights] || {}, s = R[(p.score || {}).rights || (M.score || {}).rights] || {}, line = (n, x) => { const t = [str(x.credit), str(x.license)].filter(Boolean).join(', '); return t ? `${n}: ${t}` : ''; };
    return { rights: [a, s].some((x) => x.status === 'private') ? 'private' : [a, s].every((x) => x.status === 'open') ? '' : 'unknown', credit: (tr.en && str((p.credit || {}).en)) || [[a, s].some((x) => x.status === 'private') ? tr('개인 감상용', 'For personal listening') : '', line(p.kind === 'real' ? tr('연주', 'Performance') : tr('소리', 'Sound'), a), line(tr('악보', 'Score'), s)].filter(Boolean).join(' · ') || tr('출처가 적혀 있지 않은 곡 파일', 'A piece file with no source given') };
  }
  function ground(bg) { // 표지 보기(jacket.js)의 바탕을 표지 색에 맞춘다
    if (!/^#[0-9a-f]{6}$/i.test(bg || '')) return null; const [r, g, b] = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 > 140 ? [bg, '#3d3a63', '#b8553a'] : [bg, '#f3e3c3', '#7fc0c9'];
  }
  function portrait(c, f) { // 작곡가 초상. 그림이 함께 온 파일만
    const src = c === loose ? c.face : c.face && `/covers/pkg--${c.manifest.id}--who.webp`, y = f && (Number.isInteger(f.y) || /^\d{4}s$/.test(f.y) ? f.y : null); return src && y && /^https:\/\/[^\s<>"]+$/.test(f.u) ? { face: { src, by: str(f.by), en: str(f.en), y, ca: f.ca ? 1 : 0, note: str(f.note), u: f.u } } : {};
  }
  function place(c) {
    const M = c.manifest, pid = idOf(c), by = /^[a-z0-9-]+$/.test(M.composer.id) ? M.composer.id : 'unknown', T = (tr.en && c.en) || {}, A = T.about || c.about, W = T.person || c.person, art = M.cover ? c.art || `/covers/pkg--${M.id}.webp` : '', files = [];
    if (!has(LIB.COMPOSERS, by)) { const n = say(M.composer) || tr('작곡가 모름', 'Unknown composer'); LIB.COMPOSERS[by] = [LIB.last(n), n, '', '', /^\d\d-\d\d$/.test((W || {}).birthday) ? W.birthday : '', str((M.composer || {}).en), ko(M.composer)]; }
    for (const p of [...M.performances].sort((a, b) => (b.id === M.appMain) - (a.id === M.appMain))) { // 앱의 대표 버전을 맨 앞에
      const f = `${pid}--${p.id}.mid`, s = `synth-${pid}--${p.id}.mp3`, d = c.data[p.id], E = list((T.essays || {})[p.id] || (c.essays || {})[p.id]), B = (c.bowing || {})[p.id], tones = list((c.tones || {})[p.id]); // tones: 피아노 음색
      files.push([f, say(p.title) || p.id, say(p.note), say(p.tagline) || (tones.length ? '' : tr('이 파일에 든 소리', 'The sound in this file'))]); LIB.MORE[f] = { real: p.kind === 'real', agent: p.kind === 'agent' && /^[a-z0-9-]{1,30}$/.test(p.by) ? p.by : '', name: say(p.title), model: str((p.made || {}).model).trim().slice(0, 60), effort: str((p.made || {}).effort), ...credit(M, p), ground: art ? ground(M.cover.bg) : null };
      state.scoresMeta.push({ name: f, size: d.size, hasSynth: true, synthFile: s, synthByPiano: tones.length ? { steinway: s, ...Object.fromEntries(tones.map((t) => [t, s.replace(/\.mp3$/, `--${t}.mp3`)])) } : {}, pkg: true }); state.data[f] = { ...d, cover: drawn.get(f) || '' };
      if (E.length) DEFAULT_ESSAYS[f] = E.map((x) => ({ time: Number(x.time) || 0, title: str(x.title), body: str(x.body) })); else delete DEFAULT_ESSAYS[f];
      if (Array.isArray(B) && window.BOWING) window.BOWING[f] = [str(B[0]), str(B[1])]; if (c.sound && c.sound[p.id] && window.Offline) window.Offline.learn(s, c.sound[p.id]);
    }
    const four = (x) => list((x || {}).path).filter((y) => ['봄', '여름', '가을', '겨울'].includes(y)), path = four(M.season), each = M.performances.map((p) => [`${pid}--${p.id}.mid`, four(p.season)]).filter(([, x]) => x.length), en = str((M.title || {}).en).split(': '), long = en.length > 2, file = files.find(([f]) => A && f === `${pid}--${(A.listen || {}).file}.mid`) || files[0];
    const eng = tr.en && (str((M.short || {}).en) || LIB.brief(str((M.title || {}).en)));
    LIB.PIECES.push({ id: pid, pkg: M.id, loose: c === loose, by, title: eng || ko(M.title) || M.id, short: eng || ko(M.short) || ko(M.title) || M.id, ...(eng ? { ko: ko(M.title) } : {}), themes: list(M.themes).map(str), en: str((M.title || {}).en), art, ...(path.length ? { season: { path, ...(each.length ? { versions: Object.fromEntries(each) } : {}) } } : {}), files });
    if (A) window.ABOUT.pieces[pid] = { year: int(A.year), lead: str(A.lead), what: str(A.what), behind: str(A.behind), orig: long ? en.slice(0, 2).join(': ') : en.join(': '), mov: long ? en.slice(2).join(': ') : '', path: steps(A.path), play: [], made: list(A.made).map((m) => ({ file: `${pid}--${str(m.file || m.performance)}.mid`, hello: str(m.hello), rows: list(m.rows).slice(0, 8).map((r) => (Array.isArray(r) ? r : [r.title, r.text]).slice(0, 2).map(str)) })).filter((m, i, all) => files.some(([f]) => f === m.file) && LIB.MORE[m.file].agent && LIB.MORE[m.file].model && all.findIndex((x) => x.file === m.file) === i), near: list(A.near).map(([id, y]) => [str(id), int(y)]), links: links(A.links), listen: { file: file[0], at: list((A.listen || {}).at).map(([t, say]) => [Number(t) || 0, str(say)]) } }; else delete window.ABOUT.pieces[pid];
    if (W && !has(window.ABOUT.people, by)) window.ABOUT.people[by] = { pkg: true, from: str(W.from), lead: str(W.lead), who: str(W.who), path: steps(W.path), next: list(W.next).map(([n, s]) => [str(n), str(s)]), links: links(W.links), ...portrait(c, W.face) };
  }
  function merge() { // 곡 목록이나 곡 정보를 새로 받을 때마다 부른다. 몇 번을 불러도 같다
    for (let i = LIB.PIECES.length - 1; i >= 0; i--) if (LIB.PIECES[i].pkg) LIB.PIECES.splice(i, 1); for (const k of Object.keys(window.ABOUT.people)) if (window.ABOUT.people[k].pkg) delete window.ABOUT.people[k]; state.scoresMeta = state.scoresMeta.filter((s) => !s.pkg);
    if (loose && !loose.tag && kept.some((c) => c.manifest.id === loose.manifest.id)) loose = null; // 넣었다(이 기기에서든 다른 기기에서든)
    for (const c of [...kept, loose].filter(Boolean)) try { place(c); } catch (e) { console.warn(tr('곡 파일을 목록에 더하지 못했습니다', 'Could not add the piece file to the list'), c.manifest && c.manifest.id, e); }
    paint();
  }
  let painting = false;
  async function paint() { // 표지가 없는 곡은 새로 올린 악보처럼 음표로 그려 준다
    if (painting) return; painting = true;
    try { for (const p of LIB.PIECES.filter((x) => x.pkg && !x.art)) { const f = p.files[0][0]; if (!drawn.has(f)) { drawn.set(f, ''); drawn.set(f, LIB.drawCover(f, await fetchParsed(f))); if (state.data[f]) state.data[f].cover = drawn.get(f); renderLibrary(); if (state.scoreName === f) renderHead(); } } } catch (e) { /* 연결되면 다음에 */ }
    painting = false; for (const [f, v] of drawn) if (!v) drawn.delete(f);
  }
  async function load() { // 서버에 넣어 둔 곡. 받지 못하면 이 기기의 사본을 쓴다
    try {
      const j = await getJson('/api/kept', { cache: 'no-cache' }, SNAP); kept = list(j.kept);
      try { localStorage.setItem(SNAP, JSON.stringify(kept)); } catch (_) { localStorage.removeItem(SNAP); }
    } catch (e) { if (!kept.length) try { kept = list(JSON.parse(localStorage.getItem(SNAP))); } catch (_) { /* 처음 */ } }
  }

  // ----- 열기 -----
  function card(R, file) { // 연 파일을 서버의 kept.json 과 같은 꼴로
    const { M, J, F, about: A, person: W } = R, c = { manifest: M, note: J['bundle.json'], file, art: R.cover ? URL.createObjectURL(R.cover) : '', face: R.face ? URL.createObjectURL(R.face) : '', essays: {}, data: {}, bowing: {}, bytes: new Map() }, L = (x) => list(x).map((y) => ({ k: y.kind === 'score' ? '악보' : '글', n: y.name, s: y.note, u: y.url }));
    if (kept.some((k) => k.manifest.id === M.id)) c.tag = 'again'; const pid = idOf(c); c.names = new Set();
    for (const p of R.P) {
      const f = `${pid}--${p.id}.mid`, raw = F.get(`performances/${p.id}/score.mid`), B = J[`performances/${p.id}/bowing.json`]; need(raw instanceof Uint8Array, tr('목차에 있는 악보가 파일에 없습니다', 'The score in the manifest is missing from the file')); let x; try { x = LIB.summarize(window.parseMidiBuffer(raw.slice().buffer)); } catch (e) { stop(tr('악보를 읽지 못했습니다', 'Could not read the score')); }
      c.names.add(f); c.bytes.set(f, raw); c.bytes.set(`synth-${pid}--${p.id}.mp3`, p.blob); c.data[p.id] = { size: raw.length, ...x, solo: [], added: '' };
      if (p.story.length) c.essays[p.id] = p.story.map((s) => ({ time: Math.round(s.t * 100) / 100, title: s.title, body: s.body })); if (B) c.bowing[p.id] = [B.app, B.strokes];
    }
    c.about = A ? { ...A, path: list(A.path).map((x) => [x.year, x.text]), near: list(A.near).map((x) => [x.id, x.year]), links: L(A.links), listen: { file: (A.listen || {}).performance, at: R.listen.map((x) => [x.t, x.title]) } } : null;
    c.person = W ? { ...W, path: list(W.path).map((x) => [x.year, x.text]), next: list(W.next).map((x) => [x.name, x.note]), links: L(W.links), face: W.face ? { by: ko(W.face.by), en: str((W.face.by || {}).en), y: W.face.year, ca: W.face.circa, note: W.face.note, u: W.face.source } : null } : null; return c;
  }
  // 추가 파일은 목록과 쪽지만 먼저 보고, 소리는 누를 때 그 하나만 읽어 지문을 견준다. 1GB 에 가까운 파일도 기기의 메모리에 올리지 않는다
  async function more(file) { // 추가 파일이면 그 쪽지, 아니면 null. 상한 파일의 까닭은 open() 이 말한다
    try { const { L, limit } = await listing(file), x = L.find((y) => y.name === 'bundle.json'), N = x && json(await peel(file, x, limit), x.name); return N && N.kind === 'extra' ? { file, L, limit, N } : null; } catch (e) { if (e instanceof Stop) return null; throw e; }
  }
  const fits = (c, n) => c.note && c.note.id === n.N.id && c.note.content === n.N.base;
  const part = (n, x) => async () => { // 소리 하나: 지문이 맞으면 파일의 그 자리를 가리키는 알맹이를 준다
    const b = await peel(n.file, x, n.limit); need(await sha(b) === n.N.files[x.name].sha256, `${tr(`파일이 깨졌거나 바뀌었습니다: ${x.name}`, `The file is damaged or was changed: ${x.name}`)}`); if (!TYPE[x.ext]) return b;
    const h = new DataView(await n.file.slice(x.at, x.at + 30).arrayBuffer()), at = x.at + 30 + x.label.length + h.getUint16(28, true); return n.file.slice(at, at + x.size, TYPE[x.ext]);
  };
  async function whole(n) { // 추가 파일의 쪽지를 견주고, 그 안의 온전한 목차를 준다
    const { L, N } = n, F = N.files, S = L.filter((x) => x.name !== 'bundle.json'), wrong = tr('쪽지에 적힌 파일과 담긴 파일이 다릅니다', 'The files inside do not match the list in bundle.json'); need(N.format === 'orchestra-bundle/0' && /^[a-z0-9-]+$/.test(N.id) && F && typeof F === 'object', tr('모르는 형식의 악기별 소리 파일입니다', 'Unknown format for an instrument sound file'));
    need(Object.keys(F).length === S.length && S.every((x) => has(F, x.name) && F[x.name].bytes === x.size && /^[0-9a-f]{64}$/.test(F[x.name].sha256)), wrong); need(N.content === await sha(new TextEncoder().encode(Object.keys(F).sort().map((k) => `${F[k].sha256} ${k}\n`).join(''))), tr('쪽지의 내용 지문이 다릅니다', 'The fingerprint in bundle.json does not match'));
    const M = json(await part(n, S.find((x) => x.name === 'manifest.json'))(), 'manifest.json'); need(M.format === 'orchestra-package/0' && M.id === N.id && Array.isArray(M.performances), tr('모르는 형식의 목차입니다', 'Unknown manifest format')); n.solo = M.performances.some((p) => (p.audio || {}).solo); return M;
  }
  async function join(c, n) { // 연 곡에 악기별 소리를 붙인다. 피아노 음색은 고르는 순간 바로 나야 하므로 지금 읽어 둔다
    const M = await whole(n), pid = idOf(c), parts = new Map(), solo = {}, tones = {}, now = [];
    for (const p of c.manifest.performances) {
      const A = (M.performances.find((q) => q.id === p.id) || {}).audio || {}, set = (k) => (A[k] && safe(A[k].dir) ? n.L.map((x) => [x, x.name.startsWith(`performances/${p.id}/${A[k].dir}/`) ? x.name.slice(`performances/${p.id}/${A[k].dir}/`.length) : '']).filter(([, s]) => /^[a-z0-9_-]+\.mp3$/.test(s)).map(([x, s]) => [s.slice(0, -4), part(n, x)]) : []);
      const S = set('solo'), T = set('piano'); solo[p.id] = S.map(([i]) => i); tones[p.id] = T.map(([i]) => i); for (const [i, f] of S) parts.set(`solo-${pid}--${p.id}--${i}.mp3`, f); for (const [i, f] of T) now.push([`synth-${pid}--${p.id}--${i}.mp3`, f]);
    }
    need(parts.size || now.length, tr('악기별 소리가 들어 있지 않습니다', 'There are no instrument sounds inside')); const got = []; for (const [name, f] of now) got.push([name, await f()]);
    return () => { for (const [name, b] of got) lay(name, b); for (const q of Object.keys(solo)) c.data[q].solo = solo[q]; Object.assign(c, { tones, parts, extra: n.file, solo: n.solo }); }; // 다 맞을 때만 한꺼번에 붙인다
  }
  function ready(name) { // 파일로 연 곡의 악기별 소리면 그 하나를 꺼내 놓고 되었는지 알린다. 아니면 null
    const c = loose; if (!c || !c.parts || !c.parts.has(name)) return null; if (own.has(name)) return Promise.resolve(true);
    return c.parts.get(name)().then((b) => { if (c !== loose) return false; if (!own.has(name)) lay(name, b); return true; }, (e) => { console.warn(e); return false; });
  }
  function bytes(name, a, b) { const r = blobs.has(name) ? Promise.resolve(true) : ready(name); return r && r.then((ok) => { if (!ok) throw new Error(tr('소리를 읽지 못했습니다', 'Could not read the sound')); return blobs.get(name).slice(a, b + 1).arrayBuffer(); }).then((x) => new Uint8Array(x)); } // 함께 듣기(marks.js)가 쓰는 조각
  async function sort(files) { // 고른 파일들을 곡 파일과 추가 파일로 나눈다
    let base = null, extra = null; need(files.length < 3, tr('곡 파일 하나와 그 곡의 악기별 소리 파일 하나까지 함께 열 수 있습니다', 'You can open one piece file, plus one instrument sound file for the same piece'));
    for (const f of files) { need(f.size <= MORE, `${tr(`파일이 너무 큽니다(한도 ${MORE / MB}MB)`, `The file is too large (limit ${MORE / MB} MB)`)}`); const n = await more(f); if (n) { need(!extra, tr('악기별 소리 파일은 하나만 고를 수 있습니다', 'You can choose only one instrument sound file')); extra = n; } else { if (base) for (const x of [base, f]) await listing(x).catch((e) => { e.file = x.name; throw e; }); need(!base, tr('곡 파일은 한 번에 하나만 열 수 있습니다', 'You can open only one piece file at a time')); need(f.size <= BIG, `${tr(`파일이 너무 큽니다(한도 ${BIG / MB}MB)`, `The file is too large (limit ${BIG / MB} MB)`)}`); base = f; } }
    return { base, extra };
  }
  function take(files) { const p = one(files, flight, ++ticket); flight = p.catch(() => {}); return p; }
  async function one(files, before, me) {
    files = files instanceof File ? [files] : [...files]; if (!files.length) return; closeSheet('sheet-menu'); const late = () => me < opening; // 그사이 다른 파일을 골랐다
    let c, add = null, used = null, slow = setTimeout(() => { if (!late()) toast(tr('곡 파일을 열고 있습니다.', 'Opening the piece file.'), 0); }, 400), name = files.map((f) => f.name).join(', ');
    try {
      const { base, extra } = await sort(files);
      if (!base) { // 악기별 소리만 골랐다. 지금 듣는 곡의 짝이면 붙이고, 아니면 곡 파일을 기다린다. 곡 파일을 아직 여는 중이면 그것부터 기다린다
        used = extra; const M = await whole(extra); spare = extra; await before; if (late()) return; opening = me; const on = loose; if (on && on.extra === extra.file) return; // 여는 중이던 곡이 이미 짝으로 붙였다
        if (on && fits(on, extra)) { need(!busy || busy.c !== on, tr('이 곡을 내 음악에 넣는 중이라 악기별 소리를 더할 수 없습니다', 'This piece is being added to your music, so instrument sounds cannot be added now')); const put = await join(on, extra), had = state.mode === 'recording' ? '' : orchestraFile(); if (late() || on !== loose) return; put(); spare = null; merge(); if (had && had !== orchestraFile()) connectAudio(state.playing, state.t); renderInst(); bar(); clearTimeout(slow); toast(on.solo ? tr('악기별 소리를 더했습니다. 무대에서 악기를 눌러 보세요.', 'Instrument sounds added. Press an instrument on the stage.') : tr('피아노 음색을 더했습니다. 곡 화면에서 고를 수 있습니다.', 'Piano sounds added. You can choose them on the piece screen.'), 4000); slow = 0; return; }
        miss(extra, M); return;
      }
      if (late()) return; opening = me;
      name = base.name; c = card(await open(base), base); const n = extra || (spare && fits(c, spare) ? spare : null);
      if (n) { name = n.file.name; need(c.note.id === n.N.id, `${tr(`${ko(c.manifest.short) || ko(c.manifest.title)}의 악기별 소리가 아닙니다. 같은 곡의 두 파일을 골라 주세요`, `These are not the instrument sounds of ${ko(c.manifest.short) || ko(c.manifest.title)}. Choose two files of the same piece`)}`); need(fits(c, n), tr('두 파일을 서로 다른 때에 내보내 짝이 맞지 않습니다. 두 파일을 다시 받아 주세요', 'The two files were exported at different times and do not match. Please get both files again')); used = n; add = await join(c, n); }
    } catch (e) { if (!(e instanceof Stop)) console.warn(e); if (used && used === spare) spare = null; if (!late()) { opening = me; refuse(e.file || name, e instanceof Stop ? e.message : tr('파일을 읽지 못했습니다', 'Could not read the file')); } return; } finally { if (slow) { clearTimeout(slow); if (!late()) $('toast').hidden = true; } }
    if (late()) return;
    const old = [...own.values()].filter((v) => typeof v === 'string'), art = loose && loose.art, was = loose && loose.face; own.clear(); blobs.clear(); for (const [n, b] of c.bytes) lay(n, b); c.bytes = null; if (add) add(); spare = null; loose = c; merge();
    const first = Boolean(window.Ready && window.Ready.clear('none')); if (first) { booting = false; window.Ready.done(); } // 곡이 하나도 없던 앱에 첫 곡이 들어왔다. 멈춰 둔 준비를 마저 한다(app.js 의 init)
    const f = LIB.PIECES.find((p) => p.loose).files[0][0], going = openScore(f, { play: true, at: 0 }); closeSheet('sheet-lib'); await going; if (first) { bootPlayer(); renderLibrary(); } [...old, art, was].filter(Boolean).forEach((u) => URL.revokeObjectURL(u));
  }

  // ----- 내 음악에 넣기: 고른 파일을 그대로 서버에 보낸다. 서버가 다시 검사하고 둔다 -----
  const send = (c, on) => new Promise((ok, no) => {
    const x = new XMLHttpRequest(), lost = () => no(new Error(tr('앱이 설치된 컴퓨터에 연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요.', 'Could not reach the computer where the app is installed. Please try again shortly.'))); x.open('POST', `/api/kept?name=${encodeURIComponent(c.file.name)}${c.extra ? `&base=${c.file.size}` : ''}`); x.setRequestHeader('Content-Type', 'application/octet-stream');
    x.upload.onprogress = (e) => { if (e.lengthComputable) on(Math.floor(e.loaded / e.total * 100)); }; x.onerror = x.onabort = lost;
    x.onload = () => { let j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* 아래에서 */ } if (j && j.ok) ok(j); else if (j && j.error) no(Object.assign(new Error(`${tr(`넣지 못했습니다. ${j.error}`, `Could not add it. ${tr.said(j.error)}`)}`), { had: x.status === 409 })); else lost(); }; x.send(c.extra ? new Blob([c.file, c.extra]) : c.file); // 두 파일이면 이어 붙여 한 번에
  });
  async function keep() {
    const c = loose; if (!c || busy || c.tag) return; busy = { c, pct: 0 }; bar();
    try { await send(c, (pct) => { if (pct !== busy.pct) { busy.pct = pct; bar(); } }); } catch (e) { busy = null; if (e.had) await loadScoreList().catch(() => {}); bar(); toast(e.message, 6000); return; }
    busy = null; await loadScoreList().catch(() => {}); if (!kept.some((k) => k.manifest.id === c.manifest.id)) { kept.push(c); merge(); } // 목록을 다시 받지 못했어도 이 화면에서는 넣은 곡이다
    toast(`${tr(`${ko(c.manifest.short) || ko(c.manifest.title)} · 내 음악에 넣었습니다.`, `${ko(c.manifest.short) || ko(c.manifest.title)} · Added to your music.`)}`, 2600); renderHead(); applyFlow(); if (state.parsed) renderFrame(true); renderLibrary(); renderNotes();
    if (c.names.has(state.scoreName)) { markSpot(); if (state.playing) { pl.seen = ''; trackStarted(); } } // 이제부터 최근에 들은 곡에도 남는다
  }

  // ----- 화면 -----
  const FILE = 'M12.500 2.500H6A1.500 1.500 0 0 0 4.500 4v14A1.500 1.500 0 0 0 6 19.500h10a1.500 1.500 0 0 0 1.500-1.500V7.500zM12.500 2.500v5h5M9.600 15.700V11l4-.9v4.600M9.600 15.700a1.300 1.300 0 1 1-2.600 0a1.300 1.300 0 1 1 2.600 0M13.600 14.700a1.300 1.300 0 1 1-2.600 0a1.300 1.300 0 1 1 2.600 0', NOTE = 'M8 16.500V5l9-2v11.500M8 16.500a2.100 2.100 0 1 1-4.200 0a2.100 2.100 0 1 1 4.200 0M17 14.500a2.100 2.100 0 1 1-4.200 0a2.100 2.100 0 1 1 4.200 0';
  function sheet() {
    $('sheet-menu').dataset.from = ''; menuSheet(`<div class="mt">${tr('음악 추가', 'Add music')}</div>
    <button class="mi" type="button" data-act="pkg-pick">${plIcon(FILE)}<span><span class="n">${tr('곡 파일 열기', 'Open a piece file')}</span><span class="s">${tr('소리, 표지, 해설이 다 든 파일(.orchestra). 악기별 소리도 함께 고를 수 있습니다', 'A file with the sound, cover and guide inside (.orchestra). You can choose its instrument sounds at the same time')}</span></span></button>
    ${window.Trial ? `<p class="off-note" style="margin:10px 0 0">${tr('파일로 연 곡은 앱을 닫으면 사라집니다. 내 음악에 넣어 두기와 MIDI 악보로 소리 만들기는 설치판에서 할 수 있습니다.', 'A piece opened from a file disappears when you close the app. Keeping it in your music and making sound from a MIDI score work in the installed edition.')}</p>` : `<button class="mi" type="button" data-act="add-midi">${plIcon(NOTE)}<span><span class="n">${tr('MIDI 악보 넣기', 'Add a MIDI score')}</span><span class="s">${tr('악보만 든 파일(.mid). 소리는 앱이 새로 만듭니다', 'A file with only the score (.mid). The app makes the sound')}</span></span></button>`}`, tr('음악 추가', 'Add music'));
  }
  const still = () => (state.playing || state.t > 1 ? tr('듣던 곡은 그대로 있습니다.', 'The piece you were playing is untouched.') : tr('앱에는 아무것도 바뀌지 않았습니다.', 'Nothing in the app has changed.'));
  function miss(n, M) { menuSheet(`<div class="mt" style="padding-bottom:6px">${tr('곡 파일이 먼저 있어야 합니다', 'A piece file is needed first')}</div><p class="pkg-why">${tr(`<b>${esc(n.file.name)}</b>${esc(ko(M.short) || ko(M.title) || M.id)}의 ${n.solo ? tr('악기별 소리', 'instrument sounds') : tr('피아노 음색', 'piano sounds')}만 든 파일입니다. 짝이 되는 곡 파일(${esc(M.id)}.orchestra)을 함께 골라 주세요.`, `<b>${esc(n.file.name)}</b>This file holds only ${n.solo ? tr('악기별 소리', 'instrument sounds') : tr('피아노 음색', 'piano sounds')} for ${esc(ko(M.short) || ko(M.title) || M.id)}. Choose the matching piece file (${esc(M.id)}.orchestra) together with it.`)}</p><p class="off-note" style="margin:10px 0 0">${still()}</p><div class="btns"><button class="btn" type="button" data-act="sheet-close">${tr('닫기', 'Close')}</button><button class="btn gold" type="button" data-act="pkg-pick">${tr('파일 고르기', 'Choose files')}</button></div>`, tr('곡 파일이 먼저 있어야 합니다', 'A piece file is needed first')); }
  function refuse(name, why) { menuSheet(`<div class="mt" style="padding-bottom:6px">${tr('곡 파일을 열지 못했습니다', 'Could not open the piece file')}</div><p class="pkg-why"><b>${esc(name)}</b>${esc(why)}</p><p class="off-note" style="margin:10px 0 0">${still()}</p><div class="btns"><button class="btn" type="button" data-act="sheet-close">${tr('닫기', 'Close')}</button><button class="btn gold" type="button" data-act="pkg-pick">${tr('다른 파일 고르기', 'Choose another file')}</button></div>`, tr('곡 파일을 열지 못했습니다', 'Could not open the piece file')); }
  const twin = (id) => LIB.PIECES.find((p) => !p.loose && (p.pkg === id || p.id === id) && p.files.some(([f]) => metaOf(f))); // 이미 내 음악에 있는 같은 곡
  function bar() { // 무대 위의 띠. 파일로 열어만 둔 곡을 들을 때만 보인다
    const b = $('pkg-bar'), on = isLoose(state.scoreName), was = b.hidden; b.hidden = !on; if (on) {
      const id = loose.manifest.id, t = twin(id), html = busy && busy.c === loose ? `${plIcon(FILE)}<span class="c">${busy.pct < 100 ? `${tr(`내 음악에 넣는 중 ${busy.pct}%`, `Adding to your music ${busy.pct}%`)}` : tr('넣은 파일을 확인하는 중', 'Checking the added files')}</span>`
        : t ? `${plIcon(FILE)}<span class="c">${tr('이미 내 음악에 있는 곡입니다', 'This piece is already in your music')}</span><button class="link" type="button" data-act="pkg-mine" data-v="${esc(t.id)}">${tr('내 음악에서 듣기', 'Listen in your music')}</button>`
          : `${plIcon(FILE)}<span class="c">${tr(`파일로 연 곡${loose.extra ? ` ${tr(`· ${loose.solo ? tr('악기별 소리', 'instrument sounds') : tr('피아노 음색', 'piano sounds')} 있음`, `· with ${loose.solo ? tr('악기별 소리', 'instrument sounds') : tr('피아노 음색', 'piano sounds')}`)}` : window.Trial ? tr(' · 앱을 닫으면 사라집니다', ' · disappears when you close the app') : `<i> ${tr('· 아직 내 음악에는 없습니다', '· not in your music yet')}</i>`}`, `Opened from a file${loose.extra ? ` ${tr(`· ${loose.solo ? tr('악기별 소리', 'instrument sounds') : tr('피아노 음색', 'piano sounds')} 있음`, `· with ${loose.solo ? tr('악기별 소리', 'instrument sounds') : tr('피아노 음색', 'piano sounds')}`)}` : window.Trial ? tr(' · 앱을 닫으면 사라집니다', ' · disappears when you close the app') : `<i> ${tr('· 아직 내 음악에는 없습니다', '· not in your music yet')}</i>`}`)}</span>${window.Trial ? '' : `<button class="link" type="button" data-act="pkg-keep">${tr('내 음악에 넣기', 'Add to my music')}</button>`}`; if (b._html !== html) b.innerHTML = b._html = html;
    } if (was !== b.hidden && state.parsed) requestAnimationFrame(() => { applyFlow(); renderFrame(true); }); // 띠만큼 무대의 자리가 바뀐다
  }
  function mine(id) { // 내 음악의 같은 곡으로 간다. 삭제해 둔 곡이면 되살린다
    const p = LIB.PIECES.find((x) => x.id === id); if (!p) return; const F = p.files.map(([f]) => f).filter(metaOf), gone = F.every(isGone); if (gone) { takeOut('gone', F); toast(`${tr(`${p.short} · 되살렸습니다.`, `${p.short} · Brought back.`)}`, 2400); }
    const f = F.find((x) => !isGone(x)) || F[0]; heardFrom(f); openScore(f, { play: true, at: 0 }).then(() => { if (state.scoreName === f && !audioEl.getAttribute('src')) makeSound(); }); renderLibrary();
  }
  // 넣기 전에는 남길 수 없는 것: 즐겨찾기, 목록, 기기 저장, 삭제, 실제 연주 더하기
  const LATER = new Set(['like', 'like-now', 'menu-like', 'pick-list', 'off-toggle', 'off-save', 'ask-remove', 'rec-add']);
  function wait(el) {
    const a = el.dataset.act; if (!loose || !LATER.has(a)) return false; const now = a === 'like-now' ? isLoose(state.scoreName) : a === 'rec-add' ? state.lib.piece === idOf(loose) : isLoose(String(el.dataset.v).split('|')[0]); if (!now) return false;
    closeSheet('sheet-menu'); toast(loose.tag || twin(loose.manifest.id) ? tr('이미 내 음악에 있는 곡입니다. 거기서 해 주세요.', 'This piece is already in your music. Please do it there.') : window.Trial ? tr('파일로 연 곡에서는 할 수 없습니다. 설치판에서 내 음악에 넣으면 할 수 있습니다.', 'This is not possible for a piece opened from a file. In the installed edition, add it to your music first.') : tr("먼저 '내 음악에 넣기'를 눌러 주세요.", 'Press “Add to my music” first.'), 3200); return true;
  }
  function alias(f) { for (const c of [loose, ...kept]) if (c) for (const p of c.manifest.performances) if (p.legacyId && `${idOf(c)}--${p.id}.mid` === f) return str(p.legacyId).replace(/\.midi?$/i, ''); return ''; } // 앱의 표(balance.json)가 부르는 이름
  return {
    load, merge, take, ready, bytes, alias, sheet, bar, wait, loose: isLoose, piece: (id) => (loose && id === idOf(loose) ? pieces(true).find((p) => p.id === id) : null),
    score: (f) => (own.has(f) ? own.get(f).slice().buffer : null), sound: (f) => own.get(f) || '',
    acts: { 'add-music': sheet, 'pkg-pick': () => { closeSheet('sheet-menu'); $('f-pkg').click(); }, 'pkg-mine': mine, 'pkg-keep': keep },
  };
})();
