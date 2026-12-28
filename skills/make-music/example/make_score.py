#!/usr/bin/env python3
"""보기: 베토벤 〈환희의 송가〉 열여섯 마디를 바이올린, 첼로, 피아노의 연주로 쓴다. 베껴서 음과 곡선을 바꾸어 쓴다.
  .venv/bin/python work/<곡>/make_score.py        같은 폴더에 score.mid 를 만든다
차례: 1 음을 적는다 → 2 빠르기 곡선 → 3 세기 곡선 → 4 길이와 흔들림 → 5 저장"""
import math, os, random
import mido

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'score.mid')
TPB, BEATS, BPM = 480, 4, 96                                     # 박 하나의 눈금, 한 마디의 박, 바탕 빠르기
rnd = random.Random(7)                                           # 씨앗을 정해 두면 다시 만들어도 같다

# ----- 1. 음: "이름:박". 이름은 C4 가 가온 다, # 과 b 를 쓴다. R 은 쉼 -----
A1 = 'F#4:1 F#4:1 G4:1 A4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 D4:1 E4:1 F#4:1 F#4:1.5 E4:.5 E4:2'
A2 = 'F#4:1 F#4:1 G4:1 A4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 D4:1 E4:1 F#4:1 E4:1.5 D4:.5 D4:2'
B = 'E4:1 E4:1 F#4:1 D4:1 E4:1 F#4:.5 G4:.5 F#4:1 D4:1 E4:1 F#4:.5 G4:.5 F#4:1 E4:1 D4:1 E4:1 A3:2'
I, V, VI, IV, E7 = 'D3+A3 F#3+D4', 'A2+E3 C#3+A3', 'B2+F#3 D3+B3', 'G2+D3 B2+G3', 'E3+B3 G#3+D4'   # 받침: 화음마다 낮은 쪽, 높은 쪽 둘로 나눈다
BEAT = lambda *c: ' '.join(f'{x}:1' for k in c for x in k.split())                                              # 화음 하나가 두 박
P1, P2, P3 = BEAT(I, I, V, V, VI, IV, I, V), BEAT(I, I, V, V, VI, IV, V, I), BEAT(V, I, V, I, V, I, E7, V)
UP = lambda s: ' '.join(f'{x.split(":")[0][:-1]}{int(x.split(":")[0][-1]) + 1}:{x.split(":")[1]}' for x in s.split())   # 한 옥타브 위로
PARTS = [                                                        # 트랙 이름, program, 채널, 세기의 가운데, 음. 화음은 + 로 묶는다. 바이올린이 첫 트랙이면 앱이 독주 바이올린으로 본다
    ('Violin', 40, 0, 88, ' '.join([UP(A1), UP(A2), UP(B), UP(A2)])),
    ('Cello', 42, 1, 62, ' '.join(['D3:4 A2:4 B2:2 G2:2 A2:4', 'D3:4 A2:4 B2:2 G2:2 A2:2 D3:2', 'A2:2 D3:2 A2:2 D3:2 A2:2 D3:2 E3:2 A2:2', 'D3:4 A2:4 B2:2 G2:2 A2:2 D3:2'])),
    ('Piano', 0, 2, 58, ' '.join([P1, P2, P3, P2])),
]
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def read(text):
    """[(시작 박, 길이 박, 높이)]"""
    at, out = 0., []
    for x in text.split():
        name, d = x.split(':')
        if name != 'R': out += [(at, float(d), STEP[n[0]] + n.count('#') - n[1:].count('b') + 12 * (int(n[-1]) + 1)) for n in name.split('+')]
        at += float(d)
    return out, at


TOTAL = max(read(p[4])[1] for p in PARTS)
for p in PARTS: assert read(p[4])[1] == TOTAL, f'{p[0]} 의 박이 {read(p[4])[1]} 입니다. {TOTAL} 이어야 합니다'   # 줄마다 길이가 같은가


# ----- 2. 빠르기: 네 마디마다 숨을 쉬고, 마지막 두 마디에서 천천히 멈춘다 -----
def bpm(b):
    x = (b % (4 * BEATS)) / (4 * BEATS); k = 1 + .035 * math.sin(math.pi * x) - (.05 if x > .9 else 0)
    left = TOTAL - b; return BPM * k * (1 - .22 * (1 - left / (2 * BEATS)) if left < 2 * BEATS else 1)


# ----- 3. 세기: 프레이즈의 산 + 곡 전체의 산(셋째 줄에서 눌렀다가 마지막 줄에서 편다) -----
def swell(b):
    x = (b % (4 * BEATS)) / (4 * BEATS); line = int(b // (4 * BEATS)); return 9 * math.sin(math.pi * min(1, x * 1.15)) + (-4, 0, -8, 9)[min(3, line)]


# ----- 4·5. 길이, 흔들림, 저장 -----
mid = mido.MidiFile(type=1, ticks_per_beat=TPB); t0 = mido.MidiTrack(); mid.tracks.append(t0)
t0.append(mido.MetaMessage('time_signature', numerator=BEATS, denominator=4)); last = 0
for i in range(int(TOTAL * 2)): t0.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm(i / 2)), time=i * TPB // 2 - last)); last = i * TPB // 2
for name, prog, ch, base, text in PARTS:
    ev, notes = [], read(text)[0]
    for i, (at, d, p) in enumerate(notes):
        again = any(n[2] == p and abs(n[0] - at - d) < .01 for n in notes)   # 같은 음이 이어지면 사이를 띄우고, 다른 음으로 가면 이어 부른다
        hold = d * (.86 if again else .97); breath = (at + d) % (4 * BEATS) == 0; hold -= .12 if breath else 0
        shake = rnd.gauss(0, .008) * BPM / 60; v = base + swell(at) + (4 if at % BEATS == 0 else 0) + rnd.uniform(-3, 3)
        a = max(0, at + shake); ev += [(a, 1, p, int(max(20, min(115, v)))), (max(a + .1, at + hold), 0, p, 0)]
    tr = mido.MidiTrack(); mid.tracks.append(tr); tr.append(mido.MetaMessage('track_name', name=name)); tr.append(mido.Message('program_change', channel=ch, program=prog)); now = 0
    if prog == 0: ev += [x for b in range(0, int(TOTAL), 2) for x in ((b + .08, 2, 64, 127), (b + 1.96, 2, 64, 0))]   # 피아노 페달: 화음이 바뀌는 두 박마다 갈아 밟는다
    for b, on, p, v in sorted(ev): t = round(b * TPB); at = max(0, t - now); now = max(now, t); tr.append(mido.Message('control_change', channel=ch, control=p, value=v, time=at) if on == 2 else mido.Message('note_on' if on else 'note_off', channel=ch, note=p, velocity=v, time=at))
mid.save(OUT); print(f'{OUT} · {mid.length:.1f}초')


def when(bar):
    """그 마디가 시작하는 초. 해설의 atSec 을 정할 때 쓴다"""
    s = 0.
    for i in range(int((bar - 1) * BEATS * 2)): s += .5 * 60 / bpm(i / 2)
    return round(s, 1)


print('마디 시각:', ', '.join(f'{b}마디 {when(b)}초' for b in range(1, int(TOTAL // BEATS) + 1, 4)))
