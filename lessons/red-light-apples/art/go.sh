#!/bin/bash
# 用法：go.sh <景> <宽> <高> <采样> <输出.png> [其他]
cd "$(dirname "$0")" && blender -b --factory-startup -P scene.py -- "$@" 2>&1 | grep -E "^PT|Error|line [0-9]+, in"
