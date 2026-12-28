# blender -b --factory-startup -P scene.py -- <scene> <gas> <w> <h> <spp> <out.png>
import bpy, sys, math, random
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:]; SC=A[0]; GAS=[float(x) for x in A[1].split(',')]; W,H,SPP=int(A[2]),int(A[3]),int(A[4]); OUT=A[5]; ICE='ice' in A[6:]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'
try:
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
    for d in p.devices: d.use=(d.type=='METAL')
    S.cycles.device='GPU'
except Exception as e: print('cpu',e)
c=S.cycles; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=0.02; c.use_denoising=True; c.max_bounces=18; c.transmission_bounces=14; c.transparent_max_bounces=24; c.glossy_bounces=5; c.diffuse_bounces=3; c.volume_bounces=0; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4; c.seed=3
S.render.resolution_x=W; S.render.resolution_y=H; S.render.resolution_percentage=100; S.render.filepath=OUT; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_depth='16'; S.view_settings.view_transform='Standard'
KX=1.6 if SC=='syr' else 0
SIG=(0.75,2.70,5.00)      # 和课件里 model.js 的 SIG 一样
def mat(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); o=n.nodes.new('ShaderNodeOutputMaterial'); return m,n,o
def N(n,t,**k):
    x=n.nodes.new(t)
    for a,v in k.items():
        if a[0]=='_': setattr(x,a[1:],v)
        else: x.inputs[a.replace('__',' ')].default_value=v
    return x
def bsdf(name,col,rough=.5,metal=0,**k):
    m,n,o=mat(name); b=N(n,'ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; n.links.new(b.outputs[0],o.inputs[0]); return m,n,b
def emit(name,col,s):
    m,n,o=mat(name); e=N(n,'ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=s; n.links.new(e.outputs[0],o.inputs[0]); return m
def glass(name,ior=1.47,col=(1,1,1),rough=0):
    m,n,o=mat(name); g=N(n,'ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value=ior; g.inputs['Roughness'].default_value=rough; g.inputs['Color'].default_value=(*col,1)
    t=N(n,'ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(.93*col[0],.94*col[1],.95*col[2],1); lp=N(n,'ShaderNodeLightPath'); mx=N(n,'ShaderNodeMixShader'); n.links.new(lp.outputs['Is Shadow Ray'],mx.inputs[0]); n.links.new(g.outputs[0],mx.inputs[1]); n.links.new(t.outputs[0],mx.inputs[2]); n.links.new(mx.outputs[0],o.inputs[0]); return m
def gas(c,R=1.0):
    m,n,o=mat('gas'); v=N(n,'ShaderNodeVolumeAbsorption'); k=[s*c for s in SIG]; mx=max(k) or 1e-6; v.inputs['Color'].default_value=(1-k[0]/mx,1-k[1]/mx,1-k[2]/mx,1); v.inputs['Density'].default_value=mx/(2*.955*R)
    t=N(n,'ShaderNodeBsdfTransparent'); n.links.new(t.outputs[0],o.inputs['Surface']); n.links.new(v.outputs[0],o.inputs['Volume']); return m
def add(o,m=None,smooth=True):
    S.collection.objects.link(o) if o.name not in S.collection.objects else None
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
    return o
def lathe(name,prof,seg=128,closed=True):     # prof: [(r,z)...]
    vs=[];fs=[];n=len(prof)
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,z in prof: vs.append((r*math.cos(a),r*math.sin(a),z))
    rng=n if closed else n-1
    for i in range(seg):
        j=(i+1)%seg
        for k in range(rng):
            l=(k+1)%n
            if prof[k][0]<1e-6 and prof[l][0]<1e-6: continue
            q=[i*n+k,j*n+k,j*n+l,i*n+l]
            if prof[k][0]<1e-6: q=[i*n+k,j*n+l,i*n+l]
            elif prof[l][0]<1e-6: q=[i*n+k,j*n+k,i*n+l]
            fs.append(q)
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.validate(); o=bpy.data.objects.new(name,me); S.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
    for p in o.data.polygons: p.use_smooth=True
    return o
def box(x,y,z,sx,sy,sz,m,bev=0.0,rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(0,0,rot)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4
    return o
# 泡的外形：圆球，上面一段收细的玻璃颈，顶上封口
def bulb_prof(R,neck,top,cap):
    p=[]; a0=math.asin(neck*1.5/R); st=44
    for i in range(st+1):
        a=-math.pi/2+(math.pi/2+math.pi/2-a0)*i/st; p.append((max(0,R*math.cos(a)) if i else 0,R*math.sin(a)))
    r0,z0=p[-1]
    for i in range(1,11):
        t=i/10; s=t*t*(3-2*t); p.append((r0+(neck-r0)*(1-(1-t)**2.2),z0+.30*R*t))
    zt=z0+.30*R; p.append((neck,zt+top*.6*R)); p.append((neck*.98,zt+top*R))
    for i in range(1,9):
        a=math.pi/2*i/8; p.append((neck*.98*math.cos(a) if i<8 else 0,zt+top*R+cap*neck*math.sin(a)))
    return p
GL=glass('glass')
def bulb(x,y,z,g,R=1.0,top=.34):
    o=bulb_prof(R,.15*R,top,1.1); i=bulb_prof(R*.962,.105*R,top-.02,.9); shell=lathe('shell',o); inner=lathe('inner',i)
    # 壳 = 外表面 + 翻转的内表面
    inner.data.flip_normals(); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=shell; shell.select_set(True); inner.select_set(True); bpy.ops.object.join(); shell.data.materials.clear(); shell.data.materials.append(GL); shell.location=(x,y,z); shell.select_set(False)
    gs=lathe('gasv',bulb_prof(R*.957,.10*R,top-.03,.9)); gs.data.materials.append(gas(g,R)); gs.location=(x,y,z); return shell
def ring(x,y,R,z=0):
    m,n,b=bsdf('cork',(.33,.19,.095),.9); t=N(n,'ShaderNodeTexNoise'); t.inputs['Scale'].default_value=16; t.inputs['Detail'].default_value=8; r=N(n,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[0].color=(.10,.05,.025,1); r.color_ramp.elements[1].position=.62; r.color_ramp.elements[1].color=(.42,.26,.14,1); n.links.new(t.outputs[0],r.inputs[0]); n.links.new(r.outputs[0],b.inputs['Base Color']); bp=N(n,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; n.links.new(t.outputs[0],bp.inputs['Height']); n.links.new(bp.outputs[0],b.inputs['Normal'])
    h=.2*R; o=lathe('ring',[(.40*R,0),(.43*R,h*.92),(.47*R,h),(.76*R,h),(.80*R,h*.9),(.82*R,0)]); o.data.materials.append(m); o.location=(x,y,z); return h
def seat(R): # 球搁在内径 .47R 的圈上时球心的高度
    return .2*R+math.sqrt(1-.47**2)*R
def bench(scale=1.0,rot=0):
    m,n,b=bsdf('wood',(.05,.03,.02),.42); co=N(n,'ShaderNodeTexCoord'); mp=N(n,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.35*scale,3.4*scale,1); mp.inputs['Rotation'].default_value=(0,0,rot); n.links.new(co.outputs['Object'],mp.inputs[0])
    t=N(n,'ShaderNodeTexNoise'); t.inputs['Scale'].default_value=2.6; t.inputs['Detail'].default_value=9; t.inputs['Roughness'].default_value=.62; t.inputs['Distortion'].default_value=.6; n.links.new(mp.outputs[0],t.inputs[0]); r=N(n,'ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.30; e[0].color=(.018,.010,.007,1); e[1].position=.72; e[1].color=(.115,.058,.030,1); x=e.new(.5); x.color=(.052,.026,.014,1); n.links.new(t.outputs[0],r.inputs[0]); n.links.new(r.outputs[0],b.inputs['Base Color'])
    rr=N(n,'ShaderNodeMapRange'); rr.inputs[3].default_value=.30; rr.inputs[4].default_value=.55; n.links.new(t.outputs[0],rr.inputs[0]); n.links.new(rr.outputs[0],b.inputs['Roughness']); bp=N(n,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; n.links.new(t.outputs[0],bp.inputs['Height']); n.links.new(bp.outputs[0],b.inputs['Normal']); return m
def room(winx=2.2,lampx=6.4,lamp=1.0,sky=1.0,ly=4.2,lz=3.55):
    wood=bench(); box(0,-6.9,-.25,34,26.2,.5,wood,.05)
    wall,_,_=bsdf('wall',(.045,.052,.062),.9); fr,_,_=bsdf('frame',(.055,.045,.038),.5)
    Y=11.0; ww=9.4; z0=-1.5; z1=8.6; L=winx-ww/2; Rr=winx+ww/2
    box(L-15,Y,5,30,.4,16,wall); box(Rr+15,Y,5,30,.4,16,wall); box(winx,Y,z0-4,ww,.4,8,wall); box(winx,Y,z1+4,ww,.4,8,wall)
    m,n,o=mat('sky'); co=N(n,'ShaderNodeTexCoord'); sp=N(n,'ShaderNodeSeparateXYZ'); n.links.new(co.outputs['Generated'],sp.inputs[0]); r=N(n,'ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=0; e[0].color=(1.0,.60,.32,1); e[1].position=1; e[1].color=(.055,.105,.21,1)
    for p,cc in ((.22,(1.0,.68,.43)),(.36,(.92,.72,.56)),(.50,(.50,.52,.58)),(.68,(.16,.25,.40))): q=e.new(p); q.color=(*cc,1)
    n.links.new(sp.outputs['Z'],r.inputs[0]); em=N(n,'ShaderNodeEmission'); em.inputs[1].default_value=.86*sky; n.links.new(r.outputs[0],em.inputs[0]); n.links.new(em.outputs[0],o.inputs[0])
    box(winx,Y+1.2,(z0+z1)/2,ww+5,.1,z1-z0+2,m)
    # 窗外远处的树影
    dk=emit('trees',(.10,.075,.075),1); random.seed(5)
    for i in range(26): box(winx-7+i*.56,Y+.95,z0+.55+random.random()*.30,.75,.05,1.4+random.random()*1.0,dk,.2)
    for x in (L,winx-ww/6,winx+ww/6,Rr): box(x,Y-.15,(z0+z1)/2,.24 if x in(L,Rr) else .16,.35,z1-z0,fr,.03)
    for z in (z0,4.6,z1): box(winx,Y-.15,z,ww,.35,.22,fr,.03)
    box(winx,Y-.6,z0-.12,ww+1,1.2,.2,fr,.04)
    if lamp:
        sh,_,_=bsdf('shade',(.03,.075,.062),.28); br,_,_=bsdf('brass',(.62,.42,.18),.28,1)
        o=lathe('lamp',[(.16,.62),(.2,.6),(.62,.32),(1.02,-.10),(1.05,-.16),(1.0,-.14),(.6,.27),(.18,.55)]); o.data.materials.append(sh); o.location=(lampx,ly,lz)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.3,location=(lampx,ly,lz+.01)); bpy.context.object.data.materials.append(emit('b',(1,.62,.28),16*lamp))
        o=lathe('post',[(0,0),(.55,0),(.55,.08),(.08,.14),(.055,.2),(.055,lz+.65),(0,lz+.65)],48); o.data.materials.append(br); o.location=(lampx+.9,ly+.3,0); box(lampx+.45,ly+.15,lz+.6,1.0,.09,.09,br,.03)
        l=bpy.data.lights.new('key','AREA'); l.energy=330*lamp; l.color=(1,.66,.34); l.size=1.1; k=bpy.data.objects.new('key',l); k.location=((4.4 if SC=='bath' else max(lampx,4.4))+KX,2.8,4.0); k.rotation_euler=(Vector((1.0,0,.3))-k.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(k)
    # 屋里的一点冷光，从左前方来，很弱
    l=bpy.data.lights.new('fill','AREA'); l.energy=60*sky; l.color=(.50,.66,1); l.size=5; k=bpy.data.objects.new('fill',l); k.location=(-6,-5,6); k.rotation_euler=(Vector((1,0,.8))-k.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(k)
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.05,.075,.12,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.22
def cam(loc,look,lens,f,focus):
    cd=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cd); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); cd.lens=lens; cd.dof.use_dof=True; cd.dof.focus_distance=(Vector(focus)-Vector(loc)).length; cd.dof.aperture_fstop=f; S.camera=o; return o
if SC=='hero':
    room(winx=1.9,lampx=3.35); ring(0,0,1.0); bulb(0,0,seat(1.0),GAS[0]); cam((-.85,-13.4,2.35),(-1.18,0,.98),58,.30,(0,-.6,1.1))
if SC=='empty':
    room(); cam((-.55,-8.6,2.05),(-.72,0,1.28),58,.10,(0,-3.4,1.1))
if SC=='two':
    room(winx=.1,lampx=4.3)
    for x,g in ((-1.32,GAS[0]),(1.32,GAS[1])): ring(x,0,1.0); bulb(x,0,seat(1.0),g)
    cam((-1.1,-12.6,2.35),(-1.42,0,1.42),58,.26,(0,-.6,1.1))
if SC=='bath':
    room(winx=1.5,lampx=6.6)
    X,Y0,Z=1.62,1.35,2.36; t=.075; zt=1.86
    box(0,-Y0+t/2,Z/2,2*X,t,Z,GL,.016); box(0,Y0-t/2,Z/2,2*X,t,Z,GL,.016)
    for q in (-1,1): box(q*(X-t/2),0,Z/2,t,2*Y0-2*t-.004,Z,GL,.016)
    box(0,0,t/2+.002,2*X-2*t-.004,2*Y0-2*t-.004,t,GL,.012)
    m=glass('water',1.20,(.965,.985,1)); box(0,0,(zt+t)/2+.004,2*(X-t)+.006,2*(Y0-t)+.006,zt-t,m,.012)
    R=1.0; zc=t+R+.05; bulb(0,0,zc,GAS[0],R,.30)
    st,_,_=bsdf('steel',(.42,.42,.45),.32,1); bpy.ops.mesh.primitive_torus_add(major_radius=.44,minor_radius=.05,location=(0,0,zc+.93),major_segments=96); bpy.context.object.data.materials.append(st); [setattr(p,'use_smooth',True) for p in bpy.context.object.data.polygons]
    if ICE:
        ic=glass('ice',1.20,(.95,.985,1),.10); random.seed(11)
        for x,y,s,dz in ((-1.18,-.92,.50,0),(-.62,-1.0,.44,.02),(.70,-.98,.50,0),(1.22,-.85,.46,.03),(-1.25,-.2,.46,.02),(1.24,-.1,.5,0),(-1.1,.65,.5,.02),(-.4,1.0,.45,0),(.45,.98,.5,.02),(1.15,.75,.46,0),(.05,-1.02,.40,.03)):
            bpy.ops.mesh.primitive_cube_add(size=s,location=(x,y,zt+dz-.04),rotation=(random.uniform(-.3,.3),random.uniform(-.3,.3),random.uniform(0,3))); o=bpy.context.object; o.data.materials.append(ic); q=o.modifiers.new('b','BEVEL'); q.width=.09; q.segments=5; [setattr(p,'use_smooth',True) for p in o.data.polygons]
    cam((-.62,-11.2,2.35),(-.98,0,1.22),58,.24,(0,-1.2,1.1))
if SC=='syr':
    MODE=A[6]; room(winx=1.6,lampx=4.6); R=.62; zc=1.42; wd2,_,_=bsdf('block',(.20,.11,.055),.55)
    import mathutils
    def lay(o): o.rotation_euler=(0,math.pi/2,0); o.location=(0,0,zc); return o     # 旋转轴放平，朝右
    x0,x1=-2.6,1.05; t=.055
    pr=[(0,x0-.42),(.13,x0-.42),(.15,x0-.40),(.16,x0-.12),(.30,x0-.08),(R-.08,x0-.05),(R,x0+.06),(R,x1),(R+.24,x1+.02),(R+.25,x1+.05),(R+.24,x1+.09),(R-t,x1+.09),(R-t,x0+.10),(R-t-.06,x0+.02),(.10,x0),(0,x0)]
    b=lay(lathe('barrel',pr,160)); b.data.materials.append(GL)
    cp,_,_=bsdf('cap',(.05,.05,.055),.45); o=lay(lathe('cap',[(0,x0-.62),(.20,x0-.62),(.23,x0-.58),(.23,x0-.20),(.17,x0-.18),(.165,x0-.40),(0,x0-.41)],64)); o.data.materials.append(cp)
    ri=R-t-.006
    if MODE=='gas': o=lay(lathe('g',[(0,x0+.012),(.10,x0+.012),(ri-.05,x0+.035),(ri,x0+.11),(ri,x1+.05),(0,x1+.05)],160)); o.data.materials.append(gas(GAS[0],ri/.955))
    if MODE=='rub':
        rb,_,_=bsdf('rub',(.022,.022,.025),.38); o=lay(lathe('r',[(0,x0+.012),(ri,x0+.11),(ri,x1+.08),(0,x1+.08)],160)); o.data.materials.append(rb)
    if MODE=='rod':
        rd,_,_=bsdf('rod',(.62,.60,.55),.35); o=lay(lathe('r',[(0,x0+.1),(.20,x0+.1),(.20,9),(0,9)],96)); o.data.materials.append(rd)
    for x in (-1.75,.35):
        o=box(x,0,.42,.34,1.5,.84,wd2,.03); c3=bpy.data.meshes.new('c'); bpy.ops.mesh.primitive_cylinder_add(radius=R+.004,depth=3,location=(x,0,zc),rotation=(0,math.pi/2,0),vertices=128); cy=bpy.context.object; b=o.modifiers.new('s','BOOLEAN'); b.object=cy; b.operation='DIFFERENCE'; b.solver='EXACT'; cy.hide_render=True
    cam((-2.35,-21.5,2.3),(-2.62,0,1.12),58,.42,(0,-.6,1.4))
if SC=='top':
    m=bench(1.0,.0); box(0,0,-.25,40,30,.5,m)
    def paper():
        m,n,b=bsdf('paper',(.74,.67,.54),.85); co=N(n,'ShaderNodeTexCoord'); t=N(n,'ShaderNodeTexNoise'); t.inputs['Scale'].default_value=60; t.inputs['Detail'].default_value=5; n.links.new(co.outputs['Object'],t.inputs[0]); bp=N(n,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.05; n.links.new(t.outputs[0],bp.inputs['Height']); n.links.new(bp.outputs[0],b.inputs['Normal']); return m
    pm=paper(); PX=2.45
    for i in range(6): box(PX,-.016*(5-i),.02+.03*i,5.9-(0 if i==5 else .06),5.0-(0 if i==5 else .06),.028,pm,.008)   # 下面几张略小一圈，四个角才是干净的直角
    l=bpy.data.lights.new('key','AREA'); l.energy=620; l.color=(1,.70,.40); l.size=1.4; k=bpy.data.objects.new('key',l); k.location=(8.6,5.2,5.6); k.rotation_euler=(Vector((2.6,.2,0))-k.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(k)
    l=bpy.data.lights.new('win','AREA'); l.energy=330; l.color=(.42,.60,1); l.size=5; k=bpy.data.objects.new('win',l); k.location=(-8,7,7); k.rotation_euler=(Vector((0,0,0))-k.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(k)
    cam((0,0,22),(0,0.0001,0),58,4.0,(0,0,0))
from bpy_extras.object_utils import world_to_camera_view as wc
bpy.context.view_layer.update()
def P(*p): q=wc(S,S.camera,Vector(p)); return round(q.x,4),round(1-q.y,4)
pts={'hero':dict(c=(0,0,seat(1.0)),r=(1,0,seat(1.0)),top=(0,0,2.75),floor=(0,-.8,0)),'two':dict(a=(-1.32,0,seat(1.0)),b=(1.32,0,seat(1.0)),r=(-.32,0,seat(1.0)),floor=(0,-.8,0),top=(0,0,2.75)),'bath':dict(c=(0,0,1.125),r=(1,0,1.125),l=(-1.62,-1.35,0),rt=(1.62,-1.35,2.36),wat=(0,-1.35,1.86),floor=(0,-1.4,0)),'syr':dict(cap=(-3.22,0,1.42),x0=(-2.6,0,1.42),x1=(1.05,0,1.42),fl=(1.14,0,1.42),top=(0,0,2.04),bot=(0,0,.8),far=(3.4,0,1.42),floor=(0,-.7,0)),'top':dict(a=(2.45-2.95,2.5,.2),b=(2.45+2.95,-2.5,.2))}.get(SC,{})
print('PTS',SC,{k:P(*v) for k,v in pts.items()})
if 'crop' in A[6:]:
    u=pts; x0_,y0_=P(-3.3,0,2.36); x1_,y1_=P(4.2,0,.55); r=S.render; r.use_border=True; r.use_crop_to_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=x0_,x1_,1-y1_,1-y0_; print('CROP',x0_,y0_,x1_,y1_)
bpy.ops.render.render(write_still=True)
