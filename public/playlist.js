// 재생 목록 (2026-12-23 마루): 지금 재생하는 목록을 지나온 곡, 지금 곡, 나올 곡 순서로 한 번에 보여 준다
// 평소 화면의 '재생 목록' 칸, 전체 화면의 옆 서랍, 작은 창(tiny.js)이 모두 이 그림을 쓴다. 재생 순서와 저장은 player.js가 맡는다
const Playlist = (() => {
  let view = null; const seen = new WeakMap(); // view: 들여다보는 다른 목록. 없으면 지금 재생하는 목록
  const lists = () => [...(pl.from === 'day' ? ['day'] : []), 'all', 'fav', 'rec', 'off', ...myLists().map((x) => x.id), ...(isBy(pl.from) ? [pl.from] : [])].filter((id) => id === pl.from || listKeys(id).length);
  const shown = () => (view && view !== pl.from && lists().includes(view) ? view : pl.from);
  function rows() {
    const id = shown(), cur = curKey(); if (id !== pl.from) return listKeys(id).map((k) => ({ k, at: k === cur ? 'now' : 'other' }));
    const next = pl.q.map((x, i) => ({ k: x.k, i, at: 'next' })).filter((x) => track(x.k)), rest = new Set(next.map((x) => x.k)), base = listKeys(pl.from), i = placeOf(cur, base);
    const past = [...new Set(pl.shuf ? pl.h : i > 0 ? base.slice(0, i) : [])].filter((k) => k !== cur && !rest.has(k) && track(k));
    return [...past.map((k) => ({ k, at: 'past' })), { k: cur, at: 'now' }, ...next];
  }
  const eq = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>';
  function html(o = {}) { // o.edit: 순서 바꾸기와 빼기 단추까지
    const id = shown(), L = rows(), left = L.filter((x) => x.at === 'next').length, note = id !== pl.from ? '' : pl.rep === 2 ? tr('이 곡만 되풀이합니다.', 'Repeating this piece.') : left ? '' : pl.rep ? tr('마지막 곡입니다. 끝나면 처음으로 돌아갑니다.', 'This is the last piece. The list starts over after it.') : tr('마지막 곡입니다. 끝나면 멈춥니다.', 'This is the last piece. The music stops after it.');
    let first = true; return `<div class="pl-chips" role="group" aria-label="${tr('목록 고르기', 'Choose a list')}">${lists().map((x) => `<button type="button" data-act="pl-view" data-v="${esc(x)}" aria-pressed="${x === id}">${x === pl.from ? '<i class="on"></i>' : ''}${esc(listName(x))}</button>`).join('')}</div>
      <div class="pl-set"><button class="tg ${pl.shuf ? 'on' : ''}" type="button" data-act="shuffle" aria-pressed="${pl.shuf}">${plIcon(PI.shuf)}${tr('섞어 듣기', 'Shuffle')}</button><button class="tg ${pl.rep ? 'on' : ''}" type="button" data-act="repeat">${plIcon(PI.rep)}${[tr('반복', 'Repeat'), tr('전체 반복', 'Repeat all'), tr('한 곡 반복', 'Repeat one')][pl.rep]}</button>${Sleep.button()}</div>
      <div class="list scroll pl-list" ${o.id ? `id="${o.id}"` : ''}>${L.map((x, j) => { const t = track(x.k); if (!t) return ''; const head = x.at === 'next' && first ? (first = false, `<h3>${tr(`이어서 나올 곡 ${left}`, `Up next ${left}`)}</h3>`) : '', up = L[j - 1] && L[j - 1].at === 'next';
        return `${head}<div class="trk ${x.at}"><button class="open" type="button" data-act="pl-go" data-v="${esc(x.k)}" data-l="${esc(id)}" ${x.at === 'next' ? `data-i="${x.i}"` : ''} ${x.at === 'now' ? 'aria-current="true"' : ''}>${cover(t.p)}${trackText(t)}${x.at === 'now' ? eq : ''}</button>${o.edit && x.at === 'next' ? `<button class="ib" type="button" data-act="q-up" data-v="${x.i}" aria-label="${tr(`${esc(t.p.short)} 먼저 듣기`, `Move ${esc(t.p.short)} up the queue`)}" ${up ? '' : 'disabled'}>${plIcon(PI.up)}</button><button class="ib" type="button" data-act="q-out" data-v="${x.i}" aria-label="${tr(`${esc(t.p.short)} 빼기`, `Take out ${esc(t.p.short)}`)}">${plIcon(PI.x)}</button>` : ''}</div>`; }).join('')}${note ? `<p class="qn">${note}</p>` : ''}</div>`;
  }
  function settle(list, top) { // 곡이 바뀌었거나 처음 열면 지금 곡이 보이게, 아니면 보던 자리 그대로
    if (!list) return; if (!list.clientHeight) { requestAnimationFrame(() => { if (list.isConnected && list.clientHeight) settle(list, null); }); return; } // 막 열리는 중
    const host = list.parentElement, key = `${shown()}|${curKey()}`, now = list.querySelector('.trk.now');
    if (now && (top === null || seen.get(host) !== key)) list.scrollTop = Math.max(0, now.offsetTop - 64); else list.scrollTop = top || 0; seen.set(host, key);
  }
  function fill(host, o) { const old = host.querySelector('.pl-list'), top = old ? old.scrollTop : null; host.innerHTML = html(o); settle(host.querySelector('.pl-list'), top); }
  function refresh() { // 지금 열려 있는 곳만 다시 그린다
    if (state.tab === 'next') renderNotes(); if (drawer.on) fill($('full-list-in')); if (window.Tiny) window.Tiny.refresh();
  }
  const drawer = { on: false };
  function open(on) { drawer.on = on; const d = $('full-list'); d.hidden = !on; document.body.dataset.flist = on ? '1' : '0'; $('f-list').setAttribute('aria-expanded', String(on)); if (on) { seen.delete($('full-list-in')); fill($('full-list-in')); } }
  const acts = {
    'pl-view': (v) => { view = v; refresh(); },
    'pl-go': (v, el) => { const id = el.dataset.l; view = null; if (id !== pl.from) playList(id, v); else if (el.dataset.i !== undefined) actions['q-go'](el.dataset.i); else if (v === curKey()) togglePlay(); else playList(id, v); refresh(); },
    'full-list': () => { if (full.side) { state.tab = state.tab === 'next' ? 'story' : 'next'; renderNotes(); showUi(true); return; } open(!drawer.on); showUi(true); }
  };
  return { html, settle, fill, refresh, open, acts, eq, get on() { return drawer.on; } };
})();
window.Playlist = Playlist;
