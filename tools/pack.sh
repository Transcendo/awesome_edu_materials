#!/bin/sh
# 打包下载：sh tools/pack.sh   写出 .shots/huangran-ketang.zip，里面按学段分文件夹，文件用中文课名
set -e
cd "$(git rev-parse --show-toplevel)"
node tools/pack.mjs
# 用 Python 打包：它会标明文件名是 UTF-8，Windows 自带的解压才不会乱码。时间写死，同样的内容打出同样的包
python3 - <<'P'
import os, zipfile
src, n = '.shots/pack', 0
with zipfile.ZipFile('.shots/huangran-ketang.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for d, dirs, files in os.walk(src):
        dirs.sort()
        for f in sorted(files):
            p = os.path.join(d, f); i = zipfile.ZipInfo(os.path.relpath(p, src), (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
            z.writestr(i, open(p, 'rb').read()); n += 1
print(n, '个文件', round(os.path.getsize('.shots/huangran-ketang.zip') / 1048576, 1), 'MB')
P
