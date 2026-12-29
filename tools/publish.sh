#!/bin/sh
# 把网站要用的文件推到 gh-pages 分支：首页、每节课、封面、图片。只推已经提交到 main 的内容。
set -e
cd "$(git rev-parse --show-toplevel)"
export GIT_INDEX_FILE="$(git rev-parse --git-dir)/index.pages"
rm -f "$GIT_INDEX_FILE"
git read-tree --empty
git ls-tree -r HEAD | grep -E '	(index\.html|docs/images/.*|licenses/.*|lessons/[^/]+/(index\.html|cover\.jpg|sheet\.pdf))$' | git update-index --index-info
printf '' | git hash-object -w --stdin | { read h; git update-index --add --cacheinfo "100644,$h,.nojekyll"; }
tree=$(git write-tree)
commit=$(git commit-tree "$tree" -m "网站：$(git log -1 --format=%h) $(git log -1 --format=%s)")
git push -f origin "$commit:refs/heads/gh-pages"
rm -f "$GIT_INDEX_FILE"
