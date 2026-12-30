// 정오의 오케스트라 — 플레이리스트: 목록 · 즐겨찾기 · 이어 듣기 · 섞어 듣기 · 반복 · 다음 곡 (2026-12-22 마루)
// app.js 보다 먼저 불러온다. 여기 함수들은 app.js 의 state · $ · openScore 를 부를 때 찾는다.
//
// 곡 이름표(key): 악보 파일 이름. 실제 연주 녹음이면 '파일|녹음id'
// 즐겨찾기·최근·내 목록은 서버에 저장한다: /api/store 의 memos['#player'] 에 [{ id, n, l:[key] }]
//   삭제한 곡은 { id: 'gone', l:[key] }: 파일은 그대로 두고 앱에서만 감춘다 (목록 맨 아래에서 되살림)
//   (메모와 같은 저장 길을 쓰므로 아이폰과 PC에서 함께 고쳐도 서로 지우지 않고, 서버를 바꾸지 않아도 된다)
// 지금 순서·섞기·반복은 기기마다 다르므로 이 기기에만 둔다: localStorage 'orchestra-player'
const PL_KEY = '#player';
const pl = { cur: '', from: 'all', q: [], h: [], shuf: false, rep: 0, edit: false, seen: '' }; // rep 0 안 함 · 1 목록 전체 · 2 한 곡
const plIcon = (d, cls = '') => `<svg class="${cls}" viewBox="0 0 22 22" aria-hidden="true"><path d="${d}"/></svg>`;
const PI = {
  heart: 'M11 18.6C5.6 15 3 12 3 8.7 3 6.2 4.9 4.4 7.100 4.400c1.600 0 3 .9 3.900 2.400.9-1.500 2.300-2.400 3.900-2.400 2.200 0 4.100 1.800 4.100 4.300 0 3.300-2.600 6.300-8 9.900z',
  shuf: 'M3 7h3.200c1.600 0 2.700.8 3.600 2.200l2.600 4.100c.9 1.400 2 2.200 3.600 2.200H19M16.600 13l2.400 2.500-2.400 2.500M3 15.500h3.200c1.600 0 2.700-.8 3.600-2.200M12.400 9.200c.9-1.400 2-2.200 3.600-2.200H19M16.600 4.500L19 7l-2.400 2.500',
  rep: 'M4 11V9.500A3.500 3.500 0 0 1 7.500 6H18M15.600 3.500L18 6l-2.400 2.500M18 11v1.500a3.500 3.500 0 0 1-3.500 3.500H4M6.400 18.500L4 16l2.400-2.500',
  all: 'M8 16.500V5.500l9-2v11M8 16.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM17 14.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  clock: 'M11 6.500V11l3 2M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z', plus: 'M11 5v12M5 11h12', check: 'M5 11.500l4 4 8-9', next: 'M4 6h9M4 11h9M4 16h6M15.500 9.500v7l5-3.500z', last: 'M4 6h14M4 11h14M4 16h8',
  bin: 'M4 6.500h14M8.500 6V4h5v2M6 6.500l.8 11.500h8.400L16 6.500M9.500 10v4.500M12.500 10v4.500', up: 'M5 14l6-6 6 6', down: 'M5 8l6 6 6-6', x: 'M6 6l10 10M16 6L6 16', dots: 'M5 11h.01M11 11h.01M17 11h.01', left: 'M13 5l-6 6 6 6', right: 'M9 5l6 6-6 6',
  dl: 'M11 4v10M7.2 10.5L11 14.3l3.8-3.8M4.5 16.5v1.2A1.3 1.3 0 0 0 5.8 19h10.4a1.3 1.3 0 0 0 1.3-1.3v-1.2'
};

// ===== 곡과 목록 =====
const curKey = () => (state.rec ? `${state.scoreName}|${state.rec.id}` : state.scoreName);
function track(key) { // 지워진 곡이면 null
  const [file, rid] = String(key).split('|'), p = pieceOf(file); if (!p || !metaOf(file)) return null;
  const rec = rid ? recordings(file).find((r) => r.id === rid) : null; if (rid && !rec) return null;
  if (rid && isGone(key)) return null;
  const v = LIB.versionOf(file), f = p.files.find(([x]) => x === file);
  return { key, file, rid, p, dur: rec ? rec.audioDuration || 0 : (state.data[file] || {}).dur || 0, who: rec ? '' : (v.kind === 'agent' ? v.who : ''), ver: rec ? `${tr(`실제 연주 ${rec.label}`, `Recording ${rec.label}`)}` : v.kind === 'agent' ? twinName(p, file) : (p.files.length > 1 || v.kind !== 'score' ? verName(f, p) : '') };
}
const saved = () => state.store.memos[PL_KEY] || [];
const listOf = (id) => saved().find((x) => x.id === id);
const myLists = () => saved().filter((x) => !['fav', 'rec', 'gone'].includes(x.id));
const isGone = (key) => Boolean(listOf('gone') && listOf('gone').l.includes(key));
const isFav = (key) => Boolean(listOf('fav') && listOf('fav').l.includes(key));
const LIST_NAME = { all: tr('전체 곡', 'All pieces'), fav: tr('즐겨찾기', 'Favorites'), rec: tr('최근에 들은 곡', 'Recently played'), off: tr('기기에 저장한 곡', 'Saved on this device'), day: tr('오늘의 연주회', 'Today’s concert') }; // day: 시작 화면의 세 곡(start.js)
const isBy = (id) => String(id).startsWith('by:') && Boolean(LIB.COMPOSERS[String(id).slice(3)]); // 작곡가 한 사람의 곡(now.js). 쓴 차례
const listName = (id) => (isBy(id) ? `${tr(`${LIB.COMPOSERS[id.slice(3)][0]}의 곡`, `Pieces by ${LIB.COMPOSERS[id.slice(3)][0]}`)}` : LIST_NAME[id] || (listOf(id) || {}).n || tr('전체 곡', 'All pieces'));
// 전체 곡에는 곡마다 한 버전만: 즐겨찾기한 버전이 있으면 그것, 없으면 맨 앞 버전
const mainFile = (p) => (p.files.find(([f]) => isFav(f)) || p.files[0])[0];
const listKeys = (id) => Sort.keys(id, rawKeys(id)); // 고른 정렬대로(sort.js)
function rawKeys(id) { // 직접 정한 차례 그대로
  if (isBy(id)) return window.Now.keys(id.slice(3)).filter((k) => track(k));
  if (id === 'day') return window.Start ? window.Start.keys().filter((k) => track(k)) : [];
  if (id === 'off') return window.Offline ? window.Offline.stats().savedKeys.filter((k) => track(k)) : [];
  return (id === 'all' ? pieces().map(mainFile) : (listOf(id) || { l: [] }).l).filter((k) => track(k));
}
// 같은 변경이 이 화면과 서버에 한 번씩 적용되므로, 두 번 해도 결과가 같게 쓴다
function changeList(id, fn, make) {
  return mutateStore('memos', PL_KEY, (l) => {
    const i = l.findIndex((x) => x.id === id); if (i < 0 && !make) return l;
    const next = fn(i < 0 ? { ...make, l: [...make.l] } : { ...l[i], l: [...l[i].l] });
    return next === null ? l.filter((x) => x.id !== id) : i < 0 ? [...l, next] : l.map((x, j) => (j === i ? next : x));
  });
}
const putIn = (id, key) => changeList(id, (x) => ({ ...x, l: x.l.includes(key) ? x.l : [...x.l, key] }), id === 'fav' || id === 'gone' ? { id, l: [] } : null);
const takeOut = (id, keys) => changeList(id, (x) => ({ ...x, l: x.l.filter((k) => !keys.includes(k)) }));
function moveIn(id, key, d) {
  const l = rawKeys(id), i = l.indexOf(key), other = l[i + d]; if (i < 0 || !other) return;
  const want = [...l]; want[i] = other; want[i + d] = key; // 다른 기기에서 더한 곡은 뒤에 남긴다
  changeList(id, (x) => ({ ...x, l: [...want.filter((k) => x.l.includes(k)), ...x.l.filter((k) => !want.includes(k))] }));
}
function like(key) { const on = !isFav(key); if (on) putIn('fav', key); else takeOut('fav', [key]); toast(on ? tr('즐겨찾기에 넣었습니다.', 'Added to favorites.') : tr('즐겨찾기에서 뺐습니다.', 'Removed from favorites.'), 1800); afterList(); hearted('fav', key, on); }
function hearted(id, key, on) { if (id === 'fav' && window.Trial && window.Trial.heart) window.Trial.heart.press(key, on); } // 체험판에서 '좋아한 곡 알리기'를 켠 때만 센다(trial.js)
function afterList() { renderLibrary(); renderPlayer(); }

// ===== 삭제와 되살리기 =====
const goneKeys = () => (listOf('gone') || { l: [] }).l.filter((k) => metaOf(k.split('|')[0]));
function goneInfo(key) { // 감춘 곡도 이름과 표지는 보여야 한다
  const [file, rid] = key.split('|'), p = pieces(true).find((x) => x.files.some(([f]) => f === file)); if (!p) return null;
  const rec = rid && recordings(file).find((r) => r.id === rid); if (rid && !rec) return null;
  const v = LIB.versionOf(file), by = !rec && v.kind === 'agent' ? v.who : '';
  return { p, who: by, ver: rec ? `${tr(`실제 연주 ${rec.label}`, `Recording ${rec.label}`)}` : by ? '' : verName(p.files.find(([f]) => f === file), p), dur: rec ? rec.audioDuration || 0 : (state.data[file] || {}).dur || 0 };
}
function removeSheet(key) {
  const t = track(key); if (!t) return; const n = t.p.files.length, whole = !t.rid && n > 1;
  menuSheet(`${menuHead(t)}<p class="ask">${tr('앨범과 모든 목록에서 사라집니다. 음악 파일은 지우지 않으므로, 목록 맨 아래 \'삭제한 곡\'에서 되살릴 수 있습니다.', 'It will disappear from albums and every list. The music file is not deleted, so you can bring it back from “Removed pieces” at the bottom of Lists.')}</p><div class="btns col">${whole ? `<button class="btn del" type="button" data-act="remove" data-v="${esc(key)}">${tr('이 버전만 삭제', 'Remove only this version')}</button><button class="btn del" type="button" data-act="remove" data-v="${esc(key)}" data-all="1">${tr(`곡 전체 삭제 (버전 ${n}개)`, `Remove the whole piece (${n} versions)`)}</button>` : `<button class="btn del" type="button" data-act="remove" data-v="${esc(key)}">${tr('삭제', 'Remove')}</button>`}<button class="btn" type="button" data-act="sheet-close">${tr('취소', 'Cancel')}</button></div>`);
}
function removeTracks(key, whole) {
  const t = track(key); if (!t) return; const keys = whole ? t.p.files.map(([f]) => f) : [key];
  if (pieces().every((p) => p.files.every(([f]) => keys.includes(f)))) { toast(tr('마지막 남은 곡은 삭제할 수 없습니다.', 'You cannot remove the last piece.')); return; }
  const cur = curKey(), here = keys.includes(cur) || keys.includes(cur.split('|')[0]), was = state.playing;
  closeSheet('sheet-menu'); keys.forEach((k) => putIn('gone', k));
  pl.q = pl.q.filter((x) => track(x.k)); pl.h = pl.h.filter((k) => track(k)); savePl();
  if (here) { // 듣던 곡을 지웠으면 다음 곡으로
    const next = (pl.q.shift() || {}).k || listKeys(pl.from)[0] || listKeys('all')[0];
    if (!listKeys(pl.from).includes(next)) pl.from = 'all';
    openTrack(next, was);
  }
  if (state.lib.view === 'piece' && !pieces().some((p) => p.id === state.lib.piece)) state.lib.view = state.lib.tab;
  toast(`${tr(`${t.p.short}${!whole && t.who ? ` (${t.who})` : ''} · 삭제했습니다.`, `${t.p.short}${!whole && t.who ? ` (${t.who})` : ''} · Removed.`)}`, 2400); afterList(); if (state.tab === 'next') renderNotes();
}
function pgoneHtml() {
  const G = goneKeys().map((k) => [k, goneInfo(k)]).filter(([, t]) => t); if (!G.length) { state.lib.view = 'lists'; return libraryHtml(); }
  return `<div class="lib"><div class="lib-h"><button class="back" type="button" data-act="lib-back">${icon.back}${tr('목록', 'Lists')}</button></div><div><h1 class="gh">${tr('삭제한 곡', 'Removed pieces')}</h1><p class="qn">${tr('앱에서만 감춘 곡입니다. 되살리면 앨범과 넣어 두었던 목록에 그대로 돌아옵니다.', 'These pieces are only hidden from the app. Bring one back and it returns to its album and lists.')}</p></div><div class="body scroll tracks">${G.map(([k, t]) => `<div class="trk"><span class="open">${cover(t.p)}${trackText(t)}</span><button class="link" type="button" data-act="restore" data-v="${esc(k)}" aria-label="${tr(`${esc(t.p.short)} 되살리기`, `Bring back ${esc(t.p.short)}`)}">${tr('되살리기', 'Bring back')}</button></div>`).join('')}</div>${miniHtml()}</div>`;
}

// ===== 순서 =====
const savePl = () => { try { localStorage.setItem('orchestra-player', JSON.stringify({ cur: pl.cur, from: pl.from, q: pl.q.slice(0, 300), h: pl.h.slice(-50), shuf: pl.shuf, rep: pl.rep })); } catch (e) { /* 저장 못 해도 듣는 데는 지장 없음 */ } };
const mix = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function placeOf(key, base) { const i = base.indexOf(key); if (i >= 0) return i; const p = pieceOf(key.split('|')[0]); return p ? base.findIndex((k) => p.files.some(([f]) => f === k.split('|')[0])) : -1; }
function restOf(key, id) { // 이 곡 다음에 나올 곡들. 섞어 듣는 중이면 목록의 나머지를 섞는다
  const base = listKeys(id), i = placeOf(key, base);
  return (pl.shuf ? mix(base.filter((k, j) => j !== i)) : base.slice(i + 1)).map((k) => ({ k }));
}
function rebuild() { const mine = pl.q.filter((x) => x.u), has = new Set(mine.map((x) => x.k)); pl.q = [...mine, ...restOf(pl.cur, pl.from).filter((x) => !has.has(x.k))]; }
function openTrack(key, play) {
  const t = track(key); if (!t) return;
  pl.cur = key; savePl();
  openScore(t.file, { recId: t.rid, play, at: 0 }).then(() => { if (play && state.scoreName === t.file && !audioEl.getAttribute('src')) makeSound(); });
  if (state.tab === 'next') renderNotes();
}
const pushPast = () => { if (pl.cur) pl.h = [...pl.h.filter((k) => k !== pl.cur), pl.cur].slice(-50); };
function playList(id, key, shuffle) {
  const base = listKeys(id); if (!base.length) { toast(tr('이 목록에는 아직 곡이 없습니다.', 'This list has no pieces yet.')); return; }
  if (shuffle !== undefined) pl.shuf = shuffle;
  const k = key || (pl.shuf ? mix(base)[0] : base[0]), stay = Boolean(key) && k === curKey();
  if (!stay) pushPast();
  pl.from = id; pl.cur = k; pl.q = restOf(k, id);
  if (stay) { savePl(); if (!state.playing) togglePlay(); renderPlayer(); if (state.tab === 'next') renderNotes(); } else openTrack(k, true);
  closeSheet('sheet-lib'); renderLibrary();
}
function heardFrom(key) { // 곡 화면에서 버전을 골라 들을 때: 전체 곡에서 이어진다
  if (key === pl.cur) return;
  pushPast(); if (!listKeys(pl.from).includes(key)) pl.from = 'all';
  pl.cur = key; pl.q = [...pl.q.filter((x) => x.u), ...restOf(key, pl.from)]; savePl();
}
function advance(auto) {
  let next = null; while (pl.q.length && !next) { const x = pl.q.shift(); if (track(x.k)) next = x.k; }
  if (!next && pl.rep) { // 목록 처음으로
    let base = listKeys(pl.from); if (pl.shuf) { base = mix(base); if (base.length > 1 && base[0] === pl.cur) base.push(base.shift()); }
    next = base[0]; pl.q = base.slice(1).map((k) => ({ k }));
  }
  if (!next) { savePl(); if (!auto) toast(tr('마지막 곡입니다.', 'This is the last piece.'), 1800); return; }
  pushPast(); if (full.on) toast(`${auto ? tr('이어서', 'Up next') : tr('다음 곡', 'Next piece')} · ${track(next).p.title}`, 2600);
  openTrack(next, auto || state.playing);
}
function skip(d) {
  if (d > 0) { advance(false); return; }
  if (state.t > 3) { seek(0); return; }
  let k = null; while (pl.h.length && !k) { const x = pl.h.pop(); if (x !== pl.cur && track(x)) k = x; }
  if (!k && !pl.shuf) { const base = listKeys(pl.from), i = placeOf(pl.cur, base); if (i > 0) k = base[i - 1]; }
  if (!k) { seek(0); return; }
  pl.q.unshift({ k: pl.cur }); openTrack(k, state.playing);
}
function trackEnded() { if (Sleep.ended()) return; if (pl.rep === 2 || (window.Tour && window.Tour.step)) { seek(0); startAudio(); } else advance(true); } // 튜토리얼을 따라 하는 동안에는 연습 곡을 되풀이한다
function trackStarted() { // 재생이 시작된 곡을 '최근에 들은 곡' 맨 앞에 + 기기 자동 캐시
  const k = curKey(); if (!k || pl.seen === k) return; pl.seen = k;
  if (pl.cur !== k) heardFrom(k);
  if (PKG.loose(state.scoreName)) return; // 파일로 열어만 둔 곡은 기록하거나 보관하지 않는다(openfile.js)
  if (window.Offline) window.Offline.autoCacheTrack(k);
  if (navigator.onLine !== false) changeList('rec', (x) => ({ ...x, l: [k, ...x.l.filter((y) => y !== k)].slice(0, 30) }), { id: 'rec', l: [] });
}
function bootPlayer() {
  let s = {}; try { s = JSON.parse(localStorage.getItem('orchestra-player')) || {}; } catch (e) { /* 처음 */ }
  pl.shuf = s.shuf === true; pl.rep = [1, 2].includes(s.rep) ? s.rep : 0; pl.from = s.from && (LIST_NAME[s.from] || isBy(s.from) || listOf(s.from)) ? s.from : 'all'; pl.h = Array.isArray(s.h) ? s.h : [];
  pl.cur = curKey(); pl.q = s.cur === pl.cur && Array.isArray(s.q) ? s.q.filter((x) => x && track(x.k)) : restOf(pl.cur, pl.from);
  renderPlayer(); if (state.tab === 'next') renderNotes();
}

// ===== 화면 =====
const REP = [tr('반복 안 함', 'Repeat off'), tr('전체 반복', 'Repeat all'), tr('한 곡 반복', 'Repeat one')];
function renderPlayer() {
  const key = curKey(), fav = isFav(key), put = (id, on, label) => { const b = $(id); if (!b) return; b.classList.toggle('on', on); b.setAttribute('aria-label', label); };
  for (const x of ['b', 'f']) { put(`${x}-shuf`, pl.shuf, pl.shuf ? tr('섞어 듣기 끄기', 'Turn shuffle off') : tr('섞어 듣기', 'Shuffle')); $(`${x}-shuf`).setAttribute('aria-pressed', String(pl.shuf)); put(`${x}-rep`, pl.rep > 0, `${tr(`반복 바꾸기. 지금은 ${REP[pl.rep]}`, `Change repeat. Now: ${REP[pl.rep]}`)}`); $(`${x}-rep`).classList.toggle('one', pl.rep === 2); }
  put('b-like', fav, fav ? tr('즐겨찾기에서 빼기', 'Remove from favorites') : tr('즐겨찾기에 넣기', 'Add to favorites')); $('b-like').setAttribute('aria-pressed', String(fav));
  document.querySelectorAll('.mini .mp').forEach((b) => { b.innerHTML = miniPlay(); b.setAttribute('aria-label', state.playing ? tr('잠시 멈춤', 'Pause') : tr('재생', 'Play')); });
  if (window.Playlist && Playlist.on) Playlist.fill($('full-list-in')); if (window.Tiny) Tiny.refresh();
}
const miniPlay = () => `<svg viewBox="0 0 28 28"><path d="${state.playing ? 'M8 6h4v16H8zM16 6h4v16h-4z' : 'M9 5.5v17l14-8.5z'}"/></svg>`;
const miniBtns = () => `<button class="mp" type="button" data-act="play" aria-label="${state.playing ? tr('잠시 멈춤', 'Pause') : tr('재생', 'Play')}">${miniPlay()}</button><button class="mn" type="button" data-act="next" aria-label="${tr('다음 곡', 'Next piece')}"><svg viewBox="0 0 26 26"><path class="f" d="M6 6v14l10-7z"/><path d="M20 6v14"/></svg></button>`;
const cover = (p, cls = '') => (p.img ? `<img class="${cls}" src="${p.img}" alt="" />` : `<span class="noimg ${cls}"></span>`);
const heartBtn = (key, name) => { const on = isFav(key); return `<button class="ib heart ${on ? 'on' : ''}" type="button" data-act="like" data-v="${esc(key)}" aria-pressed="${on}" aria-label="${esc(name)} ${on ? tr('즐겨찾기에서 빼기', 'Remove from favorites') : tr('즐겨찾기에 넣기', 'Add to favorites')}">${plIcon(PI.heart)}</button>`; };
const moreBtn = (key, name) => `<button class="ib more" type="button" data-act="track-menu" data-v="${esc(key)}" aria-label="${tr(`${esc(name)} 더 보기`, `More for ${esc(name)}`)}">${plIcon(PI.dots)}</button>`;
const spanText = (keys) => { const m = Math.max(1, Math.round(keys.reduce((a, k) => a + track(k).dur, 0) / 60)); return m >= 60 ? `${tr(`${Math.floor(m / 60)}시간${m % 60 ? ` ${tr(`${m % 60}분`, `${m % 60} min`)}` : ''}`, `${Math.floor(m / 60)} hr${m % 60 ? ` ${tr(`${m % 60}분`, `${m % 60} min`)}` : ''}`)}` : `${tr(`${m}분`, `${m} min`)}`; };
const sumText = (keys) => (keys.length ? `${tr(`${keys.length}곡 · ${spanText(keys)}`, `${tr.n(keys.length, 'piece')} · ${spanText(keys)}`)}` : tr('아직 없습니다', 'Nothing yet'));
const mosaic = (keys) => { const P = keys.map((k) => track(k).p); return `<span class="mos" aria-hidden="true">${P.length ? [0, 1, 2, 3].slice(0, P.length === 1 ? 1 : 4).map((i) => cover(P[i % P.length])).join('') : ''}</span>`; };
const smallCan = () => Boolean(window.Offline && document.createElement('audio').canPlayType('audio/mp4; codecs="mp4a.40.2"'));
function smallHtml() { // 새로 받는 소리의 크기(2026-12-24). 이 기기에만 남는다
  if (!smallCan()) return ''; const on = window.Offline.smallOn(), b = (v, n) => `<button type="button" data-act="small" data-v="${v}" aria-pressed="${String(on === (v === '1'))}">${n}</button>`;
  return `<div class="off-box small-box"><div class="off-row"><b>${tr('새로 받는 소리', 'New downloads')}</b><span class="num">${tr(`한 시간 ${on ? 43 : 111}MB`, `${on ? 43 : 111} MB per hour`)}</span></div><div class="seg" role="group" aria-label="${tr('새로 받는 소리', 'New downloads')}">${b('0', tr('원래 소리', 'Full sound'))}${b('1', tr('작은 소리', 'Small files'))}</div>
    <p class="off-note">${on ? tr('처음 듣는 곡을 작은 소리로 받습니다. 받아 둔 곡은 그대로 틉니다.', 'New pieces will come as small files. Pieces you already have stay as they are.') : tr('처음 듣는 곡을 원래 소리로 받습니다. 밖에서 데이터를 아끼려면 작은 소리를 고르세요.', 'New pieces will come in full sound. Choose small files to save data when you are out.')}</p></div>`;
}
const trackText = (t) => {
  const off = window.Offline && window.Offline.info(t.key);
  const sub = [t.p.who, t.ver, mm(t.dur), off ? `${tr(`저장됨 ${window.Offline.fmtMB(off.bytes)}${window.Offline.isSmall(off.audio) ? tr(' 작은 소리', ' small file') : ''}`, `Saved ${window.Offline.fmtMB(off.bytes)}${window.Offline.isSmall(off.audio) ? tr(' 작은 소리', ' small file') : ''}`)}` : ''].filter(Boolean).join(' · ');
  return `<span class="c"><span class="n">${esc(t.p.short)}${t.who ? `<span class="by">(${esc(t.who)})</span>` : ''}</span><span class="s">${esc(sub)}</span></span>`;
};
function listsBody() {
  const row = (id, art, subOverride = '') => { const l = listKeys(id); return `<div class="lrow ${pl.from === id ? 'cur' : ''}"><button class="open" type="button" data-act="plist" data-v="${esc(id)}">${art === null ? mosaic(rawKeys(id)) : `<span class="lic ${esc(id)}">${plIcon(art)}</span>`}<span class="c"><span class="n">${esc(listName(id))}</span><span class="s">${esc(subOverride || sumText(l))}</span></span></button><button class="ib pb" type="button" data-act="plist-play" data-v="${esc(id)}" aria-label="${tr(`${esc(listName(id))} 듣기`, `Play ${esc(listName(id))}`)}">${icon.play}</button></div>`; };
  const st = window.Offline && window.Offline.supported ? window.Offline.stats() : null;
  const offSub = !st ? '' : st.savedKeys.length ? `${tr(`${st.savedKeys.length}곡 · ${window.Offline.fmtMB(st.savedBytes)} · 오프라인 가능`, `${tr.n(st.savedKeys.length, 'piece')} · ${window.Offline.fmtMB(st.savedBytes)} · works offline`)}` : st.autoKeys.length ? `${tr(`직접 저장 0곡 · 자동 보관 ${st.autoKeys.length}곡 (${window.Offline.fmtMB(st.autoBytes)})`, `None saved · ${st.autoKeys.length} kept automatically (${window.Offline.fmtMB(st.autoBytes)})`)}` : tr('와이파이에서 미리 담아 두세요', 'Save some on Wi-Fi before you go');
  const day = window.Start && window.Start.info();
  return `<div class="body scroll lists">${day ? `<div class="lrow ${pl.from === 'day' ? 'cur' : ''}"><button class="open" type="button" data-act="st-open"><span class="lic day" style="background:${day.bg};color:${day.ink}">${plIcon(PI.all)}</span><span class="c"><span class="n">${tr('오늘의 연주회', 'Today’s concert')}</span><span class="s">${esc(day.name)}</span></span></button></div>` : ''}${window.Ear ? window.Ear.row() : ''}${row('all', PI.all)}${row('fav', PI.heart)}${row('rec', PI.clock)}${st ? row('off', PI.dl, offSub) : ''}<div class="sub"><h2>${tr('내 목록', 'My lists')}</h2><button class="link" type="button" data-act="list-new">${tr('새 목록', 'New list')}</button></div>${myLists().map((x) => row(x.id, null)).join('') || `<p class="empty">${tr('좋아하는 곡을 모아 나만의 목록을 만들어 보세요.', 'Gather the pieces you like into a list of your own.')}</p>`}${smallHtml()}${goneKeys().length ? `<button class="gonerow" type="button" data-act="pgone">${tr(`삭제한 곡 ${goneKeys().length}`, `Removed pieces ${goneKeys().length}`)}</button>` : ''}</div>`;
}
function offlineManageHtml() {
  if (!window.Offline || !window.Offline.supported) return '';
  const st = window.Offline.stats(), b = window.Offline.batchState();
  const favUnsaved = listKeys('fav').filter((k) => !window.Offline.isSaved(k)).length;
  const allUnsaved = listKeys('all').filter((k) => !window.Offline.isSaved(k)).length;
  return `<div class="off-box">
    <div class="off-row"><span>${tr(`직접 저장 ${st.savedKeys.length}곡`, `Saved by you: ${st.savedKeys.length}`)}</span><b>${window.Offline.fmtMB(st.savedBytes)}</b></div>
    <div class="off-row mut"><span>${tr(`최근 재생 자동 보관 ${st.autoKeys.length}곡 (최대 6곡)`, `Kept automatically: ${st.autoKeys.length} (up to 6)`)}</span><span>${window.Offline.fmtMB(st.autoBytes)}</span></div>
    <p class="off-note">${tr('한 번 들은 곡은 자동으로 보관되어 다시 들을 때 데이터를 아낍니다. 아래 버튼으로 와이파이에서 미리 담아 두면 인터넷 없이도 재생됩니다.', 'Pieces you have played are kept so they do not use data again. Save more on Wi-Fi with the buttons below and you can play them without the internet.')}</p>
    <div class="btns">
      ${favUnsaved ? `<button class="btn gold" type="button" data-act="off-fav">${b ? `${tr(`저장 중 (${b.done}/${b.total}) · 멈춤`, `Saving (${b.done}/${b.total}) · Stop`)}` : `${tr(`즐겨찾기 모두 저장 (${favUnsaved}곡)`, `Save all favorites (${favUnsaved})`)}`}</button>` : ''}
      ${allUnsaved ? `<button class="btn" type="button" data-act="off-all">${b ? `${tr(`저장 중 (${b.done}/${b.total}) · 멈춤`, `Saving (${b.done}/${b.total}) · Stop`)}` : `${tr(`전체 곡 저장 (${allUnsaved}곡)`, `Save all pieces (${allUnsaved})`)}`}</button>` : ''}
    </div>
    ${st.totalBytes > 0 ? `<div class="btns" style="margin-top:8px">${st.autoKeys.length ? `<button class="btn" type="button" data-act="off-clear-auto">${tr('자동 보관 비우기', 'Clear automatic copies')}</button>` : ''}<button class="btn del" type="button" data-act="off-clear-all">${tr('저장 모두 비우기', 'Delete all saved pieces')}</button></div>` : ''}
  </div>`;
}
function plistHtml() {
  const id = state.lib.pl; if (!LIST_NAME[id] && !listOf(id)) { state.lib.view = 'lists'; return libraryHtml(); }
  const keys = listKeys(id), mine = !LIST_NAME[id], edit = pl.edit && keys.length > 0, hand = mine || id === 'fav', order = hand && !Sort.now(id).k, now = curKey(), isOff = id === 'off';
  const none = { fav: tr('곡 옆의 하트를 누르면 여기에 모입니다.', 'Press the heart next to a piece and it appears here.'), rec: tr('들은 곡이 여기에 모입니다.', 'Pieces you play appear here.'), off: tr('와이파이에서 곡 옆의 저장 아이콘(↓)을 누르면 기기에 저장됩니다.', 'On Wi-Fi, press the save icon (↓) next to a piece to keep it on this device.') }[id] || tr('아직 곡이 없습니다. 아래에서 곡을 넣어 보세요.', 'No pieces yet. Add some below.');
  const offHeadSub = isOff && window.Offline ? (keys.length ? `${tr(`${keys.length}곡 · ${window.Offline.fmtMB(window.Offline.stats().savedBytes)} · 오프라인 가능`, `${tr.n(keys.length, 'piece')} · ${window.Offline.fmtMB(window.Offline.stats().savedBytes)} · works offline`)}` : none) : (keys.length ? sumText(keys) : none);
  return `<div class="lib"><div class="lib-h"><button class="back" type="button" data-act="lib-back">${icon.back}${tr('목록', 'Lists')}</button>${mine || keys.length ? `<button class="link" type="button" data-act="plist-edit">${edit ? tr('다 됐습니다', 'Done') : tr('고치기', 'Edit')}</button>` : ''}</div>
    <div class="phead">${isOff ? `<span class="lic off big">${plIcon(PI.dl)}</span>` : mosaic(rawKeys(id))}<div><h1>${esc(listName(id))}</h1><p>${esc(offHeadSub)}</p></div></div>
    ${keys.length ? `<div class="btns"><button class="btn gold" type="button" data-act="plist-inorder" data-v="${esc(id)}">${icon.play}${tr('차례로 듣기', 'Play in order')}</button><button class="btn" type="button" data-act="plist-mix" data-v="${esc(id)}">${plIcon(PI.shuf)}${tr('섞어 듣기', 'Shuffle')}</button></div>` : ''}
    <div class="body scroll tracks">${Sort.row(id, keys.length, edit && hand && !order ? `${tr(`위아래로 옮기려면 정렬을 ${Sort.own(id)}로`, `To move pieces up and down, sort by “${Sort.own(id)}”`)}` : '')}${keys.map((k, i) => { const t = track(k), n = t.p.short; return `<div class="trk ${k === now ? 'cur' : ''}"><button class="open" type="button" data-act="plist-track" data-v="${esc(k)}" ${k === now ? 'aria-current="true"' : ''}>${cover(t.p)}${trackText(t)}</button>${edit ? `${order ? `<button class="ib" type="button" data-act="plist-up" data-v="${esc(k)}" aria-label="${tr(`${esc(n)} 위로`, `Move ${esc(n)} up`)}" ${i ? '' : 'disabled'}>${plIcon(PI.up)}</button><button class="ib" type="button" data-act="plist-down" data-v="${esc(k)}" aria-label="${tr(`${esc(n)} 아래로`, `Move ${esc(n)} down`)}" ${i < keys.length - 1 ? '' : 'disabled'}>${plIcon(PI.down)}</button>` : ''}<button class="link out" type="button" data-act="${isOff ? 'off-del' : id === 'all' ? 'ask-remove' : 'plist-out'}" data-v="${esc(k)}" aria-label="${esc(n)} ${isOff ? tr('저장 지우기', 'Delete saved copy') : id === 'all' ? tr('삭제', 'Remove') : tr('빼기', 'Take out')}">${isOff ? tr('저장 지우기', 'Delete saved copy') : id === 'all' ? tr('삭제', 'Remove') : tr('빼기', 'Take out')}</button>` : (window.Offline ? window.Offline.btnHtml(k, n) : '') + heartBtn(k, n) + moreBtn(k, n)}</div>`; }).join('')}
    ${isOff ? offlineManageHtml() : ''}${mine ? `<button class="addrow" type="button" data-act="plist-add">${tr(`${plIcon(PI.plus)}곡 넣기`, `Add ${tr.n(plIcon(PI.plus), 'piece')}`)}</button>` : ''}${edit && id === 'rec' ? `<div class="btns"><button class="btn" type="button" data-act="rec-clear">${tr('모두 비우기', 'Clear all')}</button></div>` : ''}${mine && pl.edit ? `<div class="btns"><button class="btn" type="button" data-act="list-rename" data-v="${esc(id)}">${tr('이름 바꾸기', 'Rename')}</button><button class="btn" type="button" data-act="list-del" data-v="${esc(id)}">${tr('목록 지우기', 'Delete list')}</button></div>` : ''}</div>${miniHtml()}</div>`;
}
function paddHtml() { // 목록에 곡 넣기: 누를 때마다 넣고 뺀다
  const id = state.lib.pl, x = listOf(id); if (!x) { state.lib.view = 'lists'; return libraryHtml(); }
  return `<div class="lib"><div class="lib-h"><button class="back" type="button" data-act="plist" data-v="${esc(id)}">${icon.back}${esc(x.n)}</button><button class="link" type="button" data-act="plist" data-v="${esc(id)}">${tr('다 됐습니다', 'Done')}</button></div><div class="body scroll tracks">${pieces().map((p) => { const on = p.files.some(([f]) => x.l.some((k) => k.split('|')[0] === f)), k = mainFile(p); return `<div class="trk ${on ? 'has' : ''}"><button class="open" type="button" data-act="padd" data-v="${esc(k)}" aria-pressed="${on}">${cover(p)}${trackText(track(k))}<span class="tick">${plIcon(on ? PI.check : PI.plus)}</span></button></div>`; }).join('')}</div></div>`;
}
const queueHtml = () => Playlist.html({ id: 'q-list', edit: true }); // 재생 목록 칸 (playlist.js)
function miniHtml() { // 목록 화면 아래의 '지금 곡' 띠
  const p = pieceOf(state.scoreName), V = state.lib; if (!p || V.fresh) return '';
  const L = essays(), E = L[Math.max(0, passageIndex(L))];
  return `<div class="mini"><button class="go" type="button" data-act="sheet-close">${cover(p)}<span class="c"><span class="n">${esc(p.title)}${agentBy(state.scoreName, state.rec)}</span><span class="s">${state.home && !state.playing ? `${esc(p.who)} · ` : E ? `${esc(split(E.title)[0])} · ` : ''}${mm(state.t)}</span></span></button>${miniBtns()}</div>`;
}

// ===== 곡 메뉴와 목록 이름 =====
function menuSheet(html, name = tr('곡 메뉴', 'Piece menu')) { $('sheet-menu').setAttribute('aria-label', name); $('sheet-menu').innerHTML = `<div class="box mbox scroll">${html}</div>`; openSheet('sheet-menu'); }
const menuHead = (t) => `<div class="mh">${cover(t.p)}<span class="c"><span class="n">${esc(t.p.title)}${t.who ? `<span class="by">(${esc(t.who)})</span>` : ''}</span><span class="s">${esc([t.p.full, t.ver].filter(Boolean).join(' · '))}</span></span></div>`;
function trackMenu(key) {
  const t = track(key); if (!t) return; const v = esc(key), fav = isFav(key), item = (act, d, n, s = '') => `<button class="mi" type="button" data-act="${act}" data-v="${v}">${plIcon(d)}<span><span class="n">${n}</span>${s ? `<span class="s">${s}</span>` : ''}</span></button>`;
  const off = window.Offline && window.Offline.supported ? window.Offline : null;
  const offInfo = off && off.info(key);
  const soloList = !t.rid && state.data[t.file] && Array.isArray(state.data[t.file].solo) ? state.data[t.file].solo : [];
  const offItem = !off ? '' : offInfo
    ? item('off-del', PI.bin, tr('기기 저장 지우기', 'Delete from this device'), `${tr(`현재 ${off.fmtMB(offInfo.bytes)} 보관 중${offInfo.solos && offInfo.solos.length ? ` ${tr(`· 악기별 소리 ${offInfo.solos.length}종 포함`, `, with ${offInfo.solos.length} instrument sounds`)}` : ''}`, `Now using ${off.fmtMB(offInfo.bytes)}${offInfo.solos && offInfo.solos.length ? ` ${tr(`· 악기별 소리 ${offInfo.solos.length}종 포함`, `, with ${offInfo.solos.length} instrument sounds`)}` : ''}`)}`)
      + (soloList.length > ((offInfo.solos || []).length) ? item('off-save-solos', PI.dl, `${tr(`악기별 소리 ${soloList.length}종도 모두 저장`, `Save all ${soloList.length} instrument sounds too`)}`, `${tr(`와이파이 권장 · 약 ${Math.max(5, Math.round(soloList.length * t.dur * 0.0163 / 5) * 5)} MB · 저장하지 않아도 처음 누를 때 받아 둡니다`, `Wi-Fi recommended · about ${Math.max(5, Math.round(soloList.length * t.dur * 0.0163 / 5) * 5)} MB · If you do not save them, each one loads the first time you press it`)}`) : '')
    : item('off-save', PI.dl, tr('기기에 저장 (오프라인 듣기)', 'Save on this device (offline)'), soloList.length ? tr('전체 연주를 저장합니다. 악기별 소리는 처음 누를 때 받습니다', 'Saves the full performance. Instrument sounds load the first time you press them') : tr('인터넷 없이 들을 수 있게 저장합니다', 'Lets you listen without the internet'));
  menuSheet(menuHead(t) + offItem + (key === curKey() ? '' : item('q-next', PI.next, tr('다음에 듣기', 'Play next'), tr('지금 곡이 끝나면 바로 나옵니다', 'Starts right after this piece')) + item('q-last', PI.last, tr('맨 뒤에 넣기', 'Add to the end'), tr('이어서 나올 곡의 끝에 붙습니다', 'Goes after everything in the queue'))) + item('pick-list', PI.plus, tr('내 목록에 넣기', 'Add to my lists')) + item('menu-like', PI.heart, fav ? tr('즐겨찾기에서 빼기', 'Remove from favorites') : tr('즐겨찾기에 넣기', 'Add to favorites')) + `<button class="mi" type="button" data-act="menu-piece" data-v="${esc(t.p.id)}">${plIcon(PI.all)}<span><span class="n">${tr('다른 버전과 곡 정보', 'Other versions and details')}</span></span></button>`
    + (state.lib.view === 'plist' && $('sheet-menu').dataset.from === 'list' && !['all', 'fav', 'off'].includes(state.lib.pl) ? item('menu-out', PI.x, state.lib.pl === 'rec' ? tr('최근에 들은 곡에서 빼기', 'Remove from recently played') : tr('이 목록에서 빼기', 'Take out of this list')) : '')
    + (window.SongOut ? window.SongOut.row(t, v) : '') + (window.Trial ? window.Trial.row(t, v) : '') + `<button class="mi del" type="button" data-act="ask-remove" data-v="${v}">${plIcon(PI.bin)}<span><span class="n">${tr('삭제', 'Remove')}</span></span></button>`);
}
function pickListSheet(key) {
  const t = track(key); if (!t) return;
  menuSheet(menuHead(t) + myLists().map((x) => `<button class="mi two" type="button" data-act="put-list" data-v="${esc(x.id)}" data-k="${esc(key)}"><span class="n">${esc(x.n)}</span><span class="s">${x.l.includes(key) ? tr('들어 있음', 'Already in it') : `${tr(`${listKeys(x.id).length}곡`, `${tr.n(listKeys(x.id).length, 'piece')}`)}`}</span></button>`).join('') + `<button class="mi" type="button" data-act="list-new" data-k="${esc(key)}">${plIcon(PI.plus)}<span><span class="n">${tr('새 목록 만들기', 'New list')}</span></span></button>`);
}
function nameSheet(id, key = '') { // id가 없으면 새 목록
  const x = id && listOf(id);
  menuSheet(`<label class="mt" for="list-name">${x ? tr('목록 이름 바꾸기', 'Rename list') : tr('새 목록 이름', 'Name of the new list')}</label><input id="list-name" type="text" maxlength="40" value="${x ? esc(x.n) : ''}" placeholder="${tr('예: 잠들기 전', 'Example: Before sleep')}" enterkeyhint="done" /><div class="btns"><button class="btn" type="button" data-act="sheet-close">${tr('취소', 'Cancel')}</button><button class="btn gold" type="button" data-act="list-save" data-v="${esc(id || '')}" data-k="${esc(key)}">${x ? tr('바꾸기', 'Rename') : tr('만들기', 'Create')}</button></div>`);
  $('list-name').focus();
}
function saveName(id, key) {
  const n = $('list-name').value.trim(); if (!n) { toast(tr('목록 이름을 적어 주세요.', 'Please type a name for the list.')); return; }
  closeSheet('sheet-menu');
  if (id) { changeList(id, (x) => ({ ...x, n })); afterList(); return; }
  const nid = `m-${newId()}`; changeList(nid, (x) => x, { id: nid, n, l: key ? [key] : [] });
  if (key) { toast(`${tr(`${n}에 넣었습니다.`, `Added to ${n}.`)}`, 1800); afterList(); } else { pl.edit = false; goLib({ view: 'plist', pl: nid, tab: 'lists' }); }
}
const qChanged = () => { savePl(); Playlist.refresh(); };

const playerActions = {
  prev: () => skip(-1), next: () => skip(1), 'pas-prev': () => step(-1), 'pas-next': () => step(1),
  shuffle: () => { pl.shuf = !pl.shuf; rebuild(); renderPlayer(); qChanged(); toast(pl.shuf ? tr('섞어 듣습니다.', 'Shuffle is on.') : tr('차례대로 듣습니다.', 'Playing in order.'), 1800); },
  repeat: () => { pl.rep = (pl.rep + 1) % 3; renderPlayer(); qChanged(); toast([tr('반복을 껐습니다.', 'Repeat is off.'), tr('목록 전체를 반복합니다.', 'Repeating the whole list.'), tr('이 곡만 반복합니다.', 'Repeating this piece.')][pl.rep], 1800); },
  'like-now': () => like(curKey()), like: (v) => like(v), 'track-menu': (v, el) => { $('sheet-menu').dataset.from = el.closest('.trk') ? 'list' : ''; trackMenu(v); },
  'ask-remove': removeSheet, remove: (v, el) => removeTracks(v, el.dataset.all === '1'), pgone: () => goLib({ view: 'pgone' }), restore: (v) => { const t = goneInfo(v); takeOut('gone', [v]); toast(`${tr(`${t ? t.p.short : tr('곡', 'Piece')} · 되살렸습니다.`, `${t ? t.p.short : tr('곡', 'Piece')} · Brought back.`)}`, 1800); afterList(); },
  'menu-out': (v) => { closeSheet('sheet-menu'); takeOut(state.lib.pl, [v]); toast(tr('목록에서 뺐습니다.', 'Removed from the list.'), 1800); afterList(); hearted(state.lib.pl, v, false); }, 'rec-clear': (v, el) => { if (!sure(el, tr('모두 비우기', 'Clear all'))) return; takeOut('rec', listOf('rec').l); pl.edit = false; renderLibrary(); },
  plist: (v) => { pl.edit = false; goLib({ view: 'plist', pl: v }); }, 'plist-play': (v) => playList(v), 'plist-inorder': (v) => playList(v, null, false), 'plist-mix': (v) => playList(v, null, true), 'plist-track': (v) => playList(state.lib.pl, v),
  'plist-edit': () => { pl.edit = !pl.edit; renderLibrary(); }, 'plist-up': (v) => { moveIn(state.lib.pl, v, -1); renderLibrary(); }, 'plist-down': (v) => { moveIn(state.lib.pl, v, 1); renderLibrary(); }, 'plist-out': (v) => { takeOut(state.lib.pl, [v]); renderLibrary(); hearted(state.lib.pl, v, false); }, 'plist-add': () => goLib({ view: 'padd' }),
  padd: (v) => { const x = listOf(state.lib.pl), p = pieceOf(v.split('|')[0]), had = x.l.filter((k) => p.files.some(([f]) => f === k.split('|')[0])); if (had.length) takeOut(x.id, had); else putIn(x.id, v); renderLibrary(); },
  'list-new': (v, el) => nameSheet('', el.dataset.k || ''), 'list-rename': (v) => nameSheet(v), 'list-save': (v, el) => saveName(v, el.dataset.k),
  'list-del': (v, el) => { if (!sure(el, tr('목록 지우기', 'Delete list'))) return; changeList(v, () => null); if (pl.from === v) { pl.from = 'all'; savePl(); } goLib({ view: 'lists' }); },
  'q-go': (v) => { const i = Number(v), x = pl.q[i]; if (!x) return; pushPast(); pl.q = pl.q.slice(i + 1); openTrack(x.k, true); },
  'q-up': (v) => { const i = Number(v); if (i < 1) return; [pl.q[i - 1], pl.q[i]] = [{ ...pl.q[i], u: 1 }, pl.q[i - 1]]; qChanged(); }, 'q-out': (v) => { pl.q.splice(Number(v), 1); qChanged(); },
  'q-next': (v) => { pl.q = [{ k: v, u: 1 }, ...pl.q.filter((x) => x.k !== v)]; closeSheet('sheet-menu'); qChanged(); toast(tr('다음 곡으로 넣었습니다.', 'Will play next.'), 1800); },
  'q-last': (v) => { pl.q = [...pl.q.filter((x) => x.k !== v), { k: v, u: 1 }]; closeSheet('sheet-menu'); qChanged(); toast(tr('맨 뒤에 넣었습니다.', 'Added to the end.'), 1800); },
  'menu-like': (v) => { closeSheet('sheet-menu'); like(v); }, 'menu-piece': (v) => { closeSheet('sheet-menu'); showPiece(v); }, 'pick-list': pickListSheet,
  'put-list': (v, el) => { putIn(v, el.dataset.k); closeSheet('sheet-menu'); toast(`${tr(`${listName(v)}에 넣었습니다.`, `Added to ${listName(v)}.`)}`, 1800); afterList(); },
  'off-toggle': (v) => {
    if (!window.Offline) return;
    if (window.Offline.isBusy(v)) return;
    if (window.Offline.isSaved(v)) { trackMenu(v); return; }
    window.Offline.saveTrack(v);
  },
  'off-save': (v) => { closeSheet('sheet-menu'); if (window.Offline) window.Offline.saveTrack(v); },
  'off-save-solos': (v) => { closeSheet('sheet-menu'); if (window.Offline) window.Offline.saveTrack(v, { withSolos: true }); },
  'off-del': (v) => { closeSheet('sheet-menu'); if (window.Offline) window.Offline.removeTrack(v); },
  'sleep-open': () => Sleep.open(), 'sleep-set': (v) => { closeSheet('sheet-menu'); Sleep.set(v); },
  'sort-open': (v) => Sort.open(v), 'sort-set': (v, el) => { closeSheet('sheet-menu'); Sort.set(v, el.dataset.k); },
  small: async (v) => {
    const ok = await window.Offline.setSmall(v === '1'); if (!ok) { await window.Offline.setSmall(false); toast(tr('작은 소리 목록을 받지 못했습니다. 연결을 확인하고 다시 눌러 주세요.', 'Could not get the list of small files. Check your connection and try again.'), 4000); }
    renderLibrary(); if (!state.playing && !held && link.kind === 'net') connectAudio(false, state.t); // 아직 듣지 않은 곡이면 고른 소리로 바꿔 둔다
  },
  'off-fav': () => { if (window.Offline) window.Offline.saveBatch(listKeys('fav'), tr('즐겨찾기', 'Favorites')); },
  'off-all': () => { if (window.Offline) window.Offline.saveBatch(listKeys('all'), tr('전체 곡', 'All pieces')); },
  'off-clear-auto': (v, el) => { if (!sure(el, tr('자동 보관 비우기', 'Clear automatic copies'))) return; if (window.Offline) window.Offline.clearAll(true); },
  'off-clear-all': (v, el) => { if (!sure(el, tr('저장 모두 비우기', 'Delete all saved pieces'))) return; if (window.Offline) window.Offline.clearAll(false); }
};
