// 귀 뜨기: 닮은 두 악기를 듣고 가려내는 놀이 (2026-12-29 마루. 승인된 목업대로)
// 1. 문제는 ear/pairs.json 한 곳에만 있다. 짝이나 묶음을 더할 때 이 파일은 고치지 않는다
// 2. 열 때 소리를 모두 받아 두고 시작한다. 그 뒤로는 인터넷이 끊겨도 끝까지 간다
// 3. 어느 쪽에 어느 악기가 서는지, 무엇을 묻는지는 할 때마다 섞는다(plan). 시험은 씨앗을 넣어 돌린다(tools/ear.test.js)
// 4. 점수는 이 화면에만 있다. 적어 두지 않고, 어디로도 보내지 않는다. 결과 그림은 사용자가 직접 저장하거나 보낸다
window.Ear = (() => {
  const L = tr.en ? 'en' : 'ko', S = { on: false, view: '', set: null, quiz: [], i: 0, won: [], again: false, side: -1, both: false, seed: null, raf: 0, run: 0 }, clips = new Map(), pics = new Map(), TAU = Math.PI * 2;
  const FONT = "-apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif", SIDE = [tr('가', 'A'), tr('나', 'B')], COUNT = tr('하나도,한,두,세,네,다섯,여섯,일곱,여덟,아홉,열', '').split(',');
  const I = {
    ear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9.500a5.500 5.500 0 0 1 11 0c0 4-4 4.500-4 8a3 3 0 0 1-5.500 1.500"/><path d="M10 10a2.500 2.500 0 0 1 5 0c0 1.500-1.500 2-1.500 3"/></svg>', ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>', no: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
    save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 19.500h14"/></svg>', share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.500L12 4l4 3.500M6 12v7.500h12V12"/></svg>'
  };
  const box = () => $('sheet-ear'), say = (x) => x[L], calm = () => (window.Settings && window.Settings.calm()) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bat = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c % 28 > 0; }, nm = (id) => (tr.en ? CAT[id].en.toLowerCase() : CAT[id].ko), cap = (s) => s[0].toUpperCase() + s.slice(1), two = (p) => tr(`${nm(p.a.inst)}${bat(nm(p.a.inst)) ? '과' : '와'} ${nm(p.b.inst)}`, `${cap(nm(p.a.inst))} and ${nm(p.b.inst)}`);

  // ----- 문제 차리기 -----
  const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }; // 씨앗이 같으면 같은 차례
  const plan = (pairs, rnd) => pairs.map((p) => { const flip = rnd() < 0.5, at = rnd() < 0.5 ? 0 : 1, sides = flip ? [p.b, p.a] : [p.a, p.b]; return { p, sides, right: at, ask: sides[at].inst }; }); // sides: 왼쪽과 오른쪽, right: 묻는 악기가 선 쪽

  // ----- 소리 -----
  const player = new Audio(); player.preload = 'auto';
  async function get(name) { // 파일 하나를 받아 두고, 그림이 소리를 따라 움직이게 크기도 재어 둔다
    if (clips.has(name)) return; const r = await fetch(`/ear/${name}.mp3`); if (!r.ok) throw new Error(`${r.status}`); const b = await r.blob(), c = { url: URL.createObjectURL(b), env: null, hits: [], len: 4 };
    try { const o = new OfflineAudioContext(1, 1, 22050), d = await o.decodeAudioData(await b.arrayBuffer()), x = d.getChannelData(0), z = Math.round(d.sampleRate / 50), E = []; for (let i = 0; i < x.length; i += z) { let s = 0, n = Math.min(z, x.length - i); for (let j = 0; j < n; j++) s += x[i + j] * x[i + j]; E.push(Math.sqrt(s / n)); }
      const m = Math.max(...E) || 1; c.env = E.map((v) => Math.pow(v / m, 0.6)); c.len = d.duration; let last = -9; c.env.forEach((v, i) => { if (v - Math.min(...c.env.slice(Math.max(0, i - 4), i + 1)) > 0.14 && i - last > 6) { c.hits.push(i / 50); last = i; } }); } catch (e) { /* 재지 못해도 소리는 난다 */ }
    clips.set(name, c);
  }
  const level = (name, t) => { const c = clips.get(name); if (!c || t < 0 || t > c.len) return [0, 9, 0]; const k = c.hits.filter((x) => x <= t).length, a = c.env ? c.env[Math.min(c.env.length - 1, Math.floor(t * 50))] : 0.6; return [a * 0.92, k ? t - c.hits[k - 1] : t, k]; };
  function play(side, both = false) { const q = S.quiz[S.i]; if (!q) return; S.side = side; S.both = both; player.pause(); player.src = clips.get(q.sides[side].clip).url; player.play().catch((e) => { if (e.name !== 'AbortError') { hush(); toast(tr('소리를 틀지 못했습니다. 다시 눌러 주세요.', 'Could not play the sound. Please press again.')); } }); mark(); }
  function hush() { player.pause(); S.side = -1; S.both = false; mark(); }
  player.addEventListener('ended', () => { if (!S.on) return; if (S.both && S.side === 0) { const run = S.run; S.side = -1; mark(); setTimeout(() => { if (S.on && S.run === run && S.both) play(1); }, 350); } else hush(); });
  function mark() { box().querySelectorAll('[data-half]').forEach((h) => h.classList.toggle('on', Number(h.dataset.half) === S.side)); }

  // ----- 화면 -----
  const top = (back, right = '') => `<div class="lib-h"><button class="back" type="button" data-ear="close">${icon.back}${back}</button>${right}</div>`;
  const steps = (done) => `<div class="steps" role="img" aria-label="${tr(`${S.quiz.length}문제 가운데 ${S.i + 1}번째`, `Question ${S.i + 1} of ${S.quiz.length}`)}">${S.quiz.map((_, j) => `<i class="${j < S.i + (done ? 1 : 0) ? (S.won[j] ? 'ok' : 'no') : j === S.i ? 'now' : ''}"></i>`).join('')}<span>${S.i + 1} / ${S.quiz.length}</span></div>`;
  const half = (j, name) => `<div class="half ${j ? 'r' : 'l'}" data-half="${j}"><button class="pl" type="button" data-ear="play" data-v="${j}">${icon.play}${name}</button></div>`;
  const V = {
    wait: () => `${top(tr('나가기', 'Leave'))}<div class="ear-wait" role="status"><p>${tr('소리를 받고 있습니다.', 'Loading the sounds.')}</p></div>`,
    bad: () => `${top(tr('나가기', 'Leave'))}<div class="ear-wait" role="alert"><p>${tr('소리를 다 받지 못했습니다. 인터넷 연결을 확인해 주세요.', 'The sounds could not be loaded. Please check your connection.')}</p><button class="btn gold" type="button" data-ear="load">${tr('다시 받기', 'Try again')}</button></div>`,
    q: () => { const q = S.quiz[S.i]; return `${top(tr('나가기', 'Leave'), steps(false))}<div class="quiz"><div class="ask"><h1>${tr(`${nm(q.ask)}${bat(nm(q.ask)) ? '은' : '는'} 어느 쪽일까요?`, `Which one is the ${nm(q.ask)}?`)}</h1><p>${esc(say(q.p.same))}</p></div><div class="est"><canvas aria-hidden="true"></canvas>${[0, 1].map((j) => half(j, tr(`${SIDE[j]} 듣기`, `Play ${SIDE[j]}`))).join('')}</div><div class="btns">${[0, 1].map((j) => `<button class="btn" type="button" data-ear="pick" data-v="${j}" aria-label="${tr(`${SIDE[j]} 쪽이 ${nm(q.ask)}`, `${SIDE[j]} is the ${nm(q.ask)}`)}">${SIDE[j]}</button>`).join('')}</div></div>`; },
    a: () => { const q = S.quiz[S.i], ok = S.won[S.i], R = SIDE[q.right], W = 1 - q.right, last = S.i === S.quiz.length - 1; return `${top(tr('나가기', 'Leave'), S.again ? '' : steps(true))}<div class="quiz"><div class="ask"><h1>${S.again ? two(q.p) : `${ok ? tr('맞습니다. ', 'Yes. ') : ''}${tr(`${R} 쪽이 ${nm(q.ask)}입니다.`, `${R} is the ${nm(q.ask)}.`)}`}</h1>${S.again || ok ? '' : `<p>${tr(`고른 ${SIDE[W]} 쪽은 ${nm(q.sides[W].inst)}입니다.`, `You chose ${SIDE[W]}, the ${nm(q.sides[W].inst)}.`)}</p>`}</div><div class="est"><canvas aria-hidden="true"></canvas>${[0, 1].map((j) => half(j, esc(tr(nm(q.sides[j].inst), cap(nm(q.sides[j].inst)))))).join('')}</div><div class="efoot"><div><p class="how">${esc(say(q.p.how))}</p><p class="credit"><a href="${esc(S.set.credit.url)}" target="_blank" rel="noopener noreferrer">${esc(say(S.set.credit))}</a></p></div><div class="btns"><button class="btn" type="button" data-ear="both">${tr('이어서 듣기', 'Play both')}</button><button class="btn gold" type="button" data-ear="next">${S.again ? tr('결과로', 'Results') : last ? tr('결과 보기', 'See results') : tr('다음 문제', 'Next')}</button></div></div></div>`; },
    r: () => { const n = S.won.filter(Boolean).length, N = S.quiz.length, send = canSend(); return `${top(tr('목록', 'Back'))}<div class="body scroll"><div class="res"><div><h1>${headline(n, N)}</h1><div class="pairs">${S.quiz.map((q, j) => `<button type="button" class="${S.won[j] ? 'ok' : 'no'}" data-ear="again" data-v="${j}">${S.won[j] ? I.ok : I.no}<span class="n">${esc(two(q.p))}</span><span class="r">${tr('다시 듣기', 'Listen again')}</span><span class="sr">${S.won[j] ? tr('맞힘', 'Right') : tr('틀림', 'Wrong')}</span></button>`).join('')}</div><div class="btns"><button class="btn" type="button" data-ear="restart">${tr('처음부터 다시', 'Start over')}</button></div></div><div><canvas class="ecard" role="img" aria-label="${tr('결과 그림', 'Result picture')}"></canvas><div class="btns"><button class="btn ${send ? '' : 'gold'}" type="button" data-ear="save">${I.save}${tr('그림 저장', 'Save picture')}</button>${send ? `<button class="btn gold" type="button" data-ear="send">${I.share}${tr('보내기', 'Share')}</button>` : ''}</div></div></div></div>`; }
  };
  const nob = (s) => `<span style="white-space:nowrap">${s}</span>`, few = (n) => COUNT[n] || String(n);
  const headline = (n, N) => (n === N ? tr(`${few(N)} 짝을 모두 알아들었습니다.`, `You heard all ${N} pairs.`) : n ? tr(`${few(N)} 짝 가운데 ${nob(`${few(n)} 짝을`)} 알아들었습니다.`, `You heard ${n} of ${N} pairs.`) : tr('이번에는 모두 헷갈렸습니다.', 'They all fooled you this time.'));
  function show(v) { S.view = v; S.run++; hush(); box().innerHTML = `<div class="lib ear">${V[v]()}</div>`; const h = box().querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } if (v === 'r') card(box().querySelector('.ecard')); kickEar(); }

  // ----- 무대: 어두운 데서 소리만 들리고, 답을 고르면 불이 켜진다 -----
  const rgba = (c, a) => `rgba(${[1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)).join(',')},${a})`;
  function pool(g, x, y, rx, ry, a, c) { g.save(); g.translate(x, y); g.scale(1, ry / rx); const r = g.createRadialGradient(0, 0, 0, 0, 0, rx); r.addColorStop(0, rgba(c, a)); r.addColorStop(1, rgba(c, 0)); g.fillStyle = r; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore(); }
  function beam(g, x, y, w, a, c) { const l = g.createLinearGradient(0, 0, 0, y); l.addColorStop(0, rgba(c, a)); l.addColorStop(1, rgba(c, a * 0.25)); g.fillStyle = l; g.beginPath(); g.moveTo(x - w * 0.12, 0); g.lineTo(x + w * 0.12, 0); g.lineTo(x + w * 0.62, y); g.lineTo(x - w * 0.62, y); g.closePath(); g.fill(); }
  function fit(c) { const d = Math.min(3, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return g; }
  const WIDE = new Set(['ajaeng', 'gayageum', 'geomungo', 'daegeum']); // 옆으로 긴 악기는 반쪽 무대를 넘지 않게 조금 작게
  function frame(now) {
    S.raf = 0; const c = S.on && box().querySelector('.est canvas'); if (!c) return; const still = calm(), t = still ? 0 : now / 1000, g = fit(c), W = c.clientWidth, H = c.clientHeight, lit = S.view === 'a', q = S.quiz[S.i];
    q.sides.forEach((x, j) => {
      const live = S.side === j, col = lit ? CAT[x.inst].tone : '#fff1d6', X = W * (j ? 0.75 : 0.25), base = H - 96, s = Math.min(W * 0.215, (base - 20) * 0.44), y = base - s * 0.98 - 4, [a0, age, k] = live ? level(x.clip, player.currentTime) : [0, 9, 0], a = live && still ? 0.5 : a0;
      beam(g, X, base, s * 1.5, live ? 0.17 : lit ? 0.085 : 0.055, col); pool(g, X, base, s * 1.35, s * 0.3, (live ? 0.34 : 0.13) + 0.1 * a, col);
      if (lit) { window.FullStage.one(g, x.inst, X, y, s * (WIDE.has(x.inst) ? 0.84 : 1), col, a, t, { m: S.side < 0 || live ? 1 : 0.55, idle: 0.62, lit: 1, k, n: live && !still ? { t: t - age, e: t - age + 0.7, v: 0.9, n: 60 } : null, px: 1.5 }); return; }
      if (live) { g.lineWidth = 1.5; g.strokeStyle = '#fff1d6'; for (let i = 0; i < 4; i++) { const f = still ? (i + 0.5) / 4 : (t * 0.8 + i / 4) % 1; g.globalAlpha = (1 - f) * 0.55 * (0.35 + a); g.beginPath(); g.arc(X, y + s * 0.1, s * (0.42 + f * 0.72), 0, TAU); g.stroke(); } }
      g.globalAlpha = live ? 1 : 0.6; g.fillStyle = '#eef1f6'; g.font = `700 ${Math.round(s * 0.62)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SIDE[j], X, y + s * 0.12); g.globalAlpha = 1;
    });
    if (!still) S.raf = requestAnimationFrame(frame);
  }
  function kickEar() { if (!S.raf && S.on) S.raf = requestAnimationFrame(frame); }
  ['play', 'pause', 'ended'].forEach((n) => player.addEventListener(n, kickEar)); window.addEventListener('resize', () => { if (!S.on) return; if (S.view === 'r') card(box().querySelector('.ecard')); kickEar(); });

  // ----- 결과 그림. 이름도 날짜도 넣지 않는다 -----
  function paint(g, W, H) {
    const u = W / 360, n = S.won.filter(Boolean).length, N = S.quiz.length, gap = Math.min(50, 250 / N), text = (s, x, y, z, w, c, al = 'left') => { g.textAlign = al; g.fillStyle = c; let q = z; do { g.font = `${w} ${q * u}px ${FONT}`; q -= 1; } while (g.measureText(s).width > 308 * u && q > 9); g.fillText(s, x * u, y * u); };
    g.fillStyle = '#0a0c12'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle';
    S.quiz.forEach(({ p }, j) => { const y = (134 + j * gap) * u, on = S.won[j]; [p.a, p.b].forEach((x, z) => { const X = (z ? 298 : 62) * u, c = CAT[x.inst].tone; if (on) pool(g, X, y + 4 * u, 44 * u, 22 * u, 0.3, c); window.FullStage.one(g, x.inst, X, y, 21 * u, c, on ? 0.4 : 0, 1, { idle: on ? 0.6 : 0.28, lit: on ? 1 : 0, k: 1, px: Math.max(1, W / 420) }); }); const s = two(p); g.font = `600 ${15 * u}px ${FONT}`; const m = g.measureText(s).width; g.textAlign = 'center'; g.fillStyle = on ? '#eef1f6' : '#76809a'; if (m > 150 * u) g.font = `600 ${15 * u * 150 * u / m}px ${FONT}`; g.fillText(s, W / 2, y); });
    g.textBaseline = 'alphabetic'; text(say(n === N ? S.set.all : S.set.title), 26, 54, 27, 700, '#eef1f6'); text(tr(`${few(N)} 짝 가운데 ${n === N ? few(N) : n ? few(n) : '영'} 짝`, `${n} of ${N} pairs`), 26, 80, 15, 600, '#e8b86d'); text(tr('룸포니 귀 뜨기', 'Roomphony ear quiz'), 26, 424, 13, 500, '#98a2b3'); text('roomphony.com', 334, 424, 13, 500, '#98a2b3', 'right');
  }
  function card(c) { if (!c || !c.clientWidth) return; paint(fit(c), c.clientWidth, c.clientHeight); }
  const file = () => new Promise((ok, no) => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; paint(c.getContext('2d'), 1080, 1350); c.toBlob((b) => (b ? ok(new File([b], 'roomphony-ear.png', { type: 'image/png' })) : no(new Error('png'))), 'image/png'); });
  const canSend = () => { try { return matchMedia('(pointer:coarse)').matches && Boolean(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch (e) { return false; } };
  async function save() { try { const f = await file(), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); } catch (e) { toast(tr('그림을 만들지 못했습니다.', 'Could not make the picture.')); } }

  // ----- 열고 닫기 -----
  async function load() {
    const run = ++S.run; show('wait'); const mine = S.run;
    try { if (!S.set) { const r = await fetch('/ear/pairs.json'); if (!r.ok) throw new Error(`${r.status}`); const d = await r.json(); S.set = d.sets[0]; S.set.pairs = S.set.pairs.filter((p) => CAT[p.a.inst] && CAT[p.b.inst]); } await Promise.all(S.set.pairs.flatMap((p) => [get(p.a.clip), get(p.b.clip)])); } catch (e) { console.warn(tr('귀 뜨기', 'Ear quiz'), run, e); if (S.on && S.run === mine) show('bad'); return; }
    if (S.on && S.run === mine) start();
  }
  function start() { S.quiz = plan(S.set.pairs, S.seed === null ? Math.random : dice(S.seed)); S.i = 0; S.won = []; S.again = false; show('q'); }
  function open(seed = null) { if (S.on) return; if (state.playing) audioEl.pause(); S.on = true; S.seed = seed; box().innerHTML = '<div class="lib"></div>'; openSheet('sheet-ear'); load(); }
  function close() { if (!S.on) return; S.on = false; S.run++; hush(); if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; closeSheet('sheet-ear'); box().innerHTML = ''; }
  const act = {
    close: () => { if (S.again) { S.again = false; show('r'); } else close(); }, load, play: (v) => { if (S.side === Number(v) && !player.paused) hush(); else play(Number(v)); }, both: () => play(0, true),
    pick: (v) => { S.won[S.i] = Number(v) === S.quiz[S.i].right; show('a'); }, next: () => { if (S.again) { S.again = false; show('r'); } else if (S.i < S.quiz.length - 1) { S.i++; show('q'); } else show('r'); },
    again: (v) => { S.i = Number(v); S.again = true; show('a'); }, restart: () => { S.seed = null; start(); }, save, send: async () => { try { await navigator.share({ files: [await file()] }); } catch (e) { if (e.name !== 'AbortError') save(); } }
  };
  document.addEventListener('click', (e) => { const b = S.on && e.target.closest('#sheet-ear [data-ear]'); if (b) act[b.dataset.ear](b.dataset.v); });
  function key(e) { if (!S.on) return false; if (e.key === 'Escape') act.close(); else if (S.view === 'q' || S.view === 'a') { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); play(e.key === 'ArrowLeft' ? 0 : 1); } } if (e.key === ' ' && e.target.tagName !== 'BUTTON') e.preventDefault(); return true; }

  // 사진이 아직 없는 국악기는 무대 그림으로 보인다(app.js 의 photo). 한 번 그려 두고 다시 쓴다
  function pic(id) { if (!pics.has(id)) { const c = document.createElement('canvas'); c.width = 690; c.height = 600; window.FullStage.one(c.getContext('2d'), id, 345, 300, 250, CAT[id].tone, 0.62, 0.3, { lit: 1, k: 1, px: 5.5 }); pics.set(id, c.toDataURL('image/png')); } return pics.get(id); }
  const row = () => `<div class="lrow"><button class="open" type="button" data-act="ear-open"><span class="lic ear">${I.ear}</span><span class="c"><span class="n">${tr('귀 뜨기', 'Ear quiz')}</span><span class="s">${tr('해금일까, 아쟁일까. 다섯 문제 2분', 'Haegeum or ajaeng? Five questions, two minutes')}</span></span></button></div>`;
  return { open, close, key, pic, row, plan, dice, get on() { return S.on; }, _: S, acts: { 'ear-open': () => open() } };
})();
