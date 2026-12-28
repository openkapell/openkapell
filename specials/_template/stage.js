// 빈 무대 · An empty stage
// node tools/new-stage.js <곡 piece> <무대 이름 name> 을 치면 이 파일이 public/special-<이름>.js 로 복사되고, 그 곡에 '스페셜 무대' 단추가 생깁니다. 그 파일을 고치고 새로고침하세요
// Run the command above: it copies this file to public/special-<name>.js and the piece gets a "Special stage" button. Edit that copy and reload
//
// 지킬 것 세 가지 · Three rules
// 1. 무대는 초를 모릅니다. t 는 곡의 첫 박부터 센 박입니다 · The stage never sees seconds; t counts beats from the start
// 2. 화면 전체를 1초에 세 번 넘게 번쩍이지 않습니다 · Never flash the whole screen more than three times a second
// 3. 그림은 코드로 그립니다. 소리와 악보는 건드리지 않습니다 · Draw with code; leave the sound and the score alone
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), rgba = (c, a) => `rgba(${rgb(c).join(',')},${a})`;
  const blend = (a, b, k) => `rgb(${rgb(a).map((v, i) => Math.round(mix(v, rgb(b)[i], k))).join(',')})`;
  const from = (L, t) => { let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m].t < t) a = m + 1; else b = m; } return a; }; // t 박부터의 첫 음표 · first note at or after beat t

  // ── 여기부터 바꿔 보세요: 장면 · Start here: scenes ──
  // [곡의 어디(0 처음, 1 끝), 하늘, 땅] 사이는 저절로 이어집니다 · [where in the piece (0 start, 1 end), sky, ground]; it blends in between
  const SCENES = [
    [0.00, '#0b1230', '#16203f'],
    [0.45, '#2a1a45', '#2b2140'],
    [0.80, '#5a2a2e', '#3a1f26'],
    [1.00, '#0d0f1a', '#141724']
  ];
  const RISE = 6;   // 음표가 떠오르는 박 수 · beats a note keeps rising
  const GLOW = 1.6; // 울린 뒤 빛이 남는 박 수 · beats the light stays after a note starts

  class Stage {
    // d.inst[i] = [id, 이름 name, 색 color, 줄 row(0 앞 front), 가장 낮은 음 lowest, 가장 높은 음 highest, 순서 order]
    // d.N = [{ t 시작 박 start, e 끝 박 end, i 악기 instrument, n 음높이 pitch, v 세기 velocity, s 0~1 사이의 고정된 난수 fixed random }]  t 순서 · sorted by t
    constructor(d, W, H) {
      Object.assign(this, { d, W, H }); this.last = Math.max(1, ...d.N.map((n) => n.e)); this.loud = Math.max(1e-6, ...d.N.map((n) => n.v));
      const rows = [...new Set(d.inst.map((c) => c[3]))].sort((a, b) => a - b), gap = Math.min(H * 0.13, H * 0.42 / rows.length);
      this.seat = d.inst.map((c) => { // 자리: 앞줄이 아래 · seats: the front row is at the bottom
        const r = rows.indexOf(c[3]), mates = d.inst.filter((x) => x[3] === c[3]), w = Math.min(W * mix(0.94, 0.72, r / rows.length) / mates.length, W * 0.3);
        return { x: W / 2 + (mates.indexOf(c) - (mates.length - 1) / 2) * w, y: H * 0.88 - r * gap, w, r: Math.min(w * 0.3, gap * 0.3, H * 0.045) };
      });
    }

    // 누를 수 있는 자리. x, y 는 가운데이고 44px 보다 작으면 손가락으로 누르기 어렵습니다 · Places to press; x, y is the middle. Under 44px is hard to tap
    spots() { return this.seat.map((s, i) => ({ i, x: s.x, y: s.y, w: Math.max(44, s.w), h: Math.max(44, s.r * 3) })); }

    // 1초에 60번 불립니다. t 지금 박, f 고른 악기의 번호(없으면 -1) · Called 60 times a second. t: the beat now, f: the chosen instrument, or -1
    draw(g, t, f) {
      const { d, W, H } = this;
      this.sky(g, clamp(t / this.last, 0, 1));

      // 지금 울리는 음과 방금 울린 음 · notes sounding now and a moment ago
      const light = d.inst.map(() => 0);
      for (let k = from(d.N, t - 64); k < d.N.length && d.N[k].t <= t; k++) { // 64박보다 긴 음은 없다고 봅니다 · no note is longer than 64 beats
        const n = d.N[k], c = d.inst[n.i], s = this.seat[n.i], age = t - n.t, dim = f < 0 || f === n.i ? 1 : 0.15, v = n.v / this.loud;
        light[n.i] = Math.max(light[n.i], (t < n.e ? 0.45 : 0) * v * dim, v * dim * clamp(1 - age / GLOW, 0, 1));
        if (age > RISE) continue;
        const up = age / RISE, high = (n.n - c[4]) / Math.max(1, c[5] - c[4]); // 높은 음일수록 오른쪽에서 더 높이 · higher notes go further right and up
        g.fillStyle = rgba(c[2], (1 - up) * 0.85 * dim); g.beginPath();
        g.arc(s.x + (high - 0.5) * s.w * 0.7 + Math.sin(age * 1.3 + n.s * 6.28) * 6 * up, s.y - s.r - up * H * mix(0.18, 0.4, high), mix(2, 5.5, v) * (1 - up * 0.5), 0, 6.29); g.fill();
      }
      this.seat.forEach((s, i) => this.player(g, s, d.inst[i], light[i], f < 0 || f === i));
    }

    sky(g, p) { // 배경. p 는 곡의 어디쯤인지 0~1 · background; p is how far into the piece, 0 to 1
      const { W, H } = this; let k = 1; while (k < SCENES.length - 1 && SCENES[k][0] < p) k++;
      const a = SCENES[k - 1], b = SCENES[k], m = clamp((p - a[0]) / (b[0] - a[0]), 0, 1), G = g.createLinearGradient(0, 0, 0, H);
      G.addColorStop(0, blend(a[1], b[1], m)); G.addColorStop(1, blend(a[2], b[2], m)); g.fillStyle = G; g.fillRect(0, 0, W, H);
    }

    player(g, s, c, on, clear) { // 연주자 하나. on 은 빛 0~1. 이 안을 고쳐 원 대신 무엇이든 그려 보세요 · one player; on is light 0 to 1. Draw anything you like instead of a circle
      if (on > 0.01) { const L = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 3.4); L.addColorStop(0, rgba(c[2], on * 0.55)); L.addColorStop(1, rgba(c[2], 0)); g.fillStyle = L; g.fillRect(s.x - s.r * 3.4, s.y - s.r * 3.4, s.r * 6.8, s.r * 6.8); }
      g.globalAlpha = clear ? 1 : 0.35; g.fillStyle = blend('#2a3040', c[2], 0.2 + on * 0.8); g.beginPath(); g.arc(s.x, s.y, s.r * (1 + on * 0.12), 0, 6.29); g.fill();
      let px = Math.min(14, Math.max(11, s.r * 0.6)); g.font = `600 ${px}px sans-serif`; const w = g.measureText(c[1]).width; if (w > s.w - 4) { px *= (s.w - 4) / w; g.font = `600 ${px}px sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = on > 0.2 ? '#ffffff' : '#b6bdca'; g.fillText(c[1], s.x, s.y + s.r * 1.25); g.globalAlpha = 1;
    }
  }

  window.Specials.add({
    id: 'my-stage', beats: 4, // 여기와 아래 두 줄은 도구가 채웁니다 · the tool fills in this line and the two below
    fits: (file) => file === 'my-piece.mid',
    ruler: [{ insts: ['piano'], at: [] }], // 그 악기의 모든 음이 놓인 박. 앱이 이것으로 연주의 빠르기를 읽습니다 · the beat of every note of that instrument; the app reads the tempo from it
    still: (d) => d.N[Math.floor(d.N.length * 0.6)].t + 0.2, // 움직임 줄이기를 켠 기기에 보일 한 장면 · the one picture for people who turned on Reduce Motion
    make: (d, W, H) => new Stage(d, W, H)
  });
})();
