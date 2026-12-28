# Fixing the marked spots

**[한국어](SKILL.md)**

Use this when you read the marks and memos a person left in the app and fix the sound there: "fix the spots I marked", "the cello is too quiet".

## 1. Read the marks
```bash
curl -s "http://127.0.0.1:3890/api/agent/marks"                       # every waiting mark
curl -s -G "http://127.0.0.1:3890/api/agent/marks" --data-urlencode "q=canon"   # one piece only
```
Fields to look at: `id` (you need it later), `song`, `file`, `seconds` ([start, end] in seconds), `why` (the reason they picked), `pickedInstrument` (the instrument they picked), `text` (their words). If there are several, start with those whose `layer` is `이번` (the latest set). The Korean words are explained in [docs/agent-api.en.md](../../docs/agent-api.en.md).

Find the piece folder and the version from `file`.
```bash
grep -l "FILE-VALUE-HERE" packages/*/manifest.json     # the piece folder
ls packages/<piece>/performances                          # versions
ls packages/<piece>/performances/<version>/audio/solo        # instruments you can fix separately (English names). Without this folder, only --part all works
```

## 2. Fix according to the reason
| Reason | What to do |
|---|---|
| `너무 작아요` (Too quiet) | `level.py --db 3` |
| `너무 커요` (Too loud) | `level.py --db -3` |
| `소리가 거칠어요` (Harsh sound) | `--db -2` on the loudest instrument of that passage. If it does not get better, say what the limit is |
| `음이 이상해요` (Wrong note), `늦어요` (Late) | For pieces with a `work/<piece>/` folder (made in this app), fix the score and make the piece again (make-music). Pieces that came with the app cannot be fixed this way with the current tools. **Do not pretend to have fixed it**; say so |

If there is no `work/<piece>/` folder, the piece came with the app.

**Leave marks you could not fix as they are.** Do not write `fixed`, so they stay as waiting. Do not write your findings as memos in the app either (they would mix with the person's marks). Say in the conversation which mark you could not fix and why.

For "Wrong note", first look at the notes there. Comparing with the place where the same passage returns can tell you whether it is a wrong note. If you have not checked it against the score, say so.
```bash
.venv/bin/python tools/package/notes.py satie-gym1 --at 0:55-1:01
```
Look at short passages. Only up to 200 notes per instrument are shown.

If no instrument was picked and the words do not say, look at `soundingInstruments`. If you still cannot tell, ask the person.

Try it first (the app stays as it is), then put it in. Use the `seconds` of the mark for the times.
```bash
.venv/bin/python tools/package/level.py pachelbel-canon --part cello --at 0:43-0:48 --db 3 --try
.venv/bin/python tools/package/level.py pachelbel-canon --part cello --at 0:43-0:48 --db 3 --why "marked: the cello is too quiet"
```
- Usually 2 to 4 dB is enough to hear. That is the value for the one instrument; the whole ensemble changes much less (about 0.5 dB). Do not go over 6 dB at a time.
- `--try` makes `work/level/전.mp3` (before) and `후.mp3` (after). If the person only said "fix it", check that there are no errors and put it in right away (it can be undone). If they said they want to hear it first, stop here and tell them where the two files are.
- A short piece takes 20 seconds, a 10-minute overture about 1 minute.
- To undo: `level.py <piece> --undo`. To see what was changed: `--list`. The "fixed" mark in the app stays after an undo, so tell the person.

## 3. Write that you fixed it
Write this **only after you put it in the app**. If you only made a sample, do not.
```bash
curl -s -X POST http://127.0.0.1:3890/api/agent/fixed -H 'Content-Type: application/json' \
  -d '{"id":"ID-OF-THE-MARK","text":"0:43-0:48 cello raised by 3 dB","by":"claude"}'
```
`by` is your name. Check that the answer has `"saved": true`. The person sees a blue dot in the app, and it is finished when they listen and press "Good now".

## 4. Tell the person
Which piece, at which minute and second, which instrument, and by how many dB. And how to undo it.
