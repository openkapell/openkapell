#!/usr/bin/env python3
"""앱의 꼴(songs.js 의 about)로 적은 곡 이야기와 작곡가 글을 패키지의 꼴로 바꾼다. tools/package/make.py 가 새 곡의 초안을 옮길 때 부른다.
정본은 패키지의 about.ko.json 과 people/<작곡가>.ko.json 이다(2026-12-27, 전환 3단계). 있는 곡의 글은 거기서 고치고 tools/package/list.py 를 부른다"""
import os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.dirname(os.path.dirname(HERE))
from check import load, seconds


def life_of(cid, w, name=None):
    """앱의 작곡가 글 -> people/<작곡가>.ko.json 의 꼴"""
    W = {'format': 'orchestra-person/0', 'lang': 'ko', 'id': cid, **({'name': {'ko': name[1], 'short': name[0], **({'en': w['name']} if w.get('name') else {})}, 'years': [y for y in name[2:4] if y != '']} if name else {}), 'from': w['from'], 'lead': w['lead'], 'who': w['who'], 'path': [{'year': x[0], 'text': x[1], **({'piece': x[2]} if len(x) > 2 and x[2] else {})} for x in w['path']], 'next': [{'name': n, 'note': s, **({'orig': o} if o else {})} for (n, s), o in zip(w['next'], (w.get('nextOrig') or []) + [None] * len(w['next']))], 'links': [{'name': l['n'], 'url': l['u']} for l in w['links']]}
    if w.get('find'): W['search'] = w['find']
    if w.get('face'): c = w['face']; W['face'] = {'by': {'ko': c['by'], 'en': c['en']}, 'year': c['y'], **({'circa': True} if c.get('ca') else {}), **({'note': c['note']} if c.get('note') else {}), 'source': c['u']}   # 그림은 people/<id>.webp
    if w.get('noFace'): W['noFace'] = w['noFace']
    return W


def build(pkg, A, name):
    """(목차, 곡 이야기, 작곡가 글)"""
    M = load(f'{pkg}/manifest.json'); a, cid = A['pieces'][M['id']], M['composer']['id']; w = A['people'][cid]
    q = next(p['id'] for p in M['performances'] if p.get('legacyId') == a['listen']['file']); S = load(f'{pkg}/performances/{q}/story.ko.json')['entries']; b = f'{pkg}/performances/{q}/beats.json'; B = load(b) if os.path.isfile(b) else None
    T = [0 if n == 0 else round(seconds(B, e['at']), 1) if 'at' in e else e['atSec'] for n, e in enumerate(S)]
    def spot(t):
        n = min(range(len(T)), key=lambda i: abs(T[i] - t))
        if abs(T[n] - t) >= .06: raise SystemExit(f'✗ {t}초에 해설이 없습니다. 패키지의 해설 시각: {T}')
        return {k: S[n][k] for k in ('at', 'atSec') if k in S[n]}
    X = {'format': 'orchestra-about/0', 'lang': 'ko', 'year': a['year'], 'lead': a['lead'], 'what': a['what'], 'behind': a['behind'], 'listen': {'performance': q, 'at': [{**spot(t), 'say': s} for t, s in a['listen']['at']]},
         'path': [{'year': y, 'text': t} for y, t in a['path']], 'near': [{'id': i, 'year': y} for i, y in a['near']], 'play': a['play'], 'links': [{'kind': {'악보': 'score', '글': 'text'}[l['k']], 'name': l['n'], 'note': l['s'], 'url': l['u']} for l in a['links']]}
    W = life_of(cid, w, name)
    N = {}                                                                # about 은 appMain 앞에 둔다
    for k, v in M.items():
        if k == 'appMain' and 'about' not in M: N['about'] = ['about.ko.json']
        N[k] = v
    return N, X, W
