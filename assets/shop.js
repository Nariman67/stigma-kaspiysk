'use strict';
/* Магазин «Стигмы»: товары из каталога, окно товара и корзина. Общий для всех страниц.
   В рабочей сборке есть assets/api.js: тогда остатки, цены, вход и заказы идут через сервер салона.
   Куски между метками demo нужны только для показа, рабочая сборка их вырезает. */
(() => {
  const API = window.StigmaApi || null;
  const readPage = doc => JSON.parse(doc.getElementById('shop-data')?.textContent || 'null');
  const DATA = window.STIGMA_CATALOG || readPage(document) || [];
  const L = window.StigmaLens;
  const BY_ID = new Map();
  /* У аксессуаров и услуг на сайте салона нет фото. Показываем наши картинки, пока салон не пришлёт снимки */
  function dress(p) {
    if (!p.images?.length && (p.group === 'accessories' || p.group === 'services')) {
      p.images = [{ src: `shop/acc/${p.id}.webp`, angle: 'Фото' }];
      p.drawn = true;
    }
    BY_ID.set(p.id, p);
  }
  DATA.forEach(dress);
  const thumb = src => 'shop/thumbs/' + src.split('/').pop();
  const MAKE = 'addon-aafced32';
  /*demo*/const CHECKED = '22.11.2026';/*/demo*/

  /* Баллы: на рабочем сайте их нет, пока салон не подключит баланс из 1С */
  const POINTS = /*demo*/!API ? { balance: 1138, limitPercent: 30 } : /*/demo*/null;
  const DELIVERY = { courier: 500, freeFrom: 30000 };
  const PHONE = '+79382015558';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = n => { const d = Number.isInteger(n) ? 0 : 2; return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: d, maximumFractionDigits: d }).format(n); };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* приватный режим */ } }
  };
  /* Может ли человек заказывать: на рабочем сайте для этого нужен подтверждённый номер */
  const loggedIn = () => (API ? API.full() : /*demo*/store.get('stigma-demo-auth', false) === true || /*/demo*/false);

  const FLAKE = '<svg class="flake" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 2l-2.5 2.5M12 2l2.5 2.5M12 22l-2.5-2.5M12 22l2.5-2.5"/></svg>';
  const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  /* Что за товар */
  const isKids = p => p.group === 'frames' && p.variants.some(v => /детск/i.test(v.label));
  const kind = p => (isKids(p) ? 'kids' : p.group);
  const KIND_NAME = { frames: 'Медицинская оправа', kids: 'Детская оправа', sun: 'Солнцезащитные очки', contacts: 'Контактные линзы', lenses: 'Очковые линзы', accessories: 'Аксессуары', services: 'Услуга' };
  const title = p => { const t = p.title.replace(/(\S)\(/g, '$1 (').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
  const minus = s => String(s).replace(/^-/, '−');
  const priceOf = (p, vid) => (p.variants.find(v => v.id === vid) || p.variants[0]);

  /* ---------- Остатки и личные цены с сервера ---------- */
  const left = v => (API ? API.left(v) : null); /* null: не знаем, подтвердит салон */
  const isOut = p => !!API && p.group !== 'services' && p.variants.every(v => left(v) === 0);
  /* Личная скидка считается так же, как на сервере: от цены в салоне, но не дороже цены на сайте */
  function reprice() {
    const rules = API.state?.rules || {};
    for (const p of DATA) {
      const bps = Math.max(rules[p.group] || 0, rules['*'] || 0);
      for (const v of p.variants) {
        v.base ??= v.price;
        v.price = Math.min(v.base, Math.floor((Math.round(v.retail * 100) * (10000 - bps) + 5000) / 10000) / 100);
      }
    }
  }
  const stockNote = v => {
    /*demo*/if (!API) return `Наличие уточняется, последняя сверка ${CHECKED}`;/*/demo*/
    const c = API.checked(), n = left(v);
    if (!c) return 'Наличие подтвердит салон';
    if (!n) return 'Сейчас нет в салоне';
    return c.fresh ? `В наличии: ${n} шт.` : `Наличие подтвердит салон, последняя сверка ${c.text}`;
  };

  /* Параметры варианта из каталога: «-1.75, 0.00, 8.4» у контактных линз, «-4.00, 0.00, 70» у очковых */
  function params(p, v) {
    const n = v.label.split(',').map(s => Number(s.trim().replace('+', '')));
    if (p.group === 'contacts') return { sph: n[0], cyl: n[1] || 0, bc: n[2] || 8.4 };
    if (p.group === 'lenses') return { sph: n[0], cyl: n.length > 2 ? n[1] : 0, dia: n[n.length - 1] };
    return {};
  }
  const paramLabel = (p, v) => L.text(params(p, v));
  /* Есть ли в салоне линза с такими параметрами. Чего человек ещё не выбрал, на ответ не влияет */
  const variantFor = (p, e) => p.variants.find(v => { const q = params(p, v); return ['sph', 'cyl', 'bc', 'dia'].every(f => q[f] == null || e[f] == null || q[f] === e[f]); });
  /* Что можно выбрать: у контактных линз весь ряд производителя, у очковых только то, что есть в каталоге салона */
  function specOf(p) {
    if (L.SPEC[p.id]) return L.SPEC[p.id];
    if (p.group !== 'lenses') return null;
    const all = p.variants.map(v => params(p, v));
    return {
      fields: ['sph', 'cyl', 'ax', 'dia'], autoCyl: true,
      sph: [...new Set(all.map(x => x.sph))].sort((a, b) => a - b), cyl: e => [e.cyl], ax: 'dial', dia: [...new Set(all.map(x => x.dia))],
      sync(e) { e.cyl = all.find(x => x.sph === e.sph)?.cyl || 0; if (!e.cyl) delete e.ax; }
    };
  }
  /* Рецепт к оправе строками: правый глаз, левый глаз, расстояние между зрачками */
  function rxLines(rx) {
    if (!rx) return [];
    const eye = k => L.text(Object.fromEntries(['sph', 'cyl', 'ax'].filter(f => rx[`${k}-${f}`] != null && rx[`${k}-${f}`] !== '').map(f => [f, Number(String(rx[`${k}-${f}`]).replace('−', '-').replace(',', '.'))]))) || '—';
    return [`Правый глаз: ${eye('od')}`, `Левый глаз: ${eye('os')}`, rx.pd ? `Между зрачками: ${rx.pd} мм` : ''].filter(Boolean);
  }

  function specs(p) {
    const out = [];
    const parts = p.variants[0].label.split(',').map(s => s.trim());
    if (p.group === 'frames' || p.group === 'sun') {
      const size = p.description.match(/Размер ([\d–-]+)/); if (size) out.push('Размер ' + size[1]);
      const color = p.description.match(/Код цвета ([^.]+)\./); if (color) out.push('Цвет ' + color[1]);
      const g = parts.find(s => /^(муж|жен|унив|детск)/i.test(s));
      if (g) out.push(/^муж/i.test(g) ? 'Мужская' : /^жен/i.test(g) ? 'Женская' : /^унив/i.test(g) ? 'Унисекс' : 'Детская');
      const m = parts.find(s => /пластик|металл|силикон/i.test(s));
      if (m) { const w = m.split(' ')[0]; out.push(w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()); }
      const c = parts.find(s => /^(италия|испания|китай|франция|япония)$/i.test(s)); if (c) out.push(c);
      if (/polarized/i.test(p.title)) out.push('Поляризация');
    } else if (p.group === 'contacts') {
      if (L.SPEC[p.id]) out.push(...L.SPEC[p.id].chips);
      else out.push(/30/.test(p.title) ? '30 линз' : '6 линз');
    } else if (p.group === 'lenses') {
      out.push('Индекс 1,50', 'BlueGuard', 'DuraVision Platinum UV');
    }
    return out;
  }

  function meta(p) {
    if (p.group === 'frames' || p.group === 'sun') { const s = p.description.match(/Размер ([\d–-]+)/); return s ? `Размер ${s[1]}` : ''; }
    if (p.group === 'contacts') return /30/.test(p.title) ? '30 линз в упаковке' : '6 линз в упаковке';
    if (p.group === 'lenses') return `${p.variants.length} ${plural(p.variants.length, 'вариант', 'варианта', 'вариантов')} параметров`;
    return ACC_META[p.upsell] || '';
  }
  const ACC_META = {
    chains: 'Держатель для очков на шею', cases: 'Жёсткий футляр для очков', cloths: 'Для чистки линз без разводов',
    sprays: 'Очищает линзы и оправу', containers: 'Для мелкого ремонта оправ', making: 'Установим линзы в оправу'
  };

  function accIcon(t) {
    const s = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    if (/цепоч/i.test(t)) return s('<circle cx="7.5" cy="8" r="3.5"/><circle cx="16.5" cy="8" r="3.5"/><path d="M11 8h2"/><path d="M4.2 9.5c-.6 5.6 3 10 7.8 10s8.4-4.4 7.8-10" stroke-dasharray=".1 2.1" stroke-width="2.2"/>');
    if (/футляр/i.test(t)) return s('<rect x="2.5" y="7" width="19" height="10" rx="5"/><path d="M2.8 12h18.4"/><path d="M10.5 12h3" stroke-width="2.2"/>');
    if (/салфет/i.test(t)) return s('<path d="M5 5h14v14H5z"/><path d="M5 10c3-1.6 4.5 1.6 7 0s4-1.6 7 0M5 14.5c3-1.6 4.5 1.6 7 0s4-1.6 7 0"/>');
    if (/пинцет/i.test(t)) return s('<path d="M8.5 3l3.2 11M15.5 3l-3.2 11"/><path d="M12 14v7"/>');
    if (/спрей/i.test(t)) return s('<rect x="7" y="10" width="9" height="11" rx="2"/><path d="M9 10V7h5v3M14 7.5h2.5"/><path d="M19 5.5h.01M20.5 7.5h.01M19 9.5h.01" stroke-width="2"/>');
    return s('<path d="M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>');
  }

  function media(p, big = false) {
    if (p.images?.length) {
      const src = big ? p.images[0].src : thumb(p.images[0].src);
      return `<img src="${esc(src)}" alt="${esc(title(p))}" ${big ? '' : 'loading="lazy"'} decoding="async" width="${big ? 960 : 560}" height="${big ? 600 : 350}">`;
    }
    if (p.group === 'lenses') return `<img class="cover" src="lens.webp" alt="Очковые линзы" ${big ? '' : 'loading="lazy"'} decoding="async">`;
    return `<span class="acc-ico">${accIcon(p.title)}</span>`;
  }

  /* Избранное: сердечко на карточке и в окне товара, список живёт во вкладке каталога */
  let fav = store.get('stigma-fav', []).filter(id => BY_ID.has(id));
  const HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.500S3.500 15.400 3.500 9.200A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 8.500 2.700c0 6.200-8.500 11.300-8.500 11.300z"/></svg>';
  const favAttrs = id => `data-fav="${esc(id)}" aria-pressed="${fav.includes(id)}" aria-label="В избранное"`;
  function toggleFav(id) {
    fav = fav.includes(id) ? fav.filter(x => x !== id) : [...fav, id];
    store.set('stigma-fav', fav);
    document.querySelectorAll('[data-fav]').forEach(b => b.setAttribute('aria-pressed', fav.includes(b.dataset.fav)));
    document.dispatchEvent(new CustomEvent('stigma:fav'));
  }

  /* Карточка товара: одна и та же на главной, в каталоге и на странице «Детям» */
  function card(p, btnText = 'Выбрать') {
    const v = p.variants[0];
    const off = v.retail > v.price ? Math.round(100 * (1 - v.price / v.retail)) : 0;
    const a = document.createElement('a');
    a.className = isOut(p) ? 'card is-out' : 'card';
    a.href = `catalog.html#product-${encodeURIComponent(p.id)}`;
    a.dataset.product = p.id;
    a.innerHTML = `<div class="pic">${media(p)}${off ? `<span class="badge">−${off}%</span>` : ''}<span class="fav" role="button" tabindex="0" ${favAttrs(p.id)}>${HEART}</span></div>
      <h3>${esc(title(p))}</h3><p class="meta">${esc(isOut(p) ? 'Сейчас нет в салоне' : meta(p))}</p>
      <div class="price"><strong>${money(v.price)}</strong>${off ? `<del>${money(v.retail)}</del>` : ''}</div>
      <span class="btn btn-gold btn-sm">${FLAKE}${esc(btnText)}</span>`;
    return a;
  }
  /* Пришли остатки или личные цены: обновляем карточки, которые уже на странице */
  function refreshCards() {
    document.querySelectorAll('a.card[data-product]').forEach(old => {
      const p = BY_ID.get(old.dataset.product);
      if (!p) return;
      const now = card(p, old.querySelector('.btn').textContent);
      for (const s of ['.meta', '.price']) old.querySelector(s).replaceWith(now.querySelector(s));
      const was = old.querySelector('.badge'), is = now.querySelector('.badge');
      if (was && is) was.replaceWith(is); else if (is) old.querySelector('.pic').append(is); else was?.remove();
      old.classList.toggle('is-out', isOut(p));
    });
  }

  /* Плавное появление. После появления класс снимается, чтобы не мешать эффектам наведения */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add('in');
    io.unobserve(el);
    setTimeout(() => { el.classList.remove('reveal', 'in'); el.style.transitionDelay = ''; }, 1100);
  }), { rootMargin: '0px 0px -6% 0px' }) : null;
  function reveal(scope = document) {
    scope.querySelectorAll('.reveal:not(.in)').forEach((el, i) => {
      if (reduce || !io) { el.classList.remove('reveal'); return; }
      el.style.transitionDelay = `${(i % 4) * 70}ms`;
      io.observe(el);
    });
  }

  /* Блокировка прокрутки под окнами */
  let locks = 0;
  const lock = on => { locks = Math.max(0, locks + (on ? 1 : -1)); document.documentElement.style.overflow = locks ? 'hidden' : ''; };

  /* ---------- Окно товара ---------- */
  let modal = null, cur = null, lastFocus = null, prevHash = '';
  function buildModal() {
    modal = document.createElement('div');
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'pm-title');
    modal.innerHTML = `<div class="sheet">
      <button class="close" type="button" data-close aria-label="Закрыть">${CLOSE}</button>
      <button class="close fav pm-fav" type="button" data-fav="" aria-label="В избранное">${HEART}</button>
      <div class="gallery"></div><div class="thumbs"></div>
      <p class="eyebrow pm-kind"></p><h2 id="pm-title"></h2><p class="desc"></p><div class="specs"></div>
      <div class="pm-pick"></div>
      <div class="choose pm-var"><label for="pm-var">Параметры</label><select id="pm-var"></select></div>
      <details class="rx"><summary>Добавить линзы по рецепту</summary>
        <div class="rx-pick"></div>
        <div class="lp-row lp-pd"><span class="lp-lab"><b>Между зрачками</b><small>PD</small></span><span class="lp-step"><button type="button" data-pd="-1" aria-label="Меньше">−</button><button class="lp-val" type="button" data-pd-open></button><button type="button" data-pd="1" aria-label="Больше">+</button></span></div>
        <div class="rx-offers">
          <label class="opt" data-zeiss-box hidden><input type="checkbox" data-zeiss><span><b></b><small>Защита от синего света и прочное покрытие. Под ваш рецепт есть в салоне</small></span></label>
          <p class="rx-none" hidden>Линзы под такой рецепт подберём в салоне. Цену скажем по телефону до заказа</p>
          <label class="opt"><input type="checkbox" data-make><span><b>Изготовить очки, +1 000 ₽</b><small>Вставим линзы в эту оправу в нашей мастерской, замеры сделаем в салоне</small></span></label>
        </div>
      </details>
      <div class="buy">
        <div class="buy-sum"><div class="price"><strong></strong><del></del></div><p class="pm-each" aria-live="polite"></p></div>
        <div class="choose pm-count"><span class="sr-only">Количество</span><div class="qty"><button type="button" data-q="-1" aria-label="Меньше">−</button><span class="pm-qty" aria-live="polite">1</span><button type="button" data-q="1" aria-label="Больше">+</button></div></div>
        <div class="actions"></div>
        <p class="notice pm-msg" role="alert" hidden></p>
      </div>
      <p class="small pm-order" hidden>«Под заказ» значит, что такой линзы сейчас нет в салоне. Привезём, а срок и цену подтвердим по телефону</p>
      <details class="pm-more"><summary>Характеристики</summary><dl></dl></details>
      <p class="small pm-book" hidden>Рецепт на очки для контактных линз не подходит. Нет рецепта? <a href="account.html#booking-doctor" data-book>Подберём линзы в салоне</a></p>
      <p class="small pm-note"></p>
      <p class="small"><a href="delivery.html">Доставка и получение</a> · <a href="tel:${PHONE}">Спросить консультанта</a> · <button class="link" type="button" data-share>Поделиться</button></p>
    </div>`;
    document.body.append(modal);
    modal.addEventListener('click', e => {
      if (e.target === modal || e.target.closest('[data-close]')) return closeModal();
      const q = e.target.closest('[data-q]');
      if (q) {
        const want = cur.qty + +q.dataset.q, few = want > cur.qty && !cur.pick ? short([[cur.vid, want]]) : '';
        if (few) return void window.StigmaToast({ icon: 'bell', label: title(cur.p), title: few, ms: 4500 });
        cur.qty = Math.min(20, Math.max(1, want));
        modal.querySelector('.pm-qty').textContent = cur.qty;
        touched();
        return;
      }
      const pd = e.target.closest('[data-pd]');
      if (pd && cur.pd) { cur.pd = Math.min(PD[PD.length - 1], Math.max(PD[0], cur.pd + +pd.dataset.pd)); paintPd(); touched(); return; }
      if (pd || e.target.closest('[data-pd-open]')) {
        L.openPop({ f: 'pd', values: PD, value: cur.pd, onPick: v => { cur.pd = v; paintPd(); touched(); }, back: () => modal.querySelector('[data-pd-open]').focus({ preventScroll: true }) });
        return;
      }
      const sh = e.target.closest('[data-share]');
      if (sh) return share(sh);
      if (e.target.closest('[data-book]')) { closeModal(); return; }
      const th = e.target.closest('[data-img]');
      if (th) { showImg(+th.dataset.img); return; }
      if (e.target.closest('[data-add]')) return addCurrent();
      if (e.target.closest('[data-open-bag]')) { closeModal(); openBag(); }
    });
    modal.querySelector('#pm-var').addEventListener('change', e => { cur.vid = e.target.value; touched(); });
    modal.querySelector('[data-make]').addEventListener('change', touched);
    modal.querySelector('[data-zeiss]').addEventListener('change', e => { if (e.target.checked) modal.querySelector('[data-make]').checked = true; touched(); });
    /* Расстояние между зрачками сервер не принимает: его измерят в салоне */
    if (API) modal.querySelector('.lp-pd').hidden = true;
  }
  const PD = L.range(50, 76, 1);
  const ZEISS = BY_ID.get('zeiss-clearview-150');
  function paintPd() {
    const b = modal.querySelector('[data-pd-open]');
    b.textContent = cur.pd ? L.fmt('pd', cur.pd) : 'Не знаю';
    b.classList.toggle('none', !cur.pd);
  }
  /* Что-то поменяли: пересчитать цену и вернуть кнопку «В корзину» */
  function touched() {
    modal.querySelector('.pm-msg').hidden = true;
    paintPrice(true);
    if (cur.added || API) paintActions(false);
  }
  async function share(btn) {
    const url = new URL(`catalog.html#product-${encodeURIComponent(cur.p.id)}`, location.href).href;
    try {
      if (navigator.share) { await navigator.share({ title: title(cur.p), url }); return; }
      await navigator.clipboard.writeText(url);
      btn.textContent = 'Ссылка скопирована';
      setTimeout(() => { btn.textContent = 'Поделиться'; }, 2200);
    } catch { /* человек закрыл окно «Поделиться» */ }
  }
  /* Линзы ZEISS к оправе: предлагаем, только если под рецепт на оба глаза есть линзы в каталоге салона */
  function zeissPair() {
    if (!ZEISS || !cur.rxPick) return null;
    const r = cur.rxPick.value();
    if (!r.ready) return null;
    const pair = r.items.map(e => ({ e, v: variantFor(ZEISS, { sph: e.sph, cyl: e.cyl || 0 }) }));
    if (!pair.every(x => x.v)) return null;
    /* На рабочем сайте пара должна лежать в салоне. Рецепт сервер принимает, только если в названии линзы есть цилиндр */
    if (API && (pair.some(x => x.v.label.split(',').length !== 3) || short(pair.map(x => [x.v.id, cur.qty])))) return null;
    return pair;
  }
  function paintOffers() {
    const pair = zeissPair(), box = modal.querySelector('[data-zeiss-box]');
    box.hidden = !pair;
    if (pair) box.querySelector('b').textContent = `Линзы ZEISS ClearView 1,50, пара, +${money(pair.reduce((s, x) => s + x.v.price, 0))}`;
    else box.querySelector('input').checked = false;
    const none = modal.querySelector('.rx-none'), ready = !!cur.rxPick?.value().ready;
    none.hidden = !!pair || !ready;
    if (!API) return;
    /* Сервер принимает рецепт только вместе с линзами. Говорим об этом до заказа */
    const on = !!pair && box.querySelector('input').checked, make = modal.querySelector('[data-make]');
    none.hidden = !ready || on;
    none.textContent = pair ? 'Рецепт уйдёт в салон вместе с линзами: отметьте их. Без линз оформим только оправу'
      : 'Линзы под такой рецепт подберём в салоне. Сейчас оформим оправу, а рецепт возьмите с собой';
    make.closest('.opt').hidden = !on;
    if (!on) make.checked = false;
  }
  function showImg(i) {
    const p = cur.p;
    const g = modal.querySelector('.gallery');
    if (p.images?.length) g.innerHTML = `<img src="${esc(p.images[i].src)}" alt="${esc(title(p))}">`;
    else g.innerHTML = media(p, true);
    modal.querySelectorAll('[data-img]').forEach((b, k) => b.setAttribute('aria-current', k === i));
  }
  /* Строки заказа из выбранных параметров: каждому глазу своя линза, своя цена и пометка «под заказ» */
  const picked = () => cur.pick.value().items.map(i => { const v = variantFor(cur.p, i); return { i, v: v || cur.p.variants[0], order: !v }; });
  /* Цена сразу за всё выбранное, под ней из чего она сложилась */
  function paintPrice(tick) {
    const strong = modal.querySelector('.price strong'), del = modal.querySelector('.price del');
    let sum, old, each;
    if (cur.pick) {
      const rows = picked(), ready = cur.pick.value().ready, n = rows.reduce((s, r) => s + r.i.qty, 0);
      const prices = cur.p.variants.map(v => v.price), min = Math.min(...prices), same = min === Math.max(...prices);
      const word = cur.p.group === 'lenses' ? ['линза', 'линзы', 'линз'] : ['упаковка', 'упаковки', 'упаковок'];
      sum = rows.reduce((s, r) => s + (ready ? r.v.price : min) * r.i.qty, 0);
      old = rows.reduce((s, r) => s + (ready ? r.v.retail : min) * r.i.qty, 0);
      each = `${n} ${plural(n, ...word)}${same && n > 1 ? ` по ${money(min)}` : ''}`;
      strong.textContent = (ready || same ? '' : 'от ') + money(sum);
      modal.querySelector('.pm-order').hidden = !(ready && rows.some(r => r.order));
      if (API) paintOffline();
    } else {
      const v = priceOf(cur.p, cur.vid), n = cur.qty, hasRx = !modal.querySelector('.rx').hidden;
      if (hasRx) paintOffers();
      const mk = hasRx && modal.querySelector('[data-make]').checked ? BY_ID.get(MAKE)?.variants[0].price || 0 : 0;
      const z = hasRx && modal.querySelector('[data-zeiss]').checked ? zeissPair().reduce((s, x) => s + x.v.price, 0) : 0;
      sum = (v.price + mk + z) * n;
      old = (v.retail + mk + z) * n;
      each = [n > 1 ? `${n} шт.` : '', mk || z ? `оправа ${money(v.price)}` : n > 1 ? `по ${money(v.price)}` : '', z ? `линзы ${money(z)}` : '', mk ? `изготовление ${money(mk)}` : ''].filter(Boolean).join(' · ');
      strong.textContent = money(sum);
      modal.querySelector('.pm-order').hidden = true;
      if (API) paintOffline();
    }
    del.textContent = old > sum ? money(old) : '';
    const eachEl = modal.querySelector('.pm-each');
    eachEl.textContent = each;
    eachEl.hidden = !each;
    if (tick) { strong.classList.remove('tick'); void strong.offsetWidth; strong.classList.add('tick'); }
  }
  /* Рабочий сайт: чего нет в салоне, онлайн не оформить. Объясняем и предлагаем позвонить */
  function offline() {
    if (!API || !API.checked()) return '';
    if (!cur.pick) return cur.p.group !== 'services' && left(priceOf(cur.p, cur.vid)) === 0 ? 'Сейчас нет в салоне. Позвоните, подскажем, когда привезём' : '';
    if (!cur.pick.value().ready) return '';
    const rows = picked();
    if (cur.p.group === 'lenses' && rows.some(r => r.i.cyl)) return 'Линзы с цилиндром подберём по телефону: для них важен точный угол';
    if (rows.some(r => r.order || left(r.v) === 0)) return 'Таких линз сейчас нет в салоне. Позвоните: закажем и назовём срок';
    const need = new Map();
    for (const r of rows) need.set(r.v, (need.get(r.v) || 0) + r.i.qty);
    const few = [...need].find(([v, n]) => left(v) !== null && n > left(v));
    return few ? `В салоне таких сейчас ${left(few[0])} шт. Позвоните: закажем ещё и назовём срок` : '';
  }
  function paintOffline() {
    const el = modal.querySelector('.pm-order'), why = offline();
    el.hidden = !why;
    el.textContent = why;
  }
  function paintActions(added) {
    cur.added = added;
    if (!added && offline()) {
      modal.querySelector('.actions').innerHTML = `<a class="btn btn-gold" href="tel:${PHONE}">${FLAKE}Позвонить в салон</a>`;
      return;
    }
    modal.querySelector('.actions').innerHTML = added
      ? `<button class="btn btn-gold" type="button" data-open-bag>${FLAKE}Перейти в корзину</button><button class="btn btn-line" type="button" data-close>Продолжить покупки</button>`
      : `<button class="btn btn-gold" type="button" data-add>${FLAKE}${cur.edit ? 'Сохранить' : 'В корзину'}</button>`;
  }
  /* Прошлые параметры этой же модели: что человек выбирал последним, иначе что заказывал.
     На другую марку не переносим: радиус и посадка у марок разные, их подбирает специалист */
  /*demo*/const DEMO_LENS = { id: 'acuvue-oasys-6', date: new Date(2026, 11, 7).getTime(), mode: 'diff', od: { sph: -1.75, bc: 8.4, dia: 14, qty: 1 }, os: { sph: -2.25, bc: 8.4, dia: 14, qty: 1 } };/*/demo*/
  const myLens = () => store.get('stigma-my-lens', null) || /*demo*/(!API && loggedIn() ? DEMO_LENS : null) || /*/demo*/null;
  const lastParams = id => store.get('stigma-lens-params', {})[id] || (myLens()?.id === id ? myLens() : null);
  /* Строки корзины одного товара → состояние выбора (для «Изменить» и «Заказать снова») */
  function linesToState(list) {
    const one = k => { const l = list.find(x => x.lens.eye === k); return l ? { ...l.lens, qty: l.qty } : null; };
    return one('both') ? { mode: 'same', both: one('both') } : { mode: 'diff', od: one('od'), os: one('os') };
  }
  function paintNote() {
    const p = cur.p;
    modal.querySelector('.pm-note').textContent = [p.caption, p.drawn && p.group !== 'services' ? 'Картинка для примера, точный вид покажем в салоне' : '',
      p.group === 'services' ? 'Другие сочетания оправы и линз согласуем заранее' : API && p.variants.length > 1 ? '' : stockNote(p.variants[0])].filter(Boolean).join('. ');
  }
  /* o.load: сразу открыть с этими параметрами, o.edit: ключи строк корзины, которые меняем */
  function openProduct(id, o = {}) {
    const p = BY_ID.get(id);
    if (!p) return;
    if (!modal) buildModal();
    cur = { p, vid: p.variants[0].id, qty: 1, edit: o.edit || null, pd: null };
    const spec = specOf(p), lens = !!spec;
    modal.querySelector('.sheet').classList.toggle('pick', lens);
    const heart = modal.querySelector('.pm-fav');
    heart.dataset.fav = p.id;
    heart.setAttribute('aria-pressed', fav.includes(p.id));
    const k = kind(p);
    modal.querySelector('.pm-kind').textContent = KIND_NAME[k] || '';
    modal.querySelector('#pm-title').textContent = title(p);
    const desc = lens && p.group === 'contacts' ? '' : p.description || ACC_META[p.upsell] || '';
    modal.querySelector('.desc').textContent = desc;
    modal.querySelector('.desc').hidden = !desc;
    paintNote();
    modal.querySelector('.specs').innerHTML = specs(p).map(s => `<span>${esc(s)}</span>`).join('');
    modal.querySelector('.thumbs').innerHTML = (p.images?.length > 1) ? p.images.map((im, i) => `<button type="button" data-img="${i}" aria-label="Фото ${i + 1}"><img src="${esc(thumb(im.src))}" alt="" decoding="async"></button>`).join('') : '';
    showImg(0);
    const sel = modal.querySelector('#pm-var');
    const many = p.variants.length > 1 && !lens;
    modal.querySelector('.pm-var').hidden = !many;
    sel.innerHTML = many ? p.variants.map(v => `<option value="${esc(v.id)}">${esc(paramLabel(p, v) || v.label)}</option>`).join('') : '';
    modal.querySelector('.pm-qty').textContent = 1;
    const rx = modal.querySelector('.rx');
    rx.hidden = !(p.group === 'frames');
    rx.open = false;
    rx.querySelectorAll('input').forEach(i => { i.checked = false; });
    rx.querySelector('.rx-pick').textContent = '';
    cur.rxPick = rx.hidden ? null : L.mount(rx.querySelector('.rx-pick'), {
      spec: L.GLASSES, toggle: false, qty: false, saved: store.get('stigma-rx', null), onChange: touched,
      paperTitle: 'Рецепт на очки', paperNote: 'Прочерк в цилиндре значит 0,00.'
    });
    cur.pd = rx.hidden ? null : store.get('stigma-rx', {}).pd || null;
    paintPd();
    const slot = modal.querySelector('.pm-pick');
    slot.hidden = !lens;
    slot.textContent = '';
    if (lens) {
      const contacts = p.group === 'contacts';
      cur.pick = L.mount(slot, {
        spec, pair: !contacts, stock: contacts || API ? e => { const v = variantFor(p, e); return !!v && left(v) !== 0; } : null,
        saved: o.load ? null : lastParams(p.id),
        hint: contacts ? v => { const s = L.lastText(spec, v.items); return s ? `Хватит на ${s}` : ''; } : null,
        paperTitle: contacts ? 'Рецепт на контактные линзы' : 'Рецепт на очки',
        paperNote: contacts ? 'Радиус и диаметр есть только в рецепте на контактные линзы.' : 'Другие диоптрии и линзы при астигматизме подберём в салоне.',
        onChange: touched
      });
      if (o.load) cur.pick.load(o.load);
    }
    const more = modal.querySelector('.pm-more'), table = L.SPEC[p.id]?.table;
    more.hidden = !table; more.open = false;
    more.querySelector('dl').innerHTML = (table || []).map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
    modal.querySelector('.pm-book').hidden = p.group !== 'contacts';
    modal.querySelector('.pm-count').hidden = lens;
    modal.querySelector('.pm-msg').hidden = true;
    paintActions(false);
    paintPrice();
    lastFocus = document.activeElement;
    if (!modal.classList.contains('open')) {
      prevHash = location.hash.startsWith('#product-') ? '' : location.hash;
      lock(true);
    }
    modal.classList.add('open');
    modal.querySelector('.sheet').scrollTop = 0;
    history.replaceState(null, '', `#product-${encodeURIComponent(p.id)}`);
    setTimeout(() => modal.querySelector('.close').focus({ preventScroll: true }), 60);
  }
  function closeModal() {
    if (!modal?.classList.contains('open')) return;
    L.closePop();
    modal.classList.remove('open');
    lock(false);
    history.replaceState(null, '', location.pathname + location.search + prevHash);
    lastFocus?.focus?.({ preventScroll: true });
  }
  function addCurrent() {
    const msg = modal.querySelector('.pm-msg');
    const stop = text => { msg.textContent = text; msg.hidden = false; };
    if (cur.pick) {
      const why = cur.pick.check();
      if (why) return stop(why);
      const rows = picked(), few = short(rows.map(r => [r.v.id, r.i.qty]), cur.edit);
      if (few) return stop(few);
      if (cur.edit) bag = bag.filter(l => !cur.edit.includes(l.key));
      for (const { i, v, order } of rows) {
        const { qty, ...e } = i;
        add(cur.p.id, v.id, qty, null, false, e, order);
      }
      store.set('stigma-lens-params', { ...store.get('stigma-lens-params', {}), [cur.p.id]: cur.pick.dump() });
      if (cur.edit) { closeModal(); openBag(); return; }
    } else {
      let rx = null;
      const r = cur.rxPick?.value();
      if (r?.any) {
        const why = cur.rxPick.check();
        if (why) { modal.querySelector('.rx').open = true; return stop(`${why} Если коррекция не нужна, поставьте 0,00.`); }
        rx = {};
        for (const e of r.items) { rx[`${e.eye}-sph`] = e.sph; if (e.cyl) { rx[`${e.eye}-cyl`] = e.cyl; rx[`${e.eye}-ax`] = e.ax; } }
        if (cur.pd) rx.pd = cur.pd;
        store.set('stigma-rx', { ...cur.rxPick.dump(), pd: cur.pd });
      }
      const pair = modal.querySelector('[data-zeiss]').checked ? zeissPair() : null;
      const few = short([[cur.vid, cur.qty]]);
      if (few) return stop(few);
      /* На рабочем сайте рецепт живёт только вместе с парой линз: помним, какие линзы к какому глазу */
      if (API) rx = rx && pair ? { ...rx, pair: pair.map(x => x.v.id) } : null;
      add(cur.p.id, cur.vid, cur.qty, rx);
      if (pair) for (const { e, v } of pair) add(ZEISS.id, v.id, cur.qty, null, false, { eye: e.eye, sph: e.sph, cyl: e.cyl || 0, ...(e.cyl ? { ax: e.ax } : {}), dia: params(ZEISS, v).dia });
      const mk = BY_ID.get(MAKE);
      if (mk && cur.rxPick && modal.querySelector('[data-make]').checked && (!API || pair)) add(mk.id, mk.variants[0].id, cur.qty);
    }
    paintActions(true);
    modal.querySelector('[data-open-bag]').focus({ preventScroll: true });
  }

  /* ---------- Корзина ---------- */
  const known = l => BY_ID.get(l.id)?.variants.some(v => v.id === l.vid);
  let bag = store.get('stigma-bag', []).filter(known);
  let drawer = null;
  const count = () => bag.reduce((s, l) => s + l.qty, 0);
  function save() { if (API) fitMake(); store.set('stigma-bag', bag); paintCount(); if (drawer) paintBag(); }
  const inBag = (vid, skip) => bag.reduce((s, l) => s + (l.vid === vid && !skip?.includes(l.key) ? l.qty : 0), 0);
  const VARIANT = vid => { for (const p of DATA) { const v = p.variants.find(x => x.id === vid); if (v) return { p, v }; } return null; };
  /* Хватает ли в салоне: need это пары [вариант, сколько], skip это строки, которые сейчас заменяем. Пустая строка: хватает */
  function short(need, skip) {
    const sum = new Map();
    for (const [vid, n] of need) sum.set(vid, (sum.get(vid) || 0) + n);
    for (const [vid, n] of sum) {
      const x = VARIANT(vid), has = x && x.p.group !== 'services' ? left(x.v) : null;
      if (has == null || inBag(vid, skip) + n <= has) continue;
      if (!has) return 'Сейчас нет в салоне';
      return inBag(vid, skip) ? `В салоне ${has} шт., и ${has > 1 ? 'они' : 'она'} уже в корзине` : `В салоне сейчас только ${has} шт.`;
    }
    return '';
  }
  /* Изготовление считаем, как сервер: одна оправа и две линзы на каждые очки */
  function fitMake() {
    const n = g => bag.reduce((s, l) => s + (BY_ID.get(l.id)?.group === g ? l.qty : 0), 0);
    const max = Math.min(n('frames'), Math.floor(n('lenses') / 2));
    for (const l of bag) if (l.id === MAKE) l.qty = Math.min(l.qty, max);
    bag = bag.filter(l => l.qty > 0);
  }
  /* Корзина и рецепты в том виде, в котором их принимает сервер. ok: оправы, чей рецепт уйдёт в салон */
  function forServer() {
    const goods = {}, recipes = [], ok = new Set();
    for (const l of bag) goods[l.vid] = (goods[l.vid] || 0) + l.qty;
    const rest = { ...goods };
    for (const l of bag) {
      if (!l.rx?.pair) continue;
      const need = [l.vid, ...l.rx.pair];
      for (let i = 0; i < l.qty; i++) {
        const want = need.reduce((m, id) => ({ ...m, [id]: (m[id] || 0) + 1 }), {});
        if (Object.entries(want).some(([id, n]) => (rest[id] || 0) < n)) { ok.delete(l.key); break; }
        need.forEach(id => { rest[id]--; });
        recipes.push({ frame: l.vid, eyes: l.rx.pair.map((sku, k) => {
          const { sph, cyl } = params(ZEISS, VARIANT(sku).v);
          return { eye: k ? 'OS' : 'OD', sku, sph, cyl, axis: cyl ? l.rx[k ? 'os-ax' : 'od-ax'] ?? null : null };
        }) });
        ok.add(l.key);
      }
    }
    return { bag: goods, recipes, ok };
  }
  function paintCount(bumpIt) {
    document.querySelectorAll('.pill-count').forEach(el => {
      el.textContent = count();
      if (bumpIt && !reduce) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    });
  }
  /* lens: глаз и параметры линзы, order: такой линзы нет в салоне, везём под заказ */
  function add(id, vid, qty = 1, rx = null, make = false, lens = null, order = false) {
    const key = [id, vid, rx ? JSON.stringify(rx) : '', make ? 'm' : '', ...(lens ? [lens.eye, L.text(lens)] : [])].join('|');
    const line = bag.find(l => l.key === key);
    if (line) line.qty = Math.min(20, line.qty + qty);
    else bag.push({ key, id, vid, qty, rx, make, lens, order });
    save();
    paintCount(true);
  }
  /* Подписи под товаром: глаз, параметры, рецепт. Одинаковые в корзине и в заказе */
  const TO_ORDER = 'Под заказ, цену подтвердим';
  function lineSub(l) {
    const p = BY_ID.get(l.id), v = priceOf(p, l.vid);
    if (l.lens) return [L.EYE[l.lens.eye].name, L.text(l.lens), l.order ? TO_ORDER : ''].filter(Boolean);
    if (API && l.rx && !forServer().ok.has(l.key)) return [meta(p), LOST_RX];
    return [paramLabel(p, v) || meta(p), ...rxLines(l.rx)].filter(Boolean);
  }
  const LOST_RX = 'Рецепт не войдёт в заказ: к оправе не хватает линз';
  function editLine(key) {
    const l = bag.find(x => x.key === key);
    if (!l) return;
    const mate = l.lens.eye === 'both' ? null : bag.find(x => x.id === l.id && x.lens && x.lens.eye === (l.lens.eye === 'od' ? 'os' : 'od'));
    const list = [l, mate].filter(Boolean);
    closeBag();
    openProduct(l.id, { load: linesToState(list), edit: list.map(x => x.key) });
  }
  /* «Заказать снова» из кабинета: те же линзы сразу в корзину */
  function reorder(m) {
    const p = BY_ID.get(m?.id);
    if (!p) return;
    /* Нет в салоне: открываем товар с этими параметрами, там видно, что делать */
    if (API && (m.mode === 'same' ? ['both'] : ['od', 'os']).some(k => m[k] && !variantFor(p, m[k])
      || m[k] && short([[variantFor(p, m[k]).id, m[k].qty || 1]]))) return openProduct(p.id, { load: m });
    for (const k of m.mode === 'same' ? ['both'] : ['od', 'os']) {
      if (!m[k]) continue;
      const { qty, ...e } = m[k], v = variantFor(p, e);
      add(p.id, (v || p.variants[0]).id, qty || 1, null, false, { ...e, eye: k }, !v);
    }
    openBag();
  }
  /* Способы получения, как на рабочем сайте салона: самовывоз, курьер, СДЭК, Почта России */
  const MAP = 'https://yandex.ru/maps/org/stigma/156972805048/';
  const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const SHIP = {
    pickup: { name: 'Самовывоз из салона', short: 'Самовывоз', icon: SVG('<path d="M4 10v10h16V10"/><path d="M3 10l1.6-5h14.8L21 10z"/><path d="M3 10c0 1.4 1 2.2 2.3 2.2S7.5 11.4 7.5 10c0 1.4 1 2.2 2.2 2.2S12 11.4 12 10c0 1.4 1 2.2 2.2 2.2s2.3-.8 2.3-2.2c0 1.4 1 2.2 2.2 2.2S21 11.4 21 10"/><path d="M10 20v-5h4v5"/>') },
    courier: { name: 'Курьер', short: 'Курьер', icon: SVG('<path d="M2 7h12v9H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>') },
    cdek: { name: 'СДЭК', short: 'СДЭК', icon: SVG('<path d="M12 3 3 7.5v9L12 21l9-4.5v-9z"/><path d="M3 7.5 12 12l9-4.5M12 12v9M7.5 5.3l9 4.5"/>') },
    post: { name: 'Почта России', short: 'Почта России', icon: SVG('<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>') }
  };
  const PENDING = ['cdek', 'post'];
  let step = 'bag';
  /* Как на рабочем сайте: заказ оформляется только после входа. Имя и подтверждённый телефон берутся из кабинета */
  const myPhone = () => (API ? API.phone() : /*demo*/store.get('stigma-demo-phone', '+7 928 •••‑••‑14') || /*/demo*/''); /* неразрывно: номер не рвётся на две строки */
  const profileName = () => /*demo*/(!API && (store.get('stigma-demo-profile', {}).name || 'Амина')) || /*/demo*/'';
  const RESUME = 'stigma-checkout-resume';
  const FIELDS = ['ship', 'courier_city', 'city', 'postal', 'address', 'comment', 'recipient'];

  function totals() {
    let sum = 0, saved = 0;
    for (const l of bag) {
      const v = priceOf(BY_ID.get(l.id), l.vid);
      sum += v.price * l.qty;
      saved += Math.max(0, (v.retail || v.price) - v.price) * l.qty;
    }
    /* Итог с сервера важнее нашего: в нём свежие цены и личная скидка */
    if (step === 'checkout' && quote && !quote.error) sum = quote.total / 100;
    const els = drawer?.querySelector('form')?.elements;
    const ship = els?.namedItem('ship')?.value || 'pickup';
    const shipCost = ship === 'courier' ? (sum >= DELIVERY.freeFrom ? 0 : DELIVERY.courier) : 0;
    const usePts = !!POINTS && !!els?.namedItem('points')?.checked;
    const pts = usePts ? Math.min(POINTS.balance, Math.floor(sum * POINTS.limitPercent / 100)) : 0;
    return { sum, save: saved, ship, shipCost, pending: PENDING.includes(ship), pts, total: Math.max(0, sum + shipCost - pts) };
  }
  function shipPrice(key, sum) {
    if (key === 'pickup') return 'Бесплатно';
    if (key === 'courier') return sum >= DELIVERY.freeFrom ? 'Бесплатно' : `${money(DELIVERY.courier)}`;
    return 'Цену согласуем';
  }
  function buildBag() {
    drawer = document.createElement('div');
    drawer.className = 'drawer ym-hide-content ym-disable-keys'; /* имя и адрес не попадают в записи Метрики */
    const saved = store.get('stigma-ship', {});
    const first = SHIP[saved.ship] ? saved.ship : 'pickup';
    drawer.innerHTML = `<div class="shade" data-close></div>
      <div class="panel" role="dialog" aria-modal="true" aria-labelledby="bag-title">
        <header>
          <button class="back" type="button" data-step="bag" aria-label="Назад в корзину" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
          <h2 id="bag-title">Корзина</h2>
          <button class="close" type="button" data-close aria-label="Закрыть корзину">${CLOSE}</button>
        </header>
        <ol class="bag-steps" aria-label="Шаги заказа"><li data-s="bag">Корзина</li><li data-s="checkout">Получение</li><li data-s="done">Готово</li></ol>
        <div class="body">
          <div class="step-bag"><div class="lines"></div><div class="addons"></div></div>
          <form class="checkout" id="bag-form" novalidate hidden>
            <h3>Как получить заказ</h3>
            <div class="ship-grid" role="radiogroup" aria-label="Способ получения">
              ${Object.entries(SHIP).map(([k, s]) => `<label class="ship-opt"><input type="radio" name="ship" value="${k}"${k === first ? ' checked' : ''}>${s.icon}<b>${s.short}</b><small data-ship-price="${k}"></small></label>`).join('')}
            </div>
            <div class="ship-info" aria-live="polite"></div>
            <div class="ship-fields">
              <div class="seg" data-f="courier_city" role="radiogroup" aria-label="Город доставки">
                ${['Каспийск', 'Махачкала'].map(c => `<label><input type="radio" name="courier_city" value="${c}"${(saved.courier_city || 'Каспийск') === c ? ' checked' : ''}><span>${c}</span></label>`).join('')}
              </div>
              <input class="input" name="city" data-f="city" placeholder="Город" autocomplete="shipping address-level2" maxlength="100" value="${esc(saved.city || '')}">
              <input class="input" name="postal" data-f="postal" placeholder="Почтовый индекс, 6 цифр" inputmode="numeric" maxlength="6" autocomplete="shipping postal-code">
              <input class="input" name="address" data-f="address" placeholder="Улица, дом, квартира" autocomplete="shipping street-address" maxlength="250">
              <input class="input" name="comment" data-f="comment" placeholder="Комментарий к доставке, если нужно" maxlength="300">
            </div>
            <div class="recipient" data-recipient>
              <h3>Получатель</h3>
              <input class="input" name="recipient" placeholder="Имя и фамилия получателя" autocomplete="shipping name" maxlength="100" value="${loggedIn() ? esc(profileName()) : ''}">
            </div>
            <div class="who-slot"></div>
            <p class="small terms-line">Подтверждая заказ, вы принимаете <a href="terms.html">условия покупки и возврата</a></p>
          </form>
          <div class="bag-done" hidden></div>
        </div>
        <footer></footer>
      </div>`;
    document.body.append(drawer);
    paintWho();
    drawer.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) return closeBag();
      const st = e.target.closest('[data-step]');
      if (st) { setStep(st.dataset.step); return; }
      const dq = e.target.closest('[data-dq]');
      if (dq) {
        const l = bag.find(x => x.key === dq.dataset.key);
        const few = l && +dq.dataset.dq > 0 ? short([[l.vid, 1]]) : '';
        if (few) return void window.StigmaToast({ icon: 'bell', label: title(BY_ID.get(l.id)), title: few, ms: 4500 });
        if (l) { l.qty += +dq.dataset.dq; if (l.qty < 1) bag = bag.filter(x => x !== l); save(); }
        return;
      }
      const rm = e.target.closest('[data-remove]');
      if (rm) { bag = bag.filter(x => x.key !== rm.dataset.remove); save(); return; }
      const ed = e.target.closest('[data-edit-line]');
      if (ed) { editLine(ed.dataset.editLine); return; }
      const ad = e.target.closest('[data-addon]');
      if (ad) { const p = BY_ID.get(ad.dataset.addon); if (p && !short([[p.variants[0].id, 1]])) add(p.id, p.variants[0].id); return; }
      if (e.target.closest('[data-checkout]')) checkout();
      if (e.target.closest('[data-login-go]')) goLogin();
    });
    const form = drawer.querySelector('form');
    form.addEventListener('change', e => {
      if (e.target.name === 'ship' || e.target.name === 'courier_city') paintShip();
      if (e.target.getAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid');
      paintSums();
    });
    form.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid'); });
    form.addEventListener('submit', e => { e.preventDefault(); checkout(); });
    paintShip();
  }
  /* Вошёл человек или нет: от этого зависит низ формы. На рабочем сайте ответ приходит чуть позже страницы */
  function paintWho() {
    const points = POINTS ? `<h3>Баллы</h3><label class="opt"><input type="checkbox" name="points"><span><b>Списать баллы</b><small>На счёте ${POINTS.balance.toLocaleString('ru-RU')} баллов. Можно оплатить до ${POINTS.limitPercent}% суммы</small></span></label>` : '';
    drawer.querySelector('.who-slot').innerHTML = loggedIn()
      ? `${points}<p class="call-line">Салон позвонит на <b>${esc(myPhone())}</b>, чтобы подтвердить заказ</p>`
      : `<div class="need-login"><b>${API?.inside() ? 'Подтвердите номер, чтобы оформить заказ' : 'Войдите, чтобы оформить заказ'}</b><span>${POINTS ? 'Заказ сохранится в кабинете, баллы начислятся сами. ' : 'Статус заказа будет виден в кабинете. '}Корзина и адрес не пропадут</span></div>`;
  }
  /* Показать только нужные поля для выбранного способа и подсказку под плитками */
  function paintShip() {
    const f = drawer.querySelector('form'), m = f.elements.namedItem('ship').value;
    const show = { courier_city: m === 'courier', city: PENDING.includes(m), postal: m === 'post', address: m !== 'pickup', comment: m !== 'pickup' };
    f.querySelectorAll('[data-f]').forEach(el => { el.hidden = !show[el.dataset.f]; });
    f.querySelector('[data-recipient]').hidden = m === 'pickup';
    f.elements.namedItem('address').placeholder = m === 'cdek' ? 'Адрес или пункт выдачи СДЭК' : 'Улица, дом, квартира';
    const sum = totals().sum;
    const info = {
      pickup: `<b>Каспийск, ул. Магомедали Магомеджанова, 3</b><span>Ежедневно 09:00–19:00 · оплата при получении</span><a href="${MAP}" target="_blank" rel="noopener">Как добраться</a>`,
      courier: `<b>${sum >= DELIVERY.freeFrom ? 'Доставка бесплатно' : `${money(DELIVERY.courier)}, бесплатно от ${money(DELIVERY.freeFrom)}`}</b><span>Время согласуем по телефону · оплата при получении</span>`,
      cdek: '<b>В любой город России</b><span>Стоимость, срок и оплату доставки салон согласует с вами до отправки</span>',
      post: '<b>В любой город России</b><span>Стоимость, срок и оплату доставки салон согласует с вами до отправки</span>'
    }[m];
    drawer.querySelector('.ship-info').innerHTML = info;
    drawer.querySelectorAll('[data-ship-price]').forEach(el => { el.textContent = shipPrice(el.dataset.shipPrice, sum); });
    store.set('stigma-ship', { ship: m, courier_city: f.elements.namedItem('courier_city').value, city: f.elements.namedItem('city').value });
  }
  function setStep(s) {
    if (s !== 'bag' && !bag.length && s !== 'done') s = 'bag';
    step = s;
    drawer.querySelector('.step-bag').hidden = s !== 'bag';
    drawer.querySelector('.checkout').hidden = s !== 'checkout';
    drawer.querySelector('.bag-done').hidden = s !== 'done';
    drawer.querySelector('.back').hidden = s !== 'checkout';
    drawer.querySelector('#bag-title').textContent = s === 'checkout' ? 'Оформление' : s === 'done' ? 'Заказ принят' : 'Корзина';
    const order = ['bag', 'checkout', 'done'];
    drawer.querySelectorAll('.bag-steps li').forEach(li => {
      const i = order.indexOf(li.dataset.s), k = order.indexOf(s);
      li.classList.toggle('on', i === k);
      li.classList.toggle('past', i < k);
    });
    drawer.querySelector('.bag-steps').hidden = !bag.length && s !== 'done';
    if (s === 'checkout') { paintShip(); askQuote(); }
    drawer.querySelector('.body').scrollTop = 0;
    if (s !== 'done') paintBag();
  }
  const ADDONS = ['addon-a1b763ac', 'addon-357ebcf8', 'addon-a2240886', 'addon-a20c8c10', 'addon-a24350c4', 'addon-a1f5f9d2'];
  function paintBag() {
    if (step === 'done') return;
    const lines = drawer.querySelector('.lines');
    const empty = !bag.length;
    if (empty && step !== 'bag') return setStep('bag');
    drawer.querySelector('footer').hidden = empty;
    drawer.querySelector('.bag-steps').hidden = empty;
    if (empty) {
      lines.innerHTML = `<div class="bag-empty"><p>В корзине пока пусто</p><a class="btn btn-gold" href="catalog.html">${FLAKE}Перейти в каталог</a></div>`;
      drawer.querySelector('.addons').innerHTML = '';
      return;
    }
    lines.innerHTML = bag.map(l => {
      const p = BY_ID.get(l.id), v = priceOf(p, l.vid);
      const sub = l.lens ? lineSub(l).slice(1) : lineSub(l);
      if (l.make) sub.push('Изготовление очков: стоимость согласуем');
      const ph = p.images?.length ? `<img src="${esc(thumb(p.images[0].src))}" alt="" decoding="async">` : p.group === 'lenses' ? '<img class="cover" src="lens.webp" alt="">' : `<span class="acc-ico">${accIcon(p.title)}</span>`;
      return `<div class="line"><div class="ph">${ph}</div>
        <div><b>${esc(title(p))}</b>${l.lens ? `<small class="ln-eye"><i>${L.EYE[l.lens.eye].code.replace(' + ', '+')}</i>${L.EYE[l.lens.eye].name}</small>` : ''}${sub.map(s => `<small${s === TO_ORDER ? ' class="ln-order"' : ''}>${esc(s)}</small>`).join('')}${l.lens ? `<button class="remove ln-edit" type="button" data-edit-line="${esc(l.key)}">Изменить</button>` : ''}</div>
        <div class="right"><strong>${money(v.price * l.qty)}</strong>
          <div class="qty"><button type="button" data-dq="-1" data-key="${esc(l.key)}" aria-label="Меньше">−</button><span>${l.qty}</span><button type="button" data-dq="1" data-key="${esc(l.key)}" aria-label="Больше">+</button></div>
          <button class="remove" type="button" data-remove="${esc(l.key)}">Удалить</button></div></div>`;
    }).join('');
    const has = g => bag.reduce((s, l) => s + (BY_ID.get(l.id)?.group === g ? l.qty : 0), 0);
    const needMake = has('frames') && (!API || has('lenses') > 1);
    const extra = [...(needMake ? [MAKE] : []), ...ADDONS].map(id => BY_ID.get(id)).filter(p => p && !isOut(p) && !bag.some(l => l.id === p.id)).slice(0, 5);
    drawer.querySelector('.addons').innerHTML = extra.length ? `<h3>Добавьте к заказу</h3><div class="row">${extra.map(p => `<button class="addon" type="button" data-addon="${esc(p.id)}"><img src="${esc(thumb(p.images[0].src))}" alt="" loading="lazy" decoding="async" width="560" height="350"><b>${esc(title(p))}</b><span>${money(p.variants[0].price)} · добавить</span></button>`).join('')}</div>` : '';
    if (step === 'checkout') { paintShip(); askQuote(); }
    paintSums();
  }
  function paintSums() {
    if (step === 'done' || !bag.length) return;
    const t = totals();
    const foot = drawer.querySelector('footer');
    if (step === 'bag') {
      foot.innerHTML = `
        <div class="sum"><span>Товары, ${count()} шт.</span><span>${money(t.sum + t.save)}</span></div>
        ${t.save ? `<div class="sum"><span>Скидка на сайте</span><span>−${money(t.save)}</span></div>` : ''}
        <div class="sum total"><span>Итого</span><span>${money(t.sum)}</span></div>
        <button class="btn btn-gold" type="button" data-step="checkout">${FLAKE}Оформить заказ</button>
        <p class="foot-hint">Дальше выберете: самовывоз, курьер, СДЭК или Почта России</p>`;
      return;
    }
    const shipText = t.pending ? 'согласуем' : t.shipCost ? money(t.shipCost) : 'бесплатно';
    foot.innerHTML = `
      <div class="sum"><span>Товары, ${count()} шт.</span><span>${money(t.sum)}</span></div>
      <div class="sum"><span>${SHIP[t.ship].name}</span><span>${shipText}</span></div>
      ${t.pts ? `<div class="sum"><span>Баллами</span><span>−${money(t.pts)}</span></div>` : ''}
      <div class="sum total"><span>${t.pending ? 'Итого без доставки' : 'Итого'}</span><span>${money(t.total)}</span></div>
      ${loggedIn()
        ? `<button class="btn btn-gold" type="button" data-checkout${quote?.error ? ' disabled' : ''}>${FLAKE}Подтвердить заказ</button>`
        : `<button class="btn btn-gold" type="button" data-login-go>${FLAKE}${API?.inside() ? 'Подтвердить номер' : 'Войти и продолжить'}</button>`}
      <p class="notice" role="alert"${quote?.error ? '' : ' hidden'}>${esc(quote?.error || '')}</p>`;
  }
  /* Рабочий сайт: сервер проверяет остатки и считает итог. По его итогу и оформляем */
  let quote = null, quoteFor = '';
  async function askQuote() {
    if (!API || !bag.length) return;
    const { bag: goods, recipes } = forServer(), sig = JSON.stringify([goods, recipes]);
    if (sig === quoteFor) return;
    quoteFor = sig;
    quote = null;
    let got;
    try { await API.ready; got = await API.call('quote', { bag: goods, recipes }); } catch (e) { got = { error: e.message }; }
    if (quoteFor !== sig) return;
    quote = got;
    if (got.error) quoteFor = ''; /* вернутся на этот шаг: спросим ещё раз */
    if (step === 'checkout') paintSums();
  }
  function checkout() {
    const f = drawer.querySelector('form'), el = n => f.elements.namedItem(n);
    const m = el('ship').value;
    const bad = [];
    const need = (n, ok) => { const i = el(n); if (!i.hidden && !ok(i.value.trim())) { bad.push(i); i.setAttribute('aria-invalid', 'true'); } };
    if (m !== 'pickup') need('address', v => v.length > 4);
    if (PENDING.includes(m)) need('city', v => v.length > 1);
    if (m === 'post') need('postal', v => /^\d{6}$/.test(v));
    if (m !== 'pickup') need('recipient', v => v.length > 1);
    const n = drawer.querySelector('.notice');
    if (bad.length) {
      n.hidden = false;
      n.textContent = 'Заполните отмеченные поля.';
      bad[0].focus();
      return;
    }
    if (!loggedIn()) return goLogin();
    const where = m === 'pickup' ? 'Каспийск, ул. Магомедали Магомеджанова, 3'
      : m === 'courier' ? `${el('courier_city').value}, ${el('address').value.trim()}`
      : [el('postal').value.trim(), el('city').value.trim(), el('address').value.trim()].filter(Boolean).join(', ');
    const recipient = m === 'pickup' ? profileName() : el('recipient').value.trim();
    if (API) {
      const delivery = m === 'pickup' ? { method: m } : {
        method: m, recipient, city: m === 'courier' ? el('courier_city').value : el('city').value.trim(),
        address: el('address').value.trim(), comment: el('comment').value.trim(), ...(m === 'post' ? { postal_code: el('postal').value.trim() } : {})
      };
      return sendOrder(m, delivery, where, recipient);
    }
    /*demo*/
    const t = totals();
    const no = store.get('stigma-demo-order-no', 1044);
    store.set('stigma-demo-order-no', no + 1);
    /* Заказ появится в кабинете, во вкладке «Заказы» (последние 10) */
    const orders = store.get('stigma-demo-orders', []);
    orders.unshift({
      no, date: Date.now(), total: t.total, pending: t.pending, pts: t.pts, ship: SHIP[m].name, where, recipient,
      fee: t.shipCost, lines: bag.map(l => { const p = BY_ID.get(l.id), v = priceOf(p, l.vid); return { title: title(p), sub: lineSub({ ...l, rx: null }).join(' · '), qty: l.qty, sum: v.price * l.qty, rx: l.rx || null }; })
    });
    store.set('stigma-demo-orders', orders.slice(0, 10));
    accepted(no, m, where, recipient, t.total, t.pending);
    /*/demo*/
  }
  /* Заказ уходит на сервер салона, оттуда в 1С и консультантам в MAX */
  let orderKey = '', orderFor = '', sending = false;
  async function sendOrder(m, delivery, where, recipient) {
    if (sending) return;
    const say = text => { const n = drawer.querySelector('footer .notice'); n.hidden = false; n.textContent = text; };
    const { bag: goods, recipes } = forServer(), body = { bag: goods, recipes, delivery }, sig = JSON.stringify(body);
    /* Один и тот же заказ идёт под одним ключом: если связь оборвалась, второй раз он не создастся */
    if (sig !== orderFor) { orderFor = sig; orderKey = crypto.randomUUID(); }
    const shown = Math.round(totals().sum * 100), btn = drawer.querySelector('[data-checkout]');
    sending = btn.disabled = true;
    try {
      const q = await API.call('checkout', body);
      if (q.total !== shown) {
        quote = q;
        paintSums();
        say('Цена обновилась. Проверьте итог и подтвердите ещё раз');
        return;
      }
      const o = await API.call('order', { key: orderKey, ...body, version: q.version });
      orderFor = quoteFor = '';
      quote = null;
      window.StigmaGoal?.('order');
      accepted(o.number, m, where, recipient, (q.payable_total ?? q.total) / 100, q.delivery.pending);
      API.refresh().catch(() => {});
    } catch (e) {
      if (e.status === 401) { await API.refresh().catch(() => {}); if (!loggedIn()) return goLogin(); }
      say(e.message);
    } finally {
      sending = false;
      const b = drawer.querySelector('[data-checkout]');
      if (b) b.disabled = !!quote?.error;
    }
  }
  function accepted(no, m, where, recipient, total, pending) {
    /* Заказанные контактные линзы запоминаем: в кабинете появится «Заказать снова» */
    const cl = bag.filter(l => l.lens && BY_ID.get(l.id).group === 'contacts');
    if (cl.length) store.set('stigma-my-lens', { id: cl[0].id, date: Date.now(), ...linesToState(cl.filter(l => l.id === cl[0].id)) });
    const done = drawer.querySelector('.bag-done');
    done.innerHTML = `<div class="done-ok">${SVG('<circle cx="12" cy="12" r="9.5"/><path d="m7.5 12.3 3 3 6-6.3"/>')}</div>
      <h3>Заказ SK-${+no} принят</h3>
      <p>${pending ? `Товары на ${money(total)}. Стоимость доставки салон согласует с вами до отправки.` : `К оплате при получении ${money(total)}.`}</p>
      <div class="done-card"><small>${SHIP[m].name}</small><b>${esc(where)}</b>${m !== 'pickup' ? `<small>Получатель: ${esc(recipient)}</small>` : ''}</div>
      <p>Салон позвонит на ${esc(myPhone())}, чтобы подтвердить заказ.</p>`
      + /*demo*/(API ? '' : '<span class="demo-flag">Демо: заказ никуда не отправлен</span>') + /*/demo*/`
      <button class="btn btn-gold" type="button" data-close>${FLAKE}Продолжить покупки</button>
      <a class="btn btn-line" href="account.html#orders">Заказ в кабинете</a>`;
    bag = [];
    store.set('stigma-bag', bag);
    paintCount();
    drawer.querySelector('footer').hidden = true;
    setStep('done');
  }
  function goLogin() {
    const f = drawer.querySelector('form').elements;
    const data = {};
    FIELDS.forEach(k => { const i = f.namedItem(k); if (i) data[k] = i.value; });
    data.from = location.pathname.split('/').pop() || 'index.html';
    try { sessionStorage.setItem(RESUME, JSON.stringify(data)); } catch { /* приватный режим */ }
    location.href = 'account.html';
  }
  function resumeCheckout() {
    let data = null;
    try { data = JSON.parse(sessionStorage.getItem(RESUME)); sessionStorage.removeItem(RESUME); } catch { /* нет данных */ }
    if (!data || !loggedIn() || !bag.length) return false;
    openBag();
    const f = drawer.querySelector('form').elements;
    FIELDS.forEach(k => {
      const i = f.namedItem(k);
      if (!i || data[k] == null || (k === 'recipient' && !data[k])) return;
      if (i instanceof RadioNodeList) { const r = [...i].find(x => x.value === data[k]); if (r) r.checked = true; } else i.value = data[k];
    });
    setStep('checkout');
    return true;
  }
  let bagFocus = null;
  function openBag() {
    if (!drawer) buildBag();
    setStep('bag');
    if (drawer.classList.contains('open')) return;
    bagFocus = document.activeElement;
    drawer.classList.add('open');
    lock(true);
    setTimeout(() => drawer.querySelector('.close').focus({ preventScroll: true }), 60);
  }
  function closeBag() {
    if (!drawer?.classList.contains('open')) return;
    drawer.classList.remove('open');
    lock(false);
    bagFocus?.focus?.({ preventScroll: true });
  }

  /* Клики по всему сайту */
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const h = e.target.closest('[data-fav]');
    if (h) { e.preventDefault(); toggleFav(h.dataset.fav); return; }
    const prod = e.target.closest('[data-product]');
    if (prod && BY_ID.has(prod.dataset.product)) { e.preventDefault(); openProduct(prod.dataset.product); return; }
    if (e.target.closest('[data-bag]')) { e.preventDefault(); openBag(); }
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('span[data-fav]')) { e.preventDefault(); toggleFav(e.target.dataset.fav); return; }
    if (e.key !== 'Escape') return;
    if (L.closePop()) return;
    if (modal?.classList.contains('open')) closeModal();
    else closeBag();
  });

  paintCount();
  /* Ссылки со старого сайта: из поиска, закладок и сообщений в MAX. Ведут туда же, куда вели раньше */
  const here = location.pathname.split('/').pop() || 'index.html';
  if (here !== 'account.html') {
    if (location.hash === '#account') location.replace('account.html');
    else if (/^#booking-(doctor|child|therapy)$/.test(location.hash)) location.replace('account.html' + location.hash);
  }
  window.addEventListener('DOMContentLoaded', () => {
    if (location.hash === '#cart') {
      history.replaceState(null, '', location.pathname + location.search);
      openBag();
    }
    const m = location.hash.match(/^#product-(.+)$/);
    if (m) openProduct(decodeURIComponent(m[1]));
    const q = new URLSearchParams(location.search);
    if (q.get('bag') === '1') {
      q.delete('bag');
      history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + location.hash);
      Promise.resolve(API?.ready).then(() => { if (!resumeCheckout()) openBag(); });
    }
  });

  /* Шапка: после входа вместо «Кабинет» имя и кружок с первой буквой, чтобы было видно, что вы в своём аккаунте */
  function paintAccount() {
    const inside = API ? API.inside() : loggedIn();
    /* Имени на сервере салона нет, поэтому на рабочем сайте в кружке первая буква почты */
    const name = profileName().trim() /*demo*/|| (API ? '' : 'Амина')/*/demo*/;
    const first = name.split(/\s+/)[0], mail = API?.state?.channels?.email || '';
    document.querySelectorAll('[data-acc]').forEach(a => {
      a.classList.toggle('is-in', inside);
      a.setAttribute('aria-label', inside && name ? `Личный кабинет: ${name}` : 'Личный кабинет');
      a.title = inside ? `Вы вошли${name ? ` как ${name}` : mail ? `: ${mail}` : ''}` : '';
      a.querySelector('[data-acc-ava]').textContent = inside ? (first[0] || mail[0] || '✓').toUpperCase() : '';
      a.querySelector('[data-acc-name]').textContent = inside && first ? first : 'Кабинет';
    });
  }
  paintAccount();
  /*demo*/
  /* Вошли или вышли в другой вкладке: шапка обновится и здесь */
  window.addEventListener('storage', e => { if (e.key === 'stigma-demo-auth' || e.key === 'stigma-demo-profile') paintAccount(); });
  /*/demo*/

  if (API) {
    const repaint = () => {
      refreshCards();
      if (drawer) { paintWho(); paintBag(); }
      if (modal?.classList.contains('open')) { paintNote(); paintPrice(); if (!cur.added) paintActions(false); }
    };
    document.addEventListener('stigma:account', () => { paintAccount(); reprice(); repaint(); });
    document.addEventListener('stigma:stock', repaint);
    /* Корзина с прежнего сайта: переносим один раз, чтобы у покупателей ничего не пропало */
    const OLD = 'stigma-kaspiysk-basket-v1', old = store.get(OLD, null);
    if (old && typeof old === 'object') {
      for (const [vid, n] of Object.entries(old)) {
        const x = VARIANT(vid);
        if (!x || !Number.isSafeInteger(n) || n < 1 || x.p.group === 'services') continue;
        const spec = specOf(x.p), lens = spec ? { eye: 'both', ...params(x.p, x.v) } : null;
        if (lens && spec.dia?.length === 1) lens.dia = spec.dia[0];
        add(x.p.id, vid, Math.min(n, 20), null, false, lens);
      }
      try { localStorage.removeItem(OLD); } catch { /* приватный режим */ }
    }
    /* Цены сервер берёт со страницы каталога. На других страницах сверяемся с ней, чтобы не показать старую цену */
    if (!document.getElementById('shop-data')) fetch('catalog.html', { cache: 'no-cache' }).then(r => (r.ok ? r.text() : '')).then(html => {
      const fresh = html && readPage(new DOMParser().parseFromString(html, 'text/html'));
      if (!fresh) return;
      for (const p of fresh) {
        const was = BY_ID.get(p.id);
        if (was) Object.assign(was, { title: p.title, description: p.description, variants: p.variants }); else { DATA.push(p); dress(p); }
      }
      bag = bag.filter(known);
      reprice();
      paintCount();
      repaint();
    }).catch(() => { /* останутся цены, с которыми собрана страница */ });
  }

  window.Stigma = { DATA, BY_ID, POINTS, money, esc, plural, store, loggedIn, card, title, kind, isKids, reveal, openProduct, openBag, paintAccount, FLAKE, thumb, rxLines, myLens, reorder, myPhone, params, VARIANT, toast: window.StigmaToast, favs: () => fav };
})();
