// 지금 듣는 곡 (2026-12-26 마루): 연주 화면의 제목을 누르면 곡과 작곡가를 바로 본다
// 해설 칸의 '곡 이야기'를 모든 화면에서 열고, 그 안을 '곡 | 작곡가' 둘로 나눈다. 글은 texts.js, 그리는 조각은 about.js 의 것을 쓴다
// 여기서 고른 곡은 화면을 닫지 않고 바로 튼다. 작곡가의 곡은 쓴 차례로 이어지고(목록 이름 'by:<작곡가 id>', player.js 의 rawKeys), 듣던 곡과 자리는 back 에 적어 두었다가 되돌린다
// 저장하는 것은 없다. 상태는 S 뿐이다: view 'piece' 곡 · 'who' 작곡가, id 보고 있는 곡, at 그때 나오던 악보, back 듣던 곡
window.Now = (() => {
  const S = { view: 'piece', id: '', at: '', back: null }, KEEP = 30 * 60e3; // 30분이 지난 '듣던 곡'은 잊는다
  const cur = () => pieceOf(state.scoreName), byId = (id) => pieces().find((p) => p.id === id), phone = () => state.layout === 'phone';
  const reading = () => phone() && !$('sheet-notes').hidden && state.tab === 'about'; // 폰에서 읽는 중
  // 보여 줄 곡. 폰에서 읽는 동안에는 다음 곡으로 넘어가도 보던 글을 그대로 둔다. 늘 펼쳐져 있는 아이패드와 PC의 칸은 곡이 바뀌면 지금 곡을 따라간다
  function piece() { const keep = (reading() || S.at === state.scoreName) && byId(S.id); if (keep && AB.of(keep)) return keep; const p = cur(); S.id = p ? p.id : ''; S.at = state.scoreName; return p; }
  const can = () => Boolean(AB.of(piece())), key = () => { const p = piece(); return p ? (S.view === 'who' ? `who:${p.by}` : p.id) : ''; };

  // ── 작곡가의 곡: 쓴 차례. 버전이 여럿이면 하트를 누른 버전, 없으면 맨 앞 버전
  const keys = (by) => pieces().filter((p) => p.by === by).map((p, i) => ({ p, i, y: (AB.of(p) || {}).year || 9999 })).sort((a, b) => a.y - b.y || a.i - b.i).map((x) => mainFile(x.p));
  const row = (k, list, y) => {
    const t = track(k); if (!t) return ''; const p = t.p, c = cur(), on = Boolean(c && c.id === p.id), sub = [list ? '' : p.who, y ? `${tr(`${y}년`, `${y}`)}` : '', mm(t.dur)].filter(Boolean).join(' · ');
    return `<div class="nw-row${on ? ' on' : ''}"><button class="nw-pl" type="button" data-act="now-play" data-v="${esc(k)}" data-l="${esc(list)}" aria-label="${esc(p.title)} ${on ? tr('멈추거나 이어 듣기', 'Pause or resume') : tr('듣기', 'Listen')}"${on ? ' aria-current="true"' : ''}><span class="cv">${cover(p)}<span class="ov">${on ? Playlist.eq : ""}${icon.play}</span></span><span class="c"><b>${esc(p.title)}</b><i>${on ? `<em>${tr('지금 곡', 'Now playing')}</em> · ` : ''}${esc(sub)}</i></span></button>${AB.of(p) ? `<button class="ib" type="button" data-act="now-piece" data-v="${esc(p.id)}" aria-label="${tr(`${esc(p.title)} 이야기 보기`, `Read about ${esc(p.title)}`)}">${plIcon(PI.right)}</button>` : ''}</div>`;
  };
  const near = (p, name) => { const L = ((AB.of(p) || {}).near || []).map(([id, y]) => [byId(id), y]).filter(([x]) => x); return L.length ? `<section><h2>${name}</h2><div class="nw-list">${L.map(([x, y]) => row(mainFile(x), '', y)).join('')}</div></section>` : ''; };

  // ── 그리기
  const tabs = (p) => `<div class="ltabs nw-tabs" role="tablist" aria-label="${tr('곡과 작곡가', 'The piece and its composer')}">${[['piece', p.short], ['who', p.who]].map(([k, n]) => `<button role="tab" type="button" data-act="now-view" data-v="${k}" aria-selected="${S.view === k}">${esc(n)}</button>`).join('')}</div>`;
  function who(p) {
    const L = keys(p.by), one = L.length < 2;
    return `<section><div class="nw-h"><h2>${tr(`내 음악에 있는 곡${one ? '' : ` ${L.length}`}`, `In your music${one ? '' : ` ${L.length}`}`)}</h2>${one ? '' : `<button class="link" type="button" data-act="now-all" data-v="${esc(p.by)}">${icon.play}${tr('차례로 듣기', 'Play in order')}</button>`}</div><div class="nw-list">${L.map((k) => row(k, `by:${p.by}`, (AB.of(track(k).p) || {}).year)).join('')}</div></section>${one ? near(p, tr('같은 무렵, 다른 작곡가의 곡', 'From the same years, by other composers')) : ''}`;
  }
  function html() {
    const p = piece(), w = S.view === 'who' && AB.person(p.by), c = cur(), other = !c || c.id !== p.id, k = mainFile(p);
    const go = other ? `<button class="btn gold nw-go" type="button" data-act="now-play" data-v="${esc(k)}" data-l="${listKeys(`by:${p.by}`).length > 1 ? `by:${esc(p.by)}` : ''}">${icon.play}${tr('이 곡 듣기', 'Play this piece')}</button>` : '';
    return `${tabs(p)}<div class="list scroll" id="about-all" data-p="${esc(key())}">${w ? AB.sideWho(p, who(p)) : AB.side(p, go, near(p, tr('같은 무렵의 곡', 'From the same years')))}</div>${foot(p)}`;
  }
  function foot(p) {
    const b = S.back; if (b && (b.key === curKey() || Date.now() - b.at > KEEP || !track(b.key))) S.back = null;
    const back = S.back ? `<button class="nw-back" type="button" data-act="now-back">${icon.back}<span>${tr('듣던 곡으로', 'Back to the piece playing')}<i>${esc(S.back.n)} ${mm(S.back.t)}</i></span></button>` : '';
    if (!phone()) return back; const c = cur(), away = c && c.id !== p.id && AB.of(c); // 읽는 사이에 다른 곡으로 넘어갔다
    return `${back}${c ? `<div class="mini"><button class="go" type="button" data-act="${away ? 'now-info' : 'sheet-close'}">${cover(c)}<span class="c"><span class="n">${esc(c.title)}${agentBy(state.scoreName, state.rec)}</span><span class="s">${away ? tr('지금 나오는 곡의 이야기 보기', 'Read about the piece playing now') : tr('연주 화면으로', 'Back to the player')}</span></span></button>${miniBtns()}</div>` : ''}`;
  }

  // ── 누르기
  const show = (view, id) => { S.view = view; if (id) { S.id = id; S.at = state.scoreName; } const a = $('about-all'); if (a) a.scrollTop = 0; renderNotes(); };
  function open() { // 연주 화면의 제목
    const p = cur(); if (!p) { actions['open-library'](); return; } if (!AB.of(p)) { showPiece(p.id); return; } // 이야기가 없는 곡(올린 악보)은 곡 화면
    if (document.body.dataset.short === '1' && state.sel) actions['inst-close'](); // 눕힌 폰은 악기 설명이 이 칸을 덮는다
    state.tab = 'about'; if (phone() && $('sheet-notes').hidden) { S.id = p.id; S.at = state.scoreName; S.view = 'piece'; actions['open-notes']('about'); if ($('about-all')) $('about-all').scrollTop = 0; } else show('piece', p.id);
  }
  function play(k, list) {
    const t = track(k), c = cur(); if (!t) return; if (c && c.id === t.p.id) { togglePlay(); return; }
    if (!S.back && c && (state.t > 1 || state.playing)) S.back = { key: curKey(), t: state.t, from: pl.from, q: [...pl.q], n: c.short, at: Date.now() };
    const from = list || (listKeys(pl.from).includes(k) ? pl.from : 'all'), mine = pl.q.filter((x) => x.u && x.k !== k), has = new Set(mine.map((x) => x.k)); // 직접 '다음에 듣기'로 넣은 곡은 그대로 먼저 나온다
    pushPast(); pl.from = from; pl.cur = k; pl.q = [...mine, ...restOf(k, from).filter((x) => !has.has(x.k))]; S.id = t.p.id; S.at = t.file; openTrack(k, true); renderNotes();
  }
  function back() {
    const b = S.back, t = b && track(b.key); S.back = null; if (!t) { renderNotes(); return; }
    pushPast(); pl.from = b.from; pl.cur = b.key; pl.q = b.q.filter((x) => track(x.k)); savePl(); S.id = t.p.id; S.at = t.file;
    openScore(t.file, { recId: t.rid, play: true, at: b.t }).then(() => { if (state.scoreName === t.file && !audioEl.getAttribute('src') && !held) makeSound(); }); renderNotes();
  }
  const acts = {
    'now-info': () => { if (reading()) show('piece', (cur() || {}).id); else open(); }, 'now-view': (v) => show(v), 'now-piece': (v) => show('piece', v), 'now-song': (v) => { closeSheet('sheet-notes'); showPiece(v); },
    'now-play': (v, el) => play(v, el.dataset.l), 'now-back': back,
    'now-all': (v) => { // 처음 곡부터. 지금 곡이 그 처음 곡이면 끊지 않고 뒤만 잇는다
      const L = keys(v), c = cur(); if (!L.length) return; pl.shuf = false;
      if (c && c.id === track(L[0]).p.id) { pl.from = `by:${v}`; rebuild(); savePl(); if (!state.playing) togglePlay(); renderNotes(); } else play(L[0], `by:${v}`);
      renderPlayer(); toast(`${tr(`${LIB.COMPOSERS[v][0]}의 곡 ${L.length}곡을 쓴 차례로 듣습니다.`, `Playing ${tr.n(L.length, 'piece')} by ${LIB.COMPOSERS[v][0]} in the order they were written.`)}`, 2400);
    }
  };
  return { html, can, key, keys, open, acts, _: S };
})();
