# 把 scene.py 画好的图压小，存进 art/，再写进 lesson.js 末尾。用法：python3 pack.py 图片目录。需要 ffmpeg。
import subprocess, sys, base64, os, json, math
SRC, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); W, H, PXM, CX = 1760, 990, 205, 1110
SEAT = dict(w1=(-1.62, .0, 0), w2=(-1.62, -1.12, 0), n=(-.12, 1.52, -90), s=(-.12, -1.52, 90), e=(1.50, -.72, 180)); art = {}
LIFT = "curves=all='0/0 .12/.165 .3/.40 .55/.67 1/1',"      # 俯视图统一提亮，手机上也看得清
def ff(i, o, *a): subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{SRC}/{i}.png', *a, f'{HERE}/{o}'], check=True)
def put(k, f, **o): art[k] = dict(o, src=f'data:image/{"png" if f.endswith("png") else "jpeg"};base64,' + base64.b64encode(open(f'{HERE}/{f}', 'rb').read()).decode())
def patch(k, x, y, r, q):
    px, py = CX + x * PXM, H / 2 - y * PXM; x0, y0 = max(0, math.ceil(px - r) + 1), max(0, math.ceil(py - r) + 1); x1, y1 = min(W, math.floor(px + r) - 1), min(H, math.floor(py + r) - 1); w, h = (x1 - x0) // 2 * 2, (y1 - y0) // 2 * 2
    ff(k, f'{k}.jpg', '-vf', LIFT + f'crop={w}:{h}:{x0}:{y0}', '-q:v', str(q + 2)); put(k, f'{k}.jpg', x=x0, y=y0, w=w, h=h)
ff('bg', 'bg.jpg', '-vf', LIFT[:-1], '-q:v', '7'); put('bg', 'bg.jpg', x=0, y=-100, w=W, h=1190); ff('door', 'door.jpg', '-q:v', '9'); put('door', 'door.jpg', x=0, y=0, w=1600, h=900)
for s, (x, y, a) in SEAT.items():
    for k in ('xw', 'xb', 'fz', 'lb', 'zl'): patch(f'{k}_{s}', x + .02 * math.cos(math.radians(a)), y + .02 * math.sin(math.radians(a)), 118, 6)
patch('ji', SEAT['w1'][0] + .02, 0, 118, 6)
for f in 'wens': patch(f'fan_{f}', 1.35, .20, 215, 6); art[f'fan_{f}']['big'] = 1
for k, w, n in (('zhuang', 420, 96), ('bo', 420, 96), ('jue', 120, 64), ('slip', 220, 64)):
    ff(k, f'{k}.png', '-vf', (LIFT if k in ('zhuang', 'bo') else '') + f'scale={w}:-1,split[a][b];[a]palettegen=max_colors={n}:reserve_transparent=1[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:alpha_threshold=90'); put(k, f'{k}.png')
p = f'{HERE}/../lesson.js'; s = open(p, encoding='utf8').read(); mark = '/* ==== 画面：art/pack.py 自动写入，别手改 ==== */'; s = s.split(mark)[0].rstrip()
open(p, 'w', encoding='utf8').write(s + '\n\n' + mark + '\nconst ART = ' + json.dumps(art).replace('}, ', '},\n') + ';\nboot();\n')
print({k: len(v['src']) // 1024 for k, v in art.items()}, sum(len(v['src']) for v in art.values()) // 1024, 'KB')
