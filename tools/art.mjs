// README 的配图：node tools/art.mjs   主视觉里的窗户跟着 site/plan.json 走，加了新课重跑一次就行
// 学习单那张用的是 .shots/ 里的预览，先跑 node tools/sheet.mjs circle-area mountain-on-paper
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { launch } from './cdp.mjs';
import { root as R } from './build.mjs';
const H=R+'/.shots/',b=await launch();mkdirSync(H,{recursive:true});
const home=readFileSync(R+'/index.html','utf8'),pick=(re)=>home.match(re)[0],roof=pick(/<svg class="roof"[\s\S]*?<\/svg>/),yard=pick(/<svg class="yard"[\s\S]*?<\/svg>/);
const F=JSON.parse(readFileSync(R+'/site/plan.json','utf8')).floors.map((f)=>[f.stage,f.rooms]),N=F.reduce((n,f)=>n+f[1].length,0),HAN='零一二三四五六七八九十'.split(''),han=N<=10?HAN[N]:(N>=20?HAN[Math.floor(N/10)]:'')+'十'+(N%10?HAN[N%10]:'');
const css=`@font-face{font-family:K;src:url(file://${R}/kit/fonts/kai.woff2)}*{margin:0;box-sizing:border-box}body{font-family:K;color:#fbf3e4;overflow:hidden;position:relative}img,svg{display:block}`;
const win=(id)=>`<div class="w"><img src="file://${R}/lessons/${id}/cover.jpg"></div>`;
const hero=(en)=>`<style>${css}body{width:1600px;height:800px;background:linear-gradient(#1b2352 0,#4a4688 13%,#73599a 32%,#a96b89 54%,#d98a72 74%,#f0b27e 86%)}
.st{position:absolute;inset:0;height:420px;background-image:radial-gradient(#fff 0,transparent 1.2px),radial-gradient(#fff 0,transparent .9px),radial-gradient(#fff 0,transparent 1px);background-size:311px 277px,197px 229px,433px 389px;background-position:40px 60px,120px 20px,210px 150px;opacity:.55;-webkit-mask-image:linear-gradient(#000,transparent)}
.t{position:absolute;left:92px;top:${en?92:128}px;width:640px}.t h1{font-weight:400;font-size:${en?104:142}px;line-height:1.08;letter-spacing:${en?0:'.05em'}}.t p{font-size:${en?35:38}px;line-height:1.5;margin-top:26px;white-space:nowrap}.t small{display:block;font-size:27px;color:#fff0e0;margin-top:18px;line-height:1.5}
.b{position:absolute;right:76px;top:16px;width:770px}.b .roof{width:100%;height:auto;margin-bottom:-1px}.f{position:relative;background:linear-gradient(#45436f,#5b4a6c);padding:0 24px 17px}.s{margin:0 -24px 13px;padding:3px 24px 4px;font-size:21px;letter-spacing:.12em;background:linear-gradient(#83799c 0,#6a628a 3px,#5a547c);box-shadow:0 8px 12px -5px rgba(16,14,40,.55)}
.r{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}.w{border:6px solid #9a93ad;border-bottom-width:9px;border-top-color:#726c90;background:linear-gradient(#f0c98f,#ffe2b0);padding-top:12px;box-shadow:0 0 0 3px #2b2a52,0 10px 16px -6px rgba(14,12,38,.7)}.w img{width:100%;height:80px;object-fit:cover;border-top:4px solid #857ea0}
.f.last{padding-bottom:60px}.y{position:absolute;left:0;right:0;bottom:-26px;transform:scaleX(-1)}.y svg{width:1600px;height:220px;overflow:visible}</style>
<div class="st"></div><div class="b">${roof}${F.map(([s,l],i)=>`<div class="f ${i===2?'last':''}"><div class="s">${en?['High school','Middle school','Primary'][i]:s}</div><div class="r">${l.map(win).join('')}</div></div>`).join('')}</div><div class="y">${yard}</div>
<div class="t"><h1>${en?'Huangran<br>Classroom':'恍然课堂'}</h1><p>${en?'Some things you only get<br>once your own hands have done them.':'有些道理，听一百遍，<br>不如亲手弄一次。'}</p><small>${en?`${N} hands-on lessons, free and open source.`:`小学、初中、高中，${han}节互动课<br>免费，开源，断网也能用`}</small></div>`;
const sh=(id,n,x,y,r,z)=>`<img src="file://${R}/.shots/sheet-${id}-${n}.png" style="position:absolute;left:${x}px;top:${y}px;width:500px;transform:rotate(${r}deg);z-index:${z};box-shadow:0 2px 3px rgba(40,20,10,.25),0 22px 40px -10px rgba(40,20,10,.5)">`;
const sheets=`<style>${css}body{width:1600px;height:640px;background:radial-gradient(1200px 700px at 30% 10%,#b98a63,#8d6243 60%,#6d4a34)}</style>${sh('circle-area',1,70,36,-3.2,1)}${sh('mountain-on-paper',1,545,58,1.4,3)}${sh('circle-area',2,1030,30,4,2)}`;
for(const [name,w,h,html] of [['hero',1600,800,hero(0)],['hero-en',1600,800,hero(1)],['sheets',1600,640,sheets]]){writeFileSync(H+name+'.html','<!doctype html><meta charset=utf-8>'+html);const p=await b.page({width:w,height:h,dpr:1.25});await p.goto('file://'+H+name+'.html');await p.eval('document.fonts.ready.then(()=>new Promise(r=>setTimeout(r,400)))');console.log(name,await p.eval('[...document.images].filter(i=>!i.naturalWidth).length'));writeFileSync(R+'/docs/images/'+name+'.jpg',await p.shot('jpeg',86));}
await b.close();process.exit(0);
