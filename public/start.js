// 시작 화면: 앱을 맨 처음 열면 어두운 무대, 그 뒤로는 그날 처음 열 때 '오늘의 연주회' 포스터.
// 같은 날 다시 열면 바로 목록이다. 놓친 연주회는 음악 화면의 '목록' 칸에서 다시 연다.
// 곡은 날짜와 곡 정보로만 고른다. 여기에 곡이나 작곡가 이름을 적지 않는다: 목록에 있는 곡만 보므로 곡을 빼거나 더하면 저절로 따라온다.
//  계절 season, 성격 themes(waltz strings night film newyear christmas, opening 처음 켤 때의 곡, birthday 날마다의 연주회에서 뺌) → packages/<곡>/manifest.json
//  작곡가 생일 birthday → people/<작곡가>.ko.json. 날이 분명한 사람만 적는다
// AI를 부르지 않고 바깥에 아무것도 보내지 않는다. 고른 것은 그날 하루 바뀌지 않는다.
// 이 기기에만 남는다: localStorage 'orchestra-start' = { met 무대를 보았는지, day 마지막으로 본 날, plan 그날의 연주회 { day, t 제목, l 앨범 id } }
window.Start = (() => {
  const KEY = 'orchestra-start', TAU = Math.PI * 2, still = () => Boolean(window.Settings && window.Settings.calm()) || matchMedia('(prefers-reduced-motion:reduce)').matches; // 기기가 줄이기로 두었거나 설정에서 줄였거나
  let S = {}, on = null, away = 0, due = '', late = []; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* 처음 */ }
  const keep = (x) => { Object.assign(S, x); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 남기지 못하면 다음에 또 보인다 */ } };
  const want = () => !window.Settings || window.Settings.start(); // 설정에서 껐으면 저절로 열리지 않는다
  const today = () => new Date().toLocaleDateString('sv-SE');

  // ===== 글. 화면의 언어는 <html lang> 을 따른다 =====
  const EN = document.documentElement.lang.startsWith('en'), SEASONS = ['겨울', '봄', '여름', '가을'];
  const T = EN ? {
    name: 'OpenKapell', head: ['Haydn had Esterháza.', 'Now anyone can', 'command an orchestra', 'from home.'], light: 'Lights up', wait: 'The orchestra is waiting', play: 'Start playing', tour: 'Show me around first', two: 'Before / after conducting', all: 'All pieces', keep: 'Resume last piece', from: (t) => `Resume from ${t}`, since: (x) => `Play from ${x}`, today: 'Today’s concert',
    enter: (n, m) => `Enter, ${n} piece${n > 1 ? 's' : ''}, ${m} min`, sum: (t, n, m) => `${t}, ${n} piece${n > 1 ? 's' : ''}, ${m} min`, date: (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), span: (m, s) => (m ? `${m} min${s ? ` ${s} sec` : ''}` : `${s} sec`),
    season: ['Winter', 'Spring', 'Summer', 'Autumn'].map((x) => [x, 'Concert']), day: ['Today’s', 'Concert'], piano: ['Piano', 'Recital'], waltz: ['Waltz', 'Concert'], strings: ['String', 'Concert'], night: ['Music', 'at Night'], film: ['Film Music', 'Concert'], newyear: ['New Year', 'Concert'], christmas: ['Christmas', 'Concert'], one: (w) => [w, 'Concert'], born: (w) => [`${w}’s`, 'Birthday']
  } : {
    name: '오픈카펠', head: ['하이든에겐 에스테르하지가 있었다.', '이제는 누구나 집에서', '오케스트라를 부린다.'], light: '불 켜기', wait: '악단이 기다리고 있습니다', play: '연주 시작', tour: '먼저 둘러보기', two: '지휘 전후 비교', all: '모든 곡', keep: '듣던 곡 이어 듣기', from: (t) => `${t}부터 이어 듣기`, since: (x) => `${x}부터 듣기`, today: '오늘의 연주회',
    enter: (n, m) => `입장하기, ${['', '한', '두', '세'][n]} 곡 ${m}분`, sum: (t, n, m) => `${t}, ${n}곡 ${m}분`, date: (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`, span: (m, s) => (m ? `${m}분${s ? ` ${s}초` : ''}` : `${s}초`),
    season: SEASONS.map((x) => [x, '연주회']), day: ['오늘의', '연주회'], piano: ['피아노', '연주회'], waltz: ['왈츠', '연주회'], strings: ['현악', '연주회'], night: ['밤의', '연주회'], film: ['영화', '음악회'], newyear: ['새해', '연주회'], christmas: ['성탄', '연주회'], one: (w) => [w, '연주회'], born: (w) => [`${w}의`, '생일']
  };
  const who = (id) => { const c = LIB.COMPOSERS[id] || ['', '']; return EN && c[5] ? c[5].split(' · ').map((x) => x.split(' ').pop()).join(' · ') : c[0]; }, called = (p, k = 'title') => (EN && p.en) || p[k];

  // ===== 오늘의 세 곡 =====
  const has = (id) => (p) => (p.themes || []).includes(id), DAYS = { '01-01': 'newyear', '12-24': 'christmas', '12-25': 'christmas' };
  const KINDS = { piano: (p) => p.act.length === 1 && p.act[0] === 'solo_piano' }, ROUND = ['piano', 'waltz', 'strings', 'night', 'film', 'one']; // 하루는 계절, 하루는 여기에서 하나씩. 'one' 은 한 작곡가의 곡만
  const dice = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  function world() { // 곡, 길이, 지운 곡, 최근에 들은 곡. 서버를 기다리는 동안은 지난번에 저장해 둔 사본으로 고른다
    const snap = (k) => { try { return JSON.parse(localStorage.getItem(`orchestra-snap-${k}`)) || {}; } catch (e) { return {}; } };
    const live = state.scoresMeta.length > 0, scores = live ? state.scoresMeta : snap('scores').scores || [], data = live ? state.data : snap('data'), memos = (live ? state.store : snap('store')).memos || {};
    const l = (id) => ((memos['#player'] || []).find((x) => x.id === id) || { l: [] }).l, have = new Set(scores.map((s) => s.name)), gone = new Set(l('gone')), fav = new Set(l('fav')), rec = l('rec').map((k) => k.split('|')[0]);
    return LIB.PIECES.map((p) => { const F = p.files.map(([f]) => f).filter((f) => have.has(f) && !gone.has(f)), file = F.find((f) => fav.has(f)) || F[0], d = data[file]; return d && { ...p, file, dur: d.dur, act: Object.keys(d.act || {}), ago: rec.findIndex((f) => p.files.some(([x]) => x === f)) }; }).filter(Boolean);
  }
  function plan(day, W) { // { day, t 제목 두 줄, l 앨범 id 셋 }. 맞는 곡이 셋이 안 되는 성격은 건너뛰고, 곡이 적은 목록에서도 있는 만큼으로 만든다
    if (S.plan && S.plan.day === day && S.plan.l.every((id) => W.some((p) => p.id === id))) return S.plan;
    const n = Math.round(Date.parse(`${day}T00:00:00Z`) / 864e5), md = day.slice(5), now = Math.floor(Number(md.slice(0, 2)) % 12 / 3), season = SEASONS[now];
    const old = new Set(S.plan ? S.plan.l : []), short = (p) => p.dur <= 600 && !has('birthday')(p), inSeason = (p) => { const q = (p.season && p.season.path) || []; return short(p) && (q[q.length - 1] === season || (q.length < 3 && q.includes(season))); };
    const score = (p) => dice(day + p.id) + (p.ago < 0 ? 0.3 : p.ago < 3 ? -0.5 : p.ago / 100) - (old.has(p.id) ? 1 : 0); // 오래 안 들은 곡을 앞에, 방금 들은 곡과 어제 나온 곡은 뒤에
    const rank = (f) => W.filter(f).map((p) => [score(p), p]).sort((a, b) => b[0] - a[0]).map((x) => x[1]), people = [...new Set(W.map((p) => p.by))], enough = (f) => W.filter(f).length > 2;
    const born = people.filter((c) => (LIB.COMPOSERS[c] || [])[4] === md && W.some((p) => p.by === c && !has('birthday')(p))).sort(), by = born[Number(day.slice(0, 4)) % born.length]; let t, mine;
    if (by) { t = T.born(who(by)); mine = rank((p) => p.by === by && !has('birthday')(p)).sort((a, b) => a.dur - b.dur); } else {
      const k = DAYS[md] || (n % 2 ? ROUND[(n >> 1) % ROUND.length] : ''), one = k === 'one' ? people.filter((c) => enough((p) => short(p) && p.by === c)).sort((a, b) => dice(day + b) - dice(day + a))[0] : '', f = (p) => short(p) && (one ? p.by === one : (KINDS[k] || has(k))(p));
      if (k && enough(f)) { t = one ? T.one(who(one)) : T[k]; mine = rank(f); } else { mine = rank(inSeason); t = mine.length > 1 ? T.season[now] : T.day; }
    }
    const l = [...new Set([...mine, ...rank(inSeason), ...rank(short), ...rank(() => true)])].slice(0, 3).map((p) => p.id);
    if (l.length) keep({ plan: { day, t, l } }); return l.length ? S.plan : null;
  }
  const songs = (W, P) => P.l.map((id) => W.find((p) => p.id === id)).filter(Boolean);
  const keys = () => (S.plan ? songs(world(), S.plan).map((p) => p.file) : []); // 재생 목록 'day' 가 부른다(player.js)

  // ===== 색: 첫 곡의 표지에서 =====
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), lum = (c) => { const [r, g, b] = c.map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const gap = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  function colours(p) { // 바탕은 표지의 바탕, 글자는 표지에 있는 색 가운데 가장 또렷한 것. 모자라면 흰색이나 검은색 쪽으로 옮긴다
    const q = window.Jacket.R[p.cover] || window.Jacket.plain(LIB.groundOf(p.file), 3000), bg = rgb(q.bg), C = [q.hi, q.lo, ...Object.values(q.c || {})].filter((c) => /^#[0-9a-f]{6}$/i.test(c || '')).map(rgb), far = gap(bg, [255, 255, 255]) > gap(bg, [0, 0, 0]) ? [255, 255, 255] : [0, 0, 0];
    let ink = C.sort((a, b) => gap(b, bg) - gap(a, bg))[0] || far; for (let i = 0; i < 20 && gap(ink, bg) < 7.5; i++) ink = ink.map((x, j) => Math.round(x + (far[j] - x) * 0.2));
    return { bg: q.bg, ink: `rgb(${ink.join(',')})` };
  }

  // ===== 화면 =====
  const tri = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 0.8v14.4L15 8z"/></svg>', mark = `<div class="st-nm">${T.name}</div>`;
  const span = (s) => T.span(Math.floor(Math.round(s) / 60), Math.round(s) % 60), wide = (x) => (EN ? x.length * 0.62 : x.length); // 제목 글자 크기를 정할 너비(한글 한 자가 1)
  const heard = () => { const r = recall(); return r.t > 0 && LIB.PIECES.find((p) => p.files.some(([f]) => f === r.score)) ? r : null; };
  function dayHtml(W, P) {
    const L = songs(W, P), d = new Date(), m = Math.max(1, Math.round(L.reduce((a, p) => a + p.dur, 0) / 60)), big = Math.max(...P.t.map(wide));
    return `${mark}<div class="dt">${T.date(d)}</div><canvas aria-hidden="true"></canvas><div class="in"><h1 style="--n:${big}">${P.t.map(esc).join('<br>')}</h1><div class="r"><ol>${L.map((p, i) => `<li><button type="button" data-act="st-enter" data-v="${i}" aria-label="${esc(T.since(called(p)))}"><span><b>${esc(called(p))}</b><i>${esc(who(p.by))}</i></span><s>${mm(p.dur)}</s></button></li>`).join('')}</ol>
      <button class="go" type="button" data-act="st-enter" data-v="0">${tri}${T.enter(L.length, m)}</button><div class="lk">${heard() ? `<button type="button" data-act="st-keep">${T.keep}</button>` : '<span></span>'}<button type="button" data-act="st-all">${T.all}</button></div></div></div>`;
  }
  const opener = (W) => W.find(has('opening')) || [...W].sort((a, b) => b.act.length - a.act.length)[0]; // 정해 둔 곡이 없으면 악기가 가장 많은 곡
  const stageHtml = () => `<canvas aria-hidden="true"></canvas>${mark}<button class="all" type="button" data-act="st-all">${T.all}</button><div class="tx be"><h1><span>${T.head[0]}</span>${T.head.slice(1).join('<br>')}</h1></div><div class="tx af"></div><div class="bt"><button class="go be" type="button" data-act="st-light">${T.light}</button><div class="af"></div></div>`;
  function stageSong() {
    const p = opener(world()), r = heard(), q = r && LIB.PIECES.find((x) => x.files.some(([f]) => f === r.score)); if (!p || !on) return;
    on.el.querySelector('.tx.af').innerHTML = `<p class="n">${T.wait}</p><h2>${esc(called(p, 'short'))}</h2><p>${esc(who(p.by))}, ${span(p.dur)}</p>`;
    on.el.querySelector('.bt .af').innerHTML = `<button class="go" type="button" data-act="st-first" data-v="${esc(p.file)}">${tri}${T.play}</button>${window.Tour && window.Tour.first ? `<button class="tr" type="button" data-act="st-tour">${T.tour}</button>` : ''}${window.Two && window.Two.song() ? `<button class="tr" type="button" data-act="st-two">${T.two}</button>` : ''}${q ? `<button class="kp" type="button" data-act="st-keep">${q.cover ? `<img alt="" src="/covers/${q.cover}.webp">` : ''}<span><b>${esc(called(q))}</b><i>${T.from(mm(r.t))}</i></span>${tri}</button>` : ''}`;
  }
  function show(kind) {
    if (on) return; const W = world(), P = kind === 'day' ? plan(today(), W) : null; if (kind === 'day' && !P) return;
    const el = document.createElement('section'); el.id = 'start'; el.className = `${kind} wait`; el.tabIndex = -1; ['role', 'dialog', 'aria-modal', 'true', 'aria-label', kind === 'day' ? `${T.today}, ${P.t.join(' ')}` : T.name].forEach((x, i, A) => { if (i % 2) el.setAttribute(A[i - 1], x); });
    el.innerHTML = kind === 'day' ? dayHtml(W, P) : stageHtml(); on = { el, kind, ready: false, lit: 0 };
    if (kind === 'day') { const p = songs(W, P)[0], c = colours(p); el.style.setProperty('--sb', c.bg); el.style.setProperty('--si', c.ink); art(p, el.querySelector('canvas')); } else { el.querySelectorAll('.af').forEach((x) => { x.inert = true; }); draw(el.querySelector('canvas')); }
    due = ''; document.body.append(el); ['app', 'sheet-lib'].forEach((id) => { $(id).inert = true; }); el.focus({ preventScroll: true });
    if (!booting) ready();
  }
  function ready() { // 곡 목록이 왔다. 이제 눌러서 들을 수 있다
    if (!on) { if (due) { const k = due; due = ''; show(k); } return; } // 저장해 둔 사본이 없어 아직 못 띄웠으면 지금
    const W = world(); if (!W.length) { leave(false); return; }
    if (on.kind === 'stage') stageSong(); else if (!S.plan.l.every((id) => W.some((p) => p.id === id))) { const { el } = on; on = null; el.remove(); show('day'); return; } // 고른 곡이 그사이 사라졌다
    on.ready = true; on.el.classList.remove('wait');
  }
  const after = (f) => { if (on) late.push(f); else f(false); }; // 덮여 있는 동안 온 알림은 나온 뒤에. 음악을 틀며 나왔으면 true 를 준다
  function leave(seen = true, music = false) {
    if (!on) return; const { el } = on; on = null; if (seen) keep({ met: 1, day: today() }); ['app', 'sheet-lib'].forEach((id) => { $(id).inert = false; });
    el.classList.add('bye'); el.inert = true; setTimeout(() => { el.remove(); late.splice(0).forEach((f) => f(music)); }, still() ? 0 : 450);
    const f = $('sheet-lib').hidden ? null : $('sheet-lib').querySelector('.lib'); if (f) { f.tabIndex = -1; f.style.outline = 'none'; f.focus({ preventScroll: true }); }
  }
  async function art(p, cv) { // 첫 곡의 표지를 악보에서 다시 그려 크게 놓는다. 늦으면 늦는 대로 스며들고, 못 받으면 없이 둔다
    try {
      const m = await fetchParsed(p.file), J = window.Jacket.prep(m.notes, m.durationSec, p.cover, CAT, window.Jacket.plain(LIB.groundOf(p.file), m.notes.length));
      const paint = () => { if (!cv.isConnected) { window.removeEventListener('resize', paint); return; } const n = Math.round(cv.clientWidth * Math.min(2, window.devicePixelRatio || 1)); if (!n || n === cv.width) return; cv.width = cv.height = n; window.Jacket.draw(cv.getContext('2d'), J, 0, n, { k: 0 }); };
      paint(); window.addEventListener('resize', paint); cv.classList.add('up');
    } catch (e) { console.warn('start art', e); }
  }

  // ===== 무대: 지휘대에서 본 악단. 불을 켜면 보면대 등이 앞줄부터 켜진다 =====
  const HUE = { s: [255, 196, 118], w: [150, 214, 220], b: [255, 150, 84], p: [226, 164, 206] }, ROWS = [[3.1, 9, 0], [4.2, 12, 0.12], [5.4, 14, 0.3], [6.7, 13, 0.62], [8.1, 13, 1], [9.6, 7, 1.42]];
  function seats(W, H, pc, hz) {
    const L = [], F = pc ? W * 0.62 : W * 1.02; let z = 1; const rnd = () => (z = z * 16807 % 2147483647) / 2147483647;
    ROWS.forEach(([r, n, up], row) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n - 0.5) * (row > 4 ? 1.25 : row > 2 ? 1.7 : 2.05) + (rnd() - 0.5) * 0.03, d = Math.cos(a) * r + (pc ? 2.7 : 1.1), s = F * (pc ? 1.12 : 1) / d; L.push({ x: W / 2 + Math.sin(a) * r * s * 0.82, y: hz + (2.05 - up) * s * 0.62, s: s * 0.62, row, fam: row < 3 ? 's' : row === 3 ? 'w' : row === 4 ? 'b' : 'p', a, d, o: row * 0.32 + rnd() * 0.5, j: rnd() }); } });
    return L.sort((p, q) => q.d - p.d);
  }
  function draw(cv) {
    const g = cv.getContext('2d'), t0 = performance.now(), mine = on; let W = 0, H = 0, L = [], last = -99, end = 0;
    const tick = (now) => { if (!cv.isConnected && now - t0 > 1000) return; requestAnimationFrame(tick); if (document.hidden || now - last < 32 || (still() && end && W === window.innerWidth && H === window.innerHeight && now > end)) return; last = now; paint(now); };
    function paint(now) {
      if (W !== window.innerWidth || H !== window.innerHeight) { W = window.innerWidth; H = window.innerHeight; const r = Math.min(2, window.devicePixelRatio || 1); cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); L = seats(W, H, W >= 900 || W > H, W >= 900 || W > H ? H * 0.5 : H * 0.47); }
      const pc = W >= 900 || W > H, hz = pc ? H * 0.5 : H * 0.47, t = still() ? 0 : (now - t0) / 1000, lit = mine.lit ? (still() ? 9 : (now - mine.lit) / 1000) : 0, all = clamp(lit / 2.4, 0, 1), C = (v, al) => `rgba(${v[0]},${v[1]},${v[2]},${al})`; end = mine.lit ? now + 4000 : now;
      g.fillStyle = '#0a0807'; g.fillRect(0, 0, W, H); let G = g.createRadialGradient(W / 2, hz + H * 0.12, 0, W / 2, hz + H * 0.12, Math.max(W * 0.62, H * 0.5)); G.addColorStop(0, `rgba(${70 + 70 * all},${44 + 42 * all},${26 + 18 * all},${0.42 + 0.4 * all})`); G.addColorStop(1, 'rgba(10,8,7,0)'); g.fillStyle = G; g.fillRect(0, 0, W, H);
      for (const p of L) { // 뒷줄부터: 몸, 악기, 보면대와 그 불빛
        const s = p.s, c = HUE[p.fam], e = clamp((lit - p.o) / 0.55, 0, 1) * (0.94 + 0.06 * Math.sin(t * 2.1 + p.j * 40)), dim = clamp(1.25 - p.d * 0.075, 0.35, 1), base = [24 + 10 * dim, 19 + 8 * dim, 17 + 7 * dim].map((x) => x | 0), body = C(base.map((x, i) => x + (c[i] * 0.34 - x * 0.2) * e | 0), 1); g.fillStyle = body;
        if (p.fam === 'p') { g.beginPath(); g.ellipse(p.x, p.y + s * 0.1, s * 0.5, s * 0.17, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(p.x - s * 0.5, p.y + s * 0.1); g.quadraticCurveTo(p.x, p.y + s * 1.05, p.x + s * 0.5, p.y + s * 0.1); g.fill(); g.fillStyle = C(c, 0.1 + 0.5 * e); g.beginPath(); g.ellipse(p.x, p.y + s * 0.08, s * 0.45, s * 0.14, 0, 0, 7); g.fill(); g.fillStyle = body; }
        g.beginPath(); g.arc(p.x, p.y - s * 0.62, s * 0.155, 0, 7); g.fill(); g.beginPath(); g.moveTo(p.x - s * 0.36, p.y + s * 0.5); g.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.36, p.x - s * 0.12, p.y - s * 0.42); g.lineTo(p.x + s * 0.12, p.y - s * 0.42); g.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.36, p.x + s * 0.36, p.y + s * 0.5); g.fill();
        g.lineCap = 'round'; g.beginPath();
        if (p.fam === 's') { g.strokeStyle = C(c, 0.16 + 0.62 * e); g.lineWidth = Math.max(1, s * 0.028); if (p.a > 0.42) { g.moveTo(p.x - s * 0.08, p.y - s * 0.75); g.lineTo(p.x + s * 0.02, p.y + s * 0.2); g.moveTo(p.x - s * 0.4, p.y + s * 0.02); g.lineTo(p.x + s * 0.36, p.y - s * 0.1); } else { const m = Math.sin(t * 1.3 + p.row) * 0.05 * e; g.moveTo(p.x - s * (0.5 + m), p.y - s * 0.6); g.lineTo(p.x + s * (0.22 - m), p.y - s * 0.16); } g.stroke(); }
        if (p.fam === 'b') { g.strokeStyle = C(c, 0.2 + 0.75 * e); g.lineWidth = Math.max(1, s * 0.05); g.arc(p.x + s * 0.2, p.y - s * 0.18, s * 0.15, 0, 7); g.stroke(); }
        if (p.fam === 'w') { g.strokeStyle = C(c, 0.18 + 0.7 * e); g.lineWidth = Math.max(1, s * 0.04); g.moveTo(p.x, p.y - s * 0.46); g.lineTo(p.x + s * 0.05, p.y + s * 0.1); g.stroke(); }
        if (p.fam === 'p') continue; const y = p.y + s * 0.3;
        if (e > 0.01) { G = g.createRadialGradient(p.x, y, 0, p.x, y, s * 1.05); G.addColorStop(0, C(c, 0.5 * e)); G.addColorStop(0.35, C(c, 0.16 * e)); G.addColorStop(1, C(c, 0)); g.globalCompositeOperation = 'lighter'; g.fillStyle = G; g.fillRect(p.x - s * 1.1, y - s * 1.1, s * 2.2, s * 2.2); g.globalCompositeOperation = 'source-over'; }
        g.fillStyle = e > 0.01 ? C([c[0] + 10, c[1] + 20, c[2] + 40].map((x) => Math.min(255, x)), 0.22 + 0.72 * e) : 'rgba(74,60,50,.55)'; g.beginPath(); g.moveTo(p.x - s * 0.24, y - s * 0.13); g.lineTo(p.x + s * 0.24, y - s * 0.13); g.lineTo(p.x + s * 0.28, y + s * 0.15); g.lineTo(p.x - s * 0.28, y + s * 0.15); g.fill(); g.fillStyle = 'rgba(12,9,8,.9)'; g.fillRect(p.x - s * 0.014, y + s * 0.15, Math.max(1, s * 0.028), s * 0.5);
      }
      const py = hz + (pc ? H * 0.36 : H * 0.265), pw = pc ? W * 0.13 : W * 0.3; // 지휘대에 떨어지는 빛 한 줄기
      G = g.createLinearGradient(0, hz - H * 0.1, 0, py); G.addColorStop(0, 'rgba(255,226,178,0)'); G.addColorStop(1, `rgba(255,226,178,${0.17 - 0.1 * all})`); g.fillStyle = G; g.beginPath(); g.moveTo(W / 2 - pw * 0.16, hz - H * 0.1); g.lineTo(W / 2 + pw * 0.16, hz - H * 0.1); g.lineTo(W / 2 + pw, py); g.lineTo(W / 2 - pw, py); g.fill(); g.fillStyle = `rgba(255,226,178,${0.3 - 0.1 * all})`; g.beginPath(); g.ellipse(W / 2, py, pw, pw * 0.17, 0, 0, 7); g.fill();
      G = g.createLinearGradient(0, 0, 0, hz); G.addColorStop(0, 'rgba(10,8,7,.94)'); G.addColorStop(0.72, 'rgba(10,8,7,.5)'); G.addColorStop(1, 'rgba(10,8,7,0)'); g.fillStyle = G; g.fillRect(0, 0, W, hz); G = g.createLinearGradient(0, H * 0.72, 0, H); G.addColorStop(0, 'rgba(10,8,7,0)'); G.addColorStop(1, 'rgba(10,8,7,.95)'); g.fillStyle = G; g.fillRect(0, H * 0.72, W, H * 0.28);
    }
    requestAnimationFrame(tick);
  }

  // ===== 여닫기 =====
  function boot() { // app.js 의 init 이 맨 처음 부른다. 인터넷이 없으면 지금처럼 바로 목록으로
    document.addEventListener('visibilitychange', () => { // 닫지 않고 두었다가 다음 날 돌아온 때. 듣거나 적는 중이면 건드리지 않는다
      if (document.hidden) { away = Date.now(); return; }
      const busy = state.playing || state.form || state.rev || state.draft || anyFull() || /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName) || document.querySelector('.sheet:not([hidden]):not(#sheet-lib)');
      if (away && Date.now() - away > 36e5 && !booting && !busy && S.day !== today() && navigator.onLine !== false && want()) show(S.met ? 'day' : 'stage');
    });
    if (S.day !== today() && navigator.onLine !== false && want()) { due = S.met ? 'day' : 'stage'; show(due); }
  }
  function enter(i) { // 여기서부터 차례로. 다 들으면 멈춘다
    const K = keys(), k = K[i]; if (!on || !on.ready || !k) return; const same = k === curKey(); leave(true, true); if (pl.rep === 2) pl.rep = 0;
    playList('day', k); if (same) seek(0); pl.q = K.slice(i + 1).map((x) => ({ k: x })); savePl(); renderPlayer(); Playlist.refresh();
  }
  const acts = {
    'st-open': () => show('day'), 'st-enter': (v) => enter(Number(v)), 'st-first': (v) => { if (on && on.ready) { leave(true, true); playList('all', v); } },
    'st-tour': () => { if (!on || !on.ready) return; leave(true, true); window.Tour.acts['tour-go'](); }, // 처음 온 사람이 듣기와 배우기를 여기서 고른다. 전에는 음악을 틀자마자 안내 창이 덮어 곡을 끊었다
    'st-light': () => { if (!on || on.lit) return; on.lit = performance.now(); on.el.classList.add('on'); on.el.querySelectorAll('.be').forEach((x) => { x.inert = true; }); on.el.querySelectorAll('.af').forEach((x) => { x.inert = false; }); },
    'st-all': () => { leave(); if (!booting && $('sheet-lib').hidden) openHome(); }, 'st-keep': () => { if (!on || !on.ready) return; leave(true, true); closeSheet('sheet-lib'); if (!state.playing) togglePlay(); }
  };
  const key = (e) => { if (!on) return false; if (e.key === 'Escape') acts['st-all'](); return true; }; // 덮여 있는 동안 뒤의 단축키가 듣지 않게(app.js)
  function info() { // '목록' 칸의 줄(player.js)
    const W = world(), P = W.length ? plan(today(), W) : null; if (!P) return null; const L = songs(W, P); return { ...colours(L[0]), name: T.sum(P.t.join(' '), L.length, Math.max(1, Math.round(L.reduce((a, p) => a + p.dur, 0) / 60))) };
  }
  return { boot, ready, info, leave, after, show, keys, acts, key, plan, world, colours, get on() { return Boolean(on); } };
})();
