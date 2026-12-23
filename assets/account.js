'use strict';
/* Личный кабинет (демо): вход по номеру и коду из СМС, а также через MAX, Яндекс ID и почту.
   Новый номер сразу становится кабинетом: спрашиваем имя и согласие, отдельной регистрации нет.
   Дальше карта баллов со штрихкодом, история, заказы, заявки на приём, профиль.
   На рабочем сайте данные придут из кабинета сайта и из 1С салона. */
(() => {
  const S = window.Stigma;
  const auth = document.getElementById('auth');
  const cab = document.getElementById('cabinet');
  if (!S || !auth || !cab) return;
  const title = document.getElementById('cab-title');
  const lead = document.getElementById('cab-lead');
  const brow = document.getElementById('cab-brow');
  const PANES = ['overview', 'points', 'orders', 'bookings', 'profile'];
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* Лимит списания баллов берётся из одной настройки */
  $$('[data-limit-text]').forEach(el => { el.textContent = `до ${S.POINTS.limitPercent}%`; });

  /* Штрихкод для кассы: рисуется из номера карты */
  const bc = $('[data-barcode]');
  if (bc) {
    const digits = ($('[data-card-no]')?.textContent || '').replace(/\D/g, '');
    let x = 6, bars = '';
    const put = (w, dark) => { if (dark) bars += `<rect x="${x}" y="0" width="${w}" height="80" fill="#22201C"/>`; x += w; };
    put(2, 1); put(2, 0); put(2, 1); put(2, 0);
    for (const d of digits) {
      const n = +d;
      put(1 + (n % 3), 1); put(1 + ((n + 1) % 2), 0); put(1 + ((n * 7) % 4 === 0 ? 2 : 1), 1); put(2 + (n % 2), 0);
      put(1 + ((n + 2) % 3), 1); put(1 + (n % 2), 0);
    }
    put(2, 1); put(2, 0); put(2, 1);
    bc.setAttribute('viewBox', `0 0 ${x + 6} 80`);
    bc.innerHTML = bars;
  }

  /* ---------- Вход ---------- */
  const authNote = $('[data-auth-note]', auth);
  const authTitle = $('[data-auth-title]', auth);
  const authErr = $('.auth-error', auth);
  const demoText = $('[data-demo-text]', auth);
  const mail = $('#auth-mail', auth);
  const phone = $('#auth-phone', auth);
  const maxPhone = $('#max-phone', auth);
  const code = $('.code-input', auth);
  const cells = $('.code-cells', auth);
  const newName = $('#new-name', auth);
  const VIA = { sms: 'вход по СМС', max: 'вход через MAX', yandex: 'вход с Яндекс ID', mail: 'вход по почте' };
  const WAIT = 60; /* секунд до повторной отправки */
  let via = 'sms', who = '', digits = '', codeLen = 4, clock = 0;
  let pick = null; /* выбранные услуга и время, пока человек подтверждает номер */

  const TITLES = { start: 'Вход или регистрация', phone: 'Вход через MAX', mail: 'Вход по почте', code: 'Введите код', new: 'Почти готово' };
  function authStep(name) {
    $$('.auth-step', auth).forEach(s => { s.hidden = s.dataset.step !== name; });
    authTitle.textContent = pick && name === 'start' ? 'Ваш номер телефона' : TITLES[name];
    authErr.hidden = true;
    demoText.textContent = name === 'code' ? 'Демо: подойдут любые цифры' : name === 'new' ? (pick ? 'Демо: заявка никуда не уйдёт' : 'Демо: откроется пример кабинета') : 'Демо: код придёт в уведомлении сбоку';
    if (name !== 'code') clearInterval(clock);
    const focus = { phone: maxPhone, mail, code, new: newName }[name];
    if (focus && !focus.hidden) setTimeout(() => focus.focus(), 50);
  }
  function fail(text, el) {
    authErr.hidden = false;
    authErr.textContent = text;
    if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
  }

  /* Номер: +7 уже стоит перед полем, поэтому «+7 928…» и «8 928…» превращаем в 10 цифр и сразу разбиваем на группы */
  const phoneDigits = v => v.replace(/\D/g, '').replace(/^[78]+/, '').slice(0, 10);
  const phoneText = d => [d.slice(0, 3), [d.slice(3, 6), d.slice(6, 8), d.slice(8)].filter(Boolean).join('‑')].filter(Boolean).join(' ');
  function typePhone(el) {
    if (el.selectionStart === el.value.length) el.value = phoneText(phoneDigits(el.value));
  }
  function readPhone(el) {
    digits = phoneDigits(el.value);
    if (/^9\d{9}$/.test(digits)) { el.value = phoneText(digits); who = 'phone:' + digits; return true; }
    fail('Номер из 10 цифр, начинается с 9', el);
    return false;
  }

  /* Код: одно настоящее поле, поверх него клетки. Так работают вставка и подсказка кода с клавиатуры телефона */
  function paintCells() {
    const on = document.activeElement === code;
    cells.innerHTML = Array.from({ length: codeLen }, (_, i) => `<i class="${code.value[i] ? 'full' : ''}${on && i === Math.min(code.value.length, codeLen - 1) ? ' now' : ''}">${code.value[i] || ''}</i>`).join('');
  }
  /* Демо: вместо настоящей СМС код приходит уведомлением сбоку. На рабочем сайте этот кусок убрать */
  let codeToast = null, codeTimer = 0;
  function demoCode() {
    clearTimeout(codeTimer);
    codeToast?.close();
    codeTimer = setTimeout(() => {
      if (code.closest('.auth-step').hidden) return;
      const value = Array.from({ length: codeLen }, (_, i) => i ? Math.floor(Math.random() * 10) : 1 + Math.floor(Math.random() * 9)).join('');
      codeToast = S.toast({
        icon: via === 'mail' ? 'check' : 'sms',
        label: { sms: 'СМС от «Стигмы», демо', max: 'Сообщение в MAX, демо', mail: 'Письмо от «Стигмы», демо' }[via],
        title: `Код для входа: ${value}`, ms: 15000, top: true,
        action: { text: 'Вставить код', run: () => { code.value = value; code.dispatchEvent(new Event('input', { bubbles: true })); } }
      });
    }, 900);
  }
  function sendCode(v) {
    via = v;
    codeLen = v === 'sms' ? 4 : 6;
    code.value = '';
    code.maxLength = codeLen;
    code.removeAttribute('aria-invalid');
    const full = `+7 ${phoneText(digits).replace(' ', ' ')}`;
    $('[data-code-text]', auth).textContent = v === 'sms' ? `Отправили СМС на ${full}` : v === 'max' ? `Код для ${full} придёт в бот «Стигмы» в MAX` : `Отправили код на ${mail.value.trim()}`;
    $('[data-change]', auth).textContent = v === 'mail' ? 'Изменить почту' : 'Изменить номер';
    authStep('code');
    paintCells();
    /* Повторная отправка через минуту: так удобнее человеку и нельзя потратить баланс СМС частыми нажатиями */
    const wait = $('[data-wait]', auth), again = $('[data-go="resend"]', auth), toMax = $('[data-go="switch-max"]', auth);
    const end = Date.now() + WAIT * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      wait.hidden = !left;
      wait.textContent = `Новый код через 0:${String(left % 60 || (left ? 60 : 0)).padStart(2, '0')}`.replace('0:60', '1:00');
      again.hidden = !!left;
      toMax.hidden = !!left || via !== 'sms';
      if (!left) clearInterval(clock);
    };
    clearInterval(clock);
    clock = setInterval(tick, 500);
    tick();
    demoCode();
  }
  function confirmCode() {
    if (code.value.length < codeLen) return fail(`Код из ${codeLen} цифр`, code);
    verified();
  }

  /* Номер, почта или Яндекс подтверждены. Знакомого пускаем сразу, у нового спрашиваем имя и согласие */
  const known = S.store.get('stigma-demo-known', {});
  function verified() {
    clearTimeout(codeTimer);
    codeToast?.close();
    if (known[who]) return login();
    newName.hidden = via === 'yandex';
    $('[data-new-lead]', auth).textContent = via === 'yandex' ? 'Осталось одно согласие' : 'Вы у нас впервые. Как вас зовут?';
    authStep('new');
  }
  function create() {
    const name = newName.hidden ? 'Амина' : newName.value.trim();
    if (name.length < 2) return fail('Напишите имя', newName);
    const need = $('[data-c="account"]', auth);
    if (!need.checked) { need.closest('.check').classList.add('bad'); fail('Без согласия на обработку данных кабинет не создать'); need.focus(); return; }
    known[who] = { name };
    S.store.set('stigma-demo-known', known);
    saved.marketing = $('[data-c="marketing"]', auth).checked;
    login(true);
  }

  /* Как на рабочем сайте: заказ и запись уходят только после входа. После входа возвращаем туда, где человек был */
  const RESUME = 'stigma-checkout-resume';
  let resume = null;
  try { resume = JSON.parse(sessionStorage.getItem(RESUME)); } catch { /* нет данных */ }
  function login(isNew) {
    S.store.set('stigma-demo-auth', true);
    S.store.set('stigma-demo-via', via);
    S.store.set('stigma-demo-who', who);
    if (via === 'sms' || via === 'max') S.store.set('stigma-demo-phone', `+7 ${digits.slice(0, 3)} •••‑••‑${digits.slice(8)}`);
    saved.name = known[who].name;
    if (via === 'mail') saved.email = mail.value.trim();
    if (via === 'yandex') saved.yandex = true;
    S.store.set('stigma-demo-profile', saved);
    clearInterval(clock);
    authNote.hidden = true;
    if (!pick && resume?.from && /^[\w-]+\.html$/.test(resume.from)) { location.href = `${resume.from}?bag=1`; return; }
    paintProfile();
    /* Записывался без входа: номер подтверждён, заявка уходит сама */
    if (pick) { const p = pick; enter('bookings'); sendClaim(p); return; }
    enter(location.hash.slice(1));
    scrollTo({ top: 0, behavior: 'smooth' });
    S.toast({ icon: 'user', label: isNew ? 'Кабинет создан' : 'Вы вошли', title: isNew ? `Добро пожаловать, ${saved.name}!` : `С возвращением, ${saved.name}!`, ms: 4500 });
  }

  auth.addEventListener('change', e => { if (e.target.dataset.c) e.target.closest('.check').classList.remove('bad'); });
  auth.addEventListener('input', e => {
    e.target.removeAttribute('aria-invalid');
    authErr.hidden = true;
    if (e.target === phone || e.target === maxPhone) typePhone(e.target);
    if (e.target !== code) return;
    code.value = code.value.replace(/\D/g, '').slice(0, codeLen);
    paintCells();
    /* Последняя цифра введена: входим сами, кнопка не нужна */
    if (code.value.length === codeLen) setTimeout(() => { if (code.value.length === codeLen && !code.closest('.auth-step').hidden) confirmCode(); }, 260);
  });
  code.addEventListener('focus', paintCells);
  code.addEventListener('blur', paintCells);
  auth.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const go = new Map([[phone, 'sms'], [maxPhone, 'code-max'], [mail, 'mail'], [newName, 'create']]).get(e.target);
    if (go) { e.preventDefault(); $(`[data-go="${go}"]`, auth).click(); }
    if (e.target === code) { e.preventDefault(); confirmCode(); }
  });
  auth.addEventListener('click', e => {
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (!go) return;
    if (go === 'start') return authStep('start');
    if (go === 'repick') return history.back();
    if (go === 'sms') { if (readPhone(phone)) sendCode('sms'); return; }
    if (go === 'max') {
      /* Номер уже набран: второй раз не спрашиваем */
      if (/^9\d{9}$/.test(phoneDigits(phone.value))) { readPhone(phone); return sendCode('max'); }
      maxPhone.value = phone.value;
      return authStep('phone');
    }
    if (go === 'code-max') { if (readPhone(maxPhone)) sendCode('max'); return; }
    if (go === 'switch-max') return sendCode('max');
    if (go === 'to-mail') return authStep('mail');
    if (go === 'mail') {
      const v = mail.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return fail('Проверьте почту', mail);
      who = 'mail:' + v.toLowerCase();
      return sendCode('mail');
    }
    if (go === 'yandex') { via = 'yandex'; who = 'yandex'; return verified(); }
    if (go === 'resend') return sendCode(via);
    if (go === 'back-from-code') { authStep(via === 'mail' ? 'mail' : 'start'); if (via !== 'mail') { phone.value = phoneText(digits); phone.focus(); } return; }
    if (go === 'create') create();
  });

  /* ---------- Кабинет ---------- */
  function showPane(name, scroll) {
    if (!PANES.includes(name)) name = 'overview';
    $$('[data-pane]', cab).forEach(b => b.setAttribute('aria-pressed', b.dataset.pane === name));
    PANES.forEach(p => { document.getElementById('pane-' + p).hidden = p !== name; });
    history.replaceState(null, '', name === 'overview' ? location.pathname + location.search : '#' + name);
    S.reveal(cab);
    if (scroll) {
      const top = cab.getBoundingClientRect().top + scrollY - 160;
      if (Math.abs(scrollY - top) > 40) scrollTo({ top, behavior: 'smooth' });
    }
  }
  function paintName() {
    const name = $('[data-name]', cab)?.textContent.trim() || '';
    if (!cab.hidden) title.textContent = name ? `Здравствуйте, ${name}!` : 'Мой кабинет';
    const who = $('[data-who]', cab), ava = $('[data-ava]', cab);
    if (who) who.textContent = name || 'Мой кабинет';
    if (ava) ava.textContent = (name[0] || '★').toUpperCase();
    $$('[data-phone]', cab).forEach(el => { el.textContent = S.myPhone(); });
    $('[data-via]', cab).textContent = VIA[S.store.get('stigma-demo-via', 'max')];
    S.paintAccount();
  }
  function enter(pane) {
    endGuest();
    auth.hidden = true;
    cab.hidden = false;
    lead.textContent = 'Ваши баллы, заказы и записи';
    paintName();
    paintLens();
    showPane(pane);
  }
  function showAuth() {
    endGuest();
    cab.hidden = true;
    auth.hidden = false;
    title.textContent = 'Мой кабинет';
    lead.textContent = 'Баллы, заказы и записи в одном месте';
  }
  /* Выйти или сменить аккаунт: в обоих случаях снова форма входа, меняется только подпись */
  function leave(other) {
    S.store.set('stigma-demo-auth', false);
    S.paintAccount();
    showAuth();
    [phone, maxPhone, mail, newName].forEach(i => { i.value = ''; });
    $$('[data-c]', auth).forEach(c => { c.checked = false; });
    authStep('start');
    authNote.hidden = false;
    authNote.textContent = other ? 'Войдите под другим номером' : 'Вы вышли из кабинета';
    history.replaceState(null, '', location.pathname + location.search);
    scrollTo({ top: 0, behavior: 'smooth' });
  }

  cab.addEventListener('click', e => {
    const t = e.target.closest('[data-pane],[data-go]');
    if (t) { showPane(t.dataset.pane || t.dataset.go, true); return; }
    if (e.target.closest('[data-switch]')) return leave(true);
    if (e.target.closest('[data-logout]')) return leave(false);
  });

  /* ---------- Заявка на приём ---------- */
  const form = document.getElementById('booking');
  const dayBox = $('[data-chips="day"]', form);
  const timeBox = $('[data-chips="time"]', form);
  const days = [];
  const now = new Date();
  /* Неделя вперёд. Если сегодня уже поздно, начинаем с завтра */
  const late = now.getHours() >= 17;
  for (let i = late ? 1 : 0; days.length < 7; i++) { const d = new Date(now); d.setDate(now.getDate() + i); d.offset = i; days.push(d); }
  const wd = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const mon = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const wdFull = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const monFull = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const dt = ms => { const d = new Date(ms); return `${d.getDate()} ${monFull[d.getMonth()]}`; };
  dayBox.innerHTML = days.map((d, i) => `<button class="chip" type="button" data-v="${i}" aria-pressed="${i === 0}">${d.offset === 0 ? 'Сегодня' : d.offset === 1 ? 'Завтра' : wd[d.getDay()]}<small>${d.getDate()} ${mon[d.getMonth()]}</small></button>`).join('');
  function paintTimes(i) {
    const d = days[i];
    const slots = [];
    for (let h = 9; h < 19; h++) for (const m of [0, 30]) {
      if (h === 18 && m === 30) continue;
      const busy = ((d.getDate() * 7 + h * 3 + m) % 5) === 0;
      const past = d.offset === 0 && (h < now.getHours() + 1 || (h === now.getHours() + 1 && m < now.getMinutes()));
      slots.push(`<button class="chip" type="button" data-v="${h}:${m ? '30' : '00'}" aria-pressed="false"${busy || past ? ' disabled' : ''}>${String(h).padStart(2, '0')}:${m ? '30' : '00'}</button>`);
    }
    timeBox.innerHTML = slots.join('');
    if (!$('.chip:not(:disabled)', timeBox)) timeBox.innerHTML = '<p class="small">На этот день свободного времени нет, выберите другой</p>';
  }
  paintTimes(0);
  /* Время выбирают для приёма врача и проверки ребёнка. Занятия на аппаратах назначает врач, время подберёт администратор */
  function paintKind() {
    const kind = $('[data-chips="kind"] [aria-pressed="true"]', form).dataset.v;
    $('[data-when]', form).hidden = kind === 'therapy';
    $('[data-therapy]', form).hidden = kind !== 'therapy';
  }
  let hint = null; /* подсказка «Выберите время»: уходит сама, как только время выбрано */
  form.addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip || chip.disabled) return;
    const box = chip.parentElement;
    $$('.chip', box).forEach(c => c.setAttribute('aria-pressed', c === chip));
    if (box === dayBox) paintTimes(+chip.dataset.v);
    if (box.dataset.chips === 'kind') paintKind();
    hint?.close();
    hint = null;
    $('.notice', form).hidden = true;
  });
  /* Заявки с сайта: новая сразу появляется в списке и остаётся там после обновления страницы */
  const claims = S.store.get('stigma-demo-claims', []);
  function addClaim(c, fresh) {
    const today = new Date(c.date).toDateString() === new Date().toDateString();
    const el = document.createElement('article');
    el.className = 'claim is-new';
    el.dataset.no = c.no;
    el.innerHTML = `<div><b>${S.esc(c.kind)}</b><small>Заявка ${S.esc(c.no)} · ${today ? 'сегодня' : dt(c.date)}${c.when ? ` · удобно ${S.esc(c.when)}` : ''}</small></div><span class="st-pill st-wait">Ждёт звонка</span>`;
    const list = $('.claims', cab), others = [...list.children];
    const was = others[0]?.getBoundingClientRect().top;
    list.prepend(el);
    if (!fresh) return;
    /* Новая запись: страница подъезжает к списку, остальные плавно уступают место, запись поднимается снизу */
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = { duration: 1100, delay: 250, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' };
    const shift = others.length ? others[0].getBoundingClientRect().top - was : 0;
    others.forEach(o => o.animate([{ transform: `translate3d(0,${-shift}px,0)` }, { transform: 'none' }], move));
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 450, easing: 'ease-out', fill: 'backwards' });
    el.animate([{ transform: 'translate3d(0,90px,0)' }, { transform: 'none' }], { ...move, delay: 450 }).onfinish = () => el.classList.add('glow');
  }
  claims.forEach(c => addClaim(c));
  const dayName = d => d.offset === 0 ? 'Сегодня' : d.offset === 1 ? 'Завтра' : wdFull[d.getDay()][0].toUpperCase() + wdFull[d.getDay()].slice(1);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const n = $('.notice', form);
    const kindChip = $('[data-chips="kind"] [aria-pressed="true"]', form);
    const kind = kindChip.firstChild.textContent.trim();
    const therapy = kindChip.dataset.v === 'therapy';
    const time = $('[aria-pressed="true"]', timeBox);
    n.hidden = false;
    if (!therapy && !time) {
      /* Строку под кнопкой легко не заметить: подводим к часам и говорим об этом сбоку */
      n.textContent = 'Выберите удобное время';
      timeBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      timeBox.classList.remove('need');
      void timeBox.offsetWidth;
      timeBox.classList.add('need');
      hint = S.toast({ icon: 'clock', label: 'Осталось чуть-чуть', title: 'Выберите удобное время', ms: 4500 });
      return;
    }
    const p = { kind, therapy, day: days[+$('[aria-pressed="true"]', dayBox).dataset.v], at: therapy ? '' : time.textContent };
    if (S.loggedIn()) return sendClaim(p);
    /* Гость: время выбрано, остался номер. Отдельный шаг в истории, чтобы «Назад» вернул к выбору времени */
    n.hidden = true;
    pick = p;
    history.pushState({ ask: true }, '');
    askPhone();
  });
  function sendClaim({ kind, therapy, day, at }) {
    const n = $('.notice', form), time = $('[aria-pressed="true"]', timeBox);
    n.hidden = false;
    const claim = { no: `Z-${claims.length ? +claims[claims.length - 1].no.slice(2) + 1 : 1052}`, kind, when: therapy ? '' : `${day.getDate()} ${monFull[day.getMonth()]}, ${at}`, date: Date.now() };
    claims.push(claim);
    S.store.set('stigma-demo-claims', claims.slice(-10));
    n.textContent = 'Демо: заявка никуда не отправлена';
    addClaim(claim, true);
    if (time) time.setAttribute('aria-pressed', 'false');

    /* Кнопка на секунду отвечает «Отправлено»: видно, что нажатие сработало, и второй раз не нажать */
    const btn = $('[type="submit"]', form), was = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add('is-sent');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.600 4.500L19 7.500"/></svg>Отправлено';
    setTimeout(() => { btn.disabled = false; btn.classList.remove('is-sent'); btn.innerHTML = was; }, 2200);

    S.toast({
      ...(therapy ? { icon: 'phone' } : { date: { day: day.getDate(), month: mon[day.getMonth()] } }),
      label: 'Заявка принята', title: kind,
      when: therapy ? '' : `${dayName(day)}, ${at}`,
      note: therapy ? 'Позвоним и подберём время' : 'Позвоним и подтвердим', ms: 8000
    });
  }

  /* ---------- Запись без входа: шаг 1 услуга и время, шаг 2 номер с кодом ---------- */
  const pickBox = $('[data-pick]', auth), sendNote = $('[data-send]', auth);
  const submitText = $('[data-submit-text]', form), createText = $('[data-create-text]', auth);
  let shownKind = '';
  function guestForm(kind) {
    /* Вернулись с шага «номер»: выбранные услуга и время остаются на месте */
    if (kind !== shownKind) pickKind(kind);
    shownKind = kind;
    endGuest();
    if (history.state?.ask) history.replaceState(null, '');
    auth.hidden = true;
    cab.hidden = false;
    cab.classList.add('guest');
    PANES.forEach(p => { document.getElementById('pane-' + p).hidden = p !== 'bookings'; });
    brow.textContent = 'Шаг 1 из 2';
    submitText.textContent = 'Продолжить';
    title.textContent = 'Запись в салон';
    lead.textContent = 'Выберите время, номер спросим в конце';
  }
  function askPhone() {
    cab.hidden = true;
    auth.hidden = false;
    auth.classList.add('for-booking');
    authNote.hidden = true;
    pickBox.hidden = sendNote.hidden = false;
    $('[data-pick-kind]', auth).textContent = pick.kind;
    $('[data-pick-when]', auth).textContent = pick.therapy ? 'Время подберёт администратор' : `${dayName(pick.day)}, ${pick.day.getDate()} ${monFull[pick.day.getMonth()]}, ${pick.at}`;
    createText.textContent = 'Записаться';
    title.textContent = 'Запись в салон';
    brow.textContent = 'Шаг 2 из 2';
    lead.textContent = 'Пришлём код, и заявка уйдёт в салон';
    authStep('start');
    auth.scrollIntoView({ behavior: 'smooth', block: 'start' });
    phone.focus({ preventScroll: true });
  }
  function endGuest() {
    pick = null;
    clearInterval(clock);
    brow.textContent = 'Личный кабинет';
    cab.classList.remove('guest');
    auth.classList.remove('for-booking');
    pickBox.hidden = sendNote.hidden = true;
    submitText.textContent = 'Отправить заявку';
    createText.textContent = 'Создать кабинет';
  }

  /* ---------- Профиль: имя, почта, мессенджеры, Яндекс ID, предложения ---------- */
  const saved = S.store.get('stigma-demo-profile', {});
  function paintField(row) {
    const f = row.dataset.field, v = saved[f];
    if (f === 'name') { if (v) $('[data-name]', row).textContent = v; return; }
    $('[data-val]', row).textContent = v ? `${v} · ${row.dataset.ok || 'Указан'}` : row.dataset.empty;
    $('[data-edit]', row).textContent = v ? 'Изменить' : (f === 'email' ? 'Подтвердить' : 'Добавить');
  }
  const ya = () => { $('[data-ya]', cab).textContent = saved.yandex ? 'Подключён' : 'Не подключён'; $('[data-ya-btn]', cab).textContent = saved.yandex ? 'Отключить' : 'Подключить'; };
  const mk = () => { const off = saved.marketing === false; $('[data-mk]', cab).textContent = off ? 'Предложения отключены' : 'Вы получаете предложения'; $('[data-mk-btn]', cab).textContent = off ? 'Подписаться' : 'Отписаться'; };
  /* Весь профиль разом: при загрузке и после входа под другим номером */
  function paintProfile() {
    $$('#pane-profile [data-field]').forEach(paintField);
    paintName();
    ya(); mk();
  }
  paintProfile();

  $('#pane-profile').addEventListener('click', e => {
    if (e.target.closest('[data-ya-btn]')) { saved.yandex = !saved.yandex; S.store.set('stigma-demo-profile', saved); return ya(); }
    if (e.target.closest('[data-mk-btn]')) { saved.marketing = saved.marketing === false; S.store.set('stigma-demo-profile', saved); return mk(); }
    const edit = e.target.closest('[data-edit]');
    if (!edit) return;
    const row = edit.closest('[data-field]');
    if (row.querySelector('form')) return;
    const f = row.dataset.field;
    const cur = f === 'name' ? $('[data-name]', row).textContent : (saved[f] || '');
    const ed = document.createElement('form');
    ed.className = 'row-edit';
    ed.noValidate = true;
    ed.innerHTML = `<input class="input" type="${row.dataset.type || 'text'}" maxlength="200" value="${S.esc(cur)}" placeholder="${S.esc(row.dataset.hint || 'Имя')}" aria-label="${S.esc($('small', row).textContent)}">
      <div class="row-edit-btns"><button class="btn btn-gold btn-sm" type="submit">Сохранить</button><button class="btn btn-line btn-sm" type="button" data-cancel>Отмена</button>${cur && f !== 'name' ? '<button class="btn btn-line btn-sm" type="button" data-del>Удалить</button>' : ''}</div>`;
    row.append(ed);
    row.classList.add('editing');
    const inp = $('input', ed);
    inp.focus();
    const close = () => { ed.remove(); row.classList.remove('editing'); edit.focus(); };
    ed.addEventListener('click', ev => {
      if (ev.target.closest('[data-cancel]')) close();
      if (ev.target.closest('[data-del]')) { delete saved[f]; S.store.set('stigma-demo-profile', saved); paintField(row); close(); }
    });
    ed.addEventListener('input', () => inp.removeAttribute('aria-invalid'));
    ed.addEventListener('submit', ev => {
      ev.preventDefault();
      const v = inp.value.trim();
      const bad = f === 'email' ? !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) : f === 'whatsapp' ? v.replace(/\D/g, '').length < 10 : v.length < 2;
      if (bad) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
      saved[f] = v;
      S.store.set('stigma-demo-profile', saved);
      paintField(row);
      if (f === 'name') {
        paintName();
        /* Новое имя запоминаем и для следующего входа */
        const me = S.store.get('stigma-demo-who', '');
        if (known[me]) { known[me].name = v; S.store.set('stigma-demo-known', known); }
      }
      close();
      S.toast({ label: 'Сохранено', title: `${$('small', row).textContent}: ${v}`, ms: 4000 });
    });
  });

  /* ---------- Заказы с сайта: новые появляются сверху, как «последние 10» на рабочем сайте ---------- */
  const STEPS = ['Принят', 'Подтверждён', 'Готов к выдаче', 'Выдан'];
  const fresh = S.store.get('stigma-demo-orders', []);
  if (fresh.length) {
    const box = $('#pane-orders .orders');
    box.insertAdjacentHTML('afterbegin', fresh.map(o => `<article class="order is-new">
      <div class="top"><div><b>Заказ SK-${+o.no}</b><span>${dt(o.date)}</span></div><strong class="amount">${S.money(o.total)}</strong></div>
      <div class="steps" style="--p:0"><span class="bar"></span>${STEPS.map((s, i) => `<div class="step${i ? '' : ' done'}"><i>${i ? i + 1 : '✓'}</i>${s}</div>`).join('')}</div>
      <details class="order-more"><summary>Состав заказа · ${o.lines.length} поз.</summary>
        ${o.lines.map(l => `<div class="oline"><span>${S.esc(l.title)}${l.sub ? `<small>${S.esc(l.sub)}</small>` : ''}</span><span>${+l.qty} шт. · ${S.money(l.sum)}</span></div>${l.rx ? `<p class="rx-line">${S.rxLines(l.rx).map(S.esc).join('<br>')}</p>` : ''}`).join('')}
        ${o.pts ? `<div class="oline paid"><span>Оплачено баллами</span><span>−${S.money(o.pts)}</span></div>` : ''}
      </details>
      <p class="deliv">${S.esc(o.ship)} · ${S.esc(o.where)}${o.ship.startsWith('Самовывоз') ? '<br>Оплата при получении' : `<br>Получатель: ${S.esc(o.recipient)} · ${o.pending ? 'стоимость доставки согласуем' : o.fee ? `доставка ${S.money(o.fee)}` : 'доставка бесплатно'}`}</p>
    </article>`).join(''));
    const last = fresh[0];
    const tile = $$('#pane-overview .tile')[2];
    if (tile) { $('small', tile).textContent = `Заказ SK-${+last.no}`; $('b', tile).textContent = 'Принят'; $('span', tile).textContent = 'Салон позвонит, чтобы подтвердить'; }
  }

  /* ---------- Мои линзы: параметры последнего заказа, на сколько хватит и «Заказать снова» ---------- */
  function paintLens() {
    const box = $('[data-my-lens]', cab), m = S.myLens(), p = m && S.BY_ID.get(m.id), L = window.StigmaLens;
    box.hidden = !p;
    if (!p) return;
    const eyes = (m.mode === 'same' ? ['both'] : ['od', 'os']).filter(k => m[k]);
    const spec = L.SPEC[m.id];
    const end = new Date(m.date + Math.floor(L.lastDays(spec, eyes.map(k => ({ eye: k, qty: m[k].qty || 1 })))) * 864e5);
    const rest = L.ORDER.filter(f => f !== 'sph');
    box.innerHTML = `<h3>Мои линзы</h3><p class="ml-sub">${S.esc(S.title(p))}</p>
      <div class="ml-eyes${eyes.length < 2 ? ' one' : ''}">${eyes.map(k => `<div><small>${L.EYE[k].name}</small><b>${L.fmt('sph', m[k].sph)}</b><small>${L.text(Object.fromEntries(rest.filter(f => m[k][f] != null).map(f => [f, m[k][f]])))}</small></div>`).join('')}</div>
      <p class="ml-till">Хватит примерно до <b>${dt(end.getTime())}</b></p>
      <div class="cta-row"><button class="btn btn-gold" type="button" data-again>${S.FLAKE}Заказать снова</button><button class="btn btn-line" type="button" data-lens-edit>Изменить параметры</button></div>
      <label class="ml-remind"><input type="checkbox" data-remind${saved.lensRemind ? ' checked' : ''}>Напомнить в MAX за неделю</label>`;
  }
  cab.addEventListener('click', e => {
    if (e.target.closest('[data-again]')) S.reorder(S.myLens());
    if (e.target.closest('[data-lens-edit]')) { const m = S.myLens(); S.openProduct(m.id, { load: m }); }
  });
  cab.addEventListener('change', e => {
    if (!e.target.matches('[data-remind]')) return;
    saved.lensRemind = e.target.checked;
    S.store.set('stigma-demo-profile', saved);
    if (saved.lensRemind) S.toast({ icon: 'bell', label: 'Напоминание включено', title: 'Напишем в MAX за неделю до конца линз', ms: 5000 });
  });

  /* Куда открыть страницу: «Записаться» ведёт сразу к выбору времени, остальное в кабинет или на вход */
  function pickKind(kind) {
    $$('[data-chips="kind"] .chip', form).forEach(c => c.setAttribute('aria-pressed', c.dataset.v === kind));
    paintKind();
  }
  function openBooking(kind) {
    pickKind(kind);
    enter('bookings');
    setTimeout(() => form.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
  }
  function route() {
    const h = location.hash.slice(1), booking = h.match(/^booking-(doctor|child|therapy)$/)?.[1];
    if (S.loggedIn()) return booking ? openBooking(booking) : enter(h);
    if (booking) return history.state?.ask && pick ? askPhone() : guestForm(booking);
    if (auth.hidden || pick) { showAuth(); authStep('start'); }
  }
  if (S.loggedIn() && resume) {
    try { sessionStorage.removeItem(RESUME); } catch { /* приватный режим */ }
    resume = null;
  }
  if (resume) {
    authNote.hidden = false;
    authNote.textContent = 'Войдите, чтобы оформить заказ. Корзина и адрес сохранятся';
  }
  route();
  /* Кнопка «Назад» и ссылки «Записаться» на самой странице кабинета */
  addEventListener('popstate', route);
})();
