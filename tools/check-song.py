#!/usr/bin/env python3
"""앱에 넣은 곡 점검. 쓰기 없음.  python3 tools/check-song.py <곡이름(.mid 뺀 것)> [...]   인자가 없으면 전체
필요: node, ffmpeg, ffprobe, mido(pip). 문제가 있으면 '확인' 줄이 나오고 끝 코드 1"""
import json,os,re,subprocess,sys,unicodedata
import mido
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'));J=lambda *a:os.path.join(R,*a)
JS="""const w=require('./tools/app-tables.js')(),L=w.Library,K=require('./packages.js')({root:process.cwd()});
console.log(JSON.stringify({p:L.PIECES,e:w.DEFAULT_ESSAYS,c:Object.fromEntries(L.PIECES.flatMap(p=>p.files.map(f=>[f[0],L.creditOf(f[0])]))),k:[...K.names()]}))"""
D=json.loads(subprocess.run(['node','-e',JS],cwd=R,capture_output=True,text=True,check=True).stdout);LIB=json.load(open(J('public','library-data.json')))
nfc=lambda s:unicodedata.normalize('NFC',s);K={nfc(a):b for a,b in D['k']};at=lambda d,n:K.get(nfc(n)) or J(d,n);AUDIO={nfc(x):J('audio',x) for x in os.listdir(J('audio'))}|{a:b for a,b in K.items() if a.endswith(('.mp3','.m4a'))} # 서버처럼 패키지에서 먼저 찾는다
dur=lambda f:float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout or 0)
def loud(f):
    o=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',f,'-af','aformat=sample_fmts=flt,ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    g=lambda p:(re.findall(p,o) or [None])[-1];return [None if x is None or 'inf' in x else float(x) for x in(g(r'I:\s+(-?[\d.]+) LUFS'),g(r'LRA:\s+([\d.]+) LU'),g(r'Peak:\s+(-?[\d.]+|-inf) dBFS'))]
ONLY={nfc(p['legacyId']):set(p['audio']['solo']['only']) for d in os.listdir(J('packages')) if os.path.exists(J('packages',d,'manifest.json')) for p in json.load(open(J('packages',d,'manifest.json')))['performances'] if p.get('legacyId') and (p['audio'].get('solo') or {}).get('only')} # 몇 악기만 따로 듣는 곡(국악기만)
bad=0
def check(slug):
    global bad
    f=slug+'.mid';W=[];say=W.append;own=[(p,x) for p in D['p'] for x in p['files'] if nfc(x[0])==nfc(f)]
    if len(own)!=1:say(f'앨범 등록이 {len(own)}번(한 번이어야 함)')
    if not os.path.exists(at('scores',f)):say('악보 파일 없음');print('✗',slug,W);bad+=1;return
    m=mido.MidiFile(at('scores',f));N=sum(x.type=='note_on' and x.velocity>0 for t in m.tracks for x in t);A=at('audio',f'synth-{slug}.mp3');info=''
    if not 20<m.length<3600:say(f'악보 길이가 이상함 {m.length:.0f}초')
    if os.path.exists(A):
        d=dur(A);I,lra,pk=loud(A);info=f'{d:.0f}초 {I} LUFS LRA {lra} 최대 {pk}'
        if not -.5<d-m.length<8:say(f'음원 {d:.1f}초와 악보 {m.length:.1f}초 차이가 큼')
        if I is not None and not -19<=I<=-13.5:say(f'음량 {I} LUFS (다른 곡 -14~-18)')
        if pk is not None and pk>-.3:say(f'최대 음량 {pk} dBFS')
        S=[x for x in AUDIO if x.startswith(nfc(f'solo-{slug}--'))]
        for s in S:
            if abs(dur(AUDIO[s])-d)>.06:say(f'크게 듣기 길이 다름 {s}')
        z=os.stat(A);sm=J('public','small.json');T=json.load(open(sm))['f'] if os.path.exists(sm) else {}
        if nfc(f'small--synth-{slug}.m4a') not in K and T.get(nfc(f'synth-{slug}.mp3'))!=f'{z.st_size:x}-{z.st_mtime_ns//10**6:x}':say('작은 소리가 없거나 옛것: 곡을 다시 넣으세요(tools/package/new.py … --replace)')
        bj=J('public','balance.json');BT=json.load(open(bj)).get(nfc(slug)) if os.path.exists(bj) else None
        if S and (not BT or BT['at']<int(max(os.path.getmtime(x) for x in [A]+[AUDIO[s] for s in S]))):say(f'함께 듣기 크기 표가 없거나 옛것: 곡을 다시 넣으세요(tools/package/new.py … --replace)')
        q=LIB.get(f) or LIB.get(nfc(f)) or {};ids=set(q.get('act',{}));have={s[:-4].split('--')[-1] for s in S}
        if have and have-ids:say(f'악보에 없는 크게 듣기 {sorted(have-ids)}')
        need=ONLY.get(nfc(f),ids)
        if have and need-have:say(f'크게 듣기가 없는 악기 {sorted(need-have)}')
        if not q:say('library-data.json 에 없음: node tools/build-library.js')
        elif q.get('size')!=os.path.getsize(at('scores',f)):say('library-data.json 이 옛 악보 기준: build-library.js 다시')
    else:say('기본 음원 없음')
    if own:
        p,x=own[0];w=lambda s:sum(2 if ord(c)>0x1100 else 1 for c in s)
        if w(p['title'])>22:say(f"제목이 길어 아이폰에서 잘릴 수 있음: {p['title']}")
        z=p.get('season') or {};q=z.get('path') or []
        if not q:say('계절 없음: song.json 의 season')
        for r in [q]+list((z.get('versions') or {}).values()):
            k=[['봄','여름','가을','겨울'].index(c) if c in('봄','여름','가을','겨울') else -9 for c in r]
            if -9 in k or any((b-a)%4!=1 for a,b in zip(k,k[1:])):say(f'계절은 봄·여름·가을·겨울 중에서 이웃한 다음 계절로만: {r}')
        if p.get('cover') and not os.path.exists(K.get('/covers/'+p['cover']+'.webp') or J('public','covers',p['cover']+'.webp')):say('표지 없음')
    E=D['e'].get(f) or D['e'].get(nfc(f))
    if not E:say('해설 없음')
    else:
        if E[0]['time']!=0:say('첫 해설이 0초가 아님')
        if any(a['time']>=b['time'] for a,b in zip(E,E[1:])) or E[-1]['time']>m.length:say('해설 시각 차례·범위 이상')
        for e in E:
            if ' · ' not in e['title'] or re.search('도슨트|마루|나래|지음',e['title']):say('해설 제목 표준 아님: '+e['title'])
    if D['c'].get(f,'').endswith('음원 합성') and re.search('-(maru|narae|jieum)$',slug):say('목차(manifest.json)에 출처(credit)가 없음')
    print('✓' if not W else '!',slug,f'음표 {N}',info);[print('   확인:',z) for z in W];bad+=bool(W)
for s in sys.argv[1:] or [x[0][:-4] for p in D['p'] for x in p['files']]:check(re.sub(r'\.midi?$','',s))
sys.exit(1 if bad else 0)
