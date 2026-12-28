/* 停不下来的平衡。一个世界：傍晚的实验台，一只密封的玻璃泡；镜头能一直推进气体里，看见分子。
   台面上的景是用 Blender 渲染好的底片（源文件在 art/）。同一个景渲染两张：一张瓶里没有颜色，一张全是 NO2，
   中间的颜色按光被吸收的规律在着色器里算（Beer-Lambert），所以瓶子的颜色始终等于模型里 NO2 的个数。 */
(() => {
  const { N } = Bal, { max, min, abs, hypot, sin, cos, exp, log, sqrt, round, PI } = Math, L = K.lerp, sm = K.smooth, cl = K.clamp;
  const nb = (s) => `<span style="white-space:nowrap">${s}</span>`, NO2 = 'NO₂', N2O4 = 'N₂O₄';
  const GUESS = ['反应做完了', '反应停住了', '变到两种一样多，就停了', '还在进行，只是看不出来'], SQ = ['比原来浅', '和原来一样', '比原来深'];
  const EQ = Bal.free(25), SLOW = `${round(Bal.REAL / Bal.KB0 / 1e5) * 10} 万倍`;
  const PEN = { join: '#8d2f14', split: '#23486b', ink: '#3a2c20', dim: 'rgba(58,44,32,.62)' };
  let W, G = null, P = {}, TX = {}, IMG = {}, clock = 0;

  /* ---------- 底片：每张景里要紧的点，都是渲染时量出来的（0 到 1，从左上角算） ---------- */
  const PL = {
    hero: { a: 'hero0', b: 'hero1', ar: 16 / 9, c: [0.6415, 0.4789], r: 0.1203, up: 1.70, down: 1.34 },
    two: { a: 'two0', b: 'two1', ar: 16 / 9, l: [0.5127, 0.5762], rt: [0.8504, 0.5777], r: 0.1275, mid: 0.6815 },
    bath: { a: 'bath0', b: 'bath1', i: 'bathi', ar: 16 / 9, c: [0.657, 0.5249], half: 0.2664, top: 0.118, bottom: 0.895, wat: 0.3547 },
    syr: { a: 'syr0', b: 'syr1', rub: 'syrb', rod: 'syrd', ar: 16 / 9, x0: 0.5015, ux: 0.07504, y: 0.4603, cap: 0.4551, half: 0.0826, crop: [0.449, 0.3348, 1, 0.5765] },
    top: { a: 'top', ar: 16 / 9, p: [0.463, 0.1715, 0.8991, 0.8285] },
  };
  const LEN = 2.95, PIS = 0.4, ROD = 2.55, HALF = 0.53;                        // 针筒：气柱原长、活塞厚、推杆露出来多长（和底片里的单位一样）

  /* ---------- 着色器 ---------- */
  const LIN = 'vec3 li(vec3 c){return pow(c,vec3(2.2));}vec3 ga(vec3 c){return pow(max(c,0.),vec3(.4545));}';
  const FIN = 'vec3 fin(vec3 c,vec2 px,vec2 res){vec2 q=px/res-vec2(.56,.5);c*=1.-.55*smoothstep(.30,.95,length(q*vec2(.95,1.05)));c*=mix(.34,1.,smoothstep(-.01,.17,px.y/res.y));c=ga(c);return c+(hash(floor(px))-.5)*.016;}';
  const plateFS = LIN + FIN + `uniform sampler2D tA,tB,tI,tR,tD;uniform vec4 uCam;uniform vec2 uC,uFull;uniform vec4 uCrop,uPis;uniform float uMid,uIce,uSteam,uNight,uMode,uAr,uSoft,uWat,uQ;
vec3 at(sampler2D t,vec2 p){return li(texture2D(t,vec2(p.x,1.-p.y)).rgb);}
vec3 soft(sampler2D t,vec2 p){if(uSoft<=0.)return at(t,p);vec3 s=vec3(0.);for(int i=0;i<9;i++){float a=float(i)*2.4,r=sqrt(float(i)/9.)*uSoft;s+=at(t,p+vec2(cos(a),sin(a)*uAr)*r);}return s/9.;}
void main(){vec2 px=vec2(uv.x,1.-uv.y)*uRes,p=uCam.xy+(px-uCam.zw)*vec2(1.,uAr)*uPis.w;vec2 q=clamp(p,vec2(.001),vec2(.999));vec3 A=soft(tA,q),c=A;const vec3 e=vec3(.0008);
if(uMode<1.5){float s=mix(uC.x,uC.y,smoothstep(uMid-.02,uMid+.02,q.x));vec3 B=soft(tB,q);c=exp(mix(log(A+e),log(B+e),s))-e;if(uIce>0.){vec3 I=at(tI,q);c*=mix(vec3(1.),(I+e)/(A+e),uIce);}}
else if(uMode<2.5){vec2 k=(q-uCrop.xy)/(uCrop.zw-uCrop.xy);if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){float yy=(q.y-uPis.y)/uPis.z,rd=sqrt(max(0.,1.-yy*yy)),x=q.x+rd*.0045,in1=step(abs(yy),.93);
float xp=uPis.x,wd=${(PIS * 0.07504).toFixed(5)},th=xp+wd+${(ROD * 0.07504).toFixed(5)};vec3 g=exp(mix(log(A+e),log(at(tB,k)+e),uC.x))-e;c=g;
if(x>xp&&in1>.5){float w=(x-xp)/wd;if(w<1.){c=at(tR,k)*1.15+vec3(.004);float rib=min(abs(w-.30),abs(w-.70));c*=.45+.55*smoothstep(.02,.07,rib);c+=vec3(.10,.085,.07)*smoothstep(.10,.0,abs(w-.03))*(1.-abs(yy))*.6;}else{c=at(tD,k);c*=.55+.45*smoothstep(1.,1.25,w);}}
if(q.x>.7822&&abs(yy)<.36&&q.x<th)c=at(tD,k);else if(q.x>.7822)c=A;c=mix(A,c,smoothstep(0.,.015,k.x)*smoothstep(0.,.03,k.y)*smoothstep(0.,.03,1.-k.y));}}
if(uSteam>0.){vec2 d=(p-vec2(.657,uWat))/vec2(.25,.36);float h=-d.y;if(h>-.05&&h<1.3&&abs(d.x)<1.3){vec2 n=vec2(d.x*2.3,h*2.0-uTime*.16);n+=.55*vec2(noise(n*1.5+3.),noise(n*1.5+9.));float f=smoothstep(.36,.74,fbm(n+vec2(0.,uTime*-.05)));c=mix(c,vec3(.96,.90,.84),f*uSteam*.60*smoothstep(-.05,.08,h)*smoothstep(1.25,.15,h)*smoothstep(1.2,.55,abs(d.x)));}}
c=mix(c,c*vec3(.30,.36,.56),uNight);if(uMode>2.5)c*=vec3(1.42,1.40,1.36);if(uQ>0.)c*=mix(.12,1.,smoothstep(uQ*.88,uQ*1.24,px.x));gl_FragColor=vec4(fin(c,px,uFull),1.);}`;
  // 气体里面：暖光从右上方来，左边讲台那一块压暗
  const fogFS = LIN + FIN + `uniform vec3 uTint;uniform vec2 uAt;uniform float uA,uS,uQ;
void main(){vec2 px=vec2(uv.x,1.-uv.y)*uRes,p=(px-uAt)/uS;float l=exp(-.95*length(p-vec2(.42,-.62)));vec2 n=p*1.5+vec2(uTime*.02,-uTime*.012);float f=noise(n)*.6+noise(n*2.1+4.)*.4;
float bar=exp(-pow((p.x+.34+p.y*.06)/.13,2.))*.30;vec3 b=vec3(1.05,.88,.70)*uTint;vec3 c=b*(.10+1.02*l*(.80+.42*f))*(1.-bar);c+=vec3(.012,.009,.010);
float m=uQ>0.?mix(.09,1.,smoothstep(uQ*.74,uQ*1.26,px.x)):1.;c*=m;gl_FragColor=vec4(fin(c,px,uRes),1.)*uA;}`;
  // 一张小照片：白边、影子都在这里画
  const photoFS = LIN + `uniform sampler2D tA,tB;uniform vec4 uSrc;uniform vec2 uHalf;uniform float uC1,uEdge,uSh,uRot,uA;
void main(){vec2 p=(vec2(uv.x,1.-uv.y)-.5)*uRes;float s=sin(uRot),k=cos(uRot);p=mat2(k,s,-s,k)*p;vec2 h=uHalf;vec2 d=abs(p)-h;float o=max(d.x,d.y);vec2 sd=max(abs(p-vec2(-uSh*.35,uSh*.5))-h+uSh*.4,0.);float sh=.55*exp(-dot(sd,sd)/(uSh*uSh*.35));
vec4 c=vec4(vec3(.05,.03,.02)*sh,sh);if(o<1.){vec3 w=vec3(.80,.74,.63)*(1.-.18*(p.y/h.y*.5-p.x/h.x*.5));vec3 t=w;vec2 q=abs(p)-h+uEdge;float g0=max(q.x,q.y);if(g0<1.){vec2 u=uSrc.xy+(p/(h-uEdge)*.5+.5)*uSrc.zw;vec2 g=vec2(u.x,1.-u.y);const vec3 e=vec3(.0008);vec3 A=li(texture2D(tA,g).rgb),B=li(texture2D(tB,g).rgb);t=mix(ga(exp(mix(log(A+e),log(B+e),uC1))-e)*.96,w,smoothstep(-.7,.7,g0));}float a=1.-smoothstep(-.5,.7,o);c=mix(c,vec4(t,1.),a);}gl_FragColor=c*uA;}`;
  // 分子：每个分子一块小方片，在里面逐像素求六个瓷球谁在最前面。cen：屏幕位置、缩放、虚化
  const molVS = `attribute vec2 a;attribute vec4 i0,i1,i2,i3,i4,i5,i6;uniform vec2 uRes;varying vec2 p;varying vec4 v1,v2,v3,v4,v5,v6;
void main(){float R=i6.z;p=(a*2.-1.)*R;v1=i1;v2=i2;v3=i3;v4=i4;v5=i5;v6=vec4(i6.xy,i0.w/i0.z,i6.w);vec2 q=i0.xy+vec2(p.x,-p.y)*i0.z;gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0.,1.);}`;
  const molFS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 p;varying vec4 v1,v2,v3,v4,v5,v6;uniform vec3 uFog;
float bz,sz,cov;vec3 bn;float who;
void ball(vec3 c,float r,float id){vec2 d=p-c.xy;float q=length(d),b=v6.z;cov=max(cov,smoothstep(r+b*.75+.02,r-b*.95-.02,q));float h=r*r-q*q;if(h>0.){float z=c.z+sqrt(h);if(z>bz){sz=bz;bz=z;bn=vec3(d,sqrt(h))/r;who=id;}else sz=max(sz,z);}else if(bz<-50.){bn=vec3(d/max(q,.001),.12);if(q<r+b+.05)who=id;}}
void main(){bz=-99.;sz=-99.;cov=0.;bn=vec3(0.,0.,1.);who=0.;vec3 n1=v1.xyz,o1=vec3(v1.w,v2.xy),o2=vec3(v2.zw,v3.x),n2=v3.yzw,o3=v4.xyz,o4=vec3(v4.w,v5.xy);
ball(n1,.98,1.);ball(o1,.90,2.);ball(o2,.90,2.);if(v5.z>.5){ball(n2,.98,3.);ball(o3,.90,4.);ball(o4,.90,4.);}
if(cov<=.003)discard;float paint=v6.x,fog=v6.y,alpha=v6.w,tag=v5.w;
vec3 brown=mix(vec3(.275,.074,.024),vec3(.215,.046,.014),step(1.5,mod(who-1.,2.)+1.)),pale=vec3(.66,.61,.52),blue=vec3(.030,.120,.330);vec3 al=mix(brown,pale,paint);
float mine=tag>.5?(tag<1.5?step(who,2.5):step(2.5,who)):0.;al=mix(al,blue,mine);
vec3 n=normalize(mix(bn,vec3(bn.xy*.8,.75),clamp(v6.z*1.4,0.,.75)));vec3 k=normalize(vec3(.55,.62,.56)),h=normalize(k+vec3(0.,0.,1.)),r=normalize(vec3(-.75,-.25,.25));
float df=clamp((dot(n,k)+.28)/1.28,0.,1.),ao=sz>-50.?mix(.52,1.,smoothstep(.0,.62,bz-sz)):1.;float sp=pow(max(dot(n,h),0.),46.)*.42+pow(max(dot(n,h),0.),9.)*.07,fr=pow(1.-clamp(n.z,0.,1.),3.);
vec3 c=al*(vec3(1.75,1.42,1.08)*df*df*1.05+uFog*.55+vec3(.05,.06,.085))*ao+vec3(1.,.90,.76)*sp*(1.-clamp(v6.z*1.6,0.,.85))*ao+al*vec3(.30,.42,.62)*clamp(dot(n,r),0.,1.)*.55+uFog*fr*.55;
c=mix(c,uFog*.62,fog);c=pow(max(c,0.),vec3(.4545));float A=cov*alpha;gl_FragColor=vec4(c*A,A);}`;

  /* ---------- 分子的戏 ----------
     什么时候合、什么时候拆，由 Bal.gas 一次一次抽签决定。这里只负责挑两个离得近的去合，挑一对去拆，把动作演出来 */
  const BX = [70, 42, 15], AN = 0.38, DN = 1.78, F = 16, ZF = 3.4;   // 盒子大小；1 埃画多长；两个 N 相距多少埃；透视；对焦的深度
  const [OX, OY] = [1.19 * cos(67 * PI / 180), 1.19 * sin(67 * PI / 180)];   // N-O 键长 1.19 埃，夹角 134 度
  const I3 = [0, 1, 2], wrap = (d, m) => d - m * round(d / m), rnd = K.rng(41), norm = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cast = { U: [], P: [], cam: [0, 0, 0], tag: null, log: [], late: [], age: 0, mates: 0 };
  const spin = (k = 1) => [(rnd() - 0.5) * 0.5 * k, (rnd() - 0.5) * 0.5 * k, (rnd() - 0.5) * 1.3 * k], fly = (k) => { const a = rnd() * K.TAU, s = (0.75 + rnd() * 0.6) * k; return [cos(a) * s, sin(a) * s, (rnd() - 0.5) * 0.7 * s]; };
  const pose = () => { const t = rnd() * K.TAU, a = norm([cos(t), sin(t), (rnd() - 0.5) * 0.9]), n = norm([(rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, 1]); return { a, b: norm(cross(n, a)) }; };
  const turn = (o, dt) => {            // 转动，并且轻轻往回拨一点，别让它一直侧着身子
    const n = cross(o.a, o.b), k = 0.9 * (1 - abs(n[2])) * (n[2] < 0 ? -1 : 1), w = [o.w[0] + n[1] * k, o.w[1] - n[0] * k, o.w[2]]; [o.a, o.b].forEach((v) => { const c = cross(w, v); for (const i of I3) v[i] += c[i] * dt; norm(v); });
  };
  const bind = (h, o) => { const p = { h, w: spin(0.7), ...o }; h[0].pair = h[1].pair = p; cast.P.push(p); return p; };
  const seedCast = (n) => {
    cast.U = []; cast.P = []; cast.tag = null; cast.log = []; cast.late = [];
    for (let i = 0; i < N; i++) cast.U.push({ p: BX.map((x) => rnd() * x), v: fly(1), ...pose(), w: spin(), paint: 0, pair: null, since: 5 * rnd(), ex: null });
    for (let i = n; i < N; i += 2) { const h = [cast.U[i], cast.U[i + 1]]; bind(h, { p: h[0].p.slice(), v: fly(0.7), ...pose(), st: 'on', t: 1 + rnd() * 3 }); h[0].paint = h[1].paint = 1; }
  };
  const far2 = (u, v) => { let s = 0; for (const k of I3) { const d = wrap(u.p[k] - v.p[k], BX[k]); s += d * d; } return s; };
  const join = () => {
    const free = cast.U.filter((u) => !u.pair), T = cast.tag, only = T && !T.pair && T.since > 4 ? T : null; let best = 1e9, x, y;   // 你跟着的那个等太久了，就先轮到它
    for (let i = 0; i < free.length; i++) { const u = only || free[i]; for (let j = only ? 0 : i + 1; j < free.length; j++) { const v = free[j]; if (u === v || (u.ex === v && u.since < 6)) continue; const d = far2(u, v) * (0.7 + 0.6 * rnd()); if (d < best) { best = d; x = u; y = v; } } if (only) break; } if (!x) return false;
    const q = I3.map((k) => wrap(x.p[k] - y.p[k], BX[k])), a = norm(q.slice()), d = dot(a, x.b); let b = I3.map((k) => x.b[k] - d * a[k]); if (hypot(...b) < 0.2) b = cross(a, [0.1, 0, 1]); norm(b);
    bind([x, y], { p: I3.map((k) => y.p[k] + q[k] / 2), v: I3.map((k) => (x.v[k] + y.v[k]) * 0.42), a, b, st: 'join', t: 0, q, from: [x, y].map((h) => ({ a: h.a.slice(), b: h.b.slice() })), len: cl(sqrt(far2(x, y)) * 0.42, 0.45, 1.3) }); return true;
  };
  const split = () => { const T = cast.tag, on = cast.P.filter((p) => p.st === 'on' && p.t > 0.9); if (!on.length) return false; const p = T && T.pair && T.pair.st === 'on' && T.pair.t > 5 ? T.pair : on[(rnd() * on.length) | 0]; p.st = 'split'; p.t = 0; return true; };
  // 把一对里的两半摆到该在的地方：d 是两个 N 的距离，e=1 时已经合拢
  const put = (p, d, e) => p.h.forEach((h, i) => { const s = i ? -1 : 1, ta = p.a.map((x) => x * s); for (const k of I3) { const to = ta[k] * d * AN / 2; h.p[k] = p.p[k] + (e < 1 ? L(p.q[k] * s / 2, to, e) : to); }
    if (e >= 1) { h.a = ta; h.b = p.b.slice(); return; } const f = p.from[i], r = e * e * (3 - 2 * e), g = dot(f.b, p.b) < 0 ? -1 : 1; h.a = norm(I3.map((k) => L(f.a[k], ta[k], r) + 1e-4 * k)); const b = I3.map((k) => L(f.b[k], p.b[k] * g, r)), z = dot(h.a, b); h.b = norm(I3.map((k) => b[k] - z * h.a[k])); });
  const told = (p, s) => { const T = cast.tag; if (!T || p.h.indexOf(T) < 0) return; if (s > 0) cast.mates++; cast.log.push({ t: cast.age, s, n: cast.mates }); K.tone(s > 0 ? 392 : 523, 0.16, { type: 'triangle', gain: 0.07 }); };
  const moveCast = (dt, ev) => {
    ev.forEach((x) => cast.late.push(x)); let guard = 30; while (cast.late.length && guard--) { if (!(cast.late[0] > 0 ? join() : split())) break; cast.late.shift(); } if (cast.late.length > 40) cast.late.length = 0; cast.age += dt;
    for (const u of cast.U) { u.since += dt; if (!u.pair) { for (const k of I3) u.p[k] += u.v[k] * dt; turn(u, dt); } u.paint += ((u.pair && u.pair.st !== 'join' ? 1 : 0) - u.paint) * (1 - exp(-dt * 6)); }
    for (let i = cast.P.length; i--;) { const p = cast.P[i]; p.t += dt; for (const k of I3) p.p[k] += p.v[k] * dt;
      if (p.st === 'join') { const e = cl(p.t / p.len); put(p, DN, e * e * (1.6 - 0.6 * e)); if (e >= 1) { p.st = 'on'; p.t = 0; p.h.forEach((h) => { h.since = 0; }); told(p, 1); } continue; }
      turn(p, dt); put(p, p.st === 'on' ? DN * (1 + 0.22 * exp(-5 * p.t) * sin(24 * p.t)) : DN * (1 + 0.28 * p.t * (1 + sin(34 * p.t)) + 0.4 * p.t * p.t), 1);
      if (p.st === 'split' && p.t > 0.55) { cast.P.splice(i, 1); p.h.forEach((h, j) => { const r = fly(0.35), s = j ? -1 : 1; h.v = I3.map((k) => p.v[k] * 0.8 + p.a[k] * s * 0.95 + r[k]); h.w = spin(); h.pair = null; h.since = 0; h.ex = p.h[1 - j]; }); told(p, -1); } }
    const c = cast.cam, T = cast.tag; if (T && W.page === 4) { const o = T.pair || T, k = 1 - exp(-dt * 2.6); for (const i of I3) c[i] += wrap(o.p[i] - (i === 2 ? ZF : 0) - c[i], BX[i]) * k; } else { c[0] += 0.34 * dt; c[1] += 0.12 * sin(clock * 0.2) * dt; c[2] += 0.1 * dt; }
  };
  const paintTag = (u) => { cast.tag = u; cast.age = 0; const on = u.pair && u.pair.st !== 'join'; cast.mates = on ? 1 : 0; cast.log = [{ t: 0, s: on ? 1 : -1, n: cast.mates }]; if (!u.pair) u.since = 0; };
  // 从远到近排好，算出每个分子在屏幕上的位置。lens = { x, y, u：一个单位多少像素 }
  const shots = (lens, S, many) => {
    const out = [], c = cast.cam, w = S.w, h = S.h, add = (p, one) => { const z = K.wrap(p[2] - c[2], BX[2]), k = F / (F + z), s = lens.u * k, a = sm(0, 1.4, z) * sm(BX[2], BX[2] - 2.5, z); if (a < 0.01) return; const dx = wrap(p[0] - c[0], BX[0]) * s, dy = -wrap(p[1] - c[1], BX[1]) * s, W1 = BX[0] * s, H1 = BX[1] * s, R = 2.2 * s, nx = many ? max(0, Math.ceil((w / 2 + abs(lens.x - w / 2)) / W1 - 0.5)) : 0, ny = many ? max(0, Math.ceil((h / 2 + abs(lens.y - h / 2)) / H1 - 0.5)) : 0;
      for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) { const x = lens.x + dx + i * W1, y = lens.y + dy + j * H1; if (x > -R && x < w + R && y > -R && y < h + R) out.push({ x, y, z, s, a, ...one }); } };
    for (const u of cast.U) if (!u.pair || u.pair.st === 'join') add(u.p, { u, paint: u.paint, tag: u === cast.tag ? 1 : 0 });
    for (const p of cast.P) if (p.st !== 'join') add(p.p, { p, paint: (p.h[0].paint + p.h[1].paint) / 2, tag: p.h[0] === cast.tag ? 1 : p.h[1] === cast.tag ? 2 : 0 });
    return out.sort((a, b) => b.z - a.z);
  };
  // 一半的三个球心，相对分子中心，单位是埃
  const atoms = (u, c, o, i) => { const d = I3.map((k) => c ? wrap(u.p[k] - c[k], BX[k]) / AN : 0), a = u.a, b = u.b; for (const k of I3) { const s = k === 2 ? -1 : 1; o[i + k] = d[k] * s; o[i + 3 + k] = (d[k] + a[k] * OX + b[k] * OY) * s; o[i + 6 + k] = (d[k] + a[k] * OX - b[k] * OY) * s; } };
  const CAP = 5200, DATA = new Float32Array(CAP * 28); let MOL = null;
  const makeMol = (g) => { const gl = g.gl, ext = gl.getExtension('ANGLE_instanced_arrays'); if (!ext) return null; const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, molVS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, molFS)); gl.bindAttribLocation(p, 0, 'a'); for (let i = 0; i < 7; i++) gl.bindAttribLocation(p, i + 1, 'i' + i); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); return { p, ext, buf: gl.createBuffer(), res: gl.getUniformLocation(p, 'uRes'), fog: gl.getUniformLocation(p, 'uFog') }; };
  const veil = (S, x) => (S.panel ? L(0.07, 1, sm(S.panel.w * 0.84, S.panel.w * 1.16, x)) : 1);   // 讲台那一块让分子淡下去，字才好读
  let CN = null; const corners = (S) => { const k = `${S.w}x${S.h}`; if (!CN || CN.k !== k) { const q = [...document.querySelectorAll('#bar button')].map((e) => e.getBoundingClientRect()).filter((b) => b.width), n = document.querySelector('#nav .next'), b = n && n.getBoundingClientRect(), R = []; if (q.length) R.push([min(...q.map((e) => e.left)), min(...q.map((e) => e.top)), max(...q.map((e) => e.right)), max(...q.map((e) => e.bottom))]); if (b && b.width) R.push([b.left, b.top, b.right, b.bottom]); CN = { k, R }; } return CN.R; };
  const dim = (S, x, y) => { let a = veil(S, x); for (const b of corners(S)) a *= L(0.22, 1, sm(S.rem * 0.6, S.rem * 3, hypot(max(b[0] - x, 0, x - b[2]), max(b[1] - y, 0, y - b[3])))); return a; };   // 图标和“继续”后面也淡下去
  const drawMol = (lens, S, alpha, fog) => {
    const gl = G.gl, list = shots(lens, S, true), n = min(CAP, list.length), D = DATA; for (let k = 0, i = 0; k < n; k++, i += 28) { const o = list[k + list.length - n], z = o.z, sc = o.s * AN, bl = min(1.5, abs(z - ZF) * 0.115 + (z < ZF ? (ZF - z) * 0.12 : 0)) * AN * lens.u * 0.62; D[i] = o.x; D[i + 1] = o.y; D[i + 2] = sc; D[i + 3] = bl;
      if (o.u) { atoms(o.u, null, D, i + 4); D[i + 22] = 0; } else { atoms(o.p.h[0], o.p.p, D, i + 4); atoms(o.p.h[1], o.p.p, D, i + 13); D[i + 22] = 1; } D[i + 23] = o.tag; D[i + 24] = o.paint; D[i + 25] = 1 - exp(-max(0, z - ZF) * 0.105); D[i + 26] = (o.u ? 2.35 : 3.4) + bl / sc; D[i + 27] = alpha * o.a * dim(S, o.x, o.y); }
    gl.useProgram(MOL.p); gl.uniform2f(MOL.res, S.w, S.h); gl.uniform3fv(MOL.fog, fog); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindBuffer(gl.ARRAY_BUFFER, MOL.buf); gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, n * 28), gl.DYNAMIC_DRAW); for (let i = 1; i < 8; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 112, (i - 1) * 16); MOL.ext.vertexAttribDivisorANGLE(i, 1); } MOL.ext.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, n); for (let i = 1; i < 8; i++) { MOL.ext.vertexAttribDivisorANGLE(i, 0); gl.disableVertexAttribArray(i); }
  };
  // 没有 WebGL 时：用画好的小瓷球一颗一颗贴上去
  const balls = {}; const ballOf = (col) => { if (balls[col]) return balls[col]; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 96; const g = x.createRadialGradient(60, 34, 4, 50, 46, 52); g.addColorStop(0, K.mix(col, '#fff3df', 0.5)); g.addColorStop(0.35, col); g.addColorStop(1, K.mix(col, '#1a0c06', 0.62)); x.fillStyle = g; x.beginPath(); x.arc(48, 48, 46, 0, 7); x.fill(); return (balls[col] = c); };
  const drawMol2D = (c, lens, S, alpha) => { const A = new Float32Array(18); for (const o of shots(lens, S, false)) { const sc = o.s * AN, k = o.u ? 3 : 6; if (o.u) atoms(o.u, null, A, 0); else { atoms(o.p.h[0], o.p.p, A, 0); atoms(o.p.h[1], o.p.p, A, 9); } c.globalAlpha = alpha * o.a * dim(S, o.x, o.y) * exp(-max(0, o.z - ZF) * 0.12); I3.concat(3, 4, 5).slice(0, k).map((i) => ({ i, z: A[i * 3 + 2] })).sort((a, b) => a.z - b.z).forEach(({ i }) => { const r = (i % 3 ? 0.9 : 0.98) * sc, col = o.tag === (i < 3 ? 1 : 2) ? '#2f5f9e' : o.paint > 0.5 ? '#d6cfc0' : '#94451f'; c.drawImage(ballOf(col), o.x + A[i * 3] * sc - r, o.y - A[i * 3 + 1] * sc - r, 2 * r, 2 * r); }); } c.globalAlpha = 1; };

  /* ---------- 版面：镜头对着底片的哪一点、放在屏幕哪里、底片画多宽 ---------- */
  const stripR = (S) => { const s = S.safe, m = S.rem, w = min(s.w * 0.94, m * 27), h = m * (S.portrait ? 2.1 : 2.5); return { x: s.x + (s.w - w) / 2, y: s.y + s.h - h - m * 1.75, w, h }; };
  const diaryR = (S) => { const s = S.safe, m = S.rem, h = min(m * (S.portrait ? 5.6 : 6.4), s.h * 0.36); return { x: s.x, y: s.y + s.h - h, w: s.w, h }; };
  const stripH = (S) => min(S.rem * (S.portrait ? 6.2 : 7.4), S.safe.h * 0.34);
  const CAM = {
    wide: (S) => { const s = S.safe, h = PL.hero, a = stripR(S).y - s.y - S.rem * 0.7, R = max(24, min(a / (h.up + h.down), s.w * 0.37)); return { px: h.c[0], py: h.c[1], X: s.x + s.w / 2, Y: s.y + (a - (h.up + h.down) * R) / 2 + h.up * R, pw: R / h.r }; },
    near: (S) => { const s = S.safe, h = PL.hero, X = s.x + s.w / 2, R = max(30, min(s.h * 0.42, s.w * 0.45, S.panel ? (X - S.panel.w * 0.95) * h.r / 0.233 : 1e9)); return { px: h.c[0], py: h.c[1], X, Y: s.y + s.h * 0.56, pw: R / h.r }; },   // 窗户的左边别伸到讲台底下
    quiz: (S) => { const s = S.safe, h = PL.hero, R = S.portrait ? max(30, min(s.h * 0.30, s.w * 0.4)) : min(s.h * 0.42, s.w * 0.42); return { px: h.c[0], py: h.c[1], X: s.x + s.w * (S.portrait ? 0.5 : 0.56), Y: s.y + s.h * (S.portrait ? 0.56 : 0.68), pw: R / h.r }; },
    cover: (S) => { const h = PL.hero, R = S.h * 0.296; return { px: h.c[0], py: h.c[1], X: S.w * 0.5, Y: S.h * 0.555, pw: R / h.r }; },   // 首页窗景用：整只瓶子都在画面里
    two: (S) => { const s = S.safe, t = PL.two, R = max(20, min(s.w / 4.75, s.h / 3.6)); return { px: t.mid, py: t.l[1], X: s.x + s.w / 2, Y: s.y + s.h * 0.5 + R * 0.25, pw: R / (t.r * 0.985) }; },
    bath: (S) => { const s = S.safe, b = PL.bath, th = S.rem * (S.portrait ? 3.4 : 4.6), hh = s.h - stripH(S) - S.rem * 0.9, pw = max(120, min((s.w - th) / (2 * b.half), hh / ((b.bottom - b.top) / b.ar))); return { px: b.c[0], py: b.top, X: s.x + (s.w - th) / 2, Y: s.y + (hh - pw * (b.bottom - b.top) / b.ar) / 2, pw }; },
    syr: (S) => { const s = S.safe, y = PL.syr, pw = max(160, s.w / 0.55); return { px: y.cap, py: y.y, X: s.x + s.w * 0.005, Y: s.y + s.h * (S.portrait ? 0.30 : 0.36), pw }; },
    chart: (S) => { const s = S.safe, p = PL.top.p, k = S.portrait ? 1.03 : 1, pw = max(100, min(s.w * k / (p[2] - p[0]), s.h * k / ((p[3] - p[1]) / PL.top.ar))); return { px: (p[0] + p[2]) / 2, py: (p[1] + p[3]) / 2, X: s.x + s.w / 2, Y: s.y + s.h / 2, pw }; },
    beans: (S) => { const a = CAM.chart(S); a.Y -= S.portrait ? 0 : S.rem * 0.2; return a; },
  };
  const camNow = (S) => { const to = CAM[W.view](S), f = W.camFrom, e = K.ease.io(cl(W.mix)); if (!f || e >= 1) return to; const o = {}; for (const k in to) o[k] = k === 'pw' ? exp(L(log(f.pw), log(to.pw), e)) : L(f[k], to[k], e); return o; };
  const lens = (S) => { const s = S.safe, low = W.on.diary * (diaryR(S).h + S.rem * 0.6), h = s.h - low, u1 = max(34, min(s.w, s.h) / (S.portrait ? 7.8 : 9)), z = cl((W.q - 0.42) / 0.58); return { x: s.x + s.w / 2, y: s.y + h / 2, u: 15 * exp(log(u1 / 15) * z), u1 }; }, inner = (q) => 15 * exp(log(lens(K.S).u1 / 15) * cl((q - 0.42) / 0.58));   // inner：推到 q 时，分子一个单位画多少像素
  // 换镜头。同一张底片就推拉过去；换底片时灯先暗下来，暗的时候换
  const look = (plate, view, sec = 1.3) => {
    const S = K.S; W.want = { plate, view }; if (W.plate === plate || !W.plate) { W.camFrom = W.plate ? camNow(S) : null; W.plate = plate; W.view = view; W.mix = 0; K.to(W, { mix: 1 }, sec); if (W.dark > 0) K.to(W, { dark: 0 }, 0.5); return; }
    K.to(W, { dark: 1 }, 0.38, () => { if (W.dark < 1) return; W.plate = W.want.plate; W.view = W.want.view; W.camFrom = null; W.mix = 1; K.to(W, { q: W.qGoal || 0 }, 0.01); W.q = W.qGoal || 0; K.to(W, { dark: 0 }, 0.6); }, K.ease.lin);
  };
  const show = (o) => { const to = {}; for (const k in W.on) to[k] = o[k] || 0; K.to(W.on, to, 0.7); };
  const dive = (q, sec) => { W.qGoal = q; K.to(W, { q }, sec, null, K.ease.lin); };

  /* ---------- 画：底片、气体、分子 ---------- */
  const pack = (c) => [c.px, c.py, c.X, c.Y];
  const near = (q) => { const z = cl(q / 0.6); return exp(2.5 * z * z * (1.6 - 0.6 * z)); }, heroCam = (S) => { const c = camNow(S); return { ...c, pw: c.pw * near(W.q) }; };   // near：还在瓶外时，镜头推近了几倍
  const plates = (S) => {
    const p = PL[W.plate], c = W.plate === 'hero' ? heroCam(S) : camNow(S), x = PL.syr, T = TX, base = { uCam: pack(c), uAr: p.ar, uPis: [0, 0, 1, 1 / c.pw], uFull: [S.w, S.h], uCrop: [0, 0, 1, 1], uC: [0, 0], uMid: 2, uIce: 0, uSteam: 0, uNight: 0, uSoft: 0, uWat: 0, uMode: 0, uQ: S.panel ? S.panel.w : 0, tA: T[p.a], tB: T[p.b || p.a], tI: T.bathi, tR: T.syrb, tD: T.syrd };
    if (W.plate === 'hero') Object.assign(base, { uC: [W.s, W.s], uNight: W.night, uSoft: W.night * 0.0014 }); if (W.plate === 'two') Object.assign(base, { uC: [W.two.sa, W.two.sb], uMid: p.mid });
    if (W.plate === 'bath') Object.assign(base, { uC: [W.sb, W.sb], uIce: sm(12, 7.5, W.water), uSteam: sm(31, 45, W.water), uWat: p.wat }); if (W.plate === 'syr') Object.assign(base, { uMode: 2, uCrop: x.crop, uC: [W.ss, W.ss], uPis: [x.x0 + LEN * W.syr.V * x.ux, x.y, x.half, 1 / c.pw] }); if (W.plate === 'top') base.uMode = 3;
    G.draw(P.plate, {}, base, false);
  };
  const plates2D = (c, S) => {
    const p = PL[W.plate], m = W.plate === 'hero' ? heroCam(S) : camNow(S), at = (r) => [m.X + (r[0] - m.px) * m.pw, m.Y + (r[1] - m.py) * m.pw / p.ar, (r[2] - r[0]) * m.pw, (r[3] - r[1]) * m.pw / p.ar], full = at([0, 0, 1, 1]), im = (k, a, r) => { c.globalAlpha = a; c.drawImage(IMG[k], ...(r || full)); c.globalAlpha = 1; };
    c.fillStyle = '#0d0a09'; c.fillRect(0, 0, S.w, S.h); const ex = full[0] + full[2], ey = full[1] + full[3], put = (k, a) => { const I = IMG[k], iw = I.width, ih = I.height, xs = [[0, 2, 0, full[0] + 1], [0, iw, full[0], full[2]], [iw - 2, 2, ex - 1, S.w - ex + 1]], ys = [[0, 2, 0, full[1] + 1], [0, ih, full[1], full[3]], [ih - 2, 2, ey - 1, S.h - ey + 1]]; im(k, a); c.globalAlpha = a; xs.forEach((q, i) => ys.forEach((b, j) => { if ((i !== 1 || j !== 1) && q[3] > 1 && b[3] > 1) c.drawImage(I, q[0], b[0], q[1], b[1], q[2], b[2], q[3], b[3]); })); c.globalAlpha = 1; }, g = (a, b, r) => { put(a, 1); put(b, r); };   // 底片盖不到的边上，用拉长的边补
    if (W.plate === 'hero') g(p.a, p.b, sqrt(W.s)); else if (W.plate === 'top') put(p.a, 1); else if (W.plate === 'bath') { g(p.a, p.b, sqrt(W.sb)); const ice = sm(12, 7.5, W.water); if (ice > 0) { im('bathi', ice); const o = at([0.5203, 0, 0.7549, 1]), rx = o[2] / 2; c.save(); c.beginPath(); c.ellipse(o[0] + rx, m.Y + (0.52 - m.py) * m.pw / p.ar, rx, rx, 0, 0, 7); c.clip(); im(p.b, sqrt(W.sb) * ice); c.restore(); } }   // 冰块那张底片里没有气体，瓶身再染一次
    else if (W.plate === 'two') { put(p.a, 1); const x = m.X + (p.mid - m.px) * m.pw, w = m.pw * 0.05, K2 = 14, cut = (x0, x1, s) => { c.save(); c.beginPath(); c.rect(round(x0), 0, round(x1) - round(x0), S.h); c.clip(); put(p.b, sqrt(s)); c.restore(); }; cut(0, x - w, W.two.sa); cut(x + w, S.w + 1, W.two.sb); for (let i = 0; i < K2; i++) cut(x - w + 2 * w * i / K2, x - w + 2 * w * (i + 1) / K2, L(W.two.sa, W.two.sb, (i + 0.5) / K2)); }
    else { put(p.a, 1); const R = at(p.crop), X = (v) => m.X + (v - m.px) * m.pw, xp = X(p.x0 + LEN * W.syr.V * p.ux), xw = X(p.x0 + (LEN * W.syr.V + PIS) * p.ux), xt = X(p.x0 + (LEN * W.syr.V + PIS + ROD) * p.ux), part = (k, a, x0, x1, y0 = R[1], hh = R[3]) => { c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, hh); c.clip(); im(k, a, R); c.restore(); }, xe = X(0.782); part('syr1', sqrt(min(1, W.ss)), R[0], xp); part('syrb', 1, xp, min(xw, xe)); if (xw < xe) part('syrd', 1, xw, xe); part('syrd', 1, xe, xt, m.Y - p.half * 0.36 * m.pw / p.ar, p.half * 0.72 * m.pw / p.ar); }
    if (W.night) { c.fillStyle = `rgba(10,12,26,${0.6 * W.night})`; c.fillRect(0, 0, S.w, S.h); }
    { const v = c.createLinearGradient(0, 0, 0, S.rem * 5); v.addColorStop(0, 'rgba(9,7,6,.62)'); v.addColorStop(1, 'rgba(9,7,6,0)'); c.fillStyle = v; c.fillRect(0, 0, S.w, S.rem * 5); }
    if (S.panel && S.panel.w && !S.portrait) { const q = S.panel.w, top = W.plate === 'top', x1 = q * (top ? 1.06 : 1.24), v = c.createLinearGradient(q * (top ? 0.7 : 0.88), 0, x1, 0); v.addColorStop(0, 'rgba(9,7,6,.88)'); v.addColorStop(0.5, 'rgba(9,7,6,.5)'); v.addColorStop(1, 'rgba(9,7,6,0)'); c.fillStyle = v; c.fillRect(0, 0, x1, S.h); }   // 纸上左边有刻度，别压暗
  };
  const inside = (S) => {
    const fa = sm(0.34, 0.56, W.q), ma = sm(0.44, 0.62, W.q), l = lens(S), t = Bal.tint(W.s); if (fa <= 0) return; const c = S.ctx;
    if (G) { G.draw(P.fog, {}, { uTint: t, uAt: [S.safe.x + S.safe.w / 2, S.safe.y + S.safe.h / 2], uS: min(S.safe.w, S.safe.h * 1.2), uQ: S.panel ? S.panel.w : 0, uA: fa }); }
    else { const g = c.createRadialGradient(S.w * 0.86, 0, 10, S.w * 0.7, S.h * 0.4, max(S.w, S.h) * 0.8), h = (k) => `rgb(${t.map((v, i) => round(255 * Math.pow(v * [1.05, 0.88, 0.7][i] * k, 0.4545))).join(',')})`; g.addColorStop(0, h(0.8)); g.addColorStop(0.5, h(0.3)); g.addColorStop(1, h(0.07)); c.globalAlpha = fa; c.fillStyle = g; c.fillRect(0, 0, S.w, S.h); c.globalAlpha = 1; if (S.panel) { const d = c.createLinearGradient(0, 0, S.panel.w * 1.2, 0); d.addColorStop(0, `rgba(13,10,9,${0.86 * fa})`); d.addColorStop(0.65, `rgba(13,10,9,${0.8 * fa})`); d.addColorStop(1, 'rgba(13,10,9,0)'); c.fillStyle = d; c.fillRect(0, 0, S.panel.w * 1.2, S.h); } }
    if (ma > 0) { if (G && MOL) drawMol(l, S, ma, [0.62 * t[0], 0.50 * t[1], 0.40 * t[2]]); else drawMol2D(c, l, S, ma); }
  };

  /* ---------- 纸和铅笔 ---------- */
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const card = (c, r, a = 1, m = 16) => { c.save(); c.globalAlpha *= a; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = m * 1.1; c.shadowOffsetX = -m * 0.25; c.shadowOffsetY = m * 0.42; const g = c.createLinearGradient(r.x, r.y + r.h, r.x + r.w, r.y); g.addColorStop(0, '#a89980'); g.addColorStop(0.55, '#cbbb9f'); g.addColorStop(1, '#e6d5b4'); c.fillStyle = g; rr(c, r.x, r.y, r.w, r.h, 3); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(255,246,224,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(r.x + 3, r.y + 0.5); c.lineTo(r.x + r.w - 3, r.y + 0.5); c.stroke(); c.restore(); };
  const ink = (s, k = 1) => { const t = Bal.tint(s), p = [0.80, 0.70, 0.53]; return `rgb(${t.map((v, i) => round(255 * Math.pow(p[i] * v, 0.4545) * k)).join(',')})`; };   // 颜色带：光穿过瓶子落在纸上的颜色
  const knob = (c, x, y, r) => { c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = r * 0.8; c.shadowOffsetX = -r * 0.2; c.shadowOffsetY = r * 0.42; let g = c.createRadialGradient(x + r * 0.35, y - r * 0.45, r * 0.05, x, y, r * 1.05); g.addColorStop(0, '#ffe9b8'); g.addColorStop(0.28, '#d9a552'); g.addColorStop(0.75, '#8a5a22'); g.addColorStop(1, '#4b2c0f'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.shadowColor = 'transparent'; g = c.createLinearGradient(x + r * 0.5, y - r * 0.6, x - r * 0.5, y + r * 0.6); g.addColorStop(0, '#7a4e1e'); g.addColorStop(1, '#f0c877'); c.strokeStyle = g; c.lineWidth = r * 0.13; c.beginPath(); c.arc(x, y, r * 0.62, 0, 7); c.stroke(); c.restore(); };
  const line = (c, pts, col, w, dash) => { if (pts.length < 2) return; c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; if (dash) c.setLineDash(dash); c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.globalAlpha *= 0.35; c.lineWidth = w * 0.4; c.translate(0.7, 0.9); c.stroke(); c.restore(); };
  const tag = (id, t, x, y, o = {}) => K.tag(id, t, x, y, { ...o, op: (o.op === undefined ? 1 : o.op) * (1 - W.dark) });

  // 第 1 页：台面上一条纸。铜块拖到哪儿，瓶子当时的颜色就染到哪儿
  const T1 = 8, tr1 = Bal.trace({ seed: 398, sec: T1 }), knobX = (r, t) => r.x + r.h * 0.5 + (r.w - r.h) * t;
  const drawStrip = (c, S, a) => { const r = stripR(S), m = S.rem, x = knobX(r, W.t1 / T1); c.save(); c.globalAlpha = a; card(c, r, 1, m); const pad = r.h * 0.17, n = 160; for (let i = 0; i < n; i++) { const x0 = r.x + pad + (r.w - 2 * pad) * i / n, x1 = r.x + pad + (r.w - 2 * pad) * (i + 1) / n; if (x0 > x) break; const t = cl((x0 - knobX(r, 0)) / (knobX(r, 1) - knobX(r, 0))) * T1; c.fillStyle = ink(Bal.shade(tr1.when(t).n)); c.fillRect(x0, r.y + pad, min(x1, x) - x0 + 0.7, r.h - 2 * pad); } knob(c, x, r.y + r.h / 2, r.h * 0.46); c.restore(); tag('s0', '刚装好', r.x, r.y + r.h + m * 0.95, { ax: 0, op: a, color: 'var(--ink2)' }); tag('s1', '过了一阵', r.x + r.w, r.y + r.h + m * 0.95, { ax: 1, op: a, color: 'var(--ink2)' }); };

  // 第 4 页：它的日记。上面一道是单独，下面一道是成对
  const drawDiary = (c, S, a) => {
    const r = diaryR(S), m = S.rem, T = cast.tag, y1 = r.y + r.h * 0.30, y2 = r.y + r.h * 0.72, x0 = r.x + m * 3.3, w = r.x + r.w - x0 - m * 0.8, SP = S.portrait ? 12 : 18, sc = w / SP; c.save(); c.globalAlpha = a; card(c, r, 1, m); c.strokeStyle = 'rgba(80,60,40,.28)'; c.lineWidth = 1; [y1, y2].forEach((y) => { c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke(); });
    tag('d0', '单独', r.x + m * 1.75, y1, { op: a, color: PEN.ink }); tag('d1', '成对', r.x + m * 1.75, y2, { op: a, color: PEN.ink });
    if (T) { const now = cast.age, off = max(0, now - SP * 0.86), X = (t) => x0 + (t - off) * sc, pts = []; c.beginPath(); c.rect(x0 - 2, r.y, w + 4, r.h); c.clip(); cast.log.forEach((e, i) => { const y = e.s > 0 ? y2 : y1, end = i + 1 < cast.log.length ? cast.log[i + 1].t : now; if (end < off - 1) return; pts.push([X(e.t) + (i ? sc * 0.10 : 0), y], [X(end) - (i + 1 < cast.log.length ? sc * 0.05 : 0), y]); if (e.s > 0) { const xa = max(X(e.t), x0), xb = X(end), t = `伙伴 ${e.n}`; c.fillStyle = PEN.dim; c.font = `${m * 0.82}px KeKai`; if (xb - xa > c.measureText(t).width * 1.05) { c.textAlign = 'center'; c.fillText(t, (xa + xb) / 2, y2 - m * 0.55); } } });
      line(c, pts, PEN.split, max(2.4, m * 0.15)); const p = pts[pts.length - 1]; if (p) { c.fillStyle = PEN.split; c.beginPath(); c.arc(p[0], p[1], max(4, m * 0.24), 0, 7); c.fill(); } }
    else tag('d2', '还没有选中', x0 + w / 2, (y1 + y2) / 2, { op: a * 0.75, color: PEN.ink });
    c.restore();
  };

  // 第 5 页：方格纸上两条铅笔线
  const T5 = 10, tr5 = Bal.trace({ seed: 398, sec: T5 }), Y5 = 212, MEET = (() => { for (let i = 0; i < tr5.join.length; i++) if (tr5.join[i] <= tr5.split[i]) return i * tr5.dt; return 4; })();
  const TAIL = (() => { const k = round(6 / tr5.dt), av = (A) => A.slice(k).reduce((p, v) => p + v, 0) / (A.length - k); return { n: round(av(tr5.n)), join: round(av(tr5.join)), split: round(av(tr5.split)) }; })();
  const paperR = (S, c = camNow(S)) => { const p = PL.top.p, x = c.X + (p[0] - c.px) * c.pw, y = c.Y + (p[1] - c.py) * c.pw / PL.top.ar; return { x, y, w: (p[2] - p[0]) * c.pw, h: (p[3] - p[1]) * c.pw / PL.top.ar }; };
  const grid = (c, r, m, a) => { c.save(); c.globalAlpha = a; c.strokeStyle = 'rgba(50,72,96,.26)'; c.lineWidth = 1; const g = r.w / 22; c.beginPath(); for (let x = r.x + g; x < r.x + r.w - 2; x += g) { c.moveTo(x, r.y + 1); c.lineTo(x, r.y + r.h - 1); } for (let y = r.y + g; y < r.y + r.h - 2; y += g) { c.moveTo(r.x + 1, y); c.lineTo(r.x + r.w - 1, y); } c.stroke(); c.restore(); };
  const chartR = (S) => { const r = paperR(S), m = S.rem; return { x: r.x + m * 2.3, y: r.y + m * 1.5, w: r.w - m * 3.7, h: r.h - m * (S.portrait ? 3.6 : 4.1) }; };
  const photoR = (S) => { const q = chartR(S), w = q.w * (S.portrait ? 0.36 : 0.35); return { w, h: w * 1.12, x: q.x + q.w - w * 0.98, y: q.y - S.rem * 0.2 }; };
  const drawChart = (c, S, a) => {
    const r = paperR(S), q = chartR(S), m = S.rem, X = (t) => q.x + q.w * t / T5, Y = (v) => q.y + q.h * (1 - v / Y5), t = W.t5; c.save(); c.globalAlpha = a; { const f = photoR(S), x = f.x + f.w / 2, y = f.y + f.h / 2; c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); [[-1, -1], [-1, 1], [1, 1], [1, -1]].forEach(([i, j], k) => { const u = i * f.w / 2, v = j * f.h / 2, px = x + u * cos(-0.035) - v * sin(-0.035), py = y + u * sin(-0.035) + v * cos(-0.035); k ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); c.clip('evenodd'); grid(c, r, m, 1); c.restore(); } c.strokeStyle = PEN.ink; c.lineWidth = max(1.5, m * 0.07); c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x, q.y - m * 0.4); c.lineTo(q.x, q.y + q.h); c.lineTo(q.x + q.w + m * 0.4, q.y + q.h); c.stroke();
    c.fillStyle = PEN.dim; c.font = `${max(13, m * 0.72)}px KeKai`; c.textAlign = 'right'; c.textBaseline = 'middle'; [0, 50, 100, 150, 200].forEach((v) => { c.fillText(v, q.x - m * 0.45, Y(v)); c.beginPath(); c.lineWidth = 1; c.moveTo(q.x - m * 0.2, Y(v)); c.lineTo(q.x, Y(v)); c.stroke(); });
    const pick = (A) => { const o = [], n = Math.floor(t / tr5.dt); for (let i = 0; i <= n; i += 3) o.push([X(i * tr5.dt), Y(A[i])]); return o; }, now = tr5.when(t); const J = pick(tr5.join), B = pick(tr5.split); J.push([X(t), Y(now.join)]); B.push([X(t), Y(now.split)]); line(c, J, PEN.join, max(2.4, m * 0.14)); line(c, B, PEN.split, max(2.4, m * 0.14), [m * 0.5, m * 0.34]);
    c.strokeStyle = 'rgba(58,44,32,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X(t), Y(now.join)); c.lineTo(X(t), q.y + q.h); c.stroke(); [[now.join, PEN.join], [now.split, PEN.split]].forEach(([v, col]) => { c.fillStyle = col; c.beginPath(); c.arc(X(t), Y(v), max(3.5, m * 0.2), 0, 7); c.fill(); }); knob(c, X(t), q.y + q.h, m * 0.72); c.restore();
    tag('cy', '每秒几对', X(1.15), q.y + m * 0.35, { ax: 0, op: a, color: PEN.ink }); tag('cx', '时间', q.x + q.w, q.y + q.h + m * 1.25, { ax: 1, op: a, color: PEN.ink }); tag('cj', '合', X(1.05), Y(tr5.when(0.75).join) - m * 0.35, { ax: 0, op: a * sm(0.9, 1.3, t), color: PEN.join, size: '1.15rem' }); tag('cs', '拆', X(1.55), Y(tr5.when(1.55).split) + m * 1.15, { ax: 0, op: a * sm(1.5, 1.9, t), color: PEN.split, size: '1.15rem' });
  };
  const drawPhoto = (S, a) => { const r = photoR(S), e = r.w * 0.06, s = PL.hero, w = 0.33, sh = r.w * 0.16, box = { x: r.x - sh * 2, y: r.y - sh * 2, w: r.w + sh * 4, h: r.h + sh * 4 }, hs = w * s.ar * (r.h - 2 * e) / (r.w - 2 * e), v = Bal.shade(tr5.when(W.t5).n);
    if (G) G.draw(P.photo, box, { tA: TX.hero0, tB: TX.hero1, uSrc: [s.c[0] - w / 2, s.c[1] - hs * 0.55, w, hs], uHalf: [r.w / 2, r.h / 2], uC1: v, uEdge: e, uSh: sh, uRot: 0.035, uA: a });
    else { const c = S.ctx, I = IMG.hero0; c.save(); c.globalAlpha = a; card(c, r, 1, S.rem); [['hero0', 1], ['hero1', sqrt(v)]].forEach(([k, o]) => { c.globalAlpha = a * o; c.drawImage(IMG[k], (s.c[0] - w / 2) * I.width, (s.c[1] - hs * 0.55) * I.height, w * I.width, hs * I.height, r.x + e, r.y + e, r.w - 2 * e, r.h - 2 * e); }); c.restore(); } };

  // 第 7 页：温度计和一张还在往下记的纸
  const thermoR = (S) => { const c = camNow(S), b = PL.bath, x = c.X + b.half * c.pw + S.rem * (S.portrait ? 1.9 : 2.6), y0 = c.Y + c.pw * (b.top + 0.02) / b.ar, y1 = c.Y + c.pw * (b.bottom - b.top - 0.02) / b.ar; return { x, y: y0, h: y1 - y0, w: S.rem * (S.portrait ? 0.85 : 1.0) }; };
  const TMIN = 5, TMAX = 45, thY = (r, t) => r.y + r.w * 1.35 + (r.h - r.w * 4.1) * (1 - (t - TMIN) / (TMAX - TMIN));   // 不到 0 ℃：太冷时两条线都贴着底，会被看成“停了”
  const drawThermo = (c, S, a) => { const r = thermoR(S), m = S.rem, w = r.w, b = r.y + r.h - w; c.save(); c.globalAlpha = a; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = m * 0.6; c.shadowOffsetX = -m * 0.2; c.shadowOffsetY = m * 0.2; let g = c.createLinearGradient(r.x - w, 0, r.x + w, 0); g.addColorStop(0, '#5f6d74'); g.addColorStop(0.3, '#c9d0cd'); g.addColorStop(0.62, '#f4ecdc'); g.addColorStop(1, '#8c7a62'); c.fillStyle = g; rr(c, r.x - w * 0.62, r.y, w * 1.24, r.h - w, w * 0.6); c.fill(); c.beginPath(); c.arc(r.x, b, w * 0.92, 0, 7); c.fill(); c.shadowColor = 'transparent';
    const y = thY(r, W.water); g = c.createLinearGradient(r.x - w * 0.2, 0, r.x + w * 0.2, 0); g.addColorStop(0, '#6d150c'); g.addColorStop(0.6, '#d0402a'); g.addColorStop(1, '#8f2014'); c.fillStyle = 'rgba(60,40,30,.22)'; c.fillRect(r.x - w * 0.16, r.y + w * 0.6, w * 0.32, b - r.y - w * 0.6); c.fillStyle = g; c.fillRect(r.x - w * 0.16, y, w * 0.32, b - y); g = c.createRadialGradient(r.x + w * 0.2, b - w * 0.25, w * 0.05, r.x, b, w * 0.7); g.addColorStop(0, '#ff9a80'); g.addColorStop(0.35, '#c4351f'); g.addColorStop(1, '#5e0f08'); c.fillStyle = g; c.beginPath(); c.arc(r.x, b, w * 0.66, 0, 7); c.fill();
    c.strokeStyle = 'rgba(40,30,24,.75)'; c.lineWidth = max(1, m * 0.05); for (let t = TMIN; t <= TMAX; t += 5) { const ty = thY(r, t), big = t === TMIN || t === 25 || t === TMAX, l = big ? 0.36 : 0.2; c.beginPath(); c.moveTo(r.x + w * 0.6, ty); c.lineTo(r.x + w * (0.6 - l), ty); c.stroke(); if (big) { c.save(); c.fillStyle = '#f7eee2'; c.shadowColor = 'transparent'; c.lineJoin = 'round'; c.lineWidth = max(3, m * 0.2); c.strokeStyle = 'rgba(28,20,16,.72)'; c.font = `${max(13, m * 0.72)}px KeKai`; c.textBaseline = 'middle'; c.strokeText(t, r.x + w * 1.0, ty); c.fillText(t, r.x + w * 1.0, ty); c.restore(); } } knob(c, r.x, y, m * 0.62); c.restore(); };
  const logR = (S) => { const s = S.safe, h = stripH(S); return { x: s.x, y: s.y + s.h - h, w: s.w, h }; };
  const drawLog = (c, S, a) => { const r = logR(S), m = S.rem, SP = 14, YM = 135, x0 = r.x + m * 2.6, w = r.w - m * 3.6, band = m * 0.55, y0 = r.y + r.h - band - m * 0.75, h = y0 - r.y - m * 0.6, H = W.hist; c.save(); c.globalAlpha = a; card(c, r, 1, m); c.strokeStyle = PEN.ink; c.lineWidth = max(1.2, m * 0.06); c.beginPath(); c.moveTo(x0, r.y + m * 0.5); c.lineTo(x0, y0); c.lineTo(x0 + w, y0); c.stroke(); const X = (i) => x0 + w * (1 - (H.length - 1 - i) * 0.05 / SP), Y = (v) => y0 - h * min(1, v / YM);
    H.forEach((p, i) => { c.fillStyle = ink(p.s); c.fillRect(X(i) - w * 0.05 / SP, y0 + m * 0.18, w * 0.05 / SP + 0.8, band); }); line(c, H.map((p, i) => [X(i), Y(p.j)]), PEN.join, max(2.2, m * 0.12)); line(c, H.map((p, i) => [X(i), Y(p.k)]), PEN.split, max(2.2, m * 0.12), [m * 0.45, m * 0.3]); [['合', PEN.join, 0.30, 0], ['拆', PEN.split, 0.62, 1]].forEach(([t, col, k, d]) => { const y = r.y + r.h * k; c.strokeStyle = col; c.lineWidth = max(2.2, m * 0.12); c.setLineDash(d ? [m * 0.28, m * 0.2] : []); c.beginPath(); c.moveTo(r.x + m * 0.5, y + m * 0.62); c.lineTo(r.x + m * 1.9, y + m * 0.62); c.stroke(); tag('l' + d, t, r.x + m * 1.2, y - m * 0.05, { op: a, color: col }); }); c.setLineDash([]); c.restore(); };

  // 第 8 页：推杆的圆片，和三块颜色
  const syrX = (S, v) => { const c = camNow(S), p = PL.syr; return c.X + (p.x0 + v * p.ux - c.px) * c.pw; }, thumb = (S) => ({ x: syrX(S, LEN * W.syr.V + PIS + ROD), y: camNow(S).Y, r: PL.syr.ux * camNow(S).pw });
  // 圆片：镜头在它左边，所以看见朝左的那一面（椭圆），右边露出一圈厚度，被台灯照亮。推杆从中间伸过来，别盖住它
  const drawThumb = (c, S, a) => {
    const t = thumb(S), h = t.r * 0.62, e = t.r * 0.115, xl = t.x - t.r * 0.05, xr = t.x + t.r * 0.10, y = t.y, k = t.r * 0.196; c.save(); c.globalAlpha = a; c.beginPath(); c.rect(xl - 3 * e, y - 2 * h, 8 * e, 4 * h); c.moveTo(xl - 3 * e, y - k); c.lineTo(xl - 3 * e, y + k); c.lineTo(xl, y + k); c.ellipse(xl, y, e * 0.32, k, 0, PI / 2, -PI / 2, true); c.closePath(); c.clip('evenodd');
    let g = c.createLinearGradient(0, y - h, 0, y + h); [[0, '#f3d3a0'], [0.1, '#d8a868'], [0.38, '#9a7650'], [0.72, '#54463a'], [1, '#2a2524']].forEach((q) => g.addColorStop(...q)); c.fillStyle = g; c.beginPath(); c.moveTo(xl, y - h); c.lineTo(xr, y - h); c.ellipse(xr, y, e, h, 0, -PI / 2, PI / 2); c.lineTo(xl, y + h); c.closePath(); c.fill();
    g = c.createLinearGradient(xl, y - h, xl + e, y + h); [[0, '#8f9299'], [0.22, '#5b5f68'], [0.6, '#363a43'], [1, '#1d1f25']].forEach((q) => g.addColorStop(...q)); c.fillStyle = g; c.beginPath(); c.ellipse(xl, y, e, h, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(214,208,200,.38)'; c.lineWidth = max(1, t.r * 0.012); c.beginPath(); c.ellipse(xl, y, e - 0.5, h - 0.5, 0, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(10,12,16,.45)'; c.lineWidth = max(1.5, t.r * 0.03); c.beginPath(); c.ellipse(xl, y, e * 0.42, k * 1.12, 0, -PI / 2, PI / 2); c.stroke(); c.restore();
  };
  const swR = (S) => { const s = S.safe, m = S.rem, h = m * (S.portrait ? 5.4 : 7), w = min(s.w, m * 25); return { x: s.x + (s.w - w) / 2, y: s.y + s.h - h - m * 0.2, w, h }; };
  const drawSwatch = (c, S, a) => { const r = swR(S), m = S.rem, y = W.syr; c.save(); c.globalAlpha = a; card(c, r, 1, m); const g = m * 0.7, w = (r.w - 4 * g) / 3, h = r.h - g - m * 1.9; [['压之前', y.c0], ['刚压完', y.c1], ['稳定以后', y.c2]].forEach(([t, v], i) => { const x = r.x + g + i * (w + g); if (v == null) { c.strokeStyle = 'rgba(58,44,32,.4)'; c.setLineDash([m * 0.25, m * 0.25]); c.lineWidth = 1.2; c.strokeRect(x, r.y + g, w, h); c.setLineDash([]); } else { c.fillStyle = ink(v); c.fillRect(x, r.y + g, w, h); } tag('w' + i, t, x + w / 2, r.y + r.h - m * 0.95, { op: a * (v == null ? 0.6 : 1), color: PEN.ink }); }); c.restore(); };

  // 第 10 页：两堆豆子
  let BEAN = null; const bean = () => { if (BEAN) return BEAN; BEAN = document.createElement('canvas'); BEAN.width = 96; BEAN.height = 80; const x = BEAN.getContext('2d'); x.translate(48, 40); x.save(); x.shadowColor = 'rgba(20,8,2,.6)'; x.shadowBlur = 7; x.shadowOffsetX = -5; x.shadowOffsetY = 7; const g = x.createRadialGradient(12, -14, 2, 2, -2, 38); g.addColorStop(0, '#f6c9a4'); g.addColorStop(0.16, '#b4492c'); g.addColorStop(0.6, '#7c2516'); g.addColorStop(1, '#3a0e08'); x.fillStyle = g; x.beginPath(); x.moveTo(-32, 2); x.bezierCurveTo(-34, -22, -12, -27, 2, -25); x.bezierCurveTo(24, -24, 35, -10, 31, 6); x.bezierCurveTo(27, 24, 8, 23, 0, 18); x.bezierCurveTo(-10, 24, -30, 22, -32, 2); x.fill(); x.restore(); x.fillStyle = 'rgba(245,226,196,.8)'; x.beginPath(); x.ellipse(-1, 14, 7, 2.6, 0.05, 0, 7); x.fill(); return BEAN; };
  const dishes = (S) => { const r = paperR(S), k = min(r.w * 0.215, r.h * 0.33); return [{ x: r.x + r.w * 0.265, y: r.y + r.h * 0.47, r: k }, { x: r.x + r.w * 0.735, y: r.y + r.h * 0.47, r: k }]; };
  const slot = (d, i, seed) => { const a = i * 2.39996 + seed, q = sqrt((i + 0.6) / 50) * 0.84 * d.r; return { x: d.x + cos(a) * q, y: d.y + sin(a) * q }; };
  const deal = () => { const n = [0, 0]; W.beans.forEach((b) => { b.to = n[b.side]++; }); }, resetBeans = () => { W.pile = { a: 50, b: 0, x: 0, y: 0, k: 0 }; W.beans = Array.from({ length: 50 }, (_, i) => ({ side: 0, from: null, f: 1, r: i * 1.7, lag: 0 })); deal(); };
  const drawBeans = (c, S, a) => { const r = paperR(S), m = S.rem, D = dishes(S), p = W.pile; c.save(); c.globalAlpha = a; D.forEach((d, i) => { c.strokeStyle = PEN.dim; c.lineWidth = max(1.4, m * 0.07); c.beginPath(); for (let t = 0; t <= 64; t++) { const q = t / 64 * K.TAU * 1.02, k = d.r * (1 + 0.012 * sin(q * 3 + i * 2)); c.lineTo(d.x + cos(q) * k, d.y + sin(q) * k); } c.stroke(); tag('b' + i, `${i ? '乙' : '甲'}：${i ? p.b : p.a} 颗`, d.x, d.y - d.r - m * 0.95, { op: a, color: PEN.ink, size: '1.05rem' }); if (p.k) tag('m' + i, `刚搬走 ${i ? p.y : p.x} 颗`, d.x, d.y + d.r + m * 1.0, { op: a, color: PEN.ink }); });
    const im = bean(), z = D[0].r * 0.30; W.beans.forEach((b) => { const to = slot(D[b.side], b.to, b.side), fr = b.from ? slot(D[b.from.side], b.from.to, b.from.side) : to, e = K.ease.io(cl(b.f)), h = sin(PI * e) * (b.from && b.from.side !== b.side ? D[0].r * 0.5 : 0); c.save(); c.translate(L(fr.x, to.x, e), L(fr.y, to.y, e) - h); c.rotate(b.r + e * 0.6); c.drawImage(im, -z / 2, -z * 0.42, z, z * 0.84); c.restore(); }); c.restore(); };
  const carry = () => { const p = W.pile, q = Bal.beans(p.a, p.b); W.beans.forEach((b) => { b.from = { side: b.side, to: b.to }; b.f = 0; }); const pickn = (side, n) => W.beans.filter((b) => b.from.side === side).slice(-n || 99).slice(0, n).forEach((b) => { b.side = 1 - side; }); pickn(0, q.x); pickn(1, q.y); W.beans.sort((a, b) => (a.side === a.from.side ? 0 : 1) - (b.side === b.from.side ? 0 : 1)); deal(); W.beans.forEach((b, i) => { K.to(b, { f: 1 }, 0.7 + (i % 9) * 0.05); }); W.pile = { ...q, k: p.k + 1 }; K.sfx.tap(); };

  /* ---------- 每一页 ---------- */
  const calmGas = (V = 1, c = 25) => { const n = round(N * Bal.free(c, V) / 2) * 2; return Bal.gas({ n, c, V, seed: 11 }); }, micro = () => { if (!W.gas || !cast.U.length) { W.gas = calmGas(); seedCast(W.gas.n); } };
  const enter = (W, page, plate, view, on, q = 0) => { W.page = page; W.night = page === 9 ? W.night : 0; show(on); if (plate === 'hero' && W.plate === 'hero') { const z = abs(W.q - q); if (z > 0.01) dive(q, 0.5 + 2.2 * z); } else W.qGoal = q; look(plate, view, page === 2 ? 1.8 : 1.3); if (W.first) { W.first = false; W.q = q; Object.assign(W.on, { strip: 0, diary: 0, chart: 0, two: 0, bath: 0, syr: 0, beans: 0 }, on); } };
  const guessLine = (ui, g, right, list, yes, no) => { if (g != null) ui.p(g === right ? yes : no(list[g]), 'sub'); };
  const say = { cnt: () => (W.cnt.t > 1.2 ? `进来以后：合了 <b>${W.cnt.j}</b> 对，拆了 <b>${W.cnt.k}</b> 对` : '&nbsp;') };
  const SCENES = [
    { h: '它停了吗？', min: 2, say: '先不要解释。请一个学生慢慢拖铜块，全班盯着瓶子，也看纸条上留下的颜色：前一小段明显变浅，后面一长段一模一样。问：“后来它停了吗？你怎么知道？”只收集说法，不评价。NO₂ 有毒，这个实验只在屏幕上看，不要自己制备。画面的时间放慢了约七十万倍，真实的反应一眨眼都不到就稳定了。',
      enter: (W) => { W.t1 = 0; enter(W, 1, 'hero', 'wide', { strip: 1 }); },
      ui: (ui) => { const p = ui.p('密封的瓶子里，刚装进红棕色的气体。按住纸条上的铜块往右拖，让时间往前走。'); let end; ui.tasks([{ text: '拖到头，看颜色怎么变', after: '先变浅，后来就不变了', test: (W) => W.t1 > T1 - 0.15, done: () => { p.hidden = true; end.hidden = false; ui.reveal(end); } }]); end = ui.p(`纸条后面一大段，颜色一模一样。<b>${nb('瓶子里面，')}${nb('也停下来了吗？')}</b>`); end.hidden = true; ui.p(`时间放慢了约 ${SLOW}。气体有毒，别自己做。`, 'sub'); } },
    { h: `为什么${nb('不再变了？')}`, min: 2, say: '让每个人都选一个，可以在黑板角上记下各项人数，最后一页再回来看。选“反应停住了”和“反应做完了”的人通常最多，这很正常。不要在这里公布答案。',
      enter: (W) => { micro(); enter(W, 2, 'hero', 'near', {}); },
      ui: (ui) => { ui.p(`红棕色的是 ${NO2}。两个 ${NO2} 能合成一个 ${N2O4}，它没有颜色，所以瓶子变浅了。${nb('后来呢？')}${nb('先猜一个。')}`); ui.guess('stop', GUESS); } },
    { h: '钻进去看看', min: 3, say: '这是整节课最重要的一页，慢慢推。穿过玻璃，先是一片琥珀色的雾，然后分子一个个露出来。进去以后先安静看十秒，再请学生说看见了什么：有的撞到一起变成灰白的一对，有的一对自己散开，又变回棕色。然后看讲台上的两个数一起往上跳。最后一定要退回瓶外看一眼：颜色一点没动。分子画得比真实的挤，也比真实的慢得多。',
      enter: (W) => { micro(); W.cnt = { t: 0, j: 0, k: 0 }; enter(W, 3, 'hero', 'near', {}); },
      ui: (ui) => { ui.slider({ label: '靠近', min: 0, max: 1, step: 0.005, get: (W) => (W.page === 3 ? W.q : 0), fmt: (v) => (v < 0.36 ? `放大 ${Number(near(v).toFixed(1))} 倍` : v < 0.53 ? '穿过玻璃' : `放大 ${Number((4000 * inner(v) / lens(K.S).u1).toPrecision(1))} 万倍`), on: (v, W) => { K.stop(W); W.mix = 1; W.dark = 0; W.qGoal = W.q = v; } });
        ui.tasks([{ text: '往右推到底，钻进气体里', after: '棕色的是单个，灰白的是一对', test: (W) => W.page === 3 && W.q > 0.97 }, { text: '看一会儿，再退出来比颜色', after: '外面一点没变，里面一刻没停', test: (W) => W.page === 3 && W.cnt.t > 4 && W.q < 0.12 }]); ui.live(say.cnt); } },
    { h: '盯住一个', min: 3, say: '请学生自己挑一个点下去，它会涂上蓝釉，镜头跟着它走，下面的纸条替它记日记。等的时候让大家猜：下一次是合还是拆？谁也说不准，这正是随机。换过两次伙伴以后问：这一个忙成这样，瓶子里别的分子呢？为什么总数不变？等得太久时它会先轮到，这一点写在“关于这节课”里。',
      enter: (W) => { micro(); cast.tag = null; cast.log = []; cast.mates = 0; enter(W, 4, 'hero', 'near', { diary: 1 }, 1); }, leave: () => { cast.tag = null; },
      ui: (ui) => { const p = ui.p(`点一个分子，给它涂上蓝釉，${nb('然后跟着它走。')}`); let end, tip; ui.tasks([{ text: '点中一个分子', after: '就是它了，下面是它的日记', test: () => !!cast.tag, hold: 0 }, { text: '一直跟到它换过一次伙伴', after: '换了新伙伴，它还没停', test: () => cast.mates > 1 && !!cast.tag, done: () => { p.hidden = tip.hidden = true; end.hidden = false; ui.reveal(end); } }]); end = ui.p(`一会儿单独，一会儿成对，伙伴也总在换。瓶里<b>每一个</b>都这么忙，${nb('可两种的总数几乎不变。')}`); end.hidden = true; tip = ui.p(`什么时候合、什么时候拆，${nb('谁也说不准。')}${nb('等等看。')}`, 'sub'); } },
    { h: '数一数，谁更快', min: 3, say: '横着是时间，竖着是每秒发生几对。先请学生说红线（合）为什么一开始最高，约 200 对：全是单个的 NO₂，碰上的机会多。蓝线（拆）为什么从零开始：一对都还没有，没得拆。两条线碰到一起以后，追问两遍：它们是零吗？这时两种气体一样多吗？这两问正是最常见的两个误解。正反应就是“合”，逆反应就是“拆”。线会抖，是因为只跟踪了 600 个。',
      enter: (W) => { W.t5 = 0; enter(W, 5, 'top', 'chart', { chart: 1 }); },
      ui: (ui) => { const p = ui.p(`回到刚装好的时候。往右拖铜块，${nb('数每秒合几对、')}${nb('拆几对。')}`); ui.live((W) => { const o = tr5.when(W.t5); return `每秒<span style="color:#f0a184">合 ${round(o.join)} 对</span>，<span style="color:#a9c9e8">拆 ${round(o.split)} 对</span>`; }); let end, two;
        ui.tasks([{ text: '拖到两条线碰到一起', after: '碰上了：一样快', test: (W) => W.t5 >= MEET, hold: 0.15 }, { text: '拖到头，看线掉到零没有', after: '没有掉到零', test: (W) => W.t5 > T5 - 0.15, done: () => { p.hidden = true; end.hidden = two.hidden = false; ui.reveal(two); } }]);
        end = ui.p(`${nb(`2${NO2} ⇌ ${N2O4}`)}，${nb('合是正反应，')}${nb('拆是逆反应。')}${nb('两边一样快，')}${nb('颜色就不动了，')}${nb('这叫<b>化学平衡</b>。')}`); two = ui.p(`一样快，不是一样多：这时 ${NO2} ${nb(`约 ${round(TAIL.n / 10) * 10} 个`)}，${N2O4} ${nb(`约 ${round((N - TAIL.n) / 20) * 10} 个`)}。`); end.hidden = two.hidden = true; } },
    { h: '从另一头开始呢？', min: 2, say: '先问：右边这瓶几乎没有颜色，等一会儿会变成什么样？会停在哪儿？再按“开始”。左瓶一路变浅，右瓶一路变深，停在同一个颜色上。再请学生自己换一个起点试一次。两瓶里氮原子和氧原子的总数是一样的，温度也一样，这是它们终点相同的前提。',
      enter: (W) => { W.two = { go: false, t: 0, from: 1, runs: [], sa: 1, sb: 0, a: null, b: null }; enter(W, 6, 'two', 'two', { two: 1 }); },
      ui: (ui, W) => { ui.p(`两瓶原子一样多。左瓶从全是 ${NO2} 开始，右瓶的起点你来定。`); let b; const reset = (W) => { const t = W.two; t.go = false; t.t = 0; t.a = t.b = null; b.disabled = false; b.textContent = '开始'; };
        ui.slider({ label: '右瓶一开始成对的', min: 0, max: 100, step: 5, get: (W) => W.two.from * 100, fmt: (v) => `${v}%`, on: (v, W) => { W.two.from = v / 100; reset(W); } });
        b = ui.buttons([{ text: '开始', on: (W) => { const t = W.two; if (t.go && t.t < 7) return; if (t.go) { reset(W); return; } t.go = true; t.t = 0; t.a = Bal.gas({ n: N, seed: 5 }); t.b = Bal.gas({ n: round(N * (1 - t.from) / 2) * 2, seed: 9 }); b.disabled = true; } }])[0]; W.two.over = () => { b.disabled = false; b.textContent = '再来一次'; };
        ui.tasks([{ text: '让右瓶从全部成对开始', after: '它越变越深，停在同一个颜色', test: (W) => W.two.runs.some((x) => x > 0.94) }, { text: '换一个起点，再试一次', after: '起点不同，终点一样', test: (W) => W.two.runs.some((x) => W.two.runs.some((y) => abs(x - y) > 0.15)) }]); } },
    { h: '打扰它一下', min: 3, say: '先让学生预测，再拖。升温时盯住两条线：两条都往上跳，但蓝线（拆）跳得更高，中间张开一道口子，颜色就在这时变深；过一会儿两条线又合在一起，停在更高的地方。降温反过来：两条都往下掉，拆掉得更多。冷的时候什么都慢，要等十几秒，这段慢本身就值得看；线低了，但没有到零。容易说错的一句是“升温让逆反应变快、正反应变慢”，请对着线纠正。合成是放热的，所以升温往吸热的那一边（拆）走。',
      enter: (W) => { W.water = 25; W.b7 = Bal.bath({ c: 25, seed: 11 }); W.acc7 = 0; W.hist = []; const same = (b) => b.calm() && abs(b.join - b.split) < 0.8 && abs(b.g.n / N - EQ) < 0.01; for (let i = 0; i < 280 || (i < 6000 && !same(W.b7)); i++) tick7(W, 0.05); W.sb = Bal.shade(W.b7.g.n); enter(W, 7, 'bath', 'bath', { bath: 1 }); },
      ui: (ui) => { const p = ui.p(`瓶子泡在水里，正平衡着。拖动温度计上的铜块，${nb('改变水温。')}`); ui.live((W) => `水温 <b>${round(W.water)} ℃</b>，每秒合 ${round(W.b7.join)} 对，拆 ${round(W.b7.split)} 对`); let end;
        ui.tasks([{ text: '升到 40 ℃ 以上，等两条线再合上', after: '变深了：两边都快，拆快得更多', test: (W) => W.water >= 40 && W.b7.calm(), hold: 0.5 }, { text: '降到 10 ℃ 以下，等十几秒', after: '变浅了：两边都慢，拆慢得更多', test: (W) => W.water <= 10 && W.b7.calm(), hold: 0.5 }], () => { p.hidden = true; end.hidden = false; ui.reveal(end); }); end = ui.p(`合放热，拆吸热，所以升温时拆快得更多。${nb('等到又一样快，')}便是${nb('<b>新的平衡</b>。')}`); end.hidden = true; } },
    { h: `压一下，${nb('颜色会怎样？')}`, min: 3, say: '这一页专治一个老误会：“加压，平衡往合的方向移动，所以颜色变浅。”先让学生猜，再推。推到一半时松手前先停住，看“刚压完”那一格；松手后再看“稳定以后”那一格。变浅了一点，但比原来深。请学生说清两件事：变深是因为挤紧了，变浅一点是因为合得更快、少了一些 NO₂。想再来一次，把推杆拉回原处，三块颜色会清空重来。真实情况下这两步挤在百万分之几秒里，眼睛分不开。这里说的是从侧面看，而且温度不变。',
      enter: (W) => { W.g8 = calmGas(); W.syr = { V: 1, was: 1, hold: false, wait: 0, run: 0, soft: 0, lock: false, c0: null, c1: null, c2: null }; W.syr.c0 = W.ss = Bal.shade(W.g8.n); enter(W, 8, 'syr', 'syr', { syr: 1 }); },
      ui: (ui) => { const box = K.h('div'), root = ui.el; ui.el.append(box); const part = (fn) => { box.innerHTML = ''; ui.el = box; fn(); ui.el = root; };
        const go = () => part(() => { const g = K.mem('press'); const p = ui.p(`你猜：<b>${SQ[g]}</b>。按住推杆往里推，先别松手。`); let end; ui.tasks([{ text: '推到一半', after: '挤紧了，颜色一下变深', test: (W) => W.syr.V < HALF, hold: 0.2, done: () => { p.innerHTML = `按住的时候，反应先等着。${nb('松开手，它才继续。')}`; } }, { text: '松手，看颜色往哪边走', after: '合得更快，又变浅了一点', test: (W) => W.syr.c2 != null, hold: 0, done: () => { p.innerHTML = `${g === 2 ? '你猜对了：' : ''}最后<b>还是比原来深</b>。`; end.hidden = false; ui.reveal(end); } }]); end = ui.p(`平衡会朝减弱这个改变的${nb('方向移动，')}${nb('这是<b>勒夏特列原理</b>。')}${nb('只是减弱，')}${nb('不会抵消。')}`); end.hidden = true; });
        if (K.mem('press') != null && W.seen8) go(); else part(() => { ui.p(`同样的气体，换到针筒里。${nb('温度不变，')}把它压到一半，${nb('等它重新稳定。')}${nb('最后的颜色：')}`); const d = K.h('div', { role: 'group' }); box.append(d); SQ.forEach((t, i) => d.append(K.h('button.pick', { type: 'button', onclick: () => { K.sfx.pick(); K.mem('press', i); W.seen8 = true; go(); } }, t))); }); } },
    { h: `先不看瓶子，${nb('想一想')}`, min: 3, say: '画面里没有可拖的东西了，要靠刚才看到的来推。答错先看解释，再选一次。第三题换了一个和化学反应无关的情境：密闭水杯里，蒸发和凝结也在一样快地进行。第二题答完，瓶子会变成正确的颜色。',
      enter: (W) => { micro(); W.night = 0; W.s9 = Bal.free(5); enter(W, 9, 'hero', 'quiz', {}); K.to(W, { night: 1 }, 1.6); }, leave: (W) => { K.to(W, { night: 0 }, 0.8); W.s9 = null; },
      ui: (ui) => ui.quizzes([
        { q: `有人说：“到了平衡，${nb('正反应的速率就是零。”')}`, options: [{ t: '对，颜色都不变了', why: '颜色不变的时候，你在里面看到分子还在合、还在拆。' }, { t: '不对，正、逆反应一样快，都不是零', ok: true, why: '两条线碰到一起以后，一直停在每秒四十来对，没有掉到零。' }, { t: '不对，正反应还是快一点', why: `要是合得快一点，${N2O4} 会越来越多，颜色就会接着变浅。` }] },
        { q: '把这只瓶子从冰水拿进热水，等它稳定。瓶里怎样了？', after: (W) => { K.to(W, { s9: Bal.free(45) }, 2.2); }, options: [{ t: '合变慢，拆变快，颜色变深', why: '升温时两条线都往上跳，合也变快了，只是没有拆快得多。' }, { t: '两边都变快，拆快得更多，颜色变深', ok: true, why: `拆得更快，${NO2} 就变多，颜色变深，直到又一样快。` }, { t: '两边一样变快，颜色不变', why: '要是一样变快，颜色确实不会动。可刚才升温，颜色明显变深了。' }] },
        { q: '半杯水盖严了放几天，水面不再下降。这时杯子里：', options: [{ t: '水不再蒸发了', why: '水分子照样往外跑。水面不降，是因为有东西补了回来。' }, { t: '还在蒸发，也在凝结，一样快', ok: true, why: '跑出去多少，就回来多少。看着不动，其实没停。' }, { t: '水和水汽一样多', why: '一样快不是一样多。杯里的水明明比水汽多得多。' }] }]) },
    { h: '讲给一个人听', min: 3, say: '先请两个学生用自己的话讲：颜色为什么不变？再回头看黑板角上的投票。然后真的拿豆子做：甲每次搬走自己那堆的一半，乙同时搬走自己那堆的三分之一，除不尽就四舍五入。从 50 和 0 开始，搬两次就到 20 和 30，之后每次各搬 10 颗，堆不变，手不停，两堆也不一样多。可以再从 0 和 50 开始，会停在 19 和 31，只差一颗，那是四舍五入造成的。',
      enter: (W) => { resetBeans(); enter(W, 10, 'top', 'beans', { beans: 1 }); }, free: true,
      ui: (ui) => { ui.p(`颜色不变，是因为合和拆<b>${nb('一样快')}</b>，${nb('谁也没停。')}`); guessLine(ui, K.mem('stop'), 3, GUESS, '你一开始就猜对了。现在能说出为什么了。', (g) => (g === GUESS[2] ? `你一开始猜“两种一样多”。${nb('可那时是 280 个对 160 个。')}` : `你一开始猜“${g}”。现在你会怎么说？`)); ui.p('找个人，拿 50 颗豆子试：甲每次搬走自己的一半，乙<b>同时</b>搬走自己的三分之一。堆什么时候不变？手停了吗？'); let busy = 0; ui.buttons([{ text: '同时搬一次', on: () => { if (clock < busy) return; busy = clock + 1.1; carry(); } }, { text: '重来', on: () => { resetBeans(); } }]); } },
  ];

  const tick7 = (W, dt) => { const b = W.b7; b.water = W.water; b.step(dt); W.acc7 += dt; if (W.acc7 >= 0.05 - 1e-6) { W.acc7 = 0; W.hist.push({ j: b.join, k: b.split, s: Bal.shade(b.g.n) }); if (W.hist.length > 280) W.hist.shift(); } };
  const grip = (y) => { if (!y.hold && y.V > 0.95) { W.g8 = calmGas(); y.soft = 0.25; } y.hold = true; };   // 每次都从平衡时的个数压起，抽签的小起伏不带进来
  const update = (W, dt, t) => {
    clock = t; const e = 1 - exp(-dt * 7), pg = W.page; for (const b of W.beans) if (!b.from) b.f = 1;
    if (pg === 1) W.s = Bal.shade(tr1.when(W.t1).n); else { micro(); const ev = W.gas.step(dt); moveCast(dt, ev.log); W.s += ((W.s9 != null && pg === 9 ? W.s9 : Bal.shade(W.gas.n)) - W.s) * (pg === 9 ? e : 1 - exp(-dt * 3)); if (pg === 3 && W.q > 0.9) { W.cnt.t += dt; W.cnt.j += ev.join; W.cnt.k += ev.split; } }
    if (pg === 6) { const o = W.two; if (o.go) { o.a.step(dt); o.b.step(dt); const was = o.t; o.t += dt; if (was < 7 && o.t >= 7) { o.runs.push(o.from); if (o.over) o.over(); } } o.sa += ((o.a ? Bal.shade(o.a.n) : 1) - o.sa) * e; o.sb += ((o.b ? Bal.shade(o.b.n) : 1 - o.from) - o.sb) * e; }
    if (pg === 7) { tick7(W, dt); W.sb += (Bal.shade(W.b7.g.n) - W.sb) * e; }
    if (pg === 8) {      // 三块颜色是证据：松手以后“刚压完”就定住，“稳定以后”出来也定住；只有把推杆拉回原处，才算重新来一次
      const y = W.syr, half = y.V < HALF; if (y.V > 0.95 && y.c1 != null) { y.c1 = y.c2 = null; y.lock = false; y.run = 0; y.soft = 0.8; W.g8 = calmGas(); y.c0 = Bal.shade(W.g8.n); } W.g8.V = y.V;
      if (y.hold) { y.wait = 0.5; y.run = 0; if (half && !y.lock && y.V <= y.was) y.c1 = Bal.shade(W.g8.n, y.V); }
      else if ((y.wait -= dt) <= 0) { W.g8.step(dt); if (y.c1 != null) y.lock = true; y.run = half ? y.run + dt : 0; if (y.lock && y.c2 == null && y.run > 3.2) y.c2 = Bal.shade(N * Bal.free(25, y.V), y.V); }
      y.was = y.V; y.soft -= dt; W.ss += (Bal.shade(W.g8.n, y.V) - W.ss) * (y.hold && y.soft <= 0 ? 1 : e);
    }
  };
  const draw = (W, S) => {
    const c = S.ctx, o = W.on, h = W.plate === 'hero', full = h && W.q > 0.62; if (!full) { if (G) plates(S); else plates2D(c, S); } if (h && W.q > 0.3) inside(S);
    if (W.plate === 'top' && o.chart > 0.01) { drawChart(c, S, o.chart); drawPhoto(S, o.chart); } if (W.plate === 'top' && o.beans > 0.01) drawBeans(c, S, o.beans);
    if (h && o.strip > 0.01 && W.q < 0.2) drawStrip(c, S, o.strip * sm(0.5, 1, W.mix)); if (h && o.diary > 0.01) drawDiary(c, S, o.diary); if (W.plate === 'bath' && o.bath > 0.01) { drawThermo(c, S, o.bath); drawLog(c, S, o.bath); } if (W.plate === 'syr' && o.syr > 0.01) { drawThumb(c, S, 1); drawSwatch(c, S, o.syr); }
    if (W.plate === 'two' && o.two > 0.01) { const m = camNow(S), p = PL.two, y = min(S.safe.y + S.safe.h - S.rem * 0.5, m.Y + (0.885 - m.py) * m.pw / p.ar + S.rem * 0.6); [[p.l, `从 ${NO2} 开始`], [p.rt, W.two.from > 0.94 ? `从 ${N2O4} 开始` : W.two.from < 0.06 ? `从 ${NO2} 开始` : '从中间开始']].forEach(([q, t], i) => { const x = m.X + (q[0] - m.px) * m.pw, f = S.rem, w = f * 2, h = f * 1.15; c.save(); c.font = `${f}px KeKai`; const tw = c.measureText(t).width, x0 = x - (tw + w + f * 0.6) / 2; c.globalAlpha = o.two; c.fillStyle = '#d8c7a6'; c.fillRect(x0, y - h / 2, w, h); c.fillStyle = ink(i ? W.two.sb : W.two.sa); c.fillRect(x0 + f * 0.12, y - h / 2 + f * 0.12, w - f * 0.24, h - f * 0.24); c.restore(); tag('t' + i, t, x0 + w + f * 0.6, y, { ax: 0, op: o.two }); }); }
    if (W.dark > 0.003) { c.fillStyle = `rgba(13,10,9,${W.dark})`; c.fillRect(0, 0, S.w, S.h); }
  };
  // 点分子：离手指最近、又不太远的那个
  const hit = (x, y, S) => { const l = lens(S); let best = max(74, l.u * 1.3), got = null; for (const u of cast.U) { const z = K.wrap(u.p[2] - cast.cam[2], BX[2]); if (z < 1 || z > 11) continue; const s = l.u * F / (F + z), d = hypot(l.x + wrap(u.p[0] - cast.cam[0], BX[0]) * s - x, l.y - wrap(u.p[1] - cast.cam[1], BX[1]) * s - y) + z * 2; if (d < best) { best = d; got = u; } } return got; };

  const begin = () => {
    K.lesson({
      setup: (S) => { W = { page: 0, first: true, cast, plate: null, view: 'wide', mix: 1, camFrom: null, dark: 0, q: 0, qGoal: 0, night: 0, on: { strip: 0, diary: 0, chart: 0, two: 0, bath: 0, syr: 0, beans: 0 }, s: 1, t1: 0, t5: 0, cnt: { t: 0, j: 0, k: 0 }, two: { sa: 1, sb: 0, from: 1, runs: [] }, sb: EQ, water: 25, b7: null, hist: [], ss: EQ, syr: { V: 1 }, beans: [], pile: { a: 50, b: 0 }, gas: null, s9: null };
        S.canvas.addEventListener('pointerdown', (e) => { if (W.page !== 4 || W.dark > 0.2 || W.q < 0.9 || e.clientY > diaryR(K.S).y - 6) return; const u = hit(e.clientX, e.clientY, K.S); if (u) { paintTag(u); K.sfx.pick(); } });
        window.addEventListener('keydown', (e) => { if (W.page === 4 && e.key === 'Enter' && document.activeElement === document.body) { const l = lens(K.S), u = hit(l.x, l.y, K.S); if (u) paintTag(u); } }, true); return W; },
      gl: (g) => { G = g; MOL = null; if (!g) return; const gl = g.gl; for (const k in IMG) { TX[k] = g.tex(IMG[k]); gl.bindTexture(gl.TEXTURE_2D, TX[k]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); } P = { plate: g.prog(plateFS), fog: g.prog(fogFS), photo: g.prog(photoFS) }; MOL = makeMol(g); },
      update, draw, scenes: SCENES,
    });
    const on = (n, ok = () => true) => (W) => W.page === n && W.dark < 0.3 && ok(W);
    K.handle({ label: '时间，左右方向键也能移动', on: on(1, (W) => W.mix > 0.9 && W.q < 0.1), at: (W, S) => { const r = stripR(S); return { x: knobX(r, W.t1 / T1), y: r.y + r.h / 2 }; }, r: (W, S) => stripR(S).h * 0.75, move: (x, y, W, S) => { const r = stripR(S); W.t1 = T1 * cl((x - knobX(r, 0)) / (knobX(r, 1) - knobX(r, 0))); }, key: (dx, dy, W) => { W.t1 = cl(W.t1 + (dx || -dy) * 0.25, 0, T1); } });
    K.handle({ label: '时间，左右方向键也能移动', on: on(5), at: (W, S) => { const q = chartR(S); return { x: q.x + q.w * W.t5 / T5, y: q.y + q.h }; }, r: (W, S) => S.rem * 1.2, move: (x, y, W, S) => { const q = chartR(S); W.t5 = T5 * cl((x - q.x) / q.w); }, key: (dx, dy, W) => { W.t5 = cl(W.t5 + (dx || -dy) * 0.25, 0, T5); } });
    K.handle({ label: '水温，上下方向键也能调', on: on(7), at: (W, S) => { const r = thermoR(S); return { x: r.x, y: thY(r, W.water) }; }, r: (W, S) => S.rem * 1.15, move: (x, y, W, S) => { const r = thermoR(S), a = thY(r, TMIN), b = thY(r, TMAX); W.water = L(TMIN, TMAX, cl((a - y) / (a - b))); }, key: (dx, dy, W) => { W.water = cl(W.water + (dx || -dy) * 2.5, TMIN, TMAX); } });
    K.handle({ label: '推杆，左右方向键也能推', on: on(8, () => K.mem('press') != null && W.seen8), at: (W, S) => { const t = thumb(S); return { x: t.x, y: t.y }; }, r: (W, S) => max(28, thumb(S).r * 0.7), start: (W) => { grip(W.syr); }, end: (W) => { W.syr.hold = false; }, move: (x, y, W, S) => { const a = syrX(S, PIS + ROD), b = syrX(S, LEN + PIS + ROD); W.syr.V = cl((x - a) / (b - a), 0.5, 1); }, key: (dx, dy, W) => { const y = W.syr; grip(y); y.V = cl(y.V + (dx || -dy) * 0.05, 0.5, 1); K.later(0.4, () => { y.hold = false; }); } });
  };
  // 底片先解开，再开课。哪张解不开也照样开
  const css = getComputedStyle(document.documentElement), names = [...new Set(Object.values(PL).flatMap((p) => [p.a, p.b, p.i, p.rub, p.rod]).filter(Boolean))];
  Promise.all(names.map((k) => new Promise((ok) => { const im = new Image(), blank = () => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = '#2a1a10'; x.fillRect(0, 0, 4, 4); IMG[k] = c; ok(); }; im.onload = () => { IMG[k] = im; ok(); }; im.onerror = blank; im.src = css.getPropertyValue('--art-' + k).trim().replace(/^["']|["']$/g, ''); }))).then(begin);
})();
