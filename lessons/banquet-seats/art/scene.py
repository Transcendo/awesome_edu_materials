# 鸿门军帐：Blender -b -P scene.py -- 输出目录 画面名[,画面名] [采样] [缩放百分比]
# 俯视图上北下南，左西右东。画面名：
#   bg 空席；<人>_<席> 某人坐在某席（xw xb fz lb zl × w1 w2 n s e）；fan_w fan_e fan_n fan_s 樊哙站着、脸朝四方
#   ji 项王按剑而跽；zhuang bo 舞剑的两个人（透明底）；jue 玉玦（透明底）；slip 木牍（透明底）；door 从项王的席上看帐门，只有光和影子
# 所有形体都由这个脚本生成，没有外部素材。人物都不做脸。
import bpy, sys, math, random
from mathutils import Vector, Matrix, noise
A = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = A[0], A[1].split(',')
SPP = int(A[2]) if len(A) > 2 else 64
PCT = int(A[3]) if len(A) > 3 else 100
W, H, PXM, CX = 1760, 990, 205, 1110          # 像素、每米像素、席面正中在画面的 x；和 lesson.js 里的 PX 一致
SEAT = dict(w1=(-1.62, .0, 0), w2=(-1.62, -1.12, 0), n=(-.12, 1.52, -90), s=(-.12, -1.52, 90), e=(1.50, -.72, 180))   # x, y, 脸朝的角度（0 是东）
DOOR = (2.16, .0); FAN = (1.35, .20)     # DOOR 帐门（推断）；FAN 第 8 页俯视图里樊哙站的地方
D = math.radians

def mat(name, col, rough=.7, metal=0, noise=0, scale=8, bump=0, bscale=40, coat=0, emit=None, es=0, sheen=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Sheen Weight'].default_value = sheen
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = es
    tc = n.new('ShaderNodeTexCoord')
    if noise:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 8; l.new(tc.outputs['Object'], t.inputs['Vector'])
        r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = 1 - noise; r.inputs[4].default_value = 1 + noise; l.new(t.outputs[0], r.inputs[0])
        x = n.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; x.inputs[0].default_value = col; l.new(r.outputs[0], x.inputs['Scale']); l.new(x.outputs[0], b.inputs['Base Color'])
    if bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = bscale; t.inputs['Detail'].default_value = 6; l.new(tc.outputs['Object'], t.inputs['Vector'])
        u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02; l.new(t.outputs[0], u.inputs['Height']); l.new(u.outputs[0], b.inputs['Normal'])
    return m
def weave(name, c1, c2, w, h, rough=.75, bump=.5):     # 编席：横竖交错的篾片
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']; g = n.new('ShaderNodeNewGeometry')
    t = n.new('ShaderNodeTexBrick'); l.new(g.outputs['Position'], t.inputs['Vector'])
    for k, v in {'Scale': 1, 'Mortar Size': h * .10, 'Mortar Smooth': .6, 'Brick Width': w, 'Row Height': h, 'Bias': 0}.items(): t.inputs[k].default_value = v
    t.inputs['Color1'].default_value = (*c1, 1); t.inputs['Color2'].default_value = (*c2, 1); t.inputs['Mortar'].default_value = (*[v * .35 for v in c2], 1)
    q = n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = 1.7; q.inputs['Detail'].default_value = 9; l.new(g.outputs['Position'], q.inputs['Vector']); r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = .55; r.inputs[4].default_value = 1.25; l.new(q.outputs[0], r.inputs[0])
    s = n.new('ShaderNodeVectorMath'); s.operation = 'SCALE'; l.new(t.outputs['Color'], s.inputs[0]); l.new(r.outputs[0], s.inputs['Scale']); l.new(s.outputs[0], b.inputs['Base Color'])
    u = n.new('ShaderNodeBump'); u.invert = True; u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .006; l.new(t.outputs['Fac'], u.inputs['Height']); l.new(u.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = rough; return m

def add(o, m, smooth=False, bevel=0):
    if m: o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o
def box(x0, x1, y0, y1, z0, z1, m, bevel=.006, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)); o = bpy.context.object; o.scale = (x1-x0, y1-y0, z1-z0); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rot: o.rotation_euler = rot
    return add(o, m, bevel=bevel)
def tube(pts, r, m, res=6):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = res; c.use_fill_caps = True; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.order_u = min(3, len(pts)); s.use_endpoint_u = True
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = r[i] if isinstance(r, (list, tuple)) else r
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o)
    if m: c.materials.append(m)
    return o
def lathe(prof, m, loc=(0, 0, 0), seg=48, scale=(1, 1, 1)):
    v, f = [], []
    for r, z in prof:
        for i in range(seg): a = i / seg * math.tau; v.append((r * math.cos(a) * scale[0], r * math.sin(a) * scale[1], z))
    for j in range(len(prof) - 1):
        for i in range(seg): k = (i + 1) % seg; f.append((j*seg+i, j*seg+k, (j+1)*seg+k, (j+1)*seg+i))
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); o.location = loc; return add(o, m, True)
def ball(loc, s, m, rot=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=loc); o = bpy.context.object; o.scale = s if isinstance(s, tuple) else (s,) * 3
    if rot: o.rotation_euler = rot
    return add(o, m, True)
def group(objs, M):
    bpy.context.view_layer.update()
    for o in objs: o.matrix_world = M @ o.matrix_world
def count(): return len(bpy.context.scene.objects)
def since(n): return list(bpy.context.scene.objects)[n:]
def at(x, y, deg, z=0, s=1): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(D(deg), 4, 'Z') @ Matrix.Scale(s, 4)

def cloth(parts, m, voxel=.010, fold=.017, seed=0, smooth=6):   # 几块形体熔成一件袍子，再压出衣褶
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); v, f = [], []
    for o in parts:
        e = o.evaluated_get(dg); me = e.to_mesh(); b = len(v); v += [o.matrix_world @ p.co for p in me.vertices]; f += [[b + i for i in p.vertices] for p in me.polygons]; e.to_mesh_clear()
    for o in parts: bpy.data.objects.remove(o)
    me = bpy.data.meshes.new('robe'); me.from_pydata(v, [], f); o = bpy.data.objects.new('robe', me); bpy.context.collection.objects.link(o); add(o, m, True)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True
    q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = smooth
    bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = bpy.data.meshes.new_from_object(e); o.modifiers.clear(); o.data = me; me.materials.clear(); me.materials.append(m)
    nr = [v.normal.copy() for v in me.vertices]; crease = lambda t: abs(math.sin(t)) ** .55 - .72
    for i, v in enumerate(me.vertices):      # 衣褶：从领口、腰带向外散开的折线，越往外越深，走向带一点乱
        x, y, z = v.co; rr = math.hypot(x, y); a = math.atan2(y, x); u = noise.noise(Vector((x * 2.6 + seed, y * 2.6, z * 2)))
        k = max(0, min(1, (rr - .08) / .22)); v.co += nr[i] * fold * k * (crease(a * 6 + u * 2.2 + z * 1.5) * .8 + .45 * crease(a * 13 + u * 3.5 - z * 2.5) + .5 * u)
    me.update(); [setattr(p, 'use_smooth', True) for p in me.polygons]; q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = 2; return o

# ---------- 五个人：袍色、冠、随身的东西各不相同 ----------
def palette():
    f = lambda n, c, tr: (mat(n, c, .82, noise=.16, scale=14, bump=.32, bscale=230, sheen=.04), mat(n + 't', tr, .7, noise=.2, scale=40, bump=.3, bscale=200))
    return dict(xw=f('xw', (.36, .022, .016), (.018, .012, .012)), xb=f('xb', (.42, .20, .040), (.06, .030, .015)), fz=f('fz', (.36, .315, .245), (.085, .06, .045)), lb=f('lb', (.030, .115, .185), (.42, .36, .24)), zl=f('zl', (.120, .165, .105), (.50, .47, .38)), fk=f('fk', (.105, .060, .036), (.03, .02, .016)), zh=f('zh', (.085, .060, .078), (.36, .05, .03)))
def stuff():
    return dict(hair=mat('hair', (.012, .009, .008), .42, bump=.7, bscale=70), grey=mat('grey', (.66, .65, .62), .5, bump=.7, bscale=70), skin=mat('skin', (.34, .19, .115), .6), bronze=mat('bronze', (.42, .27, .10), .32, .9, noise=.35, scale=24, bump=.15), iron=mat('iron', (.80, .80, .76), .42, .55, noise=.10, scale=20), lac=mat('lac', (.012, .009, .008), .22, coat=.5), red=mat('red', (.20, .012, .009), .46, noise=.18, scale=10, coat=.05), bamboo=mat('bamboo', (.46, .30, .13), .5, noise=.25, scale=40, bump=.2), jade=mat('jade', (.60, .70, .56), .16, noise=.10, scale=30, coat=.6), wood=mat('wood', (.17, .085, .040), .55, noise=.35, scale=9, bump=.3, bscale=30), meat=mat('meat', (.20, .070, .030), .38, noise=.4, scale=18, bump=.5, bscale=30), wine=mat('wine', (.34, .22, .09), .06, coat=.3), cord=mat('cord', (.40, .03, .02), .7))

def sword(X, L=.98, drawn=False):      # 沿 +x 放：柄在原点后面
    n0 = count(); tube([(-.20, 0, 0), (-.02, 0, 0)], .013, X['cord']); ball((-.215, 0, 0), (.012, .026, .026), X['bronze']); box(-.022, .004, -.032, .032, -.013, .013, X['bronze'], .005)
    if drawn: box(.004, L - .2, -.023, .023, -.0035, .0035, X['iron'], .003)
    else: box(.004, L - .2, -.024, .024, -.012, .012, X['lac'], .008); box(.20, .25, -.028, .028, -.015, .017, X['jade'], .005); box(L - .235, L - .195, -.028, .028, -.015, .015, X['bronze'], .005)
    return since(n0)
def jue(X, r=.052):       # 玦：有缺口的玉环
    n0 = count(); v = []; c = bpy.data.curves.new('j', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 8; c.use_fill_caps = True; s = c.splines.new('POLY'); N = 60; s.points.add(N)
    for i in range(N + 1): a = D(14) + (math.tau - D(28)) * i / N; s.points[i].co = (r * .72 * math.cos(a), r * .72 * math.sin(a), 0, 1); s.points[i].radius = r * .30
    o = bpy.data.objects.new('jue', c); bpy.context.collection.objects.link(o); c.materials.append(X['jade']); o.scale = (1, 1, .42); return since(n0)
def head(k, P, X, z, x=.02):
    robe, trim = P[k]; hair = X['grey'] if k == 'fz' else X['hair']
    lathe([(.056, z - .20), (.056, z - .06)], X['skin'], (x, 0, 0)); ball((x + .014, 0, z), (.088, .078, .108), X['skin']); ball((x - .012, 0, z + .022), (.098, .090, .108), hair); ball((x - .050, 0, z - .058), (.062, .076, .088), hair)
    for i in range(9): a = D(-64 + i * 16); tube([(x + .085 * math.cos(a) - .006, .083 * math.sin(a), z + .045), (x + .045 * math.cos(a) - .02, .045 * math.sin(a), z + .118), (x - .034, 0, z + .135)], .010, hair, 2)
    if k == 'lb':      # 竹皮冠：一块向后斜的长板
        tube([(x + .055, .055, z + .085), (x + .02, 0, z + .13), (x + .055, -.055, z + .085)], .007, X['lac'], 2)
        n0 = count(); box(-.155, .075, -.046, .046, -.006, .006, X['bamboo'], .003); [box(-.155, .075, y - .003, y + .003, .005, .010, X['wood'], .001) for y in (-.044, -.022, 0, .022, .044)]; group(since(n0), Matrix.Translation((x - .035, 0, z + .155)) @ Matrix.Rotation(D(14), 4, 'Y'))
    elif k == 'xw':    # 束发铜冠，红缨
        lathe([(.0, z + .178), (.020, z + .176), (.030, z + .155), (.040, z + .112)], X['bronze'], (x - .02, 0, 0)); tube([(x - .02, -.075, z + .148), (x - .02, .075, z + .148)], .0045, X['bronze'], 3); [tube([(x - .045, y, z + .135), (x - .10, y * 1.4, z + .11), (x - .118, y * 1.6, z + .02)], .0045, X['cord'], 2) for y in (-.016, .016)]
    elif k == 'fk':    # 头发上指
        r = random.Random(3)
        for i in range(70): a = r.uniform(0, math.tau); q = r.uniform(.2, 1); b = Vector((x - .015 + .08 * q * math.cos(a), .075 * q * math.sin(a), z + .06 + .05 * (1 - q))); d = Vector((math.cos(a) * q * .07 - .01, math.sin(a) * q * .07, .10 + r.uniform(0, .05))); tube([b, b + d * .5, b + d], [.010, .007, .001], hair, 1)
    elif k == 'zl':    # 黑色小冠
        box(x - .062, x + .024, -.036, .036, z + .105, z + .165, X['lac'], .012); tube([(x - .02, -.07, z + .135), (x - .02, .07, z + .135)], .005, X['bamboo'], 3)
    elif k == 'zh':
        ball((x - .02, 0, z + .135), (.036, .036, .034), hair); tube([(x + .076, .03, z + .06), (x + .02, .092, z + .055), (x - .09, .05, z + .05), (x - .09, -.05, z + .05), (x + .02, -.092, z + .055), (x + .076, -.03, z + .06), (x + .076, .03, z + .06)], .009, X['cord'], 2)
    else: ball((x - .022, 0, z + .142), (.040, .040, .036), hair); tube([(x - .022, -.075, z + .142), (x - .022, .075, z + .142)], .006, X['bamboo'] if k == 'fz' else X['bronze'], 3)
def collar(P, k, z, x=0, w=1):     # 交领
    t = P[k][1]; tube([(x - .072, .0, z + .035), (x - .035, .085 * w, z + .028), (x + .06, .062 * w, z - .02), (x + .155, -.045, z - .15)], .017, t, 3); tube([(x - .072, .0, z + .035), (x - .035, -.085 * w, z + .028), (x + .06, -.062 * w, z - .02), (x + .150, .030, z - .13)], .0165, t, 3)
def sit(k, P, X, up=False, bow=0, turn=0):        # 跪坐，脸朝 +x。up：直起身子，手按剑
    n0 = count(); robe, trim = P[k]; h = .20 if up else 0; fx = .10 if up else 0; g = 1.10 if k == 'xw' else 1; p = []
    p += [ball((-.10 + fx, 0, .13), (.33, .285, .13), None), ball((-.25, 0, .09), (.27, .27, .085), None), ball((.02, 0, .07), (.36, .31, .06), None), tube([(-.12 + fx, .105, .26 + h * .6), (.16, .135, .20), (.33, .15, .095)], [.135, .12, .085], None), tube([(-.12 + fx, -.105, .26 + h * .6), (.16, -.135, .20), (.33, -.15, .095)], [.135, .12, .085], None)]
    p += [tube([(-.10 + fx, 0, .22), (-.08 + fx, 0, .50 + h), (-.03 + fx, 0, .72 + h)], [.185, .165, .15], None), ball((-.035 + fx, 0, .71 + h), (.115, .215, .085), None)]
    zs = .735 + h; a = [(-.03 + fx, .165, zs), (.05 + fx, .285, zs - .17), (.20 + fx, .175, .47 + h * .7), (.285 + fx, .045, .455 + h * .7)]; b = [(q[0], -q[1], q[2]) for q in a]
    if up: b = [(-.03 + fx, -.165, zs), (.0 + fx, -.32, zs - .20), (.12 + fx, -.34, .50 + h * .4), (.24 + fx, -.33, .44 + h * .4)]
    p += [tube(a, [.068, .070, .080, .078], None), tube(b, [.068, .070, .080, .078], None)]
    cloth(p, robe, seed=hash(k) % 97)
    tube([(.285 + fx, .052, .53 + h * .7), (.345 + fx, .060, .455 + h * .7), (.300 + fx, .055, .37 + h * .7)], .018, trim, 3)
    if not up: tube([(.285, -.052, .53), (.345, -.060, .455), (.300, -.055, .37)], .018, trim, 3)
    ball((.345 + fx, 0 if not up else .03, .462 + h * .7), (.034, .046, .034), X['skin'])
    tube([(-.27 + fx, 0, .43 + h), (-.10 + fx, .19, .42 + h), (.12 + fx, .09, .43 + h), (.12 + fx, -.09, .43 + h), (-.10 + fx, -.19, .42 + h), (-.27 + fx, 0, .43 + h)], .020, trim, 3)
    collar(P, k, zs + .055, -.02 + fx); n1 = count(); head(k, P, X, .955 + h, .012 + fx); pv = Vector((.0 + fx, 0, .84 + h)); group(since(n1), Matrix.Translation(pv) @ Matrix.Rotation(D(turn), 4, 'Z') @ Matrix.Rotation(D(bow), 4, 'Y') @ Matrix.Translation(-pv))
    if up:
        n2 = count(); sword(X, 1.02); group(since(n2), Matrix.Translation((.30, -.33, .60)) @ Matrix.Rotation(D(152), 4, 'Z') @ Matrix.Rotation(D(18), 4, 'Y')); ball((.36, -.335, .585), (.045, .036, .034), X['skin'])
    elif k in ('xw', 'xb'): n2 = count(); sword(X, 1.02 if k == 'xw' else .9); group(since(n2), Matrix.Translation((.16, -.42, .035)) @ Matrix.Rotation(D(176), 4, 'Z'))
    elif k == 'fz': n2 = count(); jue(X, .062); group(since(n2), Matrix.Translation((.30, .235, .335)) @ Matrix.Rotation(D(50), 4, 'Z') @ Matrix.Rotation(D(20), 4, 'Y')); tube([(.02, .20, .43), (.16, .25, .40), (.27, .235, .345)], .006, X['cord'], 2)
    o = since(n0); group(o, Matrix.Scale(g, 4)); return o
def stand(k, P, X, pose):          # 站着，脸朝 +x
    n0 = count(); robe, trim = P[k]; p = [lathe([(0, .08), (.34, .08), (.26, .45), (.175, .85), (.155, 1.0), (.17, 1.2), (.15, 1.36), (.07, 1.42), (0, 1.43)], None, scale=(.80, 1.06, 1)), ball((-.01, 0, 1.345), (.115, .225, .085), None)]
    for q in (-1, 1): tube([(.05 * q, q * .09, .14), (.05 * q + .05, q * .09, .03)], .05, X['lac'])
    if pose == 'door': la, ra = [(0, .18, 1.36), (.06, .40, 1.18), (.16, .46, .98)], [(0, -.18, 1.36), (.02, -.40, 1.12), (.10, -.46, .88)]
    elif pose == 'shield': la, ra = [(0, .18, 1.36), (.10, .34, 1.16), (.30, .20, 1.10)], [(0, -.18, 1.36), (.02, -.36, 1.14), (.20, -.34, .98)]
    elif pose == 'dance': la, ra = [(0, .18, 1.36), (-.04, .36, 1.26), (.06, .46, 1.20)], [(0, -.18, 1.36), (.20, -.30, 1.32), (.46, -.24, 1.34)]
    else: la, ra = [(0, .18, 1.36), (.06, .40, 1.34), (.12, .56, 1.32)], [(0, -.18, 1.36), (.06, -.40, 1.34), (.14, -.54, 1.32)]
    R = [.085, .105, .150] if k != 'fk' else [.085, .085, .070]
    p += [tube(la, R, None), tube(ra, R, None)]; cloth(p, robe, seed=5); ball(tuple(la[-1][i] + (la[-1][i] - la[-2][i]) * .22 for i in range(3)), .040, X['skin']); hd = tuple(ra[-1][i] + (ra[-1][i] - ra[-2][i]) * .24 for i in range(3)); ball(hd, .042, X['skin'])
    lathe([(.172, .98), (.182, 1.0), (.182, 1.045), (.172, 1.06)], trim, scale=(.86, 1.08, 1)); collar(P, k, 1.42, -.01); head(k, P, X, 1.565, .02)
    n2 = count()
    if pose in ('shield', 'door'):
        sword(X, .95); group(since(n2), Matrix.Translation(hd) @ (Matrix.Rotation(D(20), 4, 'Z') @ Matrix.Rotation(D(48), 4, 'Y') if pose == 'shield' else Matrix.Rotation(D(-100), 4, 'Z') @ Matrix.Rotation(D(52), 4, 'Y'))); n3 = count()   # 漆盾：上下两段弧肩，中脊鼓起
        v, f, NU, NV = [], [], 24, 40
        for j in range(NV + 1):
            t = j / NV * 2 - 1; w = .235 * (1 - .20 * math.exp(-((t - .18) / .10) ** 2)) * (1 if abs(t) < .86 else math.sqrt(max(0, 1 - ((abs(t) - .86) / .145) ** 2)) * .75 + .25)
            for i in range(NU + 1): u = i / NU * 2 - 1; v.append((.07 * (1 - u * u), u * w, t * .46))
        for j in range(NV):
            for i in range(NU): a = j * (NU + 1) + i; f.append((a, a + 1, a + NU + 2, a + NU + 1))
        me = bpy.data.meshes.new('sh'); me.from_pydata(v, [], f); o = bpy.data.objects.new('sh', me); bpy.context.collection.objects.link(o); add(o, X['red'], True); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .022
        tube([(.085, 0, -.42), (.088, 0, .42)], .010, X['lac'], 3); ball((.085, 0, .02), (.028, .05, .05), X['bronze']); group(since(n3), Matrix.Translation((.42, .08, 1.05)) @ Matrix.Rotation(D(-26), 4, 'Y') if pose == 'shield' else Matrix.Translation((.24, .56, .98)) @ Matrix.Rotation(D(-6), 4, 'X'))
    elif pose == 'dance': sword(X, .86, True); group(since(n2), Matrix.Translation(hd) @ Matrix.Rotation(D(6), 4, 'Z'))
    else: sword(X, .92, True); group(since(n2), Matrix.Translation((hd[0] + .07, hd[1], hd[2])) @ Matrix.Rotation(D(82), 4, 'Z'))     # 项伯的剑横在自己身前
    return since(n0)

# ---------- 帐内 ----------
def cup(X, x, y, a, M):      # 耳杯
    n0 = count(); lathe([(0, .008), (.030, .008), (.050, .028), (.056, .040), (.052, .040), (.046, .028), (.0, .020)], X['lac'], scale=(1, .66, 1)); lathe([(0, .0215), (.0455, .0285), (.051, .0395)], X['red'], scale=(.99, .655, 1)); lathe([(0, .031), (.047, .031)], X['wine'], scale=(1, .655, 1)); [box(-.030, .030, s * .036 - .008, s * .036 + .012 * (s > 0) + .0, .034, .040, X['red'], .003) for s in (-1, 1)]; group(since(n0), M @ at(x, y, a))
def table(X, P, x, y, deg, kind):      # 席和案；人坐在原点，案在前面
    M = at(x, y, deg); n0 = count(); box(-.52, .36, -.50, .50, .012, .030, X['mat'], .006)
    for a in ((-.52, -.47, -.50, .50), (.31, .36, -.50, .50), (-.52, .36, -.50, -.45), (-.52, .36, .45, .50)): box(*a, .012, .034, X['hem'], .004)
    x0 = .50; box(x0, x0 + .34, -.40, .40, .165, .185, X['lac'], .006); box(x0 + .022, x0 + .318, -.378, .378, .180, .188, X['red'], .004)
    for a in ((x0, x0 + .34, -.40, -.382), (x0, x0 + .34, .382, .40), (x0, x0 + .018, -.40, .40), (x0 + .322, x0 + .34, -.40, .40)): box(*a, .175, .200, X['lac'], .003)
    [box(x0 + dx, x0 + dx + .03, s * .34 - .03, s * .34 + .03, 0, .17, X['lac'], .006) for dx in (.02, .29) for s in (-1, 1)]
    group(since(n0), M); T = M @ Matrix.Translation((x0, 0, .188)); cup(X, .10, .12 if kind % 2 else -.14, 90 + 12 * kind, T); cup(X, .22, .24 if kind % 2 else -.27, 70, T)
    n1 = count(); lathe([(0, .010), (.050, .010), (.088, .020), (.092, .026), (.085, .024), (.0, .014)], X['lac']); lathe([(0, .0155), (.075, .0215)], X['red']); [ball((.034 * math.cos(q * 2.1 + kind), .030 * math.sin(q * 2.1 + kind), .034), (.032, .020, .016), X['meat'], (0, 0, q * 1.3)) for q in range(3)]; group(since(n1), T @ Matrix.Translation((.17, -.05 if kind % 2 else .03, 0)))
    n2 = count(); ly = -.29 if kind % 2 else .29; lathe([(0, 0), (.038, 0), (.034, .010), (.010, .020), (.009, .075), (.030, .085), (.046, .095), (.047, .112), (.041, .112), (.038, .100), (0, .096)], X['bronze']); lathe([(0, .103), (.039, .103)], X['oil']); tube([(.022, 0, .104), (.040, 0, .118)], .003, X['lac'], 2); flame((.040, 0, .134), .60); group(since(n2), T @ Matrix.Translation((.20, ly, 0)))
    c = T @ Vector((.24, ly, .27)); lamp(c, 2.4, .03)
def flame(p, s=1): return lathe([(0, -.022 * s), (.0065 * s, -.012 * s), (.0085 * s, 0), (.006 * s, .016 * s), (.0025 * s, .034 * s), (0, .044 * s)], FL, p, 16)
def lamp(p, e, r, c=(1, .56, .24)):
    d = bpy.data.lights.new('p', 'POINT'); d.energy = e; d.color = c; d.shadow_soft_size = r; o = bpy.data.objects.new('p', d); bpy.context.scene.collection.objects.link(o); o.location = p; return o
def wall(pts, m, z1=2.3, amp=.035, freq=9, lean=.0, hz=0):      # 帐幕：一排排竖褶
    v, f, L = [], [], [0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + (Vector(b) - Vector(a)).length)
    N = int(L[-1] / .02); K = 14; r = random.Random(int(pts[0][0] * 100) + len(pts))
    ph = [r.uniform(0, 6) for _ in range(5)]
    for j in range(K + 1):
        z = hz + (z1 - hz) * j / K
        for i in range(N + 1):
            s = L[-1] * i / N; k = max(q for q in range(len(pts) - 1) if L[q] <= s + 1e-6); t = (s - L[k]) / (L[k+1] - L[k]); a, b = Vector(pts[k]), Vector(pts[k+1]); p = a.lerp(b, t); d = (b - a).normalized(); nn = Vector((-d.y, d.x))
            w = amp * (math.sin(s * freq + ph[0]) + .5 * math.sin(s * freq * 2.3 + ph[1] + z) + .4 * math.sin(s * 1.7 + ph[2] + z * 1.2)) * (1 - .35 * j / K); q = p + nn * (w + lean * z); v.append((q.x, q.y, z))
    for j in range(K):
        for i in range(N): a = j * (N + 1) + i; f.append((a, a + 1, a + N + 2, a + N + 1))
    me = bpy.data.meshes.new('w'); me.from_pydata(v, [], f); o = bpy.data.objects.new('w', me); bpy.context.collection.objects.link(o); add(o, m, True); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; return o

def tent(X, open_door, low=False):
    X['mat'] = weave('mat', (.40, .29, .145), (.30, .205, .095), .030, .0105, bump=.6); X['hem'] = mat('hem', (.055, .018, .014), .8, noise=.45, scale=70, bump=.4, bscale=150); X['yan'] = weave('yan', (.250, .178, .096), (.185, .125, .064), .62, .0125, bump=.55); X['oil'] = mat('oil', (.10, .06, .02), .05)
    earth = mat('earth', (.060, .043, .030), .95, noise=.45, scale=3, bump=.9, bscale=14); out = mat('out', (.075, .060, .042), 1, noise=.35, scale=1.5, bump=.25, bscale=60) if low else mat('out', (.030, .034, .030), 1, noise=.5, scale=4, bump=1, bscale=10); cl = mat('cl', (.155, .105, .062), .9, noise=.28, scale=3, bump=.35, bscale=120)
    box(-9, 9, -7, 7, -.06, -.02, out, 0); box(-4.2 if low else -2.62, 2.70 if low else 2.80, -2.9 if low else -2.45, 2.9 if low else 2.45, -.05, 0, earth, 0)
    # 地上铺的大席，一条压一条
    if low: box(-3.6, 2.45, -2.4, 2.4, .0, .009, X['yan'], .003)
    else:
      for i in range(5): y = -2.17 + i * .87; box(-2.30, 2.12, y - .02, y + .87, .0, .008 + .0025 * (i % 2), X['yan'], .003); box(-2.30, 2.12, y - .02, y + .012, .009, .014, X['hem'], .002)
    Y0, Y1, XW, XE = -2.46, 2.46, -2.62, 2.66; g = .92 if low else .50; top = 2.52 if low else 1.55
    xw = -4 if low else XW; wall([(XE, DOOR[1] + g + .06), (XE, Y1), (xw, Y1), (xw, Y0), (XE, Y0), (XE, DOOR[1] - g - .06)], cl, top)
    if not low: [tube([(XE, y, 0), (XE, y, 1.6)], .032, X['wood']) for y in (DOOR[1] - g - .06, DOOR[1] + g + .06)]
    dc = mat('dc', (.21, .125, .062), .85, noise=.25, scale=4, bump=.35, bscale=120)
    if not open_door: wall([(XE + .02, g + .05), (XE + .02, -g - .05)], dc, top - .03, .045, 13)
    else:
        for s in (-1, 1): wall([(XE - .30, s * (g + .10)), (XE - .10, s * (g - .10)), (XE - .02, s * (g - .02)), (XE + .16, s * (g + .06))], dc, top - .03, .030, 40)
    # 帐角的兵器架和连枝灯
    if not low: [tube([(-2.52 + .03 * i, -2.30 + i * .13, 0), (-2.40, -2.26 + i * .13, 2.0)], .013, X['wood'], 3) for i in range(5)]
    L0 = Vector((-2.02, 2.02, 0)); n0 = count(); lathe([(0, 0), (.15, 0), (.14, .02), (.05, .05), (.022, .09), (.020, 1.28), (.03, 1.30), (0, 1.31)], X['bronze'])
    pts = [(0, 0, 1.42)] + [(.26 * math.cos(D(a)), .26 * math.sin(D(a)), 1.12) for a in (20, 110, 200, 290)]
    for q in pts:
        if q[0] or q[1]: tube([(0, 0, .92), (q[0] * .7, q[1] * .7, .90), (q[0], q[1], q[2] - .06)], .011, X['bronze'], 3)
        else: tube([(0, 0, 1.3), (0, 0, 1.36)], .012, X['bronze'], 3)
        lathe([(0, -.06), (.05, -.05), (.066, -.02), (.066, .0), (.058, -.002), (.05, -.022), (0, -.026)], X['bronze'], q); flame((q[0] + .035, q[1], q[2] + .028), 1.5)
    group(since(n0), Matrix.Translation(L0)); lamp(L0 + Vector((.10, -.10, 1.62)), 20 if low else 105, .11)
    for i, (k, s) in enumerate(SEAT.items()): table(X, None, *s, i)
    # 东北角温酒的铜鼎和酒壶
    n0 = count(); lathe([(0, .16), (.10, .165), (.155, .21), (.17, .29), (.175, .33), (.158, .33), (.150, .29), (.0, .24)], X['bronze']); lathe([(0, .295), (.152, .295)], X['wine']); [tube([(.12 * math.cos(D(a)), .12 * math.sin(D(a)), .20), (.15 * math.cos(D(a)), .15 * math.sin(D(a)), 0)], .022, X['bronze'], 3) for a in (90, 210, 330)]; [tube([(s * .165, -.05, .33), (s * .18, -.04, .40), (s * .18, .04, .40), (s * .165, .05, .33)], .012, X['bronze'], 3) for s in (-1, 1)]; group(since(n0), Matrix.Translation((1.62, 1.62, 0)))
    for x, y, s in ((2.05, 1.28, 1), (2.12, 1.72, .85)): n0 = count(); lathe([(0, 0), (.09, 0), (.10, .03), (.085, .05), (.15, .16), (.155, .22), (.12, .31), (.06, .37), (.055, .44), (.075, .47), (.06, .47), (.045, .44), (0, .40)], X['lac']); lathe([(.1545, .185), (.158, .20), (.157, .225)], X['red']); group(since(n0), at(x, y, 0, 0, s))

def look(cam, p, t): cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
def world(c, s): w = bpy.context.scene.world = bpy.data.worlds.new('w'); w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = s
def area(p, t, e, c, sz): d = bpy.data.lights.new('a', 'AREA'); d.energy = e; d.color = c; d.size = sz; o = bpy.data.objects.new('a', d); bpy.context.scene.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); return o

def setup(sc):
    sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 3; sc.render.resolution_percentage = PCT; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .4
    try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)
def topcam(sc):     # 正上方看下来，镜头很长，几乎没有透视
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); z = 11.; c.sensor_width = 36; wm = W / PXM; c.lens = 36 * (z - .4) / wm; ox = (W / 2 - CX) / PXM; o.location = (0, 0, z); c.shift_x = ox / wm * (z - .4) / (z - .4); sc.camera = o; sc.render.resolution_x = W; sc.render.resolution_y = H
def crop(sc, x, y, r):    # 只渲染这一块
    sc.render.use_border = True; sc.render.use_crop_to_border = False; px, py = CX + x * PXM, H / 2 + y * PXM; sc.render.border_min_x = max(0, (px - r) / W); sc.render.border_max_x = min(1, (px + r) / W); sc.render.border_min_y = max(0, (py - r) / H); sc.render.border_max_y = min(1, (py + r) / H)

EL, AZ, FIG = 34, 0, (2.60, .02)
def shot(name):
    global FL
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; setup(sc); FL = mat('fl', (1, .5, .1), 1, emit=(1, .50, .13), es=9); P, X = palette(), stuff()
    if name in ('zhuang', 'bo', 'jue', 'slip'):
        sc.render.film_transparent = True; world((.30, .22, .15), .55); lamp((-2.2, 2.2, 3.2), 330, .25); c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = (0, 0, 9); c.type = 'ORTHO'; sc.camera = o; r = 240
        if name in ('zhuang', 'bo'): stand('zh' if name == 'zhuang' else 'xb', P, X, 'dance' if name == 'zhuang' else 'guard'); c.ortho_scale = 2.7 if name == 'zhuang' else 3.3; o.location = (.35 if name == 'zhuang' else 0, 0, 9); sc.render.resolution_x = sc.render.resolution_y = 520
        elif name == 'jue': jue(X, .06); tube([(-.043, 0, .0), (-.075, .010, .01), (-.115, -.006, .0)], .005, X['cord'], 2); c.ortho_scale = .26; sc.render.resolution_x = sc.render.resolution_y = 200
        else: b = box(-.5, .5, -.23, .23, 0, .06, mat('sl', (.20, .125, .062), .62, noise=.30, scale=4, bump=.35, bscale=22), .014); c.ortho_scale = 1.04; sc.render.resolution_x = 260; sc.render.resolution_y = 130
    elif name == 'door':     # 从项王的席上看出去：帷掀开，早晨的光斜进来，樊哙的影子一直落到案上。人只有影子和衣摆
        tent(X, True, True); world((.10, .14, .19), .30); group(stand('fk', P, X, 'door'), at(*FIG, 180, 0, 1.12))
        d = bpy.data.lights.new('sun', 'SUN'); d.energy = 9; d.color = (1, .90, .76); d.angle = D(.7); o = bpy.data.objects.new('sun', d); sc.collection.objects.link(o); o.rotation_euler = Vector((-math.cos(D(EL)) , math.cos(D(EL)) * math.tan(D(AZ)), -math.sin(D(EL)))).to_track_quat('-Z', 'Y').to_euler()
        n0 = count(); sword(X, 1.02); group(since(n0), Matrix.Translation((-1.30, -.47, .06)) @ Matrix.Rotation(D(8), 4, 'Z'))
        sky = mat('sky', (.2, .3, .4), 1, emit=(.55, .66, .78), es=1.3); b = box(7, 7.1, -9, 9, -1, 7, sky, 0); b.visible_shadow = False; roof = mat('roof', (.09, .06, .035), .95); box(-4.2, 2.7, -2.6, 2.6, 2.6, 2.66, roof, 0)
        area((-2.6, 1.6, 2.3), (-.6, 0, .2), 26, (1, .60, .30), .8)
        c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); c.lens = 28; look(o, (-2.50, -.26, 2.02), (.13, .0, .0)); sc.camera = o; sc.render.resolution_x = 1600; sc.render.resolution_y = 900
    else:
        tent(X, False); world((.10, .13, .17), .34); topcam(sc); area((-.4, .6, 5.5), (0, 0, 0), 70, (1, .76, .52), 2.4); area((4.2, 0, 2.0), (1.6, 0, .3), 7, (.50, .68, 1), 1.2)
        if name[:3] == 'fan': group(stand('fk', P, X, 'shield'), at(*FAN, dict(w=180, e=0, n=90, s=-90)[name[4]])); crop(sc, *FAN, 215)
        elif name == 'all': [group(sit(k, P, X), at(*SEAT[s], .03)) for k, s in dict(xw='w1', xb='w2', fz='n', lb='s', zl='e').items()]
        elif name == 'ji': group(sit('xw', P, X, True), at(*SEAT['w1'], .03)); crop(sc, SEAT['w1'][0] + .02, 0, 118)
        elif name == 'bg': sc.render.resolution_y = 1190     # 空席上下各多画 100 像素，免得竖屏露边
        else: k, s = name.split('_'); group(sit(k, P, X), at(*SEAT[s], .03)); a = D(SEAT[s][2]); crop(sc, SEAT[s][0] + .02 * math.cos(a), SEAT[s][1] + .02 * math.sin(a), 118)
    sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
for q in NAMES: shot(q)
