/* 把弯的放大到变直。整节课是一座黄昏后的雪碗：剖面就是 y = x²，1 份 = 100 米。
   镜头盯住滑雪的人脚下那一点 P，放大倍数是 10 的 W.lz 次方；雪面永远由 Slope 里的函数算出来。 */
(() => {
  const { clamp, lerp, smooth, TAU } = K, M = Slope, INK = '#f4ede0', RED = '#ffa184', COLD = '#a9cbf7', GOLD = '#ffd98c';
  const nb = (s) => `<span class="nw">${s}</span>`;

  /* ---------- 画面：天空和远山烘焙一次，雪坡每帧在着色器里算 ---------- */
  const SKY = `
  float rg(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){float n=1.-abs(2.*noise(p)-1.);s+=a*n*n;p=p*2.07+11.3;a*=.5;}return s;}
  float ht(float x,float f,float o){return rg(vec2(x*f+o,o*1.7));}
  float r2(vec2 p){float n=1.-abs(2.*noise(p)-1.);p=p*2.07+11.3;float m=1.-abs(2.*noise(p)-1.);return .5*n*n+.25*m*m+.11;}
  // 山体：主脊往下分出支脊，左右两面一明一暗，雪压在缓处，石头露在陡处
  float body(vec2 p){float a=.55,s=0.;p+=.35*vec2(noise(p*1.3+3.),noise(p*1.3+9.));for(int i=0;i<6;i++){float n=1.-abs(2.*noise(p)-1.);s+=a*n;p=mat2(1.55,1.25,-1.25,1.55)*p+5.7;a*=.52;}return s;}
  vec3 layer(vec3 c,vec2 q,float base,float amp,float f,float o,vec3 lit,vec3 dark,vec3 rose,float haze,float ww){
    float h=base+amp*(ht(q.x,f,o)-.45),d=h-q.y,e=.0018,d0=base+amp*(r2(vec2(q.x*f+o,o*1.7))-.45)-q.y;
    vec2 m=vec2(q.x*f*2.6+d0*f*.9*sin(q.x*3.+o),d0*f*1.9+o);
    float k=(body(m)-body(m+vec2(.075,-.045)))*3.4,r=smoothstep(-.34,.42,k),rock=smoothstep(.50,.72,noise(m*7.)*.55+noise(m*15.)*.3+abs(k)*.45);
    vec3 s=mix(dark,lit,r);s=mix(s,s*vec3(.55,.56,.66),rock*.55*(1.-haze));
    s+=rose*smoothstep(-.02,.55,k)*smoothstep(ww,ww*.05,d+.03*noise(m*4.))*(1.-.4*rock)*1.7;          // 只有山尖还接得到最后一线光
    s=mix(s,vec3(.36,.40,.61),clamp(haze+smoothstep(.03,.30,d)*.80,0.,1.));
    return mix(c,s,smoothstep(-e,e,d));}
  void main(){vec2 q=vec2((uv.x-.5)*2.,uv.y);float y=q.y;
    vec3 c=mix(vec3(.86,.56,.47),vec3(.52,.44,.58),smoothstep(.36,.54,y));c=mix(c,vec3(.20,.28,.50),smoothstep(.47,.74,y));c=mix(c,vec3(.055,.10,.23),smoothstep(.66,1.02,y));
    float g=exp(-pow((q.x-.34)/.55,2.))*exp(-pow((y-.40)/.16,2.));c+=vec3(.26,.12,.05)*g;
    float cl=fbm(vec2(q.x*2.1,y*13.))*smoothstep(.40,.52,y)*smoothstep(.86,.58,y);c=mix(c,mix(vec3(.93,.60,.52),vec3(.34,.38,.58),smoothstep(.46,.66,y)),smoothstep(.40,.74,cl)*.55);
    vec2 sc=vec2(q.x*2.,y*2.)*110.,si=floor(sc);float sr=hash(si+7.);if(sr>.988){vec2 o=fract(sc)-.5-(vec2(hash(si+1.),hash(si+2.))-.5)*.5;c+=vec3(.85,.9,1.)*smoothstep(.16,.02,length(o))*(sr-.988)*60.*smoothstep(.66,.92,y);}
    c=layer(c,q,.50,.27,1.9,3.1,vec3(.50,.55,.75),vec3(.25,.31,.53),vec3(.98,.47,.36),.18,.20);
    c=layer(c,q,.375,.22,2.6,8.4,vec3(.40,.49,.73),vec3(.16,.23,.44),vec3(.52,.25,.24),.05,.10);
    c+=(hash(uv*uRes)-.5)*.008;gl_FragColor=vec4(c,1.);}`;

  const SNOW = `
  uniform sampler2D uBg;uniform vec2 uP,uBgR;uniform vec4 uS,uT;uniform vec4 uG,uH;uniform float uM,uZ,uA,uBand,uLz,uDim,uDrop,uFr,uPx,uShade;uniform float uO[7],uF[7];
  float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,256.),b=mod(i+1.,256.);return mix(mix(hash(a),hash(vec2(b.x,a.y)),f.x),mix(hash(vec2(a.x,b.y)),hash(b),f.x),f.y);}
  // 一种坡形：g = (P 点的 x, P 点的高, 真曲线画到哪儿, 三次项)，k = 左右两边的斜率和弯度
  float one(float x,vec4 k,vec4 g){float w=x/uZ,q=x<0.?k.x*x+k.y*x*w:k.z*x+k.w*x*w;q+=g.w*x*w*w;
    if(g.z<50.){float X=g.x+w,u=abs(X)-g.z;if(u>0.){float n=X<0.?0.:9.;q=(g.z*g.z+2.*g.z*u*exp(-(X<0.?2.6:2.2)*u)-(X<0.?.03:.22)*u+(noise(vec2(u*1.7+n,n))-.5)*.30*smoothstep(.1,.9,u)+(noise(vec2(u*7.+n,n))-.5)*.05*smoothstep(.1,.6,u)-g.y)*uZ;}}
    return q;}
  float S(float x){float q=one(x,uS,uG);if(uM>0.)q=mix(q,one(x,uT,uH),uM);
    if(uDrop>0.)q-=uDrop*uZ*smoothstep(-.02,.10,x/uZ+.03*(noise(vec2(x*.004,3.))-.5));
    return q;}
  void main(){
    vec2 px=vec2(uv.x*uRes.x,(1.-uv.y)*uRes.y);float x=px.x-uP.x,y=uP.y-px.y,k=clamp(uLz/3.,0.,1.);
    float h=S(x),v=y-h,e=clamp(v>0.?uBand*.9:-v*.55,1.5,uDrop>0.?.05*uBgR.y:9e3),sl=(S(x+1.5)-S(x-1.5))/3.,sw=(S(x+e)-S(x-e))/(2.*e),iv=1./sqrt(1.+sl*sl),pd=v*(v<-3.?1./sqrt(1.+sw*sw):iv);
    vec2 b=vec2(.5+(px.x/uRes.x-.5)*min(uRes.x/uBgR.y*.5,.97)*(1.-.42*k)+uA*.008,1.-(px.y-uBgR.x)/uBgR.y);b.y=.45+(b.y-.45)*(1.-.42*k);
    vec3 c=texture2D(uBg,clamp(b,vec2(.002),vec2(.998)),uLz*1.9).rgb;
    // 跟着放大倍数走的雪纹：每一层的疏密是 2 的幂，近了旧的一层淡出、新的一层淡入
    float bn=0.,fn=0.,am=.42,sum=0.,D=max(-pd,0.),t=v/uBand,far=t/(1.25-clamp(t,0.,1.))*uBand;
    for(int i=0;i<7;i++){float w=i==0?uFr:i==6?1.-uFr:1.;vec2 q=vec2((uO[i]+x*uF[i])*.25,0.);
      fn+=(pn(q*1.7+vec2(0.,D*uF[i]*1.05+float(i)*9.))-.5)*w*am;if(t>-.2&&t<1.4)bn+=(pn(q*2.6+vec2(far*uF[i]*.8,far*uF[i]*1.5+float(i)*5.))-.5)*w*am;sum+=w*am;am*=1.12;}
    fn/=sum;bn/=sum;fn*=2.2;bn*=2.2;
    vec2 N=vec2(-sl,1.)*iv;float lam=clamp(dot(N,vec2(.80,.42)),-1.,1.),sunny=smoothstep(.05,.95,lam);
    // 剖面：越往下越暗，一层一层压实的雪
    float T=D/(uBgR.y*.62);
    vec3 cut=mix(vec3(.66,.76,.92),vec3(.34,.46,.72),smoothstep(0.,.10,T));cut=mix(cut,vec3(.145,.225,.44),smoothstep(.05,.42,T));cut=mix(cut,vec3(.055,.095,.215),smoothstep(.30,1.02,T));
    float ice=smoothstep(.075,.0,abs(fn-.10))*.5+smoothstep(.05,.0,abs(fn+.16))*.35;
    cut*=1.+fn*.46;cut=mix(cut,cut*vec3(.70,.80,1.02),ice*.34);
    float gr=pn(vec2(uO[1]+x*uF[1],D*uF[1]+3.))-.5;cut*=1.+gr*.20;float g2=pn(vec2(uO[0]+x*uF[0],D*uF[0]+11.))-.5;cut*=1.+g2*.16;
    cut+=vec3(.95,.52,.42)*sunny*exp(-D/(uBgR.y*.028))*.30;
    // 特别近的时候，看得见一粒一粒的雪
    if(uLz>1.6){float g=smoothstep(1.7,3.,uLz),s1=max(5.,uPx*6.);vec2 q=vec2(x,y)/s1,i=floor(q),f=fract(q);float d1=9.,d2=9.;vec2 id=i;for(int a=-1;a<=1;a++)for(int e=-1;e<=1;e++){vec2 o=vec2(float(a),float(e)),r=o+vec2(hash(i+o),hash(i+o+41.))*.85-f;float l=dot(r,r);if(l<d1){d2=d1;d1=l;id=i+o;}else if(l<d2)d2=l;}
      float ed=smoothstep(.0,.30,sqrt(d2)-sqrt(d1)),tone=hash(id+5.);cut=mix(cut,cut*(.80+.34*tone)*(.80+.24*ed)+vec3(.35,.42,.52)*pow(tone,14.)*ed*exp(-T*2.)*.7,g*.85);}
    // 剖面后面，往远处去的雪面
    vec2 M=vec2(-sw,1.)/sqrt(1.+sw*sw);float sun2=smoothstep(.05,.95,clamp(dot(M,vec2(.80,.42)),-1.,1.));vec3 top=mix(vec3(.56,.66,.86),vec3(.37,.47,.71),clamp(t,0.,1.));top*=.80+.34*clamp(dot(M,vec2(.35,.93)),0.,1.);top*=1.+bn*.62;top+=vec3(1.,.55,.42)*sun2*(.30+.5*max(bn,0.));
    float sp=pn(vec2(uO[0]+x*uF[0],far*uF[0]*1.4+7.));top+=vec3(.9,.92,1.)*smoothstep(.93,.99,sp)*.55;
    float bk=uBand*(1.+.22*bn),aB=smoothstep(bk+1.2,bk-1.2,v),aF=smoothstep(.7,-.7,pd);
    c=mix(c,top,aB);cut+=vec3(.24,.26,.27)*smoothstep(2.6*uPx,0.,D);c=mix(c,cut,aF);
    c+=(vec3(.40,.44,.62)-c)*.10*smoothstep(.35,.0,uv.y)*0.;
    c*=1.-uDim*smoothstep(1.,.35,px.x/max(uShade,1.));
    vec2 z=uv-.5;c*=1.-.42*dot(z,z);c*=1.-.32*smoothstep(.88,1.,uv.y);c+=(hash(px+fract(uTime))-.5)*.010;gl_FragColor=vec4(c,1.);}`;

  /* ---------- 这一帧的形状：在 P 点左右两边的斜率和弯度 ---------- */
  // 雪碗、跳台尖、起伏的坡，都写成「离 P 点 d 远，高出多少」
  const SHAPE = {
    bowl: (W) => ({ sL: M.df(W.a), cL: 1, sR: M.df(W.a), cR: 1, cu: 0, rim: M.RIM, fa: M.f(W.a), a: W.a }),
    lip: () => ({ sL: M.lip.L, cL: M.lip.cL, sR: M.lip.R, cR: M.lip.cR, cu: 0, rim: 99, fa: 0, a: 0 }),
    wave: (W) => { const a = W.wa, w = M.wave; return { sL: w.df(a), cL: 3 * w.k * a, sR: w.df(a), cR: 3 * w.k * a, cu: w.k, rim: 99, fa: w.f(a), a }; },
    cliff: () => ({ sL: 0.04, cL: 0.02, sR: 0.015, cR: 0.012, cu: 0, rim: 99, fa: 0, a: 0 }),
  };
  const rise1 = (g, d) => { const x = g.a + d; if (g.rim < 50 && Math.abs(x) > g.rim) return M.terrain(x) - g.fa; return (d < 0 ? g.sL * d + g.cL * d * d : g.sR * d + g.cR * d * d) + g.cu * d * d * d; };
  const rise = (W, d) => { const y = rise1(W.g, d); return W.m > 0 ? lerp(y, rise1(W.g2, d), W.m) : y; };

  // 画面主体能用的地方。竖屏时给底下的放大环让出一条
  const box = (W, S) => { const s = S.safe, cut = !W.ringOn ? 0 : S.portrait ? S.rem * 3.7 : S.h < 500 ? S.rem * 1.1 : 0; return { x: s.x, y: s.y, w: s.w, h: Math.max(60, s.h - cut) }; };
  const frame = (W, S) => {
    const V = W.V, s = (W.box = box(W, S)), g = SHAPE[W.shape](W), g2 = W.m > 0 ? SHAPE[W.was](W) : g, z0 = Math.min(s.h / V.u, s.w / V.w), z = z0 * Math.pow(10, W.lz), f = smooth(0, 0.8, W.lz), A = lerp(g.a, g2.a, W.m), Fa = lerp(g.fa, g2.fa, W.m);
    const bx = s.x + s.w * V.bx + (A - V.cx) * z0, by = s.y + s.h * V.by - Fa * z0, X = lerp(bx, s.x + s.w * 0.5, f), Y = lerp(by, s.y + s.h * V.zy, f);
    W.g = g; W.g2 = g2; W.A = A; W.z = z; W.z0 = z0; W.P = { x: X, y: Y };
    W.at = (d) => ({ x: X + d * z, y: Y - rise(W, d) * z });     // 雪面上离 P 点 d 远的地方
    W.map = (dx, dy) => ({ x: X + dx * z, y: Y - dy * z });
  };

  /* ---------- 铅笔线 ---------- */
  const pencil = (c, x1, y1, x2, y2, { col = INK, w = 1, op = 1, dash = null } = {}) => { const L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.5 || op < 0.01) return; const u = K.S.rem / 16, nx = -(y2 - y1) / L, ny = (x2 - x1) / L; c.save(); c.lineCap = 'round'; if (w > 1.7) { c.globalAlpha = op * 0.45; c.strokeStyle = '#0b1530'; c.lineWidth = u * w * 2.6; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); } c.strokeStyle = col; if (dash) c.setLineDash(dash.map((v) => v * u)); for (let i = 0; i < 2; i++) { const o = (i ? 0.5 : -0.4) * u * w, m = (i ? -0.7 : 0.8) * u * Math.min(1, L / 200); c.globalAlpha = op * (i ? 0.45 : 0.9); c.lineWidth = u * w * (i ? 0.8 : 1.35); c.beginPath(); c.moveTo(x1 + nx * o, y1 + ny * o); c.quadraticCurveTo((x1 + x2) / 2 + nx * (o + m), (y1 + y2) / 2 + ny * (o + m), x2 + nx * o * 0.4, y2 + ny * o * 0.4); c.stroke(); } c.restore(); };
  // 过 P 点、斜率为 k 的直线，画到舞台边上
  const ray = (W, S, k, from, to, o) => { const P = W.P, z = W.z; if (!S.portrait) from = Math.max(from, (S.safe.x - P.x) / z); pencil(S.ctx, P.x + from * z, P.y - k * from * z, P.x + to * z, P.y - k * to * z, o); };
  const reach = (W, S, k, half) => half / Math.sqrt(1 + k * k) / W.z;

  /* ---------- 滑雪的人：以雪板底面正中为原点，单位米，脸朝 +x ---------- */
  const limb = (c, pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
  const path = (c, pts) => { c.beginPath(); pts.forEach((p, i) => { if (!i) c.moveTo(p[0], p[1]); else if (p.length === 2) c.lineTo(p[0], p[1]); else if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]); else c.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]); }); c.closePath(); };
  const lg = (c, x0, y0, x1, y1, a) => { const g = c.createLinearGradient(x0, y0, x1, y1); a.forEach(([t, k]) => g.addColorStop(t, k)); return g; };
  const skier = (c, x, y, ang, s, face, op, lean, lz) => {
    if (op < 0.01) return; const near = smooth(1.3, 2.4, lz);
    c.save(); c.globalAlpha = op; c.translate(x, y); c.rotate(-ang); c.scale(s, -s);
    // 雪板：分层的侧边，红色板面
    const th = Math.max(0.022, 3.4 / s), L = 0.86, dir = face < 0 ? -1 : 1;
    c.save(); c.scale(dir, 1);
    c.fillStyle = lg(c, 0, 0, 0, th, [[0, '#0d1220'], [0.16, '#8f98ab'], [0.2, '#c49a6b'], [0.62, '#a87c52'], [0.66, '#7f1d17'], [1, '#d9462f']]);
    if (near < 0.05) c.fillStyle = '#e8593f';
    path(c, [[-L, 0], [L * 0.86, 0], [L * 0.97, 0.004, L * 1.05, 0.075], [L * 1.03, 0.075 + th * 0.7], [L * 0.95, th * 0.95, L * 0.84, th], [-L * 0.98, th]]); c.fill();
    c.fillStyle = 'rgba(255,214,196,.75)'; c.fillRect(-L * 0.97, th * 0.93, L * 1.8, th * 0.07);
    c.restore();
    // 身体随重心前倾；人总是站得比雪板更直一点
    c.save(); c.scale(face, 1); c.translate(0, th);
    const j = '#c93a2b', jd = '#7e1f22', p1 = '#1d2743', p2 = '#2d3b61';
    // 雪鞋
    const boot = (ox, dk) => {
      c.save(); c.translate(ox, 0); c.fillStyle = lg(c, -0.13, 0.05, 0.19, 0.16, dk ? [[0, '#10172b'], [1, '#222b48']] : [[0, '#141b33'], [0.35, '#263256'], [0.72, '#46568a'], [1, '#8a94bd']]); path(c, [[-0.125, 0.018], [-0.135, 0.12, -0.108, 0.22], [-0.098, 0.33], [0.075, 0.345], [0.088, 0.22], [0.10, 0.15, 0.17, 0.115], [0.215, 0.09, 0.205, 0.018]]); c.fill();
      if (!dk && near > 0) {
        c.save(); c.clip(); c.globalAlpha = op * near; c.fillStyle = lg(c, 0, 0.0, 0, 0.36, [[0, 'rgba(6,10,24,.62)'], [0.3, 'rgba(6,10,24,0)'], [1, 'rgba(6,10,24,.35)']]); c.fillRect(-0.2, 0, 0.5, 0.4);
        c.lineCap = 'round'; const seam = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(pts[0], pts[1]); c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); c.stroke(); };
        [[-0.14, 0.135, 0.0, 0.11, 0.13, 0.145], [-0.14, 0.225, -0.02, 0.20, 0.11, 0.235]].forEach((q) => { seam(q, 0.010, 'rgba(5,9,22,.8)'); seam(q.map((v, i) => (i % 2 ? v - 0.0075 : v)), 0.0035, 'rgba(170,186,226,.35)'); });
        [[-0.005, 0.085, 0.10], [0.0, 0.18, 0.085], [-0.005, 0.285, 0.075]].forEach(([x, y, w]) => { c.save(); c.translate(x, y); c.rotate(0.06); c.strokeStyle = 'rgba(5,9,22,.6)'; c.lineWidth = 0.020; c.beginPath(); c.moveTo(0, -0.003); c.lineTo(w, -0.003); c.stroke(); c.strokeStyle = lg(c, 0, 0, w, 0, [[0, '#56618a'], [0.6, '#a9b3cf'], [1, '#e9d6d2']]); c.lineWidth = 0.013; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.stroke(); c.fillStyle = 'rgba(10,15,32,.75)'; for (let i = 1; i < 6; i++) c.fillRect(w * i / 7, -0.004, 0.004, 0.008); c.restore(); });
        c.restore();
        // 固定器：前后两块，压着鞋头和鞋跟
        c.globalAlpha = op * near; c.fillStyle = lg(c, 0.12, 0, 0.26, 0.07, [[0, '#1a2138'], [1, '#59668f']]); path(c, [[0.135, 0], [0.135, 0.035], [0.15, 0.062, 0.19, 0.066], [0.235, 0.06, 0.25, 0.028], [0.262, 0]]); c.fill(); c.fillStyle = lg(c, -0.21, 0, -0.1, 0.1, [[0, '#0f1529'], [1, '#3b4769']]); path(c, [[-0.215, 0], [-0.225, 0.045, -0.185, 0.095], [-0.15, 0.10, -0.128, 0.07], [-0.10, 0.04, -0.10, 0]]); c.fill(); c.fillStyle = '#090d1b'; c.fillRect(-0.128, 0, 0.27, 0.014);
      } c.restore(); };
    boot(-0.05, true); boot(0, false); c.translate(0, 0.27); c.rotate(-ang * face * 0.42 + lean); c.translate(0, -0.27);
    // 后面的手臂和雪杖
    limb(c, [[0.05, 1.22], [0.20, 0.98], [0.40, 0.95]], 0.105, jd); c.globalAlpha = op * (1 - smooth(2.1, 2.5, lz)); limb(c, [[0.40, 1.03], [0.02, 0.10]], Math.max(0.014, 1.1 / s), '#59627c'); c.globalAlpha = op;
    limb(c, [[-0.04, 0.30], [0.14, 0.54], [-0.10, 0.86]], 0.165, p1); limb(c, [[0.0, 0.32], [0.20, 0.55], [-0.08, 0.88]], 0.175, lg(c, -0.1, 0, 0.3, 0, [[0, p1], [1, p2]]));
    c.strokeStyle = 'rgba(214,190,206,.55)'; c.lineWidth = 0.014; c.beginPath(); c.moveTo(0.075, 0.40); c.quadraticCurveTo(0.31, 0.55, 0.12, 0.76); c.stroke();
    // 红外套
    c.fillStyle = lg(c, -0.22, 0.9, 0.30, 1.15, [[0, '#6d1a20'], [0.42, '#b53128'], [0.8, '#e2553a'], [1, '#ff9a78']]); path(c, [[-0.23, 0.86], [-0.27, 1.02, -0.17, 1.22, -0.05, 1.38], [0.02, 1.46, 0.17, 1.46, 0.21, 1.36], [0.25, 1.20, 0.17, 1.02, 0.10, 0.84], [-0.05, 0.76, -0.23, 0.86]]); c.fill();
    c.strokeStyle = 'rgba(70,12,18,.55)'; c.lineWidth = 0.012; c.beginPath(); c.moveTo(-0.215, 0.95); c.quadraticCurveTo(-0.04, 0.87, 0.125, 0.94); c.moveTo(0.04, 1.36); c.quadraticCurveTo(0.10, 1.12, 0.03, 0.90); c.stroke();
    // 前面的手臂、手套、雪杖
    c.globalAlpha = op * (1 - smooth(2.1, 2.5, lz)); limb(c, [[0.60, 1.10], [0.16, 0.06]], Math.max(0.014, 1.2 / s), '#aab4ca'); c.strokeStyle = '#aab4ca'; c.lineWidth = 0.012; c.beginPath(); c.ellipse(0.215, 0.19, 0.055, 0.016, 0.3, 0, TAU); c.stroke(); c.globalAlpha = op;
    limb(c, [[0.07, 1.27], [0.27, 1.01], [0.53, 1.02]], 0.115, lg(c, 0, 1.2, 0.5, 1.05, [[0, j], [0.6, '#dd4f36'], [1, '#f07d5c']])); c.fillStyle = '#18213a'; c.beginPath(); c.arc(0.565, 1.03, 0.062, 0, TAU); c.fill();
    // 头盔、雪镜、面罩
    c.fillStyle = '#1f2947'; path(c, [[0.10, 1.40], [0.12, 1.52, 0.22, 1.52], [0.32, 1.50, 0.29, 1.41], [0.22, 1.36, 0.10, 1.40]]); c.fill();
    c.fillStyle = '#e0ae93'; path(c, [[0.20, 1.44], [0.34, 1.45, 0.335, 1.55], [0.30, 1.62], [0.18, 1.6]]); c.fill();
    c.fillStyle = lg(c, 0.02, 1.5, 0.34, 1.72, [[0, '#1b2440'], [0.6, '#3a4a78'], [1, '#aab6d8']]); path(c, [[0.05, 1.47], [0.0, 1.62, 0.07, 1.755, 0.20, 1.755], [0.30, 1.755, 0.36, 1.69, 0.35, 1.61], [0.22, 1.60, 0.20, 1.52], [0.13, 1.44, 0.05, 1.47]]); c.fill();
    c.fillStyle = lg(c, 0.2, 1.5, 0.36, 1.62, [[0, '#2c1a24'], [0.55, '#c9603f'], [1, '#ffd0a0']]); path(c, [[0.215, 1.52], [0.35, 1.515], [0.385, 1.56, 0.362, 1.625], [0.225, 1.625]]); c.fill();
    c.restore(); c.restore();
  };
  // 人画多大：远看时放大画，×100 往后才是真实比例（1 份 = 100 米）
  const figure = (W, S) => { const real = W.z / M.UNIT, sym = K.S.portrait ? S.safe.h * 0.13 : S.safe.h * 0.112; return Math.max(real, lerp(sym, sym * 1.75, smooth(0, 1.6, W.lz)) * W.V.fig); };

  const drawSnow = (W, S, G) => {
    const g = W.g, q = W.g2, V = W.V, k0 = Math.floor(Math.log2(W.z)) - 1, fr = Math.log2(W.z) - Math.floor(Math.log2(W.z)), O = [], F = [];
    for (let i = 0; i < 7; i++) { const f = Math.pow(2, k0 - i); O.push((((W.A + 40) * f) % 1024 + 1024) % 1024); F.push(f / W.z); }
    const low = S.portrait ? S.safe.y + S.safe.h * 1.12 : S.h, band = S.safe.h * V.band * lerp(1, 0.8, smooth(0, 2, W.lz));
    if (G) { G.draw(W.pSnow, {}, { uBg: W.tBg, uP: [W.P.x, W.P.y], uBgR: [0, low], uS: [g.sL, g.cL, g.sR, g.cR], uT: [q.sL, q.cL, q.sR, q.cR], uG: [g.a, g.fa, g.rim, g.cu], uH: [q.a, q.fa, q.rim, q.cu], uM: W.m, uZ: W.z, uA: W.A, uBand: band, uLz: W.lz, uDim: S.panel ? 0.82 : 0, uShade: S.panel ? S.panel.w * 1.12 : 1, uDrop: V.drop, uFr: fr, uPx: S.rem / 16 * 0.8, uO: O, uF: F }, false); return; }
    // 没有 WebGL：渐变的天、两道山影、平涂的雪
    const c = S.ctx; c.fillStyle = lg(c, 0, 0, 0, low, [[0, '#0e1a3b'], [0.42, '#38487a'], [0.6, '#a67f92'], [0.7, '#d9987f']]); c.fillRect(0, 0, S.w, S.h);
    [[0.66, 0.13, '#5a628c', 2.1], [0.76, 0.1, '#33426f', 5.7]].forEach(([y, a, col, o]) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, S.h); for (let x = 0; x <= S.w; x += 6) { const u = x / low * 3 + o; c.lineTo(x, low * (y - a * (Math.abs(Math.sin(u * 2.1)) * 0.6 + Math.abs(Math.sin(u * 5.3 + 1)) * 0.28 + Math.abs(Math.sin(u * 13.1)) * 0.1))); } c.lineTo(S.w, S.h); c.fill(); });
    const line = (up) => { c.beginPath(); c.moveTo(0, S.h + 9); for (let x = 0; x <= S.w + 4; x += 4) { const d = (x - W.P.x) / W.z; let y = W.P.y - rise(W, d) * W.z; if (V.drop > 0) y += V.drop * W.z * smooth(-0.02, 0.1, d); c.lineTo(x, clamp(y - up, -50, S.h + 9)); } c.lineTo(S.w + 4, S.h + 9); c.closePath(); };
    line(band); c.fillStyle = '#93a9d3'; c.fill(); line(0); c.fillStyle = lg(c, 0, S.safe.y, 0, low, [[0, '#7f9bcf'], [0.45, '#41598f'], [1, '#141f42']]); c.fill(); c.strokeStyle = '#e8eefb'; c.lineWidth = 2; c.stroke();
    if (S.panel) { c.fillStyle = lg(c, 0, 0, S.panel.w * 1.12, 0, [[0, 'rgba(9,17,40,.62)'], [0.7, 'rgba(9,17,40,.42)'], [1, 'rgba(9,17,40,0)']]); c.fillRect(0, 0, S.panel.w * 1.12, S.h); }
  };

  const drawSkier = (W, S) => {
    const c = S.ctx, P = W.P, g = W.g, s = figure(W, S), k = lerp(W.shape === 'lip' ? W.rock : g.sL, W.was === 'lip' ? W.rock : W.g2.sL, W.m), ang = Math.atan(k), half = 0.8 * s * Math.cos(ang) / W.z;
    // 直板搁在弯坡上：远看时两头着地、脚下悬空；镜头近了，人的重量把板压到雪上
    const gap = W.shape === 'bowl' && !W.m ? half * half * W.z * (1 - smooth(0.15, 0.9, W.lz)) : 0, op = W.fig;
    if (op > 0.01 && W.shape !== 'lip' && !(W.m > 0 && W.was === 'lip')) { c.save(); c.globalAlpha = op * 0.55 * (1 - smooth(1.6, 2.4, W.lz)); c.translate(P.x + Math.sin(ang) * s * 0.05, P.y + Math.cos(ang) * s * 0.05); c.rotate(-ang); c.fillStyle = lg(c, -s, 0, s, 0, [[0, 'rgba(16,28,66,0)'], [0.45, 'rgba(16,28,66,.9)'], [1, 'rgba(16,28,66,0)']]); c.beginPath(); c.ellipse(0, 0, s * 0.95, Math.max(2, s * 0.05), 0, 0, TAU); c.fill(); c.restore(); }
    skier(c, P.x, P.y - gap, ang, s, W.face, op, W.lean, W.lz); W.sk = s;
    const dk = smooth(1.9, 2.6, W.lz) * op; if (dk > 0 && S.panel) { const w = S.panel.w * 1.25; c.fillStyle = lg(c, 0, 0, w, 0, [[0, `rgba(8,14,34,${0.93 * dk})`], [0.72, `rgba(8,14,34,${0.9 * dk})`], [1, 'rgba(8,14,34,0)']]); c.fillRect(0, 0, w, S.h); }
  };

  /* ---------- 画面上的构造线和小字 ---------- */
  const tag = (id, text, x, y, op, { col = INK, ax = 0.5, ay = 0.5, size = '' } = {}) => { if (op < 0.02) return; const S = K.S, s = S.safe, w = [...text].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 0.86 : 0.5), 0) * S.rem * (size ? parseFloat(size) / 0.85 : 1), l = s.x + 4 + w * ax, r = s.x + s.w - 4 - w * (1 - ax); K.tag(id, text, l < r ? clamp(x, l, r) : (l + r) / 2, clamp(y, s.y - S.rem * 0.4, s.y + s.h - S.rem * 0.2), { op, color: col, ax, ay, size }); };
  const dot = (c, x, y, r, col, op) => { c.save(); c.globalAlpha = op; c.fillStyle = 'rgba(9,17,40,.55)'; c.beginPath(); c.arc(x, y, r * 1.5, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore(); };
  // 布旗：杆子插在 (x, y)，旗面被风吹着
  const flag = (c, x, y, h, col, op, t, side = 1) => { if (op < 0.01) return; c.save(); c.globalAlpha = op; c.translate(x, y); c.lineCap = 'round'; c.strokeStyle = 'rgba(9,17,40,.5)'; c.lineWidth = h * 0.09; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h); c.stroke(); c.strokeStyle = '#e9e4da'; c.lineWidth = h * 0.045; c.beginPath(); c.moveTo(0, h * 0.02); c.lineTo(0, -h); c.stroke(); const w = h * 0.55 * side, a = Math.sin(t * 3) * h * 0.03; c.fillStyle = lg(c, 0, 0, w, 0, [[0, K.mix(col, '#101a36', 0.28)], [0.45, col], [1, K.mix(col, '#101a36', 0.18)]]); c.beginPath(); c.moveTo(0, -h); c.bezierCurveTo(w * 0.35, -h * 1.04 + a, w * 0.6, -h * 0.9 - a, w, -h * 0.82 + a); c.bezierCurveTo(w * 0.6, -h * 0.72 - a, w * 0.35, -h * 0.66 + a, 0, -h * 0.6); c.closePath(); c.fill(); c.restore(); };

  // 镜头上的放大环：一圈滚花的金属，刻着倍数，跟着手指转
  const ringRect = (W, S) => { const r = S.rem, p = S.portrait, w = p ? S.safe.w * 0.94 : Math.min(17 * r, S.safe.w * 0.62), h = p ? Math.max(48, 2.9 * r) : S.h < 500 ? 46 : 2.9 * r; return { x: S.safe.x + (S.safe.w - w) / 2 - (p ? 0 : S.safe.w * 0.06), y: p ? S.safe.y + S.safe.h - h + r * 0.2 : S.h - Math.max(1.2 * r, 8) - h + 0.2 * r, w, h, step: w * 0.33 }; };
  const drawRing = (W, S, op) => {
    const c = S.ctx, q = (W.ring = ringRect(W, S)), v = W[W.key], cx = q.x + q.w / 2, R = q.w * 0.5; if (op < 0.01) return;
    c.save(); c.globalAlpha = op; const rr = (x, y, w, h, k) => { c.beginPath(); c.moveTo(x + k, y); c.arcTo(x + w, y, x + w, y + h, k); c.arcTo(x + w, y + h, x, y + h, k); c.arcTo(x, y + h, x, y, k); c.arcTo(x, y, x + w, y, k); c.closePath(); };
    c.fillStyle = 'rgba(5,10,26,.5)'; rr(q.x - 3, q.y + q.h * 0.06, q.w + 6, q.h, q.h * 0.16); c.fill();
    c.fillStyle = lg(c, 0, q.y, 0, q.y + q.h, [[0, '#5d6a8c'], [0.06, '#aeb9d4'], [0.12, '#39445f'], [0.5, '#222b43'], [0.9, '#151c30'], [0.95, '#3c4866'], [1, '#0d1324']]); rr(q.x, q.y, q.w, q.h, q.h * 0.14); c.fill(); c.clip();
    // 滚花：按圆柱投影，越靠边越密
    for (let i = -46; i <= 46; i++) { const a = (i - ((v * 14) % 1)) * 0.0345; if (Math.abs(a) > 1.52) continue; const x = cx + Math.sin(a) * R, d = Math.cos(a); c.fillStyle = `rgba(190,204,236,${0.20 * d})`; c.fillRect(x, q.y + q.h * 0.13, Math.max(0.8, 2.2 * d), q.h * 0.17); c.fillRect(x, q.y + q.h * 0.76, Math.max(0.8, 2.2 * d), q.h * 0.17); c.fillStyle = `rgba(4,8,20,${0.5 * d})`; c.fillRect(x + 2.2 * d, q.y + q.h * 0.13, Math.max(0.8, 2 * d), q.h * 0.17); c.fillRect(x + 2.2 * d, q.y + q.h * 0.76, Math.max(0.8, 2 * d), q.h * 0.17); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i <= 3; i++) for (let j = 0; j < 10; j++) { if (i === 3 && j) break; const u = i + Math.log10(1 + j), a = (u - v) * q.step / R; if (Math.abs(a) > 1.45 || (j && Math.abs(u - Math.round(u)) < 0.2)) continue; const x = cx + Math.sin(a) * R, d = Math.cos(a); c.globalAlpha = op * clamp(d * 1.2 - 0.2); if (!j) { c.fillStyle = Math.abs(u - v) < 0.08 ? '#ffb394' : '#eef2fb'; c.font = `${q.h * 0.36}px KeKai, "Kaiti SC", serif`; c.save(); c.translate(x, q.y + q.h * 0.54); c.scale(Math.max(0.3, d), 1); c.fillText('×' + Math.pow(10, i), 0, 0); c.restore(); } else { c.fillStyle = '#93a2c6'; c.fillRect(x, q.y + q.h * 0.48, 1.4, q.h * 0.10); } }
    c.globalAlpha = op; c.fillStyle = lg(c, q.x, 0, q.x + q.w, 0, [[0, 'rgba(6,10,24,.85)'], [0.2, 'rgba(6,10,24,.15)'], [0.5, 'rgba(255,255,255,.05)'], [0.8, 'rgba(6,10,24,.15)'], [1, 'rgba(6,10,24,.85)']]); c.fillRect(q.x, q.y, q.w, q.h); c.restore();
    c.save(); c.globalAlpha = op; c.fillStyle = '#ffb394'; c.beginPath(); c.moveTo(cx - q.h * 0.11, q.y - q.h * 0.17); c.lineTo(cx + q.h * 0.11, q.y - q.h * 0.17); c.lineTo(cx, q.y + q.h * 0.03); c.closePath(); c.fill(); c.restore();
  };
  const settle = (W) => { const v = W[W.key], n = Math.round(v); if (Math.abs(v - n) < 0.16) K.to(W, { [W.key]: n }, 0.25); };
  // 连着点几下就连着近几档：还在路上时，从上一次要去的那一档接着数
  const dive = (W, d) => { const v = W.t < W.aimT ? W.aim : W[W.key], n = clamp(d > 0 ? Math.floor(v + 1.02) : Math.ceil(v - 1.02), 0, 3); W.aim = n; W.aimT = W.t + 1.5; K.to(W, { [W.key]: n }, 1.5); };

  // 从 P 点走开一段，雪面离直线多远
  const drawMeasure = (W, S, op) => {
    if (op < 0.01) return; const c = S.ctx, k = W.g.sL, m = M.look(Math.pow(10, W.lz)), u = S.rem / 16, Q = W.map(-m.share, -k * m.share), T = W.at(-m.share), P = W.P;
    pencil(c, Q.x, Q.y, Q.x, T.y, { col: '#fff6e4', w: 2.4, op }); dot(c, Q.x, Q.y, 3.6 * u, RED, op); if (Q.y - T.y > 9 * u) dot(c, T.x, T.y, 3.6 * u, '#fff6e4', op);
    const y = Q.y + 15 * u; pencil(c, Q.x, y, P.x, y, { op: op * 0.8 }); pencil(c, Q.x, y - 6 * u, Q.x, y + 6 * u, { op: op * 0.8 }); pencil(c, P.x, y - 6 * u, P.x, y + 6 * u, { op: op * 0.8 }); pencil(c, P.x, P.y + 16 * u, P.x, y - 9 * u, { op: op * 0.30, dash: [3, 7] });
    const ring = ringRect(W, S), low = y + S.rem * 1.6 > ring.y - ring.h * 0.17;      // 底下就是镜头环时，字挪到尺子右边
    tag('walk', `走开 ${M.len(m.walk)}`, low ? P.x + S.rem * 0.5 : (Q.x + P.x) / 2, low ? y : y + S.rem * 0.95, op, { ax: low ? 0 : 0.5 }); tag('gap', (S.portrait && W.lz > 1.9 ? '' : '离开 ') + M.len(m.gap), Q.x - S.rem * 0.6 - smooth(1.6, 2.6, W.lz) * 0.03 * (W.sk || 0), Math.min(Q.y - S.rem * 0.2, (Q.y + T.y) / 2), op, { ax: 1, col: '#fff6e4' });
  };

  // 两点连线
  const drawTwo = (W, S, op, over) => {      // over：镜头很近时，人和雪板会盖住线，再在上面画一遍
    if (op < 0.01) return; const c = S.ctx, h = W.h, B = W.at(h), P = W.P, k = M.secant(W.a, h), u = S.rem / 16, H = S.rem * 2.5;
    if (k !== null) { ray(W, S, k, -reach(W, S, k, W.box.h * 0.62), reach(W, S, k, W.box.h * 0.62), { col: GOLD, w: 2.3, op }); }
    dot(c, P.x, P.y, 4.6 * u, RED, op); dot(c, B.x, B.y, 4.6 * u, GOLD, op); flag(c, B.x, B.y, H, '#e8f0ff', op, W.t, -1); c.save(); c.globalAlpha = op; c.fillStyle = '#1b2b58'; c.font = `${H * 0.27}px KeKai, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('B', B.x - H * 0.2, B.y - H * 0.8); c.restore();
    if (over) return; const far = Math.abs(B.x - P.x) > S.rem * 2.4; tag('A', '他', P.x + S.rem * 0.9, P.y + S.rem * 0.9, op * (far ? 1 : 0), { col: RED });
  };
  // 小尺：右边来的数和左边来的数，把 2 夹在中间
  const drawRuler = (W, S, op) => {
    if (op < 0.01) return; const c = S.ctx, s = W.box, r = S.rem, u = r / 16, w = Math.min(s.w * 0.40, 13 * r), x0 = s.x + s.w - w - r * 0.7, y = s.y + s.h - r * (S.portrait ? 1.1 : 1.5), n = Math.round(W.lz), e = Math.pow(10, -n), at = (k) => x0 + w * (0.5 + (k - 2) / e / 2.2), k = M.secant(W.a, W.h);
    pencil(c, x0, y, x0 + w, y, { op: op * 0.9, w: 1.1 }); tag('ruT', '斜率', x0 - r * 0.5, y, op, { ax: 1, col: '#c3cde4' }); [-1, 0, 1].forEach((i) => { const x = at(2 + i * e); pencil(c, x, y - 6 * u, x, y + 6 * u, { op: op * 0.9 }); tag('ru' + i, M.num(2 + i * e, n), x, y + r * 0.95, op, { col: i ? '#c3cde4' : INK }); });
    (W.marks || []).forEach((m) => { const x = at(m); if (x > x0 - 2 && x < x0 + w + 2) pencil(c, x, y - 9 * u, x, y - 2 * u, { col: GOLD, op: op * 0.6 }); });
    if (k !== null) { const x = clamp(at(k), x0 - 4, x0 + w + 4); c.save(); c.globalAlpha = op; c.fillStyle = GOLD; c.beginPath(); c.moveTo(x, y - 3 * u); c.lineTo(x - 6 * u, y - 15 * u); c.lineTo(x + 6 * u, y - 15 * u); c.closePath(); c.fill(); c.restore(); }
  };

  // 高度差拆成 2h 和 h²
  const drawTri = (W, S, op) => {
    if (op < 0.01) return; const c = S.ctx, h = W.h, st = W.step, P = W.P, B = W.at(h), C = W.map(h, 0), T = W.map(h, 2 * h), u = S.rem / 16, r = S.rem, big = clamp((B.x - P.x) / (2.2 * r)), sp = W.split;
    pencil(c, P.x, P.y, C.x, C.y, { op, w: 1.5 }); pencil(c, C.x, C.y, B.x, B.y, { op: op * (1 - sp), w: 1.8, col: '#fff6e4' });
    if (sp > 0) { pencil(c, C.x, C.y, T.x, T.y, { op: op * sp, w: 2.4, col: RED }); pencil(c, T.x, T.y, B.x, B.y, { op: op * sp, w: 2.4, col: COLD }); }
    const sec = op * (1 - W.tanOn); if (M.secant(1, h) !== null) ray(W, S, M.secant(1, h), -reach(W, S, 2, W.box.h * 0.2), reach(W, S, 2, W.box.h * 0.8), { col: GOLD, w: 1.9, op: sec * 0.85 });
    dot(c, P.x, P.y, 4.2 * u, RED, op); dot(c, B.x, B.y, 4.2 * u, GOLD, op);
    tag('ta', '他', P.x - r * 0.8, P.y - r * 0.5, op * clamp(big * 1.6 - 0.6), { col: RED }); tag('tb', 'B', B.x - r * 0.8, B.y - r * 0.5, op * clamp(big * 1.6 - 0.6), { col: GOLD }); tag('th', 'h', (P.x + C.x) / 2, C.y + r * 0.85, op * big); tag('rise', '(1 + h)² − 1', C.x + r * 0.6, (B.y + C.y) / 2, op * (1 - sp), { ax: 0, col: '#fff6e4' }); tag('r1', '2h', C.x + r * 0.6, (T.y + C.y) / 2, op * sp * big, { ax: 0, col: RED }); tag('r2', 'h²', C.x + r * 0.6, (B.y + T.y) / 2, op * sp * clamp((T.y - B.y) / (0.6 * r) - 0.5), { ax: 0, col: COLD });
  };

  // 每一点的斜率，插成旗子
  const strip = (W, S) => { const s = W.box, k = s.h * 0.165 / 2.8; return { y: s.y + s.h * 0.82, k }; };
  const drawStrip = (W, S, op) => {
    if (op < 0.01) return; const c = S.ctx, q = strip(W, S), u = S.rem / 16, X = (x) => W.P.x + (x - W.a) * W.z, L = X(-1.62), R = X(1.62);
    pencil(c, L, q.y, R, q.y, { op: op * 0.85 }); tag('sx0', '0', L - S.rem * 0.6, q.y, op, { col: '#c3cde4' });
    if (W.fline > 0) pencil(c, X(-1.5), q.y + 3 * q.k, lerp(X(-1.5), X(1.5), W.fline), q.y + 3 * q.k - 6 * q.k * W.fline, { col: '#fff6e4', w: 1.6, op });
    for (const i in W.seen) { const x = i / 10, y = q.y - M.df(x) * q.k, up = clamp((W.t - W.seen[i]) / 0.35), yy = lerp(q.y, y, K.ease.out(up)); c.save(); c.globalAlpha = op * 0.62; c.strokeStyle = '#d9e2f5'; c.lineWidth = 1.5 * u; c.beginPath(); c.moveTo(X(x), q.y); c.lineTo(X(x), yy); c.stroke(); c.restore(); dot(c, X(x), yy, 3.4 * u, RED, op); }
    const y = q.y - M.df(W.a) * q.k; pencil(c, W.P.x, W.P.y + 8 * u, W.P.x, Math.max(y, W.P.y + 9 * u), { op: op * 0.4, dash: [3, 7] }); dot(c, W.P.x, y, 5.5 * u, '#fff6e4', op);
    const v = M.df(W.a); tag('sv', `斜率 ${M.trim(v, 1)}`, W.P.x + (v >= 0 ? -1 : 1) * S.rem * 0.7, y + (v >= 0 ? -0.5 : 0.5) * S.rem, op, { ax: v >= 0 ? 1 : 0, col: '#fff6e4' });
  };

  // 跳台：左右两边各有各的斜率
  const drawLip = (W, S, op) => {
    if (op < 0.01) return; const s = W.box, l = 1 - W.m, isLip = W.shape === 'lip', a = op * l, half = s.h * (S.portrait ? 0.62 : 0.55), rr = S.rem;
    const one = (k, side, col, id, text) => { const e = side * reach(W, S, k, half), b = 0; ray(W, S, k, b, e, { col, w: 1.9, op: a }); const p = W.map(e * 0.62, k * e * 0.62); tag(id, text, p.x + (side < 0 ? rr * 0.5 : -rr * 1.3), p.y + rr * (side < 0 ? 1.7 : 1.1), a, { col, ax: side < 0 ? 0.3 : 1 }); };
    if (isLip) { one(M.lip.L, -1, RED, 'lL', `左边 ${M.lip.L}`); one(M.lip.R, 1, COLD, 'lR', `右边 ${M.num(M.lip.R, 1)}`); } else { const k = W.g.sL, e = reach(W, S, k, half); ray(W, S, k, -e, e, { col: RED, w: 1.9, op: a }); const p = W.map(-e * 0.62, -k * e * 0.62); tag('lL', `两边都是 ${M.num(k, 0)}`, p.x + rr * 0.8, p.y + rr * 0.3, a, { col: RED, ax: 0 }); }
  };

  // 落雪：左边真的在掉，右边是它的“时间—路程”曲线，圆镜里是第 1 秒附近放大的样子
  const drawFall = (W, S, op) => {
    if (op < 0.01) return; const c = S.ctx, s = W.box, r = S.rem, u = r / 16, F = M.fall, y0 = s.y + s.h * 0.13, H = s.h * 0.74 / F.s(2), x0 = W.P.x + r * (S.portrait ? 4.0 : 6.2), T = (s.x + s.w - x0) * 0.31, px = (t) => x0 + t * T, py = (t) => y0 + F.s(t) * H, lx = W.P.x + r * (S.portrait ? 1.9 : 2.7);
    const ph = (W.t * 0.8) % 3, t = Math.min(ph, 2), gone = smooth(2, 2.35, ph);
    pencil(c, x0, y0, x0 + T * 2.12, y0, { op: op * 0.85 }); pencil(c, x0, y0, x0, py(2.04), { op: op * 0.85 }); [1, 2].forEach((i) => { pencil(c, px(i), y0 - 5 * u, px(i), y0 + 5 * u, { op }); tag('t' + i, `${i} 秒`, px(i), y0 - r * 0.85, op, { col: '#c3cde4' }); });
    c.save(); c.globalAlpha = op; c.strokeStyle = '#fff6e4'; c.lineWidth = 2.2 * u; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 60; i++) { const q = i / 30; i ? c.lineTo(px(q), py(q)) : c.moveTo(px(q), py(q)); } c.stroke(); c.restore();
    for (let i = 0; i * 0.25 <= t; i++) lump(c, lx, y0 + F.s(i * 0.25) * H, r * 0.48, op * 0.5); lump(c, lx, py(t), r * 0.62, op * (1 - gone)); pencil(c, lx + r * 0.7, py(t), px(t), py(t), { op: op * 0.45 * (1 - gone), dash: [3, 7] }); dot(c, px(t), py(t), 3.6 * u, '#dfe8fb', op * (1 - gone));
    tag('ax1', '时间', px(2.12) + r * 1.4, y0, op, { col: '#c3cde4' }); tag('ax2', '路程 ↓', x0 + r * 0.5, py(1.66), op, { col: '#c3cde4', ax: 0 });
    // 圆镜
    const R = Math.min(s.h * 0.235, s.w * 0.19), cx = s.x + s.w - R - r * 0.4, cy = y0 + r * (S.portrait ? 0.9 : 1.2) + R, Z = Math.pow(10, W.tz), qx = px(1), qy = py(1), a = Math.atan2(qy - cy, qx - cx), kk = 1 / Z;
    c.save(); c.globalAlpha = op; c.fillStyle = 'rgba(5,10,26,.45)'; c.beginPath(); c.arc(cx + 3 * u, cy + 6 * u, R * 1.06, 0, TAU); c.fill(); c.fillStyle = lg(c, cx - R, cy - R, cx + R, cy + R, [[0, '#cfd8ec'], [0.35, '#6c7a9d'], [0.7, '#2a3553'], [1, '#8b99bb']]); c.beginPath(); c.arc(cx, cy, R * 1.07, 0, TAU); c.fill(); c.fillStyle = lg(c, 0, cy - R, 0, cy + R, [[0, '#16244c'], [1, '#2b3f74']]); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill(); c.clip();
    c.translate(cx, cy); const vx = (d) => d * T, vy = (d) => (F.s(1 + d * kk) - F.s(1)) / kk * H; c.strokeStyle = '#fff6e4'; c.lineWidth = 5.5 * u; c.beginPath(); for (let i = -40; i <= 40; i++) { const d = i / 40 * (R / T) * 1.02; if (1 + d * kk < 0) continue; const X = vx(d), Y = vy(d); c.lineTo(X, Y); } c.stroke();
    c.restore(); c.save(); c.globalAlpha = op; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip(); const k = 9.8 * H / T, q = R / Math.sqrt(1 + k * k); pencil(c, cx - q, cy - k * q, cx + q, cy + k * q, { col: RED, w: 1.5, op }); const ka = F.avg(1, kk) * H / T, qa = R / Math.sqrt(1 + ka * ka); pencil(c, cx, cy, cx + qa, cy + ka * qa, { col: GOLD, w: 1.5, op }); dot(c, cx, cy, 4 * u, RED, op); c.restore();
    pencil(c, qx + Math.cos(a) * -7 * u, qy + Math.sin(a) * -7 * u, cx + Math.cos(a) * R * 1.08, cy + Math.sin(a) * R * 1.08, { op: op * 0.6 }); dot(c, qx, qy, 4 * u, RED, op); c.save(); c.globalAlpha = op * 0.8; c.strokeStyle = INK; c.lineWidth = 1.3 * u; c.beginPath(); c.arc(qx, qy, 10 * u, 0, TAU); c.stroke(); c.restore();
  };
  const lump = (c, x, y, r, op) => { c.save(); c.globalAlpha = op; c.translate(x, y); c.fillStyle = lg(c, -r, -r, r, r, [[0, '#8fa8d8'], [0.5, '#dfe8fa'], [1, '#ffe3d6']]); c.beginPath(); for (let i = 0; i <= 11; i++) { const a = i / 11 * TAU, k = r * (0.86 + 0.16 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5)); c.lineTo(Math.cos(a) * k, Math.sin(a) * k * 0.9); } c.fill(); c.restore(); };

  /* ---------- 换页 ---------- */
  const VIEW = { wide: { u: 4.0, w: 4.4, bx: 0.5, by: 0.86, cx: 0, zy: 0.52, band: 0.05, drop: 0 }, near: { u: 4.0, w: 4.0, bx: 0.5, by: 0.62, cx: 0.55, zy: 0.34, band: 0.042, drop: 0 }, two: { u: 4.6, w: 3.6, bx: 0.5, by: 0.70, cx: 0.75, zy: 0.5, band: 0.036, drop: 0 }, proof: { u: 2.55, w: 2.1, bx: 0.40, by: 1.16, cx: 1.05, zy: 0.5, band: 0.05, drop: 0 }, every: { u: 5.0, w: 4.0, bx: 0.5, by: 0.575, cx: 0, zy: 0.5, band: 0.036, drop: 0 }, lip: { u: 3.2, w: 3.6, bx: 0.5, by: 0.40, cx: 0, zy: 0.42, band: 0.045, drop: 0 }, cliff: { u: 3.0, w: 0.5, bx: 0.03, by: 0.13, cx: 0, zy: 0.5, band: 0.05, drop: 2.48 }, wave: { u: 3.0, w: 3.9, bx: 0.5, by: 0.56, cx: 0.0, zy: 0.5, band: 0.05, drop: 0 }, far: { u: 5.2, w: 5.2, bx: 0.5, by: 0.92, cx: 0, zy: 0.5, band: 0.045, drop: 0 } };
  const shot = (W, view, { shape = 'bowl', a = W.a, lz = 0, show = {}, key = 'lz', sec = 1.5, face = a > 0 ? -1 : 1, fig = 1 } = {}) => {
    K.stop(W); K.stop(W.V); if (W.shape !== shape) { W.was = W.shape; W.shape = shape; W.m = 1; } K.to(W, { m: 0, a, lz, fig }, sec); K.to(W.V, VIEW[view], sec); W.show = show; W.wait = sec * 0.72; W.key = key; W.ringOn = !!show.ring; W.faceTo = face; W.auto = false; W.aimT = 0;
  };
  const KEYS = ['tan', 'meas', 'ring', 'two', 'ruler', 'tri', 'strip', 'lip', 'fall', 'slope'];
  const slide = (W, a) => { const v = clamp(a, -1.45, 1.45), d = v - W.a; if (Math.abs(d) > 0.004) { W.faceTo = d > 0 ? 1 : -1; W.lean = clamp(W.lean - d * W.face * 0.5, -0.14, 0.14); } for (let i = Math.round(Math.min(W.a, v) * 10); i <= Math.round(Math.max(W.a, v) * 10); i++) if (W.show.strip && Math.abs(i) <= 14 && !(i in W.seen)) W.seen[i] = W.t; W.a = v; W.lo = Math.min(W.lo, v); W.hi = Math.max(W.hi, v); };
  const setH = (W, h) => { const lim = 1.08 * Math.pow(10, -W.lz), q = Math.pow(10, -(2 + Math.round(W.lz))); let v = clamp(h, -lim, Math.min(lim, W.show.tri ? 0.56 : 0.55)); if (W.show.two && Math.abs(v) * W.z < 2.5) v = 0; W.h = W.show.tri ? Math.max(0.01, v) : Math.round(v / q) * q; };
  const follow = (W) => { if (!W.show.two || !W.h) return; const n = Math.round(W.lz), k = Math.abs(W.h) * Math.pow(10, n); W.marks.push(M.secant(W.a, W.h)); if (W.marks.length > 24) W.marks.shift(); if (k <= 0.135 && n < 3) K.to(W, { lz: n + 1 }, 1.3); else if (k > 1.0 && n > 0) K.to(W, { lz: n - 1 }, 1.1); };

  const GUESS = ['一个点没有坡度，至少要两个点', '和旁边最近的那一点连线来算', '把脚下那一点放大来看', '坡度是 0，他又没有动'];
  const tan = (W, S, op) => { if (op < 0.01) return; const k = W.g.sL, e = reach(W, S, k, W.box.h * (W.shape === 'wave' ? 1.2 : 0.95)); ray(W, S, k, -e, e, { col: RED, w: 1.9, op }); };

  K.lesson({
    setup: (S) => {
      const W = { shape: 'bowl', was: 'bowl', m: 0, a: -1.05, wa: -0.7, lz: 0, tz: 0, key: 'lz', face: 1, faceTo: 1, lean: 0, rock: 0, fig: 1, h: 0.5, marks: [], step: 0, split: 0, tanOn: 0, fline: 0, seen: {}, lo: 9, hi: -9, op: {}, show: {}, wait: 0, t: 0, V: { ...VIEW.wide, fig: 1 } };
      KEYS.forEach((k) => { W.op[k] = 0; });
      // 画面上哪儿都能转放大环：按住往左推是放大
      let g = null; const cv = S.canvas;
      cv.addEventListener('pointerdown', (e) => { if (!W.show.ring) return; K.stop(W); W.aimT = 0; g = { id: e.pointerId, x: e.clientX, v: W[W.key] }; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 旧浏览器 */ } });
      cv.addEventListener('pointermove', (e) => { if (g && e.pointerId === g.id && W.show.ring) W[W.key] = clamp(g.v - (e.clientX - g.x) / W.ring.step, 0, 3); });
      const up = () => { if (g) { g = null; if (W.show.ring) settle(W); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      window.addEventListener('wheel', (e) => { if (W.show.ring && W.ring) { K.stop(W); W.aimT = 0; W[W.key] = clamp(W[W.key] - clamp(e.deltaY, -60, 60) * 0.004, 0, 3); } }, { passive: true });
      return W;
    },
    gl: (G, W) => { if (!G) return; W.tBg = G.bake(SKY, 2048, 1024, {}); G.gl.texParameteri(G.gl.TEXTURE_2D, G.gl.TEXTURE_WRAP_S, G.gl.CLAMP_TO_EDGE); W.pSnow = G.prog(SNOW); },
    update: (W, dt, t) => {
      W.t = t; W.face = lerp(W.face, W.faceTo, 1 - Math.exp(-dt * 10)); if (Math.abs(W.face) < 0.05) W.face = 0.05 * W.faceTo; W.lean *= Math.exp(-dt * 5); W.rock = lerp(M.lip.L, M.lip.R, 0.5 + 0.5 * Math.sin(t * 1.1)); W.wait -= dt;
      KEYS.forEach((k) => { const to = W.show[k] ? 1 : 0; if (to < W.op[k]) W.op[k] = Math.max(0, W.op[k] - dt * 6); else if (to > W.op[k] && W.wait <= 0) W.op[k] = Math.min(1, W.op[k] + dt * 2.6); });
      if (W.show.ring) { const n = Math.round(W[W.key] * 8); if (W.tick !== undefined && n !== W.tick) K.tone(n % 8 ? 1500 : 880, n % 8 ? 0.014 : 0.05, { type: 'triangle', gain: n % 8 ? 0.025 : 0.07 }); W.tick = n; } else W.tick = undefined;
      if (W.auto) { const v = Math.sin(t * 0.55) * 1.12; W.faceTo = v > W.a ? 1 : -1; W.a = v; }
    },
    draw: (W, S, G) => {
      frame(W, S); drawSnow(W, S, G); const o = W.op; tan(W, S, Math.max(o.tan, o.tri * W.tanOn)); drawTwo(W, S, o.two); drawTri(W, S, o.tri); drawLip(W, S, o.lip); drawSkier(W, S); drawTwo(W, S, o.two * smooth(1.9, 2.4, W.lz), true); drawMeasure(W, S, o.meas); drawStrip(W, S, o.strip); drawRuler(W, S, o.ruler); drawFall(W, S, o.fall); drawRing(W, S, o.ring);
      { const c = S.ctx, H = S.rem * 6.5; c.fillStyle = lg(c, 0, 0, 0, H, [[0, 'rgba(9,17,40,.72)'], [0.4, 'rgba(9,17,40,.50)'], [0.75, 'rgba(9,17,40,.14)'], [1, 'rgba(9,17,40,0)']]); c.fillRect(0, 0, S.w, H); }      // 顶上压暗一点，右上角的按钮才看得清
      if (o.slope > 0.02) { const k = W.g.sL, r = S.rem; tag('sl', W.shape === 'bowl' ? `斜率 ${M.trim(k, 1)}` : '切线', W.P.x + (k > 0 ? -1 : 1) * r * 2.2, W.P.y + r * 1.9, o.slope, { ax: k > 0 ? 1 : 0, col: '#fff6e4' }); }
    },
    scenes: [
      { h: '他脚下有多陡？', p: '雪坡是弯的，雪板是直的。拖着他滑一滑，看雪板的斜度怎么一点点变。', min: 2,
        say: '先让一个学生拖，别的人只看雪板。问：哪儿最陡？哪儿不陡也不缓？再问：坡度是“高度差除以水平距离”，要用两个点。他只站在一个点上，怎么算？这里先不回答。仔细看会发现，远看时直雪板是两头搁在弯坡上的，脚下悬空一点点。',
        enter: (W, from) => { shot(W, 'wide', { a: from < 0 ? -1.05 : W.a, show: {}, sec: from < 0 ? 0.01 : 1.4 }); W.lo = 9; W.hi = -9; W.drag = true; }, leave: (W) => { W.drag = false; },
        ui: (ui) => { ui.tasks([{ text: '从这边滑到对面', test: (W) => W.lo < -0.8 && W.hi > 0.8, after: '滑过去了：每一处都斜得不一样' }]); ui.p(`算坡度要用两个点：高度差除以水平距离。${nb('可他只站在一个点上。')}`, 'sub'); } },
      { h: `${nb('只有一个点，')}${nb('能谈陡不陡吗？')}`, min: 2, say: '四个选项都有人信。请举手，把人数写在黑板角上，不评对错。最后一页会回来看。',
        enter: (W) => shot(W, 'near', { a: 1, lz: 0.62, show: {} }), ui: (ui) => { ui.guess('one', GUESS); } },
      { h: '盯住脚下，一直放大', min: 4, say: '让一个学生慢慢转镜头环，全班盯着那条延长的雪板。每到一档停一下，问：雪面离直线还有多远？要听到“近十倍，弯的程度只剩十分之一”（弯的程度看“离开 ÷ 走开”；“离开”本身每次只剩百分之一）。别急着说切线。这里的“变直”是直观的说法，因为雪碗处处圆滑才成立，第 7 页会看到反例。',
        enter: (W) => shot(W, 'near', { a: 1, show: { tan: 1, meas: 1, ring: 1 } }),
        ui: (ui, W) => { ui.p(`把雪板延长成一条直线。${nb('转动镜头环，')}${nb('看雪面离直线')}还有多远。`); ui.tasks([{ text: '放大到 ×10', test: (w) => w.wait < 0 && w.lz > 0.97, after: '走开 10 米，只离开 1 米' }, { text: '一直放大到 ×1000', test: (w) => w.wait < 0 && w.lz > 2.97, after: '走开 10 厘米，只离开 0.1 毫米' }], () => { ui.reveal(ui.p(`离开 ÷ 走开，${nb('从 1 变到了千分之一。')}${nb('每放大十倍，')}${nb('弯的程度只剩十分之一。')}${nb('<b>弯的，放大到变直了。</b>')}`)); }); ui.buttons([{ text: '再近十倍', on: () => dive(W, 1) }, { text: '退远', on: () => dive(W, -1) }]); } },
      { h: '用两个点，慢慢靠近', min: 4, say: '一个点算不出来，就先用两个点。让学生从右边拖，再从左边拖，把读数记在黑板上：右边 2.5、2.1、2.01……左边 1、1.9、1.99……从右边做完，镜头已经很近。想看左边的 1、1.9，把 B 一直拖到画面左边松手，镜头会一档一档退回去。问：它们要去哪儿？选过“旁边最近的那一点”的同学，请他找一找最近的一点在哪儿：总能再近，所以没有“最近的一点”。再让他把 B 拖到脚下：高度差是 0，水平距离也是 0，0 除以 0 没有意义，线就没了。所以只能靠近，不能到达。',
        enter: (W) => { W.h = 0.5; W.marks = []; shot(W, 'two', { a: 1, show: { two: 1, ruler: 1 } }); },
        ui: (ui) => { ui.p(`在旁边插一面旗 B，连成直线。${nb('拖着 B 靠近他，')}松手时镜头会跟上。`); ui.live((W) => (W.h === 0 ? '高度差 0，水平距离 0。<b class="nw">0 ÷ 0，算不出来。</b>' : `B 在他${W.h > 0 ? '右' : '左'}边 ${M.len(Math.abs(W.h) * 100)}，<span class="nw">斜率 <b>${M.num(M.secant(1, W.h), 2 + Math.round(W.lz))}</b></span>`)); const n = (W) => W.wait < 0; ui.tasks([{ text: '从右边靠近到 1 米以内', test: (W) => n(W) && W.h > 0 && W.h <= 0.01, after: '右边来的数，总比 2 大一点点' }, { text: '换到左边，也靠近到 1 米以内', test: (W) => n(W) && W.h < 0 && W.h >= -0.01, after: '左边来的数，总比 2 小一点点' }, { text: '把 B 拖到他脚下', test: (W) => n(W) && W.h === 0, hold: 0.3, after: '两点重合，线没了' }], () => ui.reveal(ui.p('能一直靠近，不能到达。<span class="nw">两边的数，<b>把 2 夹在中间</b>。</span>'))); } },
      { h: '算一算，为什么是 2', min: 3, say: '雪碗的剖面是 y = x²，他站在 x = 1，B 在 x = 1 + h。每点一步，先让学生说出下一步，再点。第二步停一停：图上高度差被红线分成两段，下面一段是 2h，上面一小段是 h²，正是第 3 页里雪面“离开”直线的那一点点。约去 h 的前提是 h 不等于 0，之后才让 h 越来越接近 0。',
        enter: (W) => { W.step = 0; W.fin = false; W.split = 0; W.tanOn = 0; W.h = 0.5; shot(W, 'proof', { a: 1, show: { tri: 1 }, fig: 0.0 }); },
        ui: (ui, W) => { const F = K.frac, E = [`斜率 = ${F('(1 + h)² − 1', 'h')}`, `= ${F('2h + h²', 'h')}`, '= 2 + h　<span class="nw">（h ≠ 0）</span>', 'h → 0，　2 + h → <i>？</i>', 'h → 0，　2 + h → <i>2</i>'], T = [`雪碗是 y = x²，1 份 = 100 米。${nb('他在 x = 1，')}${nb('B 在 x = 1 + h。')}`, '高度差正好分成两段：红线（雪板的延长线）下面是 2h，红线上面多出来的是 h²。', '上下都除以 h。只要 h 不是 0，就可以约。', '让 h 越来越接近 0。看 B 往哪儿去，两条线怎么样了？', `这个 2，就是 y = x² 在 x = 1 处的<b>导数</b>，${nb('记作 f′(1) = 2。')}${nb('这条直线叫<b>切线</b>。')}`]; const p = ui.p(T[0]), e = ui.eq(E[0]); let i = 0; const b = ui.buttons([{ text: '下一步', on: () => { if (i > 2) return; i++; e.innerHTML = E[i]; p.innerHTML = T[i]; W.step = i; K.stop(W); W.lz = 0; W.a = 1; W.fig = 0; W.m = 0; if (i === 1) K.to(W, { split: 1, tanOn: 0.55 }, 0.8); if (i === 3) { b.hidden = true; K.to(W, { h: 0.02, tanOn: 1, split: 1 }, 2.8, () => { W.fin = true; e.innerHTML = E[4]; p.innerHTML = T[4]; ui.reveal(e); K.done(); }); } else W.split = i ? Math.max(W.split, i > 1 ? 1 : 0) : 0; } }])[0]; } },
      { h: `${nb('每一点，')}${nb('都有自己的坡度')}`, min: 3, say: '拖着他滑过整个雪碗，每到一处，下面就记一个点，高低是那一点的斜率。先问：左边的点为什么在 0 的下面？从左往右看，左边是下坡，斜率是负的。这些点排成一条直线，就是导函数。下面这一排竖着缩小了，只看它们排成什么样。',
        enter: (W) => { W.seen = {}; W.fline = 0; shot(W, 'every', { a: 1.0, show: { strip: 1 } }); W.drag = true; }, leave: (W) => { W.drag = false; },
        ui: (ui, W) => { ui.p('拖着他滑过整个雪碗。每到一处，下面就记一个点，高低是那里的斜率。'); ui.tasks([{ text: '滑过整个雪碗', test: (w) => Object.keys(w.seen).length >= 27, done: (w) => K.to(w, { fline: 1 }, 1.2), after: '排成了一条直线' }, { text: '找到斜率是 0 的地方，停住', test: (w) => w.wait < 0 && Math.abs(w.a) < 0.035 && !w.holdA, hold: 0.5, after: '碗底，斜率是 0' }], () => ui.reveal(ui.p(`在 x 处，斜率就是 2x：${nb('<b>f′(x) = 2x</b>。')}左边是负的，从左往右看，那是下坡。`))); } },
      { h: `${nb('有没有放大')}${nb('也不变直的？')}`, min: 3, say: '跳台的边是一个尖。先让学生猜：放大一千倍，它会变直吗？再转镜头环。问：雪板该贴左边还是右边？换成雪碗，用同样的倍数比一比。结论只说到“这一点没有导数”。真的雪有颗粒，放到最后都不圆滑；课里说的是画出来的曲线。',
        enter: (W) => { shot(W, 'lip', { shape: 'lip', a: 1, show: { lip: 1, ring: 1 }, face: 1 }); },
        ui: (ui, W) => { ui.live((w) => (w.shape === 'lip' ? `这是跳台的边，一个尖角。${nb('盯住它，一直放大。')}` : `这是圆滑的雪碗。${nb('同样的倍数，比一比。')}`)); const sw = (to) => { if (W.shape !== to) { const v = W.lz; K.stop(W); W.lz = v; W.a = 1; W.fig = 1; W.was = W.shape; W.shape = to; W.m = 1; K.to(W, { m: 0 }, 0.9); W.faceTo = to === 'lip' ? 1 : -1; if (to === 'lip') K.to(W.V, VIEW.lip, 0.9); else K.to(W.V, { ...VIEW.near, zy: VIEW.lip.zy }, 0.9); } }; ui.buttons([{ text: '跳台的尖', on: () => sw('lip'), active: (w) => w.shape === 'lip' }, { text: '圆滑的雪碗', on: () => sw('bowl'), active: (w) => w.shape === 'bowl' }]); ui.tasks([{ text: '把尖角放大到 ×1000', test: (w) => w.wait < 0 && w.shape === 'lip' && w.lz > 2.97, after: '一千倍了，还是一个尖' }, { text: '同样的倍数，换雪碗比一比', test: (w) => w.shape === 'bowl' && !w.m && w.lz > 1.9, after: '雪碗早就直了' }], () => ui.reveal(ui.p(`尖角左边一直是 0.5，右边一直是 −1.2。${nb('<b>尖角那一点没有导数。</b>')}`))); } },
      { h: '把“坡”换成“快慢”', min: 3, say: '雪块从崖边掉下来，不算空气阻力，路程 s = 4.9t²。横着是时间，竖着是落下的路程，往下量，越往下数越大，所以线虽然往下走，斜率却是正的，它就是速度。同一个办法：在第 1 秒附近一直放大，曲线变直，平均速度就靠近 9.8 米每秒。问：汽车速度表上的数，是一段路的平均，还是那一刻的？',
        enter: (W) => { W.tz = 0; shot(W, 'cliff', { shape: 'cliff', a: 1, show: { fall: 1, ring: 1 }, key: 'tz', fig: 0 }); },
        ui: (ui) => { ui.p('雪块往下掉，路程 s = 4.9t²。路程从上往下量，越来越大：斜率是正的，就是速度。'); ui.live((W) => { const h = Math.pow(10, -Math.round(W.tz)), n = Math.round(W.tz); return `从 1 秒到 ${M.num(1 + h, n)} 秒，<span class="nw">平均每秒 <b>${M.num(M.fall.avg(1, h), n + 1)}</b> 米</span>`; }); ui.tasks([{ text: '在第 1 秒附近，放大到 ×1000', test: (W) => W.wait < 0 && W.tz > 2.97, after: '挤到 9.8 旁边了' }], () => ui.reveal(ui.p(`第 1 秒末那一刻，速度是 <b>9.8 米每秒</b>。${nb('汽车速度表上的数，')}${nb('说的也是“那一刻”。')}`))); } },
      { h: '不动手，想一想', min: 3, say: '三道题一道一道出。第 2 题最容易错：切线说的是那一点附近贴不贴得上，不是一共碰几个点。第 3 题要听到：平均是一段的事，速度表是一刻的事。',
        enter: (W) => shot(W, 'far', { a: -1.5, show: {}, sec: 1.4 }),
        ui: (ui) => { ui.quizzes([
          { q: `还是 y = x²。站在 x = −1.5 这一点，${nb('斜率是多少？')}`, before: (W) => shot(W, 'far', { a: -1.5, show: {}, sec: 1 }), after: (W) => { shot(W, 'far', { a: -1.5, show: { tan: 1, slope: 1 }, sec: 0.8 }); }, options: [{ t: '3', why: '大小对了。从左往右看，这里是上坡还是下坡？再想想正负。' }, { t: '−3', ok: true, why: 'f′(x) = 2x，2 × (−1.5) = −3。从左往右是下坡，所以是负的。' }, { t: '2.25', why: '2.25 是 (−1.5)²，是这一点的高度，不是陡不陡。再想想斜率。' }] },
          { q: '“切线，就是和曲线只碰一个点的直线。”这句话对吗？', before: (W) => shot(W, 'wave', { shape: 'wave', a: 1, show: {}, sec: 1.2, face: 1 }), after: (W) => { W.show = { tan: 1 }; W.wait = 0.1; }, options: [{ t: '对，碰两个点就不是切线了', why: '刚才判断切线，看的是脚下放大以后贴不贴得上，没有数过碰了几个点。再想想。' }, { t: '不对，要看那一点附近贴不贴得上', ok: true, why: '看画面：这条切线在他脚下贴着雪，到右边又穿过了雪坡。反过来，一条竖线穿过雪碗，只碰一个点，却不是切线。' }, { t: '不对，切线碰不到曲线', why: '切线一定经过那一点。他的雪板就踩在雪上。再想想。' }] },
          { q: '一辆车 1 小时开了 60 千米。开到半小时整的那一刻，速度表一定指着 60 吗？', before: (W) => { shot(W, 'far', { a: 0.6, show: {}, sec: 1.2 }); }, options: [{ t: '一定，平均就是 60', why: '60 是整段路的平均。那一刻也许在等红灯。再想想，速度表看的是一段，还是一刻？' }, { t: '不一定，要看那一刻附近', ok: true, why: '平均速度管一整段路。那一刻有多快，要看那一刻附近越来越短的一段。' }, { t: '一定不是 60', why: '也可能刚好是 60。只知道平均，那一刻说不准。再想想。' }] }]); } },
      { h: '讲给一个人听', min: 2, say: '请两三个学生用自己的话讲：只有一个点，怎么还能说它有多陡？要听到两件事：在那一点附近一直放大，圆滑的曲线会越来越直；那条直线的斜率就是导数。再看黑板角上的统计。拍硬币的活动：放大到最后看到一格一格，那是照片的像素，不是硬币变了形。',
        enter: (W) => { shot(W, 'far', { a: Math.sin(W.t * 0.55 + 0.8) * 1.12, show: {}, sec: 1.6 }); K.later(1.65, () => { W.auto = true; }); }, leave: (W) => { W.auto = false; },
        ui: (ui) => { const g = K.mem('one'), a = ui.p(`只有一个点，也能说它有多陡。只要那里是圆滑的，一直放大，${nb('弯的就变成直的，')}<b>${nb('那条直线的斜率，')}${nb('就是这一点的导数。')}</b>`), d = g == null ? null : ui.p(g === 2 ? '你一开始就选了放大。现在能说出为什么吗？' : `一开始你选的是“${GUESS[g]}”。现在你会怎么说？`, 'sub'), btn = ui.buttons([{ text: '做个小实验', on: () => { [a, d, btn.parentNode].forEach((x) => { if (x) x.hidden = true; }); ui.p('用手机拍一枚硬币的边，然后一直放大。'); ui.p('放到什么时候，圆边看起来像直线？'); ui.p('再放大，会看到一格一格的。那是照片的像素，不是硬币。想一想：为什么照片不能一直放大？'); } }])[0]; }, free: true },
    ],
  });

  /* ---------- 能拖的东西 ---------- */
  K.handle({ label: '滑雪的人，左右方向键移动', at: (W) => ({ x: W.P ? W.P.x : 0, y: (W.P ? W.P.y : 0) - (W.sk || 40) * 0.8 }), r: (W, S) => Math.max(30, (W.sk || 40) * 0.95), on: (W) => !!W.drag && W.wait < 0, start: (W) => { K.stop(W); W.m = 0; W.lz = 0; W.fig = 1; W.holdA = true; }, end: (W) => { W.holdA = false; }, move: (x, y, W) => slide(W, W.a + (x - W.P.x) / W.z), key: (dx, dy, W) => slide(W, W.a + (dx || -dy) * 0.07) });
  K.handle({ label: '旗子 B，左右方向键让它靠近或离开', at: (W) => { const b = W.P ? W.at(W.h) : { x: 0, y: 0 }; return { x: b.x, y: b.y - (W.show.two ? K.S.rem * 0.9 : 0) }; }, r: () => Math.max(28, K.S.rem * 1.35), on: (W) => (W.show.two && W.wait < 0) || (W.show.tri && W.fin && W.wait < 0), start: (W) => { K.stop(W); W.m = 0; W.a = 1; W.split = W.show.tri ? 1 : W.split; W.tanOn = W.show.tri ? 1 : W.tanOn; W.lz = Math.round(W.lz); }, move: (x, y, W) => setH(W, (x - W.P.x) / W.z), end: follow, key: (dx, dy, W) => { const k = Math.pow(10, -Math.round(W.lz)); setH(W, W.h + (dx || -dy) * 0.05 * k); follow(W); } });
  K.handle({ label: '镜头环，左右方向键放大或缩小', at: (W) => { const q = W.ring || { x: 0, y: 0, w: 0, h: 0 }; return { x: q.x + q.w / 2, y: q.y + q.h / 2 }; }, r: (W) => (W.ring ? W.ring.h * 0.62 : 30), on: (W) => !!W.show.ring && W.wait < 0, start: (W) => { K.stop(W); W.aimT = 0; W.v0 = W[W.key]; }, move: (x, y, W) => { const q = W.ring; W[W.key] = clamp(W.v0 - (x - q.x - q.w / 2) / q.step, 0, 3); }, end: settle, key: (dx, dy, W) => { K.stop(W); W[W.key] = clamp(W[W.key] + (dx || -dy) * 0.1, 0, 3); } });
})();
