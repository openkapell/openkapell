// 앱의 곡 자료(public/songs.js, texts/, library.js)를 화면과 같은 방법으로 읽어 window 꼴로 준다. 도구가 함께 쓴다. 쓰기 없음
//   const w = require('./tools/app-tables.js')();   w.Library, w.SONGS, w.ABOUT, w.DEFAULT_ESSAYS, w.BOWING
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = (root = path.join(__dirname, '..')) => {
  const w = { TextDecoder, console }, pub = path.join(root, 'public'), c = vm.createContext(w); w.window = w;
  for (const f of ['instruments-db.js', 'midi-parser.js', 'songs.js', 'library.js']) vm.runInContext(fs.readFileSync(path.join(pub, f), 'utf8'), c, { filename: f });
  return require(path.join(root, 'packages.js')).whole(pub, w);
};
