---
name: fix-marks
description: 사람이 앱에서 남긴 표시와 메모를 읽고 그 자리의 소리를 고칠 때 사용. "표시한 곳 고쳐 줘", "첼로가 작아" 같은 부탁.
---
# 표시한 곳 고치기

**[English](SKILL.en.md)**

## 1. 표시를 읽습니다
```bash
curl -s "http://127.0.0.1:3890/api/agent/marks"                       # 기다리는 표시 모두
curl -s -G "http://127.0.0.1:3890/api/agent/marks" --data-urlencode "q=캐논"   # 한 곡만
```
볼 칸: `id`(나중에 씁니다), `song`, `file`, `seconds`([시작, 끝] 초), `why`(고른 까닭), `pickedInstrument`(고른 악기), `text`(사람의 말). 여러 개면 `layer`가 `이번`인 것부터 봅니다.

`file`에서 곡 폴더와 버전을 찾습니다.
```bash
grep -l "여기에-file-값" packages/*/manifest.json     # 곡 폴더
ls packages/<곡>/performances                          # 버전
ls packages/<곡>/performances/<버전>/audio/solo        # 따로 고칠 수 있는 악기(영어 이름). 폴더가 없으면 --part all 만 됩니다
```

## 2. 까닭에 맞게 고칩니다
| 까닭 | 하는 일 |
|---|---|
| 너무 작아요 | `level.py --db 3` |
| 너무 커요 | `level.py --db -3` |
| 소리가 거칠어요 | 그 대목의 가장 큰 악기를 `--db -2`. 나아지지 않으면 한계를 말합니다 |
| 음이 이상해요, 늦어요 | `work/<곡>/`이 있는 곡(이 앱에서 만든 곡)은 악보를 고쳐 다시 만듭니다(make-music). 처음부터 있던 곡은 지금 도구로 고치지 못합니다. **고친 척하지 말고** 그렇게 말합니다 |

`work/<곡>/` 폴더가 없으면 처음부터 있던 곡입니다.

**고치지 못한 표시는 그대로 둡니다.** `fixed`로 적지 않습니다. 그러면 '기다림'으로 남습니다. 조사한 것을 앱의 메모로 적지도 않습니다(사람의 표시와 섞입니다). 어느 표시를 왜 못 고쳤는지 대화에서 말합니다.

"음이 이상해요"는 먼저 그 자리의 음을 봅니다. 같은 대목이 다시 나오는 곳과 견주면 잘못 친 음인지 짐작할 수 있습니다. 악보와 대조하지 않았으면 그렇게 말합니다.
```bash
.venv/bin/python tools/package/notes.py satie-gym1 --at 0:55-1:01
```
대목을 짧게 나누어 봅니다. 악기마다 200음까지만 나옵니다.

고른 악기가 없고 말에도 없으면 `soundingInstruments`를 보고, 그래도 모르면 사람에게 묻습니다.

먼저 만들어 보고(앱은 그대로), 그다음 넣습니다. 시각은 표시의 `seconds`를 씁니다.
```bash
.venv/bin/python tools/package/level.py pachelbel-canon --part cello --at 0:43-0:48 --db 3 --try
.venv/bin/python tools/package/level.py pachelbel-canon --part cello --at 0:43-0:48 --db 3 --why "첼로가 작다는 표시"
```
- 보통 2~4dB면 들립니다. 그 악기만의 값이고, 합주 전체의 크기는 훨씬 조금(0.5dB쯤) 바뀝니다. 한 번에 6dB를 넘기지 않습니다.
- `--try`는 `work/level/전.mp3`와 `후.mp3`를 만듭니다. "고쳐 줘"라고만 했으면 오류가 없는지 보고 바로 넣습니다(되돌릴 수 있습니다). 먼저 듣고 싶다고 했으면 여기서 멈추고 두 파일을 알려 줍니다.
- 짧은 곡은 20초, 10분짜리 서곡은 1분쯤 걸립니다.
- 되돌리기는 `level.py <곡> --undo`, 고친 것 보기는 `--list`. 되돌려도 앱의 '고침' 표시는 남으니 사람에게 말합니다.

## 3. 고쳤다고 적습니다
**앱에 넣은 뒤에만** 적습니다. 견본만 만들었으면 적지 않습니다.
```bash
curl -s -X POST http://127.0.0.1:3890/api/agent/fixed -H 'Content-Type: application/json' \
  -d '{"id":"표시의 id","text":"0:43~0:48 첼로를 3dB 키움","by":"claude"}'
```
`by`는 여러분의 이름입니다. 답이 `"saved": true`인지 봅니다. 사람의 앱에는 파란 점으로 보이고, 사람이 듣고 "이제 좋아요"를 누르면 끝납니다.

## 4. 사람에게 말합니다
어느 곡의 몇 분 몇 초에서, 어떤 악기를, 몇 dB 바꾸었는지. 그리고 되돌리는 법.
