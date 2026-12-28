#!/usr/bin/env python3
"""앱의 '내 음악에 넣기'(kept.js 가 부른다): 곡 파일을 검사해 풀고, 앱이 읽을 한 장(kept.json)을 만든다.
  python3 tools/package/keep.py <곡>.orchestra --root <빈 폴더> [--name <보일 파일 이름>] [--extra <곡>.extra.orchestra]
- 푸는 일과 검사는 unpack.py 그대로다. 하나라도 걸리면 kept.json 을 만들지 않고 까닭을 적고 멈춘다
- 해설의 시각, 곡 이야기, 작곡가 글은 변환기(convert.py)와 같은 셈으로 앱의 꼴로 바꾼다. listen.file 은 공연 id 다"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Stop, load
from check import seconds
from convert import life, tale
from unpack import unpack


def card(pkg, root, name):
    M = load(f'{pkg}/manifest.json'); get = lambda f: load(f'{pkg}/{f}') if os.path.isfile(f'{pkg}/{f}') else None; essays, J, bow, said = {}, {}, {}, {}
    P = {p['id']: {**p, 'legacyId': p['id']} for p in M['performances']}      # 앱의 파일 이름 대신 공연 id 로 부른다
    for q in P:
        d = f'performances/{q}'; S, W = get(f'{d}/story.ko.json'), get(f'{d}/bowing.json'); J[f'{d}/story.ko.json'] = S
        if S: B = get(f'{d}/beats.json'); essays[q] = [{'time': 0 if n == 0 else round(seconds(B, e['at']), 1) if 'at' in e else e['atSec'], 'title': e['title'], 'body': e['body']} for n, e in enumerate(S['entries'])]
        if W: bow[q] = [W['app'], W['strokes']]
        S = get(f'{d}/story.en.json')                                    # 영어 해설. 시각은 한국어 것을 그대로 쓴다. 자리가 다르면 넣지 않는다
        if S and essays.get(q) and [(e.get('at'), e.get('atSec')) for e in S['entries']] == [(e.get('at'), e.get('atSec')) for e in J[f'{d}/story.ko.json']['entries']]: said[q] = [{'time': k['time'], 'title': e['title'], 'body': e['body']} for k, e in zip(essays[q], S['entries'])]
    A, who = get('about.ko.json'), f'{root}/people/{M["composer"]["id"]}.ko.json'
    L = life(load(who)) if os.path.isfile(who) else None
    if L and not os.path.isfile(who.replace('.ko.json', '.webp')): L.pop('face', None)   # 초상 그림이 없는 옛 파일. 앱이 없는 그림을 부르지 않게 뺀다
    E = get('about.en.json'); w = who.replace('.ko.json', '.en.json'); eng = {**({'essays': said} if said else {}), **({'about': tale(E, P, essays, J)} if E else {}), **({'person': {**life(load(w)), **({'face': L['face']} if L.get('face') else {})}} if L and os.path.isfile(w) else {})}
    return {'format': 'orchestra-kept/0', 'name': name, 'manifest': M, 'essays': essays, 'about': tale(A, P, essays, J) if A else None, 'person': L, 'bowing': bow, **({'en': eng} if eng else {})}


if __name__ == '__main__':
    a = sys.argv[1:]; opt = {}
    try:
        for k in ('--root', '--name', '--extra'):
            if k in a: opt[k] = a.pop(a.index(k) + 1); a.remove(k)
        assert len(a) == 1 and '--root' in opt
    except (IndexError, AssertionError): sys.exit(__doc__)
    root = os.path.abspath(opt['--root'])
    try:
        pkg = unpack(a[0], opt.get('--extra'), root)
        try: x = card(pkg, root, opt.get('--name') or os.path.basename(a[0]))
        except (KeyError, TypeError, ValueError, IndexError) as e: raise Stop(f'담긴 글이나 표의 모양이 규격과 다릅니다: {type(e).__name__}: {e}')
    except Stop as e: sys.exit('\n'.join(str(e).split('\n')[:2])[:300])      # 화면에 보일 만큼만. 앱은 끝의 400자만 읽는다
    with open(f'{root}/kept.json', 'w', encoding='utf-8') as f: json.dump(x, f, ensure_ascii=False)
