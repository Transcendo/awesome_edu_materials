# 门口的几幅画：Blender -b -P scene.py -- 输出目录 画面名[,画面名] [宽] [采样]
# 画面名：dusk 昨天傍晚；gone 人出门了，门口攒着报纸；out 进不去；open 门开了；back 行李回来了；broken 窗户破了；key 钥匙（透明底）
# 所有形体都由这个脚本生成，没有外部素材。
import bpy, sys, math, random
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]
OUT, NAMES = A[0], A[1].split(',')
WID = int(A[2]) if len(A) > 2 else 1920
SPP = int(A[3]) if len(A) > 3 else 96
R = random.Random(7)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------- 材质 ----------
def mat(name, col, rough=.7, metal=0, noise=0, scale=8, bump=0, bscale=40, coat=0, emit=None, es=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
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

def brick(name, c1, c2, mortar, w, h, ms, rough, wet=0, plane='XZ', bump=.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; b = n['Principled BSDF']
    g = n.new('ShaderNodeNewGeometry'); s = n.new('ShaderNodeSeparateXYZ'); c = n.new('ShaderNodeCombineXYZ'); l.new(g.outputs['Position'], s.inputs[0]); l.new(s.outputs['X'], c.inputs['X']); l.new(s.outputs['Z' if plane == 'XZ' else 'Y'], c.inputs['Y'])
    wob = n.new('ShaderNodeTexNoise'); wob.inputs['Scale'].default_value = 3; l.new(g.outputs['Position'], wob.inputs['Vector']); wm = n.new('ShaderNodeVectorMath'); wm.operation = 'MULTIPLY_ADD'; wm.inputs[1].default_value = (.03 if plane == 'XZ' else .10,) * 3; l.new(wob.outputs['Color'], wm.inputs[0]); l.new(c.outputs[0], wm.inputs[2])
    t = n.new('ShaderNodeTexBrick'); l.new(wm.outputs[0], t.inputs['Vector'])
    for k, v in dict(Scale=1, **{'Mortar Size': ms, 'Mortar Smooth': .3, 'Brick Width': w, 'Row Height': h, 'Bias': 0}).items(): t.inputs[k].default_value = v
    t.inputs['Color1'].default_value = (*c1, 1); t.inputs['Color2'].default_value = (*c2, 1); t.inputs['Mortar'].default_value = (*mortar, 1)
    big = n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 1.1; big.inputs['Detail'].default_value = 9; l.new(g.outputs['Position'], big.inputs['Vector'])
    fine = n.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 34; fine.inputs['Detail'].default_value = 8; l.new(g.outputs['Position'], fine.inputs['Vector'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .3; mr.inputs[2].default_value = .72; mr.inputs[3].default_value = .5; mr.inputs[4].default_value = 1.35; l.new(big.outputs[0], mr.inputs[0])
    sc = n.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; l.new(t.outputs['Color'], sc.inputs[0]); l.new(mr.outputs[0], sc.inputs['Scale']); l.new(sc.outputs[0], b.inputs['Base Color'])
    ad = n.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .35; l.new(fine.outputs[0], ad.inputs[0]); iv = n.new('ShaderNodeMath'); iv.operation = 'MULTIPLY'; iv.inputs[1].default_value = -.9; l.new(t.outputs['Fac'], iv.inputs[0]); l.new(iv.outputs[0], ad.inputs[2])
    bu = n.new('ShaderNodeBump'); bu.inputs['Distance'].default_value = .025; l.new(ad.outputs[0], bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal'])
    if wet:   # 低洼的地方积水：又平又亮
        p = n.new('ShaderNodeTexNoise'); p.inputs['Scale'].default_value = .85; p.inputs['Detail'].default_value = 3; l.new(g.outputs['Position'], p.inputs['Vector'])
        r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .36; r.inputs[2].default_value = .50; r.inputs[3].default_value = .24; r.inputs[4].default_value = .035; l.new(p.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Roughness'])
        q = n.new('ShaderNodeMapRange'); q.inputs[1].default_value = .36; q.inputs[2].default_value = .50; q.inputs[3].default_value = bump; q.inputs[4].default_value = .03; l.new(p.outputs[0], q.inputs[0]); l.new(q.outputs[0], bu.inputs['Strength'])
    else: b.inputs['Roughness'].default_value = rough; bu.inputs['Strength'].default_value = bump
    return m

# ---------- 形体 ----------
def add(o, m, smooth=False, bevel=0, parent=None):
    if m: o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    return o
def box(x0, x1, y0, y1, z0, z1, m, bevel=.008, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0+x1)/2, (y0+y1)/2, (z0+z1)/2)); o = bpy.context.object; o.scale = (x1-x0, y1-y0, z1-z0); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rot: o.rotation_euler = rot
    return add(o, m, bevel=bevel)
def tube(pts, r, m, res=6):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = res; c.use_fill_caps = True; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.order_u = min(3, len(pts)); s.use_endpoint_u = True
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = r[i] if isinstance(r, (list, tuple)) else r
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def lathe(prof, m, loc=(0, 0, 0), seg=40, scale=(1, 1, 1)):
    v, f = [], []
    for r, z in prof:
        for i in range(seg): a = i / seg * math.tau; v.append((r * math.cos(a) * scale[0], r * math.sin(a) * scale[1], z))
    for j in range(len(prof) - 1):
        for i in range(seg): k = (i + 1) % seg; f.append((j*seg+i, j*seg+k, (j+1)*seg+k, (j+1)*seg+i))
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); o.location = loc; return add(o, m, True)
def ball(loc, s, m, rot=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=loc); o = bpy.context.object; o.scale = s
    if rot: o.rotation_euler = rot
    return add(o, m, True)
def group(objs, M):
    bpy.context.view_layer.update()
    for o in objs: o.matrix_world = M @ o.matrix_world
def since(n): return [o for o in bpy.context.scene.objects][n:]
def count(): return len(bpy.context.scene.objects)

DX = 1.55   # 门的正中
def umbrella(m, mr, R0=.60, H=.25):   # 撑开的伞：八根骨，边上往里收
    v, f, N, K = [], [], 96, 14
    for j in range(K + 1):
        t = j / K
        for i in range(N):
            a = i / N * math.tau; s = abs(math.sin(a * 4)); r = R0 * t * (1 - .075 * s * t); z = H * (1 - t ** 2.1) - .022 * s * t * t; v.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(K):
        for i in range(N): k = (i + 1) % N; f.append((j*N+i, (j+1)*N+i, (j+1)*N+k, j*N+k))
    me = bpy.data.meshes.new('u'); me.from_pydata(v, [], f); o = bpy.data.objects.new('u', me); bpy.context.collection.objects.link(o); add(o, m, True); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .004
    for i in range(8): a = i / 8 * math.tau; tube([(R0*t*math.cos(a), R0*t*math.sin(a), H*(1-t**2.1)+.005) for t in (0, .3, .55, .8, 1)] , .0035, mr, 2); ball((R0*math.cos(a), R0*math.sin(a), 0), (.008,)*3, mr)
    tube([(0, 0, H + .07), (0, 0, -.62)], .008, mr, 3)

def kid(P, walk=False, brolly=True):   # 只有背影：书包、校服、裤腿、鞋
    n0 = count(); jac, trs, sho, bag, hair, skin = P['jacket'], P['trouser'], P['shoe'], P['bag'], P['hair'], P['skin']; st = .17 if walk else 0
    for k, d in ((-1, st), (1, -st)):
        tube([(k*.075, 0, .80), (k*.08, d*.35 - .01, .46), (k*.085, d, .09)], [.088, .070, .058], trs); ball((k*.09, d - 0 + .045, .045), (.05, .115, .045), sho); box(k*.09 - .046, k*.09 + .046, d - .07, d + .15, 0, .022, P['sole'], .008)
    lathe([(0, .70), (.155, .70), (.170, .74), (.168, .86), (.160, 1.0), (.172, 1.13), (.165, 1.20), (.115, 1.255), (.06, 1.275), (0, 1.28)], jac, scale=(1.08, .72, 1)); lathe([(.168, .70), (.175, .72), (.168, .745)], P['trim'], scale=(1.09, .74, 1))
    lathe([(.056, 1.22), (.052, 1.32)], skin); tube([(-.06, -.03, 1.265), (0, -.062, 1.285), (.06, -.03, 1.265)], .022, jac)
    ball((0, .005, 1.415), (.098, .108, .122), skin); ball((0, -.012, 1.432), (.108, .114, .122), hair); ball((0, -.045, 1.37), (.09, .075, .075), hair); [ball((k*.1, .01, 1.40), (.016, .026, .034), skin) for k in (-1, 1)]
    # 左臂垂着，右臂举着伞
    tube([(-.165, 0, 1.185), (-.225, -.01, 1.0), (-.215, .05, .80)], [.056, .050, .042], jac); ball((-.213, .062, .765), (.032, .036, .046), skin)
    if brolly: tube([(.165, 0, 1.185), (.235, .02, 1.02), (.185, .19, 1.10)], [.056, .050, .042], jac); ball((.18, .215, 1.12), (.036, .036, .042), skin)
    else: tube([(.165, 0, 1.185), (.225, -.01, 1.0), (.215, -.07, .80)], [.056, .050, .042], jac); ball((.213, -.08, .765), (.032, .036, .046), skin)
    b = box(-.150, .150, -.265, -.105, .84, 1.225, bag, .055); b2 = box(-.115, .115, -.310, -.24, .865, 1.03, bag, .03); box(-.112, .112, -.3115, -.309, 1.0, 1.008, P['trim'], .001); tube([(-.04, -.18, 1.22), (0, -.18, 1.275), (.04, -.18, 1.22)], .010, bag); [tube([(k*.10, -.13, 1.2), (k*.115, .0, 1.265), (k*.12, .115, 1.15)], .018, bag) for k in (-1, 1)]
    if brolly:
        n1 = count(); umbrella(P['brolly'], P['rib']); group(since(n1), Matrix.Translation((.165, .16, 1.60)) @ Matrix.Rotation(math.radians(9), 4, 'X') @ Matrix.Rotation(math.radians(6), 4, 'Y') @ Matrix.Rotation(.2, 4, 'Z'))
    return since(n0)

def key_mesh(M, P):   # 黄铜钥匙，系着红绳和小木牌
    n0 = count(); br = P['brass']
    bpy.ops.mesh.primitive_torus_add(major_radius=.0115, minor_radius=.0028, major_segments=48, minor_segments=16, location=(0, 0, 0)); add(bpy.context.object, br, True)
    tube([(0, -.011, 0), (0, -.052, 0)], .0026, br); ball((0, -.0135, 0), (.0045, .0045, .0045), br); ball((0, -.053, 0), (.0032,)*3, br); box(0, .011, -.050, -.046, -.0013, .0013, br, .0006); box(0, .008, -.043, -.0395, -.0013, .0013, br, .0006); box(.008, .011, -.050, -.0435, -.0013, .0013, br, .0005)
    tube([(0, .010, .003), (-.006, .024, .004), (.004, .036, .003), (.001, .046, .002)], .0015, P['cord']); tube([(0, .010, -.003), (.007, .022, .001), (-.003, .034, .003), (.001, .046, .002)], .0015, P['cord'])
    box(-.0105, .0125, .044, .082, -.0015, .0025, P['tag'], .0018); group(since(n0), M); return since(n0)

def build(s):
    reset(); sc = bpy.context.scene; dusk = s == 'dusk'
    P = dict(jacket=mat('j', (.10, .17, .24), .75, bump=.25, bscale=90), trouser=mat('t', (.028, .034, .046), .8, bump=.2, bscale=80), shoe=mat('s', (.52, .50, .46), .6), sole=mat('so', (.7, .68, .62), .6), bag=mat('b', (.44, .235, .055), .7, noise=.2, bump=.35, bscale=160), hair=mat('h', (.012, .010, .010), .5, bump=.5, bscale=120), skin=mat('sk', (.50, .30, .20), .55), trim=mat('tr', (.62, .62, .58), .6),
             brolly=mat('um', (.42, .032, .024), .34, noise=.1, scale=5, coat=.35), rib=mat('ri', (.09, .08, .08), .3, .8), brass=mat('br', (.80, .50, .16), .24, 1, noise=.15, scale=300), cord=mat('co', (.55, .03, .02), .6), tag=mat('ta', (.50, .30, .13), .55, noise=.25, scale=120))
    if s == 'key':
        key_mesh(Matrix.Rotation(math.radians(0), 4, 'X'), P); w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.25, .32, .38, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
        for loc, e, c, sz in (((-.12, .10, .16), .55, (1, .80, .55), .08), ((.2, -.1, .1), .10, (.6, .8, 1), .2)): d = bpy.data.lights.new('a', 'AREA'); d.energy = e; d.color = c; d.size = sz; o = bpy.data.objects.new('a', d); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = .150; o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = (0, .014, .5); sc.camera = o; sc.render.resolution_x = 160; sc.render.resolution_y = 400; sc.render.film_transparent = True; return
    wall = brick('wall', (.115, .125, .130), (.070, .080, .088), (.155, .150, .140), .25, .072, .0075, .72); pav = brick('pave', (.115, .118, .112), (.070, .076, .078), (.022, .024, .024), 1.05, .62, .016, .75, wet=0 if dusk else 1, plane='XY', bump=.55)
    stone = mat('stone', (.20, .20, .185), .62 if dusk else .35, noise=.3, scale=5, bump=.5, bscale=26); wood = mat('wood', (.19, .062, .030), .5, noise=.4, scale=6, bump=.35, bscale=30); dark = mat('dark', (.035, .028, .024), .6); iron = mat('iron', (.05, .048, .045), .4, .8, bump=.3); tile = mat('tile', (.055, .062, .068), .55 if dusk else .28, noise=.35, scale=9, bump=.4, bscale=30); frame = mat('frame', (.085, .13, .115), .45, noise=.3, scale=12, bump=.3)
    pot = mat('pot', (.27, .105, .055), .6, noise=.25, scale=14, bump=.3); leaf = mat('leaf', (.045, .12, .045), .42, noise=.4, scale=20); soil = mat('soil', (.03, .022, .016), .9)
    # 墙：门洞和窗洞留空
    WX, W2, WZ0, WZ1 = -.62, .47, 1.02, 2.02
    def w(x0, x1, z0, z1): box(x0, x1, 0, .34, z0, z1, wall, 0)
    w(-16, WX - W2, 0, 4); w(WX - W2, WX + W2, 0, WZ0); w(WX - W2, WX + W2, WZ1, 4); w(WX + W2, DX - .56, 0, 4); w(DX - .56, DX + .56, 2.42, 4); w(DX + .56, 9, 0, 4)
    box(-16, WX + .85, -.05, .02, 0, .34, stone, .012); box(WX + .85, DX - .74, -.05, .02, 0, .34, stone, .012); box(DX + .74, 9, -.05, .02, 0, .34, stone, .012)
    # 门框、门楣、台阶
    for k in (-1, 1): box(DX + k*.65 - .10, DX + k*.65 + .10, -.07, .30, .28, 2.42, stone, .014)
    box(DX - .84, DX + .84, -.10, .30, 2.42, 2.66, stone, .018); box(DX - .92, DX + .92, -.40, .34, 0, .15, stone, .02); box(DX - .76, DX + .76, -.10, .34, .15, .29, stone, .018)
    # 门
    opn = s == 'open'; n0 = count(); 
    for i in range(6): box(i*.183 + .003, (i+1)*.183 - .003, 0, .05, 0, 2.10, wood, .006)
    for z in (.32, 1.05, 1.78): box(.04, 1.06, -.018, .0, z - .045, z + .045, wood, .006)
    box(.93, 1.02, -.026, -.012, .92, 1.10, iron, .006); lathe([(.026, 0), (.024, .035), (0, .04)], iron, (.975, -.03, 1.055)); 
    door = since(n0); group(door, Matrix.Translation((DX - .55, .14, .30)) @ Matrix.Rotation(math.radians(78 if opn else 0), 4, 'Z'))
    if opn:   # 屋里：暖墙、木地板、一张小桌
        wm = mat('iw', (.62, .46, .28), .85, noise=.1); fl = mat('fl', (.24, .12, .055), .45, noise=.3); box(DX - 1.3, DX + 1.3, 2.7, 2.8, 0, 3, wm, 0); box(DX - 1.4, DX - 1.3, .34, 2.8, 0, 3, wm, 0); box(DX + 1.3, DX + 1.4, .34, 2.8, 0, 3, wm, 0); box(DX - 1.4, DX + 1.4, .34, 2.8, .2, .29, fl, 0); box(DX - 1.4, DX + 1.4, .34, 2.8, 2.9, 3, wm, 0)
        box(DX + .02, DX + .75, 2.1, 2.6, .92, .97, wood, .01); [box(x, x + .05, 2.12, 2.17, .29, .92, wood, .005) for x in (DX + .06, DX + .66)]; lathe([(0, 0), (.05, .0), (.085, .06), (.09, .065), (.08, .06), (0, .02)], mat('bowl', (.75, .78, .76), .25, coat=.5), (DX + .30, 2.25, .97)); box(DX - .55, DX - .15, 2.66, 2.70, 1.35, 1.9, frame, .01)
        L('POINT', (DX + .1, 1.35, 2.45), 62, (1, .66, .34), .12)
    else: box(DX - .6, DX + .6, .24, .30, .28, 2.45, dark, 0)
    # 窗
    lit = s == 'back'; box(WX - W2 - .09, WX + W2 + .09, -.12, .10, WZ0 - .09, WZ0, stone, .012); box(WX - W2 - .06, WX + W2 + .06, -.05, .08, WZ1, WZ1 + .12, stone, .012)
    for x0, x1, z0, z1 in ((-W2, -W2 + .055, WZ0, WZ1), (W2 - .055, W2, WZ0, WZ1), (-.03, .03, WZ0, WZ1), (-W2, W2, WZ0, WZ0 + .055), (-W2, W2, WZ1 - .055, WZ1), (-W2, W2, WZ0 + .60, WZ0 + .64)): box(WX + x0, WX + x1, .04 if z1 - z0 > .5 else .043, .10, z0, z1, frame, .006)
    glass = mat('glass', (.02, .032, .04), .06, coat=1); g2 = mat('gl2', (.9, .55, .25), .5, emit=(1, .50, .17), es=.62); cur = mat('cur', (.62, .40, .22), .9, emit=(1, .42, .12), es=.30)
    if s == 'broken':   # 右下角那块玻璃：碎了一个大洞，边上留着尖
        panes = [(-W2, 0, WZ0 + .62, WZ1), (0, W2, WZ0 + .62, WZ1), (-W2, 0, WZ0, WZ0 + .62)]; cx, cz = WX + .235, WZ0 + .33; edge = mat('edge', (.17, .28, .31), .12, coat=1); q = [(WX + .02, WZ0 + .04), (WX + .235, WZ0 + .04), (WX + W2 - .04, WZ0 + .04), (WX + W2 - .04, WZ0 + .33), (WX + W2 - .04, WZ0 + .61), (WX + .235, WZ0 + .61), (WX + .02, WZ0 + .61), (WX + .02, WZ0 + .33)]
        for i in range(8):
            a, b = q[i], q[(i + 1) % 8]; t = (.62, .22, .40, .74, .18, .55, .30, .46)[i]; tip = (a[0]*.5 + b[0]*.5 + (cx - (a[0]+b[0])/2) * t, a[1]*.5 + b[1]*.5 + (cz - (a[1]+b[1])/2) * t); v = [(a[0], .066, a[1]), (b[0], .066, b[1]), (tip[0], .066, tip[1])]; v += [(x, .074, z) for x, y, z in v]; me = bpy.data.meshes.new('g'); me.from_pydata(v, [], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]); o = bpy.data.objects.new('g', me); sc.collection.objects.link(o); add(o, edge)
        for i in range(16):
            x, y, r = WX + .05 + .5 * R.random(), -.25 - .55 * R.random(), .03 + .06 * R.random(); a0 = R.random() * 6; v = [(x + r * math.cos(a0 + a) * (.6 + .6 * R.random()), y + r * math.sin(a0 + a) * (.6 + .6 * R.random()), .012 + .03 * R.random()) for a in (0, 2, 4)]; me = bpy.data.meshes.new('g'); me.from_pydata(v, [], [(0, 1, 2)]); o = bpy.data.objects.new('g', me); sc.collection.objects.link(o); add(o, edge); m2 = o.modifiers.new('s', 'SOLIDIFY'); m2.thickness = .006
    else: panes = [(-W2, W2, WZ0, WZ1)]
    for x0, x1, z0, z1 in panes: box(WX + x0, WX + x1, .068, .074, z0, z1, g2 if lit else glass, 0)
    if lit:
        for k in (-1, 1): [tube([(WX + k*(W2 - .03 - i*.05), .060 - .004*(i % 2), WZ0 + .05), (WX + k*(W2 - .03 - i*.05), .060 - .004*(i % 2), WZ1 - .05)], .016, cur, 2) for i in range(4)]
        L('AREA', (WX, -.10, 1.55), 9, (1, .62, .30), .8, (WX + .1, -3, .2))
    if s in ('broken', 'gone', 'out', 'open', 'back', 'dusk'): box(WX - W2, WX + W2, .30, .34, WZ0, WZ1, dark, 0)
    # 屋檐：一排排小瓦
    box(-16, 9, -.34, .3, 3.02, 3.10, wood, .01)
    for i in range(125): x = -15.8 + i * .2; tube([(x, -.52, 3.10), (x, .4, 3.45)], .062, tile, 3); tube([(x + .1, -.50, 3.075), (x + .1, .4, 3.40)], .055, tile, 2); lathe([(0, 0), (.066, 0), (.066, .03), (0, .03)], tile, (x, -.53, 3.10)).rotation_euler = (math.radians(90), 0, 0)
    # 门灯：弯铁臂、搪瓷罩
    LX = DX - .98; LZ = 2.34; tube([(LX, .02, LZ + .02), (LX, -.10, LZ + .17), (LX, -.30, LZ + .20), (LX, -.38, LZ + .08)], .012, iron); lathe([(.03, .075), (.05, .07), (.075, .03), (.17, -.035), (.175, -.045), (.165, -.040), (.07, .02), (.04, .05)], mat('shade', (.05, .12, .105), .3, coat=.6), (LX, -.38, LZ)); lathe([(.05, 0), (.05, .015)], iron, (LX, .0, LZ - .01)).rotation_euler = (math.radians(90), 0, 0)
    ball((LX, -.38, LZ - .035), (.034, .034, .045), mat('bulb', (.9, .8, .6), .3, emit=(1, .70, .38), es=0 if dusk else 38))
    if not dusk: L('POINT', (LX, -.38, LZ - .085), 165, (1, .66, .36), .045)
    # 门边的东西：花盆、信箱
    def plant(x, y, k, n=26): 
        lathe([(0, 0), (.10*k, 0), (.145*k, .22*k), (.165*k, .225*k), (.165*k, .26*k), (.14*k, .26*k), (.13*k, .21*k), (0, .21*k)], pot, (x, y, 0)); ball((x, y, .20*k), (.13*k, .13*k, .02), soil)
        for i in range(n):
            a = R.random() * math.tau; h = (.26 + .42 * R.random()) * k; d = (.08 + .24 * R.random()) * k; p0, p1, p2 = Vector((x, y, .2*k)), Vector((x + d*.35*math.cos(a), y + d*.35*math.sin(a), .2*k + h*.8)), Vector((x + d*math.cos(a), y + d*math.sin(a), .2*k + h*(.72 + .3*R.random()))); v, f = [], []; sd = Vector((-math.sin(a), math.cos(a), 0))
            for j in range(9): t = j / 8; q = p0*(1-t)**2 + p1*2*t*(1-t) + p2*t*t; ww = .021*k*math.sin(math.pi*min(1, .12 + t*.88))**.8; v += [q - sd*ww + Vector((0, 0, .006*k)), q, q + sd*ww + Vector((0, 0, .006*k))]
            for j in range(8): b = j*3; f += [(b, b+1, b+4, b+3), (b+1, b+2, b+5, b+4)]
            me = bpy.data.meshes.new('lf'); me.from_pydata(v, [], f); o = bpy.data.objects.new('lf', me); sc.collection.objects.link(o); add(o, leaf, True)
    plant(DX + 1.28, -.30, 1.15); plant(DX + 1.72, -.42, .8, 18); plant(WX - .30, -.28, .85, 20)
    box(DX + .98, DX + 1.30, -.12, .0, 1.22, 1.62, mat('mail', (.055, .17, .115), .4, noise=.2, scale=10, bump=.2), .012); box(DX + 1.03, DX + 1.25, -.126, -.118, 1.50, 1.52, dark, .001)
    if s == 'gone':   # 门口攒着几份没人收的报纸和信
        pp = mat('paper', (.60, .57, .49), .8, noise=.18, scale=60)
        for x, y, z, a in ((.10, -.30, .185, 8), (.18, -.22, .185, -14), (.12, -.27, .245, 20)): o = lathe([(0, 0), (.034, 0), (.036, .15), (.034, .30), (0, .30)], pp, seg=20); group([o], Matrix.Translation((DX + x, y, z)) @ Matrix.Rotation(math.radians(a), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'Y')); 
        for x, y, z, a, c in ((-.34, -.27, .152, 12, (.66, .62, .52)), (-.26, -.24, .157, -18, (.48, .58, .62))): box(DX + x, DX + x + .25, y - .08, y + .08, z, z + .004, mat('let', c, .7), .001, (0, 0, math.radians(a)))
    tube([(3.62, -.07, 3.05), (3.62, -.07, .1)], .045, iron, 4); tube([(-2.35, -.07, 3.05), (-2.35, -.07, .1)], .045, iron, 4)
    # 远一点的邻居家：关着的旧门，压暗
    old = mat('old', (.075, .060, .048), .6, noise=.4, scale=6, bump=.35, bscale=30); [box(-5.3 + i*.2 + .004, -5.1 + i*.2 - .004, -.01, .05, .1, 2.2, old, .008) for i in range(6)]; [box(-5.3, -4.1, -.03, -.01, z, z + .09, old, .006) for z in (.5, 1.7)]; box(-5.3, -4.1, .05, .06, 0, 2.2, dark, 0); [box(x, x + .14, -.07, .1, 0, 2.3, stone, .01) for x in (-5.44, -4.1)]; box(-5.6, -3.8, -.1, .1, 2.3, 2.5, stone, .01)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, -10, 0)); add(bpy.context.object, pav)
    # 人和东西
    if s == 'out': group(kid(P), Matrix.Translation((DX - .04, -.86, 0)) @ Matrix.Rotation(math.radians(-7), 4, 'Z') @ Matrix.Scale(1.06, 4))
    if s == 'dusk': group(kid(P, True, False), Matrix.Translation((-.10, -.95, 0)) @ Matrix.Rotation(math.radians(60), 4, 'Z') @ Matrix.Scale(1.06, 4))
    if s in ('open',):   # 收起来的伞靠在门边
        n0 = count(); lathe([(.006, 0), (.022, .06), (.040, .30), (.045, .55), (.030, .60), (.012, .66)], P['brolly'], seg=16); tube([(0, 0, -.05), (0, 0, .78), (0, .02, .84), (0, .06, .84), (0, .07, .80)], .009, P['rib'], 3); group(since(n0), Matrix.Translation((DX + .80, -.32, .06)) @ Matrix.Rotation(math.radians(-13), 4, 'X'))
    if s in ('back',):   # 行李箱：四个角磨白了
        n0 = count(); cs = mat('case', (.045, .15, .19), .42, noise=.15, scale=8, coat=.2); box(-.23, .23, -.13, .13, .07, .68, cs, .045); [box(x - .008, x + .008, -.136, .136, .10, .65, mat('rb', (.07, .20, .24), .4), .004) for x in (-.15, -.075, 0, .075, .15)]; [tube([(k*.10, .09, .66), (k*.10, .09, 1.0)], .009, iron, 3) for k in (-1, 1)]; tube([(-.11, .09, 1.0), (.11, .09, 1.0)], .014, iron, 3); [ball((x, y, .04), (.02, .035, .04), iron) for x in (-.18, .18) for y in (-.09, .09)]; box(-.05, .10, -.1405, -.139, .40, .50, P['trim'], .002, None); group(since(n0), Matrix.Translation((DX + .42, -.72, 0)) @ Matrix.Rotation(math.radians(16), 4, 'Z'))
        n0 = count(); lathe([(.006, 0), (.022, .06), (.040, .30), (.045, .55), (.030, .60), (.012, .66)], P['brolly'], seg=16); tube([(0, 0, -.05), (0, 0, .78), (0, .02, .84), (0, .06, .84), (0, .07, .80)], .009, P['rib'], 3); group(since(n0), Matrix.Translation((DX - .80, -.32, .06)) @ Matrix.Rotation(math.radians(-13), 4, 'X'))
    # 光
    wd = sc.world = bpy.data.worlds.new('w'); wd.use_nodes = True; bg = wd.node_tree.nodes['Background']
    if dusk: bg.inputs[0].default_value = (.40, .47, .62, 1); bg.inputs[1].default_value = .55; d = bpy.data.lights.new('sun', 'SUN'); d.energy = 8.5; d.color = (1, .58, .27); d.angle = .03; o = bpy.data.objects.new('sun', d); sc.collection.objects.link(o); o.rotation_euler = Vector((.80, .62, -.36)).to_track_quat('-Z', 'Y').to_euler()
    else: bg.inputs[0].default_value = (.10, .24, .33, 1); bg.inputs[1].default_value = .30; L('AREA', (-5.5, -7, 5.5), 210, (.36, .66, .90), 4, (0, 0, .8))
    c = bpy.data.cameras.new('c'); c.lens = 33.5; o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = (1.72, -6.35, 1.50); o.rotation_euler = (Vector((-.80, 0, 1.22)) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = o; c.shift_y = .0
    sc.render.resolution_x = WID; sc.render.resolution_y = WID * 9 // 16
def L(kind, loc, e, col, size, to=None):
    d = bpy.data.lights.new('l', kind); d.energy = e; d.color = col
    if kind == 'POINT': d.shadow_soft_size = size
    else: d.size = size
    o = bpy.data.objects.new('l', d); bpy.context.scene.collection.objects.link(o); o.location = loc
    if to: o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

for s in NAMES:
    build(s); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.seed = 3; cy.max_bounces = 6; cy.sample_clamp_indirect = 4
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', d.type != 'CPU') for d in pr.devices]; cy.device = 'GPU'
    except Exception as e: print('CPU', e)
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast' ; sc.view_settings.exposure = .55 if s != 'dusk' else .42
    sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f'{OUT}/{s}.png'; bpy.ops.render.render(write_still=True); print('DONE', s)
    if s != 'key':
        from bpy_extras.object_utils import world_to_camera_view as wc
        bpy.context.view_layer.update(); q = lambda *p: [round(v, 4) for v in (lambda c: (c.x, 1 - c.y))(wc(sc, sc.camera, Vector(p)))]
        print('AT', dict(lock=q(DX + .43, .11, 1.33), drop=q(.52, -.98, .02), lamp=q(DX - .98, -.38, 2.30), win=q(-.075, .05, 1.52), door=q(DX, .1, 1.35), step=q(DX, -.4, .15)))
