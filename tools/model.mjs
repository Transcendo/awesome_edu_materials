// 在 Node 里载入某节课的 model.js，拿到里面的模型对象。用法：const Moon = load(import.meta.url, 'Moon')
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
export const load = (testUrl, name) => vm.runInNewContext(readFileSync(new URL('./model.js', testUrl), 'utf8') + `;${name}`, { Math, Date, console });
