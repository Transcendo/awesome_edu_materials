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
  // Claude 的页面里不能直接下载文件，那里就只留“打开”
  if (window.claude) for (const a of document.querySelectorAll('a[download]')) { a.removeAttribute('download'); a.textContent = '打开'; }
}
