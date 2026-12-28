// 정렬 (2026-12-24 마루): 앨범과 곡 목록을 새로 넣은 순·이름·작곡가·길이로 본다.
// 보는 차례만 바꾼다. 직접 정한 차례(store의 l)는 그대로 있어 언제든 돌아간다. 고른 정렬은 이 기기에만 남는다.
// 앨범과 전체 곡은 같은 정렬('all')을 쓴다. 보이는 차례대로 이어서 나오게 하려는 것이다(player.js의 listKeys).
const Sort = (() => {
  const KEY = 'orchestra-sort', ko = new Intl.Collator(tr('ko', 'en'), { numeric: true }); let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* 처음 */ }
  const KIND = { new: [tr('새로 넣은 순', 'Newest'), tr('먼저 넣은 순', 'Oldest'), (a, b) => b.at - a.at], name: [tr('이름순', 'Name A to Z'), tr('이름 거꾸로', 'Name Z to A'), (a, b) => ko.compare(a.name, b.name)], who: [tr('작곡가순', 'Composer A to Z'), tr('작곡가 거꾸로', 'Composer Z to A'), (a, b) => ko.compare(a.who, b.who)], dur: [tr('짧은 곡부터', 'Shortest'), tr('긴 곡부터', 'Longest'), (a, b) => a.dur - b.dur] };
  const own = (id) => ({ all: tr('처음 차례', 'Default'), rec: tr('최근에 들은 순', 'Recently played'), off: tr('저장한 순', 'Recently saved') }[id] || tr('내가 정한 차례', 'My order'));
  const now = (id) => { const v = String(S[id] || ''), back = v[0] === '-', k = back ? v.slice(1) : v; return KIND[k] ? { k, back } : { k: '', back: false }; };
  const label = (id) => { const { k, back } = now(id); return k ? KIND[k][back ? 1 : 0] : own(id); };
  const added = (files) => Math.max(0, ...files.map((f) => Date.parse((state.data[f] || {}).added || '') || 0)); // 앨범과 전체 곡은 새 버전이 들어온 때도 친다(찾기 화면의 '새로 들어온 곡'과 같다)
  function run(id, list, info) {
    const { k, back } = now(id); if (!k) return list; const f = KIND[k][2], d = back ? -1 : 1;
    return list.map((x, i) => ({ x, i, ...info(x) })).sort((a, b) => d * f(a, b) || ko.compare(a.name, b.name) || a.i - b.i).map((o) => o.x);
  }
  const keys = (id, l) => run(id, l, (key) => { const t = track(key); return { name: t.p.short, who: t.p.who, dur: t.dur, at: added(id === 'all' ? t.p.files.map(([f]) => f) : [t.file]) }; });
  const albums = (l) => run('all', l, (p) => ({ name: p.short, who: p.who, dur: (state.data[mainFile(p)] || {}).dur || p.dur || 0, at: added(p.files.map(([f]) => f)) }));
  const ICON = 'M7 4.500v13M7 17.500l-3-3M7 17.500l3-3M15 17.500v-13M15 4.500l-3 3M15 4.500l3 3';
  const row = (id, n, left = '') => (n < 2 ? '' : `<div class="srow"><span>${left}</span><button type="button" data-act="sort-open" data-v="${esc(id)}" aria-haspopup="dialog" aria-label="${tr(`정렬 바꾸기. 지금은 ${label(id)}`, `Change sorting. Now: ${label(id)}`)}">${plIcon(ICON)}${label(id)}</button></div>`);
  function open(id) {
    const { k, back } = now(id), item = (v, name, on, sub = '') => `<button class="mi sorti" type="button" data-act="sort-set" data-v="${esc(id)}" data-k="${v}" aria-pressed="${on}"><span class="c"><span class="n">${name}</span>${sub ? `<span class="s">${sub}</span>` : ''}</span>${on ? plIcon(PI.check) : ''}</button>`;
    menuSheet(`<h2 class="mt">${tr('정렬', 'Sort')}</h2>${item('', own(id), !k)}${Object.entries(KIND).map(([v, [a, b]]) => (v === k ? item(back ? v : `-${v}`, back ? b : a, true, `${tr(`한 번 더 누르면 ${back ? a : b}`, `Press again for ${back ? a : b}`)}`) : item(v, a, false))).join('')}`, tr('정렬', 'Sort'));
  }
  function set(id, v) {
    if (v) S[id] = v; else delete S[id]; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 남기지 못해도 지금은 된다 */ }
    if (pl.from === id && !pl.shuf) rebuild(); // 듣는 중인 목록이면 이어서 나올 곡도 보이는 차례로
    renderLibrary(); qChanged(); renderPlayer();
  }
  return { keys, albums, row, open, set, now, label, own };
})();
