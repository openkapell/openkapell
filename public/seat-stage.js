// 자리 고르기의 3D 무대: 브라우저의 WebGPU 로 그린다(2026-12-25 마루). 바깥 라이브러리 없음. 고를 때만 불러온다(seats.js)
// 좌표(미터): x 오른쪽, y 위, z 지휘자에서 무대 뒤로. 소리를 만든 자리 표(seats/<곡>.json 의 players)를 그대로 쓴다.
const DROPS = 12288, KING = 64000;
// 자료에 apps(줄마다 앱의 악기 이름)가 있으면 그것을, 없으면 산속 마왕의 줄 이름을 쓴다. same: 한 사람이 바꿔 잡는 줄이면 그 사람의 줄 번호, 아니면 -1. world: 배경과 흐름(없으면 동굴과 마왕)
const APPS = { 'Vln. I': 'violin1', 'Vln. II': 'violin2', 'Vla.': 'viola', 'Vc.': 'cello', 'Cb.': 'contrabass', 'Picc.': 'piccolo', 'Fl. 1': 'flute', 'Fl. 2': 'flute', 'Ob.': 'oboe', 'Cl.': 'clarinet', 'Bsn. 1': 'bassoon', 'Bsn. 2': 'bassoon', 'Hn. 1-2': 'horn', 'Hn. 3-4': 'horn', 'Tpt.': 'trumpet', 'Tbn. 1-2': 'trombone', 'Tbn. 3': 'trombone', 'Tba.': 'tuba', 'Timp.': 'timpani', 'Cym.': 'cymbals', 'B.D.': 'bass_drum' };
export const appOf = (S, i) => (S.apps && S.apps[i]) || APPS[S.parts[i]] || S.parts[i];
const tab = (L, b) => { if (b <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (b < L[i][0]) return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * (b - L[i - 1][0]) / (L[i][0] - L[i - 1][0]); return L[L.length - 1][1]; };
export const sceneAt = (W, bar, hit) => [tab(W.form, bar), tab(W.fall, bar), hit, tab(W.open, bar)];
export function fold(S, lv, out) { out.set(lv); if (S.same) S.same.forEach((k, i) => { if (k >= 0) { out[k] = Math.max(out[k], lv[i]); out[i] = 0; } }); return out; } // 바꿔 잡는 악기의 밝기를 그 사람에게
const HUE = { violin1: [1, .74, .42], violin2: [1, .66, .4], viola: [.96, .56, .42], cello: [.92, .48, .36], contrabass: [.8, .42, .36], saxophone: [1, .62, .28], harp: [.98, .86, .6], celesta: [.8, .92, 1], snare: [1, .95, .86] };
export const hue = (p) => { const a = APPS[p] || p; return HUE[a] || (/picc|flute|oboe|english|clarinet|bassoon/.test(a) ? [.55, .82, .95] : /horn|trumpet|trombone|tuba/.test(a) ? [1, .82, .36] : [.82, .8, 1]); };

const HEAD = /* wgsl */`
struct G { vp: mat4x4f, eye: vec4f, right: vec4f, up: vec4f, t: vec4f, king: vec4f, lv: array<vec4f, $LV>, pc: array<vec4f, $NP>, col: array<vec4f, $NP>, wn: vec4f, way: array<vec4f, 16> };
@group(0) @binding(0) var<uniform> g: G;
fn lvl(i: u32) -> f32 { return g.lv[i / 4u][i % 4u]; }
fn hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn noise(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2f(1, 0)), u.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), u.x), u.y); }
fn fog(c: vec3f, w: vec3f) -> vec3f { let d = distance(w, g.eye.xyz); return mix(c, vec3f(.0045, .0055, .009), 1. - exp(-pow(d / 34., 2.))); }
// 빛의 길: way 는 [x, z, 처음부터의 거리], wn 은 [점의 수, 온 길이, 세기]. 가는 쪽으로 흐르고 끝에 둥근 자리가 있다
fn trail(p: vec2f) -> vec3f {
  let n = i32(g.wn.x); if (n < 2 || g.wn.z < .01) { return vec3f(0.); } var best = 99.; var s = 0.;
  for (var k = 0; k < n - 1; k++) { let a = g.way[k].xyz; let b = g.way[k + 1].xyz; let ab = b.xy - a.xy; let u = clamp(dot(p - a.xy, ab) / max(dot(ab, ab), .0001), 0., 1.); let d = distance(p, a.xy + ab * u); if (d < best) { best = d; s = mix(a.z, b.z, u); } }
  let end = g.way[n - 1].xy; let q = distance(p, end); let pulse = pow(.5 + .5 * sin(s * 3.4 - g.t.x * 6.5), 4.); let start = smoothstep(.5, 1.6, s); let body = start * smoothstep(.55, .75, q);
  var l = (exp(-pow(best / .055, 2.)) * (.35 + 1.5 * pulse) + exp(-pow(best / .34, 2.)) * (.05 + .13 * pulse)) * body;
  let ring = .62 + .05 * sin(g.t.x * 3.); l += exp(-pow((q - ring) / .045, 2.)) * 1.3 + exp(-pow(q / .55, 2.)) * .16 * (1.2 + sin(g.t.x * 3.)); return vec3f(1., .70, .32) * l * g.wn.z; }`;

const SOLID = HEAD + /* wgsl */`
struct I { @location(2) p: vec4f, @location(3) s: vec4f, @location(4) r: vec4f, @location(5) c: vec4f };
struct V { @builtin(position) o: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) c: vec3f, @location(3) @interpolate(flat) m: vec4f };
fn rot(v: vec3f, yaw: f32, pit: f32) -> vec3f { let a = vec3f(v.x, v.y * cos(pit) - v.z * sin(pit), v.y * sin(pit) + v.z * cos(pit)); return vec3f(a.x * cos(yaw) + a.z * sin(yaw), a.y, -a.x * sin(yaw) + a.z * cos(yaw)); }
fn place(v: vec3f, n: vec3f, i: I, flip: f32) -> V {
  var o: V; let part = i32(i.p.w); var c = i.p.xyz; let l = select(0., lvl(u32(max(part, 0))), part >= 0);
  if (i.r.z == 1.) { c += rot(vec3f(0, 0, 1), i.r.x, i.r.y) * sin(g.t.x * (7. + 5. * hash(i.p.xz)) + i.p.x * 9.) * .15 * smoothstep(.04, .5, l); } // 활
  if (i.r.z == 2.) { c.y += .012 * sin(g.t.y * 6.2832 + i.p.x) * (1. + l); } // 몸이 박을 탄다
  if (i.r.z == 3.) { c.y += .3 * (1. - abs(cos(g.t.y * 3.1416))) * step(.02, g.t.z); } // 지휘봉
  var w = c + rot(v * i.s.xyz, i.r.x, i.r.y); w.y *= flip; o.w = w; o.o = g.vp * vec4f(w, 1.);
  var nn = normalize(rot(n / max(i.s.xyz, vec3f(.001)), i.r.x, i.r.y)); nn.y *= flip; o.n = nn; o.c = i.c.rgb; o.m = vec4f(i.c.w, l, f32(part), i.s.w); return o;
}
@vertex fn vs(@location(0) v: vec3f, @location(1) n: vec3f, i: I) -> V { return place(v, n, i, 1.); }
@vertex fn vm(@location(0) v: vec3f, @location(1) n: vec3f, i: I) -> V { return place(v, n, i, -1.); }
fn shade(i: V) -> vec3f {
  let n = normalize(i.n); let e = normalize(g.eye.xyz - i.w); let l = i.m.y; let up = abs(i.w.y);
  // 위에서 내려오는 무대 조명: 울리는 악기일수록 밝다
  let key = normalize(vec3f(-.25, 1., -.55)); let kd = max(dot(n, key), 0.) * .8 + .2 * max(n.y, 0.);
  var tint = vec3f(1., .86, .68); if (i.m.z >= 0.) { tint = mix(tint, g.col[u32(i.m.z)].rgb, .35); }
  var c = i.c * tint * kd * (.20 + 2.0 * l * l + .6 * l);
  let back = normalize(vec3f(.2, .55, 1.)); let rim = pow(clamp(1. - dot(n, e), 0., 1.), 4.6) * max(dot(n, back) + .35, 0.);
  let flatk = select(1., .10, i.m.w < 0.); c += rim * (vec3f(.24, .34, .52) * (.14 + .55 * g.king.x) + tint * l * .5) * .55 * flatk;
  let h = normalize(key + e); let sp = pow(max(dot(n, h), 0.), 60.) * max(i.m.w, 0.); c += tint * sp * (.12 + 2.4 * l);
  c += i.c * i.m.x * (1. + .6 * l); // 스스로 빛나는 것(보면대 등)
  if (n.y > .9 && i.m.z < 0. && i.w.y > .05 && i.w.y < 1.2 && i.m.w < 0.) { c += trail(i.w.xz) * .9; }
  if (abs(i.w.x) > 11.) { let q = up - 2.4; c += vec3f(1., .56, .24) * exp(-q * q * .35) * .035 * (.5 + noise(vec2f(i.w.z * 3., up * 2.))) ; c += vec3f(.10, .14, .22) * .10 * rim; }
  return c;
}
@fragment fn fs(i: V) -> @location(0) vec4f { return vec4f(fog(shade(i), i.w), 1.); }
// 지나갈 때: 눈앞의 몸과 악기는 빛 알갱이로 흩어져 안쪽이 보이지 않는다
@fragment fn fg(i: V) -> @location(0) vec4f { let k = smoothstep(.18, .85, distance(i.w, g.eye.xyz)); if (k < 1. && fract(52.9829 * fract(dot(floor(i.o.xy / 2.), vec2f(.06711, .00584)))) > k) { discard; } return vec4f(fog(shade(i), i.w) + vec3f(1., .72, .36) * .22 * k * (1. - k), 1.); }
@fragment fn fm(i: V) -> @location(0) vec4f { if (i.w.y > 0.) { discard; } let f = exp(i.w.y * .75); return vec4f(fog(shade(i), i.w) * f * .55, 1.); }`;

const FLOOR = HEAD + /* wgsl */`
struct V { @builtin(position) o: vec4f, @location(0) w: vec3f };
@vertex fn vs(@builtin(vertex_index) k: u32) -> V { var q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1)); var o: V; o.w = vec3f(q[k].x * 60., 0., q[k].y * 60. + 10.); o.o = g.vp * vec4f(o.w, 1.); return o; }
@fragment fn fs(i: V) -> @location(0) vec4f {
  let p = i.w.xz; let r = length((p - vec2f(0., 4.6)) / vec2f(11.6, 9.4)); let on = 1. - smoothstep(.985, 1., r);
  let b = p.y * 7.; let id = floor(b); let ln = smoothstep(0., .06, fract(b)) * smoothstep(1., .94, fract(b)); let far = clamp(distance(i.w, g.eye.xyz) / 12., 0., 1.);
  let gr = noise(vec2f(p.x * 2.2 + hash(vec2f(id, 1.)) * 40., b * 3.)) * .5 + noise(vec2f(p.x * 9. + id * 7., b * 9.)) * .25 * (1. - far);
  var wood = mix(vec3f(.17, .085, .04), vec3f(.30, .165, .08), gr + .25 * hash(vec2f(id, 3.))) * mix(ln, .93, far);
  var li = vec3f(.045, .042, .05);
  for (var k = 0u; k < $NPu; k++) { let c = g.pc[k]; let d = (p - c.xy) / max(c.z, 1.); if ($NP > 24 && dot(d, d) > 6.) { continue; } let l = lvl(k); li += mix(vec3f(1., .85, .66), g.col[k].rgb, .45) * (.03 + 1.05 * l * l + .2 * l) * exp(-dot(d, d) * 1.5) * c.w; }
  let e = normalize(g.eye.xyz - i.w); let fr = pow(clamp(1. - e.y, 0., 1.), 4.);
  var c = wood * li * 1.6; c += vec3f(.3, .42, .62) * g.king.x * fr * .03;
  let rock = vec3f(.012, .013, .018) * (.6 + .8 * noise(p * 1.7)) ; c = mix(rock, c, on);
  let edge = smoothstep(.975, .99, r) * on; c += vec3f(.5, .32, .14) * edge * .10 + trail(p);
  let a = mix(.98, mix(.86, .34, fr), on); return vec4f(fog(c, i.w), a);
}`;

const BEAM = HEAD + /* wgsl */`
struct V { @builtin(position) o: vec4f, @location(0) u: vec2f, @location(1) c: vec3f, @location(2) w: vec3f };
@vertex fn vs(@builtin(vertex_index) k: u32, @builtin(instance_index) n: u32) -> V { // 조명 기둥: 보는 쪽으로 선 부채꼴
  var q = array<vec2f, 6>(vec2f(-1, 0), vec2f(1, 0), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, 0), vec2f(1, 1)); let v = q[k]; let c = g.pc[n]; let top = vec3f(c.x * .55, 13., c.y - 3.5); let bot = vec3f(c.x, 0., c.y); let ax = mix(bot, top, v.y);
  let side = normalize(cross(top - bot, g.eye.xyz - bot)); let w = ax + side * v.x * mix(c.z * 1.05, .16, v.y); var o: V; o.w = w; o.u = v; let l = lvl(n); o.c = mix(vec3f(1., .88, .7), g.col[n].rgb, .4) * (l * l * .06 + l * .009); o.o = g.vp * vec4f(w, 1.); return o; }
@fragment fn fs(i: V) -> @location(0) vec4f { let x = 1. - abs(i.u.x); let near = smoothstep(1.2, 5., distance(i.w, g.eye.xyz)); return vec4f(i.c * pow(max(x, 0.), 1.8) * (.25 + .75 * i.u.y) * smoothstep(0., .22, i.u.y) * near, 0.); }`;

const SIM = HEAD + /* wgsl */`
struct D { p: vec4f, v: vec4f, c: vec4f }; struct K { p: vec4f, v: vec4f }; struct T { p: vec4f, q: vec4f };
@group(1) @binding(0) var<storage, read_write> d: array<D>; @group(1) @binding(1) var<storage, read_write> k: array<K>; @group(1) @binding(2) var<storage, read> t: array<T>;
@compute @workgroup_size(64) fn drops(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&d)) { return; } var a = d[id.x]; if (a.p.w <= 0.) { return; } let dt = g.t.w;
  a.v.y -= 7.4 * dt; a.p = vec4f(a.p.xyz + a.v.xyz * dt, a.p.w - dt);
  if (a.p.y < .02 && a.v.y < 0.) { a.p.y = .02; let s = hash(vec2f(f32(id.x), g.t.x)) * 6.2832; let hit = -a.v.y; a.v = vec4f(a.v.x * .4 + cos(s) * hit * .13, hit * (.30 + .12 * sin(s * 3.)), a.v.z * .4 + sin(s) * hit * .13, a.v.w + 1.); a.p.w = min(a.p.w, 1.0); if (hit < .9) { a.p.w = min(a.p.w, .3); a.v = vec4f(0., 0., 0., a.v.w); } }
  d[id.x] = a; }
fn curl(p: vec3f) -> vec3f { let q = p * .55; return vec3f(sin(q.y * 1.7 + g.t.x * .5) + cos(q.z * 1.3), sin(q.z * 1.9 - g.t.x * .4) + cos(q.x * 1.1), sin(q.x * 1.5 + g.t.x * .3) + cos(q.y * 1.2)); }
@compute @workgroup_size(64) fn king(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&k)) { return; } var a = k[id.x]; let m = t[id.x]; let dt = min(g.t.w, .033); let form = g.king.x; let sd = m.q.w;
  let S = g.king.y; let hitp = g.king.z; var q = m.p.xyz; let arm = m.q.x; q.y += arm * (.15 - .17 * hitp); q.z -= arm * (.06 * hitp); q.x *= 1. + .03 * hitp;
  var goal = vec3f(q.x * S, q.y * S + .1 * S * sin(g.t.y * 1.5708) * .06, 21. - g.king.w + q.z * S);
  let on = smoothstep(m.p.w, m.p.w + .10, form);
  let idle = vec3f((fract(sd * 71.7) - .5) * 44., .3 + 10. * fract(sd * 13.3) * fract(sd * 5.1), 15.5 + 11. * fract(sd * 37.1));
  goal = mix(idle, goal, on); let f = (goal - a.p.xyz) * mix(1.2, 26., on) - a.v.xyz * mix(1.4, 7.5, on) + curl(a.p.xyz + sd * 3.) * mix(.9, 1.5, on);
  let v = a.v.xyz + f * dt; a.v = vec4f(v, on); a.p = vec4f(a.p.xyz + v * dt, m.q.y); k[id.x] = a; }`;

const DOT = HEAD + /* wgsl */`
struct D { p: vec4f, v: vec4f, c: vec4f }; struct K { p: vec4f, v: vec4f }; struct T { p: vec4f, q: vec4f };
@group(1) @binding(0) var<storage, read> d: array<D>; @group(1) @binding(1) var<storage, read> k: array<K>; @group(1) @binding(2) var<storage, read> t: array<T>;
struct V { @builtin(position) o: vec4f, @location(0) u: vec2f, @location(1) c: vec3f };
const Q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1));
fn drop(i: u32, n: u32, flip: f32) -> V {
  var o: V; let a = d[n]; if (a.p.w <= 0.) { o.o = vec4f(2., 2., 2., 1.); return o; } let c = a.p.xyz * vec3f(1., flip, 1.); let ve = a.v.xyz * vec3f(1., flip, 1.); let sc = vec2f(dot(ve, g.right.xyz), dot(ve, g.up.xyz)); let sp = length(sc);
  let ax = select(vec2f(0., 1.), sc / max(sp, .001), sp > .05); let r = a.c.w; let q = Q[i]; let l = r * (1. + min(sp * .55, 3.2)); let w2 = ax * q.y * l + vec2f(ax.y, -ax.x) * q.x * r; let w = c + g.right.xyz * w2.x + g.up.xyz * w2.y;
  o.o = g.vp * vec4f(w, 1.); o.u = q; let fade = smoothstep(0., .45, a.p.w) * smoothstep(.35, 1.4, distance(c, g.eye.xyz)); o.c = a.c.rgb * fade * select(1., .32, flip < 0.); return o; }
@vertex fn vd(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V { return drop(i, n, 1.); }
@vertex fn vr(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V { return drop(i, n, -1.); }
@vertex fn vk(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  var o: V; let a = k[n]; let m = t[n]; let on = a.v.w; let q = Q[i]; let eye = step(.5, m.q.z); let sz = (mix(.028, .034, fract(m.q.w * 91.)) + eye * .05) * (.5 + g.king.y * .062); let w = a.p.xyz + (g.right.xyz * q.x + g.up.xyz * q.y) * sz;
  o.o = g.vp * vec4f(w, 1.); o.u = q; let warm = smoothstep(.75, 1., g.king.x); let tw = .75 + .25 * sin(g.t.x * 3. + m.q.w * 90.);
  let br = m.q.y * m.q.y; let body = mix(vec3f(.26, .38, .62), mix(vec3f(.16, .22, .40), vec3f(1., .68, .34), clamp(br * 1.5, 0., 1.)), warm) * (.06 + .80 * br) * (1. + .9 * g.king.z); let idle = vec3f(.30, .40, .58) * .035;
  o.c = mix(idle, mix(body, vec3f(1.9, 1.15, .42) * (.7 + .7 * g.king.z), eye), on) * tw; return o; }
@fragment fn fs(i: V) -> @location(0) vec4f { let r = dot(i.u, i.u); if (r > 1.) { discard; } let a = exp(-r * 3.2) - .04; return vec4f(i.c * a * 1.6, 0.); }`;

const POST = /* wgsl */`
@group(0) @binding(0) var s: sampler; @group(0) @binding(1) var a: texture_2d<f32>; @group(0) @binding(2) var b: texture_2d<f32>;
struct V { @builtin(position) o: vec4f, @location(0) u: vec2f };
@vertex fn vs(@builtin(vertex_index) k: u32) -> V { var o: V; let u = vec2f(f32((k << 1u) & 2u), f32(k & 2u)); o.u = vec2f(u.x, 1. - u.y); o.o = vec4f(u * 2. - 1., 0., 1.); return o; }
@fragment fn down(i: V) -> @location(0) vec4f { let p = 1. / vec2f(textureDimensions(a)); var c = textureSample(a, s, i.u).rgb * 4.; for (var k = 0; k < 4; k++) { let d = vec2f(f32(k % 2) * 2. - 1., f32(k / 2) * 2. - 1.); c += textureSample(a, s, i.u + d * p).rgb; } return vec4f(clamp(c / 8., vec3f(0.), vec3f(24.)), 1.); }
@fragment fn up(i: V) -> @location(0) vec4f { let p = 1. / vec2f(textureDimensions(a)); var c = textureSample(a, s, i.u).rgb * 4.; for (var x = -1; x < 2; x++) { for (var y = -1; y < 2; y++) { if (x != 0 || y != 0) { c += textureSample(a, s, i.u + vec2f(f32(x), f32(y)) * p).rgb * select(1., 2., x == 0 || y == 0); } } } return vec4f(c / 16., 1.); }
fn aces(x: vec3f) -> vec3f { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), vec3f(0.), vec3f(1.)); }
@fragment fn out(i: V) -> @location(0) vec4f { var c = textureSample(a, s, i.u).rgb + textureSample(b, s, i.u).rgb * .16; let q = i.u - .5; c *= 1. - dot(q, q) * .75; c = pow(aces(c * 1.35), vec3f(1. / 2.2)); let n = fract(sin(dot(i.o.xy, vec2f(12.99, 78.23))) * 43758.5) - .5; return vec4f(c + n / 255., 1.); }`;

// ── 다른 곡의 배경(2026-12-25 마루): 동굴과 마왕 대신 쓰는 하늘과 빛의 점. S.world.scene 이 고른다. 자리와 밝기를 화면에서 바로 셈하므로 멈추고 건너뛰어도 늘 그 대목의 모습이다
// g.king 의 네 칸: x 곡이 나아간 만큼(0~1), y 무너짐(0~1), z 첫 박의 울림, w 열림(0~1)
const SCENES = { rings: 0, dawn: 1, dancer: 2 };
const SKY = HEAD + /* wgsl */`
struct V { @builtin(position) o: vec4f, @location(0) u: vec2f };
@vertex fn vs(@builtin(vertex_index) k: u32) -> V { var o: V; o.u = vec2f(f32((k << 1u) & 2u), f32(k & 2u)) * 2. - 1.; o.o = vec4f(o.u, .99999, 1.); return o; }
@fragment fn fs(i: V) -> @location(0) vec4f {
  let F = normalize(cross(g.right.xyz, g.up.xyz)); let d = normalize(F + g.right.xyz * i.u.x * g.right.w + g.up.xyz * i.u.y * g.up.w); let f = g.king.x; let op = g.king.w; let y = abs(d.y); let az = d.z / max(length(d.xz), .001); var c = vec3f(.0045, .0055, .009);
  if ($SCN == 1) { // 새벽: 무대 뒤 지평선부터 밝아 온다
    let east = pow(max(az, 0.), mix(9., 2.2, f)); let low = exp(-y * mix(13., 3.6, f)); let warm = mix(vec3f(.10, .05, .09), mix(vec3f(.62, .19, .08), vec3f(1., .42, .12), clamp(f * 1.4 - .4, 0., 1.)), smoothstep(0., .55, f));
    c = mix(vec3f(.0035, .0055, .013), vec3f(.020, .040, .095), smoothstep(.25, 1., f)) * (1. - .55 * y) + warm * low * (.10 + east) * mix(.045, .27, f * f) * (1. + .35 * op); }
  if ($SCN == 0) { c = c * .8 + vec3f(.006, .007, .014) * exp(-y * 3.) * max(az, 0.) * (1. + 1.2 * f); }
  if ($SCN == 2) { c = vec3f(.004, .0029, .0025) + vec3f(.050, .019, .007) * exp(-pow((d.y - .24) * 3.6, 2.)) * pow(max(az, 0.), 7.) * (.16 + .5 * f + .3 * op); }
  return vec4f(c, 1.); }`;
const GLOW = HEAD + /* wgsl */`
struct T { p: vec4f, q: vec4f };
@group(1) @binding(2) var<storage, read> t: array<T>;
struct V { @builtin(position) o: vec4f, @location(0) u: vec2f, @location(1) c: vec3f };
const Q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1)); const TAU = 6.28318;
struct P { w: vec3f, c: vec3f, s: f32 };
fn drift(sd: f32) -> vec3f { return vec3f((fract(sd * 71.7) - .5) * 40., .4 + 13. * fract(sd * 13.3), 16. + 10. * fract(sd * 37.1)) + .5 * vec3f(sin(g.t.x * .21 + sd * 40.), sin(g.t.x * .17 + sd * 90.), cos(g.t.x * .19 + sd * 60.)); }
// 열여덟 고리: 작은북의 두 마디를 둥글게 만 바퀴. 가락이 한 번 돌 때마다 하나씩 는다. p = [각, 몇 번째, 흩어짐, 북을 친 자리인가], q = [늦게 오는 만큼, 밝기, 주인공의 줄, 씨]
fn rings(m: T) -> P {
  var o: P; let k = m.p.y; let f = g.king.x * 18.; let op = smoothstep(0., 1., g.king.w); let on = smoothstep(k + m.q.x * .1, k + .06 + m.q.x * .1, f); let now = on * (1. - smoothstep(k + .93, k + 1.02, f)); let beat = g.t.y / 6.; let hit = g.king.z;
  let a = m.p.x + g.t.x * .035 * select(-1., 1., i32(k) % 2 == 0) * (1. + op); let R = (1.35 + .385 * k) * (1. + .02 * hit + .10 * op) + m.p.z * (1. + 1.5 * op); var v = vec3f(sin(a) * R, cos(a) * R, 0.); let th = op * (k + 1.) / 19. * 3.14159 + op * g.t.x * .10; v = vec3f(v.x * cos(th), v.y, v.x * sin(th));
  var w = vec3f(0., 8.6, 21.) + v; let fall = g.king.y; w.y = max(.05, w.y - fall * fall * (9. + 14. * m.q.w)); w += vec3f(sin(m.q.w * 91.), 0., cos(m.q.w * 77.)) * fall * 2.6; o.w = mix(drift(m.q.w), w, on);
  let ph = fract(beat - m.p.x / TAU); let run = exp(-ph * 9.) * g.t.z; let c = g.col[u32(m.q.z)].rgb; let knot = m.p.w; let l = m.q.y * (.10 + .17 * knot) * (.50 + .9 * now + (.3 + 2.6 * knot) * run + .25 * op + .25 * hit * knot);
  o.c = mix(vec3f(.30, .36, .5) * .03, mix(pow(c, vec3f(1.7)), vec3f(1., .62, .26), .35 * op) * l, on) * (1. - .75 * fall); o.s = mix(.022, .030 + .032 * knot + .012 * op, on); return o; }
// 새벽에서 해돋이: p = [x, y, z, 무엇인가(0 해, 1 물비늘, 2 별, 3 햇살)]
fn dawn(m: T) -> P {
  var o: P; let f = g.king.x; let op = g.king.w; let sun = vec3f(0., mix(-7.6, 10.2, f), 58.); let R = 7.2 + 1.0 * op + .12 * g.king.z; let hot = mix(vec3f(.85, .15, .05), mix(vec3f(1., .44, .12), vec3f(1., .62, .26), op), smoothstep(.3, 1., f)); let tw = .6 + .4 * sin(g.t.x * (1.5 + 3. * m.q.w) + m.q.w * 90.);
  if (m.p.w < .5) { o.w = sun + vec3f(m.p.x, m.p.y, 0.) * R; o.c = hot * m.q.y * mix(.22, .30, f) * step(0.05, o.w.y); o.s = .115; }
  else if (m.p.w < 1.5) { let x = m.p.x; let z = m.p.z; o.w = vec3f(x, .03, z); let band = exp(-pow(x / (1.6 + 2.6 * f + (z - 13.) * .085), 2.)); o.c = hot * band * pow(tw, 5.) * 1.7 * smoothstep(.12, .5, f) * smoothstep(15., 34., z) * (1. + .6 * op); o.s = .035 + z * .0014; }
  else if (m.p.w < 2.5) { o.w = m.p.xyz; o.c = vec3f(.75, .85, 1.) * m.q.y * tw * pow(1. - f, 1.6); o.s = .07 + .06 * m.q.y; }
  else { let u = fract(m.q.w * 53.1 + g.t.x * .05); o.w = sun + vec3f(m.p.x, m.p.y, 0.) * R * (1.05 + u * 2.3 * op); o.c = hot * op * (1. - u) * .30 * step(.05, o.w.y); o.s = .10; }
  let fall = g.king.y; o.c *= 1. - .35 * fall; return o; }
// 선술집의 등불과 춤추는 사람: p = [u, 둘레 각, 굵기, 무엇인가(0 몸, 1 왼팔, 2 오른팔, 3 치마, 4 등불의 먼지, 5 머리)]
fn dancer(m: T) -> P {
  var o: P; let f = g.king.x; let op = g.king.w; let hit = g.king.z; let S = 6.0; let base = vec3f(0., 3.02, 18.2); let sway = sin(g.t.x * 1.22) * (.05 + .07 * f); let turn = sin(g.t.x * .61) * (.5 + .5 * f) + op * g.t.x * 2.1; let up = smoothstep(.05, .95, f); var v = vec3f(0.); var br = m.q.y; let a = m.p.y; let u = m.p.x; let rim = .35 + .65 * pow(abs(sin(a)), 2.);
  let hip = sway * .55; let bust = -sway * .25;
  if (m.p.w < .5) { let r = mix(.078, .118, smoothstep(.0, .85, u)) - .028 * exp(-pow((u - .30) / .16, 2.)) - .055 * smoothstep(.93, 1., u); v = vec3f(cos(a) * r * 1.18, .56 + u * .285, sin(a) * r * .8); v.x += mix(hip, bust, u) * .5; br *= rim; }
  else if (m.p.w < 2.5) { let s = select(1., -1., m.p.w < 1.5); let lift = up * (1. + .06 * sin(g.t.x * 1.7 + s)); let A = mix(-1.05, .95, lift); let B = mix(-.55, 2.05, lift); let sh = vec3f(s * .125 + bust * .5, .815, 0.); let e = sh + vec3f(s * cos(A) * .17, sin(A) * .17, -.03); let h = e + vec3f(s * cos(B) * .17, sin(B) * .17, -.05 + .05 * up); let r = .024 - .009 * u; let c = select(mix(sh, e, u * 2.), mix(e, h, u * 2. - 1.), u > .5); v = c + vec3f(cos(a) * r, sin(a) * r * .5, sin(a) * r); br *= rim * 1.25; }
  else if (m.p.w < 3.5) { let fl = clamp(.06 + .55 * f + .39 * op + .05 * hit, 0., 1.); let wave = 1. + (.05 + .13 * fl) * sin(a * 7. + g.t.x * (1.1 + 2.6 * op) + u * 2.2); let r = .085 + pow(u, 1.15) * (.10 + .36 * fl) * wave; v = vec3f(cos(a) * r, .575 - u * (.555 - .17 * fl * u) + .02 * sin(a * 7. + g.t.x * 1.6) * fl, sin(a) * r); v.x += hip * (1. - u); br *= (.22 + .9 * pow(abs(sin(a * 3.5 + g.t.x * (.55 + 1.3 * op) + u * 1.1)), 5.)) * (.55 + .75 * smoothstep(.86, 1., u)); }
  else if (m.p.w < 4.5) { let h = fract(u + g.t.x * .012 * (1. + m.q.w)); let r = m.p.z * (.25 + 3.4 * (1. - h)); o.w = vec3f(cos(a + g.t.x * .05) * r, 3. + h * 9.4, 18.2 + sin(a + g.t.x * .05) * r); o.c = vec3f(1., .62, .28) * br * (.045 + .16 * f + .12 * op) * smoothstep(0., .1, h); o.s = .028; return o; }
  else { v = vec3f(cos(a) * m.p.z * .052, .915 + u * .068, sin(a) * m.p.z * .058 - .004); v.x += bust * .8; br *= rim * .9; }
  let c = cos(turn); let s = sin(turn); v = vec3f(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); let fall = g.king.y; v.y *= 1. - .45 * fall; let seen = smoothstep(m.q.x * .5, m.q.x * .5 + .12, .10 + f); o.w = mix(vec3f((hash(m.q.wx * 311.) - .5) * 7., 7.5 * hash(m.q.xw * 173.), (hash(m.q.wx * 97.) - .5) * 5.) + .2 * vec3f(sin(g.t.x * .4 + m.q.w * 50.), sin(g.t.x * .3 + m.q.w * 80.), 0.), v * S, seen) + base; let red = m.p.w > 2.5 && m.p.w < 3.5; let ink = select(vec3f(1., .52, .24), mix(vec3f(.80, .07, .05), vec3f(1., .17, .06), f), red);
  o.c = ink * br * mix(.012, select(.10, .15, red) + .10 * f + .05 * op + .04 * hit, seen); o.s = .030 + .006 * f; return o; }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  var o: V; let m = t[n]; var a: P; if ($SCN == 0) { a = rings(m); } else if ($SCN == 1) { a = dawn(m); } else { a = dancer(m); } let q = Q[i]; o.o = g.vp * vec4f(a.w + (g.right.xyz * q.x + g.up.xyz * q.y) * a.s, 1.); o.u = q; o.c = a.c; return o; }
@fragment fn fs(i: V) -> @location(0) vec4f { let r = dot(i.u, i.u); if (r > 1.) { discard; } return vec4f(i.c * (exp(-r * 3.2) - .04) * 1.6, 0.); }`;
function glowPoints(n, S) { // 점의 표. 난수는 씨를 정해 늘 같다
  let sd = 11; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, o = new Float32Array(n * 8), W = S.world, TAU = Math.PI * 2; let i = 0; const push = (...v) => { if (i < n) o.set(v, i++ * 8); };
  if (W.scene === 'rings') { const DRUM = [0, 3, 4, 5, 6, 9, 10, 11, 12, 15, 18, 21, 22, 23, 24, 27, 28, 29, 30, 31, 32, 33, 34, 35], L = W.leads, tot = L.reduce((a, _, k) => a + 3 + k, 0); L.forEach((p, k) => { const m = Math.floor(n * (3 + k) / tot); for (let j = 0; j < m; j++) { const knot = R() < .46, a = knot ? DRUM[Math.floor(R() * 24)] / 36 * TAU + (R() + R() - 1) * .030 * 6 / (3 + k * .6) : R() * TAU; push(a, k, (R() + R() + R() - 1.5) * (knot ? .13 : .035), knot ? 1 : 0, R(), .35 + .65 * R(), p, R()); } }); }
  else if (W.scene === 'dawn') { for (let k = 0; k < 30000; k++) { const a = R() * TAU, r = Math.sqrt(R()); push(Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, .30 + .5 * Math.pow(r, 6) + .1 * R(), 0, R()); } for (let k = 0; k < 17000; k++) { const z = 14 + Math.pow(R(), 1.6) * 62; push((R() + R() - 1) * (6 + z * .5), 0, z, 1, 0, 1, 0, R()); } for (let k = 0; k < 7000; k++) { const a = R() * TAU, y = .06 + .94 * R(), c = Math.sqrt(1 - y * y); push(Math.cos(a) * c * 72, y * 72, Math.sin(a) * c * 72, 2, 0, .12 + Math.pow(R(), 9) * 1.6, 0, R()); } while (i < n) { const a = Math.round(R() * 46) / 46 * TAU + (R() + R() - 1) * .02; push(Math.cos(a), Math.sin(a), 0, 3, 0, 1, 0, R()); } }
  else { const add = (m, kind, f) => { for (let k = 0; k < m; k++) { const [u, a, r, b] = f(); push(u, a, r, kind, R(), b, 0, R()); } }; add(9000, 0, () => [R(), R() * TAU, 1, .5 + .5 * R()]); for (const s of [1, 2]) add(4200, s, () => [R(), R() * TAU, 1, .5 + .5 * R()]); add(3200, 5, () => { const u = R() * 2 - 1; return [u, R() * TAU, Math.sqrt(1 - u * u), .5 + .5 * R()]; }); add(1100, 5, () => { const u = R() * .5 + .6; return [u, R() * TAU, .55 * R(), .7]; }); add(33000, 3, () => [Math.pow(R(), .62), R() * TAU, 1, .35 + .65 * R()]); add(n - i, 4, () => [R(), R() * TAU, Math.sqrt(R()), Math.pow(R(), 3)]); }
  return o; }

// ── 모양: 공, 원기둥, 나팔, 상자
function mesh() {
  const v = [], parts = {}; const tri = (...p) => p.forEach((q) => v.push(...q)); const add = (k, f) => { const a = v.length / 6; f(); parts[k] = [a, v.length / 6 - a]; };
  for (const [name, A, B] of [['ball', 12, 8], ['drum', 36, 18]]) add(name, () => { const at = (i, j) => { const u = i / A * 2 * Math.PI, w = j / B * Math.PI, p = [Math.sin(w) * Math.cos(u), Math.cos(w), Math.sin(w) * Math.sin(u)]; return [...p, ...p]; }; for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) tri(at(i, j), at(i + 1, j), at(i, j + 1), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)); });
  const tube = (r0, r1, cap, A = 16) => { const at = (i, z) => { const u = i / A * 2 * Math.PI, r = z < 0 ? r0 : r1; return [Math.cos(u) * r, Math.sin(u) * r, z, Math.cos(u), Math.sin(u), (r0 - r1) / 2]; }; for (let i = 0; i < A; i++) { tri(at(i, -1), at(i + 1, -1), at(i, 1), at(i, 1), at(i + 1, -1), at(i + 1, 1)); if (cap) for (const z of [-1, 1]) { const c = [0, 0, z, 0, 0, z], q = (k) => { const p = at(k, z); return [p[0], p[1], z, 0, 0, z]; }; tri(c, q(i), q(i + 1)); } } };
  add('cap', () => { const A = 10, B = 7, at = (i, j) => { const u = i / A * 2 * Math.PI, z = -Math.cos(j / B * Math.PI), q = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z), 5)), .42) * (1 - .16 * z); return [Math.cos(u) * q, Math.sin(u) * q, z, Math.cos(u) * Math.max(q, .2), Math.sin(u) * Math.max(q, .2), z * z * z * z * z * 1.4 + .1]; }; for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) tri(at(i, j), at(i + 1, j), at(i, j + 1), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)); });
  add('rod', () => tube(1, 1, true)); add('rim', () => tube(1, 1, true, 48)); add('bell', () => tube(.16, 1, false));
  add('box', () => { for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[a] = s; const b = (a + 1) % 3, c = (a + 2) % 3, q = (i, j) => { const p = [0, 0, 0]; p[a] = s; p[b] = i; p[c] = j; return [...p, ...n]; }; tri(q(-1, -1), q(1, -1), q(-1, 1), q(-1, 1), q(1, -1), q(1, 1)); } });
  return { data: new Float32Array(v), parts };
}
// ── 사람과 악기를 모양으로 짠다
function people(S) {
  const L = { ball: [], cap: [], rod: [], bell: [], box: [], drum: [], rim: [] }; const put = (k, p, s, yaw, pit, c, part, o = {}) => L[k].push(p[0], p[1], p[2], part, s[0], s[1], s[2], o.g ?? (k === 'box' ? -1 : 0), yaw, pit, o.m || 0, 0, c[0], c[1], c[2], o.e || 0);
  const CLOTH = [.013, .014, .019], SKIN = [.30, .20, .155], HAIR = [.022, .016, .014], WOOD = [.50, .20, .075], DARK = [.05, .035, .03], GOLD = [.82, .56, .18], SILVER = [.62, .65, .7], PAGE = [.95, .82, .58], STAND = [.03, .03, .035];
  const at = (x, y0, z, yaw) => { const s = Math.sin(yaw), c = Math.cos(yaw), W = (p) => [x + p[0] * c + p[2] * s, y0 + p[1], z - p[0] * s + p[2] * c]; return { W, ball: (p, r, col, part, o) => put((o && o.k) || 'ball', W(p), r, yaw + ((o && o.y) || 0), (o && o.p) || 0, col, part, o), box: (p, r, col, part, o) => put('box', W(p), r, yaw, (o && o.p) || 0, col, part, o),
    limb: (a, b, r, col, part, o = {}) => { const A = W(a), B = W(b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], n = Math.hypot(...d); put(o.k || 'ball', A.map((v, i) => v + d[i] / 2), [r, o.r2 || r, n / 2 * (o.k === 'cap' ? 1.05 : o.k ? 1 : 1.12)], Math.atan2(d[0], d[2]), -Math.asin(d[1] / n), col, part, o); } }; };
  const body = (b, i, sit, hands, rnd) => { // 앉거나 선 사람
    const h = sit ? 0 : .42, M = { m: 2 }, C = { ...M, k: 'cap' }, hr = HAIR.map((v) => v * (1 + rnd * rnd * 5)), kind = Math.floor(rnd * 97) % 4, sk = SKIN.map((v) => v * (.78 + .34 * ((rnd * 7.3) % 1)));
    b.limb([0, .50 + h, -.02], [0, 1.0 + h, -.005], .118, CLOTH, i, { ...C, r2: .098 }); b.ball([0, 1.045 + h, -.005], [.192, .074, .088], CLOTH, i, M); b.ball([0, .92 + h, .0], [.155, .15, .098], CLOTH, i, M); // 몸과 어깨
    b.limb([0, 1.06 + h, 0], [0, 1.23 + h, .02], .037, sk, i, C); b.ball([0, 1.305 + h, .03], [.070, .092, .083], sk, i, M); b.ball([0, 1.252 + h, .047], [.050, .048, .058], sk, i, M); b.ball([0, 1.292 + h, .114], [.011, .020, .014], sk, i, M); // 목, 얼굴, 턱, 코
    b.ball([0, 1.352 + h, -.006], [.079, .070, .090], hr, i, M); b.ball([0, 1.305 + h, -.030], [.076, .085, .070], hr, i, M); if (kind === 1) b.ball([0, 1.375 + h, -.105], [.036, .036, .036], hr, i, M); if (kind === 2) b.ball([0, 1.205 + h, -.052], [.076, .115, .042], hr, i, M);
    b.ball([0, .985 + h, .083], [.026, .072, .018], [.36, .36, .38], i, M); // 셔츠
    for (const s of [-1, 1]) { if (sit) { b.limb([s * .085, .53, -.02], [s * .15, .52, .42], .069, CLOTH, i, C); b.limb([s * .15, .51, .41], [s * .15, .06, .37], .047, CLOTH, i, C); b.ball([s * .152, .035, .42], [.042, .033, .10], CLOTH, i, { g: -1 }); } else { b.limb([s * .085, .94, 0], [s * .11, .06, .02], .07, CLOTH, i, C); b.ball([s * .112, .035, .06], [.042, .033, .10], CLOTH, i, { g: -1 }); }
      const H = hands[s < 0 ? 0 : 1], sh = [s * .178, 1.055 + h, 0], el = [(sh[0] + H[0]) / 2 + s * .10, (sh[1] + H[1]) / 2 - .125, (sh[2] + H[2]) / 2 - .02]; b.limb(sh, el, .043, CLOTH, i, C); b.limb(el, H, .033, CLOTH, i, C); b.ball(H, [.027, .030, .040], sk, i, M); }
    if (sit) { b.box([0, .43, -.04], [.20, .018, .19], STAND, -1); b.box([0, .70, -.22], [.18, .16, .012], STAND, -1); for (const s of [-1, 1]) for (const z of [-.2, .13]) b.limb([s * .17, .43, z], [s * .19, 0, z * 1.1], .009, STAND, -1, { k: 'rod' }); } };
  const stand = (b, i, d = .82) => { b.limb([0, 0, d], [0, .92, d], .012, STAND, -1, { k: 'rod' }); b.box([0, 1.0, d], [.235, .008, .16], STAND, -1, { p: -.95 }); b.box([0, 1.010, d - .014], [.19, .003, .13], PAGE, i, { p: -.95, e: .09 }); };
  const cave = !S.world; S.parts.forEach((_, i) => (S.same && S.same[i] >= 0 ? [] : S.players[i]).forEach((q, n) => { const a = appOf(S, i);
    const [x, d, y0] = q, yaw = Math.atan2(-x, -d) , b = at(x, y0, d, yaw), rnd = Math.abs(Math.sin(x * 12.9 + d * 78.2)); if (y0 > 0) put('box', [x, y0 / 2 - .01, d + .1], [.75, y0 / 2, .72], 0, 0, [.12, .062, .03], -1);
    if (/^vio/.test(a)) { const k = a === 'viola' ? 1.14 : 1, w = WOOD.map((v) => v * (.75 + .5 * rnd)), y = -.42, e = [Math.sin(y), Math.cos(y)], P = (u, up = 0) => [-.095 + e[0] * u, 1.14 + up - u * .04, .215 + e[1] * u]; body(b, i, true, [[-.262, 1.085, .50], [.17, 1.1, .33]], rnd);
      b.ball(P(-.075 * k), [.084 * k, .021, .082 * k], w, i, { y, g: 1, m: 2 }); b.ball(P(.075 * k), [.068 * k, .021, .070 * k], w, i, { y, g: 1, m: 2 }); b.ball(P(0), [.052 * k, .021, .10 * k], w, i, { y, g: 1, m: 2 }); b.limb(P(-.02, .026), P(.31 * k, .026), .010, DARK, i, { k: 'rod' }); b.ball(P(.34 * k, .02), [.012, .014, .03], w, i, { y, m: 2 }); b.limb(P(-.03, .034), [P(-.03)[0] + .5, 1.13, .42], .0045, [.6, .45, .3], i, { m: 1, k: 'rod' }); if (n % 2 === 0) stand(b, i); }
    else if (a === 'cello' || a === 'contrabass') { const big = a === 'contrabass', K = big ? 1.5 : 1, w = WOOD.map((v) => v * (big ? .62 : .8) * (.8 + .4 * rnd)), t = big ? -.12 : -.24, c = big ? [.02, .84, .37] : [.02, .575, .315], u = [0, Math.cos(t), Math.sin(t)], f = [0, -Math.sin(t), Math.cos(t)], P = (a, o = 0, x = 0) => [c[0] + x - a * (big ? .12 : .27), c[1] + u[1] * a + f[1] * o, c[2] + u[2] * a + f[2] * o]; body(b, i, !big, big ? [[-.17, 1.62, .23], [.32, 1.0, .5]] : [[-.135, 1.03, .235], [.28, .69, .47]], rnd);
      b.ball(P(-.15 * K), [.205 * K, .175 * K, .066 * K], w, i, { p: t, g: 1 }); b.ball(P(.155 * K), [.160 * K, .150 * K, .060 * K], w, i, { p: t, g: 1 }); b.ball(P(0), [.130 * K, .22 * K, .058 * K], w, i, { p: t, g: 1 }); b.limb(P(.02 * K, .075 * K), P((big ? .70 : .60) * K, .045 * K), .015 * K, DARK, i, { k: 'rod' }); b.ball(P((big ? .75 : .645) * K, .03 * K), [.020 * K, .045 * K, .022 * K], w, i, { p: t }); b.limb(P(-.20 * K, .064 * K), P(.05 * K, .082 * K), .006, [.7, .68, .62], i, { k: 'rod' }); b.limb(P(-.31 * K), P(-.31 * K - .2), .006, SILVER, i, { k: 'rod' });
      const bw = P(-.07 * K, .10 * K); b.limb([bw[0] - .26, bw[1] + .0, bw[2]], [bw[0] + .42, bw[1] + .03, bw[2] - .01], .0055, [.6, .45, .3], i, { m: 1, k: 'rod' }); if (big || n % 2 === 0) stand(b, i, big ? 1.12 : 1.05); }
    else if (/flute|piccolo/.test(a)) { const l = a === 'piccolo' ? .2 : .42; body(b, i, true, [[.06, 1.2, .2], [.26, 1.18, .16]], rnd); b.limb([-.08, 1.235, .155], [l, 1.2, .13], .012, SILVER, i, { k: 'rod', g: 1.5 }); stand(b, i); }
    else if (a === 'bass_clarinet') { body(b, i, true, [[-.03, .92, .3], [.04, .66, .32]], rnd); b.limb([0, 1.24, .15], [0, 1.16, .26], .010, SILVER, i, { k: 'rod', g: 2 }); b.limb([0, 1.16, .26], [0, .30, .36], .020, DARK.map((v) => v * 1.6), i, { k: 'rod', g: 1 }); b.ball([0, .28, .39], [.024, .026, .045], SILVER, i, { g: 2 }); b.limb([0, .28, .42], [0, .46, .52], .060, SILVER, i, { k: 'bell', g: 2 }); stand(b, i); }
    else if (/oboe|clarinet|english/.test(a)) { body(b, i, true, [[-.03, .98, .3], [.04, .84, .36]], rnd); b.limb([0, 1.24, .15], [0, .72, .42], .016, DARK.map((v) => v * 1.6), i, { k: 'rod', g: 1 }); b.limb([0, .74, .41], [0, .66, .45], .034, DARK, i, { k: 'bell' }); stand(b, i); }
    else if (/bassoon/.test(a)) { body(b, i, true, [[-.08, 1.0, .25], [.14, .72, .2]], rnd); b.limb([.2, .35, .1], [-.16, 1.62, .26], .034, [.30, .10, .045], i, { k: 'rod', g: 1 }); stand(b, i); }
    else if (a === 'horn') { body(b, i, true, [[-.1, 1.02, .3], [.22, .78, .12]], rnd); b.ball([.08, .88, .24], [.15, .15, .035], GOLD, i, { g: 2, y: .5 }); b.limb([.12, .84, .2], [.3, .74, -.06], .15, GOLD, i, { k: 'bell', g: 2 }); stand(b, i, .95); }
    else if (a === 'trumpet') { body(b, i, true, [[-.03, 1.17, .34], [.05, 1.18, .32]], rnd); b.limb([0, 1.235, .15], [0, 1.2, .56], .012, GOLD, i, { k: 'rod', g: 2 }); b.limb([0, 1.2, .5], [0, 1.185, .7], .062, GOLD, i, { k: 'bell', g: 2 }); stand(b, i, 1.05); }
    else if (a === 'trombone') { body(b, i, true, [[-.05, 1.15, .22], [.06, 1.08, .55]], rnd); for (const s of [.0, .08]) b.limb([s, 1.23, .14], [s, 1.06, .92], .011, GOLD, i, { k: 'rod', g: 2, m: 1 }); b.limb([-.1, 1.26, .1], [-.1, 1.2, .62], .095, GOLD, i, { k: 'bell', g: 2 }); stand(b, i, 1.2); }
    else if (a === 'tuba') { body(b, i, true, [[-.16, .85, .26], [.16, .8, .28]], rnd); b.ball([0, .76, .25], [.21, .3, .13], GOLD, i, { g: 2 }); b.limb([.1, .95, .22], [.17, 1.62, .12], .23, GOLD, i, { k: 'bell', g: 2 }); stand(b, i, 1.05); }
    else if (a === 'timpani') { body(b, i, false, [[-.3, 1.05, .42], [.3, 1.05, .42]], rnd); [-.86, -.3, .3, .86].forEach((s, k) => { const z = k % 3 ? .72 : .38; b.ball([s, .55, z], [.335, .30, .335], [.56, .28, .12], i, { g: 1.6, k: 'drum' }); b.limb([s, .80, z], [s, .86, z], .345, [.62, .58, .5], i, { k: 'rim' }); }); for (const s of [-1, 1]) b.limb([s * .3, 1.05, .42], [s * .3, .92, .76], .009, [.7, .55, .35], i, { m: 1, k: 'rod' }); }
    else if (a === 'harp') { body(b, i, true, [[-.10, .98, .42], [.20, .90, .40]], rnd); const G2 = [.72, .47, .15]; b.limb([.05, .10, .30], [.05, 1.02, .10], .085, WOOD, i, { k: 'cap', r2: .06, g: 1 }); b.limb([.05, .10, .92], [.05, 1.70, .98], .032, G2, i, { k: 'rod', g: 2 }); const N = [[1.02, .10], [1.22, .26], [1.30, .46], [1.38, .66], [1.56, .84], [1.70, .98]]; for (let k = 1; k < N.length; k++) b.limb([.05, N[k - 1][0], N[k - 1][1]], [.05, N[k][0], N[k][1]], .034, G2, i, { k: 'cap', g: 2 }); b.limb([.05, .09, .26], [.05, .09, .96], .06, G2, i, { k: 'cap', g: 1 }); for (let k = 0; k < 13; k++) { const u = (k + .5) / 13, z = .32 + u * .60, y0 = .13 + (1 - u) * .62, y1 = 1.24 + .42 * u * u; b.limb([.05, y0, z - .16 * (1 - u)], [.05, y1, z], .0028, [.95, .88, .72], i, { k: 'rod', e: .05 }); } b.ball([.05, 1.75, .985], [.045, .045, .045], G2, i, { g: 2 }); }
    else if (a === 'celesta') { body(b, i, true, [[-.20, .86, .40], [.20, .86, .40]], rnd); b.box([0, .52, .78], [.62, .50, .21], [.10, .045, .022], i, { g: .6 }); b.box([0, .79, .49], [.60, .035, .10], [.10, .045, .022], i, { g: .6 }); b.box([0, .832, .47], [.55, .010, .075], [.85, .83, .76], i, { e: .05 }); for (let k = 0; k < 22; k++) if (![2, 6, 9, 13, 16, 20].includes(k)) b.box([-.52 + k * .0495, .85, .50], [.012, .012, .045], [.012, .012, .014], i); b.box([0, 1.10, .60], [.26, .15, .006], PAGE, i, { p: -.22, e: .09 }); }
    else if (a === 'saxophone') { const big = i === S.parts.indexOf('SaxT'), G2 = [.86, .60, .20]; body(b, i, true, big ? [[-.02, .86, .33], [.15, .62, .30]] : [[-.03, .98, .32], [.05, .82, .40]], rnd); if (big) { b.limb([0, 1.235, .15], [.03, 1.17, .27], .011, G2, i, { k: 'rod', g: 2 }); b.limb([.03, 1.17, .27], [.14, .42, .24], .030, G2, i, { k: 'rod', g: 2 }); b.ball([.16, .39, .29], [.045, .05, .07], G2, i, { g: 2 }); b.limb([.17, .40, .34], [.18, .74, .46], .080, G2, i, { k: 'bell', g: 2 }); } else { b.limb([0, 1.24, .15], [0, .74, .46], .017, G2, i, { k: 'rod', g: 2 }); b.limb([0, .78, .44], [0, .67, .505], .042, G2, i, { k: 'bell', g: 2 }); } stand(b, i); }
    else if (a === 'snare') { const deep = i === S.parts.indexOf('SD2'), h = deep ? .13 : .075; body(b, i, false, [[-.13, 1.08, .36], [.13, 1.08, .36]], rnd); b.limb([0, .92 - h, .52], [0, .92 + h, .52], .185, deep ? [.42, .13, .05] : [.36, .37, .40], i, { k: 'rim', g: 2 }); b.limb([0, .92 + h, .52], [0, .932 + h, .52], .180, [.42, .41, .38], i, { k: 'rim' }); for (const s of [-1, 1]) { b.limb([0, .82 - h, .52], [s * .22, 0, .52 + .1 * s], .010, SILVER, -1, { k: 'rod' }); b.limb([s * .13, 1.08, .36], [s * .03, .945 + h, .56], .0075, [.75, .58, .36], i, { m: 1, k: 'rod' }); } b.limb([0, .82 - h, .52], [0, 0, .76], .010, SILVER, -1, { k: 'rod' }); }
    else if (a === 'tamtam') { body(b, i, false, [[-.14, 1.05, .22], [.24, 1.12, .34]], rnd); for (const s of [-1, 1]) { b.limb([s * .58 + .1, 0, .62], [s * .58 + .1, 1.72, .62], .018, STAND, -1, { k: 'rod' }); b.limb([s * .58 + .1, .02, .40], [s * .58 + .1, .02, .84], .018, STAND, -1, { k: 'rod' }); } b.limb([-.48, 1.72, .62], [.68, 1.72, .62], .018, STAND, -1, { k: 'rod' }); b.limb([.1, 1.02, .612], [.1, 1.02, .632], .50, [.50, .33, .13], i, { k: 'rim', g: 2.4 }); b.ball([.1, 1.02, .605], [.13, .13, .02], [.62, .42, .17], i, { g: 2.4 }); b.limb([.24, 1.12, .34], [.16, 1.05, .56], .016, [.8, .75, .65], i, { m: 1 }); }
    else if (a === 'cymbals') { body(b, i, false, [[-.2, 1.42, .4], [.2, 1.42, .4]], rnd); for (const s of [-1, 1]) b.limb([s * .1, 1.42, .4], [s * .112, 1.42, .4], .24, [.86, .66, .26], i, { k: 'rim', g: 3 }); }
    else { body(b, i, false, [[-.12, 1.1, .25], [.34, 1.2, .32]], rnd); b.limb([-.18, .98, .62], [.18, .98, .62], .5, [.55, .5, .44], i, { k: 'rim', g: .5 }); for (const s of [-1, 1]) b.limb([s * .17, .98, .62], [s * .2, .98, .62], .52, [.42, .13, .05], i, { k: 'rim', g: .5 }); b.limb([.34, 1.2, .32], [.3, 1.05, .62], .02, [.8, .75, .65], i); }
  }));
  // 지휘자와 지휘대
  const nBox = L.box.length; put('box', [0, .11, -.2], [.62, .11, .62], 0, 0, [.05, .026, .014], -1); const b = at(0, .22, -.2, 0); const mark = {}; for (const k in L) mark[k] = L[k].length; body(b, -1, false, [[-.36, 1.5, .34], [.36, 1.55, .36]], .3); b.limb([.36, 1.55, .36], [.44, 1.72, .72], .006, [.95, .92, .85], -1, { k: 'rod', e: .5, m: 3 }); const con = {}; for (const k in L) con[k] = [mark[k] / 16, L[k].length / 16];
  // 동굴의 기둥과 객석
  if (S.world && S.world.scene === 'dancer') { // 선술집: 나무 기둥과 들보, 둥근 탁자, 등불 하나
    const W = [.055, .030, .016]; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -4 + i * 6.4; put('box', [s * 12.9, 6, z], [.24, 6, .24], 0, 0, W, -1); put('ball', [s * 12.55, 2.4, z], [.05, .10, .05], 0, 0, [1, .62, .26], -1, { e: 2.2 }); } for (let i = 0; i < 5; i++) put('box', [0, 12.2, -4 + i * 6.4], [13.2, .22, .22], 0, 0, W, -1); put('rim', [0, 2.9, 18.2], [3.1, 3.1, .10], 0, Math.PI / 2, [.16, .075, .034], -1); put('rod', [0, 1.4, 18.2], [.34, .34, 1.4], 0, Math.PI / 2, W, -1); put('rod', [0, 12.6, 18.2], [.012, .012, .9], 0, Math.PI / 2, [.03, .03, .03], -1); put('bell', [0, 11.9, 18.2], [.55, .55, .30], 0, Math.PI / 2, [.10, .06, .03], -1); put('ball', [0, 11.62, 18.2], [.15, .17, .15], 0, 0, [1, .72, .36], -1, { e: 5 }); }
  if (S.world && S.world.scene === 'dawn') for (let i = 0; i < 26; i++) { const u = (i + .5) / 26 * 2 - 1, an = u * 1.95; put('ball', [Math.sin(an) * 12.3, .16, 4.6 + Math.cos(an) * 10.1], [.07, .10, .07], 0, 0, [1, .60, .26], -1, { e: 1.5 }); }
  if (S.world && S.world.scene === 'rings') for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const z = -5 + i * 4.6; put('box', [s * (13.2 + i * .35), 7.5, z], [.10, 7.5, .42], 0, 0, [.07, .065, .075], -1); put('ball', [s * (12.95 + i * .35), 2.4, z], [.03, .30, .03], 0, 0, [1, .74, .44], -1, { e: 1.8 }); }
  if (cave) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -3 + i * 5.2, r = .75 + .3 * Math.abs(Math.sin(i * 7 + s)); put('rod', [s * (13.6 + i * .5), 8, z], [r, r, 8], 0, Math.PI / 2, [.06, .063, .08], -1); put('ball', [s * (13.6 + i * .5) - s * r * 1.02, 2.4, z], [.05, .11, .05], 0, 0, [1, .66, .3], -1, { e: 2.6 }); }
  if (cave) for (let i = 0; i < 64; i++) { const u = Math.abs(Math.sin(i * 91.7)), v = Math.abs(Math.sin(i * 47.3 + 1)), x = (u * 2 - 1) * 15, z = -6 + v * 30, l = 1.2 + 2.6 * Math.abs(Math.sin(i * 13.1)), top = 16.5 - Math.abs(x) * .22; put('bell', [x, top - l, z], [.34 + l * .12, .34 + l * .12, l], i, -Math.PI / 2, [.045, .05, .07], -1, { g: -1 }); }
  for (let r = 0; r < 12; r++) for (let i = -11; i <= 11; i++) { const z = -5.6 - r * 1.05; if (Math.abs(i) < 2) continue; put('box', [i * .82 + (r % 2) * .41, .42, z], [.3, .44, .06], 0, -.12, [.085, .022, .026], -1); }
  return { L, con };
}
// ── 마왕: 종이에 그린 그림자를 점으로 바꾸고 부풀린다 (직접 그린 그림)
function kingPoints(n) {
  const W = 360, H = 400, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), X = (v) => W / 2 + v * 130, Y = (v) => H - 14 - v * 250;
  const poly = (P, f) => { x.fillStyle = f; x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1])))); x.closePath(); x.fill(); };
  const both = (P) => [...P, ...P.slice().reverse().map((p) => [-p[0], p[1]])];
  poly(both([[0, 1.02], [.2, 1.0], [.3, .9], [.42, .84], [.7, .8], [.92, .66], [1.04, .42], [1.1, 0]]), '#400'); // 어깨와 몸
  poly(both([[0, 1.24], [.17, 1.22], [.235, 1.1], [.225, .96], [.17, .84], [0, .78]]), '#500'); // 머리
  poly([[-.25, 1.17], [-.33, 1.42], [-.17, 1.27], [-.13, 1.5], [-.05, 1.29], [0, 1.58], [.05, 1.29], [.13, 1.5], [.17, 1.27], [.33, 1.42], [.25, 1.17]], '#600'); // 종유석 왕관
  poly(both([[0, .97], [.13, .98], [.22, .9], [.2, .68], [.12, .5], [.05, .38], [0, .3]]), '#700'); // 수염
  const D = x.getImageData(0, 0, W, H).data, I = (u, v) => (u < 0 || v < 0 || u >= W || v >= H ? 0 : D[(v * W + u) * 4]), E = new Float32Array(W * H);
  for (let k = 0; k < W * H; k++) E[k] = D[k * 4] ? 1e3 : 0; for (let v = 1; v < H - 1; v++) for (let u = 1; u < W - 1; u++) { const k = v * W + u; if (E[k]) E[k] = Math.min(E[k], E[k - 1] + 1, E[k - W] + 1, E[k - W - 1] + 1.4); } for (let v = H - 2; v > 0; v--) for (let u = W - 2; u > 0; u--) { const k = v * W + u; if (E[k]) E[k] = Math.min(E[k], E[k + 1] + 1, E[k + W] + 1, E[k + W + 1] + 1.4); }
  let sd = 7; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; const o = new Float32Array(n * 8); let i = 0; const push = (px, py, pz, ord, arm, br, eye) => { o.set([px, py, pz, ord, arm, br, eye, R()], i * 8); i++; };
  for (const s of [-1, 1]) for (let k = 0; k < 150; k++) { const a = R() * 6.28, r = Math.sqrt(R()); push(s * .088 + Math.cos(a) * r * .03, 1.095 + Math.sin(a) * r * .014 + s * Math.cos(a) * r * .006 * -1, -.30, .02 + R() * .03, 0, 1, 1); }
  for (const s of [-1, 1]) for (let k = 0; k < 6500; k++) { // 앞으로 내민 두 팔과 손
    const u = R(), a = R() * 6.28, sh = [s * .86, .60, -.12], el = [s * 1.14, .40, -.46], hd = [s * .60, .17, -.84]; let p, r, b = 0;
    if (u < .22) { const w = u / .22; p = sh.map((v, j) => v + (el[j] - v) * w); r = .13 - .03 * w; } else if (u < .45) { const w = (u - .22) / .23; p = el.map((v, j) => v + (hd[j] - v) * w); r = .10 - .03 * w; }
    else if (u < .6) { const q = R() * 2 - 1; p = [hd[0] + q * .085, hd[1] + .01, hd[2] - .03 - R() * .07]; r = .045; b = .1; } else { const f = Math.floor(R() * 5), w = Math.pow(R(), .8), q = (f - 2) * .30, thumb = f === (s > 0 ? 0 : 4), len = thumb ? .15 : .25; p = [hd[0] + (f - 2) * .042 + Math.sin(q) * len * w, hd[1] + .035 * Math.sin(w * 3.1) - .07 * w * w, hd[2] - .09 - Math.cos(q) * len * w]; r = .024 * (1.25 - w * .8); b = .15 + (w > .93 ? .5 : 0); }
    const c1 = Math.cos(a), s1 = Math.sin(a); push(p[0] + c1 * r, p[1] + s1 * r, p[2] - Math.abs(c1) * r * .3, .58 + .16 * R(), 1, Math.min(1, b + .12 + .75 * Math.pow(Math.max(0, s1), 1.6)), 0); }
  while (i < n) { const u = 1 + Math.floor(R() * (W - 2)), v = 1 + Math.floor(R() * (H - 2)), k = v * W + u, z = I(u, v); if (!z) continue; const e = E[k], edge = Math.exp(-e / 3.2); if (R() > .28 + edge) continue; const px = (u + R() - W / 2) / 130, py = (H - 14 - v - R()) / 250, step = Math.abs(I(u + 2, v) - z) + Math.abs(I(u, v + 2) - z) > 0 ? 1 : 0; if (Math.abs(Math.abs(px) - .088) < .045 && Math.abs(py - 1.095) < .024) continue;
    const front = z >= 0x70 ? .2 : z >= 0x50 ? .12 : 0, dep = -Math.sqrt(Math.min(e, 60) / 60) * (z >= 0x50 ? .22 : .34) - front, br = Math.min(1, .10 + edge * .8 + step * .3 + (z >= 0x70 ? .28 * Math.pow(Math.abs(Math.sin(px * 46 + Math.sin(py * 14))), 6) : 0)); push(px, py, dep * (R() < .12 ? -.4 : 1), z >= 0x60 && z < 0x70 ? .16 + R() * .14 : z >= 0x50 ? .28 + R() * .18 : .40 + .4 * R(), 0, br, 0); }
  return o;
}

export async function makeStage(canvas, S) {
  if (!navigator.gpu) throw new Error(tr('이 브라우저에는 WebGPU가 없습니다', 'This browser has no WebGPU')); const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); if (!ad) throw new Error(tr('쓸 수 있는 그래픽 장치를 찾지 못했습니다', 'No usable graphics device was found'));
  const dev = await ad.requestDevice(), ctx = canvas.getContext('webgpu'), fmt = navigator.gpu.getPreferredCanvasFormat(); ctx.configure({ device: dev, format: fmt, alphaMode: 'opaque' });
  const U = GPUBufferUsage, buf = (data, usage) => { const b = dev.createBuffer({ size: Math.max(16, data.byteLength), usage: usage | U.COPY_DST }); dev.queue.writeBuffer(b, 0, data); return b; }, NP = S.parts.length, LV = Math.ceil(NP / 4), PC = 36 + LV * 4, COL = PC + NP * 4, WN = COL + NP * 4, W3 = S.world, SCN = W3 ? SCENES[W3.scene] : -1, mod = (code) => dev.createShaderModule({ code: code.replaceAll('$NP', NP).replaceAll('$LV', LV).replaceAll('$SCN', SCN) }), HDR = 'rgba16float', MS = 4;
  const M = mesh(), vb = buf(M.data, U.VERTEX), { L, con } = people(S), kinds = Object.keys(L), ib = {}; for (const k of kinds) ib[k] = buf(new Float32Array(L[k]), U.VERTEX);
  const GS = (WN + 68) * 4, gd = new Float32Array(GS / 4), gb = dev.createBuffer({ size: GS, usage: U.UNIFORM | U.COPY_DST });
  const dropD = new Float32Array(DROPS * 12), db = buf(dropD, U.STORAGE), tgt = W3 ? glowPoints(KING, S) : kingPoints(KING), tb = buf(tgt, U.STORAGE), k0 = new Float32Array(W3 ? 8 : KING * 8); if (!W3) for (let i = 0; i < KING; i++) { const s = tgt[i * 8 + 7], f = (a) => (s * a) % 1; k0.set([(f(71.7) - .5) * 44, .3 + 10 * f(13.3) * f(5.1), 15.5 + 11 * f(37.1), 0], i * 8); } const kb = buf(k0, U.STORAGE);
  const g0 = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: 7, buffer: {} }] }), rw = dev.createBindGroupLayout({ entries: [0, 1, 2].map((i) => ({ binding: i, visibility: 4, buffer: { type: i < 2 ? 'storage' : 'read-only-storage' } })) }), ro = dev.createBindGroupLayout({ entries: [0, 1, 2].map((i) => ({ binding: i, visibility: 1, buffer: { type: 'read-only-storage' } })) });
  const bg = dev.createBindGroup({ layout: g0, entries: [{ binding: 0, resource: { buffer: gb } }] }), ent = [db, kb, tb].map((b, i) => ({ binding: i, resource: { buffer: b } })), bgW = dev.createBindGroup({ layout: rw, entries: ent }), bgR = dev.createBindGroup({ layout: ro, entries: ent });
  const pl = (...l) => dev.createPipelineLayout({ bindGroupLayouts: l }), one = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } }, over = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } }, zb = (w, c = 'less') => ({ format: 'depth24plus', depthWriteEnabled: w, depthCompare: c });
  const vbl = [{ arrayStride: 24, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }] }, { arrayStride: 64, stepMode: 'instance', attributes: [0, 1, 2, 3].map((i) => ({ shaderLocation: 2 + i, offset: i * 16, format: 'float32x4' })) }];
  const pipe = (m, vs, fs, layout, depth, blend, buffers = []) => dev.createRenderPipelineAsync({ layout, vertex: { module: m, entryPoint: vs, buffers }, fragment: { module: m, entryPoint: fs, targets: [{ format: HDR, blend }] }, primitive: { topology: 'triangle-list' }, depthStencil: depth, multisample: { count: MS } });
  const mS = mod(SOLID), mF = mod(FLOOR), mB = mod(BEAM), mC = mod(SIM), mD = mod(DOT), mP = mod(POST), L0 = pl(g0), L1 = pl(g0, ro);
  const post = (fs, format, blend) => dev.createRenderPipelineAsync({ layout: 'auto', vertex: { module: mP, entryPoint: 'vs' }, fragment: { module: mP, entryPoint: fs, targets: [{ format, blend }] } });
  const [pSolid, pGhost, pMirror, pFloor, pBeam, pDrop, pDropR, pKing, cDrop, cKing, pDown, pUp, pOut] = await Promise.all([pipe(mS, 'vs', 'fs', L0, zb(true), undefined, vbl), pipe(mS, 'vs', 'fg', L0, zb(true), undefined, vbl), pipe(mS, 'vm', 'fm', L0, zb(true), undefined, vbl), pipe(mF, 'vs', 'fs', L0, zb(true), over), pipe(mB, 'vs', 'fs', L0, zb(false), one), pipe(mD, 'vd', 'fs', L1, zb(false), one), pipe(mD, 'vr', 'fs', L1, zb(false, 'always'), one), pipe(mD, 'vk', 'fs', L1, zb(false), one),
    dev.createComputePipelineAsync({ layout: pl(g0, rw), compute: { module: mC, entryPoint: 'drops' } }), dev.createComputePipelineAsync({ layout: pl(g0, rw), compute: { module: mC, entryPoint: 'king' } }), post('down', HDR), post('up', HDR, { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } }), post('out', fmt)]);
  const [pSky, pGlow] = W3 ? await Promise.all([pipe(mod(SKY), 'vs', 'fs', L0, zb(false, 'always')), pipe(mod(GLOW), 'vs', 'fs', L1, zb(false), one)]) : [];
  const smp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  let T = null, w = 0, h = 0; function size(W, H) { W = Math.max(2, W | 0); H = Math.max(2, H | 0); if (W === w && H === h) return; w = W; h = H; canvas.width = W; canvas.height = H; if (T) [T.ms, T.z, T.hdr, ...T.mips].forEach((t) => t.destroy());
    const tx = (a, b, f, s = 1) => dev.createTexture({ size: [Math.max(1, a), Math.max(1, b)], format: f, sampleCount: s, usage: GPUTextureUsage.RENDER_ATTACHMENT | (s > 1 ? 0 : GPUTextureUsage.TEXTURE_BINDING) }); T = { ms: tx(w, h, HDR, MS), z: tx(w, h, 'depth24plus', MS), hdr: tx(w, h, HDR), mips: [1, 2, 3, 4, 5].map((k) => tx(w >> k, h >> k, HDR)) };
    const V = (t) => t.createView(), g = (p, a, b) => dev.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: smp }, { binding: 1, resource: V(a) }, ...(b ? [{ binding: 2, resource: V(b) }] : [])] }); T.v = { ms: V(T.ms), z: V(T.z), hdr: V(T.hdr), mips: T.mips.map(V) }; T.down = T.mips.map((t, i) => g(pDown, i ? T.mips[i - 1] : T.hdr)); T.up = T.mips.slice(1).map((t) => g(pUp, t)); T.out = g(pOut, T.hdr, T.mips[0]); }
  // 자리표와 색은 바뀌지 않는다
  S.parts.forEach((p, i) => { const P = S.players[i], cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length, r = Math.max(1.05, ...P.map((q) => Math.hypot(q[0] - cx, q[1] - cz) * .8 + .5)); gd.set([cx, cz, r, S.same && S.same[i] >= 0 ? 0 : P.length > 3 ? .8 : .55], PC + i * 4); gd.set([...hue(appOf(S, i)), 1], COL + i * 4); });
  let dead = false, head = 0, lost = null, pend = 0, count = 0; dev.lost.then((i) => { if (!dead) lost = i.message || tr('그래픽 장치가 멈췄습니다', 'The graphics device stopped'); });
  function spawn(list) { // [악기 번호, 높이, 세기]
    for (const [i, pit, v] of list) { const P = S.players[i], q = P[(Math.random() * P.length) | 0], c = hue(appOf(S, i)), n = 3 + Math.round(v * 9); for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, s = .15 + Math.random() * .5, up = 2.0 + v * 2.2 + (pit - 60) * .018 + Math.random() * .9, b = .30 + .75 * v, j = head * 12; head = (head + 1) % DROPS;
      const d = new Float32Array([q[0] - q[0] * .06, q[2] + 1.15, q[1] - q[1] * .05, 2.6 + Math.random() * .5, Math.cos(a) * s - q[0] * .11, Math.max(1.2, up), Math.sin(a) * s - q[1] * .09, 0, c[0] * b, c[1] * b, c[2] * b, .011 + .010 * Math.random() + .007 * v]); dev.queue.writeBuffer(db, j * 4, d); } } }
  const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  function draw(f) { // f: eye, dir, fov(세로), t, beat, playing, dt, levels, king:[모습, 크기, 내려침, 다가옴], conductor
    if (lost) throw new Error(lost); const F = nrm(f.dir), R = nrm(X([0, 1, 0], F)), Up = X(F, R), sy = 1 / Math.tan(f.fov / 2), sx = sy * h / w, n = .08, z = 90, A = z / (z - n), e = f.eye; const r0 = [R, Up, F].map((v) => -dot(v, e));
    gd.set([R[0] * sx, Up[0] * sy, F[0] * A, F[0], R[1] * sx, Up[1] * sy, F[1] * A, F[1], R[2] * sx, Up[2] * sy, F[2] * A, F[2], r0[0] * sx, r0[1] * sy, r0[2] * A - n * A, r0[2]], 0); gd.set([...e, 1, ...R, 1 / sx, ...Up, 1 / sy, f.t, f.beat, f.playing, f.dt, ...f.king], 16); gd.fill(0, 36, PC); gd.set(f.levels.length > LV * 4 ? f.levels.subarray(0, LV * 4) : f.levels, 36); gd.fill(0, WN, WN + 68); if (f.way && f.way.k > .01) { const W = f.way.p; let l = 0; W.slice(0, 16).forEach((q, i) => { if (i) l += Math.hypot(q[0] - W[i - 1][0], q[1] - W[i - 1][1]); gd.set([q[0], q[1], l, 0], WN + 4 + i * 4); }); gd.set([Math.min(16, W.length), l, f.way.k, 0], WN); } dev.queue.writeBuffer(gb, 0, gd);
    const c = dev.createCommandEncoder(); { const p = c.beginComputePass(); p.setBindGroup(0, bg); p.setBindGroup(1, bgW); p.setPipeline(cDrop); p.dispatchWorkgroups(Math.ceil(DROPS / 64)); if (!W3) { p.setPipeline(cKing); p.dispatchWorkgroups(Math.ceil(KING / 64)); } p.end(); } if (f.simOnly) { dev.queue.submit([c.finish()]); return; }
    { const p = c.beginRenderPass({ colorAttachments: [{ view: T.v.ms, resolveTarget: T.v.hdr, loadOp: 'clear', storeOp: 'discard', clearValue: [.0045, .0055, .009, 1] }], depthStencilAttachment: { view: T.v.z, depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 1 } }); p.setBindGroup(0, bg); p.setVertexBuffer(0, vb);
      const solids = () => { for (const k of kinds) { const [a, m] = M.parts[k], tot = L[k].length / 16; p.setVertexBuffer(1, ib[k]); if (f.conductor) p.draw(m, tot, a); else { const [c0, c1] = con[k]; if (c0) p.draw(m, c0, a, 0); if (tot > c1) p.draw(m, tot - c1, a, c1); } } };
      if (W3) { p.setPipeline(pSky); p.draw(3); } p.setPipeline(pMirror); solids(); p.setPipeline(pFloor); p.draw(6); p.setBindGroup(1, bgR); p.setPipeline(f.ghost ? pGhost : pSolid); solids(); p.setPipeline(W3 ? pGlow : pKing); p.draw(6, KING); p.setPipeline(pBeam); p.draw(6, NP); p.setPipeline(pDrop); p.draw(6, DROPS); p.end(); }
    const full = (view, pp, b, load = 'clear') => { const p = c.beginRenderPass({ colorAttachments: [{ view, loadOp: load, storeOp: 'store', clearValue: [0, 0, 0, 1] }] }); p.setPipeline(pp); p.setBindGroup(0, b); p.draw(3); p.end(); };
    T.mips.forEach((t, i) => full(T.v.mips[i], pDown, T.down[i])); for (let i = T.mips.length - 2; i >= 0; i--) full(T.v.mips[i], pUp, T.up[i], 'load'); full((f.to || ctx.getCurrentTexture()).createView(), pOut, T.out); dev.queue.submit([c.finish()]); pend++; count++; dev.queue.onSubmittedWorkDone().then(() => { pend--; }, () => { pend = 0; }); }
  async function grab(f) { // 시험용: 화면 대신 그림으로 받는다
    const to = dev.createTexture({ size: [w, h], format: fmt, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }); draw({ ...f, to }); const row = Math.ceil(w * 4 / 256) * 256, b = dev.createBuffer({ size: row * h, usage: U.COPY_DST | U.MAP_READ }), c = dev.createCommandEncoder(); c.copyTextureToBuffer({ texture: to }, { buffer: b, bytesPerRow: row }, [w, h]); dev.queue.submit([c.finish()]); await b.mapAsync(1); const a = new Uint8Array(b.getMappedRange()), o = new ImageData(w, h), sw = fmt.startsWith('bgra'); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * row + x * 4, j = (y * w + x) * 4; o.data[j] = a[i + (sw ? 2 : 0)]; o.data[j + 1] = a[i + 1]; o.data[j + 2] = a[i + (sw ? 0 : 2)]; o.data[j + 3] = 255; } const k = document.createElement('canvas'); k.width = w; k.height = h; k.getContext('2d').putImageData(o, 0, 0); return k.toDataURL('image/jpeg', .92); }
  return { size, draw, spawn, grab, clear() { dev.queue.writeBuffer(db, 0, new Float32Array(DROPS * 12)); }, destroy() { dead = true; try { ctx.unconfigure(); } catch (e) { /* 없어도 된다 */ } dev.destroy(); }, info: ad.info || {}, done: () => dev.queue.onSubmittedWorkDone(), errors: (f) => { dev.onuncapturederror = (e) => f(e.error.message); }, get px() { return [w, h]; }, get count() { return count; }, get busy() { return pend > 1; } };
}
