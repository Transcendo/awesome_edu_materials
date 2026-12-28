// 给 README 录动图：node tools/gif.mjs   需要 ffmpeg
// 录的是《月亮为什么会变脸》第 4 页，拖着月亮绕地球走一圈
import { mkdtempSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch } from './cdp.mjs';
import { root } from './build.mjs';
const dir = mkdtempSync(path.join(tmpdir(), 'aem-gif-')), b = await launch(), p = await b.page({ width: 1120, height: 630 }), N = 96, FPS = 14;
await p.goto('file://' + path.join(root, 'lessons/moon-phases/index.html')); await p.eval('new Promise(r=>{const f=()=>window.K&&K.ready?r():setTimeout(f,30);f()})');
await p.eval(`(()=>{const s=document.createElement('style');s.textContent='#cur{position:fixed;z-index:99;width:34px;height:34px;margin:-4px 0 0 -11px;pointer-events:none}';document.head.append(s);const c=document.createElement('div');c.id='cur';c.innerHTML='<svg viewBox="0 0 34 34"><path d="M12 31c-3-4-8-9-8-12 0-2 3-2 5 1V6c0-4 5-4 5 0v8c0-3 5-3 5 0v1c0-3 5-2 5 0v2c0-2 5-2 5 1v6c0 4-2 5-3 7z" fill="#fff" stroke="#1b1a3d" stroke-width="1.6"/></svg>';document.body.append(c);K.test.on();K.test.go(3);K.test.run(4);return 0})()`);
const ease = (t) => t * t * (3 - 2 * t);
for (let i = 0; i < N; i++) { const E = 50 + 360 * ease(i / (N - 1)); await p.eval(`(()=>{const W=K.W;K.stop(W);W.auto=0;W.E=${E};K.test.run(${1 / FPS});const g=W.geo,c=document.getElementById('cur');c.style.left=g.mx+'px';c.style.top=g.my+'px';return 0})()`); writeFileSync(path.join(dir, String(i).padStart(3, '0') + '.png'), await p.shot('png')); }
await b.close(); mkdirSync(path.join(root, 'docs/images'), { recursive: true }); const out = path.join(root, 'docs/images/play.gif');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, '%03d.png'), '-vf', 'scale=840:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', out]);
console.log(out, (statSync(out).size / 1048576).toFixed(1) + ' MB'); process.exit(0);
