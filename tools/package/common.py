"""곡 패키지 도구(make, pack, unpack, same)가 함께 쓰는 것. 바깥 라이브러리 없음(파이썬 3.9 기본 기능, 앱 자료를 읽을 때만 node).
검사기와 변환기는 tools/format 의 것을 불러 쓴다."""
import hashlib, json, os, subprocess, sys, unicodedata
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); OLD = f'{ROOT}/tools/format'
if OLD not in sys.path: sys.path.insert(1, OLD)
from check import check, load, safe, seconds, sha                        # noqa: F401  (다른 도구가 여기서 가져다 쓴다)

# 한 파일의 이름. 앱 이름이 정해지면 여기만 고친다
EXT = '.orchestra'                                                       # 기본 파일  <앨범 id>.orchestra
EXTRA = '.extra' + EXT                                                   # 추가 파일  <앨범 id>.extra.orchestra
BUNDLE, FORMAT = 'bundle.json', 'orchestra-bundle/0'                     # 한 파일 안의 쪽지: 종류, 짝, 파일마다의 지문. 풀면 패키지에는 남지 않는다
STORED = {'.mp3', '.m4a', '.webp'}                                       # 이미 줄어든 것은 그대로 담고, 글과 악보만 압축한다

nfc = lambda s: unicodedata.normalize('NFC', s)


class Stop(SystemExit):
    """사람에게 보일 까닭을 적고 멈춘다"""
    def __init__(self, why): super().__init__('✗ ' + why)


def text(x):
    """패키지의 목차와 같은 글자 꼴"""
    return json.dumps(x, ensure_ascii=False, indent=1) + '\n'


def put(path, x, tight=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f: f.write(json.dumps(x, ensure_ascii=False, separators=(',', ':')) + '\n' if tight else text(x))


def fingerprint(files):
    """내용 지문. 파일마다의 이름과 sha256 으로만 정해지므로 압축 방법이 달라도 같다"""
    return hashlib.sha256(''.join(f'{h} {n}\n' for n, h in sorted(files.items())).encode()).hexdigest()


def owners(packages, but=None):
    """그 폴더의 패키지들이 이미 쓰는 legacyId -> 패키지 이름"""
    out = {}
    for n in sorted(os.listdir(packages)) if os.path.isdir(packages) else []:
        f = f'{packages}/{n}/manifest.json'
        if n == but or n.startswith('.') or not os.path.isfile(f): continue
        for p in load(f).get('performances', []):
            if p.get('legacyId'): out[nfc(p['legacyId'])] = n
    return out


def node(code, *args):
    return json.loads(subprocess.run(['node', '-e', code, *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def app(draft=None):
    """앱의 곡 자료(public/songs.js)를 읽기만 한다. draft 는 아직 앱에 없는 곡의 초안(songs.js 와 같은 칸의 JSON). 읽을 때만 더해 본다"""
    return node(r"""
const fs=require('fs'),vm=require('vm'),w={window:{},document:{}};w.window.window=w.window;vm.createContext(w);
vm.runInContext(fs.readFileSync('public/songs.js','utf8'),w);const S=w.window.SONGS;require('./packages.js').whole('public',w.window);
if(process.argv[1]){const X=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));for(const k of ['composers','versions','credits','lead','covers','bowing','essays'])Object.assign(S[k],X[k]);for(const p of X.pieces||[]){const i=S.pieces.findIndex((q)=>q.id===p.id);if(i<0)S.pieces.push(p);else S.pieces[i]=p;}for(const k of ['pieces','people'])Object.assign(S.about[k],(X.about||{})[k]);}
vm.runInContext(fs.readFileSync('public/library.js','utf8'),w);
const L=w.window.Library,A=S.about,R=S.covers,n=(s)=>s.normalize('NFC'),E=S.essays,of=(T,f)=>T[f]===undefined?T[n(f)]:T[f];
console.log(JSON.stringify({pieces:L.PIECES.map((p)=>({...p,composer:L.COMPOSERS[p.by],bg:(R[p.cover]||{}).bg,draw:R[p.cover],files:p.files.map((f)=>({file:n(f[0]),title:f[1],note:f[2],tagline:f[3],version:L.versionOf(f[0]),rights:L.rightsOf(f[0]),credit:L.rightsOf(f[0])==='unknown'?'':L.creditOf(f[0]),said:of(S.credits,f[0]),lead:of(S.lead,f[0])}))})),
 bowing:Object.fromEntries(Object.entries(S.bowing).map(([k,v])=>[n(k),v])),essays:Object.fromEntries(Object.entries(E).map(([k,v])=>[n(k),v])),about:A}))""", *([os.path.abspath(draft)] if draft else []))


def tracks(score):
    """악보의 줄 -> 앱 악기. 앱의 악보 읽기(midi-parser.js)를 그대로 부른다. [[줄 이름, [앱 악기 …]] …]"""
    return node(r"""
const fs=require('fs'),vm=require('vm'),w={window:{},TextDecoder,console};w.window.window=w.window;vm.createContext(w);
for(const f of ['instruments-db.js','midi-parser.js'])vm.runInContext(fs.readFileSync('public/'+f,'utf8'),w);
const W=w.window,old=W.resolveInstrumentId,T=new Map();W.resolveInstrumentId=(a)=>{const r=old(a);if(!T.has(a.trackIndex))T.set(a.trackIndex,[a.trackName,new Set()]);T.get(a.trackIndex)[1].add(r);return r};
const b=fs.readFileSync(process.argv[1]),P=W.parseMidiBuffer(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),one=P.instruments.length===1?P.instruments[0].id:null;
console.log(JSON.stringify([...T.keys()].sort((a,b)=>a-b).map((k)=>[T.get(k)[0],one?[one]:[...T.get(k)[1]]])))""", score)
