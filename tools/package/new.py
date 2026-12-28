#!/usr/bin/env python3
"""새 곡을 앱에 넣는다. 작업 폴더의 song.json(곡 정보)과 score.mid(연주)로 소리, 표지, 목차를 만들고 검사한 뒤 packages/ 에 둔다.
  .venv/bin/python tools/package/new.py work/<곡>             만들어 넣는다. 이미 있으면 멈춘다
  .venv/bin/python tools/package/new.py work/<곡> --replace   고쳐서 다시 넣는다. 먼저 있던 것은 backup/songs/ 로 옮긴다
  .venv/bin/python tools/package/new.py work/<곡> --try       앱에 넣지 않고 work/<곡>/out/ 에 만들어 검사와 소리만 본다
  .venv/bin/python tools/package/new.py --out <곡 id>         앱에서 뺀다. 지우지 않고 backup/songs/ 로 옮긴다
song.json 의 칸과 보기는 skills/make-music/ 에 있다. 필요한 것: ffmpeg, fluidsynth, node, numpy, mido, pillow, soundfonts/MuseScore_General.sf2"""
import datetime, json, os, re, shutil, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, Stop, check, load, put
import stamp as ST

SF2 = {'file': 'soundfonts/MuseScore_General.sf2', 'license': 'MIT', 'credit': 'Frank Wen, Michael Cowgill, S. Christian Collins, Ethan Winer, Michael Schorsch', 'source': 'https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General_License.md', 'note': 'MuseScore_General'}
PAN = {'violin1': 40, 'violin2': 50, 'viola': 76, 'cello': 86, 'contrabass': 94, 'strings_ens': 58, 'harp': 34, 'piccolo': 56, 'flute': 56, 'oboe': 68, 'english_horn': 70, 'clarinet': 54, 'bassoon': 72, 'horn': 44, 'trumpet': 76, 'trombone': 84, 'tuba': 90, 'timpani': 62}   # 무대의 자리. 악보가 스스로 정했으면(CC10) 그대로 둔다
TAIL = 3.0                                                               # 마지막 음 뒤로 울림이 사라질 시간(초)
now = lambda: datetime.datetime.now().strftime('%Y%m%d-%H%M%S')


def sheet(work):
    """song.json 을 읽고 빠진 칸을 한꺼번에 알려 준다"""
    f = f'{work}/song.json'
    if not os.path.isfile(f): raise Stop(f'{f} 가 없습니다. skills/make-music/example/song.json 을 보고 만드세요')
    try: X = load(f)
    except ValueError as e: raise Stop(f'{f} 를 읽지 못했습니다(JSON 이 아님): {e}')
    bad = []; no = bad.append; word = lambda x: isinstance(x, str) and x.strip()
    if not re.fullmatch('[a-z0-9-]{2,40}', str(X.get('id'))): no('id: 영어 소문자, 숫자, - 만. 예: "brahms-lullaby"')
    for k in ('title', 'composer', 'season', 'performance', 'score', 'cover'):
        if not isinstance(X.get(k), dict): no(f'{k}: 묶음({{…}})이 없습니다'); X[k] = {}
    if not word(X['title'].get('ko')): no('title.ko: 한글 제목')
    elif sum(2 if ord(c) > 0x1100 else 1 for c in X['title']['ko']) > 22: no('title.ko: 한글 11자까지(영어와 숫자는 반 자). 더 길면 폰에서 잘립니다')
    C, P, S, R, V = X['composer'], X['performance'], X['season'], X['score'], X['cover']
    if not re.fullmatch('[a-z0-9-]+', str(C.get('id'))): no('composer.id: 영어 소문자, 숫자, -')
    elif not os.path.isfile(f'{ROOT}/people/{C["id"]}.ko.json') and not (word(C.get('ko')) and word(C.get('short')) and isinstance(C.get('years'), list) and C['years'] and all(type(y) is int for y in C['years'])): no(f'composer: 앱에 없는 작곡가입니다. ko(온 이름), short(짧은 이름), en, years([태어난 해, 떠난 해])를 적습니다')
    if not (isinstance(S.get('path'), list) and S['path'] and all(x in ('봄', '여름', '가을', '겨울') for x in S['path'])): no('season.path: ["봄"] 처럼 봄·여름·가을·겨울 가운데. 여럿이면 이웃한 차례로')
    if not word(S.get('why')): no('season.why: 그 계절로 고른 까닭 한 문장')
    if not re.fullmatch('[a-z0-9-]+', str(P.get('id'))): no('performance.id: 만든 이의 이름을 영어 소문자로. 예: "claude"')
    for k in ('title', 'note'):
        if not word(P.get(k)): no(f'performance.{k}: ' + ('화면에 보일 만든 이의 이름' if k == 'title' else '이 연주의 성격 한 줄'))
    if R.get('status') not in ('open', 'private'): no('score.status: "open"(나누어도 되는 조건을 확인함) 또는 "private"(혼자 듣기. 조건을 모르면 이쪽)')
    if not word(R.get('source')) or (R.get('status') == 'open' and not (word(R.get('license')) and word(R.get('credit')))): no('score: source(악보가 온 곳. 직접 적었으면 그렇게)와, open 이면 license, credit')
    for k in ('bg', 'hi', 'lo'):
        if not re.fullmatch('#[0-9a-f]{6}', str(V.get(k))): no(f'cover.{k}: "#1a2b3c" 꼴의 소문자 색. bg 바탕, hi 높은 음, lo 낮은 음')
    E = X.get('story')
    if not (isinstance(E, list) and E and all(isinstance(e, dict) and type(e.get('atSec')) in (int, float) and word(e.get('title')) and word(e.get('body')) for e in E)): no('story: [{"atSec": 0, "title": "자리 · 느낌", "body": "들리는 것"}, …]')
    else:
        T = [e['atSec'] for e in E]
        if T[0] != 0 or any(a >= b for a, b in zip(T, T[1:])): no('story: 첫 해설은 atSec 0, 그다음은 시각 차례로')
        for e in E:
            if ' · ' not in e['title']: no(f'story: 제목은 "자리 · 느낌" 꼴입니다: {e["title"]}')
    if not os.path.isfile(f'{work}/score.mid'): no(f'{work}/score.mid 가 없습니다')
    if bad: raise Stop(f'{f} 를 고쳐 주세요\n' + '\n'.join(f'  - {x}' for x in bad))
    return X


def split(mid, tmp):
    """악보를 앱의 악기마다 나누어 MIDI 로. ({악기: 파일}, 이름표, 길이). 어느 악기인지는 앱과 같은 규칙(public/instruments-db.js)으로 정한다"""
    import mido
    try: m = mido.MidiFile(mid)
    except Exception as e: raise Stop(f'{mid} 를 읽지 못했습니다: {e}')
    if m.type == 2: raise Stop('MIDI 형식 2 는 쓸 수 없습니다. 형식 1 로 저장하세요')
    marks, notes = [], []                                                # 음마다: (트랙, 그 트랙의 몇 번째 사건, 물어볼 것)
    for t, tr in enumerate(m.tracks):
        prog, name = {}, ''
        for i, x in enumerate(tr):
            if x.type == 'track_name': name = x.name
            elif x.type == 'program_change': prog[x.channel] = x.program
            elif x.type in ('note_on', 'note_off'): notes.append((t, i)); marks.append({'trackName': name, 'program': prog.get(x.channel, 0), 'channel': x.channel, 'note': x.note, 'trackIndex': t})
    if not any(x.type == 'note_on' and x.velocity for tr in m.tracks for x in tr): raise Stop('악보에 음이 없습니다')
    js = "const fs=require('fs'),vm=require('vm'),w={};w.window=w;vm.createContext(w);vm.runInContext(fs.readFileSync('public/instruments-db.js','utf8'),w);const L=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify([L.map(x=>w.resolveInstrumentId(x)),Object.fromEntries(Object.entries(w.INSTRUMENT_CATALOG).map(([k,v])=>[k,v.name]))]))"
    ids, names = json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, input=json.dumps(marks), capture_output=True, text=True, check=True).stdout); of = dict(zip(notes, ids)); parts, seen = [], set(); out = {}
    for (t, _), i, k in zip(notes, ids, marks):
        n = k['trackName'].strip() or f'Track {t + 1}'
        if (t, i) in seen: continue
        seen.add((t, i)); n = re.sub(r'[/\\\x00-\x1f]', ' ', n); have = {p['id'] for p in parts}; base = n
        if n in have: n = f'{base} ({i})'
        while n in have: n += '+'
        parts.append({'id': n, 'app': i})
    for app in dict.fromkeys(ids):
        q = mido.MidiFile(type=1, ticks_per_beat=m.ticks_per_beat); far = 0
        for t, tr in enumerate(m.tracks):
            u, wait, at, chans = mido.MidiTrack(), 0, 0, set(); own = any(x.type == 'control_change' and x.control == 10 for x in tr)
            for i, x in enumerate(tr):
                wait += x.time; at += x.time
                if (x.type in ('note_on', 'note_off') and of[(t, i)] != app) or x.type == 'end_of_track': continue
                if x.type == 'note_on' and x.channel not in chans and not own and app in PAN: chans.add(x.channel); u.append(mido.Message('control_change', channel=x.channel, control=10, value=PAN[app], time=wait)); wait = 0
                u.append(x.copy(time=wait)); wait = 0
            q.tracks.append(u); far = max(far, at)
        tempo = [x.tempo for tr in m.tracks for x in tr if x.type == 'set_tempo'] or [500000]; q.tracks.append(mido.MidiTrack([mido.Message('control_change', channel=0, control=119, value=0, time=far + int(TAIL * 1e6 / tempo[-1] * m.ticks_per_beat))]))   # 울림이 끝까지 남게 뒤를 늘린다
        out[app] = f'{tmp}/{app}.mid'; q.save(out[app])
    return out, parts, m, names


def paint(m, V, f, tmp):
    """악보의 음표로 표지를 그린다: 한 바퀴가 곡 전체, 바깥쪽이 높은 음. 앱이 움직여 그리는 표지(public/library.js 의 drawCover)와 같은 셈이다"""
    t, on, N = 0., {}, []
    for x in m:
        t += x.time
        if x.type == 'note_on' and x.velocity: on.setdefault((x.channel, x.note), (t, x.velocity))
        elif x.type in ('note_on', 'note_off') and (x.channel, x.note) in on: a, v = on.pop((x.channel, x.note)); N.append([a, t, x.note, v])
    put(f'{tmp}/notes.json', {'n': N, 'T': max(n[1] for n in N), 'bg': V['bg'], 'hi': V['hi'], 'lo': V['lo']})
    code = r"""
import json, math, sys
from PIL import Image, ImageDraw
D = json.load(open(sys.argv[1])); S = 1440; rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)); im = Image.new('RGB', (S, S), D['bg']); g = ImageDraw.Draw(im, 'RGBA'); lo, hi = min(n[2] for n in D['n']), max(n[2] for n in D['n']); A, B = rgb(D['lo']), rgb(D['hi']); W = max(8, min(30, 9000 // max(60, len(D['n']))))
for a, b, p, v in D['n']:
    u = (p - lo) / max(1, hi - lo); r = (.12 + .33 * u) * S; c = tuple(round(x + (y - x) * u) for x, y in zip(A, B)); s = a / D['T'] * 360 - 90; e = max(s + .8, min(b, a + 6) / D['T'] * 360 - 90.6); g.arc([S / 2 - r, S / 2 - r, S / 2 + r, S / 2 + r], s, e, fill=c + (round(255 * (.5 + .5 * v / 127)),), width=W)
im.resize((360, 360), Image.LANCZOS).save(sys.argv[2], 'WEBP', quality=80, method=6)
"""
    for py in (sys.executable, 'python3', '/usr/bin/python3'):
        r = subprocess.run([py, '-c', code, f'{tmp}/notes.json', f], capture_output=True, text=True)
        if not r.returncode: return
        if 'No module named' not in r.stderr: raise Stop(f'표지를 그리지 못했습니다: {r.stderr[-300:]}')
    raise Stop('표지를 그릴 pillow 가 없습니다: .venv/bin/pip install pillow')


def build(work, X, top):
    """top/packages/<id>, top/people/ 에 만든다. (패키지 폴더, 크기 표, 말할 것)"""
    import sound as SO
    P, R, C = X['performance'], X['score'], X['composer']; pid, q = X['id'], P['id']; pkg = f'{top}/packages/{pid}'; d = f'{pkg}/performances/{q}'; os.makedirs(d); day = datetime.date.today().isoformat(); F = {**SF2, **(X.get('soundfont') or {})}
    sf = os.path.join(ROOT, F['file'])
    if not os.path.isfile(sf): raise Stop(f'소리 묶음이 없습니다: {F["file"]}. docs/install.md 의 "소리 묶음"을 보세요')
    if X.get('soundfont') and not all((X['soundfont']).get(k) for k in ('license', 'credit', 'source')): raise Stop('soundfont 를 바꾸었으면 license, credit, source 도 적습니다')
    with tempfile.TemporaryDirectory() as tmp:
        mids, parts, m, names = split(f'{work}/score.mid', tmp); print('악기:', ', '.join(f'{names.get(i, i)}({i})' for i in mids)); stems = {}
        for i, f in mids.items():
            stems[i] = SO.synth(f, sf)
            if abs(stems[i]).max() < 1e-4: raise Stop(f'{names.get(i, i)} 의 소리가 나지 않습니다. 그 트랙의 program 번호와 velocity 를 확인하세요')
        L = SO.levels(stems); len(L) > 1 and print('크기(가장 큰 악기가 0):', ', '.join(f'{names.get(i, i)} {v:.0f}dB' for i, v in L.items()))
        M, solo, T = SO.mix(stems); SO.encode(M, f'{d}/audio/main.mp3', '256k'); SO.encode(M, f'{d}/audio/small.m4a', '96k')
        for i, x in solo.items(): SO.encode(x, f'{d}/audio/solo/{i}.mp3', '128k')
        paint(m, X['cover'], f'{pkg}/cover.webp', tmp); length = m.length
    late = [e['atSec'] for e in X['story'] if e['atSec'] > length]
    if late: raise Stop(f'해설 시각이 곡보다 깁니다(곡 {length:.1f}초): {late}')
    shutil.copyfile(f'{work}/score.mid', f'{d}/score.mid'); put(f'{d}/parts.json', {'format': 'orchestra-parts/0', 'score': f'{pid}@1', 'parts': parts}); put(f'{d}/story.ko.json', {'format': 'orchestra-story/0', 'lang': 'ko', 'entries': [{k: e[k] for k in ('atSec', 'title', 'body')} for e in X['story']]})
    ours = lambda lic, note: {'status': 'open', 'license': lic, 'credit': X.get('credit') or P['title'], 'source': '직접 만듦', 'checkedAt': day, 'note': note}; open_ = R['status'] == 'open'
    rights = {'tables': ours('CC0-1.0', '목차와 표'), 'story': ours('CC-BY-4.0', '해설과 곡 이야기'), 'score': {'status': R['status'], **{k: R[k] for k in ('license', 'credit', 'source', 'note') if R.get(k)}, 'checkedAt': day}, 'cover': ours('CC-BY-4.0', '악보의 음표로 그린 표지')}
    for k in ('mix', 'solo') if solo else ('mix',): rights[k] = {'status': 'open' if open_ else 'private', **{x: F[x] for x in ('license', 'credit', 'source')}, 'checkedAt': day, 'note': f'{F.get("note") or os.path.basename(F["file"])} 로 연주함' + ('' if open_ else '. 악보의 조건을 몰라 혼자 듣는 것으로 둠')}
    A = {'main': {'file': 'audio/main.mp3', 'rights': 'mix'}, 'small': {'file': 'audio/small.m4a', 'rights': 'mix'}, **({'solo': {'dir': 'audio/solo', 'rights': 'solo'}} if solo else {})}
    who = f'{ROOT}/people/{C["id"]}.ko.json'; W = load(who) if os.path.isfile(who) else None; N = (W or {}).get('name') or C; os.makedirs(f'{top}/people')
    if W: shutil.copyfile(who, f'{top}/people/{C["id"]}.ko.json')
    else: put(f'{top}/people/{C["id"]}.ko.json', {'format': 'orchestra-person/0', 'lang': 'ko', 'id': C['id'], 'name': {k: C[k] for k in ('ko', 'short', 'en') if C.get(k)}, **{k: v for k, v in C.items() if k not in ('id', 'ko', 'short', 'en')}})
    say = R.get('credit') or R['source']; V = X['cover']; credit = f'소리: {F.get("note") or os.path.basename(F["file"])} ({F["license"]}) · 악보: {say}' + (f' ({R["license"]})' if R.get('license') else '')
    credit_en = f'Sound: {F.get("note") or os.path.basename(F["file"])} ({F["license"]}) · Score: {R.get("creditEn") or say}' + (f' ({R["license"]})' if R.get('license') else '')
    M = {'format': 'orchestra-package/0', 'id': pid, 'title': {k: X['title'][k] for k in ('ko', 'en') if X['title'].get(k)}, 'short': {'ko': X.get('short') or X['title']['ko']}, 'composer': {'id': C['id'], 'ko': N['ko'], **({'en': N['en']} if N.get('en') else {})}, 'season': {'path': X['season']['path'], 'why': X['season']['why']},
         'cover': {'file': 'cover.webp', 'name': f'{pid}-{q}', 'bg': V['bg'], 'draw': {'hi': V['hi'], 'lo': V['lo'], 'r': [.12, .45], 'w': 9, 'a': .95, 'cap': 6}, 'rights': 'cover'}, 'score': {'id': f'{pid}@1', 'grid': None, 'rights': 'score'}, 'about': ['about.ko.json'] if X.get('about') else [], 'appMain': q,
         'performances': [{'id': q, 'kind': 'agent', 'title': {'ko': P['title']}, 'note': {'ko': P['note']}, 'by': q, **({'tagline': {'ko': P['tagline']}} if P.get('tagline') else {}), 'legacyId': f'{pid}-{q}.mid', 'credit': {'ko': credit if open_ else f'개인 감상용 · {credit}', 'en': credit_en if open_ else f'For personal listening · {credit_en}'}, 'audio': A, 'seconds': round(len(stems[next(iter(stems))]) / SO.SR, 2)}], 'rights': rights}
    if X.get('about'): put(f'{pkg}/about.ko.json', {'format': 'orchestra-about/0', 'lang': 'ko', **X['about']})
    put(f'{pkg}/manifest.json', M); M, _ = ST.stamp(pkg); put(f'{pkg}/manifest.json', M); bad, _, _, _ = check(pkg)
    if bad: raise Stop(f'검사에서 {len(bad)}건이 걸렸습니다. song.json 을 고쳐 주세요\n' + '\n'.join(f'  - {x}' for x in bad))
    return pkg, T, f'{length:.1f}초, 악기 {len(stems)}가지'


def step(*a):
    r = subprocess.run(list(a), cwd=ROOT, capture_output=True, text=True)
    if r.returncode: raise Stop(f'{" ".join(a[-2:])} 가 멈췄습니다\n{(r.stdout + r.stderr).strip()[-1500:]}')
    return r.stdout.strip()


def refresh():
    step(sys.executable, 'tools/package/list.py'); step('node', 'tools/build-library.js'); step(sys.executable, 'tools/package/list.py', '--bump')


def aside(pid):
    """앱에 있던 곡을 backup/songs/ 로 옮긴다"""
    to = f'{ROOT}/backup/songs/{pid}-{now()}'; os.makedirs(os.path.dirname(to), exist_ok=True); os.rename(f'{ROOT}/packages/{pid}', to); return to


def table(stem, T):
    f = f'{ROOT}/public/balance.json'; B = load(f) if os.path.isfile(f) else {}; B.pop(stem, None)
    if T: B[stem] = {'at': int(datetime.datetime.now().timestamp()) + 1, **T}
    with open(f + '.part', 'w', encoding='utf-8') as o: o.write('{\n' + ',\n'.join(f'{json.dumps(k, ensure_ascii=False)}:{json.dumps(B[k], ensure_ascii=False, separators=(",", ":"))}' for k in sorted(B)) + '\n}\n')
    os.replace(f + '.part', f)


def main(a):
    if len(a) == 2 and a[0] == '--out':
        if not re.fullmatch('[a-z0-9-]+', a[1]) or not os.path.isfile(f'{ROOT}/packages/{a[1]}/manifest.json'): raise Stop(f'그런 곡이 없습니다: {a[1]}')
        O = load(f'{ROOT}/packages/order.json')
        if a[1] in O['albums']: raise Stop(f'{a[1]} 은 처음부터 있던 곡입니다. 빼려면 packages/order.json 의 albums 에서 먼저 지웁니다')
        to = aside(a[1]); refresh(); print(f'✓ 앱에서 뺐습니다. 있던 것: {os.path.relpath(to, ROOT)}'); return
    trial, again = '--try' in a, '--replace' in a; a = [x for x in a if x not in ('--try', '--replace')]
    if len(a) != 1 or a[0].startswith('-'): raise SystemExit(__doc__)
    work = os.path.abspath(a[0]); X = sheet(work); pid = X['id']; home = f'{ROOT}/packages/{pid}'; there = os.path.isdir(home)
    if there and pid in load(f'{ROOT}/packages/order.json')['albums']: raise Stop(f'{pid} 은 처음부터 있던 곡입니다. id 를 다르게 지으세요')
    if there and not again and not trial: raise Stop(f'{pid} 이 이미 앱에 있습니다. 고쳐서 다시 넣으려면 --replace')
    if trial and os.path.isdir(f'{work}/out'): shutil.rmtree(f'{work}/out')                  # 이 도구가 만든 폴더
    os.makedirs(f'{ROOT}/work', exist_ok=True); top = f'{work}/out' if trial else tempfile.mkdtemp(prefix='.new-', dir=f'{ROOT}/work')
    try:
        pkg, T, say = build(work, X, top)
        if trial: print(f'✓ 만들어 보았습니다({say}). 소리: {os.path.relpath(pkg, ROOT)}/performances/{X["performance"]["id"]}/audio/main.mp3'); return
        old = aside(pid) if there else None; os.rename(pkg, home); who = f'{X["composer"]["id"]}.ko.json'; fresh = not os.path.isfile(f'{ROOT}/people/{who}')
        if fresh: shutil.copyfile(f'{top}/people/{who}', f'{ROOT}/people/{who}')
        try: table(f'{pid}-{X["performance"]["id"]}', T); refresh()
        except SystemExit:                                               # 목록을 만들지 못하면 넣기 전으로 되돌린다
            os.rename(home, f'{top}/failed')
            if old: os.rename(old, home)
            if fresh: os.remove(f'{ROOT}/people/{who}')
            raise
    finally:
        if not trial: shutil.rmtree(top, ignore_errors=True)
    r = subprocess.run([sys.executable, 'tools/check-song.py', f'{pid}-{X["performance"]["id"]}'], cwd=ROOT, capture_output=True, text=True); print(r.stdout.strip() or r.stderr.strip()[-600:])
    print(f'✓ 앱에 넣었습니다: {X["title"]["ko"]} ({say}). 열려 있던 앱은 새로 고치면 보입니다' if not r.returncode else f'! 앱에 넣었지만 고칠 것이 있습니다: {X["title"]["ko"]} ({say}). 위의 "확인" 줄을 읽고 고친 뒤 --replace 로 다시 넣으세요'); sys.exit(r.returncode)


if __name__ == '__main__': main(sys.argv[1:])
