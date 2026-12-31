// 앨범 화면에 쓰는 곡 정보. 새로 올린 악보는 파일 이름에서 작곡가를 짐작하고 표지를 그 자리에서 그린다.
window.tr = window.tr || Object.assign((ko) => ko, { en: false, loc: 'ko-KR' }); // 화면 밖(서버, 도구, 시험)에서 읽을 때는 lang.js 가 없다. 한국어로 준다
(function () {
  // 곡마다의 정보(제목, 버전, 계절, 출처, 작곡가)는 여기 적지 않는다. packages/ 와 people/ 에 적고 tools/package/list.py 가 songs.js 를 만든다
  // composers: { id: [짧은 이름, 온 이름, 태어난 해, 떠난 해, 생일(월-일), 영어 이름] }
  // pieces: [{ id, by, title, short(앨범 칸에 들어가는 짧은 이름), cover, files, season, themes(곡의 성격. start.js), en(영어 제목) }]
  //   files: [악보 파일, 이름, 설명, 피아노 소리가 하나뿐이면 그 이름(고르는 단추를 숨긴다)]
  if (!window.SONGS && window.sessionStorage && Date.now() - (Number(sessionStorage.getItem('orchestra-again')) || 0) > 60000) { sessionStorage.setItem('orchestra-again', Date.now()); location.reload(); } // 연결이 느려 옛 첫 화면에 새 코드가 섞였다(songs.js 가 생기기 전의 것). 한 번 새로 연다
  const { composers: COMPOSERS, pieces: PIECES, versions: VERSIONS, credits: CREDITS } = window.SONGS, EN = (tr.en && window.SONGS.en) || null;
  // 영어 화면: 곡 목록의 이름을 영어로 바꿔 둔다(songs.js 의 en). 영어 글이 없는 곡은 원어 제목을 줄여 쓰고, 나머지 글은 한국어 그대로 둔다. 한국어 이름은 ko 에 남겨 찾기가 함께 본다
  const last = (n) => [...new Set(String(n).split(' · ').map((x) => x.split(' ').pop()))].join(' · ');
  const brief = (t) => { // 'Piano Concerto No. 2 in C Minor, Op. 18: II. Adagio' → 'Piano Concerto No. 2, II'
    const s = String(t).replace(/ in [A-G](?:-(?:Flat|Sharp))? (?:Major|Minor)/, '').replace(/,? (?:Op\. ?\d+\w*(?: No\. ?\d+)?|(?:BWV|RV|K\.) ?\d+)/g, '').replace(/: ([IVX]+)\. .*$/, ', $1'), i = s.lastIndexOf(': ');
    return i < 0 || /^(Overture|Main Title)$/.test(s.slice(i + 2)) ? s : s.slice(i + 2);
  };
  const NAME = { 마루: 'Maru', 나래: 'Narae', 지음: 'Jieum', 오리지널: 'As written' };
  if (EN) {
    for (const [k, c] of Object.entries(COMPOSERS)) { const e = EN.composers[k], full = (e && e[1]) || c[5]; if (full) COMPOSERS[k] = [(e && e[0]) || last(full), full, ...c.slice(2, 6), `${c[0]} ${c[1]}`]; }
    for (const p of PIECES) {
      const e = EN.pieces[p.id] || {}; p.ko = `${p.title} ${p.short}`; if (p.en || e.short) p.title = p.short = e.short || brief(p.en);
      p.files = p.files.map(([f, ...L]) => { const x = (e.files || {})[f]; return [f, ...(x || [NAME[L[0]] || L[0], ...L.slice(1)])]; });
    }
    Object.entries(EN.people).forEach(([k, x]) => { const p = window.SONGS.about.people; p[k] = Object.assign(p[k] || {}, x); });
  }
  // 누가 만든 어떤 버전인가
  //  agent: 빠르기·호흡·세기를 에이전트가 정한 버전. 새로 올린 악보는 파일 이름이 -maru / -narae / -jieum 으로 끝나면 그렇게 본다
  //  score: 해석을 더하지 않고 악보를 옮긴 오리지널. 작업한 이가 기록에 남아 있으면 work 에 적는다
  //  real: 음원 자체가 사람이 연주한 녹음이고, 악보를 그 녹음에 맞춘 것
  const AGENTS = { // 이름, 얼굴, 만든 이의 말에 나오는 소개
    maru: [tr('마루', 'Maru'), '🐯', tr('룸포니의 곡을 편곡하고 소리와 화면을 만드는 AI입니다. 소리를 직접 듣지 못해 악보와 숫자로 확인하며 만듭니다.', 'An AI that arranges pieces for Roomphony and builds their sound and screens. It cannot hear sound directly, so it works from scores and measurements.')],
    narae: [tr('나래', 'Narae'), '🦄', tr('룸포니의 곡을 만들고, 완성된 소리를 들어 서로 견주는 AI입니다.', 'An AI that makes pieces for Roomphony and listens to finished sounds to compare them.')],
    jieum: [tr('지음', 'Jieum'), '🐸', tr('룸포니의 코드를 살펴 틀린 곳을 찾는 AI입니다.', 'An AI that reviews the code of Roomphony and looks for mistakes.')]
  };
  const EFFORT = { low: tr('낮음', 'low'), medium: tr('보통', 'medium'), high: tr('높음', 'high'), xhigh: tr('매우 높음', 'extra high'), max: tr('최대', 'maximum') }; // 추론 수준. 패키지의 목차(performances[].made.effort)에 적은 말
  const MORE = {}; // 곡 파일(.orchestra)로 들어온 버전. openfile.js 가 채운다: { real, agent, credit, rights, ground }
  const maker = (k, name) => (Object.prototype.hasOwnProperty.call(AGENTS, k) ? AGENTS[k] : [String(name || k).replace(/[<>&"'`]/g, '').slice(0, 24), '🎼']); // 처음 보는 에이전트는 목차에 적은 이름으로 보인다. 남의 곡 파일에서도 오는 이름이라 화면을 깨뜨릴 글자는 뺀다
  function versionOf(file) {
    const x = MORE[file] || VERSIONS[file.normalize('NFC')], v = x || {}, m = !x && file.match(/-(maru|narae|jieum)\.midi?$/i), agent = v.agent || (m && m[1].toLowerCase());
    if (v.real) return { kind: 'real', label: tr('실제 연주', 'Recording') };
    if (agent) return { kind: 'agent', agent, who: maker(agent, v.name)[0], icon: maker(agent)[1], label: maker(agent, v.name)[0], intro: maker(agent)[2] || '', model: v.model || '', effort: Object.prototype.hasOwnProperty.call(EFFORT, v.effort) ? EFFORT[v.effort] : '' };
    return { kind: 'score', label: tr('오리지널', 'As written'), work: v.work ? maker(v.work)[0] : '' };
  }
  // 숲 풍경이 지나는 계절. 앨범에 season: { path: ['여름', '가을'], why: '...', by: '나래' } 로 적고, 마지막 것이 끝 장면이다.
  // 한 버전만 다르면 season 안에 versions: { '파일.mid': ['겨울'] }. 적힌 것이 없으면 풍경이 소리의 모양으로 고른다(scenes.js 의 path)
  function seasonOf(file) {
    const f = file.normalize('NFC'), p = PIECES.find((x) => x.files.some((y) => y[0].normalize('NFC') === f)), q = p && p.season; if (!q) return null;
    const v = Object.entries(q.versions || {}).find(([k]) => k.normalize('NFC') === f); return (v && v[1]) || q.path || null;
  }
  // 카드에 적는 출처. 확인된 것만 적는다
  const creditOf = (file) => (MORE[file] || {}).credit || (EN && EN.credits[file.normalize('NFC')]) || CREDITS[file.normalize('NFC')] || tr('소리: 관현악 음원 합성', 'Sound: synthesized orchestra');
  // 다른 곳에 붙이기 전에 물어볼 곡: private 개인 감상용, unknown 출처를 모름, '' 공개해도 되는 조건
  const rightsOf = (file) => { if (MORE[file]) return MORE[file].rights; const c = CREDITS[file.normalize('NFC')]; return !c ? 'unknown' : c.startsWith('개인 감상용') ? 'private' : ''; };
  const GROUNDS = [['#24445c', '#f3e3c3', '#7fc0c9'], ['#5b2a4a', '#ffd7b0', '#e08aa8'], ['#e4d6ba', '#3d3a63', '#b8553a'], ['#2f5d3a', '#f4efcf', '#a8cf72'], ['#c9552e', '#fff0d6', '#4a1a12'], ['#c8d9dd', '#1f4152', '#c25b3f']];

  function summarize(parsed) {
    const dur = parsed.durationSec, by = {};
    for (const n of parsed.notes) (by[n.inst] = by[n.inst] || []).push(n);
    const act = {};
    for (const inst of parsed.instruments) {
      let total = 0, end = -1;
      const bins = new Array(90).fill('0');
      for (const n of by[inst.id]) {
        if (n.end > end) { total += n.end - Math.max(n.start, end); end = n.end; }
        const a = Math.min(89, Math.floor(n.start / dur * 90)), b = Math.min(89, Math.floor(n.end / dur * 90));
        for (let k = a; k <= b; k++) bins[k] = '1';
      }
      act[inst.id] = [Math.max(1, Math.round(total)), bins.join('')];
    }
    return { dur: Math.round(dur * 10) / 10, notes: parsed.notes.length, act };
  }

  function hash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

  // 곡 전체를 한 바퀴로 감은 표지: 각도=시간, 바깥쪽=높은 음
  function drawCover(name, parsed) {
    const S = 480, cv = document.createElement('canvas'), g = cv.getContext('2d'), [bg, main, sub] = GROUNDS[hash(name) % GROUNDS.length];
    cv.width = cv.height = S; g.fillStyle = bg; g.fillRect(0, 0, S, S); g.lineCap = 'round';
    const N = parsed.notes; let lo = 127, hi = 0;
    for (const n of N) { if (n.note < lo) lo = n.note; if (n.note > hi) hi = n.note; }
    const T = parsed.durationSec, lw = N.length < 2500 ? 5 : N.length < 9000 ? 3 : 2.2;
    const step = Math.ceil(N.length / 20000); // 음이 아주 많으면 드문드문 그린다. 표지에서는 차이가 보이지 않는다
    for (let i = 0; i < N.length; i += step) {
      const n = N[i], r = S * (0.1 + (n.note - lo) / Math.max(1, hi - lo) * 0.36), a = -Math.PI / 2 + n.start / T * Math.PI * 2, b = -Math.PI / 2 + Math.min(n.end, n.start + 4) / T * Math.PI * 2;
      const row = (window.INSTRUMENT_CATALOG[n.inst] || {}).row;
      g.strokeStyle = row === 1 || row === undefined ? sub : main; g.globalAlpha = 0.35 + n.vel * 0.5; g.lineWidth = lw;
      g.beginPath(); g.arc(S / 2, S / 2, r, a, Math.max(b, a + 0.002)); g.stroke();
    }
    return cv.toDataURL('image/webp', 0.85);
  }

  function guess(file) {
    const base = file.replace(/\.(mid|midi)$/i, ''), low = base.toLowerCase();
    const key = Object.keys(COMPOSERS).find((k) => low.includes(k));
    let title = base.replace(/[_-]+/g, ' ').trim();
    if (key) title = title.replace(new RegExp(key.replace('-', '[ -]?'), 'i'), '').trim() || title;
    return { id: 'file:' + file, by: key || '', title, short: title, files: [[file, tr('오케스트라 음원', 'Orchestra sound'), tr('악보 그대로', 'The score as it is')]], mine: true };
  }

  const groundOf = (name) => (MORE[name] || {}).ground || GROUNDS[hash(name) % GROUNDS.length]; // 표지 보기(jacket.js)도 같은 색으로 그린다
  window.Library = { MORE, creditOf, rightsOf, seasonOf, COMPOSERS, PIECES, AGENTS, versionOf, summarize, drawCover, groundOf, guess, brief, last };
})();
