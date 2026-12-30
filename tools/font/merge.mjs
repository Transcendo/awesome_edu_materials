// 一次性脚本：把 npm 包 lxgw-wenkai-gb-web 的分片合并成课件用的常用字子集。
// 平时不用跑，产物 kit/fonts/kai.woff2 已在仓库里。只有换字体版本或加字时才需要：
//   npm i --no-save --ignore-scripts lxgw-wenkai-gb-web@1.530.0 && node tools/font/merge.mjs
// 原字体许可是 OFL 1.1，且保留「LXGW」「霞鹜」等名称，所以合并后的字体改名为 KeKai（课楷）。
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), fontverter = require('fontverter');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = path.resolve(process.argv[2] || path.join(root, 'node_modules/lxgw-wenkai-gb-web/lxgwwenkaigb-medium'));

// 要收的字：GB2312 全部汉字 + 课件会用到的符号，再加几个人名用字
const want = new Set(), gbk = new TextDecoder('gbk');
for (let a = 0xb0; a <= 0xf7; a++) for (let b = 0xa1; b <= 0xfe; b++) { const c = gbk.decode(Uint8Array.of(a, b)); if (c.length === 1 && c !== '\ufffd') want.add(c.codePointAt(0)); }
for (let c = 0x20; c < 0x7f; c++) want.add(c);
for (const c of ' ·×÷±−≈≠≤≥∞√∑∫∂∆∠⊥∥△▲▽▼◀▶○●◎□■◇◆★☆✓✗→←↑↓↔⇌⇒⇄°′″%‰℃Ω¹²³⁴⁵⁶⁷⁸⁹⁰⁺⁻ⁿ₀₁₂₃₄₅₆₇₈₉₊₋½⅓⅔¼¾αβγδεζηθλμνπρστφχψωΔΘΛΣΦΨΩāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹḿɡɑ①②③④⑤⑥⑦⑧⑨⑩，。、；：？！…—–‘’“”（）《》〈〉「」『』【】〔〕～￥〇々昇' +
  // 高中语文课文里 GB2312 没有的字：鸿门宴、离骚、庖丁解牛、逍遥游、蜀道难、石钟山记、赤壁赋、渔父等
  '玦瞋蚡鲰鞿纕茝诼偭溘侘傺圜芰騞砉軱磔踦綮郤蜩鴳湌飡巉豗砯猱訇剡囷崤镞僇窾罅噌吰镗鞳歠餔醨哳匏髀跽慄濩渌陂缦搢揾歘樯隳瓮牖') want.add(c.codePointAt(0));

const parse = (buf) => { const n = buf.readUInt16BE(4), t = {}; for (let i = 0; i < n; i++) { const o = 12 + i * 16; t[buf.toString('latin1', o, o + 4)] = buf.subarray(buf.readUInt32BE(o + 8), buf.readUInt32BE(o + 8) + buf.readUInt32BE(o + 12)); } return t; };
const cmapOf = (c) => { const n = c.readUInt16BE(2), m = new Map(); for (let i = 0; i < n; i++) { const o = c.readUInt32BE(4 + i * 8 + 4), f = c.readUInt16BE(o); if (f === 12) { const g = c.readUInt32BE(o + 12); for (let k = 0; k < g; k++) { const p = o + 16 + k * 12, s = c.readUInt32BE(p), e = c.readUInt32BE(p + 4), id = c.readUInt32BE(p + 8); for (let u = s; u <= e; u++) m.set(u, id + u - s); } } else if (f === 4) { const sc = c.readUInt16BE(o + 6) / 2; for (let k = 0; k < sc; k++) { const e = c.readUInt16BE(o + 14 + k * 2), s = c.readUInt16BE(o + 16 + sc * 2 + k * 2), d = c.readUInt16BE(o + 16 + sc * 4 + k * 2), rp = o + 16 + sc * 6 + k * 2, r = c.readUInt16BE(rp); for (let u = s; u <= e && u < 0xffff; u++) { let g = r ? c.readUInt16BE(rp + r + (u - s) * 2) : u; if (g || !r) g = (g + d) & 0xffff; if (g) m.set(u, g); } } } } return m; };

const glyphs = [], cps = []; let base;
const add = (T, gid) => { const long = T.head.readInt16BE(50), at = (i) => (long ? T.loca.readUInt32BE(i * 4) : T.loca.readUInt16BE(i * 2) * 2), g = T.glyf.subarray(at(gid), at(gid + 1)); const nh = T.hhea.readUInt16BE(34), hi = Math.min(gid, nh - 1), adv = T.hmtx.readUInt16BE(hi * 4), lsb = gid < nh ? T.hmtx.readInt16BE(gid * 4 + 2) : T.hmtx.readInt16BE(nh * 4 + (gid - nh) * 2);
  if (g.length && g.readInt16BE(0) < 0) { let p = 10, fl; const out = Buffer.from(g); do { fl = g.readUInt16BE(p); const child = add(T, g.readUInt16BE(p + 2)); out.writeUInt16BE(child, p + 2); p += 4 + (fl & 1 ? 4 : 2) + (fl & 8 ? 2 : fl & 64 ? 4 : fl & 128 ? 8 : 0); } while (fl & 32); glyphs.push({ g: out, adv, lsb }); } else glyphs.push({ g, adv, lsb }); return glyphs.length - 1; };
for (const f of readdirSync(src).filter((f) => f.endsWith('.woff2')).sort((a, b) => parseInt(a) - parseInt(b))) { const T = parse(Buffer.from(await fontverter.convert(readFileSync(path.join(src, f)), 'truetype'))); if (!base) { base = T; add(T, 0); } for (const [u, g] of cmapOf(T.cmap)) if (want.has(u)) { want.delete(u); cps.push([u, add(T, g)]); } }
cps.sort((a, b) => a[0] - b[0]);

// 重新拼一个 TrueType 文件
const u16 = (...v) => { const b = Buffer.alloc(v.length * 2); v.forEach((x, i) => b.writeUInt16BE(x & 0xffff, i * 2)); return b; }, u32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4)); return b; };
const parts = [], loca = [0]; let off = 0, bb = [1e4, 1e4, -1e4, -1e4]; for (const { g } of glyphs) { const p = Buffer.concat([g, Buffer.alloc((4 - (g.length % 4)) % 4)]); parts.push(p); off += p.length; loca.push(off); if (g.length) bb = [Math.min(bb[0], g.readInt16BE(2)), Math.min(bb[1], g.readInt16BE(4)), Math.max(bb[2], g.readInt16BE(6)), Math.max(bb[3], g.readInt16BE(8))]; }
const seg = []; for (const [u, g] of cps) { const l = seg[seg.length - 1]; if (l && u === l[1] + 1 && g === l[2] + u - l[0]) l[1] = u; else seg.push([u, u, g]); }
const f12 = Buffer.concat([u16(12, 0), u32(16 + seg.length * 12, 0, seg.length), ...seg.map((s) => u32(...s))]); const bmp = seg.filter((s) => s[1] < 0xffff).concat([[0xffff, 0xffff, 0]]), n4 = bmp.length, sr = 2 * 2 ** Math.floor(Math.log2(n4));
const f4b = Buffer.concat([u16(n4 * 2, sr, Math.log2(sr / 2), n4 * 2 - sr), u16(...bmp.map((s) => s[1])), u16(0), u16(...bmp.map((s) => s[0])), u16(...bmp.map((s) => (s[0] === 0xffff ? 1 : s[2] - s[0]))), u16(...bmp.map(() => 0))]), f4 = Buffer.concat([u16(4, f4b.length + 6, 0), f4b]);
const cmap = Buffer.concat([u16(0, 2, 3, 1), u32(20), u16(3, 10), u32(20 + f4.length), f4, f12]);
const NAMES = { 0: 'Copyright 2022-2026 LXGW (https://github.com/lxgw/LxgwWenKaiGB). Copyright 2020 The Klee Project Authors (https://github.com/fontworks-fonts/Klee). Modified: merged subset, renamed.', 1: 'KeKai', 2: 'Regular', 3: 'KeKai 1.530 subset', 4: 'KeKai', 5: 'Version 1.530', 6: 'KeKai-Regular', 13: 'This Font Software is licensed under the SIL Open Font License, Version 1.1.', 14: 'https://openfontlicense.org' };
const recs = [], strs = []; let so = 0; for (const [id, s] of Object.entries(NAMES)) { const b = Buffer.from(s, 'utf16le').swap16(); recs.push(u16(3, 1, 0x409, +id, b.length, so)); strs.push(b); so += b.length; }
const name = Buffer.concat([u16(0, recs.length, 6 + recs.length * 12), ...recs, ...strs]);
const head = Buffer.from(base.head); head.writeUInt32BE(0, 8); bb.forEach((v, i) => head.writeInt16BE(v, 36 + i * 2)); head.writeInt16BE(1, 50);
const hhea = Buffer.from(base.hhea); hhea.writeUInt16BE(glyphs.length, 34); hhea.writeUInt16BE(Math.max(...glyphs.map((g) => g.adv)), 10); const maxp = Buffer.from(base.maxp); maxp.writeUInt16BE(glyphs.length, 4);
const lim = (g) => { if (!g.length || g.readInt16BE(0) < 0) return [0, 0]; const n = g.readInt16BE(0); return [g.readUInt16BE(10 + (n - 1) * 2) + 1, n]; }; maxp.writeUInt16BE(Math.max(...glyphs.map((g) => lim(g.g)[0])), 6); maxp.writeUInt16BE(Math.max(...glyphs.map((g) => lim(g.g)[1])), 8); maxp.writeUInt16BE(400, 10); maxp.writeUInt16BE(40, 12); maxp.writeUInt16BE(0, 26); maxp.writeUInt16BE(8, 28); maxp.writeUInt16BE(4, 30);
const os2 = Buffer.from(base['OS/2']); os2.writeUInt16BE(400, 4); os2.writeUInt16BE(cps[0][0], 64); os2.writeUInt16BE(Math.min(0xffff, cps[cps.length - 1][0]), 66); const post = Buffer.concat([u32(0x30000), Buffer.from(base.post.subarray(4, 32))]);
const T = { 'OS/2': os2, cmap, glyf: Buffer.concat(parts), head, hhea, hmtx: Buffer.concat(glyphs.map((g) => u16(g.adv, g.lsb))), loca: u32(...loca), maxp, name, post }, tags = Object.keys(T).sort(), sum = (b) => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + ((b[i] << 24) | ((b[i + 1] || 0) << 16) | ((b[i + 2] || 0) << 8) | (b[i + 3] || 0))) >>> 0; return s; };
const nt = tags.length, es = Math.floor(Math.log2(nt)), hdr = Buffer.concat([u32(0x10000), u16(nt, 16 * 2 ** es, es, nt * 16 - 16 * 2 ** es)]); let o = 12 + nt * 16, hp; const dir = [], body = []; for (const t of tags) { const b = T[t], pad = Buffer.alloc((4 - (b.length % 4)) % 4); if (t === 'head') hp = o; dir.push(Buffer.from(t, 'latin1'), u32(sum(b), o, b.length)); body.push(b, pad); o += b.length + pad.length; }
const ttf = Buffer.concat([hdr, ...dir, ...body]); ttf.writeUInt32BE((0xb1b0afba - sum(ttf)) >>> 0, hp + 8);
const w = await fontverter.convert(ttf, 'woff2'); writeFileSync(path.join(root, 'kit/fonts/kai.woff2'), w);
console.log(`kai.woff2：${cps.length} 个字符，${(w.length / 1048576).toFixed(2)} MB；字体里没有的：${[...want].map((c) => String.fromCodePoint(c)).join('') || '无'}`);
