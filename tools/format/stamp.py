#!/usr/bin/env python3
"""목차(manifest.json)에 공연마다의 표 목록(files)과 음원 지문(rev)을 적는다. 검사기가 이것과 견주어 빠진 표와 바뀐 음원을 잡는다.
  python3 stamp.py packages/<곡>            지금 목차와 무엇이 다른지만 보여 준다(쓰지 않음, 다르면 끝 코드 1)
  python3 stamp.py packages/<곡> --write    적는다. 표나 음원을 일부러 바꾼 뒤에만 쓴다"""
import json, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from check import SETS, load, safe, sha, tables


def stamp(root):
    """(새 목차, 달라진 것) 을 돌려준다. 지문은 sha256 앞 여덟 자다. 걷기는 walk.json 이 제 지문을 갖는다"""
    M = load(f'{root}/manifest.json'); news = []
    for p in M['performances']:
        d = f'{root}/performances/{p["id"]}'; L = tables(d); A = p['audio']
        if p.get('files') != L: news += [f'{p["id"]}: 표 {"+" if f in L else "-"} {f}' for f in sorted(set(L) ^ set(p.get('files') or []))] or [f'{p["id"]}: 표 목록의 순서']; p['files'] = L
        for k in ('main', 'small') + SETS:
            if k not in A: continue
            at = A[k].get('file') or A[k].get('dir')
            if not safe(at): raise SystemExit(f'✗ 패키지 밖을 가리키거나 잘못된 경로: {at!r}')
            r = sha(f'{d}/{at}')[:8] if 'file' in A[k] else {os.path.splitext(f)[0]: sha(f'{d}/{at}/{f}')[:8] for f in sorted(os.listdir(f'{d}/{at}')) if f != '.DS_Store'}
            if A[k].get('rev') != r: news.append(f'{p["id"]}: {k} 의 지문'); A[k]['rev'] = r
    return M, news


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if x != '--write']; write = '--write' in sys.argv
    if len(a) != 1: sys.exit(__doc__)
    M, news = stamp(os.path.abspath(a[0]))
    for x in news: print('·', x)
    if news and write:
        with open(f'{a[0]}/manifest.json', 'w', encoding='utf-8') as f: json.dump(M, f, ensure_ascii=False, indent=1); f.write('\n')
    print('✓ 목차와 같음' if not news else f'✓ {len(news)}건을 적었습니다' if write else f'✗ {len(news)}건이 목차와 다름'); sys.exit(bool(news) and not write)
