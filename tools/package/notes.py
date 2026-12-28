#!/usr/bin/env python3
"""곡의 한 대목에서 어느 악기가 무슨 음을 언제 내는지 적는다. 읽기만 한다. "음이 이상해요" 같은 표시를 살필 때 쓴다.
  .venv/bin/python tools/package/notes.py <곡 id> --at 0:55-1:01 [--version maru] [--part cello]
  .venv/bin/python tools/package/notes.py work/<곡>/score.mid --at 0-20        아직 넣지 않은 악보
한 줄: 시각(초) · 음 이름(C4 가 가온 다) · 길이(초) · 세기(1~127)"""
import argparse, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, Stop, load
import mido
from level import clock
from new import split

NAMES = 'C C# D D# E F F# G G# A A# B'.split()


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('song'); p.add_argument('--at', required=True); p.add_argument('--version'); p.add_argument('--part'); a = p.parse_args()
    if a.song.endswith('.mid'): f = a.song
    else:
        m = f'{ROOT}/packages/{a.song}/manifest.json'
        if not os.path.isfile(m): raise Stop(f'그런 곡이 없습니다: {a.song}. packages/ 의 폴더 이름을 적습니다')
        P = [x['id'] for x in load(m)['performances']]; q = a.version or (P[0] if len(P) == 1 else None)
        if q not in P: raise Stop(f'버전을 고르세요: --version {" | ".join(P)}')
        f = f'{ROOT}/packages/{a.song}/performances/{q}/score.mid'
    z = a.at.replace('~', '-').split('-'); lo, hi = clock(z[0]), clock(z[-1]); hi = hi if len(z) > 1 else lo + 3
    with tempfile.TemporaryDirectory() as d:
        mids, _, _, names = split(f, d)
        if a.part and a.part not in mids: raise Stop(f'그런 악기가 없습니다: {a.part}. 있는 것: {", ".join(mids)}')
        for i, g in mids.items():
            if a.part and i != a.part: continue
            t, on, L = 0., {}, []
            for x in mido.MidiFile(g):
                t += x.time
                if x.type == 'note_on' and x.velocity: on.setdefault(x.note, []).append((t, x.velocity))
                elif x.type in ('note_on', 'note_off') and on.get(x.note): s, v = on[x.note].pop(0); L.append((s, x.note, t - s, v))
            L = sorted(n for n in L if lo <= n[0] < hi); print(f'{names.get(i, i)}({i}) {len(L)}음'); [print(f'  {s:7.2f}  {NAMES[n % 12]}{n // 12 - 1:<3} {k:5.2f}  {v}') for s, n, k, v in L[:200]]; len(L) > 200 and print(f'  … 200음까지만 적었습니다. 남은 {len(L) - 200}음은 --at 을 나누어 보세요')


if __name__ == '__main__':
    try: main()
    except Stop as e: sys.exit(f'✗ {e}')
