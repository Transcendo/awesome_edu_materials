# 把 scene.py 渲染出来的 EXR 压成课件用的底片。用法：blender -b --factory-startup -P pack.py -- <渲染目录> <前缀 near|wide|city> <输出目录>
# 固有色存成开方后的 RGB，透明度是“这里有东西”（水面上则是“这里映着东西”）；光照存成灰度，数值 = sqrt(E / 1.25)
import bpy,sys,os,numpy as np
A=sys.argv[sys.argv.index('--')+1:]; d,pre,out=A[:3]; S=bpy.context.scene
def L(n):
    i=bpy.data.images.load(f'{d}/{n}.exr'); i.colorspace_settings.name='Non-Color'; w,h=i.size; a=np.empty(w*h*4,'f'); i.pixels.foreach_get(a); return a.reshape(h,w,4)
def save(n,rgb,a=None,q=70):
    h,w=rgb.shape[:2]; r=np.ones((h,w,4),'f'); r[...,:3]=np.clip(rgb,0,1); 
    if a is not None: r[...,3]=np.clip(a,0,1)
    I=bpy.data.images.new(n,w,h,alpha=a is not None); I.colorspace_settings.name='Non-Color'; I.alpha_mode='CHANNEL_PACKED'; I.pixels.foreach_set(r.ravel()); I.filepath_raw=f'{out}/{pre}_{n}.webp'; I.file_format='WEBP'; I.save(quality=q); print(n,os.path.getsize(I.filepath_raw))
ob=L('obj')[...,0]; un=np.maximum(ob,.04)[...,None]; alb=L('alb')[...,:3]/un; E=lambda n:L(n)[...,:3]/un/.72; hole=(ob<.02)
if pre=='city':
    C=lambda *c:np.array(c,'f'); im=alb*(E('amb')*C(.050,.085,.110)*1.5+E('sun1')*C(.11,.17,.21)*.9+E('lamp')*C(1.5,.86,.42)*.85); im[hole]=0; save('all',(im/(1+im*.35))**(1/2.2),ob,72)
else:
    alb[hole]=alb[~hole].mean(0); save('alb',np.sqrt(alb),ob,int(A[3]) if len(A)>3 else 66)
    for n in ['amb','lamp']+[f'sun{i}' for i in range(6)]: e=E(n).mean(2); e[hole]=0; e=np.sqrt(np.clip(e/1.25,0,1)); save(n,np.repeat(e[...,None],3,2),None,int(A[4]) if len(A)>4 else 52)
    for n in ('wat','fog'): m=L(n); save(n,np.repeat(m[...,:1],3,2),None,45)
