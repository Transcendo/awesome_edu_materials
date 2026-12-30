/* 一根弦的高低。地方只有一个：木作坊窗下的长木台，上面放着一只自制的一弦木盒。
   台面、木盒、竹管、木条由着色器按光线一步步算出来，静止时多算几遍叠在一起，边缘和影子就柔和了；弦、纸上的墨迹在画布上画，形状由 model.js 算。 */
(() => {
  'use strict';
  const { clamp, lerp, smooth } = K, M = Pitch, X0 = 3, U = 10;          // 1 个单位是 10 厘米；弦的右头在 x = 3，左头在 x = -3
  const SZ = 0.8, LID = 0.675, LS = (() => { const v = [0.36, 0.74, 0.5], l = Math.hypot(...v); return v.map((x) => x / l); })();   // 太阳在窗外，从右后方照进来
  const PIPE = 14, BAR = 28, BARS = [30, 27.4, 24.8, 22.4, 20], PIPES = Array.from({ length: 13 }, (_, i) => 24 - i * 1.4);
  const GUESS = ['挪了木块以后，拨得更重了', '声音是从木块里出来的', '弦短了，来回动得更快', '弦短了，来回动得更慢'];
  const bx = (len) => X0 - len / U, blk = (len) => bx(len) - 0.12 - 0.09 * smooth(58, 60, len), blkY = (len) => 0.36 * smooth(58, 60, len);   // 整根弦：木块退到弦的后面，不夹着弦                                     // 留下 len 厘米能动的弦时，木块在哪儿

  /* ========== 镜头 ========== */
  // cam：看着 (x,y,z)，要装进 w × h 这么大的一块，pitch 往下压多少，yaw 往旁边转多少，D 离多远
  const view = (W, S) => { const c = W.cam, r = S.safe, cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), F = [sy * cp, cy * cp, -sp], R = [cy, -sy, 0], Q = [sy * sp, cy * sp, cp], s = Math.min(r.w / c.w, r.h / c.h);
    return { F, R, Q, o: [c.x - F[0] * c.D, c.y - F[1] * c.D, c.z - F[2] * c.D], cx: r.x + r.w / 2, cy: r.y + r.h / 2, f: s * c.D, s }; };
  let V = null, X = null, SS = null;
  const P = (x, y, z = 0, v = V) => { const d = [x - v.o[0], y - v.o[1], z - v.o[2]], dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], k = v.f / Math.max(0.1, dot(v.F)); return { x: v.cx + dot(v.R) * k, y: v.cy - dot(v.Q) * k, k }; };
  const unP = (px, py, z = 0, v = V) => { const a = (px - v.cx) / v.f, b = (v.cy - py) / v.f, d = [0, 1, 2].map((i) => v.F[i] + v.R[i] * a + v.Q[i] * b), t = (z - v.o[2]) / Math.min(-0.02, d[2]); return { x: v.o[0] + d[0] * t, y: v.o[1] + d[1] * t }; };

  /* ========== 着色器 ========== */
  const SCENE = `
uniform vec3 uO,uF,uR,uQ;uniform vec4 uK,uPA,uPB,uJit;uniform vec3 uBlk;uniform vec2 uRoom,uPop;uniform float uW,uKind;uniform sampler2D wd,win;
const vec3 L0=vec3(${LS.map((x) => x.toFixed(4))});const float YW=5.6;
float bx3(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cyl(vec2 q,float h,float r,float a){vec2 d=vec2(length(q)-r,abs(h)-a);return min(max(d.x,d.y),0.)+length(max(d,0.));}
vec2 mn(vec2 a,float d,float m){return d<a.x?vec2(d,m):a;}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x+s*p.y,c*p.y-s*p.x);}
float curl(vec3 p,float a,float r,float w){p.xy=rot(p.xy,a);p.z-=r;float an=atan(p.z,p.x)/6.2832+.5;float l=length(p.xz);float rr=r*(1.-.42*an);float d=abs(l-rr)-.012;float r2=rr-.42*r;d=min(d,abs(l-r2)-.012);return max(d,abs(p.y+.15*r*sin(l*9.))-w)*.62;}
vec2 zither(vec3 p){vec2 m=vec2(1e3,0.);
 float body=bx3(p-vec3(0,0,.35),vec3(3.6,.62,.27),.05);
 vec2 hq=vec2(abs(abs(p.x)-1.5)-.0,p.z-.35);float hol=max(length(hq)-.13,-.62-.0-p.y-.0);float h1=length(hq)-.13;h1=max(h1,p.y+.45);body=max(body,-h1);
 m=mn(m,body,1.);m=mn(m,bx3(p-vec3(0,0,.64),vec3(3.72,.70,.035),.03),2.);
 m=mn(m,bx3(vec3(abs(p.x)-3.4,p.y,p.z-.04),vec3(.12,.5,.05),.02),2.);
 vec3 b=vec3(abs(p.x)-3.,p.y,p.z-.725);float wq=.075-.35*(b.z-.0);m=mn(m,bx3(b,vec3(max(.02,wq),.36,.07),.02)*.8,3.);
 vec3 g=p-vec3(-3.42,0.,.8);m=mn(m,min(cyl(g.xy,g.z,.065,.16),bx3(g-vec3(0,0,.21),vec3(.05,.17,.07),.045)),4.);
 g=p-vec3(3.42,0.,.72);m=mn(m,cyl(g.xy,g.z,.05,.07),5.);return m;}
vec2 blockm(vec3 p){vec3 g=p-vec3(uBlk.x,uBlk.z,uBlk.y);vec2 m=vec2(bx3(g-vec3(0,0,.915),vec3(.12-.12*(g.z-.9),.32,.165),.045)*.9,6.);
 float k=min(cyl(g.xy,g.z-1.10,.05,.06),length((g-vec3(0,0,1.25))*vec3(1,1,1.15))-.125);return mn(m,k,7.);}
vec2 props(vec3 p){vec2 m=vec2(1e3,0.);
 vec3 g=p-vec3(1.7,3.1,0.);g.xy=rot(g.xy,-.22);                       // 刨子：木身、横着的手柄、斜插的刨刃
 float d=bx3(g-vec3(0,0,.24),vec3(1.15,.27,.22),.04);float sl=max(max(abs(g.x+.05-(g.z-.2)*.7)-.13,abs(g.y)-.17),.14-g.z);d=max(d,-sl);m=mn(m,d,8.);
 vec3 q=g-vec3(-.55,0.,.5);m=mn(m,cyl(vec2(q.x*.8,q.z),q.y,.075,.62),9.);
 q=g-vec3(.12,0,.42);q.xz=rot(q.xz,-.9);m=mn(m,bx3(q,vec3(.42,.13,.018),.01),10.);m=mn(m,bx3(q-vec3(.02,0,.06),vec3(.33,.11,.035),.02),9.);
 g=p-vec3(-1.35,3.05,.33);m=mn(m,min(cyl(g.xy,abs(g.z)-.28,.34,.045),cyl(g.xy,g.z,.10,.33)),9.);m=mn(m,cyl(g.xy,g.z,.235+.012*sin(g.z*95.),.25),11.);   // 一轴弦线
 m=mn(m,curl(p-vec3(3.45,2.3,0.),.5,.26,.17),12.);m=mn(m,curl(p-vec3(4.05,2.85,0.),-.7,.20,.15),12.);m=mn(m,curl(p-vec3(-.15,2.75,0.),1.1,.17,.12),12.);m=mn(m,curl(p-vec3(4.55,.9,0.),.2,.23,.16),12.);return m;}
float plen(float i){return (24.-i*1.4)/10.;}
vec2 pipes(vec3 p){p.x-=14.;p.y-=.95;vec2 m=vec2(1e3,0.);float s=.225,i=clamp(floor(p.x/s+6.5),0.,12.);          // 十三根竹管，上口对齐，下头封住
 for(int k=0;k<2;k++){float j=clamp(i+(k==0?0.:(fract(p.x/s+6.5)>.5?1.:-1.)),0.,12.),l=plen(j)*.5,r=.098;vec3 q=p-vec3((j-6.)*s,-l,.12);float d=cyl(q.xz,q.y,r,l);float bore=max(length(q.xz)-.066,-(q.y-l+.5));d=max(d,-bore);
  m=mn(m,d*.75,13.);}
 for(int k=0;k<3;k++){float y=-.28-.29*float(k);float d=bx3(p-vec3(0,y,.235),vec3(1.5,.045,.022),.02);m=mn(m,d,14.);}
 return m;}
float blen(float i){return i<.5?${(BARS[0] / 10).toFixed(2)}:i<1.5?${(BARS[1] / 10).toFixed(2)}:i<2.5?${(BARS[2] / 10).toFixed(2)}:i<3.5?${(BARS[3] / 10).toFixed(2)}:${(BARS[4] / 10).toFixed(2)};}
vec2 bars(vec3 p){p.x-=28.;vec2 m=vec2(1e3,0.);float s=.74,i=clamp(floor(p.x/s+2.5),0.,4.);
 for(int k=0;k<2;k++){float j=clamp(i+(k==0?0.:(fract(p.x/s+2.5)>.5?1.:-1.)),0.,4.),l=blen(j)*.5;vec3 q=p-vec3((j-2.)*s,0.,.36);float d=bx3(q,vec3(.27,l,.055),.03);m=mn(m,d,15.);
  vec3 n=vec3(q.x,abs(q.y)-l*.552,q.z-.07);m=mn(m,cyl(n.xy,n.z,.035,.02),5.);}
 float yy=(1.5-p.x/s*.125-.0)*.552*.83;m=mn(m,bx3(vec3(p.x,abs(p.y)-yy,p.z-.16),vec3(1.85,.07,.14),.03)*.95,9.);return m;}
vec2 map(vec3 p){vec2 m=vec2(1e3,0.);if(p.x<8.){m=zither(p);if(uBlk.y<3.){vec2 b=blockm(p);if(b.x<m.x)m=b;}if(p.y>1.2||p.x>3.7){vec2 b=props(p);if(b.x<m.x)m=b;}else m.x=min(m.x,max(.25,1.35-p.y));if(p.x<=3.7&&p.y<=1.2)m.x=min(m.x,max(.2,3.9-p.x));}else if(p.x<21.)m=pipes(p);else m=bars(p);return m;}
float mir(float x){x=mod(x,2.);return x>1.?2.-x:x;}
vec4 wood(vec2 p){return texture2D(wd,p);}
vec3 Ls;
vec2 wuv(vec3 w){float x=w.x-14.*max(0.,floor((w.x+7.)/14.));return vec2((x-3.1)/7.2+.5,(w.z-.7)/5.9);}
float inw(vec2 u,float e){return smoothstep(0.,e,u.x)*smoothstep(0.,e,1.-u.x)*smoothstep(0.,e,u.y)*smoothstep(0.,e,1.-u.y);}
float gobo(vec3 p){float t=(YW-p.y)/Ls.y;vec3 w=p+Ls*t;vec2 u=wuv(w);return texture2D(win,u,2.2+t*.12).r*inw(u,.02);}
float shadow(vec3 p){float t=.03,k=1.;for(int i=0;i<46;i++){vec3 q=p+Ls*t;if(q.z>1.55)break;float d=map(q).x;if(d<.004)return 0.;t+=clamp(d,.02,.35);}return k;}
vec3 sky(vec2 u,float b,float e){vec4 w=texture2D(win,u,b);return mix(vec3(.030,.020,.013),mix(vec3(.13,.15,.04),vec3(1.25,.80,.38),w.r),smoothstep(.0,.8,w.g))*inw(u,e);}
float hall(vec2 q){return uRoom.y<1.?1.:mix(.17,1.,smoothstep(uRoom.x*.80,uRoom.x*1.42,q.x));}
vec3 tone(vec3 c){c=1.-exp(-c*1.95);return sqrt(clamp(c,0.,1.));}
void main(){vec2 px=vec2(uv.x,1.-uv.y)*uRes+uJit.xy;Ls=normalize(L0+vec3(uJit.z,0.,uJit.w)*.05);
 vec3 rd=normalize(uF+uR*(px.x-uK.x)/uK.z+uQ*(uK.y-px.y)/uK.z),ro=uO;float room=hall(px);
 vec3 col=vec3(0.);float tb=rd.z<0.?-ro.z/rd.z:1e4,tw=(YW-ro.y)/rd.y;bool wall=tw<tb;float tm=min(tb,tw);
 float t=rd.z<0.?max(0.,(1.55-ro.z)/rd.z):1e4;vec2 h=vec2(1.,0.);bool hit=false;
 if(ro.z<1.55)t=0.;
 for(int i=0;i<80;i++){if(t>tm)break;h=map(ro+rd*t);if(h.x<.0016){hit=true;break;}t+=h.x*.93;}
 vec3 amb=vec3(.20,.165,.135)*mix(.5,1.,room)*1.15,SUN=vec3(2.9,1.95,1.08);
 if(!hit&&wall){vec3 p=ro+rd*tw;vec2 u=wuv(p);float g=texture2D(wd,p.xz*vec2(.14,.11)).b;vec3 a=vec3(.062,.036,.021)*(.5+.9*g);a*=.5+.5*smoothstep(0.,1.2,p.z);
  float fr=inw(u*vec2(.94,.94)+.03,.005);vec3 tim=vec3(.052,.030,.017);col=mix(a,tim,fr);float in1=inw(u,.004);col=mix(col,sky(u,2.6,.015)*.8,in1);}
 else{vec3 p=ro+rd*(hit?t:tb),n=vec3(0,0,1),alb;float sp=0.,gl=20.,cl=0.,ao=1.,tr=0.;
  if(!hit){                                                            // 木台：几块老榆木拼的长板
   float w=1.45,id=floor((p.y+.55)/w),fy=fract((p.y+.55)/w);vec4 g=wood(vec2(p.x*.085+id*.37,p.y*.33+id*.21));vec4 g2=wood(vec2(p.x*.4+id*.13,p.y*1.3));
   alb=mix(vec3(.125,.060,.026),vec3(.36,.20,.095),smoothstep(.22,.78,g.r))*(.72+.5*g2.g);alb*=.82+.36*fract(id*.618+.3);
   float s=min(fy,1.-fy)*w;alb*=smoothstep(.0,.022,s)*.85+.15;alb*=mix(1.,.72,smoothstep(.62,.8,g2.b)*.6);
   n=normalize(vec3((g2.g-.5)*.05,(wood(vec2(p.x*.4+id*.13,p.y*1.3+.012)).g-g2.g)*.9+.10*(1.-smoothstep(0.,.05,s))*(fy<.5?1.:-1.),1.));sp=.10;gl=24.;cl=.035;
   for(int k=0;k<2;k++){vec4 r=k==0?uPA:uPB;float on=k==0?uPop.x:uPop.y;vec2 q=abs(p.xy-r.xy)-r.zw;q+=.012*(vec2(noise(p.yx*3.+r.xy),noise(p.xy*3.))-.5);float d=max(q.x,q.y);
    float sd=max(abs(p.x-r.x+.05)-r.z,abs(p.y-r.y+.07)-r.w);ao*=1.-on*.62*(1.-smoothstep(-.03,.09,sd));
    float m=on*(1.-smoothstep(-.006,.006,d));if(m>0.){float f=noise(p.xy*vec2(9.,70.))*.5+noise(p.xy*vec2(60.,8.))*.5;vec3 pa=vec3(.74,.64,.47)*(.90+.16*f)*(1.-.12*smoothstep(-.12,0.,d));alb=mix(alb,pa,m);n=normalize(mix(n,vec3(0,0,1),m));sp*=1.-m;cl*=1.-m;ao=mix(ao,1.,m);tr=m;}}
   float a1=map(p+vec3(0,0,.06)).x,a2=map(p+vec3(0,0,.22)).x;ao*=mix(.32,1.,clamp(a1/.06*.45+a2/.22*.55,0.,1.));
  }else{vec2 e=vec2(.0022,0.);n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));float m=h.y;
   ao=clamp(map(p+n*.10).x/.10*.55+.45,0.,1.)*mix(.6,1.,smoothstep(0.,.3,p.z));
   if(m<1.5){vec4 g=wood(vec2(p.x*.13+.31,(p.z+p.y)*.7));alb=mix(vec3(.30,.155,.062),vec3(.60,.37,.17),smoothstep(.2,.8,g.r))*(.8+.4*g.g);sp=.18;cl=.03;if(p.y>-.6&&n.y<-.2&&abs(p.z-.35)<.2)alb*=.12;}
   else if(m<2.5){vec4 g=wood(vec2(p.x*.10+.6,p.y*.5+.2));alb=mix(vec3(.034,.010,.006),vec3(.120,.030,.013),g.r)*(.8+.5*g.g);n=normalize(n+vec3((g.b-.5)*.02,(g.g-.5)*.012,0.));sp=.55;gl=90.;cl=.075;
    if(n.z>.8){float c=3.-p.x;float k=abs(fract(c*2.+.5)-.5)*.5,big=step(abs(fract(c+.5)-.5),.03);float tk=(1.-smoothstep(.009,.016,k))*step(-.05,c)*step(c,6.05)*smoothstep(-.665,-.655,p.y)*(1.-smoothstep(mix(-.60,-.54,big),mix(-.59,-.53,big),p.y));alb=mix(alb,vec3(.72,.62,.44),tk*.9);}}
   else if(m<3.5){float g=wood(vec2(p.y*.3,p.z*.8)).g;alb=vec3(.70,.60,.43)*(.8+.3*g);sp=.35;gl=40.;}
   else if(m<4.5||(m>8.5&&m<9.5)){float g=wood(vec2(p.x*.3+p.z*.3,p.y*.4)).g;alb=mix(vec3(.115,.040,.020),vec3(.22,.085,.040),g);sp=.35;gl=50.;cl=.03;}
   else if(m<5.5){alb=vec3(.62,.40,.15);sp=1.3;gl=60.;cl=.1;}
   else if(m<6.5){float g=wood(vec2(p.y*.35+.2,p.z*.6+p.x*.8)).r;alb=mix(vec3(.60,.36,.13),vec3(.86,.62,.30),g);sp=.4;gl=45.;cl=.03;}
   else if(m<7.5){alb=vec3(.46,.050,.022);sp=.9;gl=80.;cl=.05;}
   else if(m<8.5){vec4 g=wood(vec2(p.x*.2,(p.y+p.z)*.6));alb=mix(vec3(.24,.115,.045),vec3(.46,.26,.11),g.r)*(.8+.4*g.g);sp=.25;cl=.03;}
   else if(m<10.5){alb=vec3(.28,.29,.30);sp=1.2;gl=70.;cl=.12;}
   else if(m<11.5){alb=vec3(.74,.60,.36)*(.8+.2*sin(p.z*95.));sp=.4;gl=18.;}
   else if(m<12.5){alb=vec3(.80,.57,.31)*(.85+.25*wood(p.xy*.8).g);tr=.8;}
   else if(m<13.5){float j=clamp(floor((p.x-14.)/.225+6.5),0.,12.);vec4 g=wood(vec2(p.y*.16+j*.17,p.x*1.4));alb=mix(vec3(.50,.33,.12),vec3(.78,.60,.27),g.r)*(.82+.32*g.g);alb*=.88+.2*fract(j*.618);float yb=-plen(j)+.95;alb*=1.-.5*(1.-smoothstep(.01,.05,abs(p.y-yb-.05)));if(length(vec2(p.x-14.-(j-6.)*.225,p.z-.12))<.07&&p.y>.3)alb*=.10;sp=.45;gl=35.;cl=.03;}
   else if(m<14.5){alb=vec3(.10,.026,.014);sp=.5;gl=60.;cl=.05;}
   else {float j=clamp(floor((p.x-28.)/.74+2.5),0.,4.);vec4 g=wood(vec2(p.x*.42+j*.23,p.y*.13+j*.31));alb=mix(vec3(.20,.060,.026),vec3(.44,.17,.075),wood(vec2(p.y*.13+j*.31,p.x*.6)).r)*(.8+.45*wood(vec2(p.y*.3,p.x*1.3)).g);sp=.45;gl=45.;cl=.045;}
  }
  float s=gobo(p);if(s>.02&&p.z<1.5&&(hit||map(p+vec3(0,0,.02)).x<2.5))s*=shadow(p+n*.012);
  s*=mix(.30,1.,room);float nl=dot(n,Ls),d=max(0.,mix(nl,(nl+.4)/1.4,tr*.6));vec3 v=-rd,hf=normalize(Ls+v);
  vec3 fill=amb*(.55+.45*n.z)+vec3(.16,.115,.07)*max(0.,n.y)*room+vec3(.055,.035,.022)*max(0.,-n.y);
  col=alb*(fill*ao+SUN*s*d);if(tr>.5&&hit)col+=alb*SUN*s*.25;if(!hit&&tr>.5)col+=alb*vec3(.20,.17,.13)*room;
  col+=SUN*s*sp*pow(max(0.,dot(n,hf)),gl)*.5;
  vec3 rf=reflect(rd,n);if(rf.y>.02&&cl>0.){float tt=(YW-p.y)/rf.y;vec3 w=p+rf*tt;float fz=cl+(1.-cl)*pow(1.-max(0.,dot(n,v)),5.);float bl=hit?2.6:5.5;if(w.z>0.)col+=sky(wuv(w),bl,hit?.16:.3)*fz*mix(.35,1.,room)*(hit?.85:.5)*ao;}
 }
 vec2 q=(px-uRes*vec2(.6,.5))/uRes;col*=1.-.5*smoothstep(.3,.95,length(q*vec2(1.,1.1)));col*=mix(.16,1.,smoothstep(uRes.y*.02,uRes.y*.22,px.y));
 float a=uW;gl_FragColor=vec4((tone(col)+(hash(px)-.5)*.008)*a,a);}`;
  // 木纹贴图：r 是一道道年轮，g 是细纤维，b 是斑驳
  const WOOD = `void main(){vec2 p=uv*vec2(4.,8.);float w=fbm(p*vec2(.45,1.1)+3.)*2.6+fbm(p*vec2(.25,.5)+9.)*3.;float r=p.y*1.5+w;float k=fract(r);float ring=smoothstep(0.,.75,k)*(1.-smoothstep(.86,1.,k));
 float f=noise(uv*vec2(26.,560.))*.5+noise(uv*vec2(60.,1000.)+7.)*.3+noise(uv*vec2(9.,220.))*.35;gl_FragColor=vec4(mix(.25,.95,ring)*.62+.38*fbm(p*vec2(.8,6.)),clamp(f-.08,0.,1.),fbm(uv*18.),1.);}`;
  const BLIT = 'uniform sampler2D tex;void main(){gl_FragColor=vec4(texture2D(tex,uv).rgb,1.);}';
  // 窗：旧式木窗格，外面有几竿竹子。红色记透过来多少光，绿色分清是不是木格
  const windowTex = () => { const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), R = K.rng(11); x.fillStyle = 'rgb(255,255,0)'; x.fillRect(0, 0, N, N);
    const leaf = (px, py, a, l, w, o) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `rgba(${o},255,0,.88)`; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.25, -w, l * 0.7, -w * 0.7, l, 0); x.bezierCurveTo(l * 0.7, w * 0.5, l * 0.25, w, 0, 0); x.fill(); x.restore(); };
    for (const [sx, k, th] of [[150, 0.1, 13], [835, -0.07, 15], [600, 0.16, 8]]) { x.strokeStyle = 'rgba(60,255,0,.85)'; x.lineWidth = th; x.beginPath(); x.moveTo(sx, N); x.lineTo(sx + k * N, 0); x.stroke(); for (let i = 0; i < 9; i++) { const y = 80 + i * 105 + R() * 40, px = sx + k * (N - y), side = i % 2 ? 1 : -1; for (let j = 0; j < 5; j++) leaf(px + side * (20 + R() * 70), y + R() * 50, (side > 0 ? 0.5 : 2.6) + (R() - 0.5) * 1.5, 80 + R() * 95, 9 + R() * 8, 45 + R() * 60 | 0); } }
    x.fillStyle = '#000'; const bar = (a, b, w, h) => x.fillRect(a, b, w, h), g = 15; bar(0, 0, N, 26); bar(0, N - 26, N, 26);
    for (let s = 0; s < 4; s++) { const a = s * 256, w = 256; bar(a, 0, 16, N); bar(a + w - 16, 0, 16, N); const l = a + 62, r = a + w - 62 - g; for (const [t, b] of [[80, 470], [540, 930]]) { bar(l, t, g, b - t); bar(r, t, g, b - t); bar(a, t + 60, w, g); bar(a, b - 60 - g, w, g); bar(l, t, r - l + g, g); bar(l, b - g, r - l + g, g); bar(a + 128 - g / 2, 0, g, t); bar(a + 128 - g / 2, b, g, 80); bar(a, (t + b) / 2 - g / 2, l - a, g); bar(r, (t + b) / 2 - g / 2, a + w - r, g); } bar(a, 498, w, 20); }
    return c; };

  let R3 = null;
  const startGL = (G) => { R3 = null; if (!G) return; const g = G.gl, P1 = G.prog(SCENE), B = G.prog(BLIT), wd = G.bake(WOOD, 1024, 1024, {}), win = G.tex(windowTex(), 1024, 1024); g.bindTexture(g.TEXTURE_2D, wd); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.MIRRORED_REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.MIRRORED_REPEAT); const aniso = g.getExtension('EXT_texture_filter_anisotropic'); if (aniso) g.texParameterf(g.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    R3 = { P1, B, wd, win, tex: null, fbo: g.createFramebuffer(), w: 0, h: 0, key: '', n: 0 }; };
  // 画面没动就一遍遍叠加，叠到 12 遍停手；一动就从头来
  const JIT = Array.from({ length: 12 }, (_, i) => { const h = (n, b) => { let f = 1, r = 0; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - 0.5; }; return i ? [h(i, 2), h(i, 3), h(i, 5) * 2, h(i, 7) * 2] : [0, 0, 0, 0]; });
  const paintScene = (W, S, G) => { const g = G.gl, c = g.canvas, r = R3; if (r.w !== c.width || r.h !== c.height) { if (r.tex) g.deleteTexture(r.tex); r.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, r.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, c.width, c.height, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, r.fbo); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, r.tex, 0); r.w = c.width; r.h = c.height; r.key = ''; }
    const pn = S.panel, val = { uO: V.o, uF: V.F, uR: V.R, uQ: V.Q, uK: [V.cx, V.cy, V.f, 0], uBlk: [blk(W.len), W.lift, blkY(W.len)], uPA: W.pap[0], uPB: W.pap[1], uPop: [W.o.pa, W.o.pb], uRoom: pn ? [pn.w, 2] : [0, 0], wd: r.wd, win: r.win }, key = JSON.stringify([val.uO, val.uF, val.uK, val.uBlk, val.uPA, val.uPB, val.uPop, val.uRoom]);
    if (key !== r.key) { r.key = key; r.n = 0; } if (r.n < 12) { g.bindFramebuffer(g.FRAMEBUFFER, r.fbo); g.viewport(0, 0, c.width, c.height); const still = document.body.classList.contains('still'); do { G.draw(r.P1, {}, { ...val, uJit: JIT[r.n], uW: 1 / (r.n + 1) }); r.n++; } while (still && r.n < 12); g.bindFramebuffer(g.FRAMEBUFFER, null); }
    G.draw(r.B, {}, { tex: r.tex }, false); };
  // 没有 WebGL 时的简版：平涂的木台和木盒
  const flat = (W, S) => { const g = X.createLinearGradient(0, 0, S.w, S.h); g.addColorStop(0, '#2a180d'); g.addColorStop(1, '#6b4023'); X.fillStyle = g; X.fillRect(0, 0, S.w, S.h); const quad = (pts, c) => { X.fillStyle = c; X.beginPath(); pts.forEach((p, i) => { const q = P(...p); i ? X.lineTo(q.x, q.y) : X.moveTo(q.x, q.y); }); X.closePath(); X.fill(); }, slab = (a, b, c, d, z, h, top, side) => { quad([[a, c, z], [b, c, z], [b, c, h], [a, c, h]], side); quad([[a, c, h], [b, c, h], [b, d, h], [a, d, h]], top); };
    if (W.cam.x < 8) { slab(-3.6, 3.6, -0.62, 0.62, 0, 0.62, '#8a5a2c', '#9a6732'); slab(-3.72, 3.72, -0.7, 0.7, 0.6, LID, '#2b100a', '#3b1810'); for (const x of [-3, 3]) slab(x - 0.06, x + 0.06, -0.36, 0.36, LID, SZ, '#d8c69a', '#b8a578'); } else if (W.cam.x < 21) PIPES.forEach((l, i) => slab(PIPE + (i - 6) * 0.225 - 0.1, PIPE + (i - 6) * 0.225 + 0.1, 0.95 - l / 10, 0.95, 0, 0.2, i % 2 ? '#c49a4e' : '#d3ac60', '#8a6528')); else BARS.forEach((l, i) => slab(BAR + (i - 2) * 0.74 - 0.27, BAR + (i - 2) * 0.74 + 0.27, -l / 20, l / 20, 0.3, 0.41, '#8c4322', '#5b2812'));
    W.pap.forEach((r, i) => { const o = [W.o.pa, W.o.pb][i]; if (o > 0.01) { X.globalAlpha = o; quad([[r[0] - r[2], r[1] - r[3], 0], [r[0] + r[2], r[1] - r[3], 0], [r[0] + r[2], r[1] + r[3], 0], [r[0] - r[2], r[1] + r[3], 0]], '#e6d6b4'); X.globalAlpha = 1; } }); if (W.cam.x < 8 && W.lift < 2) { const x = blk(W.len); slab(x - 0.12, x + 0.12, -0.32 + blkY(W.len), 0.32 + blkY(W.len), 0.75 + W.lift, 1.08 + W.lift, '#d7a65c', '#b07c38'); } };

  /* ========== 声音：拨弦，先算好一整段再放 ========== */
  const bufs = {};
  const play = (f, k = 0.6, kind = 'string') => { if (document.body.classList.contains('still')) return; const a = K.audio(); if (!a) return; const c = a.ctx, id = kind + Math.round(f * 10); if (!bufs[id]) { const sr = c.sampleRate, n = Math.floor(sr * (kind === 'pipe' ? 1.1 : 2.2)), b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
      const part = kind === 'string' ? Array.from({ length: 14 }, (_, i) => [i + 1, Math.sin((i + 1) * Math.PI * 0.28) / (i + 1), 0.95 / (1 + 0.42 * i)]) : kind === 'bar' ? [[1, 1, 0.38], [2.756, 0.32, 0.12], [5.404, 0.12, 0.05]] : [[1, 1, 9], [3, 0.12, 9], [5, 0.03, 9]]; let top = 0;
      for (const [m, amp, tau] of part) { const w = 2 * Math.PI * f * m / sr; if (f * m > sr * 0.45) continue; const c2 = 2 * Math.cos(w), q = Math.exp(-1 / (tau * sr)); let s1 = -Math.sin(w), s2 = -Math.sin(2 * w), e = amp; for (let i = 0; i < n; i++) { const s = c2 * s1 - s2; s2 = s1; s1 = s; d[i] += s * e; e *= q; } }
      for (let i = 0; i < n; i++) { const t = i / sr, env = kind === 'pipe' ? Math.min(1, t / 0.07) * smooth(1.1, 0.75, t) : Math.min(1, t / 0.002) * smooth(2.2, 1.7, t); d[i] = (d[i] + (kind === 'pipe' ? (Math.random() - 0.5) * 0.05 : (Math.random() - 0.5) * 0.25 * Math.exp(-t / 0.006))) * env; top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= top; bufs[id] = b; }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = bufs[id]; g.gain.value = 0.05 + 0.6 * k * k; if (kind === 'string' && last) { const L = last; L.g.gain.setTargetAtTime(0, c.currentTime, 0.02); L.s.stop(c.currentTime + 0.15); } s.connect(g); g.connect(a.out); s.start(); if (kind === 'string') last = { s, g }; };
  let last = null; const hush = () => { if (last && !document.body.classList.contains('still')) { const a = K.audio(); if (a) last.g.gain.setTargetAtTime(0, a.ctx.currentTime, 0.03); last = null; } };

  /* ========== 弦 ========== */
  const AMP = (len) => 0.52 * Math.min(1, len / 34);                    // 画面里最多能拉开多远。画大了，好看清
  const setup = () => ({ len: 60, lift: 0, pull: 0, held: false, grab: false, vib: { on: false, t: 0, k: 0, len: 60 }, page: 'p1', slow: false, rec: [null, null], pap: [[0, -1.5, 3.1, 0.42], [0, -2.5, 3.1, 0.42]], o: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0, p8: 0, pa: 0, pb: 0 }, cam: { x: 0.2, y: 0.2, z: 0.6, w: 7, h: 4, pitch: 0.6, yaw: 0, D: 12 }, cnt: 0, moved: 0, note: '', hits: [], tune: 0, wrong: '', auto: false, soft: 0, hard: 0, got: {}, q: { i: 0, a: 0 }, lit: [0, 0, 0, 0, 0, 0, 0] });
  const settle = (W) => { W.vib.on = false; };
  const pluck = (W, k) => { k = clamp(k, 0.12, 1); W.pull = 0; const same = W.vib; W.vib = { on: true, t: 0, k, len: W.len, sign: W.dir || -1 }; play(M.freq(W.len), k); const s = scenes[pageNo(W)]; W.prev = W.now; W.now = W.len; W.cnt++; if (s.pluck) s.pluck(W, k); };
  const pageNo = (W) => +W.page.slice(1) - 1;
  const offset = (W, u) => { const v = W.vib; if (W.pull) return W.pull * AMP(W.len) * M.pulled(u); if (!v.on || !W.slow) return 0; return v.sign * v.k * AMP(v.len) * M.move(u, v.t, v.len); };
  const stopLen = (W, land) => { K.stop(W); if (land && W.lenTo != null) W.len = W.lenTo; W.lenTo = null; };   // 进场时弦长还在变，手一碰就停；拨弦要先落到该到的地方
  const setLen = (W, len) => { stopLen(W); len = clamp(len, M.MIN, M.OPEN); if (Math.abs(len - W.len) < 1e-6) return; W.len = len; W.note = W.wrong = ''; if (W.vib.on) { settle(W); hush(); } };

  const path = (pts) => { X.beginPath(); pts.forEach((p, i) => (i ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y))); };
  const hullClip = (W) => { if (W.lift > 0.5) return; const x = blk(W.len), pts = []; for (const a of [-0.13, 0.13]) for (const b of [-0.32, 0.32]) for (const z of [0.755, 1.07]) pts.push(P(x + a, b + blkY(W.len), z + W.lift)); pts.sort((a, b) => a.x - b.x || a.y - b.y); const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }, h = [...half(pts), ...half([...pts].reverse())]; X.beginPath(); X.rect(0, 0, SS.w, SS.h); h.forEach((p, i) => (i ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y))); X.closePath(); const k = P(x, blkY(W.len), 1.25 + W.lift), r = 0.12 * k.k; X.moveTo(k.x + r, k.y); X.arc(k.x, k.y, r, 0, 7); X.clip('evenodd'); };
  const drawString = (W) => { const w = Math.max(2, 0.034 * V.s), b = bx(W.len), up = W.lift > 0.5, zb = up ? SZ : 0.745, L = [LS[0] / LS[2], LS[1] / LS[2]]; X.save(); X.lineCap = 'round'; X.lineJoin = 'round'; X.save(); hullClip(W);
    const line = (pts, c, wd, a = 1) => { X.globalAlpha = a; X.strokeStyle = c; X.lineWidth = wd; path(pts); X.stroke(); X.globalAlpha = 1; };
    const sh = (x, y, z) => { const h = z - LID; return P(x - L[0] * h, y - L[1] * h, LID); };
    // 不动的那几段：缠在左边弦轴上的、木块左边的、右头拴住的
    const dead = [[-3.42, 0, 0.84], [-3, 0, SZ], [b, 0, zb]], tail = [[X0, 0, SZ], [3.42, 0, 0.76]]; line(dead.map((p) => sh(...p)), '#120603', w * 1.3, 0.5); if (!up || true) line(dead.map((p) => P(...p)), '#8f7550', w); line(tail.map((p) => P(...p)), '#a98d62', w);
    const N = 56, wave = (f) => Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return [lerp(b, X0, u), f(u), lerp(zb, SZ, Math.min(1, u * 1.0))]; }), v = W.vib, core = (pts, a = 1) => { line(pts, '#7d5c2e', w * 1.25, a); line(pts, '#f3d9a0', w * 0.8, a); line(pts.map((p) => ({ x: p.x, y: p.y - w * 0.18 })), '#fffaf0', Math.max(0.8, w * 0.3), a); };
    if (v.on && !W.slow && !W.pull) { const A = v.k * AMP(v.len) * Math.exp(-v.t / 0.75), n = 15; if (A > 0.012) { for (let i = 0; i < n; i++) { const c = Math.cos(Math.PI * (i + 0.5) / n), pts = wave((u) => A * c * Math.sin(Math.PI * u)); line(pts.map((p) => sh(...p)), '#120603', w * 1.5, 0.07); line(pts.map((p) => P(...p)), '#f0d197', w * 1.15, 0.2); } for (const c of [-1, 1]) line(wave((u) => A * c * Math.sin(Math.PI * u)).map((p) => P(...p)), '#fff1cf', w * 0.6, 0.6); } else { v.on = false; } }
    if (!(v.on && !W.slow && !W.pull)) { const pts = wave((u) => offset(W, u)); line(pts.map((p) => sh(...p)), '#120603', w * 1.4, 0.55); core(pts.map((p) => P(...p))); }
    X.restore(); X.restore(); };
  // 捏弦的地方：一个小小的竹拨片，告诉人这里能拉
  const pick = (W, op) => { if (op < 0.02) return; const u = 0.5, x = lerp(bx(W.len), X0, u), y = offset(W, u), p = P(x, y - 0.03, SZ), r = clamp(0.17 * V.s, 9, 26); X.save(); X.globalAlpha = op; X.translate(p.x, p.y); X.shadowColor = 'rgba(16,6,2,.75)'; X.shadowBlur = 6 * SS.dpr; X.shadowOffsetX = -3 * SS.dpr; X.shadowOffsetY = 4 * SS.dpr; const g = X.createLinearGradient(r, -r, -r, r * 1.5); g.addColorStop(0, '#fbe3ae'); g.addColorStop(0.55, '#d9a558'); g.addColorStop(1, '#8a5a24'); X.fillStyle = g; X.beginPath(); X.moveTo(0, -r * 0.25); X.bezierCurveTo(r * 1.0, r * 0.35, r * 0.85, r * 1.75, 0, r * 1.75); X.bezierCurveTo(-r * 0.85, r * 1.75, -r * 1.0, r * 0.35, 0, -r * 0.25); X.fill(); X.shadowColor = 'transparent'; X.strokeStyle = 'rgba(90,50,16,.55)'; X.lineWidth = Math.max(1, r * 0.08); X.beginPath(); X.moveTo(0, r * 0.75); X.lineTo(0, r * 1.45); X.stroke(); X.beginPath(); X.moveTo(-r * 0.24, r * 1.2); X.lineTo(0, r * 1.45); X.lineTo(r * 0.24, r * 1.2); X.stroke(); X.restore(); };
  const ink = (t, p, px, { op = 1, a = 'left', c = '#3a2413' } = {}) => { if (op < 0.01) return; X.save(); X.globalAlpha = op; X.fillStyle = c; X.font = `${px}px KeKai, "Kaiti SC", KaiTi, serif`; X.textAlign = a; X.textBaseline = 'middle'; X.fillText(t, p.x, p.y); X.restore(); };
  // 纸条：弦的正中间来回一次，纸上就留下一道弯。快慢、高矮都由模型算
  const strip = (W, i, op) => { const r = W.pap[i], d = W.rec[i]; if (op < 0.02) return; const y0 = r[1], xa = -1.35, xb = 2.95, px = clamp(V.s * 0.25, 12.5, SS.rem * 0.95), col = i ? '#9a2f16' : '#2c3a3d'; X.save(); X.globalAlpha = op; X.strokeStyle = 'rgba(90,60,30,.35)'; X.lineWidth = 1; path([P(xa, y0), P(xb, y0)]); X.setLineDash([4, 5]); X.stroke(); X.setLineDash([]);
    if (d) { const n = Math.max(2, Math.ceil(d.t / M.SPAN * 420)), pts = []; for (let j = 0; j <= n; j++) { const t = d.t * j / n; pts.push(P(lerp(xa, xb, t / M.SPAN), y0 - d.k * AMP(d.len) * 0.8 * M.move(0.5, t, d.len))); } X.lineCap = X.lineJoin = 'round'; X.strokeStyle = col; X.lineWidth = Math.max(1.6, 0.032 * V.s); path(pts); X.stroke(); if (d.t < M.SPAN) { const e = pts[pts.length - 1]; X.fillStyle = col; X.beginPath(); X.arc(e.x, e.y, Math.max(3, 0.055 * V.s), 0, 7); X.fill(); } }
    X.restore(); const a = P(-2.98, y0 + 0.17), b = P(-2.98, y0 - 0.17), t = d ? d.name : ['', ''][i] || W.ask[i]; ink(t, a, px, { op, c: col }); ink(d ? (d.t >= M.SPAN ? d.done : d.on ? '……' : '再拨一次') : '还没拨', b, px, { op: op * (d ? 1 : 0.6), c: col }); };

  /* ========== 每一帧 ========== */
  const update = (W, dt) => { const v = W.vib; if (v.on) { v.t += dt; if (v.t > (W.slow ? 26 : 4)) v.on = false; } for (const r of W.rec) if (r && r.on) { r.t = Math.min(M.SPAN, r.t + dt); if (r.t >= M.SPAN) { r.on = false; if (r.end) r.end(); } } if (!v.on) W.rec.forEach((r) => { if (r && r.on) r.on = false; }); W.lit.forEach((x, i) => { W.lit[i] = lerp(x, i < W.tune ? 1 : 0, Math.min(1, dt * 7)); }); };
  const tagAt = (id, t, p, o) => K.tag(id, t, p.x, p.y, o);
  const draw = (W, S, G) => { X = S.ctx; SS = S; V = view(W, S); if (G && R3) paintScene(W, S, G); else flat(W, S); const here = W.cam.x < 8, o = W.o;
    if (here) { W.ask = W.page === 'p4' ? ['轻轻拨', '重重拨'] : ['整根弦', '短一些']; if (o.p3 + o.p4 > 0.02) { strip(W, 0, o.pa * Math.max(o.p3, o.p4)); strip(W, 1, o.pb * Math.max(o.p3, o.p4)); } if (o.p6 > 0.02) score(W, o.p6); drawString(W); pick(W, W.auto || W.page === 'p7' ? 0 : W.pull ? 1 : W.vib.on && W.slow ? 0.9 : 1); labels(W, S); } else quizArt(W, S); };
  const labels = (W, S) => { const o = W.o, b = P(blk(W.len), 0.1 + blkY(W.len), 1.42), num = (op) => { if (op < 0.02) return; const px = clamp(V.s * 0.17, 12, S.rem * 0.8); for (const c of [10, 20, 30, 40, 50, 60]) { const p = P(X0 - c / 10, -0.94, 0.5); ink(String(c), p, px, { op: op * 0.95, a: 'center', c: '#fbe9c6' }); } };
    if (o.p1 > 0.3 && W.note) tagAt('n1', W.note, P(lerp(bx(W.len), X0, 0.5), 0.95, 0.7), { op: o.p1, color: '#ffe2ae' });
    if (o.p3 + o.p4 > 0.3) tagAt('slow', `画面放慢 ${M.SLOW} 倍`, P(1.35, -3.62, 0), { op: Math.max(o.p3, o.p4), color: '#ffe2ae' });
    if (o.p3 > 0.3 && !W.grab) { const h = P(0, 0.76, LID); if (Math.abs(W.len - 30) > 0.3) { tagAt('half', '一半', { x: h.x, y: h.y - 0.75 * S.rem }, { op: o.p3 * 0.95, color: '#ffe2ae' }); const q = P(0, 0.62, LID); X.save(); X.globalAlpha = o.p3; X.strokeStyle = '#ffe2ae'; X.lineWidth = Math.max(1.5, 0.02 * V.s); path([q, { x: q.x, y: h.y }]); X.stroke(); X.restore(); } }
    num(o.p5); if (o.p5 > 0.3) { tagAt('cm', `弦长 ${Math.round(W.len)} 厘米`, { x: clamp(b.x, S.safe.x + 3.4 * S.rem, S.safe.x + S.safe.w - 3.4 * S.rem), y: P(0, -1.45, 0).y }, { op: o.p5, color: '#ffe2ae' }); if (W.note) tagAt('hz', W.note, P(0.4, -2.2, 0), { op: o.p5, color: '#ffe2ae', size: '1.25rem' }); }
    if (o.p6 > 0.3) { const i = M.near(W.len, 0.4); if (i >= 0) tagAt('nm', M.NOTES[i].name, { x: b.x, y: b.y - 0.8 * S.rem }, { op: o.p6, color: '#ffe2ae', size: '1.2rem' }); }
    if (o.p6 > 0.02) for (const n of M.NOTES) { const p = P(bx(n.cm), 0.52, LID); X.save(); X.globalAlpha = o.p6; X.fillStyle = '#f1dfb8'; X.beginPath(); X.ellipse(p.x, p.y, 0.055 * p.k, 0.055 * p.k * Math.sin(W.cam.pitch), 0, 0, 7); X.fill(); X.restore(); } };
  // 曲谱：点越高，音越高
  const score = (W, op) => { const r = W.pap[0], H = r[3] * 0.62, n = M.TUNE.length, y = (i) => r[1] - H + (M.NOTES[M.TUNE[i]].ratio - 1) / (5 / 3 - 1) * 2 * H, x = (i) => r[0] - r[2] + 0.62 + i * (2 * r[2] - 1.24) / (n - 1), rr = clamp(0.15 * V.s, 7, 24); X.save();
    X.globalAlpha = op * 0.35; X.strokeStyle = '#7a5a34'; X.lineWidth = 1; for (const i of [0, 2, 4]) { path([P(r[0] - r[2] + 0.2, y(i)), P(r[0] + r[2] - 0.2, y(i))]); X.stroke(); }
    for (let i = 0; i < n; i++) { const p = P(x(i), y(i)), k = W.lit[i], now = i === W.tune && !W.auto; X.globalAlpha = op; X.lineWidth = now ? Math.max(2.4, rr * 0.2) : 1.5; X.strokeStyle = now ? '#a8321a' : '#6d5436'; X.beginPath(); X.ellipse(p.x, p.y, rr, rr * 0.92, 0, 0, 7); X.stroke(); if (k > 0.02) { X.globalAlpha = op * k; X.fillStyle = '#2a1a10'; X.beginPath(); X.ellipse(p.x, p.y, rr * 0.93, rr * 0.86, 0, 0, 7); X.fill(); } } X.restore(); };
  const quizArt = (W, S) => { const a = W.q.a, col = '#ffe2ae'; if (W.cam.x < 21) { const f = smooth(3, 0, Math.abs(W.cam.x - PIPE)); if (f > 0.4) { tagAt('q0', '管口', P(PIPE, 1.36), { op: f, color: col }); tagAt('q1', '甲' + (a > 0.5 ? '：低' : ''), P(PIPE - 6 * 0.225 - 0.12, 0.95 - PIPES[0] / 10 - 0.3), { op: f, color: col, size: '1.15rem' }); tagAt('q2', '乙' + (a > 0.5 ? '：高' : ''), P(PIPE + 6 * 0.225 + 0.05, 0.95 - PIPES[12] / 10 - 0.35), { op: f, color: col, size: '1.15rem' }); } }
    else { const f = smooth(3, 0, Math.abs(W.cam.x - BAR)); if (f > 0.4) { tagAt('q3', '甲' + (a > 0.5 ? '：低' : ''), P(BAR - 2 * 0.74, -BARS[0] / 20 - 0.32), { op: f, color: col, size: '1.15rem' }); tagAt('q4', '乙' + (a > 0.5 ? '：高' : ''), P(BAR + 2 * 0.74, -BARS[4] / 20 - 0.32), { op: f, color: col, size: '1.15rem' }); } } };

  /* ========== 能拖的 ========== */
  const free = (W) => /p[1-568]/.test(W.page) && !W.auto && W.cam.x < 1.5 && !/p7/.test(W.page);
  const snapLen = (W, len) => { if (W.page === 'p6') { let b = 0; M.NOTES.forEach((n, i) => { if (Math.abs(n.cm - len) < Math.abs(M.NOTES[b].cm - len)) b = i; }); return M.NOTES[b].cm; } len = Math.round(len); if (Math.abs(len - 30) <= 1 && W.page === 'p3') return 30; if (len >= 59) return 60; return len; };
  const handles = () => {
    K.handle({ label: '左右挪动小木块', on: (W) => free(W) && W.page !== 'p4', r: () => clamp(0.34 * V.s, 24, 60), at: (W) => P(blk(W.len), blkY(W.len), 1.2), start: (W) => { stopLen(W); W.drag = 'block'; W.grab = true; }, end: (W) => { if (W.drag !== 'block') return; W.drag = null; W.grab = false; const L = snapLen(W, W.len); if (L !== W.len) setLen(W, L); }, move: (x, y, W) => { if (W.drag !== 'block') return; const was = W.len, l = snapLen(W, (X0 - unP(x, y, 1.2).x - 0.12) * U); setLen(W, l); if (W.page === 'p6' && was !== W.len) K.tone(900, 0.03, { gain: 0.04 }); }, key: (dx, dy, W) => { if (!dx) return; stopLen(W, true); if (W.page === 'p6') { let i = M.near(W.len, 0.5); i = clamp((i < 0 ? 0 : i) + dx, 0, M.NOTES.length - 1); setLen(W, M.NOTES[i].cm); } else setLen(W, Math.round(W.len) - dx); } });
    let y0 = 0, top = 0;
    K.handle({ label: '拨弦：往下拉，松手', on: free, r: () => clamp(0.32 * V.s, 24, 56), at: (W) => P(lerp(bx(W.len), X0, 0.5), (W.pull || 0) * AMP(W.len) - 0.12, SZ), start: (W) => { y0 = P(lerp(bx(W.len), X0, 0.5), -0.12, SZ).y; stopLen(W, true); settle(W); hush(); W.drag = 'string'; W.held = true; top = 0; }, move: (x, y, W) => { if (W.drag !== 'string') return; const px = Math.max((W.page === 'p4' ? 4 : 2.8) * SS.rem, P(0, -AMP(W.len), SZ).y - P(0, 0, SZ).y); W.pull = clamp((y0 - y) / px, -1, 0); if (Math.abs(W.pull) < 0.04) W.pull = 0; top = Math.max(top, Math.abs(W.pull)); }, end: (W) => { if (W.drag !== 'string') return; W.drag = null; W.held = false; if (!W.pull && top > 0.15) return; const k = Math.abs(W.pull) || 0.55; W.dir = W.pull ? Math.sign(W.pull) : -1; pluck(W, k); }, key: (dx, dy, W) => { if (dy) { stopLen(W, true); W.dir = -1; pluck(W, dy < 0 ? 0.25 : 1); } } });
  };

  /* ========== 八页 ========== */
  const CAMS = {
    p1: (p) => (p ? { x: 0.35, y: 0.35, z: 0.55, w: 8.0, h: 6.4, pitch: 0.62, yaw: -0.16, D: 13 } : { x: 0.1, y: 0.75, z: 0.6, w: 7.1, h: 5.0, pitch: 0.50, yaw: -0.30, D: 10 }),
    p2: (p) => (p ? { x: 0.2, y: 0.1, z: 0.6, w: 7.7, h: 5, pitch: 0.95, yaw: 0.1, D: 13 } : { x: 0.2, y: 0.2, z: 0.6, w: 7.8, h: 4.6, pitch: 0.80, yaw: 0.16, D: 11 }),
    p3: (p) => ({ x: 0, y: p ? -0.95 : -0.85, z: 0.2, w: p ? 7.7 : 8.0, h: 4.9, pitch: p ? 1.02 : 0.96, yaw: 0, D: 15 }),
    p5: (p) => ({ x: 0, y: p ? 0 : 0.05, z: 0.5, w: p ? 7.7 : 8.1, h: 4.4, pitch: 0.92, yaw: 0, D: 14 }),
    p6: (p) => ({ x: 0, y: p ? -0.75 : -0.75, z: 0.3, w: p ? 7.7 : 8.1, h: 4.7, pitch: 0.98, yaw: 0, D: 15 }),
    p7a: () => ({ x: PIPE, y: -0.35, z: 0.1, w: 4.6, h: 3.7, pitch: 1.0, yaw: 0, D: 11 }),
    p7b: () => ({ x: BAR, y: -0.15, z: 0.2, w: 5.4, h: 4.4, pitch: 0.95, yaw: 0, D: 12 }),
    p7c: (p) => ({ x: 0, y: 0, z: 0.6, w: 7.9, h: 4.4, pitch: 0.9, yaw: 0, D: 14 }),
    p8: (p) => (p ? { x: 0.3, y: 0.6, z: 0.5, w: 8.2, h: 6.6, pitch: 0.60, yaw: 0.16, D: 13 } : { x: 0.1, y: 0.9, z: 0.6, w: 8.6, h: 5.6, pitch: 0.50, yaw: 0.22, D: 11 }),
  };
  CAMS.p4 = CAMS.p3;
  const go = (W, id, from, sec = 1.5) => { W.camOf = CAMS[id]; const c = W.camOf(K.S.portrait); if (from < 0) { K.stop(W.cam); Object.assign(W.cam, c); } else K.to(W.cam, c, sec); };
  const stage = (W, from, page, { len, pa = 0, pb = 0, pap, slow = false } = {}) => { stopLen(W); W.drag = null; W.fact = false; W.page = page; W.slow = slow; W.auto = false; W.held = W.grab = false; W.pull = 0; settle(W); hush(); W.note = ''; W.now = W.prev = null; W.rec = [null, null]; const o = { pa, pb }; for (let i = 1; i < 9; i++) o['p' + i] = page === 'p' + i ? 1 : 0; for (const k in o) if (from < 0) W.o[k] = o[k]; else K.to(W.o, { [k]: o[k] }, o[k] ? 0.9 : 0.35); if (pap) W.pap = pap; if (len) { if (from < 0) W.len = len; else { W.lenTo = len; K.to(W, { len }, 0.9, () => { W.lenTo = null; }); } } if (page !== 'p7') go(W, page, from); };
  const P4 = M.OPEN, P34 = [[0, -1.56, 3.1, 0.5], [0, -2.72, 3.1, 0.5]];
  const record = (W, i, k, name, done, end) => { W.rec.forEach((r) => { if (r) r.on = false; }); W.rec[i] = { on: true, t: 0, k, len: W.len, sign: W.vib.sign, name, done, end }; };
  const full = (r) => r && r.t >= M.SPAN, per = (len) => Math.round(M.freq(len)), waves = (len) => { const n = M.waves(len), r = Math.round(n * 10) / 10; return Number.isInteger(r) ? r : Math.round(n); };

  const scenes = [
    { h: '只有一根弦，<span class="nb">能变出几个声音？</span>', p: '<span class="nb">捏住弦上的小拨片，</span>往下拉，松手。', min: 2, say: '先请一位学生上来拨，全班安静听。再把木块往右挪一挪，拨第二次。问：弦换了吗？没有。那是什么变了？学生说“声音变细了”“变尖了”都可以，先不纠正说法。没有音箱时，看弦的上方：画面会写出这一次比刚才高还是低。',
      ui: (ui, W) => { ui.tasks([{ text: '拨一次弦', after: '响了，记住它有多高', test: () => W.cnt >= 1 }, { text: '挪一挪小木块，再拨一次', after: '还是那根弦，声音却变了', test: () => W.cnt >= 2 && W.prev != null && Math.abs(W.prev - W.now) > 4 }]); }, pluck: (W) => { const d = W.prev == null ? 0 : W.prev - W.now; W.note = W.prev == null ? '' : Math.abs(d) < 0.5 ? '和刚才一样高' : d > 0 ? '比刚才高' : '比刚才低'; }, enter: (W, from) => { W.cnt = 0; stage(W, from, 'p1', { len: from < 0 ? 60 : 60 }); } },
    { h: '木块往右一挪，<span class="nb">声音为什么就高了？</span>', p: '先猜一个。拿不准，就再拨几下听听。', min: 2, say: '只收集想法，不公布答案。选“拨得更重了”的同学，请他说说：声音高和声音大，是一回事吗？这一页先不评，后面第 4 页专门试。选“从木块里出来”的，问一句：木块推到最左边，不夹着弦了，还响不响？',
      ui: (ui) => ui.guess('why', GUESS), enter: (W, from) => stage(W, from, 'p2', { len: 42 }) },
    { h: '放慢了，看弦怎么动', p: '弦跑得太快，眼睛跟不上，所以画面放慢了。弦来回一次，纸上鼓起一道弯。<span class="nb">数鼓起来的地方，</span>一个算一道。', min: 3, say: `声音没有放慢，只有画面放慢了 ${M.SLOW} 倍。先拨整根弦，等纸条画完，请学生数鼓起来的地方，一个算一道。再把木块挪到“一半”，拨之前先问：弯会变多还是变少？两张纸条走的时间一样长，所以弯多就是来回得快。听不见的学生，看这两张纸条就能得出结论。`,
      ui: (ui, W) => { ui.tasks([{ text: '拨整根弦，等纸条画完', after: `整根弦：${M.waves(60)} 道弯`, test: () => full(W.rec[0]) && W.rec[0].len === 60, hold: 0.1 }, { text: '木块挪到一半，再拨', after: `一半的弦：${M.waves(30)} 道弯`, test: () => full(W.rec[1]) && W.rec[1].len === 30, hold: 0.1 }], () => { W.fact = true; }); ui.live(() => (W.fact ? '时间一样长，弦<b>越短，来回越快</b>。' : '')); },
      pluck: (W, k) => { const L = W.len, i = L === 60 ? 0 : 1; record(W, i, k, i ? (L === 30 ? '一半的弦' : `弦长 ${Math.round(L)} 厘米`) : '整根弦', `每秒 ${per(L)} 次`); }, enter: (W, from) => stage(W, from, 'p3', { len: 60, pa: 1, pb: 1, pap: P34, slow: true }) },
    { h: '拨得重一点，<span class="nb">会更高吗？</span>', p: '这回弦的长短不变，只改一样：拉多远。', min: 2.5, say: '这一页专门分开两件事。先轻轻拉一点点，松手；再拉得远远的，松手。请学生先看两张纸条哪里一样、哪里不一样：都是 4 道弯，起伏不一样大。再听：响了，可是没有变高。平时说“声音高一点”，有时指的是大声，这里要说清楚。',
      ui: (ui, W) => { ui.tasks([{ text: '只拉一点点，松手', after: '拉一点点：起伏小，声音轻', test: () => full(W.rec[0]), hold: 0.1 }, { text: '拉到最远，松手', after: '拉到最远：起伏大，声音响', test: () => full(W.rec[1]), hold: 0.1 }], () => { W.fact = true; }); ui.live(() => { if (W.fact) return `两张都是 ${waves(P4)} 道弯，来回一样快。声音<b>更响，没有更高</b>。`; return W.mid ? '这次不轻也不重。拉一点点，或者拉到底。' : ''; }); },
      pluck: (W, k) => { W.mid = k > 0.35 && k < 0.85; if (W.mid) { W.rec.forEach((r) => { if (r) r.on = false; }); return; } const i = k <= 0.35 ? 0 : 1; record(W, i, k, i ? '重重拨' : '轻轻拨', `每秒 ${per(W.len)} 次`); }, enter: (W, from) => { W.mid = false; stage(W, from, 'p4', { len: P4, pa: 1, pb: 1, pap: P34, slow: true }); } },
    { h: '每秒 300 次，<span class="nb">按在哪儿？</span>', p: `整根弦长 60 厘米，<span class="nb">每秒来回 ${M.F0} 次。</span><span class="nb">先估，再拨。</span>`, min: 3, say: '请学生先说一个厘米数，再挪过去拨。快了，弦要留长一点；慢了，弦要再短一点。先找到哪一个都可以。300 次在 40 厘米，600 次在 20 厘米。找到以后问：整根弦 200 次，现在 600 次，是几倍？弦短到了几分之一？说到“短到三分之一，就快到 3 倍”就很好，说不出也没关系。最后两行把说法定下来：音高看快慢，音量看幅度。',
      ui: (ui, W) => { ui.tasks([{ text: '让弦每秒来回 300 次', after: '弦长 40 厘米，每秒 300 次', test: () => W.got[300], hold: 0 }, { text: '再找一个更快的：每秒 600 次', after: '弦长 20 厘米，每秒 600 次', test: () => W.got[600], hold: 0 }]); ui.live(() => (W.got[300] && W.got[600] ? '声音的高低叫<b>音高</b>，来回越快，音越高。声音的大小叫<b>音量</b>，弦动得越开，声音越响。' : '')); },
      pluck: (W) => { const f = per(W.len), hit = f === 300 || f === 600, want = W.got[300] ? 600 : 300; if (hit) W.got[f] = true; W.note = `每秒 ${f} 次` + (hit ? '，正好' : W.got[300] && W.got[600] ? '' : `，比 ${want} 次${f > want ? '快' : '慢'}`); }, enter: (W, from) => { W.got = {}; stage(W, from, 'p5', { len: 60 }); } },
    { h: '一根弦，也能弹<span class="nb">《小星星》</span>', p: '纸上的点越高，音越高。红圈是下一个音：弦该留长，还是留短？', min: 3.5, say: `七个音是 do do sol sol la la sol，木块会停在漆面的小圆点上。请学生先看红圈比上一个高还是低，再说木块往哪边挪，最后才拨。弹错了，讲台上会写“高了”或“低了”。没有音箱也能玩：看纸条上的点填满没有。音乐课可以接着问：从 do 到高 do，弦长是几比几？（2 比 1）`,
      ui: (ui, W) => { ui.tasks([{ text: '弹完七个音', after: '七个音，只用了三个位置', test: () => W.tune >= 7 && !W.auto, hold: 0.2 }]); ui.live(() => (W.auto ? '听，连起来了。' : W.tune >= 7 ? '' : W.wrong || (W.tune ? `弹对 ${W.tune} 个，还有 ${7 - W.tune} 个。` : '第一个音是 do，用整根弦。'))); const b = ui.buttons([{ text: '连起来听', on: () => sing(W) }])[0]; b.hidden = true; ui.live(() => { const ok = W.tune >= 7 || W.auto; if (b.hidden === ok) { b.hidden = !ok; if (ok) ui.reveal(b); } return ''; }).hidden = true; },
      pluck: (W) => { if (W.auto) return; if (W.tune >= 7) return; const i = M.near(W.len, 0.4), want = M.TUNE[W.tune]; if (i === want) { W.tune++; W.wrong = ''; } else W.wrong = M.freq(W.len) > M.freq(M.NOTES[want].cm) ? '<b>高了</b>。要低一点，弦该留长还是留短？' : '<b>低了</b>。要高一点，弦该留长还是留短？'; }, enter: (W, from) => { W.tune = 0; W.wrong = ''; W.lit.fill(0); stage(W, from, 'p6', { len: 60, pa: 1, pap: [[0, -1.98, 3.1, 0.78], W.pap[1]] }); } },
    { h: '换个东西，谁高谁低？', min: 3, say: '画面里不能拨了，先在脑子里想。第 1 题竹管里动的是空气，不是竹子，道理一样：短的一段空气来回快。第 2 题前提是木料、宽窄、厚薄都一样；薄厚不同就不能只看长短。第 3 题把音高和音量放在一起，答对的同学请说出两件事各管什么。答完会响起声音，没有音箱就看画面上的“高”和“低”。',
      ui: (ui, W) => ui.quizzes([
        { q: '这排竹管下头都封住，粗细一样。对着管口轻轻吹，哪根声音高？', before: () => { W.q.a = 0; go(W, 'p7a', 6, 1.8); }, after: () => sound(W, 'pipe', M.pipe(PIPES[0]), M.pipe(PIPES[12])), options: [{ t: '甲，管子长', why: '回想那根弦：留得长，来回慢，声音就低。管子里的空气也是这样。再想想。' }, { t: '乙，管子短', ok: true, why: '管里来回振动的是空气。管子短，空气振动得快，声音就高。' }, { t: '一样高，吹得一样重', why: '轻重管的是响不响。管子一长一短，里面的空气快慢就不同。再想想。' }] },
        { q: '五根木条，木料、宽窄、厚薄都一样，只有长短不同。敲哪根声音低？', before: () => { W.q.a = 0; go(W, 'p7b', 6, 1.8); }, after: () => sound(W, 'bar', M.bar(BARS[0]), M.bar(BARS[4])), options: [{ t: '甲，最长的', ok: true, why: '别的都一样，长木条振动得慢，声音就低。' }, { t: '乙，最短的', why: '弦短了，声音是变高还是变低？木条也是短的振动快。再想想。' }, { t: '要看敲得重不重', why: '敲得重，声音更响，音高没有变。第 4 页的两张纸条，弯的个数一样。再想想。' }] },
        { q: '同一根弦，想让声音<b>又低又响</b>，怎么拨？', before: () => { W.q.a = 0; W.len = 60; go(W, 'p7c', 6, 1.8); }, after: () => { W.vib = { on: true, t: 0, k: 1, len: 60, sign: -1 }; play(M.freq(60), 1); }, options: [{ t: '弦留得短，拉得远', why: '拉得远是会响，可是弦短了，来回快，声音就高了。再想想。' }, { t: '弦留得长，轻轻拉', why: '长弦的声音低，对了一半。轻轻拉，声音响得起来吗？再想想。' }, { t: '弦留得长，拉得远', ok: true, why: '长，来回慢，所以低；拉得远，动得开，所以响。' }] }]),
      enter: (W, from) => { stage(W, from, 'p7', {}); if (from < 0) { K.stop(W.cam); Object.assign(W.cam, CAMS.p7a()); } } },
    { h: '讲给一个人听', p: '找一个人，告诉他：同一根弦，按住不同的地方，声音为什么就变了？', min: 2, free: true, say: '两人一组，听的人只许问“为什么”。能说出“弦短了，来回快了，声音就高了”就算讲明白。再回头看当初的猜测要不要改。回家做的橡皮筋盒，是课上这只木盒的亲戚：两个手指捏住就行，不往下压，也不拉长；绷紧了声音也会变，那是另一件事。',
      ui: (ui) => { const m = K.mem('why'); if (m != null) ui.p(`开头你猜：${GUESS[m]}。${m === 2 ? '现在能说出证据了吗？' : '现在要不要改？'}`, 'sub'); ui.p('回家做：橡皮筋绷在空纸盒口上，两个手指捏住一处，不往下压，也不拉长，轻轻拨右边那一段。捏的地方往右挪，再听。', 'sub'); }, enter: (W, from) => stage(W, from, 'p8', { len: 45 }) },
  ];
  const sing = (W) => { if (W.auto) return; W.auto = true; W.tune = 0; const beat = 0.52; M.TUNE.forEach((n, i) => { K.later(0.5 + i * beat - 0.16, () => K.to(W, { len: M.NOTES[n].cm }, 0.13)); K.later(0.5 + i * beat, () => { W.len = M.NOTES[n].cm; W.dir = -1; pluck(W, 0.6); W.tune = i + 1; }); }); K.later(0.5 + 7.6 * beat, () => { W.auto = false; }); };
  const sound = (W, kind, lo, hi) => { K.to(W.q, { a: 1 }, 0.6); K.later(0.5, () => play(lo, 0.7, kind)); K.later(1.8, () => play(hi, 0.7, kind)); };
  K.lesson({ setup: () => { handles(); return setup(); }, gl: startGL, resize: (W, S) => { if (W && W.camOf) { K.stop(W.cam); Object.assign(W.cam, W.camOf(S.portrait)); } }, update, draw, scenes });
})();
