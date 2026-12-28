/* 天体部件：K.planet(G) 返回 { stars, light, sun, moon, earth }，都画在 WebGL 上。
   月面不是照片：月海和环形山按真实的经纬度和直径（IAU 地名表）逐个算出来，再撒上随机小坑。 */
K.planet = (G) => {
  if (!G) return K.planet2d();
  const D = Math.PI / 180, dir = (lat, lon) => [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)], RM = 1737.4;
  // 月海：纬度、经度（东正西负）、直径 km、深浅。风暴洋和冷海形状不圆，用几块拼
  const MARIA = [[32.8, -15.6, 1145, 1], [28, 17.5, 674, 1], [8.5, 31.4, 800, 1], [17, 59.1, 470, 1.05], [-4, 50, 480, .85], [-13, 52, 420, .8], [-15.2, 35.5, 339, .95], [-21.3, -16.6, 620, .85], [-24.4, -38.6, 420, 1], [-10, -23, 376, .9], [5, -30, 460, .85], [13.2, 4, 242, .8], [2, 0, 250, .6], [44.1, -31.5, 249, 1],
    [22, -56, 780, .95], [6, -52, 700, .95], [40, -55, 640, .85], [-8, -45, 420, .85], [54, -56, 260, .75], [57, -28, 330, .75], [58, -8, 330, .75], [57, 10, 330, .75], [55, 27, 300, .7], [51, 42, 180, .5], [10.9, -8.8, 260, .85], [56.8, 81.5, 231, .8], [13.3, 86.1, 300, .7], [-1.3, 87.5, 330, .75], [-19.4, -92.8, 294, .8], [-5.2, -68.6, 172, 1.1], [51.6, -9.4, 101, 1.1], [53.9, 57, 123, .8],
    [27, -37, 420, .8], [0, -28, 330, .75], [18.5, 25, 260, .8], [0, 41, 330, .8], [-6, 36, 210, .7], [31, -72, 420, .75], [-16, -27, 330, .75], [3, 24, 330, .75]];
  // 环形山：纬度、经度、直径 km、新鲜程度（越新越亮、越清晰）
  const CRATERS = [[-43.3, -11.2, 85, 1], [9.6, -20.1, 96, .9], [8.1, -38, 31, 1], [23.7, -47.4, 40, 1], [-8.9, 61.1, 132, .6], [16.1, 46.8, 28, 1], [-58.4, -14.4, 231, .15], [-9.3, -1.9, 154, .1], [-11.4, 26.4, 110, .6], [-25.1, 60.4, 177, .4], [-32.5, 54.2, 75, .8], [-24.5, -63.7, 40, 1], [14.5, -11.3, 59, .6], [29.7, -4, 81, .3], [-13.4, -2.8, 108, .3], [-18.2, -1.9, 97, .5], [-17.6, -40.1, 110, .3], [-44.4, -55.3, 212, .15], [-50, -6.3, 163, .15], [-49.6, -21.8, 157, .2],
    [31.8, 29.9, 95, .3], [46.7, 44.4, 87, .4], [46.7, 39.1, 69, .4], [50.2, 17.4, 87, .5], [44.3, 17, 67, .5], [14.5, 9.1, 38, .8], [16.3, 16, 27, .9], [2.8, 17.3, 18, 1], [-13.2, 24, 100, .3], [-18, 23.6, 100, .2], [-41.1, 14, 126, .2], [-33, .7, 129, .15], [-21.5, 33.2, 124, .1], [-70.6, -5.8, 114, .5], [-51.8, -39, 180, .2], [-29.9, 13.5, 65, .4]];
  const RAYS = [[-43.3, -11.2, 1, 1.9], [9.6, -20.1, .75, .5], [8.1, -38, .6, .36], [23.7, -47.4, .7, .26], [16.1, 46.8, .6, .3], [-24.5, -63.7, .7, .34], [-32.5, 54.2, .55, .34], [-8.9, 61.1, .4, .3]];
  const flat = (a, f) => a.reduce((s, r) => s.concat(f(r)), []);
  const HEIGHT = `
uniform vec4 uMa[40];uniform float uMd[40];uniform vec4 uCr[36];uniform float uCf[36];uniform vec4 uRa[8];uniform float uRs[8];
vec3 sph(vec2 q){float lo=(q.x-.5)*6.2831853,la=(q.y-.5)*3.1415927;return vec3(cos(la)*cos(lo),cos(la)*sin(lo),sin(la));}
float bowl(float d,float fresh){float h=d<1.?mix(-.55,-1.,fresh)*(1.-smoothstep(.55,1.,d)):0.;h+=.42*mix(.6,1.,fresh)*exp(-pow((d-1.)/(d<1.?.13:.3),2.));return h;}
// 每个格子里最多一个小坑
vec2 pits(vec3 p,float s,float keep){vec3 q=p*s,c=floor(q);float h=0.,b=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=c+vec3(x,y,z);float r=hash(g+3.7);if(r>keep)continue;vec3 o=g+vec3(hash(g+11.1),hash(g+23.3),hash(g+41.7));vec3 n=normalize(o);if(abs(length(o)-s)>.6)continue;float R=mix(.16,.46,pow(hash(g+7.9),2.6)),d=length(p-n)*s/R,f=hash(g+57.);if(d<2.2){h+=bowl(d,f)*R;b+=step(.93,f)*(1.-smoothstep(.2,2.2,d));}}return vec2(h,b);}
void main(){vec3 p=sph(uv);vec3 w=p+.085*(vec3(fbm(p*5.),fbm(p*5.+31.),fbm(p*5.+77.))-.5)+.030*(vec3(fbm(p*19.),fbm(p*19.+31.),fbm(p*19.+77.))-.5);
float sum=0.,tone=0.;for(int i=0;i<40;i++){float d=length(w-uMa[i].xyz)/uMa[i].w;float k=exp(-2.4*(d*d-1.));sum+=min(k,3.)*uMd[i];tone+=min(k,1.)*(uMd[i]-.8);}
sum+=(fbm(p*13.+50.)-.5)*.75;float sea=smoothstep(.55,1.60,sum);float land=1.-sea;
float h=.006*(fbm(p*6.)-.5)*land,b=0.;vec2 a;
a=pits(p,9.,.8);h+=a.x/9.*.11*mix(.12,1.,land);a=pits(p+0.,19.,.85);h+=a.x/19.*.13*mix(.25,1.,land);b+=a.y*.10;a=pits(p,41.,.8);h+=a.x/41.*.15*mix(.35,1.,land);b+=a.y*.13;a=pits(p,87.,.7);h+=a.x/87.*.16*mix(.5,1.,land);b+=a.y*.12;
float fr=0.;for(int i=0;i<36;i++){float R=uCr[i].w,d=length(p-uCr[i].xyz)/R;if(d<2.6){h=mix(h,h*.25,1.-smoothstep(.8,1.05,d));h+=bowl(d,uCf[i])*R*.10+(uCf[i]>.25?.05*R*exp(-pow(d/.16,2.)):0.);fr=max(fr,(uCf[i]-.35)*(1.-smoothstep(.7,2.2,d)));}}
float ray=0.;for(int i=0;i<8;i++){vec3 c=uRa[i].xyz;float L=uRa[i].w,d=length(p-c);if(d<L){vec3 u=normalize(cross(c,vec3(.01,.02,1.))),v=cross(c,u);float an=atan(dot(p,v),dot(p,u));float s=noise(vec2(an*7.+float(i)*9.,2.))*.55+noise(vec2(an*21.+float(i)*5.,7.+d*3.))*.65;s=smoothstep(.66,1.12,s+.10*(1.-d/L));ray=max(ray,uRs[i]*(s*(1.-smoothstep(.15*L,L,d))*(.1+1.1*fbm(p*17.+4.))+.6*exp(-pow(d/(.09+.05*L),2.))));}}
float al=mix(.665+.20*(fbm(p*4.)-.5)+.13*(fbm(p*27.)-.5),.35+.22*(fbm(p*3.7+9.)-.5)+.10*(fbm(p*21.)-.5)-.07*clamp(tone,0.,1.),sea*.94);
al+=ray*mix(.13,.20,sea)+b*.8+fr*.10;float H=clamp(h*8.+.5,0.,1.)*255.;gl_FragColor=vec4(clamp(al,0.,1.),floor(H)/255.,fract(H),1.);}`;
  const NORMAL = `uniform sampler2D uH;float H(vec2 q){vec4 t=texture2D(uH,vec2(fract(q.x),clamp(q.y,.001,.999)));return((t.g*255.+t.b)/255.-.5)/8.;}
void main(){vec2 e=1./uRes;float la=(uv.y-.5)*3.1415927,c=max(cos(la),.06);float dx=(H(uv+vec2(e.x,0))-H(uv-vec2(e.x,0)))/(2.*e.x*6.2831853*c),dy=(H(uv+vec2(0,e.y))-H(uv-vec2(0,e.y)))/(2.*e.y*3.1415927);gl_FragColor=vec4(texture2D(uH,uv).r,clamp(vec2(dx,dy)*.9+.5,0.,1.),1.);}`;
  const big = G.gl.getParameter(G.gl.MAX_TEXTURE_SIZE) >= 4096 && (window.devicePixelRatio > 1 || Math.max(G.w, G.h) > 1500), tw = big ? 2048 : 1024, th = tw / 2;
  let hmap = null, mmap = null; const moonMap = () => { if (mmap) return mmap; hmap = G.bake(HEIGHT, tw, th, { uMa: flat(MARIA, (m) => [...dir(m[0], m[1]), m[2] / 2 / RM]), uMd: MARIA.map((m) => m[3]), uCr: flat(CRATERS, (c) => [...dir(c[0], c[1]), c[2] / 2 / RM]), uCf: CRATERS.map((c) => c[3]), uRa: flat(RAYS, (r) => [...dir(r[0], r[1]), r[3]]), uRs: RAYS.map((r) => r[2]) }, true); mmap = G.bake(NORMAL, tw, th, { uH: hmap }); G.gl.deleteTexture(hmap); return mmap; };

  // 球面公用：视线坐标 v（z 朝向观众），uM 把它转到星球自己的坐标（z 是北极，x 是 0° 经线）
  const BALL = `uniform mat3 uM;uniform vec3 uL;uniform float uA;vec3 V;float cover(){vec2 q=(uv*2.-1.)*PAD;float r=length(q);V=vec3(q,sqrt(max(0.,1.-r*r)));float px=2.*PAD/uRes.x;return 1.-smoothstep(1.-px*1.2,1.+px*.3,r);}\n`;
  const MOON = G.prog('#define PAD 1.02\n' + BALL + `uniform sampler2D uMap;uniform vec4 uE;uniform vec2 uEk;uniform float uAmb,uOcc,uGain;
void main(){float a=cover();if(a<=0.)discard;vec3 b=uM*V;float lo=atan(b.y,b.x),la=asin(clamp(b.z,-1.,1.));vec2 q=vec2(lo/6.2831853+.5,la/3.1415927+.5);
vec4 t=texture2D(uMap,q,-.6);if(abs(b.y)<.012&&b.x<0.)t=texture2D(uMap,q,-8.);vec2 g=(t.gb-.5)/.9;vec3 e=normalize(vec3(-b.y,b.x,0.)+1e-5),n0=cross(b,e);vec3 n=normalize(b-(e*g.x+n0*g.y)*1.35);
vec3 L=uM*uL;float m0=dot(n,L),g0=dot(b,L),m=max(V.z,.05);float lit=smoothstep(-.02,.05,g0)*max(m0,0.);float I=lit>0.?1.62*lit/(lit+m*.75+.12):0.;I=mix(I,lit*1.25,.25);
float al=pow(t.r,1.45);vec3 col=mix(vec3(.93,.93,.96),vec3(1.,.955,.86),smoothstep(.2,.6,t.r))*al*I*uGain;col+=al*vec3(.34,.44,.62)*uAmb;
if(uE.w>0.){vec2 k=(uv*2.-1.)*PAD-uE.xy;k.x*=1.-uEk.x;float d=length(k)/uE.z;float s=(1.-smoothstep(.95,1.06,d))*uE.w;col*=1.-.45*uE.w*(1.-smoothstep(1.,1.5,d));vec3 red=al*I*mix(vec3(1.,.34,.15),vec3(.60,.18,.11),clamp(1.4-d*1.2,0.,1.));col=mix(col,mix(al*I*vec3(.10,.055,.05),red,uEk.y),s);}
gl_FragColor=vec4(col,uOcc)*a*uA;}`);
  let land; const landMap = () => { if (land) return land; const s = atob(K.land), d = new Uint8Array(256 * 128 * 4); for (let i = 0; i < 256 * 128; i++) { d[i * 4] = s.charCodeAt(i >> 3) & (128 >> (i & 7)) ? 255 : 0; d[i * 4 + 3] = 255; } const t0 = G.tex(d, 256, 128, false);
    land = G.bake(`uniform sampler2D uT;void main(){float lo=(uv.x-.5)*6.2831853,la=(uv.y-.5)*3.1415927;vec3 p=vec3(cos(la)*cos(lo),cos(la)*sin(lo),sin(la));vec2 j=vec2(fbm(p*22.)-.5,fbm(p*22.+40.)-.5)*.013;float m=0.;for(int i=-1;i<=1;i++)for(int k=-1;k<=1;k++)m+=texture2D(uT,uv+j+vec2(i,k)*vec2(.0014,.0028)).r;m=smoothstep(.38,.62,m/9.);
float al=abs(la)*57.2958,dry=smoothstep(8.,17.,al)*(1.-smoothstep(30.,42.,al))*smoothstep(.40,.56,fbm(p*3.1+5.)+.06);vec3 g=mix(vec3(.17,.33,.14),vec3(.27,.36,.18),fbm(p*9.));g=mix(g,vec3(.72,.58,.36),dry);g=mix(g,vec3(.40,.42,.32),smoothstep(50.,66.,al));g*=.8+.45*fbm(p*28.);
vec3 o=mix(vec3(.02,.13,.30),vec3(.03,.22,.42),fbm(p*4.));vec3 c=mix(o,g,m);float ice=smoothstep(64.,74.,al+9.*(fbm(p*8.)-.5)+(la<0.?6.:0.)*m);ice*=max(m,smoothstep(70.,82.,al+16.*(fbm(p*7.+20.)-.5)));c=mix(c,vec3(.84,.89,.94)*(.90+.2*fbm(p*20.)),ice*.94);gl_FragColor=vec4(c,1.);}`, tw, th, { uT: t0 }); return land; };
  const EARTH = G.prog('#define PAD 1.14\n' + BALL + `uniform sampler2D uMap;uniform float uCl;void main(){float a=cover();vec2 q=(uv*2.-1.)*PAD;float r=length(q);vec3 n=normalize(vec3(q,sqrt(max(0.,1.-min(r*r,1.)))));float day=smoothstep(-.12,.35,dot(n,uL));vec4 o=vec4(0);
float px=2.*PAD/uRes.x;float air=exp(-max(r-1.,0.)*26.)*smoothstep(1.-2.5*px,1.-.5*px,r)*smoothstep(-.25,.5,dot(n,uL));o=vec4(vec3(.36,.62,1.)*air*.75,air*.35);
if(a>0.){vec3 b=uM*V;vec2 t=vec2(atan(b.y,b.x)/6.2831853+.5,asin(clamp(b.z,-1.,1.))/3.1415927+.5);vec3 c=texture2D(uMap,t,abs(b.y)<.012&&b.x<0.?-8.:-.5).rgb;c=mix(c,vec3(.84,.89,.94),smoothstep(.9975,.9992,abs(b.z)));
vec3 w=b*2.6+vec3(uTime*.006,0,0);w+=.9*vec3(fbm(b*2.2+3.),fbm(b*2.2+13.),fbm(b*2.2+23.));float cl=smoothstep(.50,.72,fbm(w*1.7))*uCl;c=mix(c,vec3(.95,.97,1.),cl*.88);
float l=max(dot(V,uL),0.);vec3 s=c*(.035+1.25*pow(l,.8))*mix(vec3(1.,.72,.5),vec3(1.),smoothstep(0.,.35,l));float wet=step(c.r,.12)*(1.-cl);vec3 hv=normalize(uL+vec3(0,0,1));s+=wet*pow(max(dot(V,hv),0.),70.)*.45*step(0.,dot(V,uL));s=mix(s,vec3(.38,.62,1.)*(.05+.9*day),pow(1.-V.z,3.2)*.72);
s=mix(s,vec3(.012,.02,.05)*(1.+c),1.-day);o=mix(o,vec4(s,1.),a);}gl_FragColor=o*uA;}`);
  const STARS = G.prog(`uniform vec2 uO;uniform vec4 uQ;uniform float uDust,uA;void main(){vec2 qp=vec2(uv.x,1.-uv.y)*uRes;float calmed=uQ.z>0.?(1.-smoothstep(uQ.z*.82,uQ.z*1.08,qp.x)):0.;vec2 p=vec2(uv.x*uRes.x,uv.y*uRes.y)/900.+uO;vec3 c=vec3(.016,.020,.042);float band=exp(-pow((p.y-p.x*.55-.12+.10*(fbm(p*2.)-.5))/.24,2.))*uDust;c+=band*(vec3(.075,.085,.135)*fbm(p*4.+3.)+vec3(.05,.035,.05)*smoothstep(.5,.8,fbm(p*7.)));c*=1.-.55*band*smoothstep(.45,.75,fbm(p*5.+30.));
for(int i=0;i<3;i++){float s=i==0?70.:i==1?34.:15.;vec2 q=p*s+float(i)*19.,g=floor(q),f=fract(q)-.5;float h=hash(g);if(h>(i==2?.93:.80)-band*.25){vec2 o=(vec2(hash(g+5.),hash(g+9.))-.5)*.7;float d=length(f-o)*900./s;float R=(i==2?1.5:i==1?1.05:.75)*mix(.7,1.2,hash(g+2.));float tw=.78+.22*sin(uTime*(1.+2.*hash(g+4.))+h*90.);float v=(1.-smoothstep(R*.4,R*1.25,d))*tw*(i==2?1.:i==1?.75:.5)*(1.-.88*calmed);c+=v*mix(vec3(.72,.82,1.),vec3(1.,.90,.76),hash(g+6.));}}gl_FragColor=vec4(c,1.)*uA;}`);
  const SUN = G.prog(`uniform vec2 uC;uniform float uR,uA;void main(){vec2 p=(vec2(uv.x,1.-uv.y)*uRes-uC)/uR;float r=length(p);float px=1.5/uR,m=1.-smoothstep(1.-px,1.+px,r);float mu=sqrt(max(0.,1.-r*r));vec3 b=vec3(p,mu);float gr=fbm(b*16.+vec3(0,0,uTime*.12)),g2=fbm(b*5.-vec3(0,uTime*.05,0));vec3 s=mix(vec3(1.,.55,.16),vec3(1.,.93,.72),pow(mu,.55))*(.90+.22*(gr-.5)+.16*(g2-.5));float halo=exp(-(r-1.)*7.)*step(1.,r)*.38;vec3 h=vec3(1.,.72,.38)*halo;gl_FragColor=(vec4(s,1.)*m+vec4(h,halo*.4)*(1.-m))*uA;}`);
  const LIGHT = G.prog(`uniform vec3 uB;uniform float uT,uSoft,uA,uLen;void main(){vec2 p=vec2(uv.x,1.-uv.y)*uRes;float x=uB.x-p.x,hw=max(uB.z-uT*x,0.),s=uB.z*.05+max(x,0.)*uSoft;float shade=(1.-smoothstep(hw-1.,hw+s,abs(p.y-uB.y)))*step(0.,x)*step(.01,hw)*(1.-smoothstep(.62,1.,x/uLen));
float w=mix(.12,1.,smoothstep(0.,uRes.x*.9,p.x));vec3 c=vec3(1.,.74,.42)*.155*w*(.82+.36*fbm(p/220.+vec2(uTime*.03,0.)));gl_FragColor=vec4(c*(1.-shade),shade*.82)*uA;}`);
  const box = (x, y, r, pad) => ({ x: x - r * pad, y: y - r * pad, w: 2 * r * pad, h: 2 * r * pad });
  return {
    stars: (o = {}) => G.draw(STARS, o.rect || {}, { uO: o.shift || [0, 0], uDust: o.dust === undefined ? 1 : o.dust, uQ: K.S.panel ? [0, 0, K.S.panel.w, 0] : [0, 0, 0, 0], uA: o.a === undefined ? 1 : o.a }, o.a !== undefined && o.a < 1),
    // 太阳从右边照满整个空间，只有地球背后那一条照不到。t：影子每远一个像素变细多少；soft：边缘虚化多快；len：影子画多长
    light: (x, y, r, a = 1, { t = 0, soft = 0.03, len = 1e5 } = {}) => G.draw(LIGHT, {}, { uB: [x, y, r], uT: t, uSoft: soft, uLen: len, uA: a }),
    sun: (x, y, r, a = 1) => G.draw(SUN, {}, { uC: [x, y], uR: r, uA: a }),
    // M：看月亮的方向；L：阳光方向（x 右、y 上、z 朝观众）；ecl：[影子圆心 x, y, 半径（都以月亮半径为 1）, 浓度, 1 = 影子是一条横带, 全食程度]
    // sky：隔着大气看，暗面和天空同色（只叠加月光，不遮挡）。画天空时记得别在月亮圆面里画星星
    moon: (x, y, r, M, L, o = {}) => G.draw(MOON, box(x, y, r, 1.02), { uMap: moonMap(), uM: M, uL: L, uA: o.a === undefined ? 1 : o.a, uAmb: o.amb === undefined ? 0.035 : o.amb, uE: (o.ecl || [0, 0, 1, 0]).slice(0, 4), uEk: o.ecl ? [o.ecl[4] || 0, o.ecl[5] || 0] : [0, 0], uOcc: o.sky ? 0 : 1, uGain: o.gain || 1.35 }),
    earth: (x, y, r, M, L, o = {}) => G.draw(EARTH, box(x, y, r, 1.14), { uMap: landMap(), uM: M, uL: L, uA: o.a === undefined ? 1 : o.a, uCl: o.clouds === undefined ? 1 : o.clouds }),
    warm: () => { moonMap(); landMap(); },
    // 常用视角：从地球上看月亮（北在上）；从北极上空往下看，经度 lon 朝向 (dx, dy)（y 向上）
    face: [0, 1, 0, 0, 0, 1, 1, 0, 0], above: (dx, dy, lon = 0) => { const c = Math.cos(lon * D), s = Math.sin(lon * D), X = [c * dx + s * dy, c * dy - s * dx], Y = [-X[1], X[0]]; return [X[0], Y[0], 0, X[1], Y[1], 0, 0, 0, 1]; },
  };
};

/* 没有 WebGL 时的简版：同样的接口，用普通画布画。没有环形山，但亮面形状是对的 */
K.planet2d = () => {
  const c = K.S.ctx, S = K.S, r0 = K.rng(9), dots = [...Array(260)].map(() => [r0(), r0(), r0()]);
  // 球被方向 L 的光照亮，画出亮面：外侧是半圆，内侧是半个椭圆
  const lit = (x, y, r, L, col) => { const a = Math.atan2(-L[1], L[0]), k = L[2]; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); if (Math.hypot(L[0], L[1]) < 0.02) { if (k > 0) c.arc(0, 0, r, 0, 7); } else { c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k < 0); } c.fill(); c.restore(); };
  const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, fade = (a, f) => { c.save(); c.globalAlpha *= a === undefined ? 1 : a; f(); c.restore(); };
  return {
    stars: (o = {}) => fade(o.a, () => { const a = c.globalAlpha; c.fillStyle = '#05070f'; c.fillRect(0, 0, S.w, S.h); c.fillStyle = '#fff'; dots.forEach(([x, y, z]) => { if (S.panel && x * S.w < S.panel.w) return; c.globalAlpha = a * (0.25 + z * 0.6); c.fillRect(x * S.w, y * S.h, 1 + z, 1 + z); }); }),
    light: (x, y, r, a = 1, { t = 0, len = 1e5 } = {}) => fade(a, () => { const g = c.createLinearGradient(S.w, 0, 0, 0), far = Math.min(x, len, t > 0 ? r / t : x), h = r - t * far; g.addColorStop(0, 'rgba(255,190,110,.2)'); g.addColorStop(1, 'rgba(255,190,110,.09)'); c.fillStyle = g; c.beginPath(); c.rect(0, 0, S.w, S.h); c.moveTo(x, y - r); c.lineTo(x - far, y - h); c.lineTo(x - far, y + h); c.lineTo(x, y + r); c.closePath(); c.fill('evenodd'); if (far < len) return; const at = (q) => `rgba(255,190,110,${(0.09 + 0.11 * (x - far) / S.w) * q})`, e = c.createLinearGradient(x - far, 0, x - far * 0.72, 0); e.addColorStop(0, at(1)); e.addColorStop(1, at(0)); c.fillStyle = e; c.beginPath(); c.moveTo(x - far, y - h); c.lineTo(x - far * 0.72, y - r + t * far * 0.72); c.lineTo(x - far * 0.72, y + r - t * far * 0.72); c.lineTo(x - far, y + h); c.fill(); }),
    sun: (x, y, r, a) => fade(a, () => { const g = c.createRadialGradient(x, y, r * 0.98, x, y, r * 1.25); g.addColorStop(0, 'rgba(255,184,97,.4)'); g.addColorStop(1, 'rgba(255,184,97,0)'); c.fillStyle = g; c.fillRect(0, 0, S.w, S.h); disc(x, y, r, '#ffc868'); }),
    moon: (x, y, r, M, L, o = {}) => fade(o.a, () => { const e = o.ecl; if (!o.sky) disc(x, y, r, '#23252e'); lit(x, y, r, L, '#e9e4d4'); if (e && e[3] > 0.05) { c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.globalAlpha *= e[3]; if (e[4]) { c.fillStyle = e[5] > 0.5 ? '#9a4429' : '#1d1410'; c.fillRect(x - r, y - (e[1] + e[2]) * r, 2 * r, 2 * e[2] * r); } else disc(x + e[0] * r, y - e[1] * r, e[2] * r, e[5] > 0.5 ? '#9a4429' : '#1d1410'); } }),
    earth: (x, y, r, M, L, o = {}) => fade(o.a, () => { disc(x, y, r, '#0a1630'); lit(x, y, r, L, '#3f86c4'); }),
    warm: () => {}, face: [], above: () => [],
  };
};
