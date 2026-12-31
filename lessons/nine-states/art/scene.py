# 《过秦论》的画面：Blender -b -P scene.py -- 输出目录 画面名[,画面名] [采样] [缩放百分比]
#   guan 函谷关，关着；kou 关门开了，关前是九国的矛；bronze 十二个金人；hut 瓮牖绳枢；poles 揭竿；arms 锄柄和钩戟；ruin 烧掉的宗庙
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../tools'))
from art3d import *
import art3d
OUT, NAMES, SPP, PCT = args()
def stuff(): return dict(bamboo=mat('bamboo', (.30, .21, .095), .55, vary=.3, scale=20, bump=.15), cord=mat('cord', (.17, .115, .06), .9, bump=.6, bscale=200), wood=mat('wood', (.085, .050, .030), .62, vary=.4, scale=6, bump=.45, bscale=22, stretch=(1, 8, 8)), bronze=mat('bronze', (.20, .125, .055), .40, .95, vary=.5, scale=9, bump=.25), iron=mat('iron', (.40, .37, .33), .36, 1, vary=.35, scale=18, bump=.1), wall=mat('wall', (.205, .120, .068), .97, vary=.35, scale=.30, bump=1, bscale=3.4, stretch=(1, 1, 5)), dark=mat('dk', (.010, .008, .007), .9), tile=mat('tile', (.050, .044, .040), .8, vary=.3, scale=4, bump=.3))
OCHRE = [(.035, .024, .018), (.055, .034, .022), (.045, .036, .028), (.070, .040, .024), (.050, .022, .016)]

def pass_(op):
    reset(); fc = (.50, .33, .21) if op else (.44, .36, .29); art3d.FOG.update(c=fc, k=.0085, start=16); X = stuff(); X.update(robes(OCHRE)); X['red'] = mat('red', (.20, .022, .012), .9, vary=.25, scale=2); X['blk'] = mat('blk', (.018, .015, .014), .9)
    if op: sky([(-.05, (.72, .42, .20)), (.05, (.78, .48, .25)), (.2, (.52, .35, .25)), (.7, (.20, .17, .18))], 1, 1, ((.32, .18, .11), .75))
    else: sky([(-.05, (.60, .47, .34)), (.06, (.66, .54, .40)), (.25, (.42, .40, .38)), (.8, (.16, .19, .24))], 1, 1, ((.60, .46, .34), .5))
    rock = mat('rock', (.120, .072, .042), .97, vary=.45, scale=.12, bump=1.2, bscale=1.5, col2=(.20, .125, .072)); road = mat('road', (.24, .155, .092), .97, vary=.3, scale=.5, bump=.8, bscale=5)
    H = lambda x, y: (K(abs(x - .4 * math.sin(y * .10)), 5.0 + .10 * abs(y - 20), 25) * 34 + 1.4 * K(abs(x), 3.4, 10) * (.5 + fbm(x * .20, y * .20)) + K(abs(x), 7, 15) * (15 * (.42 - abs(fbm(x * .07, y * .05, 6))) + 3.6 * (.3 - abs(fbm(x * .24, y * .24, 2))))) * (1 if y < 40 else 1.3) + .05 * fbm(x * 1.2, y * 1.2); land(-66, 66, -20, 120, 660, 540, H, rock); land(-4.4, 4.4, -20, 21, 60, 160, lambda x, y: H(x, y) + .03 - .5 * K(abs(x), 2.2 + .5 * fbm(y * .5, 2), 4.3), road)
    gate(X, at(0, 20, .15, 0, 1.12), 1 if op else 0); r = random.Random(3); box(-2.4, 2.4, 27.4, 27.5, 0, 6, X['dark'], 0) if op else box(-2, 2, 22, 22.1, 0, 5, X['dark'], 0); [banner(X, at(s, 22.4, 8.6, 0, .72), 4.4, 'blk', i) for i, s in enumerate((-10.5, -8, 8, 10.5))]
    if op:      # 只看得见矛和旗，看不见人脸：联军停在关前
        X['tip'] = X['bronze']
        for i in range(330):
            y = r.uniform(-6, 13); x = r.uniform(-1, 1) * (3.6 + .16 * abs(y - 13))
            if abs(x) < .5 and y > 5: continue
            z = max(0, H(x, y)); h = r.uniform(2.7, 3.6); a = r.gauss(0, .10); b = r.gauss(0, .07); tube([(x, y, z), (x + a * h * .5, y, z + h)], .020, X['wood'], 1, 2); lathe([(0, .30), (.032, .10), (.020, 0), (0, 0)], X['iron'], (x + a * h * .5, y, z + h), 6)
            if y > -4: ball((x + .1, y - .2, z + 1.52), (.12, .13, .15), X['dark'], None, 8); ball((x + .1, y - .2, z + 1.15), (.24, .19, .34), X['robe'][i % 5], None, 8)
        for i, c in enumerate(['red', 'blk', 'och', 'red', 'grn', 'och', 'blk', 'red', 'grn']):
            X.setdefault('och', mat('och', (.34, .19, .055), .9)); X.setdefault('grn', mat('grn', (.075, .085, .050), .9)); y = -3.5 + i * 1.75; banner(X, at((-1) ** i * (1.6 + .35 * (i % 4)), y, 0, 0, 1 + .03 * i), 4.7, c, i)
        lamp('SUN', (0, 0, 30), (-16, 14, 15), 2.6, (1, .64, .34), .05)
    else: lamp('SUN', (0, 0, 30), (5, 24, 13), 2.7, (1, .80, .58), .08)
    cam((-3.2, -10.5, 4.3 if op else 2.2), (-2.0, 20, 5.6 if op else 6.0), 27)

def giant(X, seed):      # 金人：不做脸，只有袍、冠和垂手的轮廓
    n0 = count(); m = X['bronze']; lathe([(0, 0), (1.35, 0), (1.35, .55), (1.18, .62), (0, .62)], X['stone'], seg=4); g = since(n0); group(g, at(0, 0, 0, 45)); n1 = count(); lathe([(0, .6), (.84, .62), (.80, .72), (.66, 1.6), (.54, 2.9), (.50, 3.5), (.56, 3.9), (.66, 4.5), (.64, 4.95), (.46, 5.22), (.19, 5.34), (.17, 5.5), (0, 5.52)], m, seg=40, scale=(.78, 1, 1))
    for i in range(-6, 7): a = i * .17; tube([(.79 * .82 * math.cos(a), .82 * math.sin(a), .66), (.79 * .66 * math.cos(a), .66 * math.sin(a), 1.7), (.79 * .53 * math.cos(a), .53 * math.sin(a), 3.0)], [.034, .028, .012], m, 2)      # 衣褶
    ball((.02, 0, 5.85), (.31, .28, .37), m); lathe([(.31, 6.05), (.33, 6.16), (.20, 6.30), (0, 6.33)], m, seg=28); box(-.34, .32, -.24, .24, 6.30, 6.38, m, .03); lathe([(.50, 3.42), (.565, 3.46), (.57, 3.66), (.51, 3.70)], m, seg=40, scale=(.80, 1.02, 1))
    for s in (-1, 1): tube([(0, s * .58, 4.86), (.06, s * .80, 4.1), (.30, s * .66, 3.45), (.52, s * .22, 3.30)], [.23, .235, .26, .20], m, 5); mesh([(.10, s * .80, 3.7), (.52, s * .30, 3.45), (.56, s * .26, 2.2), (.14, s * .74, 1.9)], [(0, 1, 2, 3)], m); solid(since(count() - 1)[0], .10)
    return since(n0)
def bronze():
    reset(); art3d.FOG.update(c=(.20, .125, .085), k=.012, start=10); X = stuff(); X['stone'] = mat('stone', (.16, .125, .095), .9, vary=.25, scale=3, bump=.7, bscale=14); X.update(robes(OCHRE)); X['bronze'] = mat('bz', (.23, .135, .055), .36, .92, vary=.55, scale=1.6, bump=.35, bscale=9)
    sky([(-.05, (.62, .30, .12)), (.04, (.66, .35, .16)), (.15, (.34, .20, .15)), (.5, (.10, .085, .10)), (1, (.03, .03, .045))], 1, 1, ((.16, .08, .06), .7)); land(-60, 60, -10, 160, 5, 5, lambda x, y: 0, mat('pave', (.115, .080, .056), .55, vary=.3, scale=.7, bump=.4, bscale=5, coat=.1), False)
    for i in range(-20, 21): tube([(i * 1.6, -9, .002), (i * 1.6, 90, .002)], .010, X['dark'], 0, 2); tube([(-32, -8 + (i + 20) * 1.6, .002), (32, -8 + (i + 20) * 1.6, .002)], .010, X['dark'], 0, 2)
    me = join(giant(X, 0))
    for i in range(12): s = 1 if i % 2 else -1; k = i // 2; put(me, at(2.2 + s * 4.1, 6.5 + k * 6.4, 0, 180 if s > 0 else 0, 1.05))
    f = join(folk(X, 1.68, True, None, .04, 2)); put(f, at(1.9, 9.0, 0, 90)); [put(f, at(2.0 + dx, y, 0, 90)) for dx, y in ((.7, 9.9), (.1, 11.2))]; gate(X, at(2.2, 62, 0, 0, 1.6), 1); lamp('SUN', (0, 0, 40), (5, -26, 32), 1.6, (1, .56, .27), .02); lamp('AREA', (-9, -2, 8), (4, 12, 3), 900, (.55, .66, .95), 5); cam((-1.4, -4.6, .95), (.35, 14, 4.1), 24)

def hut():
    reset(); art3d.FOG.update(c=None); X = stuff(); sky([(-.05, (.75, .56, .36)), (1, (.70, .62, .52))], 1.0, 1.5); clay = mat('clay', (.150, .092, .052), .98, vary=.35, scale=1.1, bump=1, bscale=9); fl = mat('floor', (.100, .064, .038), .98, vary=.3, scale=1.4, bump=.8, bscale=16)
    land(-3, 4, -2.6, 3, 120, 100, lambda x, y: .02 * fbm(x * 2, y * 2), fl); cx, cz, R = 1.02, 1.50, .235; N, M_ = 150, 110; V = []; F = []; IN = []; yy = lambda x, z: 1.9 + .05 * fbm(x * 1.6, z * 1.6) + .015 * fbm(x * 7, z * 7)      # 墙，留一个嵌破瓮口的圆洞
    for j in range(M_ + 1):
        for i in range(N + 1): x, z = -3 + 7 * i / N, -.05 + 2.9 * j / M_; d = math.hypot(x - cx, z - cz); IN.append(d < R * 1.02); k = R * 1.02 / d if 1e-6 < d < R * 1.02 else 1; x, z = cx + (x - cx) * k, cz + (z - cz) * k; V.append((x, yy(x, z), z))
    for j in range(M_):
        for i in range(N): q = [j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i]; all(IN[k] for k in q) or F.append(q)
    w = solid(mesh(V, F, clay, True), .22); w.modifiers['s'].offset = -1
    n0 = count(); pot = mat('pot', (.205, .120, .075), .7, vary=.3, scale=4, bump=.3); lathe([(.235, -.02), (.262, -.05), (.272, -.03), (.262, 0), (.236, .02), (.225, .10), (.27, .20), (.33, .30), (.315, .30), (.25, .19), (.212, .10), (.222, 0)], pot, seg=60); group(since(n0), at(cx, 1.84, cz, 0, 1, rx=-90))      # 破瓮做的窗
    [mesh([(x0, 2.02, -.1), (x1, 2.02, -.1), (x1, 2.02, 2.0), (x0, 2.02, 2.0)], [(0, 1, 2, 3)], X['dark']) for x0, x1 in ((-3, -3),)]
    # 门：几块板，转轴处用草绳系着
    dx = 1.94; [box(dx + i * .20, dx + i * .20 + .188, 1.66, 1.70, .05 + .01 * (i % 2), 1.86 - .012 * (i % 3), X['wood'], .006) for i in range(4)]; [box(dx - .01, dx + .80, 1.62, 1.665, z, z + .085, X['wood'], .006) for z in (.38, 1.40)]; tube([(dx - .10, 1.70, 0), (dx - .10, 1.70, 2.1)], .055, X['wood'], 3, 2)
    for z in (.42, 1.45): [tube([(dx - .10 + .085 * math.cos(a), 1.70 + .085 * math.sin(a) - (.03 if math.cos(a) > 0 else 0), z + k * .024 + .012 * a / 6.28) for a in [b / 14 * 6.28 for b in range(15)]], .011, X['cord'], 2) for k in range(4)]; tube([(dx - .02, 1.61, z), (dx - .01, 1.585, z - .10), (dx + .02, 1.59, z - .22)], [.010, .008, .005], X['cord'], 2)
    # 靠墙的锄、一根光杆、地上一只粗碗
    n0 = count(); tube([(0, 0, 0), (.01, 0, 1.5)], .017, X['wood'], 3, 2); box(-.10, .10, -.012, .012, -.13, .06, X['iron'], .006, (D(62), 0, 0)); group(since(n0), at(.36, 1.42, .10, 0, 1, rx=-13, ry=5)); tube([(.62, 1.36, 0), (.50, 1.74, 1.86)], .016, X['bamboo'], 3, 2); lathe([(0, .008), (.05, .008), (.085, .055), (.090, .070), (.082, .070), (.046, .020), (0, .018)], pot, (1.36, .86, .01), 30)
    r = random.Random(3); strands([[(x, y, .02 + .02 * k), (x + dx2 * .5, y + dy * .5, .045 + .02 * k), (x + dx2, y + dy, .02 + .02 * k)] for k in range(4) for _ in range(420) for x, y, a in [(r.uniform(-1.0, .15), r.uniform(.55, 1.55), r.gauss(.2, .5))] for dx2, dy in [(.30 * math.cos(a), .30 * math.sin(a))]], .0035, mat('straw', (.30, .21, .09), .9, vary=.3, scale=3), 0)
    lamp('SPOT', (cx + 1.3, 5.2, 6.07), (cx - .43, .75, 0), 5200, (1, .78, .48), .05, 26); lamp('AREA', (-1.2, -1.6, 2.2), (.8, 1.4, .8), 16, (.80, .74, .76), 1.2); cam((.18, -1.75, 1.10), (.52, 1.5, .98), 29)

def poles():
    reset(); art3d.FOG.update(c=(.50, .20, .09), k=.0052, start=22); X = stuff(); X.update(robes([(.022, .013, .010), (.030, .016, .011), (.024, .017, .013)], (.05, .025, .015), (.025, .015, .010))); X['rag'] = mat('rag', (.085, .022, .012), .95); X['wood'] = mat('wd', (.030, .017, .011), .9); X['bamboo'] = X['wood']
    sky([(-.05, (1.0, .38, .08)), (.03, (1.0, .45, .12)), (.10, (.72, .24, .09)), (.24, (.27, .10, .09)), (.5, (.075, .045, .070)), (1, (.02, .02, .04))], 1, .6, ((.10, .035, .04), .85)); g = mat('g', (.040, .022, .013), .97, vary=.4, scale=.3, bump=1, bscale=2)
    top = lambda x: 4.7 * math.exp(-((x - 9) / 24) ** 2) + 1.3 * math.exp(-((x + 24) / 15) ** 2) + .3 * fbm(x * .08, 6.1); H = lambda x, y: top(x) * math.exp(-(y / (9 if y < 0 else 15)) ** 2) + .25 * fbm(x * .2, y * .2) + (-.03 * abs(y) if y < 0 else -.05 * y); land(-90, 90, -46, 40, 420, 190, H, g); land(-400, 400, 120, 330, 160, 50, lambda x, y: -12 + 24 * max(0, .5 + .9 * fbm(x * .008, y * .008, 9)) * K(y, 120, 220), mat('far', (.10, .035, .022), 1))
    r = random.Random(9); kinds = [join(folk(X, 1.6 + .04 * (i % 4), i % 4 == 0, None, .10 + .05 * (i % 2), i)) for i in range(8)]; n = 0
    for i in range(330):
        x = r.gauss(6, 11); y = r.uniform(-2.2, 2.4); z = H(x, y); a = r.uniform(-15, 15) + (0 if x < 9 else 180); put(kinds[r.randrange(8)], at(x, y, z - .05, a, r.uniform(.9, 1.06))); n += 1
        if r.random() < .55: h = r.uniform(2.3, 3.9); t = r.gauss(0, .10); X0 = (x + .2, y, z); tube([X0, (x + .2 + t * h * .5, y, z + h * .5), (x + .2 + t * h + .05, y, z + h)], [.034, .028, .016], X['bamboo'], 1); (r.random() < .16) and box(x + .2 + t * h - .16, x + .2 + t * h + .16, y - .03, y + .03, z + h - .05, z + h + .10, X['wood'], .01)      # 有的是锄
    for x, h, s in ((7.6, 6.6, 1.5), (2.2, 5.4, 1.1), (13.4, 5.6, 1.15), (-4.5, 4.8, .9), (19, 5.0, .95)):      # 竹竿挑起的破布，就是旗
        z = H(x, 0); tube([(x, 0, z), (x + .10, 0, z + h * .6), (x + .30, 0, z + h)], [.055, .045, .025], X['bamboo'], 2); n0 = count(); land(0, 1, 0, 1, 26, 12, lambda a, b: 0, X['rag']); o = since(n0)[0]
        for v in o.data.vertices: u, w = v.co.x, v.co.y; v.co = (x + .28 + u * 2.1 * s, .30 * u * math.sin(u * 6 + w * 2 + x), z + h - .1 - w * (1.15 - .5 * u + .10 * math.sin(u * 19 + x)) * s - .30 * u * u * s + .10 * math.sin(u * 8 + x))
        solid(o, .015)
    for x in (3.5, 10.6, -1.5, 16.2): z = H(x, -1.5); lathe([(0, 0), (.075, .05), (.085, .12), (.04, .28), (0, .40)], glow('t%d' % (x * 10), (1, .33, .06), 4), (x, -1.5, z + 2.2), 12); tube([(x, -1.5, z + 1.0), (x, -1.5, z + 2.2)], .03, X['wood'], 1, 2); lamp('POINT', (x, -1.9, z + 2.4), e=160, c=(1, .40, .12), size=.15)
    print('人数', n); cam((-1.5, -27, 1.7), (-.6, 0, 6.6), 27)

def arms():
    reset(); art3d.FOG.update(c=None); X = stuff(); sky([(-.05, (.06, .05, .045)), (1, (.075, .070, .072))], 1); e = mat('earth', (.120, .073, .043), .97, vary=.4, scale=1.7, bump=1, bscale=10); H = lambda x, y: .012 * fbm(x * 2.5, y * 2.5) + .006 * fbm(x * 9, y * 9); land(-3.4, 3.4, -2, 2.4, 420, 300, H, e)
    # 上面两件：钩戟、长铩。下面三根：锄、酸枣木棍、木棍
    y = .56; tube([(-2.6, y, .035), (1.62, y - .02, .035)], .0155, X['wood'], 4, 2); n0 = count(); mesh([(0, -.030, 0), (.44, -.004, 0), (.50, 0, 0), (.44, .004, 0), (0, .030, 0)], [(0, 1, 2, 3, 4)], X['bronze']); mesh([(-.10, 0, 0), (-.05, .06, 0), (-.055, .20, 0), (-.13, .33, 0), (-.105, .20, 0), (-.13, .05, 0)], [(0, 1, 2, 3, 4, 5)], X['bronze']); mesh([(-.11, 0, 0), (-.03, 0, 0), (-.05, -.13, 0), (-.095, -.13, 0)], [(0, 1, 2, 3)], X['bronze']); q = since(n0); [solid(o, .011) for o in q]; tube([(-.20, 0, 0), (.02, 0, 0)], .021, X['bronze'], 4, 2); [tube([(-.20 + k * .012, .021 * math.cos(a), .021 * math.sin(a)) for a in [b * .5 for b in range(14)]], .0028, X['cord'], 1) for k in range(12)]; group(since(n0), at(1.62, y - .02, .045, 0, 1))
    y = .20; tube([(-2.6, y + .03, .035), (1.38, y, .035)], .0155, X['wood'], 4, 2); n0 = count(); mesh([(0, -.018, 0), (.10, -.044, 0), (.34, -.030, 0), (.50, 0, 0), (.34, .030, 0), (.10, .044, 0), (0, .018, 0), (.10, 0, .012), (.40, 0, .010)], [(0, 1, 7), (1, 2, 8, 7), (2, 3, 8), (3, 4, 8), (4, 5, 7, 8), (5, 6, 7), (6, 0, 7)], X['iron']); tube([(-.18, 0, 0), (.02, 0, 0)], .020, X['iron'], 4, 2); group(since(n0), at(1.38, y, .045, 0, 1))
    y = -.20; tube([(.02, y, .035), (.5, y + .012, .040), (1.30, y - .01, .035)], [.019, .017, .018], X['wood'], 4); n0 = count(); box(-.115, .115, -.012, .012, -.18, .03, X['iron'], .006); group(since(n0), at(1.32, y - .01, .05, 90, 1, rx=68))
    r = random.Random(4); k = mat('jujube', (.115, .060, .034), .7, vary=.4, scale=12, bump=.8, bscale=30)
    for y, x0, x1 in ((-.46, .10, 1.22), (-.66, .24, 1.40)):
        P = [(x0 + (x1 - x0) * i / 9, y + r.uniform(-.013, .013), .032 + r.uniform(-.003, .004)) for i in range(10)]; tube(P, [.017 + r.uniform(-.002, .003) for _ in P], k, 4); [tube([P[i], (P[i][0] + .03, P[i][1] + s * .034, P[i][2] + .012)], [.008, .0008], k, 2, 2) for i in range(1, 9) for s in (r.choice([-1, 1]),)]      # 酸枣枝上的刺
    for i in range(260): x, yy = r.uniform(-1.6, 2.4), r.uniform(-1.1, 1.2); ball((x, yy, H(x, yy)), (r.uniform(.004, .018), r.uniform(.004, .014), r.uniform(.003, .009)), e, None, 8)
    lamp('AREA', (-1.3, 2.4, 1.7), (1.0, .1, 0), 120, (1, .74, .48), .3); lamp('AREA', (2.9, -1.6, 2.0), (1.0, 0, 0), 26, (.66, .74, 1), 1); cam((.86, -1.50, 1.72), (.86, .03, .0), 28)

def ruin():
    reset(); art3d.FOG.update(c=(.150, .115, .100), k=.030, start=8); X = stuff(); sky([(-.05, (.23, .165, .135)), (.08, (.22, .165, .145)), (.3, (.13, .115, .12)), (1, (.05, .055, .075))], 1, 1.1, ((.07, .05, .045), .8)); ash = mat('ash', (.095, .080, .072), .98, vary=.45, scale=.8, bump=1, bscale=9); H = lambda x, y: .16 * fbm(x * .7, y * .7) + .07 * fbm(x * 2.6, y * 2.6) + .5 * K(abs(x - 1.5), 6, 12); land(-24, 28, -5, 60, 420, 420, H, ash)
    ch = mat('char', (.017, .013, .011), .85, vary=.5, scale=5, bump=1, bscale=14, stretch=(5, 5, 1)); em = ember('em', (.018, .012, .010), (1, .20, .03), s=2.6, scale=5.5, cut=.64); X.update(lac=mat('lac', (.16, .030, .020), .5, vary=.3, scale=9), gold=mat('gold', (.36, .24, .10), .5, .6, vary=.4, scale=20)); st = mat('stone', (.17, .14, .12), .95, vary=.3, scale=2, bump=.8, bscale=12); r = random.Random(12)
    for i in range(5):
        for s in (-1, 1):
            x, y = 1.7 + s * 3.3, 3.2 + i * 4.3; box(x - .62, x + .62, y - .62, y + .62, H(x, y) - .2, H(x, y) + .22, st, .05); h = [4.6, 1.5, 3.1, 5.4, .9, 2.4, 5.8, 1.3, 4.1, 2.8][i * 2 + (s > 0)]; seg = 28; V = []
            for a in range(seg): q = a / seg * 6.283; V += [(x + .36 * math.cos(q), y + .36 * math.sin(q), .1), (x + .33 * math.cos(q), y + .33 * math.sin(q), h + .55 * fbm(math.cos(q) * 1.6 + i, math.sin(q) * 1.6 + s, 3))]
            mesh(V, [(a * 2, (a * 2 + 2) % (2 * seg), (a * 2 + 3) % (2 * seg), a * 2 + 1) for a in range(seg)] + [tuple(a * 2 + 1 for a in range(seg))], ch if (i + (s > 0)) % 3 else em, True)
    for x0, y0, z0, x1, y1, z1, w in ((-1.2, 5.2, .3, 3.9, 6.8, 2.7, .24), (.4, 9.5, .25, 4.6, 8.0, .5, .27), (3.0, 2.9, .22, 5.6, 5.4, .3, .2), (-2.4, 12, .3, 2.5, 13.8, 3.2, .26), (1.0, 3.9, .16, 2.4, 6.4, .22, .13), (4.6, 11.4, .2, 1.2, 12.2, .3, .2)): tube([(x0, y0, z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1, y1, z1)], w, ch if w > .2 else em, 4, 2)
    for i in range(150): x, y = r.uniform(-3, 7), r.uniform(1.4, 14); s = r.uniform(.04, .22); box(x - s, x + s, y - s * .7, y + s * .7, H(x, y) - .02, H(x, y) + s * .6, X['tile'] if i % 3 else st, .01, (r.uniform(-.4, .4), r.uniform(-.4, .4), r.uniform(0, 3)))
    # 七块牌位，倒了大半
    for i in range(7): x = -.1 + i * .62; y = 1.35 + .22 * math.sin(i * 2.1); up = i in (3, 5); n0 = count(); box(-.13, .13, -.02, .02, 0, .56, X['lac'], .012); box(-.10, .10, -.026, -.018, .06, .50, X['gold'], .004); box(-.19, .19, -.06, .06, -.05, .02, X['lac'], .01); group(since(n0), at(x, y, H(x, y) + (.05 if up else .07), r.uniform(-30, 30), 1, rx=0 if up else r.choice([-84, 82])))
    for x, y in ((3.6, 6.2), (-1.0, 9.0), (2.6, 11.6)): lamp('POINT', (x, y, .5), e=26, c=(1, .34, .08), size=.4)
    lamp('SUN', (0, 0, 30), (12, -10, 17), 1.0, (.78, .82, 1), .1); lamp('AREA', (-3, -2, 3.4), (2, 3, 0), 60, (.80, .80, .95), 1.4); cam((-.3, -2.5, 1.15), (.85, 7, 1.75), 26)

W = dict(guan=lambda: pass_(False), kou=lambda: pass_(True), bronze=bronze, hut=hut, poles=poles, arms=arms, ruin=ruin); EXP = dict(bronze=.6, hut=.3, arms=.4, ruin=.8, poles=.1, kou=.35)
for k in NAMES: W[k](); render(f'{OUT}/{k}.png', spp=SPP, pct=PCT, exposure=EXP.get(k, 0)); print('画好', k)
