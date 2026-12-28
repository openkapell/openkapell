// 고칠 곳 표시 (2026-12-25 마루): 듣다가 한 번 누르면 방금 지나간 5초를 표시하고, 악보에 동그라미를 치고, 악기를 하나씩 따로 듣고, 고쳤는지까지 본다.
// 표시는 메모와 같은 곳에 둔다: memos[파일] = [{ id, time, insts, text, ... }]. 더한 칸(모두 없어도 된다):
//   mark { a, b, lo, hi, P, n, d, why }  동그라미. 비교 화면(compare.js)과 같은 꼴        span { a, b }  동그라미 없이 시간만
//   why [번호]  까닭(동그라미는 mark.why)   like [번호]  좋은 까닭   good  좋은 대목   inst  고른 악기 id   note  사람이 쓴 글(text는 까닭과 악기까지 합친 글)
//   blend { insts [악기 id], why [번호], who 악기 id }  함께 들은 악기들의 어울림 (2026-12-26). who 는 묻히거나 튀는 악기
//   rec  듣던 실제 연주 id   ok  사람이 "이제 좋아요"를 누른 때(ms)   again  "아직 이상해요"를 누른 때(ms)
// 레이어와 묶음(2026-12-26)은 저장하지 않는다. 적은 때로 나누고(layers.js), 글 없이 거의 같은 자리를 여러 번 누른 것은 하나로 접어 보인다.
// 고친 기록은 에이전트가 public/fixes.json 에 적는다(tools/marks.js). 이 화면은 읽기만 한다. store.json 에는 사람이 누른 것만 들어간다.
window.Marks = (() => {
  const PEN = '#ff7a6b', COL = { wait: PEN, fixed: '#7db4ff', done: '#98a2b3', good: '#83dc8c' }, SAY = { wait: tr('기다림', 'Waiting'), fixed: tr('고침', 'Fixed'), done: tr('끝', 'Closed'), good: tr('좋아요', 'I like it') };
  const BAD = [tr('너무 커요', 'Too loud'), tr('너무 작아요', 'Too quiet'), tr('음이 이상해요', 'Wrong note'), tr('소리가 거칠어요', 'Harsh sound'), tr('늦어요', 'Late')], GOOD = [tr('소리가 예뻐요', 'Lovely sound'), tr('터지는 느낌', 'Bursts open'), tr('어울림이 좋아요', 'Good blend')];
  const MIX = [tr('따로 놀아요', 'They drift apart'), tr('음이 부딪혀요', 'Notes clash'), tr('한 악기가 묻혀요', 'One is buried'), tr('한 악기가 튀어요', 'One sticks out'), tr('시작이 안 맞아요', 'They start apart')], MIX_GOOD = [tr('한 덩어리로 들려요', 'Sounds like one'), tr('서로 받쳐 줘요', 'They support each other'), tr('주고받는 게 좋아요', 'Nice exchange')], ASK = { 2: tr('묻혀요', 'gets buried'), 3: tr('튀어요', 'sticks out') };
  const EMPTY = { wait: tr('고칠 곳이 없습니다. 악보에 동그라미를 치거나, 듣다가 표시를 눌러 보세요.', 'Nothing to fix. Circle something on the score, or press Mark while you listen.'), fixed: tr('새로 고친 곳이 없습니다.', 'No new fixes.'), done: tr('확인이 끝난 표시가 여기 모입니다.', 'Marks you have finished checking gather here.'), good: tr('좋은 대목도 표시해 두면 다음 곡의 본보기가 됩니다.', 'Mark the passages you like too. They become models for the next piece.') };
  const S = { on: false, file: '', sel: '', f: 'wait', finger: null, loop: null, line: null, dirty: true, key: '', full: [36, 92], ears: [], whole: false, live: false, busy: new Set(), req: 0, span: [36, 92], lay: '', seq: false, open: new Set(), fit: 0, follow: true, head: null, pop: '', popSpan: null, popT: 0, tipT: 0, typeT: 0, downAt: 0, waitT: 0 };
  let fixes = new Map();
  const box = () => $('sheet-marks'), el = (k) => box().querySelector(`[data-k="${k}"]`), rows = (f = state.scoreName) => (state.store.memos[f] || []), keyOf = (m) => m.id || `${m.time}|${m.text}`;

  // ── 상태: 기다림 → 고침(에이전트) → 끝(사람). "아직 이상해요"면 다시 기다림
  const fixOf = (m) => fixes.get(m.id), kind = (m) => { if (m.good) return 'good'; const f = fixOf(m); if (f && f.ms > (m.again || 0)) return m.ok && m.ok >= f.ms ? 'done' : 'fixed'; return m.ok && m.ok > (m.again || 0) ? 'done' : 'wait'; };
  const D = () => (state.parsed ? state.parsed.durationSec : 1), range = (m) => (m.mark ? [m.mark.a, m.mark.b] : m.span ? [m.span.a, m.span.b] : [Math.max(0, m.time - 4), m.time + 1]); // 글만 있는 메모는 듣고 나서 적으므로 조금 앞부터 본다
  const spanOf = (m) => { const [a, b] = range(m); return mm(a) === mm(b) ? mm(a) : `${mm(a)}~${mm(b)}`; };
  const why = (m) => (m.good ? m.like : m.mark ? m.mark.why : m.why) || [], says = (m) => why(m).map((i) => (m.good ? GOOD : BAD)[i]).filter(Boolean), note = (m) => (m.note !== undefined ? m.note : m.mark ? '' : m.text || '');
  const nick = (i) => (CAT[i] ? CAT[i].short || CAT[i].name : i), ga = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? tr('이', '') : tr('가', '')), sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  const mixWhy = (m) => m.blend.why.map((i) => (m.good ? MIX_GOOD[i] : ASK[i] && m.blend.who ? `${ga(nick(m.blend.who))} ${ASK[i]}` : MIX[i])).filter(Boolean).join(', '), mixSay = (m, name = (L) => L.map(nick).join(' + ')) => (m.blend ? `${name(m.blend.insts)}: ${mixWhy(m)}` : '');
  const words = (m) => [m.good ? tr('좋은 대목', 'A passage I like') : '', says(m).join(', '), m.blend ? `${tr(`함께 들은 악기 ${mixSay(m, (L) => L.map((i) => (CAT[i] || {}).name || i).join(' + '))}`, `Heard together: ${mixSay(m, (L) => L.map((i) => (CAT[i] || {}).name || i).join(' + '))}`)}` : '', m.inst && CAT[m.inst] ? `${tr(`악기: ${CAT[m.inst].name}`, `Instrument: ${CAT[m.inst].name}`)}` : '', m.rec ? tr('실제 연주를 듣던 중', 'While listening to a recording') : '', note(m)].filter(Boolean).join(' · ') || `${tr(`이상한 곳 (${spanOf(m)})`, `Something is off (${spanOf(m)})`)}`; // 에이전트와 찾기가 읽는 글
  const find = (id, f) => rows(f).find((m) => keyOf(m) === id);

  // ── 레이어와 묶음
  const over = (p, q) => (Math.min(p[1], q[1]) - Math.max(p[0], q[0])) / Math.max(0.1, Math.min(p[1] - p[0], q[1] - q[0])) > 0.5, said = (m) => Boolean(note(m) || why(m).length || m.inst || m.blend || m.good || m.by), fixMs = (m) => (fixOf(m) || { ms: 0 }).ms;
  function fold(l) { // 글도 까닭도 없는 시간 표시는, 절반 넘게 겹치는 앞의 표시에 붙인다. 할 말이 적힌 것끼리는 붙이지 않는다
    const U = [], T = window.Layers.made; for (const m of [...l.ms].sort((a, b) => said(b) - said(a) || T(a) - T(b))) { const k = kind(m), u = m.span && !said(m) && U.find((x) => x.lead.span && x.k === k && x.lead.rec === m.rec && over(range(x.lead), range(m))); if (u) u.ms.push(m); else U.push({ id: keyOf(m), lead: m, ms: [m], k, lay: l }); }
    for (const u of U) { const R = u.ms.map(range); u.a = Math.min(...R.map((x) => x[0])); u.b = Math.max(...R.map((x) => x[1])); u.ms.sort((a, b) => range(a)[0] - range(b)[0]); } return U.sort((a, b) => a.a - b.a);
  }
  const kept = { rows: null, fixes: null, L: [], U: [] };
  function plan() { // 지금 곡의 레이어(L, 새것부터)와 묶음(U). 흐르는 악보가 장면마다 부르므로 메모나 고침이 바뀔 때만 다시 셈한다
    const l = rows(); if (kept.rows === l && kept.fixes === fixes) return kept; const was = kept.L.find((x) => x.key === S.lay); kept.rows = l; kept.fixes = fixes; kept.L = window.Layers.split(l, fixMs); kept.U = kept.L.flatMap(fold);
    if (S.lay !== 'all' && !kept.L.some((x) => x.key === S.lay)) { const ids = was ? was.ms.map(keyOf) : [], to = kept.L.find((x) => x.ms.some((m) => ids.includes(keyOf(m)))) || kept.L[0]; S.lay = to ? to.key : ''; } return kept; // 보던 레이어의 첫 표시를 지웠으면 남은 것을 따라간다
  }
  const unitOf = (id) => plan().U.find((u) => u.ms.some((m) => keyOf(m) === id)) || null, cur = () => (S.sel ? unitOf(S.sel) : null), here = () => { const { U } = plan(); return S.lay === 'all' ? U : U.filter((u) => u.lay.key === S.lay); }, seen = () => here().filter((u) => u.k === S.f);
  const best = () => ['fixed', 'wait', 'good', 'done'].find((k) => here().some((u) => u.k === k)) || 'wait', count = (U) => U.reduce((n, u) => n + u.ms.length, 0), spanU = (u) => (mm(u.a) === mm(u.b) ? mm(u.a) : `${mm(u.a)}~${mm(u.b)}`), asMark = (u) => (u.lead.mark ? u.lead : { ...u.lead, span: { a: u.a, b: u.b } });
  const hm = (t) => new Date(t).toLocaleTimeString(tr.loc, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function when(t) { if (!t) return tr('예전', 'Earlier'); const d = new Date(t), n = new Date(), day = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return day <= 0 ? hm(t) : day === 1 ? `${tr(`어제 ${hm(t)}`, `Yesterday ${hm(t)}`)}` : `${tr(`${d.getMonth() + 1}월 ${d.getDate()}일 ${hm(t)}`, `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${hm(t)}`)}`; }
  function near(a, b) { // 지금 적으면 이어질 레이어에서, 거의 같은 자리의 기다리는 표시
    const l = plan().L[0], rec = state.rec && state.rec.id !== 'mine' ? state.rec.id : undefined; if (!l || Date.now() - l.last > window.Layers.REST || rows().some((m) => fixMs(m) > l.last)) return null; return l.ms.find((m) => m.span && kind(m) === 'wait' && m.rec === rec && over(range(m), [a, b])) || null;
  }
  function patch(id, p, f = state.scoreName) { const ids = [].concat(id); // 바뀐 칸만 덮는다. 서버의 최신본에 다시 써도 결과가 같다
    const put = (m) => { const x = { ...m, ...p }; if (p.why && m.mark) { x.mark = { ...m.mark, why: p.why }; delete x.why; } if (x.note === undefined && !m.mark && !m.span) x.note = m.text || ''; for (const k of Object.keys(x)) if (x[k] === undefined) delete x[k]; if (['note', 'why', 'like', 'inst', 'good', 'blend'].some((k) => k in p)) x.text = words(x); return x; };
    return mutateStore('memos', f, (l) => l.map((m) => (ids.includes(keyOf(m)) ? put(m) : m)));
  }
  function names(a, b, m) { // 그 대목에서 울리는 악기: 음이 많은 차례
    const c = new Map(), N = state.parsed.notes; for (let i = at(N, a - state.maxLen); i < N.length && N[i].start < b; i++) { const x = N[i]; if (x.end > a && (!m || (x.note >= m.lo - 0.8 && x.note <= m.hi + 0.8))) c.set(x.inst, (c.get(x.inst) || 0) + 1); }
    return [...c.entries()].sort((x, y) => y[1] - x[1]);
  }
  function add(p) {
    const r1 = (x) => Math.round(x * 10) / 10, [a, b] = p.mark ? [p.mark.a, p.mark.b] : [p.span.a, p.span.b], item = { id: newId(), time: r1(a), insts: names(a, b, p.mark).slice(0, 4).map(([i]) => CAT[i].name).join(' + ') || tr('쉬는 순간', 'A moment of rest'), note: '', ...p };
    if (state.rec && state.rec.id !== 'mine') item.rec = state.rec.id; item.text = words(item); mutateStore('memos', state.scoreName, (l) => withItem(l, item, true)); renderNotes(); drawMap(); badge(); return item;
  }
  function drop(id) { const L = [].concat(id).map((x) => find(x)).filter(Boolean); if (L.length) mutateStore('memos', state.scoreName, (l) => L.reduce((x, m) => withoutItem(x, m), l)); renderNotes(); drawMap(); badge(); }

  // ── 고친 기록
  async function learn() {
    let j = null; try { const r = await fetch('/fixes.json', { cache: 'no-store', headers: { 'x-fresh': '1' } }); if (r.ok) j = await r.json(); } catch (_) { /* 연결이 없으면 마지막 것 */ }
    try { if (j) localStorage.setItem('orchestra-fixes', JSON.stringify(j)); else j = JSON.parse(localStorage.getItem('orchestra-fixes')); } catch (_) { /* 자리가 없다 */ }
    const M = new Map(); for (const x of (j && j.fixes) || []) { const ms = Date.parse(x.at); if (x.id && ms && !(M.get(x.id) && M.get(x.id).ms > ms)) M.set(x.id, { ...x, ms }); } fixes = M;
    badge(); drawMap(); if (state.scoreName) renderNotes(); if (S.on) list();
  }
  function tell() { // 앱을 열었을 때, 아직 알리지 않은 고친 곳
    if (window.Start && window.Start.on) { window.Start.after(tell); return; } // 시작 화면을 나온 뒤에
    let seen = []; try { seen = JSON.parse(localStorage.getItem('orchestra-fix-seen')) || []; } catch (_) { /* 처음 */ }
    const L = []; for (const [f, l] of Object.entries(state.store.memos)) if (!f.startsWith('#')) for (const m of l) if (kind(m) === 'fixed') L.push([f, `${m.id}|${fixOf(m).at}`]);
    const fresh = L.filter(([, k]) => !seen.includes(k)); if (!fresh.length) return; const T = [...new Set(fresh.map(([f]) => { const p = pieceOf(f); return p ? p.short || p.title : ''; }).filter(Boolean))];
    toast(`${tr(`표시하신 곳을 고쳤습니다: ${T.join(', ')}. 그 곡의 메모에서 들어 보세요.`, `The places you marked are fixed: ${T.join(', ')}. Listen from the memos of that piece.`)}`, 7000); try { localStorage.setItem('orchestra-fix-seen', JSON.stringify(L.map(([, k]) => k))); } catch (_) { /* 다음에 또 알린다 */ }
  }
  function badge() { const e = $('memo-n'); if (!e || !state.scoreName) return; const n = rows().filter((m) => kind(m) === 'fixed').length; e.hidden = !n; e.textContent = n; $('b-memo').setAttribute('aria-label', n ? `${tr(`메모, 고친 곳 ${n}개`, `Memos, ${tr.n(n, 'fix', 'fixes')}`)}` : tr('메모', 'Memos')); }

  // ── 듣다가 한 번 누르기: 방금 지나간 5초
  function quick() {
    if (!state.parsed) return; const t = state.t, a = Math.max(0, t - 5), span = { a: Math.round(a * 10) / 10, b: Math.round(Math.max(t, a + 1) * 10) / 10 }, old = near(span.a, span.b), m = old || add({ span }); S.popSpan = span; // 거의 같은 자리를 또 누르면 새로 만들지 않고 앞의 것을 알린다
    for (const i of ['b-mark', 'f-mark']) { const b = $(i); if (b) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); } } popup(m.id, Boolean(old));
  }
  function popup(id, old) {
    const m = find(id), p = $('mark-pop'); if (!m) { p.hidden = true; return; } $('toast').hidden = true; S.pop = id; const [a, b] = range(m); p.hidden = false; p.dataset.full = anyFull() ? '1' : '0';
    p.innerHTML = `<div><b class="num">${tr(`${spanOf(m)} 표시했습니다</b>`, `Marked ${spanOf(m)}</b>`)}<p>${tr(`방금 지나간 ${Math.max(1, Math.round(b - a))}초입니다.${state.playing ? tr(' 음악은 계속 나옵니다.', ' The music keeps playing.') : ''}`, `The last ${tr.n(Math.max(1, Math.round(b - a)), 'second')}.${state.playing ? tr(' 음악은 계속 나옵니다.', ' The music keeps playing.') : ''}`)}</p></div><div class="r"><button class="mch" type="button" data-m="bad" aria-pressed="${!m.good}">${tr('이상해요', 'Sounds off')}</button><button class="mch g" type="button" data-m="good" aria-pressed="${Boolean(m.good)}">${tr('좋아요', 'I like it')}</button></div><div class="r"><button class="mch o" type="button" data-m="more">${tr('자세히', 'Details')}</button><button class="mch t" type="button" data-m="undo">${tr('취소', 'Cancel')}</button></div>`;
    if (old) p.innerHTML = `<div><b class="num">${tr(`${spanU(unitOf(id))} 이미 표시한 곳입니다</b>`, `${spanU(unitOf(id))} is already marked</b>`)}<p>${tr(`거의 같은 자리라 새로 만들지 않았습니다.${state.playing ? tr(' 음악은 계속 나옵니다.', ' The music keeps playing.') : ''}`, `It is almost the same spot, so no new mark was made.${state.playing ? tr(' 음악은 계속 나옵니다.', ' The music keeps playing.') : ''}`)}</p></div><div class="r"><button class="mch o" type="button" data-m="more">${tr('자세히', 'Details')}</button><button class="mch" type="button" data-m="apart">${tr('따로 표시', 'Mark separately')}</button></div>`;
    clearTimeout(S.popT); S.popT = setTimeout(() => { p.hidden = true; }, 8000);
  }

  // ── 소리: 전체는 평소 소리(audioEl)를 쓰고, 고른 악기들은 그 대목만 잘라 받아 함께 되풀이한다(ensemble.js. 악기 하나에 약 0.1MB)
  const E = window.Ensemble, playing = () => (S.live ? E.on : state.playing), now = () => (S.live ? Math.min(D(), E.now()) : state.t);
  E.from(async (url, a, b) => { // 저장해 둔 소리가 있으면 거기서, 없으면 서버에서 필요한 만큼만
    const loose = PKG.bytes(decodeURIComponent(url.split('/').pop()), a, b); if (loose) return loose; // 파일로 연 곡(openfile.js)
    const own = window.Offline && window.Offline.has(url), u = own && window.Offline.src ? window.Offline.src(url) : url, r = await fetch(u, { headers: { Range: `bytes=${a}-${b}`, ...(own ? {} : { 'x-fresh': '1' }) } });
    if (r.status !== 206) throw new Error(`${tr(`조각을 받지 못했습니다 (${r.status})`, `Could not load the clip (${r.status})`)}`); return new Uint8Array(await r.arrayBuffer());
  });
  const stem = () => state.scoreName.replace(/\.midi?$/i, ''), from = (i) => `/api/audio/${encodeURIComponent(i ? `solo-${stem()}--${i}.mp3` : `synth-${stem()}.mp3`)}`; // 자리 고르기나 다른 피아노로 듣던 중이어도 크게 듣기의 바탕은 이 파일이다
  function hush() { S.req++; S.busy.clear(); S.ears = []; S.whole = false; S.live = false; E.stop(); S.span = S.full; }
  function hear(ids) { // 들을 악기를 정한다. 아직 받지 않은 악기는 받는 대로 끼어든다. 그동안은 듣던 소리가 이어진다
    ids = ids.filter(canSolo); if (!ids.length) { if (S.ears.length) all(); return; } const me = S.req, file = state.scoreName, m = find(S.sel), [a, b] = S.loop || (m ? range(m) : [state.t, Math.min(D(), state.t + 4)]);
    S.seq = false; E.wake(); E.set(PKG.alias(state.scoreName) || stem(), a, b, from); S.ears = ids; S.whole = false; zoom(a, b); const need = ids.filter((i) => !E.has(i)); need.forEach((i) => S.busy.add(i)); E.want(ids, false); start(a, b); list();
    need.forEach((i) => E.load(i).then(() => true, () => false).then((ok) => { if (me !== S.req || !S.on || state.scoreName !== file) return; S.busy.delete(i); if (!ok) { S.ears = S.ears.filter((x) => x !== i); toast(`${tr(`${nick(i)} 소리를 받지 못했습니다. 연결을 확인하고 다시 눌러 주세요.`, `Could not load the sound of ${nick(i)}. Check your connection and try again.`)}`, 5000); if (!S.ears.length) { all(); return; } } E.want(S.ears, S.whole); start(a, b); list(); }));
  }
  function zoom(a, b) { // 고르는 동안은 그 대목의 음만 크게 본다
    let lo = 127, hi = 0; const N = state.parsed.notes; for (let i = at(N, a - state.maxLen); i < N.length && N[i].start < b; i++) if (N[i].end > a) { lo = Math.min(lo, N[i].note); hi = Math.max(hi, N[i].note); } if (hi) { const c = (lo + hi) / 2, h = Math.max(12, (hi - lo) / 2 + 2); S.span = [c - h, c + h]; }
  }
  function start(a, b) { if (S.live || !S.ears.some((i) => E.has(i))) return; const t = state.t; audioEl.pause(); S.live = true; E.play(t > a && t < b ? t - a : 0); face(); }
  function all() { const t = now(), go = playing(); hush(); seek(t); if (go && audioEl.paused) togglePlay(); list(); face(); }
  function toggle() { if (S.live) { if (E.on) E.pause(); else E.play(); return; } if (!state.playing && S.loop && (state.t < S.loop[0] - 0.05 || state.t >= S.loop[1] - 0.05)) seek(S.loop[0]); togglePlay(); }

  // ── 그림
  const win = (W) => Math.max(clamp(W / 90, 4.2, 9), S.fit), X = (s, t, W) => W * 0.25 + (s - t) * W / win(W), T = (x, t, W) => t + (x - W * 0.25) * win(W) / W, Y = (p, H) => H - 14 - (p - S.span[0]) * (H - 48) / (S.span[1] - S.span[0]), P = (y, H) => S.span[0] + (H - 14 - y) * (S.span[1] - S.span[0]) / (H - 48);
  function shape(g, m, x, y, H, w) { // 동그라미 또는 시간 띠
    const c = COL[kind(m)], [a, b] = range(m); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath();
    if (m.mark && m.mark.P) { m.mark.P.forEach(([s, p], i) => (i ? g.lineTo(x(s), y(p)) : g.moveTo(x(s), y(p)))); g.stroke(); return; }
    const p = x(a), q = x(b); g.globalAlpha = 0.12; g.fillStyle = c; g.fillRect(p, 0, q - p, H); g.globalAlpha = 1; g.moveTo(p, 0); g.lineTo(p, H); g.moveTo(q, 0); g.lineTo(q, H); g.stroke();
  }
  function notes(g, a, b, t, x, y, r, only) { const N = state.parsed.notes; for (let i = at(N, a - state.maxLen); i < N.length && N[i].start < b; i++) { const n = N[i]; if (n.end < a) continue; const p = x(n.start), w = Math.max(r * 2, x(n.end) - p - 1.5), lit = n.start <= t && n.end > t; g.globalAlpha = only && !only.includes(n.inst) ? 0.1 : lit ? 1 : 0.55; g.fillStyle = CAT[n.inst].tone; g.beginPath(); g.roundRect(p, y(n.note) - r, w, r * 2, r); g.fill(); } g.globalAlpha = 1; }
  function draw(t) {
    const cv = el('ink'); if (!cv || !cv.clientWidth || !state.parsed) return; const [g, W, H] = fit(cv), x = (s) => X(s, t, W), y = (p) => Y(p, H), t0 = T(0, t, W), t1 = T(W, t, W); notes(g, t0, t1, t, x, y, H < 240 ? 2.5 : 3.3, S.ears.length && !S.whole ? S.ears : null);
    const on = cur(); for (const u of on ? [on] : seen()) if (u.b > t0 && u.a < t1 && (on || u.lead.mark)) shape(g, asMark(u), x, y, H, on ? 3 : 1.8); // 목록에 보이는 것만 그린다. 하나를 고르면 그것만. 시간 띠는 고르기 전에는 위쪽 줄에만 있다
    if (S.line) { g.strokeStyle = PEN; g.lineWidth = 3.5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); S.line.forEach(([s, p], i) => (i ? g.lineTo(x(s), y(p)) : g.moveTo(x(s), y(p)))); g.stroke(); } g.fillStyle = '#e8b86d'; g.fillRect(W * 0.25 - 0.75, 0, 1.5, H); if (S.ears.length) chord(g, t, W * 0.25, y); el('time').textContent = mm(t); if (S.head) S.head.style.transform = `translateX(${t * PX}px)`; if (playing()) look(); bar(t);
  }
  function chord(g, t, x, y) { // 고른 악기들이 지금 함께 내는 음: 음이름과 그 음을 내는 악기의 색
    const M = new Map(), N = state.parsed.notes; for (let i = at(N, t - state.maxLen); i < N.length && N[i].start <= t; i++) { const n = N[i]; if (n.end > t && S.ears.includes(n.inst)) { const c = M.get(n.note) || M.set(n.note, new Set()).get(n.note); c.add(CAT[n.inst].tone); } }
    const L = [...M.entries()].sort((a, b) => b[0] - a[0]); if (!L.length) return; g.save(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y(L[0][0])); g.lineTo(x, y(L[L.length - 1][0])); g.stroke(); g.font = '700 13px -apple-system,"Apple SD Gothic Neo",sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; let last = -99;
    for (const [p, c] of L) { const v = y(p), C = [...c]; C.forEach((k, j) => { g.fillStyle = k; g.beginPath(); g.arc(x, v, 4.5, j / C.length * 6.2832, (j + 1) / C.length * 6.2832); g.lineTo(x, v); g.fill(); }); if (v - last < 13) continue; last = v; const w = SOL[p % 12]; g.lineWidth = 4; g.strokeStyle = 'rgba(11,13,19,.9)'; g.strokeText(w, x - 9, v); g.fillStyle = '#fff'; g.fillText(w, x - 9, v); } g.restore();
  }
  const strip = { key: '', c: null };
  function bar(t) { // 곡 지도: 음이 많은 곳이 진하다. 점은 표시한 곳
    const cv = el('bar'), [g, W, H] = fit(cv), top = 9, key = `${state.scoreName}|${W}|${H}`, n = Math.max(1, Math.floor(W / 3)); if (strip.key !== key) { strip.key = key; const M = {}; for (const x of state.parsed.notes) { const r = CAT[x.inst].row, L = M[r] = M[r] || new Float32Array(n); for (let k = Math.floor(x.start / D() * n), e = Math.min(n - 1, Math.floor(x.end / D() * n)); k <= e; k++) if (L[k] < x.vel) L[k] = x.vel; } strip.c = [4, 3, 2, 1, 0].filter((r) => M[r]).map((r) => [r, M[r]]); }
    const h = (H - top) / strip.c.length; strip.c.forEach(([r, L], j) => { g.fillStyle = ROW_TONE[r]; L.forEach((v, i) => { if (!v) return; g.globalAlpha = (i * 3 < t / D() * W ? 1 : 0.4) * (0.4 + 0.6 * v); g.fillRect(i * 3, top + j * h + 1, 2.2, Math.max(1.5, h - 2)); }); }); g.globalAlpha = 1;
    dots(g, W, D(), 4.5, 3.4, seen()); g.fillStyle = '#fff'; g.fillRect(clamp(t / D() * W - 1, 0, W - 2), top - 1, 2, H - top + 1); cv.setAttribute('aria-valuemax', Math.round(D())); cv.setAttribute('aria-valuenow', Math.round(t)); cv.setAttribute('aria-valuetext', mm(t));
  }
  function dots(g, W, dur, y = 2.6, r = 2.4, only) { // 연주 화면의 곡 지도에도 찍는다(app.js drawMap). 그때는 이번 레이어를 진하게, 지난 것은 옅게
    const { L, U } = plan(); for (const u of only || [...U].reverse()) { if (!only && u.k === 'done') continue; g.globalAlpha = only || u.lay === L[0] ? 1 : 0.4; g.fillStyle = COL[u.k]; g.beginPath(); g.arc(clamp((u.a + u.b) / 2 / dur * W, r, W - r), y, r, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  function bands(g, x, H, t0, t1) { // 흐르는 악보(app.js drawStream): 이번 레이어만 띠로, 지난 것은 위의 옅은 선으로
    const { L, U } = plan(); for (const u of U) { if (u.k === 'done' || u.b < t0 || u.a > t1) continue; const p = x(u.a), q = x(u.b), now = u.lay === L[0]; g.fillStyle = COL[u.k]; if (now) { g.globalAlpha = 0.1; g.fillRect(p, 0, q - p, H); } g.globalAlpha = now ? 0.75 : 0.3; g.fillRect(p, now ? 0 : 3, q - p, 2); } g.globalAlpha = 1;
  }
  function thumbs() { S.bare = !state.parsed; if (S.bare) return; /* 악보가 아직 오지 않았다. 오면 frame 이 다시 그린다 */ el('list').querySelectorAll('canvas').forEach((cv) => { const u = unitOf(cv.closest('.mkc').dataset.id); if (!u || !cv.clientWidth) return; const m = u.lead, [g, W, H] = fit(cv), { a, b } = u, p = Math.max(0.6, (b - a) * 0.18), x = (s) => (s - a + p) * W / (b - a + p * 2), y = (n) => H - 4 - (n - S.full[0]) * (H - 8) / (S.full[1] - S.full[0]); notes(g, a - p, b + p, -1, x, y, 1.4, m.blend ? m.blend.insts : m.inst ? [m.inst] : null); shape(g, asMark(u), x, y, H, 2); }); }
  function frame() {
    if (!S.on) return; requestAnimationFrame(frame); if (state.scoreName !== S.file) { fresh(); return; } if (!state.parsed) return; if (S.bare) thumbs();
    if (!S.live && S.loop && state.playing && state.wantSeek === null && (state.t >= S.loop[1] || state.t < S.loop[0] - 1.5)) { if (!S.seq || state.t < S.loop[1]) seek(S.loop[0]); else if (!step(1, true)) { audioEl.pause(); unpick(); tip(tr('표시한 곳을 모두 들었습니다', 'You have heard all the marks')); } }
    const t = now(), k = `${t.toFixed(3)}|${playing()}`; if (k !== S.key) { if (S.key.split('|')[1] !== String(playing())) face(); S.key = k; S.dirty = true; } if (S.dirty) { S.dirty = false; draw(t); }
  }

  // ── 표시 줄: 시간 띠를 한 칸씩 놓는다. 겹쳐도 줄이 갈려 따로 누를 수 있다. 지난 레이어는 옅은 선
  const PX = 17; // 1초의 너비
  function strip2() {
    const e = el('strip'), U = seen(), on = cur(), L = []; e.hidden = !rows().length; S.head = null; if (e.hidden) { e.innerHTML = ''; return; }
    const B = U.map((u) => { const x = u.a * PX, w = Math.max(42, (u.b - u.a) * PX); let i = L.findIndex((r) => r <= x - 3); if (i < 0) i = L.push(0) - 1; L[i] = x + w; return { u, x, w, i }; }), past = S.lay === 'all' ? [] : plan().L.filter((l) => l.key !== S.lay).slice(0, 3), h = Math.max(1, L.length) * 30 + 4, H = h + past.length * 5 + 20, dt = D() > 600 ? 10 : 5;
    e.innerHTML = `<div style="width:${Math.ceil(D() * PX)}px;height:${H}px">${B.map(({ u, x, w, i }) => `<button type="button" data-m="bar" data-id="${esc(u.id)}" class="${on ? (on.id === u.id ? 'on' : 'dim') : ''}" style="--k:${COL[u.k]};left:${x.toFixed(1)}px;width:${w.toFixed(1)}px;top:${i * 30 + 4}px" aria-label="${spanU(u)}${u.ms.length > 1 ? `${tr(`, ${u.ms.length}개`, `, ${u.ms.length}`)}` : ''}">${w > 76 ? `${mm(u.a)}~${mm(u.b)}` : mm(u.a)}${u.ms.length > 1 ? ` ·${u.ms.length}` : ''}</button>`).join('')}${past.map((l, j) => l.ms.map((m) => { const [a, b] = range(m); return `<s style="left:${(a * PX).toFixed(1)}px;width:${Math.max(4, (b - a) * PX).toFixed(1)}px;top:${h + j * 5}px"></s>`; }).join('')).join('')}${Array.from({ length: Math.floor(D() / dt) }, (_, i) => `<em class="num" style="left:${(i + 1) * dt * PX}px">${mm((i + 1) * dt)}</em>`).join('')}<i></i></div>`;
    e.style.height = `${Math.min(H, 130)}px`; e.classList.toggle('tall', H > 130); S.head = e.querySelector('i'); S.head.style.transform = `translateX(${now() * PX}px)`;
  }
  function look(jump) { // 고른 표시, 없으면 듣는 자리가 보이게 줄을 옮긴다. 손으로 밀거나 다른 레이어를 보느라 듣는 자리를 벗어났으면 따라가지 않는다
    const e = el('strip'); if (!e || e.hidden) return; const V = e.clientWidth, on = cur(), t = now(), x = t * PX; if (!jump) { if (!on && S.follow && (x < e.scrollLeft || x > e.scrollLeft + V)) e.scrollLeft = x - V * 0.12; return; }
    if (on) { e.scrollLeft = (on.a + on.b) / 2 * PX - V / 2; const b = e.querySelector('.on'); if (b) e.scrollTop = b.offsetTop - 20; return; } const F = seen(), u = F.find((q) => q.b > t - 0.5 && q.a < t + V / PX * 0.7) || F[0]; e.scrollLeft = (u ? Math.min(u.a * PX, u.b > t && u.a < t + V / PX * 0.7 ? x : 1e9) : x) - V * 0.12;
  }
  function tabs() { // 레이어 단추. 하나뿐이면 보이지 않는다
    const e = el('lay'), { L } = plan(); e.hidden = L.length < 2; if (e.hidden) { e.innerHTML = ''; return; } const y = e.scrollLeft, has = (l, k) => l.ms.some((m) => kind(m) === k), dot = (k, t) => `<u style="background:${COL[k]}" role="img" aria-label="${tr(`${t} 있음`, `Has ${t}`)}"></u>`, b = (k, t, n, d = '') => `<button type="button" data-m="lay" data-v="${k}" aria-pressed="${S.lay === k}">${t} <b class="num">${tr(`${n}개</b>${d}`, `${n}</b>${d}`)}</button>`;
    e.innerHTML = L.map((l, i) => b(l.key, i ? when(l.at) : tr('이번', 'Latest'), l.ms.length, i ? `${has(l, 'wait') ? dot('wait', tr('기다림', 'Waiting')) : ''}${has(l, 'fixed') ? dot('fixed', tr('고침', 'Fixed')) : ''}` : '')).join('') + b('all', tr('모두', 'All'), rows().length); e.scrollLeft = y;
    const on = e.querySelector('[aria-pressed=true]:not(:last-child)'); if (on) { const p = e.getBoundingClientRect(), q = on.getBoundingClientRect(), end = e.lastElementChild.getBoundingClientRect().left - 8; if (q.right > end) e.scrollLeft += q.right - end; else if (q.left < p.left) e.scrollLeft -= p.left - q.left; } // 고른 단추가 '모두' 뒤에 가리지 않게
  }
  function nav() { // 표시만 듣기, 고른 뒤에는 앞뒤 표시로
    const e = el('nav'), F = seen(), on = cur(), ar = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; e.hidden = !F.length || S.ears.length > 0; if (e.hidden) { e.innerHTML = ''; return; }
    e.innerHTML = !on ? `<button type="button" data-m="run">${tr(`표시만 듣기 ${F.length}곳`, `Play marks only (${F.length})`)}</button>` : F.length < 2 ? `<span class="one">${tr('이것만 되풀이', 'Repeating this one')}</span>` : `<button type="button" data-m="step" data-v="-1" aria-label="${tr('앞 표시', 'Previous mark')}">${ar('M15 5l-7 7 7 7')}</button><span class="num">${F.findIndex((u) => u.id === on.id) + 1} / ${F.length}</span><button type="button" data-m="step" data-v="1" aria-label="${tr('다음 표시', 'Next mark')}">${ar('M9 5l7 7-7 7')}</button><button class="sq" type="button" data-m="seq" aria-pressed="${S.seq}">${S.seq ? tr('이어서', 'Play on') : tr('되풀이', 'Repeat')}</button>`;
  }
  function step(d, run) { const F = seen(), on = cur(), i = F.findIndex((u) => on && u.id === on.id), n = run ? i + d : (i + d + F.length) % F.length; if (!F[n]) return false; pick(F[n].id, true, S.seq); return true; }

  // ── 목록
  function hint() { const e = el('tip'); if (!e) return; const I = placeOf(); e.textContent = S.busy.size ? `${tr(`${[...S.busy].map(nick).join(', ')} 소리를 받고 있습니다`, `Loading the sound of ${[...S.busy].map(nick).join(', ')}`)}` : S.whole ? tr('모두 함께 듣는 중', 'Hearing everyone together') : S.ears.length ? `${tr(`${brief(S.ears, I)}만 듣는 중`, `Hearing only ${brief(S.ears, I)}`)}` : S.finger ? tr('이상한 곳에 동그라미를 쳐 보세요', 'Circle the place that sounds off') : tr('펜으로 그리고, 손가락으로 밀어 옮깁니다', 'Draw with the pen, move with a finger'); }
  const famOf = (i) => { const f = CAT[i].family; return f.startsWith('협주') || f.includes('협주') ? '독주' : f.slice(0, 2); }, placeOf = (u = cur()) => (u ? names(u.a, u.b, u.lead.mark).map(([i]) => i).sort((p, q) => window.INSTRUMENT_ORDER.indexOf(p) - window.INSTRUMENT_ORDER.indexOf(q)) : []);
  const FAM = { 독주: ['Soloist', 'soloists'], 현악: ['Strings', 'strings'], 목관: ['Winds', 'woodwinds'], 금관: ['Brass', 'brass'], 타악: ['Perc.', 'percussion'], 건반: ['Keys', 'keyboards'], 성악: ['Voices', 'voices'], 밴드: ['Band', 'band instruments'] }, famSay = (f, i = 0) => tr(f, (FAM[f] || [f, f])[i]); // f 는 갈래를 가리는 열쇠
  const fams = (I) => { const M = new Map(); for (const i of I) M.set(famOf(i), [...(M.get(famOf(i)) || []), i]); return M; };
  const core = (L) => L.filter((i) => i !== 'harp'); // 하프는 현악 줄에 두되, 무리로 고를 때는 활로 켜는 악기만 고른다
  function brief(L, I) { const o = []; for (const [f, all] of fams([...new Set([...I, ...L])])) { const x = core(all).filter((i) => L.includes(i)); if (x.length > 2 && x.length === core(all).length) o.push(`${tr(`${f} 모두`, `All ${famSay(f, 1)}`)}`); else o.push(...x.map(nick)); if (all.includes('harp') && L.includes('harp')) o.push(nick('harp')); } return o.join(' + '); } // 셋이 넘는 무리를 모두 골랐으면 무리 이름으로 줄인다
  function tip(s) { const e = el('tip'); if (!e) return; e.textContent = s; clearTimeout(S.tipT); S.tipT = setTimeout(() => S.on && hint(), 4000); }
  function ears(m, I) { // 악기 고르기: 누른 악기들만 함께 들린다. 둘 넘게 고르면 어울림을 적는다
    const one = S.ears.length === 1 ? S.ears[0] : '', B = S.ears.length > 1 ? S.ears : m.blend ? m.blend.insts : null, mine = B && m.blend && sameSet(B, m.blend.insts) ? m.blend : { why: [] }, K = m.good ? MIX_GOOD : MIX, ask = m.good ? undefined : mine.why.find((i) => ASK[i]);
    const chip = (i) => `<button class="mch in${S.busy.has(i) ? ' busy' : ''}" type="button" data-m="inst" data-i="${i}" style="--c:${CAT[i].tone}" aria-pressed="${canSolo(i) ? S.ears.includes(i) : m.inst === i}">${nick(i)}${m.inst === i ? ' ✓' : ''}</button>`;
    return `<div class="ears"><h3>${tr('누른 악기만 들립니다. 여러 개를 함께 골라 보세요', 'Only the instruments you press will sound. Try choosing several')}</h3>${[...fams(I)].map(([f, L]) => `<div class="fam">${core(L).filter(canSolo).length > 1 ? `<button class="fb" type="button" data-m="fam" data-i="${f}" aria-pressed="${core(L).filter(canSolo).every((i) => S.ears.includes(i))}" aria-label="${tr(`${f} 모두`, `All ${famSay(f, 1)}`)}">${famSay(f)}</button>` : `<span class="fb">${famSay(f)}</span>`}<div class="q">${L.map(chip).join('')}</div></div>`).join('')}
      ${one ? `<div class="q"><button class="mch o" type="button" data-m="pin">${m.inst === one ? `${tr(`${nick(one)} 고른 것 취소`, `Undo ${nick(one)}`)}` : `${tr(`${nick(one)} 소리${m.good ? '가 좋아요' : '예요'}`, `${m.good ? 'I like the' : 'It’s the'} ${nick(one)}`)}`}</button></div>` : ''}</div>
      ${B ? `<div class="mixq"><h3><b>${esc(brief(B, I))}</b> ${m.good ? tr('어울림이 좋아요', 'They blend well') : tr('어울림이 어때요?', 'How do they blend?')}</h3><div class="q">${K.map((x, i) => `<button class="mch${m.good ? ' g' : ''}" type="button" data-m="mix" data-i="${i}" aria-pressed="${mine.why.includes(i)}">${x}</button>`).join('')}</div>${ask !== undefined ? `<h3>${tr(`어느 악기가 ${ASK[ask]}?`, `Which instrument ${ASK[ask]}?`)}</h3><div class="q">${B.map((i) => `<button class="mch in" type="button" data-m="who" data-i="${i}" style="--c:${CAT[i].tone}" aria-pressed="${mine.who === i}">${nick(i)}</button>`).join('')}</div>` : ''}${S.ears.length ? '' : `<div class="q"><button class="mch o" type="button" data-m="rehear">${tr('이 악기들 다시 듣기', 'Hear these instruments again')}</button></div>`}</div>` : ''}`;
  }
  function row(u) {
    const m = u.lead, id = u.id, n = u.ms.length, on = u === cur(), k = u.k, f = fixOf(m), W = says(m), R = m.good ? GOOD : BAD, line = [[m.inst && CAT[m.inst] ? CAT[m.inst].name : '', W.join(', ')].filter(Boolean).join(' · '), mixSay(m, (L) => brief(L, placeOf(u))), note(m)].filter(Boolean).join('\n'), I = on ? placeOf(u) : [], ear = I.some(canSolo);
    return `<article class="mkc${on ? ' on' : ''}" data-id="${esc(id)}"><button class="top" type="button" data-m="sel" aria-expanded="${on}"><canvas aria-hidden="true"></canvas><span><b class="num">${spanU(u)}</b><span class="mst ${k}">${SAY[k]}${k === 'wait' && m.again ? tr(' · 다시', ' · again') : ''}</span> <span class="mk-at">${n > 1 ? `${tr(`${n}개`, `${n} times`)}` : window.Layers.made(m) ? hm(window.Layers.made(m)) : ''}</span><span class="w">${esc(line) || (n > 1 ? tr('글 없이 여러 번 누른 표시를 묶었습니다', 'Marks pressed several times without a memo are grouped') : tr('눌러서 어디가 이상한지 적어 주세요', 'Press to write down what sounds off'))}</span></span></button>
      ${f && (k === 'fixed' || on) ? `<div class="fx"><b>${esc(f.by || tr('에이전트', 'Agent'))} · ${new Date(f.ms).toLocaleDateString(tr.loc, { month: 'long', day: 'numeric' })}</b>${esc(f.text)}</div>` : ''}${k === 'fixed' ? `<div class="q"><button class="mch o" type="button" data-m="ok">${tr('이제 좋아요', 'Good now')}</button><button class="mch" type="button" data-m="again">${tr('아직 이상해요', 'Still off')}</button></div>` : ''}
      ${on && n > 1 ? `<div class="q"><button class="mch" type="button" data-m="open" aria-expanded="${S.open.has(id)}">${S.open.has(id) ? tr('다시 묶기', 'Group again') : `${tr(`${n}개를 하나씩 보기`, `Show ${n} one by one`)}`}</button></div>${S.open.has(id) ? `<div class="mk-sub">${u.ms.map((x) => `<div><button type="button" data-m="one" data-v="${esc(keyOf(x))}"><b class="num">${spanOf(x)}</b><span class="mk-at">${window.Layers.made(x) ? `${tr(`${hm(window.Layers.made(x))}에 적음`, `Written ${hm(window.Layers.made(x))}`)}` : ''}</span></button><button class="mch t" type="button" data-m="one-del" data-v="${esc(keyOf(x))}">${tr('지우기', 'Delete')}</button></div>`).join('')}</div>` : ''}` : ''}
      ${on && k !== 'done' ? `${ear && I.length > 1 ? ears(m, I) : ''}<div class="q">${R.map((x, i) => `<button class="mch${m.good ? ' g' : ''}" type="button" data-m="why" data-i="${i}" aria-pressed="${why(m).includes(i)}">${x}</button>`).join('')}</div><textarea id="mk-${esc(id)}" rows="2" aria-label="${tr('메모', 'Memo')}" placeholder="${m.good ? tr('무엇이 좋았나요?', 'What did you like?') : tr('무엇이 이상했나요?', 'What sounded off?')}">${esc(note(m))}</textarea>
      ${!ear && I.length > 1 ? `<div><h3>${m.good ? tr('어느 악기가 좋아요?', 'Which instrument do you like?') : tr('어느 악기예요?', 'Which instrument is it?')}</h3><div class="q">${I.map((i) => `<button class="mch in" type="button" data-m="inst" data-i="${i}" style="--c:${CAT[i].tone}" aria-pressed="${m.inst === i}">${nick(i)}</button>`).join('')}</div></div>` : ''}` : ''}
      ${on ? `<div class="q"><button class="mch t" type="button" data-m="del">${n > 1 ? `${tr(`${n}개 모두 지우기`, `Delete all ${n}`)}` : tr('지우기', 'Delete')}</button>${k === 'wait' ? `<button class="mch t" type="button" data-m="ok">${tr('고치지 않고 끝내기', 'Close without fixing')}</button>` : k === 'done' ? `<button class="mch t" type="button" data-m="again">${tr('다시 이상해요', 'Off again')}</button>` : ''}</div>` : ''}</article>`;
  }
  function list() {
    if (!S.on) return; plan(); if (S.sel && !cur()) { S.sel = ''; S.loop = null; S.fit = 0; S.seq = false; } const c = (k) => count(here().filter((u) => u.k === k)), F = seen(), box2 = el('list'), y = box2.scrollTop, ae = document.activeElement, tx = ae && box2.contains(ae) && ae.tagName === 'TEXTAREA' ? [ae.id, ae.value, ae.selectionStart, ae.selectionEnd] : null;
    box().firstElementChild.dataset.sel = S.sel ? '1' : ''; el('flt').innerHTML = Object.keys(SAY).map((k) => `<button type="button" data-m="flt" data-f="${k}" aria-pressed="${S.f === k}">${SAY[k]} ${c(k)}</button>`).join(''); el('opt').innerHTML = S.ears.length ? `<div class="seg two" role="group" aria-label="${tr('듣는 소리', 'What you hear')}"><button type="button" data-m="only" aria-pressed="${!S.whole}">${tr('고른 악기만', 'Chosen instruments')}</button><button type="button" data-m="whole2" aria-pressed="${S.whole}">${tr('모두 함께', 'Everyone')}</button></div><button class="mch t" type="button" data-m="all">${tr('그만 고르기', 'Stop choosing')}</button>` : `<button class="mch" type="button" data-m="finger" aria-pressed="${S.finger}">${tr('손가락으로 그리기', 'Draw with a finger')}</button><button class="mch" type="button" data-m="whole">${tr('이 순간 전체 표시', 'Mark this whole moment')}</button>`;
    el('opt').hidden = state.layout === 'phone' && Boolean(S.sel) && !S.ears.length; tabs(); strip2(); nav(); let day = ''; // 폰에서는 고른 동안 그리기 단추를 접어 카드 자리를 넓힌다
    box2.innerHTML = F.map((u) => { const h = S.lay === 'all' && plan().L.length > 1 && u.lay.key !== day ? `<div class="mk-day">${u.lay.at ? `${tr(`${when(u.lay.at)}에 적음`, `Written ${when(u.lay.at)}`)}` : tr('예전에 적음', 'Written earlier')}</div>` : ''; day = u.lay.key; return h + row(u); }).join('') || `<p class="none">${EMPTY[S.f]}</p>`; box2.scrollTop = y;
    if (tx && $(tx[0])) { const e = $(tx[0]); e.value = tx[1]; e.focus({ preventScroll: true }); e.setSelectionRange(tx[2], tx[3]); } hint(); thumbs(); S.dirty = true;
  }
  const aim = (a, b) => { S.loop = [Math.max(0, a - 0.6), Math.min(D() - 0.1, Math.max(b, a + 0.6) + 0.6)]; seek(S.loop[0]); };
  function pick(id, play, seq) { // 고른 표시만 남기고 그 대목을 되풀이한다. seq 면 한 번 듣고 다음 표시로
    if (!unitOf(id)) return; keepText(); const u = unitOf(id); hush(); S.sel = u.id; S.f = u.k; S.seq = Boolean(seq); S.fit = (u.b - u.a) * 1.5; if (S.lay !== 'all') S.lay = u.lay.key; aim(u.a, u.b); if (play && audioEl.paused) togglePlay();
    list(); look(true); const e = el('list').querySelector('.mkc.on'); if (e) el('list').scrollTop += e.getBoundingClientRect().top - el('list').getBoundingClientRect().top;
  }
  function unpick() { keepText(); hush(); S.sel = ''; S.loop = null; S.seq = false; S.fit = 0; list(); }
  function keepText() { // 쓰던 글을 저장한다. 글자마다 보내지 않고, 멈추거나 자리를 떠날 때
    clearTimeout(S.typeT); const e = S.on && el('list').querySelector('textarea'), c = e && e.closest('.mkc'), m = c && find(c.dataset.id); if (m && e.value.trim() !== note(m)) patch(c.dataset.id, { note: e.value.trim() });
  }
  const face = () => { const e = S.on && el('play'); if (!e) return; const p = playing(); e.innerHTML = `<svg viewBox="0 0 28 28"><path d="${p ? 'M8 6h4v16H8zM16 6h4v16h-4z' : 'M9 5.5v17l14-8.5z'}"/></svg>`; e.setAttribute('aria-label', p ? tr('멈춤', 'Pause') : tr('재생', 'Play')); };

  // ── 화면
  function fresh() { // 처음 열 때, 그리고 다음 곡으로 넘어갔을 때
    hush(); const p = pieceOf(state.scoreName); S.file = state.scoreName; S.sel = ''; S.loop = null; S.line = null; S.seq = false; S.fit = 0; S.open.clear(); strip.key = ''; let lo = 127, hi = 0; if (state.parsed) for (const n of state.parsed.notes) { if (n.note < lo) lo = n.note; if (n.note > hi) hi = n.note; } S.full = S.span = hi ? [lo - 1, Math.max(hi + 1, lo + 12)] : [36, 92];
    S.lay = (plan().L[0] || { key: '' }).key; S.f = best(); el('name').textContent = p ? `${p.title}${twinOf(p)}` : ''; list(); face(); look(true); // 이번 레이어부터 연다
  }
  const twinOf = (p) => { const v = p.files.length > 1 ? LIB.versionOf(state.scoreName) : null; return v && v.who ? ` (${v.who})` : ''; };
  function open(id) {
    if (!state.parsed) return; $('mark-pop').hidden = true; if (anyFull()) setFull(false); if (state.solo || soloWant) setSolo(null); if (S.finger === null) S.finger = !matchMedia('(pointer:coarse)').matches || state.layout === 'phone'; // 아이패드는 펜이 있으니 손가락은 밀기
    if (!S.on) {
      box().innerHTML = `<div class="mks"><div class="hd"><span class="t"><b>${tr('메모와 표시', 'Memos and marks')}</b><span data-k="name"></span></span><button class="link" type="button" data-m="review">${tr('전체 감상', 'Overall impression')}</button><button class="link" type="button" data-m="close">${tr('닫기', 'Close')}</button></div>
        <div class="main"><div class="mk-lay" data-k="lay" role="group" aria-label="${tr('적은 때', 'When it was written')}"></div><div class="mk-strip" data-k="strip"></div><div class="board"><canvas data-k="ink" aria-label="${tr('음표. 이상한 곳에 동그라미를 그립니다', 'Notes. Circle the place that sounds off')}"></canvas><div class="tip" data-k="tip" role="status"></div><div class="mk-nav" data-k="nav"></div></div>
        <div class="ctl"><button class="pl" type="button" data-k="play" data-m="play"></button><span class="num" data-k="time">0:00</span><canvas data-k="bar" role="slider" tabindex="0" aria-label="${tr('들을 자리', 'Position')}" aria-valuemin="0"></canvas></div>
        <div class="opt" data-k="opt"></div></div>
        <div class="side"><div class="seg flt" data-k="flt" role="group" aria-label="${tr('상태', 'Status')}"></div><div class="list scroll" data-k="list"></div></div></div>`;
      openSheet('sheet-marks'); S.on = true; el('strip').addEventListener('scroll', (e) => { const x = now() * PX - e.target.scrollLeft; S.follow = x >= 0 && x <= e.target.clientWidth; }, { passive: true }); const f = box().firstElementChild; f.tabIndex = -1; f.focus({ preventScroll: true }); hands(); S.ro = new ResizeObserver(() => { S.dirty = true; thumbs(); }); S.ro.observe(el('ink')); fresh(); requestAnimationFrame(frame);
    }
    if (id) pick(id, true);
  }
  function close() { if (!S.on) return; keepText(); const t = now(), live = S.live; hush(); S.on = false; S.loop = null; S.seq = false; S.fit = 0; S.head = null; if (S.ro) S.ro.disconnect(); if (live) seek(t); closeSheet('sheet-marks'); box().innerHTML = ''; renderNotes(); drawMap(); badge(); }
  function hands() { // 펜은 닿는 순간 멈추고 그린다. 손가락은 단추를 켰을 때 그리고, 아니면 악보를 옆으로 민다
    const k = el('ink'), b = el('bar'); let id = null, drag = null, penAt = -1e9; const pos = (e) => { const r = k.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, still = () => { if (S.ears.length) { const t = now(); hush(); seek(t); list(); } if (state.playing) audioEl.pause(); };
    k.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return; const pen = e.pointerType === 'pen'; if (pen) penAt = performance.now(); else if (performance.now() - penAt < 900 || id !== null) return; // 펜을 쓰는 동안 닿은 손바닥은 받지 않는다
      e.preventDefault(); id = e.pointerId; try { k.setPointerCapture(id); } catch (_) { /* 시험용 신호 */ } const [x, y] = pos(e), W = k.clientWidth, H = k.clientHeight; if (pen || S.finger) { still(); drag = null; S.t = state.t; S.line = [[T(x, S.t, W), P(y, H)]]; } else drag = { x, t: now(), go: playing(), moved: false }; S.dirty = true;
    });
    k.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return; if (e.pointerType === 'pen') penAt = performance.now(); if (e.pointerType === 'mouse' && !(e.buttons & 1)) { up(e); return; } const W = k.clientWidth, H = k.clientHeight;
      if (S.line) { const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of L.length ? L : [e]) { const [x, y] = pos(q); S.line.push([T(x, S.t, W), P(y, H)]); } S.dirty = true; return; }
      if (!drag) return; const [x] = pos(e); if (!drag.moved && Math.abs(x - drag.x) < 6) return; if (!drag.moved) { drag.moved = true; still(); S.loop = null; if (S.seq) { S.seq = false; nav(); } } state.t = clamp(drag.t - (x - drag.x) * win(W) / W, 0, D()); S.dirty = true;
    });
    const up = (e) => { if (e.pointerId !== id) return; id = null; const L = S.line, d = drag; S.line = null; drag = null; S.dirty = true; if (L) { ring(L); return; } if (d && d.moved) { seek(state.t); if (d.go) togglePlay(); } };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => k.addEventListener(n, up)); ['touchstart', 'touchmove'].forEach((n) => k.addEventListener(n, (e) => e.preventDefault(), { passive: false }));
    let hold = false; const to = (e) => { const r = b.getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width, 0, 1) * D(); if (S.sel || S.ears.length) unpick(); S.loop = null; seek(t); S.dirty = true; };
    b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && (e.button !== 0 || e.ctrlKey)) return; hold = true; try { b.setPointerCapture(e.pointerId); } catch (_) { /* 시험용 신호 */ } to(e); }); b.addEventListener('pointermove', (e) => { if (hold && e.pointerType === 'mouse' && !(e.buttons & 1)) hold = false; if (hold) to(e); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => b.addEventListener(n, () => { hold = false; }));
    b.addEventListener('keydown', (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); e.stopPropagation(); if (S.sel || S.ears.length) unpick(); seek(state.t + (e.key === 'ArrowRight' ? 2 : -2)); });
  }
  function ring(L) {
    const xs = L.map((p) => p[0]), ys = L.map((p) => p[1]), a = clamp(Math.min(...xs), 0, D()), b = clamp(Math.max(...xs), 0, D()), lo = Math.min(...ys), hi = Math.max(...ys); if (L.length < 5 || b - a < 0.12) { tip(tr('조금 더 크게 그려 주세요', 'Please draw a little larger')); return; }
    const step = Math.max(1, Math.ceil(L.length / 48)), r2 = (x) => Math.round(x * 100) / 100, r1 = (x) => Math.round(x * 10) / 10, N = names(a, b, { lo, hi }), m = add({ mark: { a: r2(a), b: r2(b), lo: r1(lo), hi: r1(hi), g: '', n: N.reduce((s, x) => s + x[1], 0), d: 0, why: [], P: L.filter((_, i) => i % step === 0 || i === L.length - 1).map(([x, y]) => [r2(x), r1(y)]) } }); fresh1(m.id, true);
  }
  function fresh1(id, play, old) { const n = plan().L.length; S.lay = plan().L[0].key; pick(id, play); if (old) tip(tr('이미 표시한 자리라 앞의 것을 열었습니다', 'This spot is already marked, so the earlier mark was opened')); else if (n > 1 && plan().L[0].ms.length === 1) tip(tr('새 레이어에 적었습니다', 'Written on a new layer')); } // 새로 적은 것은 늘 이번 레이어에서 연다
  function refresh() { // 저장이 끝났거나 다른 기기에서 적은 것이 들어왔다(app.js applyStore). 글을 쓰는 중이거나 막 누른 참이면 조금 뒤에 다시 그린다(한글 조합과 누름이 끊기지 않게)
    badge(); if (!S.on) return; const ae = document.activeElement, busy = (ae && ae.tagName === 'TEXTAREA' && box().contains(ae)) || performance.now() - S.downAt < 600; clearTimeout(S.waitT); if (busy) S.waitT = setTimeout(refresh, 800); else list();
  }

  // ── 해설 옆 메모 칸(넓은 화면)과 폰의 메모 칸에 더하는 것
  const tag = (m) => `<span class="mst ${kind(m)}">${SAY[kind(m)]}</span>`;
  const extra = (m) => { const k = kind(m), f = fixOf(m), id = esc(keyOf(m)); return `${k === 'fixed' ? `<div class="fx"><b>${esc(f.by || tr('에이전트', 'Agent'))}</b>${esc(f.text)}</div>` : ''}<button class="link mgo" type="button" data-act="marks" data-v="${id}">${k === 'fixed' ? tr('고친 곳 들어 보기', 'Hear the fix') : tr('악보에서 보기', 'Show on the score')}</button>`; };

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#sheet-marks [data-m],#mark-pop [data-m]'); if (!b) return; const c = b.dataset.m, pop = Boolean(b.closest('#mark-pop')), card = b.closest('.mkc'), id = pop ? S.pop : b.dataset.id || (card ? card.dataset.id : ''), u = !pop && id ? unitOf(id) : null, m = pop ? find(id) : u && u.lead, ids = u ? u.ms.map(keyOf) : [], v = b.dataset.v;
    if (pop) { if (c === 'undo') { drop(id); $('mark-pop').hidden = true; } else if (c === 'apart') popup(add({ span: S.popSpan }).id); else if (c === 'more') open(id); else if (m) { patch(id, { good: c === 'good' ? true : undefined, why: undefined, like: undefined }); popup(id); renderNotes(); drawMap(); } return; }
    if (c === 'close') close(); else if (c === 'review') { close(); state.tab = 'memo'; renderNotes(); if (state.layout === 'phone') openSheet('sheet-notes'); }
    else if (c === 'play') toggle(); else if (c === 'finger') { S.finger = !S.finger; list(); }
    else if (c === 'whole') { const t = now(), go = playing(), span = { a: Math.round(Math.max(0, t - 2) * 10) / 10, b: Math.round(Math.min(D(), t + 1) * 10) / 10 }, old = near(span.a, span.b); fresh1((old || add({ span })).id, go, Boolean(old)); }
    else if (c === 'flt') { keepText(); if (S.sel) unpick(); S.f = b.dataset.f; el('list').scrollTop = 0; list(); look(true); }
    else if (c === 'lay') { const go = playing(); if (S.sel) unpick(); else keepText(); S.lay = v; if (!seen().length) S.f = best(); el('list').scrollTop = 0; const F = seen(), n = F.find((q) => q.b > now() - 0.5 && q.a < now() + 12) || F[0]; if (n && !go) seek(Math.max(0, n.a - 0.6)); list(); look(true); }
    else if (c === 'run') { const F = seen(); if (F[0]) pick(F[0].id, true, true); } else if (c === 'step') step(Number(v)); else if (c === 'seq') { S.seq = !S.seq; nav(); }
    else if (c === 'only' || c === 'whole2') { S.whole = c === 'whole2'; E.want(S.ears, S.whole); list(); } else if (c === 'all') { keepText(); all(); }
    else if (!m) return; else if (c === 'sel' || c === 'bar') { if (cur() === u) unpick(); else pick(id, true); }
    else if (c === 'open') { keepText(); if (S.open.has(id)) S.open.delete(id); else S.open.add(id); hush(); aim(u.a, u.b); list(); }
    else if (c === 'one') { const [a, e2] = range(find(v)); keepText(); hush(); S.seq = false; aim(a, e2); if (audioEl.paused) togglePlay(); nav(); tip(`${tr(`${mm(a)}~${mm(e2)}만 되풀이합니다`, `Repeating ${mm(a)} to ${mm(e2)}`)}`); }
    else if (c === 'one-del') { if (!sure(b, tr('지우기', 'Delete'))) return; const rest = ids.find((x) => x !== v); clearTimeout(S.typeT); drop(v); if (S.open.delete(id) && rest) S.open.add((unitOf(rest) || { id: rest }).id); S.sel = rest || ''; if (S.sel) pick(S.sel, false); else list(); }
    else if (c === 'inst') { const i = b.dataset.i; keepText(); if (canSolo(i)) hear(S.ears.includes(i) ? S.ears.filter((x) => x !== i) : [...S.ears, i]); else { patch(id, { inst: m.inst === i ? undefined : i }); list(); } }
    else if (c === 'fam') { keepText(); const L = core(placeOf(u)).filter((i) => famOf(i) === b.dataset.i && canSolo(i)), full = L.every((i) => S.ears.includes(i)); hear(full ? S.ears.filter((i) => !L.includes(i)) : [...new Set([...S.ears, ...L])]); }
    else if (c === 'rehear') { keepText(); hear(m.blend.insts); } else if (c === 'pin') { keepText(); patch(id, { inst: m.inst === S.ears[0] ? undefined : S.ears[0] }); list(); }
    else if (c === 'mix' || c === 'who') { keepText(); const x = find(id), B = S.ears.length > 1 ? [...S.ears] : x.blend.insts, old = x.blend && sameSet(B, x.blend.insts) ? x.blend : { why: [] }, i = Number(b.dataset.i), w = c === 'who' ? old.why : old.why.includes(i) ? old.why.filter((q) => q !== i) : [...old.why, i].sort(), who = !w.some((q) => ASK[q]) ? undefined : c === 'who' ? (old.who === b.dataset.i ? undefined : b.dataset.i) : old.who; patch(id, { blend: w.length ? { insts: B, why: w, ...(who ? { who } : {}) } : undefined }); list(); }
    else if (c === 'why') { keepText(); const i = Number(b.dataset.i), w = why(find(id)), next = w.includes(i) ? w.filter((x) => x !== i) : [...w, i].sort(); patch(id, m.good ? { like: next } : { why: next }); list(); }
    else if (c === 'ok') { keepText(); hush(); audioEl.pause(); S.sel = ''; S.loop = null; S.seq = false; S.fit = 0; patch(ids, { ok: Date.now() }); badge(); list(); tip(tr('끝으로 옮겼습니다', 'Moved to Closed')); }
    else if (c === 'again') { keepText(); patch(ids, { again: Date.now(), ok: undefined }); badge(); pick(id, false); tip(tr('다시 기다림으로 보냈습니다', 'Sent back to Waiting')); }
    else if (c === 'del') { if (!sure(b, ids.length > 1 ? `${tr(`${ids.length}개 모두 지우기`, `Delete all ${ids.length}`)}` : tr('지우기', 'Delete'))) return; hush(); audioEl.pause(); S.sel = ''; S.loop = null; S.seq = false; S.fit = 0; clearTimeout(S.typeT); drop(ids); list(); }
  });
  document.addEventListener('pointerdown', () => { S.downAt = performance.now(); }, true);
  document.addEventListener('input', (e) => { if (S.on && e.target.closest && e.target.closest('#sheet-marks textarea')) { clearTimeout(S.typeT); S.typeT = setTimeout(keepText, 1500); } });
  document.addEventListener('focusout', (e) => { if (S.on && e.target.closest && e.target.closest('#sheet-marks textarea')) keepText(); }); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keepText(); else if (state.scoreName) learn(); });
  window.addEventListener('keydown', (e) => { // 이 화면이 열려 있는 동안에는 평소 화면의 단축키보다 먼저 받는다
    if (!S.on || e.metaKey || e.ctrlKey || e.altKey) return; const tx = /^(INPUT|TEXTAREA)$/.test(e.target.tagName); if (e.key === 'Escape') { if (tx) e.target.blur(); else close(); } else if (e.key === ' ' && !tx && !(e.target.matches && e.target.matches('#sheet-marks button:focus-visible:not([data-k=play])'))) toggle(); else if (tx || !/^(f|F|\/|ArrowLeft|ArrowRight)$/.test(e.key) || e.target === el('bar')) return; e.stopPropagation(); if (!tx) e.preventDefault();
  }, true);
  return { open, close, quick, learn, tell, refresh, badge, dots, bands, tag, extra, words, plan, get on() { return S.on; }, acts: { mark: quick, marks: (v) => open(v || '') }, _: S };
})();
