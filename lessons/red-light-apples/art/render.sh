#!/bin/bash
# 把全部底片重渲一遍，再压成 webp。用法：render.sh <临时文件夹>
D=$1; E="$(dirname "$0")/go.sh"; mkdir -p $D
# 显卡忙的时候会渲染失败，没出图就再来，最多三次；已经有的图不重渲
G() { for t in 1 2 3; do [ -s "$5" ] && return; $E "$@"; done; }; G=G
$G shed 1920 1080 72 $D/shed.png; $G shed 1920 1080 72 $D/shedL.png lit
for i in 1 2 3; do $G roll 1920 1080 48 $D/r$i.png dark $i; $G roll 1920 1080 48 $D/l$i.png lit $i; done
$G top 1280 960 48 $D/top.png; $G big 2240 560 64 $D/big.png; $G paper 512 256 48 $D/paper.png; $G beam 130 1690 48 $D/beam.png; $G board 570 750 40 $D/board.png; $G cloth 1000 750 40 $D/cloth.png; $G knife 280 963 48 $D/knife.png; $G floor 1920 1080 48 $D/floor.png
A="$(dirname "$0")"; ffmpeg -v error -y -i $D/r1.png -i $D/l1.png -i $D/r2.png -i $D/l2.png -i $D/r3.png -i $D/l3.png -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[4][5]hstack[c];[a][b][c]vstack=3,format=rgba" -frames:v 1 $D/roll.png
# 影子最外面那层极淡的边去掉，不然拼在一起看得出方格
for k in top big paper beam board cloth knife; do ffmpeg -v error -y -i $D/$k.png -vf "format=rgba,lutrgb=a='clip((val-14)*255/241,0,255)'" $D/$k.c.png; done
w() { [ -s $D/$1.c.png ] && cp $D/$1.c.png $D/$1.o.png || cp $D/$1.png $D/$1.o.png; cwebp -quiet -m 6 -q $2 -alpha_q 80 $D/$1.o.png -o "$A/$1.webp"; }
w shed 82; w shedL 76; w roll 86; w top 76; w big 84; w paper 78; w beam 80; w board 78; w cloth 76; w knife 84; w floor 78
