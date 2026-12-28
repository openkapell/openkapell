// 해설, 곡 이야기, 작곡가 글을 그 곡이나 작곡가를 열 때 받는다 (2026-12-27 마루). 처음 여는 화면에는 목록(songs.js)만 온다
// 받는 곳(영어 화면에서 영어 글이 있으면 /texts/en/): /texts/<앨범>.json { essays, about } · /texts/who-<작곡가>.json · /texts/all.json { essays } 모든 해설. 찾기를 열 때
// 주소 끝의 r 은 내용의 지문(songs.js 의 texts)이다. 글이 바뀐 것만 새로 받고, 나머지는 기기에 둔 것을 쓴다(sw.js). 저장한 곡의 글은 offline.js 가 함께 둔다
// 받은 글은 DEFAULT_ESSAYS 와 ABOUT 에 더하고 'texts' 신호를 보낸다(받지 못했을 때도). 받기 전의 ABOUT 에는 목록이 쓰는 칸(원어 제목, 해, 태어난 곳, 초상이 있는지)만 있다
window.Texts = (() => {
  const S = window.SONGS, E = window.DEFAULT_ESSAYS, A = window.ABOUT, got = new Map(), going = new Map(), miss = new Map(), AGAIN = 5000;
  const en = (name) => (tr.en && S.en && S.en.texts[name]) || '', rev = (name) => en(name) || S.texts[name];
  const url = (name) => `/texts/${en(name) ? 'en/' : ''}${name}.json?r=${rev(name)}`, has = (name) => !rev(name) || got.has(name);
  function put(name, x) {
    if (name.startsWith('who-')) { const k = name.slice(4); A.people[k] = Object.assign(A.people[k] || {}, x); return; }
    Object.assign(E, x.essays || {}); if (x.about) A.pieces[name] = Object.assign(A.pieces[name] || {}, x.about);
  }
  function song(name) { // 받았으면 true. 받지 못했으면 false 이고, 5초 뒤부터 다시 물을 수 있다
    const r0 = rev(name); if (!r0 || got.get(name) === r0) return Promise.resolve(true); if (going.has(name)) return going.get(name);
    if (Date.now() - (miss.get(name) || 0) < AGAIN) return Promise.resolve(false);
    const p = fetch(url(name)).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((x) => { put(name, x); got.set(name, r0); miss.delete(name); return true; }).catch(() => { miss.set(name, Date.now()); return false; })
      .then((ok) => { going.delete(name); window.dispatchEvent(new CustomEvent('texts', { detail: name })); return ok; });
    going.set(name, p); return p;
  }
  const pieceIn = (file) => window.Library.PIECES.find((p) => p.files.some(([f]) => f === file)), namesOf = (file) => { const p = pieceIn(file); return p ? [p.id, `who-${p.by}`].filter((n) => S.texts[n]) : []; };
  const ready = (file) => { const p = pieceIn(file); return !p || has(p.id) || got.has('all'); }; // 그 악보의 기본 해설이 와 있는지. 앱의 곡이 아니면 받을 것이 없다
  function renew(N) { // 듣는 중에 새 목록을 받았다(sync.js). 읽던 글은 그대로 두고, 바뀐 글은 다음에 열 때 새로 받는다
    S.texts = N.texts; S.en = N.en; for (const k of ['covers', 'bowing', 'lead']) Object.assign(S[k], N[k]);
    for (const k of ['pieces', 'people']) for (const [id, x] of Object.entries(N.about[k])) { const { face, ...rest } = x; A[k][id] = Object.assign(A[k][id] || (face ? { face } : {}), rest); }
  }
  // 글이 오기 전에 그 자리에 둘 것. 받지 못했을 때만 말이 보인다
  const wait = (name, cls = 'tx') => { song(name); return `<p class="${cls}" role="status">${miss.has(name) && !going.has(name) ? tr('글을 받지 못했습니다. 인터넷에 연결되면 나옵니다.', 'The text did not arrive. It will appear when you are online.') : ''}</p>`; };
  window.addEventListener('online', () => { const L = [...miss.keys()]; miss.clear(); L.forEach(song); });
  return { url, has, song, wait, ready, renew, all: () => song('all'), file: (f) => Promise.all(namesOf(f).map(song)), urls: (f) => namesOf(f).map(url) };
})();
