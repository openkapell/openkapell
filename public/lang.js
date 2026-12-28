// 화면의 언어를 정한다 (2026-12-28 마루, 공개 준비 10걸음). 한국어와 영어 둘이다
//  고른 적이 없으면 기기를 따른다: 기기에 적힌 언어를 앞에서부터 보아 한국어나 영어가 먼저 나오는 쪽, 둘 다 없으면 영어. 설정의 '언어'에서 바꾸고, 바꾸면 화면을 새로 연다
//  글을 적는 법: 코드에서는 tr('저장', 'Save')처럼 두 언어를 쓰는 자리에 나란히, 셀 때는 tr.n(3, 'piece') → 3 pieces. 붙박이 글(index.html, walk.html)은 옆에 data-en(글), data-en-label(aria-label), data-en-title, data-en-href, data-en-content, 굵은 글씨가 든 글은 data-en-html 로 적는다
//  start.js, tutorial.js, ready.js 는 두 언어를 T 한곳에 모아 두었다. 곡과 작곡가의 영어 글은 packages/·people/ 에 있다. 빠뜨리면 tools/lang.test.js 가 알려 준다
// 가장 먼저 읽히고 오래된 브라우저에서도 읽혀야 한다: 옛 문법(var, function)으로만 쓴다(ready.js 와 같다)
(function () {
  var KEY = 'orchestra-lang', root = document.documentElement, pick = '', en = false, L, i, m;
  try { pick = localStorage.getItem(KEY) || ''; } catch (e) { pick = ''; }
  if (pick !== 'ko' && pick !== 'en') {
    pick = ''; en = true; L = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (i = 0; i < L.length; i++) { m = /^(ko|en)\b/i.exec(L[i]); if (m) { en = m[1].toLowerCase() === 'en'; break; } }
  } else en = pick === 'en';
  root.lang = en ? 'en' : 'ko';
  window.tr = function (ko, eng) { return en ? eng : ko; };
  window.tr.en = en; window.tr.pick = pick; window.tr.loc = en ? 'en-US' : 'ko-KR';
  window.tr.n = function (n, one, many) { return Number(n).toLocaleString('en-US') + ' ' + (Number(n) === 1 ? one : many || one + 's'); };
  window.tr.set = function (v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); return true; } catch (e) { return false; } }; // 못 적으면 false
  window.tr.said = function (s) { return s; }; // 서버가 한국어로 보낸 까닭. 영어 화면에서는 아래 SAID 의 글로 바꾼다
  if (!en) return;

  // 서버(server.js, kept.js, export.js, here.js)가 보내는 까닭의 영어. 서버에 새 글을 적으면 여기에도 적는다(tools/lang.test.js 가 빠진 것을 찾는다). 없는 글이면 한국어를 그대로 내지 않고 무난한 한 줄을 낸다
  var SAID = {
    "소리 묶음이 없습니다. 앱 폴더의 soundfonts 에 MuseScore_General.sf2 를 넣어 주세요": "The sound library is missing. Put MuseScore_General.sf2 in the soundfonts folder of the app.",
    "이 MIDI 악보의 박자 단위는 읽을 수 없습니다": "The time unit of this MIDI score cannot be read.",
    "올바른 표준 MIDI(.mid) 파일이 아닙니다": "This is not a standard MIDI (.mid) file.",
    "이미 내 음악에 있는 곡과 파일 이름이 같습니다. 이름을 바꿔 다시 넣어 주세요": "A piece in your music already uses this file name. Rename the file and add it again.",
    "악보를 찾을 수 없습니다": "The score was not found.",
    "올바른 유튜브 URL을 입력해 주세요": "Please enter a valid YouTube address.",
    "오디오 파일 추출에 실패했습니다": "Could not get the audio.",
    "음악 파일이 아닙니다. mp3, m4a, wav, ogg, flac 파일을 골라 주세요": "This is not a music file. Choose an mp3, m4a, wav, ogg or flac file.",
    "메모 저장은 앱 화면에서만 합니다. 에이전트는 /api/agent/memo 를 써 주세요": "Memos can only be saved from the app itself.",
    "메모 파일의 모양이 다릅니다": "The memo file has an unexpected format.",
    "메모 파일을 읽지 못했고 백업도 없습니다. data/store.json 을 확인해 주세요": "The memo file could not be read and there is no backup. Please check data/store.json.",
    "JSON만 받습니다": "Only JSON is accepted.",
    "읽을 수 없는 내용입니다": "The content could not be read.",
    "모르는 요청입니다": "Unknown request.",
    "곡 파일만 받습니다": "Only piece files are accepted.",
    "받은 파일이 비어 있습니다": "The file is empty.",
    "이미 내 음악에 있는 곡입니다": "This piece is already in your music.",
    "악보를 읽지 못했습니다": "The score could not be read.",
    "앞 파일의 크기가 잘못됐습니다": "The size of the first file is wrong.",
    "앱이 설치된 컴퓨터에서 파일을 확인하지 못했습니다": "The computer where the app is installed could not check the file.",
    "앱이 설치된 컴퓨터에 넣지 못했습니다": "It could not be added on the computer where the app is installed.",
    "곡 파일로 만들 수 없는 곡입니다": "This piece cannot be made into a piece file.",
    "악기별 소리가 없는 곡입니다": "This piece has no separate instrument sounds.",
    "곡 파일을 만들지 못했습니다": "The piece file could not be made.",
    "앱이 설치된 컴퓨터에서 파일을 만들지 못했습니다": "The computer where the app is installed could not make the file.",
    "파일을 치웠습니다. 앱에서 다시 내보내 주세요": "The file has been cleared away. Please export it again from the app.",
    "무엇을 묶을지 모르겠습니다": "It is not clear what to export.",
    "소리를 만들던 일꾼이 멈췄습니다": "The sound maker stopped.",
    "너무 오래 걸려 그만두었습니다": "It took too long, so it was stopped.",
    "구간이 맞지 않습니다": "The passage is not valid.",
    "이 곡은 아직 바꿀 수 없습니다": "This piece cannot be changed yet.",
    "바꾸는 법이 맞지 않습니다": "The way of changing it is not valid.",
    "바꾼 곳이 너무 많습니다": "There are too many changes.",
    "바꾼 곳이 겹칩니다": "Two changes overlap."
  };
  window.tr.said = function (s) {
    var k = String(s || '').replace(/^\s+|[\s.]+$/g, ''), m; if (!k) return '';
    if (SAID.hasOwnProperty(k)) return SAID[k];
    if ((m = /^파일이 너무 큽니다\(한도 (\d+)MB\)$/.exec(k))) return 'The file is too large (limit ' + m[1] + ' MB).';
    if ((m = /^정렬 실패: ([^가-힣]+)$/.exec(k))) return 'Could not line it up with the score: ' + m[1];
    return /[가-힣]/.test(k) ? 'The computer where the app is installed could not do this.' : String(s);
  };

  // 붙박이 글: 읽히는 대로 바꾸므로 한국어가 먼저 보였다 바뀌지 않는다
  var AT = { 'data-en-label': 'aria-label', 'data-en-title': 'title', 'data-en-href': 'href', 'data-en-content': 'content' }, eye = null;
  function put() {
    var E = document.querySelectorAll('[data-en]'), k, n, e, i;
    for (i = 0; i < E.length; i++) for (e = E[i], n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) { n.nodeValue = e.getAttribute('data-en'); e.removeAttribute('data-en'); break; }
    for (E = document.querySelectorAll('[data-en-html]'), i = 0; i < E.length; i++) if (E[i].nextSibling || document.readyState !== 'loading') { E[i].innerHTML = E[i].getAttribute('data-en-html'); E[i].removeAttribute('data-en-html'); } // 다 읽힌 다음에
    for (k in AT) for (E = document.querySelectorAll('[' + k + ']'), i = 0; i < E.length; i++) { E[i].setAttribute(AT[k], E[i].getAttribute(k)); E[i].removeAttribute(k); }
  }
  put(); if (window.MutationObserver) { eye = new MutationObserver(put); eye.observe(root, { childList: true, subtree: true }); }
  document.addEventListener('DOMContentLoaded', function () { if (eye) eye.disconnect(); put(); });
})();
