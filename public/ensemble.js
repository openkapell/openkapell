// 고른 악기들만 함께 듣기 (2026-12-26 마루). 표시 화면(marks.js)이 쓴다. 한 대목을 되풀이하면서 악기를 넣고 뺀다.
// 크게 듣기 파일(solo-*.mp3)은 "완성본을 작게 깔고(c배) 그 악기만 키운 것"이다. 그대로 겹치면 완성본이 악기 수만큼 깔리고, 여린 악기도 센 악기와 같은 크기가 된다.
// 그래서 파일마다 완성본을 빼서 그 악기만 남기고, 완성본 속 크기(w배)로 되돌려 더한다. c 와 w 는 public/balance.json 에 곡마다 있다. 곡의 음원을 넣거나 바꾸면 tools/package/new.py 와 level.py 가 다시 적는다.
window.Ensemble = (() => {
  const RAW = 1105, heads = new Map(), voices = new Map(), wait = new Map(); // RAW: mp3 를 풀 때 앞에 붙는 표본 수(LAME)
  let table = null, ac = null, bus = null, wet = null, out = null, room = null, bytes = null;
  const P = { key: '', url: null, song: '', a: 0, b: 0, len: 1, on: false, t0: 0, off: 0, nodes: new Map(), ids: [], whole: false, g: 1, room: 0.15 };

  // ── 받기: 같은 자리의 mp3 조각만 받아 푼다. 조각은 프레임 단위로 세어 자르므로 파일끼리 표본까지 맞는다
  async function headOf(url) { // 비트율이 늘 같은 mp3 인지 보고, 소리가 시작하는 자리를 찾는다
    if (heads.has(url)) return heads.get(url); const x = await bytes(url, 0, 8191); let o = 0; if (x[0] === 73 && x[1] === 68 && x[2] === 51) o = 10 + (x[6] << 21 | x[7] << 14 | x[8] << 7 | x[9]);
    const br = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][x[o + 2] >> 4], sr = [44100, 48000, 32000][(x[o + 2] >> 2) & 3]; if (x[o] !== 255 || (x[o + 1] & 0xfe) !== 0xfa || !br || !sr) throw new Error(tr('자를 수 없는 소리', 'This sound cannot be split'));
    if (String.fromCharCode(...x.subarray(o, o + 200)).includes('Xing')) throw new Error(tr('비트율이 바뀌는 소리', 'The bit rate of this sound changes')); const fs = 144000 * br / sr, h = { o: o + Math.floor(fs) + ((x[o + 2] >> 1) & 1), fs, sr }; heads.set(url, h); return h;
  }
  const decode = (buf, sr) => new Promise((ok, no) => { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, q = new C(2, 128, sr).decodeAudioData(buf, ok, no); if (q && q.catch) q.catch(no); });
  async function raw(url, a, b) { // a~b초. from: 첫 표본이 파일의 몇 번째 표본인가
    const h = await headOf(url), n0 = Math.max(0, Math.floor((a * h.sr + RAW) / 1152) - 5), n1 = Math.ceil((b * h.sr + RAW) / 1152) + 2, x = await bytes(url, h.o + Math.floor(n0 * h.fs) - 2, h.o + Math.ceil((n1 + 1) * h.fs) + 2);
    const F = (s) => x[s] === 255 && (x[s + 1] & 0xfe) === 0xfa && x[s + 2] >> 4 && (x[s + 2] >> 4) < 15, size = (s) => Math.floor(h.fs) + ((x[s + 2] >> 1) & 1); let s = 0; while (s < 8 && !(F(s) && F(s + size(s)))) s++; if (s === 8) throw new Error(tr('조각의 시작을 찾지 못했습니다', 'Could not find where the clip begins'));
    let e = s, n = 0; while (n <= n1 - n0 && e + 3 < x.length && F(e) && e + size(e) <= x.length) { e += size(e); n++; }
    const d = await decode(x.slice(s, e).buffer, h.sr); return { sr: h.sr, from: (n0 + n) * 1152 - d.length, L: d.getChannelData(0), R: d.getChannelData(d.numberOfChannels - 1) }; // 푸는 쪽이 앞을 조금 버려도 맞게 끝에서부터 센다
  }
  const cut = (x, k0, n) => [x.L, x.R].map((c) => { const y = new Float32Array(n), i = k0 - x.from; for (let k = 0; k < n; k++) y[k] = c[i + k] || 0; return y; });
  function pack(ch, sr) { // 되풀이할 때 툭 소리가 나지 않게 양 끝을 6밀리초 재운다
    const n = ch[0].length, f = Math.round(sr * 0.006), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }); ch.forEach((y, c) => { for (let k = 0; k < f; k++) { y[k] *= k / f; y[n - 1 - k] *= k / f; } b.copyToChannel(y, c); }); return b;
  }
  const power = (ch) => { let e = 0; for (const y of ch) for (let k = 0; k < y.length; k += 5) e += y[k] * y[k]; return e * 5 / ch[0].length / 2; };
  function lagOf(s, m, c) { // 두 조각이 표본까지 맞는지 본다. 푸는 방식이 다른 브라우저에서 한 프레임 밀렸으면 되돌린다
    let best = [Infinity, 0]; for (const g of [0, 1152, -1152, 1105, -1105, 576, -576, 529, -529]) { let e = 0; for (let k = 2400; k < s[0].length - 2400; k += 11) { const d = s[0][k] - c * m[0][k + g]; e += d * d; } if (e < best[0] * 0.98) best = [e, g]; } return best[1];
  }
  function balance() { // 크기 표. 연결이 없으면 마지막에 받은 것
    if (!table) table = fetch('/balance.json', { cache: 'no-cache', headers: { 'x-fresh': '1' } }).then((r) => { if (!r.ok) throw new Error(`${tr(`표 ${r.status}`, `table ${r.status}`)}`); return r.json(); }).then((j) => { try { localStorage.setItem('orchestra-balance', JSON.stringify(j)); } catch (_) { /* 자리가 없다 */ } return j; }).catch(() => { table = null; try { return JSON.parse(localStorage.getItem('orchestra-balance')) || {}; } catch (_) { return {}; } });
    return table;
  }
  async function make(i, key) { // i 가 없으면 완성본
    const n = Math.round(P.len * 44100), a = P.a, b = P.b, u = P.url, song = P.song;
    if (!i) { const m = await raw(u(''), a, b), ch = cut(m, Math.round(a * m.sr) + RAW, n); return { ch: ch.map((y) => y.slice()), p: power(ch), buf: pack(ch, m.sr) }; }
    const [m, s, T] = await Promise.all([get('', key), raw(u(i), a, b), balance()]), t = T[song] || {}, c = (t.x && t.x[i]) || t.c || 0.2848, w = (t.w && t.w[i]) || 0.25, y = cut(s, Math.round(a * s.sr) + RAW, n), g = lagOf(y, m.ch, c), ch = y.map((z, q) => { const o = new Float32Array(n); for (let k = 0; k < n; k++) o[k] = w * (z[k] - c * (m.ch[q][k + g] || 0)); return o; });
    if (key === P.key && t.r !== undefined) P.room = t.r; return { ch, p: power(ch), buf: pack(ch, s.sr), lag: g };
  }
  function get(i, key = P.key) {
    if (voices.has(i)) return Promise.resolve(voices.get(i)); const k = `${key}|${i}`; if (wait.has(k)) return wait.get(k);
    const q = make(i, key).then((v) => { wait.delete(k); if (key === P.key) voices.set(i, v); return v; }, (e) => { wait.delete(k); throw e; }); wait.set(k, q); return q;
  }

  // ── 틀기: 모든 악기를 한 시계로 함께 돌리고, 들을 것만 크기를 올린다. 그래서 넣고 빼도 박이 어긋나지 않는다
  function hall(sr) { // 악기 파일에는 연주회장 울림이 없다. 2.1초 울림을 곡마다 모자란 만큼(표의 r) 더한다
    if (room) return room; const n = Math.round(sr * 2.4), r = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }); let z = 95; const rnd = () => { z = (z * 48271) % 2147483647; return z / 1073741823.5 - 1; };
    for (let c = 0; c < 2; c++) { const y = new Float32Array(n), k = 1 - Math.exp(-6.283 * 800 / sr), q = 1 - Math.exp(-6.283 * 90 / sr), pre = Math.round(sr * 0.024); let lo = 0, dc = 0, e = 0; for (let i = pre; i < n; i++) { const t = (i - pre) / sr; lo += (rnd() - lo) * k; dc += (lo - dc) * q; y[i] = (lo - dc) * Math.exp(-6.9 * t / 2.1) * (1 - Math.exp(-t / 0.028)); e += y[i] * y[i]; } e = Math.sqrt(e); for (let i = 0; i < n; i++) y[i] /= e; r.copyToChannel(y, c); } return (room = r);
  }
  function wake() { // 누른 순간에 깨워야 아이폰이 소리를 내 준다. 무음 스위치가 켜져 있어도 들리게 재생용이라고 알린다
    if (!ac) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) { /* 없는 브라우저 */ } ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); bus = ac.createGain(); const v = ac.createConvolver(); wet = ac.createGain(); v.normalize = false; v.buffer = hall(ac.sampleRate); wet.gain.value = P.room; bus.connect(out); bus.connect(v); v.connect(wet); wet.connect(out); out.connect(ac.destination);
    } if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  const phase = (t = ac.currentTime) => (((t - P.t0) % P.len) + P.len) % P.len;
  function spin(i, v, when, off) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = v.buf; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(i ? bus : out); s.start(when, off); P.nodes.set(i, { s, g, v: 0 }); }
  function level() { // 고른 악기들의 크기 비율은 완성본 그대로 두고, 함께 들리는 크기만 완성본만큼 올린다(15dB까지)
    const L = P.ids.filter((i) => voices.has(i)), m = voices.get(''); if (L.length && m) { const n = m.ch[0].length; let e = 0, pk = 0; for (let k = 0; k < n; k += 9) { let x = 0, y = 0; for (const i of L) { const c = voices.get(i).ch; x += c[0][k]; y += c[1][k]; } e += x * x + y * y; pk = Math.max(pk, Math.abs(x), Math.abs(y)); } e = e * 9 / n / 2; P.g = Math.max(1, Math.min(5.6, Math.sqrt(m.p / (e * 1.45 + 1e-12)), 0.8 / (pk + 1e-6))); }
    if (!P.on) return; const t = ac.currentTime, set = (g, v) => { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + 0.05); };
    for (const [i, v] of voices) if (!P.nodes.has(i)) { const at = t + 0.02; spin(i, v, at, phase(at)); } for (const [i, n] of P.nodes) set(n.g.gain, (i ? !P.whole && P.ids.includes(i) : P.whole) ? 1 : 0); set(bus.gain, P.g); set(wet.gain, P.room);
  }
  function set(song, a, b, url) { const key = `${song}|${a.toFixed(3)}|${b.toFixed(3)}`; if (key === P.key) return; quit(); voices.clear(); Object.assign(P, { key, song, a, b, len: b - a, url, off: 0, ids: [], whole: false, room: 0.15 }); }
  function want(ids, whole) { P.ids = [...ids]; P.whole = whole; level(); }
  function play(off = P.off) { if (P.on) return; wake(); const t = ac.currentTime + 0.03; P.t0 = t - Math.max(0, Math.min(P.len - 0.05, off)); P.on = true; for (const [i, v] of voices) spin(i, v, t, t - P.t0); level(); }
  function quit() { if (!P.on) return; P.off = phase(); P.on = false; const t = ac.currentTime; for (const n of P.nodes.values()) { n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(0, t + 0.03); n.s.stop(t + 0.04); } P.nodes.clear(); }
  function stop() { quit(); P.key = ''; voices.clear(); const c = ac; ac = null; if (c) { setTimeout(() => c.close().catch(() => {}), 600); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (_) { /* 없는 브라우저 */ } } }
  return { set, wake, want, play, pause: quit, stop, load: (i) => get(i), has: (i) => voices.has(i), now: () => P.a + (P.on ? phase() : P.off), get on() { return P.on; }, from(f) { bytes = f; }, _: P, _v: voices, _ac: () => ac, _out: () => out };
})();
