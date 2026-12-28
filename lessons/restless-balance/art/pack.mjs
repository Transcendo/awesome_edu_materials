// 把 art/ 里的底片塞进 lesson.css（课件要合成一个文件，不能带外部图片）。换了底片就跑一次：node lessons/restless-balance/art/pack.mjs
// 底片怎么来的：blender -b --factory-startup -P scene.py -- <hero|two|bath|syr|top> <瓶里 NO2 的深浅 0 到 1> <宽> <高> <采样数> <输出.png> [ice] [gas|rub|rod] [crop]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url)), css = path.join(dir, '..', 'lesson.css'), mark = '/* ==== 底片：由 art/pack.mjs 生成，不要手改 ==== */';
const files = readdirSync(dir).filter((f) => f.endsWith('.webp')), body = files.map((f) => `--art-${f.replace('.webp', '')}:"data:image/webp;base64,${readFileSync(path.join(dir, f)).toString('base64')}";`).join('\n');
writeFileSync(css, readFileSync(css, 'utf8').split(mark)[0] + `${mark}\n:root{\n${body}\n}\n`);
console.log(files.length + ' 张底片，' + (body.length / 1024).toFixed(0) + ' KB');
