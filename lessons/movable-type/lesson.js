(() => {
  'use strict';
  const { clamp, lerp, smooth, TAU } = K, A = Press.A;

  /* ========== 镜头：从上往下斜看一张木案，平行投影。单位是“一个活字的宽”，y 朝下（朝着看的人） ========== */
  const TH = 0.60, CT = Math.cos(TH), ST = Math.sin(TH), TAN = ST / CT, ZM = 1.3;
  const view = (W, S) => { const c = W.cam, r = S.safe, h = (c.y1 - c.y0) * CT, s = Math.min(r.w / (c.x1 - c.x0), r.h / h); return { x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2, cx: r.x + r.w / 2, cy: r.y + r.h / 2, s }; };
  const P = (v, x, y, z = 0) => ({ x: v.cx + (x - v.x) * v.s, y: v.cy + ((y - v.y) * CT - z * ST) * v.s });
  const unP = (v, px, py, z = 0) => ({ x: v.x + (px - v.cx) / v.s, y: v.y + ((py - v.cy) / v.s + z * ST) / CT });
  const LX = 0.79, LY = -0.30, LZ = 0.53;                              // 天光从右后方的直棂窗斜照进来

  /* ========== 着色器：桌上的东西都是一张高度图，光线真的在上面走一遍，凹凸和影子都是算出来的 ========== */
  const COMMON = `
uniform vec4 uBox,uCam,uLit;uniform sampler2D tn;uniform float op;
const vec3 Ls=vec3(${LX.toFixed(3)},${LY.toFixed(3)},${LZ.toFixed(3)});const float TAN=${TAN.toFixed(4)},CT=${CT.toFixed(4)};
vec2 pix(){return uBox.xy+vec2(uv.x,1.-uv.y)*uBox.zw;}
vec2 base(vec2 p){return vec2(uCam.x+(p.x-uLit.x)/uCam.z,uCam.y+(p.y-uLit.y)/uCam.z/CT);}
float room(vec2 p){return uLit.z<1.?mix(.55,1.,smoothstep(0.,uLit.w*.16,p.y)):mix(.045,1.,smoothstep(uLit.z*.55,uLit.z*1.32,p.x));}
// 窗棂的影子：一道一道，越远越软
float sun(vec2 b,float z,vec2 px){vec2 q=(b+vec2(-Ls.x,-Ls.y)*z/Ls.z);float k=uCam.w;float v=dot(q,normalize(vec2(-Ls.y,Ls.x)))/k,u=dot(q,normalize(Ls.xy))/k;
 float w=.10+.05*sin(u*2.);float s=abs(fract(v*3.1+.18)-.5)*2.;float bar=smoothstep(.10-w,.26+w,s);float env=smoothstep(-1.5,-.15,u+.25*noise(q*.8/k));
 return mix(.30,1.,bar)*mix(.42,1.,env)*mix(.3,1.,room(px));}
vec3 amb(vec2 px){return vec3(.30,.34,.42)*room(px);}
const vec3 SUN=vec3(3.0,2.35,1.62);
vec3 tone(vec3 c){c=c*1.05;c=(c*(2.2*c+.05))/(c*(2.0*c+.62)+.10);return sqrt(clamp(c,0.,1.));}
`;
  const RELIEF = COMMON + `
uniform sampler2D tA,tH;uniform vec4 uR;uniform float z0,spr,inkY,wet,part,lay;
vec2 st(vec2 p){vec2 q=(p-uR.xy)/uR.zw;return vec2(q.x,1.-q.y);}
float H(vec2 p){vec2 q=st(p);if(spr>.5&&(q.x<0.||q.x>1.||q.y<0.||q.y>1.))return 0.;return texture2D(tH,q).r*${ZM.toFixed(2)};}
void main(){vec2 px=pix(),b=base(px);float zt=${ZM.toFixed(2)};
 float z=zt,dz=zt/46.,hit=0.;vec2 off=vec2(0.,TAN);
 for(int i=0;i<47;i++){if(H(b+off*(z+z0))>=z){hit=1.;break;}z-=dz;}
 if(z<0.){z=0.;}float lo=z,hi=z+dz;for(int i=0;i<6;i++){float m=(lo+hi)*.5;if(H(b+off*(m+z0))>=m)lo=m;else hi=m;}z=lo;
 vec2 p=b+off*(z+z0);
 if(spr>.5&&hit>.5&&z>=.02&&part>.5&&part<1.5)discard;
 if(spr>.5&&(hit<.5||z<.02)){if(part>1.5)discard;                                          // 落在桌面上的影子
  float o=0.;for(int i=0;i<20;i++){float zl=(float(i)+.5)/20.*zt;vec2 q=b+Ls.xy/Ls.z*(zl+z0);float h=H(q);o=max(o,smoothstep(-.02-.12*z0,.05+.12*z0,h-zl)*step(.02,h));}
  float c0=0.;for(int i=0;i<6;i++){float a=float(i)*1.047;c0+=step(.05,H(b+vec2(cos(a),sin(a))*.09));}
  float s=o*.66*mix(.5,1.,sun(b,0.,px))*(1.-.35*z0);s=max(s,c0/6.*.5*(1.-smoothstep(0.,.35,z0)));gl_FragColor=vec4(vec3(.02,.012,.008)*s,s)*op;return;}
 vec4 g=texture2D(tH,st(p));vec3 al=texture2D(tA,st(p)).rgb;al*=al;
 float e=1.4/uCam.z;float hx=H(p+vec2(e,0.))-H(p-vec2(e,0.)),hy=H(p+vec2(0.,e))-H(p-vec2(0.,e));vec3 n=normalize(vec3(-hx,-hy,2.*e));
 float gl=g.g,wd=g.b;
 vec2 wp=vec2(p.x*.045+z*.05,p.y*.62+z*.8);float r1=texture2D(tn,wp).r,r2=texture2D(tn,vec2(p.x*.16,p.y*2.6)).g,r3=texture2D(tn,p*.55).r,r4=texture2D(tn,p*2.6).g;
 float ring=sin((r1*2.6+p.y*.55+texture2D(tn,p*vec2(.02,.05)).r*3.)*14.);
 al*=mix(mix(.80,1.12,r3)*mix(.84,1.12,r4),(.52+.55*r1+.34*r2)*(1.+.10*ring)*mix(.82,1.1,r3),wd);
 if(lay>0.&&n.z<.6){float q=abs(fract(z/lay+.02)-.5);al*=mix(.30,1.,smoothstep(.5,.40,q))*mix(.8,1.1,hash(vec2(floor(z/lay+.02),3.)));}
 vec2 bp=vec2(texture2D(tn,p*2.6+vec2(.012,0.)).g-texture2D(tn,p*2.6-vec2(.012,0.)).g,texture2D(tn,p*2.6+vec2(0.,.012)).g-texture2D(tn,p*2.6-vec2(0.,.012)).g);
 vec2 bw=vec2(0.,texture2D(tn,vec2(p.x*.16,p.y*2.6+.02)).g-texture2D(tn,vec2(p.x*.16,p.y*2.6-.02)).g);
 n=normalize(n+vec3(mix(bp*.55*(1.-gl*.6),bw*.75,wd),0.));
 if(wet>0.){float k=wet*smoothstep(.575,.60,z)*smoothstep(-.12,.12,inkY-p.y+(r3-.5)*.35);al=mix(al,vec3(.006,.006,.008),k*.96);gl=mix(gl,.9,k*.8);}
 float o=0.,t=.035;for(int i=0;i<26;i++){vec3 q=vec3(p,z)+Ls*t;if(q.z>zt)break;o=max(o,(H(q.xy)-q.z)/(t*.30+.012));t+=.018+t*.075;}float sh=1.-smoothstep(0.,.9,o);
 float ao=0.;for(int i=0;i<8;i++){float a=float(i)*.785+.3;vec2 d=vec2(cos(a),sin(a));ao+=clamp((H(p+d*.10)-z)*4.,0.,1.)*.5+clamp((H(p+d*.32)-z)*1.6,0.,1.)*.5;}ao=1.-ao/8.*.85;
 float s=sun(p,z+z0,px);vec3 AM=amb(px);
 vec3 c=al*(AM*ao*(.75+.35*n.z)+SUN*s*sh*max(0.,dot(n,Ls))+vec3(.16,.10,.06)*ao*s*max(0.,-n.x*.4+n.y*.6+.2));
 vec3 V=vec3(0.,${ST.toFixed(3)},${CT.toFixed(3)}),h=normalize(Ls+V);float sp=pow(max(0.,dot(n,h)),mix(9.,70.,gl));c+=SUN*s*sh*sp*mix(.012,.42,gl*gl);
 vec3 rf=reflect(-V,n);c+=AM*gl*.22*smoothstep(.1,1.,rf.x*.5+.5)*ao;
 if(spr>.5)c*=1.;
 gl_FragColor=vec4(tone(c),1.)*op;}`;
  // 一排同样大小的方东西落在案上的影子：一次算完，取最深的，不会叠出接缝；离东西越远边越软
  const SHADE = COMMON + `uniform vec4 bx;uniform vec3 bn;
void main(){vec2 px=pix(),b=base(px),d=Ls.xy/Ls.z;float s=0.;
 for(int i=0;i<6;i++){float w=clamp(bn.x-float(i),0.,1.);if(w<=0.)break;vec2 o=bx.xy+vec2(float(i)*bn.y,0.);
  vec2 p=(o-b)/d,q=(o+bx.zw-b)/d,lo=min(p,q),hi=max(p,q);float a=max(max(lo.x,lo.y),0.),e=min(min(hi.x,hi.y),bn.z);
  float k=smoothstep(-.02-.10*a,.05+.16*a,e-a)*.66;
  vec2 g=max(max(o-b,b-o-bx.zw),0.);k=max(k,.40*(1.-smoothstep(0.,.13,length(g))));s=max(s,k*w);}
 s*=mix(.55,1.,sun(b,0.,px));gl_FragColor=vec4(vec3(.02,.012,.008)*s,s)*op;}`;
  // 静止的案面只在换页时算一次，存成贴图；每一帧只是贴上去，两页之间慢慢化过去
  const BLIT = COMMON + `uniform sampler2D ta,tb;uniform float mixv;void main(){vec2 p=uv;vec2 c=vec2(.62,.5);vec3 a=texture2D(ta,(p-c)*(1.-.02*mixv)+c).rgb,b=texture2D(tb,(p-c)*(1.+.02*(1.-mixv)-.02*(1.-mixv)*2.)+c).rgb;vec3 k=mix(a,b,mixv);
 vec2 vq=vec2(uv.x-.6,uv.y-.5);k*=1.-.42*smoothstep(.35,.95,length(vq*vec2(1.05,1.15)));k+=(hash(gl_FragCoord.xy+fract(uTime*7.)*91.)-.5)*.014;gl_FragColor=vec4(k,1.);}`;
  // 一张纸，从右边卷起来，往左翻过去。看得见的是纸的哪一面，由卷的角度决定
  const PAPER = COMMON + `
uniform vec4 pr;uniform float fo,Rr,zp,ink;uniform sampler2D tp;
vec3 col(vec2 uw,vec3 n,float under,float z,vec2 bp,vec2 px,float shd){
 vec2 q=(uw-pr.xy)/pr.zw;float f1=texture2D(tn,uw*vec2(.9,.35)).g,f2=texture2D(tn,uw*vec2(.25,1.3)+.3).g,f3=texture2D(tn,uw*.22).r;
 vec3 al=vec3(.80,.70,.50)*mix(.88,1.06,f1)*mix(.92,1.05,f2)*mix(.90,1.06,f3);al*=1.-.10*smoothstep(.72,.8,texture2D(tn,uw*3.1).g);
 vec2 t=vec2(q.x,1.-q.y);float k=texture2D(tp,t).r;float kx=texture2D(tp,t+vec2(.006,0.)).r-texture2D(tp,t-vec2(.006,0.)).r,ky=texture2D(tp,t+vec2(0.,.004)).r-texture2D(tp,t-vec2(0.,.004)).r;
 float m=mix(.80,1.,smoothstep(.22,.5,texture2D(tn,uw*2.7).g))*mix(.86,1.,texture2D(tn,uw*.9).r);
 float press=(1.-under);n=normalize(n+vec3(-kx,ky,0.)*mix(-.16,.34,press)+vec3((f1-.5)*.12,(f2-.5)*.12,0.));
 al=mix(al,vec3(.006,.0055,.0065),smoothstep(.22,.5,k*m)*ink*mix(.20,.985,under));
 float s=sun(bp,z,px)*shd;vec3 A=amb(px);float nl=dot(n,Ls);
 vec3 c=al*(A*(.8+.3*n.z)+SUN*s*max(0.,nl)*.82+SUN*s*max(0.,-nl)*vec3(.42,.30,.18));c+=al*vec3(.22,.14,.07)*s*(1.-under)*.4;return tone(c);}
float inY(float y,float x){float w=(texture2D(tn,vec2(x*.6,.3)).g-.5)*.03;return smoothstep(0.,1.2/uCam.z/CT,y-pr.y-w)*smoothstep(0.,1.2/uCam.z/CT,pr.y+pr.w-y+w);}
void main(){vec2 px=pix(),b=base(px);float X1=pr.x+pr.z,L=X1-fo,c=3.14159*Rr,x=b.x;vec4 o=vec4(0.);float aa=1.2/uCam.z;
 float xe=L>c?fo-(L-c):fo+Rr*sin(L/Rr);                                 // 纸边现在在哪儿
 if(L>c){float z=zp+2.*Rr,y=b.y+z*TAN,a=step(x,fo)*smoothstep(-aa,aa,x-xe)*inY(y,fo+c+fo-x);if(a>0.){float u=fo+c+(fo-x);float bend=.10*sin((x-xe)*1.7+y*.5)*smoothstep(.05,.5,Rr);o=vec4(col(vec2(u,y),normalize(vec3(bend,.03*sin(y*1.3),1.)),1.,z,vec2(x,y),px,1.)*a,a);}}
 if(o.a<.99&&x>=fo&&x<fo+Rr){float sn=clamp((x-fo)/Rr,0.,1.),th=3.14159-asin(sn);for(int i=0;i<2;i++){float u=fo+Rr*th;float z=zp+Rr*(1.-cos(th)),y=b.y+z*TAN;float a=step(u,X1)*inY(y,u)*smoothstep(0.,aa,fo+Rr-x);
   if(a>0.&&o.a<.99){vec3 n=vec3(sin(th),0.,-cos(th));float un=step(1.5708,th);if(un<.5)n=vec3(-sin(th),0.,cos(th));vec4 k=vec4(col(vec2(u,y),n,un,z,vec2(x,y),px,un>.5?1.:.25)*a,a);o+=k*(1.-o.a);}th=asin(sn);}}
 if(o.a<.99&&x<fo+.001){float y=b.y+zp*TAN,a=smoothstep(-aa,aa,x-pr.x)*inY(y,x);if(a>0.){float d=2.*Rr*Ls.x/Ls.z;float s=1.-smoothstep(-.25,.35,x+d-xe)*step(.001,Rr)*smoothstep(0.,.2,L);s=mix(1.,s,.72);vec4 k=vec4(col(vec2(x,y),vec3(0.,0.,1.),0.,zp,vec2(x,y),px,s)*a,a);o+=k*(1.-o.a);}}
 // 卷起来的部分落在左边桌上的影子
 if(o.a<.99&&L>.01){float zz=(zp+2.*Rr)*.55,dx=zz*Ls.x/Ls.z,dy=zz*Ls.y/Ls.z;float w=.06+.5*Rr;float s=smoothstep(-w,w,b.x+dx-xe)*smoothstep(-w,w,fo+Rr-b.x-dx)*smoothstep(-w,w,b.y+dy-pr.y)*smoothstep(-w,w,pr.y+pr.w-b.y-dy)*.62;o+=vec4(vec3(.02,.012,.008)*s,s)*(1.-o.a);}
 else if(o.a<.99){float w=.10;vec2 q=b+Ls.xy/Ls.z*zp*.6;float s=smoothstep(-w,w,q.x-pr.x)*smoothstep(-w,w,pr.x+pr.z-q.x)*smoothstep(-w,w,q.y-pr.y)*smoothstep(-w,w,pr.y+pr.w-q.y)*.6;o+=vec4(vec3(.02,.012,.008)*s,s)*(1.-o.a);}
 gl_FragColor=o*op;}`;
  // 竹筹：一根是 10 工，按用处染了头
  const RODS = COMMON + `
uniform vec4 rr,rn;uniform vec3 rc0,rc1,rc2;uniform float pitch;
float prof(vec2 b,out float id){float i=floor((b.x-rr.x)/pitch);id=i;float n=rn.x+rn.y+rn.z;float d=(b.x-rr.x-(i+.5)*pitch)/(pitch*.43);float len=clamp(n-i,0.,1.);float j=(hash(vec2(i,3.))-.5)*.10*rr.w;
 if(i<0.||len<=0.||abs(d)>1.||b.y<rr.y+j||b.y>rr.y+j+rr.w)return 0.;return sqrt(1.-d*d)*pitch*.43*smoothstep(0.,.35,len);}
void main(){vec2 px=pix(),b=base(px);float id,R=pitch*.43,z=R*1.15,h=0.;vec2 p=b;float hit=0.;for(int i=0;i<12;i++){p=b+vec2(0.,z*TAN);h=prof(p,id);if(h>=z&&h>0.){hit=1.;break;}z-=R*.1;}
 if(hit<.5){float o=0.;for(int i=0;i<8;i++){float zl=(float(i)+.5)/8.*R,k;o=max(o,step(zl,prof(b+Ls.xy/Ls.z*zl,k)));}float s=o*.6;gl_FragColor=vec4(vec3(.02,.012,.008)*s,s)*op;return;}
 float d=(p.x-rr.x-(id+.5)*pitch)/R;vec3 n=normalize(vec3(d,0.,sqrt(max(0.,1.-d*d))+.05));float v=(p.y-rr.y)/rr.w;
 float g=texture2D(tn,vec2(id*.37+p.x*.6,p.y*.35)).g;vec3 al=vec3(.50,.33,.13)*mix(.72,1.15,g)*mix(.85,1.1,hash(vec2(id,9.)));al*=1.-.45*smoothstep(.02,.0,abs(v-.62));
 float m=id+.5;vec3 c=m<rn.x?rc0:m<rn.x+rn.y?rc1:rc2;al=mix(al,c*mix(.8,1.15,g),smoothstep(.36,.34,v));
 float s=sun(p,z,px),sh=1.,k;for(int i=0;i<6;i++){vec3 q=vec3(p,h)+Ls*(R*.5+float(i)*R*.35);if(prof(q.xy,k)>q.z)sh=.25;}
 vec3 co=al*(amb(px)*(.5+.5*n.z)*1.2+SUN*s*sh*max(0.,dot(n,Ls)));vec3 H=normalize(Ls+vec3(0.,${ST.toFixed(3)},${CT.toFixed(3)}));co+=SUN*s*sh*pow(max(0.,dot(n,H)),40.)*.10;gl_FragColor=vec4(tone(co),1.)*op;}`;

  /* ========== 往高度图上摆东西 ========== */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); return c; };
  const FONT = 'KeKai, "Kaiti SC", STKaiti, KaiTi, serif';
  // D：一块画板。a 记颜色，h 记高度（红）、光泽（绿）、木纹（蓝）
  const board = (r, d) => { const D = { r, d, ca: canvas(r.w * d, r.h * d), ch: canvas(r.w * d, r.h * d) }; D.a = D.ca.getContext('2d'); D.h = D.ch.getContext('2d'); for (const x of [D.a, D.h]) { x.setTransform(d, 0, 0, d, -r.x * d, -r.y * d); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; }
    const mat = { gloss: 0.1, wood: 0 }; D.mat = (gloss, wood = 0) => { mat.gloss = gloss; mat.wood = wood; return D; };
    const hc = (z) => `rgb(${Math.round(clamp(z / ZM) * 255)},${Math.round(mat.gloss * 255)},${Math.round(mat.wood * 255)})`; D.hc = hc;
    D.clear = (col, z = 0) => { D.a.fillStyle = col; D.a.fillRect(r.x, r.y, r.w, r.h); D.h.fillStyle = hc(z); D.h.fillRect(r.x, r.y, r.w, r.h); };
    const path = (x, X, Y, w, h, q) => { q = Math.min(q, w / 2, h / 2); x.beginPath(); x.moveTo(X + q, Y); x.arcTo(X + w, Y, X + w, Y + h, q); x.arcTo(X + w, Y + h, X, Y + h, q); x.arcTo(X, Y + h, X, Y, q); x.arcTo(X, Y, X + w, Y, q); x.closePath(); };
    D.box = (X, Y, w, h, z, col, { q = 0.04, bev = 0.05, from = z - bev } = {}) => { D.a.fillStyle = col; path(D.a, X, Y, w, h, q); D.a.fill(); const n = bev ? 5 : 1; for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 1, o = bev * (1 - Math.cos(k * Math.PI / 2)); D.h.fillStyle = hc(lerp(from, z, Math.sin(k * Math.PI / 2))); path(D.h, X + o, Y + o, w - 2 * o, h - 2 * o, q); D.h.fill(); } };
    D.disc = (X, Y, R, z, col, prof = null, n = 24) => { D.a.fillStyle = col; D.a.beginPath(); D.a.arc(X, Y, R, 0, TAU); D.a.fill(); for (let i = 0; i < (prof ? n : 1); i++) { const k = 1 - i / n; D.h.fillStyle = hc(prof ? prof(k) : z); D.h.beginPath(); D.h.arc(X, Y, R * k, 0, TAU); D.h.fill(); } };
    // 凸起的字：mir 左右反着；墨黑的字面用 col
    D.glyph = (ch, X, Y, px, z0, z1, { mir = true, col = null, w = 0.05 } = {}) => { for (const x of [D.a, D.h]) { x.save(); x.translate(X, Y); if (mir) x.scale(-1, 1); x.scale(0.01, 0.01); x.font = `${px * 100}px ${FONT}`; } if (col) { D.a.fillStyle = D.a.strokeStyle = col; D.a.lineWidth = w * 55; D.a.strokeText(ch, 0, px * 4); D.a.fillText(ch, 0, px * 4); } for (let i = 0; i <= 5; i++) { const k = i / 5; D.h.strokeStyle = D.h.fillStyle = hc(lerp(z0, z1, k)); D.h.lineWidth = Math.max(0.1, w * 100 * (1.25 - k)); if (k < 1) D.h.strokeText(ch, 0, px * 4); D.h.fillText(ch, 0, px * 4); } for (const x of [D.a, D.h]) x.restore(); };
    return D; };

  /* ---------- 作坊里的东西 ---------- */
  const CLAY = '#a5714f', CLAY2 = '#b98260', IRON = '#3c4046', INKED = '#15130f', PEAR = '#8a5730', DESK = '#64412a';
  const TZ = 0.66, GZ = 0.10;                                          // 活字高 0.66；沈括说字“薄如钱唇”，凸起画得比实物高
  const R0 = K.rng(5);
  const typeAt = (D, ch, X, Y, { ink = 0, w = 0.92, z = TZ } = {}) => { const o = (1 - w) / 2; D.mat(0.12, 0).box(X + o, Y + o, w, w, z - GZ, K.mix(CLAY, CLAY2, R0()), { q: 0.05, bev: 0.045, from: 0.3 }); D.mat(ink ? 0.85 : 0.14, 0).glyph(ch, X + 0.5, Y + 0.5, 0.8, z - GZ, z, { col: ink ? INKED : '#d8a47c' }); };
  // 铁板：四边是铁范，里面铺着松脂、蜡和纸灰
  const plateAt = (D, X, Y, c, r, { wax = true } = {}) => { const m = 0.26; D.mat(0.5, 0).box(X - m - 0.16, Y - m - 0.16, c + 2 * m + 0.32, r + 2 * m + 0.32, 0.14, '#33373d', { q: 0.1, bev: 0.05, from: 0 }); D.mat(0.55, 0).box(X - m, Y - m, c + 2 * m, r + 2 * m, 0.5, IRON, { q: 0.06, bev: 0.06, from: 0.14 }); D.mat(0.3, 0).box(X - 0.04, Y - 0.04, c + 0.08, r + 0.08, 0.24, wax ? '#5b4630' : '#2c2f34', { q: 0.03, bev: 0, from: 0.24 }); };
  // 棕刷：一把棕丝，上半截用绳子扎紧当柄
  const brushAt = (D, X, Y, a, k = 1) => { for (const x of [D.a, D.h]) { x.save(); x.translate(X, Y); x.rotate(a); x.scale(k, k); } const R = K.rng(8); D.mat(0.2, 0.6);
    for (let i = 0; i < 90; i++) { const t = i / 89, u = (t - 0.5), z = 0.42 * Math.sqrt(1 - 4 * u * u * 0.96); D.a.strokeStyle = K.mix('#1a120c', '#5a3a20', R()); D.h.strokeStyle = D.hc(z * k * (0.86 + 0.14 * R())); for (const x of [D.a, D.h]) { x.lineWidth = 0.026; x.beginPath(); x.moveTo(u * 0.62, -1.5 + R() * 0.05); x.lineTo(u * 0.60, 0.1); x.quadraticCurveTo(u * 0.8, 0.6, u * 1.25, 1.15 + (R() - 0.5) * 0.12); x.stroke(); } }
    D.mat(0.2, 0.2); for (let j = 0; j < 13; j++) for (let i = 0; i < 16; i++) { const u = (i + 0.5) / 16 - 0.5, y = -1.32 + j * 0.085, z = 0.47 * Math.sqrt(1 - 4 * u * u * 0.98); D.a.fillStyle = K.mix('#8a6a3c', '#c09a5e', 0.5 + 0.5 * Math.sin(i * 1.3 + j)); D.a.fillRect(u * 0.66 - 0.022, y, 0.044, 0.078); D.h.fillStyle = D.hc((z + 0.02) * k); D.h.fillRect(u * 0.66 - 0.022, y, 0.044, 0.062); } for (const x of [D.a, D.h]) x.restore(); };
  // 墨碟：浅浅一碟松烟墨
  const dishAt = (D, X, Y, R) => { D.mat(0.55, 0).disc(X, Y, R, 0, '#6d6a5c', (k) => (k > 0.9 ? lerp(0.30, 0.14, (k - 0.9) / 0.1) : k > 0.8 ? lerp(0.13, 0.30, (k - 0.8) / 0.1) : 0.12), 40); D.mat(1, 0).disc(X, Y, R * 0.82, 0.13, '#0b0a0c'); };
  // 一团还没用的胶泥
  const lumpAt = (D, X, Y) => { D.mat(0.3, 0); D.h.globalCompositeOperation = 'lighten'; [[0, 0, 0.86, 0.62], [-0.34, 0.2, 0.6, 0.5], [0.36, 0.16, 0.56, 0.44], [0.1, -0.34, 0.6, 0.52]].forEach(([x, y, R, z]) => D.disc(X + x, Y + y, R, z, CLAY, (k) => z * Math.sqrt(1 - k * k * 0.98), 40)); D.h.globalCompositeOperation = 'source-over'; };
  // 雕版：一整块梨木，字和行线留着，别的地方都剔掉。t 是一列一列的字
  const QZ = '天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏云腾致雨露结为霜金生丽水玉出昆冈海咸河淡鳞潜羽翔';
  const blockAt = (D, X, Y, w, h, z, { cols = 10, rows = 7, seed = 0, ink = 0, dep = 0.09, line = true } = {}) => { const m = h * 0.055; D.mat(0.2, 0.75).box(X, Y, w, h, z, PEAR, { q: 0.06, bev: 0.04, from: Math.max(0, z - 0.3) }); D.mat(0.14, 0.7).box(X + m, Y + m, w - 2 * m, h - 2 * m, z - dep, '#96632f', { q: 0.03, bev: 0, from: z }); const x0 = X + m * 1.7, y0 = Y + m * 1.7, W1 = w - 3.4 * m, H1 = h - 3.4 * m, cw = W1 / cols, ch = H1 / rows, L = Math.min(0.03, cw * 0.05), top = ink ? '#1a1512' : '#bd8650';
    if (line) for (let i = 0; i <= cols; i++) D.mat(ink ? 0.7 : 0.15, 0.4).box(x0 + i * cw - L / 2, y0, L, H1, z - 0.005, top, { q: 0, bev: 0 });
    D.mat(ink ? 0.8 : 0.15, 0.3); let k = seed; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) D.glyph(QZ[k++ % QZ.length], x0 + (i + 0.5) * cw, y0 + (j + 0.5) * ch, Math.min(cw * 0.86, ch * 0.96), z - dep, z, { col: top, w: Math.min(0.05, cw * 0.05) }); };
  // 刻刀
  const knifeAt = (D, X, Y, a) => { for (const x of [D.a, D.h]) { x.save(); x.translate(X, Y); x.rotate(a); } for (let i = 0; i < 6; i++) { const k = i / 5, o = 0.17 * (1 - k * 0.8); D.mat(0.35, 0.8); D.a.fillStyle = '#4d2d1a'; D.h.fillStyle = D.hc(0.08 + 0.2 * Math.sin(k * 1.57)); for (const x of [D.a, D.h]) x.fillRect(-o, -1.9, 2 * o, 1.9); } D.mat(0.95, 0); D.a.fillStyle = '#8b9096'; D.h.fillStyle = D.hc(0.12); for (const x of [D.a, D.h]) { x.beginPath(); x.moveTo(-0.09, 0); x.lineTo(0.09, 0); x.lineTo(0.09, 0.7); x.lineTo(-0.09, 0.98); x.closePath(); x.fill(); } for (const x of [D.a, D.h]) x.restore(); };
  // 字盘：木格子。小号的装满了活字
  const trayAt = (D, X, Y, c, r, cell, { full = false, seed = 0, gap = 0.06, h = 0.34 } = {}) => { const m = cell * 0.2 + 0.05, g = cell * gap; D.mat(0.25, 0.85).box(X - m, Y - m, c * cell + 2 * m, r * cell + 2 * m, h, '#6f4526', { q: 0.05, bev: 0.04, from: 0 }); let k = seed; for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { const x = X + i * cell + g / 2, y = Y + j * cell + g / 2, w = cell - g; D.mat(0.12, 0.85).box(x, y, w, w, 0.06, '#4a2c18', { q: 0.02, bev: 0 }); if (full) { const o = w * 0.03, z = h + 0.05 + R0() * 0.04; D.mat(0.12, 0).box(x + o, y + o, w - 2 * o, w - 2 * o, z, K.mix(CLAY, CLAY2, R0()), { q: 0.02, bev: cell * 0.05, from: 0.1 }); D.glyph(QZ[k++ % QZ.length], x + w / 2, y + w / 2, w * 0.86, z, z + cell * 0.14, { w: cell * 0.045 }); } } };
  const slipAt = (D, x, y, w, h, z = 0.035) => D.mat(0.08, 0).box(x, y, w, h, z, '#d8c69c', { q: 0.03, bev: 0.01, from: 0.02 });


  /* ========== 画 ========== */
  let jump = false, T = null, V, X, G0, SS, tiles = {};
  const startGL = (G) => { T = null; tiles = {}; if (!G) return; const g = G.gl, tn = G.bake('void main(){float a=fbm(uv*7.),b=fbm(uv*46.+9.),c=noise(uv*190.);gl_FragColor=vec4(clamp(a*1.08,0.,1.),clamp((b*.72+c*.30)*1.02,0.,1.),c,1.);}', 512, 512);
    g.bindTexture(g.TEXTURE_2D, tn); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.MIRRORED_REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.MIRRORED_REPEAT);
    T = { g, tn, relief: G.prog(RELIEF), blit: G.prog(BLIT), paper: G.prog(PAPER), rods: G.prog(RODS), shade: G.prog(SHADE), a: null, b: null, key: '', sp: {} }; };
  const lit = () => (SS.panel ? [V.cx, V.cy, SS.panel.w, SS.h] : [V.cx, V.cy, 0, SS.h]);
  const base = () => ({ tn: T.tn, uCam: [V.x, V.y, V.s, SS.h / V.s * 0.62], uLit: lit() });
  const pass = (prog, r, u) => { const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y)), x1 = Math.min(SS.w, Math.ceil(r.x + r.w)), y1 = Math.min(SS.h, Math.ceil(r.y + r.h)); if (x1 <= x0 || y1 <= y0) return; G0.draw(prog, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, { ...base(), op: 1, ...u, uBox: [x0, y0, x1 - x0, y1 - y0] }); };
  const frameTex = () => { const g = T.g, c = g.canvas, t = G0.tex(null, 0, 0, false); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, c.width, c.height, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.bindFramebuffer(g.FRAMEBUFFER, null); return { t, f, w: c.width, h: c.height }; };
  const free = (o) => { if (o) { T.g.deleteTexture(o.t); T.g.deleteFramebuffer(o.f); } };
  // 这一页静止的案面：先在画板上摆好，再用光走一遍
  const stage = (W) => { const a = { x: V.x - V.cx / V.s, y: V.y - V.cy / V.s / CT }, r = { x: a.x - 0.05, y: a.y - 0.05, w: SS.w / V.s + 0.7, h: SS.h / V.s / CT + ZM * TAN + 0.1 }, d = Math.min(V.s * (G0 ? G0.scale : 0.5), Math.sqrt((G0 ? 3e6 : 3e5) / (r.w * r.h)), 4000 / Math.max(r.w, r.h)), D = board(r, d); D.mat(0.22, 1).clear(DESK); if (LOOK[W.look]) LOOK[W.look](D, W); return D; };
  const bake = (W, key) => { const g = T.g; if (T.b && (T.b.w !== g.canvas.width || T.b.h !== g.canvas.height)) { free(T.a); free(T.b); T.a = T.b = null; } const o = T.a || frameTex(), first = !T.b || jump; T.a = T.b || o; T.b = T.a === o ? frameTex() : o;
    const D = stage(W), tA = G0.tex(D.ca, 0, 0, false), tH = G0.tex(D.ch, 0, 0, false); g.bindFramebuffer(g.FRAMEBUFFER, T.b.f); g.viewport(0, 0, T.b.w, T.b.h);
    pass(T.relief, { x: 0, y: 0, w: SS.w, h: SS.h }, { tA, tH, uR: [D.r.x, D.r.y, D.r.w, D.r.h], z0: 0, spr: 0, inkY: 0, wet: 0, part: 0, lay: 0 }); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, g.canvas.width, g.canvas.height); g.deleteTexture(tA); g.deleteTexture(tH); T.key = key; K.stop(W.mix); W.mix.v = first ? 1 : 0; if (!first) K.to(W.mix, { v: 1 }, 0.7, null, K.ease.io); };
  // 没有 WebGL 时，用处理器把同一张高度图粗略地打一遍光
  const soft = (W, key) => { const D = stage(W), w = D.ca.width, h = D.ca.height, A0 = D.a.getImageData(0, 0, w, h), a = A0.data, z = D.h.getImageData(0, 0, w, h).data, k = ZM / 255 * D.d, at = (i, j) => z[(clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)) * 4] * k; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = at(i, j), nx = at(i - 1, j) - at(i + 1, j), ny = at(i, j - 1) - at(i, j + 1), l = Math.hypot(nx, ny, 2); let sh = 1; for (let t = 1.5; t < 26; t *= 1.35) if (at(Math.round(i + LX * t), Math.round(j + LY * t)) > p + LZ * t) { sh = 0.12; break; } const f = 0.34 + 1.5 * sh * Math.max(0, (nx * LX + ny * LY + 2 * LZ) / l), q = (j * w + i) * 4; for (let c = 0; c < 3; c++) a[q + c] = Math.min(255, a[q + c] * f); } D.a.putImageData(A0, 0, 0); tiles.flat = { c: D.ca, r: D.r }; tiles.key = key; W.mix.v = 1; };
  // 会动的小东西：各自一张小高度图。make 只跑一次
  let phase = 0; const flat = (f) => { if (!G0) return f(); for (phase = 1; phase < 3; phase++) f(); phase = 0; };       // 先画全部影子，再画东西，影子才不会压到旁边的东西上
  const sprite = (id, x, y, z0, r, make, u = {}) => { let s = (G0 ? T.sp : tiles)[id]; if (!s) { const D = board(r, Math.min(230, Math.max(60, V.s * (G0 ? G0.scale : 1)))); D.mat(0, 0).clear('#5a4030'); make(D); s = (G0 ? T.sp : tiles)[id] = G0 ? { a: G0.tex(D.ca, 0, 0, false), h: G0.tex(D.ch, 0, 0, false), r } : { D, r }; }
    const p = P(V, x + r.x, y + r.y, z0), k = V.s; if (!G0) { X.save(); X.globalAlpha = u.op === undefined ? 1 : u.op; const m = u.crop || 0; X.shadowColor = 'rgba(0,0,0,.6)'; X.shadowBlur = 6 * SS.dpr; X.shadowOffsetX = -4 * SS.dpr; X.shadowOffsetY = 3 * SS.dpr; const f = s.D.d; X.drawImage(s.D.ca, m * f, m * f, (r.w - 2 * m) * f, (r.h - 2 * m) * f, p.x + m * k, p.y + m * k * CT - 0.5 * ST * k, (r.w - 2 * m) * k, (r.h - 2 * m) * k * CT); X.restore(); return; }
    const l = (ZM + z0) * LX / LZ * k; pass(T.relief, { x: p.x - l, y: p.y - ZM * ST * k, w: r.w * k + l + 2, h: r.h * k * CT + (ZM + (ZM + z0) * 0.6 + z0) * k }, { tA: s.a, tH: s.h, uR: [r.x + x, r.y + y, r.w, r.h], z0, spr: 1, inkY: 0, wet: 0, part: phase, lay: 0, ...u }); };
  const shade = (x, y, w, h, z, op, n = 1, pitch = 0) => { if (!G0 || n <= 0) return; const l = z * LX / LZ, a = P(V, x - l - 0.3, y - 0.3), b = P(V, x + w + (Math.ceil(n) - 1) * pitch + 0.3, y + h - z * LY / LZ + 0.3); pass(T.shade, { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }, { bx: [x, y, w, h], bn: [n, pitch, z], op }); };
  const TR = { x: -0.06, y: -0.06, w: 1.12, h: 1.12 };
  const typeOne = (ch, x, y, z0, u) => sprite('t' + ch, x, y, z0, TR, (D) => typeAt(D, ch, 0, 0), { crop: 0.1, ...u });
  // 印在纸上的字：rows 是 [字, 列, 行]，按铁板上的位置（反着）放
  const inkTex = (id, pr, list) => { const key = 'ink' + id; const S0 = G0 ? T.sp : tiles; if (S0[key]) return S0[key]; const c = canvas(pr[2] * 200, pr[3] * 200), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.setTransform(200, 0, 0, 200, -pr[0] * 200, -pr[1] * 200); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; for (const [ch, X0, Y0] of list) { x.save(); x.translate(X0 + 0.5, Y0 + 0.5); x.scale(-0.01, 0.01); x.font = `80px ${FONT}`; x.lineWidth = 1.6; x.strokeStyle = '#fff'; x.strokeText(ch, 0, 3.2); x.fillText(ch, 0, 3.2); x.restore(); } return (S0[key] = G0 ? G0.tex(c, 0, 0, false) : c); };
  // 揭纸：q 从 0（平铺在字上）到 1（翻过来平放在左边）
  const peelAt = (pr, q) => { const e = smooth(0.8, 1, q), Rr = lerp(0.36, 0.012, e) * smooth(0, 0.06, q) + 0.004, zp = lerp(TZ + 0.012, 0.02, e), x0 = pr[0] - 0.34 * e, X1 = x0 + pr[2], f = lerp(X1, x0, K.clamp(q)), end = Press.curl(X1, f, Rr); return { pr: [x0, pr[1], pr[2], pr[3]], fo: f, Rr, zp, ex: end.x, ez: zp + end.z }; };
  const paper = (W, pr, q, tex, u = {}) => { const k = peelAt(pr, q), a = P(V, k.pr[0] - pr[2] - 1.6, pr[1], 1.7), b = P(V, k.pr[0] + pr[2] + 0.5, pr[1] + pr[3] + 0.9, 0); if (G0) return pass(T.paper, { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }, { pr: k.pr, fo: k.fo, Rr: k.Rr, zp: k.zp, ink: 1, tp: tex, ...u });
    const o = u.op === undefined ? 1 : u.op, quad = (x0, x1, z, mir, al) => { const c = P(V, x0, pr[1], z), d = P(V, x1, pr[1] + pr[3], z); X.save(); X.globalAlpha = o; X.fillStyle = '#d9c9a2'; X.fillRect(c.x, c.y, d.x - c.x, d.y - c.y); X.restore(); if (al) { tiles.pp = tiles.pp || {}; const id = tex; X.save(); X.globalAlpha = o * al; X.globalCompositeOperation = 'multiply'; const n = canvas(tex.width, tex.height), y = n.getContext('2d'); y.filter = 'none'; y.fillStyle = '#d9c9a2'; y.fillRect(0, 0, n.width, n.height); y.globalCompositeOperation = 'difference'; y.drawImage(id, 0, 0); X.translate(mir ? d.x : c.x, c.y); if (mir) X.scale(-1, 1); X.drawImage(n, 0, 0, d.x - c.x, d.y - c.y); X.restore(); } }; if (q < 0.5) quad(k.pr[0], k.fo, k.zp, false, 0.2); if (q > 0.5) quad(k.pr[0] - pr[2], k.pr[0], 0, true, 1); };
  /* ========== 每一页桌上摆什么 ========== */
  const LINES = ['更互用之', '瞬息可就'];                            // 沈括原句。读的时候从右往左，所以铁板上左右对调
  const PR1 = [-0.3, -0.3, 2.6, 4.6], onPlate = LINES.flatMap((s, c) => [...s].map((ch, r) => [ch, c, r]));
  const GOAL = '活字印本', TRAY = ['本', '活', '宇', '印', '沽', '木', '字', '卯'], PR2 = [0.72, -0.28, 1.56, 4.56], tray = (i) => ({ x: -4.2 + (i % 2) * 1.12, y: -0.24 + Math.floor(i / 2) * 1.12 });
  const ROW = [[0.1, 2.75], [5.35, 8.0]], RH = 1.35;                   // 两间作坊：东西摆在上面，竹筹排在下面。[东西的 y, 竹筹的 y]
  const QUOTE = ['若止印三二本', '未为简易', '若印数十百千本', '则极为神速'], QX = (i) => 8.95 - i * 1.32;
  const LOOK = {
    p1: (D, W) => { plateAt(D, 0, 0, 2, 4); onPlate.forEach(([ch, c, r]) => typeAt(D, ch, c, r, { ink: 1 })); if (!SS.portrait && W.page === 'p1') { brushAt(D, -4.3, -0.85, 1.25, 0.85); [['字', -4.85, 4.15], ['日', -4.3, 3.7]].forEach(([c, x, y]) => typeAt(D, c, x, y)); } },
    p2: (D) => { trayAt(D, -4.26, -0.3, 2, 4, 1.12, { gap: 0.09 }); plateAt(D, 1, 0, 1, 4); },
    p3: (D) => { blockAt(D, 0, 0, 7, 4.1, 0.55, { cols: 11, rows: 7, ink: 0 }); knifeAt(D, 8.05, 1.7, -0.5); trayAt(D, 0.25, 5.45, 4, 3, 0.8, { gap: 0.09 }); plateAt(D, 4.4, 5.75, 2.3, 1.75); lumpAt(D, 8.35, 6.6); },
    rows: (D) => { trayAt(D, 0.2, ROW[1][0] + 0.12, 13, 7, 0.27, { full: true, seed: 3 }); },
    rows7: (D) => { LOOK.rows(D); plateAt(D, 4.75, ROW[1][0] + 0.55, 1.9, 1.15); },
    p6: (D) => { slipAt(D, 1.35, 0, 8.6, 4.35); const x = D.a; x.fillStyle = 'rgba(120,52,30,.5)'; for (let i = 0; i <= 6; i++) x.fillRect(9.61 - i * 1.32, 0.3, 0.02, 3.75); x.fillRect(1.69, 0.28, 7.94, 0.04); x.fillRect(1.69, 4.05, 7.94, 0.04); x.fillStyle = '#241a14'; QUOTE.forEach((s, i) => { x.save(); x.translate(QX(i), 0); x.scale(0.01, 0.01); x.font = `52px ${FONT}`; [...s].forEach((c, j) => x.fillText(c, 0, 62 + j * 52)); x.restore(); }); x.save(); x.translate(QX(5), 0); x.scale(0.01, 0.01); x.font = `40px ${FONT}`; [...'梦溪笔谈卷十八'].forEach((c, j) => x.fillText(c, 0, 68 + j * 49)); x.restore(); },
    p8: (D) => { blockAt(D, 0.2, 7.0, 3.6, 2.3, 0.5, { cols: 9, rows: 6 }); trayAt(D, 5.7, 7.2, 14, 7, 0.27, { full: true, seed: 9 }); },
    p9: (D) => { blockAt(D, 2.4, 0.2, 6.2, 3.9, 0.5, { cols: 10, rows: 7, ink: 1, seed: 8 }); dishAt(D, 1.2, 5.9, 1.05); brushAt(D, 3.4, 5.9, -0.7, 1); [['木', 5.6, 5.0], ['之', 6.75, 5.55], ['也', 5.9, 6.3]].forEach(([c, x, y]) => typeAt(D, c, x, y)); },
  };
  const RC = { carve: [0.30, 0.055, 0.03], font: [0.42, 0.20, 0.10], set: [0.05, 0.13, 0.17], ink: [0.012, 0.011, 0.012] };
  // 一摞刻好的板子（高 h）。三种大小，侧面看得出一块一块
  const stack = (x, y, k, seed, op) => sprite('mb' + k + seed % 3, x, y, 0, { x: -0.05, y: -0.05, w: 1.5 * k + 0.1, h: 1.1 * k + 0.1 }, (D) => blockAt(D, 0, 0, 1.5 * k, 1.1 * k, 0.8, { cols: 8, rows: 5, seed: seed * 7, dep: 0.05 }), { op, lay: 0.2, part: 2 });
  const stacks = (n, x, y, k, pitch, op) => { shade(x, y, 1.5 * k, 1.1 * k, 0.8, op, n, pitch); for (let i = 0; i < n; i++) stack(x + i * pitch, y, k, i, op * clamp(n - i)); };
  const pile = (x, y, lv, op) => { if (lv < 1) return; shade(x, y, 1.25, 1.55, 0.05 + lv * 0.08, op); sprite('sh' + lv, x, y, 0, { x: -0.05, y: -0.05, w: 1.35, h: 1.65 }, (D) => { D.mat(0.08, 0).box(0, 0, 1.25, 1.55, 0.05 + lv * 0.08, '#d8c69c', { q: 0.03, bev: 0.01, from: 0.02 }); const a = D.a; a.fillStyle = '#2a211a'; a.save(); a.scale(0.01, 0.01); a.font = `16px ${FONT}`; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) a.fillText(QZ[(i * 7 + j) % QZ.length], 106 - i * 22, 20 + j * 19.5); a.restore(); }, { op, lay: 0.058, part: 2 }); };
  const rods = (x, y, pitch, m, k, op) => { const n = [m.make / k, m.set / k, m.ink / k], c0 = m.kind === 'type' ? RC.font : RC.carve, tot = n[0] + n[1] + n[2]; if (G0) { const a = P(V, x, y, 0.2), b = P(V, x + tot * pitch + 0.4, y + RH + 0.4, 0); pass(T.rods, { x: a.x - 0.4 * V.s, y: a.y - 4, w: b.x - a.x + 0.4 * V.s, h: b.y - a.y + 4 }, { rr: [x, y, tot * pitch, RH], rn: [n[0], n[1], n[2], 0], rc0: m.kind === 'hand' ? RC.ink : c0, rc1: RC.set, rc2: RC.ink, pitch, op }); }
    else for (let i = 0; i < tot; i++) { const a = P(V, x + i * pitch, y), h = RH * CT * V.s, w = pitch * V.s * 0.8 * Math.min(1, tot - i), c = i + 0.5 < n[0] ? c0 : i + 0.5 < n[0] + n[1] ? RC.set : RC.ink; X.save(); X.globalAlpha = op; X.fillStyle = '#b98b4a'; X.fillRect(a.x, a.y, w, h); X.fillStyle = `rgb(${c.map((v) => Math.round(255 * Math.sqrt(v))).join()})`; X.fillRect(a.x, a.y, w, h * 0.35); X.restore(); } return x + tot * pitch; };
  const NAMES = { block: ['刻板', '', '刷印'], type: ['备活字', '排字', '刷印'], hand: ['抄写', '', ''] };
  // 一排竹筹和它下面的字：每段叫什么
  const row = (id, y, pitch, m, k, op, named = true) => { const end = rods(0.1, y, pitch, m, k, op), r = SS.rem, seg = [m.make, m.set, m.ink]; let at = 0, last = -1e9; const ly = P(V, 0, y + RH).y + r * 0.72; seg.forEach((v, i) => { const t = NAMES[m.kind][i], c = P(V, 0.1 + (at + v / 2) / k * pitch, 0).x, w = t.length * r * 0.96; at += v; if (!named || !t || v <= 0) return; const x = Math.max(c - w / 2, last + r * 0.5, P(V, 0.1, 0).x); last = x + w; K.tag(id + i, t, x, ly, { ax: 0, op, color: ['#ffd0a0', '#bfe0e6', '#efe6d6'][i] }); }); return end; };
  // 短的一排离长的一排差多少，画在短的那排后面空着的地方
  const gap = (e0, e1, op, k, pitch) => { const d = Math.abs(e0 - e1), v = Math.round(d / pitch * k); if (!v) return; const r = SS.rem, y = ROW[e0 < e1 ? 0 : 1][1] + RH * 0.62, a = P(V, Math.min(e0, e1) + 0.06, y), b = P(V, Math.max(e0, e1), y), t = r * 0.3; if (d > 0.3) { X.save(); X.globalAlpha = op; X.shadowColor = 'rgba(12,6,3,.9)'; X.shadowBlur = 5 * SS.dpr; X.strokeStyle = '#f0b071'; X.lineWidth = Math.max(2.6, r * 0.15); X.beginPath(); X.moveTo(a.x, a.y - t); X.lineTo(a.x, a.y + t); X.moveTo(a.x, a.y); X.lineTo(b.x, b.y); X.moveTo(b.x, b.y - t); X.lineTo(b.x, b.y + t); X.stroke(); X.restore(); } K.tag('gap', '少 ' + v + ' 工', Math.max((a.x + b.x) / 2, a.x + r * 2.9), a.y - r * 0.85, { op, color: '#f0b071', size: '1.05rem' }); };
  const kinds = (o) => [{ kind: 'block', ...Press.block(o) }, { kind: 'type', ...Press.type(o) }];
  const two = (o, pitch, op) => { const [b, t] = kinds(o), e0 = row('b', ROW[0][1], pitch, b, 10, op), e1 = row('t', ROW[1][1], pitch, t, 10, op); gap(e0, e1, op, 10, pitch); [[b, '雕版作坊'], [t, '活字作坊']].forEach(([m, n], i) => { const p = P(V, 10, ROW[i][0] + 0.62), r = SS.rem; p.y -= clamp(p.y + r * 3.95 - P(V, 0, ROW[i][1] + RH * 0.62).y, 0, r * 1.1); K.tag('n' + i, n, p.x, p.y, { ax: 1, op }); K.tag('s' + i, Math.round(m.total) + ' 工', p.x, p.y + SS.rem * 1.65, { ax: 1, op, size: '1.45rem' }); }); };
  const lvl = (c) => Math.max(1, Math.min(9, Math.round(Math.pow(c / 1000, 0.55) * 9)));
  const word = (W) => [0, 1, 2, 3].map((i) => { const t = W.ty.find((q) => q.slot === i); return t ? t.ch : ''; }).join('');
  const DYN = {
    p1: (W, op) => paper(W, PR1, W.peel.q, inkTex('p1', PR1, onPlate), { op }),
    p2: (W, op) => { const k = W.set; const one = (t) => typeOne(t.ch, t.x, t.y, t.z, { op, wet: t.slot >= 0 ? k.wet : 0, inkY: k.inkY }), low = W.ty.filter((t) => t.z < 0.2).sort((a, b) => a.y - b.y); flat(() => low.forEach(one)); W.ty.filter((t) => t.z >= 0.2).forEach(one); if (k.br > 0.01) sprite('br', 1.5, k.inkY - 0.7, 0.55, { x: -1, y: -1.7, w: 2, h: 3.2 }, (D) => brushAt(D, 0, 0, 0, 1), { op: op * k.br, crop: 0.3 }); if (k.pop > 0.01) paper(W, PR2, k.q, inkTex('p2' + W.printed, PR2, [...W.printed].map((c, i) => [c, 1, i])), { op: op * k.pop }); },
    p3: (W, op) => { const a = P(V, 7.25, 3.6), b = P(V, 4.7, 8.65); K.tag('g0', '雕版', a.x, a.y, { ax: 0, op, size: '1.15rem' }); K.tag('g1', '还没有活字', b.x, b.y, { ax: 0.5, op, size: '1.15rem' }); },
    p4: (W, op) => { const l = lvl(W.n4.shown); stacks(1, 0.2, ROW[0][0] + 0.45, 1.5, 0, op); ROW.forEach((q) => pile(5.2, q[0] + 0.45, l, op)); two({ copies: W.n4.v }, 0.2, op); },
    p5: (W, op) => { stacks(W.n5.v, 0.12, ROW[0][0] + 1.0, 0.75, 1.22, op); two({ titles: W.n5.v }, 0.1, op); },
    p6: (W, op) => { const n = W.n6.v, h = { kind: 'hand', make: Press.hand(n), set: 0, ink: 0, total: Press.hand(n) }, t = { kind: 'type', ...Press.type({ copies: n, ready: true }) }; [[h, 5.35, `手抄 ${W.c6} 本`], [t, 7.95, `排活字，印 ${W.c6} 本`]].forEach(([m, y, s], i) => { const e = row('q' + i, y, 0.13, m, 1, op, false), a = P(V, 0.1, y - 0.1), b = P(V, e + 0.15, y + RH * 0.5); K.tag('qn' + i, s, a.x, a.y - SS.rem * 0.75, { ax: 0, op }); K.tag('qs' + i, Math.round(m.total) + ' 工', b.x + SS.rem * 0.2, b.y, { ax: 0, op, size: '1.2rem' }); }); marks(W.c6 <= 3 ? 0 : W.c6 >= 10 ? 1 : -1, op); },
    p7: (W, op) => { stacks(4, 0.15, ROW[0][0] + 0.75, 1, 1.72, op); two({ titles: 4, again: W.n7.v }, 0.099, op); },
    p8: (W, op) => { for (const s of [...W.slips].sort((a, b) => a.z - b.z)) slip(s, op); const a = P(V, 2, 9.8), b = P(V, 7.6, 9.8); K.tag('z0', '交给雕版', a.x, a.y, { op }); K.tag('z1', '交给活字', b.x, b.y, { op }); },
    p10: (W, op) => paper(W, PR1, 1, inkTex('p1', PR1, onPlate), { op }),
  };
  // 朱笔圈点：说到哪一句，就圈哪一句
  const marks = (w, op) => { if (w < 0) return; X.save(); X.globalAlpha = op; X.strokeStyle = '#b3301c'; X.lineWidth = Math.max(1.4, V.s * 0.028); for (const i of [w * 2, w * 2 + 1]) [...QUOTE[i]].forEach((c, j) => { const p = P(V, QX(i) + 0.44, 0.66 + j * 0.52, 0.035); X.beginPath(); X.arc(p.x, p.y, V.s * 0.075, 0, TAU); X.stroke(); }); X.restore(); };
  const ORDERS = [['家谱', '每家不一样', '只印十来套'], ['经书', '年年有人要', '印了还要印'], ['一百多种书', '种种不一样', '等着印出来']];
  const slip = (s, op) => { sprite('sl' + s.i, s.x, s.y, s.z, { x: -0.05, y: -0.05, w: 3.1, h: 2.1 }, (D) => { slipAt(D, 0, 0, 3, 2, 0.04); const a = D.a; ORDERS[s.i].forEach((t, j) => { a.save(); a.translate(1.5, [0.44, 1.06, 1.6][j]); a.scale(0.01, 0.01); a.fillStyle = j ? '#3a2a1e' : '#8c2716'; a.font = `${j ? 46 : 51}px ${FONT}`; a.fillText(t, 0, 0); a.restore(); }); }, { op }); };

  /* ========== 状态和手感 ========== */
  const setup = () => { handles(); return { look: 'p1', cam: { x0: -3.1, x1: 2.6, y0: -1.1, y1: 4.75 }, mix: { v: 1 }, old: null, page: '', peel: { q: 0.05 }, ty: TRAY.map((ch, i) => ({ ch, i, slot: -1, ...tray(i), z: 0.06 })), set: { wet: 0, inkY: -9, br: 0, pop: 0, q: 0 }, ph: 'set', printed: '', n4: { v: 3, shown: 3 }, c4: 3, n5: { v: 1 }, c5: 1, n6: { v: 1 }, c6: 1, did6: {}, n7: { v: 0, show: 0 }, c7: 0, slips: ORDERS.map((_, i) => ({ i, side: -1, z: 0, ...slot0(i) })), last: -1, held: null }; };
  const slot0 = (i) => ({ x: 0.1 + i * 3.35, y: 0.3 });
  const slot1 = (side, k, n) => ({ x: side ? 6.1 : 0.5, y: 4.52 - (n - 1 - k) * 2.08 });       // 一张挨一张往上排，不互相盖住
  const canPeel = (W) => (W.page === 'p1' ? W.peel : W.page === 'p2' && W.ph === 'paper' ? W.set : null), prOf = (W) => (W.page === 'p1' ? PR1 : PR2);
  const settle = (W, o) => { const go = o.q > 0.42 ? 1 : 0.05; K.stop(o); K.to(o, { q: go }, go === 1 ? 0.9 * (1.15 - o.q) + 0.25 : 0.35, () => { if (go === 1) { K.tone(150, 0.12, { type: 'triangle', gain: 0.08, to: 110 }); if (W.page === 'p2') W.ph = 'done'; else W.t1 = true; } }, K.ease.io); };
  const placeType = (W, t, slot) => { const was = W.ty.find((q) => q !== t && q.slot === slot && slot >= 0); if (was) home(was); t.slot = slot; const to = slot >= 0 ? { x: 1, y: slot, z: 0.02 } : { ...tray(t.i), z: 0.06 }; K.to(t, to, 0.28, () => K.tone(slot >= 0 ? 230 : 180, 0.07, { type: 'triangle', gain: 0.12, to: 150 }), K.ease.out); };
  const home = (t) => { t.slot = -1; K.stop(t); K.to(t, { ...tray(t.i), z: 0.06 }, 0.4); };
  const inkIt = (W) => { if (W.ph !== 'set' || word(W).length < 4) return; W.ph = 'inking'; const k = W.set; K.stop(k); k.wet = 1; k.inkY = -0.9; K.to(k, { br: 1 }, 0.25); K.to(k, { inkY: 4.6 }, 1.5, () => { W.ph = 'inked'; K.to(k, { br: 0 }, 0.3); }, K.ease.io); K.tone(900, 1.2, { type: 'triangle', gain: 0.02, to: 500 }); };
  const layIt = (W) => { if (W.ph !== 'inked') return; W.printed = word(W); W.set.q = 0.05; W.ph = 'paper'; K.to(W.set, { pop: 1 }, 0.5); };
  const redo = (W) => { if (W.ph !== 'done') return; const all = W.printed === GOAL; W.torn = all; K.stop(W.set); K.to(W.set, { pop: 0 }, 0.3); W.set.wet = 0; W.ph = 'set'; W.ty.forEach((t) => { if (t.slot >= 0 && (all || t.ch !== GOAL[t.slot])) home(t); }); };
  const dropSlip = (W, s) => { const side = s.y > 1.6 ? (s.x + 1.5 > 5 ? 1 : 0) : -1; put(W, s, side); };
  const put = (W, s, side) => { s.side = side; if (side < 0) K.to(s, { ...slot0(s.i), z: 0 }, 0.4); else W.last = s.i; [0, 1].forEach((d) => W.slips.filter((q) => q.side === d).sort((a, b) => a.i - b.i).forEach((q, k, all) => { K.stop(q); K.to(q, { ...slot1(d, k, all.length), z: 0 }, 0.35, null, K.ease.out); })); K.tone(320, 0.08, { type: 'triangle', gain: 0.08, to: 240 }); };
  const handles = () => {
    K.handle({ label: '揭纸', on: (W) => { const o = V && canPeel(W); return !!o && o.q < 0.999 && !(W.page === 'p1' && W.t1); }, r: (W) => { const k = peelAt(prOf(W), (canPeel(W) || W.peel).q); return Math.min(clamp(V.s * 0.62, 28, 100), Math.max(24, SS.w - P(V, k.ex, 0).x)); }, at: (W) => { const o = canPeel(W) || W.peel, pr = prOf(W), k = peelAt(pr, o.q); return P(V, k.ex, pr[1] + pr[3] * 0.52, k.ez); }, start: (W) => { const o = canPeel(W); if (o) K.stop(o); }, move: (x, y, W) => { const o = canPeel(W); if (!o) return; const bx = unP(V, x, y).x; let a = 0.03, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (peelAt(prOf(W), m).ex > bx) a = m; else b = m; } const was = o.q; o.q = lerp(o.q, a, 0.75); if (Math.abs(o.q - was) > 0.012) K.tone(1500 + 900 * o.q, 0.03, { type: 'triangle', gain: 0.012, to: 1100 }); }, end: (W) => { const o = canPeel(W); if (o) settle(W, o); }, key: (dx, dy, W) => { const o = canPeel(W); if (!o) return; o.q = clamp(o.q - dx * 0.16, 0.05, 1); if (o.q > 0.42) settle(W, o); } });
    TRAY.forEach((ch, i) => K.handle({ label: `活字“${ch}”`, on: (W) => W.page === 'p2' && W.ph === 'set', r: () => clamp(V.s * 0.5, 24, 90), at: (W) => { const t = W.ty[i]; return P(V, t.x + 0.5, t.y + 0.5, t.z + TZ); }, start: (W) => { const t = W.ty[i]; K.stop(t); W.held = i; W.from = [t.x, t.y, t.slot]; t.z = 0.4; }, move: (x, y, W) => { const t = W.ty[i], p = unP(V, x, y, t.z + TZ); t.x = clamp(p.x - 0.5, -4.6, 1.8); t.y = clamp(p.y - 0.5, -0.8, 4.2); },
      end: (W) => { const t = W.ty[i], tap = Math.hypot(t.x - W.from[0], t.y - W.from[1]) < 0.3; W.held = null; if (tap) { if (W.from[2] >= 0) return placeType(W, t, -1); const f = [0, 1, 2, 3].find((s) => !W.ty.some((q) => q.slot === s)); return placeType(W, t, f === undefined ? -1 : f); } t.slot = -1; placeType(W, t, t.x > -0.4 ? clamp(Math.round(t.y), 0, 3) : -1); },
      key: (dx, dy, W) => { const t = W.ty[i]; if (dx > 0 && t.slot < 0) { const f = [0, 1, 2, 3].find((s) => !W.ty.some((q) => q.slot === s)); if (f !== undefined) placeType(W, t, f); } if (dx < 0 && t.slot >= 0) placeType(W, t, -1); if (dy && t.slot >= 0) placeType(W, t, clamp(t.slot + dy, 0, 3)); } }));
    ORDERS.forEach((o, i) => K.handle({ label: `拖动“${o[0]}”这张单子`, on: (W) => W.page === 'p8', r: () => clamp(V.s * 0.95, 24, 130), at: (W) => { const s = W.slips[i]; return P(V, s.x + 1.5, s.y + 1, s.z); }, start: (W) => { const s = W.slips[i]; K.stop(s); s.z = 0.5; s.side = -1; }, move: (x, y, W) => { const s = W.slips[i], p = unP(V, x, y, s.z); s.x = clamp(p.x - 1.5, -0.2, 7.3); s.y = clamp(p.y - 1, 0, 7); }, end: (W) => dropSlip(W, W.slips[i]), key: (dx, dy, W) => { const s = W.slips[i]; put(W, s, dy < 0 ? -1 : dx > 0 ? 1 : dx < 0 ? 0 : s.side < 0 ? 0 : s.side); } }));
  };
  const enter = (W, page, look, cam) => { if (W.page && W.page !== page && V) W.old = { page: W.page, V, look: W.look }; W.page = page; W.look = look; W.cam = cam; };
  const BAND = { x0: -0.15, x1: 10.15, y0: -0.35, y1: 10.35 };

  // 讲台的高度一变，画面要重新让位。这里直接按最终位置算，不跟着缓动走，免得案面反复重画
  let hold = null; const aim = (S, W) => { if (!S.portrait) return S.safe; const p = document.querySelector('#panel').getBoundingClientRect(), r = S.rem, k = { x: r, y: 3.4 * r, w: S.w - 2 * r, h: Math.max(80, p.top - 4.4 * r) }; if (document.querySelector('#panel').hidden) return S.safe; const busy = document.querySelector('#handles button:active'); if (busy && hold && hold.w === k.w && hold.page === W.page) return hold; k.page = W.page; return (hold = k); };
  let clk = 0; const draw = (W, S, G, now) => { jump = now - clk > 0.2; clk = now; if (jump) W.old = null; X = S.ctx; SS = S; G0 = T ? G : null; const v = view(W, { safe: aim(S, W) }); V = v; const key = [W.look, W.page === 'p1', S.w, S.h, V.x, V.y, V.cx.toFixed(0), V.cy.toFixed(0), V.s.toFixed(2), G0 ? G0.scale : 0].join();
    if (G0) { if (key !== T.key) bake(W, key); G0.draw(T.blit, {}, { ...base(), uBox: [0, 0, S.w, S.h], ta: T.a.t, tb: T.b.t, mixv: W.mix.v, op: 1 }, false); }
    else { if (key !== tiles.key) soft(W, key); const f = tiles.flat, a = P(V, f.r.x, f.r.y); X.drawImage(f.c, a.x, a.y, f.r.w * V.s, f.r.h * V.s * CT); if (S.panel) { const g = X.createLinearGradient(0, 0, S.panel.w * 1.3, 0); g.addColorStop(0, 'rgba(10,6,4,.92)'); g.addColorStop(0.7, 'rgba(10,6,4,.8)'); g.addColorStop(1, 'rgba(10,6,4,0)'); X.fillStyle = g; X.fillRect(0, 0, S.w, S.h); } }
    const m = W.mix.v; if (W.old && m < 0.5 && DYN[W.old.page]) { V = W.old.V; W.fadeTags = true; DYN[W.old.page](W, 1 - m * 2); V = v; } else if (m >= 0.5) W.old = null; if (DYN[W.page]) DYN[W.page](W, W.old ? 0 : m < 1 && W.first !== W.page ? Math.max(0, m * 2 - 1) : 1); if (m >= 1) W.first = W.page; };

  /* ========== 十页 ========== */
  const G = ['活字省工，不用刻板', '差不多，印的是同一本书', '雕版省工，活字还得先备一套', '说不准，要看印多少本'];
  const STEP4 = [3, 10, 50, 100, 300, 600, 1000];
  const FACT = ['清代家谱多用木活字印，一次只印几套到十几套。', '宋代国子监存着书板，读书人交上纸墨钱，就能得一部。', '清代武英殿刻了二十五万多枚木活字，印了一百多种书。'], FIT = [1, 0, 1];
  const scenes = [
    { h: '这些字，<span class="nb">怎么都是反的？</span>', p: '铁板上排满了泥活字，刚刷过墨，纸也铺好了。', min: 2, say: '先不讲是谁发明的。请一位学生抓住纸的右边慢慢揭，别的同学盯着看：板上的字和纸上的字，哪里不一样？左右翻了一次，所以板上的字要反着刻。这八个字是沈括的原话，说两块铁板轮换着用，很快就能印好一板。读的顺序是从右往左、从上往下。',
      ui: (ui) => { ui.tasks([{ text: '抓住纸的右边，往左慢慢揭开', after: '板上是反字，印出来是正字', test: (W) => W.peel.q > 0.999 }]); ui.live((W) => (W.peel.q > 0.999 ? '从右往左读：<b>更互用之，瞬息可就。</b><span class="nb">两块铁板轮换着用，</span><span class="nb">一眨眼就好。</span>' : '')); },
      enter: (W) => { W.t1 = false; K.stop(W.peel); W.peel.q = 0.05; enter(W, 'p1', 'p1', { x0: -3.35, x1: 2.6, y0: -1.1, y1: 4.75 }); } },
    { h: '自己排一板', p: `北宋的平民毕昇，用胶泥做出了活字。拣字，从上往下排出<b>“活字印本”</b>。真做时，要用松脂和蜡把字粘牢、压平。`, min: 3.5, say: '字盘里有四个长得很像的字，都是反的，要认准。拖过去或者点一下都行。排好再刷墨、铺纸、揭纸。拣错了不要紧，印出来自己就会看见。印完问一句：想再印别的书，这四个字还能用吗？能，拆下来就是。这就是活字的长处。按一下“拆开重排”，看字一枚枚回到字盘里。真的做法是先在铁板上铺松脂、蜡和纸灰，用火烤化，把字粘住、压平；要拆的时候再烤一次，字就掉下来。这几步画面里省掉了。',
      ui: (ui, W) => { ui.tasks([{ text: '拣四个字，排进铁板', test: (w) => word(w).length === 4 && w.held == null }, { text: '刷墨、铺纸，再从右边把纸揭开', after: '活字拆下来，还能再排别的书', test: (w) => w.ph === 'done' && w.printed === GOAL }]); const [b] = ui.buttons([{ text: '刷墨', on: (w) => (w.ph === 'set' ? inkIt(w) : w.ph === 'inked' ? layIt(w) : redo(w)) }]); ui.live((w) => { const on = (w.ph === 'set' && word(w).length === 4) || w.ph === 'inked' || w.ph === 'done', t = w.ph === 'set' ? '刷墨' : w.ph === 'inked' ? '铺纸' : '拆开重排'; if (b.hidden === on) { b.hidden = !on; if (on) ui.reveal(b); } if (b.textContent !== t) b.textContent = t; b.classList.toggle('main', on && !(w.ph === 'done' && w.printed === GOAL)); if (w.torn && w.ph === 'set' && !word(w)) return '四个字都回到字盘，下一本书接着用。'; return w.ph === 'done' ? (w.printed === GOAL ? '' : `印出来是“${w.printed}”。拣错了字。`) : ''; }); b.hidden = true; },
      enter: (W) => { K.stop(W.set); Object.assign(W.set, { wet: 0, inkY: -9, br: 0, pop: 0, q: 0.05 }); W.ph = 'set'; W.torn = false; W.held = null; W.ty.forEach((t) => { K.stop(t); Object.assign(t, tray(t.i), { slot: -1, z: 0.06 }); }); enter(W, 'p2', 'p2', { x0: -4.7, x1: 2.55, y0: -1.0, y1: 4.7 }); } },
    { h: '印一种新书，谁省工？', p: '一本书要印 30 块板，两家各印 100 本。雕版师傅要刻板，活字师傅手里还没有活字。', min: 2, say: '说清楚条件：两家都从零开始，雕版要把 30 块板一块块刻出来，活字要先做出一整套字。让每个人都选，再请两三个人说理由，不评对错。选“要看印多少本”的同学想得很细，下一页马上就试。',
      ui: (ui) => ui.guess('who', G), enter: (W) => enter(W, 'p3', 'p3', { x0: -0.3, x1: 9.4, y0: -0.6, y1: 8.9 }) },
    { h: '多印几本，<span class="nb">活字追得上吗？</span>', min: 2.5, say: '一根竹筹是 10 工，1 工是一个人干一天。先问：这本书只印 3 本，谁费的工多？多在哪儿？再让学生把印数往上推，盯住“少 198 工”那条线。它为什么不变？因为不管哪家，多印一本，就要多刷一遍纸。所以“印得多”不是活字赢过雕版的原因。这是容易讲错的地方。工数是我们假设的，只看关系。',
      ui: (ui, W) => { const m = K.mem('who'); ui.p(`1 工是一个人干一天。一根竹筹 10 工，工数是假设的。`, 'sub'); ui.slider({ label: '同一本书印几本', min: 0, max: 6, step: 1, get: (w) => STEP4.indexOf(w.c4), fmt: (v) => STEP4[v] + ' 本', on: (v, w) => { w.c4 = STEP4[v]; w.n4.shown = w.c4; K.to(w.n4, { v: w.c4 }, 0.5); } }); ui.tasks([{ text: '加印到 1000 本，“少 198 工”会变吗？', after: '照这笔账，差的还是 198 工', test: (w) => w.c4 === 1000 && w.n4.v === 1000 }]); ui.live((w) => (w.c4 === 1000 && w.n4.v > 999 ? '多印的纸两家都要刷，<b class="nb">加印追不上。</b>' : m == null ? '' : `你猜的是：${G[m]}。`)); },
      enter: (W) => { K.stop(W.n4); W.c4 = 3; W.n4.v = 3; W.n4.shown = 3; enter(W, 'p4', 'rows', BAND); } },
    { h: '换着书印呢？', min: 3, say: '这回每种书都印 100 本，只改书的种数。换一种书，雕版要重新刻 30 块板，活字拆开重排就行。请学生停在活字刚开始省工的地方，再往后推。让学生自己说出来：活字省下的，是每换一本书就重新刻板的工。“3 种”这个数字来自假设，换一套假设就会变，先费工、后省工的样子不变。',
      ui: (ui, W) => { ui.p('每种印 100 本。一根竹筹 10 工，工数是假设的。', 'sub'); ui.slider({ label: '一共印几种书', min: 1, max: 6, step: 1, get: (w) => w.c5, fmt: (v) => v + ' 种', on: (v, w) => { w.c5 = v; K.to(w.n5, { v }, 0.5); } }); ui.tasks([{ text: '找一找：至少印几种书，活字才省工？停在那儿', after: `照这笔账，印到 ${Press.breakTitles()} 种，活字刚好省工`, hold: 0.9, test: (w) => w.c5 === Press.breakTitles() && w.n5.v === w.c5 }, { text: '再推到 6 种', after: '照这笔账，书换得越多，活字省得越多', test: (w) => w.c5 === 6 && w.n5.v === 6 }]); ui.live((w) => (w.c5 === 6 ? '换一种书：雕版重新刻，活字<b>拆开重排</b>。' : '')); },
      enter: (W) => { K.stop(W.n5); W.c5 = 1; W.n5.v = 1; enter(W, 'p5', 'rows7', BAND); } },
    { h: '沈括写的，对得上吗？', p: '这两句说的是泥活字。拿手抄比比看：假设抄一本 3 工，一根竹筹 1 工。', min: 3, say: '沈括和毕昇都是北宋人。先请学生齐读，再说意思：只印两三本，不算简便；印几十、几百、几千本，就快极了。接着追问：他是拿活字和谁比？书里没有写。我们拿手抄来试，印数一多，活字果然快得多。可是前面试过，和雕版比，加印并不能拉开差距。所以不能拿这句话证明“活字比雕版快”。读史料，要看清它说了什么，也要看清它没说什么。这里活字算是已经备好的，一根竹筹改成 1 工。',
      ui: (ui, W) => { ui.slider({ label: '印几本', min: 1, max: 20, step: 1, get: (w) => w.c6, fmt: (v) => v + ' 本', on: (v, w) => { w.c6 = v; K.to(w.n6, { v }, 0.35); } }); ui.tasks([{ text: '停在 3 本，对第一句', after: '照这笔账，3 本时抄书省工', hold: 0.7, test: (w) => w.c6 === 3 && w.n6.v === 3 }, { text: '推到 20 本，对第二句', after: '照这笔账，20 本时活字省一大半', test: (w) => w.c6 === 20 && w.n6.v === 20 }]); ui.live((w) => { const at = w.n6.v === w.c6 && (w.c6 === 3 ? 'a' : w.c6 === 20 ? 'b' : ''); if (!at || w.at6 !== at) { w.at6 = at; w.t6 = clk; } else if (clk - w.t6 > 0.7) w.did6[at] = true; return w.did6.a && w.did6.b ? '和手抄比，说得通。<b>和雕版比呢？他没写。</b>' : ''; }); },
      enter: (W) => { K.stop(W.n6); W.c6 = 1; W.n6.v = 1; W.did6 = {}; W.at6 = ''; enter(W, 'p6', 'p6', { x0: -0.15, x1: 10.15, y0: -0.3, y1: 9.75 }); } },
    { h: '十年后，又有人来买', p: '同样 4 种书，每种再印 100 本。', min: 2.5, say: '先问：雕版作坊要做什么？板子还在架上，搬出来刷就行。活字作坊呢？字早拆回字盘了，得从头再排。让学生一次一次加，找到雕版反过来省工的那一次。板子也有难处：占地方，会裂，会生虫，用久了要修补。但一部经书几十年、几百年都有人要，存着板子随时能印，这个好处很大。',
      ui: (ui, W) => { ui.p('看从第一次印开始，一共费了多少工。一根竹筹 10 工，工数是假设的。', 'sub'); ui.slider({ label: '后来又印几次', min: 0, max: 5, step: 1, get: (w) => w.c7, fmt: (v) => v + ' 次', on: (v, w) => { w.c7 = v; K.to(w.n7, { v }, 0.5); } }); ui.tasks([{ text: '又印几次，雕版反过来省工？', after: `照这笔账，又印 ${Press.breakAgain(4)} 次，雕版省工`, hold: 0.9, test: (w) => w.c7 === Press.breakAgain(4) && w.n7.v === w.c7 }]); ui.live((w) => (w.c7 > 0 ? '<b>板子还在</b>，拿来就刷；<b>活字拆了</b>，要重排。' : '')); },
      enter: (W) => { K.stop(W.n7); W.c7 = 0; W.n7.v = 0; enter(W, 'p7', 'rows7', BAND); } },
    { h: '这三张单子，交给谁？', p: '拖到雕版或活字上面。放下以后，看历史上是怎么印的。', min: 2.5, say: '请学生先说理由再拖。三件都有记载：清代家谱多用木活字，一家一个样，只印几套到十几套；宋代国子监的书板存着，读书人交上纸墨钱就能得到书；清代武英殿要印一百多种书，金简算过账，刻一部《史记》的钱，差不多够做一套木活字。和史实不同也别判错，问问他是怎么算的。为什么雕版一直用得最多，学者还在争论：汉字多，备一套活字本钱大，排字的人要识字，都有人提出过。',
      ui: (ui, W) => { ui.tasks([{ text: '给三张单子各选一间作坊', after: '种类多、印一回，找活字；同一本年年印，找雕版', test: (w) => w.slips.every((s) => s.side >= 0) }]); ui.live((w) => { const s = w.slips[w.last]; return s && s.side >= 0 ? `${s.side === FIT[s.i] ? '' : '历史上走的是另一条路。'}${FACT[s.i]}` : ''; }); },
      enter: (W) => { W.last = -1; W.slips.forEach((s) => { K.stop(s); Object.assign(s, slot0(s.i), { side: -1, z: 0 }); }); enter(W, 'p8', 'p8', { x0: -0.1, x1: 10.0, y0: -0.2, y1: 10.2 }); } },
    { h: '合上账本，想一想', min: 2.5, say: '画面里没有东西可以拖了，先在脑子里想。第 1 题换成每天都变的小报，第 2 题换成年年要用的书，第 3 题回到史料本身。第 3 题最重要：沈括说了什么，没说什么。',
      ui: (ui) => ui.quizzes([
        { q: '有人要办一份小报，天天换内容，当天印完就不再印。用哪种办法省工？', options: [{ t: '雕版，板子能存着', why: '存着的板子，要再印同样的内容才用得上。小报第二天内容就变了。再想想。' }, { t: '活字，每天拆开重排', ok: true, why: '内容天天换，又不重印，正好用上活字的长处。清代的一些报纸就用过活字。' }, { t: '一样，都是印一张纸', why: '刷纸的工一样，刷之前的工呢？一个要天天刻新板。再想想。' }] },
        { q: '一本《三字经》，村村的孩子都要读，隔几年就要再印。书坊老板更愿意怎么做？', options: [{ t: '排一次活字，印完拆掉', why: '过几年再印，又得从头排一遍。再想想。' }, { t: '刻一套板，留在店里', ok: true, why: '内容不变，一印再印，刻一次能用很多年。' }, { t: '做一套新活字，专印它', why: '活字的长处是换着书用。只印一本，这个长处就用不上。再想想。' }] },
        { q: '有同学说：“沈括写过，活字比雕版快。”这话站得住吗？', options: [{ t: '站得住，原文写了“极为神速”', why: '“极为神速”说的是印得多的时候。他写明是和雕版比了吗？再想想。' }, { t: '站不住，沈括的话不可信', why: '他和毕昇差不多同时，记得很细，是重要的史料。毛病出在同学多说了一句。再想想。' }, { t: '要改一改，原文没写和谁比', ok: true, why: '原文只说印得多就很快，没写和谁比。有多少证据，说多少话。' }] }]),
      enter: (W) => enter(W, 'p9', 'p9', { x0: 0, x1: 9.3, y0: -0.4, y1: 7.9 }) },
    { h: '讲给一个人听', p: '活字这么聪明，为什么大家还是长期爱用雕版？', min: 1.5, say: '两人一组，一个讲，一个只问“为什么”。能说出三点就算讲明白：活字省的是换书时重新刻板的工；同一本书一印再印，板子存着更省事；一项发明用不用，要看当时的人在印什么。最后回看第 3 页的猜测。', free: true,
      ui: (ui) => { const m = K.mem('who'); ui.p('说清两件事：<b>换书印</b>时怎样，<b>再印一次</b>时怎样。'); ui.p((m == null ? '' : `你猜的是：${G[m]}。<br>`) + '回家用橡皮刻一个能印正的“上”字，用刀时请大人在旁边。', 'sub'); },
      enter: (W) => enter(W, 'p10', 'p1', { x0: -3.35, x1: 2.6, y0: -1.1, y1: 4.75 }) },
  ];
  K.lesson({ setup, gl: startGL, draw, scenes });
})();
