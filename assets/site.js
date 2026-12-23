'use strict';
/* Общее для всех страниц: отсчёт до Нового года, меню, поиск, слайды, фильтры, карта баллов.
   Сезон (новогодний или обычный) ставится ещё в <head>, до показа страницы. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = window.Stigma;

  /* Сколько дней до Нового года */
  const count = document.querySelector('[data-ny]');
  if (count && root.dataset.season === 'newyear') {
    const now = new Date(), m = now.getMonth();
    const ny = new Date(now.getFullYear() + (m === 0 ? 0 : 1), 0, 1);
    const days = Math.ceil((ny - now) / 864e5);
    count.textContent = m === 0 ? '✦ С Новым годом!' : days <= 1 ? '✦ Сегодня Новый год!' : `✦ До Нового года ${days} ${S.plural(days, 'день', 'дня', 'дней')}`;
  }

  /* Врачи: нажали на фото, открылось крупно. Закрыть: крестик, Esc или клик мимо окна */
  document.querySelectorAll('[data-doctor]').forEach(b => b.addEventListener('click', () => document.getElementById(b.dataset.doctor).showModal()));
  document.querySelectorAll('.doc-win').forEach(w => w.addEventListener('click', e => { if (e.target === w) w.close(); }));

  /* Меню на телефоне и поиск */
  const header = document.querySelector('.header');
  document.querySelector('.burger')?.addEventListener('click', e => {
    const open = header.classList.toggle('menu-open');
    e.currentTarget.setAttribute('aria-expanded', open);
  });
  /* Нажали раздел на этой же странице («Врачи» на главной): меню закрываем, чтобы оно не загораживало раздел */
  document.querySelector('.nav-left')?.addEventListener('click', e => {
    if (!e.target.closest('a')) return;
    header.classList.remove('menu-open');
    document.querySelector('.burger')?.setAttribute('aria-expanded', false);
  });
  const searchBar = document.querySelector('.search-bar');
  /* Две кнопки поиска: справа на компьютере, слева рядом с меню на телефоне */
  document.querySelectorAll('[data-search]').forEach(b => b.addEventListener('click', () => {
    searchBar.classList.toggle('open');
    if (searchBar.classList.contains('open')) searchBar.querySelector('input').focus();
  }));

  /* Слайды акций на главной: сами листаются каждые 6 секунд, есть стрелки, точки и свайп */
  const slides = [...document.querySelectorAll('.slide')];
  const dotsBox = document.querySelector('.dots');
  if (slides.length && dotsBox) {
    let current = 0, timer = null;
    slides.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Предложение ${i + 1} из ${slides.length}`);
      b.addEventListener('click', () => { show(i); restart(); });
      dotsBox.append(b);
    });
    const show = i => {
      current = (i + slides.length) % slides.length;
      slides.forEach((s, k) => { s.classList.toggle('is-active', k === current); s.setAttribute('aria-hidden', k !== current); s.inert = k !== current; });
      [...dotsBox.children].forEach((b, k) => b.setAttribute('aria-current', k === current));
      slides[current].querySelectorAll('img[data-src]').forEach(img => { img.src = img.dataset.src; img.removeAttribute('data-src'); });
    };
    let visible = true;
    const restart = () => { clearInterval(timer); if (!reduce && visible && !document.hidden) timer = setInterval(() => show(current + 1), 6000); };
    /* Не листаем, когда слайдер за экраном или вкладка скрыта: меньше работы для телефона */
    const heroEl = document.querySelector('.hero');
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; heroEl.classList.toggle('off', !visible); restart(); }).observe(heroEl);
    document.addEventListener('visibilitychange', restart);
    document.querySelector('.arrow.prev')?.addEventListener('click', () => { show(current - 1); restart(); });
    document.querySelector('.arrow.next')?.addEventListener('click', () => { show(current + 1); restart(); });
    const hero = document.querySelector('.hero');
    hero.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') clearInterval(timer); });
    hero.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') restart(); });
    let sx = null;
    hero.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', e => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 50) { show(current + (dx < 0 ? 1 : -1)); restart(); }
    });
    /* #vision и #offers: старые ссылки на слайды */
    show({ '#vision': 1, '#offers': 2 }[location.hash] ?? 0); restart();
  }

  /* Цены «от» в плитках категорий: берутся из каталога, ничего не вбито руками */
  document.querySelectorAll('[data-min]').forEach(el => {
    const v = Math.min(...S.DATA.filter(p => S.kind(p) === el.dataset.min || (el.dataset.min === 'frames' && p.group === 'frames')).flatMap(p => p.variants.map(x => x.price)));
    el.textContent = Number.isFinite(v) ? `от ${S.money(v)}` : '';
  });

  /* Подборки товаров: <div data-picks="id,id,..."> или data-list="kids" (вид товара) */
  document.querySelectorAll('[data-picks],[data-list]').forEach(box => {
    const list = box.dataset.picks
      ? box.dataset.picks.split(',').map(id => S.BY_ID.get(id.trim())).filter(Boolean)
      : S.DATA.filter(p => S.kind(p) === box.dataset.list);
    for (const p of list) { const c = S.card(p, box.dataset.btn || 'Выбрать'); c.classList.add('reveal'); box.append(c); }
  });

  /* Фильтры-таблетки: <div class="tabs" data-filter> + элементы с data-cat */
  document.querySelectorAll('[data-filter]').forEach(bar => {
    const scope = bar.closest('[data-filter-scope]') || document;
    const set = f => {
      bar.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f));
      scope.querySelectorAll('[data-cat]').forEach(el => { el.hidden = f !== 'all' && !el.dataset.cat.split(' ').includes(f); });
    };
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-f]');
      if (!b) return;
      set(b.dataset.f);
      history.replaceState(null, '', b.dataset.f === 'all' ? location.pathname + location.search : '#' + b.dataset.f);
    });
    const h = location.hash.slice(1);
    if (h && bar.querySelector(`[data-f="${CSS.escape(h)}"]`)) set(h);
  });

  S.reveal(document);

  /* Лента услуг на телефоне открывается с середины: по бокам видны обе соседние карточки */
  const strip = document.querySelector('#services .services');
  const center = () => { if (strip) strip.scrollLeft = (strip.scrollWidth - strip.clientWidth) / 2; };
  center();
  matchMedia('(max-width:720px)').addEventListener('change', center);

  /* Пришли по ссылке на раздел (index.html#doctors): встаём на него сразу, без долгой прокрутки через всю страницу */
  const aim = location.hash.length > 1 && document.querySelector(`main section[id="${CSS.escape(location.hash.slice(1))}"]`);
  if (aim) {
    let free = true;
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(x => addEventListener(x, () => { free = false; }, { once: true, passive: true }));
    const jump = () => free && aim.scrollIntoView({ behavior: 'instant', block: 'start' });
    jump();
    addEventListener('load', () => { jump(); document.fonts?.ready.then(jump); }, { once: true });
  }

  /* Кнопка «Связаться»: телефон и почта */
  document.querySelectorAll('[data-fab]').forEach(fab => {
    const btn = fab.querySelector('.fab-btn');
    const set = open => {
      fab.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open);
      btn.setAttribute('aria-label', open ? 'Закрыть меню связи' : 'Связаться с салоном');
    };
    btn.addEventListener('click', () => set(!fab.classList.contains('open')));
    document.addEventListener('click', e => { if (!fab.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  });

  /* Цели для Метрики: позвонили, нажали «Записаться». Нет счётчика на странице, ничего не происходит */
  document.addEventListener('click', e => {
    const href = e.target.closest('a[href]')?.getAttribute('href') || '';
    if (href.startsWith('tel:')) window.StigmaGoal?.('call');
    else if (href.includes('#booking-')) window.StigmaGoal?.('booking');
  }, true);

  /* Карта баллов наклоняется за мышкой */
  if (!reduce) document.querySelectorAll('.loyal-card').forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 16}deg)`;
      card.style.setProperty('--shine', `${x * 120}%`);
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; card.style.setProperty('--shine', '-60%'); });
  });

  /* Счётчики: число набегает, когда появляется на экране */
  const run = el => {
    const target = +el.dataset.count;
    if (reduce) { el.textContent = target.toLocaleString('ru-RU'); return; }
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))).toLocaleString('ru-RU'); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const co = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { co.unobserve(e.target); run(e.target); } })) : null;
  window.StigmaCount = el => (co ? co.observe(el) : run(el));
  document.querySelectorAll('[data-count]').forEach(window.StigmaCount);
})();
