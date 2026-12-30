// 把每节课按学段放进 .shots/pack，文件用中文课名。由 tools/pack.sh 调用
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // 上线那一步没有装依赖，这里不引用 build.mjs
const out = path.join(root, '.shots/pack'), plan = JSON.parse(readFileSync(path.join(root, 'site/plan.json'), 'utf8')); rmSync(out, { recursive: true, force: true });
let n = 0; const list = [];
[...plan.floors].reverse().forEach((f, i) => { const dir = path.join(out, `${i + 1} ${f.stage}`); mkdirSync(dir, { recursive: true });
  for (const id of f.rooms) { const at = path.join(root, 'lessons', id); if (!existsSync(path.join(at, 'index.html'))) continue; const m = JSON.parse(readFileSync(path.join(at, 'lesson.json'), 'utf8')), name = `${m.subject} ${m.title.replace(/[\\/:*?"<>|]/g, '')}`; n++; list.push(`${m.stage}  ${m.grade}  ${name}`);
    for (const [src, tail] of [['index.html', '课件.html'], ['sheet.pdf', '学习单和教案.pdf'], ['card.pdf', '家长卡.pdf']]) if (existsSync(path.join(at, src))) cpSync(path.join(at, src), path.join(dir, `${name} ${tail}`)); } });
cpSync(path.join(root, 'licenses'), path.join(out, '许可'), { recursive: true });
writeFileSync(path.join(out, '先看这里.txt'), `﻿恍然课堂，共 ${n} 节课\r\n\r\n课件：双击打开，用 Chrome 或 Edge，不用联网。\r\n学习单和教案：第 1 页发给学生，第 2 页老师自己看。\r\n家长卡：给爸爸妈妈的一页纸。\r\n\r\n${list.join('\r\n')}\r\n\r\n可以改，可以商用，请注明“恍然课堂”和网址：\r\nhttps://github.com/Transcendo/awesome_edu_materials\r\n代码用 MIT 许可，内容用 CC BY 4.0，字体用 OFL 1.1。不是官方教材。\r\n`);
