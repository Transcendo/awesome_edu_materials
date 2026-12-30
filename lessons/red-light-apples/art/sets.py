# 各个景怎么摆。由 scene.py 载入
P=3.2
if SC=='top':            # 俯拍小图：4 列 3 行。上两行整苹果 8 个，下一行切开的：好、好、坏、坏
    toplight(); catcher(); ortho(4*P)
    for i in range(12):
        x,y=(i%4-1.5)*P,(1-i//4)*P
        if i<8: apple(x+.45,y+.45,.88,1,i+3)
        else: half(x+.45,y+.45,1,i+20,i>=10,[.5,-.6,.25,-.9][i-8])
if SC=='big':            # 切菜板上的大图：整苹果、好的切面、坏的切面，再加一个坏的
    toplight(); catcher(); ortho(4*P)
    apple(-1.5*P+.45,.45,.88,1,41,(.1,-.08,.9)); half(-.5*P+.45,.45,1,41,False); half(.5*P+.45,.45,1,41,True); half(1.5*P+.45,.45,1,43,True)
if SC=='paper':
    toplight(); catcher(); ortho(2*P); m,n,b=mat('paper',(.50,.012,.012),.7); b.inputs['Subsurface Weight'].default_value=.1
    for k in range(2):
        bm=bmesh.new(); C=bm.verts.new((0,0,.02)); rows=[]; nu=220
        for j in range(1,13):
            ro=[]
            for u in range(nu):
                a=2*math.pi*u/nu; t=j/12; r=1.34*t*(1+.10*t*noise.noise(Vector((math.cos(a)*2.2,math.sin(a)*2.2,k*9)))); z=.05+.42*max(0,t-.5)**1.2+.30*t*t*noise.noise(Vector((math.cos(a)*6,math.sin(a)*6,k*7+t*.6)))+.10*t*noise.noise(Vector((math.cos(a)*15,math.sin(a)*15,k*7+t)))+.09*noise.noise(Vector((math.cos(a)*t*4,math.sin(a)*t*4,k*3+5))); ro.append(bm.verts.new((r*math.cos(a),r*math.sin(a),max(.01,z))))
            rows.append(ro)
        for u in range(nu):
            w=(u+1)%nu; bm.faces.new((C,rows[0][u],rows[0][w]))
            for j in range(11): bm.faces.new((rows[j][u],rows[j+1][u],rows[j+1][w],rows[j][w]))
        [setattr(q,'smooth',True) for q in bm.faces]; me=bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); o=obj('p',me,m); o.location=((k-.5)*P+.24,.24,0)
RB,rn_,rb_=mat('redbulb',(.55,.01,.008),.12); rb_.inputs['Coat Weight'].default_value=1
def bulbmat(on):
    rb_.inputs['Emission Color'].default_value=(1,.008,.002,1); rb_.inputs['Emission Strength'].default_value=2.6 if on else 0
BR=mat('brass',(.55,.33,.11),.32,1)[0]; IRON=mat('iron',(.07,.065,.06),.5,.8)[0]
if SC=='beam':           # 横跨地面的灯架，从正上方看
    toplight(); catcher(-1.2); ortho(H/W*2.2); w=wood('w',(.10,.045,.018),(.42,.23,.10),(3,.35,1),.55); L=H/W*2.2
    box(0,0,.5,.62,L*.99,.4,w,.05); bulbmat(True); rb_.inputs['Emission Strength'].default_value=.55
    k=int(L/1.5)
    for i in range(k):
        y=(i+.5)*L/k-L/2
        for sx in (-1,1):
            cyl(sx*.36,y,.5,.13,.16,BR,(0,math.pi/2,0),24,.02); bpy.ops.mesh.primitive_uv_sphere_add(radius=.17,location=(sx*.55,y,.5)); o=bpy.context.object; o.data.materials.append(RB); bpy.ops.object.shade_smooth()
        cyl(0,y+.5*L/k,.71,.07,.05,BR,(0,0,0),20,.01)
if SC=='board':
    toplight(); catcher(); ortho(7.6 if W>H else 7.6*H/W); w=wood('w',(.40,.21,.09),(.72,.46,.23),(2.2,.25,1),.5,.35)
    box(.12,.12,.2,6.4,8.4,.4,w,.16)
if SC=='cloth':
    toplight(); catcher(); ortho(11); m,n,b=mat('cloth',(.10,.15,.16),.92); co=N(n,'ShaderNodeTexCoord'); wv=N(n,'ShaderNodeTexWave',Scale=16); n.links.new(co.outputs['Object'],wv.inputs[0]); wv2=N(n,'ShaderNodeTexWave',Scale=16,_bands_direction='Y'); n.links.new(co.outputs['Object'],wv2.inputs[0]); h=math_(n,'ADD',wv.outputs[1],wv2.outputs[1]); bump(n,b,h,.5,.02)
    sx=N(n,'ShaderNodeSeparateXYZ'); n.links.new(co.outputs['Object'],sx.inputs[0]); ay=math_(n,'ABSOLUTE',sx.outputs[1]); st=math_(n,'MULTIPLY',math_(n,'GREATER_THAN',ay,3.0),math_(n,'LESS_THAN',ay,3.22)); n.links.new(mix(n,st,mix(n,math_(n,'MULTIPLY',h,.3),(.085,.13,.14),(.16,.21,.21)),(.62,.55,.42)),b.inputs['Base Color'])
    bm=bmesh.new(); nx,ny=150,110; g=[[None]*(ny+1) for _ in range(nx+1)]
    for i in range(nx+1):
        for j in range(ny+1):
            x=(i/nx-.5)*10; y=(j/ny-.5)*7.4; e=noise.noise(Vector((x*.4,y*.4,2))); g[i][j]=bm.verts.new((x+.12*noise.noise(Vector((y*.5,x*.1,4))),y+.12*noise.noise(Vector((x*.5,y*.1,7))),.10+.10*e+.04*noise.noise(Vector((x*1.6,y*.7,1)))))
    for i in range(nx):
        for j in range(ny): bm.faces.new((g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1]))
    me=bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free()
    for q in me.polygons: q.use_smooth=True
    obj('c',me,m)
if SC=='knife':          # 刀尖朝下（画面下方），刀背朝左，从正上方看，刀微微侧着
    toplight(); catcher(); ortho(10.5); st=mat('steel',(.74,.70,.64),.38,.75)[0]; w=wood('w',(.09,.035,.015),(.30,.14,.06),(3,.4,1),.42)
    pts=[(-.34,-4.4)]+[(-.34+1.2*(t/12)**.8,-4.4+2.0*(t/12)**1.9) for t in range(1,13)]+[(.86,.9),(-.34,.9)]
    bm=bmesh.new(); lo=[bm.verts.new((x,y,.5-.10*(x+.34))) for x,y in pts]; hi=[bm.verts.new((x,y,.56-.16*(x+.34))) for x,y in pts]; bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(len(pts)): j=(i+1)%len(pts); bm.faces.new((lo[i],lo[j],hi[j],hi[i]))
    me=bpy.data.meshes.new('k'); bm.to_mesh(me); bm.free(); obj('k',me,st); box(.02,1.05,.52,.62,.34,.36,BR,.06); box(0,2.75,.52,.66,3.2,.44,w,.2)
    for y in (1.9,2.8,3.7): cyl(-.04,y,.74,.075,.03,BR,(0,0,0),20)
    e=bpy.data.objects.new('e',None); S.collection.objects.link(e)
    for o in list(S.objects):
        if o.type=='MESH' and not o.is_shadow_catcher: o.parent=e
    e.rotation_euler=(0,0,math.pi)     # 刀尖朝上，刀柄在下面，手从下往上推
if SC=='floor':
    bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,-.25)); bpy.context.object.data.materials.append(mat('gap',(.006,.004,.003),.9)[0])
    toplight((-.72,-.55,-.78)); ortho(24); random.seed(4); w=wood('w',(.030,.020,.016),(.135,.082,.052),(.22,2.2,1),.62,1.1); y=-9
    while y<9:
        h=rnd.uniform(1.25,1.6); x=-15+rnd.uniform(-4,0)
        while x<14:
            l=rnd.uniform(7,11); o=box(x+l/2,y+h/2,rnd.uniform(-.03,.02),l-.04,h-.05,.4,w,.035); [cyl(x+q,y+h*k,.225,.055,.02,IRON,seg=16) for q in (.35,l-.35) for k in (.25,.75)]; x+=l
        y+=h
    # 窗格的影子：太阳从右上方的窗户照进来
    dk=mat('dk',(0,0,0),1)[0]; d=Vector((.72,.55,.78)); z=9.
    def gobo(x0,y0,x1,y1): bpy.ops.mesh.primitive_plane_add(size=1,location=((x0+x1)/2+d.x/d.z*z,(y0+y1)/2+d.y/d.z*z,z)); o=bpy.context.object; o.scale=(x1-x0,y1-y0,1); o.data.materials.append(dk); o.visible_camera=False; o.visible_diffuse=False; o.visible_glossy=False
    gobo(-40,-30,-5.2,30); gobo(-6,6.2,30,30); gobo(-6,-30,30,-6.4); gobo(3.0,-30,3.5,30); gobo(-6,-.3,30,.15)
    for o in S.objects:
        if o.type=='LIGHT': o.data.angle=.16
def shed():
    w=wood('wall',(.022,.014,.010),(.115,.062,.036),(2.4,2.4,.16),.75,1.2); pl=wood('pl',(.10,.05,.02),(.36,.19,.085),(.25,2,2),.6); fl=wood('fl',(.03,.02,.014),(.12,.07,.042),(2,.2,1),.6)
    def paint(name,col):
        m,n,b=mat(name,col,.42); co=N(n,'ShaderNodeTexCoord'); a=N(n,'ShaderNodeTexNoise',Scale=2.6,Detail=9,Roughness=.68); n.links.new(co.outputs['Object'],a.inputs[0]); k=ramp(n,a.outputs[0],[(.36,(1,1,1)),(.42,(0,0,0))]); n.links.new(mix(n,k,mix(n,math_(n,'MULTIPLY',a.outputs[0],.5),col,tuple(q*.5 for q in col)),(.10,.045,.02)),b.inputs['Base Color']); bump(n,b,k,.25,.01); return m
    tl=paint('teal',(.055,.17,.16)); cr=paint('cream',(.62,.52,.34)); RL=mat('roll',(.42,.40,.37),.36,.9)[0]
    # 地面、后墙、门洞
    for i in range(26): box(-13+i*1.25,4,-3.6,1.2,22,.2,fl,.03)
    for i in range(34):
        x=-15+i*.92
        if 4.3<x<11.6: box(x,8,9.4,.88,.2,5.2,w,.03)
        else: box(x,8,4,.9-.0+rnd.choice((-.012,.002,.012,.018)),.2,16,w,.03)
    for x in (4.15,11.9): box(x,7.8,2,.45,.5,11.2,pl,.05)
    box(8.0,7.8,6.95,8.2,.5,.5,pl,.05)
    # 门外：傍晚的天和果树
    m,n,b=mat('sky'); e=N(n,'ShaderNodeEmission'); co=N(n,'ShaderNodeTexCoord'); s=N(n,'ShaderNodeSeparateXYZ'); n.links.new(co.outputs['Generated'],s.inputs[0]); cl=N(n,'ShaderNodeTexNoise',Scale=5,Detail=5); mp=N(n,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,3,1); n.links.new(co.outputs['Generated'],mp.inputs[0]); n.links.new(mp.outputs[0],cl.inputs[0]); t=math_(n,'ADD',s.outputs[1],math_(n,'MULTIPLY',math_(n,'SUBTRACT',cl.outputs[0],.5),.16)); n.links.new(ramp(n,t,[(.22,(1,.36,.09)),(.38,(.98,.50,.20)),(.55,(.55,.42,.36)),(.8,(.16,.22,.32))]),e.inputs[0]); e.inputs[1].default_value=2.3; n.links.new(e.outputs[0],n.nodes['Material Output'].inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=1,location=(14,46,6),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.scale=(70,34,1); o.data.materials.append(m)
    gr=mat('grass',(.12,.12,.03),.9)[0]; box(12,27,-3.9,60,36,.2,gr,0); lf,ln,lb=mat('leaf',(.10,.12,.025),.6); tk=mat('trunk',(.05,.03,.02),.9)[0]; ap=mat('ra',(.62,.46,.06),.4)[0]
    for x,y,k in ((7.4,17,1.),(12.6,19,1.1),(9.6,27,1.1),(15.5,27,1.2),(5.4,29,1.1)):
        cyl(x,y,-2,.26*k,4,tk)
        for i in range(420):
            v=Vector((rnd.gauss(0,1),rnd.gauss(0,1),rnd.gauss(0,1))).normalized()*rnd.random()**.35; bpy_x=(x+v.x*2.9*k,y+v.y*2.6*k,1.5+v.z*2.1*k); LEAF.append((bpy_x,rnd.random()*6,rnd.random()*6,.42*rnd.uniform(.6,1.2)))
        for i in range(16):
            v=Vector((rnd.gauss(0,1),-abs(rnd.gauss(0,1)),rnd.gauss(0,1))).normalized(); bpy.ops.mesh.primitive_uv_sphere_add(radius=.2,segments=12,ring_count=8,location=(x+v.x*2.8*k,y+v.y*2.5*k,1.3+v.z*1.9*k)); bpy.context.object.data.materials.append(ap)
    bm=bmesh.new()
    for (x,y,z),a,b2,s0 in LEAF:
        u=Vector((math.cos(a),math.sin(a)*math.cos(b2),math.sin(b2)))*s0; v=u.cross(Vector((.3,.2,.9))).normalized()*s0*.6; q=Vector((x,y,z)); bm.faces.new([bm.verts.new(q+k) for k in (u,v,-u,-v)])
    me=bpy.data.meshes.new('lv'); bm.to_mesh(me); bm.free(); obj('lv',me,lf)
    # 传送带
    for i in range(62): cyl(-14+i*.46,0,-.17,.17,2.1,RL,(math.pi/2,0,0),28,.02)
    for y in (-1.18,1.18): box(0,y,-.14,30,.16,.42,tl,.04)
    for i in range(20): cyl(-13.8+i*1.38,-1.28,-.14,.06,.05,BR,(math.pi/2,0,0),18,.01)
    for x in (-8,-2.6,2.2,7,12):
        for y in (-1.05,1.05): box(x,y,-1.95,.24,.24,3.3,tl,.03)
        box(x,0,-2.6,.16,2.1,.16,tl,.02)
    # 机器：柱子在带子后面，灯箱悬在带子上方，前面不挡苹果
    box(2.2,2.0,-.2,1.0,.8,5.8,tl,.08); box(2.2,.45,2.22,2.5,3.1,1.0,cr,.14); box(2.2,.45,1.66,2.1,2.6,.18,IRON,.04); box(2.2,-1.13,2.22,1.55,.05,.56,tl,.03)
    for i in range(5): box(1.72+i*.24,-1.17,2.22,.10,.04,.32,IRON,.01)
    for sx in (1.1,3.3):
        for sz in (1.88,2.56): cyl(sx,-1.11,sz,.05,.04,BR,(math.pi/2,0,0),16)
    m,n,b=mat('lens',(.9,.7,.4),.2); b.inputs['Emission Color'].default_value=(1,.72,.38,1); b.inputs['Emission Strength'].default_value=3; cyl(2.2,0,1.56,.55,.05,m)
    cyl(2.2,.0,2.78,.62,.16,BR,seg=48,bev=.04); cyl(2.2,0,2.90,.46,.14,IRON,seg=48,bev=.03); bulbmat(LIT)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.44,location=(2.2,0,3.38),segments=48,ring_count=32); o=bpy.context.object; o.scale=(1,1,1.16); o.data.materials.append(RB); bpy.ops.object.shade_smooth()
    for k in range(3): bpy.ops.mesh.primitive_torus_add(major_radius=.60,minor_radius=.024,location=(2.2,0,2.98),major_segments=48) if k==0 else None
    for k in range(3):
        cu=bpy.data.curves.new('w','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.024; sp=cu.splines.new('POLY'); sp.points.add(24); a=k*math.pi/3+.3; cu.materials.append(IRON)
        for i,q in enumerate(sp.points): f=math.pi*i/24; q.co=(2.2+.60*math.cos(f)*math.cos(a),.60*math.cos(f)*math.sin(a),2.98+1.12*math.sin(f)**.75,1)
        S.collection.objects.link(bpy.data.objects.new('w',cu))
    if LIT: l=bpy.data.lights.new('r','POINT'); l.energy=420; l.color=(1,.03,.01); l.shadow_soft_size=.5; o=bpy.data.objects.new('r',l); o.location=(2.2,-.15,3.55); S.collection.objects.link(o); l=bpy.data.lights.new('r2','POINT'); l.energy=95; l.color=(1,.03,.01); l.shadow_soft_size=.3; o=bpy.data.objects.new('r2',l); o.location=(2.2,-1.0,1.4); S.collection.objects.link(o)
    # 装苹果的木箱
    def crate(x,y,z,rot,seed):
        e=bpy.data.objects.new('e',None); S.collection.objects.link(e); e.location=(x,y,z); e.rotation_euler=(0,0,rot); pr=[]
        for k in range(3):
            for sy in (-1,1): pr.append(box(0,sy*1.15,.27+k*.5,3.2,.1,.42,pl,.03))
            for sx in (-1,1): pr.append(box(sx*1.6,0,.27+k*.5,.1,2.3,.42,pl,.03))
        for sx in (-1,1):
            for sy in (-1,1): pr.append(box(sx*1.48,sy*1.04,.76,.16,.16,1.5,pl,.02))
        r=random.Random(seed)
        for i in range(5):
            for j in range(3): pr.append(apple((i-2)*.62+r.uniform(-.05,.05)+(j%2)*.12,(j-1)*.68,1.25+r.uniform(-.05,.14),.42,seed*20+i*3+j))
        for i in range(3): pr.append(apple((i-1)*.75,r.uniform(-.3,.3),1.82+r.uniform(-.04,.05),.42,seed*20+16+i))
        for q in pr: q.parent=e
    crate(-3.2,4.6,-3.5,.10,1); crate(-3.0,4.7,-1.95,-.06,2); crate(.0,5.4,-3.5,-.12,3); crate(-6.8,5,-3.5,.05,5); crate(7.6,3.6,-3.5,.2,4); crate(7.9,3.9,-1.95,.05,6)
    # 光：太阳从右后方的门洞斜照进来，左前方一点天光
    world((.16,.22,.36),.28); sun((-.72,-.52,-.36),0,(1,.6,.28)); area(12,-2.5,6.2,(1.6,0,.8),1.7,2300,(1,.58,.25)); area(9.2,9.5,4.2,(2,1,0),4,1700,(1,.52,.2)); area(-7,-9,7,(1,0,1),7,170,(.50,.66,1))
    cd=bpy.data.cameras.new('c'); cd.lens=58; cd.shift_x=-.165; cd.shift_y=.0; cd.dof.use_dof=True; cd.dof.focus_distance=15.6; cd.dof.aperture_fstop=.55; o=bpy.data.objects.new('c',cd); S.collection.objects.link(o); o.location=(2.2,-15.2,3.7); o.rotation_euler=(math.radians(82.6),0,0); S.camera=o
LEAF=[]
if SC=='shed': shed()
if SC=='roll':           # 传送带上的苹果，单独抠出来；光和 shed 一样
    shed(); R.film_transparent=True
    for o in list(S.objects):
        if o.type!='LIGHT': o.visible_camera=False
    sd=int(A[6] if len(A)>6 else 1); a=apple(2.2,0,.385,.42,60+sd,(rnd.uniform(-.2,.2),.1*sd-.2,sd*1.7)); a.visible_camera=True; R.use_border=R.use_crop_to_border=True; R.border_min_x,R.border_max_x,R.border_min_y,R.border_max_y=.595,.735,.17,.36
    for q in a.children: q.visible_camera=True
if SC in('shed','roll'):
    from bpy_extras.object_utils import world_to_camera_view as wc
    bpy.context.view_layer.update()
    for nm,q in (('lamp',(2.2,0,3.38)),('belt',(2.2,0,0)),('beltL',(1.2,0,0)),('apple',(2.2,0,.385)),('head',(2.2,-1.1,2.55)),('door',(7.8,8,2)),('railbot',(2.2,-1.2,-.35))): v=wc(S,S.camera,Vector(q)); print('PT',nm,round(v.x,4),round(1-v.y,4))
