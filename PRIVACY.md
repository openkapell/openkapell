# 개인정보 안내 · Privacy

## 한국어

**룸포니는 들은 곡의 기록을 모으거나 보내지 않습니다.** 계정이 없고, 광고도 없습니다. 내 컴퓨터에 설치한 앱은 아무것도 세거나 보내지 않습니다. 웹 체험판은 방문 수를 세고, 알리기로 한 분이 하트를 누른 곡의 개수를 셉니다. 화면은 제 주소 말고 다른 곳으로 글을 보내지 못하게 막아 두었습니다.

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
- **좋아한 곡 알리기**는 켠 분만 해당합니다. 처음 하트를 누를 때 한 번 묻고, 답하지 않으면 꺼져 있습니다. 켜면 그때 누른 하트부터 곡의 이름을 룸포니에 보내고, 하트를 빼면 뺐다고 보냅니다. 받는 쪽에는 곡마다 날마다 누른 수와 뺀 수만 저장합니다. 접속 주소, 기기 정보, 누가 눌렀는지 알아볼 번호는 저장하지 않습니다. 한 곳에서 거듭 보내는 것을 막으려고 접속 주소를 메모리에서 잠깐 견주기만 합니다. 전에 누른 하트, 메모, 내가 연 곡 파일의 이름은 보내지 않습니다. 어떤 곡을 더하고 다듬을지 고르는 데 씁니다. **설정 → 내 기록 → 좋아한 곡 알리기**에서 언제든 끕니다. 이미 센 개수는 누구 것인지 알 수 없어 따로 찾아 지울 수 없습니다.
- 화면과 소리는 Cloudflare에서 받습니다. 다른 웹 페이지와 마찬가지로 Cloudflare는 접속 주소(IP)와 어떤 파일을 받았는지를 볼 수 있습니다. 저는 이름이나 메모를 받지 않습니다.
- 방문 수를 세려고 Cloudflare Web Analytics를 씁니다. `roomphony.app`에서 화면을 내보낼 때 Cloudflare가 넣습니다. 연 페이지, 들어온 곳, 나라, 기기와 브라우저 종류, 화면이 뜨는 속도를 봅니다. 속도를 재느라 처음 보인 가장 큰 그림(곡 표지일 수 있습니다)과 늦게 반응한 단추의 자리도 들어갑니다. 쿠키는 쓰지 않고, 들은 곡의 기록과 메모는 들어가지 않습니다.

### 바깥 링크
내가 바깥 링크(유튜브에서 찾기, 출처, 이용 조건)를 누를 때뿐입니다. 그때부터는 그 사이트의 방침을 따릅니다.

### 나누기 전에
**설정 → 내 기록 → 내보내기**로 만든 기록 파일에는 메모와 감상이 그대로 들어 있습니다. 남에게 줄 때 확인하세요.

## English

**Roomphony does not collect or send your listening history.** There are no accounts and no ads. The app installed on your computer counts and sends nothing. The web trial counts visits, and counts hearts from people who chose to share them. The app's pages are blocked from sending data to any address but their own.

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
- **Share your hearts** applies only if you turn it on. The trial asks once, the first time you give a piece a heart, and it stays off if you do not answer. Once it is on, the name of the piece is sent to Roomphony each time you give a heart, starting with that first one, and so is taking a heart back. Only the daily number of hearts given and taken back is stored for each piece. Your address, device details and anything that could identify you are not stored. To stop repeated sending from one place, the address is compared briefly in memory and never written down. Earlier hearts, memos and the names of piece files you opened are never sent. The counts help choose which pieces to add and improve. Turn it off at any time in **Settings → My records → Share your hearts**. Hearts already counted cannot be found and removed one by one, because nothing shows whose they were.
- The app and its sound come from Cloudflare. As with any website, Cloudflare can see the address you connect from (IP) and which files you fetched. I do not receive your name or memos.
- Visits are counted with Cloudflare Web Analytics, which Cloudflare adds when it serves the app from `roomphony.app`. It shows the page opened, where the visit came from, the country, the type of device and browser, and how fast the page loaded. To measure speed it also notes the largest picture first shown (which can be a cover) and the place of a button that was slow to respond. It uses no cookies, and your listening history and memos are never part of it.

### External links
Only when you press an external link (find on YouTube, sources, terms of use). From then on, that site's policy applies.

### Before you share
A records file made with **Settings → My records → Export** contains your memos and impressions as they are. Check it before you give it to someone.
