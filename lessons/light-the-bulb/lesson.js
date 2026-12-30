/* 灯泡为什么不亮。停电的夜里，一张旧木桌，一支拆开的手电筒。月光从右后方的窗子照进来，灯亮以后，灯丝是第二盏灯。
   长度单位是厘米：x 向右，y 往桌子里面，z 向上，桌面是 0。镜头是平行投影，俯角固定，所以屏幕上的点都能换算成桌面上的点。 */
(() => {
  'use strict';
  const { clamp, lerp, smooth, TAU } = K, C = Circuit, TH = 0.75, CT = Math.cos(TH), ST = Math.sin(TH), ZY = ST / CT, Y0 = 11;   // Y0：桌子后沿和墙
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, LS = norm([0.42, 0.62, 0.72]);

  /* ========== 镜头。cam = 要装进画面的桌面范围；高出桌面 z 的点，画在桌面 y + z·ZY 的位置 ========== */
  const view = (W, S) => { const c = W.cam, r = S.safe, s = Math.min(r.w / (c.x1 - c.x0), r.h / ((c.y1 - c.y0) * CT)); return { x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2, cx: r.x + r.w / 2, cy: r.y + r.h / 2, s }; };
  const P = (x, y, z = 0) => ({ x: V.cx + (x - V.x) * V.s, y: V.cy - (y + z * ZY - V.y) * CT * V.s });
  const unP = (px, py) => ({ x: V.x + (px - V.cx) / V.s, y: V.y + (V.cy - py) / V.s / CT });

  /* ========== 着色器：桌子、每样东西都用同一套光 ========== */
  const COMMON = `
uniform vec4 uBox,uCam,uC2,uLamp;uniform float uEdge,op;uniform sampler2D tn;
const vec3 Ls=vec3(${LS.map((x) => x.toFixed(4)).join(',')});const float Y0=${Y0.toFixed(1)};
const vec3 MOON=vec3(.50,.80,1.36)*1.12,AMB=vec3(.070,.115,.205),WARM=vec3(1.,.60,.265);
vec2 pix(){return uBox.xy+vec2(uv.x,1.-uv.y)*uBox.zw;}
vec3 ground(vec2 p,float z){return vec3(uC2.x+(p.x-uCam.x)/uCam.z,uC2.y+(uCam.y-p.y)/uCam.z/uC2.z-z*uC2.w/uC2.z,z);}
vec3 rdir(){return vec3(0.,uC2.w,-uC2.z);}
float pane(vec2 q,float w){float a=smoothstep(-7.-w,-7.+w,q.x)*(1.-smoothstep(19.-w,19.+w,q.x))*smoothstep(3.6-w,3.6+w,q.y)*(1.-smoothstep(40.-w,40.+w,q.y));return a*smoothstep(.42-w,.42+w,abs(q.x-6.2))*smoothstep(.40-w,.40+w,abs(q.y-22.));}
float moon(vec3 g){float t=(Y0-g.y)/Ls.y;vec3 q=g+Ls*t;return pane(q.xz,.03+.030*t)*(1.-.42*uLamp.w);}
float moonS(vec3 g){float t=(Y0-g.y)/Ls.y;vec3 q=g+Ls*t;return pane(q.xz,.7+.03*t)*(1.-.42*uLamp.w);}
float quiet(vec2 p){return uEdge<1.?1.:mix(.26,1.,smoothstep(uEdge*.70,uEdge*1.16,p.x));}
vec3 tone(vec3 c){c=1.-exp(-c*1.25);return sqrt(clamp(c,0.,1.));}
float grain(vec2 p){return (hash(p)-.5)*.014;}
vec3 envw(vec3 p,vec3 r,float w){vec3 c=mix(vec3(.012,.018,.032),vec3(.075,.11,.18),smoothstep(-.3,1.,r.y*.55+r.z*.7));
 if(r.y>.03){float t=(Y0-p.y)/r.y;vec3 q=p+r*t;c+=MOON*.95*pane(q.xz,w);}
 vec3 l=uLamp.xyz-p;float d=length(l),k=max(dot(r,l)/d,0.);c+=WARM*uLamp.w*(pow(k,60.)*7.+pow(k,5.)*2.2/(1.+d*.22));
 if(r.z<0.)c+=vec3(.30,.17,.085)*-r.z*(MOON*.16+WARM*uLamp.w*9./(d*d*.4+4.));return c;}
vec3 env(vec3 p,vec3 r){return envw(p,r,1.7);}
vec3 lit(vec3 p,vec3 n){vec3 l=uLamp.xyz-p;float d=length(l);return AMB*(.62+.38*n.z)+MOON*moonS(p)*max(dot(n,Ls),0.)+WARM*uLamp.w*30.*(max(dot(n,l)/d,0.)*.9+.12)/(d*d+5.);}
`;
  // 桌面、墙、窗。影子：月光一份，灯丝一份，都按“地面这一点朝光看过去，离东西的轴线多近”来算
  const TABLE = COMMON + `uniform vec4 oA[7],oB[7],bA[3],bB[3];uniform float uGlobe;
vec2 near_(vec3 o,vec3 d,vec3 a,vec3 b){vec3 e=b-a,w=a-o,wp=w-d*dot(w,d),ep=e-d*dot(e,d);float s=clamp(-dot(wp,ep)/max(dot(ep,ep),1e-4),0.,1.);return vec2(length(wp+ep*s),dot(w+e*s,d));}
float boxd(vec2 p,vec4 a,vec4 b){float c=cos(a.w),s=sin(a.w);p-=a.xy;p=vec2(p.x*c+p.y*s,-p.x*s+p.y*c);vec2 q=abs(p)-b.xy;return length(max(q,0.))+min(max(q.x,q.y),0.);}
float shade(vec3 g,vec3 d,float far,float soft){float s=1.;for(int i=0;i<7;i++){if(oA[i].w<=0.)continue;vec2 k=near_(g,d,oA[i].xyz,oB[i].xyz);if(k.y<0.||k.y>far)continue;float w=.05+soft*k.y;s*=1.-oB[i].w*(1.-smoothstep(oA[i].w-w,oA[i].w+w,k.x));}
 for(int i=0;i<3;i++){if(bB[i].w<=0.)continue;float m=9.;for(int j=0;j<7;j++){float z=bB[i].z*(float(j)+.5)/7.;float t=z/max(d.z,.05);if(t>far)break;m=min(m,boxd(g.xy+d.xy*t,bA[i],bB[i]));}float w=.05+.12*bB[i].z;s*=1.-bB[i].w*(1.-smoothstep(-w,w,m));}return s;}
vec3 wood(vec2 p){float pl=p.y/3.7+.23,id=floor(pl),f=abs(fract(pl)-.5);vec2 q=p+vec2(id*13.7,id*5.1);float bend=(texture2D(tn,q*vec2(.012,.03)).r-.5)*2.4;float a=texture2D(tn,vec2(q.x*.010,(q.y+bend)*.17)).g,b=texture2D(tn,vec2(q.x*.045,(q.y+bend*.4)*.9)).g,c=texture2D(tn,q*vec2(.05,.05)).r;
 vec3 w=mix(vec3(.115,.055,.028),vec3(.40,.225,.115),smoothstep(.25,.75,a*.62+b*.38));w*=.72+.5*c;w=mix(w,w*vec3(.35,.32,.32),smoothstep(.62,.74,b)*.55);w*=mix(1.,.16,smoothstep(.482,.496,f));w*=.93+.14*hash(vec2(id,3.));return w;}
vec3 sky(vec2 w){float h=w.y;vec3 c=mix(vec3(.17,.27,.42),vec3(.05,.095,.20),smoothstep(3.,14.,h));vec2 g=floor(w*3.1),f=fract(w*3.1)-.5;float s=step(.955,hash(g));c+=vec3(.6,.7,.85)*s*(1.-smoothstep(.02,.13,length(f-(hash(g+7.)-.5)*.6)))*smoothstep(7.,10.,h);
 float x=w.x*.55;float id=floor(x),fx=fract(x);float top=5.4+2.2*hash(vec2(id,1.))+(hash(vec2(id,2.))>.5?.9*(1.-abs(fx*2.-1.)):0.);float far=5.9+1.5*noise(vec2(w.x*.35,2.));c=mix(c,vec3(.055,.095,.165),smoothstep(.05,-.05,h-far));c=mix(c,vec3(.020,.034,.062),smoothstep(.05,-.05,h-top));
 vec2 wq=fract(vec2(x*3.,h*.95))-.5;float ww=step(abs(wq.x),.17)*step(abs(wq.y),.24)*step(h,top-.6);c=mix(c,vec3(.035,.058,.100),ww);return c;}
void main(){vec2 px=pix();vec3 g=ground(px,0.);vec3 c;
 if(g.y>Y0){float z=(g.y-Y0)*uC2.z/uC2.w;vec2 w=vec2(g.x,z);vec3 p=vec3(g.x,Y0,z);float t1=texture2D(tn,w*.05).r,t2=texture2D(tn,w*.31).g;
  vec3 l=lit(p,vec3(0.,-1.,0.));c=vec3(.19,.22,.24)*(.75+.35*t1+.15*t2)*l;c*=.55+.45*smoothstep(0.,1.2,z);
  float in_=pane(w,.03);float fr=smoothstep(-8.3,-8.2,w.x)*(1.-smoothstep(20.2,20.3,w.x))*step(2.5,z);
  vec3 wd=vec3(.40,.37,.31)*(.75+.4*texture2D(tn,vec2(w.x*.3,w.y*.05)).g);float ed=pane(w+vec2(.16,.14),.10);vec3 f=wd*(l*1.05+vec3(.30,.42,.60)*.55*ed);
  c=mix(c,f,fr);vec3 k=sky(w)*1.12;k*=1.-.25*uLamp.w;c=mix(c,k,in_);
  float sill=smoothstep(2.0,2.05,z)*(1.-smoothstep(2.7,2.75,z))*smoothstep(-9.1,-9.,w.x)*(1.-smoothstep(21.,21.1,w.x));c=mix(c,wd*1.1*(l+vec3(.3,.42,.6)*.5*smoothstep(2.45,2.7,z)),sill);c*=1.-.55*smoothstep(2.0,1.3,z)*smoothstep(.9,1.9,z)*step(-9.,w.x);
 }else{vec3 a=wood(g.xy);float h0=texture2D(tn,g.xy*vec2(.05,.9)).g,h1=texture2D(tn,g.xy*vec2(.05,.9)+vec2(0.,.012)).g,h2=texture2D(tn,g.xy*.045+.3).r,h3=texture2D(tn,g.xy*.045+vec2(.312,.3)).r;vec3 n=normalize(vec3((h2-h3)*2.2,(h0-h1)*1.6,1.));
  float m=moon(g)*shade(g,Ls,99.,.045);vec3 lv=uLamp.xyz-g;float d=length(lv);vec3 ld=lv/d;float ls=uLamp.w>.003?mix(1.,shade(g,ld,d-1.5,.05),.93):0.;
  float gd=length(cross(uLamp.xyz-g,Ls))/1.6;float cs=uGlobe*(1.-smoothstep(.75,1.08,gd));m*=1.-.42*cs*smoothstep(.55,1.,gd)-.12*cs;m+=uGlobe*moon(g)*exp(-pow(gd*3.2-.4,2.))*.55;
  vec3 I=AMB*.95+MOON*m*dot(n,Ls);float r2=d*d;vec3 ll=normalize(lv+vec3(0.,0.,2.6));I+=WARM*uLamp.w*ls*92.*(max(dot(n,ll),0.))/(r2+15.);I+=WARM*uLamp.w*.20/(1.+r2*.008);
  float ao=1.;for(int i=0;i<7;i++){if(oA[i].w<=0.)continue;vec3 e=oB[i].xyz-oA[i].xyz,w=g-oA[i].xyz;float s=clamp(dot(w.xy,e.xy)/max(dot(e.xy,e.xy),1e-3),0.,1.);vec3 q=oA[i].xyz+e*s;float k=length(g.xy-q.xy);ao*=1.-.72*oB[i].w*exp(-max(k-oA[i].w*.25,0.)*1.5/max(oA[i].w,.2))*smoothstep(oA[i].w*2.4,oA[i].w*.9,q.z);}
  for(int i=0;i<3;i++){if(bB[i].w<=0.)continue;ao*=1.-.6*bB[i].w*exp(-max(boxd(g.xy,bA[i],bB[i]),0.)*2.6);}
  c=a*I*ao;vec3 rf=reflect(rdir(),normalize(vec3(n.xy*.55,1.)));float fz=.035+.35*pow(1.-uC2.z,5.)*4.;c+=envw(g,rf,4.)*fz*(.35+1.1*h0)*ao*mix(.35,1.,m);
  c*=1.-.6*smoothstep(Y0-.8,Y0,g.y);
 }
 vec2 v=(px-uBox.zw*vec2(.62,.48))/uBox.zw;c*=1.-.42*smoothstep(.25,.95,length(v*vec2(1.,1.1)));c*=quiet(px);
 gl_FragColor=vec4(tone(c)+grain(px),1.);}`;

  // 立体的小东西：一个包围盒，里面沿视线走，碰到表面再上色。每样东西只要写 map（形状）和 mat（材质）
  const obj = (body, steps = 46) => COMMON + `uniform vec4 uPos;uniform vec3 uHalf;uniform float uK;uniform sampler2D tex;vec2 qr(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c+p.y*s,-p.x*s+p.y*c);}
float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}float cx(vec3 p,float r,float h,float e){vec2 q=vec2(length(p.yz)-r,abs(p.x)-h)+e;return length(max(q,0.))+min(max(q.x,q.y),0.)-e;}
${body}
void main(){vec2 px=pix();vec3 o=ground(px,uPos.z+uHalf.z+.2)-uPos.xyz,rd=rdir();o.xy=qr(o.xy,uPos.w);rd.xy=qr(rd.xy,uPos.w);float t=0.,d=1.,m=1e3;vec3 p=o,pm=o;for(int i=0;i<${steps};i++){p=o+rd*t;d=map(p);if(d<m){m=d;pm=p;}if(d<.002)break;t+=d*.94;if(t>uHalf.z*3.+uHalf.y*3.)break;}
 float a=1.-smoothstep(0.,1.3/uCam.z,m);if(a<=.01)discard;p=pm;vec2 e=vec2(.012,0.);vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
 vec3 alb=vec3(.5);float metal=0.,gloss=.15,rough=.3;mat(p,n,alb,metal,gloss);vec3 w=p,nw=n;w.xy=qr(p.xy,-uPos.w);nw.xy=qr(n.xy,-uPos.w);w+=uPos.xyz;nw=normalize(nw);
 vec3 I=lit(w,nw);I*=mix(.45,1.,smoothstep(-.05,.7,w.z+nw.z*.6));vec3 rf=reflect(rdir(),nw);vec3 E=env(w,rf);float fz=pow(1.-max(dot(nw,-rdir()),0.),4.);
 vec3 c=mix(alb*I+E*(gloss*.35+fz*.5*gloss*2.),alb*(E*1.25+I*.32),metal);gl_FragColor=vec4((tone(c*quiet(px))+grain(px)),1.)*a*op;}`;
  // 1 号干电池：铁皮、纸壳、正极的小铜帽
  const BATT = obj(`uniform float uFlip;float map(vec3 p){float b=cx(p,1.68,3.05,.13);b=min(b,cx(p+vec3(3.18,0.,0.),.52,.32,.07));b=max(b,-cx(p-vec3(3.05,0.,0.),1.42,.07,.02));return min(b,cx(p-vec3(2.97,0.,0.),.95,.09,.03));}
void mat(vec3 p,vec3 n,inout vec3 a,inout float m,inout float g){float r=length(p.yz),an=atan(p.z,-p.y);if(abs(p.x)<2.82&&r>1.5){vec2 t=vec2((p.x+2.82)/5.64,(atan(p.z,uFlip>.5?p.y:-p.y)+.75)/3.14159);vec4 k=texture2D(tex,t);if(uFlip>.5){vec4 k2=texture2D(tex,vec2(1.-t.x,t.y));if(abs(p.x)<1.5)k=k2;}a=k.rgb*k.rgb;float w=texture2D(tn,vec2(p.x*.09,an*.5)).r,w2=texture2D(tn,vec2(p.x*.5,an*1.9)).g;a*=.72+.5*w;a=mix(a,a*vec3(.55,.5,.45),smoothstep(.6,.78,w2)*.5);g=.28;
 if(p.z<-.3)a*=.8;}else{m=1.;float s=texture2D(tn,vec2(r*3.,p.x*3.)).g;a=vec3(.74,.73,.70)*(.75+.4*s);if(p.x<-3.05)a=vec3(.86,.68,.40)*(.8+.3*s);a=mix(a,vec3(.2,.17,.13),smoothstep(.12,.0,abs(abs(p.x)-2.86))*.7);}}`);
  // 手电筒：铜的筒身、拧下来的灯头
  const TORCH = obj(`float map(vec3 p){if(uK<.5){float q=length(p.yz);float rb=2.02-.045*smoothstep(-.3,.3,sin(p.x*7.))*smoothstep(3.2,3.,abs(p.x));float b=cx(p,rb,4.4,.12);b=max(b,-cx(p-vec3(1.2,0.,0.),1.80,4.4,.02));b=min(b,cx(p+vec3(4.25,0.,0.),2.16,.55,.14));b=min(b,max(cx(p-vec3(4.05,0.,0.),2.10,.30,.06),-cx(p-vec3(3.2,0.,0.),1.80,4.,.02)));return min(b,bx(p-vec3(.7,-.75,1.86),vec3(.95,.34,.26),.12));}
 float r=length(p.yz),h=mix(3.05,2.05,smoothstep(-.9,1.5,p.x));float b=max(max(r-h,abs(p.x-.2)-1.75),-(max(r-mix(2.8,1.0,smoothstep(-1.6,.8,p.x)),p.x-.9)))*.72;return min(b,max(abs(r-3.05)-.16,abs(p.x+1.4)-.28)-.03);}
void mat(vec3 p,vec3 n,inout vec3 a,inout float m,inout float g){m=1.;float r=length(p.yz),an=atan(p.z,p.y);float s=texture2D(tn,vec2(p.x*.12,an*.7)).r,s2=texture2D(tn,vec2(p.x*.9,an*2.2)).g;a=vec3(.80,.56,.27)*(.62+.6*s);a=mix(a,vec3(.16,.14,.09),smoothstep(.56,.75,s2)*.55);if(uK<.5){if(abs(p.x)<3.2)a*=.75+.25*smoothstep(-.6,.4,sin(p.x*7.));if(r<1.86)a=vec3(.06,.05,.045);if(p.z>1.95&&abs(p.x-.7)<1.)a=vec3(.035,.034,.036),m=.0,g=.35;}else if(r<h_(p.x)-.12&&p.x<.9){a=vec3(.86,.88,.90)*(.8+.25*s);}}`.replace('float map(', 'float h_(float x){return mix(3.05,2.05,smoothstep(-.9,1.5,x));}\nfloat map('), 60).replace('env(w,rf)', 'envw(w,rf,5.)');
  // 纸盒子：零件就装在里面
  const CARTON = obj(`float map(vec3 p){vec3 b=uHalf;float o=bx(p,b,.05);o=max(o,-bx(p-vec3(0.,0.,.22),b-vec3(.13,.13,0.),.02));vec3 q=p-vec3(0.,-b.y-.02,b.z);q.yz=vec2(q.y*.80+q.z*.6,-q.y*.6+q.z*.80);return min(o,bx(q-vec3(0.,-.95,0.),vec3(b.x-.05,.95,.055),.03));}
void mat(vec3 p,vec3 n,inout vec3 a,inout float m,inout float g){float s=texture2D(tn,p.xy*.21+p.z*.1).g,c=.5+.5*sin((abs(n.x)>.6?p.y:p.x)*16.);a=vec3(.43,.29,.165)*(.72+.5*s)*(.94+.06*c);if(p.z>uHalf.z-.03&&p.y>-uHalf.y)a*=.72+.3*step(.5,fract(p.x*4.+p.y*4.));g=.03;}`);
  // 木座：两根铜柱，uK 是铜片抬起的角度；uK 小于 0 时没有铜片，是空的缺口
  const BASE = obj(`float map(vec3 p){float b=bx(p+vec3(0.,0.,.40),vec3(2.35,.95,.25),.10);vec3 q=vec3(abs(p.x)-1.55,p.y,p.z);b=min(b,max(length(q.xy)-.30,abs(q.z-.0)-.30)-.03);b=min(b,max(length(q.xy)-.42,abs(q.z+.08)-.07)-.02);
 if(uK>-.5){vec3 k=p-vec3(-1.55,0.,.30);float c=cos(uK),s=sin(uK);k.xz=vec2(k.x*c+k.z*s,-k.x*s+k.z*c);b=min(b,bx(k-vec3(1.62,0.,.05),vec3(1.95,.24,.05),.03));b=min(b,length((k-vec3(3.45,0.,.22)))-.27);}else{vec3 k=vec3(abs(p.x)-1.22,p.y,p.z-.30);b=min(b,bx(k,vec3(.42,.34,.045),.03));}return b;}
void mat(vec3 p,vec3 n,inout vec3 a,inout float m,inout float g){if(p.z<-.14&&length(vec2(abs(p.x)-1.55,p.y))>.45||p.z<-.155){float s=texture2D(tn,vec2(p.x*.05,p.y*.6+p.z*.6)).g;a=mix(vec3(.10,.045,.025),vec3(.30,.15,.075),s);g=.35;}else{m=1.;float s=texture2D(tn,p.xy*.6).g;a=vec3(.90,.60,.30)*(.7+.45*s);
 if(uK>-.5){vec3 k=p-vec3(-1.55,0.,.30);float c=cos(uK),s2=sin(uK);k.xz=vec2(k.x*c+k.z*s2,-k.x*s2+k.z*c);if(length(k-vec3(3.45,0.,.22))<.31)a=vec3(.035,.03,.03),m=0.,g=.8;}}}`);
  // 放进口子的六样东西
  const ITEM = obj(`float seg(vec2 p,vec2 a,vec2 b){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float ex(float d,float z,float h){vec2 q=vec2(d,abs(z)-h);return length(max(q,0.))+min(max(q.x,q.y),0.);}
float map(vec3 p){vec2 q=p.xy;if(uK<.5){float d=max(length((q+vec2(1.05,0.))*vec2(1.,.92))-.62,.25-length(q+vec2(1.28,0.)));d=min(d,rb(q-vec2(.55,0.),vec2(1.15,.17),.05));d=min(d,rb(q-vec2(1.42,-.27),vec2(.10,.20),.02));d=min(d,rb(q-vec2(1.12,-.24),vec2(.08,.15),.02));d=min(d,rb(q-vec2(1.62,-.21),vec2(.07,.13),.02));return ex(d+.03,p.z,.06)-.03;}
 if(uK<1.5)return bx(p,vec3(1.45,.62,.36),.10);
 if(uK<2.5){float a=abs(rb(q-vec2(0.,0.),vec2(1.55,.40),.40));if(q.x<-1.1&&q.y<0.)a=max(a,seg(q,vec2(-1.1,-.40),vec2(1.,-.40)));float b=abs(rb(q-vec2(.22,.02),vec2(1.12,.25),.25));if(q.x>.75&&q.y>0.)b=seg(q,vec2(-1.,.27),vec2(.75,.27));return length(vec2(min(a,b),p.z))-.062;}
 if(uK<3.5)return ex(rb(q,vec2(1.75,.36),.34)+.03,p.z,.06)-.03;if(uK<4.5)return cx(p,.13,1.72,.03);return ex(rb(q,vec2(1.8,.50),.06)+.03,p.z,.07)-.03;}
void mat(vec3 p,vec3 n,inout vec3 a,inout float m,inout float g){float s=texture2D(tn,p.xy*.5+uK*.13).g,s1=texture2D(tn,p.xy*.17+uK*.1).r;if(uK<.5){m=1.;a=vec3(.86,.62,.28)*(.55+.7*s1);a=mix(a,vec3(.20,.15,.08),smoothstep(.58,.75,s)*.5);}
 else if(uK<1.5){a=vec3(.78,.76,.71)*(.8+.3*s1);if(p.x>-.42){a=vec3(.10,.24,.36)*(.8+.35*s1);if(abs(p.x-1.2)<.05||abs(p.x+.30)<.04)a=vec3(.75,.72,.62);}else a=mix(a,vec3(.33,.32,.33),smoothstep(.45,.7,s)*smoothstep(-.9,-1.45,p.x)*.9);g=.05;}
 else if(uK<2.5){m=1.;a=vec3(.80,.82,.84);}else if(uK<3.5){float w=texture2D(tn,vec2(p.x*.05,p.y*.9)).g;a=mix(vec3(.42,.29,.16),vec3(.72,.55,.35),w);g=.05;}
 else if(uK<4.5){a=vec3(.075,.08,.088)*(.7+.7*s);g=.75;m=.15;}else{a=vec3(.78,.50,.10)*(.85+.2*s1);g=.6;float u=fract(p.x*4.+.5)-.5,k=step(.5,fract((p.x*4.+.5)*.2));if(abs(u)<.09&&p.y>.18-.0*k&&p.z>.05&&abs(p.x)<1.65)a=vec3(.12,.07,.03);}}`);

  // 小灯泡：绕着轴转一圈的形状，沿轴量 a，往上量 b，朝镜头量 c。uCut 从 0 到 1，把灯头靠我们的一半切掉
  const BULB = COMMON + `uniform vec4 uTip,uAx;uniform float uCut,uHot,uWire;
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(a,b,h)+k*h*(1.-h);}
float glass(float a){float e=a-5.05;float g=e*e<3.42?sqrt(3.4225-e*e):0.;float n=a<4.6?mix(.93,.99,smoothstep(3.,4.,a)):0.;return a<3.02?0.:(a<4.6?sm(n,g,.22):g);}
float metal(float a){if(a<0.)return 0.;if(a<.36)return .50*sqrt(max(0.,1.-pow((.36-a)/.36,2.)));if(a<.80)return mix(.72,1.06,smoothstep(.36,.80,a));if(a<3.08)return 1.14;return 0.;}
float sg(vec2 p,vec2 a,vec2 b){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}
float lead(vec2 p){float d=sg(p,vec2(.2,0.),vec2(2.1,0.));d=min(d,sg(p,vec2(2.1,0.),vec2(3.0,-.30)));d=min(d,sg(p,vec2(3.0,-.30),vec2(3.75,-.30)));d=min(d,sg(p,vec2(3.75,-.30),vec2(5.0,-.82)));
 d=min(d,sg(p,vec2(2.35,1.06),vec2(2.9,.30)));d=min(d,sg(p,vec2(2.9,.30),vec2(3.75,.30)));return min(d,sg(p,vec2(3.75,.30),vec2(5.0,.82)));}
void main(){vec2 px=pix();vec2 s=vec2(px.x-uTip.x,uTip.y-px.y)/uCam.z/uTip.w;vec2 q=vec2(s.x*uAx.x+s.y*uAx.y,-s.x*uAx.y+s.y*uAx.x);if(uAx.z<0.)q.x=-q.x;float aa=1.2/uCam.z/uTip.w;
 vec3 X=vec3(uAx.x,uAx.y*uC2.z,uAx.y*uC2.w),B=vec3(-uAx.y,uAx.x*uC2.z,uAx.x*uC2.w),Z=vec3(0.,-uC2.w,uC2.z);if(uAx.z<0.)X=-X;
 vec4 o=vec4(0.);vec3 tip=uAx.w*vec3(0.,0.,1.)+vec3(ground(uTip.xy,uAx.w).xy,0.);
 float M=metal(q.x),G=glass(q.x),ca=cos(0.);vec3 lead3=vec3(0.);float ld=lead(q);
 // 玻璃里面：芯柱、两根支架、灯丝
 if(G>0.){float inG=smoothstep(aa,-aa,abs(q.y)-G);if(inG>0.){float c=sqrt(max(G*G-q.y*q.y,0.)),dr=(glass(q.x+.02)-glass(q.x-.02))/.04;vec3 n=normalize(vec3(-dr,q.y/G,c/G));vec3 nw=normalize(X*n.x+B*n.y+Z*n.z),wp=tip+uTip.w*(X*q.x+B*q.y+Z*c);
  vec3 col=vec3(.012,.018,.03)+WARM*uHot*.10;float al=.16+.10*uHot;
  float st=smoothstep(aa,-aa,max(abs(q.y)-mix(.52,.42,smoothstep(3.,3.7,q.x)),q.x-3.86-.10*cos(q.y*4.)));vec3 sc=vec3(.10,.14,.18)*(lit(wp,normalize(B*.6+Z*.8))*1.4)+vec3(.10,.15,.22)*smoothstep(.25,.5,abs(q.y));col=mix(col,sc,st*.7);al=mix(al,.75,st);
  float w=smoothstep(.055+aa,.055-aa,ld);vec3 wn=normalize(B*.7+Z*.7);vec3 wc=vec3(.80,.62,.42)*(lit(wp,wn)*.9+env(wp,reflect(rdir(),wn))*.6+WARM*uHot*1.2);col=mix(col,wc,w);al=mix(al,1.,w);
  float ft=q.y*26.,fx=5.02+.16*cos(q.y*1.9)-.11,fd=abs(q.x-fx-.085*sin(ft))/sqrt(1.+4.9*cos(ft)*cos(ft)),in_=smoothstep(.86,.82,abs(q.y));float f=smoothstep(.030+.022*uHot+aa,.030+.022*uHot-aa*.5,fd)*in_;
  float fb=length(vec2(q.x-fx,max(abs(q.y)-.78,0.)));vec3 hot=vec3(3.6,2.5,1.25)*uHot;col=mix(col,vec3(.24,.25,.28)*(1.-uHot)+hot,f);al=mix(al,1.,f);
  float bl=uHot*exp(-fb*fb*9.);col+=vec3(1.25,.66,.24)*bl*.9;al=max(al,min(1.,bl*.8));col+=WARM*uHot*.30*exp(-fb*1.1);al=max(al,uHot*.42*exp(-fb*.7));
  float fz=pow(1.-n.z,3.2);vec3 E=env(wp,reflect(rdir(),nw));float hi=smoothstep(.45,1.1,E.b);col=mix(col,E*1.15+vec3(.16,.23,.34)*fz+WARM*uHot*.5*fz,clamp(.06+fz*.8+hi*.62,0.,1.));al=max(al,clamp(fz*.85+hi*.75,0.,1.));
  o=vec4(col,al)*inG;o.rgb=col;o.a=al*inG;}}
 // 灯头：螺纹铜壳、黑色的隔圈、底下的锡点
 float th=0.,edge=M;if(q.x>.86&&q.x<2.86)edge=M+.075*sin(q.x*13.5+sign(q.y)*.55);
 float inM=smoothstep(aa,-aa,abs(q.y)-edge)*step(-aa,q.x)*step(q.x,3.08);
 if(inM>0.){float r=max(edge,.02),yy=clamp(q.y/r,-.999,.999),c=sqrt(1.-yy*yy);float ph=q.x*13.5+asin(yy)*.55,dr=(metal(q.x+.03)-metal(q.x-.03))/.06;if(q.x>.86&&q.x<2.86)dr=1.05*cos(ph);if(q.x>2.86)dr=(2.97-q.x)*-6.;dr=clamp(dr,-2.4,3.);
  float cut=mix(1.25,0.,uCut);bool open=uCut>.001&&c*r>cut&&q.x>.36;vec3 n=normalize(vec3(-dr,yy,c));vec3 col;
  vec3 wp=tip+uTip.w*(X*q.x+B*q.y+Z*c*r),nw=normalize(X*n.x+B*n.y+Z*n.z);float s1=texture2D(tn,vec2(q.x*.3,asin(yy)*.35)).g,s2=texture2D(tn,vec2(q.x*.08,asin(yy)*.12+.4)).r;
  if(!open){vec3 I=lit(wp,nw),E=env(wp,reflect(rdir(),nw));if(q.x<.36)col=vec3(.62,.63,.64)*(.7+.5*s1)*(E*.75+I*.6);else if(q.x<.80)col=vec3(.013,.013,.014)*I+E*.022;else{vec3 a=vec3(.90,.64,.31)*(.58+.6*s2);a=mix(a,vec3(.22,.15,.08),smoothstep(.55,.75,s1)*.45);col=a*(E*1.15+I*.42);col*=.62+.38*smoothstep(-1.,.4,sin(ph));}}
  else{float ay=abs(q.y),ri=1.02;vec3 I=lit(wp,normalize(Z+B*.3))*1.25+AMB*.6;
   if(q.x>.80&&ay>ri-.02)col=vec3(.95,.66,.32)*(I*.75+.05)*(.8+.4*s1);                                     // 铜壳的断面
   else if(q.x<1.12&&ay>.10)col=vec3(.012,.012,.013)*I*(.7+.6*s1)+.006*smoothstep(.06,.0,abs(q.x-1.10));     // 隔圈的断面
   else{float ci=-sqrt(max(ri*ri-q.y*q.y,0.));vec3 ni=normalize(vec3(.9*cos(q.x*13.5-q.y*.5),-q.y/ri,-ci/ri));vec3 nn=normalize(X*ni.x+B*ni.y+Z*ni.z);col=vec3(.62,.42,.20)*(.55+.5*s2)*(lit(wp,nn)*.55+env(wp,reflect(rdir(),nn))*.28)*(.55+.45*smoothstep(1.1,2.2,q.x));}
   float sh=smoothstep(.20,.05,length(vec2(lead(q+vec2(.05,.13)))));if(q.x>1.12&&ay<ri)col*=1.-.55*sh;
   float sol=smoothstep(.17+aa,.17-aa,length((q-vec2(2.33,1.0))*vec2(.8,1.)));float w=max(smoothstep(.075+aa,.075-aa,ld),sol);float up=clamp(ld/.075,0.,1.);vec3 wn=normalize(Z*(1.05-up*.5)+B*.45);vec3 wc=mix(vec3(1.,.50,.22),vec3(.66,.67,.69),sol)*(lit(wp,wn)*1.05+env(wp,reflect(rdir(),wn))*.5+vec3(.10,.05,.03));col=mix(col,wc,w*step(ay,1.12));}
  o=mix(o,vec4(col,1.),inM);}
 if(o.a<.004)discard;float A=o.a*op;gl_FragColor=vec4((tone(o.rgb*quiet(px))+grain(px))*A,A);}`;

  /* ========== 画布上的贴图 ========== */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const label = () => { const c = canvas(1024, 512), x = c.getContext('2d'), R = K.rng(5); x.fillStyle = '#8e2f22'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#e6d6ae'; x.fillRect(250, 0, 470, 512); x.fillStyle = '#c99a45'; [[236, 8], [726, 8], [70, 5], [940, 5]].forEach(([a, w]) => x.fillRect(a, 0, w, 512));
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#5a1c14'; x.font = '150px KeKai, "Kaiti SC", KaiTi, serif'; x.fillText('1.5 伏', 485, 205); x.font = '62px KeKai, "Kaiti SC", KaiTi, serif'; x.fillText('干 电 池', 485, 325); x.fillRect(330, 116, 310, 5); x.fillRect(330, 376, 310, 5);
    x.fillStyle = '#f0e2bd'; x.fillRect(118, 236, 84, 20); x.fillRect(150, 204, 20, 84); x.fillRect(800, 236, 84, 20); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '40,20,12' : '250,238,210'},${0.03 + R() * 0.08})`; x.fillRect(R() * 1024, R() * 512, 1 + R() * 26, 1 + R() * 2); } return c; };
  const SHADOW = COMMON + `uniform vec4 uR;uniform float uYaw,uSoft;void main(){vec2 g=ground(pix(),0.).xy-uR.xy;float c=cos(uYaw),s=sin(uYaw);g=vec2(g.x*c+g.y*s,-g.x*s+g.y*c);vec2 q=abs(g)-uR.zw;float d=length(max(q,0.))+min(max(q.x,q.y),0.);float a=(1.-smoothstep(-uSoft*.5,uSoft,d))*op;gl_FragColor=vec4(vec3(.004,.006,.012)*a,a);}`;

  /* ========== 画 ========== */
  let T = null, V, X, G0, SS, base, tiles = {}, LIT = 0, LP = [0, 0, 3];
  const startGL = (G) => { T = null; if (!G) return; const g = G.gl, tn = G.bake('void main(){float a=fbm(uv*7.),b=fbm(uv*46.+9.),c=noise(uv*190.);gl_FragColor=vec4(clamp(a*1.08,0.,1.),clamp((b*.72+c*.30)*1.02,0.,1.),c,1.);}', 512, 512); g.bindTexture(g.TEXTURE_2D, tn); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.MIRRORED_REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.MIRRORED_REPEAT);
    T = { tn, lab: G.tex(label(), 1024, 512), table: G.prog(TABLE), batt: G.prog(BATT), torch: G.prog(TORCH), carton: G.prog(CARTON), base: G.prog(BASE), item: G.prog(ITEM), bulb: G.prog(BULB), shadow: G.prog(SHADOW) }; };
  const pass = (prog, r, u) => { const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y)), x1 = Math.min(SS.w, Math.ceil(r.x + r.w)), y1 = Math.min(SS.h, Math.ceil(r.y + r.h)); if (x1 <= x0 || y1 <= y0) return; G0.draw(prog, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, { ...base, op: 1, ...u, uBox: [x0, y0, x1 - x0, y1 - y0] }); };
  // 一个中心在 (x,y,z)、半长宽高 h、转了 yaw 的东西，在屏幕上占多大一块
  const solid = (prog, x, y, z, yaw, h, u) => { if (u.op !== undefined && u.op < 0.01) return; const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = h[0] * c + h[1] * s, hy = h[0] * s + h[1] * c, p = P(x, y, z), w = hx * V.s + 4, t = (hy * CT + h[2] * ST) * V.s + 4; pass(prog, { x: p.x - w, y: p.y - t, w: 2 * w, h: 2 * t }, { uPos: [x, y, z, yaw], uHalf: h, ...u }); };
  const pane = (x, z) => smooth(-7.6, -6.4, x) * smooth(3, 4.2, z) * smooth(0.1, 0.9, Math.abs(x - 6.2)) * smooth(0.1, 0.9, Math.abs(z - 22)) * (x < 19 && z < 40 ? 1 : 0), moonAt = (x, y) => { const t = (Y0 - y) / LS[1]; return pane(x + LS[0] * t, LS[2] * t); };
  const quiet = (px) => (SS.panel ? lerp(0.26, 1, smooth(SS.panel.w * 0.7, SS.panel.w * 1.16, px)) : 1);
  // 画布上画的东西（导线、纸片）也受同样的光。x、y 是桌面坐标，返回颜色
  const shine = (rgb, x, y, k = 1, up = 0.7) => { const m = moonAt(x, y) * up * 1.1 * (1 - 0.42 * LIT), d2 = (x - LP[0]) ** 2 + (y - LP[1]) ** 2 + LP[2] ** 2, w = LIT * 34 * 0.8 / (d2 + 8), I = [0.07 + 0.56 * m + w, 0.115 + 0.9 * m + 0.6 * w, 0.205 + 1.52 * m + 0.265 * w], q = quiet(P(x, y).x) * k; return `rgb(${rgb.map((c, i) => Math.round(255 * Math.sqrt(1 - Math.exp(-Math.pow(c / 255, 2) * I[i] * q * 1.25)))).join(',')})`; };

  /* ---------- 各样东西在哪儿 ---------- */
  const batP = (W, lx, lz = 0) => { const b = W.bat, c = Math.cos(b.yaw), s = Math.sin(b.yaw); return { x: b.x + lx * c, y: b.y + lx * s + (1.7 + lz) * ZY }; };   // 返回的 y 都是“画面上的桌面位置”
  const bulbP = (W, a, b) => { const u = W.bulb, c = Math.cos(u.al), s = Math.sin(u.al); return { x: u.x + u.k * (a * c - b * s), y: u.y + u.z * ZY + u.k * (a * s + b * c) / CT }; };
  const baseP = (W, i) => ({ x: W.base.x + (i ? 1.55 : -1.55), y: W.base.y + 0.42 * ZY + 0.42 * ZY });
  const node = (W, n) => (n === 'P' ? batP(W, -3.42) : n === 'N' ? batP(W, 3.12) : n === 'T' ? bulbP(W, 0.03, 0) : n === 'S' ? bulbP(W, 1.95, 1.12) : n === 'A' ? baseP(W, 0) : baseP(W, 1));
  const out = (W, n) => { const f = W.bat.yaw > 1.5 ? -1 : 1; return n === 'P' ? [-f, 0.12] : n === 'N' ? [f, -0.1] : n === 'T' ? [-1, -0.12] : n === 'S' ? [W.sout || 0.05, 1] : n === 'A' ? [-1, 0.1] : W.base.x > 0 ? [0.25, -1] : [1, 0.1]; };
  // 两根线碰着同一个接点时，线头各朝一边错开，画面上看得出是两根，也各抓得到
  const mate = (W, e) => { if (!e.n) return null; for (const k of ['red', 'blue']) if (W.w[k].on) for (const o of W.w[k].e) if (o !== e && o.n === e.n) return o; return null; };
  const outE = (W, e) => { const d = out(W, e.n); if (!mate(W, e)) return d; const red = W.w.red.e.includes(e), k = e.n === 'S' ? 0.7 : 0.9, a = e.n === 'T' ? (red ? 0.15 : -1.4) : red ? k : -k, c = Math.cos(a), s = Math.sin(a); return [d[0] * c - d[1] * s, d[0] * s + d[1] * c]; };
  const cubic = (a, b, c, d, t) => { const u = 1 - t, q = (k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]; return { x: q('x'), y: q('y') }; };
  const wirePts = (W, w, N = 44) => { const [a, b] = w.e, d = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = clamp((w.len - d) * 0.42 + d * 0.33, 0.7, 6), dir = (e, o) => (e.n ? outE(W, e) : e.d || [(o.x - e.x) / d * 0.5, (o.y - e.y) / d * 0.5]), da = dir(a, b), db = dir(b, a), pts = [];
    if (w.via) { const m = w.via, t = m.d, ha = Math.min(2.2, 0.42 * Math.hypot(a.x - m.x, a.y - m.y)), hb = Math.min(2.2, 0.42 * Math.hypot(b.x - m.x, b.y - m.y)); for (let i = 0; i <= N; i++) { const s = (i / N) * 2; pts.push(s <= 1 ? cubic(a, { x: a.x + da[0] * ha, y: a.y + da[1] * ha }, { x: m.x - t[0] * ha, y: m.y - t[1] * ha }, m, s) : cubic(m, { x: m.x + t[0] * hb, y: m.y + t[1] * hb }, { x: b.x + db[0] * hb, y: b.y + db[1] * hb }, b, s - 1)); } return pts; }
    for (let i = 0; i <= N; i++) pts.push(cubic(a, { x: a.x + da[0] * k, y: a.y + da[1] * k }, { x: b.x + db[0] * k, y: b.y + db[1] * k }, b, i / N)); return pts; };

  /* ---------- 导线：胶皮、两头露出来的铜丝、影子 ---------- */
  const wire = (W, w) => {
    if (w.op < 0.01) return; const pts = wirePts(W, w), q = pts.map((p) => P(p.x, p.y)), r = 0.17 * V.s, n = q.length, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, (pts[i].y - pts[i - 1].y) * CT)); const Lw = cum[n - 1], bare = (i) => !!(cum[i] < 0.72 || cum[i] > Lw - 0.72 || (w.via && w.via.bare && Math.abs(i / (n - 1) - 0.5) < 0.055));
    X.save(); X.globalAlpha = w.op; X.lineCap = 'round'; X.lineJoin = 'round';
    X.save(); X.shadowColor = 'rgba(0,2,8,.95)'; X.shadowBlur = 0.16 * V.s * SS.dpr; X.shadowOffsetX = (-0.16 * V.s + 9999) * SS.dpr; X.shadowOffsetY = 0.17 * V.s * SS.dpr; X.lineWidth = 2 * r; X.strokeStyle = `rgba(0,0,0,${0.75 - 0.25 * LIT})`; X.beginPath(); q.forEach((p, i) => (i ? X.lineTo(p.x - 9999, p.y) : X.moveTo(p.x - 9999, p.y))); X.stroke(); X.restore();
    const run = (copper) => { for (const [wd, dx, dy, k, white] of copper ? [[1.25, 0, 0, 0.35, 0], [0.95, 0, 0, 1, 0], [0.35, 0.10, -0.28, 1.9, 0.5]] : [[2.0, 0, 0, 0.22, 0], [1.66, 0, 0, 0.72, 0], [1.05, 0.10, -0.24, 1.25, 0], [0.36, 0.16, -0.48, 1.7, 0.45]]) { X.lineWidth = Math.max(0.7, wd * r); for (let i = 1; i < n; i++) { if (bare(i) !== copper && !(copper && bare(i - 1))) continue; const c = copper ? [226, 150, 92] : w.col, m = pts[i]; X.strokeStyle = shine(c.map((v) => lerp(v, 255, white)), m.x, m.y - 0.3, k); X.beginPath(); X.moveTo(q[i - 1].x + dx * r, q[i - 1].y + dy * r); X.lineTo(q[i].x + dx * r, q[i].y + dy * r); X.stroke(); } } };
    run(true); run(false); for (const e of w.e) if (e.tape) tape(W, e); X.restore();
  };
  const tape = (W, e) => { const p = P(e.x, e.y), s = V.s, d = out(W, e.n || 'P'); X.save(); X.translate(p.x + d[0] * 0.05 * s, p.y); X.rotate(-0.12); const w = 0.95 * s, h = 0.62 * s; X.fillStyle = shine([226, 210, 170], e.x, e.y - 1, 0.85); X.beginPath(); X.moveTo(-w / 2, -h / 2); X.lineTo(w / 2, -h / 2 + 1); for (let i = 0; i <= 6; i++) X.lineTo(w / 2 + (i % 2) * 0.05 * s, -h / 2 + (h * i) / 6); for (let i = 6; i >= 0; i--) X.lineTo(-w / 2 - (i % 2) * 0.05 * s, -h / 2 + (h * i) / 6); X.fill(); X.fillStyle = 'rgba(20,14,6,.22)'; X.fillRect(-w / 2, h * 0.18, w, h * 0.32); X.fillStyle = 'rgba(255,250,230,.13)'; X.fillRect(-w / 2, -h * 0.42, w, h * 0.16); X.restore(); };

  /* ---------- 立体的东西，带一个没有 WebGL 时的简版 ---------- */
  const flat = (pts, col) => { X.fillStyle = col; X.beginPath(); pts.forEach((p, i) => (i ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y))); X.closePath(); X.fill(); };
  const tube = (cx, cy, hl, r, col, a = 0) => { X.save(); X.translate(cx, cy); X.rotate(-a); const g = X.createLinearGradient(0, -r, 0, r); g.addColorStop(0, K.mix(col, '#ffffff', 0.25)); g.addColorStop(0.35, col); g.addColorStop(1, K.mix(col, '#05070d', 0.75)); X.fillStyle = g; X.fillRect(-hl, -r, 2 * hl, 2 * r); X.restore(); };
  const battery = (W) => { const b = W.bat; if (b.op < 0.01) return; if (G0) return solid(T.batt, b.x, b.y, 1.7, b.yaw, [3.55, 1.72, 1.72], { op: b.op, tex: T.lab, uFlip: b.yaw > 1.5 ? 1 : 0 }); const f = b.yaw > 1.5 ? -1 : 1, p = P(b.x, b.y, 1.7), a = b.yaw > 1.5 ? 0 : b.yaw * CT; X.save(); X.globalAlpha = b.op; tube(p.x - f * 3.2 * V.s, p.y, 0.3 * V.s, 0.5 * V.s, '#b58a45', a); tube(p.x, p.y, 3.05 * V.s, 1.68 * V.s, '#7a2c20', a); tube(p.x, p.y, 1.4 * V.s, 1.68 * V.s, '#c9b98f', a); X.translate(p.x, p.y); X.rotate(-a); X.strokeStyle = '#f0e6cc'; X.lineWidth = 0.16 * V.s; X.beginPath(); const u = V.s, l = (x0, y0, x1, y1) => { X.moveTo(x0 * u, y0 * u); X.lineTo(x1 * u, y1 * u); }; l(-f * 2.2 - 0.35, 0, -f * 2.2 + 0.35, 0); l(-f * 2.2, -0.35, -f * 2.2, 0.35); l(f * 2.2 - 0.35, 0, f * 2.2 + 0.35, 0); X.stroke(); X.restore(); };
  const bulb = (W) => { const u = W.bulb; if (u.op < 0.01) return; const t = P(u.x, u.y, u.z), s = u.k * V.s; if (G0) { const c = P(u.x + u.k * 3.4 * Math.cos(u.al), 0).x, m = bulbP(W, 3.45, 0), q = P(m.x, m.y), hw = 3.85 * s, hh = 2.6 * s; return pass(T.bulb, { x: c - hw, y: q.y - hh, w: 2 * hw, h: 2 * hh }, { uTip: [t.x, t.y, 0, u.k], uAx: [Math.cos(u.al), Math.sin(u.al), 1, u.z], uCut: u.cut, uHot: Math.pow(W.hot, 0.8), op: u.op }); }
    X.save(); X.globalAlpha = u.op; X.translate(t.x, t.y); X.rotate(-u.al); X.scale(s, s); const lit_ = W.hot; X.fillStyle = K.mix('#8b8f96', '#ffffff', 0.1); X.beginPath(); X.arc(0.3, 0, 0.45, 0, TAU); X.fill(); X.fillStyle = '#0c0c10'; X.fillRect(0.36, -0.95, 0.5, 1.9); const g = X.createLinearGradient(0, -1.1, 0, 1.1); g.addColorStop(0, '#e0b066'); g.addColorStop(1, '#3a2510'); X.fillStyle = g; X.fillRect(0.8, -1.14, 2.25, 2.28); if (u.cut > 0.02) { X.fillStyle = '#1d140c'; X.fillRect(1.1, -1.0, 1.95, 2.0 * u.cut); }
    X.fillStyle = lit_ > 0.05 ? `rgba(255,190,110,${0.25 + 0.4 * lit_})` : 'rgba(150,185,220,.22)'; X.strokeStyle = 'rgba(190,215,240,.6)'; X.lineWidth = 0.06; X.beginPath(); X.moveTo(3.05, -0.95); X.lineTo(3.7, -1.05); X.arc(5.05, 0, 1.85, -2.55, 2.55); X.lineTo(3.05, 0.95); X.closePath(); X.fill(); X.stroke(); X.strokeStyle = '#b08a60'; X.lineWidth = 0.09; const ln = (a) => { X.beginPath(); a.forEach((p, i) => (i ? X.lineTo(p[0], -p[1]) : X.moveTo(p[0], -p[1]))); X.stroke(); }; ln([[u.cut > 0.5 ? 0.2 : 3.05, u.cut > 0.5 ? 0 : -0.3], ...(u.cut > 0.5 ? [[2.1, 0]] : []), [3, -0.3], [3.75, -0.3], [5, -0.82]]); ln([...(u.cut > 0.5 ? [[2.35, 1.06]] : []), [3, 0.3], [3.75, 0.3], [5, 0.82]]); X.strokeStyle = lit_ > 0.05 ? '#ffe9b8' : '#70747c'; X.lineWidth = 0.05 + 0.08 * lit_; ln([...Array(40).keys()].map((i) => [5.02 + 0.1 * (i % 2), -0.8 + i * 1.6 / 39])); X.restore(); };
  const baseBox = (W) => { const b = W.base; if (b.op < 0.01) return; if (G0) return solid(T.base, b.x, b.y, 0.68, 0, [2.6, 1.0, 1.9], { op: b.op, uK: b.gap ? -1 : b.ang }); X.save(); X.globalAlpha = b.op; const p = (x, y, z) => P(b.x + x, b.y + y, z); flat([p(-2.35, -0.95, 0), p(2.35, -0.95, 0), p(2.35, -0.95, 0.5), p(-2.35, -0.95, 0.5)], '#1d0f08'); flat([p(-2.35, -0.95, 0.5), p(2.35, -0.95, 0.5), p(2.35, 0.95, 0.5), p(-2.35, 0.95, 0.5)], '#4a2a17'); for (const s of [-1.55, 1.55]) { const c = p(s, 0, 0.9); X.fillStyle = '#c08a48'; X.beginPath(); X.arc(c.x, c.y, 0.32 * V.s, 0, TAU); X.fill(); } if (!b.gap) { const a = p(-1.55, 0, 1), e = p(-1.55 + 3.5 * Math.cos(b.ang), 0, 1 + 3.5 * Math.sin(b.ang)); X.strokeStyle = '#d59a55'; X.lineWidth = 0.3 * V.s; X.lineCap = 'round'; X.beginPath(); X.moveTo(a.x, a.y); X.lineTo(e.x, e.y); X.stroke(); } X.restore(); };
  const ITEMS = ['key', 'eraser', 'clip', 'stick', 'lead', 'ruler'], ITEMH = [0.1, 0.36, 0.065, 0.1, 0.13, 0.11], FLAT = ['#b8863f', '#8a8f92', '#aab2ba', '#a07a4c', '#2a2c30', '#b87c20'];
  const softShadow = (x, y, hx, hy, yaw, soft, op) => { if (!G0 || op < 0.02) return; const p = P(x, y), w = (hx + hy + soft) * V.s; pass(T.shadow, { x: p.x - w, y: p.y - w, w: 2 * w, h: 2 * w }, { uR: [x, y, hx, hy], uYaw: yaw, uSoft: soft, op }); };
  const item = (W, i) => { const t = W.it[ITEMS[i]]; if (t.op < 0.01) return; const h = ITEMH[i], z = t.z + h, hy = [0.6, 0.62, 0.42, 0.36, 0.13, 0.5][i]; softShadow(t.x - 0.3 * z - 0.05, t.y - 0.45 * z - 0.06, 1.55, hy * 0.75, t.yaw, 0.22 + 0.35 * t.z, t.op * (0.72 - 0.2 * t.z)); if (G0) return solid(T.item, t.x, t.y, z, t.yaw, [1.95, 0.75, h + 0.04], { op: t.op, uK: i }); const p = P(t.x, t.y, z); X.save(); X.globalAlpha = t.op; tube(p.x, p.y, 1.6 * V.s, Math.max(2, hy * CT * V.s), FLAT[i], t.yaw * CT); X.restore(); };

  const scene = (W) => {
    const oA = [], oB = [], bA = [], bB = [], cap = (a, b, r, op) => { if (op > 0.02 && oA.length < 28) { oA.push(...a, r); oB.push(...b, op); } }, bat = W.bat, u = W.bulb, c = Math.cos(bat.yaw), s = Math.sin(bat.yaw), ax = [Math.cos(u.al), Math.sin(u.al) * CT, Math.sin(u.al) * ST], B = (a) => [u.x + u.k * a * ax[0], u.y + u.k * a * ax[1], u.z + u.k * a * ax[2]];
    cap([bat.x - 2.1 * c, bat.y - 2.1 * s, 1.7], [bat.x + 2.1 * c, bat.y + 2.1 * s, 1.7], 1.68, bat.op); cap(B(1.0), B(2.3), 1.1 * u.k, u.op);
    const t = W.torch; if (t.op > 0.02) { const q = Math.cos(t.yaw), r = Math.sin(t.yaw); cap([t.x - 3.2 * q, t.y - 3.2 * r, 2.05], [t.x + 3.2 * q, t.y + 3.2 * r, 2.05], 2.05, t.op); const h = W.head, a = Math.cos(h.yaw), e = Math.sin(h.yaw); cap([h.x - 0.9 * a, h.y - 0.9 * e, 3], [h.x + 1.2 * a, h.y + 1.2 * e, 2.7], 2.7, t.op); }
    const bs = W.base; if (bs.op > 0.02) { bA.push(bs.x, bs.y, 0.27, 0); bB.push(2.35, 0.95, 0.54, bs.op); } const k = W.carton; if (k.op > 0.02) { bA.push(k.x, k.y, 1.3, k.yaw); bB.push(k.h[0], k.h[1], 2.6, k.op); }
    const pad = (a, n) => { while (a.length < n) a.push(0); return a; }; base.uLamp = [...B(5.05), W.hot]; LP = B(5.05); LIT = W.hot;
    if (G0) pass(T.table, { x: 0, y: 0, w: SS.w, h: SS.h }, { oA: pad(oA, 28), oB: pad(oB, 28), bA: pad(bA, 12), bB: pad(bB, 12), uGlobe: u.op });
    else { X.fillStyle = K.mix('#1b1a1e', '#6b4526', W.hot); X.fillRect(0, 0, SS.w, SS.h); for (let i = -8; i < 6; i++) { const y = P(0, i * 3.7).y; X.fillStyle = 'rgba(0,0,0,.35)'; X.fillRect(0, y, SS.w, 2); } const y0 = P(0, Y0).y; if (y0 > 0) { X.fillStyle = '#141c2a'; X.fillRect(0, 0, SS.w, y0); const a = P(-7, Y0, 3.6), b = P(19, Y0, 40); X.fillStyle = '#263f63'; X.fillRect(a.x, b.y, b.x - a.x, a.y - b.y); } }
    if (k.op > 0.01) { if (G0) solid(T.carton, k.x, k.y, k.h[2], k.yaw, [k.h[0] + 0.3, k.h[1] + 2, k.h[2] + 0.2], { op: k.op, uHalf: k.h }); else { const p = P(k.x, k.y, 1); X.save(); X.globalAlpha = k.op; X.fillStyle = '#5b412a'; X.fillRect(p.x - k.h[0] * V.s, p.y - 1.6 * V.s, 2 * k.h[0] * V.s, 3.2 * V.s); X.restore(); } }
    if (t.op > 0.01) { const h = W.head; if (G0) { solid(T.torch, h.x, h.y, 3.05, h.yaw, [2.1, 3.15, 3.15], { op: t.op, uK: 1 }); solid(T.torch, t.x, t.y, 2.05, t.yaw, [4.95, 2.25, 2.3], { op: t.op, uK: 0 }); } else { const p = P(t.x, t.y, 2); X.save(); X.globalAlpha = t.op; tube(p.x, p.y, 4.4 * V.s, 2 * V.s, '#a87a3c', t.yaw * CT); X.restore(); } }
  };

  /* ---------- 纸片：猜一猜的三张图、手电筒的剖面 ---------- */
  const PEN = '#3a3230', RED = '#a8392a', BLUE = '#2f5f8f';
  const onPaper = (x, y, w, h, rot, op, lift, f) => { if (op < 0.01) return; const p = P(x, y, lift * 0.3), s = V.s; X.save(); X.globalAlpha = op; X.translate(p.x, p.y); X.scale(s, s * lerp(CT, 1, 0.55)); X.rotate(rot); X.save(); X.shadowColor = 'rgba(0,2,8,.9)'; X.shadowBlur = (0.25 + lift * 0.4) * s * SS.dpr; X.shadowOffsetX = -(0.12 + lift * 0.2) * s * SS.dpr; X.shadowOffsetY = (0.14 + lift * 0.25) * s * SS.dpr; X.fillStyle = shine([244, 216, 166], x, y - 0.5, 1.05, 0.75); X.fillRect(-w / 2, -h / 2, w, h); X.restore(); X.fillStyle = 'rgba(20,24,40,.10)'; X.beginPath(); X.moveTo(-w / 2, h / 2); X.lineTo(w / 2, h / 2); X.lineTo(w / 2, h * 0.1); X.lineTo(-w / 2, h * 0.38); X.fill(); X.lineCap = 'round'; X.lineJoin = 'round'; f(); X.restore(); };
  const stroke = (pts, col, w = 0.07) => { X.strokeStyle = col; X.lineWidth = w; X.beginPath(); pts.forEach((p, i) => (p.length > 2 ? X.bezierCurveTo(...p) : i ? X.lineTo(...p) : X.moveTo(...p))); X.stroke(); };
  const skBattery = (x, y, k = 1) => { X.save(); X.translate(x, y); X.scale(k, k); X.strokeStyle = PEN; X.lineWidth = 0.07; X.strokeRect(-1.35, -0.62, 2.7, 1.24); X.strokeRect(-1.6, -0.24, 0.25, 0.48); X.lineWidth = 0.05; stroke([[-0.95, 0], [-0.55, 0]], PEN, 0.07); stroke([[-0.75, -0.2], [-0.75, 0.2]], PEN, 0.07); stroke([[0.6, 0], [1.0, 0]], PEN, 0.07); X.restore(); };
  const skBulb = (x, y, k = 1) => { X.save(); X.translate(x, y); X.scale(k, k); X.fillStyle = PEN; X.beginPath(); X.arc(0, 0, 0.13, 0, TAU); X.fill(); stroke([[0.12, -0.3], [0.12, 0.3]], PEN); X.strokeStyle = PEN; X.lineWidth = 0.07; X.strokeRect(0.16, -0.42, 0.9, 0.84); for (let i = 0; i < 3; i++) stroke([[0.34 + i * 0.22, -0.42], [0.42 + i * 0.22, 0.42]], PEN, 0.05); X.beginPath(); X.moveTo(1.06, -0.36); X.quadraticCurveTo(1.25, -0.36, 1.38, -0.55); X.arc(1.95, 0, 0.8, -2.36, 2.36); X.quadraticCurveTo(1.25, 0.36, 1.06, 0.36); X.stroke(); stroke([[1.06, -0.14], [1.75, -0.32], [1.75, 0.32], [1.06, 0.14]], PEN, 0.045); X.restore(); };
  const sketch = (i, k = 1) => { X.save(); X.scale(k, k); skBattery(0.05, -1.35); skBulb(-0.75, 1.35);
    stroke([[-1.55, -1.35], [-2.5, -1.3, -2.3, 1.35, -0.92, 1.35]], RED, 0.13);
    if (i === 1) stroke([[1.4, -1.35], [2.5, -1.2, 1.2, 0.2, 0, 0.35], [-0.8, 0.45, -1.2, 0.9, -0.82, 1.22]], BLUE, 0.13);
    if (i === 2) stroke([[1.4, -1.35], [2.6, -1.35, 2.0, -0.25, 0.7, -0.05], [0.1, 0.05, -0.1, 0.4, -0.1, 0.9]], BLUE, 0.13);
    const dot = (x, y, col) => { X.fillStyle = col; X.beginPath(); X.arc(x, y, 0.2, 0, TAU); X.fill(); }; dot(-0.95, 1.38, RED); if (i === 1) dot(-0.8, 1.1, BLUE); if (i === 2) dot(-0.1, 0.92, BLUE); X.restore(); };
  const CARD = (W, i) => (SS.portrait ? { x: [-3.15, 3.15, 0][i], y: [4.1, 3.7, -4.2][i], r: [-0.03, 0.025, -0.015][i], h: 6.1 } : { x: (i - 1) * 6.1, y: [0.4, -0.3, 0.5][i], r: [-0.05, 0.03, -0.02][i], h: 8.2 });
  const cards = (W) => { const o = W.o.p2; if (o < 0.01) return; const g = K.mem('wire'); for (let i = 0; i < 3; i++) { const c = CARD(W, i), l = W.lift[i]; onPaper(c.x, c.y + l * 0.3, 5.8, c.h, c.r * (1 - l * 0.6), o * (g == null ? 1 : lerp(0.72, 1, l)), 0.05 + l, () => { X.save(); X.translate(0.1, c.h > 7 ? 0.5 : 0.35); sketch(i, 1.06); X.restore(); X.fillStyle = PEN; X.font = '1.1px KeKai, "Kaiti SC", KaiTi, serif'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText('甲乙丙'[i], -2.25, -c.h / 2 + 0.75); }); } };
  // 手电筒从中间剖开：弹簧、电池、灯泡、开关和铜筒身。path 从 0 到 1，把电走的圈描出来
  const torchCard = (W, op, path) => onPaper(0, 0.2, 15.5, 9.4, -0.012, op, 0.1, () => {
    X.strokeStyle = PEN; X.lineWidth = 0.09; X.fillStyle = 'rgba(176,122,50,.55)'; for (const y of [-1.75, 1.45]) { const w = y < 0 ? 7.1 : 9.0; X.fillRect(-6.3, y, w, 0.3); X.strokeRect(-6.3, y, w, 0.3); } X.fillRect(-6.6, -1.75, 0.3, 3.5); X.strokeRect(-6.6, -1.75, 0.3, 3.5);
    X.beginPath(); X.moveTo(2.7, -1.75); X.lineTo(4.6, -2.9); X.lineTo(5.4, -2.9); X.lineTo(5.4, 2.9); X.lineTo(4.6, 2.9); X.lineTo(2.7, 1.75); X.stroke(); X.beginPath(); X.moveTo(3.0, -0.42); X.quadraticCurveTo(3.6, -2.2, 4.9, -2.7); X.moveTo(3.0, 0.42); X.quadraticCurveTo(3.6, 2.2, 4.9, 2.7); X.stroke();
    stroke([...Array(9).keys()].map((i) => [-6.25 + i * 0.29, i % 2 ? 0.6 : -0.6]), PEN, 0.07); X.fillStyle = 'rgba(142,58,44,.35)'; X.fillRect(-3.93, -1.2, 5.3, 2.4); X.strokeStyle = PEN; X.lineWidth = 0.08; X.strokeRect(-3.93, -1.2, 5.3, 2.4); X.strokeRect(1.37, -0.4, 0.48, 0.8); stroke([[-3.5, 0.75], [-3.0, 0.75]], PEN, 0.08); stroke([[0.5, 0.75], [1.0, 0.75]], PEN, 0.08); stroke([[0.75, 0.5], [0.75, 1.0]], PEN, 0.08); skBulb(2.05, 0, 0.98); stroke([[2.45, -0.42], [2.45, -1.5]], PEN, 0.12); stroke([[0.45, -1.62], [2.55, -1.62]], PEN, 0.2); X.fillStyle = PEN; X.fillRect(1.0, -2.15, 1.1, 0.42); stroke([[2.45, 0.42], [2.45, 0.75]], PEN, 0.05);
    if (path > 0) { const pts = [[-6.15, 0], [-5.2, 0], [1.95, 0], [3.0, -0.14], [3.72, -0.32], [3.72, 0.32], [3.2, 0.3], [2.62, -0.42], [2.45, -0.7], [2.45, -1.62], [-6.45, -1.62], [-6.45, 0], [-6.15, 0]], L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const to = path * L[L.length - 1], q = [pts[0]]; for (let i = 1; i < pts.length; i++) { if (L[i] <= to) q.push(pts[i]); else { const t = (to - L[i - 1]) / (L[i] - L[i - 1]); q.push([lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)]); break; } } stroke(q, RED, 0.17); }
    X.fillStyle = PEN; X.textAlign = 'center'; X.textBaseline = 'middle'; X.font = '0.85px KeKai, "Kaiti SC", KaiTi, serif'; X.fillText('把手电筒剖开看', -4.4, -3.7); X.fillText('开关', 1.55, -2.75); if (path > 0.98) { X.fillStyle = RED; X.fillText('从铜筒身回去', -3.0, -2.45); }
  });

  /* ---------- 小铜珠：替我们指路 ---------- */
  const INNER = [[0.03, 0], [2.1, 0], [3, -0.3], [3.75, -0.3], [5.0, -0.8], [5.1, -0.4], [5.12, 0], [5.1, 0.4], [5.0, 0.8], [3.75, 0.3], [2.9, 0.3], [2.33, 1.04], [1.95, 1.12]];
  const loop = (W) => { const seg = [...wirePts(W, W.w.red), ...INNER.map((p) => bulbP(W, p[0], p[1])), ...wirePts(W, W.w.blue)], ext = seg.length; seg.push(batP(W, 2.5), batP(W, -2.8), batP(W, -3.42)); const cum = [0]; for (let i = 1; i < seg.length; i++) cum.push(cum[i - 1] + Math.hypot(seg[i].x - seg[i - 1].x, (seg[i].y - seg[i - 1].y) * CT)); return { seg, cum, out: cum[ext - 1], all: cum[cum.length - 1] }; };
  const along = (L, s) => { s = K.wrap(s, L.all); let i = 1; while (i < L.cum.length - 1 && L.cum[i] < s) i++; const t = clamp((s - L.cum[i - 1]) / Math.max(1e-6, L.cum[i] - L.cum[i - 1])); return { x: lerp(L.seg[i - 1].x, L.seg[i].x, t), y: lerp(L.seg[i - 1].y, L.seg[i].y, t) }; };
  const beadAt = (p, r, op, main) => { const q = P(p.x, p.y); r *= V.s; X.save(); X.globalAlpha = op; X.shadowColor = 'rgba(0,0,0,.85)'; X.shadowBlur = 0.35 * r * SS.dpr; X.shadowOffsetX = -0.3 * r * SS.dpr; X.shadowOffsetY = 0.4 * r * SS.dpr; const g = X.createRadialGradient(q.x + r * 0.3, q.y - r * 0.4, 0, q.x, q.y, r); g.addColorStop(0, '#fff6df'); g.addColorStop(0.35, main ? '#f3bd62' : '#eab45c'); g.addColorStop(1, '#7a4516'); X.fillStyle = g; X.beginPath(); X.arc(q.x, q.y, r, 0, TAU); X.fill(); X.restore(); };
  const trail = (L, a, b, op) => { X.save(); X.globalAlpha = op; X.lineCap = 'round'; X.lineJoin = 'round'; X.strokeStyle = '#ffd792'; X.lineWidth = Math.max(2, 0.10 * V.s); X.setLineDash([0.02 * V.s, 0.30 * V.s]); X.beginPath(); for (let s = a; s <= b; s += 0.15) { const p = along(L, s), q = P(p.x, p.y); s === a ? X.moveTo(q.x, q.y) : X.lineTo(q.x, q.y); } X.stroke(); X.restore(); };

  /* ========== 每一页的布置 ========== */
  const BAT = { x: -1.2, y: 3.2, yaw: -0.16, op: 1 }, LAMP0 = { x: -0.9, y: -3.3, z: 1.28, al: 0.12, k: 0.9, op: 1, cut: 0 }, SW = [{ x: -5.6, y: -4.6 }, { x: 6.6, y: 3.2 }];
  const FREE = { red: [{ x: -4.6, y: 5 }, { x: -6.2, y: -1.2 }], blue: [{ x: 2, y: 4 }, { x: 7.2, y: 2.4 }] };
  const WALL = { torch: { x: 5.4, y: 7.4, yaw: 0.10 }, head: { x: -2.3, y: 7.0, yaw: 0.42 }, carton: { x: -8.4, y: 5.4, yaw: 0.22, h: [2.5, 1.9, 1.3] } };
  const CAM = { p1: (p) => (p ? [-7.6, 7.6, -7.2, 11.2] : [-10.6, 11.2, -6.4, 15.0]), p2: (p) => (p ? [-6.6, 6.6, -8.6, 8.4] : [-9.3, 9.3, -6.4, 6.4]), p3: (p) => (p ? [-8.2, 8.4, -7.6, 8.2] : [-8.8, 8.8, -8.6, 8.6]), p4: () => [-1.6, 6.4, -5.9, 2.9], p5: (p) => (p ? [-8.2, 8.4, -7.6, 8.2] : [-8.8, 8.8, -8.6, 8.6]), p6: (p) => (p ? [-7.4, 7.0, -6.2, 8.0] : [-8.0, 7.8, -7.4, 8.4]), p7: (p) => (p ? [-8.6, 9.6, -7.4, 8.6] : [-9.0, 9.8, -8.0, 9.4]), p8: (p) => (p ? [-9.0, 8.6, -14.6, 7.4] : [-9.6, 9.2, -14.8, 7.6]), p9: (p) => (p ? [-8.4, 8.6, -7.0, 8.2] : [-9.0, 9.0, -8.0, 8.8]), p10: (p) => (p ? [-8.8, 8.6, -7.4, 11.4] : [-12.4, 12.4, -7.4, 15.8]) };
  const camOf = (k, p) => { const c = CAM[k](p); return { x0: c[0], x1: c[1], y0: c[2], y1: c[3] }; };
  const setup = () => ({ page: '', cam: camOf('p1', false), bat: { ...BAT, op: 0 }, bulb: { ...LAMP0, op: 0 }, base: { ...SW[0], op: 0, ang: 0.5, gap: false }, torch: { ...WALL.torch, op: 0 }, head: { ...WALL.head }, carton: { ...WALL.carton, op: 0 }, hot: 0, o: { p2: 0 }, sw: 0, seen: {}, put: null, held: null, bead: { s: 0, auto: 0, done: false, op: 0 }, quiz: { i: -1, path: 0, card: 0 },
    w: { red: { col: [176, 48, 36], len: 11, op: 0, e: [{ n: 'P', tape: true, ...FREE.red[0] }, { n: null, ...FREE.red[1] }] }, blue: { col: [52, 96, 150], len: 11, op: 0, e: [{ n: 'N', tape: true, ...FREE.blue[0] }, { n: null, ...FREE.blue[1] }] }, yel: { col: [196, 152, 62], len: 6, op: 0, e: [{ n: 'B', x: -4, y: -4 }, { n: 'T', x: -1, y: -2 }] } },
    it: Object.fromEntries(ITEMS.map((k) => [k, { x: 0, y: -9, z: 0, yaw: 0, op: 0, seen: false }])) });
  const wireTo = (W, k, a, b, len) => { const w = W.w[k]; w.on = !!a || !!b; w.via = null; w.len = len || 11; [a, b].forEach((n, i) => { const e = w.e[i]; e.hold = false; if (typeof n === 'string') { e.n = n; e.d = null; e.tape = n === 'P' || n === 'N'; } else if (n) { e.n = null; e.tape = false; K.stop(e); K.to(e, { x: n.x, y: n.y }, 0.6); e.d = n.d; } }); };
  const stage = (W, from, page, { bat, bulb, base: bs, red, blue, yel, room, items } = {}) => {
    W.page = page; const snap = from < 0, t = snap ? 0.001 : 0.9, go = (o, to) => { K.stop(o); K.to(o, to, t); }; go(W.cam, camOf(page, K.S.portrait)); go(W.o, { p2: page === 'p2' ? 1 : 0 }); go(W.quiz, { card: 0, path: 0 }); W.quiz.i = -1; W.held = null; W.put = W.going = null; W.bead.op = 0; W.touch = null; W.sout = 0.05;
    const place = (o, home, on) => { const hid = o.op < 0.02, { op, ...pos } = { ...home, ...(on || {}) }; if (on && hid && !snap) { K.stop(o); Object.assign(o, pos); K.to(o, { op: 1 }, t); } else go(o, on ? { ...pos, op: 1 } : { op: 0 }); };
    place(W.bat, BAT, bat); place(W.bulb, LAMP0, bulb); place(W.base, { ...SW[0], ang: 0.5 }, bs); if (bs) W.base.gap = !!bs.gap_; go(W.torch, { op: room ? 1 : 0 }); go(W.carton, { op: room ? 1 : 0 });
    for (const [k, v] of [['red', red], ['blue', blue], ['yel', yel]]) { const w = W.w[k]; if (v) { const hid = w.op < 0.02; wireTo(W, k, ...v); if (hid || snap) { w.e.forEach((e, i) => { const n = v[i]; K.stop(e); Object.assign(e, typeof n === 'string' ? {} : { x: n.x, y: n.y }); e.fresh = true; }); } K.stop(w); K.to(w, { op: 1 }, t); } else { w.on = false; K.stop(w); K.to(w, { op: 0 }, snap ? 0.001 : 0.35); } }
    ITEMS.forEach((k, i) => { const it = W.it[k]; it.seen = false; K.stop(it); if (items) { Object.assign(it, itemHome(i)); } K.to(it, { op: items ? 1 : 0 }, t); });
  };
  const itemHome = (i) => ({ x: -7.0 + (i % 3) * 6.6 + (i > 2 ? 0.5 : -0.2), y: i > 2 ? -12.3 : -8.2, z: 0, yaw: [0.12, -0.1, 0.08, -0.07, 0.10, -0.04][i] });
  // 现在桌上真正连着的线。灯亮不亮，全由它说了算
  const links = (W) => { const l = []; for (const k in W.w) { const w = W.w[k]; if (w.on && w.e[0].n && w.e[1].n) l.push([w.e[0].n, w.e[1].n]); } if (W.base.op > 0.5 && !W.base.gap && W.base.ang < 0.02) l.push(['A', 'B']); if (W.base.gap && W.put) l.push(...C.bridge(W.put, 'A', 'B')); if (W.touch) l.push(W.touch); return l; };
  const update = (W, dt) => {
    for (const k in W.w) for (const e of W.w[k].e) if (e.n) { const p = node(W, e.n), f = e.fresh ? 1 : 1 - Math.exp(-dt * 16); e.x = lerp(e.x, p.x, f); e.y = lerp(e.y, p.y, f); e.fresh = false; }
    const l = links(W); W.st = C.state(l); W.b = C.bright(l) * (W.bulb.op > 0.5 && W.bat.op > 0.5 ? 1 : 0); W.hot = lerp(W.hot, W.b, 1 - Math.exp(-dt * (W.b > W.hot ? 13 : 9))); if (W.hot < 0.002) W.hot = 0; if ((W.b > 0.05) !== W.was) { W.was = W.b > 0.05; K.tone(W.was ? 660 : 240, 0.14, { type: 'triangle', gain: 0.1, to: W.was ? 880 : 170 }); }
    const g = K.mem('wire'); W.lift.forEach((_, i) => { const t = g === i ? 1 : 0; W.lift[i] = lerp(W.lift[i], t, 1 - Math.exp(-dt * 8)); });
    const b = W.bead; if (W.page === 'p6') { const L = b.L; if (b.auto && L) { b.s += dt * 5; if (b.s >= L.all) { b.auto = 0; b.done = true; b.s = 0; } } if (b.done && W.st === 'lit') b.flow = (b.flow || 0) + dt * 1.5; }
  };
  const TAGC = '#f3ecdd', tag = (id, t, p, dx, dy, o = {}) => { const q = P(p.x, p.y), r = SS.rem; K.tag(id, t, q.x + dx * r, q.y + dy * r, { color: TAGC, ...o }); };
  // 从接点到标签拉一根短引线
  const lead = (p, dx, dy) => { const q = P(p.x, p.y), r = SS.rem; X.save(); X.lineCap = 'round'; for (const [c, w] of [['rgba(3,6,14,.8)', 0.2], ['#f3ecdd', 0.08]]) { X.strokeStyle = c; X.lineWidth = w * r; X.beginPath(); X.moveTo(q.x - 0.05 * r, q.y + 0.3 * r); X.lineTo(q.x + dx * r, q.y + dy * r); X.stroke(); } X.restore(); };
  const tipTag = (W) => { const p = bulbP(W, 0, 0); lead(p, -0.55, 1.15); tag('t', '底下的点', p, 0, 1.75, { ax: 1 }); };
  // “导线发烫”放哪儿：在发烫的线旁边找一个离线、电池、灯泡和别的标签都最远的空位
  const hotSpot = (W) => {
    const r = SS.rem, hw = 2.0 * r, hh = 0.62 * r, wires = ['red', 'blue'].filter((k) => W.w[k].e[0].n && W.w[k].e[1].n), px = (p) => P(p.x, p.y), line = ['red', 'blue'].flatMap((k) => wirePts(W, W.w[k], 24).map(px)), b = px(batP(W, 0)), u = px(bulbP(W, 3.4, 0));
    const boxes = [[b.x, b.y, 3.7 * V.s, 2.3 * V.s], [u.x, u.y, 3.5 * V.s, 1.9 * V.s]], T0 = px(bulbP(W, 0, 0)), S0 = px(bulbP(W, 2, -1.1)); boxes.push([T0.x - 1.9 * r, T0.y + 1.75 * r, 2 * r, 0.7 * r], [S0.x + 0.2 * r, S0.y + 1.1 * r, 1.6 * r, 0.7 * r]);
    for (const [t, x] of [['p', -2.2], ['n', 2.2]]) { const q = px(batP(W, x)); boxes.push([q.x, q.y - 1.68 * V.s - 0.7 * r, 1.1 * r, 0.7 * r]); }
    const gap = (x, y, bx, by, w = 0, h = 0) => Math.hypot(Math.max(0, Math.abs(x - bx) - hw - w), Math.max(0, Math.abs(y - by) - hh - h)), a = SS.safe; let best = null;
    for (const k of wires) wirePts(W, W.w[k], 24).map(px).forEach((q, i) => { if (i < 3 || i > 21) return; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const x = q.x + dx * (hw + 0.55 * r), y = q.y + dy * (hh + 0.5 * r); if (x - hw < a.x || x + hw > a.x + a.w || y - hh < a.y || y + hh > a.y + a.h) continue; const g = Math.min(...line.map((p) => gap(x, y, p.x, p.y)), ...boxes.map((c) => gap(x, y, ...c))), v = Math.min(g, 0.5 * r) - 0.004 * Math.abs(i - 12) * r; if (!best || v > best.v) best = { v, x, y }; } });
    return best || { x: b.x, y: b.y + 2.4 * V.s + r };
  };
  const draw = (W, S, G) => {
    X = S.ctx; SS = S; G0 = G; V = view(W, S); base = G ? { tn: T.tn, uCam: [V.cx, V.cy, V.s, 0], uC2: [V.x, V.y, CT, ST], uEdge: S.panel ? S.panel.w : 0 } : {};
    scene(W); battery(W); bulb(W); baseBox(W); for (let i = 0; i < 6; i++) item(W, i); cards(W);
    if (W.quiz.card > 0.01) torchCard(W, W.quiz.card, W.quiz.path);
    for (const k of ['yel', 'blue', 'red']) wire(W, W.w[k]);
    const on = W.cam.x1 && K.S && !tweening(W), pg = W.page, B = (a, b) => bulbP(W, a, b);
    if (pg === 'p1' && on) { tag('a', '新电池', batP(W, 0.4), 0, -(1.68 * V.s) / S.rem - 0.75); tipTag(W); tag('s', '螺纹壳', B(2, -1.1), 0.2, 1.1, {}); }
    if (pg === 'p3' && on) { tag('p', '正极', batP(W, -2.2), 0, -(1.68 * V.s) / S.rem - 0.7); tag('n', '负极', batP(W, 2.2), 0, -(1.68 * V.s) / S.rem - 0.7); tipTag(W); tag('s', '螺纹壳', B(2, -1.1), 0.2, 1.1); if (W.st === 'short') { const h = hotSpot(W); K.tag('h', '导线发烫', h.x, h.y, { color: '#f6a07a' }); } }
    if (pg === 'p4' && on) { const u = W.bulb.cut; tag('f', '灯丝', B(5.45, -0.1), 0.3, 0, { ax: 0 }); tag('t', '底下的点', B(0.1, -0.4), S.portrait ? 0.6 : -0.3, 2.4); tag('s', '螺纹壳', B(2.0, 1.15), 0.3, -1.1); tag('g', '隔圈', B(0.6, 0.95), -0.9, -1.0, { op: u > 0.9 ? 1 : 0 }); }
    if (pg === 'p6') { const b = W.bead, L = (b.L = loop(W)); if (W.bat.op > 0.9 && on) { if (!b.done) { trail(L, 0, b.s, 0.95); if (!b.auto || b.s < L.all) beadAt(along(L, b.s), 0.34, 1, true); tag('p', '从这里走', batP(W, -3.4), 0.2, S.portrait ? -2.5 : -2.6, { op: b.s < 0.6 ? 1 : 0 }); } else { const n = 26, j = 45 + INNER.length, a = L.cum[j - 1], z = L.cum[j]; for (let i = 0; i < n; i++) { const s = K.wrap((b.flow || 0) + (i / n) * L.all, L.all); if (W.st === 'lit' || s <= a || s >= z) beadAt(along(L, s), 0.15, 1); } } } }
    if (pg === 'p7' && on) tag('w', W.b > 0.5 ? '接上了' : '断开', baseP(W, 0), ((W.sw ? 3.4 : 1.55) * V.s) / S.rem, 0.9 + (1.6 * V.s) / S.rem);
    if (pg === 'p8') { ITEMS.forEach((k, i) => { const t = W.it[k]; if (W.held === k || W.put === k || W.going === k || t.op < 0.9) return; tag('i' + i, C.THINGS[k].name + (t.seen ? (C.conducts(k) ? ' 能' : ' 不能') : ''), { x: t.x, y: t.y - 0.55 }, 0, 1.1, t.seen ? { color: C.conducts(k) ? '#ffd08a' : '#aab8cc' } : {}); }); }
  };
  const tweening = (W) => { const c = camOf(W.page || 'p1', K.S.portrait); return Math.abs(c.x0 - W.cam.x0) > 0.25 || Math.abs(c.y1 - W.cam.y1) > 0.25; };

  /* ========== 能拖的东西 ========== */
  const metric = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * CT);
  const spots = (W) => (W.page === 'p3' ? ['P', 'N', 'T', 'S'] : W.page === 'p6' ? ['S'] : ['T', 'S']);
  const free = (W, e) => { let o = null; for (const k in W.w) { const i = W.w[k].e.indexOf(e); if (i >= 0) o = W.w[k].e[1 - i].n; } return spots(W).filter((n) => n !== o); };   // 同一根线的两头不能接同一个点
  const nearest = (W, e, r) => { let best = null; for (const n of free(W, e)) { const d = metric(node(W, n), e.f || e); if (d < r && (!best || d < best.d)) best = { n, d }; } return best && best.n; };
  const attach = (W, e, n) => { if (n !== e.n) { e.n = n; e.t = W.tick = (W.tick || 0) + 1; if (n) K.tone(420, 0.05, { gain: 0.07, to: 300 }); } e.tape = n === 'P' || n === 'N'; };
  // 线头重合时，能抓的地方顺着各自的线挪开一点；正好按在接点上，抓到的是先放上去的那根
  const grip = (W, e) => { if (!mate(W, e) || e.f) return { x: 0, y: 0 }; const d = outE(W, e), m = Math.hypot(d[0], d[1] * CT) || 1, k = 0.88 * clamp(V.s * 0.95, 24, 58) / V.s; return { x: d[0] / m * k, y: d[1] / m * k }; };
  const endHandle = (key, i, label, on) => { const h = K.handle({ label, on, r: () => clamp(V.s * 0.95, 24, 58), at: (W) => { const e = W.w[key].e[i], g = grip(W, e), o = mate(W, e); h.b.style.zIndex = o ? ((e.t || 0) < (o.t || 0) || ((e.t || 0) === (o.t || 0) && key === 'red') ? 2 : 1) : 0; return P(e.x + g.x, e.y + g.y); },
    start: (W) => { const e = W.w[key].e[i]; W.held = key + i; e.g = grip(W, e); e.d = null; }, move: (x, y, W) => { const e = W.w[key].e[i], q = unP(x, y), g = { x: q.x - e.g.x, y: q.y - e.g.y }; K.stop(e); e.f = { x: clamp(g.x, W.cam.x0, W.cam.x1), y: clamp(g.y, W.cam.y0, W.cam.y1) }; attach(W, e, nearest(W, e, 0.8)); if (!e.n) { e.x = e.f.x; e.y = e.f.y; } },
    end: (W) => { W.held = null; const e = W.w[key].e[i]; if (e.f) { attach(W, e, nearest(W, e, 1.25)); const o = W.w[key].e[1 - i]; if (!e.n && o.n && metric(node(W, o.n), e.f) < 1.4) K.to(e, W.page === 'p3' ? FREE[key][i] : { x: e.f.x - 2.4, y: e.f.y - 1.2 }, 0.3); } e.f = null; },
    key: (dx, dy, W) => { const e = W.w[key].e[i], list = [null, ...free(W, e)], k = list.indexOf(e.n), n = list[(k + (dx + dy > 0 ? 1 : list.length - 1)) % list.length]; attach(W, e, n); if (!n) K.to(e, W.page === 'p6' ? { x: 6.2, y: 2.2 } : FREE[key][i], 0.3); } }); return h; };
  const handles = () => {
    endHandle('red', 1, '红线的线头', (W) => (W.page === 'p1' || W.page === 'p3') && W.w.red.op > 0.6); endHandle('blue', 1, '蓝线的线头', (W) => W.page === 'p3' && W.w.blue.op > 0.6);
    W0.h = [endHandle('red', 0, '红线接电池的一头', (W) => W.page === 'p3' && W.w.red.op > 0.6), endHandle('blue', 0, '蓝线接电池的一头', (W) => W.page === 'p3' && W.w.blue.op > 0.6)];
    endHandle('blue', 0, '蓝线碰着灯泡的一头', (W) => W.page === 'p6' && W.bead.done);
    K.handle({ label: '小铜珠，沿着电走的路拖', on: (W) => W.page === 'p6' && !W.bead.done && !W.bead.auto && W.bead.L && W.bat.op > 0.9, r: () => clamp(V.s * 0.9, 24, 54), at: (W) => { const p = along(W.bead.L, W.bead.s); return P(p.x, p.y); }, move: (x, y, W) => { const g = unP(x, y), b = W.bead; let best = b.s, d = metric(along(b.L, b.s), g); for (let s = Math.max(0, b.s - 1.5); s <= Math.min(b.L.out, b.s + 2.2); s += 0.08) { const k = metric(along(b.L, s), g) + 0.02 * Math.abs(s - b.s); if (k < d - 0.01) { d = k; best = s; } } step_(W, best); }, key: (dx, dy, W) => step_(W, W.bead.s + (dx || dy) * 0.8) });
    K.handle({ label: '开关的铜片，往下按', on: (W) => (W.page === 'p7' || W.page === 'p10') && W.base.op > 0.6, r: () => clamp(V.s * 0.85, 26, 60), at: (W) => { const b = W.base; return P(b.x - 1.55 + 3.45 * Math.cos(b.ang), b.y, 1.2 + 3.45 * Math.sin(b.ang)); }, start: (W) => { K.stop(W.base); W.held = 'sw'; W.moved = 0; W.up0 = W.base.ang; }, move: (x, y, W) => { const b = W.base, a = P(b.x - 1.55, b.y, 1.2), up = (a.y - y) / (V.s * ST * 3.45); const v = Math.asin(clamp(up, 0, 0.62)); W.moved = Math.max(W.moved, Math.abs(v - W.up0)); b.ang = v < 0.06 ? 0 : v; }, end: (W) => { W.held = null; const b = W.base, to = W.moved < 0.05 ? W.up0 < 0.02 : W.moved > 0 && b.ang > 0.25; K.to(b, { ang: to ? 0.5 : 0 }, 0.16, null, K.ease.in); }, key: (dx, dy, W) => K.to(W.base, { ang: dy < 0 || dx < 0 ? 0.5 : 0 }, 0.2) });
    ITEMS.forEach((k, i) => { const h = K.handle({ label: C.THINGS[k].name, on: (W) => W.page === 'p8' && W.it[k].op > 0.8, r: () => clamp(V.s * 1.3, 24, 70), at: (W) => { const t = W.it[k]; return P(t.x, t.y, t.z); }, start: (W) => { const t = W.it[k]; K.stop(t); W.held = k; if (W.put === k) W.put = null; if (W.going === k) W.going = null; t.z = 1.4; }, move: (x, y, W) => { const g = unP(x, y), t = W.it[k]; t.x = clamp(g.x, W.cam.x0, W.cam.x1); t.y = clamp(g.y, W.cam.y0, W.cam.y1) - t.z * ZY; }, end: (W) => { W.held = null; const t = W.it[k]; Math.hypot(t.x - W.base.x, (t.y - W.base.y) * 0.8) < 2.5 ? putIn(W, k) : goHome(W, k); }, key: (dx, dy, W) => (dy < 0 || dx > 0 ? putIn(W, k) : goHome(W, k)) }); h.b.classList.add('item'); });
  };
  const step_ = (W, s) => { const b = W.bead; b.s = clamp(s, 0, b.L.out); if (b.s > b.L.out - 0.25) { b.auto = 1; } };
  const goHome = (W, k) => { if (W.put === k) W.put = null; if (W.going === k) W.going = null; K.stop(W.it[k]); K.to(W.it[k], itemHome(ITEMS.indexOf(k)), 0.45); };
  const putIn = (W, k) => { for (const o of [W.put, W.going]) if (o && o !== k) goHome(W, o); const t = W.it[k]; W.going = k; K.stop(t); K.to(t, { x: W.base.x, y: W.base.y, z: 1.04, yaw: 0 }, 0.28, () => { if (W.page !== 'p8' || W.going !== k) return; W.going = null; W.put = k; t.seen = true; W.last = k; K.tone(C.conducts(k) ? 520 : 200, 0.07, { gain: 0.08, to: 180 }); }, K.ease.out); };
  const moveSwitch = (W, i) => { if (W.sw === i) return; W.sw = i; W.swap = true; K.stop(W.base); K.to(W.base, { ...SW[i], ang: 0.5 }, 0.8); K.stop(W.w); layoutSwitch(W, i); };
  const layoutSwitch = (W, i) => { if (i === 0) { wireTo(W, 'red', 'P', 'A', 9); wireTo(W, 'yel', 'B', 'T', 4.2); wireTo(W, 'blue', 'S', 'N', 7.5); } else { wireTo(W, 'red', 'P', 'T', 11); wireTo(W, 'yel', 'S', 'B', 11); wireTo(W, 'blue', 'A', 'N', 3); } };

  /* ========== 十页 ========== */
  const GUESS = ['一根线就够，把电送到灯泡就行', '两根线，都碰底下的点', '两根线，一根碰点，一根碰螺纹壳'], NEXT = ['在灯泡里用完了', '和电池另一头来的电撞上，撞出了光', '穿过灯泡，回到电池另一头'];
  const ends = (W) => ['red', 'blue'].map((k) => W.w[k].e.map((e) => e.n));
  const say3 = (W) => { const [k, t] = C.tell(...ends(W)); return k === 'lit' ? t.replace('穿过灯泡', '<b>穿过灯泡</b>') : k === 'short' ? `<span class="warn">${t}</span>` : W.held ? '线头碰到哪儿，就接在哪儿。' : t; };
  const scenes = [
    { h: '灯为什么还是不亮？', p: '停电了，手电筒拆开了。电池是新的，灯泡是好的。把红线头拖到灯泡上试试。', min: 2, say: '先让一位学生上来拖，底下的点、螺纹壳都碰一碰。灯都不亮。问：电池、灯泡、导线都有了，还缺什么？只收集想法，不解释。顺便认一认灯泡上的两个地方：底下的点和螺纹壳，后面一直要用。提醒：今天只用 1.5 伏的干电池，绝对不碰墙上的插座。',
      ui: (ui, W) => { ui.tasks([{ text: '红线头碰一碰底下的点', after: '碰到底下的点：不亮', test: () => W.w.red.e[1].n === 'T' }, { text: '再碰一碰螺纹壳', after: '碰到螺纹壳：也不亮', test: () => W.w.red.e[1].n === 'S' }]); }, enter: (W, from) => stage(W, from, 'p1', { bat: { x: -1.6, y: 1.9 }, bulb: { x: 1.6, y: -4.2 }, red: ['P', { x: -3.2, y: -3.4 }, 9], room: true }) },
    { h: '怎么接，灯才会亮？', p: '先别动手，凭感觉选一张图。', min: 1.5, say: '请每人选一张，并说说电是怎么走的。三种想法都会有人选。不公布答案，只问：你觉得电到了灯泡以后，去了哪儿？图上左边的小黑点是灯泡底下的点，画斜线的是螺纹壳。',
      ui: (ui) => ui.guess('wire', GUESS.map((t, i) => `${'甲乙丙'[i]}　${t}`)), enter: (W, from) => stage(W, from, 'p2') },
    { h: '自己接一接', min: 3.5, say: '先请选甲、乙的同学按自己的图接。乙的接法最值得停下来看：两根线碰在同一个点，电池两头就被导线直接连上了，灯不亮，真的导线还会发烫。这叫短路，只在画面里试，真的不要接。四个线头都能拖。灯亮以后，请学生把红线、蓝线对调，再试一次：也亮。',
      ui: (ui, W) => { const g = K.mem('wire'); if (g != null) ui.p(`你选的是${'甲乙丙'[g]}：${GUESS[g]}。`, 'sub'); ui.p('头一种接法只在画面里试，<b>真的不要接</b>。', 'warn'); ui.tasks([{ text: '两根线都碰底下的点', after: '两根都碰底下的点：不亮', test: () => C.bothOn('T', ...ends(W)), hold: 0.8 }, { text: '再换个接法，让灯亮', after: '一根碰点，一根碰壳：亮了', test: () => W.st === 'lit' && !W.held, hold: 0.6 }]); ui.live(() => say3(W)); },
      enter: (W, from) => { stage(W, from, 'p3', { bat: {}, bulb: {}, red: ['P', FREE.red[1]], blue: ['N', FREE.blue[1], 8] }); W0.h.forEach((h) => { h.used = true; }); } },
    { h: '灯泡里面藏着什么？', min: 2, say: '慢慢拉滑块，把灯头靠我们的一半切开。请学生用手指从底下的点出发，看看能走到哪儿：铜丝、支架、灯丝、支架、螺纹壳。再问黑色的隔圈有什么用：它不让两个接点直接碰上。灯丝是一根绕成弹簧样的细金属丝，电流过，它变得很热，就发光。真的灯泡不能切，玻璃会伤手。',
      ui: (ui, W) => { ui.slider({ label: '把灯头切开', min: 0, max: 1, step: 0.01, get: () => W.bulb.cut, fmt: (v) => (v > 0.98 ? '切开了' : v > 0.02 ? '切一点' : '完整的'), on: (v) => { K.stop(W.bulb); W.bulb.cut = v; } }); ui.tasks([{ text: '切到能看清里面的两根铜丝', after: '一根通底下的点，一根通螺纹壳', test: () => W.bulb.cut > 0.97 }]); ui.live(() => (W.bulb.cut > 0.97 ? '两个接点之间，是一条<b>接着的路</b>，灯丝就在路中间。黑隔圈不让它们直接碰上。' : '底下的点和螺纹壳，在里面连着吗？')); },
      enter: (W, from) => stage(W, from, 'p4', { bulb: {} }) },
    { h: '电到了灯泡，<span class="nb">然后呢？</span>', p: '灯亮着。电从电池出来，走进灯泡。接下来它去哪儿了？', min: 1.5, say: '这一页专门收集想法，不评对错。前两种很常见。可以追问选第一个的同学：要是在灯泡里用完了，回去的那根线还有用吗？追问选第二个的同学：要是两头的电一撞就亮，两根线都碰底下的点，为什么没亮？',
      ui: (ui) => ui.guess('next', NEXT), enter: (W, from) => stage(W, from, 'p5', { bat: {}, bulb: {}, red: ['P', 'T'], blue: ['N', 'S', 8] }) },
    { h: '陪电走一圈', min: 2.5, say: '小铜珠只是替我们指路。真的电不是一颗一颗跑过去的：圈一接上，整圈里的电一起动，灯马上就亮。走完一圈，小珠子排满整条路，请学生比较灯泡前面和后面的珠子：一样多，没有在灯泡里变少。再拿开蓝线：要是电在灯泡里用完了，拿掉回去的线不该有影响，可是灯灭了。灯泡用掉的是电池给的能量，变成了光和热。',
      ui: (ui, W) => { const g = K.mem('next'); if (g != null) ui.p(`你猜电${g === 1 ? '会' : ''}${NEXT[g]}。`, 'sub'); ui.tasks([{ text: '拖着小铜珠，走到电池另一头', after: '走成一圈，又回到了电池', test: () => W.bead.done }, { text: '把蓝线头从灯泡上拿开', after: '回去的路断了，灯马上灭', test: () => W.bead.done && !W.w.blue.e[0].n }]); ui.live(() => { const b = W.bead; if (!b.done) return b.auto ? '电池里面也是路，圈合上了。' : '灯亮着。从电池的正极出发。'; return W.st === 'lit' ? '珠子一样密，电<b>没有在灯泡里变少</b>，用掉的是电池的能量。珠子只是指路。圈一接上，整圈的电一起动。' : '圈一断，<b>整圈的电都停了</b>。把线放回去，灯又亮。'; }); },
      enter: (W, from) => { W.bead = { s: 0, auto: 0, done: false, flow: 0 }; stage(W, from, 'p6', { bat: {}, bulb: { cut: 1 }, red: ['P', 'T'], blue: ['S', 'N', 8] }); } },
    { h: '开关，<span class="nb">就是圈上的口子</span>', min: 2, say: '先按下、抬起各一次，问：铜片抬起来，圈断在哪儿？再点“换到蓝线那边”。换之前请学生猜：开关装在灯泡后面，还管用吗？管用，因为圈上不管哪里断开，整圈都停。',
      ui: (ui, W) => { ui.p('把铜片按下去，再抬起来。'); ui.tasks([{ text: '用开关让灯亮，再让灯灭', after: '按下，圈合上；抬起，圈断开', test: () => { if (W.b > 0.5) W.t1 = true; return W.t1 && W.b < 0.05 && !W.held; }, hold: 0.2 }, { text: '把开关换到灯泡另一边，再点亮', after: '装在哪一边，都管得住整圈', test: () => W.swap && W.b > 0.5 && Math.abs(W.base.x - SW[W.sw].x) < 0.1 }]); ui.buttons([{ text: '红线这边', on: () => moveSwitch(W, 0), active: () => W.sw === 0 }, { text: '蓝线那边', on: () => moveSwitch(W, 1), active: () => W.sw === 1 }]); },
      enter: (W, from) => { W.sw = 0; W.t1 = W.swap = false; stage(W, from, 'p7', { bat: {}, bulb: {}, base: { ang: 0.5 }, red: ['P', 'A', 9], yel: ['B', 'T', 4.2], blue: ['S', 'N', 7.5] }); } },
    { h: '什么能把口子接上？', min: 2.5, say: '放之前先猜，再放。金属的钥匙、回形针能接上。铅笔芯是石墨和黏土做的，不是金属，也能让电通过，只是没有铜那么容易，所以灯暗一些。橡皮、木片、塑料尺在这个电路里接不上。能让这盏灯亮的叫导体，接不上的叫绝缘体。彩色回形针外面包着塑料皮，多半接不通，两头露出铁的地方才行。特别提醒：只在 1.5 伏的干电池电路里试，任何东西都不许伸进插座；湿的手、湿的木头也会让电通过。',
      ui: (ui, W) => { ui.p('先猜，再拖到两片铜片上。'); ui.tasks([{ text: '找出三样能让灯亮的东西', after: '钥匙、回形针、铅笔芯都行', test: () => ITEMS.filter((k) => C.conducts(k) && W.it[k].seen).length === 3 }, { text: '再找出三样不行的', after: '橡皮、木片、塑料尺都不行', test: () => ITEMS.filter((k) => !C.conducts(k) && W.it[k].seen).length === 3 }]); ui.live(() => { const k = W.put, def = ITEMS.every((x) => W.it[x].seen) ? '能让这盏灯亮的是<b>导体</b>，接不上的是<b>绝缘体</b>。' : ''; if (!k) return def || '口子空着，灯不亮。'; const n = C.THINGS[k].name; return (k === 'clip' ? '铁回形针：灯亮了。彩色的外面包着塑料皮，多半接不通。' : !C.conducts(k) ? `${n}：电过不去，圈还是断的。` : k === 'lead' ? '铅笔芯：亮了，暗一些。电过得去，只是费劲。' : `${n}：电过得去，灯亮了。`) + def; }); },
      enter: (W, from) => { W.last = null; stage(W, from, 'p8', { bat: {}, bulb: {}, base: { gap_: true }, red: ['P', 'A', 9], yel: ['B', 'T', 4.2], blue: ['S', 'N', 7.5], items: true }); } },
    { h: '换个地方想一想', min: 3, say: '请学生先在脑子里走一圈，再选。第 1 题答完，画面会真的接给大家看：灯泡底下的点直接顶着电池，少了一根线，圈还是完整的。第 2 题图上的开关已经按下，接通了筒身和灯泡。手边有装普通干电池的手电筒的话，请学生找一找回去的路。第 3 题说的是一节干电池的短路。一定要停下来讲：家里插电的线破了皮，千万别碰，马上叫大人。',
      ui: (ui, W) => ui.quizzes([
        { q: '桌上只有一节电池、一只灯泡、一根导线。能让灯亮吗？', before: () => ask(W, 0), after: () => show(W), options: [{ t: '不能，一定要两根线', why: '要的是一个圈，没有说一定要几根线。灯泡能不能直接碰着电池？再想想。' }, { t: '能，把线从电池接到灯泡就行', why: '第一页就是这样接的，没亮。电过得去，回不来。再想想。' }, { t: '能，灯泡底下的点顶着电池，线接螺纹壳和电池另一头', ok: true, why: '灯泡直接碰着电池，省了一根线。圈还是完整的，所以亮。' }] },
        { q: '手电筒里看不到回去的导线，按下开关却亮了。回去的路在哪儿？', before: () => ask(W, 1), after: () => show(W), options: [{ t: '不用回去，电在灯泡里用完了', why: '拿开回去的那根线，灯马上就灭了。回去的路少不了。再想想。' }, { t: '从铜筒身走回去', ok: true, why: '筒身是金属，电能从它身上走。塑料筒的手电筒，里面会藏一条金属片。' }, { t: '从空气里走回去', why: '开关抬起来，口子里就是空气，灯灭了。空气接不上这个圈。再想想。' }] },
        { q: '还是一节干电池，灯亮着。两根导线破了皮，铜丝碰到了一起。会怎样？', before: () => ask(W, 2), after: () => show(W), options: [{ t: '路更多了，灯更亮', why: '多出来的是一条近路，它不经过灯丝。再想想。' }, { t: '灯灭了，导线还会发烫', ok: true, why: '电抄近路直接回到电池，没进灯丝。这里说的是一节干电池。<b>家里插电的线破了皮，千万别碰，马上叫大人。</b>' }, { t: '没变化，灯泡还接着', why: '灯泡是还接着，可是电有了更好走的近路。乙图也是这样。再想想。' }] }]),
      enter: (W, from) => { stage(W, from, 'p9', { bat: {}, bulb: {} }); ask(W, 0); } },
    { h: '讲给一个人听', p: ['电池是新的，灯泡是好的，线也接上了，灯为什么还会不亮？按一按开关，指着圈讲。'], min: 2, say: '两人一组，一人按开关一人讲。能说出“从电池一头出来”“穿过灯泡”“回到另一头”“不能断开”，就算讲明白了。再回头看看第 2 页选的图，要不要改。下课前请全班把安全规矩念一遍，再补一句：纽扣电池误吞很危险，看见小小孩拿着，马上叫大人。',
      ui: (ui) => { const m = K.mem('wire'); ui.p(m == null ? '讲的时候，手指跟着电走一圈。' : ['你一开始猜一根线就够。它的圈断在哪儿？', '你一开始猜两根线都碰底下的点。电抄了哪条近路？', '你一开始就猜对了。现在能说出理由吗？'][m], 'sub'); ui.p('只用 1.5 伏的普通干电池，绝对不碰插座。不用也不拆充电电池，不拿纽扣电池。不用导线直接连电池两头，会发烫。', 'sub'); }, free: true,
      enter: (W, from) => { stage(W, from, 'p10', { bat: { y: 2.6 }, bulb: { x: 0.2 }, base: { x: -5.4, y: -4.4, ang: 0.5 }, red: ['P', 'A', 9], yel: ['B', 'T', 5], blue: ['S', 'N', 7.5], room: true }); if (from >= 0 && !K.calm) K.later(1.4, () => { if (!W.held) K.to(W.base, { ang: 0 }, 0.25, null, K.ease.in); }); else W.base.ang = 0; } },
  ];
  const ask = (W, i) => { const q = W.quiz, t = 0.6; q.i = i; K.stop(q); K.to(q, { card: i === 1 ? 1 : 0, path: 0 }, 0.4); W.touch = null; const vis = (o, v) => { K.stop(o); K.to(o, v, t); };
    if (i === 0) { vis(W.bat, { op: 1, x: -1.6, y: 3.2, yaw: 0 }); vis(W.bulb, { ...LAMP0, op: 1 }); wires(W, { blue: [{ x: -6.0, y: -4.6, d: [0.5, -0.25] }, { x: 5.0, y: -5.0, d: [-0.4, -0.35] }, 13] }); }
    if (i === 1) { vis(W.bat, { op: 0 }); vis(W.bulb, { op: 0 }); wires(W, {}); }
    if (i === 2) { W.bat.yaw = BAT.yaw; vis(W.bat, { ...BAT }); vis(W.bulb, { ...LAMP0 }); wires(W, { red: ['P', 'T', 11], blue: ['S', 'N', 11] }); W.w.red.via = { x: -3.6, y: 1.1, d: [0.2, -0.98], bare: true }; W.w.blue.via = { x: 1.7, y: 1.7, d: [0.25, 0.97], bare: true }; } };
  const wires = (W, o) => { for (const k in W.w) { const w = W.w[k]; if (o[k]) { wireTo(W, k, ...o[k]); K.stop(w); K.to(w, { op: 1 }, 0.5); } else { w.on = false; K.stop(w); K.to(w, { op: 0 }, 0.25); } } };
  const show = (W) => { const q = W.quiz; if (q.i === 0) { const here = () => W.page === 'p9' && W.quiz.i === 0; K.stop(W.bat); K.to(W.bat, { op: 0 }, 0.25, () => { if (!here()) return; Object.assign(W.bat, { x: -2.9, y: 0.6, yaw: Math.PI }); K.to(W.bat, { op: 1 }, 0.3); W.sout = -0.5; wireTo(W, 'blue', 'S', 'N', 16); }); K.to(W.bulb, { x: -2.9 + 3.44, y: 0.6, z: 1.7, al: 0 }, 0.9, () => { if (here()) W.touch = ['P', 'T']; }); }
    if (q.i === 1) K.to(q, { path: 1 }, 2.4, null, K.ease.lin); if (q.i === 2) { const r = W.w.red.via, b = W.w.blue.via; K.to(r, { x: -0.78, y: 1.35 }, 0.7); K.to(b, { x: -0.6, y: 1.35 }, 0.7, () => { if (W.page === 'p9' && W.quiz.i === 2) W.touch = ['T', 'S']; }); } };
  const W0 = {};
  K.lesson({ setup: () => { const W = setup(); W.lift = [0, 0, 0]; handles(); return W; }, gl: startGL, resize: (W, S) => { if (!W || !W.page) return; K.stop(W.cam); Object.assign(W.cam, camOf(W.page, S.portrait)); }, update, draw, scenes });
})();
