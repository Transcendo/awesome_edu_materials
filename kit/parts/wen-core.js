/* 文言文课共用的纯函数：带释义的课文怎么读进来，学生说的话怎么和答案比对。没有界面，node 里能直接测。
   课文写法：少{以|凭借}父任，兄弟{并|都}为郎。   大括号里是要认的词和它在这里的意思。 */
const WenCore = (() => {
  const han = (s) => Array.from(String(s)).filter((c) => /\p{Script=Han}/u.test(c));
  const plain = (src) => src.replace(/\{([^|{}]+)\|[^{}]*\}/g, '$1');
  const bare = (src) => han(plain(src)).join('');
  // 拆成一段段：{ t: 原文, g: 释义 }，没有 g 的是不考的字
  const parse = (src) => { const out = []; let i = 0; src.replace(/\{([^|{}]+)\|([^{}]*)\}/g, (m, t, g, at) => { if (at > i) out.push({ t: src.slice(i, at) }); out.push({ t, g }); i = at + m.length; }); if (i < src.length) out.push({ t: src.slice(i) }); return out; };
  // 按标点切成短句，标点跟着前一句走；左引号跟着后一句
  const clauses = (src) => (plain(src).match(/[“‘《]*[^，。；：？！“‘]+[，。；：？！”’…]*/g) || []).filter((s) => han(s).length);

  /* ---------- 读音 ---------- */
  let table = null;
  const build = () => { table = new Map(); const add = (c, p) => { const a = table.get(c); if (a) { if (a.indexOf(p) < 0) a.push(p); } else table.set(c, [p]); };
    const d = new TextDecoder('gbk'), all = []; for (let h = 0xb0; h <= 0xd7; h++) for (let l = 0xa1; l <= 0xfe; l++) if (h !== 0xd7 || l <= 0xf9) all.push(d.decode(new Uint8Array([h, l])));
    let i = 0; PINYIN.RUN.split(' ').forEach((r) => { const m = /^([a-z]+)(\d*)$/.exec(r); for (let n = +(m[2] || 1); n--;) add(all[i++], m[1]); });
    PINYIN.MORE.split(' ').forEach((r) => { const [p, s] = r.split(':'); Array.from(s).forEach((c) => add(c, p)); }); };
  // 平翘舌、前后鼻音不分，照顾口音
  const soft = (p) => p.replace(/^([zcs])h/, '$1').replace(/(i|e)ng$/, '$1n');
  const sound = (c) => { if (!table) build(); return (table.get(c) || []).map(soft); };
  const same = (a, b) => { if (a === b) return true; const p = sound(a), q = sound(b); return p.some((x) => q.indexOf(x) >= 0); };

  /* ---------- 听到的话 ---------- */
  const D = '零一二三四五六七八九', cn = (n) => { if (n >= 1e8) return String(n).split('').map((x) => D[x]).join(''); if (n >= 1e4) return cn(Math.floor(n / 1e4)) + '万' + (n % 1e4 ? cn(n % 1e4) : ''); let s = '', z = false; [[1000, '千'], [100, '百'], [10, '十'], [1, '']].forEach(([u, w]) => { const k = Math.floor(n / u) % 10; if (k) { s += (z ? '零' : '') + (u === 10 && k === 1 && !s ? '' : D[k]) + w; z = false; } else if (s) z = true; }); return s || '零'; };
  const heardHan = (s) => han(String(s).replace(/\d+/g, (d) => cn(+d)));
  // phrase 是不是出现在 heard 里：字对得上，或者两个字以上而且读音连着对得上
  // phrase 里写了“……”，中间可以隔几个字：“使……相斗”认得“让诸侯互相争着相斗”。“使”“让”“叫”算一样
  const cause = '使让叫令', piece = (h, i, p) => p.length && i + p.length <= h.length && p.every((c, k) => (p.length > 1 ? same(h[i + k], c) : h[i + k] === c || (cause.includes(c) && cause.includes(h[i + k]))));
  const apart = (h, ps, from, room) => { for (let i = from; i <= Math.min(h.length, from + room); i++) if (piece(h, i, ps[0]) && (ps.length === 1 || apart(h, ps.slice(1), i + ps[0].length, 8))) return true; return false; };
  const has = (heard, phrase) => { const ps = String(phrase).split(/…+/).map(han).filter((x) => x.length); if (ps.length > 1) { const h = heardHan(heard); return apart(h, ps, 0, h.length); } const h = heardHan(heard), p = han(phrase), n = p.length; if (!n) return false; if (n === 1) return h.length <= 4 && h.indexOf(p[0]) >= 0; for (let i = 0; i + n <= h.length; i++) if (p.every((c, k) => same(h[i + k], c))) return true; return false; };
  const parts = (a) => String(a).split(/[，；、。（）]/).filter((x) => han(x).length && !/读 [a-zà-ǿ]/.test(x));
  // 释义题：heard 可以是几种识别结果。返回 { ok } 或 { no: 第几个错项 } 或 {}
  const gloss = (heard, beat) => { const list = [].concat(heard), ok = parts(beat.a).concat(beat.ok || []), len = (s) => han(s).length;
    let good = 0, bad = 0, which = -1; list.forEach((h) => { ok.forEach((p) => { if (has(h, p)) good = Math.max(good, len(p)); }); (beat.no || []).forEach((n, i) => parts(n[0]).forEach((p) => { if (len(p) > 1 && has(h, p) && len(p) > bad) { bad = len(p); which = i; } })); });
    if (good && good >= bad) return { ok: true }; return which >= 0 ? { no: which } : {}; };
  // 背诵：把听到的和原文对齐，返回每个字对上没有。读音相同就算
  const align = (target, heard, exact) => { const a = han(target), b = exact ? han(heard) : heardHan(heard), n = a.length, m = b.length, eq = (i, j) => (exact ? a[i] === b[j] : same(a[i], b[j])), f = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) f[i][j] = eq(i, j) ? f[i + 1][j + 1] + 1 : Math.max(f[i + 1][j], f[i][j + 1]);
    const hit = a.map(() => false); let i = 0, j = 0; while (i < n && j < m) { if (eq(i, j) && f[i][j] === f[i + 1][j + 1] + 1) { hit[i] = true; i++; j++; } else if (f[i + 1][j] >= f[i][j + 1]) i++; else j++; } return { hit, end: j, extra: m - hit.filter(Boolean).length, rate: n ? hit.filter(Boolean).length / n : 0 }; };
  // 几句连着默：每一句对上了几成
  const recite = (lines, heard, exact) => { const r = align(lines.join(''), heard, exact); let k = 0; const each = lines.map((l) => { const n = han(l).length, h = r.hit.slice(k, k + n); k += n; return { hit: h, rate: h.filter(Boolean).length / n }; }); return { each, rate: r.rate, extra: r.extra, pass: exact ? r.rate === 1 && r.extra === 0 : each.every((e) => e.rate >= 0.7) && r.rate >= 0.8 }; };
  // 从第 i 句起往下背，听到的话一共过了几句
  const follow = (list, i, heard) => { let rest = heardHan(heard).join(''), k = i; while (k < list.length) { const n = han(list[k]).length, r = align(list[k], rest.slice(0, Math.ceil(n * 1.6) + 6)); if (r.rate < (n < 4 ? 1 : 0.7)) break; rest = Array.from(rest).slice(r.end).join(''); k++; } return { i: k, rest }; };
  return { han, plain, bare, parse, clauses, sound, same, has, heardHan, gloss, align, recite, follow, cn };
})();
