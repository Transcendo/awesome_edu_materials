# 文言文四课画面共用的 Blender 小工具：材质、线管、旋转体、地形、天空、远处的雾。各课的 art/scene.py 里 import。
# 所有形体都由脚本生成，没有外部素材。
import bpy, math, random, sys
from mathutils import Vector, Matrix, noise
D = math.radians
FOG = dict(c=None, k=0.0, start=0.0)      # 远处的东西慢慢化进天色里

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def link(o): bpy.context.scene.collection.objects.link(o); return o
def node(n, t, **k):
    x = n.new(t)
    for a, v in k.items(): x.inputs[a.replace('_', ' ')].default_value = v
    return x
def mat(name, col, rough=.7, metal=0, vary=0, scale=8, bump=0, bscale=40, coat=0, emit=None, es=0, sheen=0, col2=None, stretch=None, sss=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; out = n['Material Output']
    for k, v in {'Base Color': (*col, 1), 'Roughness': rough, 'Metallic': metal, 'Coat Weight': coat, 'Sheen Weight': sheen, 'Subsurface Weight': sss}.items(): b.inputs[k].default_value = v
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = es
    tc = n.new('ShaderNodeTexCoord'); src = tc.outputs['Object']
    if stretch: mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; l.new(src, mp.inputs['Vector']); src = mp.outputs[0]
    if vary or col2:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 8; l.new(src, t.inputs['Vector'])
        r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .34; r.inputs[2].default_value = .66; l.new(t.outputs[0], r.inputs[0])
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*(col if col2 else [c * (1 - vary) for c in col]), 1); x.inputs[7].default_value = (*(col2 or [min(1, c * (1 + vary)) for c in col]), 1); l.new(r.outputs[0], x.inputs[0]); l.new(x.outputs[2], b.inputs['Base Color'])
    if bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = bscale; t.inputs['Detail'].default_value = 7; l.new(src, t.inputs['Vector'])
        u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02; l.new(t.outputs[0], u.inputs['Height']); l.new(u.outputs[0], b.inputs['Normal'])
    if FOG['c']:
        cd = n.new('ShaderNodeCameraData'); s = n.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; s.inputs[1].default_value = FOG['start']; l.new(cd.outputs['View Distance'], s.inputs[0]); mx = n.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0; l.new(s.outputs[0], mx.inputs[0])
        q = n.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = -FOG['k']; l.new(mx.outputs[0], q.inputs[0]); e = n.new('ShaderNodeMath'); e.operation = 'EXPONENT'; l.new(q.outputs[0], e.inputs[0]); em = n.new('ShaderNodeEmission'); em.inputs[0].default_value = (*FOG['c'], 1); ms = n.new('ShaderNodeMixShader'); l.new(e.outputs[0], ms.inputs[0]); l.new(em.outputs[0], ms.inputs[1]); l.new(b.outputs[0], ms.inputs[2]); l.new(ms.outputs[0], out.inputs['Surface'])
    return m
def glow(name, c, s): m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = s; o = n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0], o.inputs[0]); return m
def ember(name, lo=(.02, .008, .006), hot=(1, .22, .03), s=14, scale=9, cut=.52):      # 炭火：黑灰里透出红
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; b.inputs['Base Color'].default_value = (*lo, 1); b.inputs['Roughness'].default_value = .95; tc = n.new('ShaderNodeTexCoord'); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 9; l.new(tc.outputs['Object'], t.inputs['Vector']); r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = cut; r.inputs[2].default_value = cut + .16; r.inputs[4].default_value = s; l.new(t.outputs[0], r.inputs[0]); b.inputs['Emission Color'].default_value = (*hot, 1); l.new(r.outputs[0], b.inputs['Emission Strength']); return m

def add(o, m, smooth=False, bevel=0):
    if m: o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o
def mesh(v, f, m, smooth=False, loc=None): me = bpy.data.meshes.new('m'); me.from_pydata(v, [], f); o = link(bpy.data.objects.new('m', me)); add(o, m, smooth); o.location = loc or (0, 0, 0); return o
def box(x0, x1, y0, y1, z0, z1, m, bevel=.006, rot=None):
    c = ((x0+x1)/2, (y0+y1)/2, (z0+z1)/2); a, b, d = (x1-x0)/2, (y1-y0)/2, (z1-z0)/2; v = [(sx*a, sy*b, sz*d) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    o = mesh(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, loc=c)
    if rot: o.rotation_euler = rot
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o
def tube(pts, r, m, res=4, order=3):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = res; c.use_fill_caps = True; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.order_u = min(order, len(pts)); s.use_endpoint_u = True
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = r[i] if isinstance(r, (list, tuple)) else r
    o = link(bpy.data.objects.new('t', c))
    if m: c.materials.append(m)
    return o
def strands(lines, r, m, res=1):      # 很多根细线放进一条曲线里：毛、草、绳头
    c = bpy.data.curves.new('s', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = res
    for pts in lines:
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); n = len(pts) - 1
        for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = r * (1 - .75 * i / n)
    o = link(bpy.data.objects.new('s', c)); c.materials.append(m); return o
def lathe(prof, m, loc=(0, 0, 0), seg=48, scale=(1, 1, 1), smooth=True):
    v = [(r * math.cos(i / seg * math.tau) * scale[0], r * math.sin(i / seg * math.tau) * scale[1], z) for r, z in prof for i in range(seg)]; f = [(j*seg+i, j*seg+(i+1) % seg, (j+1)*seg+(i+1) % seg, (j+1)*seg+i) for j in range(len(prof) - 1) for i in range(seg)]; return mesh(v, f, m, smooth, loc)
def ball(loc, s, m, rot=None, seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc); o = bpy.context.object; o.scale = s if isinstance(s, tuple) else (s,) * 3
    if rot: o.rotation_euler = rot
    return add(o, m, True)
def land(x0, x1, y0, y1, nx, ny, h, m, smooth=True):      # 地形：h(x, y) 给高度
    v = [(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny) for j in range(ny + 1) for i in range(nx + 1)]; return mesh([(x, y, h(x, y)) for x, y in v], [(j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)], m, smooth)
def fbm(x, y, z=0, o=5): return noise.fractal(Vector((x, y, z)), 1.0, 2.0, o)
def count(): return len(bpy.context.scene.collection.objects)
def since(n): return list(bpy.context.scene.collection.objects)[n:]
def group(objs, M):
    bpy.context.view_layer.update()
    for o in objs: o.matrix_world = M @ o.matrix_world
    return objs
def at(x, y, z=0, deg=0, s=1, rx=0, ry=0): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(D(deg), 4, 'Z') @ Matrix.Rotation(D(rx), 4, 'X') @ Matrix.Rotation(D(ry), 4, 'Y') @ Matrix.Scale(s, 4)
def solid(o, t): s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = t; return o
def join(objs, name='j'):      # 合成一个物体，方便成片复制
    dg = bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); dg.update(); v, f, mi, ms = [], [], [], []
    for o in objs:
        e = o.evaluated_get(dg); me = e.to_mesh(); b = len(v); v += [o.matrix_world @ p.co for p in me.vertices]; sl = [s.material for s in o.material_slots] or [None]
        for p in me.polygons:
            f.append([b + i for i in p.vertices]); a = sl[min(p.material_index, len(sl) - 1)]
            if a not in ms: ms.append(a)
            mi.append(ms.index(a))
        e.to_mesh_clear()
    for o in objs: bpy.data.objects.remove(o)
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); [me.materials.append(a) for a in ms]; me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', [True] * len(f)); return me
def put(me, M): o = link(bpy.data.objects.new('i', me)); o.matrix_world = M; return o

def K(v, a, b): t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t)

# ---- 几篇都用得上的东西 ----
def folk(X, h=1.7, hat=True, pole=None, lean=.05, seed=0, seg=14):      # 远处的小人：只看得见轮廓
    n0 = count(); r = random.Random(seed); s = h / 1.7; m = X['robe'][seed % len(X['robe'])]
    lathe([(0, .02), (.30, .02), (.26, .25), (.20, .70), (.175, .98), (.20, 1.22), (.17, 1.38), (.06, 1.45), (0, 1.46)], m, seg=seg, scale=(.8, 1, 1)); ball((.03, 0, 1.56), (.095, .085, .115), X['skin'], seg=max(12, seg // 2 * 2)); [tube([(-.02, s * .05, 1.40), (-.02, s * .17, 1.37), (.05, s * .255, 1.08), (.20, s * .14, .96)], [.045, .080, .076, .055], m, 2 if seg < 20 else 6) for s in (-1, 1)]
    if hat: lathe([(.105, 1.60), (.10, 1.68), (.05, 1.74), (0, 1.75)], X['robe'][0], seg=max(12, seg))
    if r.random() < .5: ball((-.17, 0, 1.12), (.13, .20, .19), X['pack'], seg=10)
    if pole: tube([(.22, -.20, .0), (.24, -.20, pole)], .024, X['pack'], 2)
    return group(since(n0), at(0, 0, 0, 0, s, ry=D(lean) * 57))
def robes(cols, skin=(.22, .13, .08), pack=(.075, .050, .030)): return dict(robe=[mat('r%d' % i, c, .9) for i, c in enumerate(cols)], skin=mat('sk', skin, .8), pack=mat('pk', pack, .9))
def candle(X, M, h=.16, e=2.2, lit=True, r=.014):      # 蜡烛：X 里要有 wax、flame、soot
    n0 = count(); lathe([(0, 0), (r, 0), (r * .96, h * .9), (r * .8, h), (0, h - .003)], X['wax'], seg=20); tube([(0, 0, h - .004), (.001, 0, h + .010)], .0012, X['soot'], 1, 2)
    if lit: lathe([(0, h + .004), (.0042, h + .012), (.0052, h + .020), (.0030, h + .036), (0, h + .050)], X['flame'], seg=16)
    group(since(n0), M)
    if lit and e: lamp('POINT', M @ Vector((0, 0, h + .03)), e=e, c=(1, .50, .20), size=.012)
def gate(X, M=None, open_=0, tower=True):      # 关城：夯土墙，门洞在原点，朝 -y。X 里要有 wall、wood、tile、bronze、dark
    n0 = count(); W, HD, HW = 1.9, 4.3, 7.6
    def block(x0, x1, z0, z1, m, y0=0, y1=6): f = lambda z: .11 * z; return mesh([(x0, y0 + f(z0), z0), (x1, y0 + f(z0), z0), (x1, y1, z0), (x0, y1, z0), (x0, y0 + f(z1), z1), (x1, y0 + f(z1), z1), (x1, y1, z1), (x0, y1, z1)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], m)
    block(-26, -W, -2, HW, X['wall']); block(W, 26, -2, HW, X['wall']); block(-W, W, HD, HW, X['wall']); [box(-W - .02, W + .02, .30 + d, .62 + d, HD - .34, HD, X['wood'], .02) for d in (0, .5)]; [box(s * W - .16, s * W + .16, .15, .60, -1, HD, X['wood'], .02) for s in (-1, 1)]
    for i in range(-22, 23):      # 墙头的垛子
        if abs(i) > 5 or not tower: box(i * 1.14 - .36, i * 1.14 + .36, .82, 1.25, HW - .02, HW + .62, X['wall'], .03)
    for s in (-1, 1):
        n1 = count(); box(0, W - .03, -.07, .07, .02, HD - .36, X['wood'], .015); [ball((.24 + i * .28, -.075, .5 + j * .56), (.055, .03, .055), X['bronze'], seg=10) for i in range(6) for j in range(7)]; [box(.02, W - .05, -.095, -.06, z, z + .10, X['bronze'], .01) for z in (.72, 2.9)]
        q = since(n1); group(q, at(0, 0, 0, 0) if s > 0 else Matrix.Scale(-1, 4, (1, 0, 0))); group(q, Matrix.Translation((-s * W, .95, 0)) @ Matrix.Rotation(D(s * 82 * open_), 4, 'Z'))
    if tower:
        for x in (-4.6, -2.76, -.92, .92, 2.76, 4.6): [tube([(x, y, HW), (x, y, HW + 2.5)], .13, X['wood'], 3, 2) for y in (1.4, 4.6)]
        box(-4.75, 4.75, 1.9, 4.2, HW, HW + 2.45, X['dark'], .01); [box(-4.8, 4.8, y - .06, y + .06, z, z + .10, X['wood'], .01) for y in (1.4,) for z in (HW + .75, HW + 2.42)]
        N, V, F = 24, [], []      # 庑殿顶，檐角微微翘
        for j in range(9):
            t = j / 8; z = HW + 2.45 + 2.1 * t ** .78; hx, hy = 6.3 - 2.9 * t, 3.1 * (1 - t) + .06
            ring = [(-hx + 2 * hx * i / N, -hy) for i in range(N)] + [(hx, -hy + 2 * hy * i / N) for i in range(N)] + [(hx - 2 * hx * i / N, hy) for i in range(N)] + [(-hx, hy - 2 * hy * i / N) for i in range(N)]
            V += [(x, y + 3, z + .42 * (1 - t) ** 2 * (max(0, abs(x) / hx * abs(y) / hy) ** 7)) for x, y in ring]
        n = 4 * N; F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(8) for i in range(n)]; solid(mesh(V, F, X['tile'], False), .10); box(-3.5, 3.5, 2.85, 3.15, HW + 4.5, HW + 4.85, X['tile'], .05)
        for i in range(-26, 27): x = i * .235; k = max(0, (abs(x) - 3.4) / 2.9); t = 1 - k; tube([(x, 3 - 3.1 - .02, HW + 2.52), (x, 3 - 3.1 * (1 - t * .5), HW + 2.55 + 2.1 * (t * .5) ** .78), (x, 3 - 3.1 * (1 - t), HW + 2.55 + 2.1 * max(.001, t) ** .78)], .045, X['tile'], 1)
    q = since(n0); return group(q, M) if M else q
def slips(X, n=26, w=.0125, l=.235, ink=0, seed=1, roll=True):      # 竹简：一条条编起来，右头卷着。X 里要有 bamboo、cord、ink
    n0 = count(); r = random.Random(seed); [box(i * w + .0006, (i + 1) * w - .0006, -l / 2 + r.uniform(-.001, .001), l / 2 + r.uniform(-.001, .001), r.uniform(0, .0006), .0032, X['bamboo'], .0007) for i in range(n)]
    for y in (-.31 * l, .31 * l): tube([(i * w / 2, y + .0008 * (-1) ** i, .0036 + .0004 * (-1) ** i) for i in range(2 * n + 1)], .0011, X['cord'], 1)
    if roll:
        a, R, x0, ang = 0, .034, n * w, -math.pi / 2
        for i in range(42): rr = R - .00042 * i; box(-w / 2 + .0005, w / 2 - .0005, -l / 2, l / 2, -.0016, .0016, X['bamboo'], .0006); o = since(count() - 1); group(o, Matrix.Translation((x0 + rr * math.cos(ang), 0, R + .003 + rr * math.sin(ang))) @ Matrix.Rotation(-(ang + math.pi / 2), 4, 'Y')); ang += w / rr
    for i in range(ink):      # 字迹：看得出一行行，认不出是哪几个字
        x = (n - 1.5 - i) * w
        for k in range(11):
            cy = l * (.42 - k * .077)
            for q in range(r.randint(2, 4)): b = r.choice([0, 0, 1.5, .5, -.6]); g = r.uniform(.003, .0062); dx, dy = g / 2 * math.cos(b), g / 2 * math.sin(b); cx, yy = x + r.uniform(-.0022, .0022), cy + r.uniform(-.004, .004); tube([(cx - dx, yy - dy, .0040), (cx, yy, .0043), (cx + dx, yy + dy, .0040)], [.0005, .0008, .0004], X['ink'], 1)
    return since(n0)

def banner(X, M, h=4.6, col='red', seed=0):      # 旗：长条，风往一边扯
    n0 = count(); tube([(0, 0, 0), (0, 0, h)], .030, X['wood'], 2, 2); n, m = 22, 8; land(0, 1, 0, 1, n, m, lambda x, y: 0, X[col]); o = since(n0)[-1]
    for v in o.data.vertices: u, w = v.co.x, v.co.y; v.co = (.05 + u * 1.7, .20 * u * math.sin(u * 7 + w * 1.6 + seed) + .05 * math.sin(u * 15 + seed), h - .12 - w * (1.0 - .35 * u) - .34 * u * u)
    solid(o, .01); return group(since(n0), M)
def steed(X, M, rider=True, seed=0, extra=None):      # 马和骑马的人：远处的轮廓。头朝 +x。X 里要有 horse、robe、skin、dark
    n0 = count(); r = random.Random(seed); h = X['horse'][seed % len(X['horse'])]; ball((0, 0, 1.12), (.74, .27, .31), h, None, 18); ball((-.48, 0, 1.17), (.36, .28, .32), h, None, 16); ball((.50, 0, 1.15), (.32, .25, .33), h, None, 16)
    tube([(.55, 0, 1.22), (.82, 0, 1.52), (.98, 0, 1.83)], [.235, .165, .115], h, 4); tube([(.95, 0, 1.86), (1.13, 0, 1.76), (1.36, 0, 1.55)], [.115, .100, .062], h, 4); [tube([(.93, y, 1.90), (.93, y * 1.3, 2.03)], [.032, .006], h, 1, 2) for y in (-.06, .06)]
    strands([[(.62 + .40 * k, 0, 1.52 + .43 * k), (.50 + .40 * k + r.uniform(-.05, .02), r.uniform(-.06, .06), 1.44 + .40 * k), (.46 + .40 * k, r.uniform(-.1, .1), 1.28 + .42 * k)] for k in [r.random() for _ in range(70)]], .012, X['dark'], 0); tube([(-.80, 0, 1.30), (-1.00, .02, 1.05), (-1.02, .03, .62)], [.055, .085, .02], X['dark'], 2)
    for x, a in ((.55, r.uniform(-.25, .35)), (.48, r.uniform(-.25, .35)), (-.60, r.uniform(-.3, .3)), (-.52, r.uniform(-.3, .3))): y = .14 if x in (.55, -.60) else -.14; tube([(x, y, 1.0), (x + a * .5, y, .56), (x + a * .5 + (.05 if x > 0 else -.10), y, .30), (x + a, y, .02)], [.125, .062, .048, .055], h, 2)
    if rider:
        m = X['robe'][seed % len(X['robe'])]; lathe([(0, 1.30), (.27, 1.32), (.23, 1.50), (.185, 1.72), (.215, 1.92), (.17, 2.06), (.06, 2.13), (0, 2.14)], m, (-.05, 0, 0), 16, (.8, 1, 1)); ball((-.02, 0, 2.25), (.095, .085, .115), X['skin'], None, 12); lathe([(.112, 2.26), (.108, 2.35), (.06, 2.42), (0, 2.43)], X['dark'], (-.02, 0, 0), 12)
        for s in (-1, 1): tube([(-.02, s * .16, 1.42), (.14, s * .32, 1.20), (.06, s * .33, .84)], [.125, .115, .07], m, 3); tube([(-.05, s * .05, 2.08), (-.05, s * .20, 2.03), (.05, s * .28, 1.72), (.30, s * .09, 1.60)], [.045, .085, .08, .05], m, 3)
        if extra: extra()
    return group(since(n0), M)

def cam(p, t, lens=35, focus=None, f=2.8, clip=4000):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.clip_end = clip; o = link(bpy.data.objects.new('c', c)); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    if focus: c.dof.use_dof = True; c.dof.focus_distance = (Vector(focus) - Vector(p)).length; c.dof.aperture_fstop = f
    return o
def lamp(kind, p, t=None, e=10, c=(1, 1, 1), size=.1, spot=None):
    d = bpy.data.lights.new('l', kind); d.energy = e; d.color = c
    if kind == 'SUN': d.angle = size
    elif kind == 'AREA': d.size = size
    else: d.shadow_soft_size = size
    if spot: d.spot_size = D(spot); d.spot_blend = .6
    o = link(bpy.data.objects.new('l', d)); o.location = p
    if t is not None: o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    return o
def sky(stops, s=1, light=None, cloud=None):      # 天色：stops 是 [(仰角的正弦, 颜色)]，从地平线往上；light 是照到东西上的强度，和看见的天分开；cloud=(颜色, 浓淡) 加几道横云
    w = bpy.context.scene.world = bpy.data.worlds.new('w'); w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links; n.clear(); tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sp.inputs[0]); mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -.2; mr.inputs[2].default_value = 1; l.new(sp.outputs['Z'], mr.inputs[0]); r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; pos = lambda z: (z + .2) / 1.2
    e[0].position = pos(stops[0][0]); e[0].color = (*stops[0][1], 1); e[1].position = pos(stops[-1][0]); e[1].color = (*stops[-1][1], 1)
    for z, c in stops[1:-1]: q = e.new(pos(z)); q.color = (*c, 1)
    l.new(mr.outputs[0], r.inputs[0]); col = r.outputs[0]
    if cloud:
        mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.1, 1.1, 11); mp.inputs['Rotation'].default_value = (0, .035, 0); l.new(tc.outputs['Generated'], mp.inputs[0]); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.9; t.inputs['Detail'].default_value = 7; l.new(mp.outputs[0], t.inputs['Vector']); q = n.new('ShaderNodeMapRange'); q.inputs[1].default_value = .47; q.inputs[2].default_value = .72; q.inputs[4].default_value = cloud[1]; l.new(t.outputs[0], q.inputs[0]); x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; l.new(q.outputs[0], x.inputs[0]); l.new(col, x.inputs[6]); x.inputs[7].default_value = (*cloud[0], 1); col = x.outputs[2]
    bg = n.new('ShaderNodeBackground'); l.new(col, bg.inputs[0]); bg.inputs[1].default_value = s; o = n.new('ShaderNodeOutputWorld')
    if light is None: l.new(bg.outputs[0], o.inputs[0])
    else: b2 = n.new('ShaderNodeBackground'); l.new(col, b2.inputs[0]); b2.inputs[1].default_value = light; lp = n.new('ShaderNodeLightPath'); mx = n.new('ShaderNodeMixShader'); l.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); l.new(b2.outputs[0], mx.inputs[1]); l.new(bg.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs[0])

def render(path, w=1600, h=900, spp=96, pct=100, exposure=0, look='AgX - Medium High Contrast', alpha=False, png=True):
    sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; c = sc.cycles; c.samples = spp; c.use_denoising = True; c.max_bounces = 7; c.sample_clamp_indirect = 4; c.use_adaptive_sampling = True
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; c.device = 'GPU'
    except Exception as e: print('用处理器渲染：', e)
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, pct; r.film_transparent = alpha; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = look; sc.view_settings.exposure = exposure
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if alpha else 'RGB'; r.filepath = path; bpy.ops.render.render(write_still=True)
def args(): a = sys.argv[sys.argv.index('--') + 1:]; return a[0], a[1].split(','), int(a[2]) if len(a) > 2 else 48, int(a[3]) if len(a) > 3 else 50
