// 음표 아래의 악기 무대. 전체 화면(draw)과 일반 화면(mini)이 함께 쓴다. 울리는 악기에 조명이 들고 줄·숨·북이 움직인다.
// 혼자 연주하는 곡은 무대 대신 그 악기를 보여 준다: 현악은 줄과 활, 피아노는 조용한 건반 (2026-12-23, 마루)
// 협주곡에서 독주자만 남으면(9초 이상) 조명이 꺼지고 그 악기로 다가간다: spotlights·spotAt. 활은 패키지의 bowing.json 에 적힌 이음줄을 따른다: strokes
// 활로 켜는 악기 하나와 건반 하나뿐인 곡은 둘을 함께 가까이 보여 준다: duoOf·duo
// 쓰는 곳은 app.js의 drawFullStage와 drawMiniStage. 악기를 늘리면 KIND에 어떤 그림을 쓸지 적는다(그림은 ART).
window.FullStage=(()=>{
const FONT="-apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif", GOLD='#e8b86d', TAU=Math.PI*2;
const SOL=[tr('도', 'C'),tr('도♯', 'C♯'),tr('레', 'D'),tr('미♭', 'E♭'),tr('미', 'E'),tr('파', 'F'),tr('파♯', 'F♯'),tr('솔', 'G'),tr('라♭', 'A♭'),tr('라', 'A'),tr('시♭', 'B♭'),tr('시', 'B')];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,k)=>a+(b-a)*k, frac=(x)=>x-Math.floor(x);
const hex=(c)=>[1,3,5].map((k)=>parseInt(c.slice(k,k+2),16)), rgba=(c,a)=>'rgba('+hex(c).join(',')+','+a+')';
const lift=(c,k)=>'#'+hex(c).map((v)=>Math.round(mix(v,255,k)).toString(16).padStart(2,'0')).join('');
const at=(N,t)=>{ let a=0,b=N.length; while (a<b) { const m=(a+b)>>1; if (N[m].t<t) a=m+1; else b=m; } return a; };
const sprites={};
function sprite(key,w,h,paint) { if (!sprites[key]) { const c=document.createElement('canvas'); c.width=w; c.height=h; paint(c.getContext('2d')); sprites[key]=c; } return sprites[key]; }
const glowOf=(tone)=>sprite('g'+tone,96,96,(g)=>{ const r=g.createRadialGradient(48,48,0,48,48,48); for (let k=0;k<=12;k++) r.addColorStop(k/12,rgba(tone,0.9*Math.pow(1-k/12,2.6))); g.fillStyle=r; g.fillRect(0,0,96,96); });
const glow=(g,tone,x,y,rx,ry,a)=>{ if (a<=0.004) return; g.globalAlpha=Math.min(1,a); g.drawImage(glowOf(tone),x-rx,y-ry,rx*2,ry*2); };

// ── 악기 그림: 비슷한 악기끼리 한 그림을 쓴다. 가로세로 100칸, 가운데가 (0,0)
const VN='M0,-13.5C-5,-17.5 -17,-16 -17.5,-5C-17.7,0 -15.6,3.4 -14.6,6.6C-10.6,7.6 -9.4,10.6 -9.6,14C-9.8,17.4 -11.6,20 -16,20.6C-17.4,23.4 -22,26 -22,34C-22,44.5 -10,48.5 0,48.5C10,48.5 22,44.5 22,34C22,26 17.4,23.4 16,20.6C11.6,20 9.8,17.4 9.6,14C9.4,10.6 10.6,7.6 14.6,6.6C15.6,3.4 17.7,0 17.5,-5C17,-16 5,-17.5 0,-13.5Z';
const ART={
  violin:{ body:VN, line:'M-2.6,9L-1.7,-42M2.6,9L1.7,-42M-1.7,-42C-4,-45 -3,-50 0,-50C3,-50 4,-45 1.7,-42M-6,-45L-2,-44M6,-42L2,-41M-9,15C-12,18 -7,24 -10,28M9,15C12,18 7,24 10,28M-5,23L5,23M-2.4,31L2.4,31L1.4,44L-1.4,44Z', str:[-41,31,1.5], bow:16 },
  cello:{ body:VN, line:'M-3,7L-2,-42M3,7L2,-42M-2,-42C-4,-45 -3,-50 0,-50C3,-50 4,-45 2,-42M-7,-45L-2,-44M7,-42L2,-41M-9,15C-12,18 -7,24 -10,28M9,15C12,18 7,24 10,28M-5,23L5,23M-2.4,31L2.4,31L1.4,43L-1.4,43ZM0,48L0,58', str:[-41,31,1.7], bow:15 },
  bass:{ body:'M0,-19C-3,-17 -13,-12 -17,-1C-18.4,3 -17,5 -15.4,7.4C-11.6,8.6 -11,11 -11,14C-11,17.6 -13,20 -17,20.6C-19,23.4 -24.5,26 -24.5,34C-24.5,45 -11,48.5 0,48.5C11,48.5 24.5,45 24.5,34C24.5,26 19,23.4 17,20.6C13,20 11,17.6 11,14C11,11 11.6,8.6 15.4,7.4C17,5 18.4,3 17,-1C13,-12 3,-17 0,-19Z', line:'M-3,7L-2,-44M3,7L2,-44M-2,-44C-4,-47 -3,-52 0,-52C3,-52 4,-47 2,-44M-8,-47L-2,-46M8,-43L2,-42M-9,14C-12,17 -7,23 -10,27M9,14C12,17 7,23 10,27M-5,22L5,22M-2.4,31L2.4,31L1.4,43L-1.4,43ZM0,48L0,56', str:[-43,31,1.7], bow:15 },
  harp:{ body:'M-24,46L-20,-36C-20,-50 -8,-46 0,-36C8,-27 16,-30 24,-40L28,-34L-6,46Z', line:'M-17,42L-15,-32M22,-32L-10,42M-26,48L-4,48', pluck:1 },
  flute:{ rot:-0.3, body:'M-50,-2.8L48,-2.8L48,2.8L-50,2.8Z', line:'M-40,0a4.6,2.4 0 1,0 9.2,0a4.6,2.4 0 1,0 -9.2,0M-20,-2.8L-20,2.8M32,-2.8L32,2.8M-9,0a2.5,2.5 0 1,0 5,0a2.5,2.5 0 1,0 -5,0M-1,0a2.5,2.5 0 1,0 5,0a2.5,2.5 0 1,0 -5,0M7,0a2.5,2.5 0 1,0 5,0a2.5,2.5 0 1,0 -5,0M15,0a2.5,2.5 0 1,0 5,0a2.5,2.5 0 1,0 -5,0M23,0a2.5,2.5 0 1,0 5,0a2.5,2.5 0 1,0 -5,0M-12,-5L30,-5', air:[[-35,-4,0,-1],[48,0,1,-0.4]] },
  oboe:{ rot:0.26, body:'M-2.2,-36L2.2,-36L4,34C4.5,40 8,43 8,47L-8,47C-8,43 -4.5,40 -4,34Z', line:'M0,-36L0,-48M-1.2,-48L1.2,-48M-3,-16L3,-16M-3.6,14L3.6,14M5.5,-26L6.5,30M-1.8,-28a1.8,1.8 0 1,0 3.6,0a1.8,1.8 0 1,0 -3.6,0M-1.8,-22a1.8,1.8 0 1,0 3.6,0a1.8,1.8 0 1,0 -3.6,0M-2,-8a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-2,0a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-2,8a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-2,22a2,2 0 1,0 4,0a2,2 0 1,0 -4,0', air:[[0,47,0,1]] },
  clarinet:{ rot:0.26, body:'M-1,-49L2.4,-47L3.6,-34L3.6,32C4,40 10,44 12,48L-12,48C-10,44 -4,40 -3.6,32L-3.6,-34Z', line:'M-3.6,-34L3.6,-34M-3.6,-27L3.6,-27M-3.6,8L3.6,8M-4,32L4,32M6,-22L6,4M6,14L6,28M-2,-20a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-2,-12a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-2,-4a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-2,15a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-2,23a2,2 0 1,0 4,0a2,2 0 1,0 -4,0', air:[[0,48,0,1]] },
  bassoon:{ rot:0.3, body:'M-7,-50L1,-50L1,-20L8,-20L8,44C8,51 -7,51 -7,44Z', line:'M-7,-45L1,-45M1,-20L1,40M-7,6L1,6M-7,26L8,26M4.5,-20C4.5,-32 12,-36 21,-28L25,-24M-5,-30a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-5,-12a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-5,16a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M2.5,-8a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M2.5,2a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M2.5,12a2,2 0 1,0 4,0a2,2 0 1,0 -4,0', air:[[-3,-51,-0.2,-1]] },
  sax:{ rot:0.1, body:'M-2,-42L4,-42L12,26C13,46 -12,50 -16,30L-22,2L-34,6L-12,-6L-6,24C-5,34 4,34 3,24Z', line:'M1,-42C0,-50 -10,-50 -18,-44L-23,-41M3,-26a2.4,2.4 0 1,0 4.8,0a2.4,2.4 0 1,0 -4.8,0M4,-15a2.4,2.4 0 1,0 4.8,0a2.4,2.4 0 1,0 -4.8,0M5,-4a2.4,2.4 0 1,0 4.8,0a2.4,2.4 0 1,0 -4.8,0M6,7a2.4,2.4 0 1,0 4.8,0a2.4,2.4 0 1,0 -4.8,0', air:[[-24,-2,-0.5,-1]] },
  horn:{ body:'M-14,7C-22,17 -34,15 -46,7C-46,26 -34,42 -17,46C-16,36 -11,27 -2,20Z', line:'M-18,-4a25,25 0 1,0 50,0a25,25 0 1,0 -50,0M-10,-4a17,17 0 1,0 34,0a17,17 0 1,0 -34,0M-46,7C-50.5,13 -24,47 -17,46M29,-18C36,-28 30,-40 16,-42M12,-43L17,-41M-1,-10a4,4 0 1,0 8,0a4,4 0 1,0 -8,0M7,-3a4,4 0 1,0 8,0a4,4 0 1,0 -8,0M-1,4a4,4 0 1,0 8,0a4,4 0 1,0 -8,0', bell:[-33,28,2.45] },
  trumpet:{ rot:0.12, body:'M-48,-22C-42,-9 -32,-7 -18,-7L-18,-2C-32,-2 -42,0 -48,14Z', line:'M-48,-22C-50.5,-22 -50.5,14 -48,14M-18,-7L34,-7C44,-7 44,14 34,14L-6,14C-16,14 -16,-2 -6,-2L50,-2M50,-4.5L50,0.5M2,-14L2,20M8,-14L8,20M12,-14L12,20M18,-14L18,20M22,-14L22,20M28,-14L28,20M2,20L8,20M12,20L18,20M22,20L28,20M5,-14L5,-20M15,-14L15,-20M25,-14L25,-20M3,-20L7,-20M13,-20L17,-20M23,-20L27,-20', bell:[-48,-4,Math.PI] },
  trombone:{ rot:0.16, body:'M-50,-30C-44,-18 -34,-15 -20,-15L-20,-10C-34,-10 -44,-7 -50,5Z', line:'M-50,-30C-52.5,-30 -52.5,5 -50,5M-20,-15L36,-15C48,-15 48,6 36,6L-34,6C-44,6 -44,18 -34,18L30,18M-20,-10L36,-10C42,-10 42,1 36,1M30,15.5L30,20.5M8,1L8,21M12,1L12,21', bell:[-50,-12,Math.PI] },
  tuba:{ body:'M-30,-46C-22,-38 -19,-26 -19,-8L-6,-8C-6,-26 -3,-38 6,-46Z', line:'M-30,-46C-30,-50 6,-50 6,-46M-19,-8L-19,24C-19,50 24,50 24,24L24,-6C24,-20 4,-20 4,-6L4,24C4,32 12,32 12,24L12,4M-12,-8L-12,24C-12,42 17,42 17,24L17,-6M24,-2C32,-6 32,-16 26,-20', bell:[-12,-46,-Math.PI/2] },
  timpani:{ body:'M-42,-12C-41,24 -18,34 0,34C18,34 41,24 42,-12C42,-3 -42,-3 -42,-12Z', line:'M-42,-12a42,10 0 1,0 84,0a42,10 0 1,0 -84,0M-30,-5L-28,10M-11,-2L-10,13M11,-2L10,13M30,-5L28,10M-14,33L-20,48M14,33L20,48M0,34L0,48M-26,48L26,48', skin:[-12,42,10] },
  bigdrum:{ body:'M-36,-4a36,36 0 1,0 72,0a36,36 0 1,0 -72,0', line:'M-31,-4a31,31 0 1,0 62,0a31,31 0 1,0 -62,0M-26,22L-32,48M26,22L32,48M-36,48L36,48M0,-40L0,-35M0,32L0,27M-36,-4L-31,-4M36,-4L31,-4', round:[-4,31] },
  snare:{ body:'M-34,-8L-34,18C-34,30 34,30 34,18L34,-8C34,3 -34,3 -34,-8Z', line:'M-34,-8a34,10 0 1,0 68,0a34,10 0 1,0 -68,0M-24,-1L-24,25M-8,2L-8,28M8,2L8,28M24,-1L24,25M-10,27L-18,48M10,27L18,48', skin:[-8,34,10] },
  cymbal:{ body:'M-42,-6C-20,-16 20,-16 42,-6C20,2 -20,2 -42,-6Z', line:'M-8,-11C-6,-18 6,-18 8,-11M0,-16L0,-22M0,0L0,46M0,34L-16,48M0,34L16,48', round:[-6,40] },
  bars:{ body:'M-44,-14L44,-6L44,8L-44,22Z', line:'M-34,-13L-34,20M-24,-12L-24,19M-14,-11L-14,17M-4,-10L-4,15M6,-9L6,14M16,-8L16,12M26,-7L26,11M36,-7L36,9M-38,21L-38,46M38,9L38,46', skin:[2,40,8] },
  triangle:{ thin:1, body:'M0,-30L32,26L-32,26Z', line:'M24,26L32,26L0,-30L-32,26L14,26M0,-30L0,-42M36,-10L18,8', round:[4,34] },
  keys:{ body:'M-44,-18L44,-18L44,14L-44,14Z', line:'M-44,-2L44,-2M-33,-2L-33,14M-22,-2L-22,14M-11,-2L-11,14M0,-2L0,14M11,-2L11,14M22,-2L22,14M33,-2L33,14M-36,14L-36,44M36,14L36,44', skin:[6,40,8] },
  piano:{ body:'M-44,2L30,2C40,2 45,5 45,10L45,17L-44,17Z', line:'M-32,2L-18,-42C4,-46 26,-34 40,3M18,2L10,-36M-44,8L-20,8L-20,2M-40,2L-40,8M-35,2L-35,8M-30,2L-30,8M-25,2L-25,8M-36,17L-37,46M36,17L37,46M-4,17L-4,38M-8,38L0,38', skin:[-14,26,13] },
  guitar:{ rot:0.32, body:'M-3,5C-7,-5 -19,-8 -20,3C-20.6,10 -15,13 -15,18C-15,24 -23,27 -23,36C-23,46 -11,49.5 0,49.5C11,49.5 23,46 23,36C23,27 15,24 15,18C15,13 19,9 20,2C20.5,-2 17,-3.5 15,-1C12,3 8,6 3,5Z', line:'M-2.6,8L-1.9,-39M2.6,8L1.9,-39M-1.9,-39L-4.4,-42L-5,-51L0,-49L5,-51L4.4,-42L1.9,-39M-4.6,-49L-8,-49M-4.6,-46L-8,-46M-4.4,-43L-8,-43M4.6,-49L8,-49M4.6,-46L8,-46M4.4,-43L8,-43M-6,12L6,12L6,16L-6,16ZM-6,25L6,25L6,29L-6,29ZM-6,34L6,34M9,31a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M14,37a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M8,40a2,2 0 1,0 4,0a2,2 0 1,0 -4,0M-2.4,-28L2.4,-28M-2.4,-20L2.4,-20M-2.4,-13L2.4,-13M-2.5,-7L2.5,-7M-2.5,-1L2.5,-1', str:[-39,34,1.6] },
  bassguitar:{ rot:0.26, body:'M-3,9C-6,6 -8,-3 -13,-7C-17,-9 -20,-5 -19,1C-18,8 -13,14 -14,20C-15,26 -21,30 -20,38C-19,46 -9,49.5 1,49.5C13,49.5 22,44 20,35C19,28 13,25 13,19C13,14 17,9 16,4C15,0 11,0 9,4C7,8 5,10 3,9Z', line:'M-2.2,12L-1.6,-42M2.2,12L1.6,-42M-1.6,-42L-3.4,-44L-3,-54L2,-55L4,-46L1.6,-42M-3,-52L-7,-52M-3,-49.5L-7,-49.5M-3,-47L-7,-47M-3.2,-44.8L-7,-44.8M-6,18L6,18L6,21L-6,21ZM-6,29L6,29L6,32L-6,32ZM-5,39L5,39M11,33a1.8,1.8 0 1,0 3.6,0a1.8,1.8 0 1,0 -3.6,0M13,39a1.8,1.8 0 1,0 3.6,0a1.8,1.8 0 1,0 -3.6,0M-2,-34L2,-34M-2,-26L2,-26M-2,-19L2,-19M-2,-12L2,-12M-2.1,-6L2.1,-6M-2.1,0L2.1,0', str:[-42,39,1.4] },
  drumkit:{ body:'M-20,24a20,20 0 1,0 40,0a20,20 0 1,0 -40,0', line:'M-16.5,24a16.5,16.5 0 1,0 33,0a16.5,16.5 0 1,0 -33,0M-21,-15L-3,-12L-4,2L-21,-1ZM3,-12L21,-15L21,-1L4,2ZM-21,-15C-16,-18 -6,-16 -3,-12M21,-15C16,-18 6,-16 3,-12M-50,-30a15,3.6 0 1,0 30,0a15,3.6 0 1,0 -30,0M20,-34a15,3.6 0 1,0 30,0a15,3.6 0 1,0 -30,0M-35,-30L-37,46M35,-34L37,46M-48,2a10,2.6 0 1,0 20,0a10,2.6 0 1,0 -20,0M24,8L44,8L44,18L24,18ZM34,18L34,46M-44,48L-30,48M30,48L44,48M-15,38L-20,47M15,38L20,47', round:[24,17] },
  voice:{ body:'M-13,-26a13,14 0 1,0 26,0a13,14 0 1,0 -26,0M-32,46C-32,14 -14,2 0,2C14,2 32,14 32,46Z', line:'M-4,-20C-3,-16 3,-16 4,-20', air:[[0,-20,0,-1]] },
  // 국악기(2026-12-29, 마루). sn = 줄 수(없으면 4), par = 줄이 나란함, sides = 양쪽 가죽(장구)
  haegeum:{ rot:0.07, body:'M-12.5,30a12.5,13 0 1,0 25,0a12.5,13 0 1,0 -25,0', line:'M-1.7,17L-1.7,-36C-1.7,-46 4,-50 12,-50L12,-46.4C6.4,-46.4 1.7,-43 1.7,-35L1.7,17M-1.7,-33L-16,-33M-16,-36.4L-22,-35.4L-22,-30.6L-16,-29.6ZM-1.7,-21L-16,-21M-16,-24.4L-22,-23.4L-22,-18.6L-16,-17.6ZM-4.4,-5L4.4,-5M-8.6,30a8.6,9 0 1,0 17.2,0a8.6,9 0 1,0 -17.2,0M-4.6,27L4.6,27M-7,43L7,43L8.4,47.4L-8.4,47.4Z', str:[-33,27,1.5], sn:2, bow:10 },
  ajaeng:{ rot:1.3, body:'M-13,-48C-7,-50 7,-50 13,-48L14.5,44C8,47.4 -8,47.4 -14.5,44Z', line:'M-13.3,-41L13.3,-41M-14.3,37L14.3,37M13.4,-37L25,-37M13.4,-29L25,-29M25,-40L25,-26M-11.9,24L-10.4,19.6L-8.9,24M-8.9,20.9L-7.4,16.5L-5.9,20.9M-6.0,17.7L-4.5,13.3L-3.0,17.7M-3.0,14.6L-1.5,10.2L0.0,14.6M0.0,11.4L1.5,7.0L3.0,11.4M3.0,8.3L4.5,3.9L6.0,8.3M5.9,5.1L7.4,0.7L8.9,5.1M8.9,2L10.4,-2.4L11.9,2', str:[-41,37,11], sn:8, bow:-31, par:1 },
  gayageum:{ rot:1.3, body:'M-11.5,-49C-6,-50.4 6,-50.4 11.5,-49L12.5,39L-12.5,39Z', line:'M-11.7,-42L11.7,-42M-12.4,33L12.4,33M-12.5,39C-18,42 -19,49.4 -13.4,49.4C-9,49.4 -8.4,44.6 -5,44.6L5,44.6C8.4,44.6 9,49.4 13.4,49.4C19,49.4 18,42 12.5,39M-10.5,27L-9.6,23.8L-8.7,27M-8.8,23.3L-7.9,20.1L-7.0,23.3M-7.0,19.5L-6.1,16.3L-5.2,19.5M-5.3,15.8L-4.4,12.6L-3.5,15.8M-3.5,12.1L-2.6,8.9L-1.7,12.1M-1.8,8.4L-0.9,5.2L0.0,8.4M0.0,4.6L0.9,1.4L1.8,4.6M1.7,0.9L2.6,-2.3L3.5,0.9M3.5,-2.8L4.4,-6.0L5.3,-2.8M5.2,-6.5L6.1,-9.7L7.0,-6.5M7.0,-10.3L7.9,-13.5L8.8,-10.3M8.7,-14L9.6,-17.2L10.5,-14', str:[-42,33,9.8], sn:12, par:1 },
  geomungo:{ rot:1.3, body:'M-11,-49C-6,-50.4 6,-50.4 11,-49L12,46C6,48 -6,48 -12,46Z', line:'M-11.1,-42L11.1,-42M-11.8,40L11.8,40M-10.4,-37L10.4,-37L10.6,-22L-10.6,-22ZM-7.6,-13.0L7.6,-13.0M-7.4,-9.5L7.4,-9.5M-7.3,-6.1L7.3,-6.1M-7.1,-2.8L7.1,-2.8M-7.0,0.3L7.0,0.3M-6.8,3.4L6.8,3.4M-6.6,6.4L6.6,6.4M-6.5,9.2L6.5,9.2M-6.3,11.9L6.3,11.9M-6.2,14.5L6.2,14.5M-6.0,17.1L6.0,17.1M-5.8,19.5L5.8,19.5M-5.7,21.7L5.7,21.7M-5.5,23.9L5.5,23.9M-5.4,26.0L5.4,26.0M-5.2,28.0L5.2,28.0M-10.7,33L-9.6,29.6L-8.5,33M-1.0,31.5L0.1,28.1L1.2,31.5M8.7,30L9.8,26.6L10.9,30M4,-36L17,-24M4.9,-37L17.9,-25M17,-24L17.9,-25M4,-36L4.9,-37', str:[-42,40,8.4], sn:6, par:1 },
  piri:{ rot:0.26, body:'M-3.2,-22L3.2,-22L3.7,44L-3.7,44Z', line:'M-1.9,-22L-4.4,-44C-2.6,-46.6 2.6,-46.6 4.4,-44L1.9,-22M-3.2,-33L3.2,-33M-3,-30.6L3,-30.6M-3.3,-18L3.3,-18M-3.7,39L3.7,39M-1.4,-11a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M-1.4,-4a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M-1.4,3a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M-1.4,10a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M-1.4,17a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M-1.4,24a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M-1.4,31a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0', air:[[0,44,0,1]] },
  taepyeongso:{ rot:0.3, body:'M-3,-31L3,-31L6.6,19C7.6,31 13,40 21,46L-21,46C-13,40 -7.6,31 -6.6,19Z', line:'M-1.1,-31L-0.9,-42M1.1,-31L0.9,-42M-0.9,-42L-2.2,-49L2.2,-49L0.9,-42M-6.4,-38a6.4,1.7 0 1,0 12.8,0a6.4,1.7 0 1,0 -12.8,0M-6.6,19L6.6,19M-6.9,22L6.9,22M-21,46C-21,50.4 21,50.4 21,46M-1.5,-24a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M-1.5,-18a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M-1.5,-12a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M-1.5,-6a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M-1.5,0a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M-1.5,6a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0M-1.5,12a1.5,1.5 0 1,0 3,0a1.5,1.5 0 1,0 -3,0', bell:[0,46,1.5708] },
  daegeum:{ rot:-0.24, body:'M-50,-4.4L50,-4.4L50,4.4L-50,4.4Z', line:'M-45,-4.4L-45,4.4M-43.4,-4.4L-43.4,4.4M-13,-4.4L-13,4.4M-11.6,-4.4L-11.6,4.4M40,-4.4L40,4.4M41.4,-4.4L41.4,4.4M-38,0a4,2.7 0 1,0 8,0a4,2.7 0 1,0 -8,0M-26,-2.7L-17,-2.7L-17,2.7L-26,2.7ZM-24,0L-19,0M-6.7,0a1.7,1.7 0 1,0 3.4,0a1.7,1.7 0 1,0 -3.4,0M0.30000000000000004,0a1.7,1.7 0 1,0 3.4,0a1.7,1.7 0 1,0 -3.4,0M7.3,0a1.7,1.7 0 1,0 3.4,0a1.7,1.7 0 1,0 -3.4,0M14.3,0a1.7,1.7 0 1,0 3.4,0a1.7,1.7 0 1,0 -3.4,0M21.3,0a1.7,1.7 0 1,0 3.4,0a1.7,1.7 0 1,0 -3.4,0M28.3,0a1.7,1.7 0 1,0 3.4,0a1.7,1.7 0 1,0 -3.4,0M44.7,0a1.3,1.3 0 1,0 2.6,0a1.3,1.3 0 1,0 -2.6,0', air:[[-34,-5,0,-1],[50,0,1,-0.3]] },
  sogeum:{ rot:-0.24, body:'M-34,-3.4L34,-3.4L34,3.4L-34,3.4Z', line:'M-30.5,-3.4L-30.5,3.4M29.6,-3.4L29.6,3.4M-26,0a3.2,2.1 0 1,0 6.4,0a3.2,2.1 0 1,0 -6.4,0M-9.4,0a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M-3.4,0a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M2.6,0a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M8.6,0a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M14.6,0a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0M20.6,0a1.4,1.4 0 1,0 2.8,0a1.4,1.4 0 1,0 -2.8,0', air:[[-23,-4,0,-1],[34,0,1,-0.3]] },
  janggu:{ rot:-0.05, body:'M-34,-26C-19,-25 -13,-8.500 -5,-7.500L5,-7.500C13,-8.500 19,-25 34,-26L34,26C19,25 13,8.500 5,7.500L-5,7.500C-13,8.500 -19,25 -34,26Z', line:'M-42,0a8,28 0 1,0 16,0a8,28 0 1,0 -16,0M26,0a8,28 0 1,0 16,0a8,28 0 1,0 -16,0M-34,-28L34,-21L-29,-12L38,-6L-27,3L38,10L-29,18L34,24L-34,28M-38.6,0a4.6,19 0 1,0 9.2,0a4.6,19 0 1,0 -9.2,0', sides:[34,8,28] },
  buk:{ body:'M-28,0a28,28 0 1,0 56,0a28,28 0 1,0 -56,0', line:'M0,-28L10,-27.400C41,-24 41,24 10,27.400L0,28M-24.600,0a24.600,24.600 0 1,0 49.200,0a24.600,24.600 0 1,0 -49.200,0M12,-25.200L24,-22L20.500,-19L31,-14L26,-10.400L34,-4L28,0L34,5L26,10.400L31,14.600L20.500,19L24,22L12,25.200', round:[0,24.6] }
};
const KIND={ solo_violin:'violin', violin1:'violin', violin2:'violin', viola:'violin', strings_ens:'violin', solo_cello:'cello', cello:'cello', contrabass:'bass', harp:'harp', flute:'flute', piccolo:'flute', alto_flute:'flute', oboe:'oboe', english_horn:'oboe', clarinet:'clarinet', bass_clarinet:'clarinet', bassoon:'bassoon', contrabassoon:'bassoon', saxophone:'sax', horn:'horn', wagner_tuba:'horn', trumpet:'trumpet', cornet:'trumpet', trombone:'trombone', bass_trombone:'trombone', tuba:'tuba', euphonium:'tuba', timpani:'timpani', bass_drum:'bigdrum', tamtam:'bigdrum', snare:'snare', tambourine:'snare', percussion_other:'snare', cymbals:'cymbal', triangle:'triangle', glockenspiel:'bars', xylophone:'bars', marimba:'bars', vibraphone:'bars', tubular_bells:'bars', castanets:'snare', wood_block:'snare', sleigh_bells:'triangle', celesta:'keys', harpsichord:'keys', organ:'keys', solo_piano:'piano', choir:'voice', lead_guitar:'guitar', rhythm_guitar:'guitar', muted_guitar:'guitar', bass_guitar:'bassguitar', rock_organ:'keys', drum_kit:'drumkit', haegeum:'haegeum', ajaeng:'ajaeng', gayageum:'gayageum', geomungo:'geomungo', piri:'piri', taepyeongso:'taepyeongso', daegeum:'daegeum', sogeum:'sogeum', janggu:'janggu', buk:'buk' };
const BIG={ solo_violin:0.92, solo_cello:1.1, violin1:0.86, violin2:0.86, viola:0.95, cello:1.08, contrabass:1.24, harp:1.15, piccolo:0.62, timpani:0.82, bass_drum:0.9, triangle:0.6, snare:0.62, trumpet:0.86, bassoon:1.08, lead_guitar:1.05, rhythm_guitar:1.05, muted_guitar:0.98, bass_guitar:1.18, drum_kit:1.2, haegeum:0.98, ajaeng:1.16, gayageum:1.16, geomungo:1.16, piri:0.74, taepyeongso:0.98, daegeum:1.12, sogeum:0.92, janggu:1.05, buk:0.86 };
const paths={}; const P2=(k)=>paths[k]||(paths[k]={ body:new Path2D(ART[k].body), line:new Path2D(ART[k].line) });
// 악기 하나를 그린다. a = 지금 소리 크기(0~1), n = 마지막 음, k = 그 음이 몇 번째인지(활 방향)
function instrument(g,kind,x,y,s,tone,a,t,o) {
  const A=ART[kind], p=P2(kind), u=s/50, idle=o.idle===undefined?0.2:o.idle, al=(idle+(0.95-idle)*Math.min(1,a*1.6))*o.m, px=o.px||1.1; g.save(); g.translate(x,y); if (A.rot) g.rotate(A.rot); g.scale(u,u); g.lineCap='round'; g.lineJoin='round';
  const on=a>0.02||o.lit, ink=on?lift(tone,0.12+0.5*a):'#8e9ab2'; g.globalAlpha=o.m*(on?0.1+0.24*a:0.05); g.fillStyle=on?tone:'#8e9ab2'; if (!A.thin) g.fill(p.body); g.strokeStyle=ink; g.lineWidth=px*1.15/u; g.globalAlpha=al; g.stroke(p.body); g.lineWidth=px*0.8/u; g.globalAlpha=al*0.72; g.stroke(p.line);
  const age=o.n?t-o.n.t:9, dur=o.n?Math.max(0.12,o.n.e-o.n.t):1;
  if (A.str&&s>13) { const [y0,y1,w]=A.str, sn=A.sn||4, amp=a>0.03?(1.1+2.6*a)*Math.min(1.5,30/s)*(sn>4?0.42:1):0; for (let i=0;i<sn;i++) { const q=(i-(sn-1)/2)/((sn-1)/2); for (let r=0;r<(amp?2:1);r++) { g.globalAlpha=al*(amp?0.62:0.5); g.lineWidth=(amp?0.7:0.55)*px/u; g.beginPath(); for (let j=0;j<=10;j++) { const v=j/10, d=amp*Math.sin(v*Math.PI)*Math.cos(t*(41+i*5)+i*1.9+r*2.2); const X=q*w*(A.par?1:1+0.5*v)+d, Y=mix(y0,y1,v); if (j) g.lineTo(X,Y); else g.moveTo(X,Y); } g.stroke(); } } }
  if (A.bow&&(a>0.03||o.lit)) { const sh=o.bow===undefined?(o.k%2?1:-1)*mix(-19,19,clamp(age/dur,0,1)):-42*o.bow, Y=A.bow; g.globalAlpha=Math.max(o.lit?0.5:0,Math.min(1,a*2.4))*0.95*o.m; g.strokeStyle='#fff4dc'; g.lineWidth=px*1.1/u; g.beginPath(); g.moveTo(-37+sh,Y+5.5); g.lineTo(37+sh,Y-5.5); g.stroke(); g.globalAlpha*=0.45; g.lineWidth=px*0.7/u; g.beginPath(); g.moveTo(-37+sh,Y+5.5); g.quadraticCurveTo(sh,Y-4.5,37+sh,Y-5.5); g.stroke(); }
  if (A.pluck) { for (let i=0;i<11;i++) { const q=i/10, X=mix(-14,20,q), y0=q<0.35?mix(-36,-38,q/0.35):mix(-38,-31,(q-0.35)/0.65), y1=mix(44,-26,q), hit=a>0.03&&Math.abs(q*10-(o.n?(o.n.n*7)%11:0))<1.6; g.globalAlpha=al*(hit?0.95:0.42); g.lineWidth=px*(hit?0.9:0.5)/u; g.beginPath(); g.moveTo(X,y0); g.quadraticCurveTo(X+(hit?Math.cos(t*44+i)*3.4*a:0),(y0+y1)/2,X,y1); g.stroke(); } }
  if (A.air&&a>0.03) { g.globalCompositeOperation='lighter'; for (const [ax,ay,dx,dy] of A.air) for (let i=0;i<8;i++) { const f=frac(t*0.75+i/8+ax*0.013), d=f*34, X=ax+dx*d+Math.sin(f*6+i*2.1)*5*f, Y=ay+dy*d, r=2.2+5*f; g.globalAlpha=Math.min(1,a*1.5)*0.62*Math.pow(1-f,1.4)*o.m; g.drawImage(glowOf(lift(tone,0.45)),X-r,Y-r,r*2,r*2); } }
  if (A.bell&&a>0.03) { const [bx,by,q]=A.bell; g.strokeStyle=lift(tone,0.3); for (let i=0;i<3;i++) { const f=frac(t*1.05+i/3), r=14+34*f; g.globalAlpha=Math.min(1,a*1.3)*0.75*Math.pow(1-f,1.5)*o.m; g.lineWidth=px*(1.5-f)/u; g.beginPath(); g.arc(bx-Math.cos(q)*10,by-Math.sin(q)*10,r,q-0.55,q+0.55); g.stroke(); } }
  if ((A.skin||A.round||A.sides)&&age<1) { const f=clamp(age/0.75,0,1), v=(o.n?o.n.v:0)*o.m; g.strokeStyle='#fff'; for (let i=0;i<2;i++) { const r=clamp(f*1.25-i*0.28,0,1); if (r<=0||r>=1) continue; g.globalAlpha=v*0.85*Math.pow(1-r,1.3); g.lineWidth=px*1.1/u; g.beginPath(); if (A.skin) g.ellipse(0,A.skin[0],A.skin[1]*r,A.skin[2]*r,0,0,TAU); else if (A.sides) g.ellipse((o.k%2?1:-1)*A.sides[0],0,A.sides[1]*r,A.sides[2]*r,0,0,TAU); else g.arc(0,A.round[0],A.round[1]*(0.3+r),0,TAU); g.stroke(); } }
  g.restore(); g.globalAlpha=1; g.globalCompositeOperation='source-over';
}
// 악기 하나를 무대 밖에서 그린다(도감과 귀 뜨기). lit = 쉬는 중에도 제 색으로 켜 둔다
const one=(g,id,x,y,s,tone,a,t,o)=>{ if (KIND[id]) instrument(g,KIND[id],x,y,s*(BIG[id]||1),tone,a,t,{ m:1, k:0, ...o }); };

// ── 자리: 앞에 독주자, 뒤로 현악 · 목관 · 금관 · 타악이 부채꼴로 앉는다
const seatCache=new Map();
function seats(I,B,fs) { // 줄마다 벌어지는 폭을 바꿔 보며 앞줄과 가장 덜 겹치는 자리를 고르고, 그래도 겹치면 그림을 줄인다
  const key=[I.map((c)=>c[0]).join(),B.x,B.y,B.w,B.h,fs].join('|'); if (seatCache.has(key)) return seatCache.get(key); if (seatCache.size>60) seatCache.clear();
  const ord=(i)=>({violin1:0,violin2:1,strings_ens:2,viola:3,cello:4,contrabass:5}[I[i][0]]??9), rows=[], most=Math.max(4,Math.floor((B.w-(B.w<600?66:108))/(fs*4.6))+1); [1,2,3,4].forEach((r)=>{ const L=I.map((c,i)=>i).filter((i)=>I[i][3]===r).sort((a,b)=>ord(a)-ord(b)||a-b), n=Math.ceil(L.length/most), z=Math.ceil(L.length/n); for (let k=0;k<n;k++) rows.push(L.slice(k*z,(k+1)*z)); }); // 한 줄에 다 못 앉으면 나눠 앉는다
  const solo=I.map((c,i)=>i).filter((i)=>I[i][3]===0), w=Math.min(B.w,B.h*(B.wide||3.3)), cx=B.x+B.w/2, K=rows.length, foot=B.y+B.h, few=I.length<=6;
  const gap=(a,b)=>Math.max(Math.abs(a.x-b.x)/Math.max(0.56*(a.s+b.s),Math.abs(a.y+a.s-b.y-b.s)<fs*(B.h<230?3.4:1.3)?fs*4.1:0),Math.abs(a.y-b.y)/(1.02*(a.s+b.s)+fs*0.9)), edge=B.w<600?33:54;
  let base=Math.min(B.h/(K+(solo.length?1.7:0.75)),w/9.5)*(few?1.3:0.95), G=null; if (K>1) base=Math.min(base,B.h/4.1); // 뒷줄이 악보 위로 올라가지 않게
  for (let step=0;step<16;step++,base*=0.94) {
    const S=[], arcs=[], put=[]; let worst=9; const s1=solo.length?base*1.42*(BIG[I[solo[0]][0]]||1):0, r0=solo.length?Math.max(s1*1.5,B.h*0.4):Math.max(base*1.9,B.h*0.24), r1=Math.max(r0+base,B.h-base*1.05), rx=w*0.62;
    rows.forEach((L0,k)=>{ const L=L0, q=K>1?k/(K-1):0.4, ry=mix(r0,r1,K>1?q:0.35), z=mix(1,0.8,q), full=Math.min(w*0.46,B.w/2-Math.max(edge,base*0.78)); let best=null;
      for (let c=0;c<=26;c++) { const wide=Math.min(full*(1-0.06*k),(L.length-1)*w*0.13), half=L.length>1?wide*mix(k?0.2:0.86,1,c/26):0, row=L.map((i,j)=>{ const X=L.length>1?mix(-half,half,j/(L.length-1)):0; return { i, x:cx+X, y:foot-ry*Math.sqrt(1-Math.pow(X/rx,2)), s:base*z*(BIG[I[i][0]]||1), r:k+1 }; }); let m=9; for (let a=0;a<row.length;a++) { for (const b of put) m=Math.min(m,gap(row[a],b)); if (a) m=Math.min(m,gap(row[a],row[a-1])); } const score=Math.min(m,1.25)-(B.wide>5?0.12*k:-0.06)*half/full; if (!best||score>best.score) best={ score, m, row, half }; }
      best.row.forEach((p)=>{ S[p.i]=p; put.push(p); }); worst=Math.min(worst,best.m); arcs.push([cx,foot,rx,ry,best.half]); });
    solo.forEach((i,j)=>{ let best=null; for (let c=0;c<=20;c++) { const x=cx-w*0.17*c/20+(j-(solo.length-1)/2)*w*(K?0.3:0.42), s=base*1.42*(BIG[I[i][0]]||1), p={ i, x, y:foot-s-fs*1.5, s, r:0 }; let m=9; for (const b of put) m=Math.min(m,gap(p,b)); const score=Math.min(m,1.1)-0.006*c; if (!best||score>best.score) best={ score, m, p }; } S[i]=best.p; put.push(best.p); worst=Math.min(worst,best.m); });
    G={ S, arcs, base }; if (worst>=0.94) break;
  }
  seatCache.set(key,G); return G;
}
function levels(N,mx,t,I) { // 악기마다 지금 소리 크기와 마지막 음
  const L=I.map(()=>({a:0,n:null})); for (let i=at(N,t-mx-0.6);i<N.length&&N[i].t<=t;i++) { const n=N[i], hit=n.hit, rel=t-n.e, e=n.v*(hit?Math.exp(-(t-n.t)*(hit===2?1.3:4.5)):Math.min(1,(t-n.t)/0.07+0.35)*(0.82+0.18*Math.exp(-(t-n.t)*3)))*(rel>0?Math.exp(-rel*(hit===2?6:5)):1), l=L[n.i]; if (e>l.a) l.a=e; l.n=n; } return L;
}
const bowOf=(D,i,t)=>{ const s=D.spots&&D.spots.find((x)=>x.i===i&&x.bow); return s?bowAt(s.D.bows,t):undefined; };
const leadOf=(D,t)=>window.Lead&&D.lead?window.Lead.level(D.lead,t):null;
function stage(g,D,B,t,f,o,G) {
  const {N,mx,I}=D, L=levels(N,mx,t,I); if (o.soft) L.forEach((l)=>{ l.a=Math.pow(l.a,o.soft); }); const E=f<0?leadOf(D,t):null; // 가락을 맡은 악기는 조금 더 밝고 크게, 나머지는 그만큼 물러난다
  const G0=G; if (E) { L.forEach((l,i)=>{ if (l.a>0.02) l.a=clamp(l.a*(1-0.36*(E.max-E[i]))+0.26*E[i]*Math.min(1,l.a*3),0,1); }); G={ ...G, S:G.S.map((p,i)=>E[i]>0.02?{ ...p, y:p.y-p.s*0.1*E[i], s:p.s*(1+0.18*E[i]) }:p) }; }
  const many=I.length, sm=B.w<600||B.h<200, fs=o.fs;
  for (const [x,y,rx,ry,half] of G.arcs) { const q=Math.asin(Math.min(0.98,(half+B.w*0.03)/rx)); g.strokeStyle='#7f8ba6'; g.lineWidth=1; g.globalAlpha=0.13; g.beginPath(); g.ellipse(x,y+G.base*0.86,rx,ry,0,-Math.PI/2-q,-Math.PI/2+q); g.stroke(); }
  g.globalCompositeOperation='lighter'; let dens=0; for (let i=at(N,t-0.7),e=at(N,t);i<e;i++) dens++;
  const order=I.map((c,i)=>i).sort((a,b)=>G.S[b].r-G.S[a].r);
  for (const i of order) { const p=G.S[i], l=L[i], tone=I[i][2], m=f<0||f===i?1:0.16, a=l.a*m, R=p.s*(1.5+1.5*l.a); if (l.a<0.02) continue; // 바닥 조명과 악기 뒤의 빛
    glow(g,tone,p.x,p.y+p.s*0.95,R*1.35,R*0.42,a*0.95); glow(g,tone,p.x,p.y,R*1.12,R*1.12,a*0.42); const top=B.y-(o.beam||0), w=p.s*(0.5+0.4*l.a), b=g.createLinearGradient(0,top,0,p.y+p.s); b.addColorStop(0,rgba(tone,0)); b.addColorStop(1,rgba(tone,0.2*a)); g.globalAlpha=1; g.fillStyle=b; g.beginPath(); g.moveTo(p.x-w*0.22,top); g.lineTo(p.x+w*0.22,top); g.lineTo(p.x+w*1.5,p.y+p.s*0.95); g.lineTo(p.x-w*1.5,p.y+p.s*0.95); g.fill(); }
  for (let i=at(N,t-0.8),e=at(N,t);i<e;i++) { const n=N[i], p=G.S[n.i], q=(t-n.t)/0.8, m=f<0||f===n.i?1:0.05, lead=I[n.i][3]===0||(E&&E[n.i]>0.5); g.strokeStyle=lift(I[n.i][2],0.25); g.lineWidth=lead?1.5:1; g.globalAlpha=m*n.v*(lead?0.8:0.5)*Math.pow(1-q,1.6)/(1+dens*(lead?0.01:0.055)); const y=o.noteY(n); g.beginPath(); g.moveTo(o.nx,y); g.quadraticCurveTo(o.nx+(p.x-o.nx)*0.12,mix(y,p.y,0.62),p.x,p.y); g.stroke(); // 금색 줄에서 자리로 이어지는 빛줄기
    const r=p.s*(0.7+1.5*(1-Math.pow(1-q,2))); g.globalAlpha=m*n.v*0.42*Math.pow(1-q,1.8)/(1+dens*0.02); g.lineWidth=1; g.beginPath(); g.ellipse(p.x,p.y+p.s*0.95,r,r*0.28,0,0,TAU); g.stroke(); }
  g.globalCompositeOperation='source-over';
  for (const i of order) { const p=G.S[i], l=L[i], c=I[i], m=f<0||f===i?1:0.35; instrument(g,KIND[c[0]]||'snare',p.x,p.y,p.s,c[2],l.a*(f<0||f===i?1:0.2),t,{ m, n:l.n, k:l.n?l.n.k:0, bow:bowOf(D,i,t), idle:o.idle||0.2, px:sm?1:1.35 }); }
  if (o.names&&!G.mute) { const L=[]; G.mute=G0.mute=new Set(); order.slice().reverse().forEach((i)=>{ const p=G.S[i], w=I[i][1].length*fs*0.95, y=p.y+p.s; if (L.some((q)=>Math.abs(q.x-p.x)<(q.w+w)/2&&Math.abs(q.y-y)<fs*1.15)) G.mute.add(i); else L.push({ x:p.x, y, w }); }); } // 쉬는 동안 이름이 서로 겹치는 악기는 울릴 때만 이름을 보인다
  if (many>1) { g.textAlign='center'; g.textBaseline='alphabetic'; for (const i of order) { const p=G.S[i], a=L[i].a, on=f===i||(f<0&&a>0.03); if (!on&&(!o.names||G.mute.has(i))) continue; const q=f===i?1:on?clamp(a*5,0,1):0; g.globalAlpha=Math.max(q,f<0?o.names||0:(o.names||0)*0.6); g.fillStyle=q>0.3?lift(I[i][2],0.15):'#98a2b3'; g.font='600 '+(fs*(p.r===0?1.12:1+(E?0.1*E[i]:0))).toFixed(1)+'px '+FONT; g.lineWidth=3; g.strokeStyle='rgba(5,7,11,.75)'; g.strokeText(I[i][1],p.x,p.y+p.s+fs*1.25); g.fillText(I[i][1],p.x,p.y+p.s+fs*1.25); } }
  g.globalAlpha=1;
}

// ── 현악 독주: 악기를 바짝 들여다본다. 활이 지나는 줄이 떨리고, 짚은 자리에 빛이 맺힌다
const OPEN={ viola:[48,55,62,69], contrabass:[28,33,38,43], cello:[36,43,50,57], solo_cello:[36,43,50,57] }, SNAME={ contrabass:[tr('미', 'E'),tr('라', 'A'),tr('레', 'D'),tr('솔', 'G')], viola:[tr('도', 'C'),tr('솔', 'G'),tr('레', 'D'),tr('라', 'A')], cello:[tr('도', 'C'),tr('솔', 'G'),tr('레', 'D'),tr('라', 'A')], solo_cello:[tr('도', 'C'),tr('솔', 'G'),tr('레', 'D'),tr('라', 'A')] };
function strokes(N,code) { // 음들을 활 한 번에 긋는 묶음으로 나눈다. 활은 앞 활이 끝난 자리에서 이어 가고, 길게 그을수록 많이 움직인다
  const raw=code?atob(code):null, K=[]; let last=-9; N.forEach((n,i)=>{ let f=raw?(raw.charCodeAt(i>>2)>>((i&3)*2))&3:1, chord=n.t-last<0.012, k=K[K.length-1]; last=n.t; if (k&&!f&&(n.t-k.b>0.3||n.t-k.a>6)) f=1; if (!k||(f&&!chord)) K.push(k={ a:n.t, b:n.e, v:n.v, f }); k.b=Math.max(k.b,n.e); k.v=Math.max(k.v,n.v); n.bow=k; });
  let dir=-1, at=0.4; K.forEach((k,i)=>{ const p=K[i-1], rest=p?k.a-p.b:9; if (i<K.length-1) k.b=Math.min(k.b,K[i+1].a); dir=k.f===2?1:k.f===3?-1:rest>0.6?1:-dir; k.dir=dir; // 1 내림활, -1 올림활
    let L=clamp(0.1+0.36*(k.b-k.a)*(0.65+0.7*k.v),0.1,0.96); if (rest>0.35||(p&&p.dir===dir)) at=dir>0?-0.46:0.46; // 쉬었거나 같은 방향으로 다시 그으면 활을 들어 옮긴다
    const room=dir>0?0.5-at:at+0.5; if (room<L) { if (rest>0.12) at=dir>0?0.5-L:L-0.5; else L=Math.max(0.05,room); } k.p0=at; at=k.p1=at+dir*L; }); return K; }
function bowAt(K,t) { // 지금 활이 있는 자리(-0.5~0.5)
  let a=0,b=K.length; while (a<b) { const m=(a+b)>>1; if (K[m].a<=t) a=m+1; else b=m; } const k=K[a-1], n=K[a]; if (!k) return n?n.p0:0; if (t<k.b||!n) return mix(k.p0,k.p1,clamp((t-k.a)/Math.max(0.03,k.b-k.a),0,1)); const q=clamp((t-k.b)/Math.max(0.02,n.a-k.b),0,1); return mix(k.p1,n.p0,q*q*(3-2*q)); }
function fingering(D) { // 줄 고르기: 한 활 안에서는 줄을 덜 바꾸고, 손이 멀리 뛰지 않는 길을 고른다
  if (D.fing) return; D.fing=1; const id=D.I[0][0], open=OPEN[id]||[55,62,69,76], G=[]; for (const n of D.N) { const g=G[G.length-1]; if (g&&n.t-g.t<0.012) g.L.push(n); else G.push({ t:n.t, L:[n] }); }
  const cost=[], back=[]; G.forEach((g,i)=>{ const top=g.L.reduce((a,b)=>b.n>a.n?b:a), len=top.e-top.t, leg=i&&top.bow===G[i-1].L[0].bow; g.top=top; cost.push([0,1,2,3].map((s)=>{ const o=top.n-open[s]; return o<0||o>(s===3?34:22)||s<g.L.length-1?1e6:0.06*Math.max(0,o-5)+0.22*Math.max(0,o-9)+(o===0&&len>0.3?0.5:0); })); back.push([0,0,0,0]);
    if (i) { const p=cost[i-1], q=G[i-1].top; cost[i]=cost[i].map((c,s)=>{ let m=1e9; for (let r=0;r<4;r++) { const hop=Math.abs((top.n-open[s]||0)-(q.n-open[r]||0)), z=p[r]+Math.abs(r-s)*(leg?0.7:0.16)+(top.n===open[s]||q.n===open[r]?0:0.05*Math.max(0,hop-4)); if (z<m) { m=z; back[i][s]=r; } } return c+m; }); } });
  let s=cost.length?cost[cost.length-1].indexOf(Math.min(...cost[cost.length-1])):0; for (let i=G.length-1;i>=0;i--) { let q=s; G[i].L.slice().sort((a,b)=>b.n-a.n).forEach((n,k)=>{ while (q>0&&(n.n<open[q]||(k&&q===s))) q--; n.st=k?q:s; n.p=Math.max(0,n.n-open[n.st]); n.fx=1-Math.pow(2,-n.p/12); if (k) q--; if (q<0) q=0; }); s=back[i][s]; } }
function strings(g,D,B,t,o) {
  fingering(D); const {N,mx,I}=D, tall=B.h>B.w*0.8, A=tall?B.w/2:B.h*0.46, Lu=tall?B.h:Math.min(B.w*0.94,A*5.4), ux=B.x+Math.max(o.fs*1.9,(B.w-Lu*1.04)/2+(tall?0:12)), wood='#d08f52', sm=B.w<600||B.h<230, M=tall?(u,v)=>[B.x+B.w/2+v*A,B.y+B.h*u]:(u,v)=>[ux+Lu*u,B.y+B.h/2-v*A], BR=0.8, BOW=0.665, k0=sm?1:1.45;
  const line=(pts)=>{ g.beginPath(); pts.forEach((p,i)=>{ if (!i) g.moveTo(...M(...p)); else if (p.length===2) g.lineTo(...M(...p)); else g.bezierCurveTo(...M(p[0],p[1]),...M(p[2],p[3]),...M(p[4],p[5])); }); };
  const side=(z)=>[[0.2,0.25*z],[0.2,0.5*z,0.22,0.94*z,0.37,0.95*z],[0.47,0.95*z,0.53,0.9*z,0.575,0.8*z],[0.6,0.72*z,0.6,0.63*z,0.685,0.62*z],[0.77,0.63*z,0.78,0.74*z,0.8,0.84*z],[0.86,0.96*z,0.95,1.04*z,1.08,1.06*z]], NW=tall?1:1.4, SV=(s,u)=>mix([-0.2,-0.067,0.067,0.2][s]*NW,[-0.34,-0.113,0.113,0.34][s],clamp(u/BR,0,1.2));
  const act=[null,null,null,null]; let cur=null, sum=0; for (let i=at(N,t-mx-1.2);i<N.length&&N[i].t<=t;i++) { const n=N[i], rel=t-n.e, a=n.v*(rel>0?Math.exp(-rel*3.6):0.78+0.22*Math.exp(-(t-n.t)*3)); if (a>0.02) act[n.st]={n,a}; cur=n; sum=Math.max(sum,a); }
  g.globalCompositeOperation='lighter'; const [gx,gy]=M(0.6,0); glow(g,wood,gx,gy,tall?B.w*0.95:Lu*0.62,tall?B.h*0.6:B.h*0.85,0.17+0.24*sum); g.globalCompositeOperation='source-over';
  g.lineCap='round'; g.lineJoin='round'; for (const z of [-1,1]) { line(side(z)); g.strokeStyle='#c98f58'; g.globalAlpha=0.42+0.3*sum; g.lineWidth=1.5*k0; g.stroke(); g.globalAlpha=0.13; g.lineWidth=6*k0; g.stroke(); // 몸통
    line([[0.675,0.46*z],[0.655,0.5*z,0.665,0.55*z,0.69,0.53*z],[0.74,0.49*z,0.77,0.6*z,0.835,0.55*z],[0.865,0.52*z,0.875,0.58*z,0.855,0.62*z]]); g.globalAlpha=0.6+0.3*sum; g.strokeStyle='#e0ab74'; g.lineWidth=2.2*k0; g.stroke(); }
  g.beginPath(); [[0,-0.27*NW],[0.555,-0.41*Math.sqrt(NW)],[0.572,0],[0.555,0.41*Math.sqrt(NW)],[0,0.27*NW]].forEach((p,i)=>{ if (i) g.lineTo(...M(...p)); else g.moveTo(...M(...p)); }); g.closePath(); g.globalAlpha=0.9; g.fillStyle='#0b0a0d'; g.fill(); g.globalAlpha=0.36; g.strokeStyle='#a98359'; g.lineWidth=1*k0; g.stroke(); // 지판
  line([[BR,-0.47],[BR-0.018,-0.3,BR-0.018,0.3,BR,0.47]]); g.globalAlpha=0.75; g.strokeStyle='#e7c08c'; g.lineWidth=3*k0; g.stroke(); line([[0.93,-0.24],[0.93,0.24],[1.08,0.16],[1.08,-0.16],[0.93,-0.24]]); g.globalAlpha=0.4; g.lineWidth=1.2*k0; g.stroke();
  const tint=['#d59a6a','#dcae84','#e2c7a6','#f0e4d2'];
  for (let s=0;s<4;s++) { const v=act[s], th=[2.6,2.1,1.6,1.2][s]*k0, rest=(u0,u1)=>{ g.beginPath(); g.moveTo(...M(u0,SV(s,u0))); g.lineTo(...M(u1,SV(s,u1))); g.stroke(); }; g.strokeStyle=tint[s]; g.lineWidth=th; g.globalAlpha=v?0.8:0.55; if (!v) { rest(0,0.93); continue; }
    const u0=v.n.p?v.n.fx*BR:0; rest(0,u0); rest(BR,0.93); const amp=(0.018+0.052*v.a)*[1.15,1,0.88,0.76][s]*Math.sqrt(1-v.n.fx*0.55), wave=(c,lw,al)=>{ g.globalAlpha=al; g.lineWidth=lw; g.beginPath(); for (let j=0;j<=26;j++) { const q=j/26, u=mix(u0,BR,q), [x,y]=M(u,SV(s,u)+c*Math.sin(q*Math.PI)*(1+0.2*Math.sin(q*Math.PI*3+t*9))); if (j) g.lineTo(x,y); else g.moveTo(x,y); } g.stroke(); };
    g.globalCompositeOperation='lighter'; for (let j=0;j<7;j++) wave(amp*Math.cos(j*Math.PI/6),th*0.5,0.16+0.2*v.a); g.strokeStyle='#fff3dd'; wave(amp*Math.cos(t*(34+s*8)),th*0.75,0.4+0.5*v.a);
    const [fx,fy]=M(Math.max(0.012,u0),SV(s,u0)); glow(g,'#ffd9a0',fx,fy,34*k0*(0.6+0.6*v.a),34*k0*(0.6+0.6*v.a),0.9*v.a); g.globalAlpha=clamp(v.a*1.6,0,1); g.fillStyle='#fff6e6'; g.beginPath(); g.arc(fx,fy,3.6*k0,0,TAU); g.fill(); g.globalCompositeOperation='source-over'; }
  if (cur) { const n=cur, idle=clamp(1-(t-n.bow.b-0.5)/0.8,0.25,1), sv=SV(n.st,BOW), tilt=[-1,-0.35,0.35,1][n.st]*0.15*A/Lu, reach=tall?1.25:0.86, sh=-bowAt(D.bows,t)*(tall?1.2:0.44), a=M(BOW+tilt,sv*(tall?1:0.5)+sh-reach), b=M(BOW-tilt,sv*(tall?1:0.5)+sh+reach); g.lineCap='round'; // 활
    g.globalAlpha=0.9*idle; g.strokeStyle='#f3e6cd'; g.lineWidth=1.6*k0; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); const c=M(BOW-0.13*A/Lu,sv+sh); g.globalAlpha=0.75*idle; g.strokeStyle='#b9793f'; g.lineWidth=2.6*k0; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...c,...b); g.stroke();
    g.globalCompositeOperation='lighter'; const [hx,hy]=M(BOW,sv), v=act[n.st]?act[n.st].a:0; glow(g,'#ffe2b4',hx,hy,30*k0,30*k0,0.75*v); for (let j=0;j<9;j++) { const q=frac(t*0.8+j/9), r1=frac(j*0.618+n.k*0.37), r2=frac(j*0.387+n.k*0.71), r=(1.6+1.8*r1)*k0; glow(g,'#fff0d6',hx+(r1-0.5)*70*k0*q,hy+(r2-0.35)*60*k0*q,r,r,v*0.95*(1-q)); } } // 활에서 이는 송진 가루
  g.globalCompositeOperation='lighter'; for (let i=at(N,t-0.7),e=at(N,t);i<e;i++) { const n=N[i], q=(t-n.t)/0.7, [x,y]=M(Math.max(0.012,n.p?n.fx*BR:0),SV(n.st,n.p?n.fx*BR:0)), y0=o.noteY(n); g.strokeStyle='#ffdca8'; g.lineWidth=1.3; g.globalAlpha=n.v*0.75*Math.pow(1-q,1.7); g.beginPath(); g.moveTo(o.nx,y0); g.quadraticCurveTo(o.nx+(x-o.nx)*0.12,mix(y0,y,0.6),x,y); g.stroke(); }
  g.globalCompositeOperation='source-over'; g.textBaseline='middle'; const nm=SNAME[I[0][0]]||[tr('솔', 'G'),tr('레', 'D'),tr('라', 'A'),tr('미', 'E')]; g.fillStyle='#b9a78f'; g.font='500 '+(o.fs*0.95).toFixed(1)+'px '+FONT; if (tall||Math.abs(SV(1,0)-SV(0,0))*A>o.fs*0.95) for (let s=0;s<4;s++) { const [x,y]=M(0,SV(s,0)); g.globalAlpha=0.85; g.textAlign='center'; if (tall) g.fillText(nm[s],x,y-o.fs*0.95); else g.fillText(nm[s],x-o.fs*1.1,y); }
  for (let s=0;s<4;s++) { const v=act[s]; if (!v||v.a<0.22||v.n!==cur) continue; const [x,y]=M(Math.max(0.03,v.n.p?v.n.fx*BR:0.03),SV(s,0.1)); g.globalAlpha=clamp(v.a*1.7,0,1); g.fillStyle='#fff7e8'; g.font='600 '+(o.fs*1.4).toFixed(1)+'px '+FONT; if (tall) { g.textAlign='left'; g.fillText(SOL[v.n.n%12],M(0,0.46)[0],y); } else { g.textAlign='center'; g.fillText(SOL[v.n.n%12],x,M(0,0.56)[1]); } }
  g.globalAlpha=1;
}

// ── 카덴차: 다른 악기가 모두 멈추고 독주자만 남는 때를 미리 찾아 둔다
const ALONE=9, ease=(x)=>{ x=clamp(x,0,1); return x*x*(3-2*x); };
function spotlights(D,bow) {
  return D.I.map((c,i)=>i).filter((i)=>D.I[i][3]===0&&(KEYS.includes(D.I[i][0])||BOWED.includes(D.I[i][0]))).map((i)=>{
    const mine=D.N.filter((n)=>n.i===i), rest=D.N.filter((n)=>n.i!==i), last=D.N.reduce((m,n)=>Math.max(m,n.e),0), W=[]; let e=0;
    const close=(x,end)=>{ if (x-e<ALONE) return; const L=mine.slice(at(mine,e-0.05),at(mine,x)); let sound=0; L.forEach((n)=>{ sound+=Math.min(n.e,x)-n.t; }); if (L.length>=8&&sound>(x-e)*0.5) W.push([e,x,e<=0,end]); };
    rest.forEach((n)=>{ if (n.t>e) close(n.t,false); e=Math.max(e,n.e); }); if (rest.length) close(last,true);
    for (let k=W.length-1;k>0;k--) if (W[k][0]-W[k-1][1]<1.2) { W[k-1][1]=W[k][1]; W[k-1][3]=W[k][3]; W.splice(k,1); } // 오케스트라가 한 음만 스치면 그대로 둔다
    const keys=KEYS.includes(D.I[i][0]), S={ N:mine, mx:D.mx, I:[D.I[i]], view:keys?'keys':'strings' }; if (!keys) S.bows=strokes(mine,bow&&bow[0]===D.I[i][0]?bow[1]:null); return { i, W, D:S, bow:Boolean(bow)&&!keys }; });
}
function drumSpot(D) { // 드럼 세트만 남는 때(6초 이상). 관현악의 타악기 독주는 드럼 세트가 아니므로 그대로 둔다
  const ids=D.I.map((c)=>c[0]), K=['snare','bass_drum','cymbals','percussion_other','wood_block'], set=new Set(ids.map((c,i)=>i).filter((i)=>K.includes(ids[i]))); D.N.forEach((n)=>{ n.drum=set.has(n.i); }); if (!window.Drums||!window.Drums.isKit(ids,D.N)) return null;
  const mine=D.N.filter((n)=>n.drum), rest=D.N.filter((n)=>!n.drum), last=D.N.reduce((m,n)=>Math.max(m,n.e),0), W=[]; let e=0; const close=(x,end)=>{ if (x-e>=6&&at(mine,x)-at(mine,e-0.05)>=(x-e)*1.5) W.push([e,x,e<=0,end]); };
  rest.forEach((n)=>{ if (n.t>e) close(n.t,false); e=Math.max(e,n.e); }); if (rest.length) close(last,true); if (!W.length) return null;
  return { i:ids.indexOf('snare'), set, W, D:{ N:mine, mx:D.mx, I:D.I.filter((c,i)=>set.has(i)), view:'kit', kit:window.Drums.plan(mine) }, bow:false };
}
function spotAt(D,t,f) { // 지금 독주자에게 얼마나 다가가 있나(0~1). 시각만으로 정해져서 어디로 옮겨 가도 맞는다
  if (D.spots) for (const s of D.spots) for (const [a,b,first,end] of s.W) if (t>=a&&t<b&&(f<0||f===s.i||(s.set&&s.set.has(f)))) return { s, k:Math.min(first?1:ease((t-a-0.2)/1.8),end?1:ease((b-0.1-t)/1.4)) };
  return null;
}
let sheet=null; // 겹쳐 바뀌는 동안만 쓰는 도화지
function closeUp(g,D,B,t,o,k,W,H) { // 독주 악기 그림을 k만큼 진하게
  const paint=(c)=>D.view==='kit'?window.Drums.paint(c,D,B,t,o,glow):(D.view==='keys'?piano:strings)(c,D,B,t,o); if (k>=1) { paint(g); return; } if (k<=0) return;
  const m=g.getTransform().a||1; sheet=sheet||document.createElement('canvas'); if (sheet.width!==Math.round(W*m)||sheet.height!==Math.round(H*m)) { sheet.width=Math.round(W*m); sheet.height=Math.round(H*m); }
  const c=sheet.getContext('2d'); c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,sheet.width,sheet.height); c.setTransform(m,0,0,m,0,0); c.save(); paint(c); c.restore();
  const z=mix(0.93,1,k), x=B.x+B.w/2, y=B.y+B.h; g.globalAlpha=k; g.drawImage(sheet,x-x*z,y-y*z,W*z,H*z); g.globalAlpha=1;
}
function show(g,D,t,f,o,G,z,B,own,W,H,veil) { // 무대와 독주 악기 사이를 오간다. 조명이 먼저 꺼지고, 그다음 독주 악기가 떠오른다
  const k=z?z.k:0; if (k<1) { const p=k>0?(z.s.set?[...z.s.set].reduce((m,i,_,L)=>({ x:m.x+G.S[i].x/L.length, y:m.y+G.S[i].y/L.length }),{ x:0,y:0 }):G.S[z.s.i]):null; g.save(); if (p) { const q=1+0.45*k; g.translate(p.x,p.y); g.scale(q,q); g.translate(-p.x,-p.y); } stage(g,D,B,t,f,o,G); g.restore(); if (p) { g.globalAlpha=ease(k/0.7); g.fillStyle=veil; g.fillRect(0,0,W,H); g.globalAlpha=1; } }
  if (k>0) closeUp(g,z.s.D,own,t,o,ease((k-0.26)/0.68),W,H);
}

// ── 피아노 독주: 건반만 조용히. 누른 건반이 은은하게 밝아지고, 그 위로 옅은 빛이 잠깐 머물다 사라진다
const WHITE=[1,0,1,0,1,1,0,1,0,1,0,1], KEYX=[]; { let w=0; for (let n=21;n<=108;n++) { if (WHITE[n%12]) { KEYX[n]=w+0.5; w++; } else KEYX[n]=w; } }
const LINE=0.72; // 피아노 독주에서 악보와 건반을 잇는 줄의 진하기
function piano(g,D,B,t,o) {
  const {N,mx}=D, sm=B.w<600||B.h<230, side=sm?0:B.w*0.05, bw=B.w-side*2, kw=bw/52, kh=o.kh||clamp(kw*5.6,sm?44:60,B.h*0.42), ky=B.y+B.h-kh, X=(n)=>B.x+side+KEYX[n]*kw, lit=new Map();
  for (let i=at(N,t-Math.max(mx,3)-0.4);i<N.length&&N[i].t<=t;i++) { const n=N[i], age=t-n.t, rel=t-n.e, a=n.v*(1-Math.exp(-age*16))*Math.exp(-age*0.55)*(rel>0?Math.exp(-rel*2):1); if (a>0.012&&!(lit.get(n.n)>a)) lit.set(n.n,a); }
  const soft=1/Math.sqrt(Math.max(1,lit.size/4)); // 음이 많을수록 하나하나는 옅게
  g.globalCompositeOperation='lighter'; lit.forEach((a,n)=>{ const h=Math.min(B.h*0.62,sm?120:190)*(0.55+0.5*a); glow(g,'#e6c79a',X(n),ky,(sm?20:38),h,a*0.62*soft); }); g.globalCompositeOperation='source-over';
  g.lineCap='round'; g.lineWidth=sm?1:1.3; for (let i=at(N,t-Math.max(mx,3)-0.4);i<N.length&&N[i].t<=t;i++) { // 악보와 건반을 잇는 옅은 줄. 음이 사그라들면 함께 사라진다
    const n=N[i], age=t-n.t, rel=t-n.e, a=n.v*(1-Math.exp(-age*14))*Math.exp(-age*1.1)*(rel>0?Math.exp(-rel*3):1)*soft; if (a<0.01) continue; const x=X(n.n), y0=o.noteY(n), l=g.createLinearGradient(0,y0,0,ky); l.addColorStop(0,'rgba(255,224,176,.55)'); l.addColorStop(0.55,'rgba(255,224,176,.75)'); l.addColorStop(1,'rgba(255,224,176,1)'); g.globalAlpha=(o.line||LINE)*Math.pow(a,0.75); g.strokeStyle=l; g.beginPath(); g.moveTo(o.nx,y0); g.quadraticCurveTo(o.nx+(x-o.nx)*0.16,y0+(ky-y0)*0.66,x,ky); g.stroke(); }
  const ivory=g.createLinearGradient(0,ky,0,ky+kh); ivory.addColorStop(0,'#2b2f38'); ivory.addColorStop(0.6,'#4a4f5a'); ivory.addColorStop(1,'#646974'); g.globalAlpha=1; g.fillStyle='#07090e'; g.fillRect(B.x+side,ky-1,bw,kh+1);
  const key=(n,x,y,w,h,r,base,on)=>{ g.beginPath(); g.roundRect(x,y,w,h,[0,0,r,r]); g.globalAlpha=1; g.fillStyle=base; g.fill(); const a=lit.get(n); if (a) { g.globalAlpha=clamp(Math.sqrt(a)*1.05*(0.65+0.35*soft),0,0.78); g.fillStyle=on; g.fill(); } };
  for (let n=21;n<=108;n++) if (WHITE[n%12]) key(n,X(n)-kw/2+0.5,ky,kw-1,kh-2,Math.min(4,kw*0.2),ivory,'#ecd2a6');
  for (let n=21;n<=108;n++) if (!WHITE[n%12]) key(n,X(n)-kw*0.3,ky,kw*0.6,kh*0.6,Math.min(3,kw*0.12),'#0f1218','#c79d63');
  g.globalAlpha=1;
}

// ── 이중주: 활로 켜는 악기 하나와 건반 하나뿐인 곡(백조 등)은 둘 다 독주처럼 가까이 보여 준다. 위에 줄과 활, 아래에 건반 (2026-12-23)
function duoOf(D,bow) {
  if (D.I.length!==2) return null; const k=D.I.findIndex((c)=>KEYS.includes(c[0])), s=D.I.findIndex((c)=>BOWED.includes(c[0])); if (k<0||s<0) return null;
  const part=(i,view)=>({ N:D.N.filter((n)=>n.i===i), mx:D.mx, I:[D.I[i]], view }), S=part(s,'strings'), K=part(k,'keys'); if (!S.N.length||!K.N.length) return null; S.bows=strokes(S.N,bow&&bow[0]===D.I[s][0]?bow[1]:null); return { s, k, S, K };
}
const keyH=(w,h)=>clamp((w<600?w:w*0.9)/52*5.6,w<600?58:64,h*0.3); // 건반의 높이
function duoSplit(A) { // 자리 하나를 위아래로 나눈다. 세로로 긴 화면에서는 악기를 세우고, 악기의 아랫부분은 건반 뒤로 들어간다
  if (A.h<230&&A.w>A.h*2.6) { const l=A.x+A.w*0.035, m=A.w*0.55, kw=A.w*0.36, kh=clamp(kw/52*8,46,A.h*0.45); return { kh, apart:1, k:{ x:A.x+A.w-kw-A.w*0.045, y:A.y, w:kw, h:A.h*0.93 }, s:{ x:l, y:A.y, w:m, h:A.h } }; } // 가로로 눕힌 폰은 높이가 모자라 나란히 놓는다
  const kh=keyH(A.w,A.h), top=A.h-kh, tall=top>A.w*0.64; return { kh, k:{ x:A.x, y:A.y, w:A.w, h:A.h }, s:{ x:A.x, y:A.y, w:A.w, h:tall?Math.max(top+kh*0.55,A.w*0.82):top+kh*(A.h<260?0.12:0.34) } };
}
function duo(g,D,B,t,o,after) {
  const ky=B.k.y+B.k.h-B.kh; g.save(); if (!B.apart) { g.beginPath(); g.rect(-9,-9,9999,ky+10); g.clip(); } strings(g,D.duo.S,B.s,t,o); g.restore(); g.globalCompositeOperation='source-over'; g.globalAlpha=1; if (after) after(); // 건반 뒤로 들어간 부분은 자른다
  piano(g,D.duo.K,B.k,t,{ ...o, kh:B.kh, line:0.42 });
  const S=[]; const sh=B.apart?B.s.h:ky-B.s.y-8; S[D.duo.s]={ x:B.s.x+B.s.w/2, y:B.s.y+sh/2, w:B.s.w*0.96, h:sh }; S[D.duo.k]={ x:B.k.x+B.k.w/2, y:B.k.y+B.k.h-B.kh/2, w:B.k.w, h:B.kh }; return S; // 누를 수 있는 자리
}

const HIT=(id)=>id==='solo_piano'||id==='harp'||id==='harpsichord'||id==='celesta'||id==='muted_guitar'?2:['timpani','bass_drum','snare','cymbals','triangle','glockenspiel','xylophone','marimba','vibraphone','tambourine','tamtam','percussion_other','castanets','wood_block','drum_kit'].includes(id)?1:0;
const KEYS=['solo_piano','harpsichord','celesta','organ'], BOWED=['solo_violin','violin1','violin2','viola','cello','solo_cello','contrabass'];
function prep(notes,list,file) { // 앱의 음표를 이 파일이 쓰는 모양으로 바꾼다
  const ix=new Map(list.map((c,i)=>[c.id,i])), cnt={}; let mx=0; const N=notes.map((n)=>{ const i=ix.get(n.inst), d=n.end-n.start; if (d>mx) mx=d; return { t:n.start, e:n.end, i, n:n.note, v:n.vel, hit:HIT(n.inst), k:cnt[i]=(cnt[i]||0)+1 }; });
  const one=list.length===1?list[0].id:'', bow=(window.BOWING||{})[file], D={ N, mx:Math.min(30,mx), I:list.map((c)=>[c.id,c.short,c.tone,c.row]), view:KEYS.includes(one)?'keys':BOWED.includes(one)?'strings':'stage' };
  if (D.view==='strings') D.bows=strokes(N,bow&&bow[0]===one?bow[1]:null); if (D.view==='stage') { D.duo=duoOf(D,bow); if (D.duo) D.view='duo'; } if (D.view==='stage') { D.spots=spotlights(D,bow); const d=drumSpot(D); if (d) D.spots.push(d); } return D;
}
const solo=(D,f)=>(D.duo&&f>=0?(f===D.duo.s?D.duo.S:D.duo.K):D); // 이중주에서 악기 하나를 고르면 그 악기의 독주 화면
function flowAt(D,t,W,H,up,f) { D=solo(D,f); const A=boxes(D,W,H,up).flow, z=spotAt(D,t,f); if (!z||z.k<=0||z.s.D.view!=='keys') return A; const Z=boxes(z.s.D,W,H,up).flow; return { x:A.x, y:mix(A.y,Z.y,z.k), w:A.w, h:mix(A.h,Z.h,z.k) }; }
function boxes(D,W,H,up) { // 화면 크기에 맞춰 음표 자리와 무대 자리를 나눈다. up = 아래 단추가 차지한 높이
  const tall=W<H, low=!tall&&H<500, keys=D.view==='keys', fs=low?11.5:W<600?12:tall?15:H<800?14.5:16.5, side=low?44:0, foot=(low?18:tall?44:40)+up;
  const nY=H*((low?0.275:0.235)+(keys&&!low?0.02:0)), h0=(low?0.285:tall?(W<600?0.255:0.23):0.255)*H-up*0.18, nH=h0*(keys?(tall?1.32:1.2):D.view==='duo'?0.86:1), sY=nY+nH+H*(low?0.03:0.028), sT=sY+(low?2:tall?26:6);
  const own=keys?{ x:0, y:nY+nH+10, w:W, h:H-nY-nH-10-up-(low?14:tall?H*0.085:H*0.07) }:D.view==='kit'?{ x:0, y:sY, w:W, h:H-sY-(tall?H*0.045:low?4:18)-up }:D.view==='strings'?{ x:0, y:sT, w:W, h:H-sT-(tall?0:low?6:14)-up }:D.view==='duo'?{ x:0, y:sT, w:W, h:H-sT-(low?8:tall?H*0.045:H*0.04)-up }:{ x:side, y:sY, w:W-side*2, h:H-foot-sY, wide:tall?9:low?4.6:3.6 };
  return { fs, low, tall, flow:{ x:0, y:nY, w:W, h:nH }, own };
}
// 화면 전체의 바탕과 아래쪽 그림을 그린다. lift = 단추가 올라온 정도(0~1), noteY(음높이) = 그 음표의 화면 높이. 무대면 악기 자리를 돌려준다
function draw(g,D,t,W,H,f,lift,bar,noteY) {
  D=solo(D,f);
  const b=boxes(D,W,H,lift*bar), bg=g.createLinearGradient(0,0,0,H); bg.addColorStop(0,'#05070b'); bg.addColorStop(0.55,'#070a11'); bg.addColorStop(1,'#04060a'); g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.fillStyle=bg; g.fillRect(0,0,W,H);
  const o={ nx:b.flow.x+b.flow.w*0.25, noteY:(n)=>noteY(n.n), fs:b.fs, beam:b.flow.h*0.1, laneY:(q)=>{ const p=8*clamp(b.flow.h/100,0.72,1.35); return b.flow.y+b.flow.h-p-q*(b.flow.h-p*2); } }; if (D.view==='keys') { piano(g,D,b.own,t,o); return null; } if (D.view==='strings') { strings(g,D,b.own,t,o); return null; } if (D.view==='duo') return duo(g,D,duoSplit(b.own),t,o);
  let G=seats(D.I,boxes(D,W,H,0).own,b.fs); if (lift>0) { const A=G, Z=seats(D.I,boxes(D,W,H,bar).own,b.fs), m=(p,q)=>({ ...p, x:mix(p.x,q.x,lift), y:mix(p.y,q.y,lift), s:mix(p.s,q.s,lift) }); G={ S:A.S.map((p,i)=>m(p,Z.S[i])), arcs:A.arcs.map((a,i)=>a.map((v,j)=>mix(v,Z.arcs[i][j],lift))), base:mix(A.base,Z.base,lift) }; }
  const z=spotAt(D,t,f), own=z?boxes(z.s.D,W,H,lift*bar).own:null; if (z) o.nx=b.flow.x+b.flow.w*0.25; show(g,D,t,f,o,G,z,b.own,own,W,H,bg); G.S.spot=z?z.k:0; G.S.kit=z&&z.s.set?z.k:0; return G.S;
}
// 일반 화면의 작은 무대. 위쪽 악보의 금색 줄에서 빛이 내려온다. 쉬는 악기도 이름은 옅게 남긴다. px·up = 도화지가 자리보다 넓은 만큼
function mini(g,D,t,W,H,f,nx,px,up) {
  D=solo(D,f);
  const w=W-px*2, fs=clamp(w/33,11,15), o={ nx, noteY:()=>-4, laneY:()=>-4, fs, beam:0, names:0.66, idle:0.3, soft:0.68, kh:clamp(w*0.17,50,104) };
  const own=(v)=>v==='kit'?{ x:px*0.4, y:up*0.6, w:W-px*0.8, h:H-up*0.6-8 }:v==='keys'?{ x:px, y:up, w, h:H-up-fs*0.9 }:{ x:px*0.5, y:up*0.6, w:W-px, h:H-up*0.6-4 }, soft=()=>{ g.globalCompositeOperation='destination-out'; g.globalAlpha=1; { const a=W-px-14, b=W, q=g.createLinearGradient(a,0,b,0); q.addColorStop(0,'rgba(0,0,0,0)'); q.addColorStop(1,'rgba(0,0,0,1)'); g.fillStyle=q; g.fillRect(a,0,b-a,H); } g.globalCompositeOperation='source-over'; }; // 오른쪽 끝에서 몸통이 뚝 잘려 보이지 않게
  if (D.view==='duo') { const B=duoSplit({ x:px, y:up*0.6, w, h:H-up*0.6-fs*0.7 }); B.s={ ...B.s, x:px*0.5, w:W-px }; return duo(g,D,B,t,o,soft); }
  if (D.view!=='stage') { (D.view==='keys'?piano:strings)(g,D,own(D.view),t,o); if (D.view==='strings') soft(); return null; }
  const B={ x:px, y:up, w, h:H-up-fs*1.3, wide:3.3 }, G=seats(D.I,B,fs), z=spotAt(D,t,f); show(g,D,t,f,o,G,z,B,z?own(z.s.D.view):null,W,H,'#0f1117'); if (z&&z.k>0.4&&z.s.D.view==='strings') soft(); { const q=g.createLinearGradient(0,H-16,0,H); q.addColorStop(0,'rgba(0,0,0,0)'); q.addColorStop(1,'rgba(0,0,0,1)'); g.globalCompositeOperation='destination-out'; g.fillStyle=q; g.fillRect(0,H-16,W,16); g.globalCompositeOperation='source-over'; } G.S.spot=z?z.k:0; G.S.kit=z&&z.s.set?z.k:0; return G.S; // 바닥 빛이 카드 위에서 뚝 끊기지 않게
}
return { prep, boxes, flowAt, draw, mini, glow, leadOf, one };
})();
