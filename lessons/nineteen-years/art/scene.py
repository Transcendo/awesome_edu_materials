# 《苏武传》的画面：Blender -b -P scene.py -- 输出目录 画面名[,画面名] [采样] [缩放百分比]
#   go 出使，一百多人翻过山梁；back 归来，跟着他的九个人；camp 夜里的营地；pit 坑和暗火；cellar 大窖；
#   lake 北海边，毛落尽的节；tuft1 tuft2 tuft3 三重旄（透明底，和 lake 同一个机位）；wine 李陵置酒；letter 雁足上的帛书
# 节的样子照《后汉书》李贤注：竹柄，长八尺，牦牛尾做的旄有三重。
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../tools'))
from art3d import *
import art3d
OUT, NAMES, SPP, PCT = args()

def staff(X, tufts=(0, 1, 2), pole=True, seed=1, wind=.10, n=230):      # 节：立在原点，高约 1.85 米
    n0 = count(); H = 1.85
    if pole:
        tube([(0, 0, 0), (.004, 0, H * .5), (0, .003, H)], [.0165, .0155, .0135], X['bamboo'], 5); [lathe([(.0150, z - .010), (.0195, z), (.0150, z + .010)], X['bamboo']) for z in (.18, .42, .68, .93, 1.17)]
        lathe([(0, H + .035), (.012, H + .03), (.021, H + .012), (.018, H - .006), (.0145, H - .03)], X['bronze'])
    for k in range(3):
        z = H - .10 - k * .235
        if pole: [lathe([(.0145, z + d - .010), (.0185, z + d), (.0145, z + d + .010)], X['cord']) for d in (-.012, .004)]
        if k in tufts:
            r = random.Random(seed * 10 + k); L = []
            for i in range(n):
                a = r.uniform(0, math.tau); q = r.uniform(.25, 1); ln = r.uniform(.15, .235); s = .030 * q + .016; w = wind * r.uniform(.6, 1.5)
                L.append([(.012 * math.cos(a), .012 * math.sin(a), z), (s * math.cos(a), s * math.sin(a), z - .012), (s * 1.25 * math.cos(a) + w * .18, s * 1.25 * math.sin(a), z - ln * .45), (s * 1.1 * math.cos(a + .2) + w * .62 + r.uniform(-.012, .012), s * 1.1 * math.sin(a + .2), z - ln * .8), (s * .8 * math.cos(a + .3) + w + r.uniform(-.02, .02), s * .8 * math.sin(a + .3), z - ln)])
            strands(L, .0021, X['hair']); lathe([(.0145, z + .006), (.026, z - .004), (.031, z - .020), (.018, z - .05)], X['cord'])
    return since(n0)
def stuff():
    return dict(bamboo=mat('bamboo', (.34, .215, .095), .48, vary=.35, scale=22, bump=.2, bscale=60), bronze=mat('bronze', (.33, .20, .075), .34, .95, vary=.4, scale=30, bump=.15), cord=mat('cord', (.30, .030, .018), .8, bump=.5, bscale=300), hair=mat('hair', (.34, .045, .024), .7, sheen=.3), wood=mat('wood', (.135, .072, .036), .62, vary=.4, scale=7, bump=.5, bscale=24, stretch=(1, 8, 8)), lac=mat('lac', (.010, .008, .007), .2, coat=.5), red=mat('red', (.24, .014, .010), .40, vary=.2, scale=12, coat=.15), felt=mat('felt', (.40, .345, .27), .97, vary=.22, scale=5, bump=.9, bscale=90, sheen=.25), iron=mat('iron', (.62, .62, .60), .30, 1, vary=.25, scale=22, bump=.06), fur=mat('fur', (.10, .062, .038), .9, vary=.4, scale=9, sheen=.4), silk=mat('silk', (.72, .62, .44), .55, vary=.12, scale=4, bump=.25, bscale=420, sheen=.25))

def cart(X):
    n0 = count(); box(-1.0, 1.0, -.55, .55, .78, .92, X['pack'], .02); box(-.92, .86, -.5, .5, .92, 1.45, X['robe'][1], .12); [lathe([(0, y - .05), (.10, y - .05), (.10, y + .05), (0, y + .05)], X['pack'], seg=12) for y in ()]
    for y in (-.66, .66):
        c = tube([(.72 * math.cos(a / 24 * math.tau), y, .72 + .72 * math.sin(a / 24 * math.tau)) for a in range(25)], .055, X['pack'], 2)
        for a in range(8): tube([(0, y, .72), (.70 * math.cos(a * math.tau / 8), y, .72 + .70 * math.sin(a * math.tau / 8))], .024, X['pack'], 1, 2)
    [tube([(.9, y, .84), (2.6, y * .8, .98)], .04, X['pack'], 2, 2) for y in (-.4, .4)]
    # 拉车的牛
    ball((2.55, 0, 1.0), (.78, .34, .42), X['ox'], seg=16); ball((3.28, 0, 1.02), (.30, .17, .20), X['ox'], (0, .5, 0), seg=12); [tube([(2.55 + dx, dy, .85), (2.55 + dx + .03, dy, .02)], [.10, .055], X['ox'], 2, 2) for dx in (-.5, .5) for dy in (-.18, .18)]; [tube([(3.22, dy * .4, 1.18), (3.28, dy, 1.34), (3.36, dy * .9, 1.44)], [.035, .025, .01], X['pack'], 2) for dy in (-.22, .22)]
    return since(n0)

def ridge_scene(back):
    reset(); fogc = (.52, .36, .26) if not back else (.60, .64, .70); art3d.FOG.update(c=fogc, k=.0045, start=20)
    if back: sky([(-.05, (.66, .69, .73)), (.03, (.74, .74, .74)), (.14, (.56, .62, .70)), (.5, (.30, .37, .47))], 1.0, .9, ((.80, .80, .79), .55))
    else: sky([(-.05, (.92, .44, .16)), (.03, (.98, .55, .22)), (.11, (.80, .46, .28)), (.24, (.40, .32, .36)), (.45, (.17, .19, .28)), (.8, (.08, .10, .18))], 1.0, .7, ((.34, .19, .17), .8))
    g = mat('g', (.70, .73, .78) if back else (.125, .088, .048), .95, vary=.16 if back else .4, scale=.22, bump=.9, bscale=1.9, col2=None if back else (.20, .145, .070)); far = mat('far', (.50, .55, .62) if back else (.12, .095, .075), 1, vary=.3, scale=.03)
    X = stuff(); X.update(robe=[mat('r%d' % i, c, .9) for i, c in enumerate([(.050, .036, .030), (.085, .050, .036), (.060, .052, .046), (.105, .062, .036), (.070, .034, .028)])], skin=mat('sk', (.22, .13, .08), .7), pack=mat('pk', (.075, .050, .030), .9), ox=mat('ox', (.055, .036, .026), .9))
    top = lambda x: 5.6 * math.exp(-((x - 12) / 34) ** 2) + 1.7 * math.exp(-((x + 26) / 17) ** 2) + .35 * fbm(x * .07, 3.1)
    H = lambda x, y: top(x) * math.exp(-(y / (8 if y < 0 else 15)) ** 2) + (.22 if back else .30) * fbm(x * .20, y * .20) + (-.018 * abs(y) if y < 0 else -.05 * y)
    land(-90, 90, -46, 40, 420, 190, H, g); land(-600, 600, 160, 520, 160, 60, lambda x, y: -14 + 34 * max(0, .55 + .9 * fbm(x * .006, y * .008, 4)) * K(y, 160, 340), far)
    if not back:      # 枯草
        r = random.Random(4); L = []
        for i in range(5200):
            x = r.uniform(-34, 34); y = -38 + 30 * r.random() ** 1.4; z = H(x, y); h = r.uniform(.12, .42) * (1 + .8 * max(0, fbm(x * .12, y * .12))); w = r.uniform(.05, .22); L.append([(x, y, z - .02), (x + w * .4, y, z + h * .6), (x + w, y + r.uniform(-.05, .05), z + h)])
        strands(L, .012, mat('gr', (.30, .205, .088), .95, vary=.3, scale=.4), 0)
    r = random.Random(12 if back else 8)
    if not back:
        kinds = [join(folk(X, 1.6 + .12 * (i % 3), i % 4 != 1, (2.6 if i % 5 == 0 else None), seed=i)) for i in range(9)]; cm = join(cart(X)); x = 27.0; k = 0; n = 0; n0 = count(); [None for _ in group(staff(X, n=60, wind=-.1), at(27.6, -.12, H(27.6, 0) + .0, 0, 1.55))]
        put(kinds[2], at(27.2, 0, H(27.2, 0) - .02, 0)); n = 1
        while n < 112:
            x -= r.uniform(.42, .74)
            if k % 23 == 14: put(cm, at(x - 2.6, 0, H(x - 2.6, 0), 0)); x -= 4.9
            for _ in range(2 if r.random() < .52 else 1): xx = x + r.uniform(-.15, .15); y = r.uniform(-.9, 1.2); put(kinds[r.randrange(9)], at(xx, y, H(xx, y) - .03, r.uniform(-14, 14), r.uniform(.93, 1.06))); n += 1
            k += 1
        print('出去的人数', n, '队尾 x', round(x, 1))
        lamp('SUN', (0, 0, 50), (-6, -9, 47.2), 2.2, (1, .62, .34), .02)
    else:
        kinds = [join(folk(X, 1.62 + .05 * (i % 3), i % 3 != 1, (1.9 if i in (3, 6) else None), .10, seed=i + 20)) for i in range(9)]; tr = random.Random(5)
        for i in range(190): x = -1.6 + i * .30 + tr.uniform(-.1, .1); y = tr.uniform(-.55, .45); ball((x, y, H(x, y) + .004), (.15, .08, .02), mat('st', (.42, .47, .55), 1) if i == 0 else bpy.data.materials['st'], seg=8)
        lead = join(folk(X, 1.72, True, None, .08, seed=2)); put(lead, at(-2.0, 0, H(-2, 0) - .03, 180, 1.12)); group(staff(X, tufts=()), at(-2.32, -.22, H(-2.3, 0) - .02, 0, 1.45))
        x = -2.0
        for i in range(9): x += r.uniform(1.25, 2.5); put(kinds[i], at(x, r.uniform(-.2, .3), H(x, 0) - .03, 180 + r.uniform(-10, 10), 1.12))
        print('跟着回来的', 9); lamp('SUN', (0, 0, 50), (8, 6, 44), 1.2, (.92, .95, 1), .3)
    cam((-3.0, -39, 1.9), (-3.0, 0, 7.6), 25)

def yurt(X, m, r=2.6, h=1.65, lit=None, seed=0):      # 穹庐：毡墙、毡顶、一道道绳
    n0 = count(); rr = random.Random(seed); lathe([(r, 0), (r * 1.01, h * .5), (r * .985, h), (r * .80, h + .52), (r * .48, h + 1.02), (r * .17, h + 1.28), (r * .16, h + 1.36), (r * .13, h + 1.37), (r * .12, h + 1.22)], m, seg=72)
    for z in (h * .34, h * .72, h * .97): lathe([(r * 1.012, z - .02), (r * 1.026, z), (r * 1.012, z + .02)], X['rope'], seg=72)
    for i in range(14): a = i / 14 * math.tau + .1; tube([(r * 1.0 * math.cos(a), r * 1.0 * math.sin(a), h + .02), (r * .82 * math.cos(a), r * .82 * math.sin(a), h + .55), (r * .50 * math.cos(a), r * .50 * math.sin(a), h + 1.05), (r * .18 * math.cos(a), r * .18 * math.sin(a), h + 1.32)], .018, X['rope'], 2)
    box(-.44, .44, -r - .07, -r + .12, 0, 1.36, X['wood'], .01); box(-.36, .36, -r - .09, -r - .05, .06, 1.28, lit or X['dark'], .004)
    if lit: tube([(-.38, -r - .11, 1.3), (-.33, -r - .13, .8), (-.36, -r - .11, .08)], [.05, .07, .06], m, 3)
    return since(n0)
def camp():
    reset(); art3d.FOG.update(c=(.030, .044, .070), k=.012, start=9); X = stuff(); X.update(rope=mat('rope', (.13, .10, .07), .95), dark=mat('dk', (.02, .016, .013), .95), robe=[mat('rb', (.02, .016, .014), .95)], skin=mat('sk', (.10, .06, .04), .8), pack=mat('pk', (.03, .02, .015), .95))
    sky([(-.05, (.040, .058, .092)), (.05, (.046, .066, .108)), (.3, (.016, .026, .055)), (1, (.004, .008, .022))], 1, 1.5); m = mat('fl', (.30, .285, .26), .97, vary=.28, scale=1.6, bump=.8, bscale=26)
    g = mat('g', (.085, .075, .055), .97, vary=.4, scale=.6, bump=1, bscale=5); H = lambda x, y: .16 * fbm(x * .16, y * .16) + .05 * fbm(x * .9, y * .9); land(-60, 60, -14, 90, 300, 240, H, g); land(-300, 300, 110, 240, 90, 30, lambda x, y: -3 + 26 * max(0, .35 + fbm(x * .012, y * .01, 2)) * K(y, 110, 180), mat('hill', (.03, .035, .045), 1))
    fire = glow('door', (1, .36, .10), 1.9); spots = [(5.2, 9.5, -16, 1.12, True), (-3.6, 14.5, 10, 1, False), (12.5, 19, -24, 1, False), (1.6, 23.5, 4, 1, True), (-11, 24, 16, 1.05, False), (18, 32, -20, 1, True), (8.6, 36, 0, 1, False), (-4, 38, 8, 1, False), (-19, 40, 20, 1, True), (27, 47, 0, 1, False), (14, 55, 0, 1, True), (0, 60, 0, 1, False)]
    for i, (x, y, a, s, on) in enumerate(spots):
        group(yurt(X, m, seed=i, lit=fire if on else None), at(x, y, H(x, y) - .05, a, s))
        if on: q = at(x, y, 0, a, s) @ Vector((0, -3.5, .75)); lamp('POINT', q, e=62 if i == 0 else 40, c=(1, .47, .17), size=.25)
    # 连夜跑出去告发的那一个
    f = join(folk(X, 1.7, True, None, .42, 5)); put(f, at(.9, 10.6, H(.9, 10.6), -8, .96)); [tube([(.9 + dx, 10.6, .5), (.9 + dx * 2.6, 10.55, .16), (.9 + dx * 3.2 + .10, 10.55, .05)], [.10, .07, .05], X['dark'], 2) for dx in (-.16, .15)]
    # 拴马桩、干草、几支长矛
    for i in range(5): tube([(9.0 + i * .16, 6.1 + i * .05, 0), (8.86 + i * .07, 6.25, 2.5)], .016, X['wood'], 2, 2)
    r = random.Random(6); L = []
    for i in range(2600): x = r.uniform(-14, 20); y = r.uniform(-1.5, 12); z = H(x, y); h = r.uniform(.05, .24); L.append([(x, y, z - .01), (x + .03, y, z + h * .6), (x + r.uniform(-.05, .12), y, z + h)])
    strands(L, .006, mat('gr', (.16, .135, .08), .95), 0); lamp('SUN', (0, 0, 40), (-14, 9, 22), .55, (.60, .72, 1), .01); cam((1.8, -3.6, 1.75), (4.4, 12, 2.25), 28)

def pit():
    reset(); art3d.FOG.update(c=None); X = stuff(); sky([(-.05, (.02, .022, .03)), (1, (.012, .014, .022))], 1); e = mat('earth', (.080, .055, .036), .98, vary=.45, scale=2.2, bump=1.0, bscale=11); R = .56
    def H(x, y): d = math.hypot((x - .55) / 1.25, y) / R; rim = .055 * math.exp(-((d - 1.18) / .16) ** 2); return -.40 * (1 - K(d, .72, 1.04)) + rim + .016 * fbm(x * 3, y * 3) + .012 * fbm(x * 9, y * 9)
    land(-4, 5, -2.6, 5, 420, 360, H, e); em = ember('em', (.03, .016, .012), (1, .17, .02), s=5.5, scale=2.4, cut=.50); ash = ember('ash', (.115, .10, .092), (1, .15, .02), s=2.2, scale=2.0, cut=.60); r = random.Random(2)
    for i in range(420): a = r.uniform(0, math.tau); q = R * .80 * math.sqrt(r.random()); ball((.55 + 1.25 * q * math.cos(a), q * math.sin(a), -.385 + .05 * r.random() + .045 * (1 - q / R)), (r.uniform(.018, .046), r.uniform(.014, .032), r.uniform(.012, .026)), em if r.random() < .5 else ash, (r.random(), r.random(), r.random() * 3), 10)
    for i in range(70): a = r.uniform(0, math.tau); q = R * r.uniform(1.12, 1.75); x, y = .55 + 1.25 * q * math.cos(a), q * math.sin(a); ball((x, y, H(x, y) + .008), (r.uniform(.012, .042),) * 2 + (r.uniform(.01, .026),), e, (0, 0, r.random() * 3), 8)
    # 毡毯一角，摘下来的佩刀
    fe = land(-2.6, -.42, -.9, 1.7, 90, 90, lambda x, y: .035 + .02 * fbm(x * 2, y * 2) + .05 * math.exp(-((x + .46) / .10) ** 2) * (.5 + .5 * fbm(y * 2.2, 1)), X['felt']); solid(fe, .02)
    n0 = count(); box(-.02, .74, -.021, .021, -.004, .004, X['iron'], .003); box(-.05, -.015, -.046, .046, -.013, .013, X['bronze'], .005); tube([(-.24, 0, 0), (-.05, 0, 0)], .0155, X['cord'], 4, 2); lathe([(0, 0), (.028, .004), (.030, .012), (.020, .02), (0, .022)], X['bronze']); q = since(n0); group([q[-1]], at(-.262, 0, 0, 0, 1, ry=90)); group(q, at(1.02, -.98, .055, 157, 1.15, ry=-1)); 
    # 后面的帐壁和木架
    w = mat('wall', (.17, .14, .105), .97, vary=.3, scale=2, bump=.8, bscale=30); mesh([(x, 3.6 - .10 * (x - .5) ** 2, z) for z in (-.1, 2.8) for x in [i * .1 - 4 for i in range(91)]], [(i, i + 1, 92 + i, 91 + i) for i in range(90)], w, True)
    for i in range(-9, 13): x = i * .42; y = lambda x: 3.52 - .10 * (x - .5) ** 2; [tube([(x, y(x), 0), (x + s * 1.5, y(x + s * 1.5) - .02, 1.75)], .014, X['wood'], 2, 2) for s in (-1, 1)]
    lamp('POINT', (.55, 0, .02), e=9, c=(1, .30, .07), size=.30); lamp('AREA', (-2.4, 1.6, 2.5), (.5, 0, 0), 62, (.60, .72, 1), .7); lamp('AREA', (2.9, -1.6, 1.7), (.8, -.6, 0), 16, (1, .66, .38), .5); cam((.30, -2.55, 1.32), (.18, .25, .06), 33, (.6, -.2, 0), 3.2)

def cellar():
    reset(); art3d.FOG.update(c=None); X = stuff(); sky([(-.05, (.62, .70, .82)), (1, (.66, .74, .86))], 1.6, 3.4); e = mat('earth', (.115, .082, .056), .98, vary=.45, scale=1.3, bump=1.0, bscale=7); sn = mat('snow', (.86, .89, .94), .65, bump=.4, bscale=30, sss=.2)
    # 窖：竖井开在上面，下面是土室
    seg, HT = 120, 3.5; wob = lambda a, z: 1 + .07 * fbm(math.cos(a) * 2.2, math.sin(a) * 2.2, z * .9) + .028 * fbm(math.cos(a) * 7, math.sin(a) * 7, z * 3)
    prof = [(2.25, -.05), (2.32, .5), (2.28, 1.1), (2.18, 1.7), (1.98, 2.2), (1.66, 2.6), (1.22, 2.88), (.92, 3.05), (.80, 3.25), (.80, 3.6), (.84, 3.85)]; P = []
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]): P += [(r0 + (r1 - r0) * t / 6, z0 + (z1 - z0) * t / 6) for t in range(6)]
    P.append(prof[-1]); v = []; ox, oy = .55, .35
    for r, z in P:
        s = K(z, 1.8, 3.1)
        for i in range(seg): a = i / seg * math.tau; q = r * wob(a, z); v.append((q * math.cos(a) + ox * s, q * math.sin(a) + oy * s, z))
    mesh(v, [(j*seg+i, j*seg+(i+1) % seg, (j+1)*seg+(i+1) % seg, (j+1)*seg+i) for j in range(len(P) - 1) for i in range(seg)], e, True)
    fl = lambda x, y: .03 * fbm(x * 1.4, y * 1.4) + .012 * fbm(x * 6, y * 6); land(-2.6, 2.6, -2.6, 2.6, 200, 200, fl, e)
    d = lambda x, y: math.hypot(x - ox, y - oy); land(-.9, 2.0, -1.1, 1.8, 200, 200, lambda x, y: fl(x, y) + .22 * math.exp(-(d(x, y) / .62) ** 2.4) - .045 + .05 * fbm(x * 2.4, y * 2.4) * math.exp(-(d(x, y) / .9) ** 2), sn)
    group(staff(X, wind=.02), at(1.02, 1.18, .0, 0, 1, rx=-9, ry=13))
    # 破毡毯
    fe = land(-1.15, .10, .72, 1.62, 90, 70, lambda x, y: .10 + .07 * fbm(x * 2.4, y * 2.4) + .10 * math.exp(-((x + .55) ** 2 + (y - 1.15) ** 2) / .09), X['felt']); solid(fe, .02); r = random.Random(3); strands([[(x, .72 + .01, .09), (x + .01, .66, .05), (x + r.uniform(-.03, .03), .60 + r.uniform(-.03, .02), .03)] for x in [(-1.15 + i * .0125) for i in range(100)]], .0024, X['felt'], 0)
    lamp('SPOT', (ox + .55, oy + .35, 6.0), (ox - .05, oy - .05, 0), 2100, (.80, .89, 1), .35, 30); lamp('POINT', (ox, oy, .9), e=26, c=(.62, .74, 1), size=.8); cam((-.95, -2.02, .62), (.42, .62, 1.62), 17)

def lake(tufts, only=False):
    reset(); fogc = (.66, .62, .62); art3d.FOG.update(c=None if only else fogc, k=.0042, start=6); X = stuff(); sky([(-.05, (.86, .70, .60)), (.015, (.92, .76, .64)), (.07, (.72, .69, .70)), (.22, (.44, .54, .66)), (.8, (.20, .29, .43))], 1, .95)
    sn = mat('snow', (.80, .83, .89), .72, bump=.35, bscale=14, sss=.15); ice = mat('ice', (.36, .46, .55), .16, vary=.35, scale=.05, bump=.10, bscale=.7, coat=.4); H = lambda x, y: .20 * fbm(x * .35, y * .35) + .05 * fbm(x * 1.6, y * 1.6) - .75 * K(y + .5 * x + 3 * fbm(x * .06, 2), 34, 50) - .10 * math.exp(-((x - 1.0) ** 2 + (y - 0) ** 2) / .10) * 0
    if not only:
        land(-46, 60, -5, 74, 520, 380, H, sn); land(-900, 900, 20, 900, 8, 8, lambda x, y: -.50, ice, False); land(-1000, 1000, 900, 1500, 260, 60, lambda x, y: -6 + 150 * max(0, .30 + .95 * fbm(x * .0040, y * .004, 1.3)) * K(y, 900, 1120), mat('mt', (.42, .46, .55), 1, col2=(.70, .73, .79), scale=.02))
        # 冰上吹成一道道的雪
        for i in range(26): r = random.Random(i); y = 58 + 3 * i ** 1.45; x = r.uniform(-90, 90) * (1 + i * .05); w = r.uniform(12, 46) * (1 + i * .08); land(x - w, x + w, y - .9 - i * .05, y + .9 + i * .05, 40, 6, lambda a, b: -.492 + .02 * (1 - abs((a - x) / w)) * (1 - abs((b - y) / (.95 + i * .05))) - .02 * (abs((a - x) / w) > .985), sn)
        # 羊：很远，只是一小团一小团
        wool = mat('wool', (.60, .55, .48), .98, bump=1, bscale=30); leg = mat('leg', (.07, .05, .04), .9); n0 = count(); ball((0, 0, .62), (.52, .27, .30), wool, seg=16); ball((.52, 0, .78), (.17, .11, .13), leg, seg=10); [tube([(x, y, .45), (x, y, 0)], .04, leg, 1, 2) for x in (-.28, .28) for y in (-.12, .12)]; [tube([(.50, y, .90), (.40, y * 2.2, .98), (.50, y * 2.8, .86)], [.035, .03, .015], leg, 1) for y in (-.05, .05)]; sh = join(since(n0)); r = random.Random(21)
        for i in range(17): x = -8.6 + r.gauss(0, 3.4); y = 29 + r.uniform(-4, 7); put(sh, at(x, y, max(H(x, y), -.49) - .03, r.uniform(0, 360), r.uniform(.72, 1.0)))
    group(staff(X, tufts, not only), at(1.15, 0, H(1.15, 0) - .06, 0, 1, ry=5)); lamp('SUN', (0, 0, 30), (9, 4.5, 26.8), 2.3, (1, .76, .52), .03); cam((-.35, -3.75, 1.42), (.12, 0, 1.16), 32, None if only else (1.15, 0, 1.2), 5.6)

def eared(X, M, full=True):      # 耳杯
    n0 = count(); lathe([(0, .010), (.034, .010), (.056, .032), (.063, .046), (.058, .046), (.051, .032), (0, .022)], X['lac'], scale=(1, .66, 1)); lathe([(0, .0235), (.050, .0325), (.0575, .0455)], X['red'], scale=(.99, .655, 1))
    if full: lathe([(0, .038), (.054, .038)], X['wineL'], scale=(1, .655, 1))
    [box(-.034, .034, s * .042 - .009, s * .042 + .009, .040, .046, X['red'], .003) for s in (-1, 1)]; return group(since(n0), M)
def wine():
    reset(); art3d.FOG.update(c=None); X = stuff(); X['wineL'] = mat('wl', (.30, .20, .09), .05, coat=.4); sky([(-.05, (.015, .017, .024)), (1, (.012, .014, .022))], 1); land(-3, 4, -2, 4.5, 90, 90, lambda x, y: -.02 + .014 * fbm(x * 3, y * 3), mat('fl', (.20, .15, .105), .97, vary=.3, scale=1.4, bump=.9, bscale=40))
    rug = mat('rug', (.205, .038, .026), .95, vary=.3, scale=14, bump=.8, bscale=160); solid(land(-1.35, 1.85, -.95, 1.0, 120, 90, lambda x, y: .012 + .010 * fbm(x * 2.2, y * 2.2), rug), .012); [box(-1.35, 1.85, y, y + .035, .014, .030, mat('hem', (.42, .30, .14), .9, bump=.6, bscale=160), .003) for y in (-.90, -.80, .84, .94)]
    T = .30; box(-.36, 1.02, -.29, .29, T - .032, T, X['lac'], .008); box(-.33, .99, -.26, .26, T - .005, T + .004, X['red'], .004); [box(a, a + .045, b, b + .045, 0, T - .02, X['lac'], .008) for a in (-.33, .945) for b in (-.265, .22)]
    eared(X, at(-.06, -.08, T + .004, 24, 1.55)); eared(X, at(.72, -.08, T + .004, -14, 1.55), True)
    # 酒樽和勺
    n0 = count(); lathe([(0, .030), (.135, .032), (.150, .045), (.152, .165), (.158, .172), (.145, .174), (.140, .06), (0, .05)], X['bronze']); lathe([(0, .128), (.142, .128)], X['wineL']); [ball((.120 * math.cos(D(a)), .120 * math.sin(D(a)), .018), (.022, .022, .022), X['bronze'], seg=14) for a in (90, 210, 330)]; tube([(.02, .0, .14), (.06, .0, .16), (.15, .0, .235), (.25, 0, .28)], [.010, .008, .007, .006], X['bronze'], 3); ball((.0, 0, .138), (.042, .034, .016), X['bronze']); group(since(n0), at(.32, .09, T + .004, 38))
    # 火盆
    em = ember('em', (.03, .016, .012), (1, .17, .02), s=5, scale=2.4, cut=.49); n0 = count(); lathe([(0, .13), (.20, .14), (.255, .20), (.265, .235), (.245, .235), (.235, .20), (0, .165)], X['bronze']); [tube([(.19 * math.cos(D(a)), .19 * math.sin(D(a)), .15), (.23 * math.cos(D(a)), .23 * math.sin(D(a)), 0)], [.022, .014], X['bronze'], 3) for a in (30, 150, 270)]; r = random.Random(5); [ball((.17 * math.sqrt(r.random()) * math.cos(a), .17 * math.sqrt(r.random()) * math.sin(a), .195 + .03 * r.random()), (.042, .032, .026), em, (r.random(), r.random(), a), 10) for a in [r.uniform(0, 6.28) for _ in range(46)]]; group(since(n0), at(-.62, 1.16, 0)); lamp('POINT', (-.62, 1.10, .46), e=15, c=(1, .40, .13), size=.18)
    # 两边的坐处：一边是裘，一边是旧毡
    fr = random.Random(8); solid(land(-1.28, -.52, -.55, .52, 60, 60, lambda x, y: .06 + .03 * fbm(x * 3, y * 3) + .05 * math.exp(-((x + 1.22) / .1) ** 2), X['fur']), .03); L = []
    for i in range(9000): x = fr.uniform(-1.28, -.52); y = fr.uniform(-.55, .52); z = .06 + .03 * fbm(x * 3, y * 3) + .05 * math.exp(-((x + 1.22) / .1) ** 2); a = fr.uniform(-.8, .8); L.append([(x, y, z), (x + .015 + .01 * a, y - .012, z + .026), (x + .036, y - .03 + .012 * a, z + .034)])
    strands(L, .0017, X['fur'], 0); solid(land(1.18, 1.80, -.50, .50, 60, 60, lambda x, y: .035 + .022 * fbm(x * 4, y * 4), X['felt']), .015)
    # 帐壁、门缝里的雪光、靠着的节
    w = mat('wall', (.20, .165, .125), .97, vary=.3, scale=2, bump=.8, bscale=30); Y = lambda x: 2.55 - .11 * (x - .3) ** 2; xs = [i * .08 - 3.4 for i in range(94)]; ins = lambda x: 1.92 < x < 2.44
    mesh([(x, Y(x), z) for z in (-.1, 2.6) for x in xs], [(i, i + 1, 94 + i + 1, 94 + i) for i in range(93) if not ins(xs[i])], w, True); [tube([(x, Y(x) - .05, 0), (x + s * 1.5, Y(x + s * 1.5) - .07, 1.75)], .014, X['wood'], 2, 2) for i in range(-8, 13) for x in [i * .42] for s in (-1, 1) if not (1.4 < x + s * .7 < 2.7 or 1.7 < x < 2.6)]
    [tube([(x, Y(x) - .03, 0), (x, Y(x) - .03, 2.2)], .032, X['wood'], 3, 2) for x in (1.90, 2.46)]; mesh([(1.7, 3.2, -.2), (3.0, 3.2, -.2), (3.0, 3.2, 2.6), (1.7, 3.2, 2.6)], [(0, 1, 2, 3)], glow('snowlight', (.52, .65, .86), 1.0)); lamp('AREA', (2.25, 2.7, 1.2), (.7, 0, .3), 30, (.66, .79, 1), .7)
    group(staff(X, ()), at(1.28, .98, .0, 0, 1, rx=-10, ry=6)); lamp('AREA', (-1.7, -1.5, 2.1), (.3, 0, .3), 15, (1, .70, .42), .8); lamp('AREA', (.4, -1.6, 1.9), (1.3, 1, .9), 9, (1, .80, .58), .4); cam((.30, -1.95, 1.22), (.30, .30, .50), 30, (.3, 0, .32), 4)

def letter():
    reset(); art3d.FOG.update(c=None); X = stuff(); sky([(-.05, (.05, .048, .05)), (1, (.06, .065, .08))], 1); tb = mat('tb', (.052, .030, .020), .42, vary=.45, scale=5, bump=.25, bscale=30, stretch=(1, 9, 9)); tb.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .62; box(-2.5, 2.5, -1.4, 2.0, -.06, 0, tb, 0)
    # 一条帛：卷着边，系过雁足的绳子还在
    L, WD = 1.02, .20; z = lambda u, v: .012 + .045 * max(0, u - .86) ** 1.2 * 16 + .050 * max(0, .10 - u) * 7 + .006 * math.sin(u * 17 + 1) + .004 * fbm(u * 6, v * 3); N, M = 160, 24; V = [((u - .5) * L, (v - .5) * WD, z(u, v)) for v in [j / M for j in range(M + 1)] for u in [i / N for i in range(N + 1)]]
    n0 = count(); s = mesh(V, [(j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i) for j in range(M) for i in range(N)], X['silk'], True); ink = mat('ink', (.022, .018, .016), .8); r = random.Random(77)
    for c in range(15):      # 字迹：看得出是一行行字，认不出是哪几个字
        x = .5 * L - .10 - c * .052
        for k in range(5):
            y = .070 - k * .033
            for q in range(r.randint(3, 5)): a = r.choice([0, 0, 0, 1.5, .5, -.6]); l = r.uniform(.007, .019); cx, cy = x + r.uniform(-.009, .009), y + r.uniform(-.009, .009); u = cx / L + .5; dx, dy = l / 2 * math.sin(a), l / 2 * math.cos(a); tube([(cx - dy, cy - dx, z(u, .5) + .0010), (cx, cy + r.uniform(-.001, .001), z(u, .5) + .0014), (cx + dy, cy + dx, z(u, .5) + .0010)], [.0011, .0017, .0007], ink, 1)
    group(since(n0), at(.26, -.13, 0, -7)); tube([(-.42, .10, .03), (-.50, .02, .012), (-.44, -.10, .010), (-.30, -.20, .010), (-.38, -.32, .010), (-.56, -.28, .010)], .0055, X['cord'], 3)
    # 一支雁翎
    n0 = count(); SP = lambda t: Vector((t * .78, .055 * math.sin(t * 2.6), .012 + .040 * math.sin(t * 3.0))); q = mat('quill', (.60, .50, .36), .4); tube([SP(i / 20) for i in range(21)], [.0058 * (1 - .88 * i / 20) for i in range(21)], q, 3); r = random.Random(4); F = []
    for i in range(1500): t = r.uniform(.17, .995); sd = -1 if i % 2 else 1; wd = (.078 if sd > 0 else .040) * math.sin(math.pi * min(1, (t - .10) / .92)) ** .55 * (1 if r.random() > .05 else .72); p = SP(t); F.append([p, p + Vector((wd * .45, sd * wd * .60, .004)), p + Vector((wd * 1.05, sd * wd, -.002 + r.uniform(-.002, .003)))])
    strands(F, .00125, mat('barb', (.27, .215, .165), .8, vary=.45, scale=5, sheen=.3), 0); group(since(n0), at(-.24, .12, .004, 13, 1.12))
    lamp('AREA', (-1.5, 1.7, 1.5), (0, 0, 0), 26, (1, .80, .56), .35); lamp('AREA', (1.8, -1.0, 1.4), (0, 0, 0), 4, (.55, .68, 1), .9); cam((.02, -1.16, .92), (.02, .03, .0), 37, (.1, -.1, 0), 3.5)

W = dict(go=lambda: ridge_scene(False), back=lambda: ridge_scene(True), camp=camp, pit=pit, cellar=cellar, lake=lambda: lake(()), tuft1=lambda: lake((0,), True), tuft2=lambda: lake((1,), True), tuft3=lambda: lake((2,), True), wine=wine, letter=letter)
EXP = dict(camp=.9, pit=.7, cellar=.35, wine=.6, letter=.5, lake=-.1, tuft1=-.1, tuft2=-.1, tuft3=-.1, back=-.35)
for k in NAMES: W[k](); render(f'{OUT}/{k}.png', spp=SPP, pct=PCT, exposure=EXP.get(k, 0), alpha=k.startswith('tuft')); print('画好', k)
