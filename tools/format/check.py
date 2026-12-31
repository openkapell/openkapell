#!/usr/bin/env python3
"""표준 곡 패키지 검사기(규격 v0.18). 쓰기 없음, 바깥 라이브러리 없음.
  python3 check.py packages/<곡> [--ledger 대장.json]     문제가 있으면 줄마다 적고 끝 코드 1
폴더에 있는 모든 파일을 센다. 목차에 없는 파일도 권리 대장에 오르고, 어느 권리 칸에도 이어지지 않으면 실패한다."""
import base64, binascii, bisect, hashlib, json, math, os, re, stat, sys, unicodedata

ID, SUB = re.compile(r'[a-z0-9-]+'), re.compile(r'[a-z0-9_-]+')          # 패키지·공연 id / 앱 악기·묶음·자리 id
LEGACY = re.compile(r'[^/\\\x00-\x1f]+\.midi?')
FORMAT = {'manifest.json': 'orchestra-package/0', 'score.json': 'orchestra-score/0', 'parts.json': 'orchestra-parts/0', 'beats.json': 'orchestra-beats/0', 'conduct.json': 'orchestra-conduct/0', 'casting.json': 'orchestra-casting/0', 'engine.json': 'orchestra-engine/0', 'stage.json': 'orchestra-stage/0', 'activity.json': 'orchestra-activity/0', 'relay.json': 'orchestra-relay/0', 'sync.json': 'orchestra-sync/0', 'bowing.json': 'orchestra-bowing/0', 'walk.json': 'orchestra-walk/1'}
TABLES = {'parts.json', 'beats.json', 'conduct.json', 'casting.json', 'engine.json', 'stage.json', 'activity.json', 'relay.json', 'sync.json'}
SETS = ('solo', 'seat', 'piano', 'pianoSmall')                             # 폴더째 두는 음원: 악기별 소리, 자리, 피아노 음색별 음원과 그 가벼운 것
SEASONS = {'봄', '여름', '가을', '겨울'}
STORY = re.compile(r'story\.[a-z]{2}(-[a-z]+)?\.json')
ABOUT, PERSON = re.compile(r'about\.([a-z]{2}(-[a-z]+)?)\.json'), 'orchestra-person/0'   # 곡 이야기는 패키지 바로 아래, 작곡가 글은 패키지 밖 people/
HEAD = {'.json': lambda b: b.lstrip()[:1] in (b'{', b'['), '.mid': lambda b: b[:4] == b'MThd', '.mp3': lambda b: b[:3] == b'ID3' or (len(b) > 1 and b[0] == 0xFF and b[1] & 0xE0 == 0xE0), '.m4a': lambda b: b[4:8] == b'ftyp', '.webp': lambda b: b[:4] == b'RIFF' and b[8:12] == b'WEBP'}
TRACE = re.compile(r'/Users/|/Volumes/|/root/|/mnt/|\.ts\.net|127\.0\.0\.1|localhost|(?<![\w.+-])[\w.+-]+@[\w-]+\.[a-z]{2,}', re.I)   # 긴 글자 덩어리는 첫 자리에서만 본다(결과는 같고, 안 그러면 볼레로에서 50초)
MAXJSON, MAXDEEP = 8 << 20, 12
# 보이지 않는 글자. 사람 눈에는 안 보이고 AI 는 읽는 지시를 숨기거나 글의 차례를 뒤집는 데 쓰인다. 그림 글자를 잇는 것(U+200D, U+FE0F)만 둔다. 앱의 openfile.js, player.html 의 GHOST 와 같다
GHOST = re.compile('[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0d\ufeff\uffa0\ufff0-\ufffb\U0001d173-\U0001d17a\U000e0000-\U000e0fff]|(?:^|[^\u2190-\u2bff\ufe0f\U0001f000-\U0001faff])\u200d|[\ufe0e\ufe0f]{2}')


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()


def ghost(x):
    """글이나 묶음 속(칸 이름까지)의 보이지 않는 글자. 없으면 None"""
    if isinstance(x, str):
        m = GHOST.search(x); return m and 'U+%04X' % ord(m.group()[-1])
    for y in (x if isinstance(x, list) else [z for kv in x.items() for z in kv] if isinstance(x, dict) else ()):
        if isinstance(y, (str, list, dict)):
            g = ghost(y)
            if g: return g


def load(path):
    """JSON 읽기. 같은 이름의 칸이 두 번 나오거나 NaN 이 있거나 너무 크고 깊거나 보이지 않는 글자가 숨어 있으면 ValueError"""
    if os.path.getsize(path) > MAXJSON: raise ValueError('JSON 이 너무 큼')
    def once(L):
        d = dict(L)
        if len(d) != len(L): raise ValueError('같은 이름의 칸이 두 번 나옴')
        return d
    def no(x): raise ValueError(f'숫자가 아닌 값 {x}')
    with open(path, encoding='utf-8') as f: text = f.read()
    deep = most = 0; quoted = esc = False
    for c in text:                                                        # 풀기 전에 깊이부터 잰다
        if quoted:
            if esc: esc = False
            elif c == '\\': esc = True
            elif c == '"': quoted = False
        elif c == '"': quoted = True
        elif c in '[{':
            deep += 1; most = max(most, deep)
            if most > MAXDEEP: raise ValueError('JSON 이 너무 깊음')
        elif c in ']}': deep -= 1
    x = json.loads(text, object_pairs_hook=once, parse_constant=no); g = ghost(x)
    if g: raise ValueError(f'보이지 않는 글자가 숨어 있음({g})')
    return x


def safe(p):
    """패키지 안쪽을 가리키는 평범한 상대 경로인가"""
    return isinstance(p, str) and bool(p) and not GHOST.search(p) and '\\' not in p and '\x00' not in p and not os.path.isabs(p) and not re.match(r'[A-Za-z]:|[a-z]+://', p) and all(s not in ('', '.', '..') for s in p.split('/'))


def tables(d):
    """공연 폴더 바로 아래의 파일 이름(악보, 표, 해설, 걷기 목차)"""
    return sorted(f for f in os.listdir(d) if f != '.DS_Store' and not os.path.isdir(f'{d}/{f}'))


def place(at):
    """'5.4.94' -> (5마디, 4.94박). 항상 글자로 읽어 첫 점에서 나눈다"""
    if not isinstance(at, str) or not re.fullmatch(r'\d+(\.\d+(\.\d+)?)?', at): raise ValueError(f'마디 글자가 아님: {at!r}')
    bar, _, beat = at.partition('.')
    return int(bar), float(beat) if beat else 1.0


def seconds(beats, at):
    """마디 글자 -> main 음원의 초. bars_at 이 마디의 정본이라 박자가 바뀌는 곡에서도 같다"""
    bar, beat = place(at); B = beats['beats']; A = beats['bars_at']
    if not 1 <= bar < len(A) or beat < 1: raise ValueError(f'곡 밖의 자리: {at}')
    x = bisect.bisect_left(B, A[bar - 1]) + beat - 1; i = min(int(x), len(B) - 2)
    if x > bisect.bisect_left(B, A[bar]): raise ValueError(f'그 마디에 없는 박: {at}')
    return B[i] + (B[i + 1] - B[i]) * (x - i)


def played(path):
    """악보의 줄마다 [이름, 음 수]. 앱의 악보 읽기(midi-parser.js)와 같은 법으로 센다: 이미 울리는 음을 또 누른 것은 세지 않는다. 읽지 못하면 ValueError"""
    with open(path, 'rb') as f: b = f.read()
    out, i = [], 8 + int.from_bytes(b[4:8], 'big')
    def size(i):
        n = 0
        while True:
            n = n << 7 | b[i] & 127; i += 1
            if b[i - 1] < 128: return n, i
    try:
        while i + 8 <= len(b):
            end = i + 8 + int.from_bytes(b[i + 4:i + 8], 'big'); track = b[i:i + 4] == b'MTrk'; i += 8; name, n, on, run = '', 0, set(), 0
            while track and i < end:
                _, i = size(i); s = b[i]
                if s < 128: s = run
                else: i += 1; run = s if s < 240 else run
                if s in (240, 247, 255):
                    k = b[i] if s == 255 else None; z, i = size(i + (s == 255))
                    if k == 3: name = b[i:i + z].decode('utf-8', 'replace').strip()
                    i += z; continue
                if s >> 4 in (12, 13): i += 1; continue
                key = (s & 15, b[i]); hit = s >> 4 == 9 and b[i + 1] > 0; i += 2
                if hit: n += key not in on; on.add(key)
                elif s >> 4 in (8, 9): on.discard(key)
            i = end; out += [[name, n]] if track else []
    except IndexError: raise ValueError('악보(score.mid)가 중간에 끊김')
    return out


def scan(root, heads, form, err, say):
    """폴더의 모든 파일을 본다: 링크, 확장자(heads), 헤더, 이름 겹침, JSON 의 형식(form), 내부 경로. (파일 목록, 읽은 JSON) 을 돌려준다. 무대 패키지 검사기도 쓴다"""
    files, seen, J = [], {}, {}
    for d, D, F in os.walk(root):
        for n in sorted(D + F):
            p = os.path.join(d, n); r = os.path.relpath(p, root); m = os.lstat(p).st_mode
            if stat.S_ISLNK(m): err(r, '심볼릭 링크는 쓸 수 없음'); D[:] = [x for x in D if x != n]; continue
            if stat.S_ISDIR(m): continue
            if not stat.S_ISREG(m): err(r, '보통 파일이 아님'); continue
            if n == '.DS_Store': say.append(f'{r}: 맥이 만든 숨은 파일이라 건너뜀'); continue
            k = unicodedata.normalize('NFC', r).casefold()
            if k in seen: err(r, f'이름이 겹침({seen[k]})')
            seen[k] = r; files.append(r); ext = os.path.splitext(n)[1]
            if ext not in heads: err(r, f'허용하지 않는 확장자 {ext or "(없음)"}'); continue
            with open(p, 'rb') as f: head = f.read(64)
            if not heads[ext](head): err(r, '확장자와 실제 내용이 다름'); continue
            if ext == '.json':
                try: J[r] = load(p)
                except (ValueError, RecursionError) as e: err(r, f'JSON 을 읽지 못함: {e}'); continue
                want = form(n)
                if not isinstance(J[r], dict): err(r, '맨 바깥이 묶음({})이 아님'); del J[r]; continue
                if want and J[r].get('format') != want: err(r, f'형식이 {want} 이 아님: {J[r].get("format")!r}')
                t = TRACE.search(json.dumps(J[r], ensure_ascii=False))
                if t: err(r, f'내부 경로나 주소가 들어 있음: {t.group()[:12]}…')
    return sorted(files), J


def grants(rights, err):
    for k, r in rights.items():
        s = r.get('status')
        if s not in ('open', 'listen', 'private', 'unknown'): err(f'rights.{k}', f'모르는 상태 {s!r}')
        if s in ('open', 'listen') and not all(r.get(x) for x in ('license', 'source', 'checkedAt')): err(f'rights.{k}', f'{s} 에는 license, source, checkedAt 이 모두 있어야 함')


def tier(rights, have, link, err):
    """파일을 권리 칸에 잇는 함수를 만든다. 이은 것은 link(파일 -> 권리 칸)에 남는다"""
    def tie(where, f, key):
        if not safe(f): err(where, f'패키지 밖을 가리키거나 잘못된 경로: {f!r}'); return False
        if key is None: err(where, f'권리 칸이 없음: {f}')
        elif key not in rights: err(where, f'rights 에 없는 권리 칸 {key!r}: {f}')
        elif link.get(f, key) != key: err(where, f'한 파일에 권리 칸이 둘임({link[f]!r}, {key!r}): {f}')   # 나중 것이 앞의 것을 덮으면 비공개 소리가 공개로 읽힌다
        else: link[f] = key
        if f not in have: err(where, f'파일이 없음: {f}'); return False
        return True
    return tie


def hearing(P, rights, ledger, err):
    """감상 전용(listen): 들려주기만 하고 가져다 쓰게 하지는 않는 완성 연주(MuseSounds, 규격 9-1절). 전체 소리(main, small)에만 쓰고, 그런 연주에는 공개하는 악기별 소리를 두지 않는다"""
    state = lambda x: (rights.get(x.get('rights')) or {}).get('status') if isinstance(x, dict) else None; whole = set()
    for p in P:
        A = p.get('audio') or {}; whole |= {f'performances/{p.get("id")}/{A[k].get("file")}' for k in ('main', 'small') if isinstance(A.get(k), dict)}
        if state(A.get('main')) == 'listen':
            for k in SETS:
                if state(A.get(k)) in ('open', 'listen'): err(f'공연 {p.get("id")}', f'감상 전용 연주의 {k} 는 공개할 수 없음')
    for x in ledger:
        if x['status'] == 'listen' and x['file'] not in whole: err(x['file'], '감상 전용(listen)은 전체 소리(main, small)에만 쓴다')


def tally(root, files, link, rights, err):
    """권리 대장: 폴더의 모든 파일"""
    ledger = []
    for f in files:
        k = link.get(f); ledger.append({'file': f, 'bytes': os.path.getsize(f'{root}/{f}'), 'sha256': sha(f'{root}/{f}'), 'rights': k, 'status': rights[k].get('status', 'unknown') if k else 'unknown'})
        if not k: err(f, '어느 권리 칸에도 이어지지 않은 파일(unknown)')
    return ledger


def cast(p, err):
    """공연의 스페셜 무대 칸 {id, look?}. 이름만 적는다(규격 12-4절). 모양이 맞으면 True"""
    X = p.get('special'); w = f'공연 {p.get("id")}'
    if not isinstance(X, dict): err(w, f'special 은 {{"id", "look"}} 묶음: {X!r:.60}'); return False
    more = sorted(set(X) - {'id', 'look'}); wrong = [k for k in ('id', 'look') if (k == 'id' or k in X) and not (isinstance(X.get(k), str) and ID.fullmatch(X[k]))]
    if more: err(w, f'special 에는 무대의 이름(id, look)만 적는다: {more}')
    for k in wrong: err(w, f'special.{k} 는 [a-z0-9-]+ 만: {X.get(k)!r:.60}')
    return not more and not wrong


def misfit(X, score, S):
    """공연의 special 칸(X)과 그 무대의 목차(S)가 어긋난 곳. 곡 쪽은 알리기만 하고, 무대 쪽 검사기는 막는다"""
    looks = [x.get('id') for x in S.get('looks') or []]; bad = []
    if score not in (S.get('scores') or []): bad.append(f'무대 {X["id"]} 의 scores 에 악보 {score!r} 이 없음')
    if X.get('look') not in (looks or [None]): bad.append(f'무대 {X["id"]} 의 looks 에 {X.get("look")!r} 이 없음')
    return bad


def kin(root, M, names, err):
    """작곡가 글과 초상의 자리 {'ko.json': 경로, 'webp': 경로, …}. 있는 것만 담는다. 패키지 밖(people/)이라 scan 이 보지 않으므로 여기서 본다.
    작곡가 id 가 이상하거나, people 이나 그 안의 볼 파일이 링크 같은 것이면 None. 이름의 목록을 읽지 않고 실제로 열 경로를 하나씩 본다(대소문자를 가리지 않는 디스크에서도 같은 파일을 본다)"""
    C, home, out = M.get('composer'), os.path.join(os.path.dirname(os.path.dirname(root)), 'people'), {}; cid = C.get('id') if isinstance(C, dict) else None
    if not (isinstance(cid, str) and ID.fullmatch(cid)): err('manifest.json', f'작곡가 id(composer.id)는 [a-z0-9-]+ 로 꼭 적는다: {cid!r:.60}'); return None
    for e in [None, 'ko.json', 'en.json', 'webp'] + [f[6:] for f in names if isinstance(f, str) and ABOUT.fullmatch(f) and f not in ('about.ko.json', 'about.en.json')]:
        p = f'{home}/{cid}.{e}' if e else home
        try: m = os.lstat(p).st_mode
        except FileNotFoundError: continue
        if not (stat.S_ISREG(m) if e else stat.S_ISDIR(m)): err(f'people/{cid}.{e}' if e else 'people', '작곡가 글과 초상은 보통 폴더와 보통 파일로만 둔다(링크는 쓸 수 없음)'); return None
        if e: out[e] = p
    return out


def check(root):
    """(문제 목록, 알림 목록, 권리 대장, 읽은 자료) 를 돌려준다"""
    root = os.path.abspath(root); bad, say, ledger, J = [], [], [], {}
    err = lambda where, what: bad.append(f'{where}: {what}')
    if not os.path.isfile(f'{root}/manifest.json'): return ['manifest.json: 없음'], say, ledger, J

    # 1. 모든 파일: 링크, 확장자, 헤더, 이름 겹침
    files, J = scan(root, HEAD, lambda n: FORMAT.get(n) or (STORY.fullmatch(n) and 'orchestra-story/0') or (ABOUT.fullmatch(n) and 'orchestra-about/0'), err, say)
    have = set(files); M = J.get('manifest.json')
    if not isinstance(M, dict): return bad or ['manifest.json: 읽지 못함'], say, ledger, J

    # 2. 목차: 이름, 공연, legacyId
    pid = M.get('id'); rights = M.get('rights') or {}; link = {}             # link: 파일 -> 권리 칸
    if not isinstance(pid, str) or not ID.fullmatch(pid): err('manifest.json', f'패키지 id 는 [a-z0-9-]+ 만: {pid!r}')
    elif pid != os.path.basename(root): err('manifest.json', f'id({pid})와 폴더 이름({os.path.basename(root)})이 다름')
    tie = tier(rights, have, link, err); grants(rights, err)
    tie('manifest.json', 'manifest.json', 'tables')
    S = M.get('score') or {}; score = None
    if S.get('grid') is not None and tie('manifest.score', S['grid'], S.get('rights')): score = J.get(S['grid'])
    if M.get('cover'): tie('manifest.cover', M['cover'].get('file'), M['cover'].get('rights')); recipe(M['cover'], err)
    names = M.get('about') or []                                          # 곡 이야기: 언어마다 파일 하나. 목차에 적은 것과 있는 것이 같아야 한다
    if not isinstance(names, list): err('manifest.about', '파일 이름의 목록이 아님'); names = []
    for f in names:
        if not isinstance(f, str) or not ABOUT.fullmatch(f): err('manifest.about', f'about.<언어>.json 이 아님: {f!r}')
        elif tie('manifest.about', f, 'story') and f in J: about(f, J[f], M, J, err)
    for f in files:
        if ABOUT.fullmatch(f) and f not in names: err(f, '목차의 about 에 없는 파일')
    life = kin(root, M, names, err)                                       # 작곡가 글은 패키지 밖에 있다. 이상하면 None 이고, 그때는 하나도 열지 않는다
    for e in sorted(set(life or {}) - {'ko.json', 'webp'}):                # 다른 언어의 작곡가 글. 곡 이야기에 그 언어가 있으면 같은 눈으로 본다
        w = f'people/{os.path.basename(life[e])}'
        if f'about.{e}' not in names: continue
        try:
            X = load(life[e]); person(w, X, M['composer']['id'], err)
            if X.get('lang') != e[:-5]: err(w, f'lang 이 파일 이름과 다름: {X.get("lang")!r}')
        except (ValueError, RecursionError, AttributeError) as x: err(w, f'읽지 못함: {x}')
    if life is not None and names and 'ko.json' not in life: say.append(f'작곡가 글이 없음: people/{M["composer"]["id"]}.ko.json')
    elif life and names:
        w = f'people/{M["composer"]["id"]}'
        try:
            X = load(life['ko.json']); person(f'{w}.ko.json', X, M['composer']['id'], err)
            if X.get('face') and 'webp' not in life: say.append(f'초상 그림이 없음: {w}.webp')
            elif X.get('face'):
                with open(life['webp'], 'rb') as g: HEAD['.webp'](g.read(64)) or err(f'{w}.webp', '확장자와 실제 내용이 다름')
        except (ValueError, RecursionError, AttributeError) as x: err(f'{w}.ko.json', f'읽지 못함: {x}')
    if score is not None and (score.get('id') != S.get('id') or score.get('bars') != S.get('bars')): err('score.json', '목차의 score 와 id 나 마디 수가 다름')
    P = M.get('performances') or []; ids = [p.get('id') for p in P]
    if not P: err('manifest.json', '공연이 없음')
    if len(set(map(str, ids))) != len(ids): err('manifest.json', '공연 id 가 겹침')
    if M.get('appMain') not in ids: err('manifest.json', f'appMain 이 공연에 없음: {M.get("appMain")!r}')
    owner = {}                                                            # 이웃 패키지까지 보아 legacyId 가 겹치면 멈춘다
    for n in sorted(os.listdir(os.path.dirname(root))):
        q = os.path.join(os.path.dirname(root), n, 'manifest.json')
        if n != os.path.basename(root) and os.path.isfile(q):
            try:
                for x in load(q).get('performances', []): owner[unicodedata.normalize('NFC', str(x.get('legacyId')))] = n
            except (ValueError, AttributeError): say.append(f'이웃 패키지 {n} 의 목차를 읽지 못해 legacyId 를 견주지 못함')
    for p in P:
        model(p, err); l = p.get('legacyId')
        if l is None: continue
        if not isinstance(l, str) or not LEGACY.fullmatch(l): err(f'공연 {p.get("id")}', f'legacyId 가 .mid 이름이 아님: {l!r}'); continue
        l = unicodedata.normalize('NFC', l)
        if l in owner: err(f'공연 {p.get("id")}', f'legacyId 가 겹침: {l} ({owner[l]})')
        owner[l] = p.get('id')

    # 3. 공연마다
    for p in P:
        i = p.get('id'); shown(p, err)
        if not isinstance(i, str) or not ID.fullmatch(i): err('manifest.json', f'공연 id 는 [a-z0-9-]+ 만: {i!r}'); continue
        performance(root, f'performances/{i}', p, M, score, files, have, J, tie, err)
        if 'special' in p and cast(p, err):                                # 무대가 없거나 맞지 않아도 곡은 기본 무대로 나오니 알리기만 한다
            q = os.path.join(os.path.dirname(os.path.dirname(root)), 'specials', p['special']['id'], 'special.json')
            if not os.path.isfile(q): say.append(f'공연 {i}: 스페셜 무대 {p["special"]["id"]} 이 없어 기본 무대로 나옴'); continue
            try: say += [f'공연 {i}: {x}. 기본 무대로 나옴' for x in misfit(p['special'], S.get('id'), load(q))]
            except (ValueError, RecursionError, AttributeError, TypeError) as e: say.append(f'공연 {i}: 스페셜 무대 {p["special"]["id"]} 의 목차를 읽지 못함: {e}')

    # 4. 권리 대장: 폴더의 모든 파일
    ledger = tally(root, files, link, rights, err); hearing(P, rights, ledger, err)
    return bad, say, ledger, J


def recipe(C, err):
    """표지의 이름(name: 앱이 부르는 이름)과 움직이는 표지를 그리는 법(draw)"""
    w = 'manifest.cover'; col = lambda v: isinstance(v, str) and bool(re.fullmatch(r'#[0-9a-f]{6}', v)); num = lambda v: type(v) in (int, float) and 0 <= v <= 10; two = lambda v: isinstance(v, list) and len(v) == 2 and all(map(num, v))
    table = lambda ok: lambda v: isinstance(v, dict) and all(re.fullmatch(r'[a-z0-9_]+', k) and ok(x) for k, x in v.items())
    KIND = {**dict.fromkeys(('hi', 'lo', 'glow', 'hub'), col), **dict.fromkeys(('w', 'a', 'th', 'stars', 'cap'), num), 'r': two, 'at': two, 'c': table(col), 'own': table(col), 'fat': table(num), 'band': table(two), 'make': lambda v: v in ('star', 'rounds', 'butterfly', 'chase', 'crescendo')}
    if 'name' in C and not (isinstance(C['name'], str) and ID.fullmatch(C['name'])): err(w, f'name 은 [a-z0-9-]+ 만: {C["name"]!r:.60}')
    if 'draw' not in C: return
    if not isinstance(C['draw'], dict) or not col(C.get('bg')): err(w, 'draw 는 묶음이고 바탕색(bg)과 함께 쓴다'); return
    for k, v in C['draw'].items():
        if k not in KIND: err(w, f'draw 에 모르는 칸: {k!r}')
        elif not KIND[k](v): err(w, f'draw.{k} 의 값이 이상함: {v!r:.60}')


def shown(p, err):
    """앱이 보일 출처 글(credit)과, 누가 이끄는지 손으로 바로잡은 대목(lead)"""
    w = f'공연 {p.get("id")}'; C, L = p.get('credit'), p.get('lead')
    if 'credit' in p and not (isinstance(C, dict) and isinstance(C.get('ko'), str) and C['ko'].strip()): err(w, 'credit 은 {"ko": 글}')
    if 'lead' in p and not (isinstance(L, list) and L and all(isinstance(x, dict) and all(type(x.get(k)) in (int, float) for k in ('from', 'to')) and 0 <= x['from'] < x['to'] and isinstance(x.get('parts'), list) and x['parts'] and all(isinstance(i, str) and re.fullmatch(r'[a-z0-9_]+', i) for i in x['parts']) for x in L)): err(w, 'lead 는 [{"from": 초, "to": 초, "parts": [앱 악기]}]')


def prose(f, X, keys, err):
    for k in keys:
        if not isinstance(X.get(k), str) or not X[k].strip(): err(f, f'{k} 가 비었음')


def road(f, L, err):
    if not isinstance(L, list) or len(L) < 3: err(f, 'path 는 셋 이상'); return
    for i, x in enumerate(L):
        if not isinstance(x, dict) or type(x.get('year')) is not int or not x.get('text'): err(f, f'path {i + 1}번째에 year 나 text 가 없음'); return
        if i and x['year'] < L[i - 1]['year']: err(f, f'path 의 해가 거꾸로임: {L[i - 1]["year"]} 다음 {x["year"]}')


def links(f, L, err):
    if not isinstance(L, list) or not L: err(f, 'links 가 없음'); return
    for x in L:
        if not isinstance(x, dict) or not x.get('name') or not re.fullmatch(r'https://[^\s<>"]+', str(x.get('url'))): err(f, f'링크는 이름과 https 주소: {x!r:.80}')


EFFORT = ('low', 'medium', 'high', 'xhigh', 'max')


def spoken(X):
    """만든 이의 말이 있는 연주와 칸 수. 한국어와 영어가 같아야 한다"""
    L = X.get('made') if isinstance(X, dict) else None; return [(str(m.get('performance')), len(m['rows']) if isinstance(m.get('rows'), list) else 0) for m in L if isinstance(m, dict)] if isinstance(L, list) else []


def told(f, lang, L, P, err):
    """만든 이의 말: 연주를 만든 에이전트가 스스로 적은 글. 그 연주에는 만든 모델도 적혀 있어야 한다"""
    if not isinstance(L, list) or not L or not all(isinstance(m, dict) and isinstance(m.get('performance'), str) for m in L): err(f, 'made 는 비어 있지 않은 목록이고, 칸마다 연주(performance)의 id 를 적는다'); return
    if len({m.get('performance') for m in L}) != len(L): err(f, 'made 에 같은 연주가 두 번 있음')
    for m in L:
        p = P.get(m.get('performance')) or {}; R = m.get('rows'); prose(f, m, ('hello',), err)
        if p.get('kind') != 'agent': err(f, f'made 는 에이전트가 만든 연주를 가리킨다: {m.get("performance")!r}'); continue
        if not isinstance(p.get('made'), dict) or not p['made'].get('model'): err(f, f'만든 이의 말이 있는데 목차에 만든 모델(made.model)이 없음: {p.get("id")}')
        if not isinstance(R, list) or not R or not all(isinstance(x, dict) and all(isinstance(x.get(k), str) and x[k].strip() for k in ('title', 'text')) for x in R): err(f, 'made 의 rows 는 title 과 text 의 목록'); continue
        if len(R) > 8: err(f, f'made 의 rows 는 여덟 칸까지(곡 파일을 열 때 앱이 그만큼만 보인다): {len(R)}칸')
        if lang == 'en' and re.search('[가-힣]', json.dumps(m, ensure_ascii=False)): err(f, f'영어 글에 한글이 있음: {p.get("id")}')


def model(p, err):
    """목차의 performances[].made: 만든 모델의 이름과 추론 수준"""
    if 'made' not in p: return
    x = p['made']; w = f'공연 {p.get("id")}'
    if not isinstance(x, dict) or set(x) - {'model', 'effort'} or not isinstance(x.get('model'), str) or not 0 < len(x['model'].strip()) <= 60: err(w, f'made 는 model(60자까지)과 effort 만: {x!r:.80}'); return
    if p.get('kind') != 'agent': err(w, 'made 는 에이전트가 만든 연주에만')
    if 'effort' in x and x['effort'] not in EFFORT: err(w, f'made.effort 는 {EFFORT} 가운데 하나: {x["effort"]!r}')


def about(f, X, M, J, err):
    """곡 이야기(orchestra-about/0). 들을 곳은 해설의 자리를 가리키기만 한다"""
    lang = ABOUT.fullmatch(f).group(1); P = {p.get('id'): p for p in M.get('performances') or []}
    if X.get('lang') != lang: err(f, f'lang 이 파일 이름과 다름: {X.get("lang")!r}')
    if type(X.get('year')) is not int: err(f, 'year 가 정수가 아님')
    prose(f, X, ('lead', 'what', 'behind'), err); road(f, X.get('path'), err); links(f, X.get('links'), err)
    for x in X.get('links') or []:
        if isinstance(x, dict) and x.get('kind') not in ('score', 'text'): err(f, f'링크의 kind 는 score 나 text: {x.get("kind")!r}')
    L = X.get('listen') or {}; q = L.get('performance'); S = J.get(f'performances/{q}/story.{lang}.json')
    if q not in P: err(f, f'listen 의 공연이 없음: {q!r}')
    elif not isinstance(S, dict): err(f, f'listen 이 가리킬 해설이 없음: performances/{q}/story.{lang}.json')
    else:
        spots = [(e.get('at'), e.get('atSec')) for e in S.get('entries', [])]
        for x in L.get('at') or [{}]:
            if (x.get('at'), x.get('atSec')) not in spots: err(f, f'그 자리에 해설이 없음: {x.get("at", x.get("atSec"))!r}')
            if not x.get('say'): err(f, 'listen 의 say 가 비었음')
    if 'made' in X: told(f, lang, X['made'], P, err)
    if lang == 'ko' and 'about.en.json' in (M.get('about') or []) and spoken(X) != spoken(J.get('about.en.json')): err(f, f'만든 이의 말(made)의 연주와 칸 수가 영어 글과 다름: {spoken(X)} / {spoken(J.get("about.en.json"))}')
    for x in X.get('near') or []:
        if not isinstance(x, dict) or not ID.fullmatch(str(x.get('id'))) or x.get('id') == M.get('id') or type(x.get('year')) is not int: err(f, f'near 는 다른 곡의 id 와 year: {x!r:.60}')
    can = P.get(q) or {}
    for k in X.get('play') or []:
        if k not in ('walk', 'here', 'king'): err(f, f'모르는 play: {k!r}')
        if k == 'walk' and 'walk' not in (can.get('audio') or {}): err(f, 'play 에 walk 가 있는데 그 공연에 걷기 음원이 없음')
        if k == 'here' and not (can.get('conduct') or {}).get('playable'): err(f, 'play 에 here 가 있는데 엔진으로 연주할 수 없는 공연임')


def portrait(f, X, err):
    """작곡가 글의 선택 칸: 찾는 말(search), 다음 곡의 원어 제목(next[].orig), 초상(face)이나 초상이 없는 까닭(noFace)"""
    said = lambda v: isinstance(v, str) and bool(v.strip()); F = X.get('face')
    for k in ('search', 'noFace'):
        if k in X and not said(X[k]): err(f, f'{k} 가 비었음')
    for x in X.get('next') or []:
        if not isinstance(x, dict) or 'orig' in x and not said(x['orig']): err(f, f'next 의 원어 제목(orig)이 글자가 아님: {x!r:.60}')
    if F is None: return
    if 'noFace' in X: err(f, 'face 와 noFace 는 함께 쓰지 않는다')
    if not isinstance(F, dict): err(f, f'face 가 묶음이 아님: {F!r:.60}'); return
    if set(F) - {'by', 'year', 'circa', 'note', 'source'}: err(f, f'초상에 모르는 칸: {sorted(set(F) - {"by", "year", "circa", "note", "source"})}')   # 그림은 언제나 people/<id>.webp 라 이름을 적지 않는다
    B = F.get('by')
    if not isinstance(B, dict) or not said(B.get('ko')) or not said(B.get('en')): err(f, '초상의 화가(by.ko, by.en)가 없음')
    if type(F.get('year')) is not int and not re.fullmatch(r'\d{4}s', str(F.get('year'))): err(f, f'초상의 해는 정수나 1890s 꼴: {F.get("year")!r:.20}')
    if not re.fullmatch(r'https://[^\s<>"]+', str(F.get('source'))): err(f, f'초상의 원문 주소(source)는 https 주소: {F.get("source")!r:.60}')


def person(f, X, cid, err):
    """작곡가 글(orchestra-person/0). 여러 곡이 함께 쓰므로 패키지 밖 people/ 에 하나만 둔다"""
    if X.get('format') != PERSON: err(f, f'형식이 {PERSON} 이 아님: {X.get("format")!r}')
    if X.get('id') != cid: err(f, f'id 가 목차의 작곡가와 다름: {X.get("id")!r}')
    portrait(f, X, err); N, Y = X.get('name'), X.get('years')
    if 'name' in X and not (isinstance(N, dict) and all(isinstance(N.get(k), str) and N[k].strip() for k in ('ko', 'short'))): err(f, 'name 은 {"ko": 온 이름, "short": 짧은 이름, "en": 원래 이름}')
    if 'years' in X and not (isinstance(Y, list) and 1 <= len(Y) <= 2 and all(type(y) is int for y in Y)): err(f, 'years 는 [태어난 해, 떠난 해]')
    prose(f, X, ('from', 'lead', 'who'), err); road(f, X.get('path'), err); links(f, X.get('links'), err); t = TRACE.search(json.dumps(X, ensure_ascii=False))
    if t: err(f, f'내부 경로나 주소가 들어 있음: {t.group()[:12]}…')


def timbres(base, A, inside, err):
    """피아노 음색별 음원: 음색마다 이름이 있고, 가벼운 것은 원래 것이 있는 음색에만"""
    X, Y = A.get('piano'), A.get('pianoSmall'); held = {}
    if Y and not X: err(base, 'pianoSmall 은 piano 와 함께만 쓴다')
    for k, x, ext in (('piano', X, '.mp3'), ('pianoSmall', Y, '.m4a')):
        if not x or not safe(x.get('dir')): continue
        L = [os.path.splitext(os.path.basename(f)) for f in inside if os.path.dirname(f) == x['dir']]; held[k] = {n for n, _ in L}
        if any(e != ext for _, e in L): err(base, f'{k} 의 소리는 {ext} 만')
    if 'piano' not in held: return
    N = X.get('names'); N = N if isinstance(N, dict) else {}; bad = sorted(k for k, v in N.items() if not isinstance(v, dict) or not isinstance(v.get('ko'), str) or not v['ko'].strip())
    if set(N) - {'main'} != held['piano'] or bad: err(base, f'piano.names 는 음색마다의 이름(ko). 어긋난 것: {bad or sorted(set(N) - {"main"} ^ held["piano"])}')
    more = held.get('pianoSmall', set()) - held['piano']
    if more: err(base, f'원래 음원이 없는 가벼운 음색: {sorted(more)}')


def performance(root, base, p, M, score, files, have, J, tie, err):
    A = p.get('audio') or {}; full = lambda f: f'{base}/{f}'; get = lambda f: J.get(full(f)); inside = [f[len(base) + 1:] for f in files if f.startswith(base + '/')]
    x = p.get('score', M.get('score')); tie(base, full('score.mid'), x.get('rights') if isinstance(x, dict) else None)   # 악보의 출처가 다른 공연은 score 칸에 권리 칸을 따로 적는다
    L = p.get('files'); now = [f for f in inside if '/' not in f]             # 있어야 할 표의 목록. 통째로 지운 것도, 적지 않고 넣은 것도 잡는다
    if not isinstance(L, list): err(base, '목차에 표 목록(files)이 없음. stamp.py 로 적는다')
    else:
        for f in sorted(set(map(str, L)) - set(now)): err(base, f'파일이 없음: 목차의 표 {f}')
        for f in sorted(set(now) - set(map(str, L))): err(base, f'목차의 표 목록에 없는 파일: {f}')
    for f in inside:                                                      # 이름이 정해진 표와 해설은 파일 이름으로 권리 칸을 잇는다
        if f in TABLES: tie(base, full(f), 'tables')
        elif STORY.fullmatch(f): tie(base, full(f), 'story')
    if 'main' not in A: err(base, 'audio.main 이 없음')
    for k in ('main', 'small'):
        if k in A: tie(base, full(A[k].get('file')), A[k].get('rights'))
    for k in SETS:
        if k not in A: continue
        d = A[k].get('dir')
        if not safe(d): err(base, f'패키지 밖을 가리키거나 잘못된 경로: {d!r}'); continue
        L = [f for f in inside if os.path.dirname(f) == d]
        if not L: err(base, f'파일이 없음: {d}/')
        for f in L:
            if not SUB.fullmatch(os.path.splitext(os.path.basename(f))[0]): err(full(f), 'id 는 [a-z0-9_-]+ 만')
            tie(base, full(f), A[k].get('rights'))

    timbres(base, A, inside, err)
    if 'season' in p:                                                      # 앨범과 계절이 다른 공연만. 없으면 앨범의 season
        s = p['season'].get('path') if isinstance(p['season'], dict) else None
        if not isinstance(s, list) or not s or not all(isinstance(x, str) and x in SEASONS for x in s): err(base, f'season.path 는 봄, 여름, 가을, 겨울의 차례: {p["season"]!r:.60}')

    for k in ('main', 'small') + SETS:                                      # 음원의 지문. 걷기는 walk.json 이 따로 갖는다
        at = A.get(k, {}).get('file') or A.get(k, {}).get('dir')
        if not at or not safe(at): continue
        one = 'file' in A[k]; real = {f: sha(f'{root}/{base}/{f}')[:8] for f in inside if (f == at if one else os.path.dirname(f) == at)}; r = A[k].get('rev')
        real = {at if one else os.path.splitext(os.path.basename(f))[0]: v for f, v in real.items()}; r = {at: r} if one else r if isinstance(r, dict) else {}
        for f in sorted(set(real) | set(r)):
            if not re.fullmatch('[0-9a-f]{8}', str(r.get(f))): err(base, f'{k} 의 지문(rev)이 목차에 없음: {f}. stamp.py 로 적는다')
            elif f not in real: one or err(base, f'파일이 없음: {k} 의 {f}')
            elif real[f] != r[f]: err(base, f'{k} 의 소리가 목차의 지문과 다름: {f} (목차 {r[f]}, 실제 {real[f]})')
    for f in now:                                                          # 표는 모두 이 악보의 것이어야 한다
        x = J.get(full(f), {}).get('score')
        if x is not None and x != (M.get('score') or {}).get('id'): err(full(f), f'score 가 목차의 악보 id 와 다름: {x!r}')

    # 악기 이름표
    T, parts, apps = get('parts.json'), None, set()
    if T:
        parts = {x.get('id'): x for x in T.get('parts', [])}; apps = {x.get('app') for x in T['parts']}
        if len(parts) != len(T['parts']): err(full('parts.json'), '악보 줄이 겹침')
        for n, x in parts.items():
            if not isinstance(n, str) or not n.strip() or re.search(r'[/\\\x00-\x1f]', n): err(full('parts.json'), f'악보 줄 이름이 잘못됨: {n!r}')
            for k in ('app', 'group', 'shape'):
                if (k == 'app' or k in x) and not SUB.fullmatch(str(x.get(k))): err(full('parts.json'), f'{n}: {k} 는 [a-z0-9_-]+ 만')
            if 'seat' in x and x['seat'] not in parts: err(full('parts.json'), f'{n}: 없는 줄과 자리를 나눔 {x["seat"]!r}')
        if score and set(parts) != {n[0] for n in score['notes']}: err(full('parts.json'), 'score.json 의 줄과 다름')
        if 'solo' in A and safe(A['solo'].get('dir')):
            o = {os.path.splitext(os.path.basename(f))[0] for f in inside if os.path.dirname(f) == A['solo']['dir']}
            if o - apps: err(base, f'이름표에 없는 악기의 크게 듣기 {sorted(o - apps)}')
            only = A['solo'].get('only')                                    # 국악기만 듣기처럼 몇 악기만 둔 곡. 그 소리에는 완성본이 깔려 있지 않다(tools/balance.py 도 읽는다)
            if only is not None and (not isinstance(only, list) or not only or not all(isinstance(x, str) for x in only) or len(set(only)) != len(only) or set(only) - apps): err(base, f'solo.only 는 이름표에 있는 악기의 목록: {only!r:.80}'); only = None
            for x in sorted((apps if only is None else set(only)) - o): err(base, f'파일이 없음: 이름표에 있는 악기 {x} 의 크게 듣기')
            for x in sorted(o - set(only) if only is not None else ()): err(base, f'solo.only 에 없는 악기의 소리: {x}')

    # 현악 독주의 활. 이음줄을 가져온 악보가 score.mid 와 다를 수 있어 권리 칸을 공연마다 따로 적는다
    if full('bowing.json') in have or 'bowing' in p:
        x = p.get('bowing'); tie(base, full('bowing.json'), x.get('rights') if isinstance(x, dict) else None)
        if get('bowing.json'): bowing(full('bowing.json'), get('bowing.json'), f'{root}/{base}/score.mid', parts, err)

    # 박과 시각
    B = get('beats.json'); clock = {k: v['shiftSec'] for k, v in A.items() if isinstance(v, dict) and 'shiftSec' in v}
    for k in ('main', 'small'):
        if clock.get(k): err(base, f'{k} 는 기준 음원이라 shiftSec 을 가질 수 없음')
    if B:
        b, m, n = B.get('beats') or [], B.get('bars_at') or [], (M.get('score') or {}).get('bars')
        if n and len(m) != n + 1: err(full('beats.json'), f'bars_at 이 {len(m)}개(마디 {n} + 1 이어야 함)')
        for name, x in (('beats', b), ('bars_at', m)):
            if len(x) < 2 or any(q <= r for r, q in zip(x, x[1:])): err(full('beats.json'), f'{name} 가 차례로 커지지 않음')
        if not set(m) <= set(b): err(full('beats.json'), 'bars_at 에 beats 에 없는 시각이 있음')
        if not B.get('meters') and B.get('beatsPerBar') and (len(b) != (len(m) - 1) * B['beatsPerBar'] + 1 or b[::B['beatsPerBar']] != m): err(full('beats.json'), 'beatsPerBar 와 bars_at 이 맞지 않음')
        if b and p.get('seconds') and b[-1] > p['seconds'] + .05: err(full('beats.json'), '박이 음원보다 김')

    if not isinstance(p.get('seconds'), (int, float)) or p['seconds'] <= 0: err(base, 'main 음원의 길이(seconds)가 목차에 없음')
    Y = get('sync.json')                                                  # 악보와 main 의 시각이 다를 때만 두는 대응표 [[음원 초, 악보 초], …]
    if Y:
        q = Y.get('points') or []
        if len(q) < 2 or any(b[0] <= a[0] or b[1] < a[1] for a, b in zip(q, q[1:])): err(full('sync.json'), '대응표의 시각이 차례로 커지지 않음')
        if abs((Y.get('audioDuration') or 0) - (p.get('seconds') or 0)) > .05: err(full('sync.json'), f'다른 음원의 대응표: 길이 {Y.get("audioDuration")}초, 이 공연은 {p.get("seconds")}초')

    # 악기 밝기와 무대
    V, G = get('activity.json'), get('stage.json')
    if V:
        w = V.get('parts') or []; n = len(w)
        try:
            size = len(base64.b64decode(V.get('env', ''), validate=True))
        except ValueError: size = -1
        if size != n * V.get('frames', 0): err(full('activity.json'), f'env 크기가 줄 수×칸 수와 다름({size})')
        if parts is not None and set(w) != set(parts): err(full('activity.json'), 'parts.json 의 줄과 다름')
        if any(not 0 <= x[1] < n for x in V.get('notes', [])): err(full('activity.json'), '없는 줄의 음표가 있음')
        if 'walk' in A and V.get('shiftSec', 0) != clock.get('walk', 0): err(full('activity.json'), f'shiftSec({V.get("shiftSec", 0)})이 걷기 음원({clock.get("walk", 0)})과 다름')
    if G:
        for k in ('groups', 'same_seat'):
            if k in G: err(full('stage.json'), f'{k} 는 parts.json 에만 둔다')
        if parts is not None and set(G.get('players') or {}) != set(parts): err(full('stage.json'), 'parts.json 의 줄과 다름')
        for k in G.get('seats') or {}:
            if not SUB.fullmatch(k): err(full('stage.json'), f'자리 id 는 [a-z0-9_-]+ 만: {k!r}')
        W = G.get('world')
        if W is not None:                                                 # 배경이 있는 무대: 앱이 이름과 박을 이 표에서 읽는다
            n = len((B or {}).get('bars_at') or []) - 1; curve = lambda q: isinstance(q, list) and len(q) > 0 and all(isinstance(x, list) and len(x) == 2 and 1 <= x[0] <= n + 1 and 0 <= x[1] <= 1 for x in q) and all(a[0] < b[0] for a, b in zip(q, q[1:]))
            if not isinstance(W, dict) or not SUB.fullmatch(str(W.get('scene'))): err(full('stage.json'), f'world.scene 은 [a-z0-9_-]+ 만: {W.get("scene") if isinstance(W, dict) else W!r}')
            else:
                if set(W) & {'id', 'leads'}: err(full('stage.json'), 'world 의 id 와 leads 는 변환기가 만든다')
                if not (B or {}).get('beatsPerBar'): err(full('stage.json'), 'world 가 있으면 beats.json 의 beatsPerBar 가 있어야 함')
                for x in ('form', 'fall', 'open'):
                    if x in W and not curve(W[x]): err(full('stage.json'), f'world.{x} 는 [마디, 0~1] 이 차례로 이어져야 함')
                if any(not isinstance(x, int) or not 1 <= x <= n for x in W.get('marks', [])): err(full('stage.json'), 'world.marks 에 곡 밖의 마디가 있음')
                for x in (parts or {}).values():
                    if not isinstance((x.get('name') or {}).get('ko'), str): err(full('parts.json'), f'{x.get("id")}: world 가 있는 무대에는 보이는 이름 name.ko 가 있어야 함')

    if 'seat' in A and safe(A['seat'].get('dir')) and G:                    # 자리마다 소리 하나
        o = {os.path.splitext(os.path.basename(f))[0] for f in inside if os.path.dirname(f) == A['seat']['dir']}; w = set(G.get('seats') or {})
        if o != w: err(base, f'자리와 자리 음원이 다름: 파일이 없음 {sorted(w - o)}, 자리가 없음 {sorted(o - w)}')
    for k in ('seat', 'walk'):                                             # 자리와 걷기 화면은 이 표들이 있어야 열린다
        for f in ('parts.json', 'beats.json', 'stage.json', 'activity.json'):
            if k in A and not get(f): err(base, f'파일이 없음: audio.{k} 에 필요한 {f}')

    # 배역, 지휘, 엔진
    E = get('engine.json')
    if E:
        for x in E.get('packs', []):
            if not isinstance(x, dict) or x.get('from') not in ('package', 'shared-pack', 'legacy-app') or not SUB.fullmatch(str(x.get('id'))): err(full('engine.json'), f'출처 없는 소리 묶음 참조: {x!r}')
        for k, q in (E.get('companionCastings') or {}).items():
            if f'performances/{q}/casting.json' not in have or f'performances/{q}/engine.json' not in have: err(full('engine.json'), f'보조 배역 {k} 의 공연 {q} 에 casting.json 이나 engine.json 이 없음')
        for k, q in (E.get('legacyFiles') or {}).items():
            if not re.fullmatch(r'[a-z0-9-]+\.json', str(q)): err(full('engine.json'), f'legacyFiles.{k} 이름이 잘못됨: {q!r}')
    if (p.get('conduct') or {}).get('playable'):
        for f in ('beats.json', 'engine.json', 'conduct.json', 'casting.json'):
            if not get(f): err(base, f'엔진 연주 가능(playable)인데 {f} 이 없음')
        if not score: err(base, '엔진 연주 가능(playable)인데 악보 격자(score.json)가 없음')
    C = get('casting.json')
    if C and parts is not None:
        lost = [k for k in C.get('parts', {}) if k not in parts and not any(n.split(' ')[0] == k for n in parts)]
        if lost: err(full('casting.json'), f'이름표에 없는 줄 {lost}')

    # 이어달리기와 해설
    R = get('relay.json')
    if R and B:
        for s in [R.get('intro')] + R.get('steps', []):
            for x in [s] + s.get('lead', []) if s else []:
                a = x.get('bars') or [0, 0]
                if not 1 <= a[0] <= a[1] < len(B['bars_at']): err(full('relay.json'), f'마디가 곡 밖: {a}')
                if parts is not None and x.get('part') is not None and x['part'] not in parts: err(full('relay.json'), f'이름표에 없는 줄 {x["part"]!r}')
    for f in (f for f in inside if STORY.fullmatch(f)):
        last = -1.; L = (get(f) or {}).get('entries', [])
        for k, e in enumerate(L):
            try:
                if ('at' in e) == ('atSec' in e): raise ValueError('at 과 atSec 가운데 하나만 적는다')
                if 'at' in e and not B: raise ValueError('박 표(beats.json)가 없는 공연은 at 이 아니라 atSec 으로 적는다')
                t = seconds(B, e['at']) if 'at' in e else float(e['atSec'])
                if k == 0 and (e['at'] != '1.1' if 'at' in e else t != 0): raise ValueError('첫 해설은 "1.1"(앱에서는 0초), 박 표가 없으면 atSec 0 이어야 함')
                if p.get('seconds') and t >= p['seconds']: raise ValueError(f'음원({p["seconds"]}초)이 끝난 뒤의 시각 {t}')
                if t <= last: raise ValueError('시각이 차례로 커지지 않음')
                last = t
            except (ValueError, TypeError, KeyError) as x: err(full(f), f'{k + 1}번째 해설: {x}')
            if not isinstance(e.get('title'), str) or ' · ' not in e['title'] or re.search('도슨트|마루|나래|지음', e['title']): err(full(f), f'{k + 1}번째 제목이 "장면명 · 감상 포인트" 꼴이 아님')
    if 'walk' in A: walk(root, base, A['walk'], parts, have, J, tie, err)


def bowing(f, X, score, parts, err):
    """활 표(orchestra-bowing/0): 악기 하나의 음마다 2비트(0 이어 감, 1 바꿈, 2 내림활, 3 올림활). 다른 버전의 표를 넣으면 음 수가 맞지 않는다"""
    app = X.get('app')
    if not SUB.fullmatch(str(app)): return err(f, f'app 은 [a-z0-9_-]+ 만: {app!r}')
    if parts is not None and app not in {x.get('app') for x in parts.values()}: return err(f, f'이름표에 없는 악기 {app!r}')
    try: size = len(base64.b64decode(X.get('strokes'), validate=True))
    except (TypeError, ValueError, binascii.Error): return err(f, '활 표시(strokes)를 읽지 못함(base64 가 아님)')
    if not size: return err(f, '활 표시(strokes)가 비었음')
    try: T = played(score)
    except (OSError, ValueError) as e: return err(f, f'음 수를 세지 못함: {e}')
    n = sum(k for name, k in T if parts is None or (parts.get(name) or {}).get('app') == app); want = (n + 3) // 4
    if size > want or parts is not None and size != want: err(f, f'활 표시가 {size}바이트인데 악보의 음 {n}개에는 {want}바이트' + ('까지' if parts is None else ''))   # 이름표가 없으면 어느 줄인지 몰라 넘치는지만 본다


def walk(root, base, a, parts, have, J, tie, err):
    """걷기: 칸 파일, 묶음 수, 바이트 자리, 지문. 앞에 출처 표시(ID3)가 붙어 올 수 있어 앱처럼 뒤에서부터 센다"""
    if not safe(a.get('file')): return err(base, f'패키지 밖을 가리키거나 잘못된 경로: {a.get("file")!r}')
    f = f'{base}/{a["file"]}'
    if not safe(a.get('dir')): return err(base, f'걷기 칸의 폴더(audio.walk.dir)가 없거나 잘못됨: {a.get("dir")!r}')
    if not tie(base, f, a.get('rights')) or f not in J: return
    W, d = J[f], f'{base}/{a["dir"]}'; G, rows = W.get('groups') or [], W.get('slots') or []; h, total = hashlib.sha256(), 0
    ids = [g.get('id') for g in G]
    if len(set(ids)) != len(ids) or any(not SUB.fullmatch(str(x)) for x in ids): err(f, '묶음 id 가 겹치거나 [a-z0-9_-]+ 가 아님')
    if parts is not None:
        want = {}
        for n, x in parts.items():
            if 'group' in x: want.setdefault(x['group'], []).append(n)
        for g in G:
            if sorted(g.get('parts', [])) != sorted(want.get(g['id'], [])): err(f, f'묶음 {g["id"]} 의 줄이 parts.json 과 다름')
        if set(want) - set(ids): err(f, f'걷기에 없는 묶음 {sorted(set(want) - set(ids))}')
    if not re.fullmatch(r'[0-9a-f]{8}', str(W.get('rev'))): return err(f, f'지문(rev)이 잘못됨: {W.get("rev")!r}')
    if len(rows) != math.ceil(W['seconds'] / W['len']): err(f, f'칸이 {len(rows)}개({W["seconds"]}초를 {W["len"]}초로 나눈 수와 다름)')
    for k, row in enumerate(rows):
        s = f'{d}/s-{W["rev"]}-{k:03}.mp3'
        if not tie(f, s, a.get('rights')): continue
        if len(row) != len(G): err(s, f'묶음 수가 {len(row)}(12초 칸마다 {len(G)}이어야 함)'); continue
        with open(f'{root}/{s}', 'rb') as x: b = x.read()
        n = sum(q[1] for q in row if q); lead = len(b) - n; end = 0; total += n
        if lead < 0: err(s, f'파일이 {-lead}바이트 모자람'); continue
        if lead and b[:3] != b'ID3': err(s, f'앞에 모르는 {lead}바이트가 있음')
        for g, q in zip(G, row):
            if q == 0: continue
            if q[0] != end or q[1] <= 0: err(s, f'{g["id"]} 의 자리가 이어지지 않음 {q}')
            if b[lead + q[0]:lead + q[0] + 1] != b'\xff': err(s, f'{g["id"]} 의 자리에서 소리가 시작하지 않음')
            end = q[0] + q[1]
        h.update(b[lead:])
    if total != W.get('bytes'): err(f, f'bytes({W.get("bytes")})가 칸의 합({total})과 다름')
    elif h.hexdigest()[:8] != W['rev']: err(f, f'소리가 지문(rev)과 다름: {h.hexdigest()[:8]}')


if __name__ == '__main__':
    a = sys.argv[1:]; out = a.pop(a.index('--ledger') + 1) if '--ledger' in a else None; a = [x for x in a if x != '--ledger']
    if len(a) != 1: sys.exit(__doc__)
    bad, say, ledger, _ = check(a[0]); n = {}
    for x in ledger: n.setdefault(x['status'], [0, 0]); n[x['status']][0] += 1; n[x['status']][1] += x['bytes']
    if out:
        with open(out, 'w', encoding='utf-8') as f: json.dump(ledger, f, ensure_ascii=False, indent=1)
    for x in say: print('알림', x)
    for x in bad: print('✗', x)
    print(f'{"✗ 실패 " + str(len(bad)) + "건" if bad else "✓ 통과"} · 파일 {len(ledger)}개 · 권리 ' + ', '.join(f'{k} {c}개({b / 1e6:.1f}MB)' for k, (c, b) in sorted(n.items()))); sys.exit(bool(bad))
