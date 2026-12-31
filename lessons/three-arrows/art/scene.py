# 《五代史伶官传序》的画面：Blender -b -P scene.py -- 输出目录 画面名[,画面名] [采样] [缩放百分比]
#   arrows 三支箭和锦囊；dust 同一张案，落满了灰；temple 太庙；march 背着锦囊走在最前面；stage 后台；
#   one 夜里喊了一声；fires 到处都应；hair 剪下来的头发
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../tools'))
from art3d import *
import art3d
OUT, NAMES, SPP, PCT = args()
def stuff(): return dict(cord=mat('cord', (.36, .20, .06), .7, bump=.5, bscale=300), bamboo=mat('bamboo', (.42, .27, .12), .42, vary=.25, scale=24, coat=.2), wood=mat('wood', (.075, .036, .022), .5, vary=.4, scale=6, bump=.35, bscale=22, stretch=(1, 8, 8)), lac=mat('lac', (.062, .009, .007), .58, vary=.3, scale=6), red=mat('red', (.30, .020, .014), .38, vary=.2, scale=8, coat=.2), iron=mat('iron', (.55, .54, .52), .28, 1, vary=.3, scale=26, bump=.08), gold=mat('gold', (.62, .38, .11), .32, .95, vary=.3, scale=20), bronze=mat('bronze', (.30, .18, .07), .36, .95, vary=.4, scale=16, bump=.15), wax=mat('wax', (.50, .10, .05), .5, sss=.3), flame=glow('flame', (1, .50, .15), 24), soot=mat('soot', (.01, .01, .01), .9), dark=mat('dk', (.012, .009, .008), .9), ink=mat('ink', (.012, .010, .010), .7), tile=mat('tile', (.040, .040, .046), .75, vary=.3, scale=3, bump=.3), wall=mat('wall', (.14, .105, .080), .97, vary=.3, scale=.4, bump=.8, bscale=5))

def arrow(X, M, seed=1, old=False):      # 箭：长 82 厘米，箭头朝 +x
    n0 = count(); r = random.Random(seed); tube([(0, 0, 0), (.41, 0, .0006), (.76, 0, 0)], [.0044, .0050, .0044], X['bamboo'], 4); mesh([(0, -.0045, 0), (.018, -.0125, 0), (.064, 0, 0), (.018, .0125, 0), (0, .0045, 0), (.018, 0, .0048), (.018, 0, -.0048)], [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5), (1, 0, 6), (2, 1, 6), (3, 2, 6), (4, 3, 6), (0, 4, 6)], X['iron']); group([since(n0)[-1]], at(.776, 0, 0)); tube([(.752, 0, 0), (.782, 0, 0)], [.0052, .0038], X['iron'], 3, 2)
    [tube([(x + k * .0022, .0050 * math.cos(a), .0050 * math.sin(a)) for a in [b * .52 for b in range(13)]], .0009, X['cord'], 1) for x in (.722, .036, .190) for k in range(7)]; tube([(-.004, 0, 0), (.012, 0, 0)], [.0052, .0046], X['cord'] if old else X['red'], 3, 2)
    for k in range(3):
        a = k * math.tau / 3 + math.pi / 2; u = Vector((0, math.cos(a), math.sin(a))); L = []
        for i in range(330):
            t = r.random(); x = .042 + .146 * t; hgt = .017 * min(1, (1 - t) * 3.2) ** .7 * (1 if r.random() > (.16 if old else .02) else r.uniform(.2, .8)); L.append([Vector((x, 0, 0)) + u * .004, Vector((x - .006, 0, 0)) + u * (.004 + hgt * .5), Vector((x - .015, 0, 0)) + u * (.004 + hgt)])
        strands(L, .00055, X['vane'], 0)
    return group(since(n0), M)
def pouch(X, M):      # 锦囊
    n0 = count(); L, W, N, A = .50, .062, 60, 40; V = []
    for i in range(N + 1):
        t = i / N; w = W * (min(1, t / .06) ** .5) * (1 - .52 * math.exp(-((t - .86) / .045) ** 2)) * (1 + .10 * K(t, .90, 1))
        for k in range(A): a = k / A * math.tau; wr = 1 + .10 * math.sin(a * 9) * math.exp(-((t - .86) / .10) ** 2) + .04 * fbm(math.cos(a) * 2, math.sin(a) * 2, t * 5); V.append((t * L, w * math.cos(a) * wr, max(.0005, .030 + .034 * math.sin(a) * w / W * wr)))
    b = mesh(V, [(i * A + k, i * A + (k + 1) % A, (i + 1) * A + (k + 1) % A, (i + 1) * A + k) for i in range(N) for k in range(A)], X['jin'], True); solid(b, .003); [tube([(L * .86 + .003 * j, .031 * math.cos(a), .030 + .0195 * math.sin(a)) for a in [q / 20 * math.tau for q in range(21)]], .0026, X['cord'], 2) for j in (-1, 0, 1)]
    for s in (-1, 1): tube([(L * .86, -.031, .025), (L * .84 + s * .02, -.060, .010), (L * .80 + s * .05, -.095, .005), (L * .78 + s * .035, -.140, .004)], .0024, X['cord'], 2); strands([[(L * .78 + s * .035, -.140, .005), (L * .78 + s * .035 + random.Random(i).uniform(-.012, .012), -.185, .004)] for i in range(26)], .0011, X['cord'], 0)
    return group(since(n0), M)
def table(old):
    reset(); X = stuff(); X['vane'] = mat('vane', (.17, .125, .095) if not old else (.16, .145, .125), .8, vary=.5, scale=40, sheen=.3); X['jin'] = mat('jin', (.34, .020, .016) if not old else (.17, .070, .055), .55, vary=.40, scale=62, bump=.35, bscale=220, sheen=.4, col2=(.50, .22, .06) if not old else (.24, .165, .105))
    if old: X.update(bronze=mat('db', (.12, .095, .065), .8, .4, vary=.4, scale=16), cord=mat('dc', (.17, .12, .075), .9, bump=.5, bscale=300))
    w = mat('bw', (.050, .014, .010) if not old else (.075, .078, .082), .95, vary=.3, scale=1.2); mesh([(-3, 1.7, -1), (4, 1.7, -1), (4, 1.7, 2), (-3, 1.7, 2)], [(0, 1, 2, 3)], w)
    sky([(-.05, (.012, .008, .008)), (1, (.012, .010, .012))] if not old else [(-.05, (.045, .050, .056)), (1, (.05, .056, .064))], 1); lac = X['lac'] if not old else mat('dustlac', (.060, .040, .034), .80, vary=.5, scale=5, bump=.25, bscale=120, col2=(.135, .115, .100)); box(-1.7, 1.9, -.62, .72, -.05, 0, lac, .01); box(-1.7, 1.9, -.635, -.60, -.13, .012, X['red'] if not old else lac, .008)
    if old: X['bamboo'] = mat('ob', (.20, .150, .105), .8, vary=.3, scale=20); X['iron'] = mat('rust', (.15, .072, .040), .85, .3, vary=.5, scale=60, bump=.5, bscale=200)
    for i, (y, a, x) in enumerate(((.050, 2, -.02), (-.030, -1.2, .02), (-.115, 1.0, -.03)) if not old else ((.060, 5, .0), (-.020, -6, .06), (-.145, 13, -.06))): arrow(X, at(x - .09, y, .0165, a, 1.12), i + 1, old)
    pouch(X, at(.10, .185, .0, 7 if not old else 2, 1.16))
    if not old:
        for x, y, h in ((-.34, .34, .20), (.88, .40, .055)): lathe([(0, 0), (.062, 0), (.060, .010), (.018, .022), (.014, .060), (.040, .078), (.044, .088), (0, .086)], X['bronze'], (x, y, 0), 40); candle(X, at(x, y, .084), h, 5.0 if x < 0 else 3.4, r=.013)
        lathe([(0, .015), (.055, .015), (.075, .04), (.085, .085), (.070, .105), (.078, .115), (.070, .115), (.060, .10), (0, .09)], X['bronze'], (.42, .62, 0), 50); lamp('AREA', (.9, -1.2, .9), (.4, 0, 0), 7, (1, .68, .46), .4)
    else:
        lathe([(0, 0), (.062, 0), (.060, .010), (.018, .022), (.014, .060), (.040, .078), (.044, .088), (0, .086)], X['bronze'], (-.40, .30, 0), 40); candle(X, at(-.40, .30, .084), .035, lit=False); lathe([(0, 0), (.062, 0), (.060, .010), (.018, .022), (.014, .060), (.040, .078), (.044, .088), (0, .086)], X['bronze'], (0, 0, 0), 40); group(since(count() - 1), at(.90, .30, .044, 20, 1, rx=0, ry=96)); r = random.Random(6); L = []      # 蛛网
        c = Vector((.30, .02, .02)); spk = [(c + Vector((.30 * math.cos(a), .20 * math.sin(a), .10 * abs(math.sin(a)) - .012))) for a in [i * math.tau / 11 + .2 for i in range(11)]]; [L.append([c, p]) for p in spk]; [L.append([c.lerp(spk[i], t), c.lerp(spk[(i + 1) % 11], t * r.uniform(.96, 1.02))]) for t in [.12 + .10 * k for k in range(9)] for i in range(11) if r.random() > .16]; strands(L, .00042, mat('web', (.46, .46, .46), .8), 0)
        dm = mat('mote', (.20, .175, .15), 1); [ball((r.uniform(-1, 1.6), r.uniform(-.5, .6), .0008), (r.uniform(.001, .006), r.uniform(.001, .004), .0012), dm, None, 6) for _ in range(700)]; lamp('AREA', (-1.9, 1.3, 1.5), (.2, 0, 0), 46, (.78, .86, 1), .25); lamp('AREA', (1.4, -1.2, 1.2), (.2, 0, 0), 5, (1, .82, .66), .6)
    cam((.20, -.98, .56), (.30, .10, .020), 32, (.34, -.03, .02), 4)

def temple():
    reset(); art3d.FOG.update(c=(.050, .018, .013), k=.045, start=3); X = stuff(); X['vane'] = mat('vane', (.17, .125, .095), .8); X['jin'] = mat('jin', (.33, .022, .018), .55, vary=.55, scale=26, sheen=.5, col2=(.58, .33, .09)); sky([(-.05, (.012, .006, .006)), (1, (.006, .004, .006))], 1); land(-12, 12, -5, 26, 4, 4, lambda x, y: 0, mat('floor', (.055, .026, .019), .22, vary=.35, scale=1.1, bump=.1, bscale=5, coat=.3), False)
    [lathe([(.40, 0), (.42, .10), (.30, .18), (.27, .24), (.265, 6.2)], X['red'], (s * 2.5 + .9, y, 0), 40) for s in (-1, 1) for y in (2.2, 5.6, 9.0, 12.4)]; [box(-3, 5, y - .16, y + .16, 4.5, 4.95, X['wood'], .02) for y in (2.2, 5.6, 9.0, 12.4)]; box(-9, 11, 15.4, 15.6, 0, 6, X['dark'], 0); box(-9, 11, -4, 16, 6.0, 6.2, X['dark'], 0)
    cl = mat('curtain', (.13, .010, .010), .85, vary=.2, scale=2, sheen=.4)
    for s in (-1, 1): land(0, 1, 0, 1, 60, 24, lambda x, y: 0, cl); o = since(count() - 1)[0]; [setattr(v, 'co', (.9 + s * (2.1 - (1.35 - 1.0 * math.sin(math.pi * min(1, v.co.y * 1.25)) ** 1) * v.co.x), 9.2 + .10 * math.sin(v.co.x * 38), 4.5 - 4.4 * v.co.y)) for v in o.data.vertices]
    for k, (y, z, w) in enumerate(((8.2, .75, 1.9), (9.6, 1.25, 1.7), (11.0, 1.75, 1.5))):      # 一层层供案，牌位没有写字
        box(.9 - w, .9 + w, y - .30, y + .30, z - .08, z, X['lac'], .01); box(.9 - w + .04, .9 + w - .04, y - .27, y + .27, 0, z - .08, X['wood'], .01); n = 9 - k * 2
        for i in range(n):
            x = .9 + (i - (n - 1) / 2) * w * 2 / n
            if k and i % 2 == 0: n0 = count(); box(-.09, .09, -.02, .02, .05, .50, X['lac'], .015); box(-.065, .065, -.028, -.018, .10, .44, X['gold'], .005); box(-.13, .13, -.05, .05, 0, .06, X['lac'], .01); group(since(n0), at(x, y + .05, z, 0, 1.15 if i == n // 2 else .95))
            else: lathe([(0, 0), (.05, 0), (.012, .02), (.012, .07), (.034, .09), (0, .09)], X['bronze'], (x, y - .10, z), 24); candle(X, at(x, y - .10, z + .088), .17, 3.6 if i % 2 == 0 else 0, r=.016)
    # 最前面一张小案：三支箭
    box(.35, 1.45, 4.35, 4.85, .70, .76, X['lac'], .01); [box(x, x + .06, y, y + .06, 0, .70, X['lac'], .01) for x in (.38, 1.36) for y in (4.38, 4.76)]; [box(x - .02, x + .02, 4.50, 4.70, .76, .93, X['gold'], .008) for x in (.60, 1.22)]; [arrow(X, at(.48, 4.53 + i * .06, .945, 0, 1.12), i + 1) for i in range(3)]
    for x, y in ((-.55, 4.4), (2.35, 4.4), (-.75, 1.2), (2.7, 6.6)): lathe([(0, 0), (.16, 0), (.15, .03), (.03, .06), (.022, 1.05), (.09, 1.10), (.10, 1.13), (0, 1.12)], X['bronze'], (x, y, 0), 30); candle(X, at(x, y, 1.12), .20, 14, r=.022)
    f = join(folk({**X, 'robe': [mat('rb', (.030, .010, .010), .9)], 'skin': X['dark'], 'pack': X['dark']}, 1.74, True, None, .06, 2, 44) + [tube([(-.09, s * .03, 1.60), (-.13, s * .05, 1.48), (-.12, s * .06, 1.36)], [.012, .018, .010], X["dark"], 3) for s in (-1, 1)]); put(f, at(.92, 2.75, 0, 90)); lamp('SPOT', (-1.4, .2, 3.2), (.9, 2.8, 1.0), 60, (1, .55, .30), .3, 40); cam((-.55, -2.1, 1.25), (.42, 6, 1.55), 27)

def march():
    reset(); art3d.FOG.update(c=(.56, .25, .13), k=.021, start=8); X = stuff(); X.update(robes([(.060, .026, .018), (.045, .032, .026), (.070, .036, .020)], (.13, .07, .04))); X['horse'] = [mat('h0', (.045, .024, .016), .8), mat('h1', (.030, .020, .016), .8), mat('h2', (.075, .042, .026), .8)]; X['vane'] = mat('vane', (.30, .22, .15), .8); X['jin'] = mat('jin', (.42, .026, .018), .55, vary=.4, scale=40, sheen=.5, col2=(.60, .26, .07)); X['b0'] = mat('b0', (.26, .022, .014), .9); X['b1'] = mat('b1', (.055, .030, .026), .9)
    sky([(-.05, (.98, .46, .20)), (.05, (1.0, .52, .24)), (.16, (.80, .38, .22)), (.36, (.40, .22, .22)), (.8, (.13, .10, .16))], 1, .8, ((.46, .19, .13), .75)); H = lambda x, y: .16 * fbm(x * .14, y * .14) + .05 * fbm(x * .8, y * .8) + .015 * fbm(x * 3, y * 3); land(-70, 70, -8, 130, 420, 420, H, mat('g', (.150, .078, .045), .97, vary=.4, scale=.5, bump=1, bscale=5)); land(-400, 400, 150, 420, 160, 50, lambda x, y: -8 + 34 * max(0, .42 + .9 * fbm(x * .008, y * .008, 6)) * K(y, 150, 260), mat('far', (.20, .085, .055), 1)); r = random.Random(7)
    def bag(): group(pouch(X, at(0, 0, 0, 0, 1.25)), at(-.25, .05, 1.42, 0, 1, ry=-82)); q = [arrow(X, at(0, 0, 0, 0, 1.05), k + 1) for k in range(3)]; [group(a, at(-.40 + .02 * k, -.06 + .04 * k, 2.52 + .02 * k, 0, 1, ry=66 + 4 * k)) for k, a in enumerate(q)]
    steed(X, at(2.5, 6.6, H(2.5, 6.6), 28, 1.06), True, 3, bag); kinds = [join(steed(X, Matrix.Identity(4), True, i)) for i in range(6)]; n = 0
    for i in range(64):
        d = 3.6 + i * .62 + r.uniform(-.3, .3); s = r.uniform(-1, 1) * (1.6 + d * .11); x = 2.5 - d * math.cos(D(28)) - s * math.sin(D(28)) + d * .02; y = 9.2 + d * .55 + s * math.cos(D(28)) * 1.2; put(kinds[r.randrange(6)], at(x, y, H(x, y), 24 + r.uniform(-9, 9), r.uniform(.95, 1.05))); n += 1
        if i % 7 == 3: banner(X, at(x, y, 1.2, 160, 1.0), 4.2, 'b%d' % (i % 2), i)
        elif r.random() < .6: tube([(x + .1, y, 1.3), (x + .1 + r.uniform(-.25, .1), y, 4.0)], .020, X['wood'], 1, 2)
    L = [[(x, y, H(x, y)), (x + r.uniform(-.05, .02), y, H(x, y) + h * .6), (x - r.uniform(.05, .2), y, H(x, y) + h)] for x, y, h in [(r.uniform(-12, 14), r.uniform(-5, 6) , r.uniform(.05, .26)) for _ in range(4200)]]; strands(L, .006, mat('gr', (.24, .135, .062), .95), 0)
    lamp('SUN', (0, 0, 30), (-7, -9, 27.2), 3.0, (1, .60, .32), .03); lamp('AREA', (0, -4, 4), (2.4, 6.6, 1.5), 150, (.70, .70, .95), 3); cam((.2, -1.6, 1.15), (.95, 8, 2.05), 30)

def stage():
    reset(); art3d.FOG.update(c=None); X = stuff(); sky([(-.05, (.014, .009, .010)), (1, (.012, .009, .012))], 1); rug = mat('rug', (.23, .022, .018), .95, vary=.3, scale=12, bump=.8, bscale=150); box(-4, 5, -2, 5, -.05, 0, X['wood'], 0); box(-2, 3.6, -1.0, 2.6, 0, .012, rug, .004)
    cl = mat('curtain', (.21, .018, .014), .82, vary=.2, scale=2, sheen=.5); mesh([(-4 + i * .02, 3.2 + .075 * math.sin(i * .19) + .03 * math.sin(i * .071), z) for z in (0, 3.4) for i in range(451)], [(i, i + 1, 452 + i, 451 + i) for i in range(450)], cl, True)
    # 妆台：铜镜、粉盒、笔
    T = .62; box(-.10, 1.35, .10, .72, T - .045, T, X['lac'], .01); [box(x, x + .06, y, y + .06, 0, T - .04, X['lac'], .01) for x in (-.06, 1.25) for y in (.13, .63)]; n0 = count(); lathe([(0, 0), (.205, 0), (.212, .008), (.212, .020), (.196, .020), (.190, .012), (0, .012)], X['bronze'], seg=80); lathe([(0, .0125), (.189, .0125)], mat('mirror', (.80, .60, .36), .05, 1), seg=80); group(since(n0), at(.62, .55, T + .255, 0, 1, rx=78)); [tube([(.62 + s * .16, .60, T), (.62 + s * .09, .62, T + .20), (.62, .64, T + .40)], .011, X['gold'], 3) for s in (-1, 1)]
    pw = mat('powder', (.78, .72, .66), .95, bump=.4, bscale=60); lathe([(0, 0), (.062, 0), (.066, .010), (.066, .032), (.060, .032), (.058, .010), (0, .010)], X['red'], (.20, .27, T), 50); lathe([(0, .030), (.030, .028), (.057, .020)], pw, (.20, .27, T), 40); lathe([(0, 0), (.066, 0), (.068, .020), (.050, .030), (0, .032)], X['red'], (.345, .36, T), 50); lathe([(0, 0), (.045, 0), (.048, .022), (.042, .022), (.040, .008), (0, .008)], X['bronze'], (1.05, .27, T), 40); lathe([(0, .014), (.040, .014)], X['ink'], (1.05, .27, T), 30); tube([(.72, .20, T + .007), (.98, .245, T + .026)], .0050, X['bamboo'], 3, 2); lathe([(.0045, 0), (.0075, .012), (.005, .030), (0, .042)], X['ink'], seg=12); group([since(count() - 1)[0]], at(.982, .245, T + .026, 9, 1, ry=94)); r = random.Random(3); [ball((.20 + r.gauss(0, .085), .22 + r.gauss(0, .05), T + .0006), (r.uniform(.001, .0045), r.uniform(.001, .004), .0008), pw, None, 6) for _ in range(170)]
    # 戏衣挂在架子上，没有人
    sx, sy = 1.95, 1.75; tube([(sx - .75, sy, 1.62), (sx + .75, sy, 1.62)], .022, X['lac'], 3, 2); [tube([(sx + s * .66, sy, 0), (sx + s * .66, sy, 1.62)], .024, X['lac'], 3, 2) for s in (-1, 1)]; robe = mat('robe', (.36, .215, .070), .60, vary=.4, scale=5, bump=.3, bscale=180, sheen=.4, col2=(.46, .30, .11)); hem = mat('hem', (.26, .025, .018), .6)
    N, Q = 90, 40; P = []
    for j in range(Q + 1):
        for i in range(N + 1): u = i / N * 2 - 1; v = j / Q; wd = .30 + .10 * v if v > .30 else .62 - .75 * max(0, v - .06); P.append((sx + u * wd, sy - .045 - .035 * math.sin(u * 13 + v * 2) * v - .03 * (1 - abs(u)), 1.64 - v * 1.36 - .05 * abs(u) ** 2 * (v < .3)))
    solid(mesh(P, [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(Q) for i in range(N)], robe, True), .012); box(sx - .40, sx + .40, sy - .115, sy - .075, .27, .35, hem, .01); [box(sx + s * .045 - .03, sx + s * .045 + .03, sy - .122, sy - .080, .35, 1.62, hem, .008) for s in (-1, 1)]
    n0 = count(); lathe([(0, 0), (.23, 0), (.26, .06), (.27, .14), (.26, .22), (.23, .28), (0, .28)], X['red'], seg=60); lathe([(0, .283), (.225, .283), (.238, .272)], mat('skin', (.52, .40, .27), .7, vary=.2, scale=4), seg=60); [ball((.236 * math.cos(a), .236 * math.sin(a), .262), .011, X['gold'], None, 8) for a in [i / 26 * math.tau for i in range(26)]]; group(since(n0), at(-.62, 1.35, .20, 20, 1.15)); [tube([(-.62 + .22 * math.cos(a), 1.35 + .22 * math.sin(a), 0), (-.62 + .20 * math.cos(a), 1.35 + .20 * math.sin(a), .24)], .016, X['lac'], 2, 2) for a in (0, 2.1, 4.2)]      # 鼓
    for x, y, z, e in ((-.02, .62, T, 6), (1.28, .58, T, 6)): lathe([(0, 0), (.05, 0), (.012, .02), (.012, .09), (.034, .11), (0, .11)], X['gold'], (x, y, z), 30); candle(X, at(x, y, z + .108), .13, e, r=.012)
    lamp('SPOT', (2.6, -1.2, 2.9), (1.9, 1.8, .9), 95, (1, .74, .46), .1, 44); lamp('AREA', (-1.8, -1.2, 2.4), (.4, .6, .5), 14, (.80, .50, .48), .8); cam((.26, -1.42, 1.28), (.60, 1.0, .90), 29, (.6, .4, .75), 5)

def city(n):
    reset(); art3d.FOG.update(c=(.030, .034, .052), k=.0065, start=18); X = stuff(); sky([(-.05, (.050, .050, .070)), (.06, (.048, .052, .078)), (.3, (.018, .022, .042)), (1, (.004, .006, .018))], 1, 1.7, ((.075, .070, .090), .4)); land(-140, 140, -10, 240, 8, 8, lambda x, y: 0, mat('g', (.040, .032, .026), .9, vary=.4, scale=.4, bump=.6, bscale=3), False); r = random.Random(11)
    def house(w, d, h):
        n0 = count(); box(-w, w, -d, d, 0, h, X['wall'], .02); [box(x - .07, x + .07, -d - .05, -d + .05, 0, h, X['wood'], .01) for x in [-w + 2 * w * i / 4 for i in range(5)]]; N = 8; R = 1.35 * d; P = lambda t, s: (s * (d + .75) * (1 - t), h - .10 + R * t ** 1.35 * .78)
        for s in (-1, 1): V = [(x, *P(j / N, s)) for j in range(N + 1) for x in (-w - .55, w + .55)]; solid(mesh(V, [(j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2) for j in range(N)], X['tile'], True), .10); [tube([(x, y, z + .03) for y, z in [P(j / N, s) for j in range(0, N + 1, 2)]], .055, X['tile'], 0) for x in [-w - .5 + k * .34 for k in range(int((2 * w + 1.0) / .34) + 1)]]
        box(-w - .6, w + .6, -.14, .14, h - .10 + R * .78, h + .22 + R * .78, X['tile'], .03); return join(since(n0))
    ks = [house(3.6, 2.2, 2.6), house(4.8, 2.5, 2.9), house(2.8, 2.0, 2.4)]; lanes = []
    for j in range(15):
        y = 9 + j * 8.4; x = -70 + r.uniform(0, 5)
        while x < 78:
            k = r.randrange(3); w = (3.6, 4.8, 2.8)[k]; x += w; (abs(x - 5 - .06 * y) > 3.4 + w * .6) and put(ks[k], at(x, y + r.uniform(-.7, .7), 0, r.uniform(-3, 3) + (180 if r.random() < .5 else 0), r.uniform(.92, 1.1))); x += w + r.uniform(1.0, 2.4)
        lanes.append(y + 4.2)
    gate(X, at(9, 140, 0, 0, 1.75), 0); fire = glow('fire', (1, .36, .07), 9); q = random.Random(4); pts = [(7.0, 26.0)] if n == 1 else [(7.0, 26.0)] + [(q.uniform(-34, 44), lanes[q.randrange(len(lanes))] + q.uniform(-1, 1)) for _ in range(46)] + [(5 + .06 * y + q.uniform(-1.6, 1.6), y) for y in [20 + 5.5 * i for i in range(20)]]
    for i, (x, y) in enumerate(pts):
        near = y < 60; lathe([(0, 0), (.10, .06), (.12, .18), (.05, .42), (0, .60)], fire, (x, y, 2.0), 10); tube([(x, y, .9), (x, y, 2.05)], .04, X['wood'], 1, 2); lamp('POINT', (x, y - .1, 2.5), e=(620 if n == 1 else 300) * (1 if near else 2.2), c=(1, .42, .13), size=.3)
        if near: put(bpy.data.meshes.get('man') or [setattr(m := join(folk({**X, 'robe': [X['dark']], 'skin': X['dark'], 'pack': X['dark']}, 1.7, False, None, .12, 2)), 'name', 'man'), m][1], at(x - .3, y, 0, q.uniform(0, 360)))
    if n > 1:      # 有几处房子烧起来了
        for x, y, s in ((-16, 58, 1.0), (27, 76, 1.3), (-2, 108, 1.5)): [lathe([(0, 0), (.5, .3), (.6, .9), (.25, 2.0), (0, 2.9)], glow('blaze%d' % (x * 9 + k), (1, .30, .05), 5), (x + r.uniform(-2.4, 2.4) * s, y, 2.8 + r.uniform(-.4, .8)), 8, (s, .6, 1)) for k in range(7)]; lamp('POINT', (x, y - 1.5, 7), e=9000 * s, c=(1, .36, .10), size=1.5)
    lamp('SUN', (0, 0, 40), (16, -12, 22), .22, (.60, .72, 1), .02); cam((2.0, -9, 9.4), (6.0, 60, 2.2), 30)

def hair():
    reset(); X = stuff(); sky([(-.05, (.10, .11, .13)), (1, (.12, .135, .16))], 1); e = mat('earth', (.105, .080, .062), .95, vary=.45, scale=1.8, bump=1, bscale=11); H = lambda x, y: .030 * fbm(x * 1.7, y * 1.7) + .010 * fbm(x * 6, y * 6) + .004 * fbm(x * 19, y * 19); land(-2.6, 3, -1.6, 3.2, 460, 400, H, e); r = random.Random(5); hm = mat('hm', (.016, .012, .011), .30, sheen=.15)
    spots = [(.24, .10, 14, 1.0), (.66, .34, -20, .95), (-.10, .48, 38, .9), (.98, .02, 70, .85), (.36, .82, 4, .95), (1.16, .62, -38, .9), (-.42, .94, 24, .9), (.92, 1.12, 18, .9), (.18, 1.40, -14, .9)]
    for x0, y0, a, s in spots:      # 一绺一绺，用绳扎着，发梢散开
        L = []; b1, b2, ph = r.uniform(-1, 1), r.uniform(-1.4, 1.4), r.uniform(0, 6); c, z = math.cos(D(a)), math.sin(D(a))
        for i in range(900):
            u, v, ln, k1, k2 = max(-2.2, min(2.2, r.gauss(0, 1))), abs(r.gauss(0, 1)), r.uniform(.74, 1.06) if r.random() < .8 else r.uniform(.4, .8), r.gauss(0, 1), r.uniform(0, 6); P = []
            for j in range(-3, 16):
                t = j / 15 * ln; w = .0055 + .0245 * K(t, 0, .45) + .030 * max(0, t - .45) ** 1.2 if t > 0 else .0055 + .05 * -t; X_ = (t * .50 - .08) * s; Y_ = (b1 * .16 * t * t + b2 * .10 * t ** 3 + .018 * math.sin(t * 6 + ph)) * s + (u * w + .006 * k1 * t * math.sin(t * 9 + k2)) * s; gx, gy = x0 + X_ * c - Y_ * z, y0 + X_ * z + Y_ * c; P.append((gx, gy, H(gx, gy) + .003 + .0085 * v * (.4 + min(1, w / .02)) * (1 - .55 * max(0, t))))
            L.append(P)
        strands(L, .00055, hm, 0); gx, gy = x0 - .078 * s * c, y0 - .078 * s * z; [tube([(gx + k * .0036 * c - .0105 * math.cos(b) * z, gy + k * .0036 * z + .0105 * math.cos(b) * c, H(gx, gy) + .008 + .010 * math.sin(b)) for b in [q / 12 * math.tau for q in range(13)]], .0018, X['red'], 1) for k in (-1, 0, 1)]
    n0 = count(); mesh([(0, -.014, 0), (.20, -.013, 0), (.265, .008, 0), (.20, .012, 0), (0, .012, 0), (0, .012, .004), (.20, .012, .004), (.262, .008, .002)], [(0, 1, 2, 3, 4), (0, 5, 6, 1), (1, 6, 7, 2), (4, 5, 0), (3, 6, 5, 4), (3, 2, 7, 6)], X['iron']); box(-.012, .002, -.024, .024, -.008, .010, X['gold'], .003); tube([(-.125, 0, .001), (-.01, 0, .001)], [.012, .0125], X['wood'], 4, 2); [tube([(-.118 + k * .010, .0128 * math.cos(b), .001 + .0128 * math.sin(b)) for b in [q * .53 for q in range(13)]], .0012, X['cord'], 1) for k in range(10)]; group(since(n0), at(.50, -.13, H(.5, -.13) + .020, 158, 1.15, ry=2))
    L = [[(x, y, H(x, y)), (x + a * .4, y + b * .3, H(x, y) + h * .7), (x + a, y + b, H(x, y) + h)] for x, y, a, b, h in [(r.uniform(-1.8, 2.4), r.uniform(-.5, 2.8), r.uniform(-.05, .07), r.uniform(-.03, .03), r.uniform(.02, .09)) for _ in range(2600)]]; strands(L, .0010, mat('gr', (.27, .215, .115), .95, vary=.3, scale=6), 0); [ball((x, y, H(x, y)), (r.uniform(.004, .020), r.uniform(.004, .016), r.uniform(.003, .010)), e, (0, 0, r.random() * 3), 8) for x, y in [(r.uniform(-1.6, 2.3), r.uniform(-.7, 2.4)) for _ in range(300)]]
    lamp('AREA', (-1.8, 2.5, 1.5), (.4, .3, 0), 74, (1, .74, .56), .4); lamp('AREA', (2.2, -1.2, 1.9), (.4, .3, 0), 16, (.62, .74, 1), .9); cam((.24, -.98, .80), (.40, .42, .0), 33, (.45, .10, 0), 4)

W = dict(arrows=lambda: table(False), dust=lambda: table(True), temple=temple, march=march, stage=stage, one=lambda: city(1), fires=lambda: city(9), hair=hair); EXP = dict(arrows=.5, dust=.5, temple=1.75, stage=.6, one=.95, fires=.7, hair=.4, march=.1)
for k in NAMES: W[k](); render(f'{OUT}/{k}.png', spp=SPP, pct=PCT, exposure=EXP.get(k, 0)); print('画好', k)
