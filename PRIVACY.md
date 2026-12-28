# 개인정보 안내 · Privacy

## 한국어

**오픈카펠은 무엇을 듣는지 모으거나 보내지 않습니다.** 계정이 없고, 광고도 없습니다. 내 컴퓨터에 설치한 앱에는 방문을 세는 도구가 없고, 웹 체험판은 방문 수만 셉니다. 화면은 제 주소 말고 다른 곳으로 글을 보내지 못하게 막아 두었습니다.

### 내 컴퓨터에 설치했을 때
| 무엇 | 어디에 남나 |
|---|---|
| 메모, 표시, 감상, 즐겨찾기, 재생 목록 | 앱 폴더의 `data/store.json`. 사본은 `data/backup/`에 남습니다. 날마다 하나씩 120일치, 그리고 마지막에 저장한 것 하나 |
| 내가 넣은 곡과 녹음 | 앱 폴더의 `imports/`, `scores/`, `audio/` |
| 도구로 곡을 고치거나 뺄 때 앞의 것 | 앱 폴더의 `backup/` |
| '여기 바꾸기'로 만든 소리 | 앱 폴더의 `data/here/`. 미리 들은 것은 7일쯤 뒤에 치우고, 바탕이 되는 곡 전체의 소리는 남겨 둡니다. 저장한 내 버전은 `audio/`에 있습니다 |
| '곡 파일로 내보내기'로 만든 파일 | 앱 폴더의 `exports/app/`. 한 시간쯤 뒤에 치웁니다 |
| AI 에이전트가 고쳤다고 적은 것 | 앱 폴더의 `public/fixes.json` |
| 기기에 저장한 곡, 화면 설정, 언어. 연결이 끊겨도 열리도록 둔 메모와 목록의 사본(최대 7일치), 쓰던 감상, 찾은 말, 최근에 들은 곡 | 앱을 연 브라우저 안 |

- 앱 폴더 밖에는 남기지 않습니다. 앱 폴더와 브라우저의 사이트 데이터를 지우면 모두 없어집니다. 다른 기기에서도 열었다면 그 기기의 브라우저에도 메모의 사본이 있으니 거기서도 지우세요.
- 처음에는 이 컴퓨터에서만 열립니다. 다른 기기에서 열게 바꾸면([설치 안내](docs/install.md)) 같은 망에 있는 사람은 누구나 메모를 보고 고칠 수 있습니다. 로그인이 없습니다.
- **AI 에이전트를 쓰면** 그 AI는 곡과 메모를 읽을 수 있고, 읽은 내용은 그 AI를 만든 회사로 갈 수 있습니다. 앱이 보내는 것이 아니라 내가 시킨 AI가 읽는 것입니다. 그 회사의 방침을 확인하세요.

### 웹 체험판
- 메모, 즐겨찾기, 목록, 연 곡 파일, 저장한 곡, 설정은 모두 지금 쓰는 브라우저 안에만 있습니다. **설정 → 내 기록 → 모두 지우기**로 지웁니다.
- 화면과 소리는 Cloudflare에서 받습니다. 다른 웹 페이지와 마찬가지로 Cloudflare는 접속 주소(IP)와 어떤 파일을 받았는지를 볼 수 있습니다. 저는 이름이나 메모를 받지 않습니다.
- 방문 수를 세려고 Cloudflare Web Analytics를 씁니다. `openkapell.app`에서 화면을 내보낼 때 Cloudflare가 넣습니다. 연 페이지, 들어온 곳, 나라, 기기와 브라우저 종류, 화면이 뜨는 속도를 봅니다. 속도를 재느라 처음 보인 가장 큰 그림(곡 표지일 수 있습니다)과 늦게 반응한 단추의 자리도 들어갑니다. 쿠키는 쓰지 않고, 들은 곡의 기록과 메모는 들어가지 않습니다.

### 바깥 링크
내가 바깥 링크(유튜브에서 찾기, 출처, 이용 조건)를 누를 때뿐입니다. 그때부터는 그 사이트의 방침을 따릅니다.

### 나누기 전에
**설정 → 내 기록 → 내보내기**로 만든 기록 파일에는 메모와 감상이 그대로 들어 있습니다. 남에게 줄 때 확인하세요.

## English

**OpenKapell does not collect or send what you listen to.** There are no accounts and no ads. The app installed on your computer has no visit counter, and the web trial only counts visits. The app's pages are blocked from sending data to any address but their own.

### Installed on your computer
| What | Where it stays |
|---|---|
| Memos, marks, impressions, favorites, playlists | `data/store.json` in the app folder. Copies stay in `data/backup/`: one a day for 120 days, and one of the last save |
| Pieces and recordings you add | `imports/`, `scores/` and `audio/` in the app folder |
| What was there before a tool changed or removed a piece | `backup/` in the app folder |
| Sounds made with "Change this part" | `data/here/` in the app folder. Previews are cleared after about 7 days; the sound of the whole piece they are based on stays. Versions you save are in `audio/` |
| Files made with "Export as a piece file" | `exports/app/` in the app folder. They are cleared after about an hour |
| What an AI agent noted as fixed | `public/fixes.json` in the app folder |
| Pieces saved on a device, screen settings, language. Copies of your memos and lists (up to 7 days) so that the app opens without a connection, an impression you were writing, recent searches, recently played pieces | Inside the browser you opened the app in |

- Nothing is left outside the app folder. Delete the app folder and the site data in your browser, and everything is gone. If you also opened the app on another device, its browser has a copy of your memos too, so clear the site data there as well.
- At first the app opens only on this computer. If you let other devices open it ([install guide](docs/install.en.md)), anyone on the same network can read and change your memos. There is no login.
- **If you use an AI agent**, that AI can read your pieces and memos, and what it reads may go to the company that makes it. The app does not send it; the AI you asked does the reading. Check that company's policy.

### Web trial
- Memos, favorites, lists, piece files you opened, saved pieces and settings all stay inside the browser you are using. Remove them with **Settings → My records → Delete everything**.
- The app and its sound come from Cloudflare. As with any website, Cloudflare can see the address you connect from (IP) and which files you fetched. I do not receive your name or memos.
- Visits are counted with Cloudflare Web Analytics, which Cloudflare adds when it serves the app from `openkapell.app`. It shows the page opened, where the visit came from, the country, the type of device and browser, and how fast the page loaded. To measure speed it also notes the largest picture first shown (which can be a cover) and the place of a button that was slow to respond. It uses no cookies, and your listening history and memos are never part of it.

### External links
Only when you press an external link (find on YouTube, sources, terms of use). From then on, that site's policy applies.

### Before you share
A records file made with **Settings → My records → Export** contains your memos and impressions as they are. Check it before you give it to someone.
