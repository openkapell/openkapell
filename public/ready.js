// 앱을 열 수 있는지 보고, 못 열면 까닭을 말한다. 새 판 알림과 홈 화면에 넣는 법도 맡는다 (2026-12-28 마루, 공개 준비 5걸음)
//  못 여는 때: ① 브라우저가 오래됨 ② 앱의 파일을 받지 못함 ③ 서버에 닿지 못함 ④ 곡이 하나도 없음. 전에는 넷 다 '불러오는 중'에서 멈춰 있었다
//  새 판: 앱을 켜 둔 채 며칠을 쓰면 옛 화면이 남는다. 다시 볼 때마다(10분에 한 번까지) 첫 화면의 app.js 주소를 견주고, 다르면 알린다. 저절로 바꾸지 않는다
// 가장 먼저 읽히고 오래된 브라우저에서도 읽혀야 한다: 이 파일은 옛 문법(var, function)으로만 쓰고, 다른 파일과 app.css 에 기대지 않는다
// 글은 아래 T 한곳에만 둔다. 두 언어를 함께 적는다(tutorial.js 와 같다). 시험: tools/ready_test.py
window.Ready = (function () {
  var EN = /^en/.test(document.documentElement.lang || ''), opened = false, broke = '', wall = null, bar = null, prompt = null, asked = 0, later = '';
  var T = EN ? {
    old: ['This browser is too old', 'Roomphony needs Chrome or Edge 113, Safari or iOS 16.4, or Firefox 121, or anything newer. Update your browser or your device, then open the app again.'], anyway: 'Open anyway',
    file: ['The app could not open', 'Some of its files did not arrive. Check your connection and try again.'], server: ['Could not reach the app’s computer', 'Check your internet connection. If the app runs on your own computer, make sure that computer is on.'], again: 'Try again',
    none: ['No music yet', 'Open a piece file (.orchestra) and you can listen right away.'], pick: 'Open a piece file',
    fresh: 'A new version is ready.', reload: 'Reload', wait: 'Later'
  } : {
    old: ['브라우저가 오래되었습니다', '룸포니는 크롬과 엣지 113, 사파리와 iOS 16.4, 파이어폭스 121부터 열립니다. 브라우저나 기기를 업데이트한 뒤 다시 열어 주세요.'], anyway: '그래도 열기',
    file: ['앱을 열지 못했습니다', '앱의 파일을 다 받지 못했습니다. 인터넷 연결을 확인하고 다시 열어 주세요.'], server: ['앱이 설치된 컴퓨터에 닿지 못했습니다', '인터넷 연결을 확인해 주세요. 내 컴퓨터에 설치했다면 그 컴퓨터가 켜져 있는지 봐 주세요.'], again: '다시 열기',
    none: ['아직 곡이 없습니다', '곡 파일(.orchestra)을 열면 바로 들을 수 있습니다.'], pick: '곡 파일 열기',
    fresh: '새 판이 나왔습니다.', reload: '새로 열기', wait: '나중에'
  };

  // ===== 기기에 맞는 틀 =====
  // 첫 그림 전에 정한다. app.js 가 읽힐 때까지 두면 폰 틀로 그렸다가 PC 틀로 통째로 옮겨 앉는다(2026-12-30: 화면 밀림 0.9). 그 뒤로는 app.js 의 applyLayout 이 맡는다
  function shape() { var w = window.innerWidth, h = window.innerHeight; return w >= 1240 && h >= 560 ? 'pc' : w > h && w >= 640 ? 'padL' : w >= 640 ? 'padP' : 'phone'; }
  document.body.setAttribute('data-layout', shape()); document.body.setAttribute('data-short', window.innerHeight < 500 ? '1' : '0');

  function make(tag, css, text) { var e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; }
  function reload() { location.reload(); }

  // ===== 못 여는 까닭 =====
  function stop(kind) {
    if (wall) { if (wall.kind === kind) return; clear(); }
    var L = T[kind], b, w = make('div', 'position:fixed;top:0;right:0;bottom:0;left:0;background:#0f1117;color:#f2f3f7;overflow:auto;padding:24px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif');
    var box = make('div', 'max-width:360px;margin:24vh auto 0'), h = make('h1', 'margin:0;font-size:22px;line-height:32px;font-weight:700;word-break:keep-all', L[0]), p = make('p', 'margin:12px 0 24px;font-size:16px;line-height:26px;color:#c3c8d6;word-break:keep-all', L[1]);
    b = make('button', 'height:48px;padding:0 24px;border:0;border-radius:12px;background:#e8b86d;color:#14161d;font-size:16px;font-weight:600;font-family:inherit;cursor:pointer', kind === 'old' ? T.anyway : kind === 'none' ? T.pick : T.again); b.type = 'button';
    b.onclick = kind === 'old' ? clear : kind === 'none' ? function () { document.getElementById('f-pkg').click(); } : reload;
    h.id = 'ready-t'; w.id = 'ready'; w.style.zIndex = kind === 'none' ? 15 : 2000; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'ready-t');
    box.appendChild(h); box.appendChild(p); box.appendChild(b); w.appendChild(box); document.body.appendChild(w); wall = { kind: kind, el: w }; b.focus();
  }
  function clear(kind) { if (!wall || (typeof kind === 'string' && wall.kind !== kind)) return false; wall.el.parentNode.removeChild(wall.el); wall = null; return true; }

  // 앱이 실제로 쓰는 것만 본다. 이름이나 판 번호로 가르지 않는다. 설명서의 '쓸 수 있는 기기'와 함께 고친다
  function able() {
    var S = window.CSS && CSS.supports, C = window.CanvasRenderingContext2D;
    return Boolean(S && CSS.supports('selector(:has(a))') && CSS.supports('color', 'color-mix(in srgb, red, blue)') && C && C.prototype.roundRect && Object.hasOwn && 'inert' in HTMLElement.prototype);
  }
  window.addEventListener('error', function (e) { // 앱을 여는 동안 난 것만 본다. 연 뒤의 작은 오류로 화면을 덮지 않는다
    if (opened) return; var t = e.target; if (t && t !== window && !/^(SCRIPT|LINK)$/.test(t.tagName || '')) return; broke = broke || 'file';
  }, true);
  window.addEventListener('load', function () { setTimeout(function () { if (!opened && broke && !wall) stop('file'); }, 1500); });
  if (!able()) stop('old');

  // ===== 새 판 =====
  function stamp(text) { var m = /\/app\.js\?v=([\w.-]+)/.exec(text); return m ? m[1] : ''; }
  function mine() { var s = document.querySelector('script[src*="/app.js?v="]'); return s ? stamp(s.getAttribute('src')) : ''; }
  function free() { return !document.fullscreenElement && !/(^| )(full|tiny)( |$)/.test(document.body.className) && !(window.Start && window.Start.on) && !(window.Tour && window.Tour.on); }
  function look() { // 서비스 워커의 저장본이 아니라 서버에 바로 묻는다(x-fresh)
    if (!opened || document.visibilityState !== 'visible' || navigator.onLine === false || Date.now() - asked < 600000) return Promise.resolve(''); asked = Date.now();
    return fetch('/', { cache: 'no-store', headers: { 'x-fresh': '1' } }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { var v = stamp(t); if (v && v !== mine() && v !== later) tell(v); return v; }).catch(function () { return ''; });
  }
  function tell(v) {
    if (bar) return; if (!free()) { asked = 0; return; } // 전체 화면이나 안내 중에는 다음에
    bar = make('div', ''); bar.id = 'fresh'; bar.setAttribute('role', 'status'); bar.appendChild(make('span', '', T.fresh));
    var go = make('button', '', T.reload), no = make('button', '', T.wait); go.type = no.type = 'button'; go.className = 'g'; go.onclick = reload; no.onclick = function () { later = v; hide(); }; bar.appendChild(no); bar.appendChild(go); document.body.appendChild(bar);
  }
  function hide() { if (bar) bar.parentNode.removeChild(bar); bar = null; }

  // ===== 홈 화면에 넣기 =====
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); prompt = e; if (opened && window.state && state.lib && state.lib.view === 'settings') window.renderLibrary(); });
  window.addEventListener('appinstalled', function () { prompt = null; });
  function installed() { return navigator.standalone === true || Boolean(window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
  function where() { var u = navigator.userAgent; return /iPhone|iPod/.test(u) || /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(u) ? 'android' : /Firefox\//.test(u) ? 'none' : /Edg\/|Chrome\//.test(u) ? 'chrome' : /Safari\//.test(u) ? 'mac' : 'none'; }

  return {
    done: function () { opened = true; asked = Date.now(); if (wall && wall.kind !== 'old') clear(); document.addEventListener('visibilitychange', look); setInterval(look, 1800000); },
    shape: shape, stop: stop, clear: clear, able: able, look: function () { asked = 0; return look(); },
    installed: installed, where: where, canInstall: function () { return Boolean(prompt); }, install: function () { if (!prompt) return; var p = prompt; prompt = null; p.prompt(); }
  };
})();
