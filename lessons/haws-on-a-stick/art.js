// 剪纸的画法：每一样东西都是一张剪出来的纸，边上有剪刀的小折角，底下压着影子
const Cut = (() => {
  const S = K.S, sprites = {};
  let grain = null;
  const poly = (c, pts, close = true) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (close) c.closePath(); };
  // 一圈剪刀剪出来的边：不是正圆，有一点点折角
  const blob = (x, y, rx, ry = rx, n = 18, seed = 1, j = 0.035) => { const r = K.rng(seed), out = []; for (let i = 0; i < n; i++) { const a = (i / n) * K.TAU, k = 1 + (r() - 0.5) * 2 * j; out.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); } return out; };
  const rect = (x, y, w, h, seed = 1, j = 1.6) => { const r = K.rng(seed), d = () => (r() - 0.5) * 2 * j, out = [], side = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) out.push([K.lerp(x0, x1, i / n) + d(), K.lerp(y0, y1, i / n) + d()]); }; const a = Math.max(2, Math.round(w / 90)), b = Math.max(1, Math.round(h / 90)); side(x, y, x + w, y, a); side(x + w, y, x + w, y + h, b); side(x + w, y + h, x, y + h, a); side(x, y + h, x, y, b); return out; };
  // 贴一张纸：lift 是离底下多高
  const put = (c, pts, color, lift = 4, d = S.dpr) => { c.save(); c.shadowColor = 'rgba(62,38,30,.34)'; c.shadowBlur = lift * 1.7 * d; c.shadowOffsetX = lift * 0.55 * d; c.shadowOffsetY = lift * d; c.fillStyle = color; poly(c, pts); c.fill(); c.restore(); c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 1; poly(c, pts); c.stroke(); };
  // 小东西先画好存起来，省得每一帧都算影子
  const sprite = (id, r, draw) => { const key = `${id}:${r.toFixed(1)}:${S.dpr}`; if (!sprites[key]) { const n = Math.ceil(r * 3.4 * S.dpr), cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'); c.scale(S.dpr, S.dpr); c.translate(n / 2 / S.dpr, n / 2 / S.dpr); draw(c, r); sprites[key] = { cv, w: n / S.dpr }; } return sprites[key]; };
  const RED = ['#c8312a', '#bd2a26', '#d23b2f', '#b92722'];
  const haw = (c, x, y, r, k = 0) => { const s = sprite('haw' + (k % 4), r, (g, R) => { put(g, blob(0, 0, R * 0.97, R * 0.97, 15, 7 + (k % 4), 0.03), RED[k % 4], R * 0.16, S.dpr); g.fillStyle = '#ef8a6d'; poly(g, blob(-R * 0.34, -R * 0.38, R * 0.24, R * 0.15, 8, 3, 0.1)); g.fill(); g.fillStyle = '#7c1a1a'; poly(g, blob(R * 0.1, R * 0.46, R * 0.2, R * 0.17, 6, 5, 0.25)); g.fill(); g.fillStyle = 'rgba(255,226,190,.75)'; const q = K.rng(3 + (k % 4)); for (let i = 0; i < 6; i++) { const a = q() * 6.28, e = R * (0.3 + q() * 0.5); g.fillRect(Math.cos(a) * e, Math.sin(a) * e, R * 0.07, R * 0.07); } }); c.drawImage(s.cv, x - s.w / 2, y - s.w / 2, s.w, s.w); };
  // 整张画面盖一层纸的纹理
  const paper = (c) => { if (!grain) { const g = document.createElement('canvas'), n = 220; g.width = g.height = n; const q = g.getContext('2d'), r = K.rng(5); for (let i = 0; i < 5200; i++) { const v = r(); q.fillStyle = v < 0.5 ? 'rgba(90,60,40,.075)' : 'rgba(255,255,255,.12)'; q.fillRect(r() * n, r() * n, 1 + r() * 2.2, 1); } for (let i = 0; i < 90; i++) { q.strokeStyle = 'rgba(120,90,60,.07)'; q.beginPath(); const x = r() * n, y = r() * n; q.moveTo(x, y); q.lineTo(x + (r() - 0.5) * 16, y + (r() - 0.5) * 16); q.stroke(); } grain = c.createPattern(g, 'repeat'); } c.fillStyle = grain; c.fillRect(0, 0, S.w, S.h); };
  // 客人：一张剪纸的脸。kind 0 猫、1 熊、2 兔
  const FUR = [['#e7a04b', '#fbe6c3', '#3b7f86'], ['#8a5a3c', '#e9cda6', '#d9a62b'], ['#f6efe4', '#f2b8ad', '#587f4e']];
  const guest = (c, x, y, r, kind, blink, nod) => { const [fur, soft, scarf] = FUR[kind % 3], D = S.dpr; c.save(); c.translate(x, y + nod * r * 0.07); 
    put(c, [[-r * 1.05, r * 2.2], [-r * 0.86, r * 1.02], [-r * 0.4, r * 0.7], [r * 0.4, r * 0.7], [r * 0.86, r * 1.02], [r * 1.05, r * 2.2]], fur, r * 0.06, D);
    if (kind % 3 === 0) { [[-1, 1], [1, 2]].forEach(([s]) => { put(c, [[s * r * 0.88, -r * 0.3], [s * r * 0.84, -r * 1.16], [s * r * 0.24, -r * 0.74]], fur, r * 0.05, D); c.fillStyle = soft; poly(c, [[s * r * 0.76, -r * 0.5], [s * r * 0.74, -r * 0.93], [s * r * 0.44, -r * 0.7]]); c.fill(); }); }
    else if (kind % 3 === 1) [-1, 1].forEach((s) => { put(c, blob(s * r * 0.66, -r * 0.66, r * 0.32, r * 0.32, 13, 2), fur, r * 0.05, D); c.fillStyle = soft; poly(c, blob(s * r * 0.66, -r * 0.65, r * 0.17, r * 0.17, 9, 4)); c.fill(); });
    else [-1, 1].forEach((s) => { c.save(); c.translate(s * r * 0.36, -r * 0.62); c.rotate(s * 0.13 + nod * 0.05); put(c, blob(0, -r * 0.55, r * 0.21, r * 0.74, 15, 3), fur, r * 0.05, D); c.fillStyle = soft; poly(c, blob(0, -r * 0.5, r * 0.1, r * 0.5, 11, 5)); c.fill(); c.restore(); });
    put(c, blob(0, 0, r, r * 0.86, 24, 9 + kind, 0.018), fur, r * 0.07, D);
    if (kind % 3 === 0) { c.fillStyle = '#c57b2e'; [-0.22, 0, 0.22].forEach((q, i) => { poly(c, [[q * r - r * 0.05, -r * 0.84], [q * r + r * 0.05, -r * 0.84], [q * r * 0.9, -r * (i === 1 ? 0.45 : 0.56)]]); c.fill(); }); }
    c.fillStyle = soft; poly(c, blob(0, r * 0.3, r * 0.5, r * 0.34, 15, 6)); c.fill();
    c.fillStyle = '#2b2026'; if (blink) { [-1, 1].forEach((s) => c.fillRect(s * r * 0.38 - r * 0.12, -r * 0.1, r * 0.24, r * 0.05)); } else [-1, 1].forEach((s) => { c.fillStyle = '#2b2026'; poly(c, blob(s * r * 0.38, -r * 0.1, r * 0.105, r * 0.13, 11, 8)); c.fill(); c.fillStyle = '#fff'; c.fillRect(s * r * 0.38 - r * 0.05, -r * 0.18, r * 0.055, r * 0.055); });
    c.fillStyle = '#5c2a2a'; poly(c, [[-r * 0.11, r * 0.13], [r * 0.11, r * 0.13], [0, r * 0.25]]); c.fill(); c.strokeStyle = '#5c2a2a'; c.lineWidth = r * 0.04; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, r * 0.25); c.lineTo(0, r * 0.34); c.moveTo(-r * 0.17, r * 0.37); c.quadraticCurveTo(-r * 0.08, r * 0.46, 0, r * 0.34); c.quadraticCurveTo(r * 0.08, r * 0.46, r * 0.17, r * 0.37); c.stroke();
    put(c, rect(-r * 0.84, r * 0.74, r * 1.68, r * 0.34, 4, r * 0.02), scarf, r * 0.05, D); put(c, rect(r * 0.3, r * 0.9, r * 0.34, r * 0.8, 6, r * 0.02), scarf, r * 0.05, D); c.fillStyle = 'rgba(255,255,255,.35)'; [-0.6, -0.2, 0.2].forEach((q) => c.fillRect(q * r, r * 0.74, r * 0.09, r * 0.34)); c.restore(); };
  return { poly, blob, rect, put, haw, paper, guest };
})();
