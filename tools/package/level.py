#!/usr/bin/env python3
"""완성된 곡에서 한 대목의 한 악기만 키우거나 줄인다. "첼로가 너무 작아요" 같은 표시를 고칠 때 쓴다. 다른 소리와 박은 그대로다.
  .venv/bin/python tools/package/level.py <곡 id> --part cello --at 0:43-0:48 --db 3          3dB 키운다(줄일 때는 --db -3)
  .venv/bin/python tools/package/level.py <곡 id> --part all  --at 1:10-1:20 --db -2          그 대목 전체의 크기
  … --version maru        버전이 여럿이면 고른다(performances/ 의 폴더 이름)
  … --try                 앱에는 넣지 않고 그 대목의 앞뒤를 work/level/ 에 전.mp3, 후.mp3 로 만든다
  … --undo                마지막으로 고친 것 하나를 되돌린다      … --list   고친 것 보기
처음 것은 backup/level/<곡>/<버전>/ 에 두고, 고칠 때마다 처음 것에서 다시 만든다. 여러 번 고쳐도 소리가 나빠지지 않는다.
필요한 것: ffmpeg, numpy. '이 악기만 크게' 소리가 있는 악기만 따로 고칠 수 있다. 없는 곡(피아노 독주)은 --part all 만"""
import argparse, json, os, re, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, Stop, check, load, put
import numpy as np, sound as SO, stamp as ST
from new import table
from concurrent.futures import ThreadPoolExecutor

EDGE = .12                                                               # 앞뒤로 천천히 바뀌는 시간(초)


def clock(s):
    m = re.fullmatch(r'(?:(\d+):)?(\d+(?:\.\d+)?)', s.strip())
    if not m: raise Stop(f'시각은 0:43 이나 43.5 로 적습니다: {s!r}')
    return int(m[1] or 0) * 60 + float(m[2])


def shape(n, a, b, db):
    """그 대목에서만 1 이 아닌 크기 곡선 - 1"""
    t = np.arange(n) / SO.SR; w = np.clip(np.minimum((t - a) / EDGE + 1, (b - t) / EDGE + 1), 0, 1); return ((10 ** (db / 20) - 1) * (.5 - .5 * np.cos(np.pi * w))).astype(np.float32)[:, None]


def curves(n, edits, ids):
    """대목마다의 크기 곡선을 모은다. ({악기: 곡선}, 전체 곡선)"""
    G, whole = {}, np.zeros((n, 1), np.float32)
    for e in edits:
        g = shape(n, e['from'], e['to'], e['db'])
        if e['part'] == 'all': whole = (1 + whole) * (1 + g) - 1
        else: G[e['part']] = (1 + G.get(e['part'], 0)) * (1 + g) - 1
    return G, whole


def bake(home, d, T, edits, ids, only=None):
    """처음 것(home)에 고친 것을 모두 얹어 d 에 굽는다. 크게 듣기 = 완성본 × c + 그 악기 × 키움. 긴 곡도 되게 악기를 하나씩 읽는다"""
    M0 = SO.decode(f'{home}/main.mp3'); n = len(M0); c = lambda i: (T.get('x') or {}).get(i, T['c']); G, whole = curves(n, edits, ids); M = M0.copy()
    def own(i): x = SO.decode(f'{home}/solo/{i}.mp3')[:n]; x = np.pad(x, ((0, n - len(x)), (0, 0))); return x - np.float32(c(i)) * M0
    for i, g in G.items(): M += (g * own(i) * T['w'][i]).astype(np.float32)
    M = SO.limit(M * (1 + whole)).astype(np.float32)
    if only: return M0, M
    def solo(i): SO.encode(np.clip(c(i) * M + own(i) * (1 + G.get(i, 0)) * (1 + whole), -.99, .99), f'{d}/audio/solo/{i}.mp3', '128k')
    SO.encode(M, f'{d}/audio/main.mp3', '256k'); SO.encode(M, f'{d}/audio/small.m4a', '96k')
    with ThreadPoolExecutor(2) as X: list(X.map(solo, ids))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('song'); p.add_argument('--part'); p.add_argument('--at'); p.add_argument('--db', type=float); p.add_argument('--version'); p.add_argument('--why', default='')
    for k in ('try', 'undo', 'list'): p.add_argument(f'--{k}', action='store_true')
    a = p.parse_args(); pkg = f'{ROOT}/packages/{a.song}'
    if not re.fullmatch('[a-z0-9-]+', a.song) or not os.path.isfile(f'{pkg}/manifest.json'): raise Stop(f'그런 곡이 없습니다: {a.song}. packages/ 의 폴더 이름을 적습니다')
    M = load(f'{pkg}/manifest.json'); P = {x['id']: x for x in M['performances']}; q = a.version or (next(iter(P)) if len(P) == 1 else None)
    if q not in P: raise Stop(f'버전을 고르세요: --version {" | ".join(P)}')
    d = f'{pkg}/performances/{q}'; A = P[q]['audio']; stem = re.sub(r'\.midi?$', '', P[q].get('legacyId') or ''); keep = f'{ROOT}/backup/level/{a.song}/{q}'; log = f'{keep}/edits.json'; edits = load(log)['edits'] if os.path.isfile(log) else []
    if a.list: print('\n'.join(f'{i + 1}. {e["part"]} {e["from"]:g}~{e["to"]:g}초 {e["db"]:+g}dB {e.get("why", "")}' for i, e in enumerate(edits)) or '고친 것이 없습니다'); return
    ids = sorted(os.path.splitext(f)[0] for f in os.listdir(f'{d}/audio/solo') if f.endswith('.mp3')) if 'solo' in A else []; B = load(f'{ROOT}/public/balance.json'); T = B.get(stem) or {'c': 0, 'w': {}}
    if a.undo:
        if not edits: raise Stop('되돌릴 것이 없습니다')
        gone = edits.pop(); print(f'되돌림: {gone["part"]} {gone["from"]:g}~{gone["to"]:g}초 {gone["db"]:+g}dB')
    else:
        if not (a.part and a.at and a.db): raise Stop('--part, --at, --db 를 모두 적습니다')
        if a.part != 'all' and not T['w'].get(a.part): raise Stop(f'따로 고칠 수 없는 악기입니다: {a.part}. 고칠 수 있는 것: {", ".join(["all"] + [i for i in ids if T["w"].get(i)])}')
        if not -12 <= a.db <= 9: raise Stop('--db 는 -12 에서 9 까지. 보통 2~4 면 귀에 들립니다')
        z = re.split(r'\s*[-~]\s*', a.at); f, t = clock(z[0]), clock(z[-1]); t = t if len(z) > 1 else f + 3
        if not 0 <= f < t <= P[q]['seconds']: raise Stop(f'시각이 곡(0~{P[q]["seconds"]:g}초)을 벗어납니다: {a.at}')
        edits.append({'part': a.part, 'from': f, 'to': t, 'db': a.db, **({'why': a.why} if a.why else {})})
    first = os.path.isfile(f'{keep}/main.mp3'); home = keep if first else f'{d}/audio'; ids = [i for i in ids if T['w'].get(i)] if ids else []
    if a.__dict__['try']:
        e = edits[-1] if edits else {'from': 0, 'to': 10}; x, y = int(max(0, e['from'] - 4) * SO.SR), int((e['to'] + 4) * SO.SR); out = f'{ROOT}/work/level'; _, new = bake(home, d, T, edits, ids, True)
        SO.encode(SO.decode(f'{d}/audio/main.mp3')[x:y], f'{out}/전.mp3', '256k'); SO.encode(new[x:y], f'{out}/후.mp3', '256k'); print('✓ 들어 보세요: work/level/전.mp3, work/level/후.mp3 (그 대목의 앞뒤 4초까지. 앱은 그대로입니다)'); return
    if not first:                                                        # 처음 것을 옆에 둔다
        os.makedirs(keep, exist_ok=True); shutil.copytree(f'{d}/audio/solo', f'{keep}/solo', dirs_exist_ok=True) if 'solo' in A else None; shutil.copyfile(f'{pkg}/manifest.json', f'{keep}/manifest.json'); shutil.copyfile(f'{d}/audio/small.m4a', f'{keep}/small.m4a'); shutil.copyfile(f'{d}/audio/main.mp3', f'{keep}/main.mp3')
    def back(f):                                                         # 처음 것을 그대로 되돌려 놓는다(새 파일로)
        shutil.copyfile(f'{keep}/{f}', f'{d}/audio/{f}.part'); os.replace(f'{d}/audio/{f}.part', f'{d}/audio/{f}')
    if not edits:
        for f in ['main.mp3', 'small.m4a'] + [f'solo/{i}.mp3' for i in ids]: back(f)
    else: bake(keep, d, T, edits, ids)
    if stem in B: table(stem, {k: v for k, v in B[stem].items() if k != 'at'})   # 소리가 새것이 되었으니 크기 표의 시각도 새로
    N, _ = ST.stamp(pkg); put(f'{pkg}/manifest.json', N); put(log, {'edits': edits}); bad, _, _, _ = check(pkg)
    if bad: raise Stop('검사에서 걸렸습니다\n' + '\n'.join(f'  - {x}' for x in bad))
    more = [k for k in ('seat', 'walk') if k in A]
    print(f'✓ {M["title"]["ko"]} ({q}): ' + (f'고친 것 {len(edits)}개가 들어 있습니다. 되돌리려면 --undo' if edits else '처음 소리로 되돌렸습니다') + (f'\n  알림: 무대 걷기와 자리별 소리({", ".join(more)})는 그대로입니다' if more else ''))


if __name__ == '__main__': main()
