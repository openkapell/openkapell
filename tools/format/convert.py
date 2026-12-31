#!/usr/bin/env python3
"""표준 곡 패키지 -> 지금 앱의 파일(한 방향, 규격 v0.11 7절). 바깥 라이브러리 없음.
  python3 convert.py packages/<곡> --out <빈 임시 폴더> --prev <이전 출력 또는 앱 폴더 | none> [--same-clock <공연 id>]
나오는 것: <out>/app/(songs, public/seats, scores, audio) · essays.json(앱 해설 꼴) · about.json(앱 곡 이야기 꼴) · bowing.json(앱 활 표 꼴, 활 표가 있는 곡만) · manifest.json(bytes·rev 를 잰 배포용 목차) · times.json(다음에 견줄 시각표) · report.json
- 검사기를 통과하지 못하면 아무것도 쓰지 않는다. 저장소 안에는 쓰지 않는다. 같은 자리에 두 번 쓰려 하면 멈춘다
- 음원과 악보는 하드링크다. 같은 디스크가 아니면 멈춘다(몰래 복사하지 않는다)
- --prev 의 시각표와 0.05초 넘게 어긋나면 멈춘다. 처음이라 견줄 것이 없으면 none 이라고 직접 적는다
- 박 표가 없는 실제 녹음은 main 의 초가 곧 시각이라, 음원의 지문이 바뀌면 멈춘다. 시각이 그대로인 것을 확인했을 때만 --same-clock 으로 지나간다"""
import json, os, re, shutil, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from check import SETS, check, load, seconds, sha

LIMIT = 0.05
NAMED = {'piano': 'synth', 'pianoSmall': 'small--synth'}                   # 앱 음원 이름의 앞말. 나머지는 층의 이름 그대로


def previous(d, pid, bare):
    """이전 시각표 {legacyId: {rev, beats}}. 앱 폴더를 주면 song.json 의 박과, 박이 없는 공연(bare)의 음원 지문을 견줄 때만 읽는다(재료로 쓰지 않는다)"""
    if d == 'none': return {}
    if os.path.isfile(f'{d}/times.json'): return load(f'{d}/times.json')
    f = f'{d}/songs/{pid}/song.json'; was = {}
    if os.path.isfile(f): s = load(f); was[s['scores'][0]] = {'rev': None, 'beats': s['beats']}
    for l in bare:
        a = f'{d}/audio/synth-{os.path.splitext(l)[0]}.mp3'
        if os.path.isfile(a): was[l] = {'rev': sha(a)[:8]}
    if was: return was
    raise SystemExit(f'✗ 견줄 이전 시각표가 없습니다: {d} (처음이면 --prev none)')


def world(pid, B, G, ids, T, R):
    """무대에 배경(stage.json 의 world)이 있는 곡만 더하는 칸. 없는 곡(산속 마왕)은 앱이 예전 길로 간다"""
    W = G.get('world')
    if not W: return {}
    P = {x['id']: x for x in T['parts']}; L = [P[p] for p in ids]; W = dict(W); leads = [ids.index(s['lead'][0]['part']) for s in R['steps']] if R else []
    return {'beatsPerBar': B['beatsPerBar'], 'apps': [p['app'] for p in L], 'names': [p['name']['ko'] for p in L], 'same': [ids.index(p['seat']) if 'seat' in p else -1 for p in L], 'world': {'id': pid, 'scene': W.pop('scene'), 'leads': leads, **W}}


def tale(X, P, essays, J):
    """곡 이야기 -> 앱의 꼴. 들을 곳의 초는 해설의 시각을 그대로 쓴다"""
    q = X['listen']['performance']; f = P[q]['legacyId']; E = [(e.get('at'), e.get('atSec')) for e in J[f'performances/{q}/story.ko.json']['entries']]
    return {'year': X['year'], 'lead': X['lead'], 'what': X['what'], 'listen': {'file': f, 'at': [[essays[f][E.index((x.get('at'), x.get('atSec')))]['time'], x['say']] for x in X['listen']['at']]}, 'behind': X['behind'],
            'path': [[x['year'], x['text']] for x in X['path']], 'play': X.get('play', []), 'near': [[x['id'], x['year']] for x in X.get('near', [])], 'links': [{'k': {'score': '악보', 'text': '글'}[x['kind']], 'n': x['name'], 's': x['note'], 'u': x['url']} for x in X['links']],
            **({'made': [{'file': P[m['performance']]['legacyId'], 'hello': m['hello'], 'rows': [[x['title'], x['text']] for x in m['rows']]} for m in X['made']]} if X.get('made') else {})}


def life(X):
    F = X.get('face'); N = X.get('next', [])
    return {**({'find': X['search']} if 'search' in X else {}), 'from': X['from'], 'lead': X['lead'], 'who': X['who'], 'path': [[x['year'], x['text'], *([x['piece']] if 'piece' in x else [])] for x in X['path']], 'next': [[x['name'], x['note']] for x in N], **({'nextOrig': [x.get('orig') for x in N]} if 'search' in X or any('orig' in x for x in N) else {}), 'links': [{'n': x['name'], 'u': x['url']} for x in X['links']],
            **({'face': {'by': F['by']['ko'], 'en': F['by']['en'], 'y': F['year'], **({'ca': 1} if F.get('circa') else {}), **({'note': F['note']} if F.get('note') else {}), 'u': F['source']}} if F else {}), **({'noFace': X['noFace']} if 'noFace' in X else {})}


def heading(M):
    """영어 제목을 앱처럼 원어 제목(orig)과 악장(mov)으로 나눈다. 악장은 로마 숫자로 시작한다"""
    t = (M.get('title') or {}).get('en'); m = re.fullmatch(r'(.+?): ([IVX]+\. .+)', t or '')
    return {} if not t else {'orig': m[1], 'mov': m[2]} if m else {'orig': t}


def main(pkg, out, prev, same=None):
    pkg, out = os.path.abspath(pkg), os.path.abspath(out); d = os.path.dirname(out)
    while d != os.path.dirname(d):                                       # 저장소(운영 앱) 안에는 쓰지 않는다
        if os.path.exists(f'{d}/.git') or os.path.exists(f'{d}/server.js'): raise SystemExit(f'✗ 앱이나 저장소 안에는 쓰지 않습니다: {out}')
        d = os.path.dirname(d)
    if os.path.exists(out) and os.listdir(out): raise SystemExit(f'✗ 출력 폴더가 비어 있지 않습니다: {out}')
    bad, say, ledger, J = check(pkg)
    if bad: raise SystemExit('\n'.join(f'✗ {x}' for x in bad) + f'\n✗ 검사에서 {len(bad)}건이 걸려 아무것도 만들지 않았습니다')
    M = J['manifest.json']; pid = M['id']; hashes = {x['file']: (x['sha256'], x['bytes']) for x in ledger}; P = {p['id']: p for p in M['performances']}
    A = P[M['appMain']]; main = f'performances/{A["id"]}'; get = lambda q, f: J.get(f'performances/{q}/{f}'); notes, made = list(say), {}

    # 시각표 보호: 같은 legacyId 의 박이 0.05초 넘게 움직이면 내 지휘와 메모가 밀린다
    if same and same not in P: raise SystemExit(f'✗ --same-clock 의 공연이 없습니다: {same}')
    times = {}
    for q, p in P.items():
        if get(q, 'sync.json'): raise SystemExit(f'✗ {q}: 지금 앱은 버전의 대응표(sync.json)를 읽지 않습니다. 악보의 시각을 음원에 맞춰 적으면 필요 없습니다')
        if p.get('legacyId'): b = get(q, 'beats.json'); times[p['legacyId']] = {'rev': hashes[f'performances/{q}/{p["audio"]["main"]["file"]}'][0][:8], **({'beats': b['beats']} if b else {})}
    was = previous(prev, pid, [l for l, t in times.items() if 'beats' not in t])
    for l, t in times.items():
        if l not in was: notes.append(f'{l}: 견줄 이전 시각표 없음'); continue
        if 'beats' not in t or 'beats' not in was[l]:                     # 박으로 견줄 수 없으니 음원이 그대로인지를 본다
            kept = was[l]['rev'] == t['rev']
            if not kept and not (same and P[same].get('legacyId') == l): raise SystemExit(f'✗ {l}: 박 표가 없는 공연의 음원이 바뀌었습니다({was[l]["rev"]} -> {t["rev"]}). 메모와 해설의 시각이 그대로인지 확인한 뒤 --same-clock 으로 다시 부릅니다')
            notes.append(f'{l}: ' + ('음원이 이전과 같아 시각도 그대로' if kept else '음원이 바뀜. 시각은 그대로라고 확인받음(--same-clock)')); continue
        o = was[l]['beats']; gap = max(map(lambda a, b: abs(a - b), o, t['beats'])) if len(o) == len(t['beats']) else None
        if gap is None: raise SystemExit(f'✗ {l}: 박 수가 {len(o)}개에서 {len(t["beats"])}개로 바뀌었습니다')
        if gap > LIMIT + 1e-9: raise SystemExit(f'✗ {l}: 박이 이전보다 최대 {gap:.4f}초 움직였습니다(한도 {LIMIT}초). 내 지휘와 메모가 밀립니다')
        notes.append(f'{l}: 이전 시각표와 최대 {gap:.4f}초 차이')

    part = f'{out}.part'; shutil.rmtree(part, ignore_errors=True); os.makedirs(part)
    def claim(f, src):
        if f in made: raise SystemExit(f'✗ 출력 자리가 겹칩니다: {f} ({made[f]} / {src})')
        made[f] = src; os.makedirs(os.path.dirname(f'{part}/{f}'), exist_ok=True); return f'{part}/{f}'
    def put(f, x, src, **how):
        with open(claim(f, src), 'w', encoding='utf-8') as o: json.dump(x, o, ensure_ascii=False, **(how or {'separators': (',', ':')}))
    def link(f, src): os.link(f'{pkg}/{src}', claim(f, src))
    def copy(f, src): shutil.copyfile(f'{pkg}/{src}', claim(f, src))

    try:
        # songs/<곡>/: 여기 바꾸기가 읽는 것
        song = f'app/songs/{pid}'
        if (A.get('conduct') or {}).get('playable'):
            E, B = get(A['id'], 'engine.json'), get(A['id'], 'beats.json'); own = E.get('legacyFiles', {}); name = lambda k, q, e: (e.get('legacyFiles') or {}).get(k, f'{k}-{q}.json')
            s = {'format': 'orchestra-song/0', 'id': pid, 'scores': [A['legacyId']], 'title': M['title']['ko'], 'license': E['license'], 'score': 'score.json', 'conduct': name('conduct', A['id'], E), 'casting': name('casting', A['id'], E)}
            packs = lambda e: [x['id'] for x in e['packs']]; extra = {}
            for k, q in E.get('companionCastings', {}).items():           # 앱이 아는 보조 배역은 metal 하나이고 그 소리 묶음 칸의 이름은 rock 이다
                if k != 'metal': raise SystemExit(f'✗ 지금 앱이 모르는 보조 배역: {k}')
                e = get(q, 'engine.json'); s[k] = name('casting', q, e); extra['rock'] = packs(e); copy(f'{song}/{s[k]}', f'performances/{q}/casting.json')
            put(f'{song}/song.json', {**s, 'packs': packs(E), **extra, 'pad': E['pad'], 'gain': E['gain'], 'beats': B['beats'], 'level': E['level']}, f'{main}/engine.json, beats.json')
            copy(f'{song}/score.json', M['score']['grid']); copy(f'{song}/{s["casting"]}', f'{main}/casting.json')
            put(f'{song}/{s["conduct"]}', {k: v for k, v in get(A['id'], 'conduct.json').items() if k != 'dynamicsUnit'}, f'{main}/conduct.json', indent=1)  # dynamicsUnit 은 지금 앱에 없는 칸

        # public/seats/: 자리 고르기와 걷기. 여기서 shiftSec 을 딱 한 번 쓴다(박만). activity 의 칸과 음표는 이미 그 시계라 옮기지 않는다
        G, V, R = get(A['id'], 'stage.json'), get(A['id'], 'activity.json'), get(A['id'], 'relay.json')
        if G and V:
            B = [round(t + V['shiftSec'], 3) for t in get(A['id'], 'beats.json')['beats']]; bars = [round(t + V['shiftSec'], 3) for t in get(A['id'], 'beats.json')['bars_at']]
            put(f'app/public/seats/{pid}.json', {'fps': V['fps'], 'parts': V['parts'], 'players': [G['players'][p] for p in V['parts']], 'beats': B, 'notes': V['notes'], 'env': V['env'], 'frames': V['frames'], 'seconds': V['seconds'], 'seats': {k: {'p': x['pos'], 'look': x['look']} for k, x in G['seats'].items()}, **world(pid, get(A['id'], 'beats.json'), G, V['parts'], get(A['id'], 'parts.json'), R)}, f'{main}/stage.json, activity.json, beats.json, parts.json, relay.json')
            if R:                                                         # 초는 마디에서 센다. 마지막 단계는 소리가 끝날 때까지
                span = lambda x, last=False: [round(bars[x['bars'][0] - 1], 2), V['seconds'] if last and x['bars'][1] == len(bars) - 1 else round(bars[x['bars'][1]], 2)]
                def lead(l): x = dict(l); at = x.pop('at'); return {**x, 'sec': span(l), 'at': at}
                def step(s, first=()):
                    L = [lead(l) for l in s['lead']]; o = {k: s[k] for k in first if k in s}; o['bars'] = s['bars']; o['sec'] = span(s, True); return o, L
                o, L = step(R['intro']); intro = {**o, 'title': R['intro']['title'], 'lead': L, **{k: R['intro'][k] for k in ('say', 'stand') if k in R['intro']}}; steps = []
                for s in R['steps']: o, L = step(s, ('no', 'title')); steps.append({**o, 'melody_sec': [L[0]['sec'][0], L[-1]['sec'][1]], 'lead': L, **{k: s[k] for k in ('say', 'stand') if k in s}})
                put(f'app/public/seats/{pid}-relay.json', {'format': R['format'], 'score': R.get('legacyScore', R['score']), 'lang': R['lang'], 'time': '걷기 음원의 초(앞 여백 없음)', 'intro': intro, 'steps': steps}, f'{main}/relay.json, beats.json', indent=1)
        if 'walk' in A['audio']: copy(f'app/public/seats/{pid}-walk.json', f'{main}/{A["audio"]["walk"]["file"]}')

        # scores/, audio/: 하드링크. 이름은 legacyId 에서
        dist = json.loads(json.dumps(M)); essays = {}
        for p, D in zip(M['performances'], dist['performances']):
            if not p.get('legacyId'): notes.append(f'{p["id"]}: legacyId 가 없어 앱 파일을 만들지 않음'); continue
            b, stem = f'performances/{p["id"]}', os.path.splitext(p['legacyId'])[0]; link(f'app/scores/{p["legacyId"]}', f'{b}/score.mid')
            for k, x in p['audio'].items():
                y = D['audio'][k]
                if k in ('main', 'small'):
                    f = f'{b}/{x["file"]}'; link('app/audio/' + (f'synth-{stem}.mp3' if k == 'main' else f'small--synth-{stem}.m4a'), f); y['rev'], y['bytes'] = hashes[f][0][:8], hashes[f][1]
                elif k in SETS:
                    L = [f for f in sorted(hashes) if os.path.dirname(f) == f'{b}/{x["dir"]}']; y['bytes'] = {os.path.splitext(os.path.basename(f))[0]: hashes[f][1] for f in L}; y['rev'] = {os.path.splitext(os.path.basename(f))[0]: hashes[f][0][:8] for f in L}
                    for f in L: link(f'app/audio/{NAMED.get(k, k)}-{stem}--{os.path.basename(f)}', f)
                elif k == 'walk':
                    W = J[f'{b}/{x["file"]}']; L = [f'{b}/{x["dir"]}/s-{W["rev"]}-{n:03}.mp3' for n in range(len(W['slots']))]; y['rev'], y['bytes'] = W['rev'], sum(hashes[f][1] for f in L)  # 전체를 한 번 받는 양(파일 앞의 출처 표시까지)
                    for n, f in enumerate(L): link(f'app/audio/walk-{stem}-{W["rev"]}-{n:03}.mp3', f)
                else: raise SystemExit(f'✗ 모르는 음원 칸: {k}')
            S = J.get(f'{b}/story.ko.json')
            if S: essays[p['legacyId']] = [{'time': 0 if n == 0 else round(seconds(J[f'{b}/beats.json'], e['at']), 1) if 'at' in e else e['atSec'], 'title': e['title'], 'body': e['body']} for n, e in enumerate(S['entries'])]
        bows = {p['legacyId']: [J[f]['app'], J[f]['strokes']] for p in M['performances'] for f in [f'performances/{p["id"]}/bowing.json'] if p.get('legacyId') and f in J}
        if bows: put('bowing.json', bows, 'bowing.json', indent=1)         # 앱의 bowing.js 와 같은 꼴. 앱 파일은 만들지 않는다
        if J.get('about.ko.json'):                                        # 앱의 about-default.js 와 같은 꼴. 앱 파일은 만들지 않는다
            who = f'{os.path.dirname(os.path.dirname(pkg))}/people/{M["composer"]["id"]}.ko.json'
            put('about.json', {'pieces': {pid: {**heading(M), **tale(J['about.ko.json'], P, essays, J)}}, 'people': {M['composer']['id']: {**({'name': M['composer']['en']} if M['composer'].get('en') else {}), **life(load(who))}} if os.path.isfile(who) else {}}, 'about.ko.json', indent=1)
        put('essays.json', essays, 'story.ko.json', indent=1); put('manifest.json', dist, 'manifest.json', indent=1); put('times.json', times, 'beats.json')
        put('report.json', {'package': pid, 'notes': notes, 'files': {f: {'from': made[f], 'bytes': os.path.getsize(f'{part}/{f}'), 'sha256': sha(f'{part}/{f}')} for f in sorted(made)}}, '-', indent=1)
        if os.path.isdir(out): os.rmdir(out)
        os.rename(part, out)
    except OSError as e: raise SystemExit(f'✗ 만들지 못했습니다: {e.strerror} ({os.path.basename(str(e.filename2 or e.filename))}). 음원은 같은 디스크에서만 이을 수 있습니다')
    finally: shutil.rmtree(part, ignore_errors=True)
    for x in notes: print('·', x)
    print(f'✓ {len(made)}개를 만들었습니다: {out}'); return made


if __name__ == '__main__':
    a = sys.argv[1:]
    try: out, prev = a.pop(a.index('--out') + 1), a.pop(a.index('--prev') + 1); same = a.pop(a.index('--same-clock') + 1) if '--same-clock' in a else None; a = [x for x in a if x not in ('--out', '--prev', '--same-clock')]; pkg, = a
    except (ValueError, IndexError): sys.exit(__doc__)
    main(pkg, out, prev, same)
