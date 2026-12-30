// 찾기 — 곡 · 작곡가 · 악기 · 해설 속 대목 · 내 메모를 한 칸에서 찾는다. 음악 첫 화면의 '이어 듣기'와 '새로 들어온 곡'도 여기서 그린다 (2026-12-24 마루)
// 첫소리만 쳐도 찾는다(ㅂㄹㄹ → 볼레로). 띄어 쓴 낱말은 모두 들어 있어야 한다(그리그 바순).
const Finder = (() => {
  const KEY = 'orchestra-finds', CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', FEW = { song: 4, comp: 3, pas: 4, inst: 3, play: 3, memo: 3 };
  // 사람마다 다르게 적는 이름
  const ALIAS = { tchaikovsky: '차이코프스키 차이콥스키', dvorak: '드보르작 드보르쟉', rachmaninoff: '라흐마니노프 라흐마니노브', bach: '바하', 'saint-saens': '생상 생상스', shostakovich: '쇼스타코비치', beethoven: '베에토벤', satie: '사띠', ravel: '라벨', williams: 'john williams', hisaishi: 'joe hisaishi 지브리', tizol: 'duke ellington 듀크 엘링턴' };
  const ICON = { find: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.6"/><path d="M12.9 12.9L17 17"/></svg>', x: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.500 5.500l9 9M14.500 5.500l-9 9"/></svg>', go: '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M9 5l6 6-6 6"/></svg>', play: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M9 5.500v17l14-8.500z"/></svg>' };

  // ----- 글자 맞추기: 빈칸과 기호를 빼고 소문자로 견주되, 원래 글자의 자리를 기억해 색칠한다 -----
  const flat = (s) => { let t = ''; const at = [], S = String(s || '').normalize('NFC'); for (let i = 0; i < S.length; i++) if (/[\p{L}\p{N}]/u.test(S[i])) { t += S[i].toLowerCase()[0]; at.push(i); } return { s: S, t, at }; };
  const cho = (t) => [...t].map((c) => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join('');
  const words = (q) => String(q || '').normalize('NFC').split(/\s+/).map((w) => flat(w).t).filter(Boolean).slice(0, 6);
  const onlyCho = (w) => [...w].every((c) => CHO.includes(c));
  const pos = (f, w, loose) => { const i = f.t.indexOf(w); return i >= 0 ? i : loose && onlyCho(w) ? cho(f.t).indexOf(w) : -1; };
  function paintWords(text, W, loose) { // 찾은 말에 색
    const f = flat(text), on = new Uint8Array(f.s.length); for (const w of W) { const i = pos(f, w, loose); if (i >= 0) on.fill(1, f.at[i], f.at[i + w.length - 1] + 1); }
    let h = '', i = 0; while (i < f.s.length) { let j = i; while (j < f.s.length && on[j] === on[i]) j++; const x = esc(f.s.slice(i, j)); h += on[i] ? `<mark>${x}</mark>` : x; i = j; } return h;
  }
  function around(text, W) { // 긴 글에서 찾은 말 둘레만
    const f = flat(text), k = W.map((w) => pos(f, w)).filter((i) => i >= 0).sort((a, b) => a - b)[0], c = k === undefined ? 0 : f.at[k], s = f.s, N = 54;
    let a = Math.max(0, c - 18); if (a) { const sp = s.lastIndexOf(' ', c - 6), dot = s.lastIndexOf('. ', c); a = dot >= 0 && c - dot < 30 ? dot + 2 : sp > 0 && c - sp < 30 ? sp + 1 : a; }
    const b = Math.min(s.length, a + N); const cut = s.slice(a, b).trim(); return `${a ? '…' : ''}${paintWords(cut, W)}${b < s.length && !/[.!?]$/.test(cut) ? '…' : ''}`;
  }

  // ----- 찾기 -----
  const also = (by) => `${ALIAS[by] || ''} ${by || ''} ${(LIB.COMPOSERS[by] || [])[6] || ''}`; // 다른 표기. 영어 화면에서는 한국어 이름도
  function search(q) {
    const W = words(q); if (!W.length) return null; const P = pieces(), all = (f, loose) => W.every((w) => pos(f, w, loose) >= 0), first = flat(q).t;
    const inst = window.INSTRUMENT_ORDER.map((id) => ({ id, c: CAT[id] })).filter(({ c }) => all(flat(`${c.name} ${c.short || ''} ${c.en || ''} ${c.ko}`), true) && W.every((w) => pos(flat(c.name), w, true) >= 0 || pos(flat(c.ko), w, true) >= 0 || pos(flat(c.short), w, true) >= 0 || pos(flat(c.en), w) >= 0));
    const used = new Map(inst.map(({ id }) => [id, P.filter((p) => p.act[id])])); inst.sort((a, b) => (flat(b.c.name).t === first) - (flat(a.c.name).t === first) || used.get(b.id).length - used.get(a.id).length);
    const song = P.map((p, k) => { const t = flat(`${p.title} ${p.short} ${AB.find(p)} ${p.ko || ''}`), who = flat(`${p.who} ${p.full} ${also(p.by)}`), ver = flat(p.files.map((x) => `${x[1] || ''} ${x[2] || ''} ${x[0]}`).join(' ')), any = flat(`${p.title} ${p.short} ${p.ko || ''} ${p.who} ${p.full} ${also(p.by)} ${p.files.map((x) => `${x[1] || ''} ${x[2] || ''} ${x[0]}`).join(' ')}`);
      const s = all(t, true) ? (pos(flat(p.short), W[0], true) === 0 || pos(flat(p.title), W[0], true) === 0 ? 0 : 1) : all(who, true) ? 2 : all(any) ? 3 : all(ver) ? 3 : 9; return { p, s, k }; }).filter((x) => x.s < 9).sort((a, b) => a.s - b.s || a.k - b.k);
    const seen = new Map(); P.forEach((p) => { if (!seen.has(p.who)) seen.set(p.who, { who: p.who, full: p.full, by: p.by, years: p.years, n: 0 }); seen.get(p.who).n++; }); AB.rest().forEach((c) => { if (!seen.has(c.who)) seen.set(c.who, c); });
    const comp = [...seen.values()].filter((c) => (c.years || AB.person(c.by)) && all(flat(`${c.who} ${c.full} ${also(c.by)}`), true));
    const pas = [], dup = new Set();
    P.forEach((p) => p.files.forEach(([file]) => (docentOf(file) || []).forEach((x) => {
      const ti = flat(x.title), id = `${p.id}|${x.title}`; if (dup.has(id)) return; const body = flat(`${x.title} ${x.body} ${p.title} ${p.who}`);
      if (!all(body) || !W.some((w) => pos(ti, w) >= 0 || pos(flat(x.body), w) >= 0)) return; dup.add(id); pas.push({ p, file, x, s: W.some((w) => pos(ti, w) >= 0) ? 0 : 1 });
    }))); pas.sort((a, b) => a.s - b.s);
    const memo = []; for (const [file, l] of Object.entries(state.store.memos || {})) {
      if (file === REV_KEY) l.forEach((m) => { const p = P.find((y) => y.id === m.id); if (p && all(flat(`${m.text} ${p.title}`)) && W.some((w) => pos(flat(m.text), w) >= 0)) memo.push({ p, text: m.text, time: null }); });
      else if (file[0] !== '#') { const p = P.find((y) => y.files.some(([f]) => f === file)); if (p) l.forEach((m) => { if (m.text && all(flat(`${m.text} ${p.title}`)) && W.some((w) => pos(flat(m.text), w) >= 0)) memo.push({ p, file, text: m.text, time: m.time }); }); }
    }
    const main = inst[0] && used.get(inst[0].id).length ? inst[0] : null, play = main ? used.get(main.id).map((p) => ({ p, sec: p.act[main.id][0] })).sort((a, b) => b.sec - a.sec) : [];
    return { W, inst, main, play, song, comp, pas, memo };
  }

  // ----- 그리기 -----
  const row = (act, data, art, n, s, tail = '') => `<button class="frow" type="button" data-act="${act}" ${data}>${art}<span class="c"><span class="n">${n}</span><span class="s">${s}</span></span>${tail}</button>`;
  const art = (p) => (p.img ? `<img src="${p.img}" alt="" />` : '<span class="noimg"></span>');
  const verOf = (p, file) => (p.files.length > 1 ? ` (${esc(fileLabel(p, file))})` : '');
  function groups(R) {
    const { W } = R, G = {
      inst: [tr('악기', 'Instruments'), R.inst.map(({ id, c }) => row('inst-more', `data-v="${id}"`, photo(id) || `<span class="dot" style="--c:${c.tone}"></span>`, paintWords(c.name, W, true), `${tr(`${pieces().filter((p) => p.seen[id]).length}곡에 나옵니다 · 소리와 생김새`, `In ${tr.n(pieces().filter((p) => p.seen[id]).length, 'piece')} · how it sounds and looks`)}`, ICON.go))],
      play: [R.main ? `${tr(`${R.main.c.name} · 오래 나오는 곡부터`, `${R.main.c.name} · longest first`)}` : '', R.play.map(({ p, sec }) => row('piece', `data-v="${esc(p.id)}"`, art(p), esc(p.short), `${tr(`${esc(p.who)} · ${mm(sec)} 동안 연주`, `${esc(p.who)} · plays for ${mm(sec)}`)}`))],
      song: [tr('곡', 'Pieces'), R.song.map(({ p }) => row('piece', `data-v="${esc(p.id)}"`, art(p), paintWords(p.short, W, true), `${paintWords(p.who, W, true)}${p.dur ? ` · ${mm(p.dur)}` : ''}${p.files.length > 1 ? ` ${tr(`· 버전 ${p.files.length}개`, `· ${tr.n(p.files.length, 'version')}`)}` : ''}`))],
      comp: [tr('작곡가', 'Composers'), R.comp.map((c) => row(c.n ? 'find-comp' : 'person', c.n ? `data-v="${esc(c.who)}"` : `data-v="${esc(c.by)}" data-p=""`, AB.face(c.by) || `<span class="who">${esc(c.who[0])}</span>`, paintWords(c.full, W, true), `${c.years ? `${esc(c.years[0])}–${esc(c.years[1])} · ` : ''}${c.n ? `${tr(`${c.n}곡`, `${tr.n(c.n, 'piece')}`)}` : tr('작곡가 이야기', 'About the composer')}`, ICON.go))],
      pas: [tr('해설 속 대목 · 누르면 그 자리부터 재생', 'Passages in the guide · Press to play from there'), R.pas.map(({ p, file, x }) => { const [a, b] = split(x.title), hit = W.some((w) => pos(flat(x.body), w) >= 0); return `<button class="fpas" type="button" data-act="find-play" data-v="${esc(file)}" data-t="${esc(x.time)}"><span class="t">${mm(x.time)}</span><span class="c"><span class="n">${paintWords(a, W)}</span><span class="b">${hit ? around(x.body, W) : paintWords(b, W)}</span><span class="s">${esc(p.short)}${verOf(p, file)}</span></span></button>`; })],
      memo: [tr('내 메모', 'My memos'), R.memo.map((m) => `<button class="fpas" type="button" data-act="${m.time === null ? 'piece' : 'find-play'}" data-v="${esc(m.time === null ? m.p.id : m.file)}" ${m.time === null ? '' : `data-t="${esc(m.time)}"`}><span class="t">${m.time === null ? tr('감상', 'Impression') : mm(m.time)}</span><span class="c"><span class="b">${around(m.text, W)}</span><span class="s">${esc(m.p.short)}${m.time === null ? '' : verOf(m.p, m.file)}</span></span></button>`)]
    };
    return G;
  }
  const count = (R) => ({ song: R.song.length || R.play.length, comp: R.comp.length, pas: R.pas.length, inst: R.inst.length, memo: R.memo.length });
  function outHtml() {
    const V = state.lib, R = search(V.q);
    if (!R) { const L = past(); return `<section class="fg"><h2>${L.length ? tr('최근에 찾은 말', 'Recent searches') : tr('이렇게 찾아 보세요', 'Try searching for')}</h2><div class="chips">${(L.length ? L : [tr('바순', 'bassoon'), tr('ㄱㄹㄱ', 'Grieg'), tr('차이콥스키', 'Tchaikovsky'), tr('캐논', 'canon'), tr('발소리', 'footsteps')]).map((x) => `<button type="button" data-act="find-word" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>${L.length ? `<button class="link fclear" type="button" data-act="find-forget">${tr('찾은 말 지우기', 'Clear searches')}</button>` : `<p class="fhint">${tr('첫소리만 쳐도 되고, 두 낱말을 띄어 쓰면 둘 다 든 것을 찾습니다.', 'Put a space between two words to find results with both.')}</p>`}</section>`; }
    const G = groups(R), N = count(R), names = { song: tr('곡', 'Pieces'), comp: tr('작곡가', 'Composers'), pas: tr('대목', 'Passages'), inst: tr('악기', 'Instruments'), memo: tr('메모', 'Memos') }, only = V.scope && N[V.scope] ? V.scope : '';
    if (!Object.values(N).some(Boolean)) return window.Texts && !window.Texts.has('all') ? window.Texts.wait('all', 'fnone') : `<p class="fnone"><b>${tr('찾은 것이 없습니다.', 'Nothing found.')}</b><br>${tr('짧게 줄이거나 다른 말로 찾아 보세요. 해설과 메모에 적힌 말로도 찾을 수 있습니다.', 'Try a shorter or different word. You can also search for words in the guides and in your memos.')}</p>`;
    const chips = `<div class="chips fch" role="group" aria-label="${tr('찾는 범위', 'Search in')}"><button type="button" data-act="find-scope" data-v="" aria-pressed="${!only}">${tr('전체', 'All')}</button>${Object.keys(names).filter((k) => N[k]).map((k) => `<button type="button" data-act="find-scope" data-v="${k}" aria-pressed="${only === k}">${names[k]} ${N[k]}</button>`).join('')}</div>`;
    const show = only ? (only === 'song' ? (R.song.length ? ['song', 'play'] : ['play']) : [only]) : R.main ? ['inst', 'play', 'song', 'comp', 'pas', 'memo'] : ['song', 'comp', 'pas', 'inst', 'memo'];
    return chips + show.filter((k) => G[k][1].length).map((k) => { const l = G[k][1], few = only ? 200 : FEW[k], more = l.length > few; return `<section class="fg"><div class="fh"><h2>${esc(G[k][0])}</h2>${more ? `<button class="link" type="button" data-act="find-scope" data-v="${k === 'play' ? 'song' : k}">${tr(`${l.length}개 모두`, `All ${l.length}`)}</button>` : ''}</div>${l.slice(0, few).join('')}</section>`; }).join('');
  }
  const html = () => `<div class="lib find"><div class="lib-h fbar"><label class="fbox">${ICON.find}<input id="find-q" type="search" value="${esc(state.lib.q || '')}" placeholder="${tr('곡, 작곡가, 악기, 해설 속 말', 'Piece, composer, instrument, words in the guide')}" aria-label="${tr('찾을 말', 'Search words')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" /><button class="fx" type="button" data-act="find-word" data-v="" aria-label="${tr('찾는 말 지우기', 'Clear the search')}" ${state.lib.q ? '' : 'hidden'}>${ICON.x}</button></label><button class="link" type="button" data-act="find-close">${tr('닫기', 'Close')}</button></div><div class="body scroll" id="find-out" aria-live="polite">${outHtml()}</div>${miniHtml()}</div>`;
  function paint(top) { const o = $('find-out'); if (!o) return; const y = o.scrollTop; o.innerHTML = outHtml(); o.scrollTop = top ? 0 : y; const x = document.querySelector('.fbox .fx'); if (x) x.hidden = !state.lib.q; }

  // ----- 찾은 말 기억 -----
  function past() { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter((x) => typeof x === 'string').slice(0, 8) : []; } catch (e) { return []; } }
  function keep() { const q = String(state.lib.q || '').trim(); if (q.length < 1 || q.length > 40) return; try { localStorage.setItem(KEY, JSON.stringify([q, ...past().filter((x) => x !== q)].slice(0, 8))); } catch (e) { /* 기억 못 해도 된다 */ } }
  function open() { // 누른 순간에 바로 글자판이 뜨게, 그리자마자 칸을 고른다(아이폰)
    if (state.layout !== 'pc' && $('sheet-lib').hidden) openSheet('sheet-lib');
    if (window.Texts) window.Texts.all(); goLib({ view: 'find', scope: '' }); const q = $('find-q'); if (q) { q.focus(); q.select(); }
  }
  function set(q) { state.lib.q = q; state.lib.scope = ''; const i = $('find-q'); if (i) { i.value = q; i.focus(); } paint(true); }
  document.addEventListener('input', (e) => { if (e.target.id !== 'find-q') return; state.lib.q = e.target.value; state.lib.scope = ''; paint(true); });
  document.addEventListener('keydown', (e) => { if (e.target.id === 'find-q' && e.key === 'Enter' && !e.isComposing) { keep(); e.target.blur(); } });

  // ----- 음악 첫 화면 위쪽: 이어 듣기 · 새로 들어온 곡 -----
  const button = () => `<button class="fopen" type="button" data-act="find">${ICON.find}<span>${tr('곡, 작곡가, 악기, 해설 속 말', 'Piece, composer, instrument, words in the guide')}</span><kbd>/</kbd></button>`;
  function fresh() { // 버전이 새로 들어와도 새 곡으로 본다. 한 달이 지나면 내린다
    const t = (p) => Math.max(0, ...p.files.map(([f]) => Date.parse((state.data[f] || {}).added || '') || 0)), now = Date.now();
    return pieces().map((p) => ({ p, t: t(p) })).filter((x) => x.t && now - x.t < 30 * 864e5).sort((a, b) => b.t - a.t).slice(0, 10);
  }
  function home() {
    const p = pieceOf(state.scoreName), L = essays(), E = p && L[Math.max(0, passageIndex(L))], dur = (state.data[state.scoreName] || {}).dur || (state.parsed && state.parsed.durationSec) || 0, N = fresh();
    const cont = p && !state.lib.fresh && !state.playing && state.t > 5 && dur && state.t < dur - 5 ? `<section class="hc"><h2>${tr('이어 듣기', 'Resume')}</h2><button class="cont" type="button" data-act="find-cont">${art(p)}<span class="c"><span class="n">${esc(p.title)}${agentBy(state.scoreName, state.rec)}</span><span class="s">${tr(`${esc(p.who)} · ${mm(state.t)}부터${E ? ` · ${esc(split(E.title)[0])}` : ''}`, `${esc(p.who)} · from ${mm(state.t)}${E ? ` · ${esc(split(E.title)[0])}` : ''}`)}</span><span class="bar"><i style="width:${Math.round(state.t / dur * 100)}%"></i></span></span><span class="go">${ICON.play}</span></button></section>` : '';
    const news = N.length > 2 ? `<section class="hn"><div class="fh"><h2>${tr('새로 들어온 곡', 'New arrivals')}</h2><span class="s">${tr('최근에 넣은 순서', 'Newest first')}</span></div><div class="news scroll">${N.map(({ p: x }) => `<button type="button" data-act="piece" data-v="${esc(x.id)}">${art(x)}<span class="n">${esc(x.short)}</span><span class="s">${esc(x.who)}</span></button>`).join('')}</div></section>` : '';
    return cont || news ? `<div class="htop">${cont}${news}</div>` : '';
  }
  return { html, paint, open, set, keep, button, home, search, forget: () => { try { localStorage.removeItem(KEY); } catch (e) { /* 없음 */ } paint(true); } };
})();
