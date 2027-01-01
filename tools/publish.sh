#!/bin/sh
# 把网站要用的文件推到 gh-pages 分支：首页、每节课、封面、图片。只推已经提交到 main 的内容。
# 平时不用手动跑：推到 main 以后，流水线（.github/workflows/check.yml）检查通过会自动跑它。
set -e
cd "$(git rev-parse --show-toplevel)"
export GIT_INDEX_FILE="$(git rev-parse --git-dir)/index.pages"
rm -f "$GIT_INDEX_FILE"
git read-tree --empty
git ls-tree -r HEAD | grep -E '	((index|map|teachers|kids|parents|more)\.html|en/(.*/)?index\.html|docs/images/.*|licenses/.*|lessons/[^/]+/(index\.html|cover\.jpg|sheet\.pdf|card\.pdf))$' | git update-index --index-info
printf '' | git hash-object -w --stdin | { read h; git update-index --add --cacheinfo "100644,$h,.nojekyll"; }
git rev-parse HEAD | git hash-object -w --stdin | { read h; git update-index --add --cacheinfo "100644,$h,version.txt"; }   # 网站现在是哪一版
# 全部课件和纸质材料打成一个包，解压到 U 盘就能用
sh tools/pack.sh >/dev/null
git hash-object -w .shots/huangran-ketang.zip | { read h; git update-index --add --cacheinfo "100644,$h,huangran-ketang.zip"; }
tree=$(git write-tree)
commit=$(git commit-tree "$tree" -m "网站：$(git log -1 --format=%h) $(git log -1 --format=%s)")
git push -f origin "$commit:refs/heads/gh-pages"
rm -f "$GIT_INDEX_FILE"
