// 今晚的月亮：和月相课用同一个模型算
{
  const D = Math.PI / 180, E = Moon.elong(Date.now()), cv = document.querySelector('#moon canvas'), g = cv.getContext('2d'), im = new Image();
  document.querySelector('#moon figcaption').textContent = '今晚，' + Moon.name(E);
  im.onload = () => {
    const n = cv.width, r = n / 2 - 2; g.drawImage(im, 0, 0, n, n); let d; try { d = g.getImageData(0, 0, n, n); } catch (e) { return; }
    const sx = Math.sin(E * D), sz = -Math.cos(E * D), p = d.data;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = (x + 0.5 - n / 2) / r, Y = (y + 0.5 - n / 2) / r, q = X * X + Y * Y, i = (y * n + x) * 4, z = Math.sqrt(Math.max(0, 1 - q)), l = X * sx + z * sz;
      const lit = Math.min(1, Math.max(0, l * 5 + 0.15)), k = 0.1 + 0.95 * lit, edge = Math.min(1, Math.max(0, (1 - Math.sqrt(q)) * r));
      p[i] *= k; p[i + 1] *= k * (0.97 + 0.03 * lit); p[i + 2] *= k * (lit > 0 ? 0.92 : 1.05); p[i + 3] = 255 * edge * (0.16 + 0.84 * lit);
    }
    g.putImageData(d, 0, 0);
  };
  im.src = MOON;
  // 放在 Claude 上时：不能下载文件，课就在这一页里铺满打开，地址是 #课的名字，可以直接发给别人
  if (window.claude) {
    for (const a of document.querySelectorAll('a[download]')) { a.removeAttribute('download'); a.textContent = '打开'; }
    document.getElementById('usb').innerHTML = '教室没有网？去 <a href="https://github.com/Transcendo/awesome_edu_materials">GitHub</a> 把课的文件存进 U 盘，双击就开。';
    for (const a of document.querySelectorAll('a.pdf')) { a.href = 'https://transcendo.github.io/awesome_edu_materials/' + a.getAttribute('href'); a.target = '_blank'; a.rel = 'noopener'; }
    const ids = new Map([...document.querySelectorAll('a[href^="lessons/"]')].map((a) => [a.getAttribute('href').split('/')[1], a])); let box = null;
    const show = () => { const id = location.hash.slice(1), a = ids.get(id); if (box) { box.remove(); box = null; document.documentElement.style.overflow = ''; } if (!a) return;
      box = document.createElement('iframe'); box.src = `lessons/${id}/index.html#room`; box.title = a.textContent.trim(); box.allow = 'fullscreen; autoplay'; box.setAttribute('allowfullscreen', ''); box.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;border:0;z-index:99;background:#05070f'; box.onload = () => { try { box.contentWindow.focus(); } catch (e) { /* 点一下就好 */ } }; document.documentElement.style.overflow = 'hidden'; document.body.append(box); };
    document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="lessons/"]'); if (!a) return; e.preventDefault(); location.hash = a.getAttribute('href').split('/')[1]; });
    window.addEventListener('message', (e) => { if (box && e.source === box.contentWindow && e.data === 'aem:home') { location.hash = ''; } }); window.addEventListener('hashchange', show); show();
  }
}
