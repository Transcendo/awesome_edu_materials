# 渔港和城市的底片。用法：
#   blender -b --factory-startup -P scene.py -- <port|city> <near|wide> <宽> <采样数> <输出目录> [只渲染哪几张，逗号分开]
# 相机正对海岸的切面，水平放着、不抬头也不低头（用移轴取景），所以切面 y=0 上的比例处处一样，课件里的旗、帆、炊烟按同一个公式投影就能对上。
# 同一个景分开渲染：固有色一张，五个太阳方向、天光、灯光各一张灰度，再加水面、远近。课件按时刻把它们合起来，光就真的跟着太阳走。
import bpy, sys, math, random, os
import numpy as np
from mathutils import Vector, noise
A=sys.argv[sys.argv.index('--')+1:]; SC,VIEW,W,SPP,OUT=A[0],A[1],int(A[2]),int(A[3]),A[4]; ONLY=A[5].split(',') if len(A)>5 else None
D,CZ=40.0,3.6                                   # 相机在切面前 40、离海面 3.6
WIN={'near':(-15.0,5.0,-2.4,7.4),'wide':(-22.0,18.0,-4.0,7.4)}[VIEW]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'
try:
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
    for d in p.devices: d.use=(d.type=='METAL')
    S.cycles.device='GPU'
except Exception as e: print('cpu',e)
c=S.cycles; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.max_bounces=5; c.diffuse_bounces=3; c.glossy_bounces=2; c.sample_clamp_indirect=3; c.caustics_reflective=False; c.seed=2
R=S.render; R.resolution_x=W; R.resolution_y=round(W*(WIN[3]-WIN[2])/(WIN[1]-WIN[0])); R.film_transparent=True; R.image_settings.file_format='OPEN_EXR'; R.image_settings.color_mode='RGBA'; R.image_settings.color_depth='32'; S.view_settings.view_transform='Raw'
rnd=random.Random(5); MATS=[]
def new(t,name):
    return t.nodes.new(name)
class M:                                        # 一种材质：颜色 + 凹凸。渲染哪一张，就换成哪一种接法
    def __init__(s,name,col,col2=None,scale=3,detail=6,bump=.25,bscale=None,kind='obj',stretch=(1,1,1),lo=.35,hi=.68,extra=None,emit=0):
        s.kind=kind; s.emit=emit; m=s.m=bpy.data.materials.new(name); m.use_nodes=True; t=s.t=m.node_tree; t.nodes.clear(); s.out=new(t,'ShaderNodeOutputMaterial'); L=t.links.new
        g=new(t,'ShaderNodeNewGeometry'); mp=new(t,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch; L(g.outputs['Position'],mp.inputs[0]); s.pos=mp.outputs[0]; s.geo=g
        n=new(t,'ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=.62; L(s.pos,n.inputs['Vector'])
        r=new(t,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=lo; r.color_ramp.elements[1].position=hi; r.color_ramp.elements[0].color=(*col,1); r.color_ramp.elements[1].color=(*(col2 or [min(1,x*1.35) for x in col]),1); L(n.outputs[0],r.inputs[0]); s.col=r.outputs[0]
        s.h=n.outputs[0]
        if bscale: k=new(t,'ShaderNodeTexNoise'); k.inputs['Scale'].default_value=bscale; k.inputs['Detail'].default_value=8; k.inputs['Roughness'].default_value=.65; L(s.pos,k.inputs['Vector']); s.h=k.outputs[0]
        if extra: extra(s,t,L)
        b=new(t,'ShaderNodeBump'); b.inputs['Strength'].default_value=min(1,bump*2); b.inputs['Distance'].default_value=.12; L(s.h,b.inputs['Height']); s.nor=b.outputs[0]
        s.em=new(t,'ShaderNodeEmission'); s.df=new(t,'ShaderNodeBsdfDiffuse'); s.df.inputs[0].default_value=(.72,.72,.72,1); L(s.nor,s.df.inputs['Normal']); s.gl=new(t,'ShaderNodeBsdfGlossy'); s.gl.inputs['Roughness'].default_value=0; s.gl.inputs['Color'].default_value=(1,1,1,1)
        s.cd=new(t,'ShaderNodeCameraData'); s.mr=new(t,'ShaderNodeMapRange'); s.mr.inputs['From Min'].default_value=38; s.mr.inputs['From Max'].default_value=240; L(s.cd.outputs['View Distance'],s.mr.inputs[0]); MATS.append(s)
    def mode(s,k):
        L=s.t.links.new; e=s.em; [s.t.links.remove(l) for l in list(e.inputs[0].links)]; e.inputs[1].default_value=1
        if k=='alb' or k=='col':
            if s.kind=='water': L(s.gl.outputs[0],s.out.inputs[0])
            else: L(s.col,e.inputs[0]); L(e.outputs[0],s.out.inputs[0])
        elif k=='wat': e.inputs[0].default_value=(1,1,1,1) if s.kind=='water' else (0,0,0,1); L(e.outputs[0],s.out.inputs[0])
        elif k=='obj':
            if s.kind=='water': L(s.gl.outputs[0],s.out.inputs[0])
            else: e.inputs[0].default_value=(1,1,1,1); L(e.outputs[0],s.out.inputs[0])
        elif k=='fog': L(s.mr.outputs[0],e.inputs[0]); L(e.outputs[0],s.out.inputs[0])
        elif s.kind=='water': L(s.gl.outputs[0],s.out.inputs[0])
        elif k=='lamp' and s.emit: e.inputs[0].default_value=(1,1,1,1); e.inputs[1].default_value=s.emit; L(e.outputs[0],s.out.inputs[0])
        else: L(s.df.outputs[0],s.out.inputs[0])
def by_slope(top,scale=2):                      # 朝上的面换一种颜色：石头顶上的草、屋脊上的灰
    def f(s,t,L):
        sp=new(t,'ShaderNodeSeparateXYZ'); L(s.geo.outputs['Normal'],sp.inputs[0]); n=new(t,'ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=5; L(s.pos,n.inputs['Vector']); a=new(t,'ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=.8; L(n.outputs[0],a.inputs[0]); L(sp.outputs[2],a.inputs[2]); r=new(t,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.98; r.color_ramp.elements[1].position=1.16; mx=new(t,'ShaderNodeMix'); mx.data_type='RGBA'; L(a.outputs[0],r.inputs[0]); L(r.outputs[0],mx.inputs[0]); L(s.col,mx.inputs[6]); mx.inputs[7].default_value=(*top,1); s.col=mx.outputs[2]
    return f
def wetline(s,t,L):                             # 潮水泡过的地方发黑，长着青苔
    sp=new(t,'ShaderNodeSeparateXYZ'); L(s.geo.outputs['Position'],sp.inputs[0]); a=new(t,'ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=.35; L(s.h,a.inputs[0]); L(sp.outputs[2],a.inputs[2]); r=new(t,'ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.27; e[0].color=(.035,.045,.032,1); e[1].position=.52; e[1].color=(1,1,1,1); L(a.outputs[0],r.inputs[0]); mx=new(t,'ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; L(s.col,mx.inputs[6]); L(r.outputs[0],mx.inputs[7]); s.col=mx.outputs[2]
def strata(s,t,L):                              # 切面上的土和岩石：一层一层，微微起伏
    sp=new(t,'ShaderNodeSeparateXYZ'); L(s.geo.outputs['Position'],sp.inputs[0]); n=new(t,'ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.35; n.inputs['Detail'].default_value=3; L(s.geo.outputs['Position'],n.inputs['Vector']); a=new(t,'ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=1.5; L(n.outputs[0],a.inputs[0]); L(sp.outputs[2],a.inputs[2]); mr=new(t,'ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-3.6; mr.inputs['From Max'].default_value=1.9; L(a.outputs[0],mr.inputs[0]); r=new(t,'ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'; e=r.color_ramp.elements
    cs=[(0,(.10,.085,.075)),(.22,(.20,.155,.12)),(.38,(.145,.12,.105)),(.52,(.27,.19,.13)),(.66,(.19,.145,.11)),(.78,(.34,.235,.15)),(.9,(.24,.17,.115))]; e[0].position=0; e[0].color=(*cs[0][1],1); e[1].position=cs[1][0]; e[1].color=(*cs[1][1],1)
    for q,v in cs[2:]: k=e.new(q); k.color=(*v,1)
    L(mr.outputs[0],r.inputs[0]); mx=new(t,'ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.75; L(r.outputs[0],mx.inputs[6]); L(s.col,mx.inputs[7]); s.col=mx.outputs[2]
def bricks(s,t,L,w=.52,h=.26):
    b=new(t,'ShaderNodeTexBrick'); b.inputs['Scale'].default_value=1; b.inputs['Brick Width'].default_value=w; b.inputs['Row Height'].default_value=h; b.inputs['Mortar Size'].default_value=.022; b.inputs['Mortar Smooth'].default_value=.5; sp=new(t,'ShaderNodeSeparateXYZ'); L(s.geo.outputs['Position'],sp.inputs[0]); a=new(t,'ShaderNodeMath'); L(sp.outputs[0],a.inputs[0]); L(sp.outputs[1],a.inputs[1]); cb=new(t,'ShaderNodeCombineXYZ'); L(a.outputs[0],cb.inputs[0]); L(sp.outputs[2],cb.inputs[1]); L(cb.outputs[0],b.inputs['Vector']); b.inputs['Color1'].default_value=(1,1,1,1); b.inputs['Color2'].default_value=(.62,.62,.62,1); b.inputs['Mortar'].default_value=(.22,.21,.19,1); mx=new(t,'ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; L(s.col,mx.inputs[6]); L(b.outputs[0],mx.inputs[7]); s.col=mx.outputs[2]
    ad=new(t,'ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=-1.4; L(b.outputs['Fac'],ad.inputs[0]); L(s.h,ad.inputs[2]); s.h=ad.outputs[0]
def stone(s,t,L): bricks(s,t,L); wetline(s,t,L)

STONE=M('stone',(.30,.275,.235),(.47,.43,.365),4,bump=.35,bscale=14,extra=stone); ROCK=M('rock',(.115,.105,.095),(.30,.265,.22),1.7,bump=.5,bscale=6,extra=wetline); GROUND=M('ground',(.33,.27,.185),(.47,.40,.285),1.6,bump=.3,bscale=9)
HILL=M('hill',(.105,.135,.060),(.24,.25,.11),.7,bump=.5,bscale=4,extra=lambda s,t,L:None); EARTH=M('earth',(.55,.55,.55),(1,1,1),5,bump=.45,bscale=7,extra=strata)
WALL=M('wall',(.62,.57,.48),(.80,.76,.66),2.4,bump=.12,bscale=20); WALL2=M('wall2',(.40,.33,.245),(.56,.47,.35),3,bump=.35,bscale=14,extra=bricks); ROOF=M('roof',(.085,.090,.092),(.185,.185,.175),5,bump=.3,bscale=20); ROOF2=M('roof2',(.27,.105,.060),(.42,.19,.11),5,bump=.3,bscale=20)
WOOD=M('wood',(.12,.075,.045),(.27,.175,.105),6,bump=.3,bscale=18,stretch=(1,1,.25)); PLANK=M('plank',(.23,.17,.115),(.42,.32,.22),5,bump=.3,bscale=16,stretch=(.3,3,3)); HULL=M('hull',(.055,.135,.145),(.10,.22,.225),5,bump=.2,bscale=16,stretch=(.4,1,5)); RED=M('red',(.40,.085,.045),(.55,.15,.08),4,bump=.1); WHITE=M('white',(.72,.69,.60),(.88,.86,.78),2.5,bump=.1,bscale=14); DARK=M('dark',(.035,.04,.042),(.07,.075,.075),4)
WINDOW=M('window',(.95,.62,.28),(1,.74,.40),.6,emit=1.15); LEAF=M('leaf',(.030,.060,.028),(.085,.125,.045),3.2,bump=.8,bscale=9); LEAF2=M('leaf2',(.065,.095,.030),(.17,.20,.07),3.2,bump=.8,bscale=9); WATER=M('water',(0,0,0),kind='water')
def deep(s,t,L):
    sp=new(t,'ShaderNodeSeparateXYZ'); L(s.geo.outputs['Position'],sp.inputs[0]); mr=new(t,'ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-3.2; mr.inputs['From Max'].default_value=0; L(sp.outputs[2],mr.inputs[0]); r=new(t,'ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].color=(.012,.075,.095,1); e[1].color=(.075,.30,.30,1); L(mr.outputs[0],r.inputs[0]); s.col=r.outputs[0]
SEA=M('sea',(0,0,0),extra=deep,bump=0)
def link(me,name,mats,smooth=True):
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o)
    for m in (mats if isinstance(mats,(list,tuple)) else [mats]): me.materials.append(m.m)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
def mesh(name,vs,fs,m,smooth=False):
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.update(); return link(me,name,m,smooth)
def box(x,y,z,sx,sy,sz,m,bev=.02,rot=0,tilt=(0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.rotation_euler=(tilt[0],tilt[1],rot); o.data.materials.append(m.m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    return o
def rod(a,b,r,m,r2=None,seg=14):
    a,b=Vector(a),Vector(b); bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r if r2 is None else r2,depth=(b-a).length,vertices=seg,location=(a+b)/2); o=bpy.context.object; o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler(); o.data.materials.append(m.m); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); e=o.modifiers.new('e','EDGE_SPLIT'); return o
def blob(x,y,z,sx,sy,sz,m,seed=0,amp=.35,f=1.1,sub=4,hard=True):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1); o=bpy.context.object; me=o.data
    for v in me.vertices:
        q=v.co.normalized(); p=q*f+Vector((seed*7.3,seed*3.1,0)); d=noise.fractal(p,1,2,5)*amp
        if hard: dist=noise.voronoi(p*1.3)[0]; d+=(dist[1]-dist[0])*amp*.9
        v.co=q*(1+d); v.co.x*=sx; v.co.y*=sy; v.co.z*=sz
    o.location=(x,y,z); me.materials.append(m.m); me.polygons.foreach_set('use_smooth',[not hard]*len(me.polygons))
    if hard: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=.5
    return o
def copy(o,x,y,z,s=1,rot=0):
    q=o.copy(); S.collection.objects.link(q); q.location=(x,y,z); q.scale=(s,s,s); q.rotation_euler=(0,0,rot); return q
fbm=lambda x,y,s=0: noise.fractal(Vector((x,y,s)),1,2,6)
sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(max(0,min(1,(v-a)/(b-a))))
def house(x,y,z,w,d,h,rot,wall,roof,win=2,chim=False):
    ob=[]; ca,sa=math.cos(rot),math.sin(rot); P=lambda a,b,c:(x+a*ca-b*sa,y+a*sa+b*ca,z+c); pit=.42*d
    ob.append(box(*P(0,0,h/2-.2),w,d,h+.4,wall,.025,rot)); ob.append(box(*P(0,0,.08),w+.08,d+.08,.36,STONE,.02,rot))
    vs=[P(-w/2,-d/2,h),P(-w/2,d/2,h),P(-w/2,0,h+pit),P(w/2,-d/2,h),P(w/2,d/2,h),P(w/2,0,h+pit)]; mesh('g',vs,[(0,1,2),(3,5,4)],wall)
    ov,oh=.16,.14; sl=pit/(d/2)
    for sg in (-1,1):
        e0=(-w/2-oh,sg*(d/2+ov),h-ov*sl+.03); e1=(w/2+oh,sg*(d/2+ov),h-ov*sl+.03); r0=(-w/2-oh,0,h+pit+.03); r1=(w/2+oh,0,h+pit+.03); t=.05
        mesh('r',[P(*e0),P(*e1),P(*r1),P(*r0),P(e0[0],e0[1],e0[2]+t),P(e1[0],e1[1],e1[2]+t),P(r1[0],0,r1[2]+t),P(r0[0],0,r0[2]+t)],[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(0,3,7,4)],roof)
        n=int((w+2*oh)/.115); vs=[];fs=[]
        for i in range(n+1):
            a=-w/2-oh+(w+2*oh)*i/n; k=len(vs); 
            for q in (0,1):
                yy=sg*(d/2+ov)*(1-q); zz=(h-ov*sl)*(1-q)+(h+pit)*q+.075
                for j in range(6): g=math.pi*j/5; vs.append(P(a+.036*math.cos(g),yy,zz+.036*math.sin(g)))
            fs+=[(k+j,k+j+1,k+j+7,k+j+6) for j in range(5)]+[tuple(k+j for j in range(6))]
        mesh('t',vs,fs,roof,True)
    rod(P(-w/2-oh-.03,0,h+pit+.1),P(w/2+oh+.03,0,h+pit+.1),.075,roof)
    for i in range(win):
        a=(-w/2+w*(i+.5)/win)
        if i==win//2 and w>1.5: box(*P(a,-d/2-.01,.42),.42,.06,.88,WOOD,.01,rot); continue
        box(*P(a,-d/2-.012,h*.58),.40,.05,.40,WINDOW,.004,rot)
        for q in (-.21,0,.21): box(*P(a+q,-d/2-.045,h*.58),.035,.04,.46,WOOD,.004,rot)
        for q in (-.21,.0,.21): box(*P(a,-d/2-.045,h*.58+q),.46,.04,.035,WOOD,.004,rot)
    box(*P(-w/2-.012,0,h*.6),.05,.34,.36,WINDOW,.004,rot); box(*P(-w/2-.04,0,h*.6),.04,.03,.40,WOOD,.004,rot); box(*P(-w/2-.04,0,h*.6),.04,.38,.03,WOOD,.004,rot)
    if chim: box(*P(w*.28,d*.12,h+pit+.12),.26,.26,.72,WALL2,.02,rot); box(*P(w*.28,d*.12,h+pit+.5),.34,.34,.07,STONE,.01,rot); print('CHIMNEY',P(w*.28,d*.12,h+pit+.56))
def light(kind,name,energy,**k):
    l=bpy.data.lights.new(name,kind); l.energy=energy
    for a,v in k.items(): setattr(l,a,v)
    o=bpy.data.objects.new(name,l); S.collection.objects.link(o); return o
LAMPS=[]
def lamp(x,y,z,e,r=.08): o=light('POINT','lamp',e,shadow_soft_size=r); o.location=(x,y,z); LAMPS.append(o)
def lowtree(m,seed):                            # 海边的松树：几团压扁的树冠
    r=random.Random(seed); os_=[]; bpy.ops.object.select_all(action='DESELECT')
    for i in range(6): a=r.random()*6.28; q=.55*r.random()**.5; os_.append(blob(q*math.cos(a),q*math.sin(a),.95+.75*(1-q)*r.random()+.12*i,.46-.03*i,.46-.03*i,.24,m,seed*9+i,.5,2.6,3,False))
    t=rod((0,0,-.1),(.08,0,1.3),.06,WOOD,.03); os_.append(t); bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True); 
    bpy.context.view_layer.objects.active=os_[0]
    for o in os_: 
        bpy.context.view_layer.objects.active=o
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active=os_[0]; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.join(); o=bpy.context.object; o.location=(0,-200,-50); return o
def grid(x0,x1,y0,y1,nx,ny,f,m,py=1.0):
    vs=[];fs=[]
    for j in range(ny+1):
        y=y0+(y1-y0)*(j/ny)**py
        for i in range(nx+1): x=x0+(x1-x0)*i/nx; vs.append((x,y,f(x,y)))
    for j in range(ny):
        for i in range(nx): k=j*(nx+1)+i; fs.append((k,k+1,k+nx+2,k+nx+1))
    return mesh('grid',vs,fs,m,True)
def cut(x0,x1,n,top,bot,m):                      # 切面：从 top(x) 一直到 bot(x)
    vs=[];fs=[]
    for i in range(n+1): x=x0+(x1-x0)*i/n; vs+=[(x,0,bot(x)),(x,0,top(x))]
    for i in range(n): k=2*i; fs.append((k,k+2,k+3,k+1))
    return mesh('cut',vs,fs,m)

if SC=='port':
    coast=lambda y:.0+.9*math.sin(y*.21+.4)-.35-.06*y+.22*fbm(y*.6,3)
    def H(x,y):
        u=x-coast(y); 
        if u<0: return max(-2.9,-.30+.42*u)+.12*fbm(x*.5,y*.5)
        st=.25+2.6*sm(-.6,-5,y); z=.62*sm(-.3*sm(0,-3,y),st,u)-.30*(1-sm(0,.25,u)); z+=.05*fbm(x*1.2,y*1.2)*sm(.3,1,u)
        hill=sm(3.8,17,u+.10*y-1.0)*(3.6+1.5*fbm(x*.13,y*.13,2))+sm(2,14,u)*sm(9,30,y)*2.6
        return z+hill+.32*fbm(x*.55,y*.55,5)*sm(3,8,u)
    if VIEW=='near': grid(-30,40,-29,70,420,460,H,HILL,1.3)
    else: grid(-34,46,0,70,420,300,H,HILL,1.7)
    q=S.collection.objects[-1]; q.data.materials.append(GROUND.m)
    for f in q.data.polygons:
        v=f.center; u=v.x-coast(v.y)
        if u<3.1+.8*fbm(v.x*.5,v.y*.5) : f.material_index=1
    if VIEW=='wide': cut(-34,46,500,lambda x:H(x,0),lambda x:-6,EARTH); cut(-34,.2,120,lambda x:0 if H(x,0)<0 else H(x,0)-.02,lambda x:min(0,H(x,0)),SEA); S.collection.objects[-1].location.y=-.015
    y0=-.012 if VIEW=='wide' else -32; mesh('water',[(-900,y0,0),(.3 if VIEW=='wide' else 400,y0,0),(.3 if VIEW=='wide' else 400,.6,0),(400,.6,0),(400,3000,0),(-900,3000,0)],[(0,1,2,3,4,5)],WATER)
    # 远处的岬角
    grid(-190,-34,180,240,160,30,lambda x,y:-1+(4.6+2.8*fbm(x*.04,4))*sm(0,16,y-180)*sm(-34,-80,x)*sm(-150,-110,x)+.9*fbm(x*.3,y*.3),HILL)
    grid(40,190,120,190,140,30,lambda x,y:-1+(14+5*fbm(x*.03,9))*sm(0,30,y-120)*sm(38,90,x),HILL)
    # 石头码头：一直伸进海里
    for i in range(20):
        x=1.6-i*.235-.0; 
        for j in range(4): box(x+rnd.uniform(-.02,.02)+(j%2)*.1,2.15,-.95+.38*j,.25,1.15,.36,STONE,.035,rnd.uniform(-.012,.012))
    for i in range(10): box(1.5-i*.46,2.15+rnd.uniform(-.02,.02),.66,.45,1.35+rnd.uniform(-.05,.05),.12,STONE,.03,rnd.uniform(-.01,.01))
    for x in (-2.75,-1.0): rod((x,1.62,.6),(x,1.62,1.02),.075,WOOD); rod((x,1.62,.95),(x,1.62,1.04),.10,DARK)
    rod((-2.3,2.2,.6),(-2.3,2.2,5.1),.055,WHITE,.035); blob(-2.3,2.2,5.14,.08,.08,.08,RED,1,.02,1,2,False); box(-2.3,2.2,.80,.42,.42,.2,STONE,.03)
    # 岸边的石头挡墙和礁石
    for k in range(34):
        y=.3+k*.52; x=coast(y)+.05
        if 1.3<y<3.0: continue
        for j in range(3): box(x+rnd.uniform(-.03,.03),y,-.25+.36*j,.42,.54,.36,STONE,.045,math.atan2(-(coast(y+.2)-coast(y-.2)),.4)*.9+rnd.uniform(-.03,.03))
    for x,y,s,sd in [(-1.3,.75,.42,1),(-2.0,.55,.26,2),(-.75,.5,.33,3),(-3.5,1.6,.34,4),(-3.95,1.3,.2,5),(-10.0,3.6,.35,6),(-1.6,4.4,.45,7),(-1.2,5.6,.6,8),(-9.8,1.2,.75,10),(-10.9,1.5,.5,11),(-8.9,.9,.36,12),(-14,2.2,.8,13)]: blob(x,y,-.05*s,s*1.25,s,s*.85,ROCK,sd,.42,1.0)
    # 灯塔立在礁石上
    LX,LY=-7.9,15; 
    for dx,dy,s,h,sd in [(0,0,2.0,.95,21),(-1.7,.4,1.1,.7,22),(1.6,-.3,1.2,.62,23),(.4,-1.3,1.0,.5,24),(-2.8,-.2,.6,.45,25),(2.7,.3,.5,.38,26)]: blob(LX+dx,LY+dy,-.05,s*1.1,s*.9,h,ROCK,sd,.4,1.2,5)
    for i,(z0,z1,m) in enumerate([(.6,1.8,WHITE),(1.8,2.75,RED),(2.75,3.7,WHITE),(3.7,4.5,RED)]): r=lambda z:.62-.075*(z-.6); rod((LX,LY,z0),(LX,LY,z1),r(z0),m,r(z1),40)
    rod((LX,LY,4.5),(LX,LY,4.62),.52,DARK,.52,32); rod((LX,LY,4.62),(LX,LY,5.12),.22,WINDOW,.22,20); rod((LX,LY,5.12),(LX,LY,5.5),.34,DARK,.03,24)
    for i in range(8): a=i*math.pi/4; rod((LX+.25*math.cos(a),LY+.25*math.sin(a),4.6),(LX+.25*math.cos(a),LY+.25*math.sin(a),5.14),.018,DARK); rod((LX+.48*math.cos(a),LY+.48*math.sin(a),4.6),(LX+.48*math.cos(a),LY+.48*math.sin(a),4.88),.016,DARK)
    rod((LX,LY,4.87),(LX,LY,4.90),.50,DARK,.50,32); box(LX-.1,LY-.6,1.0,.3,.1,.6,WOOD,.01); box(LX-.05,LY-.5,2.2,.18,.1,.3,WINDOW,.01)
    # 渔船
    BX,BY=-4.75,4.4
    def hull(BX,BY,Ln,Bm,Hh,m,rot=0,deck=True):
        vs=[];fs=[];n,k=26,9; ca,sa=math.cos(rot),math.sin(rot)
        for i in range(n+1):
            t=i/n*2-1; b=Bm*(1-abs(t)**2.6)**.7*(1 if t<0 else 1); b=max(b,Bm*(.30 if t<0 else .10)*(1 if abs(t)>.5 else 0)); sh=Hh*(.62+.62*abs(t)**2.4*(1.1 if t>0 else .9))
            for j in range(k+1): a=j/k*math.pi; q=math.cos(a); zz=-.28+(sh+.28)*abs(q)**1.25; xx=t*Ln*(1+.12*zz/Hh); vs.append((BX+xx*ca-b*q/abs(q or 1)*abs(q)**.55*sa,BY+xx*sa+b*q/abs(q or 1)*abs(q)**.55*ca,zz))
        for i in range(n):
            for j in range(k): p=i*(k+1)+j; fs.append((p,p+1,p+k+2,p+k+1))
        o=mesh('hull',vs,fs,m,True); s_=o.modifiers.new('s','SOLIDIFY'); s_.thickness=.05; s_.offset=1
        for sd in (0,k):
            for i in range(n): rod(vs[i*(k+1)+sd],vs[(i+1)*(k+1)+sd],.045,PLANK)
        dv=[];df=[]
        for i in range(2,n-1):
            a=Vector(vs[i*(k+1)]);b_=Vector(vs[i*(k+1)+k]); dv+=[tuple(a.lerp(b_,.04)-Vector((0,0,.17))),tuple(a.lerp(b_,.96)-Vector((0,0,.17)))]
        for i in range(len(dv)//2-1): df.append((2*i,2*i+1,2*i+3,2*i+2))
        mesh('deck',dv,df,PLANK)
    hull(BX,BY,1.75,.62,.72,HULL); rod((BX+.1,BY,.2),(BX+.02,BY,4.55),.065,WOOD,.035); rod((BX-1.6,BY,.85),(BX-1.75,BY,2.0),.04,WOOD)
    box(BX-.95,BY,.88,.8,.72,.55,WALL,.04); box(BX-.95,BY,1.19,.95,.86,.07,ROOF,.03); box(BX-.95,BY-.37,.92,.3,.03,.24,WINDOW,.005); 
    for i in range(3): blob(BX+.75+.22*i,BY-.2,.62,.14,.14,.13,ROOF2,30+i,.05,1,2,False)
    hull(-1.9,4.6,.95,.36,.40,ROOF2,.12)
    # 晾网的架子（网由课件画，会跟着风动）
    for x in (.95,2.35,3.75): rod((x,1.05,.4),(x,1.05,2.15),.045,WOOD); rod((x,1.55,.4),(x,1.05,1.9),.035,WOOD)
    rod((.75,1.05,2.08),(3.95,1.05,2.08),.035,WOOD)
    # 岸上的零碎：木箱、鱼篓、浮球、缆绳
    for x,y,s,ro in [(.45,1.6,.34,.2),(.80,1.95,.28,-.3),(.55,1.72,.24,.6)]: box(x,y,.62+s/2+(.34 if ro==.6 else 0),s,s,s,PLANK,.015,ro)
    for i,(x,y) in enumerate([(-.35,2.45),(-.62,2.3),(-.48,2.62)]): rod((x,y,.7),(x,y,1.0),.13,WOOD,.17,16)
    for i in range(5): blob(4.35+.2*(i%3),.8+.12*(i%2),.75+.02*i,.11,.11,.11,[RED,WHITE,ROOF2][i%3],40+i,.03,1,2,False)
    for i in range(4): bpy.ops.mesh.primitive_torus_add(major_radius=.17-.01*i,minor_radius=.03,location=(-1.55,2.0,.75+.05*i)); bpy.context.object.data.materials.append(PLANK.m)
    # 房子一层层往山上去
    house(2.15,4.3,H(2.15,4.3)-.02,2.1,1.35,1.25,-.12,WALL,ROOF,3,True); house(4.75,5.0,H(4.75,5)-.1,1.9,1.3,1.35,.18,WALL2,ROOF,2); house(3.5,8.0,H(3.5,8)-.1,2.0,1.4,1.5,-.05,WALL,ROOF2,3)
    house(6.3,9.2,H(6.3,9.2)-.1,2.2,1.4,1.4,-.2,WALL2,ROOF,3); house(1.5,10.8,H(1.5,10.8)-.05,1.7,1.3,1.3,.1,WALL2,ROOF,2); house(8.6,6.4,H(8.6,6.4)-.15,2.0,1.4,1.4,.1,WALL,ROOF,3); house(12.5,8.0,H(12.5,8)-.2,2.2,1.5,1.4,-.1,WALL2,ROOF2,3); house(5.0,13.5,H(5,13.5)-.1,2.0,1.4,1.5,.15,WALL,ROOF,3); house(9.8,14,H(9.8,14)-.1,2.0,1.4,1.5,-.1,WALL,ROOF,3)
    T=[lowtree(LEAF,1),lowtree(LEAF,2),lowtree(LEAF2,3),lowtree(LEAF2,4)]; hs=[(2.15,4.3),(4.75,5),(3.5,8),(6.3,9.2),(1.5,10.8),(8.6,6.4),(12.5,8),(5,13.5),(9.8,14)]
    k=0
    while k<620:
        x=rnd.uniform(1,44); y=rnd.uniform(2.4,58) if k>26 else rnd.uniform(2.6,14); u=x-coast(y)
        if u<2.6 or any(abs(x-a)<1.75 and -2.6<y-b<1.2 for a,b in hs) or fbm(x*.16,y*.16,8)<-.12 and rnd.random()<.8: continue
        s=rnd.uniform(.7,1.25)*(1.0 if u>5 else .85); copy(T[rnd.randrange(4)],x,y,H(x,y)-.06,s,rnd.random()*6.28); k+=1
    for x,y,s in [(7.0,3.2,1.3),(10.6,2.6,1.2),(14.5,3.0,1.4),(17.5,2.4,1.1),(20,3,1.3)]: copy(T[0],x,y,H(x,y)-.05,s,x)
    for x,y in [(1.8,3.2),(4.6,3.95),(3.2,6.8),(6.6,8),(8.5,5.2),(5,12.2),(12.4,6.8)]: lamp(x,y-.35,H(x,y)+.95,9,.12)
    lamp(BX-.9,BY-.8,1.1,3); lamp(LX,LY-1,4.95,10); lamp(-1.2,2.0,1.6,3)
    if VIEW=='near':
        for x,y,s,sd in [(-.9,-1.6,.42,50),(-1.5,-2.2,.3,51),(-.4,-3.4,.55,52),(-1.4,-4.4,.36,53),(1.2,-5.5,.5,54),(-9.5,-4.5,.6,55),(-8.6,-4.1,.34,56),(3.6,-3.2,.22,57),(2.4,-1.6,.16,58),(1.6,-3.0,.13,59),(1.0,-3.6,.18,60),(3.0,-6.2,.24,61),(1.9,-7.4,.4,62)]: blob(x,y,H(x,y) if x>0 else -.05,s*1.25,s,s*.8,ROCK,sd,.42,1.0)
        hull(2.6,-3.6,1.15,.42,.45,HULL,.35)
    AMB=1.0
else:                                           # 夜里的城市：中间楼高，两边是田和村子
    H=lambda x,y:.35+.06*fbm(x*.6,y*.6)+(.35*fbm(x*.12,y*.12,3)+.3)*sm(8,16,abs(x+2))+sm(24,60,y)*2.2*(.7+fbm(x*.05,y*.05))
    CX=-2.0*0+1.2
    H=lambda x,y:.35+.05*fbm(x*.6,y*.6)*sm(6,9,abs(x-CX))+.35*max(0,fbm(x*.14,y*.14,3)+.3)*sm(8,15,abs(x-CX))+sm(30,70,y)*2.6*(.7+fbm(x*.05,y*.05))
    grid(-40,44,0,80,400,240,H,HILL,1.5); q=S.collection.objects[-1]; q.data.materials.append(DARK.m); q.data.materials.append(GROUND.m)
    for f in q.data.polygons:
        v=f.center; r=math.hypot(v.x-CX,(v.y-9)*.75); f.material_index=1 if r<7.6 else (2 if (int(math.floor(v.x/2.2+.4*math.floor(v.y/3)))+int(math.floor(v.y/3)))%3==0 and v.y<26 else 0)
    cut(-40,44,500,lambda x:H(x,0),lambda x:-6,EARTH)
    def tower(x,y,w,d,h,m):
        box(x,y,H(x,y)+h/2,w,d,h,m,.02); n=int(w/.2); k=int(h/.26)
        vs=[];fs=[]
        def pane(cx,cy,cz,u):           # 一扇亮着的窗：贴在墙上的一小片
            q=len(vs); a,b=(.052,0) if u else (0,.052); vs.extend([(cx-a,cy-b,cz-.065),(cx+a,cy+b,cz-.065),(cx+a,cy+b,cz+.065),(cx-a,cy-b,cz+.065)]); fs.append((q,q+1,q+2,q+3))
        for j in range(1,k):
            for i in range(n):
                if rnd.random()<.50: pane(x-w/2+w*(i+.5)/n,y-d/2-.006,H(x,y)+h*(j+.4)/k,1)
            for i in range(int(d/.2)):
                if rnd.random()<.45: sg=1 if x<CX else -1; pane(x+sg*(w/2+.006),y-d/2+.1+.2*i,H(x,y)+h*(j+.4)/k,0)
        if vs: mesh('panes',vs,fs,WINDOW)
        box(x,y,H(x,y)+h+.05,w*.5,d*.5,.18,DARK,.01)
    for gx in range(-5,6):
        for gy in range(0,6):
            x=CX+gx*1.22+rnd.uniform(-.1,.1); y=1.3+gy*1.75; r=math.hypot(x-CX,(y-6)*.55); h=max(.5,(5.4*math.exp(-(r/3.1)**2)+.75)*rnd.uniform(.6,1.15)); h=min(h,.7+.85*gy+max(0,3-abs(gx))*.55)
            tower(x,y,rnd.uniform(.72,.98),rnd.uniform(.8,1.1),h,[WALL,WHITE,ROOF,DARK][rnd.randrange(4)])
    for gx in range(-6,7): lamp(CX+gx*1.22+.61,.75,1.0,5); lamp(CX+gx*1.22+.61,2.2,1.2,5)
    for x,y in [(-10.5,3.2),(-12.4,4.0),(-15.8,3.0),(11.5,3.0),(13.4,4.2),(16,3.2),(-14,8),(12.4,8.6)]: house(x,y,H(x,y)-.02,1.7,1.2,1.05,rnd.uniform(-.2,.2),WALL,ROOF,2); lamp(x,y-1.0,H(x,y)+.8,3)
    T=[lowtree(LEAF,1),lowtree(LEAF2,3)]
    for k in range(420):
        x=rnd.uniform(-34,38); y=rnd.uniform(.8,60)
        if abs(x-CX)<8.4 and y<22: continue
        if y<6 and rnd.random()<.72: continue
        copy(T[k%2],x,y,H(x,y)-.05,rnd.uniform(.5,1.0),k)
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; co.location=(0,-D,CZ); co.rotation_euler=(math.pi/2,0,0); ww=WIN[1]-WIN[0]; cam.sensor_width=36; cam.lens=36*D/ww; cam.shift_x=(WIN[0]+WIN[1])/2/ww; cam.shift_y=((WIN[2]+WIN[3])/2-CZ)/ww; cam.clip_end=5000
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); w.node_tree.links.new(bg.outputs[0],w.node_tree.nodes.get('World Output').inputs[0] if w.node_tree.nodes.get('World Output') else w.node_tree.nodes.new('ShaderNodeOutputWorld').inputs[0]); bg.inputs[0].default_value=(1,1,1,1); w.cycles_visibility.glossy=False
sun=light('SUN','sun',3.0,angle=.012)
def aim(el,side): a=math.radians(el); d=Vector((side*math.cos(a),-.30*math.cos(a),math.sin(a))); sun.rotation_euler=d.to_track_quat('Z','Y').to_euler()   # 光从 d 来：左右为主，略偏前
SUNS=[(9,-1),(38,-1),(74,-1),(74,1),(38,1),(9,1)]
def shoot(name,kind,spp,sunE=0,amb=0,lamps=False,den=True):
    for m in MATS: m.mode(kind)
    sun.data.energy=sunE; bg.inputs[1].default_value=amb
    for o in LAMPS: o.hide_render=not lamps
    c.samples=spp; c.use_denoising=den; R.filepath=os.path.join(OUT,name+'.exr'); bpy.ops.render.render(write_still=True)
L=[('alb',lambda:shoot('alb','alb',48,den=False)),('wat',lambda:shoot('wat','wat',32,den=False)),('obj',lambda:shoot('obj','obj',32,den=False)),('fog',lambda:shoot('fog','fog',16,den=False)),('amb',lambda:shoot('amb','clay',SPP,0,1)),('lamp',lambda:shoot('lamp','lamp',SPP,0,0,True))]
for i,(e,s) in enumerate(SUNS): L.append((f'sun{i}',lambda e=e,s=s,i=i:(aim(e,s),shoot(f'sun{i}','clay',SPP,3.0))))
if SC=='city': aim(38,-1)
for n,f in L:
    if ONLY and n not in ONLY: continue
    f(); print('DONE',n,flush=True)
