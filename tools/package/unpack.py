#!/usr/bin/env python3
"""풀기: 한 파일을 새 패키지 폴더로. 남이 준 파일이라고 보고 푸는 동안 막는다.
  python3 tools/package/unpack.py <곡>.orchestra [<곡>.extra.orchestra] --root <폴더>
- <폴더>/packages/<곡>/ 과 <폴더>/people/ 에 놓는다. 이미 있는 패키지는 덮지 않는다
- 빈 임시 폴더에서 풀며 파일 수, 크기, 압축률, 시간, 경로, 링크, 확장자를 본다(규격 9절 3번). 하나라도 어긋나면 아무것도 남기지 않는다
- 다 푼 뒤 쪽지(bundle.json)의 지문과 견주고 검사기(check.py)를 돌린다. 통과해야 제자리에 놓는다
- 추가 파일은 거기 적힌 기본 파일의 지문이 맞을 때만 합친다
- 작곡가 글이 이미 있는데 내용이 다르면 덮지 않고 알린다"""
import hashlib, os, shutil, stat, struct, sys, tempfile, time, zipfile, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BUNDLE, FORMAT, STORED, Stop, check, fingerprint, load, nfc, owners, safe, sha
from check import ABOUT, HEAD, ID

MB = 1 << 20
LIMIT = {'files': 2000, 'text': 8 * MB, 'sound': 256 * MB, 'total': 2048 * MB, 'ratio': 200, 'seconds': 300, 'path': 240}


def hidden(n):
    """맥이 ZIP 에 끼워 넣는 것은 무시한다"""
    return n.startswith('__MACOSX/') or os.path.basename(n) in ('.DS_Store',) or os.path.basename(n).startswith('._')


def listing(z, size):
    """풀기 전에 목록부터 본다. 담긴 파일의 목록을 돌려준다"""
    L = [i for i in z.infolist() if not hidden(i.filename) and not i.is_dir()]; seen = set(); total = 0
    if len(z.infolist()) > LIMIT['files']: raise Stop(f'파일이 너무 많습니다: {len(z.infolist())}개(한도 {LIMIT["files"]}개)')
    if not L or L[0].filename != 'manifest.json': raise Stop('곡 파일이 아닙니다: 맨 앞이 목차(manifest.json)가 아님')
    for i in L:
        n = i.filename; ext = os.path.splitext(n)[1]
        if not safe(n) or len(n) > LIMIT['path'] or any(ord(c) < 32 for c in n): raise Stop(f'패키지 밖을 가리키거나 잘못된 경로: {n!r}')
        if stat.S_IFMT(i.external_attr >> 16) not in (0, stat.S_IFREG): raise Stop(f'심볼릭 링크나 특별한 파일은 풀지 않습니다: {n}')
        if ext not in HEAD: raise Stop(f'허용하지 않는 확장자: {n}')
        if i.flag_bits & 1: raise Stop(f'암호가 걸린 파일은 풀지 않습니다: {n}')
        if i.compress_type not in ((zipfile.ZIP_STORED,) if ext in STORED else (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED)): raise Stop(f'모르는 압축 방법: {n}')
        if nfc(n).casefold() in seen: raise Stop(f'이름이 겹칩니다: {n}')
        seen.add(nfc(n).casefold()); cap = LIMIT['sound' if ext in STORED else 'text']; total += i.file_size
        if i.file_size > cap: raise Stop(f'파일이 너무 큽니다: {n} ({i.file_size / MB:.0f}MB, 한도 {cap / MB:.0f}MB)')
        if i.file_size > LIMIT['ratio'] * max(i.compress_size, 1): raise Stop(f'압축률이 지나칩니다(압축 폭탄): {n}')
    if total > LIMIT['total']: raise Stop(f'다 풀면 너무 큽니다: {total / MB:.0f}MB(한도 {LIMIT["total"] / MB:.0f}MB)')
    ends = 0
    for i in sorted(z.infolist(), key=lambda i: i.header_offset):          # 같은 자리를 여러 번 읽게 하는 폭탄
        if i.header_offset < ends: raise Stop(f'파일 자리가 서로 겹칩니다: {i.filename}')
        ends = i.header_offset + 30 + i.compress_size
    if ends > size: raise Stop('파일이 중간에 끊겼습니다')
    return L


def peel(path, to, kind, clock):
    """한 파일을 빈 폴더 to 에 풀고 쪽지를 돌려준다. 풀리는 크기를 직접 세며 간다"""
    os.makedirs(to); got, total = {}, 0
    try:
        with zipfile.ZipFile(path) as z:
            for i in listing(z, os.path.getsize(path)):
                n = i.filename; cap = LIMIT['sound' if os.path.splitext(n)[1] in STORED else 'text']; h, size = hashlib.sha256(), 0; os.makedirs(os.path.dirname(f'{to}/{n}'), exist_ok=True)
                with z.open(i) as f, open(f'{to}/{n}', 'xb') as o:
                    for b in iter(lambda: f.read(1 << 18), b''):
                        size += len(b); total += len(b); h.update(b)
                        if size > min(cap, i.file_size) or total > LIMIT['total'] or size > LIMIT['ratio'] * max(i.compress_size, 1): raise Stop(f'적힌 것보다 크게 풀립니다(압축 폭탄): {n}')
                        if time.monotonic() - clock > LIMIT['seconds']: raise Stop(f'푸는 데 {LIMIT["seconds"]}초가 넘어 멈췄습니다')
                        o.write(b)
                if size != i.file_size: raise Stop(f'파일이 중간에 끊겼습니다: {n}')
                got[n] = {'bytes': size, 'sha256': h.hexdigest()}
    except (zipfile.BadZipFile, zlib.error, struct.error, EOFError, NotImplementedError, RuntimeError, UnicodeError, ValueError) as e: raise Stop(f'파일이 깨졌거나 중간에 끊겼습니다: {os.path.basename(path)} ({e})')
    if got.pop(BUNDLE, None) is None: raise Stop(f'곡 파일이 아닙니다: 쪽지({BUNDLE})가 없음')
    try: N = load(f'{to}/{BUNDLE}')
    except (ValueError, RecursionError) as e: raise Stop(f'쪽지({BUNDLE})를 읽지 못했습니다: {e}')
    os.remove(f'{to}/{BUNDLE}')
    if not isinstance(N, dict) or N.get('format') != FORMAT: raise Stop(f'모르는 형식입니다: {N.get("format") if isinstance(N, dict) else N!r}')
    if N.get('kind') != kind: raise Stop(f'{"기본" if kind == "base" else "추가"} 파일이 아닙니다: {os.path.basename(path)}')
    if not isinstance(N.get('id'), str) or not ID.fullmatch(N['id']): raise Stop(f'패키지 id 가 잘못됐습니다: {N.get("id")!r}')
    if not isinstance(N.get('files'), dict) or not isinstance(N.get('personal'), bool) or kind == 'base' and not (isinstance(N.get('without'), list) and all(isinstance(k, str) for k in N['without'])): raise Stop(f'쪽지({BUNDLE})의 칸이 빠졌거나 잘못됐습니다')
    if N['files'] != got: raise Stop('쪽지에 적힌 파일과 담긴 파일이 다릅니다: ' + ', '.join(sorted(n for n in set(got) | set(N['files']) if got.get(n) != N['files'].get(n))[:5]))
    if N.get('content') != fingerprint({n: x['sha256'] for n, x in got.items()}): raise Stop('쪽지의 내용 지문이 다릅니다')
    return N


def unpack(base, extra=None, root='.'):
    """놓은 패키지 폴더의 경로"""
    root = os.path.abspath(root); os.makedirs(root, exist_ok=True); put = []; stage = tempfile.mkdtemp(prefix='.unpack-', dir=root); clock = time.monotonic()
    try:
        N = peel(base, f'{stage}/base', 'base', clock); pid = N['id']; home, pkg = f'{root}/packages/{pid}', f'{stage}/packages/{pid}'
        if os.path.lexists(home): raise Stop(f'이미 있는 패키지는 덮지 않습니다: {home}')
        os.makedirs(f'{stage}/packages'); os.rename(f'{stage}/base', pkg); os.makedirs(f'{stage}/people')
        if os.path.isdir(f'{pkg}/people'): os.rmdir(f'{stage}/people'); os.rename(f'{pkg}/people', f'{stage}/people')
        if extra:
            X = peel(extra, f'{stage}/extra', 'extra', clock)
            if X['id'] != pid or X.get('base') != N['content']: raise Stop(f'짝이 맞지 않는 추가 파일입니다: {os.path.basename(extra)} 은 {X["id"]} 의 다른 기본 파일과 짝입니다')
            for f in sorted(X['files']):
                if f in N['files'] and f != 'manifest.json' and not ABOUT.fullmatch(f): raise Stop(f'추가 파일이 기본 파일의 것을 바꾸려 합니다: {f}')     # 목차와 곡 이야기만 온전한 것으로 돌아간다
                if f.startswith('people/'): raise Stop(f'추가 파일에 있을 수 없는 파일: {f}')
                os.makedirs(os.path.dirname(f'{pkg}/{f}'), exist_ok=True); os.replace(f'{stage}/extra/{f}', f'{pkg}/{f}')
        try: bad, say, _, J = check(pkg)
        except Exception as e: raise Stop(f'검사기가 읽지 못하는 패키지입니다: {type(e).__name__}: {e}')     # 남이 준 표의 모양이 엉뚱할 때
        if bad: raise Stop(f'검사에서 {len(bad)}건이 걸려 놓지 않았습니다\n' + '\n'.join(f'  {x}' for x in bad[:20]))
        taken = owners(f'{root}/packages'); clash = [p['legacyId'] for p in J['manifest.json']['performances'] if nfc(p.get('legacyId') or '') in taken]
        if clash: raise Stop(f'다른 패키지가 이미 쓰는 악보입니다: {clash}')
        own = J['manifest.json']['composer']['id']; people = sorted(os.listdir(f'{stage}/people')); life = f'{stage}/people/{own}.ko.json'; wrong = [f for f in people if f != f'{own}.ko.json' and not (f == f'{own}.en.json' and os.path.isfile(life)) and not (f == f'{own}.webp' and os.path.isfile(life) and load(life).get('face'))]
        if wrong: raise Stop(f'이 곡의 작곡가 글이 아닙니다: {wrong}')
        for f in people:
            to = f'{root}/people/{f}'
            if not os.path.exists(to): os.makedirs(f'{root}/people', exist_ok=True); os.rename(f'{stage}/people/{f}', to); put.append(to)
            elif sha(to) != sha(f'{stage}/people/{f}') if f.endswith('.webp') else load(to) != load(f'{stage}/people/{f}'): say.append(f'작곡가 글이나 초상이 이미 있고 내용이 달라 그대로 둠: people/{f}')
        os.makedirs(f'{root}/packages', exist_ok=True); os.rename(pkg, home); put = []
        if N['personal'] or extra and X['personal']: say.append('개인 감상용이 들어 있는 파일이다. 남에게 주거나 올리지 않는다')
        if N['without'] and not extra: say.append('추가 파일 없이 풀었다. 빠진 것: ' + ', '.join(N['without']))
    except OSError as e: raise Stop(f'풀지 못했습니다: {e.strerror or e} ({e.filename})')
    finally:
        for f in put: os.remove(f)                                         # 패키지를 놓지 못했으면 이번에 놓은 작곡가 글도 거둔다
        shutil.rmtree(stage, ignore_errors=True)
    for x in say: print('알림', x)
    print(f'✓ {pid}: 공연 {len(J["manifest.json"]["performances"])}개를 풀었습니다: {home}'); return home


if __name__ == '__main__':
    a = sys.argv[1:]
    try: root = a.pop(a.index('--root') + 1); a.remove('--root'); assert 1 <= len(a) <= 2
    except (ValueError, IndexError, AssertionError): sys.exit(__doc__)
    unpack(a[0], a[1] if len(a) > 1 else None, root)
