// 합주에서 지금 가락을 맡은 악기를 악보만 보고 고른다 (2026-12-23, 마루)
// 크게 울리고, 맨 위에서 들리고, 되풀이하는 반주가 아니고, 음이 움직이는 악기에 점수를 주고, 자주 바뀌지 않게 이어 붙인다.
// 값은 해설 글과 악보로 정답을 아는 대목 60여 곳에 맞췄다(tools/lead-maru-20261223). 뚜렷한 주인공이 없으면 아무도 고르지 않는다.
// 계산은 별도 일꾼(Worker)이 이 파일을 다시 읽어 뒤에서 한다. 끝나기 전에는 강조 없이 그린다.
if (typeof document === 'undefined' && typeof importScripts === 'function') self.window = self;
(typeof window==='undefined'?global:window).Lead = (() => {
const THIN=['piccolo','glockenspiel','celesta','harp','xylophone','vibraphone']; // 다른 악기 위에 얹혀 빛깔만 더하는 악기
const FRONT=['solo_violin','solo_cello','violin1','strings_ens','flute','trumpet','horn','oboe','clarinet','saxophone','lead_guitar'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), HOP=0.5, HALF=2;
const HITS=new Set(['timpani','snare','bass_drum','cymbals','triangle','tamtam','wood_block','percussion_other','tambourine','drum_kit']);
const W={loud: 2.05, top: 2.12, tune: 0, same: 0.39, fast: 0.98, chord: 0.15, front: 0, low: 0.05, still: 1.38, stay: 5.9, none: 1.61, leap: 1.13, vp: 3.86, cv: 0.83};
function features(N,ids,dur) { // N: {t,e,i,n,v} 시각순
  const K=ids.length, F=Math.ceil(dur/HOP)+1, line=ids.map(()=>[]);
  for (const n of N) { const L=line[n.i], g=L[L.length-1]; if (g&&n.t-g.t<0.04) { g.c++; if (n.n>g.n) { g.n=n.n; } g.e=Math.max(g.e,n.e); g.v=Math.max(g.v,n.v); } else L.push({ t:n.t, e:n.e, n:n.n, v:n.v, c:1 }); }
  const top=new Float32Array(F*5); // 0.1초마다 가장 높은 음
  for (const n of N) { if (HITS.has(ids[n.i])) continue; for (let k=Math.ceil(n.t*10),e=Math.min(F*5-1,Math.max(k,Math.floor(Math.min(n.e,n.t+3)*10)));k<=e;k++) if (n.n>top[k]) top[k]=n.n; }
  const X=[]; for (let f=0;f<F;f++) X.push(new Array(K).fill(null));
  line.forEach((L,i)=>{ if (HITS.has(ids[i])||!L.length) return; let a=0,b=0;
    for (let f=0;f<F;f++) { const t=f*HOP; while (a<L.length&&L[a].t<t-HALF) a++; while (b<L.length&&L[b].t<t+HALF) b++; const S=L.slice(Math.max(0,a-1),b).filter((x)=>x.e>t-HALF); if (!S.length) continue;
      let cov=0,vs=0,vw=0,ch=0,hi=0,hn=0,rep=0,step=0,jump=0; const pcs=new Set();
      S.forEach((x,k)=>{ const s=Math.max(x.t,t-HALF), nx=S[k+1]?S[k+1].t:1e9, e=Math.min(x.e,nx,t+HALF), d=Math.max(0,e-s); cov+=d; const w=Math.min(d,1)+0.05; vs+=x.v*w; vw+=w; ch+=x.c; pcs.add(x.n); for (let q=Math.ceil(s*10);q<=e*10&&q<F*5;q++) { hn++; const g=top[q]-x.n; if (g<=0) hi++; else if (g%12===0) hi+=0.75; } if (k) { const g=Math.abs(x.n-S[k-1].n); if (!g) rep++; else if (g<=2) step++; else if (g>7) jump++; } });
      let same=0,sn=0; for (let k=3;k<S.length;k++) { sn++; for (const q of [2,3,4,6,8]) if (k-q>=0&&S[k].n===S[k-q].n&&(k-q<1||S[k-1].n===S[k-q-1].n)) { same++; break; } }
      const n=S.length, near=S.some((x)=>x.t<t+0.6&&x.e>t-0.6); X[f][i]={ cov:cov/(2*HALF), v:vs/vw, ch:ch/n, hi:hn?hi/hn:0, rate:n/(2*HALF), rep:n>1?rep/(n-1):0, step:n>1?step/(n-1):0, jump:n>1?jump/(n-1):0, d:pcs.size, same:sn?same/sn:0, n, near };
    } });
  // 같은 가락을 함께 부르는 악기: 같은 때에 같은 쪽으로 움직인다(나란한 3도나 다른 조여도 된다)
  const on=line.map((L)=>{ const m=new Map(); L.forEach((x,k)=>{ m.set(Math.round(x.t/0.05),1<<(k?Math.sign(x.n-L[k-1].n)+1:3)); }); return m; });
  const both=(i,j,t)=>{ const L=line[i]; let c=0,h=0,k=lower(L,t-HALF); for (;k<L.length&&L[k].t<t+HALF;k++) { c++; const q=Math.round(L[k].t/0.05), b=1<<(k?Math.sign(L[k].n-L[k-1].n)+1:3); if (((on[j].get(q)||0)|(on[j].get(q-1)||0)|(on[j].get(q+1)||0))&b) h++; } return c>=3?h/c:0; };
  return { X, F, both, line };
}
const lower=(L,t)=>{ let a=0,b=L.length; while (a<b) { const m=(a+b)>>1; if (L[m].t<t) a=m+1; else b=m; } return a; };
function scores(P,ids,rows,w) {
  const K=ids.length, S=[]; for (let f=0;f<P.F;f++) { const R=P.X[f], r=new Float32Array(K).fill(-9); let mv=0.05; R.forEach((x)=>{ if (x&&x.near) mv=Math.max(mv,x.v); });
    R.forEach((x,i)=>{ if (!x||!x.near) return; const tune=clamp((x.d-1)/4,0,1)*(1-0.5*x.rep)*(0.6+0.4*x.step)-0.3*x.jump, still=x.d<=1?1:x.d===2?0.5:0, fast=clamp((x.rate-5.5)/5,0,1);
      r[i]=(w.loud*Math.pow(x.v/mv,w.vp)+w.top*x.hi+w.tune*tune-w.same*x.same-w.fast*fast-w.leap*(1-x.step)*(1-x.rep)*clamp((x.rate-2)/3,0,1)-w.chord*clamp((x.ch-1)/2,0,1)-w.still*still+(rows[i]===0?w.front:0)-(ids[i]==='contrabass'||ids[i]==='tuba'?w.low:0))*Math.pow(clamp(x.cov*1.6,0.1,1),w.cv); });
    const L=[]; R.forEach((x,i)=>{ if (x&&x.near&&x.cov>0.15) L.push(i); }); if (L.length===1) r[L[0]]=Math.max(r[L[0]],w.none+2.5); // 혼자 울리면 그 악기가 주인공
    S.push(r); } return S;
}
function follow(P,S,ids,w) { // 자주 바뀌지 않게 이어 붙인다
  const K=ids.length, F=P.F, back=[]; let cur=new Float64Array(K+1), base=new Float64Array(K+1);
  for (let f=0;f<F;f++) { const e=(k)=>k===K?w.none:S[f][k]<-5?-4:S[f][k]; let b=0; for (let k=1;k<=K;k++) if (cur[k]>cur[b]) b=k; const nx=new Float64Array(K+1), bk=new Int16Array(K+1); for (let k=0;k<=K;k++) { const go=cur[b]-w.stay; if (cur[k]>=go) { nx[k]=cur[k]; bk[k]=k; } else { nx[k]=go; bk[k]=b; } nx[k]+=e(k); } back.push(bk); cur=nx; }
  let k=0; for (let q=1;q<=K;q++) if (cur[q]>cur[k]) k=q; const out=new Int16Array(F); for (let f=F-1;f>=0;f--) { out[f]=k===K?-1:k; k=back[f][k]; } return out;
}
function solve(N,ids,rows,fix) { // 0.5초마다 악기별 강조 정도(0~1). fix: 악보로 확인해 손으로 바로잡은 대목 [[시작, 끝, 악기들], …]. 패키지의 performances[].lead 에 적는다
  const dur=N.reduce((m,n)=>Math.max(m,n.e),0), K=ids.length, P=features(N,ids,dur), S=scores(P,ids,rows,W), pick=follow(P,S,ids,W), F=P.F, E=new Float32Array(F*K);
  for (let a=0;a<F;) { let b=a; while (b<F&&pick[b]===pick[a]) b++; const i=pick[a]; // 짧고 뚜렷하지 않은 토막은 버린다
    if (i>=0) { const conf=[]; let sum=0; for (let f=a;f<b;f++) { let best=W.none, tw=[]; for (let j=0;j<K;j++) if (j!==i&&P.X[f][j]&&P.X[f][j].near) { if (!HITS.has(ids[j])&&P.both(i,j,f*HOP)>=0.72&&P.both(j,i,f*HOP)>=0.6) tw.push(j); else best=Math.max(best,S[f][j]); } const c=S[f][i]<-5?0:clamp((S[f][i]-best)/0.9,0,1); conf.push([c,tw]); sum+=c; }
      const mean=sum/(b-a); if ((b-a)*HOP>=7||mean>=((b-a)*HOP<5?0.6:0.3)) conf.forEach(([c,tw],q)=>{ const f=a+q, w=0.6+0.4*mean; const L=tw.sort((x,y)=>P.X[f][y].v-P.X[f][x].v), main=THIN.includes(ids[i])?FRONT.map((x)=>L.find((j)=>ids[j]===x)).find((j)=>j!==undefined)??i:i, many=L.length>4; E[f*K+i]=w*(main===i?1:0.75); L.slice(0,many?6:4).forEach((j)=>{ E[f*K+j]=w*(j===main?1:many?0.6:0.75); }); }); }
    a=b; }
  (fix||[]).forEach(([a,b,L])=>{ for (let f=Math.round(a/HOP);f<=Math.min(F-1,b/HOP);f++) for (let i=0;i<K;i++) { const q=L.indexOf(ids[i]); E[f*K+i]=q<0?0:q?0.75:0.95; } });
  const G=new Float32Array(F*K); for (let f=0;f<F;f++) for (let i=0;i<K;i++) { let v=0; for (const [d,w] of [[-2,1],[-1,2],[0,3],[1,2],[2,1]]) v+=w*E[clamp(f+d,0,F-1)*K+i]; G[f*K+i]=v/9; } // 빛이 서서히 옮겨 가게
  return { K, F, G, pick };
}
function level(R,t) { // 지금 악기별 강조 정도. 가장 센 값은 .max
  if (!R) return null; const x=clamp(t/HOP,0,R.F-1.001), a=Math.floor(x), q=x-a, O=[]; let max=0; for (let i=0;i<R.K;i++) { const v=R.G[a*R.K+i]*(1-q)+R.G[(a+1)*R.K+i]*q; O.push(v); if (v>max) max=v; } O.max=max; return O;
}
let man=null, waiting=new Map(), no=0;
function ask(D,file,done) { // D: FullStage.prep의 결과. 다 되면 D.lead에 붙인다
  if (D.lead||D.asked||!window.Worker||D.I.length<3) return; D.asked=true;
  if (!man) { try { const me=document.querySelector('script[src*="/lead.js"]'); man=new Worker(me?me.getAttribute('src'):'/lead.js'); man.onmessage=(e)=>{ const f=waiting.get(e.data.id); waiting.delete(e.data.id); if (f&&e.data.G) f(e.data); }; man.onerror=()=>{ man=null; waiting.clear(); }; } catch (e) { return; } }
  const id=++no, n=D.N.length, A=new Float32Array(n*5); D.N.forEach((x,k)=>{ A[k*5]=x.t; A[k*5+1]=x.e; A[k*5+2]=x.i; A[k*5+3]=x.n; A[k*5+4]=x.v; }); waiting.set(id,(r)=>{ D.lead=r; if (done) done(); }); man.postMessage({ id, A, ids:D.I.map((c)=>c[0]), rows:D.I.map((c)=>c[3]), fix:((window.SONGS||{}).lead||{})[file.normalize('NFC')] },[A.buffer]);
}
return { features, scores, follow, solve, level, ask, W, HOP, HITS };
})();
if (typeof document === 'undefined' && typeof importScripts === 'function') self.onmessage = ({ data:{ id, A, ids, rows, fix } }) => { try { const N=[]; for (let k=0;k<A.length;k+=5) N.push({ t:A[k], e:A[k+1], i:A[k+2], n:A[k+3], v:A[k+4] }); const { K, F, G } = self.Lead.solve(N, ids, rows, fix); self.postMessage({ id, K, F, G }, [G.buffer]); } catch (e) { self.postMessage({ id }); } };
if (typeof module!=='undefined') module.exports=(typeof window==='undefined'?global:window).Lead;
