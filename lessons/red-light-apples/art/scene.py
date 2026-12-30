# 分拣棚的底片和苹果贴图，全部由这个脚本建模渲染。
# blender -b --factory-startup -P scene.py -- <shed|roll|top|big|paper|beam|board|cloth|knife|floor> <宽> <高> <采样数> <输出.png> [lit]
import bpy, bmesh, sys, math, random
from mathutils import Vector, noise
A=sys.argv[sys.argv.index('--')+1:]; SC=A[0]; W,H,SPP=int(A[1]),int(A[2]),int(A[3]); OUT=A[4]; LIT='lit' in A[5:]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'
try:
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
    for d in p.devices: d.use=(d.type=='METAL')
    S.cycles.device='GPU'
except Exception as e: print('cpu',e)
c=S.cycles; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=True; c.max_bounces=8; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4; c.seed=3
R=S.render; R.resolution_x=W; R.resolution_y=H; R.filepath=OUT; R.image_settings.file_format='PNG'; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
rnd=random.Random(18)
def N(n,t,**k):
    x=n.nodes.new(t)
    for a,v in k.items():
        if a[0]=='_': setattr(x,a[1:],v)
        else: x.inputs[a.replace('__',' ')].default_value=v
    return x
def mat(name,col=(.5,.5,.5),rough=.5,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; return m,n,b
def ramp(n,src,stops):
    r=N(n,'ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(p,c0) in zip(e,stops): q.position=p; q.color=(*c0,1)
    n.links.new(src,r.inputs[0]); return r.outputs[0]
def math_(n,op,a,b=None):
    m=N(n,'ShaderNodeMath',_operation=op)
    for i,v in enumerate((a,b)):
        if v is None: continue
        if isinstance(v,(int,float)): m.inputs[i].default_value=v
        else: n.links.new(v,m.inputs[i])
    return m.outputs[0]
def mix(n,f,a,b):
    m=N(n,'ShaderNodeMixRGB')
    for i,v in ((0,f),(1,a),(2,b)):
        if isinstance(v,tuple): m.inputs[i].default_value=(*v,1)
        elif isinstance(v,(int,float)): m.inputs[i].default_value=v
        else: n.links.new(v,m.inputs[i])
    return m.outputs[0]
def bump(n,b,h,s,d=.02):
    p=N(n,'ShaderNodeBump',Strength=s,Distance=d); n.links.new(h,p.inputs['Height']); n.links.new(p.outputs[0],b.inputs['Normal'])
def obj(name,me,*ms):
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o)
    for m in ms: me.materials.append(m)
    return o
def box(x,y,z,sx,sy,sz,m,bev=.02,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=rot); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.harden_normals=False
    return o
def cyl(x,y,z,r,h,m,rot=(0,0,0),seg=32,bev=0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=(x,y,z),rotation=rot,vertices=seg); o=bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3
    return o
def wood(name,dark,light,scale=(1,1,1),rough=.6,grain=1.0,perobj=True):
    m,n,b=mat(name,rough=rough); co=N(n,'ShaderNodeTexCoord'); mp=N(n,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; n.links.new(co.outputs['Object'],mp.inputs[0])
    oi=N(n,'ShaderNodeObjectInfo'); sep=N(n,'ShaderNodeVectorMath',_operation='ADD'); cb=N(n,'ShaderNodeCombineXYZ'); r=math_(n,'MULTIPLY',oi.outputs['Random'],37.); [n.links.new(r,cb.inputs[i]) for i in range(3)]; n.links.new(mp.outputs[0],sep.inputs[0]); n.links.new(cb.outputs[0],sep.inputs[1])
    a=N(n,'ShaderNodeTexNoise',Scale=2.2,Detail=9,Roughness=.62,Distortion=.6); n.links.new(sep.outputs[0],a.inputs['Vector'])
    f=N(n,'ShaderNodeTexNoise',Scale=14,Detail=6,Roughness=.7); n.links.new(sep.outputs[0],f.inputs['Vector'])
    t=math_(n,'ADD',math_(n,'MULTIPLY',a.outputs[0],.68),math_(n,'MULTIPLY',f.outputs[0],.32)); col=ramp(n,t,[(.36,dark),(.52,tuple((x+y)/2 for x,y in zip(dark,light))),(.68,light)])
    if perobj: col=mix(n,math_(n,'MULTIPLY',oi.outputs['Random'],.45),col,dark)
    n.links.new(col,b.inputs['Base Color']); bump(n,b,t,.55*grain,.05); return m
# ---------- 苹果 ----------
def skin(name):
    m,n,b=mat(name,rough=.34); b.inputs['Coat Weight'].default_value=.55; b.inputs['Coat Roughness'].default_value=.16; b.inputs['Subsurface Weight'].default_value=.12; b.inputs['Subsurface Radius'].default_value=(.12,.07,.02)
    co=N(n,'ShaderNodeTexCoord'); sx=N(n,'ShaderNodeSeparateXYZ'); n.links.new(co.outputs['Object'],sx.inputs[0]); oi=N(n,'ShaderNodeObjectInfo')
    rn=math_(n,'MULTIPLY',oi.outputs['Random'],50.)
    big=N(n,'ShaderNodeTexNoise',_noise_dimensions='4D',Scale=1.1,Detail=3); n.links.new(co.outputs['Object'],big.inputs['Vector']); n.links.new(rn,big.inputs['W'])
    base=ramp(n,big.outputs[0],[(.3,(.36,.40,.055)),(.52,(.60,.50,.065)),(.72,(.74,.47,.06))])
    ang=math_(n,'ARCTAN2',sx.outputs[1],sx.outputs[0]); cb=N(n,'ShaderNodeCombineXYZ'); n.links.new(math_(n,'MULTIPLY',ang,7.),cb.inputs[0]); n.links.new(math_(n,'MULTIPLY',sx.outputs[2],.7),cb.inputs[1]); n.links.new(rn,cb.inputs[2])
    st=N(n,'ShaderNodeTexNoise',Scale=1.6,Detail=5,Roughness=.65); n.links.new(cb.outputs[0],st.inputs['Vector'])
    side=math_(n,'ADD',math_(n,'MULTIPLY',sx.outputs[0],.32),math_(n,'MULTIPLY',big.outputs[0],.5)); bl=math_(n,'MULTIPLY',math_(n,'ADD',side,math_(n,'MULTIPLY',st.outputs[0],.75)),1.)
    bk=N(n,'ShaderNodeMapRange'); bk.inputs[1].default_value=.66; bk.inputs[2].default_value=1.02; bk.inputs[4].default_value=.62; n.links.new(bl,bk.inputs[0]); col=mix(n,bk.outputs[0],base,(.60,.13,.03))
    v=N(n,'ShaderNodeTexVoronoi',Scale=11.,Randomness=1.); n.links.new(co.outputs['Object'],v.inputs['Vector']); dot=N(n,'ShaderNodeMapRange'); dot.inputs[1].default_value=.11; dot.inputs[2].default_value=.05; n.links.new(v.outputs['Distance'],dot.inputs[0]); col=mix(n,math_(n,'MULTIPLY',dot.outputs[0],.75),col,(.86,.74,.42))
    ln=N(n,'ShaderNodeVectorMath',_operation='LENGTH'); fl=N(n,'ShaderNodeCombineXYZ'); n.links.new(sx.outputs[0],fl.inputs[0]); n.links.new(sx.outputs[1],fl.inputs[1]); n.links.new(fl.outputs[0],ln.inputs[0]); ru=math_(n,'ADD',ln.outputs['Value'],math_(n,'MULTIPLY',math_(n,'SUBTRACT',st.outputs[0],.5),.5)); rr=N(n,'ShaderNodeMapRange'); rr.inputs[1].default_value=.42; rr.inputs[2].default_value=.10; n.links.new(ru,rr.inputs[0]); col=mix(n,math_(n,'MULTIPLY',rr.outputs[0],math_(n,'GREATER_THAN',sx.outputs[2],0.)),col,(.20,.115,.03))
    n.links.new(col,b.inputs['Base Color']); return m
SK=skin('skin'); STEM=mat('stem',(.10,.055,.025),.8)[0]; SEED=mat('seed',(.055,.018,.008),.25)[0]
def flesh(bad):
    m,n,b=mat('bad' if bad else 'good',rough=.42); b.inputs['Subsurface Weight'].default_value=.12; b.inputs['Subsurface Radius'].default_value=(.1,.07,.03)
    co=N(n,'ShaderNodeTexCoord'); s=N(n,'ShaderNodeSeparateXYZ'); n.links.new(co.outputs['Object'],s.inputs[0]); X,Z=s.outputs[0],s.outputs[2]; oi=N(n,'ShaderNodeObjectInfo'); rn=math_(n,'MULTIPLY',oi.outputs['Random'],40.)
    nz=N(n,'ShaderNodeTexNoise',_noise_dimensions='4D',Scale=3.2,Detail=6,Roughness=.62); n.links.new(co.outputs['Object'],nz.inputs['Vector']); n.links.new(rn,nz.inputs['W']); fine=N(n,'ShaderNodeTexNoise',Scale=26,Detail=4); n.links.new(co.outputs['Object'],fine.inputs['Vector'])
    sq=lambda v:math_(n,'MULTIPLY',v,v); ell=lambda x,z,rx,rz:math_(n,'SQRT',math_(n,'ADD',sq(math_(n,'DIVIDE',x,rx)),sq(math_(n,'DIVIDE',z,rz)))); ax=math_(n,'ABSOLUTE',X)
    core=math_(n,'ADD',ell(X,Z,.37,.42),math_(n,'MULTIPLY',math_(n,'SUBTRACT',nz.outputs[0],.5),.25)); out=ell(X,Z,1.02,.86)
    col=ramp(n,nz.outputs[0],[(.3,(.80,.70,.42)),(.7,(.90,.83,.58))]); rim=N(n,'ShaderNodeMapRange'); rim.inputs[1].default_value=.82; rim.inputs[2].default_value=1.02; n.links.new(out,rim.inputs[0]); col=mix(n,math_(n,'MULTIPLY',rim.outputs[0],.55),col,(.66,.68,.24))
    lin=N(n,'ShaderNodeMapRange'); lin.inputs[1].default_value=.055; lin.inputs[2].default_value=0.; n.links.new(math_(n,'ABSOLUTE',math_(n,'SUBTRACT',core,1.)),lin.inputs[0]); col=mix(n,math_(n,'MULTIPLY',lin.outputs[0],.6),col,(.52,.53,.20))
    if bad:
        w=math_(n,'ADD',ell(X,Z,.60,.55),math_(n,'MULTIPLY',math_(n,'SUBTRACT',nz.outputs[0],.5),2.1)); k=N(n,'ShaderNodeMapRange'); k.inputs[1].default_value=1.26; k.inputs[2].default_value=.86; n.links.new(w,k.inputs[0]); br=ramp(n,fine.outputs[0],[(.3,(.050,.018,.007)),(.7,(.17,.068,.022))]); col=mix(n,math_(n,'MULTIPLY',k.outputs[0],.97),col,br)
        k2=N(n,'ShaderNodeMapRange'); k2.inputs[1].default_value=1.75; k2.inputs[2].default_value=1.1; n.links.new(w,k2.inputs[0]); col=mix(n,math_(n,'MULTIPLY',k2.outputs[0],.42),col,(.42,.21,.06))
    car=ell(math_(n,'SUBTRACT',ax,.135),math_(n,'ADD',Z,.02),.115,.235); cm=N(n,'ShaderNodeMapRange'); cm.inputs[1].default_value=1.08; cm.inputs[2].default_value=.92; n.links.new(car,cm.inputs[0]); col=mix(n,math_(n,'MULTIPLY',cm.outputs[0],.75),col,(.035,.013,.006) if bad else (.46,.33,.13))
    n.links.new(col,b.inputs['Base Color']); bump(n,b,fine.outputs[0],.12,.02); return m
def apple_mesh(seed,half=False):
    r=random.Random(seed); bm=bmesh.new(); nu,nv=72,44; rows=[]; ph=r.random()*6; tall=r.uniform(.86,.95); lob=r.uniform(.015,.035); off=Vector((r.random()*9,r.random()*9,r.random()*9))
    def P(u,v):
        a=2*math.pi*u/nu; f=math.pi*v/nv; q=math.sin(f)*(1+.09*math.cos(f)); z=tall*math.cos(f); z-=.46*math.exp(-(q/.25)**2) if f<math.pi/2 else 0; z+=.24*math.exp(-(q/.27)**2) if f>math.pi/2 else 0
        l=1+lob*math.cos(5*a+ph)*(1-.6*math.cos(f)); d=1+.05*noise.noise(Vector((math.cos(a)*q,math.sin(a)*q,z))*1.1+off); return Vector((q*l*d*math.cos(a),q*l*d*math.sin(a),z*(.6+.4*d)))
    top=bm.verts.new(P(0,0)); bot=bm.verts.new(P(0,nv))
    for v in range(1,nv): rows.append([bm.verts.new(P(u,v)) for u in range(nu)])
    for u in range(nu):
        w=(u+1)%nu; bm.faces.new((top,rows[0][u],rows[0][w])); bm.faces.new((bot,rows[-1][w],rows[-1][u]))
        for i in range(nv-2): bm.faces.new((rows[i][u],rows[i+1][u],rows[i+1][w],rows[i][w]))
    if half:
        g=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,0),plane_no=(0,-1,0),clear_outer=True); cv=sorted({v for v in g['geom_cut'] if isinstance(v,bmesh.types.BMVert)},key=lambda v:math.atan2(v.co.z+.1,v.co.x)); ce=bm.verts.new((0,0,-.1)); fs=[bm.faces.new((ce,cv[i],cv[(i+1)%len(cv)])) for i in range(len(cv))]
        for q in fs:
            if isinstance(q,bmesh.types.BMFace): q.material_index=1; q.smooth=False
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); me=bpy.data.meshes.new('apple')
    for q in bm.faces: q.smooth=q.material_index==0
    bm.to_mesh(me); bm.free(); return me
def stem(o,seed,l=.62):
    r=random.Random(seed); cu=bpy.data.curves.new('s','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.038; cu.bevel_resolution=3; sp=cu.splines.new('BEZIER'); sp.bezier_points.add(1); dx,dy=r.uniform(-.16,.16),r.uniform(-.16,.16)
    for q,co in zip(sp.bezier_points,[(0,0,.36),(dx,dy,.36+l)]): q.co=co; q.handle_left_type=q.handle_right_type='AUTO'
    sp.bezier_points[1].radius=1.5; s=bpy.data.objects.new('stem',cu); cu.materials.append(STEM); S.collection.objects.link(s); s.parent=o; return s
def apple(x,y,z,s=1,seed=1,rot=None):
    o=obj('apple',apple_mesh(seed),SK); r=random.Random(seed*7+1); o.location=(x,y,z); o.scale=(s,)*3; o.rotation_euler=rot or (r.uniform(-.25,.25),r.uniform(-.25,.25),r.uniform(0,6.3)); stem(o,seed); return o
GOOD,BAD=flesh(False),flesh(True)
def half(x,y,s,seed,bad,rz=0):       # 切开的一半，切面朝天
    o=obj('half',apple_mesh(seed,True),SK,BAD if bad else GOOD); o.rotation_euler=(-math.pi/2,0,rz); o.location=(x,y,.0); o.scale=(s,)*3; bpy.context.view_layer.update()
    lo=min((o.matrix_world@v.co).z for v in o.data.vertices); o.location.z=-lo
    for sx in (-1,1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=20,ring_count=12); e=bpy.context.object; e.data.materials.append(SEED); e.parent=o; e.location=(sx*.135,-.012,-.03); e.scale=(.052,.03,.115); e.rotation_euler=(0,sx*.22,0)
        for q in e.data.polygons: q.use_smooth=True
    st=stem(o,seed,.52); st.location=(0,.03,0); return o
# ---------- 光 ----------
def sun(d,e,col,ang=.03):
    l=bpy.data.lights.new('sun','SUN'); l.energy=e; l.color=col; l.angle=ang; o=bpy.data.objects.new('sun',l); S.collection.objects.link(o); o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler(); return o
def area(x,y,z,to,size,e,col):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=col; l.size=size; o=bpy.data.objects.new('a',l); S.collection.objects.link(o); o.location=(x,y,z); o.rotation_euler=(Vector(to)-Vector((x,y,z))).to_track_quat('-Z','Y').to_euler(); return o
def world(col,e):
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(*col,1); w.node_tree.nodes['Background'].inputs[1].default_value=e
def ortho(w):
    cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=w; o=bpy.data.objects.new('c',cd); S.collection.objects.link(o); o.location=(0,0,30); S.camera=o
def toplight(d=(-.47,-.36,-.83)): world((.20,.27,.42),.75); sun(d,4.2,(1,.74,.44),.05)      # 俯拍：太阳都从右上方来
def catcher(z=0):
    bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,z)); o=bpy.context.object; o.is_shadow_catcher=True; R.film_transparent=True
exec(compile(open(__file__.replace('scene.py','sets.py')).read(),'sets.py','exec'))
bpy.ops.render.render(write_still=True)
