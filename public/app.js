// 룸포니의 화면. 아이폰 · 아이패드 · PC 공용

const $ = (id) => document.getElementById(id);
const audioEl = $('main-audio'), sampleEl = $('sample-audio');
const CAT = window.INSTRUMENT_CATALOG, LIB = window.Library;
const FAMILY = [tr('독주', 'Solo'), tr('현악', 'Strings'), tr('목관', 'Woodwinds'), tr('금관', 'Brass'), tr('타악', 'Percussion')];

const state = {
  scoresMeta: [], pianoPresets: [], preset: 'steinway', data: {},
  scoreName: '', parsed: null, maxLen: 4, pitch: [36, 92],
  mode: 'orchestra', rec: null, sync: null, syncedNotes: null,
  t: 0, playing: false, wantSeek: null,
  sel: null, solo: null, streamStyle: 'note', tab: 'story', draft: '', form: false,
  store: { memos: {}, essays: {}, recordings: {} },
  layout: '', lib: { view: 'album', tab: 'album', big: false, inst: 'violin1', piece: null, adding: false, job: null }
};

// ===== 작은 도구 =====
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AB = window.About || { of: () => null, tabbed: () => false, title: (p) => `<h1>${esc(p.title)}</h1>`, copyOf: () => '', find: () => '', face: () => '', rest: () => [], others: () => '', head: (p) => esc(p.who), hero: (p) => esc(p.full), acts: {} }; // 곡 이야기(about.js). 저장해 둔 옛 첫 화면에서 열려 없을 수도 있다
const mm = (s) => { const x = Math.max(0, Math.floor(s || 0)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const icon = {
  x: '<svg viewBox="0 0 18 18"><path d="M4 4l10 10M14 4L4 14"/></svg>',
  play: '<svg viewBox="0 0 28 28"><path d="M9 5.5v17l14-8.5z"/></svg>',
  plus: '<svg viewBox="0 0 26 26"><path d="M13 5v16M5 13h16"/></svg>',
  back: '<svg viewBox="0 0 22 22"><path d="M13 5l-6 6 6 6"/></svg>',
  ear: '<svg viewBox="0 0 18 18"><path d="M3 7v4h3l4 3V4L6 7zM13 6.5a4 4 0 010 5"/></svg>'
};
let toastTimer = 0;
function toast(msg, ms = 3200) {
  if (window.Start && window.Start.on) { window.Start.after(() => toast(msg, ms)); return; } // 시작 화면을 나온 뒤에
  $('toast').textContent = msg; $('toast').hidden = false;
  const seg = $('seat-seg'), box = $('toast').style; box.bottom = ''; // 자리 단추 줄을 덮으면 그 위로 비킨다. 덮인 동안에는 자리를 고를 수 없다
  if (seg && seg.getClientRects().length) { const a = seg.getBoundingClientRect(), b = $('toast').getBoundingClientRect(); if (a.top < b.bottom + 8 && b.top < a.bottom + 8 && a.left < b.right && b.left < a.right) box.bottom = `${Math.round(window.innerHeight - a.top + 10)}px`; }
  clearTimeout(toastTimer); if (ms) toastTimer = setTimeout(() => { $('toast').hidden = true; }, ms);
}
function remember(patch) {
  if (patch.score && PKG.loose(patch.score)) return; // 파일로 연 곡은 앱을 다시 열면 없다. 앞에 듣던 곡을 그대로 기억한다
  try { localStorage.setItem('orchestra-last', JSON.stringify({ ...recall(), ...patch })); } catch (e) { /* 저장 못 해도 듣는 데는 지장 없음 */ }
}
const markSpot = () => remember({ score: state.scoreName, rec: state.rec ? state.rec.id : null, t: state.t }); // 어느 곡의 어디인지 함께 적는다
let booting = true;
async function getJson(url, opt, snap) { // 앱을 여는 동안 연결이 느리면, 저장해 둔 사본이 있을 때는 4초만 기다린다
  const stop = new AbortController(), timer = booting && localStorage.getItem(snap) ? setTimeout(() => stop.abort(), 4000) : 0;
  try { const res = await fetch(url, { ...opt, signal: stop.signal }); if (!res.ok) throw new Error(res.status); return await res.json(); } finally { clearTimeout(timer); }
}
function recall() { try { return JSON.parse(localStorage.getItem('orchestra-last')) || {}; } catch (e) { return {}; } }

function photo(id, cls = '') {
  const p = CAT[id] && CAT[id].photo, m = p && window.INSTRUMENT_PHOTOS[p];
  if (!m) return CAT[id] && CAT[id].family === '국악기' && window.Ear ? `<span class="ph cover ${cls}"><img src="${window.Ear.pic(id)}" alt="${tr(`${esc(CAT[id].name)} 그림`, `Drawing of ${esc(CAT[id].name)}`)}" /></span>` : '';
  return `<span class="ph ${m.fit === 'cover' ? 'cover' : ''} ${cls}"><img src="/instruments/${p}.jpg" alt="${tr(`${esc(CAT[id].name)} 사진`, `Photo of ${esc(CAT[id].name)}`)}" loading="lazy" /></span>`;
}

// ===== 저장: 서버의 최신본을 다시 읽고 → 바뀐 항목만 고쳐 → 그 칸만 보낸다 =====
// (이 창이 들고 있던 목록 전체를 보내면, 맥과 폰에서 함께 쓸 때 한쪽 기록이 사라진다)
let storeQueue = Promise.resolve();
const unsaved = [];

function keepDay(store) { // 메모를 하루 한 벌, 이레치를 이 기기에도 둔다. 서버의 디스크가 고장 나도 남는다
  const K = 'orchestra-store-days', day = new Date().toLocaleDateString('sv-SE'), n = (s) => Object.values(s.memos || {}).reduce((a, l) => a + l.length, 0) + Object.keys(s.essays || {}).length;
  let L = []; try { L = JSON.parse(localStorage.getItem(K)) || []; } catch (e) { /* 처음 */ }
  if (!n(store)) return; const old = L.find((x) => x.day === day); if (old) old.store = store; else L.push({ day, store });
  try { localStorage.setItem(K, JSON.stringify(L.slice(-7))); } catch (e) { try { localStorage.setItem(K, JSON.stringify(L.slice(-2))); } catch (_) { /* 자리가 없다 */ } }
}
async function loadStore() {
  try {
    const json = await getJson('/api/store', { cache: 'no-store' }, 'orchestra-snap-store');
    if (json.ok && json.store) {
      state.store = json.store; if (window.Here) window.Here.learn();
      try { localStorage.setItem('orchestra-snap-store', JSON.stringify(json.store)); keepDay(json.store); } catch (_) {}
    }
  } catch (e) {
    try { const snap = JSON.parse(localStorage.getItem('orchestra-snap-store')); if (snap && booting) state.store = snap; } catch (_) {}
    if (booting) setTimeout(refreshOnReturn, 12000); // 사본으로 열었으면 조금 뒤에 다시 맞춘다
    console.warn('store load failed', e);
  }
}
// 기본 해설은 그 곡을 열 때 온다(texts.js). 오기 전에 고치면 기본 해설 없이 저장될 수 있으므로, 처음 고칠 때는 먼저 받는다
const LATE = tr('해설을 아직 받지 못했습니다. 연결을 확인하고 다시 해 주세요.', 'The listening guide has not arrived yet. Check your connection and try again.');
const textsFor = async (field, key) => { if (field !== 'essays' || !window.Texts || window.Texts.ready(key)) return; await window.Texts.file(key); if (!window.Texts.ready(key)) throw new Error(tr('기본 해설을 받지 못했습니다', 'Could not load the original guide')); };
function mutateStore(field, key, mutate) {
  const local = state.store[field];
  if (field === 'essays' && !local[key] && window.Texts && !window.Texts.ready(key)) { toast(LATE, 5000); return Promise.resolve(); }
  local[key] = mutate([...(local[key] || (field === 'essays' ? defaultEssays(key) : []))]);
  unsaved.push({ field, key, mutate });
  storeQueue = storeQueue.then(flushChanges).catch((e) => {
    console.warn('store save failed', e);
    toast(window.Trial ? tr('이 브라우저가 기록을 남기지 못하게 막고 있습니다. 창을 닫으면 사라집니다.', 'This browser is blocking saved records. They will be gone when you close the window.') : tr('저장하지 못해 이 창에만 남아 있습니다. 창을 닫지 말고 연결을 확인해 주세요. 돌아오면 다시 저장합니다.', 'Could not save, so this is kept only in this window. Keep it open and check your connection. It will be saved when you are back online.'), 9000);
  });
  return storeQueue;
}
// 읽고 고쳐 적는 동안 다른 창이 끼어들면 먼저 적은 것이 사라진다. 같은 브라우저의 창끼리는 차례를 지킨다. 앞의 창이 8초 넘게 붙들고 있으면(잠든 창) 기다리지 않는다
async function inTurn(work) {
  if (!navigator.locks) return work(); const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000); let on = false;
  try { return await navigator.locks.request('orchestra-store', { signal: stop.signal }, () => { on = true; clearTimeout(timer); return work(); }); } catch (e) { if (on || !stop.signal.aborted) throw e; return work(); }
}
async function flushChanges() {
  while (unsaved.length) await inTurn(flushOne);
}
async function flushOne() {
  if (unsaved.length) {
    const { field, key, mutate } = unsaved[0];
    const json = await (await fetch('/api/store', { cache: 'no-store', headers: { 'x-fresh': '1' } })).json(); // 고칠 때는 반드시 서버의 것을 읽는다(저장해 둔 사본 위에 고치면 다른 기기의 기록이 사라진다)
    if (!json.ok) throw new Error(tr.said(json.error) || tr('저장소를 읽지 못했습니다.', 'Could not read the storage.'));
    const saved = (json.store[field] || {})[key]; if (!saved) await textsFor(field, key);
    // 해설을 처음 고칠 때는 서버에 아직 없으므로 기본 해설에서 출발한다
    const next = mutate([...(saved || (field === 'essays' ? defaultEssays(key) : []))]);
    const body = JSON.stringify({ scoreKey: key, [field]: next }), fat = new Blob([body]).size > 2 * 1024 * 1024; // 서버는 2MB 까지 받는다
    const post = fat ? null : await fetch('/api/store', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }), never = fat || post.status === 400; // 다시 보내도 받지 않을 것. 붙들고 있으면 뒤의 기록까지 저장되지 않는다
    if (!never && !post.ok) throw new Error(`${tr(`저장 실패 (${post.status})`, `Could not save (${post.status})`)}`);
    unsaved.shift(); if (never) toast(fat ? tr('이 곡의 기록이 너무 커서 방금 것은 저장하지 못했습니다. 다른 기록은 그대로 저장됩니다.', 'This piece has too many records, so the last one was not saved. Your other records are safe.') : tr('기록 하나는 모양이 맞지 않아 저장하지 못했습니다. 다른 기록은 그대로 저장됩니다.', 'One record had the wrong shape and was not saved. Your other records are safe.'), 7000);
    else json.store[field] = { ...(json.store[field] || {}), [key]: next };
    for (const c of unsaved) { // 아직 못 보낸 변경은 화면에 계속 보이게 덧씌운다
      const cur = (json.store[c.field] || {})[c.key] || (c.field === 'essays' ? defaultEssays(c.key) : []);
      json.store[c.field] = { ...(json.store[c.field] || {}), [c.key]: c.mutate([...cur]) };
    }
    state.store = json.store;
    applyStore();
  }
}
async function refreshOnReturn() { // 다른 기기에서 적은 내용을 이 창으로 돌아올 때 반영
  if (document.visibilityState !== 'visible' || !state.scoreName) return;
  await storeQueue;
  try { await flushChanges(); } catch (e) { return; }
  await loadStore();
  applyStore();
}
function applyStore() {
  if (!state.scoreName) return;
  renderNotes(); renderNow(true); drawMap(); if (['piece', 'lists', 'plist', 'padd', 'pgone', 'album', 'comp', 'time'].includes(state.lib.view)) renderLibrary(); renderPlayer(); if (window.Marks) window.Marks.refresh();
}
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const withItem = (list, item, front) => (list.some((x) => x.id === item.id) ? list : front ? [item, ...list] : [...list, item]);
const same = (a, b) => ((a.id || b.id) ? a.id === b.id : a.time === b.time && a.title === b.title && a.text === b.text && a.body === b.body);
function withoutItem(list, item) { const i = list.findIndex((x) => same(x, item)); return i < 0 ? list : [...list.slice(0, i), ...list.slice(i + 1)]; }
function defaultEssays(key) {
  return (DEFAULT_ESSAYS[key] || [{ time: 0, title: tr('첫 장면 · 음악의 문이 열릴 때', 'Opening · When the music begins'), body: tr('이 곡을 들으며 떠오르는 첫 인상을 적어 보세요. 듣다가 멈춘 자리마다 해설을 하나씩 더할 수 있습니다.', 'Write down your first impression of this piece. You can add a comment at any moment you stop.') }]).map((x) => ({ ...x }));
}
function essays() { // 빈 목록([])은 "직접 다 지움"이므로 기본 해설로 되살리지 않는다
  return [...(state.store.essays[state.scoreName] || (window.Texts && !window.Texts.ready(state.scoreName) ? [] : defaultEssays(state.scoreName)))].sort((a, b) => a.time - b.time);
}
const memos = () => state.store.memos[state.scoreName] || [];
// 곡 전체 감상: 앨범(곡)마다 하나. 버전이 달라도 함께 쓴다. memos['#review'] = [{ id: 앨범 id, text, at }]
const REV_KEY = '#review';
const reviewOf = (id) => (state.store.memos[REV_KEY] || []).find((x) => x.id === id);
const setReview = (id, text) => mutateStore('memos', REV_KEY, (l) => { const rest = l.filter((x) => x.id !== id); return text ? [{ id, text, at: Date.now() }, ...rest] : rest; });
const recordings = (f) => state.store.recordings[f] || [];

// ===== 곡 목록 =====
function pieces(all) { // all: 삭제해서 감춘 곡과 파일로 열어만 둔 곡(openfile.js)까지
  const shown = state.scoresMeta.filter((s) => all || !(isGone(s.name) || PKG.loose(s.name))), have = new Set(shown.map((s) => s.name)), used = new Set();
  const list = LIB.PIECES.map((p) => ({ ...p, files: p.files.filter(([f]) => have.has(f)) })).filter((p) => p.files.length);
  list.forEach((p) => p.files.forEach(([f]) => used.add(f)));
  LIB.PIECES.forEach((p) => p.files.forEach(([f]) => used.add(f)));
  shown.forEach((s) => { if (!used.has(s.name)) list.push(LIB.guess(s.name)); });
  return list.map((p) => {
    const d = state.data[p.files[0][0]], c = LIB.COMPOSERS[p.by], act = d ? d.act : {}, seen = { ...act }; // seen: 다른 버전에만 있는 밴드 악기까지. 악기로 곡을 찾을 때 쓴다
    p.files.slice(1).forEach(([f]) => Object.entries((state.data[f] || {}).act || {}).forEach(([k, v]) => { if (!seen[k] && CAT[k] && CAT[k].family === '밴드 악기') seen[k] = v; }));
    return { ...p, who: c ? c[0] : tr('작곡가 모름', 'Unknown composer'), full: c ? c[1] : tr('새로 추가한 악보', 'New score'), years: c && c[2] ? [c[2], c[3]] : null, dur: d ? d.dur : 0, act, seen, img: p.cover ? `/covers/${p.cover}.webp` : p.art || (d && d.cover) || '' };
  });
}
const pieceOf = (file) => pieces(PKG.loose(file)).find((p) => p.files.some(([f]) => f === file));

async function loadScoreList() {
  try {
    const [json] = await Promise.all([getJson('/api/scores', { cache: 'no-store' }, 'orchestra-snap-scores'), PKG.load()]);
    state.scoresMeta = json.scores || []; state.pianoPresets = json.pianoPresets || [];
    try { localStorage.setItem('orchestra-snap-scores', JSON.stringify({ scores: state.scoresMeta, pianoPresets: state.pianoPresets })); } catch (_) {}
    PKG.merge(); // 내 음악에 넣은 곡 파일을 목록에 더한다(openfile.js)
  } catch (e) {
    try {
      const snap = JSON.parse(localStorage.getItem('orchestra-snap-scores'));
      if (snap && Array.isArray(snap.scores)) {
        state.scoresMeta = snap.scores; state.pianoPresets = snap.pianoPresets || []; PKG.merge();
        toast(e.name === 'AbortError' ? tr('연결이 느려 저장해 둔 목록을 먼저 보여 드립니다.', 'The connection is slow, so your saved list is shown first.') : tr('오프라인 모드 · 기기에 저장한 곡을 들을 수 있습니다.', 'Offline · You can play the pieces saved on this device.'), 4000);
        return;
      }
    } catch (_) {}
    throw e;
  }
}
async function loadLibraryData() {
  try {
    state.data = await getJson('/library-data.json?v=20261222c', { cache: 'no-cache' }, 'orchestra-snap-data');
    try { localStorage.setItem('orchestra-snap-data', JSON.stringify(state.data)); } catch (_) {}
  } catch (e) {
    try { state.data = JSON.parse(localStorage.getItem('orchestra-snap-data')) || {}; } catch (_) { state.data = {}; }
  }
  PKG.merge();
  if (navigator.onLine !== false) fillMissing();
}
async function fetchParsed(file) {
  const own = PKG.score(file); if (own) return window.parseMidiBuffer(own);
  const res = await fetch(`/api/scores/${encodeURIComponent(file)}`);
  if (!res.ok) throw new Error(tr('악보를 불러오지 못했습니다.', 'Could not load the score.'));
  return window.parseMidiBuffer(await res.arrayBuffer());
}
async function fillMissing() { // 새로 올렸거나 바뀐 악보는 이 자리에서 길이·악기·표지를 계산한다
  for (const s of state.scoresMeta) {
    const d = state.data[s.name];
    if (d && d.size === s.size) continue;
    try {
      const p = await fetchParsed(s.name), known = LIB.PIECES.some((x) => x.cover && x.files.some(([f]) => f === s.name));
      state.data[s.name] = { size: s.size, ...LIB.summarize(p), solo: [], cover: known ? '' : LIB.drawCover(s.name, p) };
      renderLibrary(); if (s.name === state.scoreName) renderHead();
    } catch (e) { console.warn(s.name, e); }
  }
}

// ===== 곡 열기 =====
let loadToken = 0;
// opt: { recId, play, at }
async function openScore(file, opt = {}) {
  const token = ++loadToken, changed = file !== state.scoreName;
  if (!opt.play) audioEl.pause();
  state.scoreName = file; state.rec = null; state.sync = null; state.syncedNotes = null; state.mode = 'orchestra'; state.solo = null; soloWant = null; if (window.Seats) window.Seats.left(); // 자리 고르기는 그 연주에서만
  if (changed) { state.parsed = null; state.sel = null; }
  state.t = opt.at || 0;
  const rec = opt.recId && recordings(file).find((r) => r.id === opt.recId);
  if (rec) { state.mode = 'recording'; state.rec = rec; }
  connectAudio(opt.play, state.t); // 누른 순간에 바로 소리를 이어야 아이폰이 재생을 막지 않는다
  renderHead(); renderLibrary();
  const words = window.Texts ? window.Texts.file(file) : null, stage = window.Specials ? window.Specials.want(file) : null; // 이 곡의 해설, 이야기, 스페셜 무대
  try {
    const soon = Promise.race([Promise.all([words, stage]), new Promise((r) => { setTimeout(r, 800); })]); // 악보와 함께 오면 한 번에 그린다. 늦으면 기다리지 않는다
    const [parsed, sync] = await Promise.all([changed || !state.parsed ? fetchParsed(file) : state.parsed, rec ? fetch(`/api/audio/${encodeURIComponent(rec.syncFile)}`).then((r) => r.json()) : null, soon]);
    if (token !== loadToken) return;
    state.parsed = parsed; afterParse(); checkSpecial();
    if (rec) {
      state.sync = sync.points || [];
      // 연주 녹음의 시간축으로 음표를 미리 옮겨 두면 일정한 속도로 흐른다
      state.syncedNotes = state.sync.length > 1 ? parsed.notes.map((n) => { const s = midiToAudio(n.start); return { ...n, start: s, end: Math.max(s + 0.05, midiToAudio(n.end)) }; }) : null;
      if (opt.at) seek(opt.at);
    }
    applyFlow(); renderInst(); renderNotes(); renderFrame(true); renderHead(); mediaInfo(); // applyFlow: 버전 단추 줄이 생기거나 사라지면 전체 화면 단추 자리도 다시 잡는다
    remember({ score: file, rec: rec ? rec.id : null, t: state.t });
    const p = pieceOf(file); if (p && p.files.length > 1 && !p.loose) setTimeout(() => { if (token === loadToken) window.Versions.warm(file, p.files.map(([f]) => f)); }, 1200); // 다른 버전과 시간을 미리 맞춰 둔다
  } catch (e) { if (token === loadToken) toast(e.message); }
}
function afterParse() {
  let len = 0, lo = 127, hi = 0;
  for (const n of state.parsed.notes) { len = Math.max(len, n.end - n.start); lo = Math.min(lo, n.note); hi = Math.max(hi, n.note); }
  state.maxLen = Math.min(30, len);
  const mid = (lo + hi) / 2, half = Math.max(14, Math.min(34, (hi - lo) / 2)); state.pitch = [mid - half, mid + half];
  $('map').setAttribute('aria-valuemax', Math.round(state.parsed.durationSec));
}
const metaOf = (f) => state.scoresMeta.find((s) => s.name === f);
function orchestraFile() {
  const m = metaOf(state.scoreName); if (!m) return null;
  if (state.solo) return `solo-${state.scoreName.replace(/\.midi?$/i, '')}--${state.solo}.mp3`;
  if (state.seat && window.Seats) return window.Seats.file(state.scoreName, state.seat); // 고른 자리의 소리(seats.js)
  const by = m.synthByPiano || {};
  return by[state.preset] || by.steinway || m.synthFile || null;
}
// 소리가 오는 길. 기기에 받아 둔 곡이면 언제나 저장본을 튼다. 전에는 인터넷으로 틀기 시작한 곡이면 다 받은 뒤에도 앱을 닫을 때까지 인터넷을 탔다(2026-12-24)
const link = { url: '', kind: '', blob: '', stall: 0, tested: '', bad: '', live: '' }; // live: 인터넷으로 바로 틀기로 한 주소. kind: net 인터넷 · local 저장본 · blob 저장본을 서비스 워커 없이 바로 · file 방금 연 곡 파일(openfile.js)
const near = (url) => Boolean(window.Offline && window.Offline.src(url) !== url), kept = (url) => Boolean(window.Offline && window.Offline.has(url));
function attach(url, kind = near(url) ? 'local' : 'net', body = null) {
  if (link.blob) URL.revokeObjectURL(link.blob); link.blob = body ? URL.createObjectURL(body) : '';
  link.url = url; link.kind = kind; link.stall = performance.now(); jump.raw = true; state.wantSeek = null; audioEl.loop = false; if (kind === 'net') audioEl.preload = 'none'; // 듣지 않은 곡은 여는 것만으로 받지 않는다
  document.body.classList.toggle('small-sound', Boolean(window.Offline && window.Offline.isSmall(url)));
  audioEl.src = link.blob || (kind === 'local' ? window.Offline.src(url) : link.bad === url ? `${url}?r=${Date.now().toString(36)}` : url); // 한 번 굳었던 주소는 뒤에 표시를 붙여 새 요청으로 만든다. 같은 주소면 브라우저가 굳은 요청이 끝나기를 20초쯤 기다린다
  if (kind !== 'net') audioEl.preload = 'auto'; // 주소를 바꾼 뒤에 켠다. 먼저 켜면 브라우저가 앞의 주소를 받기 시작한다
}
function aheadOf(t) { const b = audioEl.buffered; for (let i = 0; i < b.length; i++) if (b.start(i) <= t + 0.5 && b.end(i) > t) return b.end(i) - t; return 0; }
function streamHungry() { // 인터넷으로 듣는 중인데 앞에 받아 둔 것이 적으면, 뒤에서 하는 다른 받기를 미룬다(offline.js)
  if (link.kind !== 'net' || audioEl.paused || !audioEl.getAttribute('src')) return false;
  const t = audioEl.currentTime || 0, a = aheadOf(t); return a < 25 && t + a < (audioEl.duration || 1e9) - 1 && performance.now() - link.stall < 40000;
}
function connectAudio(play, at) {
  const file = state.mode === 'recording' ? state.rec.audioFile : orchestraFile(); release();
  if (!file) { link.url = ''; audioEl.removeAttribute('src'); audioEl.load(); state.playing = false; renderPlay(); return false; }
  const full = PKG.sound(file) || `/api/audio/${encodeURIComponent(file)}`, url = window.Offline ? window.Offline.pick(full) : full; if (link.live !== url) link.live = ''; // pick: 작은 소리를 고른 폰이면 작은 것(offline.js)
  if (link.url !== url || !audioEl.getAttribute('src') || audioEl.error || (link.kind === 'net' && near(url))) { attach(url, url.startsWith('blob:') ? 'file' : undefined); jump.tries = 0; hush(false); }
  seekAudio(at || 0);
  if (play) startAudio();
  return true;
}
function startAudio() {
  if (firstTime()) { first(); return; }
  if (link.kind === 'net' && window.Offline && window.Offline.isSmall(link.url)) { const url = link.url; window.Offline.trust(url).then((u) => { if (u !== url && link.url === url && !held) connectAudio(!audioEl.paused, state.t); }); } // 작은 소리가 옛 음원의 것이면 원래 소리로 바꾼다
  if (state.wantSeek !== null) hush(true); // 자리를 옮길 때까지 곡 첫머리가 새어 나오지 않게
  const p = audioEl.play();
  if (p) p.catch((e) => { if (e.name === 'NotAllowedError') toast(tr('준비됐습니다. 재생을 눌러 주세요.', 'Ready. Press play.')); });
}
function seekAudio(midiSec) {
  const target = state.sync ? midiToAudio(midiSec) : midiSec;
  if (held) return; // 다 받으면 화면의 자리(state.t)에서 잇는다
  if (state.mode === 'recording' && !state.sync) { state.wantSeek = null; return; }
  if (link.kind === 'net' && near(link.url) && !aheadOf(target)) { const on = !audioEl.paused; attach(link.url); jump.tries = 0; state.wantSeek = target > 0.05 ? target : null; if (on) startAudio(); return; } // 그사이 다 받았다. 저장본으로 옮긴다
  if (audioEl.readyState < 3 && (jump.raw || audioEl.seeking)) { state.wantSeek = jump.raw && target <= 0.05 ? null : target; return; } // 준비되면 land()가 옮긴다
  state.wantSeek = null; audioEl.currentTime = target;
}
// 아이폰은 새로 연 소리가 준비되기 전에(loadedmetadata) 자리를 옮기면 고장 난다. 소리는 곡 처음부터 나오는데 시각은 옮긴 자리에 굳고,
// 다시 옮기지도 못한다(WebKit 261512, 2026-12-23 화면 녹화로 확인: 화면 6:05, 소리 0:03).
// 그래서 갈 자리를 적어만 두었다가 소리가 준비되면(canplay) 옮긴다. 그래도 굳으면 소리를 새로 이어 붙인다.
const jump = { raw: true, hush: false, tries: 0, at: 0 };
// 음소거(muted)로 숨기지 않는다. iOS 27.3 사파리는 소리를 끈 채 트는 곡을 바로 끝난 것으로 쳐서, 이어 듣기가 다음 곡으로 넘어갔다(2026-12-28, 이력 140절).
// 아이폰은 볼륨을 바꾸지 못하게 하므로 거기서는 아무 일도 하지 않는다. 자리는 첫 소리가 나기 전에 land()가 옮긴다. 잠들기 타이머가 줄이던 볼륨은 그 크기로 되돌린다
function hush(on) { if (jump.hush === on) return; jump.hush = on; if (on) { jump.vol = audioEl.volume; audioEl.volume = 0; } else if (audioEl.volume === 0) audioEl.volume = jump.vol || 1; }
function land() { // 소리가 준비됐다. 적어 둔 자리로 간다
  if (getting() || audioEl.readyState < 3) return; jump.raw = false; const w = state.wantSeek; state.wantSeek = null;
  if (w !== null && Math.abs((audioEl.currentTime || 0) - w) > 0.05) audioEl.currentTime = w; else settled();
}
function settled() { if (!getting() && state.wantSeek === null && !audioEl.seeking) hush(false); }
// 소리가 끊기거나 굳으면 같은 자리에서 다시 잇는다. 무슨 일이 있어도 곡 처음으로 가지 않는다(2026-12-24)
// 저장본이 있으면 그것으로 → 인터넷이면 한 번 새로 잇고 → 그래도 안 되면 멈춰서 곡을 다 받은 뒤 듣던 자리에서 잇는다
function relink(to, fell = false) { // fell: 끝나지 않은 곡이 끝났다고 해서 잇는다. 브라우저가 이미 멈춰 두었다
  jump.tries++; jump.at = link.stall = performance.now();
  if (link.kind === 'file') { if (jump.tries < 4) { attach(link.url, 'file'); state.wantSeek = to > 0.05 ? to : null; startAudio(); } else rest(tr('소리가 이어지지 않아 멈췄습니다. 재생을 누르면 듣던 자리에서 이어집니다.', 'The sound stopped. Press play to go on from the same spot.')); return; }
  if (link.kind === 'net') link.bad = link.url;
  if (link.kind !== 'net' || (kept(link.url) && !near(link.url))) { if (jump.tries < 4) direct(to, fell); else rest(tr('소리가 이어지지 않아 멈췄습니다. 재생을 누르면 듣던 자리에서 이어집니다.', 'The sound stopped. Press play to go on from the same spot.')); return; }
  if (!kept(link.url) && jump.tries > 1) {
    if (state.solo) { toast(tr('이 악기 소리가 끊겨 전체 연주로 이어 갑니다.', 'This instrument’s sound was cut off, so the full performance continues.'), 4000); swapSolo(null, state.t, true); } else if (state.seat) { toast(tr('이 자리의 소리가 끊겨 원래 소리로 이어 갑니다.', 'The sound for this seat was cut off, so the original sound continues.'), 4000); window.Seats.pick(''); } else hold();
    return;
  }
  if (!kept(link.url)) healed(tr('자리', 'Seat'), tr('연결이 느려 다시 잇고 있습니다.', 'The connection is slow. Reconnecting.'));
  attach(link.url); state.wantSeek = to > 0.05 ? to : null; startAudio();
}
async function direct(to, fell) { // 저장본을 서비스 워커를 거치지 않고 바로 튼다
  const url = link.url, bad = link.kind === 'blob' && audioEl.error && audioEl.error.code > 2; let body = null;
  try { body = await window.Offline.blob(url); } catch (e) { /* 아래에서 인터넷으로 */ }
  if (link.url !== url || held || (audioEl.paused && !audioEl.error && !(fell && audioEl.ended))) return;
  if (!body || bad) { await window.Offline.drop(url); body = null; } // 저장본이 없어졌거나 상했다
  attach(url, body ? 'blob' : 'net', body); state.wantSeek = to > 0.05 ? to : null; startAudio();
}
function rest(say) { audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load(); link.url = link.kind = ''; hush(false); jump.tries = 0; state.wantSeek = null; toast(say, 6000); }
let held = null; // 연결이 느려 곡을 먼저 받는 중
// 처음 듣는 곡은 다 받아 저장본으로 튼다(2026-12-24: 셀룰러). 전에는 들으면서 한 번, 보관하느라 한 번 더 받아 데이터를 두 배로 썼다.
// 오래 걸리겠으면 그만두고 인터넷으로 바로 튼다. 그때는 보관하지 않으므로 역시 한 번만 받는다(offline.js 의 autoCacheTrack)
const WAIT = 7000, getting = () => Boolean(held && held.first);
const firstTime = () => { const o = window.Offline; if (window.Trial) return Boolean(o && !held && link.kind === 'net' && link.url); return Boolean(o && o.supported && !held && link.kind === 'net' && link.live !== link.url && !state.solo && !state.seat && !document.hidden && navigator.onLine !== false && !kept(link.url)); };
let silence = '';
function first() {
  const key = curKey(), url = link.url, me = { stop: new AbortController(), first: true, t: performance.now(), got: -1, at: 0 }; held = me; hush(false);
  // 아이폰은 누른 순간에 튼 소리만 이어서 틀게 해 준다. 받는 동안 소리 없는 소리를 돌려 둔다
  if (!silence) { const b = new Uint8Array(44 + 8000).fill(128), v = new DataView(b.buffer); [...'RIFF'].forEach((c, i) => { b[i] = c.charCodeAt(0); }); v.setUint32(4, 36 + 8000, true); [...'WAVEfmt '].forEach((c, i) => { b[8 + i] = c.charCodeAt(0); }); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); [...'data'].forEach((c, i) => { b[36 + i] = c.charCodeAt(0); }); v.setUint32(40, 8000, true); silence = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
  audioEl.loop = true; audioEl.src = silence; const p = audioEl.play(); if (p) p.catch(() => {}); $('b-play').classList.add('wait'); clearTimeout(toastTimer);
  const stream = () => { if (held !== me || window.Trial) return; const t = state.t; release(); link.live = url; connectAudio(true, t); steady(); };
  const play = async () => { if (held !== me) return; const t = state.t, body = near(url) ? null : await window.Offline.blob(url).catch(() => null); if (held !== me) return; release(); if (body) { attach(url, 'blob', body); jump.tries = 0; seekAudio(t); startAudio(); } else connectAudio(true, t); steady(); };
  const last = async () => { // 체험판: 기기에 담지 못했으면(저장 공간이 막힌 창) 받은 것을 바로 튼다
    const body = await window.Trial.blob(url).catch(() => null); if (held !== me) return; const t = state.t; release();
    if (body) { attach(url, 'blob', body); jump.tries = 0; seekAudio(t); startAudio(); steady(); } else toast(tr('소리를 받지 못했습니다. 연결을 확인하고 재생을 다시 눌러 주세요.', 'Could not load the sound. Check your connection and press play again.'), 6000);
  };
  setTimeout(() => { if (held === me && me.got <= me.at) stream(); }, 3000); setTimeout(stream, WAIT + 2000); // 하나도 오지 않거나, 어림보다 늦다
  window.Offline.fetchNow(key, { signal: me.stop.signal, tries: 2, onPct: (pct, got, total) => {
    if (held !== me) return; const now = performance.now(); if (me.got < 0) { me.at = me.got = got; me.t0 = now; return; } me.got = got;
    if (now - me.t > 900) toast(`${tr(`처음 듣는 곡을 받고 있습니다. ${pct}%`, `Loading this piece for the first time. ${pct}%`)}`, 0);
    if (now - me.t0 > 1200 && got > me.at && now - me.t + (total - got) * (now - me.t0) / (got - me.at) > WAIT) stream();
  } }).then(play, window.Trial ? last : stream);
}
// 크롬은 소리 없는 소리가 막 시작된 순간에 곡으로 바꾸면, 아무도 멈추지 않았는데 곡을 곧바로 멈출 때가 있다(2026-12-28: 첫 방문 396번에 1번. 끝남도 오류도 없다).
// 바꾸고 1초 안에 앱이나 사람이 부르지 않은 멈춤이 오면 한 번만 다시 튼다
let unsteady = null;
function steady() {
  if (unsteady) unsteady(); const url = link.url; let asked = false;
  const again = () => { if (!audioEl.paused) return; unsteady(); if (!asked && link.url === url && !held && !audioEl.ended && !audioEl.error && !document.hidden) startAudio(); };
  const end = setTimeout(() => unsteady(), 1000);
  unsteady = () => { clearTimeout(end); audioEl.removeEventListener('pause', again); delete audioEl.pause; unsteady = null; };
  audioEl.pause = () => { asked = true; HTMLMediaElement.prototype.pause.call(audioEl); }; audioEl.addEventListener('pause', again);
}
function hold() {
  if (!window.Offline || !window.Offline.supported) { rest(tr('연결이 느려 멈췄습니다. 재생을 누르면 듣던 자리에서 이어집니다.', 'Paused because the connection is slow. Press play to go on from the same spot.')); return; }
  const key = curKey(), url = link.url, me = { stop: new AbortController(), t: 0, got: 0 }; rest(tr('연결이 느려 곡을 먼저 받고 있습니다. 듣던 자리에서 이어집니다.', 'The connection is slow, so the piece is loading first. It will go on from the same spot.'));
  held = me; clearTimeout(toastTimer); $('b-play').classList.add('wait');
  const go = (say) => { if (held !== me) return; release(); connectAudio(true, state.t); toast(say, 2600); };
  window.Offline.fetchNow(key, { signal: me.stop.signal, tries: Infinity,
    onWait: (pct) => { if (held === me) toast(`${tr(`인터넷이 끊겨 기다리고 있습니다.${pct ? ` ${tr(`${pct}%까지 받았습니다.`, `${pct}% loaded.`)}` : ''} 연결되면 듣던 자리에서 이어집니다.`, `Waiting for the internet.${pct ? ` ${tr(`${pct}%까지 받았습니다.`, `${pct}% loaded.`)}` : ''} It will go on from the same spot when you are back online.`)}`, 0); me.t = 0; },
    onPct: (pct, got, total) => {
      if (held !== me) return; toast(`${tr(`연결이 느려 곡을 먼저 받고 있습니다. ${pct}% · 듣던 자리에서 이어집니다.`, `The connection is slow, so the piece is loading first. ${pct}% · It will go on from the same spot.`)}`, 0);
      const now = performance.now(), len = state.parsed ? state.parsed.durationSec : 0; if (!me.t) { me.t = now; me.got = got; return; }
      const sec = (now - me.t) / 1000, rate = (got - me.got) / Math.max(0.1, sec); if (!window.Trial && link.tested !== url && len && sec > 4 && rate > 1.6 * total / len && (total - got) / rate > 12) { link.tested = link.live = url; go(tr('연결이 나아져 듣던 자리에서 이어집니다.', 'The connection is better. Going on from the same spot.')); window.Offline.autoCacheTrack(key, true); } // 들으면서 받아도 될 만큼 빨라졌고, 다 받으려면 아직 멀었다
    } }).then(() => go(tr('다 받았습니다. 듣던 자리에서 이어집니다.', 'Loaded. Going on from the same spot.')), () => { if (held === me) { release(); toast(tr('소리를 불러오지 못했습니다. 재생을 누르면 듣던 자리에서 다시 이어 봅니다.', 'Could not load the sound. Press play to try again from the same spot.'), 6000); } });
}
function release() { if (!held) return; const h = held; held = null; h.stop.abort(); if (h.first) { audioEl.pause(); audioEl.loop = false; audioEl.removeAttribute('src'); link.url = link.kind = ''; state.playing = false; } $('b-play').classList.remove('wait'); $('toast').hidden = true; }

// 연주 녹음 시각 ↔ 악보 시각
function interp(pts, x, a, b) {
  if (!pts || pts.length < 2) return x;
  if (x <= pts[0][a]) return pts[0][b];
  if (x >= pts[pts.length - 1][a]) return pts[pts.length - 1][b];
  let lo = 0, hi = pts.length - 1;
  while (lo + 1 < hi) { const m = (lo + hi) >> 1; if (pts[m][a] <= x) lo = m; else hi = m; }
  const p = pts[lo], q = pts[hi];
  return p[b] + (q[a] > p[a] ? (x - p[a]) / (q[a] - p[a]) : 0) * (q[b] - p[b]);
}
const audioToMidi = (s) => interp(state.sync, s, 0, 1), midiToAudio = (s) => interp(state.sync, s, 1, 0);

// ===== 재생 =====
async function togglePlay() {
  if (!state.scoreName) return;
  if (held) { release(); renderPlay(); toast(tr('멈췄습니다. 재생을 누르면 듣던 자리에서 이어집니다.', 'Paused. Press play to go on from the same spot.'), 2600); return; }
  if (state.playing) { audioEl.pause(); return; }
  if ((!audioEl.getAttribute('src') || audioEl.error || (link.kind === 'net' && near(link.url))) && !connectAudio(false, state.t)) { await makeSound(); return; }
  if (state.parsed && state.t >= state.parsed.durationSec - 0.4) seek(0);
  jump.tries = 0; startAudio();
}
let making = false;
async function makeSound(preset = 'steinway') { // 처음 듣는 악보는 소리를 만들어야 한다
  if (making) return; if (window.Trial) { toast(tr('이 곡의 소리를 불러오지 못했습니다.', 'Could not load the sound of this piece.')); return; }
  making = true; $('b-play').classList.add('wait');
  const file = state.scoreName;
  toast(tr('이 곡의 소리를 만들고 있습니다. 10~30초쯤 걸립니다.', 'Making the sound for this piece. This takes about 10 to 30 seconds.'), 0);
  try {
    const json = await (await fetch('/api/render-orchestra', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scoreName: file, pianoPreset: preset }) })).json();
    if (!json.ok) throw new Error(tr.said(json.error) || tr('소리를 만들지 못했습니다.', 'Could not make the sound.'));
    await pollJob(json.jobId);
    await loadScoreList();
    if (file === state.scoreName && state.mode === 'orchestra') { state.preset = preset; connectAudio(true, state.t); }
    toast(tr('소리가 준비됐습니다.', 'The sound is ready.'));
  } catch (e) { toast(`${tr(`소리를 만들지 못했습니다. ${e.message}`, `Could not make the sound. ${e.message}`)}`, 6000); }
  making = false; $('b-play').classList.remove('wait'); renderLibrary();
}
function pollJob(id, onUpdate) {
  return new Promise((resolve, reject) => {
    const timer = setInterval(async () => {
      try {
        const json = await (await fetch(`/api/jobs/${encodeURIComponent(id)}`)).json();
        if (!json.ok) throw new Error(tr.said(json.error) || tr('작업 오류', 'Job failed'));
        if (onUpdate) onUpdate(json.job);
        if (json.job.status === 'done') { clearInterval(timer); resolve(json.job); }
        if (json.job.status === 'error') throw new Error(tr.said(json.job.message));
      } catch (e) { clearInterval(timer); reject(e); }
    }, 1000);
  });
}
function seek(t) {
  if (!state.parsed) return;
  state.t = clamp(t, 0, state.parsed.durationSec);
  seekAudio(state.t); renderFrame(true); markSpot();
}
function goPassage(t) { seek(t); if (!state.playing && audioEl.getAttribute('src')) startAudio(); }
function step(dir) {
  const L = essays(); if (!L.length) { seek(state.t + dir * 15); return; }
  const k = passageIndex(L);
  if (dir > 0) seek(k < L.length - 1 ? L[k + 1].time : state.t);
  else seek(k >= 0 && state.t - L[k].time > 3 ? L[k].time : L[Math.max(0, k - 1)].time);
}
function passageIndex(L) { let k = -1; L.forEach((p, i) => { if (state.t >= p.time - 0.05) k = i; }); return k; }

let lastSave = 0;
// 화면 시계. 아이폰 홈 화면 앱은 뒤로 갔다가 돌아오면 그리기 반복이나 재생 신호가 끊긴 채 남을 수 있다.
// 그래서 (1) 재생 여부는 소리에게 직접 묻고 (2) 그리다 오류가 나도 반복은 잇고 (3) 1초쯤 멈추면 스스로 다시 움직인다.
const beat = { id: 0, at: 0, drew: -1e9, ct: -1, ctAt: 0, bad: 0, badAt: 0, told: -1e9 };
function healed(code, say) { // 되살린 까닭을 짧게 알린다. 같은 일이 되풀이되면 원인을 찾을 실마리가 된다
  const now = performance.now(); if (now - beat.told < 20000) return; beat.told = now; toast(say || `${tr(`멈춘 화면을 다시 움직였습니다. (${code})`, `The screen had stopped and is moving again. (${code})`)}`, 3500);
  try { const L = JSON.parse(localStorage.getItem('orchestra-heal') || '[]'); L.push([new Date().toISOString(), code]); localStorage.setItem('orchestra-heal', JSON.stringify(L.slice(-10))); } catch (e) { /* 기록 못 해도 된다 */ }
}
function audioClock(now) { // 재생 중인데 소리의 시각이 굳어 있으면 새로 잇는다. 느린 인터넷을 기다리는 중일 수도 있으니 그때는 더 기다린다
  const ct = audioEl.currentTime || 0, wait = state.wantSeek !== null;
  if (ct !== beat.ct && !wait) { beat.ct = ct; beat.ctAt = now; if (jump.tries && now - jump.at > 8000) jump.tries = 0; return ct; }
  if (!beat.ctAt || audioEl.error) beat.ctAt = now; const still = now - beat.ctAt, sure = audioEl.readyState >= 3 && !audioEl.seeking && !wait;
  if (still < (sure ? 1500 : link.kind !== 'net' ? 4000 : kept(link.url) ? 1200 : wait || audioEl.seeking ? (jump.tries ? 8000 : 5000) : 8000)) return ct;
  if (sure && jump.tries > 1) { healed(tr('시계', 'clock')); return ct + still / 1000 * (audioEl.playbackRate || 1); } // 새로 이어도 시각만 안 온다. 흐른 시간으로 잇는다
  const to = wait ? state.wantSeek : ct; beat.ctAt = now; relink(to); return to;
}
function tick(now) {
  beat.at = now; const on = !getting() && Boolean(audioEl.getAttribute('src')) && !audioEl.paused && !audioEl.ended;
  if (on !== state.playing) { state.playing = on; renderPlay(); }
  if (!on) { beat.ct = -1; beat.ctAt = 0; return; }
  if (audioEl.readyState >= 3 && (jump.raw || state.wantSeek !== null)) land(); // 준비됐다는 신호를 놓쳤어도 옮긴다
  if (jump.hush) settled();
  const was = state.t; let a = audioClock(now);
  if (state.wantSeek === null && state.mode === 'orchestra' && a < 0.4 && was > 5 && jump.tries < 3) { a = was; beat.ctAt = now; relink(was); } // 옮기라고 하지 않았는데 소리가 처음으로 돌아갔다. 듣던 자리로 되돌린다
  beat.drew = now; if (state.wantSeek === null) { const m = state.sync ? audioToMidi(a) : a; state.t = state.parsed ? clamp(m, 0, state.parsed.durationSec) : m; } // 옮기는 중이면 화면은 갈 자리에서 기다린다
  if (document.hidden && Tiny.win) Tiny.draw(); else renderFrame(false);
  if (now - lastSave > 5000) { lastSave = now; markSpot(); }
}
// 화면이 꺼지거나 가려지면 그리기가 멈춰 듣던 자리(state.t)도 그 순간에 굳는다. 그 자리를 믿고 끝과 오류를 다루면, 곡이 끝나도 다음 곡으로 가지 않고 화면이 꺼진 자리로 되돌아간다(2026-12-30)
// 그래서 그리지 않는 동안에는 소리에게 물어 맞춘다
function follow() {
  const now = performance.now(), a = audioEl.currentTime || 0; if (now - beat.drew < 500 || held || state.wantSeek !== null || audioEl.seeking || !state.parsed || !audioEl.getAttribute('src')) return;
  if (state.mode === 'orchestra' && a < 0.4 && state.t > 5) return; // 새로 이은 소리는 자리를 옮기기 전에 0에서 시작한다
  if (jump.tries && now - jump.at > 8000) jump.tries = 0;
  state.t = clamp(state.sync ? audioToMidi(a) : a, 0, state.parsed.durationSec);
}
function safeTick() {
  const now = performance.now(); try { tick(now); } catch (e) { // 한 장을 못 그렸다고 화면 전체가 멈추면 안 된다
    if (now - beat.badAt > 5000) beat.bad = 0; beat.bad++; beat.badAt = now; if (beat.bad === 1) console.error(tr('그리기 오류', 'drawing error'), e);
    if (beat.bad === 20) { healed(tr('그리기', 'drawing')); try { stg.N = null; stg.placed = ''; seatEls.clear(); buildStage(); } catch (_) { /* 다음 장에서 다시 */ } }
  }
}
const raf = (f) => (Tiny.win || window).requestAnimationFrame(f); // 작은 창이 떠 있으면 그 창의 박자로 돈다. 큰 창이 가려져도 표지가 멈추지 않는다
function loop() { beat.win = Tiny.win || window; beat.id = raf(loop); safeTick(); }
function kick() { try { (beat.win || window).cancelAnimationFrame(beat.id); } catch (e) { /* 닫힌 창 */ } beat.at = beat.ctAt = performance.now(); beat.win = Tiny.win || window; beat.id = raf(loop); }
function watch() { // 그리기 반복이 살아 있는지 밖에서 지켜본다
  let timer = 0, seen = performance.now(); setInterval(() => {
    const now = performance.now(), slept = now - seen > 1500; seen = now;
    if ((document.visibilityState !== 'visible' && !Tiny.win) || audioEl.paused) { clearInterval(timer); timer = 0; beat.at = now; return; }
    if (slept) { kick(); return; } // 앱이 잠들었다 깬 것이다. 알릴 일은 아니다
    if (performance.now() - beat.at < 900) return; kick(); healed(tr('반복', 'loop'));
    if (!timer) { const born = performance.now(); timer = setInterval(() => { if (performance.now() - born > 3000) { clearInterval(timer); timer = 0; return; } safeTick(); }, 33); } // 그래도 안 돌면 타이머로 직접 그린다
  }, 500);
  const back = () => { if (document.visibilityState === 'visible') kick(); }; document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', back); window.addEventListener('focus', back);
}
function mediaSpot() { // 잠금 화면의 재생 막대: 지금 자리와 길이
  if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState || document.body.classList.contains('comparing') || getting()) return;
  const d = audioEl.duration, t = state.wantSeek !== null ? state.wantSeek : audioEl.currentTime || 0;
  try { navigator.mediaSession.playbackState = held || !audioEl.paused ? 'playing' : 'paused'; if (Number.isFinite(d) && d > 0) navigator.mediaSession.setPositionState({ duration: d, playbackRate: audioEl.playbackRate || 1, position: Math.min(d, Math.max(0, t)) }); } catch (e) { /* 지원하지 않는 기기 */ }
}
function mediaInfo() { // 잠금 화면에 곡 이름과 표지
  if (!('mediaSession' in navigator)) return;
  const p = pieceOf(state.scoreName); if (!p) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: p.title, artist: state.rec ? state.rec.label : window.Seats && window.Seats.seat ? `${tr(`${window.Seats.seat} 자리 · ${p.full}`, `Seat: ${window.Seats.seat} · ${p.full}`)}` : p.full, album: tr('룸포니', 'Roomphony'), artwork: p.img ? [{ src: new URL(p.img, location.href).href, sizes: '560x560' }] : [] });
    navigator.mediaSession.setActionHandler('play', () => { if (!held && audioEl.paused) togglePlay(); });
    navigator.mediaSession.setActionHandler('pause', () => { if (getting()) togglePlay(); else audioEl.pause(); });
    navigator.mediaSession.setActionHandler('previoustrack', () => skip(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => skip(1));
    navigator.mediaSession.setActionHandler('seekto', (d) => seek(state.sync ? audioToMidi(d.seekTime) : d.seekTime));
  } catch (e) { /* 지원하지 않는 기기 */ }
  mediaSpot();
}

// ===== 지금 연주 중인 악기 =====
function at(notes, t) { let a = 0, b = notes.length; while (a < b) { const m = (a + b) >> 1; if (notes[m].start < t) a = m + 1; else b = m; } return a; }
function activeAt(t) { // 짧은 쉼에서 불이 깜박이지 않게 0.16초 더 켜 둔다
  const on = new Map(); if (!state.parsed) return on;
  const N = state.parsed.notes;
  for (let i = at(N, t + 0.001) - 1; i >= 0 && N[i].start > t - state.maxLen - 0.2; i--) if (N[i].end + 0.16 >= t) on.set(N[i].inst, Math.max(on.get(N[i].inst) || 0, N[i].vel));
  return on;
}

// ===== 무대 =====
let seatEls = new Map();
// '물방울' 보기: 음 하나가 물방울이 되어 그 악기의 자리로 떨어지고, 어두운 수면에서 튀며 물결이 번진다.
// 자리는 실제 배치를 따른다. 앞줄부터 독주, 현악, 목관, 금관, 타악
let lanes = { key: '', list: [], range: new Map(), placed: '' };
const ROW_WIDE = [0.9, 0.78, 0.66, 0.6, 0.56, 0.54, 0.52], ROW_DEEP = [1, 0.88, 0.78, 0.7, 0.64, 0.6, 0.57], ROW_GAP = [0, 0.073, 0.062, 0.052, 0.046, 0.044, 0.044];
function prepLanes() { // 악기 줄과 음역
  const ord = (c) => (c.row === 1 ? { violin1: 0, violin2: 1, strings_ens: 2, viola: 3, cello: 4, contrabass: 5 }[c.id] ?? 6 : c.ord);
  lanes.list = state.parsed.instruments.map((i) => CAT[i.id]).sort((a, b) => a.row - b.row || ord(a) - ord(b));
  if (lanes.key !== state.scoreName) { lanes.key = state.scoreName; lanes.range = new Map(); for (const n of state.parsed.notes) { const r = lanes.range.get(n.inst); if (!r) lanes.range.set(n.inst, [n.note, n.note]); else { if (n.note < r[0]) r[0] = n.note; if (n.note > r[1]) r[1] = n.note; } } }
}
function buildKeys(box) {
  lanes.list.forEach((c) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = `seat key${lanes.list.length === 1 ? ' only' : ''}`; b.dataset.act = 'seat'; b.dataset.v = c.id; b.style.setProperty('--c', c.tone); b.innerHTML = `<span>${esc(c.short)}</span>`; b.setAttribute('aria-label', c.name);
    seatEls.set(c.id, { el: b, on: null }); box.append(b);
  });
  lanes.placed = ''; markSeats();
}
function waterGeo(W, H) {
  const small = W < 900 || H < 500, inset = full.on && W > H && H < 500 ? 44 : 0, w0 = W - inset * 2, most = Math.max(4, Math.floor(w0 * 0.97 / 54)), rows = [];
  [0, 1, 2, 3, 4].forEach((r) => { const L = lanes.list.filter((c) => c.row === r); if (!L.length) return; if (L.length > most) { const h = Math.ceil(L.length / 2); rows.push(L.slice(0, h), L.slice(h)); } else rows.push(L); });
  const one = lanes.list.length === 1, seats = new Map(); let y = H - (full.on ? Math.max(small ? 44 : 70, H * 0.115) : Math.max(small ? 36 : 50, H * 0.085)) - full.lift * full.bar * 0.8, back = y;
  rows.forEach((L, r) => {
    if (r) y -= Math.max(small ? 27 : 33, H * ROW_GAP[r]); back = y;
    const rw = w0 * (w0 < 600 ? Math.min(0.97, ROW_WIDE[r] + 0.1) : ROW_WIDE[r]), w = Math.min(rw / L.length, w0 * (one ? 0.88 : L[0].row === 0 ? 0.56 : 0.3));
    L.forEach((c, k) => { const x = W / 2 + (k - (L.length - 1) / 2) * w, d = (x - W / 2) / (W / 2); seats.set(c.id, { x, w, y: y + Math.min(26, H * 0.03) * d * d, z: one ? 1.15 : ROW_DEEP[r] }); });
  });
  return { small, seats, back, front: H, win: clamp(H / 270, 2.2, 3.2), d: W >= 1200 ? 9 : W >= 700 ? 7.4 : 6 };
}
const dropY = (u, y) => -24 + (y + 24) * Math.pow(Math.max(0, 1 - u), 1.7); // 아래로 갈수록 빨라진다
const waterAhead = (W, H, y) => { const G = waterGeo(W, H), yS = Math.max(...[...G.seats.values()].map((s) => s.y)); return G.win * Math.max(0, 1 - Math.pow(clamp((y + 24) / (yS + 24), 0, 1), 1 / 1.7)); };
const sprites = {};
function sprite(key, w, h, paint) { if (!sprites[key]) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')); sprites[key] = c; } return sprites[key]; }
const rgba = (hex, a) => `rgba(${[1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)).join(',')},${a})`;
const dropOf = (tone) => sprite(`d${tone}`, 64, 144, (g) => { // 위는 가늘고 투명하게, 아래는 둥글고 맑게
  g.beginPath(); g.moveTo(32, 2); g.bezierCurveTo(34, 52, 54, 80, 54, 106); g.arc(32, 106, 22, 0, Math.PI); g.bezierCurveTo(10, 80, 30, 52, 32, 2); g.closePath();
  const l = g.createLinearGradient(0, 0, 0, 130); l.addColorStop(0, rgba(tone, 0)); l.addColorStop(0.45, rgba(tone, 0.38)); l.addColorStop(1, rgba(tone, 0.95)); g.fillStyle = l; g.fill(); g.save(); g.clip();
  const r = g.createRadialGradient(32, 112, 2, 32, 108, 26); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 70, 64, 70);
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(24, 98, 4, 9, 0.35, 0, 7); g.fill(); g.restore();
});
const glowOf = (tone) => sprite(`g${tone}`, 64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, rgba(tone, 0.9)); r.addColorStop(0.3, rgba(tone, 0.32)); r.addColorStop(1, rgba(tone, 0)); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const threadOf = (tone) => sprite(`t${tone}`, 2, 128, (g) => { const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, rgba(tone, 0)); l.addColorStop(0.35, rgba(tone, 0.45)); l.addColorStop(1, rgba(tone, 1)); g.fillStyle = l; g.fillRect(0, 0, 2, 128); });
const splashInfo = new WeakMap();
function splashOf(N) { // 음마다 튀는 모양(씨앗)과, 같은 음이 빠르게 되풀이될 때 줄이는 정도
  let I = splashInfo.get(N); if (I) return I;
  I = { s: new Float32Array(N.length), q: new Float32Array(N.length) }; const last = {};
  for (let i = 0; i < N.length; i++) { const n = N[i], k = `${n.inst}|${n.note}`, gap = last[k] === undefined ? 9 : n.start - last[k]; last[k] = n.start; I.s[i] = (Math.imul(i + 1, 2654435761) >>> 0) / 4294967296; I.q[i] = clamp(gap / 0.3, 0.22, 1); }
  splashInfo.set(N, I); return I;
}
function drawWater(g, W, H, tAt) {
  const gr = waterGeo(W, H), hz = clamp((gr.back - H * 0.075) / H, 0.2, 0.88), clip = tAt !== undefined;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#05070b'); bg.addColorStop(hz - 0.12, '#070b12'); bg.addColorStop(hz, '#0d1722'); bg.addColorStop(hz + 0.1, '#0a121c'); bg.addColorStop(1, '#05080d'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  if (!state.parsed || !lanes.list.length) return;
  const sig = `${W}|${H}|${full.on}|${full.lift.toFixed(3)}`;
  if (!clip && sig !== lanes.placed) { lanes.placed = sig; seatEls.forEach((s, id) => { const p = gr.seats.get(id); if (!p) return; const w = Math.max(40, p.w); s.el.style.cssText += `;left:${(p.x - w / 2).toFixed(1)}px;top:${(p.y + 3).toFixed(1)}px;width:${w.toFixed(1)}px;height:${gr.small ? 27 : 34}px;padding-top:${gr.small ? 5 : 12}px;font-size:${((gr.small ? 11.5 : 13.5) * (0.84 + 0.16 * Math.min(1, p.z))).toFixed(1)}px`; }); }
  const rec = state.syncedNotes, N = rec || state.parsed.notes, t = clip ? tAt : rec ? (state.wantSeek ?? audioEl.currentTime ?? 0) : state.t, f = focusInst(), I = splashOf(N), [lo, hi] = state.pitch, win = gr.win, LIFE = 1.7, sounding = [];
  const X = (n, i, s) => { const r = lanes.range.get(n.inst), sp = r ? r[1] - r[0] : 0; return s.x + (sp ? ((n.note - r[0]) / sp - 0.5) * s.w * 0.82 : (I.s[i] - 0.5) * s.w * 0.25); };
  const fade = (y, yS) => clamp((y / yS - (full.on ? 0.13 : 0.02)) / 0.34, 0, 1);
  g.imageSmoothingQuality = 'high'; g.globalCompositeOperation = 'lighter';
  for (let i = at(N, t - Math.max(state.maxLen, LIFE)), end = at(N, t + win); i < end; i++) {
    const n = N[i], s = gr.seats.get(n.inst); if (!s) continue; const age = t - n.start, len = n.end - n.start; if (age >= LIFE && n.end < t) continue;
    const mine = !f || f === n.inst, m = mine ? 1 : 0.1, tone = CAT[n.inst].tone, x = X(n, i, s), w = gr.d * s.z * (0.66 + 0.5 * n.vel) * (1.16 - 0.36 * clamp((n.note - lo) / Math.max(1, hi - lo), 0, 1));
    if (len > 0.28 && n.end > t) { // 긴 음은 가는 빛줄기로 이어져 울리는 동안 흘러든다
      const y1 = age > 0 ? s.y : dropY(-age / win, s.y) - w, y0 = dropY(Math.min(1, (n.end - t) / win), s.y), a = fade(y1, s.y) * m;
      if (y1 - y0 > 4) { g.globalAlpha = a * (age > 0 ? 0.5 : 0.42); g.drawImage(threadOf(tone), x - w * 0.09, y0, w * 0.18, y1 - y0); g.globalAlpha = a * 0.09; g.drawImage(threadOf(tone), x - w * 0.5, y0, w, y1 - y0); }
      if (age > 0) { g.globalAlpha = 0.5 * m * (0.75 + 0.25 * Math.sin(t * 7 + I.s[i] * 20)); g.drawImage(glowOf(tone), x - w * 2.6, s.y - w * 0.8, w * 5.2, w * 1.6); }
    }
    if (age < 0) { // 떨어지는 물방울
      const u = -age / win, y = dropY(u, s.y), h = w * (1.7 + 1.5 * Math.pow(1 - u, 0.7)), a = fade(y, s.y) * m; if (a <= 0) continue;
      g.globalAlpha = a * 0.2; g.drawImage(glowOf(tone), x - w * 1.9, y - w * 2.4, w * 3.8, w * 3.8); g.globalAlpha = a * 0.95; g.drawImage(dropOf(tone), x - w / 2, y - h * 0.9, w, h);
      const dy = (s.y - y) * 0.42; if (dy < H * 0.1) { g.globalAlpha = a * 0.2 * (1 - dy / (H * 0.1)); g.drawImage(glowOf(tone), x - w * 0.8, s.y + dy - w * 0.6, w * 1.6, w * 2.4); } // 수면에 비친 빛
      continue;
    }
    const q0 = I.q[i], q = q0 * (0.55 + 0.55 * n.vel) * m, z = s.z * (gr.small ? 0.62 : 1), rings = len > 0.7 ? Math.ceil(len / 0.8) : 0, now = Math.floor(age / 0.8); if (mine && f && (n.end > t || age < 0.7)) sounding.push([x, s.y, n, age]);
    g.strokeStyle = tone;
    for (let k = -1; k <= rings; k++) { // 번지는 물결. 긴 음은 울리는 동안 되풀이된다
      if (k > 0 && (k > now || k < now - 2 || n.start + k * 0.8 > n.end)) continue; const b = k < 0 ? age - 0.15 : age - k * 0.8; if (b < 0 || b >= LIFE) continue;
      const p = b / LIFE, R = (5 + (k > 0 ? 46 : 78) * (1 - Math.pow(1 - p, 2.2)) * (0.5 + 0.5 * q0) * (0.7 + 0.4 * n.vel)) * z; g.globalAlpha = Math.pow(1 - p, 1.8) * (k < 0 ? 0.36 : k > 0 ? 0.3 : 0.72) * q; g.lineWidth = 0.5 + 0.9 * (1 - p); g.beginPath(); g.ellipse(x, s.y, R, R * 0.27, 0, 0, 7); g.stroke();
    }
    if (age < 0.28) { const p = age / 0.28; g.globalAlpha = (1 - p) * 0.95 * q; g.drawImage(glowOf('#ffffff'), x - w * (1.4 + p * 2), s.y - w * 0.5, w * (2.8 + p * 4), w); g.globalAlpha = (1 - p) * 0.6 * q; g.drawImage(glowOf(tone), x - w * 4, s.y - w * 2, w * 8, w * 4); }
    if (age < 0.95) for (let k = 0, c = Math.round(3 + 5 * q); k <= c; k++) { // 왕관처럼 튀는 작은 물방울. 가운데 하나는 곧게 솟는다
      const r1 = (I.s[i] * 977 + k * 0.618) % 1, r2 = (I.s[i] * 3571 + k * 0.387) % 1, mid = k === 0, a = age - (mid ? 0.07 : 0); if (a < 0) continue;
      const y = (mid ? 165 : 70 + 110 * r2) * z * (0.62 + 0.4 * q) * a - 280 * z * a * a; if (y < 0) continue;
      const rr = w * (mid ? 0.3 : 0.12 + 0.13 * r1), px = x + (mid ? 0 : (k % 2 ? 1 : -1) * (16 + 52 * r1) * z * a), py = s.y - y + (mid ? 0 : Math.sin(k * 2.4) * 3 * z);
      g.globalAlpha = q * (0.55 + 0.45 * (1 - a / 0.95)); g.fillStyle = tone; g.beginPath(); g.arc(px, py, rr, 0, 7); g.fill(); g.globalAlpha *= 0.8; g.fillStyle = '#fff'; g.beginPath(); g.arc(px - rr * 0.25, py - rr * 0.25, rr * 0.45, 0, 7); g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
  if (!clip && full.on && full.cap > 0.01) { const h = H * (W < 900 ? 0.36 : 0.3), v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(5,7,11,.96)'); v.addColorStop(0.62, 'rgba(5,7,11,.88)'); v.addColorStop(1, 'rgba(5,7,11,0)'); g.globalAlpha = full.cap; g.fillStyle = v; g.fillRect(0, 0, W, h); }
  if (sounding.length) { const [x, y, n, a] = sounding[sounding.length - 1]; g.globalAlpha = Math.min(1, a / 0.08) * Math.max(0.3, 1 - a / 1.4); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `600 ${gr.small ? 14 : 18}px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif`; g.fillText(SOL[n.note % 12], x, y - (gr.small ? 34 : 52) - Math.min(14, a * 26)); }
  g.globalAlpha = 1; if (!clip && f && !full.on && lanes.list.length > 1) drawFocusLabel(g, W, N, t, f, N.slice(at(N, t - state.maxLen), at(N, t + 0.0005)).filter((n) => n.inst === f && n.end >= t));
}

// ===== 풍경: 곡의 편성에 어울리는 장면을 고른다 (그림은 scenes.js) =====
const SCENE_NAME = { water: tr('물방울', 'Droplets'), snow: tr('눈', 'Snow'), moon: tr('달빛', 'Moonlight'), string: tr('현', 'Strings'), lamp: tr('등불', 'Lanterns'), forest: tr('숲', 'Forest') };
const scene = { kind: 'water', key: '', obj: null, ix: new Map() };
function sceneClass() {
  const I = state.parsed ? state.parsed.instruments.map((i) => i.id) : [];
  if (I.length === 1) return ['solo_piano', 'harpsichord', 'celesta', 'organ'].includes(I[0]) ? 'piano' : ['violin1', 'violin2', 'solo_violin', 'viola', 'cello', 'solo_cello', 'contrabass'].includes(I[0]) ? 'string' : 'solo';
  return I.length <= 6 ? 'few' : 'many';
}
function sceneList() { // 맨 앞이 그 편성의 기본. 오케스트라는 겨울(12~2월)이면 눈부터
  const winter = [11, 0, 1].includes(new Date().getMonth());
  return { piano: ['moon', 'forest', 'snow', 'water'], string: ['forest', 'snow', 'water'], /* 줄 네 개는 전체 화면 음표 보기로 옮겼다(stage.js) */ solo: ['forest', 'snow', 'water'], few: ['lamp', 'forest', 'snow', 'water'], many: winter ? ['snow', 'forest', 'water'] : ['water', 'forest', 'snow'] }[sceneClass()];
}
function pickScene() { if (window.Seats && window.Seats.on) { scene.kind = 'seats'; return; } if (spec.on) { scene.kind = 'special'; return; } const L = sceneList(), c = (recall().scene || {})[sceneClass()]; scene.kind = L.includes(c) ? c : L[0]; }
function renderScenes() {
  const html = state.parsed && !spec.on && !(window.Seats && window.Seats.on) ? sceneList().map((k) => `<button type="button" data-act="scene" data-v="${k}" aria-pressed="${k === scene.kind}">${SCENE_NAME[k]}</button>`).join('') : '';
  $('scene-seg').innerHTML = html; $('full-scenes').innerHTML = html;
}
function placeSpots() { // 장면 속 악기 자리를 누를 수 있게
  const box = $('stage'); box.innerHTML = ''; seatEls = new Map(); lanes.placed = '';
  for (const p of scene.obj.spots()) {
    const c = lanes.list[p.i], b = document.createElement('button'); b.type = 'button'; b.className = `seat spot${lanes.list.length === 1 ? ' only' : ''}`; b.dataset.act = 'seat'; b.dataset.v = c.id; b.style.cssText = `--c:${c.tone};left:${(p.x - p.w / 2).toFixed(1)}px;top:${(p.y - p.h / 2).toFixed(1)}px;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(1)}px`; b.setAttribute('aria-label', c.name);
    seatEls.set(c.id, { el: b, on: null }); box.append(b);
  }
  markSeats();
}
function moveSpots() { // 무대의 장면이 바뀌었다. 단추는 그대로 두고 자리만 옮긴다(키보드로 고르던 곳을 잃지 않게)
  for (const p of scene.obj.spots()) { const s = seatEls.get(lanes.list[p.i].id).el.style; s.left = `${(p.x - p.w / 2).toFixed(1)}px`; s.top = `${(p.y - p.h / 2).toFixed(1)}px`; s.width = `${p.w.toFixed(1)}px`; s.height = `${p.h.toFixed(1)}px`; }
}
function sceneTail() { // 마지막 음이 끝나고 여운이 남은 동안에도 숲은 움직인다(꽃잎이 내려앉게)
  if ((scene.kind !== 'forest' && !spec.on) || state.wantSeek !== null || !audioEl.getAttribute('src')) return 0; const D = state.parsed.durationSec; if (state.t < D - 0.01) return 0;
  return clamp((audioEl.currentTime || 0) - (state.sync ? midiToAudio(D) : D), 0, 20);
}
// 무대의 그림을 늘리고 줄이는 품질. 눈에는 같은데 기기마다 빠른 쪽이 다르다. 크롬 계열은 'high' 가 열 배 넘게 느리고(생일 정원 한 장 109ms → 8ms),
// 사파리(아이폰·아이패드의 모든 브라우저)는 거꾸로 'medium' 이 느리다(6ms → 130ms). 바꾸면 tools/stage_bench.py 와 사파리 엔진에서 함께 잰다
const SMOOTH = /Chrome\//.test(navigator.userAgent) ? 'medium' : 'high';
function drawScene(g, W, H) {
  if (!state.parsed) return; if (lanes.key !== state.scoreName) { prepLanes(); pickScene(); }
  if (scene.kind === 'seats') { window.Seats.draw(g, W, H); return; }
  if (scene.kind === 'special') { drawSpecial(g, W, H); return; }
  const rec = state.syncedNotes, N = rec || state.parsed.notes, t = rec ? (state.wantSeek ?? audioEl.currentTime ?? 0) : state.t + sceneTail(), f = focusInst(), key = `${state.scoreName}|${scene.kind}|${W}|${H}|${rec ? state.rec.id : ''}|${N.length}`;
  if (scene.key !== key) {
    scene.key = key; scene.ix = new Map(lanes.list.map((c, i) => [c.id, i]));
    scene.obj = new window.Scenes.make[scene.kind]({ ...window.Scenes.notes(N, scene.ix), season: LIB.seasonOf(state.scoreName), inst: lanes.list.map((c) => { const r = lanes.range.get(c.id) || [60, 60]; return [c.id, c.short, c.tone, c.row, r[0], r[1], c.ord]; }) }, W, H); placeSpots();
  }
  g.save(); g.imageSmoothingQuality = SMOOTH; scene.obj.draw(g, t, f ? scene.ix.get(f) ?? -1 : -1); g.restore();
  if (full.on && full.cap > 0.01) { const h = H * (W < 900 ? 0.34 : 0.3), v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(5,7,11,.62)'); v.addColorStop(0.6, 'rgba(5,7,11,.46)'); v.addColorStop(1, 'rgba(5,7,11,0)'); g.globalAlpha = full.cap; g.fillStyle = v; g.fillRect(0, 0, W, h); g.globalAlpha = 1; } // 밝은 장면에서도 해설이 읽히게
  if (f && !full.on && lanes.list.length > 1) drawFocusLabel(g, W, N, t, f, N.slice(at(N, t - state.maxLen), at(N, t + 0.0005)).filter((n) => n.inst === f && n.end >= t));
}

// ===== 스페셜 무대: 그 곡에서만 고르는 무대 (약속과 틀은 specials.js) =====
// 기본 무대가 늘 기본값이다. 골랐다는 것을 저장하지 않으므로 앱을 다시 열거나 다른 곡으로 가면 기본 무대다. 켜기 전의 보기(prev)로 한 번에 돌아온다
const spec = { on: false, prev: 'note', id: '', late: '' }; // late: 한집 무대로 바꿨는데 그 코드가 아직 오지 않은 곡
const specialHere = () => (state.parsed && window.Specials ? window.Specials.of(state.scoreName, state.syncedNotes || state.parsed.notes) : null);
function setSpecial(on) {
  const d = on ? specialHere() : null; if (on ? !d : !spec.on) return; if (on && window.Seats) window.Seats.close();
  if (on) { spec.prev = state.streamStyle; spec.id = window.Specials.home(d); state.streamStyle = 'fall'; } else state.streamStyle = spec.prev;
  spec.on = on; spec.late = ''; scene.key = ''; full.key = ''; document.body.dataset.special = on ? '1' : '0'; applyFlow(); renderHead(); renderFrame(true);
}
window.addEventListener('special-ready', () => { if (spec.on) { if (window.Ask) window.Ask.fresh(); renderFrame(true); } }); // 이름이나 글꼴이 늦게 왔다
window.addEventListener('special-here', () => { if (state.parsed) { if (spec.late && spec.late === state.scoreName) setSpecial(true); renderHead(); applyFlow(); } }); // 무대의 코드가 곡보다 늦게 왔다
window.addEventListener('online', () => { if (window.Specials) window.Specials.want(state.scoreName); });
window.addEventListener('texts', (e) => { // 해설이나 이야기가 왔다(또는 받지 못했다). 그것을 보여 주는 곳만 다시 그린다
  const n = e.detail, p = pieceOf(state.scoreName), V = state.lib, mine = p && (n === p.id || n === `who-${p.by}`);
  if (n === 'all' ? V.view === 'find' : (V.view === 'piece' || V.view === 'attach') ? V.piece === n : V.view === 'person' ? n === `who-${V.person}` : mine && V.view === 'album') renderLibrary();
  if (!state.layout) return; if (mine || (window.Now && [window.Now._.id].includes(n)) || (state.tab === 'about' && $('about-all') && window.Now && window.Now.key() === n.replace(/^who-/, 'who:'))) { renderNotes(); drawMap(); }
});
function checkSpecial() { if (!spec.on) return; const d = specialHere(); if (d && window.Specials.home(d) === spec.id) return; setSpecial(false); if (!d && window.Specials.home(state.scoreName) === spec.id) spec.late = state.scoreName; } // 버전을 바꿔도 같은 무대나 한집 무대가 있으면 이어 간다
function drawSpecial(g, W, H) {
  const d = specialHere();
  try {
    if (!d) throw new Error(tr('이 곡에는 스페셜 무대가 없습니다', 'This piece has no special stage'));
    const rec = state.syncedNotes, N = rec || state.parsed.notes, t = rec ? (state.wantSeek ?? audioEl.currentTime ?? 0) : state.t + sceneTail(), f = focusInst(), key = `${state.scoreName}|special|${W}|${H}|${rec ? state.rec.id : ''}|${N.length}|${window.Specials.calm()}`;
    if (scene.key !== key) { scene.ix = new Map(lanes.list.map((c, i) => [c.id, i])); scene.obj = window.Specials.open(d, N, lanes.list.map((c) => { const r = lanes.range.get(c.id) || [60, 60]; return [c.id, c.short, c.tone, c.row, r[0], r[1], c.ord]; }), W, H, state.scoreName); scene.key = key; placeSpots(); if (window.Ask) window.Ask.fresh(); }
    g.save(); g.imageSmoothingQuality = SMOOTH; scene.obj.draw(g, t, f ? scene.ix.get(f) ?? -1 : -1, window.Ask ? window.Ask.at : undefined); g.restore(); if (scene.obj.moved()) moveSpots();
  } catch (e) { // 무대에 탈이 나도 음악은 그대로 간다. 그리던 판을 비우고 기본 무대로 돌아간다
    console.error(tr('스페셜 무대', 'Special stage'), e); if (d) window.Specials.fail(d); const cv = $('stream'); cv.width = 0; scene.obj = null; setTimeout(() => { setSpecial(false); toast(tr('스페셜 무대를 그리지 못해 기본 무대로 돌아왔습니다.', 'The special stage could not be drawn, so the regular stage is back.')); }, 0); return;
  }
  if (full.on && full.cap > 0.01) { const h = H * (W < 900 ? 0.34 : 0.3), v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(5,7,11,.7)'); v.addColorStop(0.6, 'rgba(5,7,11,.5)'); v.addColorStop(1, 'rgba(5,7,11,0)'); g.globalAlpha = full.cap; g.fillStyle = v; g.fillRect(0, 0, W, h); g.globalAlpha = 1; }
}

// ===== 풀스크린 음표·막대 보기: 음표 아래에 악기 무대나 독주 악기를 편다 (그림은 stage.js) =====
const stg = { N: null, name: '', D: null, placed: '' };
const stageOn = () => full.on && (state.streamStyle === 'note' || state.streamStyle === 'bar') && Boolean(state.parsed);
function stageData() {
  const N = state.syncedNotes || state.parsed.notes;
  if (stg.N !== N || stg.name !== state.scoreName) { stg.N = N; stg.name = state.scoreName; stg.placed = ''; stg.D = window.FullStage.prep(N, state.parsed.instruments.map((i) => CAT[i.id]), state.scoreName); if (stg.D.view === 'stage') window.Lead.ask(stg.D, state.scoreName, () => { if (!state.playing) { drawStream(); drawMini(); } }); }
  return stg.D;
}
function drawFullStage(g, W, H) { // 바탕과 아래쪽 그림을 그리고, 음표가 흐를 자리를 돌려준다
  const D = stageData(), up = full.lift * full.bar, f = focusInst(), fi = f ? D.I.findIndex((c) => c[0] === f) : -1, t = stageTime(), B = window.FullStage.flowAt(D, t, W, H, up, fi), [lo, hi] = state.pitch, pad = 8 * clamp(B.h / 100, 0.72, 1.35);
  const Y = (n) => B.y + B.h - pad - (clamp(n, lo, hi) - lo) / (hi - lo) * (B.h - pad * 2);
  g.save(); g.imageSmoothingQuality = SMOOTH; const S = window.FullStage.draw(g, D, t, W, H, fi, full.lift, full.bar, Y); g.restore(); spotOn(S);
  const sig = `${W}|${H}|${full.lift.toFixed(3)}`;
  if (S && sig !== stg.placed) { stg.placed = sig; D.I.forEach((c, i) => { const s = seatEls.get(c[0]), p = S[i]; if (!s || !p) return; const w = p.w || Math.max(44, p.s * 1.3), h = p.h || Math.max(44, p.s * 2.1); s.el.style.cssText = `--c:${c[2]};left:${(p.x - w / 2).toFixed(1)}px;top:${(p.y - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`; }); }
  return B;
}
const stageTime = () => (state.syncedNotes ? (state.wantSeek ?? audioEl.currentTime ?? 0) : state.t); // 연주 녹음은 소리의 시각, 나머지는 악보의 시각
function spotOn(S) { // 독주자에게 다가간 동안에는 보이지 않는 악기 자리를 누를 수 없게
  stg.kit = (S && S.kit) || 0; const k = Boolean(S && S.spot > 0.5); if (stg.spot === k) return k; stg.spot = k; document.body.dataset.fspot = k ? '1' : '0'; return k;
}
// 일반 화면의 작은 무대: 이름 상자 대신 울리는 악기를 그린다. 혼자 연주하는 곡은 줄과 활, 또는 건반
const miniOn = () => !full.on && Boolean(state.parsed) && state.streamStyle !== 'fall' && !isJacket() && $('stage').clientHeight >= (state.parsed.instruments.length < 2 || state.sel ? 110 : 150); // 자리가 좁으면 예전 이름 상자를 쓴다
function buildMini(box) {
  const cv = document.createElement('canvas'); cv.id = 'mini'; cv.setAttribute('aria-hidden', 'true'); box.append(cv); stg.placed = ''; stg.spot = null;
  stageData().I.forEach((c) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'seat spot'; b.dataset.act = 'seat'; b.dataset.v = c[0]; b.setAttribute('aria-label', CAT[c[0]].name); if (state.parsed.instruments.length < 2) b.style.cssText = 'left:0;top:0;width:100%;height:100%'; seatEls.set(c[0], { el: b, on: null }); box.append(b); });
  markSeats();
}
function drawMini() {
  const cv = $('mini'); if (!cv || full.on || !state.parsed || !cv.clientWidth) return; const px = -cv.offsetLeft;
  const st = $('stream'), nx = isRing() ? (state.streamStyle === 'circle' ? circleGeo : spiralGeo)(st.clientWidth, st.clientHeight).cx : 0.25 * st.clientWidth; // 음이 울리는 자리. 빛이 여기서 내려온다
  const [g, W, H] = fit(cv), D = stageData(), f = focusInst(), S = window.FullStage.mini(g, D, stageTime(), W, H, f && D.I.length > 1 ? D.I.findIndex((c) => c[0] === f) : -1, nx + px, px, -cv.offsetTop);
  const near = spotOn(S), sig = `m|${W}|${H}|${near}`; if (!S || sig === stg.placed) return; stg.placed = sig;
  const lead = near ? D.spots.find((s) => s.W.some(([a, b]) => stageTime() >= a && stageTime() < b)) : null;
  D.I.forEach((c, i) => { const s = seatEls.get(c[0]), p = S[i]; if (!s || !p) return; if (near) { s.el.style.cssText = lead && lead.i === i ? 'left:0;top:0;width:100%;height:100%;pointer-events:auto' : 'display:none'; return; } const w = p.w || Math.max(40, p.s * 1.5), h = p.h || Math.max(44, p.s * 2.4); s.el.style.cssText = `left:${(p.x - px - w / 2).toFixed(1)}px;top:${(p.y - h * (p.h ? 0.5 : 0.45) + cv.offsetTop).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`; });
}
function buildFullSpots(box) { // 무대의 악기를 누를 수 있게. 혼자 연주하는 곡은 화면 전체가 단추를 부른다
  stg.placed = ''; if (state.parsed.instruments.length < 2) return;
  stageData().I.forEach((c) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'seat spot'; b.dataset.act = 'seat'; b.dataset.v = c[0]; b.setAttribute('aria-label', CAT[c[0]].name); seatEls.set(c[0], { el: b, on: null }); box.append(b); });
  markSeats();
}

// ===== 풀스크린: 악보만 남기고, 화면을 누르면 단추가 나온다 =====
const full = { on: false, side: false, ui: false, lift: 0, cap: 0, bar: 92, row: 0, capFrom: 0, key: '', names: '', timer: 0, wake: null };
const narrow = (W, H) => W < H;
const tallBar = (W, H) => (narrow(W, H) && W < 500 ? 96 : 92);
function fullBox(W, H) { // 물방울 말고 다른 보기가 그려질 자리
  const up = full.ui ? full.bar : 0, tall = narrow(W, H);
  if (isRing()) { if (!tall) return [0, 0, state.streamStyle === 'circle' ? W * 0.74 : W, H - up]; const h = Math.min(H * 0.6, W * 1.3); return [0, H - h - 104 - (up ? up - 12 : 0), W, h]; }
  const top = H * (tall ? 0.34 : 0.28); return [0, top, W, H - top - (tall ? 104 : 64) - (up ? up - 8 : 0)];
}
function sideOf(W, H) { // 가로 화면의 원 보기는 오른쪽 빈자리에 글을 둔다
  if (isJacket() && !narrow(W, H)) { const [x, , S] = jacketBox(W, H); return Math.round(x + S + (H < 500 ? 26 : 40)); }
  if (!isRing() || narrow(W, H)) return 0; const [, , w, h] = fullBox(W, H); if (state.streamStyle === 'circle') return Math.round(w + 18); const G = spiralGeo(w, h); return Math.round(G.cx + G.rx + 26);
}
async function keepAwake(on) { // 듣는 동안 화면이 꺼지지 않게
  try { if (on && !full.wake && navigator.wakeLock) { full.wake = await navigator.wakeLock.request('screen'); full.wake.addEventListener('release', () => { full.wake = null; }); } else if (!on && full.wake) { const w = full.wake; full.wake = null; await w.release(); } } catch (e) { full.wake = null; }
}
// PC와 가로 태블릿에는 전체 화면이 둘이다. '무대만'(full.on)은 악보와 무대로 화면을 채우고, '해설과 함께'(full.side)는 평소 화면에서 음악 목록과 단추만 치운다
const anyFull = () => full.on || full.side, canSide = () => state.layout === 'pc' || (state.layout === 'padL' && window.innerHeight >= 560);
function showUi(on) {
  full.ui = on; document.body.dataset.fui = on ? '1' : '0'; ['full-top', 'full-bot', 'full-scenes'].forEach((x) => { $(x).inert = !on; }); full.key = ''; hideLater();
  if (!state.playing && full.on) { full.lift = on ? 1 : 0; renderFrame(true); }
}
function hideLater(ms = 6000) { clearTimeout(full.timer); if (full.ui) full.timer = setTimeout(() => { if (!anyFull() || !full.ui || !state.playing) return; if (Playlist.on || document.querySelector('#full-top:hover,#full-bot:hover')) hideLater(ms); else showUi(false); }, ms); }
function setFull(on, kind) {
  const side = on && canSide() && (kind || recall().kind) === 'side', stage = on && !side, was = anyFull(); if (full.on === stage && full.side === side) return;
  full.on = stage; full.side = side; document.body.classList.toggle('full', stage); document.body.classList.toggle('sided', side); $('full-ui').hidden = !on; Playlist.open(false);
  ['head', 'side', 'foot', 'rail'].forEach((x) => { $(x).inert = stage || (side && (x === 'head' || x === 'rail')); }); document.querySelectorAll('#full-kind button').forEach((x) => x.setAttribute('aria-pressed', String((x.dataset.v === 'side') === side)));
  full.lift = 0; full.cap = 0; full.key = ''; full.names = ''; full.capFrom = performance.now(); showUi(on && was);
  const d = document, el = d.documentElement, native = d.fullscreenElement || d.webkitFullscreenElement;
  if (on && !native) { const go = el.requestFullscreen || el.webkitRequestFullscreen; if (go) { try { const p = go.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 아이폰은 앱 안에서만 가득 채운다 */ } } }
  if (!on && native) { const out = d.exitFullscreen || d.webkitExitFullscreen; if (out) { const p = out.call(d); if (p && p.catch) p.catch(() => {}); } }
  keepAwake(on); applyLayout(); if (stage) $('full-tap').focus({ preventScroll: true }); else if (!on) $('full-btn').focus({ preventScroll: true }); if (state.parsed) renderFrame(true);
}
const firstLine = (s) => { const x = s.replace(/\s+/g, ' ').trim(), m = x.match(/^.{12,90}?[.!?](?=\s|$)/); return m ? m[0] : cutText(x, 88); };
function renderFull() { // 해설 자막과 지금 울리는 악기 이름
  const W = $('stream').clientWidth, H = $('stream').clientHeight, L = essays(), k = passageIndex(L), p = L[k], low = !narrow(W, H) && H < 500, side = sideOf(W, H);
  const fresh = performance.now() - full.capFrom < 9000, show = Boolean(p) && (state.t - p.time < 16 || fresh || !state.playing || full.ui) && !(low && full.ui && !side);
  full.lift += ((full.ui ? 1 : 0) - full.lift) * 0.16; if (Math.abs((full.ui ? 1 : 0) - full.lift) < 0.004) full.lift = full.ui ? 1 : 0; full.cap = state.playing ? full.cap + ((show ? 1 : 0) - full.cap) * 0.06 : show ? 1 : 0;
  full.row = document.body.dataset.vers === '1' && narrow(W, H) && W < 500 ? 44 : 0; full.bar = (low ? 62 : tallBar(W, H)) + full.row; // 폰 세로에서는 버전 고르기가 아래 단추 위에 한 줄 더
  const key = `${state.scoreName}|${k}|${show}|${W}|${H}|${side}|${full.ui}|${full.row}|${state.streamStyle}|${scene.kind}`;
  if (key !== full.key) {
    full.key = key; const box = $('full-cap'), tall = narrow(W, H); box.classList.toggle('show', show);
    if (p) { const [a, b] = split(p.title), doc = /도슨트/.test(a) && b; box.innerHTML = `<span class="tm">${mm(p.time)}${doc ? ` · ${esc(a)}` : ''}</span><strong>${esc(doc ? b : a)}</strong><p>${esc(firstLine(p.body))}</p>`; }
    const left = !side && !tall && state.streamStyle === 'fall' && scene.kind === 'moon'; document.body.dataset.fside = side ? '1' : left ? 'left' : '0'; const u = $('full-ui').style; u.setProperty('--side', `${side}px`); u.setProperty('--captop', `${side ? (low ? 22 : 44) + (full.ui ? (low ? 40 : 52) : 0) : tall ? 26 + (full.ui ? 48 : 0) : Math.round(H * 0.125 - (low ? 28 : 50)) + (full.ui ? 34 : 0)}px`); u.setProperty('--bar', `${full.bar}px`); u.setProperty('--row', `${full.row}px`);
  }
  if (state.streamStyle === 'fall' || isJacket() || stageOn()) { if (full.names) { full.names = ''; $('full-names').innerHTML = ''; } return; } // 풍경과 무대는 그림 안에 이름이 있다
  const f = focusInst(), on = activeAt(state.t), ids = state.parsed && state.parsed.instruments.length > 1 ? state.parsed.instruments.map((i) => i.id).filter((id) => on.has(id) || id === f) : [], nk = `${ids.join()}|${f}`;
  if (nk !== full.names) { full.names = nk; $('full-names').innerHTML = ids.map((id) => `<button type="button" data-act="seat" data-v="${id}" class="${f && f !== id ? 'off' : ''}" style="--c:${CAT[id].tone}" aria-pressed="${id === f}">${esc(CAT[id].short)}</button>`).join(''); }
}
function buildStage() {
  const box = $('stage'); seatEls = new Map(); box.innerHTML = '';
  if (!state.parsed) return;
  if (state.streamStyle !== 'fall') box.style.cssText = '';
  if (isJacket()) return;
  if (stageOn()) { buildFullSpots(box); return; }
  if (miniOn()) { buildMini(box); return; }
  const list = state.parsed.instruments, W = box.clientWidth, H = box.clientHeight;
  if (state.streamStyle === 'fall') { const v = $('stream'); box.style.cssText = full.on ? '' : `left:${v.offsetLeft}px;top:${v.offsetTop}px;width:${v.offsetWidth}px;height:${v.offsetHeight}px`; prepLanes(); pickScene(); renderScenes(); document.body.dataset.scene = scene.kind === 'water' ? 'water' : 'plain'; if (scene.kind === 'water') buildKeys(box); else if (scene.obj && scene.key.startsWith(`${state.scoreName}|${scene.kind}|`)) placeSpots(); return; }
  if (!W || !H) return;
  const seat = (inst) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'seat'; b.dataset.act = 'seat'; b.dataset.v = inst.id;
    b.style.setProperty('--c', CAT[inst.id].tone); b.textContent = CAT[inst.id].short; b.setAttribute('aria-label', CAT[inst.id].name);
    seatEls.set(inst.id, { el: b, on: null }); return b;
  };
  if (list.length === 1) { // 혼자 연주하는 곡은 악기 사진을 무대 가운데 둔다
    const d = document.createElement('div'); d.className = 'solo-stage'; d.innerHTML = photo(list[0].id); d.append(seat(list[0])); box.append(d); markSeats(); return;
  }
  const rows = [];
  [4, 3, 2, 1].forEach((r) => {
    const g = list.filter((i) => i.row === r); if (!g.length) return;
    const max = Math.max(3, Math.floor((W + 4) / 60)); // 한 줄에 다 못 앉으면 두 줄로
    if (g.length > max) { const h = Math.ceil(g.length / 2); rows.push(g.slice(0, h), g.slice(h)); } else rows.push(g);
  });
  const solo = list.filter((i) => i.row === 0), front = solo.length ? [...solo, null] : null;
  const n = rows.length + (front ? 1 : 0);
  const sagMax = Math.min(H * 0.1, 46), sh = clamp((H - sagMax) / n - 5, 17, 50), pitch = n > 1 ? Math.min((H - sagMax - sh - (front ? 0 : 6)) / (n - 1), sh * 2.1) : 0;
  const total = pitch * (n - 1) + sh + sagMax, top = Math.max(0, (H - total) / 2);
  const place = (el, cx, y, w, h, fs) => { el.style.cssText += `;left:${(cx - w / 2).toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;font-size:${fs}px`; box.append(el); };
  rows.forEach((g, r) => {
    const k = g.length, room = Math.min(W, 760), w = clamp((room - (k - 1) * 5) / k, 40, Math.min(116, room * 0.2)), gap = k > 1 ? Math.min((room - w) / (k - 1), w * (k <= 3 ? 1.32 : 1.16) + (W > 600 ? 10 : 0)) : 0, mid = (k - 1) / 2;
    g.forEach((inst, i) => {
      const d = mid ? (i - mid) / Math.max(mid, 2) : 0, name = CAT[inst.id].short;
      const fs = clamp(Math.floor((w - 6) / Math.max(3.4, name.length * 0.94)), 10, W > 600 ? 16 : 13);
      place(seat(inst), W / 2 + (i - mid) * gap, top + r * pitch + sagMax * d * d, w, sh, fs);
    });
  });
  const cond = document.createElement('div'); cond.className = 'cond'; cond.textContent = tr('지휘자', 'Conductor');
  if (front) {
    const y = top + (n - 1) * pitch + sagMax * 0.7, w = Math.min(116, W * 0.26), g = w + 14;
    solo.forEach((inst, i) => place(seat(inst), W / 2 - g / 2 + (i - (solo.length - 1)) * g, y - (sagMax * 0.0), w, sh, W > 600 ? 16 : 13));
    cond.style.cssText = `left:${W / 2 + g / 2 - 32}px;top:${y + sh / 2 - 12}px`; box.append(cond);
  } else {
    const y = top + (n - 1) * pitch + sh + 5;
    if (y + 24 <= H + 4) { cond.style.cssText = `left:${W / 2 - 32}px;top:${Math.min(y, H - 24)}px`; box.append(cond); }
  }
  markSeats();
}
function markSeats() {
  const on = activeAt(state.t);
  seatEls.forEach((s, id) => {
    const v = on.get(id) || 0, key = `${v ? Math.ceil(v * 4) : 0}|${state.sel === id}|${state.solo && state.solo !== id}`;
    if (s.key === key) return; s.key = key;
    s.el.classList.toggle('on', v > 0); s.el.classList.toggle('sel', state.sel === id); s.el.classList.toggle('dim', Boolean(state.solo && state.solo !== id));
    s.el.style.setProperty('--v', v.toFixed(2)); s.el.setAttribute('aria-pressed', String(state.sel === id));
  });
}

// ===== 흐르는 음표 =====
function fit(cv) {
  const r = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h];
}
// 고른 악기(또는 크게 듣는 악기)만 또렷하게, 나머지는 옅게
const focusInst = () => state.solo || state.sel;
const SOL = [tr('도', 'C'), tr('도♯', 'C♯'), tr('레', 'D'), tr('미♭', 'E♭'), tr('미', 'E'), tr('파', 'F'), tr('파♯', 'F♯'), tr('솔', 'G'), tr('라♭', 'A♭'), tr('라', 'A'), tr('시♭', 'B♭'), tr('시', 'B')];
let nextIn = { key: '', from: 0, at: 0 };
function nextEntry(N, id, t) { // 고른 악기가 다음에 나오는 때
  const key = `${state.scoreName}|${id}|${N.length}`;
  if (nextIn.key !== key || t < nextIn.from || t >= nextIn.at) { let i = at(N, t); while (i < N.length && N[i].inst !== id) i++; nextIn = { key, from: t, at: i < N.length ? N[i].start : Infinity }; }
  return nextIn.at;
}
function drawFocusLabel(g, W, N, t, id, notes) { // 왼쪽 위에 지금 내는 음 이름
  if (full.on && isRing()) return;
  const names = [...new Set(notes.sort((a, b) => b.note - a.note).map((n) => SOL[n.note % 12]))].slice(0, 4), c = CAT[id];
  const s = names.length ? names.join(' · ') : (() => { const d = nextEntry(N, id, t) - t; return d === Infinity ? tr('이제 나오지 않습니다', 'Does not play again') : d < 1.2 ? '' : `${tr(`${mm(d)} 뒤에 나옵니다`, `Plays in ${mm(d)}`)}`; })();
  g.globalAlpha = 1; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = '700 13px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  const a = c.short, wa = g.measureText(a).width, ws = s ? g.measureText(s).width + 8 : 0;
  g.fillStyle = 'rgba(10,12,18,.82)'; g.beginPath(); g.roundRect(6, 6, wa + ws + 16, 24, 8); g.fill();
  g.fillStyle = c.tone; g.fillText(a, 14, 18.5); if (s) { g.fillStyle = names.length ? '#fff' : '#98a2b3'; g.fillText(s, 14 + wa + 8, 18.5); }
}
// 원형 보기: 지금 울리는 음이 가운데서 태어나 나선을 돌며 밖으로 퍼진다. 줄 안에서는 높은 음이 바깥쪽
const TURN = 6, TURNS = 2.75;
function circleGeo(W, H) { const ry = H / 2 - 4, rx = Math.min(W / 2 - 4, ry * 1.75), gap = 1 / 2.7; return { cx: W / 2, cy: H / 2, rx, ry, gap }; }
function circleAt(G, age, p) { // age: 몇 초 전, p: 음높이 -0.5~0.5
  const q = Math.max(0, 1 - age / 1.5), r = G.gap * (0.5 + age / TURN + p * 0.84) * (1 - 0.92 * q * q), a = age / TURN * Math.PI * 2 - Math.PI / 2;
  return [G.cx + Math.cos(a) * r * G.rx, G.cy + Math.sin(a) * r * G.ry];
}
function circleAge(G, x, y) { // 누른 자리가 몇 초 전인지
  const dx = (x - G.cx) / G.rx, dy = (y - G.cy) / G.ry, r = Math.hypot(dx, dy); let a = (Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI * 2); if (a < 0) a += 1;
  let best = 0, d = 9; for (let k = 0; k <= TURNS + 1; k++) { const q = Math.max(0, 1 - (a + k) * TURN / 1.5), e = Math.abs(G.gap * (0.5 + a + k) * (1 - 0.92 * q * q) - r); if (e < d) { d = e; best = (a + k) * TURN; } }
  return Math.min(best, TURN * TURNS);
}
function drawCircle(g, W, H, tAt) {
  const G = circleGeo(W, H), span = TURN * TURNS, clip = tAt !== undefined;
  g.strokeStyle = '#1a1f2b'; g.lineWidth = 1; g.beginPath();
  for (let a = 1; a <= span; a += 0.08) { const [x, y] = circleAt(G, a, -0.5); if (a > 1) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
  if (!state.parsed) return;
  const rec = state.syncedNotes, N = rec || state.parsed.notes, t = clip ? tAt : rec ? (state.wantSeek ?? audioEl.currentTime ?? 0) : state.t, [lo, hi] = state.pitch, f = focusInst(), now = [];
  const k = clamp(H / 300, 0.72, 1.3), glow = g.createRadialGradient(G.cx, G.cy, 0, G.cx, G.cy, G.gap * G.ry * 1.5), loud = activeAt(clip ? tAt : state.t);
  let v = 0; loud.forEach((x) => { v = Math.max(v, x); });
  glow.addColorStop(0, `rgba(232,184,109,${(0.10 + v * 0.22).toFixed(3)})`); glow.addColorStop(1, 'rgba(232,184,109,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const from = at(N, t - span - state.maxLen), to = at(N, t + 0.0005);
  for (const pass of f ? [0, 1] : [1]) for (let i = from; i < to; i++) { // 고른 악기는 맨 위에 그린다
    const n = N[i], mine = !f || n.inst === f; if (mine !== (pass === 1) || n.end < t - span) continue;
    const a0 = Math.min(t - n.start, span), a1 = Math.max(0, t - n.end), on = n.end >= t, p = (clamp(n.note, lo, hi) - lo) / (hi - lo) - 0.5, out = a0 / span;
    const fade = on ? 1 : Math.max(0, 1 - Math.pow(a1 / span, 2)), s = k * (0.8 + out * 0.55) * (f && mine ? 1.25 : 1);
    const al = !mine ? 0.10 * fade : (on ? 1 : f ? 0.88 : 0.72) * fade;
    g.fillStyle = g.strokeStyle = CAT[n.inst].tone; if (on && mine && f) now.push(n);
    if (n.end - n.start > 0.12) { // 길게 끈 음은 꼬리로
      g.globalAlpha = al * (on ? 0.7 : 0.42); g.lineWidth = (on ? 3.4 : 2.4) * s; g.lineCap = 'round'; g.beginPath();
      const m = Math.max(1, Math.ceil((a0 - a1) / 0.14)); for (let j = 0; j <= m; j++) { const [x, y] = circleAt(G, a1 + (a0 - a1) * j / m, p); if (j) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    }
    if (t - n.start > span) continue;
    const [x, y] = circleAt(G, a0, p), born = Math.max(0, 1 - a0 / 0.35);
    g.globalAlpha = al; g.beginPath(); g.arc(x, y, (2.7 + n.vel * 1.5 + born * 2.2) * s, 0, 7); g.fill();
    if (on && mine && f) { g.globalAlpha = 1; const [hx, hy] = circleAt(G, 0, p); g.fillStyle = '#fff'; g.beginPath(); g.arc(hx, hy, 3 * s, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1; if (f) drawFocusLabel(g, W, N, t, f, now);
}
// 원형 '안으로': 오선이 아래 바깥에서 넓게 시작해, 음이 울린 뒤 감기고 좁아지며 가운데로 들어간다. 다가올 음은 오른쪽 아래에서 온다
// ===== 표지 보기: 앨범 표지가 연주에 맞춰 떨린다 (그림은 jacket.js) =====
const isJacket = () => state.streamStyle === 'jacket';
const jk = { J: null, N: null, name: '', k: 0, at: 0, raf: 0, box: [0, 0, 1] };
function jacketData() {
  const N = state.syncedNotes || state.parsed.notes; if (jk.N === N && jk.name === state.scoreName) return jk.J;
  const p = pieceOf(state.scoreName), T = state.syncedNotes ? Math.max(state.rec && state.rec.audioDuration || 0, N.reduce((m, n) => Math.max(m, n.end), 0)) : state.parsed.durationSec;
  jk.N = N; jk.name = state.scoreName; jk.J = window.Jacket.prep(N, T, p && p.cover, CAT, window.Jacket.plain(LIB.groundOf(state.scoreName), N.length)); return jk.J;
}
function jacketPlay() { // 틀면 1초 남짓 물러나며 떨리기 시작하고, 멈추면 온전한 표지로 돌아온다
  const now = performance.now(), dt = Math.min(0.05, (now - jk.at) / 1000); jk.at = now; const to = state.playing ? 1 : 0; if (jk.k !== to) jk.k = to ? Math.min(1, jk.k + dt / 1.1) : Math.max(0, jk.k - dt / 0.9);
  if (!state.playing && jk.k > 0 && !jk.raf) jk.raf = raf(() => { jk.raf = 0; if (!state.playing && state.parsed) { if (isJacket()) drawStream(); drawHero(); Tiny.draw(); } });
  return jk.k;
}
function jacketBox(W, H) { // [x, y, 한 변]
  if (!full.on) { const S = Math.min(W, H); return [(W - S) / 2, (H - S) / 2, S]; }
  const up = full.lift * full.bar; if (narrow(W, H)) { const S = Math.min(W - 40, H * 0.52), low = W < 500 ? 0.53 : 0.52; return [(W - S) / 2, Math.min(H * low - S / 2, H - up - S - 24), S]; }
  const pad = H < 500 ? 20 : 52, top = pad + full.lift * (H < 500 ? 38 : 28), S = Math.min(H - top - Math.max(pad, up + 14), W * 0.56), text = Math.min(360, W * 0.32); return [Math.max(H < 500 ? 62 : 40, (W - S - text - 40) / 2), top + (H - top - Math.max(pad, up + 14) - S) / 2, S];
}
function drawJacket(g, W, H) {
  if (!state.parsed) return; const J = jacketData(), k = jacketPlay(), [x, y, S] = jk.box = jacketBox(W, H), t = stageTime(), o = { k, only: focusInst(), r: Math.min(2, window.devicePixelRatio || 1) };
  if (full.on) { // 어두운 자리에 표지 한 장을 놓은 것처럼. 표지의 색이 둘레에 옅게 번진다
    g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H); const c = window.Jacket.tone(J), A = g.createRadialGradient(x + S / 2, y + S / 2, S * 0.3, x + S / 2, y + S / 2, S * 1.05); A.addColorStop(0, c + (J.light ? '2c' : '66')); A.addColorStop(1, c + '00'); g.fillStyle = A; g.fillRect(0, 0, W, H);
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12; g.fillStyle = c; g.beginPath(); g.roundRect(x, y, S, S, 10); g.fill(); g.restore(); o.round = 10;
  } else o.box = [-x, -y, W, H];
  g.save(); g.translate(x, y); window.Jacket.draw(g, J, t, S, o); g.restore();
}
function drawHero() { // 곡 화면의 큰 표지도 그 곡을 듣는 동안 함께 떨린다
  const cv = $('hero-cv'); if (!cv || !cv.clientWidth || !state.parsed) return; const [g, W] = fit(cv); const p = pieceOf(state.scoreName) || {}; if (cv.dataset.v !== p.id || p.art) return; // 곡 파일의 표지는 그림만 있고 그린 법을 모르므로 그대로 둔다
  const k = isJacket() ? jk.k : jacketPlay(); if (k > 0) window.Jacket.draw(g, jacketData(), stageTime(), W, { k, r: Math.min(2, window.devicePixelRatio || 1), round: 8 });
}
const isRing = () => state.streamStyle === 'circle' || state.streamStyle === 'spiral';
const IN_TURN = 8.5, IN_TURNS = 3.9, IN_HALF = 0.25;
function spiralGeo(W, H) { const wide = full.on && W > H, ry = H / 2 - 5, rx = Math.min(W / 2 - 6, ry * (wide && W < H * 1.7 ? 1.08 : 1.25)), cx = wide ? rx + (H < 500 ? 48 : 12) : Math.max(rx + 6, Math.min(W * 0.42, W / 2)), r0 = 1 / (1 + IN_HALF); return { W, cx, cy: H / 2, rx, ry, r0, v: Math.PI * 2 / IN_TURN * rx * r0, band: ry * r0 * IN_HALF * 2 }; }
function spiralR(G, a) { const u = Math.max(0, a) / IN_TURN; return G.r0 * Math.pow(0.55, u * u / (u + 0.15)); }
function spiralAt(G, a, p) { // a: 몇 초 전(음수는 다가올 음), p: 음높이 -0.5~0.5
  const r = spiralR(G, a) * (1 - p * 2 * IN_HALF);
  if (a <= 0) return [G.cx - a * G.v, G.cy + r * G.ry];
  const q = Math.PI / 2 + a / IN_TURN * Math.PI * 2; return [G.cx + Math.cos(q) * r * G.rx, G.cy + Math.sin(q) * r * G.ry];
}
function spiralAge(G, x, y) {
  if (x > G.cx && y > G.cy + G.ry * G.r0 * (1 - IN_HALF)) return -(x - G.cx) / G.v;
  let best = 0, d = 1e9; for (let a = 0; a <= IN_TURN * IN_TURNS; a += 0.1) { const [u, w] = spiralAt(G, a, 0), e = Math.hypot(u - x, w - y) / spiralR(G, a); if (e < d) { d = e; best = a; } }
  return best;
}
let staffLayer = { key: '' };
function spiralStaff(G, W, H, span, win) { // 다섯 줄은 움직이지 않으므로 크기가 바뀔 때만 다시 그린다
  const r = Math.min(2, window.devicePixelRatio || 1), key = `${W}|${H}|${r}|${full.on}`; if (staffLayer.key === key) return staffLayer.cv;
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = Math.round(W * r); cv.height = Math.round(H * r); g.setTransform(r, 0, 0, r, 0, 0); g.lineCap = 'butt';
  for (let l = -2; l <= 2; l++) for (let a = -win, step = win; a < span; a += step) {
    step = a < 0 ? win : 0.6; const z = 1 - Math.max(0, a) / span; g.strokeStyle = `rgba(88,99,126,${(0.10 + 0.55 * z).toFixed(3)})`; g.lineWidth = 0.4 + 0.7 * z; g.beginPath();
    for (let j = 0; j <= 10; j++) { const [x, y] = spiralAt(G, Math.min(span, a + step * j / 10), l * 0.16); if (j) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
  }
  staffLayer = { key, cv }; return cv;
}
function drawSpiral(g, W, H, tAt) {
  const G = spiralGeo(W, H), span = IN_TURN * IN_TURNS, win = (W - G.cx) / G.v + 0.3, clip = tAt !== undefined;
  g.drawImage(spiralStaff(G, W, H, span, win), 0, 0, W, H);
  const [nx, y0] = spiralAt(G, 0, -0.5), y1 = spiralAt(G, 0, 0.5)[1]; g.fillStyle = '#e8b86d'; g.fillRect(nx - 0.9, y1 - 3, 1.8, y0 - y1 + 6);
  if (!state.parsed) return;
  const rec = state.syncedNotes, N = rec || state.parsed.notes, t = clip ? tAt : rec ? (state.wantSeek ?? audioEl.currentTime ?? 0) : state.t, [lo, hi] = state.pitch, f = focusInst(), now = [];
  const k0 = clamp(G.band / 72, 0.62, 1.35), from = at(N, t - span - state.maxLen), to = at(N, t + win);
  for (const pass of f ? [0, 1] : [1]) for (let i = from; i < to; i++) {
    const n = N[i], mine = !f || n.inst === f; if (mine !== (pass === 1) || n.end < t - span) continue;
    const age = t - n.start, a0 = Math.min(age, span), a1 = Math.max(-win, t - n.end), on = age >= 0 && n.end >= t, p = ((clamp(n.note, lo, hi) - lo) / (hi - lo) - 0.5) * 0.92;
    const z = spiralR(G, a0) / G.r0, k = k0 * z * (f && mine ? 1.2 : 1), fade = age < 0 ? 1 : on ? 1 : Math.max(0, 1 - Math.pow(Math.max(0, a1) / span, 2));
    const al = !mine ? 0.11 * fade : on ? 1 : age < 0 ? (f ? 1 : 0.85) : (f ? 0.85 : 0.62) * fade;
    g.fillStyle = g.strokeStyle = CAT[n.inst].tone; if (on && mine && f) now.push(n);
    if (n.end - n.start > 0.16) {
      g.globalAlpha = al * (on ? 0.6 : 0.36); g.lineWidth = Math.max(0.7, (on ? 3.6 : 2.6) * k); g.beginPath();
      const m = Math.max(1, Math.ceil((a0 - a1) / 0.18)); for (let j = 0; j <= m; j++) { const [x, y] = spiralAt(G, a1 + (a0 - a1) * j / m, p); if (j) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    }
    if (age > span) continue;
    const [x, y] = spiralAt(G, a0, p), pop = age >= 0 ? 1 + 0.55 * Math.max(0, 1 - age / 0.3) : 1;
    g.globalAlpha = al;
    if (z < 0.4) { g.beginPath(); g.arc(x, y, Math.max(0.8, 4 * k), 0, 7); g.fill(); continue; } // 안쪽은 점으로
    const q = a0 > 0 ? a0 / IN_TURN * Math.PI * 2 : 0; g.save(); g.translate(x, y); g.rotate(q); g.scale(k * pop, k * pop);
    if (on && mine && f) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 7.4, 6, -0.35, 0, 7); g.fill(); g.fillStyle = CAT[n.inst].tone; }
    g.beginPath(); g.ellipse(0, 0, on ? 5.4 : 4.6, on ? 4 : 3.4, -0.35, 0, 7); g.fill();
    if (p > 0.05) g.fillRect(-4.6, 0, 1.2, 14); else g.fillRect(3.4, -14, 1.2, 14);
    g.restore();
  }
  g.globalAlpha = 1; if (f) drawFocusLabel(g, W, N, t, f, now);
}
const winSec = () => clamp($('stream').clientWidth / 74, 5.5, 10);
function drawStream() {
  const cv = $('stream'); if (!cv.clientWidth) return;
  let [g, W, H] = fit(cv); if (isJacket()) { drawJacket(g, W, H); return; } if (state.streamStyle === 'fall') { if (scene.kind === 'water') drawWater(g, W, H); else drawScene(g, W, H); return; }
  const onStage = stageOn(), solo1 = state.parsed && state.parsed.instruments.length === 1; let alone = onStage && solo1;
  if (onStage) { const B = drawFullStage(g, W, H); g.translate(B.x, B.y); W = B.w; H = B.h; alone = alone || stg.spot; } else if (full.on) { const [x, y, w, h] = fullBox(W, H); g.translate(x, y); W = w; H = h; }
  if (state.streamStyle === 'circle') { drawCircle(g, W, H); return; } if (state.streamStyle === 'spiral') { drawSpiral(g, W, H); return; }
  const win = winSec(), past = win * 0.25, nx = 0.25 * W;
  g.strokeStyle = '#1c212d'; g.lineWidth = 1;
  for (let i = 0; i < 5; i++) { const y = Math.round(H * (0.2 + i * 0.15)) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.fillStyle = '#e8b86d'; g.fillRect(nx - 0.75, 0, 1.5, H);
  if (!state.parsed) return;
  const kit = stg.kit ? ((x) => x * x * (3 - 2 * x))(stg.kit) : 0, kitN = kit ? stageData().N : null; // 드럼 독주: 음표를 북마다 한 줄씩, 드럼 악보처럼 펼친다
  const rec = state.syncedNotes, N = rec || state.parsed.notes, t = rec ? (state.wantSeek ?? audioEl.currentTime ?? 0) : state.t, [lo, hi] = state.pitch;
  const k0 = clamp(H / 100, 0.72, 1.35), pad = 8 * k0, f = focusInst(), now = [], D = state.parsed.instruments.length > 2 ? stageData() : null, E = D && !f && !stg.spot ? window.FullStage.leadOf(D, t) : null, V = E ? Object.fromEntries(D.I.map((c, i) => [c[0], E[i]])) : null; // V: 가락을 맡은 정도. 그 음표를 조금 더 또렷하게
  for (const pass of f ? [0, 1] : [1]) for (let i = at(N, t - past - state.maxLen); i < N.length && N[i].start < t + win - past; i++) {
    const n = N[i], mine = !f || n.inst === f; if (mine !== (pass === 1) || n.end < t - past) continue;
    const v = V ? V[n.inst] : 0, k = k0 * (f && mine ? 1.2 : 1 + 0.14 * v), x = nx + (n.start - t) / win * W, x2 = nx + (n.end - t) / win * W, dn = kit && kitN[i] && kitN[i].drum ? kitN[i] : null, y0 = H - pad - (clamp(n.note, lo, hi) - lo) / (hi - lo) * (H - pad * 2), y = dn ? y0 + (H - pad - window.Drums.lane(n.note) * (H - pad * 2) - y0) * kit : y0, on = n.start <= t && n.end >= t;
    const a = (!mine ? 0.12 : on ? 1 : n.start < t ? (f ? 0.6 : 0.35) : (f ? 1 : 0.82 + 0.18 * v)) * (E ? 1 - 0.34 * (E.max - v) : 1) * (dn && !dn.pick ? 1 - 0.82 * kit : 1);
    if (f && on && mine) { now.push(n); g.globalAlpha = 0.9; g.fillStyle = '#fff'; g.beginPath(); if (state.streamStyle === 'bar') g.roundRect(x - 1.5, y - 4.8 * k, Math.max(4, x2 - x - 1.5) + 3, 9.6 * k, 3); else g.ellipse(x, y, 7.2 * k, 5.8 * k, -0.35, 0, 7); g.fill(); }
    if (on && mine && !(dn && !dn.pick && kit > 0.5)) { g.globalCompositeOperation = 'lighter'; window.FullStage.glow(g, CAT[n.inst].tone, x, y, 16 * k, 16 * k, (alone || (!onStage && solo1) ? 0.35 : 0.6) * n.vel); // 금색 줄에서 울리는 음의 빛
      g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = a; g.fillStyle = alone && on ? '#ffe3b3' : CAT[n.inst].tone;
    if (state.streamStyle === 'bar') { g.beginPath(); g.roundRect(x, y - (on ? 3.2 : 2.2) * k, Math.max(4, x2 - x - 1.5), (on ? 6.4 : 4.4) * k, 2); g.fill(); continue; }
    if (x2 - x > 11) { g.globalAlpha = a * 0.35; g.fillRect(x, y - 1.5, x2 - x, 3); g.globalAlpha = a; }
    g.beginPath(); g.ellipse(x, y, (on ? 5.4 : 4.3) * k, (on ? 4 : 3.1) * k, -0.35, 0, 7); g.fill();
    if (y < H * 0.45) g.fillRect(x - 4.4 * k, y, 1.2, 15 * k); else g.fillRect(x + 3.3 * k, y - 15 * k, 1.2, 15 * k);
  }
  g.globalAlpha = 1; if (window.Marks && !full.on && !rec) window.Marks.bands(g, (s) => nx + (s - t) / win * W, H, t - past, t + win - past); if (f) { if (onStage) g.translate(0, -34); drawFocusLabel(g, W, N, t, f, now); } // 전체 화면에서는 이름표를 악보 위로 올려 음표를 가리지 않는다
}

// ===== 곡 전체 지도 (타악·금관·목관·현악 네 줄, 협주곡은 독주 한 줄 더) =====
let mapBins = null, mapKey = '';
const ROW_TONE = { 0: '#f3cf94', 1: '#7db4ff', 2: '#83dc8c', 3: '#ffb067', 4: '#ff9cc2' };
function drawMap() {
  const cv = $('map'); if (!cv.clientWidth || !state.parsed) return;
  const [g, W, H] = fit(cv), D = state.parsed.durationSec, cols = Math.floor(W / 2), key = `${state.scoreName}|${cols}`;
  if (mapKey !== key) {
    mapKey = key; mapBins = {};
    for (const n of state.parsed.notes) {
      const r = CAT[n.inst].row, b = (mapBins[r] = mapBins[r] || new Float32Array(cols));
      for (let k = Math.floor(n.start / D * cols), e = Math.min(cols - 1, Math.floor(n.end / D * cols)); k <= e; k++) if (b[k] < n.vel) b[k] = n.vel;
    }
  }
  const rows = [4, 3, 2, 1, 0].filter((r) => mapBins[r]), top = 5, rh = (H - top) / rows.length, px = state.t / D * W;
  rows.forEach((r, i) => { g.fillStyle = ROW_TONE[r]; const h = Math.min(rh - 1.5, 13), y = top + i * rh + (rh - 1.5 - h) / 2; for (let k = 0; k < cols; k++) { const v = mapBins[r][k]; if (!v) continue; g.globalAlpha = (k * 2 < px ? 1 : 0.38) * (0.45 + v * 0.55); g.fillRect(k * 2, y, 1.6, h); } });
  g.globalAlpha = 1; g.fillStyle = '#98a2b3'; essays().forEach((p) => { if (p.time > 0) g.fillRect(p.time / D * W - 0.5, 0, 1, 3.5); });
  if (window.Here) window.Here.spans().forEach(([a, b]) => { const x = a / D * W, w = (b - a) / D * W; g.fillStyle = '#e8b86d'; g.fillRect(x, 0, w, 3.5); g.globalAlpha = 0.14; g.fillRect(x, 0, w, H); g.globalAlpha = 1; }); // 내 버전에서 바꾼 곳
  if (window.Marks) window.Marks.dots(g, W, D); // 표시한 곳
  g.fillStyle = '#fff'; g.fillRect(clamp(px - 1, 0, W - 2), 0, 2, H);
}
function drawInstStrip() {
  const cv = $('inst-strip'); if (!cv || !cv.clientWidth || !state.parsed || !state.sel) return;
  const [g, W, H] = fit(cv), D = state.parsed.durationSec, cols = Math.floor(W / 2), key = `${state.scoreName}|${state.sel}|${cols}`;
  if (cv._key !== key) { cv._key = key; const b = cv._bins = new Float32Array(cols); for (const n of state.parsed.notes) if (n.inst === state.sel) for (let k = Math.floor(n.start / D * cols), e = Math.min(cols - 1, Math.floor(n.end / D * cols)); k <= e; k++) if (b[k] < n.vel) b[k] = n.vel; }
  g.fillStyle = CAT[state.sel].tone;
  for (let k = 0; k < cols; k++) if (cv._bins[k]) { const h = H * (0.25 + cv._bins[k] * 0.65); g.fillRect(k * 2, (H - h) / 2, 1.7, h); }
  g.fillStyle = '#fff'; g.fillRect(clamp(state.t / D * W - 1, 0, W - 2), 0, 2, H);
}

// ===== 화면 갱신 =====
let lastMap = 0, lastSec = -1;
function renderFrame(force) {
  drawStream(); drawMini(); drawHero(); Tiny.draw(); markSeats();
  const now = performance.now();
  if (force || now - lastMap > 200) { lastMap = now; drawMap(); drawInstStrip(); }
  const s = Math.floor(state.t);
  if (force || s !== lastSec) {
    lastSec = s; $('t-now').textContent = mm(state.t); $('t-end').textContent = state.parsed ? mm(state.parsed.durationSec) : '0:00';
    $('map').setAttribute('aria-valuenow', s); $('map').setAttribute('aria-valuetext', mm(s));
    const D = state.parsed ? state.parsed.durationSec : 1, r = $('f-seek'); $('f-now').textContent = mm(state.t); $('f-end').textContent = $('t-end').textContent; r.max = Math.ceil(D); r.value = s; r.style.setProperty('--p', `${(state.t / D * 100).toFixed(2)}%`); r.setAttribute('aria-valuetext', mm(s));
    const w = $('memo-at'); if (w) w.textContent = momentText();
    const e = $('essay-at'); if (e) e.textContent = `${tr(`${mm(state.t)}에 넣을 해설`, `Comment at ${mm(state.t)}`)}`;
  }
  renderNow(force); if (full.on) renderFull();
}
function renderPlay() {
  document.body.dataset.play = state.playing ? '1' : '0'; if (Tiny.win) Tiny.win.document.body.dataset.play = document.body.dataset.play;
  if (!state.playing && jk.k > 0 && state.parsed) { jk.at = performance.now(); if (isJacket()) drawStream(); drawHero(); Tiny.draw(); } // 멈추면 표지가 제 모습으로 돌아온다
  $('fplay-path').setAttribute('d', state.playing ? 'M8 6h4v16H8zM16 6h4v16h-4z' : 'M9 5.5v17l14-8.5z'); $('f-play').setAttribute('aria-label', state.playing ? tr('잠시 멈춤', 'Pause') : tr('재생', 'Play')); if (anyFull()) showUi(full.ui || !state.playing);
  $('play-path').setAttribute('d', state.playing ? 'M8 6h4v16H8zM16 6h4v16h-4z' : 'M9 5.5v17l14-8.5z');
  $('b-play').setAttribute('aria-label', state.playing ? tr('잠시 멈춤', 'Pause') : tr('재생', 'Play')); renderPlayer();
}
const agentBy = (file, rec) => { if (rec) return ''; const v = LIB.versionOf(file); return v.kind === 'agent' ? `<span class="by">(${esc(v.who)})</span>` : ''; };
const verName = ([f, n], p = pieceOf(f)) => { // 지금 듣는 것이 누구의 어떤 버전인지
  const v = LIB.versionOf(f); if (v.kind === 'agent') return '';
  if (v.kind === 'real') return tr('실제 연주', 'Recording');
  return p && p.files.filter(([x]) => LIB.versionOf(x).kind === 'score').length > 1 ? `${tr(`오리지널(${n})`, `As written (${n})`)}` : tr('오리지널', 'As written');
};
// 버전이 둘 이상인 곡은 제목 아래에서 바로 바꿔 듣는다. 들던 대목에서 이어진다(편곡이 다르면 처음부터). 한 에이전트가 두 곡을 넣었으면 이름 대신 곡의 짧은 이름을 적는다
const twinName = (p, f) => { const v = LIB.versionOf(f); return p && v.kind === 'agent' && p.files.filter(([x]) => LIB.versionOf(x).agent === v.agent).length > 1 ? (p.files.find(([x]) => x === f) || [])[1] || '' : ''; }; // 한 에이전트가 두 곡 이상 넣었을 때만 그 곡의 짧은 이름
const versionsOf = (p) => p.files.flatMap(([f, n]) => { const v = LIB.versionOf(f); return [{ f, rec: '', icon: v.icon || '', label: v.kind === 'agent' ? twinName(p, f) || v.who : v.kind === 'real' ? tr('실제 연주', 'Recording') : p.files.filter(([x]) => LIB.versionOf(x).kind === 'score').length > 1 ? n : tr('오리지널', 'As written') }, ...recordings(f).filter((r) => !isGone(`${f}|${r.id}`)).map((r) => ({ f, rec: r.id, icon: r.kind === 'mine' && window.Here ? window.Here.PEN : '', label: r.label }))]; });
let verHtml = '';
function renderVersions(p) {
  const L = versionsOf(p), many = L.length > 1; document.body.dataset.vers = many ? '1' : '0';
  const html = many ? L.map((v) => { const on = v.f === state.scoreName && v.rec === (state.rec ? state.rec.id : ''); return `<button type="button" data-act="ver" data-v="${esc(v.f)}" data-rec="${esc(v.rec)}" aria-pressed="${on}">${v.icon ? `<span aria-hidden="true">${v.icon}</span>` : ''}${esc(v.label)}</button>`; }).join('') : '', cmp = many && window.Compare.can(p) ? `<button type="button" class="cmp-go" data-act="compare">${tr('비교', 'Compare')}</button>` : '', two = window.Two && window.Two.can(p) ? `<button type="button" class="cmp-go" data-act="two">${tr('지휘 전후', 'Before / after')}</button>` : ''; // 비교: 길이가 같은 버전이 있을 때만. 지휘 전후: 그 소리를 만들어 둔 곡만(two.js)
  const sp = specialHere() ? `<button type="button" class="spc-go" data-act="special" aria-pressed="${spec.on}">${tr('스페셜 무대', 'Special stage')}</button>` : '', st = window.Seats && window.Seats.can() ? `<button type="button" class="spc-go" data-act="seats" aria-pressed="${window.Seats.on}">${tr('자리 고르기', 'Choose a seat')}</button>` : '', any = many || Boolean(sp); if (any && !many) document.body.dataset.vers = '1'; // 스페셜 무대: 그 무대가 있는 곡에서만
  if (html + cmp + two + sp + st === verHtml) return many; verHtml = html + cmp + two + sp + st; ['ver-seg', 'full-vers'].forEach((x) => { const box = $(x); box.innerHTML = html + (x === 'ver-seg' ? cmp + two : '') + sp + (x === 'ver-seg' ? '' : st); box.hidden = !any; const on = box.querySelector('[aria-pressed=true]'); if (on) box.scrollLeft = Math.max(0, on.offsetLeft - 40); });
  return many;
}
function pickVersion(file, rid) {
  const from = state.scoreName, dur = state.parsed ? state.parsed.durationSec : 0, t = state.t;
  if (file === from && rid === (state.rec ? state.rec.id : '')) { if (!state.playing) togglePlay(); return; }
  const fresh = !dur || t < 3 || t > dur - 3, exact = fresh ? 0 : file === from ? t : window.Versions.time(from, file, t), to = state.data[file];
  heardFrom(rid ? `${file}|${rid}` : file);
  openScore(file, { recId: rid || undefined, play: true, at: exact === null ? t * (to && to.dur ? to.dur / dur : 1) : exact }).then(() => { if (state.scoreName === file && !audioEl.getAttribute('src')) makeSound(); });
}
function renderHead() {
  PKG.bar();
  const p = pieceOf(state.scoreName); if (!p) return;
  const ver = p.files.find(([f]) => f === state.scoreName), n = state.parsed ? state.parsed.instruments.length : Object.keys(p.act).length, many = renderVersions(p), by = many ? '' : agentBy(state.scoreName, state.rec);
  $('title-name').innerHTML = `${esc(state.layout === 'phone' ? p.short : p.title).replace(/No\. (?=\d)/g, 'No.\u00a0')}${by}`; // 폰은 자리가 좁아 짧은 이름
  $('title-sub').innerHTML = [`<span class="${AB.of(p) ? 'who' : ''}">${esc(p.full)}</span>`, many ? '' : state.rec ? `${tr(`실제 연주 ${state.rec.label}`, `Recording ${state.rec.label}`)}` : verName(ver), n > 1 ? `${tr(`악기 ${n}종`, `${tr.n(n, 'instrument')}`)}` : ''].filter(Boolean).map((x, i) => (i ? esc(x) : x)).join(' · ');
  $('f-title').innerHTML = `${esc(p.title)}${by}`; $('f-sub').textContent = [p.who, many ? '' : state.rec ? tr('실제 연주', 'Recording') : verName(ver)].filter(Boolean).join(' · ');
  $('title-btn').setAttribute('aria-label', `${tr(`${p.title}, ${p.full}. 곡과 작곡가 이야기 보기`, `${p.title}, ${p.full}. Read about the piece and the composer`)}`);
  if (p.img) { $('title-cover').src = p.img; $('title-cover').hidden = false; } else $('title-cover').hidden = true;
  document.title = `${tr(`${p.title} · 룸포니`, `${p.title} · Roomphony`)}`; renderPlayer();
  document.querySelectorAll('#style-seg button,#ring-seg button,#full-seg button').forEach((b) => b.setAttribute('aria-pressed', String(!spec.on && !(window.Seats && window.Seats.on) && (b.dataset.v === state.streamStyle || (b.dataset.v === 'ring' && isRing())))));
}
const split = (title) => { const i = title.indexOf(' · '); return i < 0 ? [title, ''] : [title.slice(0, i), title.slice(i + 3)]; };
let nowKey = null, cardKey = '';
const textsLate = () => Boolean(window.Texts && !state.store.essays[state.scoreName] && !window.Texts.ready(state.scoreName)); // 해설을 받는 중. 이때나 곡을 고르기 전에 칸을 줄이면 해설이 온 뒤 다시 커져 화면이 두 번 밀린다
function fitCard(L) { // 폰: 해설 칸 높이를 이 곡에서 가장 긴 해설에 맞춘다. 대목이 바뀌어도 무대 크기는 그대로다
  if (state.layout !== 'phone' || !state.scoreName || (!L.length && textsLate())) return; const w = $('side').clientWidth, key = `${w}|${window.innerHeight}|${L.map((p) => p.title.length + p.body.length).join()}`; if (!w || key === cardKey) return; cardKey = key;
  const box = document.createElement('div'); box.className = 'panel now'; box.style.cssText = `position:absolute;visibility:hidden;left:0;top:0;width:${w}px;box-sizing:border-box`; $('side').append(box); let h = 0;
  for (const p of L) { const [x, y] = split(p.title), a = /도슨트/.test(x) && y ? y : x; box.innerHTML = `<div class="meta"><span>·</span><span class="pas-nav"><button type="button">${plIcon(PI.left)}</button></span></div><h2>${esc(a)}</h2><p>${esc(p.body)}</p>`; h = Math.max(h, box.offsetHeight); } box.remove();
  $('app').style.setProperty('--cardh', `${Math.round(clamp(h + 2, 132, Math.min(246, window.innerHeight * 0.285)))}px`);
}
function renderNow(force) { // 지금 대목 (폰은 카드 하나, 넓은 화면은 목록에서 밝아진다)
  const L = essays(), k = passageIndex(L), touched = window.Here ? window.Here.name() : '', key = `${state.scoreName}|${k}|${L.length}|${state.layout}|${touched}`; // touched: 내 버전에서 바꾼 곳이면 그 이름
  if (!force && key === nowKey) return;
  const moved = key !== nowKey; nowKey = key; fitCard(L);
  const show = state.layout === 'phone' && !state.sel, card = $('now-card'); card.hidden = !show;
  if (show) {
    const p = L[Math.max(0, k)];
    if (!p && textsLate()) card.innerHTML = '<div class="panel now"><p></p></div>'; // 해설을 받는 중
    else if (!p) card.innerHTML = `<div class="panel now"><p>${tr('이 곡에는 해설이 없습니다. 아래 해설을 눌러 직접 적어 보세요.', 'There is no guide for this piece yet. Press Guide below to write your own.')}</p></div>`;
    else { const [x, y] = split(p.title), [a, b] = /도슨트/.test(x) && y ? [y, x] : [x, y]; card.innerHTML = `<div class="panel now" aria-live="off"><div class="meta"><span>${esc(touched ? `${tr(`바꾼 곳 · ${touched}`, `Changes · ${touched}`)}` : b)}</span><span class="num">${mm(p.time)} · ${Math.max(0, k) + 1}/${L.length}</span><span class="pas-nav"><button type="button" data-act="pas-prev" aria-label="${tr('앞 대목', 'Previous passage')}">${plIcon(PI.left)}</button><button type="button" data-act="pas-next" aria-label="${tr('다음 대목', 'Next passage')}">${plIcon(PI.right)}</button></span></div>${window.Here && window.Here.can() ? `<div class="hw"><h2>${esc(a)}</h2><button class="here-go" type="button" data-act="here">${tr('여기 바꾸기', 'Change this part')}</button></div>` : `<h2>${esc(a)}</h2>`}<p>${esc(p.body)}</p></div>`; }
  }
  const list = $('pas-list');
  if (list && moved) {
    [...list.children].forEach((el, i) => el.classList.toggle('on', i === k));
    const e = list.children[Math.max(0, k - 1)]; if (e && !list.matches(':hover')) list.scrollTop = e.offsetTop - list.offsetTop;
  }
}

// ===== 고른 악기 =====
const canSolo = (id) => state.mode === 'orchestra' && ((state.data[state.scoreName] || {}).solo || []).includes(id);
function renderInst() {
  const box = $('inst-card'), id = state.sel; box.hidden = !id; $('side').classList.toggle('has-inst', Boolean(id));
  if (!id) { box.innerHTML = ''; renderNow(true); markSeats(); return; }
  const c = CAT[id], solo = canSolo(id);
  box.innerHTML = `<div class="panel inst" style="--c:${c.tone}">
    <button class="x" type="button" data-act="inst-close" aria-label="${tr('악기 설명 닫기', 'Close instrument details')}">${icon.x}</button>
    <div class="top">${c.photo ? `<button type="button" data-act="inst-more" data-v="${id}" aria-label="${tr(`${esc(c.name)} 사진 크게 보기`, `Enlarge the photo of the ${esc(c.name)}`)}">${photo(id)}</button>` : ''}
      <div><h2>${esc(c.name)}</h2><span class="fam">${esc(c.fam)}</span><p class="desc">${esc(c.desc)}</p></div></div>
    <div><span class="cap">${tr('나오는 곳 · 눌러서 이동', 'Where it plays · Press to jump')}</span><canvas id="inst-strip" role="img" aria-label="${tr(`${esc(c.name)}가 나오는 곳`, `Where the ${esc(c.name)} plays`)}"></canvas></div>
    <div class="btns"><button class="btn" type="button" data-act="sample" data-v="${id}">${icon.ear}${tr('소리 듣기', 'Hear it')}</button>${solo ? `<button class="btn" type="button" data-act="solo" data-v="${id}" aria-pressed="${state.solo === id}" aria-busy="${soloWant === id}">${soloLabel(id)}</button>` : `<button class="btn" type="button" data-act="inst-more" data-v="${id}">${tr('자세히', 'More')}</button>`}</div></div>`;
  $('inst-strip').addEventListener('click', (e) => seek(xRatio(e) * state.parsed.durationSec));
  renderNow(true); markSeats(); drawInstStrip();
}
const xRatio = (e) => { const r = e.currentTarget.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
function pickInst(id) {
  if ((state.solo || soloWant) && state.solo !== id) setSolo(null);
  state.sel = id; renderInst(); drawStream();
}
// 악기 하나만 듣기. 그 악기의 소리를 다 받을 때까지는 전체 연주를 그대로 들려주고, 다 받으면 듣던 자리에서 바꾼다.
// 받으면서 자리를 옮기면 느린 연결에서 굳었다가 처음으로 돌아갔다(2026-12-24)
let soloWant = null;
const soloLabel = (id) => (state.solo === id ? tr('전체로 돌아가기', 'Back to everyone') : soloWant === id ? tr('소리 받는 중', 'Loading') : tr('이 악기만 크게', 'Bring it forward'));
async function setSolo(id) {
  if (!id) { const on = state.solo; soloWant = null; if (on) swapSolo(null, state.t, state.playing); else renderInst(); return; }
  if (state.solo === id || soloWant === id) return;
  const file = state.scoreName; soloWant = id; renderInst();
  const say = (pct) => { const b = document.querySelector('#inst-card [data-act="solo"]'); if (b && soloWant === id) b.textContent = `${tr(`소리 받는 중 ${pct}%`, `Loading ${pct}%`)}`; };
  const name = `solo-${file.replace(/\.midi?$/i, '')}--${id}.mp3`, own = PKG.ready(name), ok = own ? await own : window.Offline ? await window.Offline.prepareSolo(`/api/audio/${encodeURIComponent(name)}`, curKey(), say) : true; // own: 파일로 연 곡(openfile.js)
  if (soloWant !== id || state.scoreName !== file || state.mode !== 'orchestra') return; // 그사이 마음을 바꿨다
  soloWant = null; if (!ok) { toast(own ? tr('이 악기의 소리를 파일에서 읽지 못했습니다. 파일을 옮기거나 지웠다면 다시 열어 주세요.', 'Could not read this instrument’s sound from the file. If you moved or deleted the file, open it again.') : tr('이 악기의 소리를 아직 다 받지 못했습니다. 다시 누르면 받은 데부터 이어서 받습니다.', 'This instrument’s sound has not fully loaded. Press again to continue from where it stopped.'), 5000); renderInst(); return; }
  swapSolo(id, state.t, state.playing);
}
function swapSolo(id, t, play) { state.solo = id; soloWant = null; state.t = t; connectAudio(play, t); renderInst(); renderFrame(true); }
function playSample(id) { // 곡이 나오는 중이면 잠깐 멈췄다가 이어서
  const c = CAT[id]; if (!c) return;
  const resume = state.playing; if (resume) audioEl.pause();
  const src = `/api/audio/inst-${c.sound}.mp3`;
  sampleEl.onended = () => { if (resume && !state.playing) startAudio(); };
  const sorry = () => toast(tr('소리를 불러오지 못했습니다.', 'Could not load the sound.')); if (window.Trial) { const at = sampleEl.onended; window.Trial.sound(sampleEl, src).then((on) => on && sampleEl.onended === at && audioEl.paused && sampleEl.play()).catch(sorry); return; } // 받는 사이에 창을 닫았거나 곡을 다시 틀었으면 울리지 않는다
  sampleEl.src = src; sampleEl.play().catch(sorry);
}
function openInstSheet(id) {
  const c = CAT[id], m = c.photo && window.INSTRUMENT_PHOTOS[c.photo], from = (window.INSTRUMENT_SOUND_FROM || {})[c.family], songs = pieces().filter((p) => p.seen[id]).sort((a, b) => b.seen[id][0] - a.seen[id][0]);
  $('sheet-inst').innerHTML = `<div class="box scroll" style="--c:${c.tone}"><button class="x" type="button" data-act="sheet-close" aria-label="${tr('닫기', 'Close')}">${icon.x}</button>
    ${photo(id)}
    <div><h2>${esc(c.name)}</h2><span class="fam">${esc(c.fam)}${tr(` · ${esc(c.en)}`, '')}</span></div>
    <p>${esc(c.desc)}</p><div class="hint">${tr(`<b>귀로 찾는 힌트</b>${esc(c.hint)}`, `<b>What to listen for</b>${esc(c.hint)}`)}</div>
    <div class="btns"><button class="btn gold" type="button" data-act="sample" data-v="${id}">${icon.ear}${tr('소리 듣기', 'Hear it')}</button></div>
    ${c.standIn ? `<span class="credit">${tr(`이 악기의 음색 자료가 없어 비슷한 ${esc(c.standIn)} 음색으로 대신 들려줍니다.`, `There is no sample of this instrument here, so you will hear a similar sound: ${esc(c.standIn)}.`)}</span>` : ''}
    ${songs.length ? `<div><div class="lab">${tr('이 악기가 나오는 곡', 'Pieces with this instrument')}</div><div class="used">${songs.map((p) => `<button type="button" data-act="piece" data-v="${esc(p.id)}"><img src="${p.img}" alt="" />${esc(p.short)}</button>`).join('')}</div></div>` : `<span class="credit">${tr('아직 이 악기가 나오는 곡이 없습니다. 악보를 추가하면 여기에 모입니다.', 'No piece uses this instrument yet. Add a score and it will appear here.')}</span>`}
    ${m ? `<span class="credit">${tr(`사진 ${esc(m.by)} · ${esc(m.lic)}${m.note ? ` · ${esc(m.note)}` : ''} ·`, `Photo ${esc(m.by)} · ${esc(m.lic)}${m.note ? ` · ${esc(m.note)}` : ''} ·`)} <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${tr('위키미디어 공용', 'Wikimedia Commons')}</a></span>` : ''}${from ? `<span class="credit">${tr('소리', 'Sound')} ${esc(from.by)} · ${esc(from.lic)} · <a href="${esc(from.url)}" target="_blank" rel="noopener noreferrer">${tr('국악기 디지털 음원', 'Gugak digital sound')}</a></span>` : ''}</div>`;
  openSheet('sheet-inst');
}

// ===== 해설 · 메모 =====
function momentText() {
  const names = [...activeAt(state.t).entries()].sort((a, b) => b[1] - a[1]).map(([i]) => CAT[i].name);
  return `${mm(state.t)} · ${names.length ? names.slice(0, 2).join(' · ') + (names.length > 2 ? ` ${tr(`외 ${names.length - 2}`, `and ${names.length - 2} more`)}` : '') : tr('쉬는 순간', 'A moment of rest')}`;
}
// 쓰는 동안에는 state.rev = { id, title, text } 가 곡을 붙잡아, 다음 곡으로 넘어가도 처음 곡에 저장된다
function reviewHtml(p) {
  const e = state.rev, day = (t) => new Date(t).toLocaleDateString(tr.loc, { year: 'numeric', month: 'long', day: 'numeric' });
  if (e) return `<div class="form rev-f"><label for="rev-in">${tr(`${esc(e.title)} · 전체 감상`, `${esc(e.title)} · Overall impression`)}</label><textarea id="rev-in" rows="8" placeholder="${tr('다 듣고 난 뒤 무엇이 남았나요?', 'What stayed with you after listening?')}">${esc(e.text)}</textarea><div class="btns"><button class="btn" type="button" data-act="rev-cancel">${tr('취소', 'Cancel')}</button><button class="btn gold" type="button" data-act="rev-save">${tr('저장', 'Save')}</button></div></div>`;
  if (!p) return '';
  const r = reviewOf(p.id);
  return r ? `<div class="rev"><div class="r"><b>${tr('전체 감상', 'Overall impression')}</b><span>${day(r.at)}</span><button class="del" type="button" data-act="rev-edit">${tr('고치기', 'Edit')}</button></div><p>${esc(r.text)}</p></div>`
    : `<button class="btn rev-new" type="button" data-act="rev-edit">${tr('이 곡 전체 감상 쓰기', 'Write your overall impression')}</button>`;
}
// 쓰던 글은 이 기기에 임시로 남겨, 앱이 꺼졌다 켜져도 이어 쓴다
const REV_DRAFT = 'orchestra-review-draft';
function keepDraft() { try { if (state.rev) localStorage.setItem(REV_DRAFT, JSON.stringify(state.rev)); else localStorage.removeItem(REV_DRAFT); } catch (_) {} }
try { const d = JSON.parse(localStorage.getItem(REV_DRAFT)); if (d && d.id && d.text) state.rev = d; } catch (_) {}
document.addEventListener('input', (ev) => { if (ev.target.id === 'rev-in' && state.rev) { state.rev.text = ev.target.value; keepDraft(); } });
function editReview() { const p = pieceOf(state.scoreName); if (!p) return; const r = reviewOf(p.id); state.rev = { id: p.id, title: p.title, text: r ? r.text : '' }; renderNotes(); const e = $('rev-in'); if (e) { e.focus({ preventScroll: true }); e.setSelectionRange(e.value.length, e.value.length); } }
function saveReview() {
  const e = state.rev; if (!e) return; const text = $('rev-in').value.trim(), had = reviewOf(e.id);
  state.rev = null; keepDraft(); if (text || had) setReview(e.id, text);
  renderNotes(); toast(text ? `${tr(`${e.title}의 전체 감상을 저장했습니다.`, `Saved your overall impression of ${e.title}.`)}` : had ? tr('전체 감상을 지웠습니다.', 'Overall impression deleted.') : tr('적은 내용이 없어 저장하지 않았습니다.', 'There was nothing to save.'));
}
function renderNotes() {
  const wait = window.Texts && !state.store.essays[state.scoreName] && !window.Texts.ready(state.scoreName) ? window.Texts.wait((pieceOf(state.scoreName) || {}).id, 'empty') : '';
  const box = $('notes'), L = essays(), about = Boolean(window.Now && window.Now.can()), tale = about && state.tab === 'about', story = state.tab === 'story' || (state.tab === 'about' && !about), next = state.tab === 'next', qTop = $('q-list') ? $('q-list').scrollTop : null, keep = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : '';
  const draft = $('memo-in') ? $('memo-in').value : state.draft; state.draft = draft;
  const piece = pieceOf(state.scoreName), rev = piece && reviewOf(piece.id), nMemo = memos().length + (rev ? 1 : 0), el = keep ? document.activeElement : null, sel = el && el.setSelectionRange ? [el.selectionStart, el.selectionEnd, el.scrollTop] : null;
  if (state.rev && $('rev-in')) state.rev.text = $('rev-in').value;
  const mTop = $('memo-all') ? $('memo-all').scrollTop : 0, ab = $('about-all'), abTop = ab && about && ab.dataset.p === window.Now.key() ? ab.scrollTop : 0;
  const et = $('essay-t') ? $('essay-t').value : '', eb = $('essay-b') ? $('essay-b').value : '';
  box.innerHTML = `<div class="tabs"><div class="l"><button type="button" data-act="tab" data-v="story" aria-pressed="${story}">${tr('해설', 'Guide')}</button>${about ? `<button type="button" data-act="tab" data-v="about" aria-pressed="${tale}">${tr('곡 이야기', 'Story')}</button>` : ''}<button type="button" data-act="tab" data-v="memo" aria-pressed="${state.tab === 'memo'}">${tr(`메모${nMemo ? ` ${nMemo}` : ''}`, `Memos${nMemo ? ` ${nMemo}` : ''}`)}</button><button type="button" data-act="tab" data-v="next" aria-pressed="${next}">${tr('재생 목록', 'Queue')}</button></div>${state.layout === 'phone' ? `<button class="link" type="button" data-act="sheet-close">${tr('닫기', 'Close')}</button>` : ''}</div>` + (next ? queueHtml() : tale ? window.Now.html() : story ? `
    ${state.form ? `<div class="form"><label for="essay-t" id="essay-at">${tr(`${mm(state.t)}에 넣을 해설`, `Comment at ${mm(state.t)}`)}</label><input id="essay-t" type="text" placeholder="${tr('제목', 'Title')}" value="${esc(et)}" /><textarea id="essay-b" rows="3" placeholder="${tr('이 대목에서 무엇을 들으면 좋을까요?', 'What should someone listen for here?')}">${esc(eb)}</textarea><div class="btns"><button class="btn" type="button" data-act="essay-cancel">${tr('취소', 'Cancel')}</button><button class="btn gold" type="button" data-act="essay-save">${tr('저장', 'Save')}</button></div></div>` : ''}
    <div class="list scroll" id="pas-list">${L.map((p, i) => { const [a, b] = split(p.title); return `<div class="pas"><button type="button" data-act="go" data-v="${esc(p.time)}"><span class="tm">${mm(p.time)}</span><span><span class="tt">${esc(a)}</span><span class="ts">${esc(b)}</span></span></button><div class="bd">${esc(p.body)}<div class="bdl">${window.Here && window.Here.can() ? `<button class="here-go" type="button" data-act="here">${tr('여기 바꾸기', 'Change this part')}</button>` : ''}<button class="del" type="button" data-act="essay-del" data-v="${i}">${tr('이 해설 지우기', 'Delete this comment')}</button></div></div></div>`; }).join('')}</div>
    ${L.length ? '' : wait || `<p class="empty">${tr('해설을 모두 지웠습니다.', 'All comments are deleted.')}</p>`}
    ${state.form || wait ? '' : `<div class="tail">${L.length ? '' : `<button class="btn" type="button" data-act="essay-restore">${tr('기본 해설 다시 불러오기', 'Restore the original guide')}</button>`}<button class="btn" type="button" data-act="essay-new">${tr('지금 위치에 해설 추가', 'Add a comment here')}</button></div>`}` : `
    <div class="list scroll" id="memo-all">${reviewHtml(piece)}
    ${state.rev ? '' : `<div class="form"><label for="memo-in" id="memo-at">${esc(momentText())}</label><textarea id="memo-in" rows="3" placeholder="${tr('이 순간 무엇이 들리나요?', 'What do you hear right now?')}">${esc(draft)}</textarea><button class="btn gold" style="flex:none" type="button" data-act="memo-save">${tr('메모 남기기', 'Add memo')}</button></div>`}
    ${state.rev ? '' : `<div>${memos().map((m, i) => `<div class="memo"><div class="r"><button class="go" type="button" data-act="go" data-v="${esc(m.time)}">${mm(m.time)} · ${esc(m.insts)}</button>${window.Marks ? window.Marks.tag(m) : ''}<button class="del" type="button" data-act="memo-del" data-v="${i}">${tr('지우기', 'Delete')}</button></div><p>${esc(m.text)}</p>${window.Marks ? window.Marks.extra(m) : ''}</div>`).join('') || `<p class="empty">${tr('듣는 순간에 남긴 메모가 아직 없습니다. 메모를 남기면 그 순간의 시각과 연주 중인 악기가 함께 적힙니다.', 'No memos yet. When you add one, the time and the instruments playing are written down with it.')}</p>`}</div>`}</div>
    ${nMemo && !state.rev ? `<div class="tail"><button class="btn" type="button" data-act="memo-copy">${tr('메모 모두 복사', 'Copy all memos')}</button></div>` : ''}`);
  if (next) Playlist.settle($('q-list'), qTop);
  if ($('memo-all')) $('memo-all').scrollTop = mTop; if ($('about-all')) $('about-all').scrollTop = abTop;
  if (keep && $(keep)) { const e = $(keep); e.focus({ preventScroll: true }); if (e.setSelectionRange && sel) { e.setSelectionRange(sel[0], sel[1]); e.scrollTop = sel[2]; } }
  nowKey = null; renderNow(true); if (window.Marks) window.Marks.badge();
}
function saveEssay() {
  const title = $('essay-t').value.trim(), body = $('essay-b').value.trim();
  if (!title || !body) { toast(tr('제목과 내용을 모두 적어 주세요.', 'Please fill in both the title and the text.')); return; }
  if (!state.store.essays[state.scoreName] && window.Texts && !window.Texts.ready(state.scoreName)) { window.Texts.file(state.scoreName); toast(LATE, 5000); return; } // 적던 글은 그대로 둔다
  const item = { id: newId(), time: Math.round(state.t), title, body };
  $('essay-t').value = ''; $('essay-b').value = ''; state.form = false;
  mutateStore('essays', state.scoreName, (l) => withItem(l, item, false));
  renderNotes(); drawMap();
}
function saveMemo() {
  const text = $('memo-in').value.trim(); if (!text) return;
  const insts = [...activeAt(state.t).keys()].map((id) => CAT[id].name).slice(0, 3).join(' + ') || tr('전체 감상', 'Overall impression');
  const item = { id: newId(), time: Math.round(state.t * 10) / 10, insts, text };
  $('memo-in').value = ''; state.draft = '';
  mutateStore('memos', state.scoreName, (l) => withItem(l, item, true)); renderNotes();
}
async function copyMemos() {
  const p = pieceOf(state.scoreName), md = `${tr(`## ${window.Noon ? window.Noon.head : ''}${p ? p.title : state.scoreName} 감상 메모\n\n${p && reviewOf(p.id) ? `${reviewOf(p.id).text}\n\n` : ''}`, `## ${window.Noon ? window.Noon.head : ''}${p ? p.title : state.scoreName} listening memos\n\n${p && reviewOf(p.id) ? `${reviewOf(p.id).text}\n\n` : ''}`)}` + memos().map((m) => `- **[${mm(m.time)} · ${m.insts}]** ${m.text}`).join('\n');
  try { await navigator.clipboard.writeText(md); toast(tr('메모를 복사했습니다.', 'Memos copied.')); } catch (e) { toast(tr('이 브라우저에서는 복사할 수 없습니다.', 'This browser cannot copy.')); }
}

// ===== 앨범 =====
const libTabs = [['lists', tr('목록', 'Lists')], ['album', tr('앨범', 'Albums')], ['comp', tr('작곡가', 'Composers')], ['inst', tr('악기', 'Instruments')], ['time', tr('시간', 'Length')]];
const faces = (p) => { const A = [...new Map(p.files.map(([f]) => LIB.versionOf(f)).filter((v) => v.kind === 'agent').map((v) => [v.agent, v])).values()]; return A.length ? `<span class="faces" role="img" aria-label="${tr(`${A.map((v) => v.label).join(', ')} 있음`, `Has ${A.map((v) => v.label).join(', ')}`)}">${A.map((v) => `<span>${v.icon}</span>`).join('')}</span>` : ''; };
const offBadge = (p) => { const on = window.Offline && p.files.some(([f]) => window.Offline.isSaved(f)); return on ? `<span class="off-dot" aria-label="${tr('기기에 저장됨', 'Saved on this device')}">${window.Offline.svg.ok}</span>` : ''; };
const album = (p, cur) => `<button class="alb ${cur ? 'cur' : ''}" type="button" data-act="piece" data-v="${esc(p.id)}" ${cur ? 'aria-current="true"' : ''}><span class="cv">${p.img ? `<img src="${p.img}" alt="" />` : '<span class="plus"></span>'}${offBadge(p)}${faces(p)}</span><span><span class="n">${esc(p.short)}</span><span class="s">${esc(p.who)}${p.dur ? ` · ${mm(p.dur)}` : ''}</span></span></button>`;
const strip = (bits, c) => { let d = ''; for (let i = 0; i < bits.length; i++) if (bits[i] === '1') { let j = i; while (bits[j + 1] === '1') j++; d += `M${i} 0h${j - i + 1}v10h-${j - i + 1}z`; i = j; } return `<svg class="strip" viewBox="0 0 90 10" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="${c}"/></svg>`; };
function libraryHtml() {
  const V = state.lib, P = pieces(), curP = pieceOf(state.scoreName), isCur = (p) => curP && !V.fresh && p.id === curP.id;
  if (V.view === 'find') return Finder.html();
  if (V.view === 'attach' && window.Noon) return window.Noon.html(P.find((p) => p.id === V.piece) || P[0]);
  if (V.view === 'plist') return plistHtml();
  if (V.view === 'padd') return paddHtml();
  if (V.view === 'pgone') return pgoneHtml();
  if (V.view === 'piece') return pieceHtml(P.find((p) => p.id === V.piece) || PKG.piece(V.piece) || P[0]);
  if (V.view === 'person') return AB.personHtml(V); // 작곡가(about.js)
  if (V.view === 'manual') return `<div class="lib"><div class="lib-h"><button class="back" type="button" data-act="lib-back">${icon.back}${tr('음악', 'Music')}</button></div><div class="body scroll"><h1 class="mh">${tr('사용 설명서', 'Manual')}</h1>${window.Manual.html()}</div></div>`;
  if (V.view === 'settings') return `<div class="lib"><div class="lib-h"><button class="back" type="button" data-act="lib-back">${icon.back}${tr('음악', 'Music')}</button></div><div class="body scroll"><h1 class="mh">${tr('설정', 'Settings')}</h1>${window.Settings.html()}</div></div>`;
  if (V.view === 'guide') return `<div class="lib"><div class="lib-h"><button class="back" type="button" data-act="lib-back">${icon.back}${tr('악기', 'Instruments')}</button></div><div class="sub"><h1 style="font-size:22px">${tr('악기 도감', 'Instrument guide')}</h1><span class="lab" style="margin:0">${tr(`${window.INSTRUMENT_ORDER.length}종`, `${tr.n(window.INSTRUMENT_ORDER.length, 'instrument')}`)}</span></div><div class="body scroll">${[[tr('현악기', 'Strings'), (c) => c.row === 1 && c.family !== '밴드 악기'], [tr('목관악기', 'Woodwinds'), (c) => c.row === 2], [tr('금관악기', 'Brass'), (c) => c.row === 3], [tr('타악기', 'Percussion'), (c) => c.family === '타악기'], [tr('건반 · 성악', 'Keyboards · Voices'), (c) => c.family === '건반악기' || c.family === '성악' || c.id === 'solo_piano'], [tr('밴드 악기', 'Band instruments'), (c) => c.family === '밴드 악기'], [tr('국악기', 'Korean instruments'), (c) => c.family === '국악기', window.Ear ? `<button class="link" type="button" data-act="ear-open">${tr('귀 뜨기', 'Ear quiz')}</button>` : ''], [tr('협주 독주자', 'Soloists'), (c) => c.row === 0 && c.id !== 'solo_piano' && c.family !== '국악기']].map(([n, f, link]) => `<div class="grp">${link ? `<div class="sub"><h2>${n}</h2>${link}</div>` : `<h2>${n}</h2>`}<div class="guide">${window.INSTRUMENT_ORDER.filter((id) => f(CAT[id])).map((id) => `<button type="button" data-act="inst-more" data-v="${id}">${photo(id) || `<span class="ph none">${tr('사진 없음', 'No photo')}</span>`}<span class="n">${esc(CAT[id].name)}</span></button>`).join('')}</div></div>`).join('')}</div></div>`;
  let body = '';
  if (V.view === 'lists') body = listsBody();
  else if (V.view === 'album' || V.view === 'time') {
    const G = V.view === 'album' ? [['', Sort.albums(P)]] : [[tr('5분 안', 'Under 5 min'), P.filter((p) => p.dur < 300)], [tr('10분 안', 'Under 10 min'), P.filter((p) => p.dur >= 300 && p.dur < 600)], [tr('10분 넘게', 'Over 10 min'), P.filter((p) => p.dur >= 600)]].filter(([, l]) => l.length);
    body = `<div class="body scroll">${G.map(([n, l]) => `<div class="grp">${n ? `<h2>${n}</h2>` : Sort.row('all', l.length, `${tr(`${l.length}곡`, `${tr.n(l.length, 'piece')}`)}`)}<div class="grid">${l.map((p) => album(p, isCur(p))).join('')}${n ? '' : `<button class="alb" type="button" data-act="add-music"><span class="plus">${icon.plus}</span><span><span class="n" style="font-weight:400">${tr('음악 추가', 'Add music')}</span><span class="s">${window.Trial ? tr('곡 파일', 'Piece file') : tr('곡 파일 · MIDI 악보', 'Piece file · MIDI score')}</span></span></button>`}</div></div>`).join('')}</div>`;
  } else if (V.view === 'comp') {
    const by = new Map(); P.forEach((p) => { const k = p.who; if (!by.has(k)) by.set(k, []); by.get(k).push(p); });
    body = `<div class="body scroll" style="gap:0">${[...by.values()].sort((a, b) => (a[0].years ? a[0].years[0] : 9999) - (b[0].years ? b[0].years[0] : 9999)).map((l) => `<div class="comp"><h2 data-who="${esc(l[0].who)}">${AB.head(l[0])}</h2><div class="rows">${l.map((p) => { const n = Object.keys(p.act), one = n.length === 1; return `<button class="row ${isCur(p) ? 'cur' : ''}" type="button" data-act="piece" data-v="${esc(p.id)}"><img src="${p.img}" alt="" /><span class="c"><span class="n">${esc(p.short)}</span><span class="s">${mm(p.dur)}${n.length ? ` · ${one ? `${tr(`${CAT[n[0]].name} 독주`, `${CAT[n[0]].name.replace(/^Solo /, '')} solo`)}` : `${tr(`악기 ${n.length}종`, `${tr.n(n.length, 'instrument')}`)}`}` : ''}</span></span></button>`; }).join('')}</div></div>`).join('')}${AB.others()}</div>`;
  } else {
    const used = new Set(P.flatMap((p) => Object.keys(p.seen))), ids = window.INSTRUMENT_ORDER.filter((id) => used.has(id));
    if (!used.has(V.inst) && ids.length) V.inst = ids[0];
    const c = CAT[V.inst], hits = P.filter((p) => p.seen[V.inst]).sort((a, b) => b.seen[V.inst][0] - a.seen[V.inst][0]);
    body = `<div class="body scroll"><div class="picks" role="group" aria-label="${tr('악기 고르기', 'Choose an instrument')}">${[4, 3, 2, 1, 0].map((r) => ids.filter((id) => CAT[id].row === r)).filter((l) => l.length).map((l) => `<div>${l.map((id) => `<button type="button" data-act="pick" data-v="${id}" aria-pressed="${id === V.inst}" aria-label="${esc(CAT[id].name)}" style="--c:${CAT[id].tone}">${esc(CAT[id].short)}</button>`).join('')}</div>`).join('')}</div>
      <div class="sub"><h2><span style="color:${c.tone}">${esc(c.name)}</span> ${tr(`나오는 곡 ${hits.length}`, `· ${tr.n(hits.length, 'piece')}`)}</h2><button class="link" type="button" data-act="guide">${tr('악기 도감', 'Instrument guide')}</button></div>
      ${hits.map((p) => `<button class="row ${isCur(p) ? 'cur' : ''}" type="button" data-act="piece" data-v="${esc(p.id)}"><img src="${p.img}" alt="" /><span class="c"><span class="top"><span class="n">${esc(p.short)}</span><span class="s">${tr(`${mm(p.seen[V.inst][0])} 연주`, `Plays for ${mm(p.seen[V.inst][0])}`)}</span></span>${strip(p.seen[V.inst][1], c.tone)}<span class="s">${esc(p.who)}</span></span></button>`).join('')}</div>`;
  }
  const grid = V.view === 'album' || V.view === 'time', tabs = `<div class="ltabs" role="tablist" aria-label="${tr('묶어 보는 방법', 'How to group')}">${libTabs.map(([k, n]) => `<button role="tab" type="button" data-act="lib-tab" data-v="${k}" aria-selected="${V.view === k}">${n}</button>`).join('')}</div>`;
  const rail = state.layout === 'pc' && !state.home; // PC 왼쪽 칸은 좁아서 찾기와 묶음만. 첫 화면은 이어 듣기와 새 곡 아래에 묶음 단추가 붙어 다닌다
  if (!rail) body = body.replace(/^(\s*<div class="body scroll[^>]*>)/, `$1${Finder.home().replace(/\$/g, '$$$$')}<div class="tabwrap">${tabs}</div>`);
  return `<div class="lib ${V.big ? 'big' : ''} ${(V.view === 'comp') && state.layout.startsWith('pad') ? 'two' : ''}"><div class="lib-h"><h1>${tr('음악', 'Music')}</h1><div class="r"><button class="sz" type="button" data-act="add-music" aria-label="${tr('음악 추가', 'Add music')}" title="${tr('음악 추가', 'Add music')}"><svg class="q" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.500v13M3.500 10h13"/></svg></button><button class="sz" type="button" data-act="manual" aria-label="${tr('사용 설명서', 'Manual')}" title="${tr('사용 설명서', 'Manual')}"><svg class="q" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.600"/><path d="M7.700 7.900a2.350 2.350 0 1 1 3.500 2.050c-.8.45-1.200.9-1.200 1.750"/><path d="M10 14.150v.05"/></svg></button><button class="sz" type="button" data-act="settings" aria-label="${tr('설정', 'Settings')}" title="${tr('설정', 'Settings')}"><svg class="q" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h8M15 6h2M3 14h2M9 14h8"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/></svg></button>${Sync.button()}${grid ? `<button class="sz" type="button" data-act="lib-size" aria-label="${V.big ? tr('작게 많이 보기', 'Smaller covers') : tr('크게 보기', 'Larger covers')}"><svg viewBox="0 0 20 20">${V.big ? '<path d="M2 2h4v4H2zM8 2h4v4H8zM14 2h4v4h-4zM2 8h4v4H2zM8 8h4v4H8zM14 8h4v4h-4zM2 14h4v4H2zM8 14h4v4H8zM14 14h4v4h-4z"/>' : '<rect x="2" y="2" width="7" height="7" rx="1.5"/><rect x="11" y="2" width="7" height="7" rx="1.5"/><rect x="2" y="11" width="7" height="7" rx="1.5"/><rect x="11" y="11" width="7" height="7" rx="1.5"/>'}</svg></button>` : ''}${V.fresh ? '' : `<button class="link lib-close" type="button" data-act="sheet-close">${tr('닫기', 'Close')}</button>`}</div></div>
    ${Finder.button()}${rail ? tabs : ''}${body}
    ${miniHtml()}</div>`;
}
const closeBtn = () => (state.lib.fresh ? '' : `<button class="link lib-close" type="button" data-act="sheet-close">${tr('닫기', 'Close')}</button>`); // 듣던 곡이 있으면 곡·작곡가 화면에서도 연주 화면으로 한 번에
function pieceHtml(p) {
  const V = state.lib, on = (f, r) => state.scoreName === f && (r ? state.rec && state.rec.id === r : !state.rec), names = { 0: tr('독주', 'Solo'), 1: tr('현악', 'Strings'), 2: tr('목관', 'Woodwinds'), 3: tr('금관', 'Brass'), 4: tr('타악', 'Percussion') };
  const ids = window.INSTRUMENT_ORDER.filter((id) => p.act[id]), tone = { ...ROW_TONE }, piano = ids.includes('solo_piano') && state.pianoPresets.length > 1, main = p.files[0][0], pf = p.files.find(([f]) => f === state.scoreName) || p.files[0];
  const cnt = (f) => Object.keys((state.data[f] || {}).act || {}).length;
  const verGroup = (name, note, rows) => rows.length ? `<section class="vg"><h2>${name}<span>${note}</span></h2>${rows.join('')}</section>` : '';
  const verRow = ([f, n, s]) => { const v = LIB.versionOf(f), off = window.Offline && window.Offline.info(f), sub = [s, cnt(f) > 1 && !/\d+악기|\d+ instruments/.test(s) ? `${tr(`악기 ${cnt(f)}종`, `${tr.n(cnt(f), 'instrument')}`)}` : '', v.work ? `${tr(`작업 ${v.work}`, `by ${v.work}`)}` : '', off ? `${tr(`저장됨 ${window.Offline.fmtMB(off.bytes)}`, `Saved ${window.Offline.fmtMB(off.bytes)}`)}` : ''].filter(Boolean).join(' · ');
    const an = (AB.tabbed(p) && twinName(p, f)) || p.title, nm = v.kind === 'agent' ? `${an} (${v.who})` : n; // 이야기가 있는 곡은 제목 대신 버전의 이름
    return `<div class="ver ${on(f) ? 'on' : ''}"><button type="button" data-act="listen" data-v="${esc(f)}">${icon.play}<span class="c"><span class="n">${v.kind === 'agent' ? `${esc(an)}<span class="by">(${esc(v.who)})</span>` : esc(n)}</span><span class="s">${esc(sub)}</span></span><span class="len">${mm((state.data[f] || {}).dur)}</span></button>${window.Offline ? window.Offline.btnHtml(f, nm) : ''}${heartBtn(f, nm)}${moreBtn(f, nm)}</div>`; };
  const rev = reviewOf(p.id) ? `<div class="rev"><div class="r"><b>${tr('전체 감상', 'Overall impression')}</b></div><p>${esc(reviewOf(p.id).text)}</p></div>` : '', vers = `<div class="vers">${verGroup(tr('에이전트 버전', 'Agent versions'), tr('빠르기와 호흡을 에이전트가 정한 연주', 'An AI agent chose the tempo and phrasing'), p.files.filter(([f]) => LIB.versionOf(f).kind === 'agent').map(verRow))}
    ${verGroup(tr('오리지널', 'As written'), tr('해석을 더하지 않고 악보를 옮긴 연주', 'The score as it is, with no added interpretation'), p.files.filter(([f]) => LIB.versionOf(f).kind === 'score').map(verRow))}
    ${verGroup(tr('내 버전', 'My versions'), tr('여기 바꾸기로 고친 연주', 'Versions you made with Change this part'), p.files.flatMap(([f]) => recordings(f).filter((r) => r.kind === 'mine' && !isGone(`${f}|${r.id}`)).map((r) => `<div class="ver ${on(f, r.id) ? 'on' : ''}"><button type="button" data-act="listen" data-v="${esc(f)}" data-rec="${esc(r.id)}">${icon.play}<span class="c"><span class="n">${esc(r.label)}</span><span class="s">${tr(`바꾼 곳 ${r.patches.filter((x) => x.on !== false).length}${r.patches.some((x) => x.on === false) ? ` ${tr(`· 꺼 둔 곳 ${r.patches.filter((x) => x.on === false).length}`, `${r.patches.filter((x) => x.on === false).length} turned off`)}` : ''}`, `Changes ${r.patches.filter((x) => x.on !== false).length}${r.patches.some((x) => x.on === false) ? ` ${tr(`· 꺼 둔 곳 ${r.patches.filter((x) => x.on === false).length}`, `${r.patches.filter((x) => x.on === false).length} turned off`)}` : ''}`)}</span></span><span class="len">${mm(r.audioDuration)}</span></button>${window.Offline ? window.Offline.btnHtml(`${f}|${r.id}`, r.label) : ''}${heartBtn(`${f}|${r.id}`, r.label)}${moreBtn(`${f}|${r.id}`, r.label)}<button class="del" type="button" data-act="rec-del" data-v="${esc(f)}" data-rec="${esc(r.id)}">${tr('지우기', 'Delete')}</button></div>`)))}
    ${verGroup(tr('실제 연주', 'Recordings'), tr('사람이 연주한 녹음', 'Played by people'), p.files.filter(([f]) => LIB.versionOf(f).kind === 'real').map(verRow).concat(p.files.flatMap(([f]) => recordings(f).filter((r) => r.kind !== 'mine' && !isGone(`${f}|${r.id}`)).map((r) => `<div class="ver ${on(f, r.id) ? 'on' : ''}"><button type="button" data-act="listen" data-v="${esc(f)}" data-rec="${esc(r.id)}">${icon.play}<span class="c"><span class="n">${esc(r.label)}</span></span><span class="len">${mm(r.audioDuration)}</span></button>${window.Offline ? window.Offline.btnHtml(`${f}|${r.id}`, r.label) : ''}${heartBtn(`${f}|${r.id}`, r.label)}${moreBtn(`${f}|${r.id}`, r.label)}<button class="del" type="button" data-act="rec-del" data-v="${esc(f)}" data-rec="${esc(r.id)}">${tr('지우기', 'Delete')}</button></div>`))))}
    ${window.Trial ? '' : `<div class="ver add"><button type="button" data-act="rec-add" aria-expanded="${V.adding}">${icon.plus}<span class="c"><span class="n" style="font-weight:400">${tr('실제 연주 추가', 'Add a recording')}</span></span></button></div>`}</div>

    ${V.job ? `<div class="job" role="status">${esc(V.job)}</div>` : ''}
    ${piano ? `<div><div class="lab">${tr('피아노 소리', 'Piano sound')}</div>${pf[3] ? `<p style="margin:0;font-size:14px">${tr(`${esc(pf[3])} 한 가지`, `${esc(pf[3])} only`)}</p>` : `<div class="chips">${state.pianoPresets.filter((x) => !p.pkg || (metaOf(pf[0]).synthByPiano || {})[x.key]).map((x) => `<button type="button" data-act="preset" data-v="${x.key}" data-f="${esc(pf[0])}" aria-pressed="${state.preset === x.key}">${esc(x.label)}</button>`).join('')}</div>`}</div>` : ''}
    ${ids.length ? `<dl class="fams" style="margin:0">${[1, 2, 3, 4, 0].map((r) => [r, ids.filter((id) => CAT[id].row === r)]).filter(([, l]) => l.length).map(([r, l]) => `<div><dt style="color:${tone[r]}">${names[r]}</dt><dd style="margin:0">${l.map((id) => `<button type="button" data-act="inst-more" data-v="${id}">${esc(CAT[id].name)}</button>`).join('')}</dd></div>`).join('')}</dl>` : ''}
    ${window.Noon ? window.Noon.button(p) : ''}`;
  return `<div class="lib"><div class="lib-h"><button class="back" type="button" data-act="lib-back">${icon.back}${V.from === 'find' ? tr('찾기', 'Search') : tr('음악', 'Music')}</button>${closeBtn()}</div><div class="body scroll"><div class="det">
    <div class="hero">${p.img ? `<span class="cv"><img src="${p.img}" alt="${tr(`${esc(p.title)}의 모든 음표를 한 바퀴로 감아 그린 표지`, `A cover that winds every note of ${esc(p.title)} into one circle`)}" /><canvas id="hero-cv" data-v="${esc(p.id)}" aria-hidden="true"></canvas></span>` : ''}<div>${AB.title(p)}<p>${AB.hero(p)}${p.dur ? ` · ${mm(p.dur)}` : ''}</p>${AB.copyOf(p)}</div></div>
    ${AB.tabbed(p) ? AB.html(p, rev, vers) : rev + vers}
  </div></div></div>`;
}

// 대목 해설이 있는 버전인지(빈 안내 해설은 치지 않는다), 버전의 이름, 글 자르기
function docentOf(file) { const l = state.store.essays[file] || DEFAULT_ESSAYS[file]; return l && l.length ? [...l].sort((a, b) => a.time - b.time) : null; }
const fileLabel = (p, f) => { const v = LIB.versionOf(f); return v.kind === 'agent' ? twinName(p, f) || v.label : (p.files.find(([x]) => x === f) || [])[1] || ''; };
const cutText = (t, max) => { const s = t.replace(/\s+/g, ' ').trim(); if (s.length <= max) return s; const c = s.slice(0, max), k = Math.max(c.lastIndexOf('. '), c.lastIndexOf('다.')); return k > 60 ? c.slice(0, k + (c[k] === '다' ? 2 : 1)) : `${c.slice(0, max - 1)}…`; };
let libScroll = {};
function renderLibrary() {
  const host = state.layout === 'pc' && !state.home ? $('rail') : $('sheet-lib');
  if (host.id === 'sheet-lib' && host.hidden) return;
  if (state.lib.view === 'find' && host.querySelector('#find-q')) { Finder.paint(); const m = host.querySelector('.mini'); if (m) m.outerHTML = miniHtml(); return; } // 치는 중인 칸은 다시 그리지 않는다
  const V = state.lib, key = V.view === 'plist' || V.view === 'padd' ? `${V.view}|${V.pl}` : `${V.view}|${V.piece}`, old = host.querySelector('.body'); if (old && host._key) libScroll[host._key] = old.scrollTop;
  const yt = $('yt') ? $('yt').value : '';
  host.innerHTML = libraryHtml(); host._key = key;
  const b = host.querySelector('.body'); if (b) b.scrollTop = libScroll[key] || 0;
  if (yt && $('yt')) $('yt').value = yt;
}
// 앱을 열면 앨범이 첫 화면이다. PC에서는 왼쪽 앨범 칸 대신 화면 전체에 펼친다
function openHome() {
  state.home = true; state.lib.view = state.lib.tab || 'album'; $('rail').innerHTML = '';
  openSheet('sheet-lib'); renderLibrary();
}
function goLib(patch) { Object.assign(state.lib, patch); renderLibrary(); }
function showPiece(id) { if (state.lib.view === 'find') Finder.keep(); libScroll[`piece|${id}`] = 0; closeSheet('sheet-inst'); goLib({ view: 'piece', piece: id, ab: '', abAll: false, adding: false, from: state.lib.view === 'find' || (state.lib.view === 'piece' && state.lib.from === 'find') ? 'find' : '' }); if (state.layout !== 'pc') { openSheet('sheet-lib'); renderLibrary(); } }

async function addRecording(file, start) {
  try {
    const json = await start(); if (!json.ok) throw new Error(tr.said(json.error) || tr('요청하지 못했습니다.', 'The request failed.'));
    const job = await pollJob(json.jobId, (j) => { state.lib.job = j.status === 'downloading' ? tr('연주를 내려받고 있습니다.', 'Downloading the performance.') : tr('지휘자의 빠르기에 악보를 맞추고 있습니다. 1분쯤 걸립니다.', 'Matching the score to the conductor’s tempo. This takes about a minute.'); renderLibrary(); });
    await loadStore(); state.lib.job = null; state.lib.adding = false; toast(tr('연주를 더했습니다. 눌러서 들어 보세요.', 'The performance is added. Press it to listen.')); renderLibrary(); return job;
  } catch (e) { state.lib.job = `${tr(`더하지 못했습니다. ${e.message}`, `Could not add it. ${e.message}`)}`; renderLibrary(); }
}
async function choosePreset(key, file) {
  if (file !== state.scoreName || state.mode !== 'orchestra') await openScore(file, { at: 0 });
  const ready = (metaOf(file).synthByPiano || {})[key];
  if (!ready) { await makeSound(key); return; }
  const was = state.playing; state.preset = key; state.solo = null; remember({ preset: key }); connectAudio(was, state.t); renderInst(); renderLibrary();
}
async function uploadMidi(file) {
  if (window.Trial) { toast(`${tr(`MIDI 악보로 소리를 만드는 일은 ${window.Trial.ONLY}`, `To turn a MIDI score into sound, use the installed edition.`)}`, 5000); return; }
  toast(tr('악보를 올리고 있습니다.', 'Uploading the score.'), 0);
  try {
    const json = await (await fetch(`/api/scores/upload?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: await file.arrayBuffer() })).json();
    if (!json.ok) throw new Error(tr.said(json.error) || tr('악보를 올리지 못했습니다.', 'Could not upload the score.'));
    await loadScoreList(); await fillMissing(); await openScore(json.name, { at: 0 }); closeSheet('sheet-lib'); renderLibrary();
    if (!orchestraFile()) await makeSound(); else toast(tr('악보를 더했습니다.', 'The score is added.'));
  } catch (e) { toast(e.message, 6000); }
}

// ===== 덮는 화면 =====
let lastFocus = null;
function openSheet(id) {
  const s = $(id); if (!s.hidden) return;
  lastFocus = document.activeElement; s.hidden = false; document.body.classList.add('covered');
  const f = s.querySelector('.box,.lib,#notes'); if (f) { f.tabIndex = -1; f.style.outline = 'none'; f.focus({ preventScroll: true }); }
}
function closeSheet(id) { const s = $(id); if (s.hidden) return; s.hidden = true; if (id === 'sheet-lib' && state.home) { state.home = false; state.lib.fresh = false; if (state.layout === 'pc') { s.innerHTML = ''; renderLibrary(); } if (window.Clip) window.Clip.place(); } if (id === 'sheet-inst') { sampleEl.pause(); if (sampleEl.onended) sampleEl.onended(); sampleEl.onended = null; } if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); }
function closeTop() { if (window.Ask && window.Ask.on) { window.Ask.close(); return true; } if (window.Marks && window.Marks.on) { window.Marks.close(); return true; } const s = ['sheet-menu', 'sheet-inst', 'sheet-notes', 'sheet-lib'].find((x) => !$(x).hidden); if (s) closeSheet(s); return Boolean(s); }

// ===== 화면 크기에 맞춘 배치 =====
const layoutNow = () => (window.Ready ? window.Ready.shape() : 'phone'); // 나누는 자리는 ready.js 한곳에만 둔다
function applyFlow() { // 원형 보기는 악보 자리를 넓히고 무대를 줄인다
  const c = isRing(), box = $('ring-seg'); document.body.dataset.flow = c ? 'circle' : state.streamStyle === 'fall' || isJacket() ? 'fall' : 'line'; document.body.dataset.fstage = stageOn() ? '1' : '0'; box.hidden = !c; document.body.dataset.jacket = isJacket() ? '1' : '0';
  $('scene-seg').hidden = state.streamStyle !== 'fall' || spec.on || Boolean(window.Seats && window.Seats.on);
  if (!full.on) { const s = $('stream'), top = `${s.offsetTop + 8}px`, right = s.offsetParent ? s.offsetParent.clientWidth - s.offsetLeft - s.offsetWidth + 8 : 8; $('full-btn').style.top = box.style.top = top; $('full-btn').style.right = `${right}px`; $('scene-seg').style.top = top; $('scene-seg').style.right = box.style.right = `${right + 46 + (window.Seats ? window.Seats.button(top, right + 46) : 0)}px`; }
  if (window.Ask) window.Ask.place();
  $('stream').setAttribute('aria-label', c ? (state.streamStyle === 'spiral' ? tr('아래에서 울린 뒤 가운데로 감겨 들어가는 음표. 누르면 그 순간으로 이동', 'Notes sound at the bottom, then wind into the center. Press to jump to that moment') : tr('가운데서 태어나 밖으로 퍼지는 음표. 누르면 그 순간으로 이동', 'Notes are born in the center and spread outward. Press to jump to that moment')) : isJacket() ? tr('연주에 맞춰 떨리는 앨범 표지. 누르면 그 음이 울리는 순간으로 이동', 'An album cover that trembles with the performance. Press to jump to the moment that note sounds') : window.Seats && window.Seats.on ? tr('고른 자리에서 본 무대. 끌면 고개를 돌리고, 악기를 누르면 설명이 나옵니다', 'The stage from your seat. Drag to look around, or press an instrument to read about it') : spec.on ? tr('이 곡에만 있는 스페셜 무대', 'A special stage made only for this piece') : state.streamStyle === 'fall' ? tr('음악에 맞춰 움직이는 풍경', 'Scenery that moves with the music') : tr('다가오는 음표. 누르면 그 순간으로 이동', 'Notes on their way. Press to jump to that moment'));
  if (state.parsed) buildStage();
}
function applyLayout() {
  const L = layoutNow(), changed = L !== state.layout; state.layout = L;
  document.body.dataset.layout = L; document.body.dataset.short = window.innerHeight < 500 ? '1' : '0'; document.body.dataset.canside = canSide() ? '1' : '0'; Tiny.auto(); if (full.side && !canSide()) { setFull(true, 'stage'); return; }
  if (changed) {
    const notes = $('notes');
    if (L === 'phone') { $('sheet-notes').append(notes); } else { $('sheet-notes').hidden = true; $('side').append(notes); }
    if (L === 'pc' && !state.home) { $('sheet-lib').hidden = true; $('sheet-lib').innerHTML = ''; } else $('rail').innerHTML = '';
    if (state.scoreName) renderHead(); renderNotes(); renderLibrary(); renderInst();
  }
  applyFlow(); if (state.parsed) renderFrame(true);
}

// ===== 누르기 =====
// 지우기는 두 번 눌러야 한다 (잘못 눌러 글이 사라지지 않게)
function sure(el, label) {
  if (el.dataset.sure === '1') return true;
  el.dataset.sure = '1'; el.textContent = tr('한 번 더 누르면 지웁니다', 'Press again to delete');
  setTimeout(() => { if (el.isConnected) { el.dataset.sure = ''; el.textContent = label; } }, 3000);
  return false;
}
const actions = {
  ...playerActions, ...AB.acts, ...(window.Now ? window.Now.acts : {}), ...(window.Marks ? window.Marks.acts : {}), ...(window.Start ? window.Start.acts : {}), ...(window.Settings ? window.Settings.acts : {}), ...(window.Tour ? window.Tour.acts : {}), ...(window.Two ? window.Two.acts : {}), ...(window.Ear ? window.Ear.acts : {}), // 목록·이어 듣기·반복 (player.js), 곡 이야기 (about.js), 지금 곡 (now.js), 고칠 곳 표시 (marks.js)
  'open-library': () => { if (state.layout === 'pc') { openHome(); return; } state.lib.view = state.lib.tab; openSheet('sheet-lib'); renderLibrary(); },
  'sheet-close': (v, el) => closeSheet(el.closest('.sheet') ? el.closest('.sheet').id : 'sheet-lib'),
  special: () => setSpecial(!spec.on), ask: () => window.Ask.open(), clip: () => window.Clip.open(), 'ask-no': () => window.Ask.close(), 'ask-clear': () => window.Ask.clear(), seats: () => { if (window.Seats.on) window.Seats.close(); else window.Seats.open(); if (anyFull()) showUi(true); }, 'seat-walk': () => window.Seats.walk(), 'seat-pick': (v) => { window.Seats.pick(v); if (anyFull()) showUi(true); },
  style: (v) => { if (window.Seats && window.Seats.on) window.Seats.close(true); if (spec.on) { spec.on = false; document.body.dataset.special = '0'; state.streamStyle = spec.prev; scene.key = ''; full.key = ''; } if (v === 'ring') v = isRing() ? state.streamStyle : recall().ring || 'spiral'; state.streamStyle = v; remember(isRing() ? { style: v, ring: v } : { style: v }); applyFlow(); renderHead(); renderFrame(true); },
  scene: (v) => { remember({ scene: { ...(recall().scene || {}), [sceneClass()]: v } }); buildStage(); renderFrame(true); full.key = ''; },
  full: () => setFull(true), 'full-exit': () => setFull(false), 'full-tap': () => { if (Playlist.on) { Playlist.open(false); showUi(true); } else showUi(!full.ui); }, 'full-kind': (v) => { remember({ kind: v }); setFull(true, v); showUi(true); }, ...Playlist.acts, ...Tiny.acts,
  play: togglePlay, compare: () => window.Compare.open(), ver: (v, el) => { pickVersion(v, el.dataset.rec || ''); if (anyFull()) showUi(true); },
  seat: (v) => { if (state.sel === v) { if (state.solo || soloWant) setSolo(null); state.sel = null; renderInst(); drawStream(); drawMini(); } else pickInst(v); },
  'inst-close': () => { if (state.solo || soloWant) setSolo(null); state.sel = null; renderInst(); },
  'inst-more': (v) => openInstSheet(v), sample: (v) => playSample(v), solo: (v) => setSolo(state.solo === v || soloWant === v ? null : v),
  'open-notes': (v) => { state.tab = v; renderNotes(); openSheet('sheet-notes'); nowKey = null; renderNow(true); },
  tab: (v) => { state.tab = v; renderNotes(); },
  go: (v) => { goPassage(Number(v)); },
  'essay-new': () => { state.form = true; renderNotes(); $('essay-t').focus(); }, 'essay-cancel': () => { state.form = false; renderNotes(); }, 'essay-save': saveEssay,
  'essay-del': (v, el) => { if (!sure(el, tr('이 해설 지우기', 'Delete this comment'))) return; const item = essays()[Number(v)]; if (!item) return; mutateStore('essays', state.scoreName, (l) => withoutItem(l, item)); renderNotes(); drawMap(); },
  'essay-restore': () => { const d = defaultEssays(state.scoreName); mutateStore('essays', state.scoreName, (l) => (l.length ? l : d)); renderNotes(); drawMap(); },
  'rev-edit': editReview, 'rev-save': saveReview, 'rev-cancel': () => { state.rev = null; keepDraft(); renderNotes(); },
  'memo-save': saveMemo, 'memo-copy': copyMemos,
  'memo-del': (v, el) => { if (!sure(el, tr('지우기', 'Delete'))) return; const item = memos()[Number(v)]; if (!item) return; mutateStore('memos', state.scoreName, (l) => withoutItem(l, item)); renderNotes(); },
  'lib-tab': (v) => { const b = document.querySelector('#sheet-lib .body'), w = b && b.querySelector('.tabwrap'), y = b ? b.scrollTop : 0; if (w) { const h = b.querySelector('.htop'); libScroll[`${v}|${state.lib.piece}`] = Math.min(y, h ? w.offsetTop - h.offsetTop : 0); } goLib({ view: v, tab: v }); }, // 묶음을 바꿔도 단추 줄이 제자리에 있게
  find: () => Finder.open(), 'find-close': () => goLib({ view: state.lib.tab, q: '', scope: '' }), 'find-word': (v) => Finder.set(v), 'find-scope': (v) => { state.lib.scope = v; Finder.paint(true); }, 'find-forget': () => Finder.forget(),
  'find-comp': (v) => { Finder.keep(); goLib({ view: 'comp', tab: 'comp' }); const h = [...document.querySelectorAll('.comp h2')].find((x) => x.dataset.who === v); if (h) h.scrollIntoView({ block: 'center' }); },
  'find-cont': () => { if (!state.playing) togglePlay(); closeSheet('sheet-lib'); },
  'find-play': (v, el) => { const t = Number(el.dataset.t) || 0; Finder.keep(); heardFrom(v); if (v === state.scoreName && state.mode === 'orchestra') { seek(t); if (!state.playing) togglePlay(); } else openScore(v, { play: true, at: t }).then(() => { if (state.scoreName === v && !audioEl.getAttribute('src') && !held) makeSound(); }); closeSheet('sheet-lib'); }, 'lib-size': () => { state.lib.big = !state.lib.big; remember({ big: state.lib.big }); renderLibrary(); },
  'lib-sync': () => Sync.run(),
  'lib-back': () => goLib({ view: state.lib.view === 'piece' && state.lib.from === 'find' ? 'find' : state.lib.tab, adding: false, job: null, from: '' }), guide: () => goLib({ view: 'guide' }), manual: () => goLib({ view: 'manual' }), 'man-jacket': () => { closeSheet('sheet-lib'); actions.style('jacket'); if (!state.playing) togglePlay(); }, pick: (v) => goLib({ inst: v }),
  piece: showPiece,
  listen: (v, el) => { const rec = el.dataset.rec; heardFrom(rec ? `${v}|${rec}` : v); if (v === state.scoreName && (state.rec ? state.rec.id : undefined) === rec) { if (!state.playing) togglePlay(); } else { const p = pieceOf(state.scoreName), keep = p && p.files.some(([f]) => f === v) && !rec && !state.rec && v === state.scoreName; openScore(v, { recId: rec, play: true, at: keep ? state.t : 0 }).then(() => { if (!audioEl.getAttribute('src')) makeSound(); }); } closeSheet('sheet-lib'); },
  'rec-add': () => goLib({ adding: !state.lib.adding, job: null }),

  'rec-file': (v) => { $('f-audio').dataset.score = v; $('f-audio').click(); },
  'rec-del': (v, el) => { const id = el.dataset.rec; if (!sure(el, tr('지우기', 'Delete'))) return; if (state.rec && state.rec.id === id) openScore(v, { at: 0 }); mutateStore('recordings', v, (l) => l.filter((r) => r.id !== id)); renderLibrary(); },
  preset: (v, el) => choosePreset(v, el.dataset.f), 'add-midi': () => { closeSheet('sheet-menu'); $('f-midi').click(); }, ...PKG.acts, ...(window.SongOut ? window.SongOut.acts : {}), ...(window.Noon ? window.Noon.acts : {}), ...(window.Trial ? window.Trial.acts : {}) // 음악 추가(openfile.js), 곡 파일로 내보내기(export.js), 다른 앱으로 보내기(noon.js)
};

function onAct(e) { const el = e.target.closest('[data-act]'); if (el && PKG.wait(el)) return el; if (el && actions[el.dataset.act]) actions[el.dataset.act](el.dataset.v, el); return el; } // 작은 창(tiny.js)의 문서에서도 쓴다
function bind() {
  // 전체 화면에서 마우스를 움직이면 단추가 나왔다가 잠시 뒤 사라진다
  document.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !anyFull() || Math.abs(e.movementX) + Math.abs(e.movementY) < 2) return; if (!full.ui) showUi(true); hideLater(2600); });
  document.addEventListener('click', (e) => {
    if (e.target.classList && e.target.classList.contains('modal')) { closeSheet(e.target.id); return; }
    const el = onAct(e);
    if (anyFull() && full.ui && el && e.target.closest('#full-top,#full-bot,#full-scenes')) showUi(true); // 만지는 동안은 숨기지 않는다
  });
  $('stream').addEventListener('click', (e) => { if (!state.parsed) return; const b = e.currentTarget.getBoundingClientRect(); if (isJacket()) { const [x, y, S] = jk.box, at = window.Jacket.timeAt(jacketData(), S, e.clientX - b.left - x, e.clientY - b.top - y, jk.k); if (at !== null) seek(state.sync ? audioToMidi(at) : at); return; } const d = state.streamStyle === 'fall' && scene.kind !== 'water' ? 0 : state.streamStyle === 'fall' ? waterAhead(b.width, b.height, e.clientY - b.top) : state.streamStyle === 'spiral' ? -spiralAge(spiralGeo(b.width, b.height), e.clientX - b.left, e.clientY - b.top) : state.streamStyle === 'circle' ? -circleAge(circleGeo(b.width, b.height), e.clientX - b.left, e.clientY - b.top) : (xRatio(e) - 0.25) * winSec(); seek(state.t + (state.sync ? audioToMidi(audioEl.currentTime + d) - state.t : d)); });
  // 키보드로 옮겨 간 버전 단추가 '스페셜 무대' 단추 뒤에 가려져 있으면 보이는 자리로 끌어낸다
  $('ver-seg').addEventListener('focusin', (e) => { if (e.target.matches('button:not(.spc-go):focus-visible')) e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  // 지도는 누르거나 끌어서 이동
  const map = $('map'); let drag = false;
  const move = (e) => { if (!state.parsed) return; const r = map.getBoundingClientRect(); seek(clamp((e.clientX - r.left) / r.width, 0, 1) * state.parsed.durationSec); };
  map.style.touchAction = 'none';
  // 두 손가락(오른쪽) 누름은 뗌 신호가 안 와서 끌기가 켜진 채 남는다: 왼쪽 단추만 받고, 단추 없이 움직이면 끌기를 끈다
  map.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && (e.button !== 0 || e.ctrlKey)) return; drag = true; map.setPointerCapture(e.pointerId); move(e); });
  map.addEventListener('pointermove', (e) => { if (drag && e.pointerType === 'mouse' && !(e.buttons & 1)) drag = false; if (drag) move(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => map.addEventListener(n, () => { drag = false; }));
  document.addEventListener('keydown', (e) => {
    if (window.Start && window.Start.key(e)) return;
    if (window.Tour && window.Tour.key(e)) return;
    if (window.Two && window.Two.key(e)) return;
    if (window.Ear && window.Ear.key(e)) return;
    if (e.key === 'Escape') { if (anyFull()) { if (Playlist.on) Playlist.open(false); else setFull(false); return; } if (!closeTop() && state.sel) actions['inst-close'](); return; }
    if (e.key === 'Enter' && e.target.id === 'list-name' && !e.isComposing) { document.querySelector('#sheet-menu [data-act=list-save]').click(); return; }
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.key === 'f' || e.key === 'F') && (anyFull() || !document.querySelector('.sheet:not([hidden])'))) { setFull(!anyFull()); return; }
    if (e.key === '/' && !anyFull()) { e.preventDefault(); Finder.open(); return; }
    if (e.key === ' ' && (e.target.tagName !== 'BUTTON' || e.target.id === 'full-tap')) { e.preventDefault(); togglePlay(); }
    if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); skip(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); if (e.target === map) seek(state.t + 5); else step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (e.target === map) seek(state.t - 5); else step(-1); }
  });
  $('f-midi').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) uploadMidi(f); });
  $('f-audio').addEventListener('change', async (e) => { const f = e.target.files[0], s = e.target.dataset.score; e.target.value = ''; if (!f) return; state.lib.job = tr('음악 파일을 올리고 있습니다.', 'Uploading the audio file.'); renderLibrary(); addRecording(s, async () => (await fetch(`/api/recording/upload?score=${encodeURIComponent(s)}&name=${encodeURIComponent(f.name)}`, { method: 'POST', body: await f.arrayBuffer() })).json()); });
  window.addEventListener('dragover', (e) => { e.preventDefault(); $('drop').hidden = false; });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').hidden = true; });
  window.addEventListener('drop', (e) => { e.preventDefault(); $('drop').hidden = true; const L = e.dataTransfer ? [...e.dataTransfer.files] : []; if (L.length) (/\.midi?$/i.test(L[0].name) ? uploadMidi(L[0]) : PKG.take(L)); });
  $('f-pkg').addEventListener('change', (e) => { const L = [...e.target.files]; e.target.value = ''; PKG.take(L); });
  ['timeupdate', 'pause', 'ended', 'error'].forEach((n) => audioEl.addEventListener(n, follow)); // 아래의 끝과 오류보다 먼저 듣는다
  audioEl.addEventListener('play', () => { if (getting()) return; state.playing = true; renderPlay(); trackStarted(); kick(); });
  audioEl.addEventListener('pause', () => { if (getting()) return; state.playing = false; renderPlay(); markSpot(); });
  audioEl.addEventListener('waiting', () => { link.stall = performance.now(); });
  ['durationchange', 'playing', 'pause', 'seeked', 'ratechange'].forEach((n) => audioEl.addEventListener(n, mediaSpot));
  audioEl.addEventListener('ended', () => {
    if (getting()) return;
    if (state.mode === 'orchestra' && state.parsed && !held && state.t < state.parsed.durationSec - 8) { // 인터넷이 끊겨 곡이 덜 온 채 끝났거나, 브라우저가 끝나지 않은 곡을 끝났다고 했다. 다음 곡이나 처음으로 가지 않고 듣던 자리에서 잇는다
      if (jump.tries < 2) relink(state.t, true); else rest(tr('소리가 이어지지 않아 멈췄습니다. 재생을 누르면 듣던 자리에서 이어집니다.', 'The sound stopped. Press play to go on from the same spot.')); // 두 번 이어도 안 되면 곡을 줄줄이 넘기지 않고 멈춘다
      return;
    }
    state.playing = false; renderPlay(); trackEnded();
  });
  audioEl.addEventListener('canplay', land); ['seeked', 'playing', 'error'].forEach((n) => audioEl.addEventListener(n, settled));
  audioEl.addEventListener('error', () => { 
    if (!audioEl.getAttribute('src') || held || (!state.playing && audioEl.paused)) return; // 멈춰 있을 때의 오류는 재생을 누르면 다시 잇는다
    const to = state.wantSeek !== null ? state.wantSeek : state.sync ? midiToAudio(state.t) : state.t;
    setTimeout(() => { if (held || !audioEl.error) return; beat.ctAt = performance.now(); relink(to); }, 80); // 브라우저가 오류 뒤에 스스로 멈추므로, 그다음에 잇는다
  });
  document.addEventListener('visibilitychange', refreshOnReturn);
  document.addEventListener('visibilitychange', () => { if (anyFull() && document.visibilityState === 'visible') keepAwake(true); });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((n) => document.addEventListener(n, () => { if (anyFull() && !(document.fullscreenElement || document.webkitFullscreenElement)) setFull(false); }));
  $('f-seek').addEventListener('input', (e) => { seek(Number(e.target.value)); showUi(true); });
  let rt = 0; const re = () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(applyLayout); };
  window.addEventListener('resize', re); window.addEventListener('orientationchange', re);
  new ResizeObserver(re).observe($('stage-col'));
}

async function init() {
  if (window.Start) { try { window.Start.boot(); } catch (e) { console.warn('start', e); } } // 시작 화면(start.js). 틀어져도 앱은 연다
  if (window.Offline) window.Offline.init();
  const last = recall(); state.streamStyle = last.style === 'circle' && !last.ring ? 'spiral' : ['bar', 'circle', 'spiral', 'fall', 'jacket'].includes(last.style) ? last.style : 'note'; applyFlow(); state.lib.big = Boolean(last.big); state.preset = last.preset || 'steinway';
  $('b-tiny').hidden = !Tiny.can(); bind(); applyLayout(); Sync.boot(); kick(); watch(); // 나머지 준비가 늦거나 틀어져도 화면은 움직인다
  let off = false; const little = window.Offline && window.Offline.smallOn() ? Promise.race([window.Offline.readySmall(), new Promise((r) => setTimeout(r, 2500))]) : null;
  await Promise.all([loadStore(), loadScoreList(), loadLibraryData(), little]).catch(() => { off = true; });
  if (!state.scoresMeta.length) { if (window.Start) window.Start.leave(false); renderLibrary(); if (window.Ready) window.Ready.stop(off ? 'server' : 'none'); return; } // 못 여는 까닭을 화면 가득 말한다(ready.js)
  if (off) toast(tr('서버에 연결하지 못했습니다. 새로고침해 주세요.', 'Could not reach the server. Please reload the page.'), 0);
  if (!state.pianoPresets.some((p) => p.key === state.preset)) state.preset = 'steinway';
  const to = window.Trial && window.Trial.at(); // 대목 링크로 열었다(trial.js)
  const ok = (f) => metaOf(f) && pieceOf(f), file = to ? to.file : ok(last.score) ? last.score : ok('suppe-light-cavalry-overture.mid') ? 'suppe-light-cavalry-overture.mid' : (pieces()[0] || { files: [[state.scoresMeta[0].name]] }).files[0][0];
  state.lib.fresh = file !== last.score || !(last.t > 0); if (to) { if (window.Start) window.Start.leave(false); } else openHome(); // 듣던 곡은 아래 띠에서 이어 듣는다
  const len = (state.data[file] || {}).dur || 1e9; booting = false; if (window.Ready) window.Ready.done(); if (window.Start && !to) window.Start.ready();
  if (to) await window.Trial.go(to); else await openScore(file, { recId: file === last.score ? last.rec : null, at: file === last.score && last.t < len - 1 ? last.t : 0 });
  bootPlayer(); renderLibrary(); fillMissing(); Sync.done(); if (window.Marks) window.Marks.learn().then(window.Marks.tell);
  if (window.Tour && !to) window.Tour.boot(); // 튜토리얼(tutorial.js). 처음 여는 기기이거나 설정에서 켰을 때만
}
// ===== 모든 곡 영상 만들기용 무대 렌더러 (clip.js) =====
window.StageClip = (() => {
  const audioFile = () => {
    if (!state.parsed) return null;
    if (state.mode === 'recording') return (state.rec && state.rec.audioFile) || null;
    const m = metaOf(state.scoreName), by = (m && m.synthByPiano) || {};
    return m ? by[state.preset] || by.steinway || m.synthFile || null : null;
  };
  const title = () => ($('title-name') && $('title-name').textContent.trim()) || (state.scoreName || '').replace(/\.midi?$/i, '');
  const duration = () => {
    if (!state.parsed) return 0;
    const N = state.syncedNotes;
    return N ? Math.max((state.rec && state.rec.audioDuration) || 0, state.parsed.durationSec) : state.parsed.durationSec;
  };
  const now = () => (state.parsed ? Math.max(0, stageTime()) : 0);
  const key = () => `${state.scoreName}|${state.mode}|${state.rec ? state.rec.id : state.preset}|${state.streamStyle}|${scene.kind}|${spec.on ? 1 : 0}|${focusInst() || ''}`;

  function drawLineAt(g, W, H, t, style) {
    g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H);
    const D = stageData(), f = focusInst(), fi = f ? D.I.findIndex((c) => c[0] === f) : -1, [lo, hi] = state.pitch;
    const B = window.FullStage.flowAt(D, t, W, H, 0, fi), pad0 = 8 * clamp(B.h / 100, 0.72, 1.35);
    const Y = (n) => B.y + B.h - pad0 - (clamp(n, lo, hi) - lo) / (hi - lo) * (B.h - pad0 * 2);
    g.save(); g.imageSmoothingQuality = SMOOTH; const S = window.FullStage.draw(g, D, t, W, H, fi, 0, 0, Y); g.restore();
    const kit = (S && S.kit) ? ((x) => x * x * (3 - 2 * x))(S.kit) : 0, kitN = kit ? D.N : null, spot = Boolean(S && S.spot > 0.5);
    g.save(); g.translate(B.x, B.y);
    const w = B.w, h = B.h, win = clamp(w / 74, 5.5, 10), past = win * 0.25, nx = 0.25 * w;
    g.strokeStyle = '#1c212d'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { const y = Math.round(h * (0.2 + i * 0.15)) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#e8b86d'; g.fillRect(nx - 0.75, 0, 1.5, h);
    const rec = state.syncedNotes, N = rec || state.parsed.notes, k0 = clamp(h / 100, 0.72, 1.35), pad = 8 * k0, alone = state.parsed.instruments.length === 1 || spot;
    const E = state.parsed.instruments.length > 2 && !f && !spot ? window.FullStage.leadOf(D, t) : null, V = E ? Object.fromEntries(D.I.map((c, i) => [c[0], E[i]])) : null;
    for (const pass of f ? [0, 1] : [1]) for (let i = at(N, t - past - state.maxLen); i < N.length && N[i].start < t + win - past; i++) {
      const n = N[i], mine = !f || n.inst === f; if (mine !== (pass === 1) || n.end < t - past) continue;
      const v = V ? V[n.inst] : 0, k = k0 * (f && mine ? 1.2 : 1 + 0.14 * v), x = nx + (n.start - t) / win * w, x2 = nx + (n.end - t) / win * w, dn = kit && kitN[i] && kitN[i].drum ? kitN[i] : null;
      const y0 = h - pad - (clamp(n.note, lo, hi) - lo) / (hi - lo) * (h - pad * 2), y = dn ? y0 + (h - pad - window.Drums.lane(n.note) * (h - pad * 2) - y0) * kit : y0, on = n.start <= t && n.end >= t;
      const a = (!mine ? 0.12 : on ? 1 : n.start < t ? (f ? 0.6 : 0.35) : (f ? 1 : 0.82 + 0.18 * v)) * (E ? 1 - 0.34 * (E.max - v) : 1) * (dn && !dn.pick ? 1 - 0.82 * kit : 1);
      if (f && on && mine) { g.globalAlpha = 0.9; g.fillStyle = '#fff'; g.beginPath(); if (style === 'bar') g.roundRect(x - 1.5, y - 4.8 * k, Math.max(4, x2 - x - 1.5) + 3, 9.6 * k, 3); else g.ellipse(x, y, 7.2 * k, 5.8 * k, -0.35, 0, 7); g.fill(); }
      if (on && mine && !(dn && !dn.pick && kit > 0.5)) { g.globalCompositeOperation = 'lighter'; window.FullStage.glow(g, CAT[n.inst].tone, x, y, 16 * k, 16 * k, (alone ? 0.35 : 0.6) * n.vel); g.globalCompositeOperation = 'source-over'; }
      g.globalAlpha = a; g.fillStyle = alone && on ? '#ffe3b3' : CAT[n.inst].tone;
      if (style === 'bar') { g.beginPath(); g.roundRect(x, y - (on ? 3.2 : 2.2) * k, Math.max(4, x2 - x - 1.5), (on ? 6.4 : 4.4) * k, 2); g.fill(); continue; }
      if (x2 - x > 11) { g.globalAlpha = a * 0.35; g.fillRect(x, y - 1.5, x2 - x, 3); g.globalAlpha = a; }
      g.beginPath(); g.ellipse(x, y, (on ? 5.4 : 4.3) * k, (on ? 4 : 3.1) * k, -0.35, 0, 7); g.fill();
      if (y < h * 0.45) g.fillRect(x - 4.4 * k, y, 1.2, 15 * k); else g.fillRect(x + 3.3 * k, y - 15 * k, 1.2, 15 * k);
    }
    g.restore(); g.globalAlpha = 1;
  }

  function open(W, H) {
    if (lanes.key !== state.scoreName) { prepLanes(); pickScene(); }
    const rec = state.syncedNotes, N = rec || state.parsed.notes, f = focusInst();
    const ix = new Map(lanes.list.map((c, i) => [c.id, i])), fi = f ? (ix.get(f) ?? -1) : -1;
    const inst = lanes.list.map((c) => { const r = lanes.range.get(c.id) || [60, 60]; return [c.id, c.short, c.tone, c.row, r[0], r[1], c.ord]; });

    if (spec.on) {
      const d = specialHere();
      if (d) {
        const st = window.Specials.open(d, N, inst, W, H, state.scoreName, { clip: true });
        return { note: '', draw: (g, t) => { g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H); st.draw(g, t, fi); } };
      }
    }
    if (isJacket()) {
      const J = jacketData(), c = window.Jacket.tone(J), S = Math.round(H * 0.78), x = Math.round((W - S) / 2), y = Math.round((H - S) / 2);
      return {
        note: '',
        draw: (g, t) => {
          g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H);
          const A = g.createRadialGradient(x + S / 2, y + S / 2, S * 0.3, x + S / 2, y + S / 2, S * 1.05);
          A.addColorStop(0, c + (J.light ? '2c' : '66')); A.addColorStop(1, c + '00'); g.fillStyle = A; g.fillRect(0, 0, W, H);
          g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12; g.fillStyle = c; g.beginPath(); g.roundRect(x, y, S, S, 14); g.fill(); g.restore();
          g.save(); g.translate(x, y); window.Jacket.draw(g, J, t, S, { k: 1, only: f, r: 1, round: 14 }); g.restore();
        }
      };
    }
    if (state.streamStyle === 'fall') {
      const isSeats = scene.kind === 'seats', kind = isSeats ? sceneList()[0] : scene.kind;
      const note = isSeats ? tr('3D 자리 화면 대신 기본 풍경으로 만들어집니다.', 'Uses the default scenery instead of the 3D seat view.') : '';
      if (kind === 'water') return { note, draw: (g, t) => { drawWater(g, W, H, t); } };
      const obj = new window.Scenes.make[kind]({ ...window.Scenes.notes(N, ix), season: LIB.seasonOf(state.scoreName), inst }, W, H);
      return { note, draw: (g, t) => { obj.draw(g, t, fi); } };
    }
    if (state.streamStyle === 'circle') return { note: '', draw: (g, t) => { g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H); drawCircle(g, W, H, t); } };
    if (state.streamStyle === 'spiral') return { note: '', draw: (g, t) => { g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H); drawSpiral(g, W, H, t); } };
    const st = state.streamStyle === 'bar' ? 'bar' : 'note';
    return { note: '', draw: (g, t) => { drawLineAt(g, W, H, t, st); } };
  }
  return { open, title, duration, now, audioFile, key };
})();

init();
