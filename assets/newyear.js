'use strict';
/* Новогодние эффекты: золотой снег, гирлянда, ветки с шарами, искры на кнопках. Работают только в новогоднем сезоне.
   Как устроено ради скорости: всё, что двигается, двигается только через transform и opacity
   (это делает видеокарта, страница не перерисовывается). Снег рисуется готовыми картинками-снежинками. */
(() => {
  if (document.documentElement.dataset.season !== 'newyear') return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nav = navigator;
  /* Слабый телефон: мало ядер или памяти, либо включена экономия трафика */
  let low = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 3 || !!(nav.connection && nav.connection.saveData);

  /* Гирлянда под шапкой: провод рисуется один раз, лампочки отдельные и мигают прозрачностью */
  const garland = document.querySelector('.garland');
  const colors = ['#F2C45A', '#FFF1C9', '#E0A93E', '#FFE29A'];
  let gw = 0;
  function drawGarland() {
    if (!garland) return;
    const w = garland.clientWidth, h = garland.clientHeight || 30;
    if (!w || w === gw) return;
    gw = w;
    /* Целое число волн по ширине: гирлянда симметрична, и крайняя лампочка не вылезает за экран */
    const k = h / 30, n = Math.round(w / (w < 720 ? 56 : 84)), step = w / n;
    let path = `M0 ${4 * k}`, bulbs = '';
    for (let i = 0; i < n; i++) {
      const x = i * step;
      path += ` Q${x + step / 2} ${26 * k} ${x + step} ${4 * k}`;
      const delay = (Math.random() * 2.4).toFixed(2);
      bulbs += `<i class="gb" style="left:${x + step / 2}px;top:${(13 * k).toFixed(1)}px;--c:${colors[i % colors.length]};animation-delay:-${delay}s"></i>`;
    }
    garland.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${path}"/></svg>${bulbs}`;
  }
  drawGarland();
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawGarland, 150); });

  /* Ветка ели: иголки рисуются один раз и больше не трогаются, шары висят поверх отдельными элементами и качаются.
     Одна и та же ветка слева и справа (справа отражена), поэтому края одинаковые */
  function sprig() {
    const pines = ['#1F3A2F', '#2B4D3D', '#3A6450'];
    const twig = (x0, y0, cx, cy, x1, y1, len) => {
      let s = `<path d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" stroke="#4A3A22" stroke-width="2.2" fill="none"/>`;
      const byColor = ['', '', ''];
      for (let t = 0.04; t < 1; t += 0.035) {
        const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
        const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
        const a = Math.atan2(dy, dx), l = len * (1 - t * 0.45);
        for (const side of [-1, 1]) {
          const b = a + side * 0.95;
          byColor[(Math.random() * 3) | 0] += `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + Math.cos(b) * l).toFixed(1)} ${(y + Math.sin(b) * l).toFixed(1)}`;
        }
      }
      /* Иголки одного цвета собраны в одну линию: три элемента вместо сотни */
      return s + byColor.map((d, i) => (d ? `<path d="${d}" stroke="${pines[i]}" stroke-width="2" stroke-linecap="round" fill="none"/>` : '')).join('');
    };
    const needles = twig(-10, 8, 120, -6, 250, 46, 20) + twig(60, 12, 80, 40, 120, 70, 14) + twig(150, 18, 175, 46, 200, 80, 12);
    const balls = [[92, 10, 70, 15, 'b1'], [168, 26, 120, 19, 'b2'], [228, 42, 40, 11, 'b3']]
      .map(([x, y, len, r, cls]) => `<i class="bb ${cls}" style="--x:${x};--y:${y};--len:${len};--r:${r}"></i>`).join('');
    const html = `<svg viewBox="0 0 260 300" aria-hidden="true">${needles}</svg>${balls}`;
    document.querySelectorAll('.hero-deco').forEach(el => { el.innerHTML = html; });
  }
  sprig();

  /* Искры, когда наводишь мышку на кнопку */
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || reduce) return;
    const btn = e.target.closest('.btn, .pill, .arrow');
    if (!btn || btn.contains(e.relatedTarget)) return;
    const r = btn.getBoundingClientRect();
    for (let i = 0; i < 9; i++) {
      const s = document.createElement('i');
      s.className = 'spark';
      const ang = Math.random() * Math.PI * 2, dist = 26 + Math.random() * 34;
      s.style.cssText = `position:absolute;--x:${r.left + scrollX + Math.random() * r.width}px;--y:${r.top + scrollY + Math.random() * r.height}px;--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist - 10}px;--s:${6 + Math.random() * 8}px;animation-delay:${i * 25}ms`;
      document.body.append(s);
      s.addEventListener('animationend', () => s.remove());
    }
  });

  /* Золотой снег на одном холсте */
  if (reduce) return;
  const cv = document.getElementById('snow');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const GOLD = 'rgb(183,140,62)';
  let W = 0, H = 0, dpr = 1, flakes = [];
  const sprites = new Map();

  /* Звёздочка рисуется один раз для каждого размера, потом только копируется */
  function starSprite(r) {
    const key = Math.round(r * 2) / 2;
    if (sprites.has(key)) return sprites.get(key);
    const size = Math.ceil(key * 4 + 4);
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(size * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.translate(size / 2, size / 2);
    g.strokeStyle = GOLD; g.lineWidth = 1.1; g.lineCap = 'round';
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      g.moveTo(0, 0); g.lineTo(0, -key * 2);
      g.moveTo(0, -key * 1.2); g.lineTo(-key * 0.5, -key * 1.6);
      g.moveTo(0, -key * 1.2); g.lineTo(key * 0.5, -key * 1.6);
      g.rotate(Math.PI / 3);
    }
    g.stroke();
    const s = { c, size };
    sprites.set(key, s);
    return s;
  }

  function make(anyY) {
    const big = Math.random() < .18;
    const f = {
      x: Math.random() * W, y: anyY ? Math.random() * H : -12,
      r: big ? 4 + Math.random() * 3 : 1 + Math.random() * 1.8,
      vy: .25 + Math.random() * .55, ph: Math.random() * 6.28, sw: .3 + Math.random() * .6,
      rot: Math.random() * 6.28, vr: (Math.random() - .5) * .01, a: big ? .45 + Math.random() * .25 : .25 + Math.random() * .35, big
    };
    if (big) f.spr = starSprite(f.r);
    return f;
  }

  /* Холст пересоздаётся только при смене ширины. На телефоне высота меняется при прокрутке
     (прячется адресная строка), поэтому холст сразу делаем с запасом по высоте */
  function resize() {
    const w = innerWidth, h = Math.max(innerHeight, document.documentElement.clientHeight) + 80;
    if (w === W && h <= H) return;
    const widthChanged = w !== W;
    W = w; H = Math.max(h, H);
    dpr = Math.min(devicePixelRatio || 1, low ? 1 : 1.5);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.height = H + 'px';
    if (widthChanged) sprites.clear();
    const want = Math.min(110, Math.round(W / 14));
    flakes = flakes.map(f => (f.big ? Object.assign(f, { spr: starSprite(f.r) }) : f));
    while (flakes.length < want) flakes.push(make(true));
    flakes.length = want;
  }

  let last = performance.now(), drawn = last, raf, frames = 0, slowSum = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    /* Слабым телефонам хватит 30 кадров в секунду: снег медленный, на глаз разницы нет */
    if (low && t - drawn < 30) return;
    const gap = t - last; last = t;
    const dt = Math.min(3, (t - drawn) / 16.7); drawn = t;
    /* Первые кадры идут во время загрузки, их не считаем. Потом 2 секунды смотрим: если меньше ~35 кадров в секунду, включаем лёгкий режим */
    frames++;
    if (frames > 90 && frames <= 210) { slowSum += gap; if (frames === 210 && slowSum / 120 > 28 && !low) { low = true; W = 0; resize(); } }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = GOLD;
    for (const f of flakes) {
      f.y += f.vy * dt; f.ph += .012 * dt; f.x += Math.sin(f.ph) * f.sw * dt; f.rot += f.vr * dt;
      if (f.y > H + 12) Object.assign(f, make(false));
      ctx.globalAlpha = f.a;
      if (f.big) {
        const c = Math.cos(f.rot) * dpr, s = Math.sin(f.rot) * dpr, h = f.spr.size / 2;
        ctx.setTransform(c, s, -s, c, f.x * dpr, f.y * dpr);
        ctx.drawImage(f.spr.c, -h, -h, f.spr.size, f.spr.size);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  resize();
  let rs;
  addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 120); });
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) { last = drawn = performance.now(); raf = requestAnimationFrame(frame); }
  });
  raf = requestAnimationFrame(frame);
})();
