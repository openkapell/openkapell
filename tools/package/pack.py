#!/usr/bin/env python3
"""묶기: 패키지 폴더를 한 파일로. 속은 ZIP 이고 이름은 common.py 의 EXT, EXTRA 다.
  python3 tools/package/pack.py packages/<곡> --out <폴더> [--base-only | --extra-only] [--public] [--replace]
- <곡>.orchestra        기본 파일: 전체 연주, 작은 소리, 악보, 해설, 곡 이야기, 표지, 작곡가 글과 초상. 이것만으로 통과하는 패키지다
- <곡>.extra.orchestra  추가 파일: 악기별 소리, 자리, 걷기와 그 표, 피아노 음색별 음원. 짝이 되는 기본 파일의 지문이 적혀 있다. 나눌 것이 없으면 만들지 않는다
- 맨 앞은 목차(manifest.json), 다음은 쪽지(bundle.json: 종류, 짝, 파일마다의 지문, 개인 감상용인지). 차례와 시각을 고정해 같은 재료면 같은 파일이 나온다
- 소리와 그림은 그대로 담고 글과 악보만 압축한다. --public 은 open 이 아닌 것이 하나라도 있으면 멈춘다
- 같은 이름의 다른 파일이 이미 있으면 멈춘다. 바꾸려면 --replace
- --base-only 는 기본 파일만, --extra-only 는 추가 파일만 만든다(앱의 '곡 파일로 내보내기'가 하나씩 부른다. export.js)"""
import copy, hashlib, json, os, sys, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BUNDLE, EXT, EXTRA, FORMAT, STORED, Stop, check, fingerprint, load, sha, text

LAYERS = {'solo': '악기별 소리', 'seat': '자리', 'walk': '걷기', 'piano': '피아노 음색', 'pianoSmall': '피아노 음색(가벼운 것)'}
TABLES = ('stage.json', 'activity.json', 'relay.json')                    # 자리와 걷기 화면만 쓰는 표


def split(M, J, files):
    """(기본 목차, 고쳐 쓴 곡 이야기 {이름: 내용}, 추가로 갈 파일). 나눌 것이 없으면 추가가 비고 목차도 그대로다"""
    B = copy.deepcopy(M); extra, about = set(), {}
    for p in B['performances']:
        d, A = f'performances/{p["id"]}', p['audio']; gone = [k for k in LAYERS if k in A]
        if not gone: continue
        lose = {f for f in TABLES if f in p['files']} if {'seat', 'walk'} & set(gone) else set()
        for k in gone:
            x = A.pop(k); lose |= {x['file']} if k == 'walk' else set(); extra |= {f for f in files if f.startswith(f'{d}/{x["dir"]}/')}
        p['files'] = [f for f in p['files'] if f not in lose]; extra |= {f'{d}/{f}' for f in lose}
    if not extra: return M, {}, set()
    left = {p['id']: p for p in B['performances']}
    for f in M.get('about') or []:                                        # 걷기가 빠진 기본 파일에서 '걸어 보기'를 권하지 않는다
        X = J[f]
        if 'walk' in (X.get('play') or []) and 'walk' not in left[X['listen']['performance']]['audio']: about[f] = {**X, 'play': [k for k in X['play'] if k != 'walk']}
    used = {'tables', 'story'}
    def walk(x):
        for k, v in x.items() if isinstance(x, dict) else enumerate(x) if isinstance(x, list) else ():
            if k == 'rights' and isinstance(v, str): used.add(v)
            elif not (x is B and k == 'rights'): walk(v)
    walk(B); B['rights'] = {k: v for k, v in B['rights'].items() if k in used}
    return B, about, extra


def write(path, items, note):
    """items: 이름 -> (내용 bytes 나 파일 경로, sha256). 목차, 쪽지, 나머지는 이름 차례"""
    note = {**note, 'files': {n: {'bytes': len(x) if isinstance(x, bytes) else os.path.getsize(x), 'sha256': h} for n, (x, h) in sorted(items.items())}}
    with zipfile.ZipFile(path, 'w', allowZip64=False) as z:
        for n in ['manifest.json', BUNDLE] + sorted(set(items) - {'manifest.json'}):
            i = zipfile.ZipInfo(n, (1980, 1, 1, 0, 0, 0)); i.create_system, i.external_attr = 3, 0o100644 << 16; x, h = (text(note).encode(), None) if n == BUNDLE else items[n]
            if os.path.splitext(n)[1] in STORED and not isinstance(x, bytes):
                i.compress_type, i.file_size, H = zipfile.ZIP_STORED, os.path.getsize(x), hashlib.sha256()
                with open(x, 'rb') as f, z.open(i, 'w') as o:
                    for b in iter(lambda: f.read(1 << 20), b''): H.update(b); o.write(b)
                got = H.hexdigest()
            else:
                if not isinstance(x, bytes):
                    with open(x, 'rb') as f: x = f.read()
                z.writestr(i, x, zipfile.ZIP_DEFLATED, 9); got = hashlib.sha256(x).hexdigest()
            if h and got != h: raise Stop(f'묶는 동안 파일이 바뀌었습니다: {n}')


def pack(pkg, out, base_only=False, public=False, replace=False, extra_only=False):
    """만든 파일들의 경로"""
    pkg = os.path.abspath(pkg); bad, _, ledger, J = check(pkg)
    if bad: raise Stop(f'검사에서 {len(bad)}건이 걸려 묶지 않았습니다\n' + '\n'.join(f'  {x}' for x in bad))
    M = J['manifest.json']; pid = M['id']; state = {x['file']: x['status'] for x in ledger}; full = {x['file']: (f'{pkg}/{x["file"]}', x['sha256']) for x in ledger}; B, about, extra = split(M, J, full)
    byte = lambda x: (lambda b: (b, hashlib.sha256(b).hexdigest()))(text(x).encode()); base = {f: v for f, v in full.items() if f not in extra}; base.update({f: byte(x) for f, x in about.items()})
    if extra: base['manifest.json'] = byte(B)
    people = os.path.join(os.path.dirname(os.path.dirname(pkg)), 'people'); who = M['composer']['id']                    # 작곡가 글은 패키지 밖에 있어 사본을 함께 넣는다
    for f in sorted(os.listdir(people)) if os.path.isdir(people) and M.get('about') else []:
        if f in (f'{who}.ko.json', f'{who}.en.json') or f == f'{who}.webp' and 'face' in load(f'{people}/{who}.ko.json'): base[f'people/{f}'] = (f'{people}/{f}', sha(f'{people}/{f}')); state[f'people/{f}'] = M['rights']['story']['status']
    mark = lambda items: fingerprint({n: h for n, (_, h) in items.items()}); jobs = [(f'{pid}{EXT}', base, {'kind': 'base', 'without': [k for k in LAYERS if any(k in p['audio'] for p in M['performances'])], 'content': mark(base)})]
    if extra and not base_only: more = {f: full[f] for f in extra | {'manifest.json'} | set(about)}; jobs.append((f'{pid}{EXTRA}', more, {'kind': 'extra', 'base': mark(base), 'content': mark(more)}))
    if extra_only:
        if len(jobs) < 2: raise Stop('추가 파일로 나눌 것이 없는 곡입니다')
        jobs = jobs[1:]
    if public:
        shut = sorted({(state[f], f) for _, items, _ in jobs for f in items if state[f] != 'open'})
        if shut: raise Stop(f'--public: open 이 아닌 파일이 {len(shut)}개 있어 묶지 않았습니다(개인 감상용 {sum(s == "private" for s, _ in shut)}개)\n' + '\n'.join(f'  {s} {f}' for s, f in shut[:8]) + ('\n  …' if len(shut) > 8 else ''))
    os.makedirs(out, exist_ok=True); done = []
    for name, items, note in jobs:
        path = os.path.join(os.path.abspath(out), name); part = path + '.part'; personal = any(state[f] == 'private' for f in items)
        try:
            write(part, items, {'format': FORMAT, 'id': pid, 'personal': personal, **note}); same = os.path.exists(path) and sha(path) == sha(part)
            if os.path.exists(path) and not same and not replace: raise Stop(f'같은 이름의 다른 파일이 있습니다: {path} (바꾸려면 --replace)')
            if not same: os.replace(part, path)
        finally:
            if os.path.exists(part): os.remove(part)
        done.append(path); print(f'✓ {name} · 파일 {len(items)}개 · {os.path.getsize(path) / 1e6:.1f}MB' + (' · 개인 감상용' if personal else '') + (' · 이미 같은 파일' if same else ''))
    return done


if __name__ == '__main__':
    a = sys.argv[1:]; flag = {k: k in a for k in ('--base-only', '--extra-only', '--public', '--replace')}; a = [x for x in a if x not in flag]
    try: out = a.pop(a.index('--out') + 1); a.remove('--out'); pkg, = a
    except (ValueError, IndexError): sys.exit(__doc__)
    if flag['--base-only'] and flag['--extra-only']: sys.exit(__doc__)
    pack(pkg, out, flag['--base-only'], flag['--public'], flag['--replace'], flag['--extra-only'])
