#!/usr/bin/env python3
"""곡 목록: 패키지(packages/, people/)를 읽어 앱이 쓰는 public/songs.js(목록)와 public/texts/(해설, 곡 이야기, 작곡가 글)를 만든다. 곡 정보는 패키지에만 적고 만든 파일은 손으로 고치지 않는다.
  python3 tools/package/list.py               만든다. 바뀐 앨범을 보여 준다
  python3 tools/package/list.py --check       만들지 않고, 지금 songs.js 와 texts/ 가 패키지와 같은지만 본다(다르면 끝 코드 1)
  python3 tools/package/list.py --off <앨범>   그 곡만 옛 자리로 되돌린다: 소리와 악보는 scores/ audio/ 에서, 글은 songs-before.json 에서
  python3 tools/package/list.py --on <앨범>    다시 패키지에서 읽는다
  … --bump                                    public/index.html 의 ?v= 를 하나 올린다(맨 마지막에. 올려야 열려 있던 앱이 새 글을 받는다)
- 검사기(check.py)를 통과하지 못하는 패키지가 하나라도 있으면 아무것도 바꾸지 않는다
- 차례는 packages/order.json 의 albums 다. 거기 없는 새 앨범은 맨 뒤에 붙는다
- 영어는 한국어 옆에 적는다: 목차의 short.en, 연주의 title.en·note.en·tagline.en·credit.en, about.en.json, story.en.json, people/<작곡가>.en.json. songs.js 의 en 과 texts/en/ 으로 나가고, 영어가 없는 글은 앱이 한국어로 보인다
- 소리와 악보는 서버(packages.js)가 바로 읽으므로 이 도구를 부르지 않아도 된다"""
import datetime, hashlib, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, Stop, check, load, nfc, seconds, text
from convert import heading, life, tale

WHO = {'maru': '마루', 'narae': '나래', 'jieum': '지음'}
HEAD = '// 곡 목록. tools/package/list.py 가 packages/ 와 people/ 에서 만든다. 손으로 고치지 않는다: 패키지를 고친 뒤 다시 만든다\nwindow.SONGS = '
TAIL = ';\n// 화면이 부르는 이름\nwindow.ABOUT = window.SONGS.about; window.BOWING = window.SONGS.bowing; window.DEFAULT_ESSAYS = {}; // 해설과 긴 글은 texts.js 가 그 곡을 열 때 받아 채운다\n'
LIGHT = {'pieces': ('year', 'orig', 'mov'), 'people': ('find', 'from')}      # 목록과 찾기가 쓰는 칸. 나머지 글은 texts/ 에


def tags(pid, T):
    """곡의 성격(themes). 시작 화면이 그날의 연주회를 고를 때 쓴다(start.js). 앱이 모르는 이름은 건너뛴다"""
    if not (isinstance(T, list) and all(isinstance(x, str) and re.fullmatch('[a-z][a-z-]*', x) for x in T)): raise Stop(f'{pid}: themes 는 영어 소문자 이름의 목록입니다: {T!r:.80}')
    return T


def born(cid, W):
    """작곡가 줄의 뒤 두 칸: 생일(지금 달력의 월-일, 모르면 빈칸), 영어 이름"""
    d = W.get('birthday', '')
    if d and not (isinstance(d, str) and re.fullmatch(r'(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])', d)): raise Stop(f'people/{cid}.ko.json: birthday 는 월-일(03-07)로 적습니다: {d!r:.40}')
    return [d, W['name'].get('en', '')]


def album(pkg):
    """앨범 하나 -> songs.js 에 들어갈 몫"""
    bad, _, _, J = check(pkg)
    if bad: raise Stop(f'{os.path.basename(pkg)}: 검사에서 {len(bad)}건이 걸려 목록을 바꾸지 않았습니다\n' + '\n'.join(f'  {x}' for x in bad[:8]))
    M = J['manifest.json']; pid, C, s = M['id'], M.get('cover') or {}, M['season']; P = {p['id']: p for p in M['performances']}; ko = lambda x: (x or {}).get('ko'); L = [p for p in M['performances'] if p.get('legacyId')]
    if not L: raise Stop(f'{pid}: legacyId 가 있는 공연이 없습니다')
    if C and not C.get('name'): raise Stop(f'{pid}: 표지의 이름(cover.name)이 없습니다. 앱이 /covers/<이름>.webp 로 부릅니다')
    own = {p['legacyId']: p['season']['path'] for p in L if p.get('season')}
    X = {'piece': {'id': pid, 'by': M['composer']['id'], 'title': ko(M['title']), 'short': ko(M.get('short')) or ko(M['title']), **({'cover': C['name']} if C else {}),
                   'files': [[p['legacyId'], ko(p['title']), ko(p['note']), *([ko(p['tagline'])] if p.get('tagline') else [])] for p in L], 'season': {'path': s['path'], 'why': s['why'], **({'by': WHO[s['by']]} if s.get('by') in WHO else {}), **({'versions': own} if own else {})}, **({'themes': tags(pid, M['themes'])} if M.get('themes') else {}), **({'en': M['title']['en']} if M['title'].get('en') else {})},
         'versions': {p['legacyId']: {'real': {'real': True}, 'agent': {'agent': p.get('by'), **({} if p.get('by') in WHO else {'name': ko(p['title'])}), **(p.get('made') or {})}, 'work': {'work': p['by']} if p.get('by') else {}}[p['kind']] for p in L},
         'credits': {p['legacyId']: ko(p['credit']) for p in L if p.get('credit')}, 'lead': {p['legacyId']: [[x['from'], x['to'], x['parts']] for x in p['lead']] for p in L if p.get('lead')},
         'covers': {C['name']: {'bg': C['bg'], **C.get('draw', {})}} if C.get('draw') else {}, 'bowing': {}, 'essays': {}}
    for p in L:
        d = f'performances/{p["id"]}'; S, B, W = (J.get(f'{d}/{f}') for f in ('story.ko.json', 'beats.json', 'bowing.json'))
        if S: X['essays'][p['legacyId']] = [{'time': 0 if n == 0 else round(seconds(B, e['at']), 1) if 'at' in e else e['atSec'], 'title': e['title'], 'body': e['body']} for n, e in enumerate(S['entries'])]
        if W: X['bowing'][p['legacyId']] = [W['app'], W['strokes']]
    if J.get('about.ko.json'): X['about'] = {**heading(M), **tale(J['about.ko.json'], P, X['essays'], J)}
    X['en'] = english(M, L, P, J, X['essays']); return X


def english(M, L, P, J, essays):
    """영어로 적은 몫. 해설의 시각은 한국어 것과 같아야 하므로(메모와 들을 곳이 그 시각을 쓴다) 셈한 값을 그대로 가져온다"""
    en = lambda x: (x or {}).get('en') or ''; E = {'pieces': {}, 'credits': {p['legacyId']: en(p['credit']) for p in L if en(p.get('credit'))}, 'essays': {}, 'about': {}}
    files = {p['legacyId']: [en(p['title']), en(p['note']), *([en(p['tagline'])] if p.get('tagline') else [])] for p in L if en(p['title'])}; X = {**({'short': en(M['short'])} if en(M.get('short')) else {}), **({'files': files} if files else {})}
    if X: E['pieces'][M['id']] = X
    for p in L:
        d = f'performances/{p["id"]}'; K, S = J.get(f'{d}/story.ko.json'), J.get(f'{d}/story.en.json')
        if not S: continue
        spot = lambda s: [(e.get('at'), e.get('atSec')) for e in s['entries']]
        if not K or spot(K) != spot(S): raise Stop(f'{M["id"]}: {d}/story.en.json 의 자리가 story.ko.json 과 다릅니다')
        E['essays'][p['legacyId']] = [{'time': k['time'], 'title': e['title'], 'body': e['body']} for k, e in zip(essays[p['legacyId']], S['entries'])]
    if J.get('about.en.json'): E['about'][M['id']] = {**heading(M), **tale(J['about.en.json'], P, essays, J)}
    return E


MAPS = ('versions', 'credits', 'lead', 'covers', 'bowing', 'essays')


def before(pid):
    """옮기기 전의 글(songs-before.json)에서 그 앨범의 몫"""
    O = load_js(f'{ROOT}/tools/package/songs-before.json'); q = next((p for p in O['pieces'] if p['id'] == pid), None)
    if not q: raise Stop(f'{pid}: 옮기기 전의 글이 없습니다(3단계 뒤에 만든 곡). 되돌릴 옛 자리가 없습니다')
    F = {f[0] for f in q['files']}; return {'piece': q, **{k: {a: b for a, b in O[k].items() if a in F or k == 'covers' and a == q.get('cover')} for k in MAPS}, 'about': O['about']['pieces'].get(pid)}


def load_js(f):
    with open(f, encoding='utf-8') as o: s = o.read()
    return json.loads(s[s.index('{'):s.rindex('}') + 1])


def whole():
    """지금 앱의 songs.js 와 texts/ 를 읽어 build() 와 같은 꼴로. 읽지 못하면 None"""
    try:
        with open(f'{ROOT}/public/songs.js', encoding='utf-8') as o: s = o.read()
        S = json.loads(s[len(HEAD):s.index(TAIL)]); T = {n: load_js(f'{ROOT}/public/texts/{n}.json') for n in S.pop('texts')}; N = S.pop('en', None) or {}; Q = {n: load_js(f'{ROOT}/public/texts/en/{n}.json') for n in N.get('texts', {})}
    except (OSError, ValueError, KeyError): return None
    S['essays'] = T['all']['essays']; S['about'] = {'pieces': {p: T[p]['about'] for p in S['about']['pieces']}, 'people': {c: T[f'who-{c}'] for c in S['about']['people']}}; S['en'] = {**N, 'read': Q}; return S


def order():
    f = f'{ROOT}/packages/order.json'; O = load(f); there = sorted(n for n in os.listdir(f'{ROOT}/packages') if os.path.isfile(f'{ROOT}/packages/{n}/manifest.json'))
    lost = [a for a in O['albums'] if a not in there and a not in O['off']]
    if lost: raise Stop(f'order.json 에 있는데 패키지가 없습니다: {lost}')
    return O, O['albums'] + [n for n in there if n not in O['albums']]


def build():
    O, L = order(); S = {'composers': {}, 'pieces': [], **{k: {} for k in MAPS}, 'about': {'pieces': {}, 'people': {}}, 'en': {'composers': {}, 'pieces': {}, 'credits': {}, 'essays': {}, 'about': {'pieces': {}, 'people': {}}}}
    for pid in L:
        X = before(pid) if pid in O['off'] else album(f'{ROOT}/packages/{pid}'); S['pieces'].append(X['piece'])
        for k in MAPS:
            twice = set(S[k]) & set(X[k])
            if twice: raise Stop(f'{pid}: 다른 앨범과 이름이 겹칩니다: {sorted(twice)}')
            S[k].update(X[k])
        if X.get('about'): S['about']['pieces'][pid] = X['about']
        if X.get('en'): S['en']['about']['pieces'].update(X['en'].pop('about')); [S['en'][k].update(v) for k, v in X['en'].items()]
    people = sorted(f[:-8] for f in os.listdir(f'{ROOT}/people') if f.endswith('.ko.json'))
    for cid in [c for c in O['composers'] if c in people] + [c for c in people if c not in O['composers']]:
        W = load(f'{ROOT}/people/{cid}.ko.json'); N = W.get('name') or {}
        if not (N.get('ko') and N.get('short') and (W.get('years') or 'lead' in W)): raise Stop(f'people/{cid}.ko.json: 이름(name.ko, name.short)과 해(years)를 적습니다. 전해 오는 가락처럼 해가 없으면 글(lead)이 있어야 합니다')
        S['composers'][cid] = [N['short'], N['ko'], *(W.get('years', []) + ['', ''])[:2], *born(cid, W)]; S['about']['people'].update({cid: {**({'name': N['en']} if N.get('en') else {}), **life(W)}} if 'lead' in W else {})   # 이름과 해만 적은 작곡가는 글이 없다
        f = f'{ROOT}/people/{cid}.en.json'
        if os.path.isfile(f):
            Y = load(f); bare = lambda x: {k: v for k, v in (x.get('face') or {}).items() if k != 'note'}; bad = [k for k in ('id', 'years', 'birthday', 'search') if Y.get(k) != W.get(k)] + (['face'] if bare(Y) != bare(W) or bool((Y.get('face') or {}).get('note')) != bool((W.get('face') or {}).get('note')) else []) + (['path'] if [(x['year'], x.get('piece')) for x in Y['path']] != [(x['year'], x.get('piece')) for x in W['path']] else [])
            if bad: raise Stop(f'people/{cid}.en.json 이 한국어 글과 다릅니다: {bad}')
            S['en']['composers'][cid] = [Y['name']['short'], N['en']]; S['en']['about']['people'][cid] = {'name': N['en'], **life(Y)}
        if 'face' in W and not os.path.isfile(f'{ROOT}/people/{cid}.webp'): raise Stop(f'초상 그림이 없습니다: people/{cid}.webp')
    alone = sorted({p['by'] for p in S['pieces']} - set(S['composers']))
    if alone: raise Stop(f'작곡가 글이 없습니다: {[f"people/{c}.ko.json" for c in alone]}')
    return S


def script(S):
    """만들 파일들: {'songs.js': 글, 'texts/<앨범>.json': 글 …}. songs.js 는 열쇠마다 한 줄. 무엇이 바뀌었는지 git 에서 보이게"""
    flat = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':')) + '\n'; T = {}
    for p in S['pieces']:
        if p['id'] == 'all' or p['id'].startswith('who-'): raise Stop(f'앨범 이름으로 쓸 수 없습니다: {p["id"]}')
        E = {f[0]: S['essays'][f[0]] for f in p['files'] if f[0] in S['essays']}; A = S['about']['pieces'].get(p['id'])
        if E or A: T[p['id']] = flat({**({'essays': E} if E else {}), **({'about': A} if A else {})})
    for c, W in S['about']['people'].items(): T[f'who-{c}'] = flat(W)
    T['all'] = flat({'essays': S['essays']}); N = S['en']; light = lambda A: {m: {k: {**{q: x[q] for q in LIGHT[m] if q in x}, **({'face': 1} if m == 'people' and x.get('face') else {})} for k, x in A[m].items()} for m in LIGHT}
    for p in S['pieces']:                                                  # 영어 글이 있는 곡만. 한 연주만 옮겼으면 나머지는 한국어 그대로 함께 넣는다
        E = {f[0]: N['essays'].get(f[0]) or S['essays'][f[0]] for f in p['files'] if f[0] in S['essays']}; A = N['about']['pieces'].get(p['id'])
        if A or any(f in N['essays'] for f in E): T[f'en/{p["id"]}'] = flat({**({'essays': E} if E else {}), **({'about': A or S['about']['pieces'][p['id']]} if A or p['id'] in S['about']['pieces'] else {})})
    for c, W in N['about']['people'].items(): T[f'en/who-{c}'] = flat(W)
    if N['essays']: T['en/all'] = flat({'essays': {**S['essays'], **N['essays']}})
    L = {k: v for k, v in S.items() if k not in ('essays', 'about', 'en')}; L['about'] = light(S['about']); H = {n: hashlib.sha256(t.encode()).hexdigest()[:10] for n, t in T.items()}
    L['texts'] = {n: h for n, h in H.items() if not n.startswith('en/')}; L['en'] = {'composers': N['composers'], 'pieces': N['pieces'], 'credits': N['credits'], 'people': light(N['about'])['people'], 'texts': {n[3:]: h for n, h in H.items() if n.startswith('en/')}}
    return {**{f'texts/{n}.json': t for n, t in T.items()}, 'songs.js': rowed(L)} # songs.js 를 맨 뒤에: 글이 먼저 자리에 있어야 한다


def rowed(S):
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    def rows(x): return '[\n' + ',\n'.join(map(j, x)) + '\n]' if isinstance(x, list) else '{\n' + ',\n'.join(f'{j(k)}:{j(v)}' for k, v in x.items()) + '\n}'
    return HEAD + '{\n' + ',\n'.join(f'"{k}":' + ('{"pieces":' + rows(v['pieces']) + ',"people":' + rows(v['people']) + '}' if k == 'about' else rows(v)) for k, v in S.items()) + '\n}' + TAIL


def bump():
    f = f'{ROOT}/public/index.html'
    with open(f, encoding='utf-8') as o: s = o.read()
    V = set(re.findall(r'\.(?:js|css)\?v=([0-9a-z]+)', s)); m = re.fullmatch(r'(\d{8})([a-z]*)(\d*)', next(iter(V))) if len(V) == 1 else None
    if not m: raise Stop(f'index.html 의 ?v= 를 읽지 못했습니다: {sorted(V)}')
    old, z = m[0], m[2]; day = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).strftime('%Y%m%d'); new = f'{day}a1' if m[1] < day else m[1] + ('a' if not z else z + 'a' if z[-1] == 'z' else z[:-1] + chr(ord(z[-1]) + 1)) + m[3]
    swap(f, re.sub(r'(\.(?:js|css)\?v=)' + old + r'\b', r'\g<1>' + new, s)); print(f'?v={old} → {new}')


def swap(f, s):
    with open(f + '.part', 'w', encoding='utf-8') as o: o.write(s)
    os.replace(f + '.part', f)


def main(a):
    pub, o = f'{ROOT}/public', f'{ROOT}/packages/order.json'; flag = {k: k in a for k in ('--check', '--bump')}; a = [x for x in a if x not in flag]; keep = None
    if a:
        if len(a) != 2 or a[0] not in ('--on', '--off'): sys.exit(__doc__)
        O, L = order(); pid = a[1]
        if pid not in L: raise Stop(f'없는 앨범입니다: {pid}')
        with open(o, encoding='utf-8') as h: keep = h.read()
        if a[0] == '--off': before(pid)
        O['off'] = sorted(set(O['off']) | {pid}) if a[0] == '--off' else [x for x in O['off'] if x != pid]; swap(o, text(O))
    try: S = build()
    except BaseException:
        if keep: swap(o, keep)                                             # 목록을 만들지 못하면 되돌리기 표도 그대로 둔다
        raise
    new, was, off = script(S), whole(), load(o)['off']; os.makedirs(f'{pub}/texts', exist_ok=True); os.makedirs(f'{pub}/texts/en', exist_ok=True); old = {'songs.js': 0, **{f'texts/{n}': 0 for n in os.listdir(f'{pub}/texts') if n != 'en'}, **{f'texts/en/{n}': 0 for n in os.listdir(f'{pub}/texts/en')}}
    for n in old:
        if os.path.isfile(f'{pub}/{n}'):
            with open(f'{pub}/{n}', encoding='utf-8') as h: old[n] = h.read()
    if new != old:
        name = {x[0]: p['id'] for p in S['pieces'] for x in p['files']}; A = {p['id']: p for p in (was or {'pieces': []})['pieces']}; diff = {p['id'] for p in S['pieces'] if A.get(p['id']) != p} | (set(A) - {p['id'] for p in S['pieces']})
        if was: diff |= {name.get(k, k) for m in MAPS for k in set(S[m]) | set(was[m]) if S[m].get(k) != was[m].get(k)} | {k for m in ('pieces', 'people') for k in set(S['about'][m]) | set(was['about'][m]) if S['about'][m].get(k) != was['about'][m].get(k)}
        diff |= {n.split('/')[-1][:-5] + '(영어)' for n in set(old) | set(new) if n.startswith('texts/en/') and n != 'texts/en/all.json' and old.get(n) != new.get(n)}
        print(('✗ songs.js 나 texts/ 가 패키지와 다름: ' if flag['--check'] else '바뀐 것: ') + ', '.join(sorted(diff) or ['차례나 꼴']))
        if flag['--check']: sys.exit(1)
        for n, t in new.items():
            if old.get(n) != t: swap(f'{pub}/{n}', t)                       # 바뀐 파일만 새로 쓴다. 그래야 폰이 바뀐 것만 다시 받는다
        for n in set(old) - set(new): os.remove(f'{pub}/{n}')
    print(f'✓ {"같음" if new == old else "만듦"}: 앨범 {len(S["pieces"])}개, 작곡가 {len(S["composers"])}명' + (f' · 옛 자리로 되돌려 둔 곡: {", ".join(off)}' if off else ''))
    if flag['--bump']: bump()


if __name__ == '__main__': main(sys.argv[1:])
