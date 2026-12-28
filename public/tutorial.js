// 튜토리얼 (2026-12-28 마루): 처음 쓰는 사람을 진짜 화면에서 한 걸음씩 안내한다. 설정의 '튜토리얼'에서 켜고 끈다.
//  따라 하기: 화면을 어둡게 덮고 누를 곳만 뚫어 둔다. 실제로 누르면 무엇이 달라졌는지 말한다. 누르지 않아도 '다음'으로 넘어간다(막히는 걸음이 없다).
//  한마디: 따라 하기를 마친 뒤, 처음 가 보는 화면(전체 화면, 버전 비교 …)에서 짧은 안내가 한 번씩 나온다. 모두 보면 저절로 꺼진다.
// 저절로 켜지는 것은 이 앱을 처음 여는 기기뿐이다. 쓰던 기기에서는 설정에서 켤 때만 나온다.
// 기록을 남기는 단추(하트, 표시)는 보여 주기만 하고 누르게 하지 않는다. 기록은 모든 기기가 함께 쓴다.
// 연습 곡은 packages/<곡>/manifest.json 의 themes 에 practice 가 적힌 곡이다. 없으면 지금 곡으로 한다. 여기에 곡 이름을 적지 않는다.
// 글은 아래 T 한곳에만 둔다. 화면의 언어는 <html lang> 을 따른다(start.js 와 같다). 걸음을 더하면 두 언어를 함께 적는다. 시험: tools/tutorial_test.py
// 이 기기에만 남는다: localStorage 'orchestra-tour' = { on 켬, at 'hi' | 걸음 이름 | 'end', seen 본 한마디, later '나중에'를 누른 횟수 }
window.Tour = (() => {
  const KEY = 'orchestra-tour', GAP = 12, PAD = 6, read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  let S = read(KEY), on = null, box = null, timer = 0, watch = 0, back = null; // on: 지금 보이는 것 { kind 'card'|'step'|'tip', x, done, at }
  const keep = (x) => { Object.assign(S, x); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 남기지 못하면 다음에 또 보인다 */ } };
  if (S.on === undefined && !read('orchestra-last').score && !read('orchestra-start').met) keep({ on: 1, at: 'hi', seen: [] }); // 처음 여는 기기. app.js 가 듣던 곡을 적기 전에 본다

  // ===== 글: [제목, 글, 누른 뒤의 제목, 누른 뒤의 글] =====
  const EN = document.documentElement.lang.startsWith('en');
  const T = EN ? {
    name: 'Tutorial', stop: 'Stop', skip: 'Skip', next: 'Next', later: 'Not now', go: 'Start', cont: 'Continue', done: 'Finish', ok: 'Got it',
    hi: (p) => ['New here?', `Learn by pressing the real buttons, one step at a time.${p ? ` We will practice with “${p}”.` : ''} You can stop any time and turn it on again in Settings.`],
    again: ['Pick up where you left off?', 'You stopped partway through the tutorial.'], end: ['You are ready', 'A short note will appear the first time you open some screens. For more, press the question mark at the top of the music screen.'],
    off: 'Tutorial is off. You can turn it on again in Settings.', wait: 'We will ask once more next time. You can also start it in Settings.', views: { bar: 'Bars', spiral: 'Circle', circle: 'Circle', fall: 'Scenery', jacket: 'Cover', note: 'Notes' },
    play: ['Start the music', 'The gold button plays and pauses.', 'The orchestra is playing', 'The same button pauses it. On either side are the previous and next pieces.'],
    seat: ['Pick an instrument', 'The bright seats are playing right now. Press any one of them.', (n) => `You picked: ${n}`, 'Its notes stand out, and you can read about it. Press the seat again to hear everyone.'],
    view: ['Change the view', 'See the same music in five different ways.', (n) => `Now showing: ${n}`, 'Try the others too. The app remembers the last one you pick.'],
    special: ['Open the special stage', 'Some pieces have a stage of their own. Press the gold-edged button.', 'A stage made for this piece', 'It moves with the music. Press the button again to go back.'],
    map: ['Move around the piece', 'This band is the whole piece from start to end. Press anywhere on it.', 'You jumped there', 'Each row is a family of instruments. Where many rows are bright, they are all playing together.'],
    story: ['Read as you listen', 'This is about the passage you are hearing now. It changes as the music moves on.'],
    keep: ['Keep what you hear', 'The heart adds this piece to your favorites. The red circle marks the last five seconds. Use them later, while you listen.'],
    lib: ['Find another piece', 'The arrow at the top left opens the music screen. Press it.'],
    piece: ['Choose a piece you like', 'Each cover is one piece, drawn from all of its notes. To find one by name, use the search box at the top.'],
    listen: ['Press to listen', 'If a piece has several versions, you can choose one here.'],
    full: ['Full screen', 'Press the screen to show the buttons. They hide again while the music plays. The button at the top right takes you out.'],
    stage: ['Special stage', 'This stage belongs to this piece only. Press the gold button again to go back.'],
    who: (clip) => ['Add a name', `Type who it is for and the name appears on the stage. The name stays on this device.${clip ? ' The gold button next to it makes a birthday video with that name.' : ''}`],
    seats: (many) => ['Choose your seat', `Drag the screen to look around.${many ? ' The buttons below change where you listen from. Headphones help.' : ''} Press Walk to move through the orchestra.`],
    cmp: ['Compare versions', 'Press a version and only the sound changes, at the same spot. Notes found in just one version are colored.'],
    here: ['Change this part', 'Choose a few bars and how to change them, then listen. The original stays as it is, and yours is saved as a separate version.'],
    marks: ['Memos and marks', 'The places you marked are listed here. Press one to hear just that part again, or circle a note that sounds wrong.']
  } : {
    name: '튜토리얼', stop: '그만하기', skip: '건너뛰기', next: '다음', later: '나중에', go: '시작하기', cont: '이어서 하기', done: '끝내기', ok: '알겠습니다',
    hi: (p) => ['처음 오셨나요?', `진짜 단추를 하나씩 눌러 보며 배웁니다.${p ? ` 연습 곡은 〈${p}〉입니다.` : ''} 언제든 그만둘 수 있고, 설정에서 다시 켤 수 있습니다.`],
    again: ['이어서 할까요?', '튜토리얼을 하다가 멈췄습니다.'], end: ['이제 혼자서도 됩니다', '처음 가 보는 화면에서는 짧은 안내가 한 번씩 나옵니다. 더 궁금하면 음악 화면 위쪽의 물음표를 누르세요.'],
    off: '튜토리얼을 껐습니다. 설정에서 다시 켤 수 있습니다.', wait: '다음에 열 때 한 번 더 여쭙겠습니다. 설정에서 바로 시작할 수도 있습니다.', views: { bar: '막대', spiral: '원', circle: '원', fall: '풍경', jacket: '표지', note: '음표' },
    play: ['연주를 틀어 보세요', '금빛 단추가 재생과 멈춤입니다.', '연주가 시작됐습니다', '같은 단추로 멈춥니다. 양옆은 앞 곡과 다음 곡입니다.'],
    seat: ['악기를 하나 눌러 보세요', '밝은 자리가 지금 울리는 악기입니다. 아무 악기나 됩니다.', (n) => `고른 악기: ${n}`, '이 악기의 음만 또렷해지고 설명이 나옵니다. 한 번 더 누르면 전체로 돌아옵니다.'],
    view: ['보기를 바꿔 보세요', '같은 연주를 다섯 가지 모습으로 봅니다.', (n) => `지금 보기: ${n}`, '다른 것도 눌러 보세요. 마지막에 고른 보기가 다음에도 나옵니다.'],
    special: ['스페셜 무대를 열어 보세요', '몇몇 곡에는 그 곡만의 무대가 있습니다. 금빛 테두리 단추를 누르세요.', '이 곡에만 있는 무대입니다', '음악을 따라 움직입니다. 한 번 더 누르면 보던 무대로 돌아갑니다.'],
    map: ['듣고 싶은 곳으로 가 보세요', '색 띠가 곡의 처음부터 끝까지입니다. 아무 데나 누르세요.', '그 자리로 옮겼습니다', '한 줄이 악기 무리 하나입니다. 여러 줄이 함께 밝은 곳이 다 같이 연주하는 대목입니다.'],
    story: ['읽으며 듣습니다', '지금 울리는 대목의 해설입니다. 음악이 흐르면 글도 따라 바뀝니다.'],
    keep: ['좋은 곳, 이상한 곳을 남깁니다', '하트는 이 곡을 즐겨찾기에 넣고, 빨간 동그라미는 방금 지나간 5초를 적어 둡니다. 나중에 듣다가 누르세요.'],
    lib: ['다른 곡을 고르러 갑니다', '왼쪽 위 화살표를 누르면 음악 화면이 열립니다.'],
    piece: ['듣고 싶은 곡을 고르세요', '표지 하나가 한 곡입니다. 그 곡의 모든 음표로 그렸습니다. 이름으로 찾을 때는 맨 위 칸을 씁니다.'],
    listen: ['눌러서 들어 보세요', '연주가 여럿인 곡은 이 화면에서 버전을 고릅니다.'],
    full: ['전체 화면', '화면을 누르면 단추가 나오고, 듣는 동안에는 사라집니다. 오른쪽 위 단추로 나갑니다.'],
    stage: ['스페셜 무대', '이 곡에만 있는 무대입니다. 금빛 단추를 한 번 더 누르면 보던 무대로 돌아갑니다.'],
    who: (clip) => ['이름을 넣어 보세요', `받는 사람을 적으면 무대에 이름이 나옵니다. 이름은 이 기기에만 남습니다.${clip ? ' 옆의 금빛 단추는 이름이 든 축하 영상을 만듭니다.' : ''}`],
    seats: (many) => ['자리 고르기', `화면을 끌면 고개를 돌립니다.${many ? ' 아래 단추로 듣는 자리를 바꿉니다. 이어폰을 끼면 더 잘 느껴집니다.' : ''} 걷기를 누르면 무대를 돌아다닙니다.`],
    cmp: ['버전 비교', '버전을 누르면 같은 자리에서 소리만 바뀝니다. 한쪽에만 있는 음은 색으로 보입니다.'],
    here: ['여기 바꾸기', '몇 마디를 골라 어떻게 바꿀지 정하고 바로 들어 봅니다. 원래 연주는 그대로 있고, 저장하면 내 버전이 따로 생깁니다.'],
    marks: ['메모와 표시', '표시한 곳이 여기에 모입니다. 누르면 그 대목만 되풀이해 듣고, 이상한 음에는 동그라미를 칠 수 있습니다.']
  };

  // ===== 어디를 밝힐까 =====
  const seen = (e) => { if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return r.width && r.height ? r : null; };
  const spots = (L) => L.flatMap((s) => (typeof s === 'string' ? [...document.querySelectorAll(s)].slice(0, 1).map(seen) : [s])).filter(Boolean).map((r) => [r.left, r.top, r.right, r.bottom]);
  const within = (e, f) => { const a = seen(e), b = f && seen(f); if (!a || !b) return a; const r = { left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) }; return r.right - r.left > 20 && r.bottom - r.top > 20 ? r : null; }; // 넘기는 칸 안에서 보이는 만큼만
  const lib = () => (state.layout === 'pc' && !state.home ? $('rail') : $('sheet-lib')), inLib = (s) => lib().querySelector(s);
  const LISTEN = '.ab-play,.vers .ver [data-act=listen]', SPECIAL = '#ver-seg [data-act=special]';

  // ===== 걸음 =====
  // at 밝힐 곳, then 누른 뒤에 밝힐 곳, enter 들어갈 때(false 면 건너뜀), ok 했는지, auto 하면 바로 다음 걸음으로, look 보기만(눌러도 아무 일 없음), can 이 화면에 있는 걸음인지
  let last = [0, 0], hit = false; // 지난번에 본 곡의 자리와 시각, '듣기'를 눌렀는지
  const STEPS = [
    { id: 'play', at: () => ['#b-play'], ok: () => state.playing },
    { id: 'seat', at: () => ['#stage'], then: () => ['#stage', '#inst-card .panel'], enter: () => { unpick(); }, ok: () => Boolean(state.sel), who: () => (state.sel ? CAT[state.sel].name : ''), leave: () => unpick() },
    { id: 'view', at: () => ['#style-seg'], then: () => ['#style-seg', '#stream', '#stage'], ok: () => state.streamStyle !== 'note', who: () => T.views[state.streamStyle] },
    { id: 'special', can: () => Boolean(document.querySelector(SPECIAL)) && document.body.dataset.short !== '1', at: () => [SPECIAL], then: () => [SPECIAL, '#stream', '#stage'], enter: () => { if (!document.querySelector(SPECIAL)) return false; saw('stage'); return true; }, ok: () => spec.on },
    { id: 'map', at: () => ['#map-wrap'], enter: () => { last = [state.t, performance.now()]; }, ok: () => { const [t, w] = last, n = performance.now(); last = [state.t, n]; return Math.abs(state.t - t - (state.playing ? (n - w) / 1000 : 0)) > 1.5; } },
    { id: 'story', look: true, at: () => [state.layout === 'phone' ? '#now-card' : '#notes'], enter: () => { unpick(); if (!essays().length) return false; if (state.tab !== 'story') { state.tab = 'story'; renderNotes(); } return true; } },
    { id: 'keep', look: true, at: () => ['#b-like', '#b-mark'] },
    { id: 'lib', auto: true, can: () => state.layout !== 'pc', at: () => ['#lib-btn'], ok: () => !$('sheet-lib').hidden },
    { id: 'piece', lib: true, auto: true, at: () => [within(inLib('.grid'), inLib('.body'))], enter: () => { goLib({ view: 'album', tab: 'album', q: '', from: '' }); const g = inLib('.grid'), r = within(g, inLib('.body')); if (g && (!r || r.bottom - r.top < 90)) g.scrollIntoView({ block: 'start' }); }, ok: () => state.lib.view === 'piece' },
    { id: 'listen', lib: true, auto: true, at: () => [within(inLib(LISTEN), inLib('.body'))], enter: () => { hit = false; const b = inLib('.body'); if (state.lib.view !== 'piece' || !inLib(LISTEN)) return false; b.scrollTop = 0; if (!within(inLib(LISTEN), b)) inLib(LISTEN).scrollIntoView({ block: 'center' }); return true; }, ok: () => hit }
  ];
  const unpick = () => { if (state.sel) actions['inst-close'](); closeSheet('sheet-inst'); };
  const list = () => STEPS.filter((x) => !x.can || x.can()), step = () => Boolean(on && on.kind === 'step');
  function screen(wantLib) { // 그 걸음이 있는 화면으로
    if (anyFull()) setFull(false); ['sheet-menu', 'sheet-inst', 'sheet-notes'].forEach(closeSheet);
    if (state.layout === 'pc') { if (state.home) closeSheet('sheet-lib'); } else if (!wantLib) closeSheet('sheet-lib'); else if ($('sheet-lib').hidden) actions['open-library']();
  }

  // ===== 한마디: 처음 가 보는 화면에서 한 번 =====
  const sheet = (id) => !$(id).hidden, plain = () => !document.querySelector('.sheet:not([hidden])') && !anyFull();
  const TIPS = [
    { id: 'full', here: () => full.on, at: () => ['#f-exit'] },
    { id: 'stage', here: () => spec.on && plain(), at: () => [SPECIAL] },
    { id: 'who', here: () => spec.on && plain() && !$('ask-btn').hidden && $('ask-box').hidden && !$('clip-box').open, at: () => ['#ask-btn', '#clip-btn'], say: () => T.who(!$('clip-btn').hidden) },
    { id: 'seats', here: () => Boolean(window.Seats && window.Seats.on) && plain() && !$('walk'), at: () => ['#seat-seg'], say: () => T.seats(document.querySelectorAll('#seat-seg [data-v]').length > 1) },
    { id: 'cmp', here: () => sheet('sheet-cmp') && !sheet('sheet-menu'), at: () => ['#sheet-cmp [data-k=seg]'] },
    { id: 'here', here: () => sheet('sheet-here'), at: () => ['#sheet-here .hr', '#sheet-here .hp', '#sheet-here .hs'] },
    { id: 'marks', here: () => sheet('sheet-marks'), at: () => ['#sheet-marks .hd', '#sheet-marks .ctl', '#sheet-marks .side'] }
  ];
  const saw = (id) => { if (!(S.seen || []).includes(id)) keep({ seen: [...(S.seen || []), id] }); };
  function look() { // 0.5초마다. 같은 화면에 두 번 이어서 있을 때만 말한다(지나가는 화면에서는 나오지 않는다)
    clearInterval(watch); let was = '';
    if (S.on && S.at === 'end') watch = setInterval(() => {
      if (on || document.hidden || !$('toast').hidden || (window.Start && window.Start.on)) { was = ''; return; } const x = TIPS.find((t) => !S.seen.includes(t.id) && t.here()), id = x ? x.id : '';
      if (id && id === was) show({ kind: 'tip', x }); was = id;
      if (TIPS.every((t) => S.seen.includes(t.id))) { clearInterval(watch); keep({ on: 0 }); }
    }, 500);
  }

  // ===== 그리기 =====
  const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.500 10.500l3.700 3.700 7.300-8"/></svg>', still = () => Boolean(window.Settings && window.Settings.calm()) || matchMedia('(prefers-reduced-motion:reduce)').matches;
  function words() { // 지금 보일 [제목, 글]
    const { x, done } = on, L = x.say ? x.say() : T[x.id], h = done ? L[2] || L[0] : L[0]; return [typeof h === 'function' ? h(x.who()) : h, done ? L[3] || L[1] : L[1]];
  }
  const btn = (act, name, gold) => `<button class="btn ${gold ? 'gold' : ''}" type="button" data-act="${act}">${name}</button>`;
  function paint() {
    const { kind, x, done } = on, [h, p] = words(), L = list(), n = L.findIndex((s) => s.id === x.id) + 1, free = x.look || done || !x.ok;
    box.className = `${kind}${x.look ? ' look' : ''}${done ? ' ok' : ''}${still() ? ' still' : ''}`; on.h = h;
    box.querySelector('.say').innerHTML = `${kind === 'step' ? `<div class="no"><span class="num">${n} / ${L.length}</span><i style="--n:${n / L.length}"></i></div>` : ''}<div aria-live="polite"><h2 id="tour-h">${done ? CHECK : ''}<span>${esc(h)}</span></h2><p>${esc(p)}</p></div>
      <div class="bt">${kind === 'tip' ? btn('tour-ok', T.ok, true) : kind === 'card' ? (x.id === 'end' ? btn('tour-end', T.done, true) : btn('tour-later', T.later) + btn('tour-go', x.id === 'hi' ? T.go : T.cont, true)) : `<button class="link" type="button" data-act="tour-stop">${T.stop}</button>${btn('tour-next', free ? T.next : T.skip, free)}`}</div>`;
    place(true);
  }
  // 말풍선 자리: 밝힌 곳을 가장 적게 가리는 곳. 비슷하면 아래, 위, 오른쪽, 왼쪽, 구석 차례
  function spotFor(R, w, h, W, H, top, low) {
    if (!R.length) return on.kind === 'card' ? [(W - w) / 2, on.x.id === 'end' ? H - low - h - 24 : (H - h) / 2] : [(W - w) / 2, H - low - h - 24];
    const X = (v) => clamp(v, GAP, W - w - GAP), Y = (v) => clamp(v, top + GAP, H - low - h - GAP), U = [Math.min(...R.map((r) => r[0])), Math.min(...R.map((r) => r[1])), Math.max(...R.map((r) => r[2])), Math.max(...R.map((r) => r[3]))], C = [];
    for (const r of [U, ...R]) { const cx = (r[0] + r[2] - w) / 2, cy = (r[1] + r[3] - h) / 2; C.push([cx, r[3] + GAP], [cx, r[1] - h - GAP], [r[2] + GAP, cy], [r[0] - w - GAP, cy]); }
    C.push([W, H], [0, H], [W, 0], [0, 0]); const over = (x, y) => R.reduce((s, r) => s + Math.max(0, Math.min(x + w, r[2]) - Math.max(x, r[0])) * Math.max(0, Math.min(y + h, r[3]) - Math.max(y, r[1])), 0);
    let best = null; C.forEach(([a, b], i) => { const x = X(a), y = Y(b), s = over(x, y) + i * 60; if (!best || s < best[2]) best = [x, y, s]; }); return best;
  }
  function place(force) {
    const W = window.innerWidth, H = window.innerHeight, { x, done, kind } = on; let R = spots((done && x.then ? x.then : x.at || (() => []))());
    if (kind !== 'tip') { // 겹치는 구멍은 하나로 합친다(겹친 채로 뚫으면 그 자리가 다시 막힌다)
      R = R.map(([a, b, c, d]) => [Math.max(4, a - PAD), Math.max(4, b - PAD), Math.min(W - 4, c + PAD), Math.min(H - 4, d + PAD)]);
      for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (R[i][0] < R[j][2] && R[j][0] < R[i][2] && R[i][1] < R[j][3] && R[j][1] < R[i][3]) { R[i] = [Math.min(R[i][0], R[j][0]), Math.min(R[i][1], R[j][1]), Math.max(R[i][2], R[j][2]), Math.max(R[i][3], R[j][3])]; R.splice(j, 1); i = -1; break; }
    }
    R = R.map((r) => r.map(Math.round)); const key = `${W}|${H}|${R.join('|')}`; if (!force && key === on.key) return; on.key = key;
    const say = box.querySelector('.say'), css = getComputedStyle(box), [a, b] = spotFor(R, say.offsetWidth, say.offsetHeight, W, H, parseFloat(css.paddingTop) || 0, parseFloat(css.paddingBottom) || 0); say.style.transform = `translate(${Math.round(a)}px,${Math.round(b)}px)`;
    const hole = ([l, t, r, d]) => { const q = Math.min(16, (r - l) / 2, (d - t) / 2); return `M${l + q} ${t}H${r - q}A${q} ${q} 0 0 1 ${r} ${t + q}V${d - q}A${q} ${q} 0 0 1 ${r - q} ${d}H${l + q}A${q} ${q} 0 0 1 ${l} ${d - q}V${t + q}A${q} ${q} 0 0 1 ${l + q} ${t}Z`; };
    box.querySelector('.dim').style.clipPath = `path(evenodd,"M0 0H${W}V${H}H0Z${R.map(hole).join('')}")`; // 구멍으로 누른 것은 아래의 진짜 단추에 닿는다
    box.querySelector('.rings').innerHTML = kind === 'step' ? R.map(([l, t, r, d]) => `<i style="left:${l}px;top:${t}px;width:${r - l}px;height:${d - t}px"></i>`).join('') : '';
  }
  // 다른 것이 덮고 있으면 물러나 있다가, 닫히면 다시 나온다. 한마디는 앱의 알림 글(toast)이 떠 있는 동안에도 비켜 준다
  const away = () => Boolean(document.hidden || (window.Start && window.Start.on) || $('walk') || document.querySelector('dialog[open]') || !$('ask-box').hidden || sheet('sheet-menu') || sheet('sheet-inst') || (on.kind === 'tip' ? !$('toast').hidden : (anyFull() || ['sheet-cmp', 'sheet-marks', 'sheet-here', 'sheet-notes'].some(sheet))));
  function tick() {
    if (!on) return; const { x, kind } = on; if (kind === 'tip' && !x.here()) { if (performance.now() - on.at > 2000) saw(x.id); hide(); return; } // 읽을 새 없이 나갔으면 다음에 다시
    const hush = away(); if (box.hidden !== hush) { box.hidden = hush; if (!hush) place(true); } if (hush) return;
    if (kind === 'step' && !on.done && x.ok && x.ok()) { on.done = true; if (x.auto) { next(); return; } paint(); return; }
    if (on.done && x.who && words()[0] !== on.h) { on.h = words()[0]; box.querySelector('h2 span').textContent = on.h; }
    place();
  }
  function show(o) {
    on = { done: false, at: performance.now(), ...o }; if (!box) { box = document.createElement('section'); box.id = 'tour'; box.innerHTML = '<div class="dim"></div><div class="rings"></div><div class="say" role="dialog" aria-labelledby="tour-h" tabindex="-1"></div>'; document.body.append(box); }
    box.setAttribute('aria-label', T.name); box.hidden = away(); paint(); if (o.kind !== 'tip') box.querySelector('.say').focus({ preventScroll: true }); clearInterval(timer); timer = setInterval(tick, 100);
  }
  function hide() { clearInterval(timer); on = null; if (box) { box.remove(); box = null; } }

  // ===== 차례 =====
  function open(i) { // STEPS 의 i 번째부터, 할 수 있는 첫 걸음을 연다
    for (; i < STEPS.length; i++) { const x = STEPS[i]; if (x.can && !x.can()) continue; screen(x.lib); if (x.enter && x.enter() === false) continue; keep({ at: x.id }); show({ kind: 'step', x }); return; }
    show({ kind: 'card', x: { id: 'end' } });
  }
  function next() { if (!step()) return; const { x } = on; if (x.leave) x.leave(); open(STEPS.indexOf(x) + 1); }
  const lesson = () => { const p = LIB.PIECES.find((q) => (q.themes || []).includes('practice') && metaOf(q.files[0][0])); return p || null; }, called = (p) => p.short || p.title;
  async function begin(at) { // 연습 곡을 펴고, 보기를 처음 모습으로 두고 시작한다
    const i = Math.max(0, STEPS.findIndex((x) => x.id === at)), p = lesson(), f = p && p.files[0][0]; clearInterval(watch); hide(); keep({ on: 1, at: STEPS[i].id, seen: S.seen || [] });
    if (window.Seats && window.Seats.on) window.Seats.close(); if (state.solo || soloWant) setSolo(null); unpick(); if (state.streamStyle !== 'note' || spec.on) actions.style('note');
    if (!STEPS[i].lib) goLib({ view: 'album', tab: 'album' }); screen(STEPS[i].lib);
    if (f && (f !== state.scoreName || state.rec)) { heardFrom(f); await Promise.race([openScore(f, { at: 0 }), new Promise((r) => { setTimeout(r, 4000); })]); } else if (state.playing && !i) audioEl.pause(); // 첫 걸음이 '틀어 보세요'라 멈춘 채로 시작한다
    open(i);
  }
  function stop(say = true) { const x = step() && on.x; hide(); clearInterval(watch); keep({ on: 0 }); if (x && x.leave) x.leave(); if (say) toast(T.off, 4000); if (state.lib.view === 'settings') renderLibrary(); }
  const acts = {
    'tour-go': () => begin(S.at === 'hi' ? '' : S.at), 'tour-next': next, 'tour-stop': () => stop(), 'tour-later': () => { if (S.later) { stop(); return; } hide(); keep({ later: 1 }); toast(T.wait, 4000); }, 'tour-ok': () => { if (on) saw(on.x.id); hide(); },
    'tour-end': () => { hide(); keep({ at: 'end' }); look(); },
    'tour-set': (v) => { if (v === '1') { keep({ seen: [] }); begin(''); } else stop(false); } // 설정: 켜면 처음부터
  };
  document.addEventListener('click', (e) => { if (step() && e.target.closest && e.target.closest('[data-act=listen]')) hit = true; }, true);
  function key(e) { // app.js 의 단축키보다 먼저. 따라 하는 동안에는 다른 화면으로 가는 키를 막는다
    if (!on || !box || box.hidden) return false;
    if (e.key === 'Escape') { if (on.kind === 'tip') return false; if (on.x.id === 'end') acts['tour-end'](); else stop(); return true; }
    if (on.kind === 'tip') return false; if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('say')) { box.querySelector('.bt button:last-child').click(); return true; }
    return /^[fF/]$/.test(e.key);
  }
  function boot() { // app.js 의 init 이 맨 끝에 부른다. 시작 화면이 덮고 있으면 나온 뒤에
    if (!S.on) return; if (S.at === 'end') { look(); return; }
    const go = (music) => { const p = lesson(); if (music || state.playing) return; /* 듣기 시작한 사람은 막지 않는다. 다음에 열 때 묻는다 */ if (S.on && !on) show({ kind: 'card', x: { id: S.at === 'hi' ? 'hi' : 'again', say: () => (S.at === 'hi' ? T.hi(p && called(p)) : T.again) } }); }; if (window.Start) window.Start.after(go); else go();
  }
  return { boot, key, acts, T, STEPS, TIPS, get mode() { return Boolean(S.on); }, get first() { return Boolean(S.on) && S.at === 'hi'; }, get step() { return step() ? on.x.id : ''; }, get on() { return on ? `${on.kind}:${on.x.id}${on.done ? ':ok' : ''}` : ''; } };
})();
