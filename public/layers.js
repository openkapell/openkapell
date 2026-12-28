// 표시를 적은 때마다 나누는 레이어 (2026-12-26 마루). 화면(marks.js)과 에이전트용 통로(../agent.js)가 같은 규칙을 쓴다.
// 규칙: 30분 넘게 쉬었다가 다시 적었거나, 그사이에 고침이 적혔으면 새 레이어다. store.json 에 적지 않고 볼 때마다 셈한다.
// 적은 때는 id 의 앞부분이다(밀리초를 36진수로). 옛 메모처럼 때를 알 수 없으면 0 이고, 가장 오래된 레이어에 모인다.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Layers = make(); })(typeof self === 'undefined' ? this : self, () => {
  const REST = 30 * 60e3, FROM = Date.UTC(2020, 0, 1);
  const made = (m) => { const t = parseInt(String(m.id || '').split('-')[0], 36); return t > FROM && t < Date.now() + 864e5 ? t : 0; };
  function split(list, fixedAt) { // fixedAt(m): 고침이 적힌 때(ms), 없으면 0. 새 레이어가 앞에 온다
    const L = [], F = list.map(fixedAt).filter(Boolean);
    for (const m of [...list].sort((a, b) => made(a) - made(b))) { const t = made(m), c = L[L.length - 1]; if (!c || t - c.last > REST || F.some((x) => x > c.last && x <= t)) L.push({ key: `L${t}`, at: t, last: t, ms: [m] }); else { c.ms.push(m); c.last = t; } }
    return L.reverse();
  }
  return { REST, made, split };
});
