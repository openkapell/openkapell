# Making a piece

**[한국어](SKILL.md)**

Use this to make a new piece and put it in the app, or to change a piece made in this app and put it in again: choosing a score and checking its terms, writing the performance (MIDI), making the sound and the cover, writing the guide, and checking.

You make two files in a work folder and call one command. The tool makes the sound, the sound of each instrument, the cover and the manifest, runs the checks, and puts the piece in the app.

```
work/<piece>/score.mid     the performance. You make it
work/<piece>/song.json     facts about the piece and the guide. You write it
```
```bash
.venv/bin/python tools/package/new.py work/<piece> --try       # only make it
.venv/bin/python tools/package/new.py work/<piece>             # put it in the app
.venv/bin/python tools/package/new.py work/<piece> --replace   # put it in again after changes
.venv/bin/python tools/package/new.py --out <piece>            # take it out of the app (moved to backup/songs/)
```
**The first time, copy [example/](example/) into `work/`, run it as it is, then change it.**
```bash
mkdir -p work && cp -R skills/make-music/example work/practice
.venv/bin/python work/practice/make_score.py                # makes score.mid
.venv/bin/python tools/package/new.py work/practice --try
```
`make_score.py` shows how to make the score and `song.json` how to write the facts. It has a solo violin, a cello and a piano (chords and pedal), so you can start by swapping the instruments. You may delete `work/` folders you made for practice.

## 1. Decide what to make
- **If the composer died more than 70 years ago**, the music itself is usually free to use. This can differ by country. Do not make film music, pop songs or recent works. If the person insists, make it only as `private`.
- **A score file has terms of its own.** Even for an old piece, a MIDI file someone typed in or a newly edited score follows that person's terms. Good places to look: Mutopia Project (terms are written for each score) and old editions on IMSLP. **Ask the person before you download.**
- For a short, widely known old melody you may write it yourself without downloading a score. If it passes the check below, set `score.status` to `open` and `source` to "a widely known melody, written down directly", and leave "not checked against a score" in `score.note`. **Do not make up a piece you do not remember exactly**; suggest finding a score. If the person still wants it from memory, set `score.status` to `private` and `source` to "a melody written from memory, not checked against a score", and say that there may be wrong notes.
- Start with 30 seconds to 2 minutes and 1 to 5 instruments.

**Always check the melody after you write it.** A melody written from memory is easily wrong in a plausible way.
1. Write out the first line in note names (do re mi). If there are lyrics, check that the number of syllables, the number of notes and the places of the long notes match.
2. Read your score back with `notes.py work/<piece>/score.mid --at 0-20 --part cello` and compare it note by note with what you wrote in step 1.
3. If you are unsure of even one line, **stop at `--try` and do not put it in the app.** Say where you are unsure and suggest finding a score.
4. If you are a small, fast model, do not write from memory; ask for a score from the start. In our test a small model wrote a different melody both times.

## 2. Write the performance (score.mid)
Copying the notes of the score sounds mechanical. These five things turn it into a performance. `example/make_score.py` has all of them.
1. **The tempo breathes.** Within a phrase (usually 4 bars) it gets 2 to 5% faster and slower again, and slower still at the end. Make the last two bars 10 to 25% slower.
2. **The loudness has a hill.** Each phrase grows toward its highest or longest note and then fades. The loudest place of the whole piece comes once.
3. **The melody stands in front.** Start with velocity 75 to 100 for the melody, 45 to 65 for the accompaniment and 55 to 75 for the bass. The same number gives a different loudness on each instrument, so look at the `크기` (loudness) line that `--try` prints. With the melody at 0dB, -5 to -10dB is right for the accompaniment. Below -10dB (for example -13dB) it gets buried, so raise its velocity.
4. **Divide the lengths.** Connected notes last until the next note, short notes about half. When a note repeats, leave a small gap. Leave 0.1 to 0.2 seconds where the music breathes.
5. **Not exactly the same.** Vary the start by ±10 milliseconds and the velocity by ±3. Fix the random seed so that making it again gives the same result.

Rules
- MIDI format 1, **one track per instrument, with the English instrument name as the track name**: `Violin 1`, `Violin 2`, `Viola`, `Cello`, `Contrabass`, `Flute`, `Oboe`, `Clarinet`, `Bassoon`, `Horn`, `Trumpet`, `Trombone`, `Tuba`, `Timpani`, `Harp`, `Piano`. The app uses the name to choose the seat on the stage. The names you give the tools are slightly different (piano is `solo_piano`, solo violin is `solo_violin`); they are in brackets on the `악기` (instruments) line that `--try` prints. If a violin is the first track, it becomes a solo violin. For the first violins of an ensemble, put another instrument before it.
- Program numbers for each track (from 0): piano 0, violin 40, viola 41, cello 42, contrabass 43, harp 46, timpani 47, string ensemble 48, trumpet 56, trombone 57, tuba 58, horn 60, oboe 68, bassoon 70, clarinet 71, flute 73. Give each track its own channel and leave channel 9 (percussion) empty.
- Stay within the ranges: violin 55 to 100, viola 48 to 88, cello 36 to 76, contrabass 28 to 60, piano 21 to 108, harp 24 to 103, flute 60 to 96, oboe 58 to 88, clarinet 50 to 90, bassoon 34 to 72, horn 41 to 77, trumpet 55 to 82.
- A piece must be longer than 20 seconds. The finished sound is a few seconds longer than the score because of the reverb.
- For the piano, change the pedal (CC64) with every chord. If it stays down, the chords blur together.
- String sounds take 0.2 to 0.4 seconds to rise fully (measured with this sound library). That is good for slow melodies, but short notes sound quiet. Raise the velocity of short notes a little and start the melody 0.03 to 0.06 seconds early, and the beat sounds right.

## 3. Write the facts and the guide (song.json)
Use the fields of `example/song.json` as they are. The tool lists all missing or wrong fields at once. The app shows the text you write here as it is, so **write it in the person's language, also in the `ko` fields.**
- `id`: lowercase English letters and `-`. It must not match an existing piece.
- `title.ko`: the title on the screen, up to 11 Korean letters (English letters and digits count as half, so twice as many). Longer titles are cut off on phones. `short`: an even shorter name for lists.
- `composer`: if the composer is already in the app (`ls people/`), only `{"id": "satie"}`. If not, write `id` (lowercase English, for example `dvorak`), `ko`, `short`, `en` and `years`.
- `performance.id`, `title`: the name of the maker. Use your own name.
- `performance.note`: one line about what kind of performance it is. `tagline`: the instruments (for example `Cello and piano`). Optional.
- `season`: `path` is the season that suits the piece: one, or two neighbors in order (`["가을", "겨울"]`). These four words stay in Korean: `봄` spring, `여름` summer, `가을` autumn, `겨울` winter. `why` is one line with the reason.
- `score.note`: what you added to the score or changed (for example `piano accompaniment newly added`).
- `score.status`: if you checked terms that allow sharing, `open` with `license`, `credit` and `source`. If you do not know, `private`. If `credit` is not in English, add `creditEn` for the English screens.
- `cover`: background color, color of high notes, color of low notes. Match the mood of the piece.
- `story`: the guide to each passage. About one every 30 seconds, the first at 0 seconds. Titles take the form `place · feeling` (for example `First melody · Careful steps`). The body is two or three sentences about **what you hear at that moment** (which instrument, and how). Match `atSec` to the real time in the MIDI you made.
- **Write only facts you have checked.** If you are not sure of the year, the premiere or an anecdote, leave it out. A blank is better than something wrong.
- `about` (the story of the piece) is optional. To write one, read sources and follow the form of `packages/satie-gym1/about.ko.json`.

## 4. Make it and check it
Make it with `--try` first, and if there are no errors, put it in the app. If the last line is `✓ 앱에 넣었습니다` (put in the app), it passed. If it is `! 앱에 넣었지만` (put in the app, but), it went in; fix what the `확인:` (check) lines above say and put it in again with `--replace`.

If the app is running, check it.
```bash
curl -s -G http://127.0.0.1:3890/api/agent/song --data-urlencode "q=<title of the piece>"
```

## 5. Tell the person
- What you made, how many seconds long it is, and which instruments. Where the score came from and what its terms are.
- You may not have been able to hear it. If so, say "please listen, and mark any spot that sounds off."
- The command to take it out (`new.py --out <piece>`).
- That a person should check the terms of the score once more before sharing it.

## What not to do
- Do not put stage pictures or movement into the piece folder as code. A piece folder holds only sound, score, cover and text (the stages in `specials/` are app code and are made separately).
- Do not cut up and use recordings by other performers.
