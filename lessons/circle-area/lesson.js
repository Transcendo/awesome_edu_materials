(() => {
  'use strict';
  const { clamp, lerp, smooth, TAU } = K, PI = Math.PI, C = Circle, FAR = 2.6, WALL = 3.3, TH = 0.02;

  /* ========== 光：下午的太阳从左上方的窗户斜照进来，傍晚换成台灯 ========== */
  const SUN = [-0.52, 0.6, 0.72], sl = Math.hypot(...SUN); SUN.forEach((v, i) => (SUN[i] = v / sl));
  const OFF = [-SUN[0] / SUN[2], -SUN[1] / SUN[2]];                    // 离桌面 1 高的东西，影子往右下方偏这么多
  const light = (dusk) => { const s = 1 - smooth(0.45, 0.86, dusk), l = smooth(0.6, 1, dusk), w = smooth(0, 0.7, dusk), day = 1 - smooth(0.4, 0.95, dusk);
    return { sunC: [2.2 * s, lerp(1.76, 1.38, w) * s, lerp(1.24, 0.72, w) * s], amb: [lerp(0.19, 0.44, day), lerp(0.16, 0.4, day), lerp(0.165, 0.41, day)], lampC: [18.5 * l, 14.3 * l, 10.6 * l], lampP: [-0.95, 1.25, 2.6], day, lamp: l, slide: [lerp(-0.25, 0.55, w), lerp(0.1, -0.1, w)] }; };

  /* ========== 镜头：俯视或斜着看桌面 ========== */
  // 一个镜头：对准桌上的 (x, y)，pitch 是从正上方往下压了多少，s 是对准处一个半径有多少像素，D 是镜头离得多远
  const camera = (v, cx, cy) => { const sa = Math.sin(v.pitch), ca = Math.cos(v.pitch), f = v.s * v.D; return { ro: [v.x, v.y - sa * v.D, ca * v.D], rr: [1, 0, 0], ru: [0, ca, sa], rf: [0, sa, -ca], f, cx, cy, s: v.s, x: v.x, y: v.y, pitch: v.pitch }; };
  const project = (c, x, y, z = 0) => { const dx = x - c.ro[0], dy = y - c.ro[1], dz = z - c.ro[2], w = Math.max(0.05, dy * c.rf[1] + dz * c.rf[2]), k = c.f / w; return { x: c.cx + dx * k, y: c.cy - (dy * c.ru[1] + dz * c.ru[2]) * k, k }; };
  const unproject = (c, px, py) => { const a = px - c.cx, b = c.cy - py, dy = c.rf[1] * c.f + c.ru[1] * b, dz = c.rf[2] * c.f + c.ru[2] * b, t = -c.ro[2] / dz; return { x: c.ro[0] + a * t, y: c.ro[1] + dy * t }; };

  /* ========== 着色器 ========== */
  const COMMON = `
uniform vec3 ro,rr,ru,rf;uniform vec4 uBox;uniform vec3 clip;uniform vec2 cen,scr;uniform float foc,soft;uniform sampler2D gobo,shade,fiber;
uniform vec3 sunC,amb,lampC,lampP,Ls;uniform vec2 off,slide,smC,smS,pan;
vec2 pix(){return uBox.xy+vec2(uv.x,1.-uv.y)*uBox.zw;}
vec3 ray(vec2 p){return rf*foc+rr*(p.x-cen.x)-ru*(p.y-cen.y);}
float sunAt(vec3 p){vec2 q=(p.xy+off*p.z-slide)/vec2(4.4,3.6)*.5+.5;vec2 e=smoothstep(vec2(0.),vec2(.05),q)*smoothstep(vec2(1.),vec2(.92),q);return max(0.,texture2D(gobo,q).r-.03)*1.03*e.x*e.y;}
float thru;
vec3 lit(vec3 p,vec3 n,float sh,float ao){vec3 c=amb*(1.-.62*ao)*(.72+.28*n.z-.18*n.y);float sn=dot(n,Ls);c+=sunC*sunAt(p)*(1.-sh)*max(sn,-sn*thru)/Ls.z;vec3 l=lampP-p;float d=dot(l,l);l/=sqrt(d);float ln=dot(n,l);c+=lampC*(1.-sh)*max(ln,-ln*thru)*exp(-max(0.,d-6.)*.13)/(d+1.);return c;}
vec3 film(vec3 c,vec2 px){float v=distance(px,cen)/length(scr);c*=1.-.55*v*v*2.2;float hi=max(c.r,max(c.g,c.b)),sd=pan.y>.5?1.:.096/(hi+.088);c*=mix(1.,sd,1.-smoothstep(pan.x*.72,pan.x*1.32,px.x));c*=mix(.30,1.,smoothstep(0.,.115,px.y/scr.y));c*=.92;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return sqrt(clamp(c,0.,1.));}
float lens(vec2 px){return 1.-smoothstep(clip.z-1.,clip.z,distance(px,clip.xy));}
`;
  const TABLE = COMMON + `
uniform sampler2D wood;uniform float day,far;
vec3 room(vec3 rd){float t=(${WALL}-ro.y)/max(rd.y,1e-4);vec3 q=ro+rd*t;float b=.085;vec2 g=vec2(q.x+.55,q.z-.16);
 float m=smoothstep(0.,b,g.y);vec2 c=abs(fract(g/vec2(1.5,1.7))-.5)*vec2(1.5,1.7);m*=1.-smoothstep(.75-.12-b,.75-.03,c.x);m*=1.-smoothstep(.85-.1-b,.85-.02,c.y);
 float leaf=smoothstep(.35,.75,noise(q.xz*2.2+3.)*.6+noise(q.xz*5.1)*.4);vec3 sky=mix(vec3(2.1,1.8,1.25),vec3(.75,.95,.32),leaf*.8);sky=mix(vec3(.045,.07,.15),sky,day);
 vec3 wall=mix(vec3(.03,.024,.022),vec3(.24,.16,.1),day)*(1.+.5*smoothstep(.02,.12,q.z)*(1.-smoothstep(.12,.2,q.z)));return mix(wall,sky,m);}
void main(){vec2 px=pix();float a=lens(px);if(a<=0.)discard;vec3 rd=ray(px);vec3 col;float t=-ro.z/min(rd.z,-1e-3);vec3 p=ro+rd*t;
 float w=t*(1.+soft*3.);vec3 bg=rd.y>1e-3&&p.y>far-.2?room(rd):vec3(0.);
 vec4 tx=texture2D(wood,vec2(p.x/8.,(p.y+3.6)/8.),soft*clamp((p.y-1.)*1.6,0.,3.2));vec3 alb=tx.rgb*tx.rgb*(.90+.20*noise(p.xy*vec2(16.,330.)));
 vec4 s=texture2D(shade,(p.xy-smC)/smS*.5+.5);float sh=clamp(s.r+s.g,0.,1.);
 vec3 n=normalize(vec3((tx.a-.5)*.10,(tx.a-.5)*.35,1.));vec3 L=lit(p,n,sh,clamp(s.b,0.,1.));col=alb*L;
 vec3 v=normalize(rd),r=vec3(v.xy,-v.z);float fr=.03+.5*pow(1.-max(-v.z,0.),4.);vec3 h=normalize(Ls-v);float gl=.55+.9*tx.a;
 col+=sunC*sunAt(p)*(1.-sh)*pow(max(dot(n,h),0.),38.)*.16*gl;if(r.y>.05)col+=room(r)*fr*gl*.6*soft*(1.-.7*sh)*smoothstep(-2.5,2.5,p.y);
 vec3 hl=normalize(normalize(lampP-p)-v);col+=lampC*pow(max(dot(n,hl),0.),60.)*.004*gl*(1.-sh);
 float edge=smoothstep(far-w*2.-soft*.05,far+w*2.+soft*.05,p.y);if(rd.z>-1e-3)edge=1.;col=mix(col,bg,edge);
 gl_FragColor=vec4(film(col,px),1.)*a;}`;
  // 一张纸：形状用“到边的距离”算，边缘自然光滑，也有厚度
  const PAPER = COMMON + `
uniform vec3 O,X,Y;uniform vec4 shp;uniform float mode,th,rot,seam,self,alpha,glow;uniform vec3 tint,back;uniform vec4 pat;uniform sampler2D disc;
float shape(vec2 p){
 if(mode<.5){vec2 c=vec2(sin(shp.x),cos(shp.x));p.x=abs(p.x);float l=length(p)-shp.y;float m=length(p-c*clamp(dot(p,c),0.,shp.y));return max(l,m*sign(c.y*p.x-c.x*p.y));}
 if(mode<1.5)return length(p)-shp.y;
 if(mode<2.5){vec2 d=abs(p)-shp.xy;return length(max(d,0.))+min(max(d.x,d.y),0.);}
 float R=1./max(shp.z,.0008);float l=length(vec2(p.x,p.y-R));float v=(dot(p,p)-2.*R*p.y)/(l+R),u=R*atan(p.x,R-p.y);vec2 d=vec2(abs(u)-shp.x,abs(v)-shp.y);return min(max(d.x,d.y),0.)+length(max(d,0.));}
vec2 hit(vec3 o,vec3 rd,vec3 N,out float t){t=dot(o-ro,N)/dot(rd,N);vec3 q=ro+rd*t-o;return vec2(dot(q,X),dot(q,Y));}
vec3 ringCol(float a,float r){vec3 c=mix(vec3(.99,.80,.42),vec3(.93,.50,.13),smoothstep(.05,.8,r));return c;}
void main(){vec2 px=pix();float a=lens(px);if(a<=0.)discard;vec3 rd=ray(px),N=cross(X,Y);float t,t2;vec2 q=hit(O,rd,N,t);float w=t*(1.+soft*clamp((O.y-1.3)*2.,0.,5.));float cs=abs(dot(normalize(rd),N));w/=mix(1.,max(cs,.2),.45);
 float d=shape(q),c=clamp(.5-d/w,0.,1.);vec2 q2=hit(O-vec3(0.,0.,th),rd,N,t2);float c2=th>0.?clamp(.5-shape(q2)/w,0.,1.)*(1.-c):0.;if(c+c2<.004)discard;
 vec3 p=ro+rd*t;bool rev=dot(N,rd)>0.;vec3 n=rev?-N:N;thru=.42;vec4 fb=texture2D(fiber,(q+rot)*.62+.5);vec3 alb=tint;float hz=1.;
 if(mode<1.5){float s=sin(rot),k=cos(rot);vec2 o=q.y*vec2(k,s)+q.x*vec2(s,-k);alb=texture2D(disc,o/shp.y*.485+.5).rgb;}
 if(mode>2.5){float R=1./max(shp.z,.0008),l=length(vec2(q.x,q.y-R)),v=(dot(q,q)-2.*R*q.y)/(l+R),u=R*atan(q.x,R-q.y),k=clamp(v/shp.y,-1.,1.);vec2 g=normalize(vec2(q.x,q.y-R));n=normalize(n*sqrt(max(1.-k*k*.92,.02))+(X*g.x+Y*g.y)*k*.96);
  float tw=sin(u*pat.x+k*2.1);n=normalize(n+(X*-g.y+Y*g.x)*tw*.32);alb*=1.10+.16*tw;if(pat.y>.5)alb=mix(alb,abs(u)>shp.x*.5?vec3(.80,.235,.17):vec3(.16,.36,.50),.92)*(.9+.14*tw);}
 alb=rev?back:alb;alb*=alb;alb*=.86+.28*fb.r;n=normalize(n+(X*(fb.g-.5)+Y*(fb.b-.5))*.30);
 if(pat.w>.5&&mode>1.5&&mode<2.5){ // 方格描图纸
  float A=alpha;vec2 g=q-shp.zw;vec3 pc=alb;float n1=pat.x;vec2 e=g*n1,i=floor(e);bool on=min(i.x,i.y)>=0.&&max(i.x,i.y)<n1;float lw=max(w*n1*.62,n1*.0016);vec2 f=abs(fract(e+.5)-.5);float ln=1.-smoothstep(lw*.6,lw*1.6,min(f.x,f.y));
  bool fu=on&&dot(i+1.,i+1.)<=n1*n1+.01,pa=on&&!fu&&dot(i,i)<n1*n1-.01;float k=pat.y;vec2 ins=abs(fract(e)-.5);float cell=1.-smoothstep(.40,.43,max(ins.x,ins.y));cell=mix(cell,1.,smoothstep(14.,30.,n1));
  if(fu){pc=mix(pc,vec3(.80,.27,.035),.95*cell*k);A=mix(A,.985,cell*k);}
  if(pa){float hs=smoothstep(.30,.42,abs(fract((g.x+g.y)*max(n1*1.5,20.))-.5));pc=mix(pc,mix(vec3(.62,.80,.86),vec3(.03,.15,.26),hs),.92*cell*k);A=mix(A,.96,cell*k);}
  pc=mix(pc,vec3(.05,.13,.20),ln*.72*pat.z);A=mix(A,1.,ln*.8*pat.z);float ar=length(g),al=(1.-smoothstep(.0035,.0035+w*1.5,abs(ar-1.)))*step(-.001,min(g.x,g.y));pc=mix(pc,vec3(.34,.03,.02),al*.9);A=mix(A,1.,al);alb=pc;c*=A;c2*=.6;}
 else {c*=alpha;c2*=alpha;}
 vec4 s=texture2D(shade,(p.xy-smC)/smS*.5+.5);float sh=clamp(s.r,0.,1.)*self;vec3 L=lit(p,n,sh,s.b*.25*self);
 vec2 l2=vec2(dot(Ls,X),dot(Ls,Y));l2/=max(length(l2),1e-3);float bw=max(w*1.3,.0075),be=(shape(q+l2*bw)-d)/bw,rim=smoothstep(-bw,-w*.2,d)*seam;if(mode>2.5)rim*=.0;
 vec3 core=vec3(.93,.80,.60);alb=mix(alb,core*(.62+.46*be),rim*.62);
 vec3 col=alb*L+glow*vec3(.9,.42,.12)*.35;vec3 side=vec3(.62,.46,.30)*lit(p,normalize(vec3(-.2,-.7,.45)),.35,s.b*.5)*.72;
 col=(col*c+side*c2)/(c+c2);gl_FragColor=vec4(film(col,px),1.)*clamp(c+c2,0.,1.)*a;}`;
  // 影子图：从正上方看，每件东西把自己的影子加进来。红：离开桌面的；绿：贴着桌面的；蓝：贴近处的暗
  const SHADE = `
uniform vec2 smC,smS,o0,x0,y0,o1,x1,y1;uniform vec4 shp;uniform float mode,b,z,op;
float cdf(float x){return smoothstep(-1.,1.,x);}
float slab(float x,float h,float k){return cdf((h-x)/k)-cdf((-h-x)/k);}
float cover(vec2 p,float k){if(mode<.5){float y=max(p.y,0.),h=y*tan(shp.x);return slab(p.x,h,k)*cdf((shp.y-length(p))/k);}if(mode<1.5)return cdf((shp.y-length(p))/k);if(mode<2.5)return slab(p.x,shp.x,k)*slab(p.y,shp.y,k);
 float R=1./max(shp.z,.0008);float l=length(vec2(p.x,p.y-R));float v=(dot(p,p)-2.*R*p.y)/(l+R),u=R*atan(p.x,R-p.y);return slab(u,shp.x,k)*slab(v,shp.y,k);}
vec2 loc(vec2 p,vec2 a,vec2 b){float d=a.x*b.y-a.y*b.x;d=abs(d)<.04?.04:d;return vec2(p.x*b.y-p.y*b.x,a.x*p.y-a.y*p.x)/d;}
void main(){vec2 p=smC+(uv*2.-1.)*smS;}`;
  const SHADE2 = SHADE.replace('void main(){vec2 p=smC+(uv*2.-1.)*smS;}', `uniform vec4 wr;void main(){vec2 p=wr.xy+uv*wr.zw;float up=smoothstep(.03,.10,z);float k=.010+z*.42;float s=cover(loc(p-o1,x1,y1),k)*op;float a=cover(loc(p-o0,x0,y0),.045+z*.9)*op*min(1.,abs(x0.x*y0.y-x0.y*y0.x)*1.5)/(1.+z*7.);gl_FragColor=vec4(s*up*.94,s*(1.-up)*.94,a,1.);}`);
  const SPRITE = COMMON + `uniform vec3 O,X,Y;uniform sampler2D img;uniform vec4 shp;uniform float alpha;
void main(){vec2 px=pix();float a=lens(px)*alpha;if(a<=0.)discard;vec3 rd=ray(px),N=cross(X,Y);float t=dot(O-ro,N)/dot(rd,N);vec3 p=ro+rd*t;vec2 q=vec2(dot(p-O,X),dot(p-O,Y))/shp.xy*.5+.5;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)discard;vec4 c=texture2D(img,q,soft*clamp((p.y-1.)*1.5,0.,3.));if(c.a<.004)discard;vec3 alb=c.rgb/c.a;alb*=alb;vec3 col=alb*lit(p,vec3(0.,0.,1.),0.,0.);gl_FragColor=vec4(film(col,px),1.)*c.a*a;}`;

  /* ---------- 只算一次的贴图 ---------- */
  const WOOD = `float tile(vec2 q,float m,float k){return mix(noise(q),noise(q-vec2(k,0.)),m);}
void main(){vec2 p=vec2(uv.x*8.,uv.y*8.);float pl=floor(p.y/1.32),yy=fract(p.y/1.32);float id=hash(vec2(pl,5.3));vec2 q=vec2(p.x+id*37.,p.y);float m=smoothstep(6.5,8.,p.x);
 float a=mix(fbm(vec2(q.x*.42,q.y*1.9+id*9.)),fbm(vec2((q.x-8.)*.42,q.y*1.9+id*9.)),m);
 float cx=yy-.5+(id-.5)*.9;float rg=abs(cx)*10.+a*5.;float ring=fract(rg);ring=smoothstep(0.,.82,ring)*(1.-smoothstep(.88,1.,ring));
 float g1=mix(fbm(vec2(q.x*1.1,q.y*34.)),fbm(vec2((q.x-8.)*1.1,q.y*34.)),m);
 float g2=tile(vec2(q.x*3.2,q.y*230.),m,8.*3.2),g3=tile(vec2(q.x*9.,q.y*120.),m,72.);
 float pore=smoothstep(.62,.95,tile(vec2(q.x*4.5+7.,q.y*175.),m,36.))*smoothstep(.35,.7,g1);
 vec3 c=mix(vec3(.560,.385,.262),vec3(.405,.255,.165),ring*.55+a*.42);c=mix(c,vec3(.300,.180,.115),g1*.46);c*=.90+.12*g2+.08*g3;c=mix(c,vec3(.185,.105,.068),pore*.42);c*=.86+.26*id;
 float gap=min(yy,1.-yy)*1.32;c*=.26+.74*smoothstep(.002,.012,gap);c*=.88+.12*smoothstep(.0,.06,gap);c*=.90+.20*mix(fbm(p*.6+11.),fbm((p-vec2(8.,0.))*.6+11.),m);
 gl_FragColor=vec4(c*1.10,clamp(.5+(g1-.5)*.5-pore*.35+(g2-.5)*.28,0.,1.));}`;
  const DISC = `void main(){vec2 p=(uv-.5)/.485;float r=length(p),a=atan(p.y,p.x);vec2 d=p/max(r,1e-4);float n=fbm(vec3(d*2.6,r*2.)+4.),f=fbm(vec3(d*26.,r*3.5)),f2=noise(vec3(d*90.,r*8.));
 float e=r+(n-.5)*.10;vec3 c=mix(vec3(.995,.880,.560),vec3(.975,.660,.250),smoothstep(.04,.55,e));c=mix(c,vec3(.900,.420,.120),smoothstep(.42,.90,e+(f-.5)*.30));c=mix(c,vec3(.80,.29,.10),smoothstep(.45,.75,f)*.30*smoothstep(.25,.85,r));c*=.95+.10*f2;
 float w=(noise(d*7.+2.)-.5)*.010+(noise(d*30.)-.5)*.006;vec3 pith=vec3(.985,.915,.770);float pi1=smoothstep(.868,.880,r+w)*(1.-smoothstep(.925,.935,r+w));c=mix(c,pith,pi1);
 vec3 red=mix(vec3(.800,.200,.150),vec3(.660,.130,.110),n),blu=mix(vec3(.130,.360,.520),vec3(.090,.260,.420),n);vec3 rm=mix(blu,red,smoothstep(-.004,.004,p.y));rm*=.90+.2*f2*f+.08*n;c=mix(c,rm,smoothstep(.927,.937,r+w));gl_FragColor=vec4(c,1.);}`;
  const FIBER = `float h(vec2 p){return fbm(p*9.)*.45+noise(p*90.)*.22+noise(p*210.)*.18+smoothstep(.72,.9,noise(vec2(p.x*22.+noise(p*9.)*9.,p.y*70.)))*.26+smoothstep(.74,.9,noise(vec2(p.x*64.,p.y*20.+noise(p*8.)*9.)))*.22;}
void main(){float e=1./512.;float a=h(uv),b=h(uv+vec2(e,0)),c=h(uv+vec2(0,e));gl_FragColor=vec4(clamp(a,0.,1.),clamp(.5+(a-b)*3.,0.,1.),clamp(.5+(a-c)*3.,0.,1.),1.);}`;
  // 铅笔和剪刀：先当成有高低的小立体算出明暗，再存成图
  const LITP = `vec3 lp(vec3 n){vec3 L=normalize(vec3(-.52,.6,.72));return vec3(.40)+vec3(.72)*max(dot(n,L),0.);}float sp(vec3 n,float k){vec3 H=normalize(normalize(vec3(-.52,.6,.72))+vec3(0,0,1));return pow(max(dot(n,H),0.),k);}`;
  const rotL = (a) => `mat2(${Math.cos(a).toFixed(5)},${Math.sin(a).toFixed(5)},${(-Math.sin(a)).toFixed(5)},${Math.cos(a).toFixed(5)})`;
  const PENCIL = (a) => LITP + `void main(){vec2 p=(uv*2.-1.)*vec2(1.,.0625);float x=p.x+1.,y=p.y/.052;vec3 c;float hw=1.;float tip=smoothstep(.05,.40,x);hw=x<.36?max((x-.02)/.34,0.):1.;float al=(1.-smoothstep(hw-.06,hw,abs(y)))*step(.02,x)*(1.-smoothstep(1.955,1.965,x));
 float ny;float ay=y;if(x<.36){ny=ay/max(hw,.05)*.95;c=mix(vec3(.90,.72,.48),vec3(.80,.58,.35),noise(vec2(x*20.,y*22.)));c=mix(vec3(.16,.15,.16),c,smoothstep(.115,.125,x));}
 else{float f=ay<-.42?-.78:ay>.42?.78:0.;ny=f+ay*.10;c=mix(vec3(.10,.36,.38),vec3(.12,.42,.42),noise(p*40.));float wv=.36+.045*abs(sin(ay*3.6));if(x<wv)c=vec3(.88,.70,.46);if(x>1.70){c=vec3(.80,.66,.42)*(.8+.3*step(.5,fract(x*38.)));ny=ay*.95;}if(x>1.83){c=vec3(.86,.45,.42);ny=ay*.95;}if(x>1.60&&x<1.64)c=vec3(.92,.80,.55);}
 vec3 n=normalize(vec3(0.,ny,sqrt(max(1.-ny*ny,.05))));n.xy=${rotL(a)}*n.xy;c=c*lp(n)+.35*sp(n,30.);gl_FragColor=vec4(clamp(c,0.,1.),1.)*al;}`;
  const SCISS = (a) => LITP + `
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float tri(vec2 p,vec2 a,vec2 b,vec2 c){vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c;vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);float s=sign(e0.x*e2.y-e0.y*e2.x);vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));return -sqrt(d.x)*sign(d.y);}
float blade(vec2 p){return tri(p,vec2(-.96,.0),vec2(.12,-.052),vec2(.12,.075))-.012;}
float el(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return (length(q)-1.)*min(r.x,r.y);}
float grip(vec2 p,out float k){float o=abs(el(p,vec2(.66,-.235),vec2(.265,.165)))-.046;float n=seg(p,vec2(.10,.02),vec2(.44,-.135))-.050;k=min(o,n);return k;}
vec4 half1(vec2 p,float s){vec2 q=vec2(p.x,p.y*s);float ca=.987,sa=.160;q=vec2(q.x*ca+q.y*sa,-q.x*sa+q.y*ca);float b=blade(q);float k,e=.004;float g=grip(q,k);vec3 n=vec3(0,0,1),c=vec3(0);float al=0.;float w=.004;
 if(b<w){float bev=smoothstep(-.030,-.018,q.y+.052*(q.x+.96)/1.08*1.);n=normalize(vec3(.03,mix(-.55,.10,bev),1.));c=mix(vec3(.60,.63,.66),vec3(.74,.76,.78),noise(vec2(q.x*5.,q.y*260.)));al=1.-smoothstep(-w,w,b);n.y*=s;}
 if(g<w){float kx,ky;grip(q+vec2(e,0),kx);grip(q+vec2(0,e),ky);vec2 gr=vec2(kx-g,ky-g)/e;float h=clamp(1.+g/.046,0.,1.);n=normalize(vec3(gr*h*1.25,sqrt(max(1.-h*h*.9,.06))));c=vec3(.78,.24,.15);float ga=1.-smoothstep(-w,w,g);al=max(al,ga);n.y*=s;}
 n.xy=${rotL(a)}*n.xy;vec3 o=c*lp(n)+(g<w?.42*sp(n,44.):.55*sp(n,18.));return vec4(clamp(o,0.,1.),1.)*al;}
void main(){vec2 p=(uv*2.-1.)*vec2(1.,.5);vec4 A=half1(p,1.),B=half1(p,-1.);float shd=1.-.45*half1(p+vec2(.012,-.016),1.).a;vec4 c=B*vec4(vec3(shd),1.);c=A+c*(1.-A.a);float r=length(p-vec2(.02,.0));float sc=1.-smoothstep(.030,.034,r);vec3 sn=normalize(vec3((p-vec2(.02,0.))/.034*.8,.7));sn.xy=${rotL(a)}*sn.xy;vec3 s3=vec3(.70,.62,.46)*lp(sn)+.5*sp(sn,20.);s3*=1.-.5*(1.-smoothstep(.003,.006,abs(p.y-p.x*.6+.012)));c=mix(c,vec4(s3,1.),sc);gl_FragColor=c;}`;

  // 窗光的形状：两列三行的窗格，加上窗外的树叶。画好再糊一糊
  const goboCanvas = () => { const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.save(); x.transform(1, 0.10, -0.42, 1, 160, -8); x.fillStyle = '#fff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) x.fillRect(66 + i * 142, 20 + j * 222, 130, 208); x.restore();
    const r = K.rng(12); x.fillStyle = '#000'; for (let k = 0; k < 34; k++) { const px = 300 + r() * 210, py = 20 + r() * 190 + (px - 300) * 0.15, a = r() * TAU, l = 14 + r() * 18; x.globalAlpha = 0.75; x.beginPath(); x.ellipse(px, py, l, l * 0.36, a, 0, TAU); x.fill(); } x.globalAlpha = 1;
    const im = x.getImageData(0, 0, n, n), d = im.data; let a = new Float32Array(n * n), b = new Float32Array(n * n); for (let i = 0; i < n * n; i++) a[i] = d[i * 4]; const blur = (R) => { for (let k = 0; k < 2; k++) { for (let y = 0; y < n; y++) { let s = 0; for (let i = -R; i <= R; i++) s += a[y * n + clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { b[i * n + y] = s / (2 * R + 1); s += a[y * n + Math.min(n - 1, i + R + 1)] - a[y * n + Math.max(0, i - R)]; } } const t = a; a = b; b = t; } }; blur(5); blur(4); blur(4); for (let i = 0; i < n * n; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = a[i]; x.putImageData(im, 0, 0); return c; };

  /* ========== 把一堆纸片画出来 ========== */
  const MODE = { sec: 0, disc: 1, box: 2, band: 3 }, CREAM = [0.965, 0.905, 0.79], hexv = (h) => K.hex(h).map((v) => v / 255);
  // 平放的东西：a 是朝向（从正上方起，顺时针），tilt 是绕自己的长轴侧过来多少
  const frame = (a, tilt = 0) => { const s = Math.sin(a), c = Math.cos(a), k = Math.cos(tilt); return { X: [c * k, -s * k, Math.sin(tilt)], Y: [s, c, 0] }; };
  const sector = (p, half, phi, more) => ({ k: 'sec', O: [p.x, p.y, p.z], ...frame(p.a, p.tilt), shp: [half, 1, 0, 0], rot: phi, th: TH, ...more });
  const box = (x, y, z, hx, hy, tint, more) => ({ k: 'box', O: [x, y, z], ...frame((more && more.a) || 0, more && more.tilt), shp: [hx, hy, 0, 0], tint, th: 0.012, ...more });
  // 形状的外框（自己的坐标），用来算画多大一块；outline 给没有 WebGL 时用
  const outline = (it, fine) => { const [p, q, r] = it.shp; if (it.k === 'box') return [[-p, -q], [p, -q], [p, q], [-p, q]]; if (it.k === 'disc') return fine ? Array.from({ length: 72 }, (_, i) => [q * Math.cos(i * TAU / 72), q * Math.sin(i * TAU / 72)]) : [[-q, -q], [q, -q], [q, q], [-q, q]];
    if (it.k === 'sec') { if (!fine) { const s = Math.sin(p); return [[-s, 0], [s, 0], [s, 1], [-s, 1]]; } const m = Math.max(2, Math.ceil(p / 0.05)), a = [[0, 0]]; for (let i = 0; i <= m; i++) { const g = -p + (2 * p * i) / m; a.push([Math.sin(g), Math.cos(g)]); } return a; }
    const R = 1 / Math.max(r, 0.0008), m = fine ? 40 : 16, a = [], b = []; for (let i = 0; i <= m; i++) { const g = (-p + (2 * p * i) / m) / R, s = Math.sin(g), c = 2 * Math.sin(g / 2) ** 2; a.push([(R + q) * s, R * c - q * Math.cos(g)]); b.push([(R - q) * s, R * c + q * Math.cos(g)]); } return a.concat(b.reverse()); };
  const at3 = (it, p, dz = 0) => [it.O[0] + it.X[0] * p[0] + it.Y[0] * p[1], it.O[1] + it.X[1] * p[0] + it.Y[1] * p[1], it.O[2] + it.X[2] * p[0] + it.Y[2] * p[1] - dz];
  const lift = (z) => smooth(0.03, 0.1, z);

  let GLX = null;                                                        // 着色器和贴图
  const makeGLX = (G) => { const gl = G.gl, ex = gl.getExtension('EXT_texture_filter_anisotropic'), aniso = (t, mirror) => { gl.bindTexture(gl.TEXTURE_2D, t); if (ex) gl.texParameterf(gl.TEXTURE_2D, ex.TEXTURE_MAX_ANISOTROPY_EXT, 8); if (mirror) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); } return t; };
    const N = 1024, shade = G.tex(null, N, N, false), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, shade); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shade, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { G, gl, N, shade, fb, wood: aniso(G.bake(WOOD, 2048, 2048), true), disc: aniso(G.bake(DISC, 2048, 2048)), fiber: aniso(G.bake(FIBER, 512, 512), true), gobo: G.tex(goboCanvas(), 512, 512), pencil: aniso(G.bake(PENCIL(PROPS.pencil.a), 1024, 64)), sciss: aniso(G.bake(SCISS(PROPS.sciss.a), 1024, 512)), table: G.prog(TABLE), paper: G.prog(PAPER), shadeP: G.prog(SHADE2), sprite: G.prog(SPRITE) }; };
  // 桌上的小东西。a 是从正右方起逆时针转了多少
  const PROPS = { pencil: { a: 0.42, hx: 0.86, hy: 0.86 / 16 }, sciss: { a: 2.55, hx: 0.62, hy: 0.31 } };

  const quad = (X, P, r, vals) => { const G = X.G; G.set(P, { ...vals, uBox: [r.x, r.y, r.w, r.h], uRect: [(r.x / G.w) * 2 - 1, 1 - ((r.y + r.h) / G.h) * 2, (r.w / G.w) * 2, (r.h / G.h) * 2] }); X.gl.drawArrays(X.gl.TRIANGLE_STRIP, 0, 4); };
  const boxOf = (cam, it, S, clip) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of outline(it)) for (const dz of [0, it.th || 0]) { const q = at3(it, p, dz), s = project(cam, q[0], q[1], q[2]); a = Math.min(a, s.x); b = Math.min(b, s.y); c = Math.max(c, s.x); d = Math.max(d, s.y); } const L = clip ? clip[0] - clip[2] : 0, T = clip ? clip[1] - clip[2] : 0, R = clip ? clip[0] + clip[2] : S.w, B = clip ? clip[1] + clip[2] : S.h; a = Math.max(a - 3, L); b = Math.max(b - 3, T); c = Math.min(c + 3, R); d = Math.min(d + 3, B); return c > a && d > b ? { x: a, y: b, w: c - a, h: d - b } : null; };

  const shadowPass = (X, items, L, cam, S) => { const { gl, G } = X; let x0 = 9e9, y0 = 9e9, x1 = -9e9, y1 = -9e9; const off = OFF, list = [];
    for (const it of items) { if (it.noShade || (it.alpha !== undefined && it.alpha < 0.02)) continue; let a = 9e9, b = 9e9, c = -9e9, d = -9e9, zm = 0; for (const p of outline(it)) { const q = at3(it, p); a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); zm += q[2] / 4; } zm = Math.max(0, Math.min(it.k === 'band' ? it.O[2] : zm, 1.5)); for (const p of outline(it)) { const q = at3(it, p), z = Math.max(0, q[2]), X1 = q[0] + off[0] * z, Y1 = q[1] + off[1] * z; a = Math.min(a, X1); b = Math.min(b, Y1); c = Math.max(c, X1); d = Math.max(d, Y1); } const k = 0.06 + zm * 0.95, sk = (v) => [v[0] + off[0] * v[2], v[1] + off[1] * v[2]]; a -= k; b -= k; c += k; d += k; list.push({ it, wr: [a, b, c - a, d - b], z: zm, sh: [sk(it.O), sk(it.X), sk(it.Y)] }); x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); }
    const A = unproject(cam, 0, S.h), B = unproject(cam, S.w, S.h), T = unproject(cam, S.w, 0); if (!list.length) { x0 = y0 = -1; x1 = y1 = 1; } x0 = Math.max(x0, Math.min(A.x, B.x) - 0.6); x1 = Math.min(x1, Math.max(B.x, T.x) + 0.6); y0 = Math.max(y0, A.y - 0.5); if (cam.pitch < 0.4) y1 = Math.min(y1, T.y + 0.5); if (x1 <= x0) x1 = x0 + 1; if (y1 <= y0) y1 = y0 + 1;
    const smC = [(x0 + x1) / 2, (y0 + y1) / 2], smS = [(x1 - x0) / 2 + 0.02, (y1 - y0) / 2 + 0.02]; gl.bindFramebuffer(gl.FRAMEBUFFER, X.fb); gl.viewport(0, 0, X.N, X.N); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (const { it, wr, z, sh } of list) { G.set(X.shadeP, { uRect: [(wr[0] - smC[0]) / smS[0], (wr[1] - smC[1]) / smS[1], wr[2] / smS[0], wr[3] / smS[1]], wr, smC, smS, o0: [it.O[0], it.O[1]], x0: [it.X[0], it.X[1]], y0: [it.Y[0], it.Y[1]], o1: sh[0], x1: sh[1], y1: sh[2], shp: it.shp, mode: MODE[it.k], z: it.up ? Math.max(0.1, z) : it.bz === undefined ? z : it.bz, op: it.alpha === undefined ? 1 : it.alpha }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); return { smC, smS }; };

  const common = (X, cam, L, sm, W, S, clip) => ({ ro: cam.ro, rr: cam.rr, ru: cam.ru, rf: cam.rf, foc: cam.f, cen: [cam.cx, cam.cy], scr: [S.w, S.h], clip: clip || [0, 0, 1e6], soft: clamp((cam.pitch - 0.3) * 1.6), gobo: X.gobo, shade: X.shade, fiber: X.fiber, sunC: L.sunC, amb: L.amb, lampC: L.lampC.map((v) => v * (1 + 1.4 * W.wide + 4.8 * W.wide * W.wide)), lampP: [L.lampP[0] + W.spot + W.lampX, L.lampP[1] - 1.55 * W.wide, L.lampP[2] + 1.7 * W.wide], Ls: SUN, off: OFF, slide: L.slide, smC: sm.smC, smS: sm.smS, pan: S.panel ? [S.panel.w, 0.12] : [-1, 1] });
  const drawGL = (X, items, props, cam, W, S, L, sm, clip) => { const { gl, G } = X, cm = common(X, cam, L, sm, W, S, clip); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    quad(X, X.table, clip ? { x: clip[0] - clip[2], y: clip[1] - clip[2], w: 2 * clip[2], h: 2 * clip[2] } : { x: 0, y: 0, w: S.w, h: S.h }, { ...cm, wood: X.wood, day: L.day, far: FAR + 9 * (1 - smooth(0.25, 0.7, cam.pitch)) });
    if (props.length && !clip) { G.set(X.sprite, cm); for (const p of props) { const d = { ...PROPS[p.k], ...(p.a === undefined ? {} : { a: p.a }) }, it = { k: 'box', O: [p.x, p.y, p.z || 0.03], ...frame(PI / 2 - d.a), shp: [d.hx, d.hy, 0, 0], th: 0 }; const Xv = [Math.cos(d.a), Math.sin(d.a), 0], Yv = [-Math.sin(d.a), Math.cos(d.a), 0]; it.X = Xv; it.Y = Yv; const r = boxOf(cam, it, S); if (r) quad(X, X.sprite, r, { O: it.O, X: Xv, Y: Yv, shp: it.shp, img: X[p.k], alpha: 1, gobo: X.gobo, shade: X.shade, fiber: X.fiber }); } }
    G.set(X.paper, { ...cm, disc: X.disc, back: CREAM }); const tex = { gobo: X.gobo, shade: X.shade, fiber: X.fiber, disc: X.disc };
    for (const it of items) { if (it.alpha !== undefined && it.alpha < 0.01) continue; const r = boxOf(cam, it, S, clip); if (r) quad(X, X.paper, r, { ...tex, O: it.O, X: it.X, Y: it.Y, shp: it.shp, mode: MODE[it.k], th: it.th || 0, rot: it.rot === undefined ? PI / 2 : it.rot, seam: it.seam === undefined ? 1 : it.seam, self: it.up ? 0 : (it.self === undefined ? 1 : it.self) * (1 - lift(it.O[2])), alpha: it.alpha === undefined ? 1 : it.alpha, glow: it.glow || 0, tint: it.tint || CREAM, pat: it.pat || [0, 0, 0, 0] }); } };

  /* ---------- 没有 WebGL 时的简版：平涂的纸和木桌 ---------- */
  const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(clamp(v) * 255)).join(',')},${a})`;
  const draw2D = (c, items, cam, W, S, L, clip) => { const k = lerp(0.76, 1, L.day); c.save(); if (clip) { c.beginPath(); c.arc(clip[0], clip[1], clip[2], 0, TAU); c.clip(); }
    const g = c.createLinearGradient(0, 0, S.w, S.h); g.addColorStop(0, css([0.3 * k, 0.19 * k, 0.11 * k])); g.addColorStop(0.55, css([0.62 * k, 0.42 * k, 0.26 * k])); g.addColorStop(1, css([0.46 * k, 0.3 * k, 0.18 * k])); c.fillStyle = g; c.fillRect(0, 0, S.w, S.h); c.strokeStyle = 'rgba(40,22,10,.35)'; c.lineWidth = 1.5; for (let y = -3; y < 3; y++) { const p = project(cam, W.spot - 6, y * 1.18 + 0.4), q = project(cam, W.spot + 6, y * 1.18 + 0.4); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
    if (S.panel && !clip) { const h = c.createLinearGradient(0, 0, S.panel.w * 1.4, 0); h.addColorStop(0, 'rgba(22,12,6,.72)'); h.addColorStop(0.7, 'rgba(22,12,6,.6)'); h.addColorStop(1, 'rgba(22,12,6,0)'); c.fillStyle = h; c.fillRect(0, 0, S.panel.w * 1.4, S.h); }
    const path = (it, sh, z = 1) => { const o = outline(it, true); c.beginPath(); o.forEach((p, i) => { const q = at3(it, z === 1 ? p : [p[0] * z, p[1] * z]), s = sh ? project(cam, q[0] + OFF[0] * (q[2] + 0.02), q[1] + OFF[1] * (q[2] + 0.02), 0) : project(cam, q[0], q[1], q[2]); i ? c.lineTo(s.x, s.y) : c.moveTo(s.x, s.y); }); c.closePath(); };
    c.fillStyle = 'rgba(35,18,8,.22)'; for (const it of items) if (!it.noShade && !(it.alpha < 0.3)) { path(it, true); c.fill(); }
    for (const it of items) { const a = it.alpha === undefined ? 1 : it.alpha; if (a < 0.02) continue; c.globalAlpha = a; const [pO, pX, pY] = [[0, 0], [0.1, 0], [0, 0.1]].map((v) => { const q = at3(it, v); return project(cam, q[0], q[1], q[2]); }), N = (pX.y - pO.y) * (pY.x - pO.x) - (pX.x - pO.x) * (pY.y - pO.y); path(it);
      if (N < 0) { c.fillStyle = css(CREAM.map((v) => v * k)); c.fill(); } else if (it.k === 'sec' || it.k === 'disc') { const o = project(cam, it.O[0], it.O[1], it.O[2]), r = it.shp[1] * o.k, up = Math.sin(it.rot === undefined ? 1 : it.rot) > 0, G = c.createRadialGradient(o.x, o.y, 0, o.x, o.y, Math.max(1, r)), rim = (u) => (u ? [0.77, 0.2, 0.15] : [0.13, 0.34, 0.5]).map((v) => v * k); G.addColorStop(0, css([k, 0.88 * k, 0.56 * k])); G.addColorStop(0.5, css([0.97 * k, 0.66 * k, 0.26 * k])); G.addColorStop(0.87, css([0.9 * k, 0.44 * k, 0.13 * k])); c.fillStyle = css(rim(up)); c.fill(); if (it.k === 'disc') { c.fillStyle = css(rim(false)); c.beginPath(); for (let i = 0; i <= 40; i++) { const g = PI + (PI * i) / 40, s = project(cam, it.O[0] + it.shp[1] * Math.cos(g), it.O[1] + it.shp[1] * Math.sin(g), it.O[2]); i ? c.lineTo(s.x, s.y) : c.moveTo(s.x, s.y); } c.closePath(); c.fill(); } path(it, false, 0.93); c.fillStyle = css([0.98 * k, 0.9 * k, 0.76 * k]); c.fill(); path(it, false, 0.88); c.fillStyle = G; c.fill(); path(it); if (it.k !== 'disc' && it.seam !== 0) { c.strokeStyle = 'rgba(120,60,20,.5)'; c.lineWidth = 1; c.stroke(); } }
      else { c.fillStyle = css((it.tint || CREAM).map((v) => v * k)); c.fill(); c.strokeStyle = 'rgba(110,70,35,.45)'; c.lineWidth = 1; c.stroke(); if (it.pat && it.pat[3]) sheet2D(c, it, cam); } }
    c.globalAlpha = 1; c.restore(); };
  const sheet2D = (c, it, cam) => { const n = it.pat[0], P = (x, y) => project(cam, it.O[0] + it.shp[2] + x, it.O[1] + it.shp[3] + y, it.O[2]); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const full = (i + 1) ** 2 + (j + 1) ** 2 <= n * n, part = !full && i * i + j * j < n * n, a = P(i / n, j / n), b = P((i + 1) / n, (j + 1) / n); if (full || part) { c.fillStyle = full ? 'rgba(226,120,40,.75)' : 'rgba(60,110,140,.5)'; c.fillRect(a.x + 0.5, b.y + 0.5, b.x - a.x - 1, a.y - b.y - 1); } } };

  /* ========== 这节课里有什么 ========== */
  const INK = '#fff0d4', RED = '#e0604a', BLUE = '#6fa9cf', SPOT = 7.2, RINGS = 18, MAXN = 128;
  const num = (v) => (Math.round(v * 10) / 10).toString(), guessed = () => { const g = K.mem('guess'); return g == null ? null : g; };

  /* ---------- 剪开的圆：换份数时，每块从原来的位置再裂开（或并拢） ---------- */
  const sub = (p, n, N, j) => { const q = N / n, c = j % q; return q === 1 ? p : { ...p, a: p.a - ((c + 0.5) / q - 0.5) * (TAU / n) }; };
  const piece = (W, j, N, t) => sub(C.pose(Math.floor(j / (N / W.n)), W.n, t), W.n, N, j);
  const current = (W) => { const N = W.drawN, out = []; for (let j = 0; j < N; j++) { let p = piece(W, j, N, W.t); if (W.ck.e < 1 && W.from.length === N) { const a = W.from[j], e = K.ease.io(clamp(W.ck.e * 1.5 - 0.5 * Math.abs((j % (N / 2)) / (N / 2) - 0.5) * 2)), b = Math.sin(PI * e); p = { x: lerp(a.x, p.x, e), y: lerp(a.y, p.y, e), a: lerp(a.a, p.a, e), z: lerp(a.z, p.z, e) + 0.2 * b, tilt: lerp(a.tilt, p.tilt, e) + 0.25 * b * (j % 2 ? 1 : -1), up: p.up }; } out.push(p); } return out; };
  const setN = (W, n, quick) => { if (n === W.n) return; const N = Math.max(n, W.drawN), cur = current(W), q = N / W.drawN, from = []; for (let j = 0; j < N; j++) from.push(sub(cur[Math.floor(j / q)], W.drawN, N, j)); W.from = from; W.drawN = N; W.n = n; W.ck.e = 0; if (quick) { K.stop(W.ck); W.ck.e = 1; W.drawN = n; return; } K.to(W.ck, { e: 1 }, 1.05, () => { W.drawN = W.n; }, K.ease.lin); };

  // 把纸摆成某个样子：直接打开这一页就立刻摆好；从别的页翻过来，就让它自己走过去
  const arrange = (W, t, n, from) => { W.tt = t; if (from === undefined || from < 0) { W.t = t; if (n) setN(W, n, true); } else if (n) setN(W, n); };

  /* ---------- 镜头怎么取景 ---------- */
  const area = (W, S) => { const s = S.safe, r = W.scene.rail ? (S.portrait ? 3.1 : 3.6) * S.rem : 0; return { x: s.x, y: s.y, w: s.w, h: Math.max(60, s.h - r) }; };
  const wish = (W, S) => { const v = W.scene.view(W, S), a = area(W, S); return { x: v.x, y: v.y, pitch: v.pitch || 0, D: v.D || 7, z: Math.log(Math.min(a.w / v.w, a.h / v.h)), cx: a.x + a.w / 2 + (v.dx || 0) * a.w, cy: a.y + a.h / 2 + (v.dy || 0) * a.h }; };
  const move = (W, sec = 1.7) => { W.camFrom = { ...W.cam }; W.camE = 0; K.to(W, { camE: 1 }, sec, null, K.ease.io); };
  const show = (W, o, delay = 0.55) => { const off = {}, on = {}; for (const k in W.o) { if (o[k]) on[k] = o[k]; else off[k] = 0; } K.to(W.o, off, 0.4); K.later(delay, () => K.to(W.o, on, 0.8, null, K.ease.out)); };

  /* ---------- 绳子和珠子：把手里的拆开动作交给一颗珠子 ---------- */
  const railGeo = (W, S) => { const s = S.safe; if (((W.o.rail > 0.02 && W.railS) || W.scene).rail === 'coverT' && W.view) { const c = camera(W.view, W.view.cx, W.view.cy), a = project(c, -PI / 2, 0), b = project(c, PI / 2, 0); return { x0: a.x, w: b.x - a.x, y: s.y + s.h - (S.portrait ? 1.35 : 1.5) * S.rem, r: Math.max(13, 0.62 * S.rem) }; } const w = Math.min(s.w * (S.portrait ? 0.66 : 0.62), 26 * S.rem), x0 = s.x + s.w / 2 - w / 2; return { x0, w, y: s.y + s.h - (S.portrait ? 1.35 : 1.5) * S.rem, r: Math.max(13, 0.62 * S.rem) }; };
  const rail = (c, W, S, v, a, icons) => { const g = railGeo(W, S), r = g.r; c.save(); c.globalAlpha = a; c.lineCap = 'round'; c.strokeStyle = 'rgba(25,12,4,.45)'; c.lineWidth = r * 0.3; c.beginPath(); c.moveTo(g.x0, g.y + r * 0.45); c.lineTo(g.x0 + g.w, g.y + r * 0.45); c.stroke(); c.strokeStyle = '#e8d3a8'; c.lineWidth = r * 0.22; c.beginPath(); c.moveTo(g.x0 - r, g.y); c.lineTo(g.x0 + g.w + r, g.y); c.stroke(); c.strokeStyle = 'rgba(120,80,40,.5)'; c.lineWidth = 1; c.beginPath(); for (let x = g.x0 - r; x < g.x0 + g.w + r; x += r * 0.42) { c.moveTo(x, g.y + r * 0.1); c.lineTo(x + r * 0.16, g.y - r * 0.1); } c.stroke();
    const y = g.y, q = r * 1.15, xl = g.x0 - r * 3, xr = g.x0 + g.w + r * 3.7; icons(c, xl, xr, y, q); const x = g.x0 + g.w * v; c.fillStyle = 'rgba(25,12,4,.4)'; c.beginPath(); c.ellipse(x + r * 0.45, y + r * 0.62, r * 1.05, r * 0.85, 0.2, 0, TAU); c.fill(); const m = c.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.05, x, y, r * 1.02); m.addColorStop(0, '#fff0dc'); m.addColorStop(0.16, '#ec8f6d'); m.addColorStop(0.5, '#c24a30'); m.addColorStop(1, '#6d1f16'); c.fillStyle = m; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore(); };
  const icoBack = (c, f) => { c.save(); c.shadowColor = 'rgba(20,8,0,.6)'; c.shadowBlur = 6 * K.S.dpr; c.shadowOffsetX = c.shadowOffsetY = 2 * K.S.dpr; f(); c.restore(); };
  const icoCircle = (c, x, y, q) => { icoBack(c, () => { c.fillStyle = '#fbe6bd'; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); }); c.fillStyle = '#eda044'; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); c.lineWidth = q * 0.22; c.strokeStyle = '#c23c2c'; c.beginPath(); c.arc(x, y, q * 0.9, PI, TAU); c.stroke(); c.strokeStyle = '#2f6b94'; c.beginPath(); c.arc(x, y, q * 0.9, 0, PI); c.stroke(); };
  const icoRow = (c, x, y, q) => { icoBack(c, () => { c.fillStyle = '#fbe6bd'; c.fillRect(x - q * 1.45, y - q * 0.75, q * 2.9, q * 1.5); }); c.fillStyle = '#eda044'; c.fillRect(x - q * 1.35, y - q * 0.5, q * 2.7, q); c.fillStyle = '#c23c2c'; c.fillRect(x - q * 1.35, y - q * 0.5, q * 2.7, q * 0.2); c.fillStyle = '#2f6b94'; c.fillRect(x - q * 1.35, y + q * 0.3, q * 2.7, q * 0.2); };
  const icoTri = (c, x, y, q) => { icoBack(c, () => { c.fillStyle = '#fbe6bd'; c.beginPath(); c.moveTo(x, y - q * 0.95); c.lineTo(x + q * 1.85, y + q * 0.72); c.lineTo(x - q * 1.85, y + q * 0.72); c.fill(); }); c.fillStyle = '#eda044'; c.beginPath(); c.moveTo(x, y - q * 0.7); c.lineTo(x + q * 1.42, y + q * 0.58); c.lineTo(x - q * 1.42, y + q * 0.58); c.fill(); };

  // 摊平以前只画一个问号，不把答案漏出来；摊平了再换成三角形
  const icoGuess = (c, x, y, q, e) => { const a = c.globalAlpha; if (e < 1) { c.globalAlpha = a * (1 - e); icoBack(c, () => { c.fillStyle = '#fbe6bd'; c.beginPath(); c.arc(x - q * 0.7, y, q, 0, TAU); c.fill(); }); c.fillStyle = '#7a3420'; c.font = `${q * 1.5}px KeKai, "Kaiti SC", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x - q * 0.7, y + q * 0.08); } if (e > 0) { c.globalAlpha = a * e; if (K.S.portrait) icoTri(c, x - q * 0.4, y, q * 0.84); else icoTri(c, x, y, q); } c.globalAlpha = a; };

  /* ---------- 蜡笔线：贴着桌面或纸面画 ---------- */
  const crayon = (c, cam, pts, color, w, a, z = 0) => { if (a < 0.01 || pts.length < 2) return; c.save(); c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => { const s = project(cam, p[0], p[1], z); i ? c.lineTo(s.x, s.y) : c.moveTo(s.x, s.y); }); c.stroke(); c.restore(); };
  const arc = (x, y, r, a, b, m = 64) => Array.from({ length: m + 1 }, (_, i) => { const g = a + ((b - a) * i) / m; return [x + r * Math.cos(g), y + r * Math.sin(g)]; });
  const tags = {}, tag = (cam, id, text, x, y, op, o = {}) => { if (op < 0.02) return; const s = project(cam, x, y, o.z || 0); if (o.color && !tags[id]) { tags[id] = 1; K.tag(id, text, 0, 0, { op: 0 }); const e = [...document.querySelectorAll('#tags span')].pop(); if (e) e.className = 'dark'; } K.tag(id, text, s.x + (o.px || 0), s.y + (o.py || 0), { op, color: o.color || INK, ...o }); };

  /* ---------- 对折三次：每块沿折痕翻过来 ---------- */
  const folded = (i, f) => { const h = PI / 8, phi = (i + 0.5) * 2 * h, e = [0, 1, 2].map((k) => PI * K.ease.io(clamp(f - k))); let O = [0, 0, 0.004], Y = [Math.cos(phi), Math.sin(phi), 0], Xv = [Math.sin(phi), -Math.cos(phi), 0], z = 0;
    const turn = (u, th) => { const s = Math.sin(th), c = Math.cos(th), r = (v) => { const d = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]; return [v[0] * c + (u[1] * v[2] - u[2] * v[1]) * s + u[0] * d * (1 - c), v[1] * c + (u[2] * v[0] - u[0] * v[2]) * s + u[1] * d * (1 - c), v[2] * c + (u[0] * v[1] - u[1] * v[0]) * s + u[2] * d * (1 - c)]; }; Y = r(Y); Xv = r(Xv); };
    let g = phi / (2 * h); if (g > 4) { turn([1, 0, 0], -e[0]); z += 0.012 * e[0] / PI; g = 8 - g; } if (g > 2) { turn([0, 1, 0], e[1]); z += 0.024 * e[1] / PI; g = 4 - g; } if (g > 1) { turn([Math.SQRT1_2, Math.SQRT1_2, 0], e[2]); z += 0.048 * e[2] / PI; } O = [0, 0, 0.004 + z]; return { k: 'sec', O, X: Xv, Y, shp: [h, 1, 0, 0], rot: phi, th: 0.008, self: smooth(0.93, 1, Math.abs(Xv[0] * Y[1] - Xv[1] * Y[0])) }; };

  /* ---------- 每一帧桌上有哪些东西 ---------- */
  const collect = (W) => { const it = [], o = W.o, props = [];
    // 大方纸：四张小方纸垫在圆下面
    if (o.big > 0.01) for (let k = 0; k < 4; k++) { const sx = k % 2 ? 1 : -1, sy = k < 2 ? 1 : -1, e = clamp(o.big * 1.5 - k * 0.14), d = 1 - K.ease.out(e); it.push(box(sx * (0.5 + d * 1.6), sy * (0.5 + d * 1.1), 0.004, 0.496, 0.496, [0.70, 0.80, 0.74], { alpha: clamp(e * 3), th: 0.01 })); }
    // 圆纸，或者剪开的小块
    if (o.paper > 0.01 && W.quarter > 0.004) { for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2, d = k ? K.ease.io(W.quarter) : 0; it.push(sector({ x: Math.cos(a) * d * 1.7, y: Math.sin(a) * d * 1.7, z: 0.022 + 0.2 * Math.sin(PI * d), a: PI / 2 - a, tilt: 0 }, PI / 4, a, { seam: Math.max(W.quarter, o.seam), alpha: o.paper * (k ? 1 - smooth(0.55, 1, d) : 1) })); } }
    else if (o.paper > 0.01) { if (W.t < 0.002 && W.o.seam < 0.02) it.push({ k: 'disc', O: [0, 0, 0.022], ...frame(0), shp: [0, 1, 0, 0], rot: PI / 2, th: TH, alpha: o.paper }); else { const ps = current(W), N = W.drawN, h = PI / N, sm = Math.max(0.0, o.seam) * (N > 64 ? 0.55 : 1); ps.forEach((p, j) => it.push(sector({ ...p, z: p.z + 0.022 }, h, ((j + 0.5) * TAU) / N, { seam: sm, alpha: o.paper }))); } }
    if (o.stick > 0.01) W.st.forEach((s, i) => { if (s.e <= 0.01) return; const q = C.cells[i], e = s.e, z = 0.045 + 0.55 * (1 - e) ** 2 + 0.02 * Math.sin(e * PI); it.push(box(q.x, q.y, z, 0.1635, 0.1635, i % 2 ^ (Math.floor(i / 6) % 2) ? [0.94, 0.90, 0.80] : [0.88, 0.85, 0.76], { alpha: clamp(e * 2.5) * 0.93 * o.stick, tilt: 0.7 * (1 - e) * (i % 2 ? 1 : -1), a: 0.4 * (1 - e) * (i % 3 - 1), up: 1 })); });
    if (o.pile > 0.01) for (let i = 0; i < 6; i++) it.push(box(1.46 + 0.02 * ((i * 7) % 3 - 1), -0.80 + 0.018 * ((i * 5) % 3 - 1), 0.012 + i * 0.014, 0.1635, 0.1635, i % 2 ? [0.94, 0.90, 0.80] : [0.88, 0.85, 0.76], { alpha: o.pile, a: 0.22 + ((i * 11) % 5 - 2) * 0.07 }));
    if (o.unit > 0.01) it.push(box(0.5, 0.5, 0.05 + 0.4 * (1 - o.unit), 0.497, 0.497, [0.70, 0.80, 0.74], { alpha: 0.86 * o.unit, up: 1 }));
    if (o.tilt > 0.01) it.push(box(0, 0, 0.05 + 0.4 * (1 - o.tilt), 0.7071, 0.7071, [0.96, 0.92, 0.82], { a: PI / 4, alpha: 0.86 * o.tilt, up: 1 }));
    if (o.count > 0.01) { const v = W.guess, m = Math.ceil(v - 1e-6); for (let k = 0; k < m; k++) { const w = Math.min(1, v - k); it.push(box(-2.06 + k * 1.04 + w / 2, -1.82, 0.016, w / 2 - 0.003, 0.497, [0.70, 0.80, 0.74], { alpha: o.count })); } }
    if (o.sheet > 0.01) { const d = 1 - K.ease.out(o.sheet); it.push(box(0.5 + d * 0.5, 0.5 + d * 1.4, 0.034 + 0.3 * d, 0.625, 0.625, [0.95, 0.945, 0.90], { alpha: 0.62, a: 0, up: 1, pat: [W.grid, W.ink, 1, 1], tilt: 0.12 * d, shpz: 1 })); const s = it[it.length - 1]; s.shp = [0.625, 0.625, -0.5, -0.5]; }
    if (o.cover > 0.01 && W.cover > 0.004) { const v = W.cover, x0 = -PI / 2; for (let k = 0; k < Math.ceil(v); k++) { const w = Math.min(1, v - k); it.push(box(x0 + k + w / 2, 0, 0.05 + (w < 1 && k < 3 ? 0.02 : 0), w / 2 - 0.004, 0.5, k === 3 ? hexv('#ffcf6e') : [0.70, 0.80, 0.74], { alpha: (k === 3 ? 1 : 0.55) * o.cover, up: 1 })); } }
    if (o.rings > 0.01) for (let k = 1; k <= RINGS; k++) { const r = C.ring(k, RINGS, W.u), f = (k - 1) / (RINGS - 1), c = [lerp(0.99, 0.90, f), lerp(0.84, 0.43, f), lerp(0.50, 0.12, f)]; it.push({ k: 'band', O: [W.spot, -r.rho, 0.03 + 0.10 * Math.sin(PI * r.u) * r.rho], ...frame(0), shp: [r.len / 2 - 0.004, r.w * 0.49, r.bend, 0], tint: c, th: 0, seam: 0, alpha: o.rings, pat: [2 * PI / 0.075, k === RINGS ? 1 : 0, 0, 0] }); }
    if (o.twin > 0.01) it.push({ k: 'disc', O: [3.45, 0, 0.022], ...frame(0), shp: [0, 2, 0, 0], rot: PI / 2, th: TH, alpha: o.twin });
    if (o.four > 0.01) for (let k = 0; k < 4; k++) { const e = clamp(o.four * 1.6 - k * 0.15), i = k % 2, j = k >> 1; it.push(box(3.45 + 0.5 + i, 0.5 + j, 0.05 + 0.5 * (1 - e), 0.494, 0.494, [0.70, 0.80, 0.74], { alpha: 0.86 * clamp(e * 2), up: 1 })); }
    if (o.fold > 0.01 && W.crease < 0.01) it.push({ k: 'disc', O: [0, 0, 0.01], ...frame(0), shp: [0, 1, 0, 0], rot: PI / 2, th: 0.01, alpha: o.fold }); else if (o.fold > 0.01) { const qs = Array.from({ length: 8 }, (_, i) => folded(i, W.fold)), hi = Math.max(...qs.map((q) => q.O[2] + 0.18 * Math.max(0, q.Y[2]))); qs.forEach((q) => { q.seam = W.crease; q.alpha = o.fold; q.bz = hi; it.push(q); }); }
    if (o.strips > 0.01) W.lb.forEach((b, i) => it.push(box(b.x, b.y, 0.09 + b.z, b.w / 2, b.h / 2, CREAM, { alpha: o.strips, a: -0.03 + i * 0.03, up: 1, ghost: 1 })));
    if (o.pencil > 0.01) { const p = W.pencil; props.push({ k: 'pencil', x: p[0], y: p[1], z: 0.05 }); const a = PROPS.pencil.a; it.push({ k: 'box', O: [p[0] + 0.02, p[1], 0.05], X: [Math.cos(a), Math.sin(a), 0], Y: [-Math.sin(a), Math.cos(a), 0], shp: [0.80, 0.036, 0, 0], ghost: 1, up: 1 }); }
    if (o.sciss > 0.01) { const p = W.scissAt, a = p[2] === undefined ? PROPS.sciss.a : p[2], ca = Math.cos(a), sa = Math.sin(a), hx = PROPS.sciss.hx, put = (x, y, rot, more) => it.push({ O: [p[0] + (x * ca - y * sa) * hx, p[1] + (x * sa + y * ca) * hx, 0.05], X: [Math.cos(a + rot), Math.sin(a + rot), 0], Y: [-Math.sin(a + rot), Math.cos(a + rot), 0], ghost: 1, up: 1, ...more }); props.push({ k: 'sciss', x: p[0], y: p[1], z: 0.05, a }); for (const s of [1, -1]) { put(-0.34, -s * 0.055, s * 0.16, { k: 'box', shp: [0.62 * hx, 0.04 * hx, 0, 0] }); put(0.69, -s * 0.125 - 0.2, 0, { k: 'band', shp: [PI * 0.2 * hx, 0.055 * hx, 1 / (0.2 * hx), 0] }); } }
    it.forEach((q, i) => { q.i = i; }); it.sort((a, b) => (a.O[2] + (a.k === 'sec' && a.shp[0] > 0.3 ? a.Y[2] * 0.6 : 0)) - (b.O[2] + (b.k === 'sec' && b.shp[0] > 0.3 ? b.Y[2] * 0.6 : 0)) || a.i - b.i); return { items: it, props }; };

  const SC = [], scene = (o) => SC.push(o);

  /* ========== 十页 ========== */
  const NB = (s) => `<span style="white-space:nowrap">${s}</span>`;
  scene({
    h: '一条直边都没有，怎么量它有多大？', min: 2, dusk: 0,
    p: '长方形好办：铺上小方片，数一数。圆纸呢？用手指划一划，铺铺看。',
    say: '先请一个学生上来铺，别急着评价。等大家发现边上“要么露缝，要么出界”，再问：小方片再小一点，能不能正好铺满？不用给答案，带着这个问题往下走。轻点一片可以拿掉它。下一页的“小方纸”是另一种，边长和半径一样长，别弄混。',
    view: (W, S) => ({ x: 0.1, y: 0.02, pitch: 0.96, D: 4.2, dy: 0.06, w: S.portrait ? 2.5 : 3.1, h: S.portrait ? 1.7 : 1.9 }), show: { paper: 1, stick: 1, pile: 1, pencil: 1, sciss: 1 },
    ui(ui, W) { ui.live(() => { const s = C.tiled(W.st.map((q) => q.on)); return !s.laid ? '圆边会跟方片对得上吗？' : s.bare && s.over ? `有的地方<b>露着缝</b>，有 <b>${s.over}</b> 片<b>跑出了圆</b>。` : s.bare ? '没有出界，可是边上<b>露着缝</b>。' : `盖满了，可是有 <b>${s.over}</b> 片<b>跑出了圆</b>。`; });
      ui.tasks([{ text: '至少铺上 16 片', test: () => W.st.filter((q) => q.on).length >= 16, after: '圆边是弯的，方片总是对不齐' }]); ui.buttons([{ text: '再铺一片', on: () => { const k = ORDER.find((i) => !W.st[i].on); if (k !== undefined) lay(W, k); } }, { text: '收起来', on: () => W.st.forEach((q) => { q.on = 0; K.to(q, { e: 0 }, 0.4); }) }]); },
    enter(W, from) { arrange(W, 0, 0, from); W.pencil = [1.42, 0.82]; W.scissAt = [-1.52, 1.42]; },
  });
  scene({
    h: '几张小方纸，和圆一样大？', min: 2, dusk: 0.12,
    p: '这张小方纸，边长正好是圆的<b>半径</b>。凭感觉猜，先不用算。',
    say: '让每个人先在本子上写一个数，再请几位报一报。点“就猜这么多”以后，画面会给出两条线索：外面的大方纸是 4 张，里面斜放的方纸是 2 张（每张小方纸沿对角线剪成两半，正好拼出它）。圆比 2 张大，比 4 张小。',
    view: () => ({ x: 0, y: -0.6, w: 4.3, h: 3.55 }), show: { paper: 1, unit: 1, count: 1 },
    ui(ui, W) { const s = ui.slider({ label: '我猜', min: 2, max: 4, step: 0.1, value: W.guess, fmt: (v) => num(v) + ' 张', on: (v) => { W.guess = v; } }); const b = ui.buttons([{ text: '就猜这么多', on: () => { K.mem('guess', W.guess); K.sfx.pick(); s.input.disabled = true; b.parentNode.hidden = true; say.hidden = false; ui.reveal(say); W.hint = 1; show(W, { paper: 1, count: 1, big: 1 }, 0.1); K.later(1.5, () => K.to(W.o, { tilt: 1 }, 0.8)); K.done(); } }])[0]; b.classList.add('main'); const say = ui.p(`外面的大方纸是 <b>4</b> 张，${NB('里面斜放的是 <b>2</b> 张。')}圆在它们中间。`); say.hidden = true; },
    enter(W, from) { W.hint = 0; arrange(W, 0, 0, from); const g = guessed(); if (g != null) W.guess = g; }, next: '数数看',
  });
  scene({
    h: '画上格子，数一数', min: 2, dusk: 0.2,
    p: '先数四分之一个圆，圆边穿过的算半格。',
    say: '先停在“半径 10 格”，让学生数一数最上面几行，再看左边的结果：整格 69，不满一格 17。两个不满一格凑成一格，四分之一圆约 77.5 格，乘 4 是 310 格。描粗的方框就是一张小方纸，100 格，所以约 3.1 张。这里数字会变，是因为我们数得越来越细，圆的大小没有变。',
    view: () => ({ x: 0.5, y: 0.5, w: 1.3, h: 1.3, D: 6 }), wait: 0.9, show: { paper: 1, sheet: 1 },
    ui(ui, W) { ui.slider({ label: '半径上排几格', min: 0, max: 3, step: 1, value: 0, fmt: (v) => GR[v] + ' 格', on: (v) => { if (GR[v] !== W.grid) { W.ink = 0; W.grid = GR[v]; K.to(W, { ink: 1 }, 0.5); } } }); const g = () => C.grid(W.grid), lines = [ui.live(() => `整格 <b>${g().full}</b>，不满一格 <b>${g().part}</b>`), ui.live(() => { const q = g(), s = q.full + q.part / 2; return `${NB(`${q.full} + ${q.part} ÷ 2 = <b>${s}</b> 格，`)}${NB(`4 份是 <b>${s * 4}</b> 格`)}`; }), ui.live(() => { lines.forEach((e) => { e.style.opacity = clamp(W.counted * 2 - 0.6); }); return `小方纸 <b>${W.grid ** 2}</b> 格，${NB(`圆约是它的 <span class="big">${g().times.toFixed(2)}</span> 倍`)}`; })]; lines[1].className = 'sub'; lines.forEach((e) => e.classList.add('num')); ui.tasks([{ text: '把格子调到最细', test: () => W.grid === 40, hold: 0.6, after: '越来越靠近 3.14，好眼熟' }]); },
    enter(W, from) { W.grid = 5; W.ink = W.counted = 0; arrange(W, 0, 0, from); K.later(1.1, () => K.to(W, { ink: 1, counted: 1 }, 0.7)); },
  });
  scene({
    h: '干脆把圆剪开', min: 4, dusk: 0.32, rail: 'tt', icons: (c, a, b, y, q) => { icoCircle(c, a, y, q); icoRow(c, b, y, q); }, railLabel: '左右拖动珠子，把圆拆成一排，再拼回去',
    p: '剪成同样大的小块，一上一下排成一排。',
    say: '先用 4 份，慢慢拖珠子，问：红边去了哪儿？蓝边去了哪儿？再拖回去，问：纸有没有多，有没有少？最后加到 64 份再拖一遍，这时别说话，让大家看。份数少的时候两头是斜的，更像平行四边形，学生指出来要肯定。',
    view: (W) => ({ x: 0, y: 0, w: lerp(lerp(3.3, 4.08, smooth(0.25, 0.55, W.t)), W.span + 0.34, smooth(0.7, 1, W.t)), h: 2 * lerp(C.high(W.t), 0.95, smooth(0.62, 1, W.t)) + 0.24, D: 5.2, pitch: 0.46 * Math.sin(PI * W.t) ** 2 }), show: { paper: 1, seam: 1 },
    ui(ui, W) { ui.slider({ label: '剪成', min: 0, max: 4, step: 1, value: C.NS.indexOf(W.n), get: () => C.NS.indexOf(W.n), fmt: (v) => C.NS[v] + ' 份', on: (v) => setN(W, C.NS[v]) }); let far = 0; ui.tasks([{ text: '把珠子拖到右头', test: () => W.moved && W.t > 0.985, hold: 0.1, after: '排成了一排' }, { text: '再拖回去，看看少没少', test: () => { if (W.moved && W.t > 0.985) far = 1; return far && W.t < 0.015; }, hold: 0.1, after: '一块没多，一块没少' }, { text: '剪成 64 份，再拼一次', test: () => W.moved && W.n === 64 && W.t > 0.985 && W.ck.e >= 1, after: '近似一个长方形，大小没变' }]); },
    enter(W, from) { W.moved = 0; arrange(W, 0, 4, from === 2 ? -1 : from); },
  });
  scene({
    h: '长边和短边，是圆的哪儿？', min: 3, dusk: 0.46,
    p: '点一点长边和短边，看圆上哪儿亮。再把纸条放到边上。',
    say: '先让学生点长边，圆上亮起来的是红的上半圈；点下面的长边，亮的是蓝的下半圈。最常见的错是把长边当成一整圈：问一句“红边和蓝边一样吗”。短边是一条剪口，从圆心到圆边，就是半径。',
    view: () => ({ x: 0, y: 0.80, w: 3.5, h: 3.72 }), wait: 1.4, show: { paper: 1, seam: 0.8, ghost: 1, strips: 1 },
    ui(ui, W) { W.tip = ui.p('纸条有一张是多余的。', 'sub'); ui.tasks([{ text: '放好“半圈”', test: () => W.lb[1].ok, after: '长边就是半圈，πr' }, { text: '放好“半径”', test: () => W.lb[2].ok, after: '短边就是半径，r' }]); },
    enter(W, from) { arrange(W, 1, 64, from); W.hl = { long: 0, short: 0, low: 0, all: 0 }; resetLabels(W); },
  });
  scene({
    h: `${NB('它有几张')}${NB('小方纸那么大？')}`, min: 2, dusk: 0.56, rail: 'coverT', railOn: 1, icons: () => {}, railLabel: '左右拖动珠子，把小方纸铺过去',
    p: '长是半圈 <b>πr</b>，宽是半径 <b>r</b>。小方纸正好和它一样高。',
    say: '小方纸的边长就是半径，所以上下刚好盖住，只要看长边能排几张。排完 3 张还多一点，这个“3 多一点”就是 π。写式子时，每写一步就指一下图上的边。强调 r² 是 r × r，是这张小方纸的大小，不是 r × 2。',
    view: (W) => ({ x: Math.max(0, (W.guess - 3.5) * 0.4), y: 0.06, w: 3.95 + Math.max(0, W.guess - 3.3) * 0.9, h: 2.3 }), show: { paper: 1, seam: 0.6, cover: 1 },
    ui(ui, W) { const g = guessed(); ui.tasks([{ text: '把小方纸铺到头', test: () => W.coverT > 0.99 && W.cover > PI * 0.985, hold: 0.1, after: '3 张多一点，正好 π 张', done: () => { eq.hidden = false; if (g2) g2.hidden = false; ui.reveal(g2 || eq); } }]); const eq = ui.eq('圆的面积 = <i>πr</i> × <i>r</i> = <i>πr²</i>'); const g2 = g == null ? null : ui.p(Math.abs(g - PI) < 0.16 ? `你猜 ${num(g)} 张，眼力真准。` : `你猜 ${num(g)} 张，${g > PI ? '猜多了' : '猜少了'}${Math.abs(g - PI) > 0.5 ? '' : '一点'}。`, 'sub'); eq.hidden = true; if (g2) g2.hidden = true; },
    enter(W, from) { arrange(W, 1, 64, from); W.cover = W.coverT = 0; const g = guessed(); if (g != null) W.guess = g; },
  });
  scene({
    h: `${NB('边上还是弯的，')}${NB('算数吗？')}`, min: 2, dusk: 0.66,
    say: '每加一倍，弯出来的那一点就只剩大约四分之一。这里变的是边有多弯，纸的大小从头到尾没变，所以 πr² 不是“差不多”，它就是圆的大小。刘徽是一千七百多年前的数学家，“割之弥细，所失弥少”是说割得越细，多边形和圆差得越少；他接着说，一直割下去就和圆合在一起，一点也不差。他用的是在圆里画多边形的办法，和我们剪拼不一样，道理相通。',
    view: (W, S) => ({ x: S.portrait ? -0.1 : -PI / 2 + 1.22, y: 0.3, w: 2.5, h: 1.75 }), show: { paper: 1, seam: 1, lens: 1 },
    ui(ui, W) { const how = ui.p('拖动放大镜，和绷紧的细线比一比。'); ui.slider({ label: '剪成', min: 1, max: 5, step: 1, value: 1, get: () => C.NS.indexOf(W.n), fmt: (v) => C.NS[v] + ' 份', on: (v) => setN(W, C.NS[v]) }); ui.tasks([{ text: '加到 128 份，看镜子里的边', test: () => W.n === 128 && W.ck.e >= 1, after: '分得越细，越接近长方形', done: () => { how.hidden = true; a.hidden = q.hidden = false; ui.reveal(a); } }]); const a = ui.p(`纸一点没少。一直分下去就是长方形，所以 ${NB('<b>πr²</b> 正好')}是圆的大小。`), q = ui.p('刘徽写过：“割之弥细，所失弥少。”', 'sub'); a.hidden = q.hidden = true; },
    enter(W, from) { arrange(W, 1, 8, from); W.lx = -0.42; },
  });
  scene({
    h: '换个拆法，还是它', min: 2, dusk: 0.88, wide: (W) => W.u, rail: 'uT', lampX: (W) => 0.95 * W.u, icons: (c, a, b, y, q) => { icoCircle(c, a, y, q); icoGuess(c, b, y, q, smooth(0.95, 1, W0.u)); }, railLabel: '左右拖动珠子，把绳垫剪开摊平',
    p: '绳子一圈圈盘成圆垫，和圆纸一样大。从上面剪一刀，会摊成什么？',
    say: '先猜再拖。每一圈绳子变直，长短不变，最外圈最长，最里圈最短，叠起来像一个三角形。两边是小台阶，绳子越细，台阶越小，越接近三角形。底是一整圈 2πr，高是半径 r，三角形面积是 2πr × r ÷ 2，还是 πr²。学有余力的学生可以想：为什么三角形要除以 2，刚才的长方形不用？',
    view: (W, S) => { const e = K.ease.io(clamp(W.u * 1.15)); return { x: SPOT, y: lerp(0, -0.42, e), w: lerp(S.portrait ? 2.3 : 3, 6.3, e), h: lerp(2.35, 2.5, e), D: 7 }; }, show: { rings: 1, sciss: 1 },
    ui(ui, W) { ui.tasks([{ text: '拖动珠子，把它摊平', test: () => W.u > 0.985, hold: 0.2, after: '底是一整圈，高是半径', done: () => { eq.hidden = false; ui.reveal(eq); } }]); const eq = ui.eq('<i>2πr</i> × <i>r</i> ÷ 2 = <i>πr²</i>'); eq.hidden = true; },
    enter(W) { W.u = W.uT = 0; W.scissAt = [SPOT + 0.27, 1.72, 1.2]; },
  });
  scene({
    h: '换几个圆试试', min: 3, dusk: 1, next: '最后一步',
    say: '第 1 题错选“2 张”最常见，请学生指着大圆里的小方纸说：横着 2 张，竖着也是 2 张。第 2 题让学生比划剪口。第 3 题先问 6 厘米是哪一条线。',
    lampX: (W) => (W.q === 0 ? 2.9 : 0), wide: (W) => (W.q === 0 ? 0.5 : 0), view: (W, S) => (W.q === 0 ? { x: 2.2, y: -0.15, w: 6.75, h: 4.75, D: 8 } : W.q === 1 ? { x: 0, y: 1.02, w: 3.6, h: 3.4 } : { x: 0, y: 0, w: 2.9, h: 2.7 }), show: { paper: 1, twin: 1, unit: 1 },
    ui(ui, W) { const turn = (q, o, f) => { W.q = q; W.qa = 0; f(); if (W.ready) { show(W, o, 0.35); move(W, 1.3); } }; ui.quizzes([
      { q: '大圆的半径是小圆的 2 倍。把小圆纸剪碎了去铺大圆，要几张？', before: () => turn(0, { paper: 1, twin: 1, unit: 1 }, () => { W.tt = 0; }), after: () => { K.to(W.o, { four: 1 }, 1.4, null, K.ease.lin); }, options: [{ t: '2 张', why: '横着变 2 倍，竖着也变 2 倍。再想想。' }, { t: '4 张', ok: true, why: '大圆的“小方纸”能放下 4 张原来的，圆也跟着变成 4 倍。' }, { t: '8 张', why: '纸是平的，只有横、竖两个方向变 2 倍。再想想。' }] },
      { q: '拼成近似的长方形以后，周长变了吗？', before: () => turn(1, { paper: 1, seam: 0.7, ghost: 1 }, () => { arrange(W, 1, 64, 0); W.hl = { long: 0, short: 0, low: 0, all: 0 }; }), after: () => { W.qa = 1; K.to(W.hl, { short: 1 }, 0.8); }, options: [{ t: '没变', why: '没变的是面积。左右两头的边，原来藏在圆里面，周长没算过它们。' }, { t: '多了两条半径', ok: true, why: '上下两条长边合起来就是圆的一圈，左右两头又多出两条半径。' }, { t: '多了一条半径', why: '只数了一头。左边有一条，右边也有一条。' }] },
      { q: '圆的直径是 6 厘米，面积怎么算？', before: () => turn(2, { paper: 1, dia: 1 }, () => { W.half = 0; W.tt = 0; W.hl = { long: 0, short: 0, low: 0, all: 0 }; }), after: () => { W.qa = 1; K.to(W, { half: 1 }, 0.7); }, options: [{ t: '3.14 × 6 × 6', why: '6 厘米是直径，从这边到那边。小方纸的边长是半径。' }, { t: '3.14 × 3 × 2', why: 'r² 是 3 × 3，不是 3 × 2。乘 2 算出来的是绕圆一圈有多长。' }, { t: '3.14 × 3 × 3', ok: true, why: `半径是 3 厘米，面积约是 ${C.area(3).toFixed(2)} 平方厘米。` }] }]); },
    enter(W) { W.ready = 1; },
    leave(W) { W.ready = 0; W.q = 0; },
  });
  scene({
    h: '讲给一个人听', min: 3, dusk: 1, rail: 'foldT', icons: () => {}, railLabel: '左右拖动珠子，把圆纸对折三次',
    say: '两人一组，一个讲一个听，听的人只问“为什么”。活动材料：每人一张圆纸、一把圆头剪刀、一支胶棒。对折三次打开是 8 块；愿意的可以对折四次，剪 16 块。剪下来的碎纸片别丢，拼完贴在白纸上带回家讲给家里人听。',
    view: (W, S) => ({ x: 0.1, y: 0.0, pitch: 0.74, D: 4.6, w: S.portrait ? 2.5 : 3.2, h: 2.05 }), show: { fold: 1, pencil: 1, sciss: 1 },
    ui(ui, W) { const g = guessed(); ui.p(g == null ? `圆纸剪开，拼成了什么？${NB('长和宽是圆的哪儿？')}` : `你先猜的是 <b>${num(g)}</b> 张，${NB('其实是 <b>π</b> 张。')}${NB('为什么？')}`); ui.p(`找一张圆纸，对折三次，沿折痕${NB('剪成 8 块，')}自己拼一拼。`); ui.p('剪刀用圆头的，慢慢剪。', 'sub'); ui.tasks([{ text: '先在这里折三次，再打开', test: () => { if (W.fold > 2.97) W.did = 1; return W.did && W.fold < 0.03; }, hold: 0.1, after: '折痕把圆分成了 8 块' }]); },
    enter(W) { W.fold = W.foldT = 0; W.crease = 0; W.did = 0; W.pencil = [1.42, 0.82]; W.scissAt = [-1.52, 1.42]; },
  });

  const GR = [5, 10, 20, 40];
  // “再铺一片”从中间往外铺
  const ORDER = C.cells.map((c, i) => i).sort((a, b) => Math.hypot(C.cells[a].x, C.cells[a].y) - Math.hypot(C.cells[b].x, C.cells[b].y));
  const lay = (W, i) => { const s = W.st[i]; if (s.on) return; s.on = 1; K.to(s, { e: 1 }, 0.42, null, (t) => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2); K.tone(230 + 20 * (i % 5), 0.06, { type: 'triangle', gain: 0.09, to: 150 }); };
  const unlay = (W, i) => { const s = W.st[i]; s.on = 0; K.to(s, { e: 0 }, 0.3); };
  const cellAt = (p) => { const i = Math.floor(p.x * 3 + 3), j = Math.floor(p.y * 3 + 3); return i < 0 || j < 0 || i > 5 || j > 5 ? -1 : j * 6 + i; };

  /* ---------- 第 5 页的三张纸条 ---------- */
  const LABELS = ['一整圈', '半圈', '半径'];
  const homeOf = (W, i) => ({ x: (i - 1) * 1.08, y: -0.84 });
  const resetLabels = (W) => { W.lb = LABELS.map((_, i) => ({ ...homeOf(W, i), z: 0, w: 0.72, h: 0.3, ok: false })); };
  const settle = (W, i) => { const b = W.lb[i], r = W.row, L = r.len / 2, nearTop = Math.abs(b.y - 0.5) < 0.36 && Math.abs(b.x) < L + 0.1, nearLow = Math.abs(b.y + 0.5) < 0.30 && Math.abs(b.x) < L + 0.1 && b.y > -0.80, end = Math.abs(Math.abs(b.x) - L) < 0.42 && Math.abs(b.y) < 0.52, tip = (t) => { W.tip.innerHTML = t; K.ui.reveal(W.tip); }; let to = homeOf(W, i); b.ok = false;
    if (i === 2 && end) { b.ok = true; to = { x: (b.x > 0 ? 1 : -1) * (L - 0.42), y: 0 }; light1(W, 'short'); tip('短边是一条剪口，从圆心到圆边。'); } else if (i === 1 && (nearTop || nearLow)) { b.ok = true; const low = !nearTop || Math.abs(b.y + 0.5) < Math.abs(b.y - 0.5); to = { x: 0, y: low ? -0.32 : 0.32 }; light1(W, low ? 'low' : 'long'); tip(low ? '蓝边是圆的下半圈。' : '红边是圆的上半圈。'); }
    else if (i === 0 && (nearTop || nearLow)) { light1(W, 'all'); tip('一整圈有红有蓝。这条边上只有一种颜色。'); } else if (i === 2 && (nearTop || nearLow)) { light1(W, nearTop ? 'long' : 'low'); tip('半径没这么长。看圆上亮的地方。'); } else if (i !== 2 && end) { light1(W, 'short'); tip('短边是直的剪口，不在圆边上。'); }
    if (b.ok) K.sfx.pick(); K.to(b, { ...to, z: 0 }, 0.45, null, K.ease.out); };
  const light1 = (W, k) => { for (const q in W.hl) if (q !== k) K.to(W.hl, { [q]: 0 }, 0.2); W.hl[k] = 0; K.to(W.hl, { [k]: 1 }, 0.8); };

  /* ========== 2D 层：线、字、珠子 ========== */
  const overlay = (c, cam, W, S) => { const o = W.o, rem = S.rem, px = Math.max(1.6, rem * 0.07), hl = W.hl;
    if (o.unit > 0.02 && cur() === 1) { crayon(c, cam, [[0, 0.02], [0.985, 0.02]], '#7a3420', px * 1.4, o.unit, 0.05); tag(cam, 'r', '半径', 0.5, 0.14, o.unit, { z: 0.05, color: '#5d2a18' }); }
    if (o.count > 0.02) { const s = project(cam, 0, -1.27); if (W.hint < 1) tag(cam, 'cnt', '用小方纸排一排', 0, -1.2, o.count * (1 - o.big)); }
    if (o.tilt > 0.02) { crayon(c, cam, [[-0.97, 0], [0.97, 0]], '#7a5030', px, o.tilt * 0.8, 0.05); crayon(c, cam, [[0, -0.97], [0, 0.97]], '#7a5030', px, o.tilt * 0.8, 0.05); const a = clamp(o.tilt * 3 - 2); tag(cam, 'in', cam.s < 190 ? '2 张' : '里面 2 张', cam.s < 190 ? 0.32 : 0.36, 0.17, a, { z: 0.05, color: '#5d2a18' }); tag(cam, 'out', '外面 4 张', 1.06, 0.86, a, S.portrait ? { ax: 0, py: 0 } : { ax: 0, px: rem * 0.3 }); }
    if (o.sheet > 0.02 && W.counted > 0.02 && cur() === 2) { const a = o.sheet * W.counted; crayon(c, cam, [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], '#174f45', px * 1.9, a, 0.036); tag(cam, 'sq', '小方纸', 0.98, 1.062, a, { ax: 1, z: 0.036, color: '#123f37' }); }
    if (o.ghost > 0.02) { const y = 1.63, a = o.ghost, w = (v) => px * lerp(1.7, 4.2, v); const up = Math.max(hl.long, hl.all), lo = Math.max(hl.low, hl.all);
      const ring = (p, q, col, v) => { crayon(c, cam, arc(0, y, 1, p, q), '#f7e6c4', w(v) + px * 1.5, a * 0.9); crayon(c, cam, arc(0, y, 1, p, q), col, w(v), a); };
      ring(PI, 0, '#c8382a', 0); ring(TAU, PI, '#27618a', 0); if (up > 0.02) ring(PI, PI - PI * up, '#e23a28', 1); if (lo > 0.02) ring(PI, PI + PI * lo, '#1f78b4', 1); const d = project(cam, 0, y); c.fillStyle = K.rgba(INK, 0.8 * a); c.beginPath(); c.arc(d.x, d.y, px * 1.6, 0, TAU); c.fill();
      if (hl.short > 0.02) crayon(c, cam, [[0, y], [Math.cos(0.5) * hl.short, y + Math.sin(0.5) * hl.short]], INK, w(1), a);
      const p = W.row.shift, n = W.n, A = ((n - 1) / 2) * p, B = ((n + 1) / 2) * p, T = W.row.tall / 2 + W.row.bulge, side = (x0, y0, x1, y1, v, col) => { if (v < 0.02) return; const q = [[x0, y0], [lerp(x0, x1, v), lerp(y0, y1, v)]]; crayon(c, cam, q, '#fff3da', w(1) + px * 1.4, a, 0.03); if (col) crayon(c, cam, q, col, w(1), a, 0.03); };
      side(-B, T, A, T, up, '#e23a28'); side(-A, -T, B, -T, lo, '#1f78b4'); side(-A, -0.5, -B, 0.5, hl.short); side(B, -0.5, A, 0.5, hl.short);
      const say = hl.short > 0.6 ? '半径' : hl.long > 0.6 ? '上半圈' : hl.low > 0.6 ? '下半圈' : hl.all > 0.6 ? '一整圈' : '原来的圆'; tag(cam, 'gh', say, 0, y - 0.24, a); }
    if (o.strips > 0.5) W.lb.forEach((b, i) => { const s = project(cam, b.x, b.y, 0.09 + b.z), w = b.w * s.k, h = b.h * s.k; c.save(); c.translate(s.x, s.y); c.rotate(-0.03 + i * 0.03); c.globalAlpha = clamp(o.strips * 2 - 1); c.fillStyle = '#b99a6c'; c.fillRect(-w / 2, -h / 2 + 2, w, h); const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, '#fdf4dd'); g.addColorStop(1, '#eedfbd'); c.fillStyle = g; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = '#4a2815'; c.font = `${Math.max(14, Math.min(0.19 * s.k, rem * 1.15))}px KeKai, "Kaiti SC", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(LABELS[i], 0, 1); c.restore(); });
    if (o.cover > 0.02) { const v = W.cover; for (let k = 0; k < 3; k++) { const a = clamp((v - k - 0.8) * 5) * o.cover; tag(cam, 'c' + k, `第 ${k + 1} 张`, -PI / 2 + k + 0.5, 0, a, { z: 0.05, color: '#3d3a22' }); } const e = smooth(3.08, 3.13, v) * o.cover; if (v > 3.004) { const x0 = -PI / 2 + 3, x1 = -PI / 2 + v; crayon(c, cam, [[x0, -0.5], [x1, -0.5], [x1, 0.5], [x0, 0.5], [x0, -0.5]], '#4a1f10', px * 1.1, o.cover, 0.05); } tag(cam, 'c3', '多一点', PI / 2 - 0.07, -0.68, e); tag(cam, 'len', '长 πr', 0, -0.68, o.cover); tag(cam, 'wid', '宽 r', -PI / 2 - 0.05, 0, o.cover, { ax: 1, px: -rem * 0.25 }); const g = guessed(); if (g != null && e > 0.02) { const x = -PI / 2 + g; crayon(c, cam, [[x, 0.56], [x, 0.84]], INK, px, e); tag(cam, 'gs', '你猜的', x, 0.96, e); } }
    if (o.dia > 0.02) { const x = 0.99 * lerp(-1, 1, o.dia); crayon(c, cam, [[-0.99, 0], [Math.min(0, x), 0]], '#5d2a18', px * 1.6, o.dia * (1 - W.half), 0.03); if (x > 0) crayon(c, cam, [[0, 0], [x, 0]], '#5d2a18', px * 1.6, o.dia, 0.03); tag(cam, 'dia', W.qa ? '半径 3 厘米' : '直径 6 厘米', W.qa ? 0.5 : 0, 0.13, o.dia, { z: 0.03, color: '#4a1f10' }); if (W.qa) { const d = project(cam, 0, 0, 0.03); c.fillStyle = '#5d2a18'; c.beginPath(); c.arc(d.x, d.y, px * 2.4, 0, TAU); c.fill(); } }
    if (o.rings > 0.02) { const e = smooth(0.96, 1, W.u) * o.rings; crayon(c, cam, [[SPOT, -1], [SPOT, -0.02]], '#5d2a18', px * 1.5, e, 0.06); tag(cam, 'tb', '底：一整圈', SPOT, -1, e, { py: rem * 1.1 }); tag(cam, 'th', '高：半径', SPOT, 0, e, { py: -rem * 0.9 }); }
    if (o.twin > 0.02) { tag(cam, 't1', '小圆', 0, -1, o.twin, { py: rem * 0.95 }); tag(cam, 't2', '大圆', 3.45, -2, o.twin, { py: rem * 0.95 }); }
  };
  const cur = () => SC.indexOf(W0.scene); let W0 = null;

  /* ---------- 放大镜 ---------- */
  const lensGeo = (W, S, cam) => { const p = project(cam, W.lx, 0.5), r = S.portrait ? Math.min(S.safe.h * 0.30, 96) : Math.min(S.safe.h * 0.27, 7.2 * S.rem); return { x: p.x, y: p.y, r }; };
  const lensDraw = (c, W, S, cam, items, sm, L) => { const a = W.o.lens; if (a < 0.02) return; const g = lensGeo(W, S, cam), r = g.r * lerp(0.6, 1, K.ease.out(a)), T = W.row.tall / 2 + W.row.bulge, c2 = camera({ x: W.lx, y: W.row.tall / 2 + W.row.bulge * 0.5, pitch: 0, D: 7, s: cam.s * 4.6 }, g.x, g.y), clip = [g.x, g.y, r];
    if (GLX) drawGL(GLX, items, [], c2, W, S, L, sm, clip); else { draw2D(c, items, c2, W, S, L, clip); }
    c.save(); c.beginPath(); c.arc(g.x, g.y, r, 0, TAU); c.clip(); thread(c, c2, W, T, S.rem * 0.13); const v = c.createRadialGradient(g.x, g.y, r * 0.72, g.x, g.y, r); v.addColorStop(0, 'rgba(20,8,0,0)'); v.addColorStop(1, 'rgba(20,8,0,.42)'); c.fillStyle = v; c.fillRect(g.x - r, g.y - r, 2 * r, 2 * r); const h = c.createLinearGradient(g.x - r, g.y - r, g.x + r * 0.2, g.y + r * 0.2); h.addColorStop(0, 'rgba(255,246,225,.30)'); h.addColorStop(0.42, 'rgba(255,246,225,.05)'); h.addColorStop(0.43, 'rgba(255,246,225,0)'); c.fillStyle = h; c.beginPath(); c.arc(g.x, g.y, r * 0.96, 0, TAU); c.arc(g.x + r * 0.36, g.y + r * 0.42, r * 1.06, 0, TAU, true); c.fill('evenodd'); c.restore();
    // 黄铜圈和木柄
    const q = 0.72, w = r * 0.10; c.save(); c.translate(g.x, g.y); c.rotate(q); const hw = r * 0.115, wood = c.createLinearGradient(0, -hw, 0, hw); wood.addColorStop(0, '#5b2f1a'); wood.addColorStop(0.3, '#a8653c'); wood.addColorStop(0.45, '#c98a5a'); wood.addColorStop(1, '#3e1c0f'); c.save(); c.shadowColor = 'rgba(15,6,0,.55)'; c.shadowBlur = r * 0.12 * S.dpr; c.shadowOffsetX = r * 0.05 * S.dpr; c.shadowOffsetY = r * 0.09 * S.dpr; c.fillStyle = wood; c.beginPath(); c.moveTo(r * 1.22, -hw * 0.72); c.bezierCurveTo(r * 1.5, -hw * 1.25, r * 1.8, -hw * 1.2, r * 2.02, -hw * 0.95); c.arc(r * 2.02, 0, hw * 0.95, -PI / 2, PI / 2); c.bezierCurveTo(r * 1.8, hw * 1.2, r * 1.5, hw * 1.25, r * 1.22, hw * 0.72); c.closePath(); c.fill(); const br = c.createLinearGradient(0, -hw, 0, hw); br.addColorStop(0, '#8a6326'); br.addColorStop(0.35, '#f1d58c'); br.addColorStop(1, '#6a4817'); c.fillStyle = br; c.fillRect(r * 1.02, -hw * 0.62, r * 0.24, hw * 1.24); c.restore(); c.rotate(-q); const m = c.createLinearGradient(-r, -r, r, r); m.addColorStop(0, '#fbe6ae'); m.addColorStop(0.3, '#c99a4a'); m.addColorStop(0.55, '#8a6127'); m.addColorStop(0.8, '#d9b061'); m.addColorStop(1, '#6d4a1b'); c.save(); c.shadowColor = 'rgba(15,6,0,.6)'; c.shadowBlur = r * 0.14 * S.dpr; c.shadowOffsetX = r * 0.05 * S.dpr; c.shadowOffsetY = r * 0.09 * S.dpr; c.strokeStyle = m; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r + w * 0.4, 0, TAU); c.stroke(); c.restore(); c.strokeStyle = 'rgba(60,34,8,.6)'; c.lineWidth = Math.max(1, w * 0.12); c.beginPath(); c.arc(0, 0, r - w * 0.08, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(255,244,210,.55)'; c.beginPath(); c.arc(0, 0, r + w * 0.45, PI * 1.02, PI * 1.62); c.stroke(); c.restore(); };
  const thread = (c, cam, W, y, w) => { const a = project(cam, -1.68, y + 0.004, 0.03), b = project(cam, 2.2, y + 0.004, 0.03); c.strokeStyle = 'rgba(20,8,0,.35)'; c.lineWidth = w; c.beginPath(); c.moveTo(a.x, a.y - w * 0.4 + w); c.lineTo(b.x, b.y - w * 0.4 + w); c.stroke(); c.strokeStyle = '#f3e2bd'; c.beginPath(); c.moveTo(a.x, a.y - w * 0.5); c.lineTo(b.x, b.y - w * 0.5); c.stroke(); };

  /* ========== 开始 ========== */
  K.lesson({
    scenes: SC.map((s, i) => ({ ...s, enter(W, from) { W.scene = s; K.to(W, { dusk: s.dusk }, from < 0 ? 0.01 : 2.2); if (s.enter) s.enter(W, from); W.tip2 = 0; if (from < 0) { W.camE = 1; W.dusk = s.dusk; W.cam = wish(W, K.S); } else move(W); if (i === 7) W.spotT = SPOT; else W.spotT = 0; show(W, s.show, from < 0 ? 0.05 : s.wait || 0.6); if (s.rail) { K.later(from < 0 ? 0.1 : 1.15, () => { W.railS = s; K.to(W.o, { rail: 1 }, 0.5); }); } } })),
    setup() { const W = { scene: SC[0], cam: null, camE: 1, camFrom: null, dusk: 0, spot: 0, spotT: 0, t: 0, tt: 0, n: 4, drawN: 4, ck: { e: 1 }, from: [], u: 0, uT: 0, lampX: 0, wide: 0, quarter: 0, moved: 0, counted: 0, half: 0, span: 3.54, railS: null, cover: 0, coverT: 0, fold: 0, foldT: 0, crease: 0, guess: 3, grid: 5, ink: 0, lx: -0.42, q: 0, qa: 0, hint: 0, hl: { long: 0, short: 0, low: 0, all: 0 }, st: C.cells.map(() => ({ on: 0, e: 0 })), labels: LABELS, lb: [], row: C.row(64), pencil: [1.42, 0.82], scissAt: [-1.42, 1.32], o: { paper: 0, seam: 0, stick: 0, pile: 0, unit: 0, tilt: 0, big: 0, count: 0, sheet: 0, ghost: 0, rail: 0, strips: 0, cover: 0, lens: 0, rings: 0, twin: 0, four: 0, dia: 0, fold: 0, pencil: 0, sciss: 0 } }; W0 = W; resetLabels(W);
      const S = K.S, cv = S.canvas; let last = null, down = null, pick = -1;                                 // 划过去只管铺；轻点一片已经铺好的，才把它拿掉
      const reach = (p) => { const i = cellAt(p); if (i >= 0) lay(W, i); };
      cv.addEventListener('pointerdown', (e) => { const c = camera({ ...W.view }, W.view.cx, W.view.cy), p = unproject(c, e.clientX, e.clientY), k = SC.indexOf(W.scene); if (k === 0) { const i = cellAt(p); last = p; down = [e.clientX, e.clientY]; pick = i >= 0 && W.st[i].on ? i : -1; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 旧浏览器 */ } reach(p); } if (k === 4) touch(W, p); });
      cv.addEventListener('pointermove', (e) => { if (!last) return; if (down) { if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) return; down = null; pick = -1; } const c = camera({ ...W.view }, W.view.cx, W.view.cy), p = unproject(c, e.clientX, e.clientY), m = Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / 0.08) || 1; for (let i = 1; i <= m; i++) reach({ x: lerp(last.x, p.x, i / m), y: lerp(last.y, p.y, i / m) }); last = p; });
      cv.addEventListener('pointerup', () => { if (last && down && pick >= 0) unlay(W, pick); last = down = null; pick = -1; }); ['pointercancel', 'lostpointercapture'].forEach((n) => cv.addEventListener(n, () => { last = down = null; pick = -1; }));
      // 珠子：一个把手管所有带绳子的页面
      const val = () => (W.scene.rail === 'foldT' ? W.foldT / 3 : W[W.scene.rail]), set = (v) => { v = clamp(v); W.moved = 1; W[W.scene.rail] = W.scene.rail === 'foldT' ? v * 3 : v; };
      K.handle({ label: '左右拖动珠子', r: () => Math.max(28, 1.15 * S.rem), on: () => !!W.scene.rail && W.o.rail > 0.5, at: () => { const g = railGeo(W, S); return { x: g.x0 + g.w * val(), y: g.y }; }, move: (x) => { const g = railGeo(W, S); set((x - g.x0) / g.w); }, key: (dx, dy) => set(val() + (dx - dy) * 0.05) });
      LABELS.forEach((name, i) => K.handle({ label: `拖动纸条：${name}`, r: () => Math.max(26, 0.3 * W.view.s), on: () => W.scene === SC[4] && W.o.strips > 0.6, at: () => project(camera(W.view, W.view.cx, W.view.cy), W.lb[i].x, W.lb[i].y, 0.09 + W.lb[i].z), start: () => { K.stop(W.lb[i]); W.lb[i].ok = false; K.to(W.lb[i], { z: 0.12 }, 0.15); }, move: (x, y) => { const c = camera(W.view, W.view.cx, W.view.cy), p = unproject(c, x, y), f = 1 - (0.09 + W.lb[i].z) / W.view.D; W.lb[i].x = clamp(W.view.x + (p.x - W.view.x) * f, -1.75, 1.75); W.lb[i].y = clamp(W.view.y + (p.y - W.view.y) * f, -1.1, 2.7); }, end: () => settle(W, i), key: (dx, dy) => { const b = W.lb[i]; b.x = clamp(b.x + dx * 0.12, -1.75, 1.75); b.y = clamp(b.y - dy * 0.12, -1.1, 2.7); if (Math.abs(b.y - 0.5) < 0.1 || Math.abs(Math.abs(b.x) - 1.4) < 0.1) settle(W, i); } }));
      K.handle({ label: '左右拖动放大镜', r: () => (W.lensR || 60), on: () => W.scene === SC[6] && W.o.lens > 0.6, at: () => { const c = camera(W.view, W.view.cx, W.view.cy); return project(c, W.lx, 0.5); }, move: (x) => { const c = camera(W.view, W.view.cx, W.view.cy); W.lx = clamp(unproject(c, x, W.view.cy).x, -1.2, S.portrait ? 0.9 : 0.62); }, key: (dx) => { W.lx = clamp(W.lx + dx * 0.06, -1.2, S.portrait ? 0.9 : 0.62); } });
      return W; },
    gl(G) { GLX = G ? makeGLX(G) : null; },
    update(W, dt) { const go = (k, to, rate, max) => { W[k] += clamp((to - W[k]) * Math.min(1, rate * dt), -max * dt, max * dt); if (Math.abs(to - W[k]) < 4e-4) W[k] = to; }; go('t', W.tt, 11, 0.8); go('u', W.uT, 11, 0.75); go('cover', W.coverT * PI, 14, 4.5); go('fold', W.foldT, 11, 1.9); go('quarter', W.scene === SC[2] && W.t < 0.002 ? 1 : 0, 5, 1.6); go('wide', W.scene.wide ? W.scene.wide(W) : 0, 6, 3); go('spot', W.spotT, 40, 5.2); go('span', C.row(W.n).len + C.row(W.n).shift, 5, 1.2); go('lampX', W.scene.lampX ? W.scene.lampX(W) : 0, 6, 3); W.crease = Math.max(W.crease, clamp(W.fold)); W.row = C.row(W.n);
      const S = K.S, w = wish(W, S), e = W.camE; if (!W.cam) W.cam = w; if (e >= 1 || !W.camFrom) W.cam = w; else { const f = W.camFrom, c = {}; for (const k in w) c[k] = lerp(f[k], w[k], e); W.cam = c; } W.view = { ...W.cam, s: Math.exp(W.cam.z) }; },
    draw(W, S, G) { if (!W.view) return; const cam = camera(W.view, W.view.cx, W.view.cy), L = light(W.dusk), { items, props } = collect(W), solid = items.filter((i) => !i.ghost), c = S.ctx; let sm = null;
      if (GLX) { sm = shadowPass(GLX, items, L, cam, S); drawGL(GLX, solid, props, cam, W, S, L, sm); } else draw2D(c, solid, cam, W, S, L);
      if (W.o.lens > 0.02) { c.save(); c.globalAlpha = W.o.lens; thread(c, cam, W, W.row.tall / 2 + W.row.bulge, Math.max(2, S.rem * 0.09)); c.restore(); W.lensR = lensGeo(W, S, cam).r; lensDraw(c, W, S, cam, solid, sm, L); }
      overlay(c, cam, W, S); if (W.o.rail > 0.02 && W.railS) { const r = W.railS.rail; rail(c, W, S, r === 'foldT' ? W.foldT / 3 : W[r], W.o.rail, W.railS.icons); } },
  });
  const touch = (W, p) => { const L = W.row.len / 2; if (Math.abs(Math.abs(p.x) - L) < 0.24 && Math.abs(p.y) < 0.4) light1(W, 'short'); else if (Math.abs(p.y - 0.5) < 0.27 && Math.abs(p.x) < L + 0.1) light1(W, 'long'); else if (Math.abs(p.y + 0.5) < 0.27 && Math.abs(p.x) < L + 0.1) light1(W, 'low'); };
})();
