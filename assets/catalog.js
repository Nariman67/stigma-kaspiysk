'use strict';
/* Каталог: разделы, поиск и сортировка. Товары берутся из каталога сайта. */
(() => {
  const S = window.Stigma;
  const box = document.getElementById('cat-groups');
  if (!S || !box) return;
  const tabsBox = document.getElementById('cat-tabs');
  const q = document.getElementById('cat-q');
  const sortSel = document.getElementById('cat-sort');
  const empty = document.getElementById('cat-empty');
  const ny = document.documentElement.dataset.season === 'newyear';

  const GIFTS = ['805289467052', '8053672882278', '8056597142526', '8056597932035', 'addon-a270e7fa', 'addon-a2883f9a', 'addon-a2cb95e2', '8056262006276'];
  const of = k => () => S.DATA.filter(p => S.kind(p) === k);
  const GROUPS = [
    { key: 'gifts', name: 'Подарки к Новому году', lead: 'Красивые вещи, которые точно пригодятся', items: () => GIFTS.map(id => S.BY_ID.get(id)).filter(Boolean) },
    { key: 'frames', name: 'Медицинские оправы', lead: '−5% при покупке на сайте', items: of('frames') },
    { key: 'kids', name: 'Детские оправы', lead: 'Гибкие оправы Nano из Испании', items: of('kids') },
    { key: 'sun', name: 'Солнцезащитные очки', lead: 'Ray-Ban и Vogue', items: of('sun') },
    { key: 'contacts', name: 'Контактные линзы', lead: 'Одинаковые или свои для каждого глаза', items: of('contacts') },
    { key: 'lenses', name: 'Очковые линзы', lead: 'Установим в выбранную оправу', items: of('lenses') },
    { key: 'accessories', name: 'Аксессуары', lead: 'Футляры, цепочки и уход за очками', items: of('accessories') },
    { key: 'fav', name: 'Избранное', lead: 'То, что вы отметили сердечком', items: () => S.favs().map(id => S.BY_ID.get(id)).filter(Boolean) }
  ].filter(g => ny || g.key !== 'gifts');
  const TABS = [['all', 'Все'], ['fav', 'Избранное'], ['gifts', 'Подарки'], ['frames', 'Оправы'], ['kids', 'Детские'], ['sun', 'Солнцезащитные'], ['contacts', 'Контактные линзы'], ['lenses', 'Очковые линзы'], ['accessories', 'Аксессуары']]
    .filter(([k]) => ny || k !== 'gifts');
  const keysFor = t => (t === 'all' ? GROUPS.map(g => g.key).filter(k => k !== 'fav') : t === 'frames' ? ['frames', 'kids'] : [t]);
  const total = t => (t === 'all' ? S.DATA.filter(p => p.group !== 'services').length : keysFor(t).reduce((n, k) => n + (GROUPS.find(g => g.key === k)?.items().length || 0), 0));

  let tab = 'all';
  const opened = new Set(); /* разделы, где уже нажали «Показать все» */
  tabsBox.innerHTML = TABS.map(([k, n]) => `<button class="tab" type="button" data-tab="${k}" aria-pressed="${k === tab}">${k === 'gifts' ? '✦ ' : k === 'fav' ? '♥ ' : ''}${n}<small>${total(k)}</small></button>`).join('');

  /* Вкладка «Избранное» появляется, когда есть хотя бы одно сердечко */
  function paintFavTab() {
    const b = tabsBox.querySelector('[data-tab="fav"]'), n = total('fav');
    b.hidden = !n;
    b.querySelector('small').textContent = n;
  }
  paintFavTab();

  function render() {
    const term = q.value.trim().toLowerCase();
    const sort = sortSel.value;
    const keys = keysFor(tab);
    box.innerHTML = '';
    let shown = 0;
    for (const g of GROUPS) {
      if (!keys.includes(g.key) || (term && g.key === 'gifts' && tab === 'all')) continue;
      let items = g.items();
      if (term) items = items.filter(p => `${p.title} ${p.description} ${p.variants.map(v => v.label).join(' ')}`.toLowerCase().includes(term));
      if (sort) items = [...items].sort((a, b) => (a.variants[0].price - b.variants[0].price) * (sort === 'asc' ? 1 : -1));
      if (!items.length) continue;
      shown += items.length;
      const sec = document.createElement('section');
      sec.className = 'group';
      sec.id = 'g-' + g.key;
      sec.innerHTML = `<div class="head"><p class="eyebrow">${items.length} ${S.plural(items.length, 'товар', 'товара', 'товаров')}</p><h2></h2><p></p></div><div class="grid center"></div>`;
      sec.querySelector('h2').textContent = g.name;
      sec.querySelector('.head p:last-child').textContent = g.lead;
      const grid = sec.querySelector('.grid');
      for (const p of items) { const c = S.card(p); c.classList.add('reveal'); grid.append(c); }
      /* Телефон, вкладка «Все»: в длинных разделах сначала 4 товара. Прячет их pages.css, на компьютере видно всё */
      if (tab === 'all' && !term && items.length > 5 && !opened.has(g.key)) {
        sec.classList.add('is-short');
        sec.insertAdjacentHTML('beforeend', `<div class="more-row group-more"><button class="btn btn-line" type="button" data-all="${g.key}">Показать все ${items.length}</button></div>`);
      }
      box.append(sec);
    }
    empty.hidden = shown > 0;
    S.reveal(box);
  }

  function setTab(t, scroll) {
    if (!TABS.some(([k]) => k === t) || (t === 'fav' && !total('fav'))) t = 'all';
    tab = t;
    tabsBox.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t));
    render();
    if (scroll) {
      const top = tabsBox.getBoundingClientRect().top + scrollY - 170;
      if (scrollY > top + 40) scrollTo({ top, behavior: 'smooth' });
    }
  }

  box.addEventListener('click', e => {
    const b = e.target.closest('[data-all]');
    if (!b) return;
    const sec = b.closest('.group');
    opened.add(b.dataset.all);
    sec.classList.remove('is-short');
    b.parentElement.remove();
    S.reveal(sec);
    sec.querySelectorAll('.card')[4]?.querySelector('a,button')?.focus({ preventScroll: true });
  });

  tabsBox.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    history.replaceState(null, '', b.dataset.tab === 'all' ? location.pathname + location.search : '#' + b.dataset.tab);
    setTab(b.dataset.tab, true);
  });
  let t;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 160); });
  sortSel.addEventListener('change', render);
  addEventListener('hashchange', () => {
    const h = location.hash.slice(1);
    if (h && !h.startsWith('product-')) setTab(h, true);
  });

  document.addEventListener('stigma:fav', () => {
    paintFavTab();
    if (tab !== 'fav') return;
    if (total('fav')) render();
    else { history.replaceState(null, '', location.pathname + location.search); setTab('all', true); }
  });

  const params = new URLSearchParams(location.search);
  if (params.get('q')) q.value = params.get('q');
  const h = location.hash.slice(1);
  setTab(h && !h.startsWith('product-') ? h : 'all');
})();
