'use strict';
/* Страница «Не найдено»: очки опускаются на размытое число и идут за мышкой или пальцем.
   Линза едет в одну сторону, число внутри неё в обратную, поэтому сквозь стекло всегда видно чёткую часть. */
(() => {
  const stage = document.querySelector('[data-lost]');
  if (!stage || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let x = 0, y = -1.3, tx = 0, ty = 0, frame = 0;
  const paint = () => {
    x += (tx - x) * .09;
    y += (ty - y) * .09;
    stage.style.setProperty('--x', `${(x * 100).toFixed(2)}%`);
    stage.style.setProperty('--y', `${(y * 100).toFixed(2)}%`);
    frame = Math.abs(tx - x) + Math.abs(ty - y) > .0005 ? requestAnimationFrame(paint) : 0;
  };
  const go = () => { if (!frame) frame = requestAnimationFrame(paint); };
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    tx = clamp((e.clientX - r.left) / r.width - .5, .5) * .36;
    ty = clamp((e.clientY - r.top) / r.height - .5, .8) * .3;
    go();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { tx = ty = 0; go(); });
  stage.style.setProperty('--y', '-130%');
  setTimeout(go, 350);
})();
