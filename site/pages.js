// 按学段、学科筛选；从别处带着 #课的名字 过来，就直接展开那一节
{
  const picks = [...document.querySelectorAll('.pick')], items = [...document.querySelectorAll('[data-a]')], count = document.querySelector('.count'), unit = document.querySelector('.res') ? '个' : '节课';
  const run = () => {
    const v = picks.map((p) => p.querySelector('[aria-pressed=true]').dataset.v); let n = 0;
    for (const e of items) { const ok = (!v[0] || e.dataset.a === v[0]) && (!v[1] || e.dataset.b === v[1]); e.hidden = !ok; if (ok) n++; }
    if (count) count.textContent = n ? `共 ${n} ${unit}` : '还没有这样的课。可以在 GitHub 上许愿一节。';
  };
  for (const p of picks) p.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; for (const x of p.children) x.setAttribute('aria-pressed', x === b); run(); });
  const open = () => { const e = document.getElementById(location.hash.slice(1)); if (!e) return; if (e.hidden) { for (const p of picks) p.children[0].click(); } if (e.tagName === 'DETAILS') e.open = true; e.scrollIntoView(); };
  const lucky = document.getElementById('lucky'); if (lucky) { lucky.hidden = false; lucky.addEventListener('click', () => { const on = items.filter((e) => !e.hidden), e = on[Math.floor(Math.random() * on.length)]; e.scrollIntoView({ block: 'center' }); e.querySelector('a').focus({ preventScroll: true }); }); }
  run(); window.addEventListener('hashchange', open); open();
}
