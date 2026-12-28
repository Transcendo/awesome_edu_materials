// 跑所有课件的模型测试：node tools/test.mjs
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { lessons, root } from './build.mjs';
const files = lessons().map((d) => `lessons/${d}/test.mjs`).filter((f) => existsSync(path.join(root, f)));
process.exit(spawnSync(process.execPath, ['--test', ...files], { cwd: root, stdio: 'inherit' }).status);
