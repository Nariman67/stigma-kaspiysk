'use strict';
/* Выбор линз по рецепту: одинаковые или свои для каждого глаза.
   Один и тот же блок работает для контактных линз, очковых линз и рецепта к оправе.
   Новая линза (в том числе при астигматизме или мультифокальная) добавляется одной записью в SPEC: цилиндр, ось и аддидация появятся сами. */
window.StigmaLens = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
  const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

  /* Размеры и характеристики с сайтов производителей (проверено 12.12.2026).
     ACUVUE OASYS: jnjvisionpro.com. SILVER ONCE: материал stenfilcon A 54% указан на упаковке, размеры взяты по MyDay
     из того же материала (coopervision.com). Салону сверить с коробкой. */
  const SPEC = {
    'acuvue-oasys-6': {
      fields: ['sph', 'bc', 'dia'],
      sph: [...range(-12, -6.5, .5), ...range(-6, -.5, .25), ...range(.5, 6, .25), ...range(6.5, 8, .5)],
      bc: [8.4, 8.8], dia: [14],
      pack: 6, days: 14, chips: ['6 линз', 'Замена раз в 2 недели', 'УФ-защита'],
      table: [['Срок замены', '2 недели'], ['В упаковке', '6 линз'], ['Материал', 'Силикон-гидрогель'], ['Влаги', '38%'], ['Кислород, Dk/t', '147'], ['Режим', 'Дневной'], ['УФ-защита', 'Есть'], ['Производитель', 'Johnson & Johnson']]
    },
    'silver-once-30': {
      fields: ['sph', 'bc', 'dia'],
      sph: [...range(-12, -6.5, .5), ...range(-6, -.25, .25), ...range(.25, 5, .25), ...range(5.5, 8, .5)],
      bc: [8.4], dia: [14.2],
      pack: 30, days: 1, chips: ['30 линз', 'Новая пара каждый день', 'УФ-защита'],
      table: [['Срок замены', '1 день'], ['В упаковке', '30 линз'], ['Материал', 'Силикон-гидрогель'], ['Влаги', '54%'], ['Кислород, Dk/t', '100'], ['Режим', 'Дневной'], ['УФ-защита', 'Есть'], ['Производитель', 'CooperVision']]
    }
  };
  /* Рецепт на очки: к оправе */
  const GLASSES = {
    fields: ['sph', 'cyl', 'ax'],
    sph: range(-12, 8, .25), cyl: range(-6, 6, .25), ax: 'dial'
  };

  const ART = {
    sph: '<path d="M12 6q7 16 0 32h14q-7-16 0-32z"/><path d="M60 6q-12 16 0 32q12-16 0-32z"/><path d="M14 44h10M55 44h10M60 41v6" stroke-width="1.6"/>',
    cyl: '<circle cx="22" cy="25" r="14"/><ellipse cx="60" cy="25" rx="11" ry="16"/><path d="M38 25h6M41.500 22l3 3-3 3" stroke-width="1.6"/>',
    ax: '<path d="M8 38a32 32 0 0 1 64 0z"/><path d="M40 38L62 16"/><path d="M50 38a10 10 0 0 0-3-7" stroke-width="1.6"/>',
    add: '<path d="M14 8h24v32H14z"/><path d="M14 27h24"/><path d="M52 18h16M60 10v16" />',
    bc: '<path d="M10 36Q40-6 70 36"/><path d="M18 40Q40 14 62 40" stroke-dasharray="3 4"/><path d="M40 15v20M37 32l3 3 3-3" stroke-width="1.6"/>',
    dia: '<circle cx="40" cy="25" r="20"/><path d="M20 25h40M24 21l-4 4 4 4M56 21l4 4-4 4" stroke-width="1.6"/>',
    pd: '<circle cx="20" cy="18" r="10"/><circle cx="60" cy="18" r="10"/><path d="M20 38h40M24 34l-4 4 4 4M56 34l4 4-4 4" stroke-width="1.6"/>'
  };
  const FIELDS = {
    sph: { name: 'Сфера', acc: 'сферу', abbr: 'SPH', tip: 'Сила линзы в диоптриях. Минус при близорукости, плюс при дальнозоркости.' },
    cyl: { name: 'Цилиндр', acc: 'цилиндр', abbr: 'CYL', tip: 'Поправка при астигматизме. Если в рецепте прочерк, оставьте 0,00.' },
    ax: { name: 'Ось', acc: 'ось', abbr: 'AX', tip: 'Угол цилиндра от 0° до 180°. В рецепте стоит сразу после цилиндра.' },
    add: { name: 'Аддидация', acc: 'аддидацию', abbr: 'ADD', tip: 'Прибавка для чтения у мультифокальных линз.' },
    bc: { name: 'Радиус', acc: 'радиус', abbr: 'BC', tip: 'Насколько изогнута линза. Чем меньше число, тем круче изгиб.' },
    dia: { name: 'Диаметр', acc: 'диаметр', abbr: 'DIA', tip: 'Ширина линзы от края до края в миллиметрах.' },
    pd: { name: 'Между зрачками', acc: 'расстояние', abbr: 'PD', tip: 'Расстояние между зрачками в миллиметрах. Не знаете? Измерим в салоне.' }
  };
  const EYE = {
    od: { name: 'Правый глаз', gen: 'правого глаза', code: 'OD' },
    os: { name: 'Левый глаз', gen: 'левого глаза', code: 'OS' },
    both: { name: 'Оба глаза', gen: 'обоих глаз', code: 'OD + OS' }
  };

  /* −1,75 · +2,00 · 8,4 · 90° */
  function fmt(f, v) {
    if (v == null || v === '') return '';
    const n = typeof v === 'number' ? v : Number(String(v).trim().replace('−', '-').replace(',', '.').replace('°', ''));
    if (!Number.isFinite(n)) return String(v);
    if (f === 'ax') return `${n}°`;
    if (f === 'pd') return `${n} мм`;
    if (f === 'bc' || f === 'dia') return n >= 20 ? String(n) : n.toFixed(1).replace('.', ',');
    return (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n).toFixed(2).replace('.', ',');
  }
  const ORDER = ['sph', 'cyl', 'ax', 'add', 'bc', 'dia'];
  const text = e => ORDER.filter(f => e[f] != null && !(f === 'cyl' && !e.cyl) && !(f === 'ax' && !e.cyl)).map(f => `${FIELDS[f].abbr} ${fmt(f, e[f])}`).join(' · ');

  /* Насколько хватит линз: считаем по глазу, у которого закончатся раньше */
  function lastDays(spec, items) {
    const d = items.filter(i => i.qty > 0).map(i => spec.pack * i.qty / (i.eye === 'both' ? 2 : 1) * spec.days);
    return d.length ? Math.min(...d) : 0;
  }
  function lastText(spec, items) {
    const d = Math.floor(lastDays(spec, items));
    if (!d) return '';
    if (spec.days < 7) return `${d} ${plural(d, 'день', 'дня', 'дней')}`;
    const w = Math.floor(d / 7);
    return `${w} ${plural(w, 'неделю', 'недели', 'недель')}`;
  }

  const eyeSvg = t => `<svg class="lp-ico" viewBox="0 0 72 44" aria-hidden="true"><path class="lid" d="M3 22C13 7 25 2 36 2s23 5 33 20C59 37 47 42 36 42S13 37 3 22z"/><circle class="iris" cx="36" cy="22" r="14"/><text x="36" y="26.600" text-anchor="middle">${t}</text></svg>`;
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  /* ---------- Окошко со всеми значениями ---------- */
  let pop = null, popBack = null;
  function closePop() {
    if (!pop) return false;
    pop.remove(); pop = null;
    const b = popBack; popBack = null;
    b?.();
    return true;
  }
  function openPop(o) {
    closePop();
    popBack = o.back;
    pop = document.createElement('div');
    pop.className = 'lp-pop';
    const F = FIELDS[o.f];
    pop.innerHTML = `<div class="lp-win" role="dialog" aria-modal="true" aria-label="${esc(F.name)}${o.sub ? ', ' + esc(o.sub) : ''}">
      <header><span class="lp-win-t"><b>${esc(F.name)}</b><small>${esc([o.sub, F.abbr].filter(Boolean).join(' · '))}</small></span><button class="close" type="button" data-x aria-label="Закрыть">${X}</button></header>
      <div class="lp-win-b"></div></div>`;
    document.body.append(pop);
    const body = pop.querySelector('.lp-win-b');
    const pick = v => { const cb = o.onPick; cb(v); closePop(); };
    pop.addEventListener('click', e => {
      if (e.target === pop || e.target.closest('[data-x]')) return closePop();
      const b = e.target.closest('[data-v]');
      if (b) pick(Number(b.dataset.v));
    });
    /* Tab не уходит за окошко */
    pop.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const all = [...pop.querySelectorAll('button,input')].filter(x => x.offsetParent);
      const first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    if (o.values === 'dial') {
      let a = o.value ?? 90;
      const ticks = range(0, 180, 15).map(t => { const r = t * Math.PI / 180, l = t % 45 ? 92 : 86; return `<path d="M${120 + Math.cos(r) * 100} ${112 - Math.sin(r) * 100}L${120 + Math.cos(r) * l} ${112 - Math.sin(r) * l}"/>`; }).join('');
      body.innerHTML = `<svg class="lp-dial" viewBox="0 0 240 124" aria-hidden="true"><path class="arc" d="M20 112a100 100 0 0 1 200 0z"/><g class="ticks">${ticks}</g><g class="hand"><path d="M120 112H212"/><circle cx="212" cy="112" r="7"/></g><circle class="hub" cx="120" cy="112" r="6"/></svg>
        <div class="lp-step big"><button type="button" data-a="-1" aria-label="Меньше">−</button><output>${a}°</output><button type="button" data-a="1" aria-label="Больше">+</button></div>
        <input class="lp-range" type="range" min="0" max="180" step="1" value="${a}" aria-label="Ось в градусах">
        <button class="btn btn-gold" type="button" data-ok>Готово</button>`;
      const hand = body.querySelector('.hand'), out = body.querySelector('output'), rg = body.querySelector('input');
      const paint = () => { hand.style.transform = `rotate(${-a}deg)`; out.textContent = `${a}°`; rg.value = a; };
      body.addEventListener('click', e => {
        const s = e.target.closest('[data-a]');
        if (s) { a = Math.min(180, Math.max(0, a + Number(s.dataset.a))); paint(); }
        if (e.target.closest('[data-ok]')) pick(a);
      });
      rg.addEventListener('input', () => { a = Number(rg.value); paint(); });
      const dial = body.querySelector('.lp-dial');
      const drag = e => {
        const r = dial.getBoundingClientRect(), k = 240 / r.width;
        const x = (e.clientX - r.left) * k - 120, y = 112 - (e.clientY - r.top) * k;
        a = Math.round(Math.min(180, Math.max(0, y < 0 ? (x < 0 ? 180 : 0) : Math.atan2(y, x) * 180 / Math.PI))); paint();
      };
      dial.addEventListener('pointerdown', e => { dial.setPointerCapture(e.pointerId); drag(e); });
      dial.addEventListener('pointermove', e => { if (e.buttons) drag(e); });
      paint();
      rg.focus({ preventScroll: true });
      return;
    }

    const neg = o.values.filter(v => v < 0).reverse(), pos = o.values.filter(v => v > 0), zero = o.values.includes(0);
    const signed = o.f === 'sph' || o.f === 'cyl';
    let sign = o.value > 0 ? 1 : -1;
    if (!neg.length) sign = 1;
    const anyStock = o.stock && o.values.some(v => o.stock(v)), allStock = o.stock && o.values.every(v => o.stock(v));
    const draw = () => {
      const list = signed ? (sign < 0 ? neg : pos) : o.values;
      /* Четыре столбца: ,00 ,25 ,50 ,75. Нужное число всегда на своём месте */
      const step = signed && list.length ? Math.round((Math.abs(list[0]) % 1) / .25) : 0;
      body.innerHTML = `${signed && neg.length && pos.length ? `<div class="lp-sign"><button type="button" data-s="-1" aria-pressed="${sign < 0}"><b>Минус</b>${o.f === 'sph' ? '<small>близорукость</small>' : ''}</button><button type="button" data-s="1" aria-pressed="${sign > 0}"><b>Плюс</b>${o.f === 'sph' ? '<small>дальнозоркость</small>' : ''}</button></div>` : ''}
        ${signed && zero ? `<button class="lp-zero" type="button" data-v="0" aria-pressed="${o.value === 0}">0,00<small>${o.f === 'cyl' ? 'астигматизма нет' : 'коррекция не нужна'}</small></button>` : ''}
        <div class="lp-grid">${list.map((v, i) => `<button type="button" data-v="${v}" aria-pressed="${o.value === v}"${!i && step ? ` style="grid-column-start:${step + 1}"` : ''}${anyStock && !allStock && o.stock(v) ? ' class="has"' : ''}>${fmt(o.f, v).replace(' мм', '')}</button>`).join('')}</div>
        ${anyStock && !allStock ? '<p class="lp-legend"><i></i>есть в салоне, остальные под заказ</p>' : ''}`;
    };
    draw();
    body.addEventListener('click', e => { const s = e.target.closest('[data-s]'); if (s) { sign = Number(s.dataset.s); draw(); body.querySelector(`[data-s="${sign}"]`).focus(); } });
    const now = body.querySelector('[data-v][aria-pressed="true"]');
    now?.scrollIntoView({ block: 'center' });
    (now || body.querySelector('button')).focus({ preventScroll: true });
  }

  /* ---------- Блок с карточками глаз ----------
     opt: spec, toggle (переключатель «одинаковые / разные»), qty (счётчик на каждый глаз), pair (очковые линзы: сразу две),
          unit ([упаковка, упаковки, упаковок]), stock(eye) → есть ли в салоне, saved (прошлые параметры), onChange */
  function mount(root, opt) {
    const { spec, toggle = true, qty = true, pair = false, unit = ['упаковка', 'упаковки', 'упаковок'] } = opt;
    const blank = () => { const e = { qty: 1 }; for (const f of spec.fields) if (Array.isArray(spec[f]) && spec[f].length === 1) e[f] = spec[f][0]; if (spec.fields.includes('cyl')) e.cyl = 0; return e; };
    const st = { mode: toggle ? 'same' : 'diff', eyes: { both: blank(), od: blank(), os: blank() } };
    if (pair) st.eyes.both.qty = 2;
    let tip = '', last = '', bad = new Set(), saved = opt.saved || null;

    const keys = () => (st.mode === 'same' ? ['both'] : ['od', 'os']);
    const opts = (f, e) => (typeof spec[f] === 'function' ? spec[f](e) : spec[f]);
    const fieldsOf = e => spec.fields.filter(f => !(f === 'ax' && !e.cyl) && !(f === 'cyl' && spec.autoCyl && !e.cyl));
    const ready = e => fieldsOf(e).every(f => e[f] != null);
    const items = () => keys().map(k => ({ eye: k, ...st.eyes[k] }));

    root.classList.add('lp');
    root.classList.add('ym-hide-content', 'ym-disable-keys'); /* рецепт не попадает в записи Метрики */
    root.innerHTML = `<div class="lp-top"></div><div class="lp-main"></div><p class="lp-hint" aria-live="polite"></p>
      <details class="lp-paper"><summary>Где это в рецепте</summary><div class="lp-sheet">
        <p class="lp-sheet-t">${esc(opt.paperTitle || 'Рецепт на контактные линзы')}</p>
        <table><thead></thead><tbody></tbody></table>
        <p class="lp-sheet-n">OD правый глаз, OS левый глаз. ${esc(opt.paperNote || '')}</p></div></details>`;
    const top = root.querySelector('.lp-top'), main = root.querySelector('.lp-main'), hint = root.querySelector('.lp-hint'), paper = root.querySelector('.lp-paper');

    function row(k, f) {
      const e = st.eyes[k], F = FIELDS[f], vals = opts(f, e), v = e[f], id = `${k}-${f}`;
      let ctl;
      if (Array.isArray(vals) && vals.length === 1) ctl = `<span class="lp-fix">${fmt(f, vals[0])}</span>`;
      else if (Array.isArray(vals) && vals.length <= 3) ctl = `<span class="lp-chips">${vals.map(x => `<button type="button" data-k="${id}-${x}" data-set="${x}" data-eye="${k}" data-f="${f}" aria-pressed="${v === x}">${fmt(f, x)}</button>`).join('')}</span>`;
      else ctl = `<span class="lp-step"><button type="button" data-k="${id}-m" data-d="-1" data-eye="${k}" data-f="${f}" aria-label="${F.name}, ${EYE[k].name}: шаг в минус">−</button><button class="lp-val${v == null ? ' none' : ''}${last === id ? ' tick' : ''}" type="button" data-k="${id}" data-open data-eye="${k}" data-f="${f}" aria-label="${F.name}, ${EYE[k].name}: ${v == null ? 'выбрать' : fmt(f, v)}">${v == null ? 'Выбрать' : fmt(f, v)}</button><button type="button" data-k="${id}-p" data-d="1" data-eye="${k}" data-f="${f}" aria-label="${F.name}, ${EYE[k].name}: шаг в плюс">+</button></span>`;
      return `<div class="lp-row${bad.has(id) ? ' bad' : ''}" data-row="${id}"><span class="lp-lab"><b>${F.name}</b><small>${F.abbr}</small><button class="lp-q" type="button" data-k="${id}-q" data-tip="${id}" aria-expanded="${tip === id}" aria-label="Что такое ${F.name.toLowerCase()}">?</button></span>${ctl}
        ${tip === id ? `<p class="lp-tip"><svg viewBox="0 0 80 50" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[f]}</svg><span>${F.tip}</span></p>` : ''}</div>`;
    }
    function card(k) {
      const e = st.eyes[k], E = EYE[k], off = qty && !e.qty, done = ready(e);
      const has = done && opt.stock ? opt.stock(e) : null;
      return `<section class="lp-eye${off ? ' off' : ''}${done && !off ? ' done' : ''}" aria-label="${E.name}">
        <header>${k === 'both' ? eyeSvg('OD') + eyeSvg('OS') : eyeSvg(E.code)}<b>${E.name}</b></header>
        ${off ? '<p class="lp-off">Линзы для этого глаза не берём</p>' : fieldsOf(e).map(f => row(k, f)).join('')}
        ${qty ? `<div class="lp-row lp-qty"><span class="lp-lab"><b>${pair ? 'Линз' : 'Упаковок'}</b></span><span class="lp-step"><button type="button" data-k="${k}-qm" data-n="-1" data-eye="${k}" aria-label="Меньше">−</button><output>${e.qty}</output><button type="button" data-k="${k}-qp" data-n="1" data-eye="${k}" aria-label="Больше">+</button></span></div>` : ''}
        ${opt.stock ? `<p class="lp-stock${off || has === null ? '' : has ? ' is-yes' : ' is-ord'}">${off ? '&nbsp;' : has === null ? 'Выберите параметры' : has ? 'Есть в салоне' : 'Под заказ'}</p>` : ''}
      </section>`;
    }
    function paint() {
      const back = root.contains(document.activeElement) ? document.activeElement.dataset.k : null;
      const s = saved && (saved.mode === 'same' ? `оба ${fmt('sph', saved.both?.sph)}` : `OD ${fmt('sph', saved.od?.sph) || '—'}, OS ${fmt('sph', saved.os?.sph) || '—'}`);
      top.innerHTML = `${toggle ? `<div class="lp-mode" role="group" aria-label="Какие линзы нужны"><button type="button" data-k="m-same" data-mode="same" aria-pressed="${st.mode === 'same'}">Одинаковые<small>на оба глаза</small></button><button type="button" data-k="m-diff" data-mode="diff" aria-pressed="${st.mode === 'diff'}">Разные<small>свои на каждый глаз</small></button></div>` : ''}
        ${s ? `<button class="lp-saved" type="button" data-k="saved" data-saved><b>Подставить мои параметры</b><small>${esc(s)}</small></button>` : ''}`;
      const od = st.eyes.od, os = st.eyes.os;
      const copy = st.mode === 'diff' && ready(od) && (!qty || od.qty) && spec.fields.some(f => od[f] !== os[f]);
      main.className = `lp-main ${st.mode}`;
      main.innerHTML = keys().map(card).join('') + (copy ? '<button class="lp-copy" type="button" data-k="copy" data-copy>Левый такой же, как правый</button>' : '');
      const line = opt.hint ? opt.hint(api.value()) : '';
      hint.textContent = line; hint.hidden = !line;
      const cols = spec.fields.filter(f => f !== 'cyl' || !spec.autoCyl || od.cyl || os.cyl || st.eyes.both.cyl).filter(f => f !== 'ax' || !spec.autoCyl || od.cyl || os.cyl || st.eyes.both.cyl);
      paper.querySelector('thead').innerHTML = `<tr><td></td>${cols.map(f => `<th scope="col">${FIELDS[f].abbr}<small>${FIELDS[f].name}</small></th>`).join('')}</tr>`;
      paper.querySelector('tbody').innerHTML = ['od', 'os'].map(k => { const src = st.mode === 'same' ? 'both' : k, e = st.eyes[src]; return `<tr><th scope="row">${EYE[k].code}</th>${cols.map(f => `<td class="${last === `${src}-${f}` ? 'now' : ''}">${(f === 'ax' && !e.cyl) || (qty && !e.qty) ? '—' : fmt(f, e[f]) || '?'}</td>`).join('')}</tr>`; }).join('');
      if (back) root.querySelector(`[data-k="${CSS.escape(back)}"]`)?.focus({ preventScroll: true });
    }
    function changed() { paint(); opt.onChange?.(api.value()); }
    function set(k, f, v) {
      const e = st.eyes[k];
      e[f] = v;
      if (f === 'cyl' && !v) delete e.ax;
      spec.sync?.(e);
      last = `${k}-${f}`; bad.delete(last);
      changed();
    }
    function choose(k, f) {
      const e = st.eyes[k];
      openPop({
        f, sub: EYE[k].name, values: opts(f, e), value: e[f], stock: opt.stock ? v => opt.stock({ ...e, [f]: v }) === true : null,
        onPick: v => set(k, f, v),
        back: () => root.querySelector(`[data-k="${k}-${f}"]`)?.focus({ preventScroll: true })
      });
    }
    function load(d, keepQty = true) {
      st.mode = toggle ? d.mode : 'diff';
      for (const k of keys()) {
        const src = d[k]; if (!src) { if (qty) st.eyes[k].qty = 0; continue; }
        const e = blank();
        for (const f of spec.fields) { const o = opts(f, e); if (src[f] != null && (o === 'dial' || o?.includes(src[f]))) e[f] = src[f]; }
        e.qty = keepQty && src.qty != null ? src.qty : (pair && k === 'both' ? 2 : 1);
        spec.sync?.(e);
        st.eyes[k] = e;
      }
      last = ''; bad.clear();
    }

    root.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      const { eye: k, f } = b.dataset;
      if (b.dataset.mode) {
        if (b.dataset.mode === st.mode) return;
        const { both, od, os } = st.eyes;
        if (b.dataset.mode === 'diff') { const q = Math.max(1, Math.ceil(both.qty / 2)); st.eyes.od = { ...both, qty: q }; st.eyes.os = { ...both, qty: q }; }
        else { const from = ready(od) && od.qty ? od : ready(os) && os.qty ? os : od; st.eyes.both = { ...from, qty: Math.min(20, Math.max(pair ? 2 : 1, od.qty + os.qty)) }; }
        st.mode = b.dataset.mode; bad.clear(); last = '';
        return changed();
      }
      if ('saved' in b.dataset) { load(saved); saved = null; return changed(); }
      if ('copy' in b.dataset) { st.eyes.os = { ...st.eyes.od, qty: st.eyes.os.qty || 1 }; bad.clear(); last = ''; return changed(); }
      if (b.dataset.tip) { tip = tip === b.dataset.tip ? '' : b.dataset.tip; return paint(); }
      if (b.dataset.n) { const x = st.eyes[k]; x.qty = Math.min(20, Math.max(st.mode === 'diff' ? 0 : 1, x.qty + Number(b.dataset.n))); if (!x.qty) for (const i of [...bad]) if (i.startsWith(k + '-')) bad.delete(i); return changed(); }
      if (b.dataset.set) return set(k, f, Number(b.dataset.set));
      if ('open' in b.dataset) return choose(k, f);
      if (b.dataset.d) {
        const cur = st.eyes[k][f], list = opts(f, st.eyes[k]);
        if (cur == null) return choose(k, f);
        if (list === 'dial') return set(k, f, Math.min(180, Math.max(0, cur + Number(b.dataset.d) * 5)));
        const i = list.indexOf(cur) + Number(b.dataset.d);
        if (list[i] != null) set(k, f, list[i]);
      }
    };

    const api = {
      value() { const it = items(); return { mode: st.mode, items: it.filter(i => !qty || i.qty > 0), any: it.some(i => i.sph != null), ready: it.every(i => (qty && !i.qty) || ready(i)) }; },
      /* Что сохранить, чтобы потом повторить */
      dump() { return st.mode === 'same' ? { mode: 'same', both: { ...st.eyes.both } } : { mode: 'diff', od: st.eyes.od.qty || !qty ? { ...st.eyes.od } : null, os: st.eyes.os.qty || !qty ? { ...st.eyes.os } : null }; },
      load(d) { load(d); saved = null; changed(); },
      /* Проверка перед корзиной: подсвечивает пустые строки, возвращает понятную подсказку */
      check() {
        const it = items();
        if (qty && it.every(i => !i.qty)) return 'Добавьте хотя бы одну упаковку.';
        bad = new Set();
        for (const i of it) if (!qty || i.qty) for (const f of fieldsOf(i)) if (i[f] == null) bad.add(`${i.eye}-${f}`);
        if (!bad.size) return '';
        paint();
        const [k, f] = [...bad][0].split('-');
        const el = root.querySelector(`[data-row="${k}-${f}"]`);
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el.querySelector('.lp-val, .lp-chips button')?.focus({ preventScroll: true });
        return `Выберите ${FIELDS[f].acc} для ${EYE[k].gen}.`;
      }
    };
    paint();
    return api;
  }

  return { SPEC, GLASSES, FIELDS, EYE, ORDER, fmt, text, range, mount, openPop, closePop, lastDays, lastText, isOpen: () => !!pop };
})();
