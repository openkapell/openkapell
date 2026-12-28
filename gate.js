// 문지기 (2026-12-27): 다른 웹 화면이 이 서버에 적거나, 지우거나, 읽지 못하게 한다. 모든 요청이 길을 고르기 전에 여기를 먼저 지난다.
// 왜: 앱에는 로그인이 없고 이 컴퓨터 안에서만 열려 있다. 그러나 같은 컴퓨터의 브라우저에 열린 남의 화면도 이 주소로 요청을 보낼 수 있다.
//     가짜 표시가 심어지면 그것을 읽는 AI 가 주인의 부탁으로 알고 움직인다.
// 1. 이름: 주소가 숫자(127.0.0.1)이거나 localhost 이거나 data/hosts.json 에 적은 이름일 때만 답한다. 나쁜 사이트가 제 이름을 이 컴퓨터로 돌려놓는 공격(DNS rebinding)을 막는다
// 2. 보낸 곳: 브라우저가 붙이는 표시(Sec-Fetch-Site, Origin)를 본다. 다른 화면에서 온 것은 앱을 여는 링크만 받는다
// 3. 글의 종류: 허락을 묻지 않고 보낼 수 있는 꼴(text/plain, 양식)로는 아무것도 적지 못한다
// 4. 화면의 코드: 이 앱의 파일에 든 코드만 돈다(Content-Security-Policy). 곡 파일, 메모, 해설에 섞여 든 코드는 화면에 들어가도 돌지 않고, 화면이 바깥 주소로 글을 실어 보내지도 못한다
// 새 쓰는 주소를 만들어도 저절로 지켜진다. 읽는 주소(GET)는 무엇도 바꾸지 않아야 한다. 시험: tools/gate.test.js, tools/gate_attack.py
const fs = require('fs'), net = require('net');

const HEAD = {
  'X-Content-Type-Options': 'nosniff', // 적힌 종류대로만 다룬다
  'X-Frame-Options': 'SAMEORIGIN', // 남의 화면의 틀 안에 들어가지 않는다(걷기 화면은 앱이 제 틀에 넣는다)
  'Cross-Origin-Resource-Policy': 'same-origin', // 남의 화면이 스크립트, 그림, 소리를 끌어다 쓰지 못한다
  'Referrer-Policy': 'same-origin', // 바깥 링크로 나갈 때 이 앱의 주소를 알리지 않는다
};
// 코드는 이 앱의 파일만. 글을 코드로 바꾸는 것(eval, new Function)도 막는다. 모양(style)은 화면이 그때그때 적으므로 연다
const RULE = (code) => `default-src 'self'; script-src 'self'${code}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'`;
const STRICT = RULE(''), OLD = RULE(" 'unsafe-inline'"), OLDPAGES = new Set([]); // 화면 안에 코드를 적은 화면. 없다
const SIMPLE = /^\s*(text\/plain|application\/x-www-form-urlencoded|multipart\/form-data)\s*(;|$)/i;

const API = /^\/+api(\/|$)/i, plain = (u) => { try { return decodeURIComponent(new URL(u, 'http://x').pathname); } catch (_) { return '/api/'; } }; // 서버와 같은 방법으로 주소를 푼다. /%61pi/store 도 /api/store 다. 못 푸는 주소는 막는 쪽으로

module.exports = function openGate({ file }) {
  const names = () => { try { const x = JSON.parse(fs.readFileSync(file, 'utf8')); return Array.isArray(x) ? x.map((n) => String(n).toLowerCase()) : []; } catch (_) { return []; } }; // 없거나 깨졌으면 이 컴퓨터 안에서만. 고치면 다시 켜지 않아도 된다
  const known = (host) => {
    const m = /^(?:\[([0-9a-f:.]+)\]|([a-z0-9._-]+))(?::\d{1,5})?$/.exec(host); if (!m) return false;
    return m[1] ? net.isIPv6(m[1]) : net.isIPv4(m[2]) || m[2] === 'localhost' || names().includes(m[2]);
  };

  // 받아도 되면 null, 아니면 [상태, 까닭]
  function why(req) {
    const h = req.headers, host = String(h.host || '').toLowerCase(), site = h['sec-fetch-site'], from = h.origin, writing = req.method !== 'GET' && req.method !== 'HEAD';
    if (!known(host)) return [403, '모르는 이름으로 온 요청입니다. 다른 기기에서 쓰려면 data/hosts.json 에 그 이름을 적어 주세요.'];
    const away = (site !== undefined && site !== 'same-origin' && site !== 'none') || (from !== undefined && String(from).toLowerCase().replace(/^https?:\/\//, '') !== host);
    if (writing) {
      if (away || site === 'none') return [403, '다른 화면에서 보낸 요청은 받지 않습니다.'];
      if (SIMPLE.test(h['content-type'] || '') || (!h['content-type'] && site === undefined && from === undefined)) return [415, '받지 않는 종류의 글입니다.'];
    } else if (away && !(h['sec-fetch-mode'] === 'navigate' && h['sec-fetch-dest'] === 'document' && !API.test(req.url) && !API.test(plain(req.url)))) return [403, '다른 화면에서 보낸 요청은 받지 않습니다.'];
    return null;
  }

  // 막았으면 true. 답은 여기서 보낸다
  return function gate(req, res) {
    for (const [k, v] of Object.entries(HEAD)) res.setHeader(k, v);
    res.setHeader('Content-Security-Policy', OLDPAGES.has(String(req.url).split('?')[0]) ? OLD : STRICT);
    const no = why(req); if (!no) return false;
    const b = Buffer.from(JSON.stringify({ ok: false, error: no[1] })); res.writeHead(no[0], { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': b.length, Connection: 'close' }); res.end(req.method === 'HEAD' ? undefined : b); return true; // 몸통은 읽지 않고 끊는다
  };
};
