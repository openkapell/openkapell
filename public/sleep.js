// 잠들기 타이머 (2026-12-24 마루): 정한 시간이 지나면 음악이 잦아드는 대목에서 멈춘다. '이 곡까지'도 고를 수 있다.
// 아이폰은 웹 앱이 소리 크기를 바꾸지 못하게 막는다(audioEl.volume 이 늘 1). 그래서 서서히 줄이는 대신 멈출 자리를 악보에서 고른다. 줄일 수 있는 기기에서는 마지막 8초를 함께 줄인다.
// 화면이 꺼지면 그리기 반복이 멈추므로 소리의 timeupdate 와 1초 시계로 잰다. 앱을 닫으면 타이머도 사라진다.
const Sleep = (() => {
  const MIN = [15, 30, 45, 60], LOOK = 60, FADE = 8, S = { at: 0, last: false, stop: null, min: 0 }; let timer = 0, wired = false;
  const on = () => Boolean(S.at || S.last), due = () => Boolean(S.at) && Date.now() >= S.at, left = () => Math.max(1, Math.ceil((S.at - Date.now()) / 60000));
  const label = () => (S.last ? tr('이 곡까지', 'This piece') : !S.at ? tr('잠들기', 'Sleep') : due() ? tr('곧 멈춤', 'Soon') : `${tr(`잠들기 ${left()}분`, `Sleep ${left()} min`)}`);
  const canFade = (() => { const a = document.createElement('audio'); a.volume = 0.5; return a.volume === 0.5; })();
  const button = () => `<button class="tg sleepb ${on() ? 'on' : ''}" type="button" data-act="sleep-open" aria-haspopup="dialog">${plIcon('M18 13.500A7.500 7.500 0 1 1 9 4a6 6 0 0 0 9 9.500z')}<span>${label()}</span></button>`;
  function paint() { document.querySelectorAll('.sleepb').forEach((b) => { b.classList.toggle('on', on()); b.querySelector('span').textContent = label(); }); }
  function quiet(from, to) { // from~to 초에서 소리가 가장 여린 자리. 비슷하면 앞쪽
    const N = (state.syncedNotes || (state.parsed && state.parsed.notes) || []).filter((n) => n.end > from - 1 && n.start < to + 1); let best = from, low = 1e9;
    for (let t = from; t <= to; t += 0.25) { let e = (t - from) * 0.01; for (const n of N) if (n.start < t + 0.4 && n.end > t - 0.1) e += ((n.velocity || 64) / 127) ** 2; if (e < low) { low = e; best = t; } }
    return best;
  }
  function tick() {
    if (!S.at) return; paint(); if (!due()) return;
    if (!state.playing) { if (audioEl.ended) return; if (held) release(); done(); return; } // 이미 멈춰 있었다. 막 끝난 참이면 ended()가 맡는다(멈춤 알림이 끝 알림보다 먼저 온다)
    const t = state.mode === 'recording' ? audioToMidi(audioEl.currentTime) : audioEl.currentTime, end = state.parsed ? state.parsed.durationSec : 0;
    if (!S.stop || S.stop.key !== curKey() || t < S.stop.from - 1) S.stop = { key: curKey(), from: t, t: end && end - t < 75 ? end + 9 : quiet(t + 3, t + LOOK) }; // 곧 끝나는 곡이면 끝까지
    const rest = S.stop.t - t; if (canFade && end + 9 !== S.stop.t) audioEl.volume = Math.max(0.02, Math.min(1, rest / FADE));
    if (rest <= 0.15) finish();
  }
  function finish() { audioEl.pause(); done(); toast(tr('잠들기 타이머로 멈췄습니다. 재생을 누르면 이어집니다.', 'Paused by the sleep timer. Press play to go on.'), 8000); }
  function done() { S.at = 0; S.last = false; S.stop = null; clearInterval(timer); timer = 0; audioEl.volume = 1; paint(); }
  function ended() { if (!S.last && !due()) return false; done(); toast(tr('잠들기 타이머로 멈췄습니다.', 'Paused by the sleep timer.'), 8000); return true; } // 곡이 끝났다. 여기서 멈출 때면 true
  function set(v) {
    done(); if (v === 'last') S.last = true; else if (Number(v)) { S.min = Number(v); S.at = Date.now() + S.min * 60000; timer = setInterval(tick, 1000); if (!wired) { wired = true; audioEl.addEventListener('timeupdate', () => { if (due()) tick(); }); } }
    paint(); toast(S.last ? tr('이 곡이 끝나면 멈춥니다.', 'Stops after this piece.') : S.at ? `${tr(`${S.min === 60 ? tr('1시간', '1 hour') : `${tr(`${S.min}분`, `${S.min} min`)}`} 뒤, 음악이 잦아드는 대목에서 멈춥니다.`, `Stops in ${S.min === 60 ? tr('1시간', '1 hour') : `${tr(`${S.min}분`, `${S.min} min`)}`}, where the music quiets down.`)}` : tr('타이머를 껐습니다.', 'The timer is off.'), 2600);
  }
  function open() {
    const item = (v, n, now, sub = '') => `<button class="mi sorti" type="button" data-act="sleep-set" data-v="${v}" aria-pressed="${now}"><span class="c"><span class="n">${n}</span>${sub ? `<span class="s">${sub}</span>` : ''}</span>${now ? plIcon(PI.check) : ''}</button>`, dur = state.parsed ? state.parsed.durationSec - state.t : 0;
    menuSheet(`<h2 class="mt">${tr('잠들기 타이머', 'Sleep timer')}</h2><p class="sleepn">${tr('시간이 되면 음악이 잦아드는 대목에서 멈춥니다.', 'Stops where the music quiets down once the time is up.')}</p>${MIN.map((m) => item(m, m === 60 ? tr('1시간', '1 hour') : `${tr(`${m}분`, `${m} min`)}`, Boolean(S.at) && S.min === m, S.at && S.min === m ? (due() ? tr('곧 멈춥니다', 'Stopping soon') : `${tr(`${left()}분 남음`, `${left()} min left`)}`) : '')).join('')}${item('last', tr('이 곡까지', 'This piece'), S.last, dur > 1 ? `${tr(`${mm(dur)} 남음`, `${mm(dur)} left`)}` : '')}${on() ? `<button class="mi del" type="button" data-act="sleep-set" data-v="off"><span class="n">${tr('타이머 끄기', 'Turn off the timer')}</span></button>` : ''}`, tr('잠들기 타이머', 'Sleep timer'));
  }
  return { on, due, label, button, open, set, ended, tick, quiet, state: S, canFade };
})();
