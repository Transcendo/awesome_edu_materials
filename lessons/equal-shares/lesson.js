(() => {
  'use strict';
  const { clamp, lerp, smooth, TAU } = K, L = Cake.L, HW = 0.8, HH = 0.62;      // 整条糕：长 L，半宽 HW，半高 HH
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, LS = norm([0.62, 0.3, 0.72]);   // 冬天早上的窗光，从右后方斜照进来
  const F = (n, a = 1) => `<span class="f" role="img" aria-label="${Cake.read(n)}"><span>${a}</span><span>${n}</span></span>`, node = (html) => K.h('span', { html });

  /* ========== 镜头：平行投影。同样的长度，不管放在哪儿，屏幕上都一样长，比长短才公平 ========== */
  // cam = 要装进画面的范围 [x0,x1]×[y0,y1]，th 是从正上方往下压的角度，a 是往右侧看的程度（能看到切面）
  const view = (W, S) => { const c = W.cam, r = S.safe, ct = Math.cos(c.th), st = Math.sin(c.th), w = c.x1 - c.x0, h = (c.y1 - c.y0) * ct + 1.2 * st, s = Math.min(r.w / w, r.h / h); return { x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2, cx: r.x + r.w / 2, cy: r.y + r.h / 2 + 0.6 * st * s, s, ct, st, a: c.a }; };
  const P = (v, x, y, z = 0) => ({ x: v.cx + (x - v.x) * v.s, y: v.cy - ((y - v.y) * v.ct + z * v.st) * v.s });
  const unP = (v, px, py, z = 0) => ({ x: v.x + (px - v.cx) / v.s, y: v.y + ((v.cy - py) / v.s - z * v.st) / v.ct });

  /* ========== 着色器 ========== */
  const COMMON = `
uniform vec4 uBox,uCam,uC2,uLit;uniform sampler2D tn;uniform float op;
const vec3 Ls=vec3(${LS.map((x) => x.toFixed(4)).join(',')});
const vec3 SUN=vec3(2.05,1.78,1.42);
vec2 pix(){return uBox.xy+vec2(uv.x,1.-uv.y)*uBox.zw;}
vec3 ground(vec2 p,float z){float y=uC2.y+((uCam.y-p.y)/uCam.z-z*uC2.w)/uC2.z;return vec3(uC2.x+(p.x-uCam.x)/uCam.z-uCam.w*(y-uC2.y),y,z);}
vec3 rdir(){return normalize(vec3(-uCam.w*uC2.w,uC2.w,-uC2.z));}
vec2 scr(vec3 g){return vec2(uCam.x+(g.x-uC2.x+uCam.w*(g.y-uC2.y))*uCam.z,uCam.y-((g.y-uC2.y)*uC2.z+g.z*uC2.w)*uCam.z);}
float room(vec2 p){return uLit.x<1.?1.:smoothstep(uLit.x*.72,uLit.x*.72+uLit.z*.26,p.x);}
float sun(vec3 g){vec3 q=g-Ls*(g.z/Ls.z);vec2 p=scr(q);vec2 n=(p-vec2(mix(uLit.x,uLit.z,.55),uLit.w*.5))/uLit.w;float u=n.x*.94+n.y*.62+.06,v=n.y*.95-n.x*.12;
 float a=smoothstep(-.78,-.6,u)*(1.-smoothstep(.98,1.2,u));float bx=abs(fract(u*2.1+.5)-.5)/2.1,by=abs(fract(v*1.55+.13)-.5)/1.55;float f=smoothstep(.008,.05,bx)*smoothstep(.008,.05,by);
 return a*mix(.42,1.,f)*room(p);}
vec3 amb(vec2 p){return vec3(.36,.45,.62)*mix(.36,1.,room(p));}
vec3 tone(vec3 c){c=1.-exp(-c*1.18);return sqrt(clamp(c,0.,1.));}
float grain(vec2 p){return (hash(p+fract(uTime)*0.)-.5)*.012;}
`;
  const CLOTH = COMMON + `uniform sampler2D cloth;uniform vec2 split;
void main(){vec2 p=pix();vec3 g=ground(p,0.);float s=uCam.z;
 vec2 q=g.xy*.045;float e=.012;float h0=texture2D(tn,q).r,hx=texture2D(tn,q+vec2(e,0)).r,hy=texture2D(tn,q+vec2(0,e)).r;
 vec2 q2=g.xy*vec2(.021,.03)+.37;float k0=texture2D(tn,q2).r,kx=texture2D(tn,q2+vec2(e,0)).r,ky=texture2D(tn,q2+vec2(0,e)).r;
 vec2 w=vec2(hx-h0,hy-h0)*2.1+vec2(kx-k0,ky-k0)*4.2;
 vec3 n=normalize(vec3(-w,1.));
 float low=step(g.y,split.y)*step(.001,split.x);vec2 u=(g.xy+(h0-.5)*vec2(.5,.3))/5.4+low*vec2(.31,.5);
 vec3 t=texture2D(cloth,u).rgb;t*=t;t=mix(vec3(.011,.032,.115),t,mix(.5,1.,room(p)));
 float fine=texture2D(tn,g.xy*.9).g;t*=.82+.36*fine;
 float sh=sun(g);vec3 A=amb(p);
 vec3 c=t*(A*(.75+.5*h0)+SUN*sh*max(0.,dot(n,Ls))*1.15);
 c+=vec3(.05,.07,.12)*pow(1.-max(0.,n.z),1.)*sh;
 if(split.x>.001){float d=split.x-abs(g.y-split.y);                     // 两张桌子中间露出一道青石台面
  float th=texture2D(tn,vec2(g.x*2.6,.3)).g;float fr=smoothstep(-.01,.01,d)*(1.-smoothstep(.035,.05,d))*.45;
  vec3 st=vec3(.010,.016,.034)*(.6+.9*texture2D(tn,g.xy*.12+.2).r)*(A*1.2+SUN*sh*.55);
  st*=mix(.35,1.,smoothstep(.0,.42,split.x-abs(g.y-split.y+.12)-.02));
  float m=smoothstep(-.6/s,.6/s,d)*smoothstep(.25,.7,room(p));fr*=smoothstep(.25,.7,room(p));c=mix(c*mix(1.,1.25,smoothstep(-.10,-.02,d)*(1.-m)*sh),st,m);c=mix(c,vec3(.34,.42,.58)*(A+SUN*sh*.5)*.8,fr*.85);}
 vec2 vq=(p-uLit.zw*vec2(.62,.5))/uLit.zw;c*=1.-.55*smoothstep(.25,.95,length(vq*vec2(1.,1.15)));
 gl_FragColor=vec4(tone(c)+grain(p),1.);}`;
  // 影子：从布上的每一点往光的方向看，糕挡住了多少。离糕越高的地方挡住的，影子边越软
  const SHADOW = COMMON + `uniform vec4 bx;uniform vec2 bz;uniform float round;
float sd(vec2 p){if(round>.5)return length(p-bx.xy)-bx.z;vec2 q=abs(p-bx.xy)-bx.zw+.1;return length(max(q,0.))+min(max(q.x,q.y),0.)-.1;}
void main(){vec3 g=ground(pix(),0.);float m=0.;vec2 l=Ls.xy/Ls.z;for(int i=0;i<18;i++){float z=bz.x+(bz.y-bz.x)*float(i)/17.;float w=.05+.2*z;m=max(m,1.-smoothstep(-w,w,sd(g.xy+l*z)+w*.4));}
 float d=sd(g.xy);float ao=exp(-max(d,0.)*4.5)*.55*exp(-bz.x*3.);float s=sun(g);float a=1.-(1.-m*.74*mix(.25,1.,s))*(1.-ao);
 gl_FragColor=vec4(vec3(.012,.018,.05)*a,a)*op;}`;
  // 桂花糕：圆角的软方块，上下两层米糕夹一层红豆沙。u 是这一块原来在整条糕上的位置，切开以后花纹还对得上
  const CAKE = COMMON + `uniform vec3 bc,bh;uniform float rr,uO,dim,occ,sid;uniform sampler2D tex;
float sd(vec3 p){vec3 q=abs(p)-bh+rr;float w=noise(vec2((p.x+bh.x+uO)*1.25+3.,(p.y+p.z)*1.05+sid*3.7))-.5;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-rr+(w*.085*smoothstep(0.,.35,bh.x-abs(p.x))+.012)*min(1.,bh.y/.8);}
float gold(vec2 t){vec3 c=texture2D(tex,t).rgb;return clamp((c.r-c.b-.10)*2.2,0.,1.);}
void main(){vec2 px=pix();vec3 rd=rdir(),o=ground(px,bc.z+bh.z+.05)-bc,p=o,pm=o;float t=-.25,m=1e3;
 for(int i=0;i<30;i++){p=o+rd*t;float d=sd(p);if(d<m){m=d;pm=p;}if(d<.0015||t>5.)break;t+=d*.94;}
 float a=1.-smoothstep(0.,1.3/uCam.z,m);if(a<=0.)discard;p=pm;
 vec3 n=normalize(p-clamp(p,-bh+rr,bh-rr));float u=p.x+bh.x+uO,zz=(p.z+bh.z)/(2.*bh.z),k=1.24/(2.*bh.z);
 float top=smoothstep(.55,.92,n.z),sx=smoothstep(.45,.8,abs(n.x));
 vec2 tu=mix(vec2(u/12.,(p.y+p.z)/3.+sid*.31),vec2((p.y+uO*2.7)/12.+.13,p.z/3.+.4),sx);
 vec4 fl=texture2D(tex,tu);vec3 alb=fl.rgb*fl.rgb;
 vec2 nq=mix(vec2(u,p.y+p.z),vec2(p.y+uO*1.7,p.z),sx);float g1=texture2D(tn,nq*.9+sid*.17).g,g2=texture2D(tn,nq*.33+.3).r,g3=texture2D(tn,nq*2.3+.1).g;
 vec2 b=vec2(texture2D(tn,nq*1.3+vec2(.01,0)).g-texture2D(tn,nq*1.3-vec2(.01,0)).g,texture2D(tn,nq*1.3+vec2(0,.01)).g-texture2D(tn,nq*1.3-vec2(0,.01)).g);
 n=normalize(n+vec3(b.x,b.y*top,b.y*(1.-top))*mix(.34,.2,top));
 alb*=mix(.90,1.05,g2)*mix(.90,1.06,g1);
 vec2 e=vec2(.03,0.);n=normalize(n+vec3(texture2D(tn,nq*.24+e).r-texture2D(tn,nq*.24-e).r,(texture2D(tn,nq*.24+e.yx).r-texture2D(tn,nq*.24-e.yx).r)*top,0.)*.6);
 float pores=smoothstep(.62,.8,g3)*(1.-top);alb*=1.-.22*pores;                           // 切面上的小气孔
 float wv=(texture2D(tn,vec2(nq.x*.35,.5+sid*.2)).r-.5)*.16+(g1-.5)*.05;float side=1.-smoothstep(.45,.75,n.z);
 float bean=(smoothstep(.355,.40,zz+wv)-smoothstep(.60,.645,zz+wv))*side,st=(smoothstep(.27,.42,zz+wv)-smoothstep(.58,.74,zz+wv))*side;
 alb=mix(alb,alb*vec3(.80,.56,.50),st*.55);vec3 bc3=mix(vec3(.085,.014,.013),vec3(.21,.045,.032),g3)*mix(.8,1.2,g1);alb=mix(alb,bc3,bean);
 vec3 w=p+bc;float s=sun(w)*(1.-occ*smoothstep(.3,.8,n.x)*.85);vec3 A=amb(px);
 float nl=dot(n,Ls),wrap=max(0.,(nl+.32)/1.32);float ao=mix(.5,1.,smoothstep(0.,.55,zz*2.*bh.z+top));
 float g0=gold(tu),gs=gold(tu+vec2(.0024,.006));alb*=1.-.38*max(0.,gs-g0)*(.35+.65*top);alb*=1.+.22*max(0.,g0-gs);      // 桂花微微凸起，靠光的一边亮、背光的一边有小影子
 vec3 c=alb*(A*ao*(.72+.22*n.z)+vec3(.30,.26,.22)*ao*max(0.,-n.y)+SUN*s*mix(max(nl,0.),wrap,.55)*.86);
 float ed=smoothstep(.72,1.,zz)*side*(1.-bean);c+=vec3(.62,.36,.13)*alb*s*ed*.7;               // 光从上边透进来一点，软糕才显得润
 c+=alb*vec3(.5,.26,.14)*s*exp(-pow((nl-.02)*4.,2.))*.35*(1.-bean);
 vec3 h=normalize(Ls-rd);float sp=pow(max(0.,dot(n,h)),34.)*(.35+.9*g1);c+=vec3(1.,.95,.85)*sp*s*.34*(1.+bean*.8);
 float fz=pow(1.-max(0.,dot(n,-rd)),3.);c+=vec3(.5,.6,.8)*fz*.16*A;
 c=mix(vec3(.02,.03,.07),c,dim);
 float al=a*op;gl_FragColor=vec4((tone(c)+grain(px))*al,al);}`;
  // 小瓷盘：一圈一圈升起来的盘边，釉面映着窗子
  const PLATE = COMMON + `uniform vec3 pc,glaze,rim;
float H(float q){float k=smoothstep(.56,1.,q);return pc.z*(.035+.16*k*k*(1.4-.4*k)-.012*smoothstep(.5,.56,q)*(1.-smoothstep(.56,.62,q)));}
void main(){vec2 px=pix();float zt=pc.z*.2;vec3 o=ground(px,zt),rd=rdir();float R=pc.z,dm=length(o.xy-pc.xy)-R,a=1.-smoothstep(-.8/uCam.z,.8/uCam.z,dm);if(a<=0.)discard;
 float T=zt/uC2.z*length(vec2(1.)),t0=0.,t=0.;vec3 p=o;for(int i=0;i<16;i++){t=T*float(i)/15.;p=o+rd*t;if(p.z<=H(length(p.xy-pc.xy)/R))break;t0=t;}
 for(int i=0;i<7;i++){float tm=(t0+t)*.5;p=o+rd*tm;if(p.z<=H(length(p.xy-pc.xy)/R))t=tm;else t0=tm;}
 vec2 r=p.xy-pc.xy;float q=min(length(r)/R,1.),dh=(H(q+.012)-H(q-.012))/(.024*R);vec3 n=normalize(vec3(-normalize(r+1e-4)*dh,1.));if(q>.97)n=normalize(mix(n,vec3(normalize(r),.6),smoothstep(.97,1.,q)));
 float g1=texture2D(tn,p.xy*.35).r,g2=texture2D(tn,p.xy*1.4).g;
 vec3 alb=glaze*mix(.86,1.1,g1);alb*=1.-.30*exp(-pow((q-.58)*13.,2.));alb=mix(alb,rim,smoothstep(.935,.965,q));alb*=1.-.05*smoothstep(.6,.8,g2);
 float s=sun(p)*mix(1.,.45,smoothstep(.1,.5,-dot(normalize(vec3(-normalize(r+1e-4),0.)),vec3(Ls.xy,0.)))*smoothstep(.5,.7,q)*(1.-smoothstep(.93,1.,q)));vec3 A=amb(px);
 float nl=max(0.,dot(n,Ls));vec3 c=alb*(A*mix(.62,1.05,smoothstep(.3,1.,q))+SUN*s*nl*.95);
 vec3 rf=reflect(rd,n);vec3 lx=normalize(cross(Ls,vec3(0,0,1))),ly=cross(lx,Ls);vec2 k=vec2(dot(rf,lx),dot(rf,ly));float win=dot(rf,Ls)>0.?(1.-smoothstep(.15,.19,abs(k.x)))*(1.-smoothstep(.20,.24,abs(k.y)))*smoothstep(.008,.03,abs(k.x))*smoothstep(.008,.03,abs(k.y+.03)):0.;
 float fr=.045+.6*pow(1.-max(0.,dot(n,-rd)),4.);c+=vec3(1.,.95,.86)*win*.55*mix(.25,1.,s)+vec3(.4,.52,.72)*fr*.5*A*2.;
 float al=a*op;gl_FragColor=vec4((tone(c)+grain(px))*al,al);}`;
  // 竹蒸笼：糕就是从这里出来的
  const STEAMER = COMMON + `uniform vec4 sc;
float R0;float sd(vec3 p){float r=length(p.xy);float wall=max(abs(r-sc.w+.16)-.16,abs(p.z-sc.z)-sc.z);float b1=max(abs(r-sc.w-.03)-.07,abs(p.z-sc.z*1.72)-.2),b2=max(abs(r-sc.w-.03)-.07,abs(p.z-sc.z*.32)-.2);float fl=max(r-sc.w+.1,abs(p.z-sc.z*1.05)-.06);return min(min(wall,min(b1,b2)),fl)-.02;}
void main(){vec2 px=pix();vec3 rd=rdir(),o=ground(px,sc.z*2.1);o.xy-=sc.xy;float t=0.,d=1.,m=1e3;vec3 p=o;for(int i=0;i<44;i++){p=o+rd*t;d=sd(p);m=min(m,d);if(d<.004||p.z<-.05)break;t+=d*.92;}
 float a=1.-smoothstep(0.,1.5/uCam.z,m);if(a<=0.||p.z<-.04)discard;vec2 e=vec2(.01,0);vec3 n=normalize(vec3(sd(p+e.xyy)-sd(p-e.xyy),sd(p+e.yxy)-sd(p-e.yxy),sd(p+e.yyx)-sd(p-e.yyx)));
 float r=length(p.xy),an=atan(p.y,p.x);float inside=step(r,sc.w-.2);
 float g=texture2D(tn,vec2(an*2.2,p.z*.8)).g;vec3 alb=vec3(.50,.29,.11)*mix(.75,1.2,g);
 float band=step(sc.w+.035,r);alb=mix(alb,vec3(.60,.38,.16)*mix(.8,1.15,texture2D(tn,vec2(an*5.,p.z*3.)).g)*(.72+.28*smoothstep(.0,.25,abs(fract(an*7.+p.z*1.3)-.5))),band);
 float slat=smoothstep(.06,.16,abs(fract(p.x*1.9)-.5));float fl=inside*step(.5,n.z)*step(p.z,sc.z*1.3);alb=mix(alb,vec3(.42,.25,.10)*mix(.12,1.,slat),fl);
 vec3 w=p+vec3(sc.xy,0.);float in2=inside*(1.-smoothstep(-.2,.9,dot(p.xy/sc.w,-Ls.xy)));float s=sun(w)*(1.-.85*in2);vec3 A=amb(px);
 vec3 c=alb*(A*mix(1.,.42,inside)*(.55+.45*smoothstep(0.,sc.z,p.z))+SUN*s*max(0.,dot(n,Ls)+.1)*.8);
 float al=a*op;gl_FragColor=vec4((tone(c)+grain(px))*al,al);}`;
  const STEAM = COMMON + `uniform float amt;void main(){vec2 q=vec2(uv.x,uv.y);vec2 w=vec2(texture2D(tn,q*vec2(.35,.22)+vec2(.02*uTime,-.035*uTime)).r,texture2D(tn,q*vec2(.4,.3)+vec2(.5,-.05*uTime)).r)-.5;
 float d=texture2D(tn,q*vec2(.62,.26)+w*.5+vec2(0.,-.055*uTime)).r;d=smoothstep(.46,.86,d+.12*(1.-q.y));float e=smoothstep(0.,.3,q.x)*smoothstep(1.,.7,q.x)*smoothstep(0.,.22,q.y)*smoothstep(1.,.35,q.y);
 float a=d*e*amt*room(pix());gl_FragColor=vec4(vec3(.86,.91,1.)*a,a);}`;

  const SPRITE = COMMON + 'uniform sampler2D tex;void main(){vec4 c=texture2D(tex,uv);vec2 p=pix();vec3 g=ground(p,0.);c.rgb*=mix(vec3(.50,.56,.72),vec3(1.06,1.02,.95),sun(g))*mix(.4,1.,room(p));float a=c.a*op;gl_FragColor=vec4(c.rgb*a,a);}';

  /* ========== 贴图：蓝印花布和桂花，都在画布上现画 ========== */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const clothTile = () => { const N = 1024, c = canvas(N, N), x = c.getContext('2d'), R = K.rng(7); x.fillStyle = '#1c3464'; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '10,26,70' : '52,84,140'},${0.05 + R() * 0.06})`; const s = 6 + R() * 50; x.fillRect(R() * N, R() * N, s, 2 + R() * 3); }
    // 印花布的花是一个个断开的小点和小瓣刻出来的，互相不连
    const ink = 'rgba(190,204,222,.50)', wrap = (px, py, r, f) => { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const X = px + i * N, Y = py + j * N; if (X > -r && X < N + r && Y > -r && Y < N + r) { x.save(); x.translate(X, Y); f(); x.restore(); } } };
    x.fillStyle = ink; const dot = (a, r, s) => { x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, TAU); x.fill(); };
    const petal = (a, r0, r1, w) => { x.save(); x.rotate(a); x.beginPath(); x.moveTo(r0, 0); x.bezierCurveTo(r0 + (r1 - r0) * 0.3, -w, r1 * 0.98, -w * 1.1, r1, 0); x.bezierCurveTo(r1 * 0.98, w * 1.1, r0 + (r1 - r0) * 0.3, w, r0, 0); x.fill(); x.restore(); };
    const flower = (px, py, k, n, rot) => wrap(px, py, 260 * k, () => { x.scale(k, k); x.rotate(rot); for (let i = 0; i < 7; i++) dot(i * TAU / 7, 17, 5); dot(0, 0, 6); for (let i = 0; i < n; i++) { const a = i * TAU / n; petal(a, 36, 118, 27); x.save(); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#1c3464'; x.rotate(a); x.beginPath(); x.ellipse(84, 0, 20, 3.6, 0, 0, TAU); x.fill(); x.restore(); x.fillStyle = ink; dot(a + TAU / n / 2, 122, 7); dot(a + TAU / n / 2, 101, 4.500); } });
    const spray = (px, py, rot, k) => wrap(px, py, 240 * k, () => { x.rotate(rot); x.scale(k, k); for (let i = 0; i < 7; i++) { const t = i / 6, X = -120 + t * 240, Y = Math.sin(t * 3) * 26; x.save(); x.translate(X, Y); if (i % 2) x.scale(1, -1); petal(-0.9, 10, 62 - i * 3, 13); x.restore(); x.save(); x.translate(X + 12, Y); x.beginPath(); x.ellipse(0, 0, 11, 3, 0.2, 0, TAU); x.fill(); x.restore(); } });
    flower(256, 256, 0.92, 8, 0.2); flower(768, 768, 0.92, 8, 0.5); flower(768, 256, 0.56, 6, 0.1); flower(256, 768, 0.56, 6, 0.4);
    spray(512, 128, 0.35, 0.8); spray(512, 640, -0.4, 0.8); spray(20, 512, 1.4, 0.8); spray(540, 1000, 1.7, 0.7);
    for (let i = 0; i < 70; i++) { const X = (i % 10) * 102 + 40, Y = Math.floor(i / 10) * 146 + 60; wrap(X, Y, 8, () => dot(0, 0, 4)); }
    x.globalAlpha = 0.13; for (let i = 0; i < N; i += 4) { x.fillStyle = i % 8 ? '#0a1a44' : '#c9d6ea'; x.fillRect(0, i, N, 1.6); x.fillRect(i, 0, 1.6, N); } x.globalAlpha = 1; return c; };
  const cakeTile = () => { const c = canvas(2048, 512), x = c.getContext('2d'), R = K.rng(21); x.fillStyle = '#f8f3e6'; x.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${R() < 0.6 ? '226,212,184' : '255,255,250'},${0.10 + R() * 0.16})`; x.beginPath(); x.arc(R() * 2048, R() * 512, 2 + R() * 9, 0, TAU); x.fill(); }
    const cols = ['#e9a31c', '#f1b62e', '#d98a14', '#f6c94f'], pet = (px, py, s, a, col) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = 'rgba(190,130,40,.25)'; x.beginPath(); x.arc(2, 3, s * 1.15, 0, TAU); x.fill(); x.fillStyle = col; for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(Math.cos(i * TAU / 4) * s * 0.58, Math.sin(i * TAU / 4) * s * 0.58, s * 0.5, s * 0.4, i * TAU / 4, 0, TAU); x.fill(); } x.fillStyle = 'rgba(150,84,10,.75)'; x.beginPath(); x.arc(0, 0, s * 0.2, 0, TAU); x.fill(); x.restore(); };
    for (let i = 0; i < 330; i++) { x.globalAlpha = i < 170 ? 0.16 + R() * 0.24 : 0.62 + R() * 0.38; pet(R() * 2048, R() * 512, 6.5 + R() * 5.5, R() * TAU, cols[Math.floor(R() * 4)]); } x.globalAlpha = 1;
    for (let i = 0; i < 420; i++) { x.save(); x.translate(R() * 2048, R() * 512); x.rotate(R() * TAU); x.fillStyle = cols[Math.floor(R() * 4)]; x.globalAlpha = 0.2 + R() * 0.7; x.beginPath(); x.ellipse(0, 0, 3 + R() * 6, 1.6 + R() * 2.4, 0, 0, TAU); x.fill(); x.restore(); } return c; };

  const sprig = () => { const c = canvas(1024, 512), x = c.getContext('2d'), R = K.rng(31); x.lineCap = 'round'; const cur = (t) => { const a = 1 - t; return [a * a * 60 + 2 * a * t * 470 + t * t * 960, a * a * 400 + 2 * a * t * 350 + t * t * 120]; };
    const leaf = (px, py, a, l, w, k) => { x.save(); x.translate(px, py); x.rotate(a); const sh = () => { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.25, -w, l * 0.7, -w * 0.9, l, 0); x.bezierCurveTo(l * 0.7, w * 0.9, l * 0.25, w, 0, 0); }; x.shadowColor = 'rgba(4,8,24,.8)'; x.shadowBlur = 18; x.shadowOffsetX = -12; x.shadowOffsetY = 10; const g = x.createLinearGradient(0, -w, 0, w); g.addColorStop(0, k ? '#7f9f63' : '#5f8650'); g.addColorStop(0.48, k ? '#4c7244' : '#3b6338'); g.addColorStop(0.52, '#24462c'); g.addColorStop(1, '#17321f'); x.fillStyle = g; sh(); x.fill(); x.shadowColor = 'transparent'; sh(); x.clip(); x.strokeStyle = 'rgba(190,208,150,.55)'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(l, 0); x.stroke(); x.lineWidth = 1; x.strokeStyle = 'rgba(190,208,150,.28)'; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(l * i / 10, 0); x.lineTo(l * i / 10 + w * 0.6, -w); x.moveTo(l * i / 10, 0); x.lineTo(l * i / 10 + w * 0.6, w); x.stroke(); } x.fillStyle = 'rgba(235,244,220,.16)'; x.beginPath(); x.ellipse(l * 0.55, -w * 0.42, l * 0.28, w * 0.14, -0.08, 0, TAU); x.fill(); x.restore(); };
    x.shadowColor = 'rgba(4,8,24,.8)'; x.shadowBlur = 12; x.shadowOffsetX = -8; x.shadowOffsetY = 8; for (const [w, col] of [[13, '#3a2718'], [7, '#6b4a2c']]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(60, 400); x.quadraticCurveTo(470, 350, 900, 150); x.stroke(); x.shadowColor = 'transparent'; }
    [[0.22, -1.05, 210, 40, 1], [0.3, 0.75, 190, 38, 0], [0.5, -1.25, 200, 40, 0], [0.58, 0.45, 215, 42, 1], [0.78, -0.95, 180, 36, 1], [0.84, 0.35, 170, 34, 0]].forEach(([t, a, l, w, k]) => leaf(...cur(t), a, l, w, k));
    for (const t of [0.2, 0.34, 0.5, 0.64, 0.8]) { const [cx, cy] = cur(t); for (let i = 0; i < 26; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 46, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.9, s = 9 + R() * 4; x.save(); x.translate(px, py); x.rotate(R() * TAU); x.shadowColor = 'rgba(30,14,0,.55)'; x.shadowBlur = 6; x.shadowOffsetX = -3; x.shadowOffsetY = 3; x.fillStyle = ['#f2b233', '#e59a1f', '#f8cc5c'][Math.floor(R() * 3)]; for (let j = 0; j < 4; j++) { x.beginPath(); x.ellipse(Math.cos(j * TAU / 4) * s * 0.62, Math.sin(j * TAU / 4) * s * 0.62, s * 0.56, s * 0.46, j * TAU / 4, 0, TAU); x.fill(); x.shadowColor = 'transparent'; } x.fillStyle = '#a8640e'; x.beginPath(); x.arc(0, 0, s * 0.2, 0, TAU); x.fill(); x.restore(); } } return c; };

  /* ========== 盘子的釉色：一个客人一种 ========== */
  const GLAZE = [[0.66, 0.17, 0.055], [0.33, 0.50, 0.40], [0.80, 0.79, 0.73], [0.62, 0.42, 0.13], [0.24, 0.40, 0.52], [0.74, 0.55, 0.49], [0.46, 0.53, 0.27], [0.80, 0.79, 0.73], [0.30, 0.44, 0.47], [0.34, 0.13, 0.20], [0.66, 0.62, 0.54], [0.33, 0.50, 0.40]];
  const RIM = [[0.26, 0.07, 0.03], [0.70, 0.76, 0.66], [0.06, 0.13, 0.36], [0.26, 0.13, 0.04], [0.75, 0.80, 0.82], [0.82, 0.76, 0.72], [0.22, 0.24, 0.09], [0.36, 0.10, 0.05], [0.75, 0.80, 0.80], [0.80, 0.72, 0.52], [0.25, 0.14, 0.06], [0.70, 0.76, 0.66]];
  const css = (c, k = 1) => `rgb(${c.map((v) => Math.round(255 * Math.sqrt(clamp(v * k)))).join(',')})`;

  /* ========== 画东西 ========== */
  let T = null; const tiles = {};
  const startGL = (G) => { T = null; if (!G) return; const g = G.gl, tn = G.bake('void main(){float a=fbm(uv*7.),b=fbm(uv*46.+9.),c=noise(uv*190.);gl_FragColor=vec4(clamp(a*1.08,0.,1.),clamp((b*.72+c*.30)*1.02,0.,1.),c,1.);}', 512, 512);
    const mode = (t, w) => { g.bindTexture(g.TEXTURE_2D, t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w); return t; }; mode(tn, g.MIRRORED_REPEAT);
    const cloth = mode(G.tex(clothTile(), 1024, 1024), g.REPEAT), tex = mode(G.tex(cakeTile(), 2048, 512), g.MIRRORED_REPEAT), an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) for (const t of [cloth, tex]) { g.bindTexture(g.TEXTURE_2D, t); g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    T = { tn, cloth, tex, pCloth: G.prog(CLOTH), pShadow: G.prog(SHADOW), pCake: G.prog(CAKE), pPlate: G.prog(PLATE), pSteamer: G.prog(STEAMER), pSteam: G.prog(STEAM), pSprite: G.prog(SPRITE), sprig: G.tex(sprig(), 1024, 512) }; };
  let V, X, G0, SS, base;                                              // 这一帧的镜头、画布、WebGL
  const edge = () => (SS.panel ? SS.panel.w : 0);
  const pass = (prog, r, u, skew) => { const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y)), x1 = Math.min(SS.w, Math.ceil(r.x + r.w)), y1 = Math.min(SS.h, Math.ceil(r.y + r.h)); if (x1 <= x0 || y1 <= y0) return; G0.draw(prog, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, { ...base, uCam: [V.cx, V.cy, V.s, skew ? V.a : 0], op: 1, ...u, uBox: [x0, y0, x1 - x0, y1 - y0] }); };
  const wx = (x, y) => x - V.a * (y - V.y);                            // 让每一排的左端在屏幕上对齐，比长短才公平
  const cloth = (split, splitY) => { if (G0) return pass(T.pCloth, { x: 0, y: 0, w: SS.w, h: SS.h }, { split: [split, splitY], cloth: T.cloth });
    if (!tiles.c) { tiles.c = clothTile(); } const g = X.createLinearGradient(0, 0, SS.w, 0); X.fillStyle = X.createPattern(tiles.c, 'repeat'); X.save(); const k = V.s * 5.4 / 1024, o = P(V, 0, 0); X.translate(o.x, o.y); X.scale(k, k * V.ct); X.fillRect(-o.x / k, -o.y / k / V.ct, SS.w / k, SS.h / k / V.ct); X.restore(); g.addColorStop(0, 'rgba(8,14,36,.86)'); g.addColorStop(clamp(edge() / SS.w + 0.05), 'rgba(8,14,36,.7)'); g.addColorStop(1, 'rgba(8,14,36,.12)'); X.fillStyle = SS.portrait ? 'rgba(8,14,36,.3)' : g; X.fillRect(0, 0, SS.w, SS.h);
    if (split > 0.001) { const a = P(V, 0, splitY + split), b = P(V, 0, splitY - split); X.fillStyle = '#1a2028'; X.fillRect(0, a.y, SS.w, b.y - a.y); } };
  const shadow = (x0, len, y, hw, z0, z1, op, round) => { if (op < 0.01) return; if (G0) { const xc = round ? x0 + len / 2 : wx(x0 + len / 2, y - hw), a = P(V, x0, y + hw + 0.9, 0), b = P(V, x0 + len, y - hw - z1 * 0.55 - 0.9, 0), l = (z1 * 1.1 + 1) * V.s; return pass(T.pShadow, { x: a.x - l, y: a.y, w: b.x - a.x + l + 1.1 * V.s, h: b.y - a.y }, { bx: [xc, y, round ? hw : len / 2, hw], bz: [z0, z1], round: round ? 1 : 0, op }, !round); }
    const a = P(V, x0, y + hw), b = P(V, x0 + len, y - hw); X.save(); X.globalAlpha = op * 0.5; X.fillStyle = '#050a1c'; X.filter = 'none'; X.beginPath(); if (round) X.ellipse(a.x + (b.x - a.x) / 2 - 0.25 * V.s, (a.y + b.y) / 2 + 0.15 * V.s, hw * V.s, hw * V.s * V.ct, 0, 0, TAU); else X.rect(a.x - 0.4 * V.s, a.y + 0.2 * V.s, b.x - a.x, b.y - a.y + 0.12 * V.s); X.fill(); X.restore(); };
  // 一块糕。x0 左端，len 长，y 前后，z0 离布多高，u 原来在整条糕上的位置
  const cake = (q) => { const { x0, len, y, z0 = 0, hw = HW, hh = HH, u = x0, op = 1, dim = 1, occ = 0, sid = 0 } = q; if (op < 0.01 || len < 0.004) return; const r = 2 * V.a * hw * V.s;
    if (G0) { const a = P(V, x0, y + hw, z0 + 2 * hh), b = P(V, x0 + len, y - hw, z0); return pass(T.pCake, { x: a.x - 3, y: a.y - 3, w: b.x - a.x + r + 6, h: b.y - a.y + 6 }, { bc: [wx(x0 + len / 2, y - hw), y, z0 + hh], bh: [len / 2, hw, hh], rr: Math.min(0.25, len * 0.42, hh * 0.5), uO: u, dim, occ, sid, op, tex: T.tex }, true); }
    const p = (x, dy, z) => { const k = P(V, x, y + dy, z0 + z); return [k.x + V.a * (dy + hw) * V.s, k.y]; }, poly = (col, ...pts) => { X.fillStyle = col; X.beginPath(); pts.forEach((k, i) => (i ? X.lineTo(k[0], k[1]) : X.moveTo(k[0], k[1]))); X.closePath(); X.fill(); }, x1 = x0 + len, h = 2 * hh, sh = (c) => (dim < 1 ? K.mix(c, '#0a1228', 1 - dim) : c);
    X.save(); X.globalAlpha = op; for (const [d0, d1, c] of [[0, 0.38, '#cfc9ba'], [0.38, 0.62, '#5b2018'], [0.62, 1, '#ded8c8']]) { poly(sh(c), p(x0, -hw, h * d0), p(x1, -hw, h * d0), p(x1, -hw, h * d1), p(x0, -hw, h * d1)); poly(sh(K.mix(c, '#fff2d8', 0.25).replace(/rgb\((\d+),(\d+),(\d+)\)/, (_, a, b, d) => '#' + [a, b, d].map((n) => (+n).toString(16).padStart(2, '0')).join(''))), p(x1, -hw, h * d0), p(x1, hw, h * d0), p(x1, hw, h * d1), p(x1, -hw, h * d1)); } poly(sh('#f7f0dd'), p(x0, -hw, h), p(x1, -hw, h), p(x1, hw, h), p(x0, hw, h));
    const R = K.rng(Math.round(u * 97) + 5); X.fillStyle = '#e8a727'; for (let i = 0; i < len * 7; i++) { const k = p(x0 + 0.08 + R() * (len - 0.16), (R() * 1.7 - 0.85) * hw, h); X.beginPath(); X.arc(k[0], k[1], Math.max(1, V.s * 0.045), 0, TAU); X.fill(); } X.restore(); };
  const plate = (x, y, R, i, op = 1) => { if (op < 0.01) return; const g = GLAZE[i % 12], m = RIM[i % 12]; if (G0) { const c = P(V, x, y, R * 0.2); return pass(T.pPlate, { x: c.x - R * V.s - 3, y: c.y - R * V.s * V.ct - 3, w: 2 * R * V.s + 6, h: 2 * R * V.s * V.ct + 6 }, { pc: [x, y, R], glaze: g, rim: m, op }); }
    const c = P(V, x, y, R * 0.2); X.save(); X.globalAlpha = op; for (const [k, col] of [[1, css(m)], [0.94, css(g)], [0.6, css(g, 0.8)], [0.55, css(g, 1.05)]]) { X.fillStyle = col; X.beginPath(); X.ellipse(c.x, c.y + (1 - k) * 0.2 * V.s, R * k * V.s, R * k * V.s * V.ct, 0, 0, TAU); X.fill(); } X.restore(); };
  const steamer = (x, y, R, op) => { if (op < 0.01 || !G0) return; const a = P(V, x, y, 2.9), r = (R + 0.4) * V.s; pass(T.pSteamer, { x: a.x - r, y: a.y - r * V.ct, w: 2 * r, h: 2 * r * V.ct + 3 * V.s }, { sc: [x, y, 1.05, R], op }); };
  const branch = (x, y, w, op) => { if (op < 0.01) return; const a = P(V, x - w / 2, y + w * 0.3), h = w * 0.5 * V.s; if (G0) { const r = { x: a.x, y: a.y, w: w * V.s, h }; G0.draw(T.pSprite, r, { ...base, uCam: [V.cx, V.cy, V.s, 0], uBox: [r.x, r.y, r.w, r.h], op, tex: T.sprig }); } else { tiles.sprig = tiles.sprig || sprig(); X.save(); X.globalAlpha = op; X.drawImage(tiles.sprig, a.x, a.y, w * V.s, h); X.restore(); } };
  const steam = (r, amt) => { if (G0 && amt > 0.01) pass(T.pSteam, r, { amt }); };

  /* ---------- 画布上的小东西 ---------- */
  const shade = (b = 0.16, a = 0.95) => { X.shadowColor = `rgba(5,10,28,${a})`; X.shadowBlur = b * SS.rem * SS.dpr; };
  const font = (px) => `${px}px KeKai, "Kaiti SC", STKaiti, KaiTi, serif`;
  // 竖着写的分数，分子一律是 1
  const fr = (x, y, n, px, { op = 1, color = '#f6f1e4', num = 1, den = 1, line = 1, sh = true } = {}) => { if (op < 0.01) return; X.save(); X.globalAlpha = op; if (sh) shade(); X.fillStyle = color; X.font = font(px); X.textAlign = 'center'; X.textBaseline = 'middle'; const w = Math.max(px * 0.78, X.measureText(String(n)).width * 1.12) / 2; X.globalAlpha = op * num; X.fillText('1', x, y - px * 0.56); X.globalAlpha = op * den; X.fillText(String(n), x, y + px * 0.62); X.globalAlpha = op * Math.min(1, line * 3); X.fillRect(x - w, y - px * 0.035, 2 * w * line, Math.max(1.4, px * 0.07)); X.restore(); };
  const text = (s, x, y, px, { op = 1, color = '#f6f1e4', align = 'center', sh = true } = {}) => { if (op < 0.01) return 0; X.save(); X.globalAlpha = op; if (sh) shade(); X.fillStyle = color; X.font = font(px); X.textAlign = align; X.textBaseline = 'middle'; X.fillText(s, x, y); const w = X.measureText(s).width; X.restore(); return w; };
  const dash = (a, b, op, color = '#f3c65a') => { if (op < 0.01) return; X.save(); X.globalAlpha = op; shade(0.1, 0.8); X.strokeStyle = color; X.lineWidth = Math.max(1.5, SS.rem * 0.065); X.setLineDash([SS.rem * 0.28, SS.rem * 0.2]); X.beginPath(); X.moveTo(a.x, a.y); X.lineTo(b.x, b.y); X.stroke(); X.restore(); };
  const onGround = (x, y, f) => { const p = P(V, x, y); X.save(); X.translate(p.x, p.y); X.scale(V.s, V.s * V.ct); f(); X.restore(); };
  const box = (x, y, w, h, r) => { X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); };
  // 一张平放在布上的纸：w×h 格，(x,y) 是中心
  const paper = (x, y, w, h, col = '#efe6cf', op = 1, f) => { if (op < 0.01) return; onGround(x, y, () => { X.globalAlpha = op; X.save(); X.shadowColor = 'rgba(4,8,24,.75)'; X.shadowBlur = 0.22 * V.s * SS.dpr; X.shadowOffsetX = -0.10 * V.s * SS.dpr; X.shadowOffsetY = 0.08 * V.s * SS.dpr; X.fillStyle = col; box(-w / 2, -h / 2, w, h, 0.05); X.fill(); X.restore(); if (f) f(w, h); const g = X.createLinearGradient(-w / 2, h / 2, w / 2, -h / 2); g.addColorStop(0, 'rgba(48,50,84,.26)'); g.addColorStop(0.55, 'rgba(80,70,80,.08)'); g.addColorStop(1, 'rgba(255,246,220,.18)'); X.fillStyle = g; box(-w / 2, -h / 2, w, h, 0.05); X.fill(); grainTile('fiber', -w / 2, -h / 2, w, h); }); };
  const grainTile = (k, x, y, w, h) => { if (!tiles[k]) { const c = canvas(512, 256), t = c.getContext('2d'), R = K.rng(3); if (k === 'fiber') for (let i = 0; i < 1100; i++) { t.strokeStyle = `rgba(${R() < 0.55 ? '96,76,50' : '255,252,240'},${0.05 + R() * 0.13})`; t.lineWidth = 0.7 + R(); t.beginPath(); const a = R() * 512, b = R() * 256, d = R() * TAU, l = 5 + R() * 22; t.moveTo(a, b); t.quadraticCurveTo(a + Math.cos(d) * l, b + Math.sin(d) * l, a + Math.cos(d + 0.6) * l * 1.6, b + Math.sin(d + 0.6) * l * 1.6); t.stroke(); }
      else { t.fillStyle = k; t.globalAlpha = 0.82; t.fillRect(0, 0, 512, 256); for (let i = 0; i < 260; i++) { t.globalAlpha = 0.10 + R() * 0.28; t.strokeStyle = R() < 0.42 ? '#f3e7cc' : k; t.lineWidth = 1 + R() * 3.4; const a = -140 + i * 2.6; t.beginPath(); t.moveTo(a + R() * 8, 262); t.quadraticCurveTo(a + 60 + R() * 14, 130, a + 128 + R() * 10, -6); t.stroke(); } } tiles[k] = c; } X.save(); X.beginPath(); X.rect(x, y, w, h); X.clip(); X.translate(x, y); const q = 1 / 96; X.scale(q, q); X.fillStyle = X.createPattern(tiles[k], 'repeat'); X.fillRect(0, 0, w / q, h / q); X.restore(); };
  // 棉线：从布上绕过糕，前面系着一根小木棍
  const threadAt = (x, y, zc, bx, by, { hw = HW, hh = HH, op = 1, over = 1 } = {}) => { const f = P(V, x, y - hw, zc), t = P(V, x, y - hw, 2 * hh), k = P(V, x, y + hw, 2 * hh), d = P(V, bx, by, 0), sk = 2 * V.a * hw * V.s; X.save(); X.globalAlpha = op; X.lineCap = 'round'; X.lineJoin = 'round';
    if (zc < 2 * hh - 0.02) { X.strokeStyle = 'rgba(70,30,20,.55)'; X.lineWidth = Math.max(1.2, 0.035 * V.s); X.beginPath(); X.moveTo(k.x + sk, k.y + 1); X.lineTo(t.x, t.y); X.lineTo(f.x, f.y); X.stroke(); }
    const line = (c, w, o) => { X.strokeStyle = c; X.lineWidth = w; X.beginPath(); if (zc >= 2 * hh - 0.02 && over) { X.moveTo(k.x + sk, k.y + o); X.lineTo(t.x, t.y + o); } else X.moveTo(f.x, f.y + o); X.lineTo(f.x, f.y + o); X.quadraticCurveTo(lerp(f.x, d.x, 0.3), lerp(f.y, d.y, 0.75) + o, d.x, d.y + o); X.stroke(); };
    line('rgba(20,16,30,.4)', Math.max(2, 0.07 * V.s), 2); line('#e9dcc0', Math.max(1.6, 0.052 * V.s), 0); X.setLineDash([0.05 * V.s, 0.06 * V.s]); line('rgba(150,120,80,.7)', Math.max(1, 0.03 * V.s), 0); X.restore(); };
  const stick = (x, y, len, op = 1) => { if (op < 0.01) return; const a = P(V, x - len / 2, y), b = P(V, x + len / 2, y), h = Math.max(9, 0.26 * V.s); X.save(); X.globalAlpha = op; X.shadowColor = 'rgba(4,8,24,.8)'; X.shadowBlur = 0.2 * V.s * SS.dpr; X.shadowOffsetX = -0.1 * V.s * SS.dpr; X.shadowOffsetY = 0.12 * V.s * SS.dpr; const g = X.createLinearGradient(0, a.y - h / 2, 0, a.y + h / 2); g.addColorStop(0, '#d9a765'); g.addColorStop(0.35, '#c08a49'); g.addColorStop(1, '#5f3a1a'); X.fillStyle = g; box(a.x, a.y - h / 2, b.x - a.x, h, h / 2); X.fill(); X.restore(); X.save(); X.globalAlpha = op * 0.3; X.strokeStyle = '#4a2a10'; X.lineWidth = 1; for (let i = 1; i < 4; i++) { X.beginPath(); X.moveTo(a.x + h, a.y - h / 2 + h * i / 4); X.lineTo(b.x - h, a.y - h / 2 + h * i / 4 + (i % 2 ? 1 : -1)); X.stroke(); } X.restore(); };
  // 一条麻绳：一股一股拧起来的
  const rope = (x0, len, y, op = 1, dim = 1) => { if (op < 0.01 || len <= 0) return; const r = 0.32 * V.s, a = P(V, x0, y), n = Math.max(1, Math.round(len / 0.2)), st = len * V.s / n; X.save(); X.globalAlpha = op * 0.5; X.fillStyle = '#050a1c'; box(a.x - 0.14 * V.s, a.y - r * 0.5, len * V.s, r * 2, r); X.fill(); X.globalAlpha = op; X.save(); box(a.x, a.y - r, len * V.s, 2 * r, r * 0.78); X.clip(); X.fillStyle = dim < 1 ? '#561f18' : '#7c2a20'; X.fillRect(a.x, a.y - r, len * V.s, 2 * r); for (let i = -1; i <= n; i++) { X.save(); X.translate(a.x + (i + 0.5) * st, a.y); X.rotate(-0.72); const g = X.createLinearGradient(-st * 0.45, 0, st * 0.5, 0); g.addColorStop(0, dim < 1 ? '#451712' : '#5e1c16'); g.addColorStop(0.45, dim < 1 ? '#96473a' : '#d0604a'); g.addColorStop(1, dim < 1 ? '#5e2019' : '#84291f'); X.fillStyle = g; X.beginPath(); X.ellipse(0, 0, st * 0.46, r * 1.7, 0, 0, TAU); X.fill(); X.restore(); } const g = X.createLinearGradient(0, a.y - r, 0, a.y + r); g.addColorStop(0, 'rgba(255,230,200,.30)'); g.addColorStop(0.4, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,8,30,.62)'); X.fillStyle = g; X.fillRect(a.x, a.y - r, len * V.s, 2 * r); X.restore(); X.restore(); };
  // 切开以后块与块之间挪开的缝。不管切几份，缝加起来都一样宽，几条糕的右头才对得齐
  const gapAt = (i, v, len) => (i ? len * 0.05 * Math.min(1, i / (v - 1)) : 0);
  // 一条糕按 v 份切开以后的每一块；f 是第一块（你的那块）挪到哪儿去了
  const pieces = (b) => { const seg = b.segs || Cake.slide(b.v, b.len), n = seg.length, off = (i) => gapAt(i, b.v, b.len) * b.gap; return seg.map((s, i) => ({ x0: b.x + s[0] + off(i) + (i ? 0 : b.fx), len: s[1] - s[0], y: b.y + (i ? 0 : b.fy), z0: i ? 0 : b.fz, hw: b.hw, hh: b.hh, u: s[0] + b.u, op: b.op, dim: i ? b.dim : 1, occ: i < n - 1 && (i || Math.abs(b.fy) + Math.abs(b.fx) < 0.4) ? 1 - clamp((off(i + 1) - off(i)) / 0.7) : 0, sid: b.u })); };

  /* ========== 状态 ========== */
  const bar = (o) => ({ x: 0, y: 0, len: L, v: 1, gap: 0, op: 1, fx: 0, fy: 0, fz: 0, hw: HW, hh: HH, dim: 1, u: 0, ...o });
  const setup = () => ({ page: 0, cam: { x0: -0.6, x1: 12.8, y0: -5.6, y1: 6.2, th: 0.62, a: 0.28 }, tab: { split: 0.42, y: 0.75, st: 0, sx: 9.6, sy: 8.6, steam: 0 }, A: bar({ y: 2.1, x: 0.55 }), B: bar({ y: -1.75 }), o: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0, p8: 0, p9: 0 },
    seat: [{ k: 0 }, { k: 0 }], pull: { a: 0, b: 0 }, cut: { a: false, b: false }, slot: { a: false, b: false }, held: null, n: 3, vis: [3], pl: Array.from({ length: 12 }, () => ({ op: 0, x: 6, y: 5 })), one: false, wr: { line: 0, den: 0, num: 0, count: 0 }, hand: [2, 5.3, 9.9], q: { rest: 1, hund: 0 }, loose: {}, quiz: { i: 0, a: 0, fold: 0 } });
  // 换页：旧东西先淡出，镜头走过去，新东西再出来
  const stage = (W, from, key, cfg, S = K.S) => { const quick = from < 0, sec = quick ? 0.01 : 1.1; W.page = key; W.camOf = cfg.cam; const cam = cfg.cam(S.portrait); quick ? (K.stop(W.cam), Object.assign(W.cam, cam)) : K.to(W.cam, cam, sec); if (cfg.tab && cfg.tab.st && W.tab.st < 0.02) { W.tab.sx = cfg.tab.sx; W.tab.sy = cfg.tab.sy; } K.to(W.tab, { split: 0, st: 0, steam: 0, ...cfg.tab }, sec);
    for (const k in W.o) if (k !== key) K.to(W.o, { [k]: 0 }, quick ? 0.01 : 0.28); quick ? (K.stop(W.o), W.o[key] = 1) : K.later(0.5, () => K.to(W.o, { [key]: 1 }, 0.55));
    for (const k of ['A', 'B']) { const t = { ...bar({}), ...cfg[k] }, b = W[k]; if (b.op < 0.02 || quick) { K.stop(b); Object.assign(b, t, { op: b.op }); K.to(b, { op: t.op }, quick ? 0.01 : 0.7); } else if (t.op === 0) K.to(b, { op: 0 }, 0.3); else { const v = t.v; delete t.v; if (b.v !== v) { b.v = v; if (v === 1) b.gap = 0; } K.to(b, t, sec); } } };
  const tight = () => !K.S.portrait && K.S.h < 480, rowsD = () => (K.S.portrait ? 1.5 : 1.16), rowY = (i) => 5.4 - i * rowsD(), HOLE = [5, 8], WALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const looseHome = { 5: () => ({ x: 7.2, y: rowY(4.4) }), 8: () => ({ x: 8.7, y: rowY(6.6) }) };
  const seats = (n, i) => { if (n <= 6) return { x: (i + 0.5) * L / n, y: 5.5 }; const f = Math.ceil(n / 2); return i < f ? { x: (i + 0.5) * L / f, y: 5.4 } : { x: (i - f + 0.5) * L / f + (n % 2 ? 0 : 0) , y: 7.45 }; };
  const update = (W, dt) => { const st = W.page === 'p1' ? smooth(0.6, 0, W.A.y - W.B.y - 1.66) : W.page === 'p3' && W.slot.a && W.slot.b && W.held == null ? 1 : W.page === 'p6' && Cake.even(W.hand, L, 0.002) && W.held == null ? 1 : 0; W.straight += (st - W.straight) * (1 - Math.exp(-dt * 6)); if (W.page === 'p4') W.pl.forEach((p, i) => { const on = i < W.n, t = seats(W.n, i), k = 1 - Math.exp(-dt * 7); if (on && p.op < 0.02) { p.x = t.x + 0.4; p.y = t.y + 0.8; } p.op += ((on ? 1 : 0) - p.op) * k; if (on) { p.x += (t.x - p.x) * k; p.y += (t.y - p.y) * k; } }); };

  /* ========== 每一帧 ========== */
  const draw = (W, S, G, clock) => {
    V = view(W, S); V.a *= 1 - W.straight; X = S.ctx; G0 = T ? G : null; SS = S; base = G0 ? { tn: T.tn, uCam: [V.cx, V.cy, V.s, V.a], uC2: [V.x, V.y, V.ct, V.st], uLit: [edge(), 0, S.w, S.h] } : null;
    const o = W.o, R = S.rem, big = clamp(V.s * 0.62, 17, R * 1.75), mid = clamp(V.s * 0.44, 14, R * 1.15);
    cloth(W.tab.split, W.tab.y); if (W.tab.st > 0.01 && G0) { shadow(W.tab.sx - 3.1, 6.2, W.tab.sy, 3.1, 0, 2.1, W.tab.st, true); steamer(W.tab.sx, W.tab.sy, 3.1, W.tab.st); }
    if (S.panel || S.portrait) { const g = X.createLinearGradient(0, 0, 0, 5.2 * R); g.addColorStop(0, 'rgba(8,14,34,.62)'); g.addColorStop(1, 'rgba(8,14,34,0)'); X.fillStyle = g; X.fillRect(0, 0, S.w, 5.2 * R); }
    branch(9.1, 0.0, 5.2, o.p3); branch(9.4, -3.2, 5.0, o.p6 * smooth(6.9, 6.0, Math.max(...Cake.parts(W.hand)))); branch(9.2, rowY(9), 5.2, o.p7 * (1 - W.q.rest)); if (W.bough) branch(...W.bough); if (W.quiz.i !== 1) branch(9.6, -3.6, 4.8, o.p8);
    const plates = [], list = [];
    if (o.p1 > 0.01) { for (let i = 0; i < 3; i++) plates.push([(i + 0.5) * L / 3, 5.05, 1.12, i + 1, o.p1]); for (let i = 0; i < 4; i++) plates.push([(i + 0.5) * L / 4, -4.25, 1.12, i + 4, o.p1]); [[6, 5.05], [4.5, -4.25]].forEach((p, t) => plates.push([p[0], p[1], 1.12, 0, o.p1 * W.seat[t].k])); }
    if (o.p4 > 0.01) W.pl.forEach((p, i) => plates.push([p.x, p.y, 0.93, i, p.op * o.p4]));
    if (o.p5 > 0.01) for (let i = 0; i < 4; i++) plates.push([(i + 0.5) * 3, 0.55, 1.36, i, o.p5]);
    if (o.p8 > 0.01 && W.quiz.i === 1) { const k = o.p8 * (1 - W.quiz.a); plates.push([3.4, 0.4, 1.9, 0, k], [9, 0.4, 1.9, 1, k]); }
    if (o.p9 > 0.01) plates.push([2.3, 5.7, 1.75, 0, o.p9]);
    if (W.more) plates.push(...W.more);
    plates.sort((a, b) => b[1] - a[1]); plates.forEach((p) => shadow(p[0] - p[2], 2 * p[2], p[1], p[2] * 0.93, 0.02, 0.24, p[4], true)); plates.forEach((p) => plate(...p));
    for (const b of [W.A, W.B]) if (b.op > 0.01) { let q = pieces(b); if (b === W.A && W.page === 'p4') q[0].dim = 1; list.push(...q); }
    if (o.p6 > 0.01) { const seg = Cake.parts(W.hand); let x = 0; seg.forEach((w, i) => { list.push({ x0: x + i * 0.05, len: w, y: 3.7, u: x, op: o.p6, occ: i < 3 ? 1 : 0 }); list.push({ x0: 0, len: w, y: 0.35 - i * 1.55, u: x, hw: 0.46, hh: 0.34, op: o.p6, sid: 1 }); x += w; }); }
    if (o.p7 > 0.01) { for (const [i, n] of WALL.entries()) { const w = Cake.share(n); if (!HOLE.includes(n)) list.push({ x0: 0, len: w, y: rowY(i), u: n * 1.7, hw: 0.34, hh: 0.27, op: o.p7, sid: n }); if (W.q.rest > 0.01) for (let j = HOLE.includes(n) ? 0 : 1; j < n; j++) list.push({ x0: j * w + (j ? 0.06 : 0) + (1 - W.q.rest) * 2, len: w - (j ? 0.06 : 0), y: rowY(i), u: n * 1.7 + j * w, hw: 0.34, hh: 0.27, op: o.p7 * W.q.rest, dim: 0.72, occ: 0.8, sid: n }); }
      for (const n of HOLE) { const l = W.loose[n]; if (l) list.push({ x0: l.x, len: Cake.share(n), y: l.y, z0: l.z, u: n * 1.7, hw: 0.34, hh: 0.27, op: o.p7 * (1 - W.q.rest), sid: n, top: l.z > 0.05 }); } if (W.q.hund > 0.01) list.push({ x0: 0, len: Cake.share(100), y: rowY(10), u: 3, hw: 0.34, hh: 0.27, op: o.p7 * W.q.hund }); }
    if (o.p9 > 0.01) list.push({ x0: 1.0, len: 2.6, y: 5.7, z0: 0.12, op: o.p9, u: 4, hw: 0.75, hh: 0.55 });
    list.sort((a, b) => (a.top ? 1 : 0) - (b.top ? 1 : 0) || b.y - a.y || a.x0 - b.x0); for (const q of list) shadow(q.x0, q.len, q.y, q.hw || HW, q.z0 || 0, (q.z0 || 0) + 2 * (q.hh || HH), q.op === undefined ? 1 : q.op); for (const q of list) cake(q);
    if (W.tab.steam > 0.01) { const x = edge(), w = S.w - x, h = S.portrait ? S.safe.h + 5 * R : S.h * 0.86; steam({ x, y: -0.06 * h, w: w * 1.04, h }, W.tab.steam * (S.portrait ? 0.24 : 0.34)); }
    /* ---- 每一页自己的字和小东西 ---- */
    if (o.p1 > 0.01) { const f = o.p1, c = smooth(0.5, 0.05, W.A.y - (W.B.y + 1.66)); K.tag('t3', '3 人桌', ...xy(P(V, S.portrait ? 1.1 : 0.5, 3.45)), { op: f * (1 - c) }); K.tag('t4', '4 人桌', ...xy(P(V, S.portrait ? 1.1 : 0.5, -2.95)), { op: 0 }); lab(W, S, f, c); }
    if (o.p2 > 0.01) { [[3, 1.05], [4, -5.45]].forEach(([n, y]) => { const p = P(V, 6, y), s = mid, a = `${n} 个人平均分，每人`; X.font = font(s); const w = X.measureText(a).width; text(a, p.x - w / 2 - s * 0.8, p.y, s, { op: o.p2, align: 'left' }); fr(p.x + w / 2 + s * 0.35, p.y, n, s * 1.3, { op: o.p2, color: '#f3c65a' }); }); }
    if (o.p3 > 0.01) p3(W, S, big, mid);
    if (o.p4 > 0.01) p4(W, S, big, mid);
    if (o.p5 > 0.01) p5(W, S, big, mid);
    if (o.p6 > 0.01) p6(W, S, big, mid);
    if (o.p7 > 0.01) p7(W, S, big, mid);
    if (o.p8 > 0.01) p8(W, S, big, mid);
    if (o.p9 > 0.01) [[2, 1.6], [4, -0.35], [8, -2.3]].forEach(([n, y], i) => { strip(y, n, o.p9, ['#cf5a3c', '#d9a02e', '#4f8f86'][i]); const p = P(V, Cake.share(n) / 2, y); fr(p.x, p.y, n, clamp(V.s * 0.46, 12, R * 1.1), { op: o.p9, color: '#fffaf0', sh: false }); });
  };
  const xy = (p) => [p.x, p.y];
  const lab = (W, S, f, c) => { const b = P(V, W.B.x, -3.0), y = P(V, 0, -2.9).y; K.tag('t4', '4 人桌', P(V, S.portrait ? 1.1 : 0.5, 0).x, P(V, 0, S.portrait ? -6.0 : -5.75).y, { op: f }); K.tag('t3', '3 人桌', P(V, S.portrait ? 1.1 : 0.5, 0).x, P(V, 0, S.portrait ? 6.9 : 6.65).y, { op: f });
    if (c > 0.01) { for (const x of [W.B.x, W.B.x + L]) dash(P(V, x, W.A.y + HW + 0.2, 2 * HH), P(V, x, W.B.y - HW - 0.25), c * f); }  const t = W.seat[0].k > W.seat[1].k ? 0 : 1; if (W.seat[t].k > 0.5) { const p = P(V, t ? 4.5 : 6, t ? -4.25 : 5.05, 0.05); K.tag('me', '你', p.x, p.y, { op: f * W.seat[t].k }); } };
  const dowY = (W, k) => { const b = W[k === 'a' ? 'A' : 'B']; return b.y - HW - 0.62 - W.pull[k] * 0.95; };
  const p3 = (W, S, big) => { const f = W.o.p3; for (const k of ['a', 'b']) { const b = W[k.toUpperCase()], n = k === 'a' ? 3 : 4; if (W.cut[k]) { if (W['dw' + k] > 0.01) stick(6, dowY(W, k), 8.4, f * W['dw' + k]); continue; } const zc = lerp(2 * HH, 0, clamp(W.pull[k] * 1.08 - 0.05)), y = dowY(W, k); for (const x of Cake.cuts(n)) threadAt(x, b.y, zc, x, y, { op: f }); stick(6, y, 8.4, f); }
    for (const [k, n] of [['a', 3], ['b', 4]]) { const b = W[k.toUpperCase()]; if (!W.cut[k]) continue; const p = P(V, b.x + b.fx + Cake.share(n), b.y + b.fy, HH); fr(p.x + big * (W.slot[k] ? 0.75 : 0), W.slot[k] ? p.y : P(V, 0, b.y + b.fy, HH).y, n, big, { op: f * (W.slot[k] ? 1 : 0), color: '#f3c65a' }); }
    W.both += ((W.slot.a && W.slot.b && !W.held ? 1 : 0) - W.both) * 0.08; if (W.both > 0.02) dash(P(V, 3, 1.35 + HW + 0.1, 2 * HH), P(V, 3, -1.15 - HW - 0.35), f * W.both); };
  // 记长短的纸条：每次你那块变成多长，就在纸上留一道印子
  const p4 = (W, S, big, mid) => { const f = W.o.p4, y = -3.15, sh = L / W.A.v; paper(L / 2, y, L, 1.8, '#e9dfc6', f, () => { X.strokeStyle = 'rgba(40,56,100,.55)'; X.lineWidth = 0.03; X.beginPath(); X.moveTo(-L / 2 + 0.05, -0.9); X.lineTo(-L / 2 + 0.05, 0.9); X.stroke(); });
    const px = clamp(V.s * 0.36, 12.5, S.rem * 0.95), ns = [W.n, ...W.vis.filter((n) => n !== W.n).sort((a, b) => (b === 8) - (a === 8) || a - b)], used = []; for (const n of ns) { const x = P(V, Cake.share(n), y).x, now = n === W.n; dash(P(V, Cake.share(n), y + 0.9), P(V, Cake.share(n), y + 0.5), f * (now ? 1 : 0.7), '#7a3b22'); if (used.some((u) => Math.abs(u - x) < px * 1.3)) continue; used.push(x); fr(x, P(V, 0, y - 0.2).y, n, px, { op: f * (now ? 1 : 0.72), color: now ? '#a8371c' : '#44506e', sh: false }); }
    const e = P(V, sh, W.A.y + W.A.fy, HH); fr(e.x + V.a * 1.6 * V.s + big * 0.68, e.y, W.n, big, { op: f, color: '#f3c65a' }); dash(P(V, sh, W.A.y + W.A.fy - HW, 0), P(V, sh, y + 0.93), f * 0.9);
    const me = P(V, W.pl[0].x, W.pl[0].y, 0.05); K.tag('me4', '你', me.x, me.y, { op: f * W.pl[0].op }); };
  const p5 = (W, S, big) => { const f = W.o.p5, w = W.wr; paper(6, -3.55, 4.3, 4.3, '#f0e8d4', f, () => { X.strokeStyle = 'rgba(150,60,40,.35)'; X.lineWidth = 0.03; box(-1.95, -1.95, 3.9, 3.9, 0.04); X.stroke(); }); const c = P(V, 6, -3.55), px = V.s * 1.55; fr(c.x, c.y, 4, px, { op: f, color: '#2a2430', num: w.num, den: w.den, line: w.line, sh: false });
    for (let i = 0; i < 4; i++) { const k = clamp(w.count - i), p = P(V, (i + 0.5) * 3, 0.55, 0.05); if (k > 0.01 && !(i === 0 && w.num > 0.01)) text(String(i + 1), p.x, p.y, V.s * 0.9, { op: f * k * (i === 0 ? 1 - w.num : 1), color: '#fffaf0' }); }
    K.tag('n1', '拿了 1 份', P(V, 8.45, 0).x, P(V, 0, -2.6).y, { ax: 0, op: f * w.num }); K.tag('n2', '平均分', P(V, 3.55, 0).x, c.y, { ax: 1, op: f * smooth(0.6, 1, w.line) }); K.tag('n3', '分成 4 份', P(V, 8.45, 0).x, P(V, 0, -4.6).y, { ax: 0, op: f * w.den }); };
  const p6 = (W, S, big, mid) => { const f = W.o.p6, seg = Cake.parts(W.hand), ok = Cake.even(W.hand, L, 0.002), lo = Math.min(...seg), hi = Math.max(...seg); W.hand.forEach((x, i) => { threadAt(x + 0.05 * i + 0.025, 3.7, 0, x + 0.05 * i, 1.98, { op: f }); stick(x + 0.05 * i, 1.98, 0.75, f); });
    seg.forEach((w, i) => { const p = P(V, w, 0.35 - i * 1.55, 0.34); if (ok) fr(p.x + mid * 1.0, p.y, 4, mid, { op: f, color: '#f3c65a' }); else if (Math.abs(w - lo) < 1e-6 || Math.abs(w - hi) < 1e-6) K.tag('r' + i, Math.abs(w - lo) < 1e-6 ? '最短' : '最长', p.x + S.rem * 0.6, p.y, { ax: 0, op: f }); }); if (ok) dash(P(V, 3, 0.9, 0.68), P(V, 3, -4.9), f * 0.9); };
  const p7 = (W, S, big, mid) => { const f = W.o.p7, k = 1 - W.q.rest, px = clamp(V.s * 0.34, 12.5, S.rem * 0.9); for (const [i, n] of WALL.entries()) { const y = P(V, 0, rowY(i), 0.27).y, l = W.loose[n], lx = P(V, tight() && i % 2 ? -1.75 : -0.8, 0).x; if (!HOLE.includes(n) || (l && l.in)) { if (n === 1) text('1 条', lx, y, px * 1.1, { op: f }); else fr(lx, y, n, px, { op: f }); } else { text('？', lx, y, px * 1.5, { op: f * k, color: '#f3c65a' }); const a = P(V, 0, rowY(i) + 0.34), b = P(V, 3.4, rowY(i) - 0.34), t = a.y - 0.1 * V.s, u = t + b.y - a.y; X.save(); X.globalAlpha = f * k * 0.8; X.strokeStyle = '#f3c65a'; X.lineWidth = Math.max(1.4, 0.03 * V.s); X.setLineDash([0.14 * V.s, 0.1 * V.s]); X.beginPath(); X.moveTo(b.x, t); X.lineTo(a.x, t); X.lineTo(a.x, u); X.lineTo(b.x, u); X.stroke(); X.restore(); } }
    for (const n of HOLE) { const l = W.loose[n]; if (l && !l.in) { const p = P(V, l.x + Cake.share(n), l.y, 0.27 + l.z); fr(p.x + px * 1.1, p.y, n, px * 1.15, { op: f * k, color: '#f3c65a' }); } }
    if (W.q.hund > 0.01) { const p = P(V, 0.12, rowY(10), 0.27); fr(P(V, -0.8, 0).x, p.y, 100, px * 0.95, { op: f * W.q.hund, color: '#f3c65a' }); K.tag('hu', '还在这儿', p.x + S.rem * 0.7, p.y, { ax: 0, op: f * W.q.hund }); } };
  const strip = (y, n, op, col, h = 1.35) => { const w = Cake.share(n); paper(L / 2, y, L, h, '#ece2c9', op, () => { grainTile(col, -L / 2, -h / 2, w, h); for (let i = 1; i < n; i++) { const x = -L / 2 + i * w; X.fillStyle = 'rgba(30,36,70,.40)'; X.fillRect(x - 0.02, -h / 2, 0.035, h); X.fillStyle = 'rgba(255,255,250,.5)'; X.fillRect(x + 0.015, -h / 2, 0.04, h); } }); };
  const p8 = (W, S, big, mid) => { const f = W.o.p8, q = W.quiz, a = q.a; if (q.i === 0) { rope(0, L, 0.4 + a * 2.0, f * (1 - a)); if (a > 0.01) for (const [n, y] of [[6, 2.2], [9, -1.6]]) { const w = Cake.share(n), g = 0.12; for (let i = n - 1; i >= 0; i--) rope(i * w + g / 2 * (i ? 1 : 0), w - g, y - (i ? 0 : 1.35 * a), f * a, i ? 0.6 : 1); const p = P(V, w, y - 1.35); fr(p.x + mid, p.y, n, mid * 1.1, { op: f * a, color: '#f3c65a' }); } }
    if (q.i === 1) { [[3.4, '小明'], [9, '小红']].forEach(([x, t], i) => K.tag('w' + i, t, P(V, x, 0).x, P(V, 0, -2.1).y, { op: f * (1 - a) })); if (a > 0.01) for (const [b, n, t] of [[W.A, 2, '小明吃的'], [W.B, 3, '小红吃的']]) { const p = P(V, b.fx + b.len / n, b.y + b.fy, HH); p.x += V.a * 1.6 * V.s; fr(p.x + mid * 0.8, p.y, n, mid * 1.15, { op: f * a, color: '#f3c65a' }); K.tag('e' + n, t, p.x + mid * 1.8, p.y, { ax: 0, op: f * a }); } }
    if (q.i === 2) { const n = q.fold, k = 1 - a; if (a > 0.5) strip(0, 4, f * smooth(0.5, 1, a), '#cf5a3c', 2.2); if (a > 0.5) { const p = P(V, 1.5, 0); fr(p.x, p.y, 4, clamp(V.s * 0.46, 12, S.rem * 1.1), { op: f * smooth(0.6, 1, a), color: '#fffaf0', sh: false }); } if (k > 0.5) folded(n, f * smooth(0.5, 1, k)); } };
  // 对折的纸条：t 从 0 到 2，右半边翻过来盖住左半边
  const folded = (t, op) => { const i = Math.min(1, Math.floor(t)), p = clamp(t - i), len = L / 2 ** i, half = len / 2, c = Math.cos(Math.PI * K.ease.io(p)); X.save(); X.globalAlpha = op * 0.35; const g0 = P(V, 0, 1.1), g1 = P(V, L, -1.1); X.setLineDash([0.16 * V.s, 0.12 * V.s]); X.strokeStyle = '#d6def0'; X.lineWidth = Math.max(1.2, 0.03 * V.s); X.strokeRect(g0.x, g0.y, g1.x - g0.x, g1.y - g0.y); X.restore(); for (let j = i; j >= 0; j--) paper(half / 2 + j * 0.03, -j * 0.03, half, 2.2, '#e6dabd', op); if (p >= 0.999) { paper(half / 2, 0.04, half, 2.2, '#ece2c9', op); return; } const w = Math.max(0.02, half * Math.abs(c)); paper(c > 0 ? half + w / 2 : half - w / 2, c > 0 ? 0 : 0.03, w, 2.2, c > 0 ? '#ece2c9' : '#ddd0b0', op); };

  /* ========== 能拖的东西 ========== */
  const home = { a: 4.0, b: -3.9 }, SLOT = { a: 1.35, b: -1.15 };
  const finishCut = (W, k) => { if (W.cut[k]) return; W.cut[k] = true; W.pull[k] = 1; const b = W[k === 'a' ? 'A' : 'B']; b.v = k === 'a' ? 3 : 4; b.gap = 0; K.to(b, { gap: 1 }, 0.7, null, K.ease.out); W['dw' + k] = 1; K.to(W, { ['dw' + k]: 0 }, 0.6); K.tone(190, 0.2, { type: 'triangle', gain: 0.16, to: 120 }); K.tone(620, 0.08, { gain: 0.05, to: 400 }); };
  const toSlot = (W, k, yes) => { const b = W[k === 'a' ? 'A' : 'B']; W.slot[k] = yes; K.to(b, yes ? { fx: 0, fy: SLOT[k] - home[k], fz: 0 } : { fx: 0, fy: 0, fz: 0 }, 0.35, yes ? () => K.tone(210, 0.12, { type: 'triangle', gain: 0.12, to: 160 }) : null, K.ease.out); };
  const dropLoose = (W, n) => { const l = W.loose[n]; let best = null; for (const h of HOLE) { const i = WALL.indexOf(h), d = Math.abs(l.y - rowY(i)); if (!best || d < best.d) best = { h, i, d }; } const near = best.d < rowsD() * 0.62 && l.x < 5; W.miss = null;
    if (near && best.h === n) { l.in = true; K.to(l, { x: 0, y: rowY(best.i), z: 0 }, 0.35, () => K.tone(230, 0.14, { type: 'triangle', gain: 0.14, to: 170 }), K.ease.out); return; }
    if (near || l.x < 4) W.miss = near ? { n, h: best.h } : null; const g = looseHome[n](); K.to(l, { ...g, z: 0 }, 0.5); };
  const handles = () => {
    K.handle({ label: '拖动上面那条糕', on: (W) => W.page === 'p1' && W.o.p1 > 0.6, r: () => clamp(V.s * 1.0, 26, 90), at: (W) => P(V, W.A.x + L / 2, W.A.y, HH), move: (x, y, W) => { K.stop(W.A); setA(W, unP(V, x, y, HH).y); }, key: (dx, dy, W) => { K.stop(W.A); setA(W, W.A.y - dy * 0.6); } });
    for (const k of ['a', 'b']) {
      K.handle({ label: `往下拉${k === 'a' ? '上面' : '下面'}的木棍`, on: (W) => W.page === 'p3' && !W.cut[k] && W.o.p3 > 0.6, r: () => clamp(V.s * 0.8, 26, 80), at: (W) => P(V, 6, dowY(W, k)), move: (x, y, W) => { const b = W[k === 'a' ? 'A' : 'B']; W.pull[k] = clamp((b.y - HW - 0.62 - unP(V, x, y).y) / 0.95); if (W.pull[k] > 0.985) finishCut(W, k); }, end: (W) => { if (W.cut[k]) return; if (W.pull[k] > 0.55) K.to(W.pull, { [k]: 1 }, 0.25, () => finishCut(W, k)); else K.to(W.pull, { [k]: 0 }, 0.3); }, key: (dx, dy, W) => { W.pull[k] = clamp(W.pull[k] + dy * 0.25); if (W.pull[k] >= 1) finishCut(W, k); } });
      const n = k === 'a' ? 3 : 4; K.handle({ label: `拖动 ${n} 份里的一份`, on: (W) => W.page === 'p3' && W.cut.a && W.cut.b, r: () => clamp(V.s * 0.95, 26, 90), at: (W) => { const b = W[k === 'a' ? 'A' : 'B']; return P(V, b.fx + Cake.share(n) / 2, b.y + b.fy, 2 * HH); }, start: (W) => { const b = W[k === 'a' ? 'A' : 'B']; K.stop(b); b.gap = 1; W.held = k; W.slot[k] = false; b.fz = 0.3; }, move: (x, y, W) => { const b = W[k === 'a' ? 'A' : 'B'], p = unP(V, x, y, 2 * HH); b.fx = clamp(p.x - Cake.share(n) / 2, -0.4, L - Cake.share(n)); b.fy = clamp(p.y, -4.6, 4.6) - b.y; }, end: (W) => { const b = W[k === 'a' ? 'A' : 'B']; W.held = null; toSlot(W, k, k === 'a' ? b.fy < -0.8 : b.fy > 0.8); }, key: (dx, dy, W) => toSlot(W, k, k === 'a' ? dy > 0 : dy < 0) });
    }
    for (let i = 0; i < 3; i++) K.handle({ label: `第 ${i + 1} 根线`, on: (W) => W.page === 'p6' && W.o.p6 > 0.6, r: () => clamp(V.s * 0.62, 24, 60), at: (W) => P(V, W.hand[i] + 0.05 * i, 1.98), start: (W) => { W.held = i; }, end: (W) => { W.held = null; }, move: (x, y, W) => setCut(W, i, unP(V, x, y).x - 0.05 * i), key: (dx, dy, W) => setCut(W, i, W.hand[i] + dx * 0.2, true) });
    for (const n of HOLE) K.handle({ label: `拖动 ${Cake.read(n)}`, on: (W) => W.page === 'p7' && W.q.rest < 0.05 && W.loose[n] && !W.loose[n].in, r: () => clamp(V.s * 0.62, 24, 64), at: (W) => { const l = W.loose[n]; return P(V, l.x + Cake.share(n) / 2, l.y, 0.27); }, start: (W) => { K.stop(W.loose[n]); W.loose[n].z = 0.25; W.miss = null; }, move: (x, y, W) => { const p = unP(V, x, y, 0.27), l = W.loose[n]; l.x = clamp(p.x - Cake.share(n) / 2, -0.3, L - Cake.share(n)); l.y = clamp(p.y, rowY(10), rowY(0)); }, end: (W) => dropLoose(W, n), key: (dx, dy, W) => { const l = W.loose[n]; K.stop(l); if (dy) l.y = clamp(l.y - dy * rowsD() / 2, rowY(10), rowY(0)); if (dx > 0) l.x = Math.min(9, l.x + 1); if (dx < 0) { l.x -= 1.5; if (l.x < 4.8) dropLoose(W, n); } } });
  };
  const setA = (W, y) => { const lo = W.B.y + 1.66; W.A.y = clamp(y, lo, 2.6); if (W.A.y < lo + 0.12) W.A.y = lo; W.A.x = lerp(W.B.x, 0.55, smooth(lo + 0.1, lo + 1.7, W.A.y)); };
  const setCut = (W, i, x, key) => { const h = W.hand, was = h[i], lo = i ? h[i - 1] + 1 : 0.6, hi = i < 2 ? h[i + 1] - 1 : L - 0.6; h[i] = clamp(Cake.snap(clamp(x, lo, hi), i + 1, 4, L, key ? 0.009 : 0.022), lo, hi); if (h[i] !== was && h[i] === (i + 1) * 3) K.tone(480, 0.06, { gain: 0.08, to: 560 }); };

  /* ========== 九页 ========== */
  const G = [[`4 比 3 大，所以 ${F(4)} 大`, 1], [`${F(3)} 大`, 0], ['一样大，都是一份', 2], ['说不准，要看糕有多长', 3]];
  const scenes = [
    { h: '想多吃一点，坐哪桌？', p: '两桌各有一条桂花糕，都要平均分。<span class="nb">人数里已经算上你了。</span>', min: 2, say: '先别讲分数。请学生把上面那条糕拖下来，和下面那条挨着比：两头都对齐，一样长。再让每人选一桌，说说理由，不评对错。如果有人说“四人桌人多热闹”，也收下，再问一句：只想多吃一口呢？',
      ui: (ui, W) => { ui.p('先把上面那条拖下来，比一比长短。', 'sub'); ui.guess('seat', ['坐 3 人桌', '坐 4 人桌'], (i) => sit(W, i)); }, enter: (W, from) => { W.seat[0].k = W.seat[1].k = 0; stage(W, from, 'p1', { cam: (p) => ({ x0: p ? -0.3 : -0.7, x1: p ? 12.7 : 13, y0: p ? -6.4 : -6.1, y1: p ? 7 : 6.8, th: p ? 0.5 : 0.6, a: 0.26 }), tab: { split: 0.24, y: -2.86 + 2.9 }, A: { y: 2.1, x: 0.55 }, B: { y: -1.75 } }); const m = K.mem('seat'); if (m != null) sit(W, m); } },
    { h: `${F(3)} 和 ${F(4)}，哪个大？`, p: '两条糕一样长。先别动手，凭感觉猜一个。', min: 1.5, say: `三分之一、四分之一先当作“3 个人平均分，每人一份”的记号来读，写法后面专门讲。只收集想法，不公布答案。可以请选“4 比 3 大”的同学说说他的道理：这个想法很自然，因为数数时 4 确实比 3 大。选“要看糕有多长”的同学想得很细，提醒他：这里两条一样长。`,
      ui: (ui) => ui.guess('big', G.map((g) => node(g[0]))), enter: (W, from) => stage(W, from, 'p2', { cam: (p) => ({ x0: p ? -0.3 : -0.2, x1: p ? 13.1 : 13.3, y0: p ? -6.4 : -6.6, y1: p ? 9.4 : 8.2, th: p ? 0.84 : 0.94, a: 0.5 }), tab: { st: 1, sx: K.S.portrait ? 9.4 : 6.4, sy: 10.6, steam: 1 }, A: { y: 3.9 }, B: { y: -2.6 } }) },
    { h: '切开，比一比', min: 2.5, say: `两根木棍各拉一次。切好以后，请学生先看：是不是每一块都一样长？再把最左边的一块各拖到中间，左边对齐。问：谁长？长出来的是哪一小段？为什么？等学生说出“3 个人分，每人分到的多”。画面里糕一样长、左边对齐，这两件事要请学生自己说出来。`,
      ui: (ui, W) => { const m = K.mem('big'); if (m != null) ui.p(`你猜的是：${['4 比 3 大，所以 ' + F(4) + ' 大', F(3) + ' 大', '一样大，都是一份', '说不准，要看糕有多长'][m]}。`, 'sub'); ui.tasks([{ text: '往下拉两根木棍，用棉线把糕切开', after: '一条切成 3 份，一条切成 4 份', test: () => W.cut.a && W.cut.b }, { text: '把两条糕最左边的一块，拖到中间比', after: '左边对齐，三人分的那块更长', test: () => W.slot.a && W.slot.b && W.held == null }]); ui.live(() => (W.slot.a && W.slot.b && W.held == null ? `同样长的糕，<b>${F(3)} 比 ${F(4)} 大</b>。` : '')); },
      enter: (W, from) => { W.pull.a = W.pull.b = 0; W.cut.a = W.cut.b = W.slot.a = W.slot.b = false; W.both = 0; W.held = null; stage(W, from, 'p3', { cam: (p) => ({ x0: p ? -0.4 : -0.5, x1: p ? 13.1 : 13.2, y0: -6.3, y1: 5.1, th: p ? 0.5 : 0.56, a: 0.22 }), A: { y: home.a }, B: { y: home.b } }); } },
    { h: '又来了一位客人', min: 2.5, say: '让一位学生来拖。每来一个人，停一下，请大家看前面那块糕和纸条上的印子。问：糕变少了吗？没有，还是这一条。那你的这块为什么短了？拖到 8，再问：想让自己这块变长，应该请人来，还是请人走？',
      ui: (ui, W) => { ui.live(() => `还是那条糕，${W.n} 人平均分，<span class="nb">你拿到 <b>${F(W.n)}</b>。</span>`); ui.slider({ label: '一起分的人数', min: 2, max: 12, step: 1, get: () => W.n, fmt: (v) => v + ' 人', on: (v) => setN(W, v) }); ui.tasks([{ text: node(`让你的这块变成 ${F(8)}`), after: '8 个人分，你的这块短了许多', test: () => W.n === 8, hold: 0.5, done: () => { W.t8 = true; } }, { text: '再让它变到最长', after: '分的人越少，你的这块越长', test: () => W.t8 && W.n === 2, hold: 0.5 }]); },
      enter: (W, from) => { W.n = 3; W.vis = [3]; W.t8 = false; W.pl.forEach((p, i) => { const t = seats(3, i); p.op = i < 3 ? 1 : 0; p.x = t.x; p.y = t.y; }); stage(W, from, 'p4', { cam: (p) => ({ x0: p ? -0.4 : -0.6, x1: 13.0, y0: -4.2, y1: p ? 8.4 : 8.0, th: p ? 0.5 : 0.6, a: 0.24 }), A: { y: 2.75, v: 3, gap: 0.5, fy: -3.1 }, B: { op: 0 } }); } },
    { h: '把它写成一个数', min: 2, say: '按顺序点三次，每点一次停一下，让学生说这一笔对应画面里的什么。先画横线：平均分。再写下面的 4：一共分成几份，请学生数盘子。最后写上面的 1：拿了几份。读法是从下往上：四分之一。分母、分子这两个名字说一次就好，不要求背。',
      ui: (ui, W) => { ui.buttons([{ text: '平均分', on: () => write(W, 1), active: () => W.step >= 1 }, { text: '分成 4 份', on: () => write(W, 2), active: () => W.step >= 2 }, { text: '拿 1 份', on: () => write(W, 3), active: () => W.step >= 3 }]); ui.live(() => { const s = W.step, w = W.wr; return s === 3 && w.num > 0.5 ? `上面写 1：拿了 1 份。它叫分子。<br>${F(4)} 读作<b>四分之一</b>。` : w.den > 0.5 ? '下面写 4：平均分成 4 份。它叫分母。' : s >= 2 ? '数一数，分给几个盘子？' : s === 1 ? '横线，表示平均分。' : '从左到右点一点，看每一笔写的是什么。'; }); },
      enter: (W, from) => { W.step = 0; K.stop(W.wr); Object.assign(W.wr, { line: 0, den: 0, num: 0, count: 0 }); stage(W, from, 'p5', { cam: (p) => ({ x0: p ? 0.2 : -0.4, x1: p ? 11.8 : 12.4, y0: -6.1, y1: 5.1, th: 0.42, a: 0.2 }), A: { x: 2, y: 3.6, len: 8, v: 1 }, B: { op: 0 } }); } },
    { h: `切成 4 块，<span class="nb">就都是 ${F(4)} 吗？</span>`, min: 2, say: '先不拖，看下面排好的四块：谁拿到最长的，谁拿到最短的？公平吗？最短的那块是不是四分之一？不是，它比平均分的一份短。要是哪块碰巧和平均分的一份一样长，它可以叫四分之一，别的几块还是不行。再请学生挪线。三根线会在切准的地方轻轻吸住，离得远不会吸。',
      ui: (ui, W) => { ui.live(() => (Cake.even(W.hand, L, 0.002) ? `四块一样长，是<b>平均分</b>。现在每块都是这条糕的 ${F(4)}。` : `四块有长有短，没有平均分，<span class="nb">不能说每块都是 ${F(4)}。</span>`)); ui.tasks([{ text: '左右挪动三根线，切成一样长的 4 块', test: () => W.held == null && Cake.even(W.hand, L, 0.002) }]); },
      enter: (W, from) => { W.hand = [2, 5.3, 9.9]; W.held = null; stage(W, from, 'p6', { cam: (p) => ({ x0: -0.4, x1: p ? 12.8 : 13.0, y0: -5.4, y1: 4.8, th: p ? 0.52 : 0.6, a: 0.24 }), A: { op: 0 }, B: { op: 0 } }); } },
    { h: '份数越多，<span class="nb">每份会怎样？</span>', min: 2.5, say: '十条一样长的糕，每条只留下一份，左边对齐，就成了一道楼梯。问：从上往下看，楼梯哪一段降得猛，哪一段降得慢？再请学生把掉下来的两块放回去，放之前先说：它应该比谁短、比谁长？最后请 100 个人来分：只剩薄薄一小片，可是没有消失。能不能说“下面的数越大，分数越小”？要加上一句：上面都是 1。',
      ui: (ui, W) => { ui.tasks([{ text: '把掉下来的两块，放回空着的两层', after: '同样长的糕，份数越多，每份越小', test: () => HOLE.every((n) => W.loose[n] && W.loose[n].in) }]); ui.live(() => { const m = W.miss; if (m) return `放不进：${F(m.n)} ${m.n < m.h ? '比上面那层还长' : '比下面那层还短'}，换一层。`; return HOLE.every((n) => W.loose[n] && W.loose[n].in) ? (W.q.hund > 0.5 ? '只剩薄薄一小片，可是没有变成 0。' : '要是 100 个人来分呢？') : '十条糕一样长，每条只留下一份。'; }); const b = ui.buttons([{ text: '请 100 个人来', on: () => K.to(W.q, { hund: 1 }, 0.8), active: () => W.q.hund > 0.5 }])[0]; b.hidden = true; const t = K.h('i'); ui.live(() => { const ok = HOLE.every((n) => W.loose[n] && W.loose[n].in); if (b.hidden === ok) { b.hidden = !ok; if (ok) ui.reveal(b); } return ''; }).hidden = true; },
      enter: (W, from) => { W.miss = null; W.q.hund = 0; K.stop(W.q); W.q.rest = 1; for (const n of HOLE) W.loose[n] = { ...looseHome[n](), z: 0, in: false }; K.later(from < 0 ? 0.8 : 1.6, () => K.to(W.q, { rest: 0 }, 1)); stage(W, from, 'p7', { cam: () => ({ x0: tight() ? -2.4 : -1.5, x1: 12.4, y0: rowY(10) - 0.6, y1: rowY(0) + 0.5, th: 0.56, a: 0.2 }), A: { op: 0 }, B: { op: 0 } }); } },
    { h: '换个东西想一想', min: 3, say: '画面里不能再拖了，请学生先在脑子里想，再选。第 2 题是这节课的分界线：比几分之一的大小，前提是同一样东西，或者一样长的东西。答完以后画面会摆出小明和小红的两条糕，请学生指一指。第 3 题可以真的折一张纸条。',
      ui: (ui, W) => ui.quizzes([
        { q: `一根绳子，剪下它的 <span class="nb">${F(6)}，</span>或者剪下它的 <span class="nb">${F(9)}，哪一段长？</span>`, before: () => ask(W, 0), after: () => show(W), options: [{ t: node(`${F(9)} 长，9 比 6 大`), why: '9 是分成的份数。同一根绳子，分成 9 份，每份反而更短。再想想。' }, { t: node(`${F(6)} 长`), ok: true, why: '同一根绳子，分的份数少，每份就长一些。' }, { t: '一样长，都是一段', why: '都是一段，可是份数不同，长短就不同。再想想。' }] },
        { q: `小明吃了自己那条糕的 <span class="nb">${F(2)}，</span>小红吃了自己那条的 <span class="nb">${F(3)}。</span>小红吃的一定比小明少吗？`, before: () => ask(W, 1), after: () => show(W), options: [{ t: node(`一定少，${F(3)} 比 ${F(2)} 小`), why: '那是同一条糕才能这样比。他们吃的是各自的糕，两条一样长吗？题里没有说。再想想。' }, { t: '不一定，两条糕可能不一样长', ok: true, why: '两条糕一样长，小红就吃得少。可要是像画面里这样，小红的糕长得多，她反而吃得多。' }, { t: '一定多，3 比 2 大', why: '3 是分成的份数，不是吃了多少。再想想。' }] },
        { q: '一张纸条，对折一次，再对折一次。打开以后，每一格是整张纸条的几分之一？', before: () => ask(W, 2), after: () => show(W), options: [{ t: node(F(2)), why: '对折一次才是 2 格，这里又折了一次。再想想。' }, { t: node(F(3)), why: '折了 2 次，不是多出 2 格。第二次对折时，每一格都又分成了 2 格。再想想。' }, { t: node(F(4)), ok: true, why: '第一次 2 格，第二次每格再分成 2 格，一共 4 格，一样长。' }] }]),
      enter: (W, from) => stage(W, from, 'p8', { cam: (p) => ({ x0: -0.4, x1: 12.6, y0: p ? -4.3 : -5.4, y1: p ? 4.6 : 5.4, th: 0.52, a: 0.24 }), A: { op: 0 }, B: { op: 0 } }) },
    { h: '讲给一个人听', p: [`找一个人，告诉他：同一条糕，为什么 ${F(4)} 反而比 ${F(3)} 小？`], min: 2, say: '两人一组，听的人只许问“为什么”。能说出“一样长的糕”“平均分”“分的人多，每人就少”就算讲明白了。再回头看看开头选的那一桌，要不要换。纸条活动可以带回家做：折两次是四分之一，折三次是八分之一。',
      ui: (ui) => { const m = K.mem('seat'); ui.p(m == null ? '只想多吃一点，该坐哪一桌？说说理由。' : m === 0 ? '开头你选了 3 人桌。现在能说出理由了吗？' : '开头你选了 4 人桌。只想多吃一点的话，要不要换？', 'sub'); ui.p('回家做：剪三张一样长的纸条，分别对折一次、两次、三次，各涂一格，左边对齐比一比。', 'sub'); }, free: true,
      enter: (W, from) => stage(W, from, 'p9', { cam: (p) => ({ x0: p ? -0.4 : -0.6, x1: 12.8, y0: -3.3, y1: p ? 9.6 : 9.4, th: p ? 0.6 : 0.68, a: 0.3 }), tab: { st: 1, sx: 9.3, sy: K.S.portrait ? 7.4 : 6.1, steam: 1 }, A: { op: 0 }, B: { op: 0 } }) },
  ];
  const sit = (W, i) => { K.to(W.seat[i], { k: 1 }, 0.4); K.to(W.seat[1 - i], { k: 0 }, 0.3); };
  const setN = (W, v) => { if (v === W.n) return; W.n = v; if (!W.vis.includes(v)) W.vis.push(v); K.to(W.A, { v }, 0.55); K.tone(300 + 24 * (12 - v), 0.09, { type: 'triangle', gain: 0.07 }); };
  const write = (W, s) => { if (s <= W.step) return; const w = W.wr, one = () => { W.step = Math.max(W.step, 1); K.to(w, { line: 1 }, 0.5); if (W.A.v === 1) { W.A.v = 4; W.A.gap = 0; K.to(W.A, { gap: 1 }, 0.6, null, K.ease.out); K.tone(190, 0.18, { type: 'triangle', gain: 0.14, to: 120 }); } }, two = () => { W.step = Math.max(W.step, 2); K.to(w, { count: 4 }, 1.3, () => K.to(w, { den: 1 }, 0.35), K.ease.lin); }, three = () => { W.step = 3; K.to(W.A, { fx: -1.5, fy: 0.55 - 3.6, fz: 0.16 }, 0.8, () => { if (W.page !== 'p5') return; K.to(w, { num: 1 }, 0.35); K.done(); }); };
    if (W.step < 1) one(); if (s >= 2) K.later(W.wr.line > 0.5 ? 0 : 0.6, two); if (s >= 3) K.later(W.wr.den > 0.5 ? 0 : 2.4, three); };
  const ask = (W, i) => { const q = W.quiz; K.stop(q); q.i = i; q.a = 0; q.fold = 0; K.to(W.A, { op: 0 }, 0.2); K.to(W.B, { op: 0 }, 0.2); if (i === 2) K.later(0.9, () => K.to(q, { fold: 1 }, 0.9, () => K.later(0.4, () => K.to(q, { fold: 2 }, 0.9)), K.ease.lin)); };
  const show = (W) => { const q = W.quiz; K.to(q, { a: 1 }, 0.8); if (q.i === 1) { const S = { gap: 0, fx: 0, fy: 0, fz: 0, hw: HW, hh: HH, dim: 0.55, u: 0 }; Object.assign(W.A, S, { x: 0, y: 3.4, len: 6, v: 2 }); Object.assign(W.B, S, { x: 0, y: -1.0, len: 12, v: 3 }); K.later(0.3, () => { K.to(W.A, { op: 1 }, 0.5); K.to(W.B, { op: 1 }, 0.5); K.later(0.6, () => { K.to(W.A, { gap: 1, fy: -2.2 }, 0.7); K.to(W.B, { gap: 1, fy: -2.2 }, 0.7); }); }); } };
  K.lesson({ setup: () => { const W = setup(); W.both = 0; W.straight = 0; W.dwa = W.dwb = 0; W.step = 0; W.t8 = false; W.miss = null; handles(); return W; }, gl: (G1) => startGL(G1), resize: (W, S) => { if (!W || !W.camOf) return; K.stop(W.cam); Object.assign(W.cam, W.camOf(S.portrait)); if (W.page === 'p7') for (const n of HOLE) { const l = W.loose[n]; if (l) { K.stop(l); Object.assign(l, l.in ? { x: 0, y: rowY(WALL.indexOf(n)) } : looseHome[n](), { z: 0 }); } } }, update, draw, scenes });
})();
