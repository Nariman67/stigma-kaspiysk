'use strict';
/* Уведомление сбоку: плавно выезжает слева и само уходит обратно.
   Полоска внизу показывает, сколько осталось. Навели мышь или поставили фокус: время останавливается.
   Можно закрыть крестиком, смахнуть влево или нажать Esc.
   Двигаются только transform и opacity, поэтому анимация не нагружает телефон. */
window.StigmaToast = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    check: svg('<path class="draw" pathLength="1" d="M5 12.500l4.600 4.500L19 7.500"/>'),
    phone: svg('<path d="M6.500 3.500h3l1.500 4-2 1.500a12 12 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.200 2"/>'),
    sms: svg('<path d="M20.500 11.500a8 8 0 0 1-11.700 7.100L4 20l1.300-4.500a8 8 0 1 1 15.200-4z"/><path d="M8.500 11.500h.01M12.500 11.500h.01M16.500 11.500h.01" stroke-width="2.600"/>'),
    bell: svg('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z"/><path d="M10 20.500a2.200 2.200 0 0 0 4 0"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6"/>')
  };
  /* Область для программ чтения с экрана должна быть на странице заранее */
  const host = document.createElement('div');
  host.className = 'toasts';
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  document.body.append(host);

  const AWAY = 'translate3d(calc(-100% - 40px),0,0)', HERE = 'translate3d(0,0,0)';
  let current = null;

  function hide(t, from = 0) {
    if (!t || t.leaving) return;
    t.leaving = true;
    if (current === t) current = null;
    t.timer?.cancel();
    const frames = calm.matches ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ transform: `translate3d(${from}px,0,0)`, opacity: 1 }, { opacity: 1, offset: .5 }, { transform: AWAY, opacity: 0 }];
    const out = t.animate(frames, { duration: calm.matches ? 160 : 800, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' });
    out.onfinish = () => t.remove();
  }

  /* o: date {day, month} или icon, label (что случилось), title (главное), when (время), note (мелко), action {text, run}, ms, top (на телефоне показать вверху) */
  function show(o) {
    hide(current);
    const t = document.createElement('div');
    t.className = o.top ? 'toast at-top' : 'toast';
    t.innerHTML = `<span class="toast-art">${o.date ? `<span class="toast-leaf"><i>${esc(o.date.month)}</i><b>${esc(o.date.day)}</b></span>` : `<span class="toast-ico">${ICON[o.icon] || ICON.check}</span>`}</span>
      <span class="toast-txt"><small>${esc(o.label)}</small><b>${esc(o.title)}</b>${o.when ? `<span class="toast-when">${esc(o.when)}</span>` : ''}${o.note ? `<span class="toast-note">${esc(o.note)}</span>` : ''}${o.action ? `<button class="toast-go" type="button">${esc(o.action.text)}</button>` : ''}</span>
      <button class="toast-x" type="button" aria-label="Закрыть уведомление">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button>
      <span class="toast-bar" aria-hidden="true"></span>`;
    host.append(t);
    current = t;
    /* Движение и проявление идут отдельно: карточка видна почти сразу, а останавливается мягко */
    t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm.matches ? 160 : 380, easing: 'ease-out' });
    if (!calm.matches) t.animate([{ transform: AWAY }, { transform: HERE }], { duration: 1100, easing: 'cubic-bezier(.32,.72,0,1)' });

    t.timer = t.querySelector('.toast-bar').animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: o.ms || 7000, fill: 'forwards' });
    t.timer.onfinish = () => hide(t);
    const stop = () => { if (!t.leaving) t.timer.pause(); };
    const go = () => { if (!t.leaving && !t.matches(':hover') && !t.contains(document.activeElement)) t.timer.play(); };
    t.addEventListener('pointerenter', stop);
    t.addEventListener('pointerleave', go);
    t.addEventListener('focusin', stop);
    t.addEventListener('focusout', () => setTimeout(go));
    t.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); hide(t); } });
    t.addEventListener('click', e => {
      if (e.target.closest('.toast-x')) return hide(t);
      if (e.target.closest('.toast-go')) { hide(t); o.action.run(); }
    });

    /* Смахнуть влево */
    let x0 = null, dx = 0;
    t.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || e.button) return;
      x0 = e.clientX; dx = 0;
      t.setPointerCapture(e.pointerId);
      stop();
    });
    t.addEventListener('pointermove', e => {
      if (x0 === null || t.leaving) return;
      dx = Math.min(0, e.clientX - x0);
      t.style.transform = `translate3d(${dx}px,0,0)`;
    });
    const drop = () => {
      if (x0 === null) return;
      x0 = null;
      if (dx < -60) return hide(t, dx);
      t.style.transform = '';
      if (dx) t.animate([{ transform: `translate3d(${dx}px,0,0)` }, { transform: HERE }], { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' });
      go();
    };
    t.addEventListener('pointerup', drop);
    t.addEventListener('pointercancel', drop);
    t.close = () => hide(t);
    return t;
  }
  return show;
})();
