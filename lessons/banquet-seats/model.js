/* 鸿门宴座次的模型：原文、朝向和座位怎么换算、两家的尊卑次序、谁挡得住剑、谁正对着谁。全是纯函数。
   坐标：东是 +x，北是 +y，单位是米（帐子的大小是示意）。 */
const Feast = (() => {
  // 《史记·项羽本纪》，字句对照维基文库的点校本和三家注本，换成简体
  const TEXT = {
    seat: '项王、项伯东向坐，亚父南向坐。亚父者，范增也。沛公北向坐，张良西向侍。',
    chen: '臣与将军戮力而攻秦，将军战河北，臣战河南，',
    cao: '此沛公左司马曹无伤言之；不然，籍何以至此。',
    jue: '范增数目项王，举所佩玉玦以示之者三，项王默然不应。',
    kind: '君王为人不忍',
    dance: '项庄拔剑起舞，项伯亦拔剑起舞，常以身翼蔽沛公，庄不得击。',
    fan: '哙遂入，披帷西向立，瞋目视项王，头发上指，目眦尽裂。项王按剑而跽曰：“客何为者？”',
    // 《史记·魏其武安侯列传》写丞相田蚡（fén）请客
    tian: '尝召客饮，坐其兄盖侯南乡，自坐东乡，以为汉相尊，不可以兄故私桡。',
    // 《汉书·窦田灌韩传》写同一桌酒，哥哥的朝向不一样
    han: '召客饮，坐其兄盖侯北乡，自坐东乡，以为汉相尊，不可以兄故私桡。',
    // 《史记·南越列传》
    yue: '使者皆东乡，太后南乡，王北乡，相嘉、大臣皆西乡，侍坐饮。',
    // 《资治通鉴》卷九写同一刻
    tong: '遂入，披帷立，瞋目视项羽，头发上指，目眦尽裂。',
  };
  const DIRS = ['东', '南', '西', '北'], VEC = { 东: [1, 0], 南: [0, -1], 西: [-1, 0], 北: [0, 1] };
  const opposite = (d) => DIRS[(DIRS.indexOf(d) + 2) % 4];
  // “X 向坐”：脸朝 X，人就坐在 X 的对面
  const sideOf = (face) => opposite(face);
  const WHO = { xw: '项王', xb: '项伯', fz: '范增', lb: '沛公', zl: '张良' }, FACE = { xw: '东', xb: '东', fz: '南', lb: '北', zl: '西' };
  const SEAT = { w1: { side: '西', x: -1.62, y: 0 }, w2: { side: '西', x: -1.62, y: -1.12 }, n: { side: '北', x: -0.12, y: 1.52 }, s: { side: '南', x: -0.12, y: -1.52 }, e: { side: '东', x: 1.5, y: -0.72 } }, FAN = { x: 1.35, y: 0.20 }, FREE = [[-0.58, 0.46, -0.46, 0.46], [0.46, 1.70, 0.02, 1.05], [0.70, 1.75, -2.02, -1.66], [-1.95, -1.35, -1.45, -0.80]];   // FAN 樊哙站的地方；FREE 走得开人的地方：当中、东北、沛公身后、项伯自己的席
  const faceAt = (seat) => opposite(SEAT[seat].side);                       // 坐在这张席上，脸朝里，也就是朝哪边
  const right = (who, seat) => !!seat && faceAt(seat) === FACE[who];        // 和原文对得上吗
  const all = (at) => Object.keys(WHO).every((k) => right(k, at[k])) && new Set(Object.values(at)).size === 5;
  // 室内四个朝向从尊到卑：王文锦的次序（据《仪礼》和凌廷堪《礼经释例》，田天《座次的写法》引述）
  const ORDER = ['东', '南', '北', '西'], rank = (who) => ORDER.indexOf(FACE[who]) + 1;
  // 站在 from，脸朝 face，正对着谁：偏开不到 tol 度才算正对
  const facing = (from, face, tol = 8) => Object.keys(FACE).filter((k) => { const s = Object.keys(SEAT).find((n) => n === HOME[k]), dx = SEAT[s].x - from.x, dy = SEAT[s].y - from.y, d = Math.hypot(dx, dy), v = VEC[face]; return (dx * v[0] + dy * v[1]) / d > Math.cos((tol * Math.PI) / 180); });
  const HOME = { xw: 'w1', xb: 'w2', fz: 'n', lb: 's', zl: 'e' };           // 按原文坐好的一种摆法；项王、项伯谁在北谁在南，原文没写
  // 挡得住：挡的人离“剑到人”那条线不到 r，而且真在两人中间
  const shields = (sword, body, man, r = 0.34) => { const dx = man.x - sword.x, dy = man.y - sword.y, L = dx * dx + dy * dy, t = L ? ((body.x - sword.x) * dx + (body.y - sword.y) * dy) / L : 0; return t > 0.2 && t < 0.98 && Math.hypot(body.x - sword.x - t * dx, body.y - sword.y - t * dy) < r; };
  // 项庄舞剑的走法：在沛公对面的空地上来回走，快慢是示意
  const dancer = (t) => ({ x: SEAT.s.x + 0.30 * Math.sin(t * 0.62) + 0.06 * Math.sin(t * 1.7), y: 0.32 + 0.04 * Math.sin(t * 1.1) });
  // 手拖到 q，人站到哪儿：空地边上让一点；离舞剑的人太近就往外退；底下是席案、过不去，返回 null
  const step = (q, d, give = 0.2) => { const fit = (o) => { const n = FREE.map(([a, b, c, e]) => ({ x: Math.min(b, Math.max(a, o.x)), y: Math.min(e, Math.max(c, o.y)) })).sort((m, k) => Math.hypot(m.x - o.x, m.y - o.y) - Math.hypot(k.x - o.x, k.y - o.y))[0]; return Math.hypot(n.x - o.x, n.y - o.y) <= give ? n : null; }; const p = fit(q); if (!p || !d) return p; const x = p.x - d.x, y = p.y - d.y, g = Math.hypot(x, y); return g >= 0.72 ? p : g < 0.05 ? null : fit({ x: d.x + (0.74 * x) / g, y: d.y + (0.74 * y) / g }); };
  return { TEXT, DIRS, VEC, WHO, FACE, SEAT, FAN, FREE, HOME, ORDER, opposite, sideOf, faceAt, right, all, rank, facing, shields, dancer, step };
})();
