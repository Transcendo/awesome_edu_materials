/* 月亮为什么会变脸。画面只有两个世界：太空（从北极上空往下看）和一扇小窗（站在地上抬头看）。 */
(() => {
  const D = Math.PI / 180, C = { sun: '#ffd66b', eye: '#8fd0ff', ink: '#f4f1e6', dim: '#9aa5c4', both: '#fffbe6' };
  const GUESS = ['被地球的影子挡住了', '被云遮住了', '月亮自己会变形', '那一块没被太阳照到'];
  const off = (E, to) => K.near(E, to, 360);                    // 离某个位置还差多少度
  let P = null, SKY = null;

  /* ---------- 地上的天空（WebGL）：在一个圆窗里，窗可以大到铺满屏幕 ----------
     uDusk = [太阳落在哪一侧, 晚霞或朝霞有多浓]。月牙离太阳近，只在黄昏或清晨看得见 */
  const skyShader = `uniform vec2 uC,uDusk,uMp;uniform float uR,uS,uHy,uMoon,uMr,uA,uQ;
void main(){vec2 px=vec2(uv.x,1.-uv.y)*uRes;float d=length(px-uC);float a=1.-smoothstep(uR-1.2,uR+.6,d);if(a<=0.)discard;vec2 p=(px-uC)/uS;p.y=-p.y;float h=p.y-uHy,k0=clamp(uS/420.,.4,1.);
vec3 c=mix(vec3(.115,.185,.335),vec3(.030,.050,.135),smoothstep(-.1,1.5,h));c=mix(c,vec3(.225,.265,.385),exp(-max(h,0.)*3.4)*.75);
float side=p.x*uDusk.x,up=max(h,0.);c=mix(c,vec3(.075,.135,.285),uDusk.y*.45);c=mix(c,vec3(.47,.29,.31),exp(-up*2.1)*smoothstep(-1.7,1.5,side)*uDusk.y*.62);c+=vec3(.74,.34,.12)*exp(-up*5.2)*smoothstep(-.7,1.7,side)*uDusk.y*.42;
float md=length(p-uMp);c=mix(c,vec3(.10,.12,.17),(1.-smoothstep(uMr*.97,uMr,md))*pow(uMoon,8.)*.8);c+=vec3(.42,.42,.44)*exp(-max(md-uMr,0.)*4.2)*uMoon*.30;
vec2 q=p*vec2(1.05,2.3)+vec2(uTime*.006,0.);float cl=smoothstep(.46,.80,fbm(q+1.4*vec2(fbm(q*1.3+4.),fbm(q*1.3+9.))));cl*=smoothstep(-.05,.35,h)*(1.-smoothstep(.75,1.6,h));c=mix(c,mix(mix(vec3(.17,.22,.37),vec3(.50,.34,.36),uDusk.y*smoothstep(-1.4,1.2,side)*.7),vec3(.52,.56,.68),exp(-md*1.5)*uMoon),cl*.42);
float quiet=1.-.88*(uQ>0.?1.-smoothstep(uQ*.82,uQ*1.08,px.x):0.);
for(int i=0;i<2;i++){if(i==0&&k0<.7)continue;float s=i==0?26.:11.;vec2 u=p*s+7.*float(i)+3.,g=floor(u),f=fract(u)-.5;float k=hash(g);if(k>(k0<.7?.90:.80)){vec2 o=(vec2(hash(g+5.),hash(g+9.))-.5)*.7;float r=length(f-o)*uS/s;float R=(i==0?.9:1.5)*mix(.7,1.25,hash(g+2.))*mix(.62,1.,k0);float tw=.72+.28*sin(uTime*(.8+2.*hash(g+4.))+k*80.);c+=(1.-smoothstep(R*.35,R*1.3,r))*tw*quiet*(i==0?.6:.95)*mix(vec3(.78,.86,1.),vec3(1.,.90,.76),hash(g+6.))*smoothstep(.05,.5,h)*(1.-cl*.8)*(1.-.7*uDusk.y)*step(uMr*(k0<.7?1.45:1.),md)*(1.-.75*uMoon*(1.-smoothstep(.3,1.3,md)));}}
gl_FragColor=vec4(c,1.)*a*uA;}`;

  /* ---------- 前景剪影：山、松树、小屋、抬头看月亮的两个人。单位和天空一样 ---------- */
  const ridge = (x, k) => (k === 0 ? 0.16 * Math.sin(x * 1.1 + 0.6) + 0.10 * Math.sin(x * 2.7 + 2) + 0.035 * Math.sin(x * 7.3) + 0.012 * Math.sin(x * 19) : k === 1 ? 0.13 * Math.sin(x * 0.9 + 3.4) + 0.06 * Math.sin(x * 2.2 + 0.4) + 0.02 * Math.sin(x * 9.1) + 0.009 * Math.sin(x * 31) : 0.10 * Math.cos((x - 0.1) * 0.75) + 0.03 * Math.sin(x * 1.9 + 1));
  const pine = (c, x, y, h, lean) => { c.beginPath(); c.moveTo(x + lean, y - h); for (let i = 1; i <= 7; i++) { const t = i / 7, w = h * 0.2 * t; c.lineTo(x + w + lean * (1 - t), y - h * (1 - t) + h * 0.03); c.lineTo(x + w * 0.55 + lean * (1 - t), y - h * (1 - t)); } for (let i = 7; i >= 1; i--) { const t = i / 7, w = h * 0.2 * t; c.lineTo(x - w * 0.55 + lean * (1 - t), y - h * (1 - t)); c.lineTo(x - w + lean * (1 - t), y - h * (1 - t) + h * 0.03); } c.closePath(); c.fill(); c.fillRect(x - h * 0.02, y - h * 0.02, h * 0.04, h * 0.06); };
  // 侧脸仰头：后脑、额头、鼻尖、下巴一笔画成，再往后仰
  const face = (c, x, y, s, tilt) => { c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s); c.beginPath(); c.moveTo(-0.5, 0.95); c.bezierCurveTo(-0.62, 0.6, -1.02, 0.45, -1.0, -0.12); c.bezierCurveTo(-0.98, -0.8, -0.5, -1.05, 0.06, -1.03); c.bezierCurveTo(0.6, -1.0, 0.86, -0.66, 0.84, -0.24); c.lineTo(1.05, 0.08); c.bezierCurveTo(1.04, 0.17, 0.94, 0.17, 0.88, 0.19); c.lineTo(0.9, 0.34); c.lineTo(0.84, 0.42); c.bezierCurveTo(0.88, 0.7, 0.66, 0.84, 0.36, 0.78); c.lineTo(0.2, 1.0); c.closePath(); c.fill(); c.restore(); };
  const people = (c, x, y, h, t) => {
    c.save(); c.translate(x, y); c.scale(h, h); c.lineCap = c.lineJoin = 'round'; const sway = Math.sin(t * 1.2) * 0.008;
    // 孩子：抬手指着月亮
    face(c, 0.02 + sway, -0.87, 0.105, -0.42); c.beginPath(); c.moveTo(-0.075 + sway, -0.93); c.quadraticCurveTo(-0.22, -0.9, -0.215 + sway * 2, -0.7); c.quadraticCurveTo(-0.14, -0.76, -0.06, -0.8); c.fill();   // 马尾
    c.beginPath(); c.moveTo(-0.045, -0.8); c.lineTo(0.045, -0.78); c.quadraticCurveTo(0.115, -0.74, 0.12, -0.62); c.lineTo(0.17, -0.27); c.quadraticCurveTo(0, -0.21, -0.175, -0.27); c.lineTo(-0.125, -0.62); c.quadraticCurveTo(-0.12, -0.75, -0.045, -0.8); c.fill();
    c.lineWidth = 0.062; c.beginPath(); c.moveTo(0.075, -0.68); c.lineTo(0.245, -0.755); c.lineTo(0.395, -0.905 + sway); c.stroke(); c.lineWidth = 0.034; c.beginPath(); c.moveTo(0.4, -0.91 + sway); c.lineTo(0.445, -0.965 + sway); c.stroke();
    c.lineWidth = 0.068; c.beginPath(); c.moveTo(-0.07, -0.28); c.lineTo(-0.075, -0.03); c.moveTo(0.07, -0.28); c.lineTo(0.08, -0.03); c.stroke(); c.beginPath(); c.ellipse(-0.055, -0.015, 0.075, 0.03, 0, 0, 7); c.ellipse(0.1, -0.015, 0.075, 0.03, 0, 0, 7); c.fill();
    // 大人：一只手搭在孩子背上
    c.translate(-0.46, 0); face(c, 0.015 + sway, -1.56, 0.112, -0.34);
    c.beginPath(); c.moveTo(-0.075, -1.49); c.lineTo(0.06, -1.46); c.quadraticCurveTo(0.17, -1.41, 0.175, -1.24); c.lineTo(0.2, -0.56); c.quadraticCurveTo(0, -0.5, -0.215, -0.56); c.lineTo(-0.185, -1.22); c.quadraticCurveTo(-0.18, -1.41, -0.075, -1.49); c.fill();
    c.lineWidth = 0.085; c.beginPath(); c.moveTo(0.1, -1.33); c.lineTo(0.25, -1.0); c.lineTo(0.36, -0.7); c.stroke(); c.beginPath(); c.moveTo(-0.13, -1.3); c.lineTo(-0.215, -0.98); c.lineTo(-0.2, -0.7); c.stroke();
    c.lineWidth = 0.115; c.beginPath(); c.moveTo(-0.085, -0.6); c.lineTo(-0.095, -0.05); c.moveTo(0.085, -0.6); c.lineTo(0.09, -0.05); c.stroke(); c.beginPath(); c.ellipse(-0.07, -0.022, 0.1, 0.038, 0, 0, 7); c.ellipse(0.12, -0.022, 0.1, 0.038, 0, 0, 7); c.fill(); c.restore(); };
  const ground = (c, V, t, light, alone) => {
    c.save(); c.beginPath(); c.arc(V.x, V.y, V.R, 0, 7); c.clip(); c.globalAlpha = V.a; c.translate(V.x, V.y); c.scale(V.s, V.s);
    const base = -V.hy, L = -Math.min(V.x, V.R) / V.s - 0.1, Rr = Math.min(K.S.w - V.x, V.R) / V.s + 0.1, step = 0.022, lit = 0.25 + 0.75 * light, y = (x, k) => base + [0, 0.14, 0.36][k] - ridge(x, k) + (V.wide && k < 2 ? 0.2 * K.smooth(-0.6, -1.5, x) : 0);   // 讲台后面的山压低，字才好读
    [['#33426a', 0], ['#1e2c50', 1], ['#0c1430', 2]].forEach(([col, k]) => { const dy = [0, 0.14, 0.36][k], g = c.createLinearGradient(0, base + dy - 0.25, 0, base + dy + 0.5); g.addColorStop(0, K.mix('#0b1230', col, k === 2 ? 1 : 0.45 + 0.55 * lit)); g.addColorStop(1, K.mix('#0b1230', k === 2 ? '#080e24' : '#3b4a72', k === 2 ? 1 : 0.35 + 0.35 * lit)); c.fillStyle = g; c.beginPath(); c.moveTo(L, base + 6); for (let x = L; x <= Rr + step; x += step) c.lineTo(x, y(x, k)); c.lineTo(Rr + step, base + 6); c.closePath(); c.fill();
      if (k !== 1) return; c.fillStyle = K.mix('#0b1230', '#1a2747', 0.4 + 0.6 * lit); const r = K.rng(4); for (let i = 0; i < 60; i++) { const x = -3.4 + r() * 6.8, h = 0.06 + r() * 0.075; if (x < L || x > Rr || Math.abs(x - V.hx) < 0.24 || Math.abs(x) < 0.1 || (V.wide && x < -0.72)) continue; pine(c, x, y(x, 1) + 0.015, h, 0); }
      if (!V.house) return; const x = V.hx, b = y(x, 1) + 0.03, glow = c.createRadialGradient(x, b - 0.03, 0.01, x, b - 0.03, 0.26); glow.addColorStop(0, 'rgba(255,186,96,.34)'); glow.addColorStop(1, 'rgba(255,186,96,0)'); c.fillStyle = glow; c.fillRect(x - 0.3, b - 0.33, 0.6, 0.45);
      c.fillStyle = '#0d1530'; c.beginPath(); c.moveTo(x - 0.085, b + 0.02); c.lineTo(x - 0.085, b - 0.06); c.lineTo(x - 0.108, b - 0.055); c.lineTo(x, b - 0.128); c.lineTo(x + 0.108, b - 0.055); c.lineTo(x + 0.085, b - 0.06); c.lineTo(x + 0.085, b + 0.02); c.fill(); c.fillRect(x + 0.035, b - 0.135, 0.022, 0.05); c.fillStyle = '#ffca70'; c.fillRect(x - 0.05, b - 0.048, 0.036, 0.034); c.fillRect(x + 0.014, b - 0.048, 0.036, 0.034); });
    c.fillStyle = c.strokeStyle = '#060b1d'; const gx = V.kx, tree = (x, h, sp) => pine(c, x, y(x, 2) + 0.03, h, 0.012 * Math.sin(t * sp + h)); if (alone > 0) { c.globalAlpha = V.a * alone; tree(gx + 0.98, 0.92, 0.7); tree(gx + 1.27, 0.62, 0.8); people(c, gx, y(gx, 2) + 0.012, V.kh, t); } c.restore();
  };
  // 最后一页：站在屋里往窗外看
  const room = (c, S, W, a) => {
    const o = W.open, m = S.rem, f = Math.max(5, m * 0.42); c.save(); c.globalAlpha = a; const g = c.createLinearGradient(0, 0, S.w, S.h); g.addColorStop(0, '#151b31'); g.addColorStop(1, '#0b1022'); c.fillStyle = g; c.beginPath(); c.rect(0, 0, S.w, S.h); c.rect(o.x, o.y, o.w, o.h); c.fill('evenodd');
    c.strokeStyle = '#070b18'; c.lineWidth = f * 2; c.strokeRect(o.x, o.y, o.w, o.h); const vx = o.x + o.w * 0.72, hy = o.y + o.h * 0.27; c.lineWidth = f; c.beginPath(); c.moveTo(vx, o.y); c.lineTo(vx, o.y + o.h); c.moveTo(vx, hy); c.lineTo(o.x + o.w, hy); c.stroke();
    c.strokeStyle = 'rgba(168,188,236,.30)'; c.lineWidth = Math.max(1, m * 0.05); c.beginPath(); c.moveTo(o.x + f, o.y + o.h); c.lineTo(o.x + f, o.y + f); c.moveTo(vx + f / 2, hy - f / 2); c.lineTo(vx + f / 2, o.y + f); c.moveTo(vx + f / 2, o.y + o.h); c.lineTo(vx + f / 2, hy + f / 2); c.stroke();
    const y = o.y + o.h, sill = m * 0.95, sg = c.createLinearGradient(0, y - f, 0, y + sill); sg.addColorStop(0, '#46547f'); sg.addColorStop(0.16, '#27304f'); sg.addColorStop(1, '#141a30'); c.fillStyle = sg; c.fillRect(o.x - m * 1.1, y - f, o.w + m * 2.2, sill + f);
    // 窗台上的猫，抬头看月亮；旁边一盆花
    const cat = (x, u) => { c.save(); c.translate(x, y - f); c.scale(u, u); c.fillStyle = c.strokeStyle = '#050813'; c.beginPath(); c.moveTo(-0.4, 0); c.bezierCurveTo(-0.44, -0.42, -0.2, -0.62, -0.17, -0.86); c.bezierCurveTo(-0.22, -0.98, -0.2, -1.09, -0.12, -1.15); c.lineTo(-0.13, -1.33); c.lineTo(0.0, -1.21); c.lineTo(0.1, -1.22); c.lineTo(0.2, -1.36); c.lineTo(0.215, -1.15); c.bezierCurveTo(0.28, -1.02, 0.24, -0.9, 0.16, -0.83); c.bezierCurveTo(0.2, -0.62, 0.42, -0.4, 0.38, 0); c.closePath(); c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(176,196,240,.62)'; c.lineWidth = 0.075; c.beginPath(); c.moveTo(-0.4, 0); c.bezierCurveTo(-0.44, -0.42, -0.2, -0.62, -0.17, -0.86); c.bezierCurveTo(-0.22, -0.98, -0.2, -1.09, -0.12, -1.15); c.lineTo(-0.13, -1.33); c.lineTo(0.0, -1.21); c.stroke(); c.restore(); c.lineWidth = 0.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(0.3, -0.05); c.bezierCurveTo(0.72, -0.03, 0.7, 0.3, 0.52 + 0.05 * Math.sin(W.t * 0.9), 0.42); c.stroke(); c.restore(); };
    cat(vx + (o.x + o.w - vx) * 0.46, Math.min(o.h * 0.24, o.w * 0.15)); const px = o.x + o.w * 0.1, u = Math.min(o.h, o.w) * 0.1; c.fillStyle = c.strokeStyle = '#050813'; c.beginPath(); c.moveTo(px - u * 0.45, y - f - u * 0.8); c.lineTo(px + u * 0.45, y - f - u * 0.8); c.lineTo(px + u * 0.32, y - f); c.lineTo(px - u * 0.32, y - f); c.fill(); c.lineWidth = u * 0.07; [-0.8, -0.35, 0.1, 0.5, 0.9].forEach((k, i) => { const h = u * (1.5 - Math.abs(k) * 0.5), tx = px + k * u * 0.8, ty = y - f - u * 0.8 - h; c.beginPath(); c.moveTo(px, y - f - u * 0.8); c.quadraticCurveTo(px + k * u * 0.15, y - f - u * 0.8 - h * 0.6, tx, ty); c.stroke(); c.beginPath(); c.ellipse(tx, ty, u * 0.3, u * 0.13, k + (i % 2 ? 0.5 : -0.5), 0, 7); c.fill(); });
    c.restore();
  };

  /* ---------- 版面：太空和小窗怎么摆 ---------- */
  const place = (W, S) => {
    const s = S.safe, V = W.view, m = S.rem, sw = Math.max(90, s.w), sh = Math.max(90, s.h), cx = s.x + sw / 2, cy = s.y + sh / 2, tag = m * 2.1, g = W.geo, w = W.win, k = 1.27, L = K.lerp;
    const lone = Math.max(30, Math.min((sh / 2 - tag) / 1.25, (sw / 2 - m) / 1.2)) * L(1, 0.78, V.ring);   // 只有太空图时的轨道半径
    let o2, R, ox, oy, wx, wy;
    if (S.portrait) { R = Math.min(sw * 0.205, sh * 0.25); wx = s.x + R + 3; wy = s.y + R + m * 1.7; o2 = Math.min(sw / 2 / k, (sh - m * 2.4) / (2 * k)); for (let i = 0; i < 40; i++) { ox = s.x + sw - k * o2; oy = s.y + sh - k * o2 - m * 1.3; if (Math.hypot(ox - wx, oy - wy - m * 0.7) > R + m * 0.9 + k * o2) break; o2 *= 0.975; } }   // 竖屏：小窗在左上，轨道占右下
    else { o2 = Math.min((sh / 2 - tag) / k, sw * 0.262); R = Math.min(sh * 0.34, (sw - 2 * o2 * k - m) / 2); ox = s.x + sw - o2 * k; oy = cy; wx = s.x + R; wy = cy; }
    const o = Math.max(30, L(lone, o2, V.port)); R = Math.max(30, R); g.o = o; g.ex = L(cx - (S.portrait ? 0 : sw * 0.02), ox, V.port); g.ey = L(cy, oy, V.port);
    g.er = o * L(0.235, 0.19, V.big); g.mr = o * L(L(0.155, 0.205, V.big), 0.13, V.shadow); const a = W.E * D; g.mx = g.ex + Math.cos(a) * o; g.my = g.ey - Math.sin(a) * o; g.t = (g.er * 0.235) / o;
    // 地上那扇窗：f = 1 铺满屏幕，f = 0 缩成小窗；near 是镜头推近，lift 是镜头升空、地面沉下去
    const f = V.full, big = Math.hypot(S.w, S.h), u = Math.min(sw, sh * 1.05) * 0.5 * L(1, 1.34, V.near); w.R = L(R, big, f * f * f); w.x = L(wx, cx, f); w.y = L(wy, cy - sh * 0.06, f); w.s = L(R * 0.98, u, f); w.hy = L(-0.62, S.portrait ? -0.78 : -0.7, f) + 0.12 * V.near - 2.4 * V.lift; w.mr = L(0.4, 0.34, f); w.my = L(0.22, 0.26, f); w.kx = L(0.02, S.portrait ? -0.22 : -0.34, f) - 0.1 * V.near; w.hx = L(0.52, 0.24, f); w.kh = 0.27 * L(1, 1.5, V.near); w.a = V.win; w.wide = f > 0.4 && !S.portrait; w.house = f > 0.5 && V.room < 0.5;
    // 屋里的窗
    const p = W.open; p.x = s.x + (S.portrait ? 0 : m * 0.2); p.w = sw - (S.portrait ? 0 : m * 0.6); p.y = s.y + (S.portrait ? m * 0.2 : m * 0.3); p.h = sh - (S.portrait ? m * 1.4 : m * 1.2);
    if (V.room > 0) { const q = V.room; w.s = L(w.s, Math.min(p.w * 0.36, p.h * 0.5) / 0.6, q); w.x = L(w.x, p.x + p.w * 0.38, q); w.y = L(w.y, p.y + p.h * 0.45 + w.my * w.s, q); }
  };
  // 影子和月亮碰到了多少。长度都以月亮半径为 1：y 是月亮偏离影子中线多少，r 是影子的半宽
  const shade = (W) => { const g = W.geo, a = W.E * D, behind = Math.cos(a) < 0, r = (g.er - g.t * -Math.cos(a) * g.o) / g.mr, y = (Math.sin(a) * g.o) / g.mr, h = W.sh; h.y = y; h.r = r; h.on = behind && Math.abs(y) < r + 1.5 ? W.view.shadow : 0; h.tot = h.on * (1 - K.smooth(r - 1, r - 0.62, Math.abs(y))); };

  // 小人只站在夜里那半边：月牙在黄昏看，残月在清晨看
  const stand = (E) => { const d = off(E, 0); return Math.abs(d) < 18 ? 180 - (d / 18) * 90 : d > 0 ? Math.max(90, d) : 360 + Math.min(-90, d); };
  const drawSpace = (W, S, G, t) => {
    const g = W.geo, V = W.view, c = S.ctx, m = S.rem, a = V.space * (1 - V.real), am = W.E * D, sunR = Math.max(S.h * 0.62, 260), sunX = S.w + sunR - Math.min(S.w * 0.035, 60), L0 = [1, 0, 0.02]; if (a <= 0.003) return;
    P.stars({ shift: [0.2, 0.1], dust: 1 }); if (V.shadow > 0.003) P.light(g.ex, g.ey, g.er, a * V.shadow, { t: g.t, soft: 0.02, len: g.o * 1.75 }); P.sun(sunX, g.ey, sunR, a); P.earth(g.ex, g.ey, g.er, P.above(Math.cos(t * 0.05), Math.sin(t * 0.05), 100), [1, 0, 0], { a }); P.moon(g.mx, g.my, g.mr, P.above(-Math.cos(am), -Math.sin(am)), L0, { a, amb: 0.05, ecl: [0, -W.sh.y, W.sh.r, W.sh.on, 1, W.sh.tot] });
    c.save(); c.globalAlpha = a; c.lineCap = 'round';
    // 轨道，月亮那里留个缺口。第 3 页里走过的地方会亮起来
    const gap = (g.mr * 1.5) / g.o; c.strokeStyle = K.rgba(C.dim, 0.85); c.lineWidth = Math.max(1.4, m * 0.08); c.setLineDash([m * 0.02, m * 0.42]); c.beginPath(); c.arc(g.ex, g.ey, g.o, -am + gap, -am + K.TAU - gap); c.stroke(); c.setLineDash([]);
    if (V.seg > 0.01) { c.strokeStyle = C.sun; c.lineWidth = Math.max(2, m * 0.13); W.seg.forEach((on, i) => { if (!on) return; const p = -(i * 30 + 3) * D, q = -(i * 30 + 27) * D; c.globalAlpha = a * V.seg * 0.9; c.beginPath(); c.arc(g.ex, g.ey, g.o, p, q, true); c.stroke(); });
      const r = g.o * 1.27, p = -112 * D, q = -143 * D, x = g.ex + Math.cos(q) * r, y = g.ey + Math.sin(q) * r; c.globalAlpha = a * V.seg; c.strokeStyle = c.fillStyle = C.dim; c.lineWidth = Math.max(1.4, m * 0.08); c.beginPath(); c.arc(g.ex, g.ey, r, p, q, true); c.stroke(); c.translate(x, y); c.rotate(q - Math.PI / 2); c.beginPath(); c.moveTo(m * 0.55, 0); c.lineTo(-m * 0.12, -m * 0.3); c.lineTo(-m * 0.12, m * 0.3); c.fill(); c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); c.globalAlpha = a; }
    // 阳光：从右边平行地照过来
    if (V.rays > 0) { c.strokeStyle = K.rgba(C.sun, 0.75 * V.rays); c.fillStyle = c.strokeStyle; c.lineWidth = Math.max(1.2, m * 0.075); const x0 = Math.min(S.w - m * 2.6, g.ex + g.o * 1.62), len = m * 3; for (let i = 0; i < 5; i++) { const y = g.ey + (i - 2) * g.o * 0.47 + g.o * 0.235, p = (t * 0.35 + i * 0.37) % 1, x = x0 - p * m * 1.6; if (y > S.safe.y + S.safe.h || Math.hypot(x - len / 2 - g.mx, y - g.my) < g.mr * 1.7 + len / 2) continue; c.globalAlpha = a * V.rays * Math.sin(p * Math.PI); c.beginPath(); c.moveTo(x, y); c.lineTo(x - len, y); c.stroke(); c.beginPath(); c.moveTo(x - len - m * 0.35, y); c.lineTo(x - len + m * 0.15, y - m * 0.28); c.lineTo(x - len + m * 0.15, y + m * 0.28); c.fill(); } c.globalAlpha = a; }
    // 影子的边：细细两条虚线
    if (V.shadow > 0.01) { const x1 = Math.max(g.ex - g.o * 1.3, W.view.port > 0.5 && !S.portrait ? W.win.x + W.win.R + m * 0.4 : 0), h1 = g.er - g.t * (g.ex - x1); c.save(); c.beginPath(); c.rect(0, 0, S.w, S.h); c.arc(g.mx, g.my, g.mr * 1.04, 0, 7); c.clip('evenodd'); c.globalAlpha = a * V.shadow * 0.75; c.strokeStyle = '#c9b48e'; c.lineWidth = Math.max(1, m * 0.05); c.setLineDash([m * 0.3, m * 0.26]); c.beginPath(); c.moveTo(g.ex, g.ey - g.er); c.lineTo(x1, g.ey - h1); c.moveTo(g.ex, g.ey + g.er); c.lineTo(x1, g.ey + h1); c.stroke(); c.restore(); }
    // 小人和他的视线
    if (V.who > 0.01) { const p = stand(W.E) * D, ux = Math.cos(p), uy = -Math.sin(p), px = g.ex + ux * g.er, py = g.ey + uy * g.er, h = Math.max(g.er * 0.42, m * 0.42), hx = px + ux * h * 0.95, hy = py + uy * h * 0.95, sx = -Math.sin(am) * g.mr, sy = -Math.cos(am) * g.mr, see = K.smooth(9, 17, Math.abs(off(W.E, 0)));
      c.globalAlpha = a * V.who * see; c.fillStyle = K.rgba(C.eye, 0.15); c.beginPath(); c.moveTo(hx, hy); c.lineTo(g.mx + sx, g.my + sy); c.lineTo(g.mx - sx, g.my - sy); c.fill(); c.strokeStyle = K.rgba(C.eye, 0.6); c.lineWidth = Math.max(1, m * 0.05); c.beginPath(); c.moveTo(g.mx + sx, g.my + sy); c.lineTo(hx, hy); c.lineTo(g.mx - sx, g.my - sy); c.stroke();
      c.save(); c.globalAlpha = a * V.who; c.translate(px, py); c.rotate(Math.atan2(uy, ux) + Math.PI / 2); c.scale(h, h); c.fillStyle = c.strokeStyle = C.eye; c.beginPath(); c.arc(0, -0.86, 0.2, 0, 7); c.fill(); c.lineWidth = 0.21; c.beginPath(); c.moveTo(0, -0.62); c.lineTo(0, -0.3); c.lineTo(-0.17, 0.04); c.moveTo(0, -0.3); c.lineTo(0.17, 0.04); c.moveTo(-0.26, -0.5); c.lineTo(0, -0.58); c.lineTo(0.26, -0.5); c.stroke(); c.restore(); }
    // 月亮外面的两道弧：黄的是被太阳照亮的一半，蓝的是朝着地球的一半，重叠的地方变白
    if (V.arcs > 0.01) { const r = g.mr * 1.27, lw = Math.max(2.5, m * 0.17), to = off(W.E + 180, 0) * D, half = (Math.PI - Math.abs(to)) / 2, arc = (mid, h, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(g.mx, g.my, r, -mid - h, -mid + h); c.stroke(); }; c.globalAlpha = a * V.arcs; c.lineCap = 'butt'; arc(0, Math.PI / 2, C.sun, lw); arc(to, Math.PI / 2, C.eye, lw); if (half > 0.03) { c.fillStyle = 'rgba(255,251,230,.17)'; c.beginPath(); c.moveTo(g.mx, g.my); c.arc(g.mx, g.my, g.mr, -to / 2 - half, -to / 2 + half); c.fill(); arc(to / 2, half, C.both, lw * 2.1); } }
    // 总结：四种月相各自站在轨道外面，画的是从地上看到的样子
    if (V.ring > 0.01) [[0, '新月'], [90, '上弦月'], [180, '满月'], [270, '下弦月']].forEach(([E, n], i) => { const r = g.o * 0.2, x = g.ex + Math.cos(E * D) * g.o * 1.5, y = g.ey - Math.sin(E * D) * g.o * 1.5, here = 0.62 + 0.38 * (1 - K.smooth(18, 60, Math.abs(off(W.E, E)))), op = a * V.ring * here; if (E) P.moon(x, y, r, P.face, [Math.sin(E * D), 0, -Math.cos(E * D)], { a: op, amb: 0.03, gain: 1.45 }); c.globalAlpha = op; c.strokeStyle = C.eye; c.lineWidth = Math.max(1.2, m * 0.06); c.setLineDash(E ? [] : [m * 0.25, m * 0.25]); c.beginPath(); c.arc(x, y, r * 1.12, 0, 7); c.stroke(); c.setLineDash([]); K.tag('ring' + i, n, x, y + r * 1.12 + m * 0.95, { op, color: C.eye, size: S.portrait ? '.95rem' : '1.05rem' }); });
    c.restore();
    const lab = S.portrait ? '.9rem' : '', low = Math.sin(am) < -0.12, n = a * V.names; K.tag('earth', '地球', g.ex, g.ey + (low || V.shadow > 0.5 ? -1 : 1) * (g.er + m * 0.95), { op: n, color: C.ink, size: lab }); K.tag('moon', '月亮', g.mx, g.my + (low ? 1 : -1) * (g.mr * 1.42 + m * 0.85), { op: n * (1 - V.ring), color: C.ink, size: lab }); K.tag('sun', '太阳', S.w - m * (S.portrait ? 1.6 : 3.4), S.safe.y + m * 0.4, { op: n * (1 - V.ring * (S.portrait ? 1 : 0)), color: C.sun, size: lab }); K.tag('shade', '地球的影子', g.ex - g.o * 0.5, g.ey + (low ? -1 : 1) * (g.er + m * 0.95), { op: a * V.shadow, color: '#d9c49c', size: lab });
    if (V.seg > 0.01) { const r = g.o * 1.27 + m * 1.9, q = -128 * D; K.tag('way', '往这边走', g.ex + Math.cos(q) * r, g.ey + Math.sin(q) * r, { op: a * V.seg, color: C.dim, size: lab }); }
  };
  const drawWindow = (W, S, G, t) => {
    const w = W.win, V = W.view, a = V.win * (1 - V.real); if (a <= 0.004) return; const c = S.ctx, E = W.show, far = Math.abs(off(E, 0)), L = [Math.sin(E * D), 0, -Math.cos(E * D)], bright = Moon.lit(E) * V.moon, mx = w.x, my = w.y - w.my * w.s, mr = w.mr * w.s, h = W.goal == null ? W.sh : { on: 0, tot: 0, y: 0, r: 1 };
    c.save(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = a; c.beginPath(); c.arc(w.x, w.y, w.R, 0, 7); c.fill(); c.restore();
    const x = Math.max(0, w.x - w.R), y = Math.max(0, w.y - w.R), r = { x, y, w: Math.min(S.w, w.x + w.R) - x, h: Math.min(S.h, w.y + w.R) - y }, dusk = 1 - K.smooth(28, 88, far);
    if (!G) { c.save(); c.globalAlpha = a; const q = c.createLinearGradient(0, w.y - w.s, 0, w.y + w.s); q.addColorStop(0, '#0a1130'); q.addColorStop(1, K.mix('#2c3c66', '#7a4a44', dusk * 0.6)); c.fillStyle = q; c.beginPath(); c.arc(w.x, w.y, w.R, 0, 7); c.fill(); c.restore(); }
    else G.draw(SKY, r, { uC: [w.x - x, w.y - y], uR: w.R, uS: w.s, uHy: w.hy, uMp: [0, w.my], uMr: w.mr, uMoon: bright * (1 - 0.85 * h.tot), uA: a, uDusk: [K.smooth(-15, 15, off(E, 0)) * 2 - 1, dusk], uQ: w.wide && S.panel && V.room < 0.5 ? S.panel.w : 0 });
    // 离太阳太近的时候真的看不见；细月牙时，暗面隐约可见
    const show = V.moon * K.smooth(4, 11, far); if (show > 0.003) P.moon(mx, my, mr, P.face, L, { a: a * show, sky: 1, gain: 1.22 + 0.25 * (1 - bright), amb: 0.1 * (1 - Moon.lit(E)) * K.smooth(10, 30, far), ecl: [-h.y, 0, h.r, h.on, 0, h.tot] });
    ground(c, { ...w, a }, t, bright * (1 - 0.7 * h.tot), 1 - V.room);
    const gone = a * V.moon * (1 - K.smooth(6, 12, far)); c.save(); c.lineCap = 'round'; if (gone > 0.01) { c.globalAlpha = gone * 0.8; c.strokeStyle = C.ink; c.lineWidth = Math.max(1.2, S.rem * 0.05); c.setLineDash([S.rem * 0.2, S.rem * 0.28]); c.beginPath(); c.arc(mx, my, mr, 0, 7); c.stroke(); c.setLineDash([]); }
    if (V.full < 0.98) { c.globalAlpha = a * (1 - V.full); c.strokeStyle = W.goal != null ? C.sun : C.eye; c.lineWidth = Math.max(2, S.rem * 0.14); c.beginPath(); c.arc(w.x, w.y, w.R, 0, 7); c.stroke(); }
    const k = a * (1 - K.smooth(0, 0.35, V.full)), pt = S.portrait; K.tag('gone', '看不见', mx, my, { op: gone * K.smooth(0.6, 1, V.full), color: C.ink, size: '1rem' });
    // 放错的时候，把目标缩小挂在旁边对照
    const pk = k * W.peekA; if (pk > 0.01) { const r2 = w.R * 0.27, x2 = w.x + w.R * 0.8, y2 = w.y - w.R * 0.8, g = TARGETS[Math.min(W.target, 2)].E; P.moon(x2, y2, r2 * 0.8, P.face, [Math.sin(g * D), 0, -Math.cos(g * D)], { a: pk, gain: 1.4 }); c.globalAlpha = pk; c.strokeStyle = C.sun; c.lineWidth = Math.max(1.6, S.rem * 0.1); c.beginPath(); c.arc(x2, y2, r2, 0, 7); c.stroke(); K.tag('want', '目标', x2 + r2 + S.rem * 0.35, y2, { op: pk, ax: 0, color: C.sun, size: pt ? '.9rem' : '' }); } c.restore();
    K.tag('win', W.goal != null ? '目标' : W.peek ? '你放的' : pt ? '抬头看到的' : '站在地上，抬头看到的', w.x, w.y - w.R - S.rem * 0.95, { op: k, color: W.goal != null ? C.sun : C.eye, size: pt ? '.9rem' : '' });
    K.tag('phase', W.goal != null || W.hideName ? '' : h.on > 0.5 && Math.abs(h.y) < h.r + 0.6 ? '月食' : Moon.name(W.E), w.x, w.y + w.R + S.rem * (pt ? 1.05 : 1.35), { op: k, size: pt ? '1.15rem' : '1.6rem' });
  };

  /* ---------- 真实距离：大小、距离都按真的比例。月亮拖到哪儿，镜头就拉远到装得下 ---------- */
  const span = (W, S) => { const s = S.safe, m1 = S.rem * 1.2, wide = Math.max(80, s.w - m1 * 2), e2 = Math.min(s.h * 0.34, wide * 0.18), De = Math.min(e2, wide / (W.real.d + 1.2)), ex = s.x + s.w - m1 - De * 0.6; return { wide, e2, De, ex, y: s.y + s.h * (S.portrait ? 0.5 : 0.47), left: s.x + m1 + De * 0.6 }; };
  const drawReal = (W, S) => {
    const V = W.view, a = V.real, c = S.ctx, s = S.safe, r = W.real, m = S.rem, g = (W.span = span(W, S)), { De, ex, y } = g, up = 2.7 * Math.sin(r.ph) * r.sh, mx = ex - r.d * De, my = y - up * De, mr = Math.max(De * 0.1364, 2.2), L0 = [0.97, 0.06, 0.24], er = De / 2, t = (er - 0.361 * De) / (30.17 * De), hw = 0.361 * De;
    P.stars({ shift: [0.6, 0.35], dust: 0.6, a }); if (r.sh > 0.003) P.light(ex, y, er, a * r.sh, { t, soft: 0.0093, len: 38 * De }); P.earth(ex, y, er, P.above(1, 0, 100), L0, { a }); P.moon(mx, my, mr, P.above(1, 0), L0, { a, amb: 0.06, ecl: [0, -(y - my) / mr, hw / mr, r.sh, 1, 1 - K.smooth(0.2, 0.32, Math.abs(up))] });
    c.save(); c.lineCap = 'round'; c.lineWidth = Math.max(1, m * 0.05); const n = r.z >= 1 ? Math.min(30, Math.floor(r.count)) : 0; for (let i = 1; i <= n; i++) { c.globalAlpha = a * (1 - 0.72 * r.sh); c.fillStyle = K.rgba(C.eye, 0.16); c.strokeStyle = K.rgba(C.eye, 0.85); c.beginPath(); c.arc(ex - i * De, y, Math.max(1, De / 2 - 1), 0, 7); c.fill(); c.stroke(); }
    if (r.sh > 0.01) { c.globalAlpha = a * r.sh; c.strokeStyle = '#c9b48e'; c.setLineDash([m * 0.25, m * 0.25]); c.beginPath(); c.moveTo(ex, y - er); c.lineTo(mx - De, y - hw); c.moveTo(ex, y + er); c.lineTo(mx - De, y + hw); c.stroke(); c.strokeStyle = K.rgba(C.ink, 0.6); c.beginPath(); c.moveTo(mx, y - 2.7 * De); c.lineTo(mx, y + 2.7 * De); c.stroke(); c.setLineDash([]); }
    c.globalAlpha = a * 0.75; c.strokeStyle = C.ink; c.beginPath(); c.arc(mx, my, mr + Math.max(4, m * 0.22), 0, 7); if (r.z > 0.4) c.stroke();   // 真比例下月亮很小，用一圈细线圈出来
    if (r.guess && r.z > 0) { const gx = ex - r.guess * De, op = a * K.smooth(0.5, 1, r.z) * (r.guess < 27 || r.guess > 33 ? 1 : 0); c.globalAlpha = op; c.strokeStyle = C.sun; c.setLineDash([m * 0.22, m * 0.22]); c.beginPath(); c.moveTo(gx, y + De * 0.75); c.lineTo(gx, y + De * 0.75 + m * 2); c.stroke(); K.tag('gd', '你放在这儿', gx, y + De * 0.75 + m * 2.7, { op, ax: gx > s.x + s.w * 0.7 ? 0.75 : gx < s.x + s.w * 0.2 ? 0.15 : 0.5, color: C.sun }); } c.restore();
    const range = r.z >= 1 && r.sh > 0 ? 2.7 * De : De / 2; K.tag('re', '地球', ex, y - De / 2 - m * 0.95, { op: a, color: C.ink, ax: S.portrait ? 0.6 : 0.5 }); K.tag('rm', '月亮', mx, y - Math.max(range, mr) - m * 1.0, { op: a, ax: r.z > 0.9 ? 0.25 : 0.5, color: C.ink }); K.tag('rd', r.z > 0 ? '' : `${r.d < 9.95 ? r.d.toFixed(1) : Math.round(r.d)} 个地球远`, mx, y + mr + m * 1.5, { op: a, ax: 0.2, color: C.sun });
    K.tag('real', r.z >= 1 && r.count >= 30 ? '一直排到月亮，大约 30 个地球' : '', s.x + s.w / 2, y - 2.7 * wideDe(g) - m * (S.portrait ? 3.4 : 3.2), { op: a, size: S.portrait ? '1.05rem' : '1.35rem' }); K.tag('rs', '地球的影子', ex - 13 * De, y + De * 0.5 + m * 1.05, { op: a * r.sh, color: '#d9c49c' });
  };
  const wideDe = (g) => g.wide / 31.4;

  /* ---------- 每一页的镜头 ---------- */
  const base = { space: 1, full: 0, win: 0, port: 0, rays: 0, arcs: 0, who: 0, shadow: 0, names: 1, real: 0, lift: 0, moon: 1, ring: 0, big: 0, near: 0, room: 0, seg: 0 };
  const night = { ...base, space: 0, full: 1, win: 1, names: 0 }, both = { ...base, win: 1, port: 1, rays: 0.5 };
  const look = (W, o, sec = 1.4) => K.to(W.view, o, sec);
  const turnTo = (W, E, sec = 1.2) => { W.auto = 0; K.to(W, { E: W.E + off(E, W.E) }, sec); };
  const fresh = (W) => { W.goal = null; W.peek = W.busy = W.hideName = false; W.auto = 0; W.drag = false; W.real.px = null; };
  const TARGETS = [{ E: 90, t: '上弦月：右半边亮' }, { E: 270, t: '下弦月：左半边亮' }, { E: 38, t: '蛾眉月：右边一弯细牙' }];

  /* ---------- 今晚的月亮：按今天的日期算出它几点升起、天黑时在哪边 ---------- */
  const DIR = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'], side = (az) => DIR[Math.round(az / 45) % 8] + '边';
  const clock = (h) => { const n = Math.round(h) % 24; return n === 0 ? '半夜 12 点' : n < 5 ? `凌晨 ${n} 点` : n < 12 ? `早上 ${n} 点` : n < 18 ? `下午 ${n - 12 || 12} 点` : `晚上 ${n - 12} 点`; };
  const tonight = (ms) => { const n = Moon.night(ms), d = n.dark, E = d.E, far = Math.abs(off(E, 0));
    if (far < 14 || (d.alt < 5 && E < 90)) return { E, see: false, say: '今晚看不到月亮，它离太阳太近了。', act: '过几天的傍晚，去西边找一弯细细的蛾眉月。' };
    if (d.alt >= 5) return { E, see: true, say: `天黑的时候，它在${side(d.az)}的天上，${d.alt < 25 ? '不太高' : '高高的'}。`, act: E < 80 ? '它会慢慢落下去，别看晚了。和这里画的一样吗？' : '去窗边看一眼。和这里画的一样吗？' };
    if (n.rise !== null && n.rise > 12 && n.rise < 21.5) return { E, see: true, say: `它在${clock(n.rise)}左右从东边升起来。`, act: '等它爬高一点，去窗边看一眼。和这里画的一样吗？' };
    if (far >= 45 && n.seven.alt >= 5) return { E, see: true, say: `它要到${clock(n.rise)}左右才升起来，你已经睡了。`, act: `明天早上 7 点，去${side(n.seven.az)}的天上找它。` };
    return { E, see: true, say: '它要到天快亮的时候，才从东边升起来。', act: '那时你多半还在睡。先画下来，过几天的傍晚再到西边找它。' }; };
  const lunar = (now) => { try { const n = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric' }).formatToParts(now).filter((p) => p.type === 'month' || p.type === 'day').map((p) => p.value).join('').match(/^(.*?月)(\d+)/), d = +n[2], u = ['十', '一', '二', '三', '四', '五', '六', '七', '八', '九']; return '，农历' + n[1] + (d <= 10 ? '初' + u[d % 10] : d < 20 ? '十' + u[d - 10] : d === 20 ? '二十' : d < 30 ? '廿' + u[d - 20] : '三十'); } catch (e) { return ''; /* 旧浏览器没有农历 */ } };
  K.tonight = tonight;   // 给测试用

  K.lesson({
    setup: () => ({ E: 52, show: 52, prevE: 52, auto: 0, t: 0, seg: Array(12).fill(false), sh: { on: 0, tot: 0, y: 9, r: 1 }, geo: {}, win: {}, open: {}, goal: null, target: 0, peek: false, peekA: 0, busy: false, drag: false, real: { d: 2.2, z: 0, guess: 0, count: 0, sh: 0, ph: 0, px: null }, view: { ...night } }),
    gl: (G) => { P = K.planet(G); P.warm(); SKY = G && G.prog(skyShader); },
    update: (W, dt, t) => {
      W.t = t; const V = W.view, r = W.real; if (W.auto) W.E += W.auto * dt;
      if (W.drag && Math.abs(W.E - W.prevE) < 60) for (let i = 0, n = Math.max(1, Math.ceil(Math.abs(W.E - W.prevE) / 6)); i <= n; i++) W.seg[Math.floor(Moon.wrap(K.lerp(W.prevE, W.E, i / n)) / 30) % 12] = true; W.prevE = W.E;
      if (W.geo.o) shade(W); W.show += off(W.goal == null ? W.E : W.goal, W.show) * Math.min(1, dt * (W.goal == null && !W.peek ? 60 : 7)); W.peekA = K.lerp(W.peekA, W.peek ? 1 : 0, Math.min(1, dt * 8));
      if (r.z >= 1 && r.count < 30) { r.count = Math.min(30, r.count + dt * 13); if (r.count >= 30 && r.then) { r.then(); r.then = null; } } if (r.sh > 0) r.ph += dt * 0.55;
      if (r.px !== null && r.z === 0 && W.span) { const g = W.span, tight = g.wide / (r.d + 1.2) < g.e2 - 0.01, d = (g.ex - r.px) / g.De; if (!tight) r.d = K.clamp(d, 0.75, g.wide / g.e2 - 1.19); else r.d = K.clamp(r.d * Math.exp(K.clamp((g.left + K.S.rem * 0.8 - r.px) / (K.S.rem * 2.5), -1, 1) * dt * 1.15), g.wide / g.e2 - 1.21, 45); }
    },
    draw: (W, S, G, t) => { const V = W.view; place(W, S); if (V.real < 0.999) { if (V.win < 0.999 || V.full < 0.995) drawSpace(W, S, G, t); drawWindow(W, S, G, t); } if (V.real > 0.003) drawReal(W, S); if (V.room > 0.003) room(S.ctx, S, W, V.room); },
    scenes: [
      { h: '同一个月亮，怎么天天不一样？', p: '拖动日历，看看一个月里的月亮。', min: 1, say: '先别讲。请一个孩子上来慢慢拖一遍，全班用手比出月亮的形状。问：从初一到三十，月亮是先变胖还是先变瘦？亮的一边换过边吗？初一那天它在哪儿？（有的农历月只有二十九天，没有三十。）',
        enter: (W) => { fresh(W); look(W, night); turnTo(W, Moon.ofDay(5)); W.days = {}; },
        ui: (ui, W) => { ui.slider({ label: '农历', min: 1, max: 30, step: 1, value: 5, fmt: (d) => (d <= 10 ? '初' + '一二三四五六七八九十'[d - 1] : d === 20 ? '二十' : d === 30 ? '三十' : (d < 20 ? '十' : '廿') + '一二三四五六七八九'[(d % 10) - 1]), on: (d) => { W.days[d] = 1; turnTo(W, Moon.ofDay(d) + 0.01, 0.35); if (Object.keys(W.days).length > 5) K.done(); } }); ui.p('为了好比较，我们把每天的月亮都放在天上同一个位置。', 'sub'); } },
      { h: '是谁把月亮“咬”掉了一块？', p: '先猜一个。猜错没关系，待会儿自己来查。', min: 1, say: '让每个孩子都先选，举手统计四个选项各有多少人，写在黑板角上。大人里也有很多人选第一个。现在不公布答案。',
        enter: (W) => { fresh(W); look(W, { ...night, near: 0.5 }); turnTo(W, 62); }, ui: (ui) => ui.guess('who', GUESS) },
      { h: '飞到太空里看', p: ['太阳在右边。它照过来，月亮和地球都<b>只有一半是亮的</b>。', '拖着月亮绕地球走一圈，盯住亮的那一半。'], min: 2, say: '关键问题：月亮走到哪儿，亮的那一半朝着谁？让孩子说出“总是朝着太阳”。倒着拖也能看，但真的月亮只往箭头那个方向走。图里的月亮画大了、也画近了，后面会看到真实的样子。',
        enter: (W) => { const from = W.view.full; fresh(W); W.seg.fill(false); if (from > 0.5) { look(W, { lift: 1, near: 0, room: 0 }, 1.1); look(W, { space: 1, names: 0, rays: 0, shadow: 0, arcs: 0, who: 0, ring: 0, real: 0, big: 0, port: 0, seg: 0 }, 0.01); K.later(0.75, () => look(W, { win: 0 }, 0.8)); K.later(1.6, () => look(W, { ...base, rays: 1, seg: 1 }, 0.7)); } else look(W, { ...base, rays: 1, seg: 1 }); turnTo(W, 62, 0.4); },
        ui: (ui) => ui.tasks([{ text: '拖着月亮走完一圈', test: (W) => W.seg.every(Boolean) }], () => ui.p('不管走到哪儿，亮的总是<b>朝着太阳</b>的那一半。')) },
      { h: '再站回地上看', p: '<b style="color:#8fd0ff">蓝弧</b>朝着我们，<b>黄弧</b>被太阳照亮。两道弧叠在一起、变白的地方，就是我们看见的月亮。', min: 3, say: '这是整节课最重要的一页。每拖到一个位置，先停一下，请孩子看白的一段有多长，说出“小窗里会是什么样”，再看小窗。下弦月为什么亮在左边？月亮在下面时，小人是头朝下的。请孩子转过身，或者把平板倒过来，从小人那里看。有孩子问“满月的时候，地球不会挡住阳光吗”，先记在黑板上，后面两页回答。',
        enter: (W) => { fresh(W); look(W, { ...both, arcs: 1, who: 1, big: 1 }); turnTo(W, 50, 0.8); }, ui: (ui) => ui.tasks([{ text: '找到完全看不见的月亮', after: '新月：看不见', test: (W) => Math.abs(off(W.E, 0)) < 7 }, { text: '找到右边一半亮', after: '上弦月：右半边亮', test: (W) => Math.abs(off(W.E, 90)) < 5 }, { text: '找到整个圆月', after: '满月：整个都亮', test: (W) => Math.abs(off(W.E, 180)) < 7 }, { text: '找到左边一半亮', after: '下弦月：左半边亮', test: (W) => Math.abs(off(W.E, 270)) < 5 }]) },
      { h: '会不会是地球的影子？', min: 2, say: '让猜“影子”的孩子来当侦探。阳光照不到地球背后，那一条暗的就是影子，它永远在太阳的反方向。半个月亮的时候，月亮离影子远着呢。再请孩子比一比两种缺口：半个月亮的边是直的，影子咬出来的边是弯的。最后那个问题先不回答，留到下一页。',
        enter: (W) => { fresh(W); look(W, { ...both, shadow: 1, rays: 0.4 }); turnTo(W, 135, 0.8); },
        ui: (ui) => { ui.p(K.mem('who') === 0 ? '你猜的就是它。阳光照不到地球背后，那里就是影子。' : '很多人都这么猜。阳光照不到地球背后，那里就是影子。'); const msg = {}; ui.tasks([{ text: '拖到能看见半个月亮的地方，影子碰到它了吗？', after: '半个月亮，影子碰不到它', test: (W) => Math.min(Math.abs(off(W.E, 90)), Math.abs(off(W.E, 270))) < 5, done: () => { msg.a.hidden = msg.b.hidden === false; ui.reveal(msg.a); } }, { text: '再把月亮拖进影子里', after: '月亮进了影子，这叫月食', test: (W) => W.sh.tot > 0.85, done: () => { msg.a.hidden = true; msg.b.hidden = false; ui.reveal(msg.b); } }]); msg.a = ui.p('没有影子，它照样只亮半边。而且半个月亮的边是<b>直的</b>。'); msg.b = ui.p('影子咬出来的边是<b>弯的</b>，和半个月亮不一样。可上一页，满月明明是亮的。怎么回事？'); msg.a.hidden = msg.b.hidden = true; } },
      { h: '月亮到底有多远？', min: 2, say: '课本插图为了画得下，大多把月亮画近了。先让几个孩子把月亮拖到自己觉得对的地方，再按“揭晓”。月亮走的路是歪的，满月时有时偏上，有时偏下，画面把很多个月的满月连起来放给你看。只有碰巧穿过那条细影子，才是月食。',
        enter: (W) => { fresh(W); Object.assign(W.real, { d: 2.2, z: 0, guess: 0, count: 0, sh: 0, ph: 0, then: null }); look(W, { ...base, names: 0, real: 1 }, 1); },
        ui: (ui) => { const q = ui.p('这一次，大小比例是真的。你觉得月亮该放多远？往左拖，拖到边上还能更远。'), b = ui.buttons([{ text: '揭晓', on: (W) => { const r = W.real; if (r.z > 0) return; r.px = null; r.guess = r.d; const from = Math.log(r.d), k = { z: 0 }; b[0].parentNode.hidden = true; q.innerHTML = `${Math.abs(r.d - 30) < 5 ? '你放得很准。' : ''}月亮离我们 38 万千米。一架客机不停地飞，也要飞<b>十七八天</b>。`; r.z = 0.001; K.to(r, { z: 1 }, 2.4); const step = () => { if (K.W.real.guess !== r.guess) return; r.d = Math.exp(K.lerp(from, Math.log(30.17), K.ease.io(K.clamp(r.z)))); if (r.z < 1) K.later(0.001, step); }; step(); r.then = () => { K.done(); K.sfx.ok(); K.later(1.6, () => { K.to(r, { sh: 1 }, 1.2); ui.reveal(ui.p('影子只有细细一条。满月时，月亮多半从它上面或下面过去，所以月食很少见。')); }); }; } }]); } },
      { h: '这次你来当太空导演', min: 2, say: '小窗里是目标，不会跟着动了。请孩子先用手指指出月亮该在哪儿，说出理由，再拖过去按“就放这儿”。放错时，小窗会换成从那个位置真正看到的样子，目标缩小挂在旁边，让孩子自己比。',
        enter: (W) => { fresh(W); W.target = 0; W.goal = TARGETS[0].E; look(W, { ...both, who: 1 }); turnTo(W, 180, 0.8); }, leave: (W) => fresh(W),
        ui: (ui, W) => { const ask = '想让地上的人看到小窗里的月亮，该把月亮放在哪儿？', q = ui.p(ask); ui.tasks(TARGETS.map((g, i) => ({ text: g.t, hold: 0, test: (w) => w.target > i })));
          const btn = ui.buttons([{ text: '就放这儿', on: () => { if (W.goal == null || W.busy) return; const g = TARGETS[W.target], d = off(W.E, g.E), wrong = Math.sin(W.E * D) * Math.sin(g.E * D) < 0; W.busy = true;
            if (Math.abs(d) < 15) { W.target++; if (W.target < TARGETS.length) { q.textContent = '对了，地上的人看到的正是它。再来一个。'; K.later(1.6, () => { W.busy = false; W.goal = TARGETS[W.target].E; q.textContent = ask; }); } else { btn.parentNode.hidden = true; q.textContent = '三个都放对了。再随便拖拖看，小窗又会跟着变了。'; K.later(1.2, () => { W.goal = null; }); } }
            else { W.peek = true; W.goal = null; q.innerHTML = '<b>' + (wrong ? '亮的一边反了。站到小人那里看，太阳在他的哪只手那边？' : Moon.lit(W.E) > Moon.lit(g.E) ? '太胖了。往太阳那边挪一点。' : '太瘦了。离太阳远一点。') + '</b>'; K.later(3, () => { W.peek = W.busy = false; W.goal = TARGETS[W.target].E; q.textContent = ask; }); } } }])[0]; } },
      { h: '合上图，想一想', min: 2, say: '这一页没有月亮可拖，要靠脑子里的画面。答错了先看解释再选一次。可以让孩子用拳头当月亮，在头的周围比划。答完以后，天上的月亮会变成正确的样子。',
        enter: (W) => { fresh(W); look(W, { ...night, near: 1 }); turnTo(W, 90, 1.2); },
        ui: (ui) => ui.quizzes([
          { q: '天上挂着半个月亮。另外半个去哪儿了？', options: [{ t: '被地球的影子盖住了', why: '影子在背对太阳的那一边。半个月亮的时候，月亮在旁边，影子够不着它。' }, { t: '还在那儿，只是没被照亮', ok: true, why: '月亮一直是个完整的球。朝着太阳的一半亮着，另一半是黑的，我们正好从侧面看过去。' }, { t: '绕到地球后面去了', why: '月亮没有少一块。刚才在太空里看，它走到哪儿都是一个完整的球。' }] },
          { q: '太阳刚从西边落下，月亮正从东边升起。这时的月亮是什么样？', before: (W) => look(W, { moon: 0 }, 0.5), after: (W) => { turnTo(W, 180, 0.01); look(W, { moon: 1 }, 1.2); }, options: [{ t: '半个月亮', why: '看到半个的时候，太阳应该在月亮的侧面。现在它们一个在西，一个在东。' }, { t: '细细的一弯', why: '细月牙总是跟在太阳旁边。现在它们离得最远。' }, { t: '圆圆的满月', ok: true, why: '太阳和月亮一西一东，月亮亮的那一面正对着我们，所以是圆的。' }] },
          { q: '有人画了一幅画：半夜十二点，一弯蛾眉月高高挂在天上。哪里不对？', before: (W) => look(W, { moon: 0 }, 0.5), after: (W) => { turnTo(W, 36, 0.01); look(W, { moon: 1 }, 1.2); }, options: [{ t: '半夜看不到月亮', why: '满月整夜都在天上，半夜也看得到。再想想蛾眉月离太阳有多近。' }, { t: '蛾眉月早就落山了', ok: true, why: '蛾眉月离太阳近。太阳落山后不久，它也跟着落下去，等不到半夜。' }, { t: '蛾眉月应该更圆', why: '蛾眉月本来就是一弯细牙，形状没画错。再想想时间。' }] }]) },
      { h: '讲给一个人听', min: 2, say: '请孩子对着图，用自己的话讲一遍：太阳在哪儿，月亮在哪儿，我们为什么只看到这么多。再回头看黑板角上的投票，看看有多少人改了主意。',
        enter: (W) => { fresh(W); look(W, { ...base, ring: 1, who: 1, rays: 0.4 }); W.auto = 16; },
        ui: (ui) => { const g = K.mem('who'); ui.p('太阳总是照亮月亮的一半。月亮绕着地球走，大约一个月一圈，<b>我们看到多少亮面，每天都在变</b>。'); if (g != null) ui.p(g === 3 ? '你一开始就猜对了。现在你能说出为什么了。' : `一开始你猜的是“${GUESS[g]}”。现在你会怎么说？`, 'sub'); }, free: true },
      { h: '今晚的月亮', min: 1, say: '这一页按今天的日期算，默认站在中国东部；越往西，月亮升起得越晚。作业：连续五个晚上，在同一时间、同一地点把月亮画下来，记下时间和方向。橘子实验很值得真的做一次：橘子要举过头顶，不然背对台灯时会被自己的头影挡住，那就成了月食。向左转，顺序才和真的一样。不要盯着灯泡看，更不要直接看太阳。',
        enter: (W) => { fresh(W); look(W, { ...night, room: 1 }, 1.6); turnTo(W, tonight(Date.now()).E, 1.6); },
        ui: (ui) => { const now = new Date(), d = tonight(now.getTime()), a = ui.p(`${now.getMonth() + 1} 月 ${now.getDate()} 日${lunar(now)}`), n = ui.eq(`<span class="big">${Moon.name(d.E)}</span>`), b = ui.p(d.say), e = ui.p(d.act), btn = ui.buttons([{ text: '用橘子试一试', on: () => { [a, n, b, e, btn.parentNode].forEach((x) => { x.hidden = true; }); ui.p('关灯，只开一盏台灯当太阳。'); ui.p('面对台灯，把橘子举得比头顶高一点。橘子就是月亮，你的头是地球。'); ui.p('慢慢向左转一圈，盯着橘子看。你能找齐四种月相吗？'); } }])[0]; }, free: true },
    ],
  });

  // 松手时离四个特殊位置很近，就轻轻吸过去
  const settle = (W) => { W.drag = false; const n = [0, 90, 180, 270].find((x) => Math.abs(off(W.E, x)) < 7); if (n !== undefined && !W.seg.some((x) => !x && W.view.seg > 0.5)) K.to(W, { E: W.E + off(n, W.E) }, 0.25); };
  K.handle({ label: '月亮，左右方向键也能移动', at: (W) => ({ x: W.geo.mx || 0, y: W.geo.my || 0 }), r: (W) => (W.geo.mr || 20) * 1.35, on: (W) => W.view.space > 0.9 && W.view.names > 0.5 && W.view.real < 0.5 && W.view.full < 0.5 && !W.peek, start: (W) => { W.auto = 0; W.drag = true; K.stop(W); }, end: settle, move: (x, y, W) => { const g = W.geo; if (Math.hypot(x - g.ex, y - g.ey) < g.er * 0.6) return; W.E += off(Math.atan2(g.ey - y, x - g.ex) / D, W.E); }, key: (dx, dy, W) => { W.auto = 0; W.drag = true; W.E += (dy ? -dy : -dx) * 5; K.later(0.1, () => { W.drag = false; }); } });
  K.handle({ label: '月亮的距离，左右方向键也能移动', at: (W) => { const g = W.span || { ex: 0, y: 0, De: 1 }; return { x: g.ex - W.real.d * g.De, y: g.y }; }, r: (W) => (W.span ? W.span.De * 0.2 : 20), on: (W) => W.view.real > 0.5 && W.real.z === 0, start: (W) => { const g = W.span; W.real.px = g.ex - W.real.d * g.De; }, end: (W) => { W.real.px = null; }, move: (x, y, W) => { W.real.px = x; }, key: (dx, dy, W) => { W.real.d = K.clamp(W.real.d - (dx || dy) * Math.max(0.2, W.real.d * 0.08), 0.75, 45); } });
})();
