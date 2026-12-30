// 설정 (2026-12-28 마루): 음악 화면 위쪽 조절 단추로 연다. 이미 있는 기능은 여기서 부르기만 하고, 새로 만든 것은 글자 크기, 움직임, 시작 화면, 기록 내보내기와 가져오기뿐이다
// 이 기기에만 남는 것: localStorage 'orchestra-set' = { text: 0|1|2 글자 크기, calm: 1 움직임 줄이기, start: 0 시작 화면 끔 }
// 기록 가져오기는 더하기만 한다. 있는 메모를 고치거나 지우지 않는다
window.Settings = (() => {
  const KEY = 'orchestra-set', KIND = 'openkapell-records', MAX = 5e6, SIZES = [tr('보통', 'Regular'), tr('크게', 'Large'), tr('아주 크게', 'Extra large')];
  const WEB = Boolean(window.Trial); // 서버 없는 체험판(trial.js)
  let S = {}, pend = null; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* 처음 */ }
  const paint = () => { document.documentElement.dataset.text = String(S.text || 0); document.documentElement.dataset.calm = S.calm ? '1' : '0'; };
  const keep = (x) => { Object.assign(S, x); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast(tr('이 기기에 남기지 못했습니다. 앱을 닫으면 처음으로 돌아갑니다.', 'Could not save this on the device. It will reset when you close the app.'), 4000); } paint(); };
  paint();

  // ===== 모양 =====
  const row = (name, say, more = '', cls = '') => `<div class="st-row ${cls}"><div class="c"><b>${name}</b>${say ? `<span>${say}</span>` : ''}</div>${more}</div>`;
  const seg = (act, label, L, now) => `<div class="seg" role="group" aria-label="${label}">${L.map(([v, n]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${String(String(now) === String(v))}">${n}</button>`).join('')}</div>`;
  const go = (act, v, name, say) => `<button class="st-row go" type="button" data-act="${act}"${v ? ` data-v="${v}"` : ''}><span class="c"><b>${name}</b>${say ? `<span>${say}</span>` : ''}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.500 5L12.500 10l-5 5"/></svg></button>`;
  const btn = (act, name, cls = '') => `<button class="btn ${cls}" type="button" data-act="${act}">${name}</button>`;
  const more = (k, name, body) => `<details data-k="${k}" ${open.has(k) ? 'open' : ''}><summary>${name}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.500 7.500L10 12l4.500-4.500"/></svg></summary><div class="in">${body}</div></details>`;
  const open = new Set(); document.addEventListener('toggle', (e) => { const d = e.target; if (d.matches && d.matches('.st details')) open[d.open ? 'add' : 'delete'](d.dataset.k); }, true);
  const li = (L) => `<ul>${L.map((x) => `<li>${x}</li>`).join('')}</ul>`;

  // ===== 내 기록: 곡의 메모, 즐겨찾기와 내 목록(#player), 앨범 감상(#review), 내 지휘(#conduct:<자료>), 고친 해설 =====
  const TAKE = (k) => /^#conduct:[\w-]{1,80}$/.test(k), OURS = (k) => !k.startsWith('#') || k === '#player' || k === '#review' || TAKE(k);
  const mine = () => { const M = state.store.memos || {}, songs = Object.keys(M).filter((k) => !k.startsWith('#') && M[k].length); return { memos: songs.reduce((a, k) => a + M[k].length, 0), songs: songs.length, fav: listKeys('fav').length, lists: myLists().length, revs: (M['#review'] || []).length, takes: Object.keys(M).filter(TAKE).reduce((a, k) => a + M[k].length, 0) }; };
  function save() {
    const M = Object.fromEntries(Object.entries(state.store.memos || {}).filter(([k, l]) => l.length && OURS(k))), file = { kind: KIND, v: 1, at: new Date().toISOString(), memos: M, essays: state.store.essays || {} };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' })); a.download = `${tr(`룸포니 기록 ${new Date().toLocaleDateString('sv-SE')}.json`, `Roomphony records ${new Date().toLocaleDateString('sv-SE')}.json`)}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast(tr('기록 파일을 내려받았습니다.', 'Your records file has been downloaded.'));
  }
  // 눈에 보이지 않는 글자(글의 차례를 뒤집는 것, AI 에게만 보이는 태그 글자)는 뺀다. 그림 글자를 잇는 것(200d, fe0f)은 둔다
  const wash = (s) => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u00ad\u034f\u061c\u115f\u1160\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff0-\ufffb\u{e0000}-\u{e0fff}]/gu, '');
  const flat = (x) => x && typeof x === 'object' && !Array.isArray(x), name = (k) => typeof k === 'string' && k !== '' && k.length < 200 && !(k in Object.prototype);
  const song = (k) => name(k) && /^[^\\/<>"\x00-\x1f]+\.midi?$/i.test(k) && wash(k) === k; // 곡의 열쇠는 악보 파일 이름이다. 빈 이름 하나가 섞이면 그것이 저장되지 않으면서 뒤의 기록까지 막았다(2026-12-28 나래 검토)
  const FULL = 1.9e6, heavy = (l) => new Blob([JSON.stringify(l)]).size > FULL; // 저장소는 한 번에 2MB 까지 받는다(server.js)
  const take = (x) => { // 내 지휘 하나: { 악기 무리: [[초, 데시벨], …] }. 모양이 다르면 버린다
    if (!flat(x) || typeof x.id !== 'string' || !/^[\w-]{1,60}$/.test(x.id) || !flat(x.tr)) return null; const E = Object.entries(x.tr);
    if (!E.length || E.length > 60 || !E.every(([g, L]) => /^[\w-]{1,40}$/.test(g) && name(g) && Array.isArray(L) && L.length <= 20000 && L.every((q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)))) return null;
    return { id: x.id, name: String(x.name || tr('내 지휘', 'My conducting')).replace(/[&"<]/g, '').slice(0, 24), at: Number(x.at) || 0, tr: x.tr };
  };
  // 남이 준 파일일 수 있다. 이름표(id)는 글자와 숫자만, 칸마다 약속한 모양만 받는다. 이름표는 화면의 단추에 그대로 적히므로 따옴표나 꺾쇠가 들어오면 안 된다
  const tag = (x) => typeof x === 'string' && /^[\w-]{1,60}$/.test(x) && name(x), num = Number.isFinite, ints = (l) => Array.isArray(l) && l.length < 60 && l.every(Number.isInteger), inst = (i) => typeof i === 'string' && Object.hasOwn(CAT, i);
  const SHAPE = { mark: (x) => flat(x) && num(x.a) && num(x.b) && ints(x.why) && (Array.isArray(x.P) && x.P.length > 0 && x.P.length < 5000 && x.P.every((p) => Array.isArray(p) && p.length === 2 && p.every(num))) && ['lo', 'hi', 'n', 'd'].every((k) => x[k] === undefined || num(x[k])) && (x.g === undefined || typeof x.g === 'string'), span: (x) => flat(x) && num(x.a) && num(x.b), why: ints, like: ints, inst, ok: num, again: num, blend: (x) => flat(x) && Array.isArray(x.insts) && x.insts.length < 60 && x.insts.every(inst) && ints(x.why) && (x.who === undefined || inst(x.who)) };
  const memo = (m) => { // 메모 하나. 모양이 다른 칸은 그 칸만 뺀다
    if (!flat(m) || !tag(m.id) || !num(m.time) || m.time < 0 || typeof m.text !== 'string' || m.text.length >= 20000) return null;
    return Object.fromEntries(Object.entries(m).filter(([k, v]) => name(k) && (SHAPE[k] ? SHAPE[k](v) : typeof v === 'boolean' || num(v) || (typeof v === 'string' && v.length < 20000))).map(([k, v]) => [k, typeof v === 'string' ? wash(v) : v]));
  };
  const list = (x) => (flat(x) && tag(x.id) && x.id !== 'gone' && (x.id === 'fav' || !Object.hasOwn(LIST_NAME, x.id)) && Array.isArray(x.l) && x.l.every((s) => typeof s === 'string' && s.length < 400) ? { id: x.id, ...(x.id === 'fav' ? {} : { n: (typeof x.n === 'string' && wash(x.n).trim() ? wash(x.n) : tr('가져온 목록', 'Imported list')).slice(0, 60) }), l: x.l } : null);
  const essay = (x) => (flat(x) && num(x.time) && typeof x.title === 'string' && typeof x.body === 'string' && x.title.length < 2000 && x.body.length < 20000 ? { time: x.time, title: wash(x.title), body: wash(x.body) } : null);
  function plan(file) { // 파일에서 지금 없는 것만 고른다. 틀린 모양은 까닭을 말하고 그만둔다
    if (!flat(file) || file.kind !== KIND || file.v !== 1 || !flat(file.memos)) throw new Error(tr('룸포니에서 내보낸 기록 파일이 아닙니다.', 'This is not a records file exported from Roomphony.'));
    const add = { memos: {}, essays: {}, lists: [], n: 0, e: 0, h: 0, l: 0, r: 0, c: 0 };
    for (const [k, l] of Object.entries(file.memos)) {
      if (!name(k) || (!k.startsWith('#') && !song(k)) || !Array.isArray(l) || l.length > 5000) throw new Error(tr('파일의 모양이 달라 읽지 못했습니다.', 'The file has a different shape and could not be read.'));
      if (k === '#player') { for (const x of l.map(list).filter(Boolean)) { const old = listOf(x.id), fresh = x.l.filter((s) => !old || !old.l.includes(s)); if (fresh.length || !old) { add.lists.push({ ...x, l: fresh }); if (x.id === 'fav') add.h += fresh.length; else add.l += old ? 0 : 1; } } continue; }
      if (k === '#review' || TAKE(k)) { // 감상은 앨범마다 하나라, 지금 있는 앨범의 것은 가져오지 않는다
        const had = new Set((state.store.memos[k] || []).map((x) => x.id)), fresh = []; for (const x of l) { const y = k === '#review' ? (flat(x) && tag(x.id) && typeof x.text === 'string' && x.text && x.text.length < 20000 ? { id: x.id, text: wash(x.text), at: Number(x.at) || 0 } : null) : take(x); if (y && !had.has(y.id)) { had.add(y.id); fresh.push(y); } }
        if (fresh.length) { add.memos[k] = fresh; add[k === '#review' ? 'r' : 'c'] += fresh.length; } continue;
      }
      if (k.startsWith('#')) continue; const have = new Set((state.store.memos[k] || []).map((m) => m.id)), fresh = l.map(memo).filter((m) => m && !have.has(m.id)); if (fresh.length) { add.memos[k] = fresh; add.n += fresh.length; }
    }
    for (const [k, l] of Object.entries(flat(file.essays) ? file.essays : {})) if (song(k) && Array.isArray(l) && l.length < 5000 && !(state.store.essays || {})[k]) { const L = l.map(essay).filter(Boolean); if (L.length) { add.essays[k] = L; add.e += 1; } }
    if (Object.entries(add.memos).some(([k, l]) => heavy([...(state.store.memos[k] || []), ...l])) || Object.values(add.essays).some(heavy) || heavy([...(state.store.memos['#player'] || []), ...add.lists])) throw new Error(tr('한 곡에 든 기록이 너무 커서 더할 수 없습니다.', 'One piece has too many records to add.'));
    return add;
  }
  function pick() {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => {
      try { const x = f.files[0]; if (!x) return; if (x.size > MAX) throw new Error(tr('파일이 너무 큽니다. 기록 파일은 보통 1MB보다 작습니다.', 'The file is too large. A records file is usually smaller than 1 MB.')); let j; try { j = JSON.parse(await x.text()); } catch (e) { throw new Error(tr('룸포니에서 내보낸 기록 파일이 아닙니다.', 'This is not a records file exported from Roomphony.')); } pend = plan(j); pend.none = !(pend.n + pend.e + pend.r + pend.c + pend.lists.length); } catch (e) { pend = { why: e.message }; } renderLibrary(); };
    f.click();
  }
  async function put() {
    const p = pend; pend = null; if (!p || p.why) return;
    for (const [k, l] of Object.entries(p.memos)) mutateStore('memos', k, (old) => { const have = new Set(old.map((m) => m.id)); return [...old, ...l.filter((m) => !have.has(m.id))]; });
    // 고친 해설은 그 곡의 기본 해설을 받은 뒤에만 저장된다(app.js 의 mutateStore). 이번에 열지 않은 곡은 여기서 먼저 받는다. 전에는 저장되지 않았는데도 더했다고 알렸다
    const E = Object.entries(p.essays), T = window.Texts; if (T) await Promise.all(E.map(([k]) => T.ready(k) || Promise.resolve(T.file(k)).catch(() => {})));
    const lost = E.filter(([k]) => T && !T.ready(k)).length; for (const [k, l] of E) if (!T || T.ready(k)) mutateStore('essays', k, () => l);
    if (p.lists.length) mutateStore('memos', '#player', (old) => { const L = old.map((x) => ({ ...x, l: [...(x.l || [])] })); for (const x of p.lists) { const o = L.find((y) => y.id === x.id); if (o) o.l.push(...x.l.filter((s) => !o.l.includes(s))); else L.push(x); } return L; });
    renderLibrary(); await storeQueue; if (!unsaved.length) toast(lost ? `${tr(`기록을 더했습니다. 고친 해설 ${lost}곡은 더하지 못했습니다. 연결을 확인하고 다시 가져와 주세요.`, `Records added, except edited guides for ${tr.n(lost, 'piece')}. Check your connection and import again.`)}` : tr('기록을 더했습니다.', 'Records added.'), lost ? 7000 : undefined); renderLibrary();
  }
  const waiting = () => (!pend ? '' : pend.why ? `<p class="st-say bad" role="alert">${esc(pend.why)}</p>` : pend.none ? `<p class="st-say" role="status">${tr('파일의 기록이 모두 이미 들어 있습니다.', 'Everything in this file is already here.')}</p>` : `<div class="st-ask" role="status"><p>${tr(`더할 것: ${[pend.n && `${tr(`메모 ${pend.n}개`, `${tr.n(pend.n, 'memo')}`)}`, pend.h && `${tr(`즐겨찾기 ${pend.h}곡`, `${tr.n(pend.h, 'favorite')}`)}`, pend.l && `${tr(`내 목록 ${pend.l}개`, `${tr.n(pend.l, 'list')}`)}`, pend.r && `${tr(`앨범 감상 ${pend.r}개`, `${tr.n(pend.r, 'overall impression')}`)}`, pend.c && `${tr(`내 지휘 ${pend.c}개`, `${tr.n(pend.c, 'conducting take')}`)}`, pend.e && `${tr(`고친 해설 ${pend.e}곡`, `edited guides for ${tr.n(pend.e, 'piece')}`)}`].filter(Boolean).join(', ') || tr('목록의 곡', 'pieces in lists')}. 지금 있는 기록은 그대로 둡니다.`, `To add: ${[pend.n && `${tr(`메모 ${pend.n}개`, `${tr.n(pend.n, 'memo')}`)}`, pend.h && `${tr(`즐겨찾기 ${pend.h}곡`, `${tr.n(pend.h, 'favorite')}`)}`, pend.l && `${tr(`내 목록 ${pend.l}개`, `${tr.n(pend.l, 'list')}`)}`, pend.r && `${tr(`앨범 감상 ${pend.r}개`, `${tr.n(pend.r, 'overall impression')}`)}`, pend.c && `${tr(`내 지휘 ${pend.c}개`, `${tr.n(pend.c, 'conducting take')}`)}`, pend.e && `${tr(`고친 해설 ${pend.e}곡`, `edited guides for ${tr.n(pend.e, 'piece')}`)}`].filter(Boolean).join(', ') || tr('목록의 곡', 'pieces in lists')}. Your current records stay as they are.`)}</p><div class="btns">${btn('st-no', tr('그만두기', 'Cancel'))}${btn('st-put', tr('더하기', 'Add'), 'gold')}</div></div>`);

  // ===== AI =====
  let fixes = null; const learn = () => { if (fixes || WEB) return; fixes = []; fetch('/fixes.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => { fixes = (j.fixes || []).slice().sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).filter((x, i, L) => L.findIndex((y) => y.text === x.text) === i).slice(0, 3); if (state.lib.view === 'settings') renderLibrary(); }).catch(() => { fixes = null; }); };
  const ADDR = `http://127.0.0.1:${location.port || 3890}/api/agent`; // 다른 기기에서 열어도 같은 문(포트)으로 들어온다
  const version = () => { const s = document.querySelector('script[src*="/app.js?v="]'), m = s && /v=(\d{4})(\d\d)(\d\d)/.exec(s.src); return m ? `${tr(`${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일`, `${m[1]}-${Number(m[2])}-${Number(m[3])}`)}` : tr('알 수 없음', 'Unknown'); };

  // 홈 화면에 넣기(ready.js). 이미 넣어서 연 앱에는 나오지 않는다. 크롬이 바로 넣을 수 있다고 알려 오면 단추 하나로 끝난다
  const home = () => { const R = window.Ready; return !R || R.installed() || (R.where() === 'none' && !R.canInstall()) ? '' : R.canInstall() ? row(tr('홈 화면에 넣기', 'Add to home screen'), tr('다른 앱처럼 아이콘을 눌러 엽니다', 'Open it from an icon, like any other app'), btn('st-home', tr('넣기', 'Add'))) : more('home', tr('홈 화면에 넣기', 'Add to home screen'), Manual.home(R.where())); };

  function html() {
    learn(); const off = window.Offline && window.Offline.supported ? window.Offline.stats() : null, MB = window.Offline && window.Offline.fmtMB, small = smallCan() && window.Offline.smallOn(), n = mine();
    const group = (t, ...L) => { const x = L.filter(Boolean); return x.length ? `<section><h2>${t}</h2>${x.join('')}</section>` : ''; };
    return `<div class="man st">
      ${group(tr('재생', 'Playback'),
        smallCan() && row(tr('새로 받는 소리', 'New downloads'), `${tr(`한 시간에 ${small ? 43 : 111}MB. 받아 둔 곡은 그대로 틉니다`, `${small ? 43 : 111} MB per hour. Pieces you already have stay as they are`)}`, seg('small', tr('새로 받는 소리', 'New downloads'), [['0', tr('원래', 'Full')], ['1', tr('작게', 'Small')]], small ? '1' : '0')),
        row(tr('잠들기', 'Sleep timer'), tr('시간이 되면 음악이 잦아드는 대목에서 멈춥니다', 'Stops where the music quiets down once the time is up'), Sleep.button()))}
      ${group(tr('화면', 'Display'),
        row(tr('글자 크기', 'Text size'), tr('해설, 곡 이야기, 설명서', 'Guides, stories and the manual'), seg('st-text', tr('글자 크기', 'Text size'), SIZES.map((x, i) => [i, x]), S.text || 0)),
        row(tr('움직임', 'Motion'), tr('줄이면 스페셜 무대와 시작 화면이 멈춘 그림으로 나옵니다', 'Reduced shows special stages and the start screen as still pictures'), seg('st-calm', tr('움직임', 'Motion'), [['0', tr('기기 따름', 'Device')], ['1', tr('줄이기', 'Reduced')]], S.calm ? 1 : 0)),
        row(tr('언어', 'Language'), tr('기기 따름은 이 기기의 언어로 나옵니다', 'Device uses the language of this device'), seg('st-lang', tr('언어', 'Language'), [['', tr('기기 따름', 'Device')], ['ko', '한국어'], ['en', 'English']], tr.pick)),
        row(tr('시작 화면', 'Start screen'), tr('오늘의 연주회는 목록 칸에서 언제든 엽니다', 'You can always open Today’s concert from Lists'), seg('st-start', tr('시작 화면', 'Start screen'), [['1', tr('하루 한 번', 'Once a day')], ['0', tr('끄기', 'Off')]], S.start === 0 ? 0 : 1)),
        window.Tour && row(tr('튜토리얼', 'Tutorial'), tr('켜면 처음부터 하나씩 눌러 보며 배웁니다', 'Turn it on to learn by pressing the real buttons'), seg('tour-set', tr('튜토리얼', 'Tutorial'), [['1', tr('켜기', 'On')], ['0', tr('끄기', 'Off')]], window.Tour.mode ? 1 : 0)),
        home())}
      ${off ? group(tr('저장 공간', 'Storage'),
        go('plist', 'off', tr('저장한 곡', 'Saved pieces'), `${tr(`${off.savedKeys.length}곡, ${MB(off.savedBytes)}. 인터넷 없이 들을 수 있습니다`, `${tr.n(off.savedKeys.length, 'piece')}, ${MB(off.savedBytes)}. They play without the internet`)}`),
        row(tr('자동 보관', 'Kept automatically'), `${tr(`최근에 들은 ${off.autoKeys.length}곡, ${MB(off.autoBytes)}`, `${tr.n(off.autoKeys.length, 'recent piece')}, ${MB(off.autoBytes)}`)}`, off.autoKeys.length ? btn('off-clear-auto', tr('비우기', 'Clear')) : '')) : ''}
      ${group(tr('내 기록', 'My records'),
        row(tr('메모와 목록', 'Memos and lists'), `${tr(`메모 ${n.memos}개, 즐겨찾기 ${n.fav}곡, 내 목록 ${n.lists}개, 앨범 감상 ${n.revs}개${n.takes ? `${tr(`, 내 지휘 ${n.takes}개`, `, ${tr.n(n.takes, 'conducting take')}`)}` : ''}`, `${tr.n(n.memos, 'memo')}, ${tr.n(n.fav, 'favorite')}, ${tr.n(n.lists, 'list')}, ${tr.n(n.revs, 'overall impression')}${n.takes ? `${tr(`, 내 지휘 ${n.takes}개`, `, ${tr.n(n.takes, 'conducting take')}`)}` : ''}`)}`),
        `<div class="btns">${btn('st-pick', tr('가져오기', 'Import'))}${btn('st-save', tr('내보내기', 'Export'))}</div>`, waiting(),
        WEB ? `<p class="st-say">${tr('이 브라우저에만 저장되어 다른 기기에서는 보이지 않습니다. 오래 열지 않으면 브라우저가 지울 수 있으니, 남기고 싶은 기록은 내보내 두세요. 그 파일은 설치판에서도 가져올 수 있습니다.', 'Saved only in this browser, so other devices cannot see it. The browser may delete it if you do not open the app for a long time. Export what you want to keep. You can import the file into the installed edition too.')}</p>` : `<p class="st-say">${tr('앱이 설치된 컴퓨터에 저장되어 다른 기기에서도 함께 보입니다. 가져오기는 없는 것만 더합니다. 녹음 파일은 들어가지 않습니다.', 'Saved on the computer where the app is installed, so your other devices see it too. Importing only adds what is missing. Audio recordings are not included.')}</p>`,
        WEB && row(tr('좋아한 곡 알리기', 'Share your hearts'), tr('하트를 누른 곡의 이름만 룸포니에 보냅니다. 누가 눌렀는지는 보내지 않습니다', 'Sends Roomphony only the names of pieces you give a heart, never who you are'), seg('heart-set', tr('좋아한 곡 알리기', 'Share your hearts'), [['1', tr('켜기', 'On')], ['0', tr('끄기', 'Off')]], window.Trial.heart.on ? 1 : 0)),
        WEB && row(tr('모두 지우기', 'Delete everything'), tr('기록, 저장한 곡, 설정을 이 브라우저에서 지웁니다. 되돌릴 수 없습니다', 'Deletes your records, saved pieces and settings from this browser. This cannot be undone'), btn('trial-wipe', tr('지우기', 'Delete'))))}
      ${WEB ? group(tr('설치판', 'Installed edition'), `<p class="st-say first">${tr('지금 보는 것은 웹에서 바로 여는 체험판입니다. 내 컴퓨터에 설치하면 아래도 할 수 있습니다.', 'This is a trial that runs on the web. Install the app on your computer and you can also do the following.')}</p>`, more('full', tr('설치판에서 더 되는 것', 'What the installed edition adds'), li(Manual.more))) : group(tr('AI와 함께', 'With AI'),
        `<p class="st-say first">${tr('이 앱은 AI를 부르지 않습니다. AI 없이도 듣는 기능은 모두 됩니다. 내 컴퓨터의 AI 에이전트에게 이 앱의 주소를 알려 주면 곡을 고치고 만드는 일을 맡길 수 있습니다.', 'This app does not call any AI, and everything about listening works without one. If you give the address of this app to an AI agent on your computer, you can ask it to fix or make pieces.')}</p>`,
        row(tr('연결 주소', 'Connection address'), `<span class="num sel">${ADDR}</span>${tr('앱이 설치된 컴퓨터에서 씁니다', 'Works on the computer where the app is installed')}`, btn('st-addr', tr('복사', 'Copy'))),
        more('can', tr('AI가 보는 것과 하는 일', 'What an AI can see and do'), li([`<b class="l">${tr('보는 것</b>곡 목록, 악보와 해설, 내 메모와 표시, 즐겨찾기', 'It can see</b>the list of pieces, scores and guides, your memos and marks, favorites')}`, `<b class="l">${tr('하는 일</b>메모를 자기 이름으로 더하기, 고친 곳을 적기', 'It can</b>add memos under its own name, and note what it fixed')}`, `<b class="l">${tr('못 하는 일</b>내 메모를 고치거나 지우기, 다른 컴퓨터에서 적기', 'It cannot</b>change or delete your memos, or write from another computer')}`])),
        fixes && fixes.length ? more('fix', tr('최근에 고친 곳', 'Recent fixes'), `<ul class="st-fx">${fixes.map((x) => `<li><b class="l">${esc(new Date(x.at).toLocaleDateString(tr.loc, { month: 'long', day: 'numeric' }))}</b>${esc(String(x.text).slice(0, 140))}${String(x.text).length > 140 ? '…' : ''} <span class="mut">${esc(x.by)}</span></li>`).join('')}</ul>`) : '')}
      ${group(tr('정보', 'About'),
        row(WEB ? tr('룸포니 체험판', 'Roomphony web trial') : tr('룸포니', 'Roomphony'), `${tr(`${version()} 판`, `Version ${version()}`)}`), go('manual', '', tr('사용 설명서', 'Manual')),
        WEB && more('who', tr('연주를 만든 AI', 'The AI behind the performances'), `<p>${window.Manual.who()} ${tr('이 앱은 AI를 부르지 않습니다. 이미 만들어 둔 연주와 글을 보여 줄 뿐입니다.', 'This app does not call any AI. It only shows performances and texts that were made beforehand.')}</p>`),
        row(tr('만든 사람', 'Made by'), 'Jiwoong · Roomphony', window.Manual.credits('btn')),
        more('own', tr('개인정보', 'Privacy'), li(WEB ? [tr('계정이 없습니다. 들은 곡의 기록은 모으거나 보내지 않습니다.', 'There are no accounts. We do not collect or send your listening history.'), tr('메모, 즐겨찾기, 내 목록, 저장한 곡, 설정은 이 브라우저 안에만 남습니다.', 'Memos, favorites, lists, saved pieces and settings stay in this browser.'), tr('‘좋아한 곡 알리기’를 켠 분이 하트를 누르면 그 곡의 이름을 보냅니다. 하트를 빼면 뺐다고 보냅니다. 받는 쪽에는 곡마다 날마다의 개수만 저장하고, 접속 주소나 누가 눌렀는지는 저장하지 않습니다. 끄면 아무것도 보내지 않습니다.', 'If you turn on “Share your hearts”, the name of a piece is sent when you give it a heart or take the heart back. Only a daily count for each piece is stored, not your address or who you are. Turn it off and nothing is sent.'), tr('화면과 소리는 이 페이지를 올려 둔 곳(Cloudflare)에서 받습니다. 그곳은 다른 웹 페이지와 마찬가지로 접속 주소를 볼 수 있습니다.', 'The app and its sound come from the host of this page (Cloudflare). Like any website, it can see the address you connect from.'), tr('방문 수를 세려고 Cloudflare Web Analytics를 씁니다. 연 페이지, 들어온 곳, 나라, 기기와 브라우저 종류, 화면이 뜨는 속도를 봅니다. 속도를 재느라 처음 보인 가장 큰 그림(곡 표지일 수 있습니다)과 늦게 반응한 단추의 자리도 들어갑니다. 쿠키는 쓰지 않고, 들은 곡의 기록과 메모는 들어가지 않습니다.', 'Cloudflare Web Analytics counts visits. It shows the page opened, where the visit came from, the country, the type of device and browser, and how fast the page loaded. To measure speed it also notes the largest picture first shown (which can be a cover) and the place of a button that was slow to respond. It uses no cookies, and your listening history and memos are never part of it.'), tr('그 밖에 바깥과 이어지는 때는 내가 바깥 링크를 누를 때뿐입니다.', 'Beyond that, you reach the outside only when you press an external link.')] : [tr('계정이 없습니다. 무엇을 듣는지 모으거나 보내지 않습니다.', 'There are no accounts. We do not collect or send what you listen to.'), tr('메모, 즐겨찾기, 내 목록은 앱이 설치된 컴퓨터에 남습니다.', 'Memos, favorites and lists stay on the computer where the app is installed.'), tr('저장한 곡과 이 화면의 설정은 지금 쓰는 브라우저에 남습니다. 연결이 끊겨도 열리도록 메모와 목록의 사본(최대 7일치), 찾은 말, 최근에 들은 곡도 함께 남습니다.', 'Saved pieces and the settings on this screen stay in this browser. So that the app opens without a connection, copies of your memos and lists (up to 7 days), recent searches and recently played pieces stay there too.'), tr('바깥과 이어지는 때는 내가 바깥 링크를 누를 때뿐입니다.', 'You reach the outside only when you press an external link.')])))}</div>`;
  }
  const again = () => renderLibrary();
  return { html, calm: () => Boolean(S.calm), start: () => S.start !== 0, plan, acts: {
    settings: () => { pend = null; goLib({ view: 'settings' }); const b = document.querySelector('#sheet-lib .body'); if (b) b.scrollTop = 0; }, 'st-text': (v) => { keep({ text: Number(v) }); again(); }, 'st-calm': (v) => { keep({ calm: Number(v) }); scene.key = ''; if (state.parsed) renderFrame(true); again(); }, 'st-lang': async (v) => { if (v === tr.pick) return; if (!tr.set(v)) { toast(tr('이 브라우저에는 설정을 적어 둘 수 없습니다.', 'This browser cannot remember settings.')); return; } try { await storeQueue; await flushChanges(); } catch (e) { /* 메모는 저장 대기 그대로 */ } location.reload(); }, 'st-start': (v) => { keep({ start: Number(v) }); again(); },
    'st-home': () => { window.Ready.install(); }, 'st-save': save, 'st-pick': pick, 'st-put': put, 'st-no': () => { pend = null; again(); }, 'st-addr': async () => { try { await navigator.clipboard.writeText(ADDR); toast(tr('주소를 복사했습니다.', 'Address copied.')); } catch (e) { toast(tr('이 브라우저에서는 복사할 수 없습니다.', 'This browser cannot copy.')); } }
  } };
})();
