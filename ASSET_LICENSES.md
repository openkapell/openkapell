# 소리와 그림의 이용 조건 · Asset licenses

코드는 [MIT](LICENSE)입니다. 이 글은 코드가 아닌 것, 곧 악보, 소리, 글, 사진, 글꼴의 조건을 하나씩 적은 것입니다. 이 폴더를 다시 나누거나 곡을 골라 쓸 때는 그 줄의 만든 이와 조건을 함께 적어 주세요.

The code is under the [MIT License](LICENSE). This page lists the terms of everything that is not code: scores, sounds, texts, photos and fonts. When you share this folder again or take a piece from it, credit the maker and include the terms listed on its row.

## 룸포니가 만든 것 · Made by Roomphony

| 무엇 · What | 어디 · Where | 만든 이 · By | 조건 · License |
|---|---|---|---|
| 해설, 곡 이야기, 작곡가 글, 표지 · Guides, stories, texts about composers, covers | `packages/*/about.*.json`, `story.*.json`, `cover.webp`, `people/*.json` | Roomphony (Jiwoong) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 설명서와 문서의 화면 그림 · Screen pictures in the manual and documents | `public/manual/`, `docs/*.webp` | Roomphony (Jiwoong)<br>그림 속 악기 사진은 아래의 조건 · Instrument photos inside follow the terms below | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 곡의 목차, 시각과 세기의 표, 계산으로 만든 홀 울림 · Manifests, tables of times and dynamics, the calculated hall sound | `manifest.json`, `parts.json`, `public/seats/` … | Roomphony | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| 무대 그림(코드로 그림) · Stage pictures (drawn by code) | `public/`, `specials/` | Roomphony | [MIT](LICENSE) |

## 곡마다 · Piece by piece

악보는 음을 그대로 쓰되 연주로 바꾸었습니다. 빠르기, 세기, 호흡은 룸포니가 정했습니다. 〈올드 랭 사인〉과 〈생일 축하 노래〉는 관현악 편곡도 새로 썼습니다. 여러 조건이 적힌 줄은 그 소리들을 섞은 것입니다.
We kept the notes of the scores and turned them into performances; Roomphony decided tempo, dynamics and breathing. For Auld Lang Syne and Happy Birthday to You we also wrote the orchestral arrangement. A line with several licenses is a mix of those sounds.

### 산속 마왕의 궁전에서 · In the Hall of the Mountain King
`packages/grieg-king/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Brandon Amaro (2022) | Public Domain | [imslp.org](https://imslp.org/wiki/Peer_Gynt_Suite_No.1,_Op.46_%28Grieg,_Edvard%29) | IMSLP #808246. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함)<br>IMSLP #808246. The notes were turned into a performance (we decided tempo, dynamics and breathing) |
| 소리 · Sound<br>힘찬 오케스트라 · Grand orchestra | VSCO 2 Community Edition: Sam Gossner, Simon Dalzell, Elan Hickler/Soundemote (CC0) · MuseScore_General: Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch (MIT) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [MIT](#mit) | [github.com](https://github.com/sgossner/VSCO-2-CE)<br>[ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) |  |
| 악기별 소리 · Single instruments<br>힘찬 오케스트라 · Grand orchestra | VSCO 2 Community Edition: Sam Gossner, Simon Dalzell, Elan Hickler/Soundemote (CC0) · MuseScore_General: Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch (MIT) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [MIT](#mit) | [github.com](https://github.com/sgossner/VSCO-2-CE)<br>[ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) | 완성본을 줄이고 한 악기를 앞세움<br>The full mix turned down, with one instrument brought forward |
| 자리 소리 · Seat sounds | VSCO 2 Community Edition: Sam Gossner, Simon Dalzell, Elan Hickler/Soundemote (CC0) · MuseScore_General: Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch (MIT) · MIT KEMAR head-related transfer functions: Bill Gardner, Keith Martin (MIT Media Lab) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [MIT](#mit), [MIT KEMAR](#mit-kemar) | [github.com](https://github.com/sgossner/VSCO-2-CE)<br>[ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/)<br>[sound.media.mit.edu](https://sound.media.mit.edu/resources/KEMAR.html) | 자리마다 따로 만든 소리<br>Made separately for each seat |
| 걷기와 자리 소리 · Walk and seat sounds | VSCO 2 Community Edition: Sam Gossner, Simon Dalzell, Elan Hickler/Soundemote (CC0) · MuseScore_General: Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch (MIT) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [MIT](#mit) | [github.com](https://github.com/sgossner/VSCO-2-CE)<br>[ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) | 악기 묶음 분리 음원<br>Separate sounds for groups of instruments |
| 소리 · Sound<br>메탈 밴드 · Metal band | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | MuseScore_General. 기타, 베이스, 오르간은 앰프 효과를 더함<br>MuseScore_General. Amplifier effects added to guitar, bass and organ |
| 악기별 소리 · Single instruments<br>메탈 밴드 · Metal band | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | MuseScore_General. 완성본을 줄이고 한 악기를 앞세움<br>MuseScore_General. The full mix turned down, with one instrument brought forward |
| 소리 · Sound<br>오케스트라 · Orchestra | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | MuseScore_General. |
| 악기별 소리 · Single instruments<br>오케스트라 · Orchestra | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | MuseScore_General. 완성본을 줄이고 한 악기를 앞세움<br>MuseScore_General. The full mix turned down, with one instrument brought forward |

### 무반주 첼로 모음곡 1번 전주곡 · Cello Suite No. 1
`packages/bach-cello1/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 실제 연주 · Recording | Chris (Wikimedia Commons: Fopseh) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Bach_Cello_Suite_1_Prelude_%28BWV_1007%29_Played_by_Chris.ogg) | 본인 연주를 CC0 로 내놓은 녹음. 바닥음 보강, 잔향, 음량만 손댔고 다른 녹음이나 음원은 섞지 않음<br>The performer released this recording under CC0. We only strengthened the low notes and adjusted reverb and level; no other recording or sound was mixed in |
| 악보 · Score | Andreas Scherer / Mutopia Project (Schirmer, 1916) | Public Domain | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=517) | 음높이와 차례는 이 악보, 시각과 세기는 녹음에서 잰 값<br>Pitches and their order come from this score; times and dynamics were measured from the recording |

### 캐논 D장조 · Canon
`packages/pachelbel-canon/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Michael Fischer v. Mollard | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2047) | Mutopia 2047. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함)<br>Mutopia 2047. The notes were turned into a performance (we decided tempo, dynamics and breathing) |
| 소리 · Sound | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | MuseScore_General. |
| 악기별 소리 · Single instruments | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | MuseScore_General. 완성본을 줄이고 한 악기를 앞세움<br>MuseScore_General. The full mix turned down, with one instrument brought forward |

### 시인과 농부 서곡 · Poet and Peasant
`packages/poet-peasant/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Jawher Matmati | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [imslp.org](https://imslp.org/wiki/Dichter_und_Bauer_%28Suppé,_Franz_von%29) | IMSLP #38740. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함)<br>IMSLP #38740. The notes were turned into a performance (we decided tempo, dynamics and breathing) |
| 소리 · Sound | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | MuseScore_General. |
| 악기별 소리 · Single instruments | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | MuseScore_General. 완성본을 줄이고 한 악기를 앞세움<br>MuseScore_General. The full mix turned down, with one instrument brought forward |

### 에튀드 op.10-1 · Étude No. 1
`packages/chopin-et1/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Roland Goretzki | Public Domain | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=914) | Mutopia 914. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함)<br>Mutopia 914. The notes were turned into a performance (we decided tempo, dynamics and breathing) |
| 소리 · Sound | Alexander Holm | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [freepats.zenvoid.org](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) | Salamander Grand Piano V3. 음마다 뽑아 연주로 엮음.<br>Salamander Grand Piano V3. Taken note by note and joined into a performance. |

### 짐노페디 1번 · Gymnopédie No. 1
`packages/satie-gym1/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Evin Robertson (Dover) | Public Domain | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=37) | Mutopia 37. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함)<br>Mutopia 37. The notes were turned into a performance (we decided tempo, dynamics and breathing) |
| 소리 · Sound | Alexander Holm | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [freepats.zenvoid.org](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) | Salamander Grand Piano V3. 음마다 뽑아 연주로 엮음.<br>Salamander Grand Piano V3. Taken note by note and joined into a performance. |

### 사계 중 12월 · 크리스마스 · December (Christmas)
`packages/tchaik-december/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | edited by Louis Oesterle, Schirmer 1909 | Public Domain | [imslp.org](https://imslp.org/wiki/The_Seasons,_Op.37a_%28Tchaikovsky,_Pyotr%29) | IMSLP #27034. 인쇄 악보를 보고 우리가 옮김. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함)<br>IMSLP #27034. Entered by us from the printed score. The notes were turned into a performance (we decided tempo, dynamics and breathing) |
| 소리 · Sound | Alexander Holm | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [freepats.zenvoid.org](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) | Salamander Grand Piano V3. 음마다 뽑아 연주로 엮음.<br>Salamander Grand Piano V3. Taken note by note and joined into a performance. |

### 올드 랭 사인 · Auld Lang Syne
`packages/auld-lang-syne/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Roomphony | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Roomphony | 가락은 저작권이 없는 스코틀랜드 옛 노래. 관현악 편곡은 룸포니가 새로 씀<br>The tune is a traditional Scottish song in the public domain. The orchestral arrangement was newly written by Roomphony |
| 소리 · Sound<br>오케스트라 · Orchestra | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | 말발굽과 손뼉 장단, 울림은 계산으로 만듦<br>The hoofbeats, claps and reverb were calculated, not recorded |
| 악기별 소리 · Single instruments<br>오케스트라 · Orchestra | Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md) | 완성본을 줄이고 한 악기를 앞세움<br>The full mix turned down, with one instrument brought forward |

### 생일 축하 노래 · Happy Birthday
`packages/happy-birthday/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Roomphony | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Roomphony | 가락은 저작권이 끝난 밀드레드 힐의 〈Good Morning to All〉(1893). 관현악 편곡은 룸포니가 새로 씀<br>The tune is “Good Morning to All” (1893) by Mildred J. Hill, whose copyright has ended. The orchestral arrangement was newly written by Roomphony |
| 소리 · Sound | MuseSounds (Muse Group) | **[감상 전용 · Listening only](#listening-only)** | [sounds.musescore.org](https://sounds.musescore.org/) | 완성된 연주를 듣기만 할 수 있습니다. 악기별 소리는 싣지 않습니다<br>You can only listen to the finished performance. Single-instrument sounds are not included |

### 사계 중 겨울 2악장 (라르고) · Winter: Largo
`packages/vivaldi-winter-largo/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | smailliw (Mutopia Project) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=351) | Mutopia 351. 악보의 음을 연주 녹음의 때에 맞춤<br>Mutopia 351. The notes of the score were aligned to the timing of the recording |
| 실제 연주 · Recording | John Harrison (violin), Wichita State University Chamber Players, conducted by Robert Turizziani, 2000 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:11_-_Vivaldi_Winter_mvt_2_Largo_-_John_Harrison_violin.ogg) | 앞부분을 자르고 음량을 조정함. 원문 화면의 조건은 CC BY-SA 1.0부터 4.0까지와 그 뒤 판. 녹음 저작권자의 허락을 위키미디어가 편지로 확인함<br>The beginning was trimmed and the level adjusted. The source page offers CC BY-SA 1.0 through 4.0 and later versions. Wikimedia confirmed the recording owner’s permission by letter |

### 피아노 협주곡 1번 3악장 · Brahms Concerto No. 1
`packages/brahms-pc1/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Breitkopf & Härtel, Brahms Sämtliche Werke 6 (1926-27, Hans Gál) | Public Domain | [imslp.org](https://imslp.org/wiki/Piano_Concerto_No.1,_Op.15_%28Brahms,_Johannes%29) | IMSLP #317582. 인쇄 악보를 보고 우리가 옮김. 1875년 초판 총보와 대조<br>IMSLP #317582. Entered by us from the printed score. Checked against the 1875 first-edition score |
| 소리 · Sound | Alexander Holm (Salamander Grand Piano V3, CC BY 3.0) · MuseSounds (Muse Group) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), **[감상 전용 · Listening only](#listening-only)** | [sounds.musescore.org](https://sounds.musescore.org/)<br>[freepats.zenvoid.org](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) | 피아노는 Salamander Grand Piano V3, 음마다 뽑아 연주로 엮음. 완성된 연주를 듣기만 할 수 있습니다. 악기별 소리는 싣지 않습니다<br>The piano is Salamander Grand Piano V3, taken note by note and joined into a performance. You can only listen to the finished performance. Single-instrument sounds are not included |

### 바이올린 협주곡 1악장 · Violin Concerto
`packages/tchaik-vc/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Will Oram (Mutopia Project) | Public Domain | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=466) | Mutopia 466. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함)<br>Mutopia 466. The notes were turned into a performance (we decided tempo, dynamics and breathing) |
| 활 표 · Bowing marks<br>오케스트라 · Orchestra | Will Oram (Mutopia Project) | Public Domain | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=466) | 활 표. 이음줄을 가져온 악보의 출처<br>Bowing table. The score the slurs were taken from |
| 소리 · Sound | MuseSounds (Muse Group) | **[감상 전용 · Listening only](#listening-only)** | [sounds.musescore.org](https://sounds.musescore.org/) | 완성된 연주를 듣기만 할 수 있습니다. 악기별 소리는 싣지 않습니다<br>You can only listen to the finished performance. Single-instrument sounds are not included |

### 녹턴 2번 (op.9-2) · Nocturne No. 2
`packages/chopin-noc2/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Renato Biolcati Rinaldi (Mutopia Project) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1590) | Mutopia 1590. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함)<br>Mutopia 1590. The notes were turned into a performance (we decided tempo, dynamics and breathing) |
| 소리 · Sound | Renato Biolcati Rinaldi (Mutopia Project, score) · Alexander Holm (Salamander Grand Piano V3, CC BY 3.0) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [freepats.zenvoid.org](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html)<br>[mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1590) | 완성된 소리는 악보와 같은 CC BY-SA 3.0 으로 씁니다. 피아노는 Salamander Grand Piano V3, 음마다 뽑아 연주로 엮음<br>The finished sound is shared under CC BY-SA 3.0, the same terms as the score. The piano is Salamander Grand Piano V3, taken note by note and joined into a performance |

### 달빛 · Clair de lune
`packages/clair-de-lune/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Keith OHara | Public Domain | [mutopiaproject.org](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1778) | Mutopia 1778. 악보의 음을 연주로 바꿈(빠르기, 세기, 호흡은 우리가 정함). 잘못 적힌 것으로 보이는 음 셋을 고침<br>Mutopia 1778. The notes were turned into a performance (we decided tempo, dynamics and breathing). Three notes that appeared to be misprints were corrected |
| 소리 · Sound<br>마루 · Maru | Alexander Holm | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [freepats.zenvoid.org](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) | Salamander Grand Piano V3. 음마다 뽑아 연주로 엮음.<br>Salamander Grand Piano V3. Taken note by note and joined into a performance. |

### 능게 · Neungge
`packages/neungge/`

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source | 고친 것 · Changes |
|---|---|---|---|---|
| 악보 · Score | Roomphony | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Roomphony | 가락은 저작권이 없는 전통 가락. 태평소의 음은 녹음에서 재어 적었고, 밴드 편곡은 룸포니가 새로 씀<br>The tune is traditional and in the public domain. The taepyeongso notes were measured from the recording, and the band arrangement was newly written by Roomphony |
| 소리 · Sound | National Gugak Center (recorded phrases: taepyeongso, janggu) · National Gugak Center (single strokes: big drums) · EG-IPT (Fiorini, Brochec, Borg, Pasini) · METAL-GTX (Unreal Instruments) · Tim R JCM2000 (Neural Amp Modeler) · MuseSounds (Muse Group) | [공공누리 제1유형 · KOGL Type 1](https://www.kogl.or.kr/info/licenseType1.do), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), **[감상 전용 · Listening only](#listening-only)** | [sounds.musescore.org](https://sounds.musescore.org/)<br>[gugak.go.kr](https://www.gugak.go.kr/digitaleum/front/phrase/list.do)<br>[gugak.go.kr](https://www.gugak.go.kr/digitaleum/front/monotone/list.do)<br>[doi.org](https://doi.org/10.5281/zenodo.15205644)<br>[unreal-instruments.wixsite.com](https://unreal-instruments.wixsite.com/unreal-instruments) | 완성된 연주를 듣기만 할 수 있습니다. 악기별 소리는 싣지 않습니다. 태평소는 녹음한 대로 쓰고, 장구는 빠르기를 맞추고, 큰 북은 낱소리를 새 장단으로 놓음. 기타 스피커와 방의 울림은 EG-IPT 녹음에서 재어 씀<br>You can only listen to the finished performance. Single-instrument sounds are not included. The taepyeongso is used as recorded, the janggu was adjusted in speed, and the big drums were placed stroke by stroke in new patterns. The guitar speaker and room were measured from the EG-IPT recordings |

<a id="listening-only"></a>
## 감상 전용 · Listening only

위에서 '감상 전용'이라고 적은 연주는 MuseSounds로 만든 완성 연주이고 **MIT가 아닙니다.** 이 앱에서 듣는 것과 앱으로 만든 영상에 담아 나누는 것은 괜찮습니다. 소리 파일만 따로 나눠 주거나, 고치거나, 악기 소리를 떼어 내거나, AI 학습에 쓰지는 말아 주세요. 포크해서 다른 용도로 쓰실 때는 그 연주를 빼거나 다른 소리로 다시 만들어 주세요.
Performances marked "Listening only" above are finished performances made with MuseSounds. **They are not under the MIT License.** You are free to listen to them in this app and to share them in the videos you make with it. Please do not hand out the sound files on their own, modify them, extract the instrument sounds, or use them to train AI. If you fork this app for another purpose, take those performances out or make them again with other sounds.

## 앱에 든 소리 · Sounds in the app

| 무엇 · What | 만든 이 · By | 조건 · License | 온 곳 · Source |
|---|---|---|---|
| 악기 도감의 짧은 소리 · Short sounds in the instrument guide<br>`audio/inst-*.mp3` (국악기는 아래 줄 · Korean instruments: see below) | MuseScore_General: Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) |
| '지휘 전과 후'의 짧은 소리 · Short sounds of “Before and after”<br>`public/two/*.m4a` | VSCO 2 Community Edition: Sam Gossner, Simon Dalzell, Elan Hickler/Soundemote (CC0) · MuseScore_General: Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch (MIT) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [MIT](#mit) | [github.com](https://github.com/sgossner/VSCO-2-CE)<br>[ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) |
| 국악기 소리(악기 도감과 귀 뜨기) · Korean instruments (the instrument guide and the ear quiz)<br>`audio/inst-haegeum.mp3`, `audio/inst-ajaeng.mp3`, `audio/inst-piri.mp3`, `audio/inst-taepyeongso.mp3`, `audio/inst-daegeum.mp3`, `audio/inst-sogeum.mp3`, `audio/inst-gayageum.mp3`, `audio/inst-geomungo.mp3`, `audio/inst-janggu.mp3`, `audio/inst-buk.mp3`, `public/ear/*.mp3`<br>필요한 만큼 잘라 모노로 바꾸고 크기를 맞추었습니다. Cut to length, turned into mono and matched in loudness. | 국립국악원, 국악기 디지털 음원 · National Gugak Center, Gugak digital sound | [공공누리 제1유형 · KOGL Type 1](https://www.kogl.or.kr/info/licenseType1.do) | [gugak.go.kr](https://www.gugak.go.kr/digitaleum/front/phrase/list.do)<br>[gugak.go.kr](https://www.gugak.go.kr/digitaleum/front/monotone/list.do) |
| `packs/pack-brass.flac` | VSCO 2 Community Edition: Sam Gossner, Simon Dalzell, Elan Hickler/Soundemote | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [github.com](https://github.com/sgossner/VSCO-2-CE) |
| `packs/pack-perc.flac` | VSCO 2 Community Edition: Sam Gossner, Simon Dalzell, Elan Hickler/Soundemote | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [github.com](https://github.com/sgossner/VSCO-2-CE) |
| `packs/pack-rock.flac` | MuseScore_General: Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) |
| `packs/pack.flac` | MuseScore_General: Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch | [MIT](#mit) | [ftp.osuosl.org](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) |

## 악기 사진 · Instrument photos

`public/instruments/`. 모두 위키미디어 공용에서 왔습니다. 크기를 줄이고 가장자리를 잘랐습니다. 고친 사진도 원래 사진과 같은 조건입니다.
All of them come from Wikimedia Commons. We made them smaller and cropped the edges. The edited photos are under the same terms as the originals.

| 악기 · Instrument | 찍은 이 · By | 조건 · License | 원래 사진 · Original |
|---|---|---|---|
| 독주 바이올린 · Solo Violin | Just plain Bill | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Violin VL100.png](https://commons.wikimedia.org/wiki/File:Violin_VL100.png) |
| 비올라 · Viola | Just plain Bill | Public Domain | [Bratsche.jpg](https://commons.wikimedia.org/wiki/File:Bratsche.jpg) |
| 첼로 · Cello | Georg Feitscher | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [Cello front side.png](https://commons.wikimedia.org/wiki/File:Cello_front_side.png) |
| 콘트라베이스 · Double Bass | AndrewKepert | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [AGK bass1 full.jpg](https://commons.wikimedia.org/wiki/File:AGK_bass1_full.jpg) |
| 현악 합주 · String Ensemble | Jordan Fischer from Chicago | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [Chicago Symphony Orchestra 2005.jpg](https://commons.wikimedia.org/wiki/File:Chicago_Symphony_Orchestra_2005.jpg) |
| 하프 · Harp | N.S.M. s.p.a. | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Salvi harp Diana.jpg](https://commons.wikimedia.org/wiki/File:Salvi_harp_Diana.jpg) |
| 피콜로 · Piccolo | Caesura | Public Domain | [Piccolo.jpg](https://commons.wikimedia.org/wiki/File:Piccolo.jpg) |
| 플루트 · Flute | Tubamirum | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Flûte traversière.png](https://commons.wikimedia.org/wiki/File:Fl%C3%BBte_traversi%C3%A8re.png) |
| 알토 플루트 · Alto Flute | Yamaha Corporation | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Flute YFL-A421U.png](https://commons.wikimedia.org/wiki/File:Yamaha_Flute_YFL-A421U.png) |
| 오보에 · Oboe | Fratelli Patricola (edited by Gisbert K) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Oboe Patricola Artista PT1.jpg](https://commons.wikimedia.org/wiki/File:Oboe_Patricola_Artista_PT1.jpg) |
| 잉글리시 호른 · English Horn | Hustvedt | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [English Horn picture.jpg](https://commons.wikimedia.org/wiki/File:English_Horn_picture.jpg) |
| 클라리넷 · Clarinet | Leitner & Kraus GmbH | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Leitner+Kraus 410 320.png](https://commons.wikimedia.org/wiki/File:Leitner%2BKraus_410_320.png) |
| 베이스 클라리넷 · Bass Clarinet | Gisbert König | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [BC basscl Prestige 1193 + Yamaha VCL 622.jpg](https://commons.wikimedia.org/wiki/File:BC_basscl_Prestige_1193_%2B_Yamaha_VCL_622.jpg) |
| 바순 · Bassoon | Yamaha Corporation | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Bassoon YFG-812 II.tif](https://commons.wikimedia.org/wiki/File:Yamaha_Bassoon_YFG-812_II.tif) |
| 콘트라바순 · Contrabassoon | Buffet Crampon | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Kontrafagott W. Schreiber.jpg](https://commons.wikimedia.org/wiki/File:Kontrafagott_W._Schreiber.jpg) |
| 색소폰 · Saxophone | Yamaha Corporation (background removed by Habitator terrae) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Saxophone YAS-62.png](https://commons.wikimedia.org/wiki/File:Yamaha_Saxophone_YAS-62.png) |
| 호른 · French Horn | Yamaha Corporation (background removed by Habitator terrae) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Horn YHR-667V.png](https://commons.wikimedia.org/wiki/File:Yamaha_Horn_YHR-667V.png) |
| 트럼펫 · Trumpet | Yamaha Corporation | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Trumpet YTR-8335LA crop.jpg](https://commons.wikimedia.org/wiki/File:Yamaha_Trumpet_YTR-8335LA_crop.jpg) |
| 코넷 · Cornet | Yamaha Corporation | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Cornet YCR-6330II crop.png](https://commons.wikimedia.org/wiki/File:Yamaha_Cornet_YCR-6330II_crop.png) |
| 트롬본 · Trombone | Yamaha Corporation | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Tenor trombone YSL-891Z (re-crop).jpg](https://commons.wikimedia.org/wiki/File:Yamaha_Tenor_trombone_YSL-891Z_%28re-crop%29.jpg) |
| 베이스 트롬본 · Bass Trombone | Yamaha Corporation | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Bass trombone YBL-830 horizontal.tif](https://commons.wikimedia.org/wiki/File:Yamaha_Bass_trombone_YBL-830_horizontal.tif) |
| 유포니움 · Euphonium | Besson / Buffet Crampon | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [BC Euphonium ed1.jpg](https://commons.wikimedia.org/wiki/File:BC_Euphonium_ed1.jpg) |
| 튜바 · Tuba | Yamaha Corporation | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Yamaha Bass tuba YFB-822.tif](https://commons.wikimedia.org/wiki/File:Yamaha_Bass_tuba_YFB-822.tif) |
| 바그너 튜바 · Wagner Tuba | University of Edinburgh | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [MIMEd 5973. Wagner Tuba in Bb-F Alexander.jpg](https://commons.wikimedia.org/wiki/File:MIMEd_5973._Wagner_Tuba_in_Bb-F_Alexander.jpg) |
| 팀파니 · Timpani | Guido Rückel | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [HardtkePauken.jpg](https://commons.wikimedia.org/wiki/File:HardtkePauken.jpg) |
| 작은북 · Snare Drum | Englishteacher68 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Pearl Reference Snare drum.jpg](https://commons.wikimedia.org/wiki/File:Pearl_Reference_Snare_drum.jpg) |
| 큰북 · Bass Drum | Yooperz | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Mounted concert bass drum.jpg](https://commons.wikimedia.org/wiki/File:Mounted_concert_bass_drum.jpg) |
| 심벌즈 · Cymbals | Andrew Alder | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Aaclashcymbals.jpg](https://commons.wikimedia.org/wiki/File:Aaclashcymbals.jpg) |
| 트라이앵글 · Triangle | Unknown author | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Triangle 001.jpg](https://commons.wikimedia.org/wiki/File:Triangle_001.jpg) |
| 탬버린 · Tambourine | Xelo2004 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Pandei exter.jpg](https://commons.wikimedia.org/wiki/File:Pandei_exter.jpg) |
| 탐탐 · Tam-tam | Andrew Alder | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Chau gong.jpg](https://commons.wikimedia.org/wiki/File:Chau_gong.jpg) |
| 글로켄슈필 · Glockenspiel | flamurai | Public Domain | [Glockenspiel-malletech.jpg](https://commons.wikimedia.org/wiki/File:Glockenspiel-malletech.jpg) |
| 실로폰 · Xylophone | Roumpf | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Xylophone.jpg](https://commons.wikimedia.org/wiki/File:Xylophone.jpg) |
| 마림바 · Marimba | Marimbaone | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Marimba One 4000 Series.jpg](https://commons.wikimedia.org/wiki/File:Marimba_One_4000_Series.jpg) |
| 비브라폰 · Vibraphone | Drummerfrodo | Public Domain | [Vibraphones.jpg](https://commons.wikimedia.org/wiki/File:Vibraphones.jpg) |
| 튜블러 벨 · Tubular Bells | Xylosmygame | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Yamaha Deagan chimes (from LA Percussion Rentals).jpg](https://commons.wikimedia.org/wiki/File:Yamaha_Deagan_chimes_%28from_LA_Percussion_Rentals%29.jpg) |
| 캐스터네츠 · Castanets | Rijksmuseum | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Castagnetten, BK-NM-11430-78.jpg](https://commons.wikimedia.org/wiki/File:Castagnetten,_BK-NM-11430-78.jpg) |
| 우드블록 · Wood Block | Ferbr1 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Dos bloques.JPG](https://commons.wikimedia.org/wiki/File:Dos_bloques.JPG) |
| 썰매 방울 · Sleigh Bells | Richard Wheeler at en.wikipedia | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Sleigh Bells.jpg](https://commons.wikimedia.org/wiki/File:Sleigh_Bells.jpg) |
| 피아노 · Piano | Gryffindor | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Steinway Vienna 002.JPG](https://commons.wikimedia.org/wiki/File:Steinway_Vienna_002.JPG) |
| 첼레스타 · Celesta | Schiedmayer Celesta GmbH | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Celesta Schiedmayer Studio.jpg](https://commons.wikimedia.org/wiki/File:Celesta_Schiedmayer_Studio.jpg) |
| 하프시코드 · Harpsichord | Gérard Janot | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [ClavecinRuckers&Taskin.JPG](https://commons.wikimedia.org/wiki/File:ClavecinRuckers%26Taskin.JPG) |
| 파이프 오르간 · Pipe Organ | Manuel Greim | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | [Hauptorgel im Dom zu Speyer.jpg](https://commons.wikimedia.org/wiki/File:Hauptorgel_im_Dom_zu_Speyer.jpg) |
| 리드 기타 · Lead Guitar | Pinotto992 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | [Les Paul Custom.jpg](https://commons.wikimedia.org/wiki/File:Les_Paul_Custom.jpg) |
| 베이스 기타 · Bass Guitar | Octagon | Public Domain | [70's Fender Jazz Bass.jpg](https://commons.wikimedia.org/wiki/File:70%27s_Fender_Jazz_Bass.jpg) |
| 록 오르간 · Rock Organ | Cliff | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [Hammond B3 at RCA Studio B.jpg](https://commons.wikimedia.org/wiki/File:Hammond_B3_at_RCA_Studio_B.jpg) |
| 드럼 세트 · Drum Kit | Stephan Czuratis | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | [2006-07-06 drum set.jpg](https://commons.wikimedia.org/wiki/File:2006-07-06_drum_set.jpg) |

## 작곡가 초상 · Portraits of composers

`people/*.webp`. 저작권이 끝난 그림과 사진입니다. 크기를 줄이고 가장자리를 잘랐습니다.
Paintings and photos whose copyright has ended. We made them smaller and cropped the edges.

| 작곡가 · Composer | 만든 이 · By | 조건 · License | 온 곳 · Source |
|---|---|---|---|
| 요한 제바스티안 바흐 · Johann Sebastian Bach | Elias Gottlob Haussmann, 1748 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Johann_Sebastian_Bach.jpg) |
| 요하네스 브람스 · Johannes Brahms | Olga von Miller zu Aichholz, 1880 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Johannes_Brahms_%281833%E2%80%931897%29_by_Olga_von_Miller_ca_1880.jpg) |
| 프레데리크 쇼팽 · Frédéric Chopin | Maria Wodzińska, 1836 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Chopin,_by_Wodzinska.JPG) |
| 클로드 드뷔시 · Claude Debussy | Marcel Baschet, 1884 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Claude_Debussy,_portrait_by_Marcel_Baschet_%281884%29.jpg) |
| 에드바르 그리그 · Edvard Grieg | Eilif Peterssen, 1891 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Eilif_Peterssen_-_Portrait_of_the_Composer_Edvard_Grieg_-_NG.M.00396_-_National_Museum_of_Art,_Architecture_and_Design.jpg) |
| 에리크 사티 · Erik Satie | Suzanne Valadon, 1893 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Suzanne_Valadon_-_Portrait_d%27Erik_Satie.jpg) |
| 프란츠 폰 주페 · Franz von Suppé | Johann Michael Kupfer, 1892 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Gem%C3%A4lde_-_Portrait_Franz_von_Suppe_-_J_M_Kupfer.jpg) |
| 표트르 차이콥스키 · Pyotr Ilyich Tchaikovsky | Nikolai Kuznetsov, 1893 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Portr%C3%A4t_des_Komponisten_Pjotr_I._Tschaikowski_%281840-1893%29.jpg) |
| 안토니오 비발디 · Antonio Vivaldi | Unknown painter, 1723 | Public Domain | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Vivaldi.jpg) |

## 글꼴 · Font

시작 화면의 제목 글꼴(`public/fonts/start-title.woff2`)은 나눔명조에서 쓰는 글자만 남기고 이름을 바꾼 것입니다. 조건은 SIL Open Font License 1.1이고 전문은 [public/fonts/start-title-OFL.txt](public/fonts/start-title-OFL.txt)에 있습니다. 새해 무대와 생일 무대(`specials/newyear-2027/`, `specials/birthday/`, `specials/birthday-2027/`, `public/fonts/birthday-jua.woff2`)의 글자는 주아체에서 쓰는 글자만 남긴 것이고, 조건은 같은 OFL 1.1, 전문은 [specials/newyear-2027/licenses/ofl-jua.txt](specials/newyear-2027/licenses/ofl-jua.txt)에 있습니다. 생일 무대 폴더에 함께 든 `specials/birthday/fonts/birthday-myeongjo-*.woff2`는 나눔명조에서 쓰는 글자만 남기고 이름을 바꾼 것이고, 조건은 같은 OFL 1.1, 전문은 [specials/birthday/licenses/ofl-nanum-myeongjo.txt](specials/birthday/licenses/ofl-nanum-myeongjo.txt)에 있습니다.
The title font of the start screen is Nanum Myeongjo, reduced to the letters we use and renamed. It is under the SIL Open Font License 1.1; the full text is in [public/fonts/start-title-OFL.txt](public/fonts/start-title-OFL.txt). The letters on the New Year and birthday stages (`specials/newyear-2027/`, `specials/birthday/`, `specials/birthday-2027/`, `public/fonts/birthday-jua.woff2`) are Jua, reduced to the letters we use, also under the OFL 1.1; the full text is in [specials/newyear-2027/licenses/ofl-jua.txt](specials/newyear-2027/licenses/ofl-jua.txt). The `specials/birthday/fonts/birthday-myeongjo-*.woff2` files are Nanum Myeongjo, reduced to the letters we use and renamed, also under the OFL 1.1; the full text is in [specials/birthday/licenses/ofl-nanum-myeongjo.txt](specials/birthday/licenses/ofl-nanum-myeongjo.txt).

## MIT KEMAR

〈산속 마왕의 궁전에서〉의 자리 소리에 쓴 머리전달함수입니다. 이름에 MIT가 있지만 아래의 MIT 조건이 아니라, 만든 이를 밝히면 제한 없이 쓸 수 있는 자료입니다.
Head-related transfer functions used for the seat sounds of In the Hall of the Mountain King. Despite the name they are not under the MIT License below: they are free to use without restriction as long as the authors are credited.

Bill Gardner, Keith Martin. *HRTF Measurements of a KEMAR Dummy-Head Microphone.* MIT Media Lab Perceptual Computing, Technical Report #280, 1994. Copyright 1994 MIT Media Laboratory. [sound.media.mit.edu](https://sound.media.mit.edu/resources/KEMAR.html)

## MIT

이 전문은 MuseScore_General로 만든 소리에도 해당합니다. · This text also covers the sounds made with MuseScore_General.

```text
Roomphony
Copyright (c) 2026 Jiwoong (Roomphony)

MuseScore_General
FluidR3 (original version) by Frank Wen Copyright (c) 2000-02
Mono conversion (FluidR3Mono) by Michael Cowgill Copyright (c) 2014-17
Adaptation for MuseScore_General.sf2 by S. Christian Collins Copyright (c) 2018-19
Temple Blocks instrument provided by Ethan Winer Copyright (c) 2002
Drumline Cymbals provided by Michael Schorsch Copyright (c) 2016

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
