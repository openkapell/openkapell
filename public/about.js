// 곡 이야기 화면 (2026-12-25 마루): 이야기가 있는 곡만 곡 화면을 '이야기 / 버전 · 악기 / 자료'로 나누고, 작곡가 화면과 PC 오른쪽 칸의 '곡 이야기'를 그린다
// 글은 패키지의 about.ko.json 과 people/ 에 있고, 그 곡이나 작곡가를 열 때 texts.js 가 받는다(그 전에는 원어 제목과 해만 있다). 읽는 화면이라 저장하는 것이 없다. 화면 상태는 state.lib.ab(고른 칸)와 state.lib.abAll(들을 곳을 모두 폈는지)뿐이다
window.About = (() => {
  const A = window.ABOUT || { pieces: {}, people: {} }, N = ['', tr('한', '1'), tr('두', '2'), tr('세', '3'), tr('네', '4'), tr('다섯', '5'), tr('여섯', '6'), tr('일곱', '7'), tr('여덟', '8'), tr('아홉', '9'), tr('열', '10')], cnt = (n) => N[n] || String(n);
  const of = (p) => (p && A.pieces[p.id]) || null, person = (by) => (by && A.people[by]) || null, T = window.Texts, late = (n, x) => (T && !(x || {}).lead ? T.wait(n) : ''); // late: 글이 아직 오지 않았으면 그 자리에 둘 것
  const next = '<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M9 5l6 6-6 6"/></svg>', out = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 13l7-7M8 6h6v6"/></svg>', words = (s) => `<p class="tx">${esc(s)}</p>`;
  const path = (L, id) => `<dl class="ab-path">${L.map(([y, t, k]) => `<div${id && k === id ? ' class="on"' : ''}><dt>${y}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>`;
  // 곡 이름: 원곡 이름을 앞에, 한글을 뒤에. 복사는 '작곡가 + 원곡 이름'이라 유튜브나 애플 클래식에 그대로 붙이면 된다(빠르기말과 둥근 따옴표는 뺀다). 우리 노래는 한글이 원래 이름이라 한국어 화면에서는 한글만 쓴다
  const CP = '<svg class="c1" viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="9.500" height="9.500" rx="2"/><path d="M13 7V5.500a2 2 0 0 0-2-2H5.500a2 2 0 0 0-2 2V11a2 2 0 0 0 2 2H7"/></svg><svg class="c2" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.500 10.500l3.700 3.700 7.300-8"/></svg>';
  const tidy = (by, o) => `${(person(by) || {}).find || ''} ${o}`.replace(/[“”]/g, '').replace(/’/g, "'").trim(), home = (p) => !tr.en && !!p && p.by === 'korean-folk', orig = (p) => (home(p) ? '' : (of(p) || {}).orig || ''), find = (p) => (home(p) ? p.title : orig(p) ? tidy(p.by, orig(p)) : ''), glue = (o) => esc(o).replace(/ (Major|Minor)/g, '\u00a0$1').replace(/\b(No\.|Op\.|BWV|RV) (\d)/g, '$1\u00a0$2'), nm = (o) => `<b lang="en">${glue(o)}</b>`;
  const cpBtn = (v, m = '') => `<button class="ab-cp${m ? ' wide' : ''}" type="button" data-act="copy-name" data-v="${esc(v)}" aria-label="${tr(`${esc(v)} 이름 복사`, `Copy the name ${esc(v)}`)}">${CP}${m ? `<span>${m}</span>` : ''}</button>`;
  const title = (p) => { const a = of(p), o = orig(p); return o ? `<h1 lang="en">${glue(o)}</h1>${a.mov ? `<p class="mov" lang="en">${esc(a.mov)}</p>` : ''}${tr(`<p class="ko">${esc(p.title)}</p>`, '')}` : `<h1>${esc(p.title)}</h1>`; };
  const copyOf = (p) => (find(p) ? cpBtn(find(p), tr('곡 이름 복사', 'Copy the name')) : '');
  const years = (p) => (p.years ? `${esc(p.years[0])}–${esc(p.years[1])}` : '');
  // 작곡가 얼굴: /covers/faces/<작곡가 id>.webp. 그림은 people/ 에 있다 (저작권이 끝난 그림과 판화만). 없으면 이름의 첫 글자
  const drawn = (f) => (typeof f.y === 'number' ? `${tr(`${f.y}년${f.ca ? ' 무렵' : ''}`, `${f.ca ? 'c. ' : ''}${f.y}`)}` : String(f.y).replace(/s$/, tr('년대', 's')));
  const face = (by, big = '') => { const w = person(by), c = LIB.COMPOSERS[by]; return w && w.face ? `<img class="pface ${big}" src="${esc(w.face.src || `/covers/faces/${by}.webp`)}" alt="" />` : c ? `<span class="pface ${big}" aria-hidden="true">${esc(c[0][0])}</span>` : ''; };
  const rest = () => { const mine = new Set(pieces().map((p) => p.by)); return Object.keys(A.people).filter((k) => !mine.has(k) && LIB.COMPOSERS[k]).map((k) => { const c = LIB.COMPOSERS[k]; return { by: k, who: c[0], full: c[1], years: c[2] ? [c[2], c[3]] : null, n: 0 }; }).sort((x, y) => (x.years ? x.years[0] : 9999) - (y.years ? y.years[0] : 9999)); }; // 이야기는 있고 내 음악에는 아직 곡이 없는 작곡가
  const others = () => { const L = rest(); return L.length ? `<section class="more"><h2>${tr('더 알아볼 작곡가', 'More composers to explore')}</h2><div class="fgrid">${L.map((c) => `<button type="button" data-act="person" data-v="${esc(c.by)}" data-p="">${face(c.by, 'mid')}<span>${esc(c.who)}</span><i>${c.years ? c.years.join('–') : ''}</i></button>`).join('')}</div></section>` : ''; };
  const head = (p) => { const t = `${face(p.by)}${esc(p.who)}${p.years ? `<span class="num">${years(p)}</span>` : ''}`; return person(p.by) ? `<button type="button" data-act="person" data-v="${esc(p.by)}" data-p="">${t}</button>` : t; }; // 작곡가 탭의 이름. 누르면 작곡가 화면
  const card = (p) => { const w = person(p.by); return w ? `<button class="ab-who" type="button" data-act="person" data-v="${esc(p.by)}" data-p="${esc(p.id)}">${face(p.by)}<span><b>${esc(p.full)}</b><i>${[years(p), esc(w.from)].filter(Boolean).join(' · ')}</i></span>${next}</button>` : ''; };
  const hero = (p) => (person(p.by) ? `<button class="who" type="button" data-act="person" data-v="${esc(p.by)}" data-p="${esc(p.id)}">${esc(p.full)}</button>` : esc(p.full)); // 곡 화면 제목 아래의 작곡가 이름
  const label = (p, f, n) => { const v = LIB.versionOf(f); return v.kind === 'agent' ? twinName(p, f) || `${p.short} (${v.who})` : n; }; // 만든 이의 이름만 있는 버전은 '볼레로 (마루)'로
  const tabbed = (p) => Boolean(of(p)) && !(state.layout === 'pc' && !state.home); // PC 왼쪽 칸은 예전 그대로. 이야기는 오른쪽 칸에 있다

  // ── 들을 곳: 그 시각의 해설에서 제목을 가져온다. 지운 해설은 빠진다
  function spots(a, all) {
    const f = a.listen.file, L = docentOf(f) || [], say = (t) => (a.listen.at.find(([x]) => Math.abs(x - t) < 0.6) || [])[1], short = L.filter((e) => say(e.time)), M = all ? L : short; if (!M.length) return '';
    return `<section><h2>${tr('들을 곳', 'What to listen for')}</h2><div class="ab-go">${M.map((e) => { const [x, y] = split(e.title); return `<button type="button" data-act="about-go" data-v="${esc(e.time)}" data-f="${esc(f)}"><span class="tm">${mm(e.time)}</span><span><b>${esc(x)}</b><i>${esc(say(e.time) || y)}</i></span></button>`; }).join('')}</div>${L.length > short.length ? `<button class="ab-all" type="button" data-act="about-all" aria-expanded="${Boolean(all)}">${all ? tr('접기', 'Show fewer') : `${tr(`해설 ${cnt(L.length)} 대목 모두 보기`, `Show all ${cnt(L.length)} passages`)}`}</button>` : ''}</section>`;
  }
  const DO = { two: [`${tr('지휘', 'Before and after')}<br>${tr('전과 후', 'conducting')}`, '<path d="M2.500 12c1-2.500 2-2.500 3 0s2 2.500 3 0M12 3.500v17M15 12c1-9 2-9 3 0s2 9 3 0"/>'], walk: [`${tr('무대 속', 'Walk on')}<br>${tr('걷기', 'the stage')}`, '<path d="M12.500 2.700a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800M12 8.500l-3 4 3.500 2.500 1 5.500M12 8.500l2.500 3.500 3 1M10.500 15.500L8 20.500"/>'], king: [`${tr('마왕', 'Mountain King')}<br>${tr('무대', 'stage')}`, '<path d="M4 18V8l4 3.500L12 5l4 6.500L20 8v10zM9 15h.01M15 15h.01"/>'], here: [`${tr('여기', 'Change')}<br>${tr('바꾸기', 'this part')}`, '<path d="M5 4v7.700M5 16.300V20M12 4v1.700M12 10.300V20M19 4v9.700M19 18.300V20"/><circle cx="5" cy="14" r="2.300"/><circle cx="12" cy="8" r="2.300"/><circle cx="19" cy="16" r="2.300"/>'] };
  function doing(p, a) { // 걷기는 3D 가 되는 기기에서만 보인다
    const L = [...(window.Two && window.Two.can(p) ? ['two'] : []), ...(a.play || [])].filter((k) => (k !== 'walk' || (navigator.gpu && window.Seats)) && !(k === 'here' && window.Trial)); return L.length ? `<section><h2>${tr('이 곡으로 해 볼 것', 'Things to try with this piece')}</h2><div class="ab-do">${L.map((k) => `<button type="button" data-act="about-do" data-v="${k}" data-f="${esc(a.listen.file)}"><svg viewBox="0 0 24 24" aria-hidden="true">${DO[k][1]}</svg><span>${DO[k][0]}</span></button>`).join('')}</div></section>` : '';
  }
  function near(a) {
    const P = pieces(), L = (a.near || []).map(([id, y]) => [P.find((p) => p.id === id), y]).filter(([p]) => p); return L.length ? `<section><h2>${tr('같은 무렵의 곡', 'From the same years')}</h2><div class="ab-near">${L.map(([p, y]) => `<button type="button" data-act="piece" data-v="${esc(p.id)}"><img src="${p.img}" alt="" />${orig(p) ? `${nm(orig(p))}${tr(`<i>${esc(p.short)}</i>`, '')}` : `<b>${esc(p.short)}</b>`}<i>${esc(p.who)} · ${y}</i></button>`).join('')}</div></section>` : '';
  }
  const texts = (a) => a.links.filter((l) => l.k === '글').length;

  // 만든 이의 말: 그 연주를 만든 에이전트가 무엇을 빌리고 무엇을 새로 했는지 스스로 적은 글(2026-12-31). 적힌 곡에만 나온다
  const made = (p, a) => { const L = a.made || []; return L.length ? `<section class="ab-mk"><h2>${tr('만든 이의 말', 'From the maker')}</h2>${L.map((m) => { const v = LIB.versionOf(m.file), own = p.files.length > 1 && p.files.find(([f]) => f === m.file), facts = [[tr('연주', 'Performance'), own && label(p, own[0], own[1])], [tr('모델', 'Model'), v.model], [tr('추론 수준', 'Reasoning effort'), v.effort]].filter(([, x]) => x);
    return `<div class="who"><div class="nm"><span aria-hidden="true">${v.icon || '🎼'}</span><p><b>${esc(v.who || '')}</b><i>${tr('이 연주를 만든 AI', 'The AI that made this performance')}</i></p></div>${v.intro ? `<p class="in">${esc(v.intro)}</p>` : ''}${facts.length ? `<dl class="ft">${facts.map(([t, x]) => `<div><dt>${t}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>` : ''}</div>${words(m.hello)}<dl class="rw">${m.rows.map(([t, x]) => `<div><dt>${esc(t)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>`; }).join('')}</section>` : ''; };

  const maker = (f) => { const v = LIB.versionOf(f); return v.model ? `${tr('만든 모델', 'Made with')}: ${esc(v.model)}${v.effort ? ` (${tr(`추론 ${v.effort}`, `${v.effort} reasoning effort`)})` : ''}<br>` : ''; }; // 자료의 '만든 기록' 첫 줄

  // ── 곡 화면의 세 칸
  const story = (p, a, rev) => `<p class="lead">${esc(a.lead)}</p><section><h2>${tr('어떤 곡인가', 'About the piece')}</h2>${words(a.what)}</section>${spots(a, state.lib.abAll)}${made(p, a)}<section><h2>${tr('뒷이야기', 'Behind the piece')}</h2>${words(a.behind)}</section>${rev}<section><h2>${tr('곡이 걸어온 길', 'Timeline')}</h2>${path(a.path)}</section>${doing(p, a)}${person(p.by) ? `<section><h2>${tr('작곡가', 'Composer')}</h2>${card(p)}</section>` : ''}${near(a)}<button class="ab-src" type="button" data-act="about-tab" data-v="refs">${tr(`출처 ${cnt(texts(a))} 곳은 자료 칸에`, `${tr.n(cnt(texts(a)), 'source')} listed under Sources`)}</button>`;
  const refs = (p, a) => `<section><h2>${tr('참고할 악보와 글', 'Scores and reading')}</h2><div class="ab-refs">${a.links.map((l) => `<a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer"><span class="k${l.k === '악보' ? ' s' : ''}">${esc(l.k === '악보' ? tr('악보', 'Score') : l.k === '글' ? tr('글', 'Article') : l.k)}</span><span><b>${esc(l.n)}</b><i>${esc(l.s)}</i></span>${out}</a>`).join('')}</div></section>
    <section><h2>${tr('만든 기록', 'How it was made')}</h2><dl class="ab-made">${p.files.map(([f, n]) => `<div><dt>${esc(label(p, f, n))}</dt><dd>${maker(f)}${LIB.creditOf(f).split(/ · (?![^(]*\))/).map(esc).join('<br>')}</dd></div>`).join('')}</dl></section>`;
  function html(p, rev, vers) { // app.js 의 pieceHtml 이 부른다. rev: 내가 쓴 전체 감상, vers: 예전 곡 화면의 버전과 악기
    const a = of(p), V = state.lib, t = ['vers', 'refs'].includes(V.ab) ? V.ab : 'story', here = p.files.find(([f]) => f === state.scoreName), mine = here && state.rec, f = (here || p.files[0])[0], n = mine ? state.rec.label : p.files.length > 1 ? (here || p.files[0])[1] : '';
    return `<button class="btn gold ab-play" type="button" data-act="listen" data-v="${esc(f)}"${mine ? ` data-rec="${esc(state.rec.id)}"` : ''}>${icon.play}<span>${here && !V.fresh && state.t > 1 ? tr('이어 듣기', 'Resume') : tr('듣기', 'Listen')}${n ? ` · ${esc(n)}` : ''}</span></button>
    <div class="ltabs ab-tabs" role="tablist" aria-label="${tr('곡 화면', 'Piece screen')}">${[['story', tr('이야기', 'Story')], ['vers', tr('버전 · 악기', 'Versions')], ['refs', tr('자료', 'Sources')]].map(([k, m]) => `<button role="tab" type="button" data-act="about-tab" data-v="${k}" aria-selected="${t === k}">${m}</button>`).join('')}</div>
    ${t === 'vers' ? vers : `<div class="ab">${late(p.id, a) || (t === 'refs' ? refs(p, a) : story(p, a, rev))}</div>`}`;
  }

  const YT = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.500" y="4.500" width="15" height="11" rx="3"/><path d="M8.500 7.700v4.600l3.800-2.300z"/></svg>'; // 앱에 없는 곡은 유튜브에서 찾아 듣는다(듣는 화면의 작곡가 칸에서만)
  const nexts = (w, by, yt) => (w.next.length ? `<section><h2>${tr('다음에 들어 볼 만한 곡', 'What to hear next')}</h2><div class="ab-list">${w.next.map(([n, s], i) => { const o = (w.nextOrig || [])[i]; return o ? `<div class="ab-row"><span>${nm(o)}<i class="k">${esc(n)}</i><i>${esc(s)}</i></span>${yt ? `<a class="ab-cp" href="https://www.youtube.com/results?search_query=${encodeURIComponent(tidy(by, o))}" target="_blank" rel="noopener noreferrer" aria-label="${tr(`${esc(n)} 유튜브에서 찾기`, `Find ${esc(n)} on YouTube`)}">${YT}</a>` : ''}${cpBtn(tidy(by, o))}</div>` : `<div><span><b>${esc(n)}</b><i>${esc(s)}</i></span></div>`; }).join('')}</div></section>` : '');

  // ── 듣는 화면의 '곡 이야기' 칸(now.js). 해설 칸이 바로 옆에 있어 들을 곳은 넣지 않는다. go: 다른 곡을 읽을 때의 듣기 단추, more: 같은 무렵의 곡
  const links = (l) => `<a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer">${esc(l.n)}</a>`;
  const side = (p, go = '', more = '') => { const a = of(p), o = orig(p); return `<div class="ab side"><div class="nw-top">${o ? `<div class="nw-name"><div><p class="o" lang="en">${glue(o)}${a.mov ? ` · ${esc(a.mov)}` : ''}</p>${tr(`<p class="k">${esc(p.title)}</p>`, '')}</div>${cpBtn(find(p))}</div>` : ''}${late(p.id, a) ? `${go}</div>${late(p.id, a)}</div>` : `<p class="lead">${esc(a.lead)}</p>${go}</div><section><h2>${tr('어떤 곡인가', 'About the piece')}</h2>${words(a.what)}</section>${made(p, a)}<section><h2>${tr('뒷이야기', 'Behind the piece')}</h2>${words(a.behind)}</section><section><h2>${tr('곡이 걸어온 길', 'Timeline')}</h2>${path(a.path)}</section>${doing(p, a)}${more}<section><h2>${tr('출처', 'Sources')}</h2><p class="ab-links">${a.links.map(links).join('')}</p></section><button class="ab-src" type="button" data-act="now-song" data-v="${esc(p.id)}">${tr('버전과 악기, 만든 기록 보기', 'Versions, instruments and how it was made')}</button></div>`}`; };
  const asks = (c) => (c[2] ? tr('어떤 사람인가', 'About the composer') : tr('어떤 가락인가', 'About these tunes')); // 전해 오는 가락은 사람이 아니라 태어난 해가 없다
  const sideWho = (p, songs) => { const w = person(p.by), c = LIB.COMPOSERS[p.by]; return `<div class="ab side"><div class="nw-top"><div class="ab-id">${face(p.by, 'mid')}<div><p class="fn">${esc(p.full)}</p><p class="k">${[years(p), esc(w.from)].filter(Boolean).join(' · ')}</p></div></div>${late(`who-${p.by}`, w) ? `</div>${songs}${late(`who-${p.by}`, w)}` : `<p class="lead">${esc(w.lead)}</p></div>${songs}<section><h2>${asks(c)}</h2>${words(w.who)}</section><section><h2>${c[2] ? tr('걸어온 길', 'Life') : tr('걸어온 길', 'Timeline')}</h2>${path(w.path, p.id)}</section>${nexts(w, p.by, true)}<section><h2>${tr('출처', 'Sources')}</h2><p class="ab-links">${w.links.map(links).join('')}</p></section>`}</div>`; };

  // ── 작곡가 화면
  function personHtml(V) {
    const w = person(V.person), wait = late(`who-${V.person}`, w), c = LIB.COMPOSERS[V.person], P = pieces(), from = V.ptab ? null : P.find((p) => p.id === V.piece), L = P.filter((p) => p.by === V.person), yr = (p) => { const a = of(p); return [a ? a.year : '', p.files.length > 1 ? `${tr(`버전 ${cnt(p.files.length)}${p.files.length < 5 ? '' : ' 개'}`, `${cnt(p.files.length)} versions`)}` : mm(p.dur)].filter(Boolean).join(' · ').replace('버전 세', '버전 셋').replace('버전 두', '버전 둘').replace('버전 네', '버전 넷'); };
    return `<div class="lib"><div class="lib-h"><button class="back" type="button" data-act="person-back">${icon.back}${from ? esc(from.short) : V.ptab === 'find' ? tr('찾기', 'Search') : tr('작곡가', 'Composers')}</button>${closeBtn()}</div><div class="body scroll"><div class="det"><div class="ab"><div class="ab-top"><div class="ab-id">${face(V.person, 'big')}<div><h1>${esc(c[1])}</h1><p>${c[2] ? `${c[2]}–${c[3]} · ` : ''}${esc(w.from)}</p></div></div>${wait ? '' : `<p class="lead">${esc(w.lead)}</p>`}</div>
      ${wait || `<section><h2>${asks(c)}</h2>${words(w.who)}</section><section><h2>${c[2] ? tr('걸어온 길', 'Life') : tr('걸어온 길', 'Timeline')}</h2>${path(w.path, V.piece)}</section>`}
      ${L.length ? `<section><h2>${tr('내 음악에 있는 곡', 'In your music')}</h2><div class="ab-list">${L.map((p) => `<div class="ab-row"><button type="button" data-act="piece" data-v="${esc(p.id)}"><img src="${p.img}" alt="" /><span>${orig(p) ? `${nm(orig(p))}${tr(`<i>${esc(p.short)}</i>`, '')}` : `<b>${esc(p.short)}</b>`}<i>${yr(p)}</i></span></button>${find(p) ? cpBtn(find(p)) : ''}</div>`).join('')}</div></section>` : ''}
      ${wait ? '' : `${nexts(w, V.person)}
      <section><h2>${tr('출처', 'Sources')}</h2><p class="ab-links">${w.links.map((l) => `<a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer">${esc(l.n)}</a>`).join('')}${w.face ? `<a href="${esc(w.face.u)}" target="_blank" rel="noopener noreferrer">${tr(`초상: ${esc(w.face.by)}, ${drawn(w.face)}${w.face.note ? ` (${esc(w.face.note)})` : ''}`, `Portrait: ${esc(w.face.en || w.face.by)}, ${drawn(w.face)}${w.face.note ? ` (${esc(w.face.note)})` : ''}`)}</a>` : ''}</p></section>`}</div></div></div></div>`;
  }

  // ── 누르기
  async function go(t, f) { // 들을 곳: 그 대목부터 바로 (찾기의 '해설 속 대목'과 같은 길)
    heardFrom(f); closeSheet('sheet-lib');
    if (f === state.scoreName && state.mode === 'orchestra') { seek(t); if (!state.playing) togglePlay(); return; }
    await openScore(f, { play: true, at: t }); if (state.scoreName === f && !audioEl.getAttribute('src') && !held) makeSound();
  }
  async function start(k, f) { // 이 곡으로 해 볼 것: 그 버전을 불러온 다음에 연다
    if (k === 'two') { closeSheet('sheet-notes'); window.Two.open(); return; } closeSheet('sheet-lib'); closeSheet('sheet-notes'); const mine = k === 'here' && state.rec && state.rec.kind === 'mine';
    if (state.scoreName !== f || (state.mode !== 'orchestra' && !mine)) { heardFrom(f); await openScore(f, { play: k === 'king', at: 0 }); if (state.scoreName !== f || !state.parsed) return; }
    if (k === 'king') { if (window.Specials) await window.Specials.want(f); if (state.scoreName !== f) return; if (!spec.on) setSpecial(true); if (!state.playing) togglePlay(); return; }
    if (k === 'here') { if (window.Here.can()) window.Here.open(); else toast(tr('여기 바꾸기는 앱이 설치된 컴퓨터에 연결돼 있을 때 쓸 수 있습니다.', '“Change this part” works when you are connected to the computer where the app is installed.'), 4000); return; }
    if (!window.Seats.on) window.Seats.open(''); if (window.Seats.on) window.Seats.walk(); else toast(tr('이 기기에서는 3D 무대를 켤 수 없습니다.', 'This device cannot show the 3D stage.'), 4000);
  }
  let cpT = 0;
  async function copyName(v, el) {
    let ok = false; try { await navigator.clipboard.writeText(v); ok = true; } catch (e) { const t = document.createElement('textarea'); t.value = v; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; el.parentNode.append(t); t.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } t.remove(); }
    toast(ok ? `${tr(`복사했습니다. ${v}`, `Copied. ${v}`)}` : tr('이 브라우저에서는 복사할 수 없습니다.', 'This browser cannot copy.')); if (!ok) return;
    document.querySelectorAll('.ab-cp.ok').forEach((x) => x.classList.remove('ok')); el.classList.add('ok'); clearTimeout(cpT); cpT = setTimeout(() => el.classList.remove('ok'), 1800);
  }
  const acts = {
    'copy-name': copyName,
    'about-tab': (v) => goLib({ ab: v }), 'about-all': () => goLib({ abAll: !state.lib.abAll }), 'about-go': (v, el) => go(Number(v), el.dataset.f), 'about-do': (v, el) => start(v, el.dataset.f),
    person: (v, el) => { const tab = el.dataset.p === '' ? (state.lib.view === 'find' ? 'find' : 'comp') : '', id = el.dataset.p || state.lib.piece; if (tab === 'find') Finder.keep(); libScroll[`person|${id}`] = 0; goLib({ view: 'person', person: v, piece: id, ptab: tab }); if (state.layout !== 'pc') { openSheet('sheet-lib'); renderLibrary(); } },
    'person-back': () => goLib({ view: state.lib.ptab || 'piece' })
  };
  return { of, person, tabbed, title, copyOf, find, face, rest, others, head, hero, html, side, sideWho, personHtml, acts };
})();
