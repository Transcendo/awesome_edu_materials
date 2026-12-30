# 把 scene.py 画好的图裁成“整幅 + 几块补丁”，存进 art/，再写进 lesson.js 末尾。用法：python3 pack.py 图片目录
# 整幅两张：gone（夜里没人）和 dusk（昨天傍晚）。其余画面只存和 gone 不一样的那一块。需要 ffmpeg。
import subprocess, sys, base64, os, json, re
SRC, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); W, H = 1600, 900
BOX = dict(dusk=(0, 0, 1600, 900), gone=(0, 0, 1600, 900), out=(1090, 180, 510, 720), open=(1090, 110, 510, 790), back=(640, 200, 960, 700), broken=(700, 220, 280, 580))
Q = dict(dusk=7, gone=5, out=5, open=6, back=7, broken=6)
art = {}
for k, (x, y, w, h) in BOX.items():
    f = f'{HERE}/{k}.jpg'; subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{SRC}/{k}.png', '-vf', f'crop={w}:{h}:{x}:{y}', '-q:v', str(Q[k]), f], check=True); art[k] = dict(x=x, y=y, w=w, h=h, src='data:image/jpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode())
f = f'{HERE}/key.png'; subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{SRC}/key.png', '-vf', 'scale=96:-1', f], check=True); art['key'] = dict(x=0, y=0, w=96, h=240, src='data:image/png;base64,' + base64.b64encode(open(f, 'rb').read()).decode())
p = f'{HERE}/../lesson.js'; s = open(p, encoding='utf8').read(); mark = '/* ==== 画面：art/pack.py 自动写入，别手改 ==== */'; s = s.split(mark)[0].rstrip()
open(p, 'w', encoding='utf8').write(s + '\n\n' + mark + '\nconst ART = ' + json.dumps(art).replace('}, ', '},\n') + ';\nboot();\n')
print({k: len(v['src']) // 1024 for k, v in art.items()}, sum(len(v['src']) for v in art.values()) // 1024, 'KB')
