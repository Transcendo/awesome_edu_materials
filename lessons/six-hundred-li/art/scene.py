# 《屈原列传》的画面：Blender -b -P scene.py -- 输出目录 画面名[,画面名] [采样] [缩放百分比]
#   draft 没写完的草稿，墙上两个影子；herb 淤泥里长出来的香草；long 六百里长的卷；short 六里长的卷；
#   guan 武关开着；shut 武关关上；river 江滨，一个人；river0 江滨，没有人
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../tools'))
from art3d import *
import art3d
OUT, NAMES, SPP, PCT = args()
MIST = [(.040, .058, .050), (.060, .072, .058), (.050, .050, .046), (.030, .045, .042)]
def stuff(): return dict(bamboo=mat('bamboo', (.40, .285, .125), .5, vary=.28, scale=30, bump=.15, bscale=90), cord=mat('cord', (.20, .05, .03), .8), ink=mat('ink', (.012, .012, .011), .7), wood=mat('wood', (.070, .042, .026), .55, vary=.4, scale=6, bump=.4, bscale=22, stretch=(1, 8, 8)), lac=mat('lac', (.012, .010, .009), .22, coat=.4), bronze=mat('bronze', (.17, .16, .09), .42, .9, vary=.5, scale=16, bump=.2), wall=mat('wall', (.20, .185, .145), .97, vary=.25, scale=1.4, bump=.7, bscale=16), silk=mat('silk', (.60, .56, .42), .6, vary=.14, scale=3, bump=.2, bscale=260, sheen=.2), dark=mat('dk', (.010, .011, .010), .9), tile=mat('tile', (.055, .062, .060), .8, vary=.3, scale=4, bump=.3))

def draft():
    reset(); X = stuff(); X.update(robes([(.02, .02, .02)])); sky([(-.05, (.010, .016, .017)), (1, (.010, .016, .018))], 1); box(-4, 5, -2, 3.5, -.05, 0, X['wood'], 0); w = mat('plaster', (.34, .31, .235), .97, vary=.16, scale=1.1, bump=.45, bscale=14); box(-5, 6, 2.6, 2.8, 0, 3.6, w, 0); [box(x - .11, x + .11, 2.48, 2.66, 0, 3.6, X['wood'], .01) for x in (-2.05, 3.1)]
    T = .32; box(-.62, .86, -.34, .34, T - .035, T, X['lac'], .008); [box(x, x + .05, -.30, .30, 0, T - .03, X['lac'], .01) for x in (-.56, .75)]
    group(slips(X, 34, ink=20, seed=3), at(-.24, -.05, T + .001, 5, 1.12)); group(slips(X, 3, roll=True, seed=9), at(.52, .19, T + .001, 74, .9)); r = random.Random(3)
    for i in range(5): group(slips(X, 1, roll=False, seed=20 + i), at(-.47 + .012 * i + r.uniform(-.01, .01), -.03 + r.uniform(-.02, .02), T + .001 + .003 * (i % 2), 80 + r.uniform(-9, 9), 1.1))      # 还没写的几支
    n0 = count(); tube([(0, 0, .006), (.21, 0, .008)], .0042, X['bamboo'], 3, 2); lathe([(.0036, 0), (.0052, .010), (.0040, .024), (0, .036)], X['ink'], seg=14); group([since(n0)[-1]], at(0, 0, .006, 0, 1, ry=-90)); group(since(n0), at(.13, -.24, T, 12))      # 笔
    # 灯：高脚铜豆
    n0 = count(); lathe([(0, 0), (.062, 0), (.058, .010), (.016, .026), (.011, .10), (.013, .16), (.060, .185), (.066, .205), (.060, .205), (.052, .190), (0, .188)], X['bronze']); lathe([(0, .196), (.054, .196)], mat('oil', (.20, .11, .03), .08, coat=.5)); lathe([(0, .196), (.006, .204), (.0085, .216), (.005, .238), (0, .258)], glow('flame', (1, .52, .16), 26), (.040, 0, 0), 16); group(since(n0), at(.63, -.12, T, 160, 1.15)); lamp('POINT', (.585, -.13, T + .28), e=8, c=(1, .55, .22), size=.012)
    # 两个人只有影子：站在灯和墙之间，镜头看不见
    for x, y, s, d, seed in ((-.02, 1.80, .98, 25, 0), (1.22, 1.90, 1.02, 172, 0)):
        for o in group(folk(X, 1.74, True, None, .05, seed), at(x, y, -.05, d, s)): o.visible_camera = False
    a = tube([(1.12, 1.87, 1.32), (.80, 1.77, 1.13), (.52, 1.71, 1.06)], [.085, .070, .040], X['dark'], 3); b = [tube([(.53, 1.71, 1.06), (.43, 1.71, 1.055 + .022 * k), (.37, 1.71, 1.04 + .030 * k)], [.018, .014, .008], X['dark'], 2) for k in (-1, 0, 1)]
    for o in [a] + b: o.visible_camera = False
    k = lamp('SPOT', (.66, -1.5, .98), (.60, 2.6, 1.35), 170, (1, .60, .28), .03, 80); lamp('AREA', (-2.6, -1.0, 2.5), (0, 0, .3), 9, (.42, .66, .66), 1); cam((.02, -1.72, 1.04), (.18, .9, .70), 30, (.1, -.05, .32), 4)

def herb():
    reset(); art3d.FOG.update(c=(.42, .52, .48), k=.075, start=2.6); X = stuff(); sky([(-.05, (.46, .56, .52)), (.12, (.55, .63, .57)), (.6, (.30, .42, .42))], 1, 1.1); mud = mat('mud', (.060, .044, .027), .50, vary=.45, scale=2, bump=.6, bscale=12, coat=.12); H = lambda x, y: .07 * fbm(x * 1.3, y * 1.3) + .022 * fbm(x * 5, y * 5) + .006 * fbm(x * 16, y * 16) - .02; land(-4, 5, -1.6, 9, 380, 420, H, mud); water = mat('water', (.05, .07, .065), .04, coat=.6); land(-40, 40, -2, 80, 4, 4, lambda x, y: -.035, water, False)
    stem = mat('stem', (.20, .16, .10), .6, col2=(.17, .22, .10), scale=6); leaf = mat('leaf', (.055, .115, .050), .45, col2=(.11, .19, .075), scale=9, bump=.15, sss=.1); fl = mat('fl', (.62, .46, .50), .8, col2=(.78, .68, .68), scale=30, sss=.3); r = random.Random(8)
    def blade(p, d, L, w, droop):      # 一片叶：两头尖，中间一条折
        N = 12; side = Vector((-d.y, d.x, 0)).normalized(); V = []; F = []
        for i in range(N + 1):
            t = i / N; c = p + d * (L * t) + Vector((0, 0, L * (.55 * t - droop * 1.3 * t * t))); b = w * math.sin(math.pi * min(1, t * 1.02 + .02)) ** .8 * (1 - .45 * t) + .0004; z = Vector((0, 0, b * .55)); V += [tuple(c - side * b + z), tuple(c), tuple(c + side * b + z)]
        for i in range(N): F += [(i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3), (i * 3 + 1, i * 3 + 2, i * 3 + 5, i * 3 + 4)]
        mesh(V, F, leaf, True)
    for k, (x, y, h) in enumerate([(.42, .10, .74), (.30, .22, .60), (.56, .24, .66), (.47, -.04, .44), (.66, .02, .36), (.24, .02, .34), (.95, .95, .62), (1.12, 1.1, .5), (-.75, 1.9, .6), (1.9, 2.2, .7), (-1.6, 3.2, .7), (.6, 3.6, .6)]):
        z0 = H(x, y) - .02; lx, ly = r.uniform(-.09, .09), r.uniform(-.04, .04); P = lambda t: Vector((x + lx * t * t, y + ly * t * t, z0 + h * t)); tube([P(i / 6) for i in range(7)], [.0062 * (1 - .55 * i / 6) for i in range(7)], stem, 3); a0 = r.uniform(0, 3)
        for j in range(3, 11):
            t = j / 11.4; a = a0 + j * 1.571 + r.uniform(-.2, .2)
            for s in (0, math.pi): blade(P(t), Vector((math.cos(a + s), math.sin(a + s), 0)), .155 * (1.15 - .65 * t) * h / .62, .034 * (1.1 - .4 * t), r.uniform(.25, .50))
        for q in range(46):      # 顶上一簇簇细碎的花
            a = r.uniform(0, 6.28); d = .062 * math.sqrt(r.random()) * h / .62; c = P(1) + Vector((d * math.cos(a), d * math.sin(a), .030 + .02 * r.random() - d * .25)); tube([P(.96), c], .0012, stem, 1, 2); [ball(tuple(c + Vector((r.uniform(-.005, .005), r.uniform(-.005, .005), r.uniform(0, .010)))), (.0036, .0036, .0062), fl, None, 6) for _ in range(3)]
    for i in range(44): x, y = r.uniform(-2, 3), r.uniform(-.6, 2.5); ball((x, y, H(x, y)), (r.uniform(.01, .05), r.uniform(.01, .04), r.uniform(.006, .02)), mud, None, 10)
    lamp('SUN', (0, 0, 9), (5, -7, 0), 2.6, (1, .90, .72), .06); lamp('AREA', (-1.4, -1, 1.5), (.4, 0, .3), 12, (.75, .92, .90), 1); cam((-.10, -1.42, .42), (.14, .3, .40), 34, (.42, .08, .4), 2.2)

def hall(short):
    reset(); art3d.FOG.update(c=(.045, .062, .060), k=.030, start=7); X = stuff(); sky([(-.05, (.05, .07, .07)), (1, (.03, .045, .05))], 1); fl = mat('floor', (.028, .030, .027), .24, vary=.4, scale=.8, bump=.12, bscale=4, coat=.3); land(-30, 30, -6, 90, 6, 6, lambda x, y: 0, fl, False); box(-14, 14, -4, 90, 9.2, 9.5, X['dark'], 0)
    col = mat('col', (.085, .020, .014), .32, vary=.25, scale=2, coat=.3)
    for i in range(11): y = 2.5 + i * 5.2; [lathe([(.60, 0), (.62, .12), (.46, .22), (.44, .3), (.43, 9.2)], col, (s * 3.9 + .75, y, 0), 40) for s in (-1, 1)]; [box(s * 3.9 + .75 - .5, s * 3.9 + .75 + .5, y - .5, y + .5, 0, .10, X['wall'], .02) for s in (-1, 1)]
    cy = mat('cloth', (.055, .10, .09), .85, vary=.25, scale=1, sheen=.3)
    L = 1.5 if short else 58; Y0 = .55; WD = .52; cx = 1.02; N = 60 if short else 700; z = lambda y, v: .012 + (.16 * max(0, 1 - (y - Y0) / .16) ** 2) + .004 * fbm(y * 1.2, v * 2) + (.12 * max(0, (y - Y0 - L + .2) / .2) ** 2 if short else 0)
    V = [(cx + (j / 10 - .5) * WD * 2 + .05 * math.sin(y * .22) * 0, y, z(y, j / 10)) for i in range(N + 1) for y in [Y0 + L * (i / N) ** (1 if short else 1.6)] for j in range(11)]; mesh(V, [(i * 11 + j, i * 11 + j + 1, (i + 1) * 11 + j + 1, (i + 1) * 11 + j) for i in range(N) for j in range(10)], X['silk'], True)
    r = random.Random(5); y = Y0 + .35      # 卷上画着山和水：几笔就够
    while y < Y0 + L - .3:
        g = 1 + (y - Y0) * .05; a = cx + r.uniform(-.34, .16)
        for q in range(3): w, h = r.uniform(.05, .13) * g, r.uniform(.05, .13) * g; o = r.uniform(-.06, .16); tube([(a + o - w, y, z(y, .5) + .003), (a + o - w * .3, y + h, z(y, .5) + .003), (a + o + w * .2, y + h * .7, z(y, .5) + .003), (a + o + w, y + .01, z(y, .5) + .003)], [.0025 * g, .0060 * g, .0045 * g, .002 * g], X['ink'], 1)
        y += r.uniform(.22, .42) * g
    for i in range(40 if not short else 4): t0 = Y0 + .2 + i * 1.4; tube([(cx - .40 + .10 * math.sin(t * .9), t, z(min(t, Y0 + L - .25), .5) + .003) for t in [min(t0 + k * .2, Y0 + L - .2) for k in range(8)]], .0035, X['ink'], 1)
    n0 = count(); tube([(cx - .60, Y0 - .03, .055), (cx + .60, Y0 - .03, .055)], .034, X['lac'], 4, 2); [ball((cx + s * .62, Y0 - .03, .055), (.032, .042, .042), X['bronze']) for s in (-1, 1)]
    if short: tube([(cx - .60, Y0 + L + .03, .055), (cx + .60, Y0 + L + .03, .055)], .030, X['lac'], 4, 2)
    for i in range(7): y = 4 + i * 8.4; lamp('AREA', (-8, y, 5), (.9, y + 1.5, 0), 420, (.62, .84, .82), 2.2)
    lamp('AREA', (3.4, -.6, 2.6), (1.0, 2.2, 0), 60, (1, .76, .46), .5); mesh([(-6, 66, 0), (8, 66, 0), (8, 66, 9), (-6, 66, 9)], [(0, 1, 2, 3)], glow('end', (.40, .56, .54), .8)); cam((.10, -2.3, 1.42), (.30, 5, .95), 24)

def guan(op):
    reset(); fc = (.36, .45, .43) if op else (.115, .150, .155); art3d.FOG.update(c=fc, k=.0125, start=14); X = stuff(); X['wall'] = mat('wall', (.150, .125, .088), .97, vary=.35, scale=.30, bump=1, bscale=3.4, stretch=(1, 1, 5)); X.update(robes([(.035, .032, .028), (.050, .036, .028)]))
    if op: sky([(-.05, (.46, .55, .51)), (.08, (.56, .62, .55)), (.3, (.38, .48, .48)), (1, (.18, .27, .30))], 1, 1, ((.62, .68, .62), .5))
    else: sky([(-.05, (.13, .165, .165)), (.1, (.145, .175, .18)), (1, (.035, .05, .065))], 1, 1, ((.06, .08, .085), .6))
    rock = mat('rock', (.085, .095, .075), .97, vary=.45, scale=.12, bump=1.2, bscale=1.5, col2=(.15, .155, .115)); road = mat('road', (.17, .150, .11), .97, vary=.3, scale=.5, bump=.8, bscale=5)
    H = lambda x, y: (K(abs(x - .4 * math.sin(y * .10)), 4.4 + .10 * abs(y - 16), 27) * 30 + 1.6 * K(abs(x), 2.8, 9) * (.5 + fbm(x * .20, y * .20)) + K(abs(x), 6, 16) * (13 * (.42 - abs(fbm(x * .07, y * .07, 3))) + 3.2 * (.3 - abs(fbm(x * .26, y * .26, 7))))) * (1 if y < 40 else 1.25) + .05 * fbm(x * 1.2, y * 1.2); land(-60, 60, -14, 110, 640, 520, H, rock); land(-3.4, 3.4, -14, 17, 60, 160, lambda x, y: H(x, y) + .03 - .5 * K(abs(x), 1.5 + .5 * fbm(y * .5, 2), 3.3), road)
    gate(X, at(0, 16, .15), 1 if op else 0); r = random.Random(3)
    bush = mat('bush', (.028, .046, .030), .95, vary=.5, scale=2); L = []      # 崖上的草木：一丛丛细枝
    for i in range(5200):
        x, y = r.choice([-1, 1]) * r.uniform(3.4, 30), r.uniform(-7, 46); z = H(x, y)
        if fbm(x * .22, y * .22, 5) < .10 or (abs(x) < 5 and y < -3): continue
        q = r.uniform(.25, .95) * (.55 if abs(x) < 6 else 1)
        for _ in range(11): a = r.uniform(0, 6.28); d = r.uniform(.1, .7) * q; L.append([(x, y, z - .05), (x + d * .5 * math.cos(a), y + d * .5 * math.sin(a), z + q * .7), (x + d * math.cos(a), y + d * math.sin(a), z + q * r.uniform(.7, 1.3))])
    strands(L, .022, bush, 0)
    if not op: box(-2, 2, 17.6, 17.7, 0, 5, X['dark'], 0)
    if op:      # 楚王的车，正往里走
        n0 = count(); m = X['robe'][1]; box(-.8, .8, -.7, .7, .75, .95, X['wood'], .02); box(-.62, .62, -.55, .55, .95, 1.6, m, .05); lathe([(0, 2.95), (.5, 2.9), (1.05, 2.72), (1.06, 2.68), (.5, 2.82), (0, 2.86)], mat('canopy', (.22, .045, .025), .8), seg=30); tube([(0, 0, 1.4), (0, 0, 2.9)], .03, X['wood'], 2, 2)
        for s in (-1, 1): tube([(s * .86, .72 * math.cos(a / 24 * math.tau), .72 + .72 * math.sin(a / 24 * math.tau)) for a in range(25)], .055, X['wood'], 2); [tube([(s * .86, 0, .72), (s * .86, .7 * math.cos(a * math.tau / 10), .72 + .7 * math.sin(a * math.tau / 10))], .02, X['wood'], 1, 2) for a in range(10)]
        ox = mat('horse', (.045, .032, .024), .8)
        for dx in (-.95, -.33, .33, .95): ball((dx, 2.6, 1.12), (.23, .72, .30), ox, seg=14); tube([(dx, 3.1, 1.3), (dx, 3.45, 1.75), (dx, 3.72, 1.72)], [.17, .13, .08], ox, 3); [tube([(dx + a, 2.6 + b, 1.0), (dx + a, 2.6 + b * 1.05, .0)], [.075, .045], ox, 2, 2) for a in (-.12, .12) for b in (-.48, .48)]
        c = join(since(n0)); put(c, at(.1, 11.4, .12, 1, .92)); [put(join(folk(X, 1.68, True, 2.5 if i % 2 else None, .06, [0, 2, 5, 6, 10][i % 5])), at(-.75 + 1.5 * (i % 2) + r.uniform(-.15, .15), 9.6 - i * .42, .10, 90)) for i in range(12)]; lamp('SUN', (0, 0, 30), (12, 16, 16), 1.7, (1, .88, .68), .08)
    else:      # 门关了，墙头一排矛
        for i in range(34): x = -15 + i * .92 + r.uniform(-.15, .15); (abs(x) > 5.4) and tube([(x, 16.9, 7.6), (x + r.uniform(-.06, .06), 16.9, 10.3 + r.uniform(-.15, .2))], .030, X['dark'], 1, 2)
        [(lamp('POINT', (s * 2.9, 15.6, 3.2), e=130, c=(1, .46, .15), size=.12), ball((s * 2.9, 15.75, 3.1), (.10, .10, .17), glow('torch', (1, .40, .09), 9), None, 12), tube([(s * 2.9, 16.4, 2.4), (s * 2.9, 15.75, 2.98)], .05, X['wood'], 2, 2)) for s in (-1, 1)]; lamp('SUN', (0, 0, 30), (9, 10, 6), .35, (.6, .8, 1), .05)
    cam((-2.6, -8.6, 2.3), (-1.5, 16, 5.0), 28)

def river(man):
    reset(); fc = (.50, .58, .55); art3d.FOG.update(c=fc, k=.0085, start=8); X = stuff(); X.update(robes([(.030, .034, .032)], skin=(.16, .11, .08))); sky([(-.05, (.60, .66, .60)), (.03, (.68, .71, .63)), (.14, (.52, .60, .57)), (.6, (.26, .36, .39))], 1, 1, ((.70, .74, .68), .35)); water = mat('water', (.10, .145, .138), .07, bump=.045, bscale=1.3, stretch=(.5, 2.2, 1), coat=.3); land(-500, 500, -8, 900, 6, 6, lambda x, y: 0, water, False)
    far = mat('hill', (.10, .15, .135), 1, vary=.25, scale=.03)
    for k, (y, h, sd) in enumerate(((150, 15, 1.2), (240, 30, 4.4), (380, 52, 8.1))): land(-420, 420, y, y + 110, 220, 24, lambda x, yy, y=y, h=h, sd=sd: -3 + h * max(0, .28 + fbm(x * .011, sd, yy * .004)) * K(yy, y, y + 50), far)
    mud = mat('mud', (.105, .094, .066), .92, vary=.35, scale=1, bump=.8, bscale=8); bank = lambda x, y: .62 * K(x + .35 * y - 1.0 * fbm(y * .22, 3), .2, 5.2) - .22 + .05 * fbm(x * .9, y * .9) + .015 * fbm(x * 4, y * 4) - .9 * K(y, 11, 22); land(-6, 26, -8, 24, 340, 320, bank, mud); r = random.Random(4); L = []; P = []
    for i in range(3400):      # 芦苇
        g = r.random(); x = (r.gauss(6.6, 1.7) if g < .55 else r.gauss(1.4, .7)); y = r.uniform(-3.2, 9) if g < .55 else r.uniform(-3.6, -1.5); z = bank(x, y)
        if z < -.14 or (abs(x - 3.0) < 1.0 and -2.0 < y < 7): continue
        h = r.uniform(.8, 2.1) * (1 if g < .55 else .5); w = r.uniform(.05, .34); L.append([(x, y, z - .05), (x + w * .15, y, z + h * .45), (x + w * .5, y, z + h * .8), (x + w, y, z + h)])
        if r.random() < .22: P.append([(x + w, y, z + h), (x + w * 1.25 + .05, y, z + h + .10), (x + w * 1.5 + .13, y, z + h + .09)])
        for q in range(2): a = r.choice([-1, 1]); t = r.uniform(.3, .75); L.append([(x + w * t * .5, y, z + h * t), (x + w * t * .5 + a * .13, y, z + h * t + .16), (x + w * t * .5 + a * .34, y, z + h * t + .07)])
    strands(L, .0085, mat('reed', (.135, .150, .080), .9, vary=.35, scale=.7, col2=(.23, .20, .11)), 0); strands(P, .034, mat('plume', (.42, .37, .30), .95), 0)
    if man:
        n0 = count(); folk(X, 1.72, False, None, .07, 2); ball((-.022, 0, 1.590), (.100, .094, .112), mat('hair', (.012, .012, .012), .8), None, 14); hr = bpy.data.materials['hair']; q = random.Random(2); strands([[(-.02 + .07 * math.cos(a), .075 * math.sin(a), 1.60), (-.09 + .06 * math.cos(a), .10 * math.sin(a), 1.42), (-.17 - q.uniform(0, .12), .13 * math.sin(a), 1.16 + q.uniform(-.1, .1))] for a in [q.uniform(0, 6.28) for _ in range(260)]], .006, hr, 0); lathe([(0, 1.66), (.07, 1.62), (.092, 1.55), (.07, 1.50)], hr, (-.015, 0, 0), 14); tube([(-.10, .18, 1.0), (-.25, .24, .72), (-.36, .24, .62)], [.10, .11, .03], X['robe'][0], 3)
        me = join(since(n0)); put(me, at(3.0, 5.2, bank(3.0, 5.2) - .03, 162, 1.02))
        n0 = count(); bt = mat('boat', (.045, .038, .028), .8); V = []      # 渔父的船
        for i in range(25): t = i / 24 * 2 - 1; w = .50 * (1 - t * t) ** .6 + .03; z = .30 + .34 * t * t; V += [(t * 2.5, -w, z), (t * 2.5, 0, z - .42 * (1 - t * t) - .06), (t * 2.5, w, z)]
        solid(mesh(V, [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(24) for j in (0, 1)], bt, True), .05); group(folk(X, 1.6, False, 3.1, .12, 2), at(-1.5, 0, .22, 0)); lathe([(0, 1.86), (.10, 1.80), (.36, 1.66), (.35, 1.65), (0, 1.80)], mat('hat', (.20, .16, .09), .9), (-1.42, 0, .1), 20); put(join(since(n0)), at(-2.4, 17, -.05, 8, 1.05))
    lamp('SUN', (0, 0, 40), (-18, -30, 20), 1.5, (1, .90, .72), .1); cam((-.9, -5.6, 1.72), (.55, 8, 1.72), 32)

W = dict(draft=draft, herb=herb, long=lambda: hall(False), short=lambda: hall(True), guan=lambda: guan(True), shut=lambda: guan(False), river=lambda: river(True), river0=lambda: river(False)); EXP = dict(draft=.5, herb=.1, long=.7, short=.7, shut=.9)
for k in NAMES: W[k](); render(f'{OUT}/{k}.png', spp=SPP, pct=PCT, exposure=EXP.get(k, 0)); print('画好', k)
