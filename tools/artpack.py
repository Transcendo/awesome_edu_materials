# 把 Blender 画好的大图压小，写成课件能直接用的 art.js。需要 ffmpeg。
# 用法：python3 tools/artpack.py 课件id 图片目录 名[=质量][@提亮][,名…] [透明小图名,…]
#   大图压成 1600 宽的 JPEG，质量数字越小越清楚（默认 4），@1.3 把暗部提亮一点；透明小图裁掉四周空白，存成调色板 PNG，并记下它在原图里的位置。
import base64, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
ID, SRC, BIG, SMALL = (sys.argv + [''])[1:5]; W, H = 1600, 900; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); T = tempfile.mkdtemp()
def ff(*a): return subprocess.run(['ffmpeg', '-hide_banner', '-y', *a], check=True, capture_output=True, text=True).stderr
def uri(f, kind): return f'data:image/{kind};base64,' + base64.b64encode(open(f, 'rb').read()).decode()
def big(x):
    x, _, g = x.partition('@'); n, _, q = x.partition('='); f = f'{T}/{n}.jpg'; ff('-i', f'{SRC}/{n}.png', '-vf', f'scale={W}:{H}:flags=lanczos' + (f',eq=gamma={g}' if g else ''), '-pix_fmt', 'yuvj420p', '-q:v', q or '4', f); return n, uri(f, 'jpeg'), None
def small(n):
    p = f'{SRC}/{n}.png'; g = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-vf', f'scale={W}:{H},format=yuva444p,alphaextract', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], check=True, capture_output=True).stdout
    rows = [j for j in range(H) if max(g[j * W:j * W + W]) > 24]; cols = [i for i in range(W) if max(g[i::W]) > 24]; x, y = cols[0] // 2 * 2, rows[0] // 2 * 2; w, h = (cols[-1] - x + 2) // 2 * 2, (rows[-1] - y + 2) // 2 * 2
    f = f'{T}/{n}.png'; ff('-i', p, '-vf', f'scale={W}:{H}:flags=lanczos,crop={w}:{h}:{x}:{y},split[a][b];[a]palettegen=max_colors=96:reserve_transparent=1[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:alpha_threshold=70', f); return n, uri(f, 'png'), [x / W, y / H, w / W, h / H]
with ThreadPoolExecutor(6) as ex: out = list(ex.map(big, [x for x in BIG.split(',') if x])) + list(ex.map(small, [x for x in SMALL.split(',') if x]))
art = {n: u for n, u, _ in out}; at = {n: [round(v, 5) for v in b] for n, _, b in out if b}
with open(f'{ROOT}/lessons/{ID}/art.js', 'w', encoding='utf8') as f:
    f.write('/* 画面：tools/artpack.py 写入，别手改。原图由 art/scene.py 用 Blender 画。 */\nconst ART = ' + json.dumps(art).replace(', "', ',\n"') + ';\n' + (f'const ART_AT = {json.dumps(at)};\n' if at else ''))
print({n: len(u) // 1024 for n, u, _ in out}, at, sum(len(u) for _, u, _ in out) // 1024, 'KB')
