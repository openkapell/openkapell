// 스페셜 무대가 묻는 글: 받는 사람 이름을 적는 화면 (2026-12-27, 마루 ). 무엇을 묻는지는 무대(def.ask)가 정하고, 답을 두는 일은 specials.js 가 한다
// 1. 단추는 묻는 무대를 켰을 때만 무대 왼쪽 위에 있고, 전체 화면에서는 보이지 않는다
// 2. 적는 동안 음악을 멈추고 답이 나오는 장면(ask.at)을 보여 준다. 재생 자리는 옮기지 않는다. 취소하면 듣던 자리에서 이어진다
// 3. 답은 이 기기에만 남는다. 서버로 보내지 않고, 화면에는 글자로만 넣는다(innerHTML 에 넣지 않는다)
window.Ask = (() => {
  const HEART = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17S2.5 12.6 2.5 7.4A3.9 3.9 0 0 1 10 5.8a3.9 3.9 0 0 1 7.5 1.6C17.5 12.6 10 17 10 17Z"/></svg>';
  const S = () => window.Specials, me = { on: false, at: undefined }; let def = null, q = null, look = '', was = false, wait = 0, turn = 0, next = null; // next: 적고 나서 할 일(영상 받기)
  const here = () => { const d = spec.on ? specialHere() : null; return d && d.ask && d.ask.length ? d : null; };
  const called = (x) => (tr.en ? x.label.en || (x.key === 'to' ? 'Recipient' : x.label.ko) : x.label.ko); // 묻는 것의 이름. 무대 파일에는 한국어만 있다
  const typed = () => S().clean(q, $('ask-in').value);
  const base = () => (S().given(def) ? tr('비워 두면 이 앱에 넣어 둔 이름으로 나옵니다.', 'Leave it empty to use the name built into this app.') : `${tr(`비워 두면 ‘${q.default.ko}’로 나옵니다.`, `Leave it empty to show “${q.default.ko}”.`)}`);

  function place() { put(); if (window.Clip) window.Clip.place(); } // 단추의 자리와 글자. 무대가 바뀔 때마다 앱이 부른다
  function put() {
    const d = here(), b = $('ask-btn'); if (me.on && (d !== def || anyFull() || S().look(d, state.scoreName) !== look)) close(); b.hidden = !d; if (!d) return;
    const s = $('stream'), x = d.ask[0], v = S().answers(d)[x.key]; if (!full.on) { b.style.top = `${s.offsetTop + 8}px`; b.style.left = `${s.offsetLeft + 8}px`; }
    b.innerHTML = HEART; const t = document.createElement('span'); t.textContent = v ? `${called(x)} ` : tr(`${x.label.ko} 적기`, `Add ${called(x).toLowerCase()}`); if (v) { const e = document.createElement('b'); e.textContent = v; t.append(e); } b.append(t);
  }
  function fit() { // 폰은 화면 아래, 넓은 화면은 무대 아래쪽. 글자판이 올라오면 그 위로 비킨다
    if (!me.on) return; const v = window.visualViewport, box = $('ask-box'), r = $('stream').getBoundingClientRect(), phone = state.layout === 'phone', keys = v ? Math.max(0, window.innerHeight - v.offsetTop - v.height) : 0, room = window.innerWidth - r.right - 24, aside = !phone && keys > 0 && room >= 280, w = aside ? Math.min(400, room) : Math.min(460, r.width - 24); // 가로 화면에서 글자판이 무대 아래쪽을 덮으면 옆으로 비켜 이름이 보이게
    box.style.setProperty('--askx', phone ? '0px' : `${aside ? r.right + 12 : r.left + (r.width - w) / 2}px`); box.style.setProperty('--askw', phone ? '100%' : `${w}px`); box.style.setProperty('--askb', `${phone ? keys : Math.max(keys + 8, window.innerHeight - r.bottom + 12)}px`);
  }
  function hint() { const v = typed(), box = $('ask-box'); box.querySelector('.in span').textContent = `${S().size(v)}/${q.max}`; box.querySelector('p').textContent = v && q.say ? q.say(look, v) : base(); box.querySelector('[data-act=ask-clear]').disabled = !$('ask-in').value; }
  async function show(v) { // 글꼴이 곧 오면 기다렸다가, 늦으면 기기 글꼴로 먼저 바꾸고 온 뒤에 다시 그린다. 그사이 또 적었으면 앞의 것은 버린다
    const n = ++turn, d = def, draw = () => { if (n !== turn || !spec.on || !scene.obj || !scene.obj.answer) return; scene.obj.answer({ [q.key]: v }); renderFrame(true); };
    if (!v) { draw(); return; } let late = false; const go = S().letters(d, look); await Promise.race([go, new Promise((r) => { setTimeout(() => { late = true; r(); }, 250); })]); draw(); if (late) { await go; draw(); }
  }
  function open(then) {
    if (me.on) return; def = here(); if (!def) return; next = typeof then === 'function' ? then : null; q = def.ask[0]; look = S().look(def, state.scoreName); was = state.playing; if (was) audioEl.pause(); me.on = true; me.at = q.at;
    const box = $('ask-box'), v = S().answers(def)[q.key] || ''; box.setAttribute('aria-label', called(q));
    box.innerHTML = `<label for="ask-in"></label><div class="in"><input id="ask-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><span></span></div><p aria-live="polite"></p><p>${tr('이 기기에만 남습니다. 서버나 곡 파일로 보내지 않습니다.', 'Stays on this device only. It is not sent to a server or put in a piece file.')}</p><div class="act"><button type="button" data-act="ask-clear">${tr('지우기', 'Delete')}</button><button type="button" data-act="ask-no">${tr('취소', 'Cancel')}</button><button type="submit">${tr('이 이름으로', 'Use this name')}</button></div>`;
    box.querySelector('label').textContent = called(q); const f = $('ask-in'); f.value = v; if (!S().given(def)) f.placeholder = q.default.ko; box.hidden = false; hint(); fit(); renderFrame(true); f.focus({ preventScroll: true });
    const tidy = () => { const c = typed(); if (c !== f.value) f.value = c; hint(); clearTimeout(wait); wait = setTimeout(() => me.on && show(typed()), 90); };
    f.addEventListener('input', (e) => { if (e.isComposing) { hint(); clearTimeout(wait); wait = setTimeout(() => me.on && show(typed()), 90); } else tidy(); }); f.addEventListener('compositionend', tidy); // 한글을 짓는 동안에는 칸을 건드리지 않는다
  }
  function done() { if (!me.on) return false; next = null; clearTimeout(wait); me.on = false; me.at = undefined; $('ask-box').hidden = true; $('ask-box').innerHTML = ''; return true; }
  function close() { const w = was; if (!done()) return; show(S().answers(def)[q.key] || ''); place(); if (spec.on) { renderFrame(true); $('ask-btn').focus({ preventScroll: true }); } if (w && spec.on && !state.playing && !held) togglePlay(); }
  function save() { // 이름이 피기 조금 앞에서 이어 듣는다
    const v = typed(), d = def, k = q, then = next; if (!done()) return; if (!S().keep(d, { [k.key]: v })) toast(tr('이 창에서는 이름을 저장하지 못합니다. 앱을 다시 열면 사라집니다.', 'This window cannot save the name. It will be gone when you reopen the app.'), 4000);
    show(v); place(); if (then && v) { then(); return; } $('ask-btn').focus({ preventScroll: true }); const rec = state.syncedNotes, t = S().secOf(d, rec || state.parsed.notes, k.from); goPassage(rec && state.sync ? audioToMidi(t) : t);
  }
  const clear = () => { $('ask-in').value = ''; hint(); show(''); $('ask-in').focus({ preventScroll: true }); };
  // 무대를 새로 지었거나 이름, 글꼴이 늦게 왔다. 적는 중이면 적던 이름으로 되돌린다
  const fresh = () => { if (me.on) { hint(); show(typed()); } };
  // 적는 동안 바깥을 누르면 창만 닫는다. 그 누름이 곡이나 버전을 바꾸지 않게 삼킨다
  document.addEventListener('click', (e) => { if (!me.on || e.target.closest('#ask-box')) return; e.preventDefault(); e.stopImmediatePropagation(); close(); }, true);
  document.addEventListener('play', () => { if (me.on && !audioEl.paused) { was = true; audioEl.pause(); } }, true); // 받던 곡이 적는 동안 준비됐다. 창을 닫으면 튼다
  document.addEventListener('submit', (e) => { if (e.target.id === 'ask-box') { e.preventDefault(); save(); } });
  if (window.visualViewport) ['resize', 'scroll'].forEach((n) => window.visualViewport.addEventListener(n, fit)); window.addEventListener('resize', fit);
  return Object.assign(me, { open, close, clear, place, fresh });
})();
