/* ========== Вход гостя ========== */
(function () {
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.get('reset') === '1') {
      window.localStorage.removeItem('wedding-v3-guest');
      window.location.replace('index.html');
      return;
    }
    var raw = window.localStorage.getItem('wedding-v3-guest');
    var data = raw ? JSON.parse(raw) : null;
    if (!data || !data.guest) {
      window.location.replace('index.html');
    }
  } catch (error) {
    window.location.replace('index.html');
  }
})();

/* ========== Блок 1 — обратный отсчёт ========== */

// Дата и время начала торжества. При необходимости поменяй время здесь.
const WEDDING_DATE = new Date('2027-07-19T16:00:00');

const units = {
  days: document.querySelector('[data-unit="days"]'),
  hours: document.querySelector('[data-unit="hours"]'),
  minutes: document.querySelector('[data-unit="minutes"]'),
  seconds: document.querySelector('[data-unit="seconds"]'),
};

const pad = (value) => String(value).padStart(2, '0');

function updateCountdown() {
  const diff = WEDDING_DATE.getTime() - Date.now();

  if (diff <= 0) {
    units.days.textContent = '00';
    units.hours.textContent = '00';
    units.minutes.textContent = '00';
    units.seconds.textContent = '00';
    clearInterval(timerId);
    return;
  }

  const totalSeconds = Math.floor(diff / 1000);
  units.days.textContent = pad(Math.floor(totalSeconds / 86400));
  units.hours.textContent = pad(Math.floor((totalSeconds % 86400) / 3600));
  units.minutes.textContent = pad(Math.floor((totalSeconds % 3600) / 60));
  units.seconds.textContent = pad(totalSeconds % 60);
}

const timerId = setInterval(updateCountdown, 1000);
updateCountdown();

/* Кнопка на первом экране ведёт к форме подтверждения */
const rsvpButton = document.getElementById('rsvpButton');
rsvpButton.addEventListener('click', () => {
  document.getElementById('rsvp')?.scrollIntoView({ behavior: 'smooth' });
});

/* Liquid Glass: единый эффект для всех «окон» сайта */
document.querySelectorAll(
  '.countdown, .nav-card, .timeline__card, .venue__card, .rsvp-form, .gallery-card, .calendar-button, .faq-item, .game-contest'
).forEach((element) => element.classList.add('liquid-glass'));

/* Подсказка «листайте вниз» есть только на первом экране —
   в разметке она задана вручную и никуда больше не добавляется. */

/* ========== Кнопка «Добавить в календарь» ========== */
const calendarButton = document.getElementById('calendarButton');

calendarButton?.addEventListener('click', () => {
  const escape = (value) => String(value).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const event = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dima and Liza//Wedding//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:wedding-dima-liza-20270719@example.com',
    'DTSTAMP:20270101T000000Z',
    'DTSTART:20270719T160000',
    'DTEND:20270720T000000',
    'SUMMARY:Свадьба Дмитрия и Елизаветы',
    `DESCRIPTION:${escape('Сбор гостей в 16:00, церемония росписи в 17:30, банкет в 19:00.')}`,
    `LOCATION:${escape(venue?.dataset.address || 'Усадьба')}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:Завтра свадьба Дмитрия и Елизаветы',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const url = URL.createObjectURL(new Blob([event], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'svadba-dima-liza.ics';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

/* ========== Навигация: карточки ждут свои блоки ==========
   Пока раздела с нужным id нет, карточка приглушена и не кликается.
   Как только блок появится, она станет активной сама. */
document.querySelectorAll('.nav-card[href^="#"]').forEach((card) => {
  const targetId = card.getAttribute('href').slice(1);
  const target = document.getElementById(targetId);

  if (!target) {
    card.classList.add('is-coming');
    card.setAttribute('aria-disabled', 'true');
    return;
  }

  /* Нажатие с подсветкой в цвете того блока, куда ведёт карточка */
  card.addEventListener('click', (event) => {
    event.preventDefault();

    const rect = card.getBoundingClientRect();
    card.style.setProperty('--press-x', `${event.clientX - rect.left}px`);
    card.style.setProperty('--press-y', `${event.clientY - rect.top}px`);
    card.classList.remove('is-pressed');
    void card.offsetWidth;
    card.classList.add('is-pressed');

    /* Ждём, пока гость досмотрит «шипение» целиком, и только потом ведём
       его в нужный блок. При reduced-motion анимации нет — ждать нечего. */
    const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700;

    setTimeout(() => {
      card.classList.remove('is-pressed');
      target.scrollIntoView({ behavior: 'smooth' });
      history.replaceState(null, '', `#${targetId}`);
    }, wait);
  });
});

/* ========== «Шипучая» кнопка (эффект #9 из подборки CSS-кнопок) ==========
   По нажатию из кнопки разлетаются частицы — как пузырьки в оригинальном
   Fizzy Button. Работает и мышью, и касанием, и с клавиатуры. */
const FIZZ_COLORS = ['#fff9f4', '#d9b89c', '#f2c9a0', '#9ad5ff', '#c9a8dd', '#8f5bff', '#2aabee'];

document.querySelectorAll('.fizzy').forEach((element) => {
  element.addEventListener('click', () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    element.querySelector('.fizz')?.remove();

    /* У карточек навигации частицы окрашиваем в цвет их блока */
    const navAccent = element.classList.contains('nav-card')
      ? getComputedStyle(element).getPropertyValue('--nav-accent').trim()
      : '';
    const colors = navAccent
      ? [navAccent, '#fff9f4', navAccent, '#ffffff']
      : FIZZ_COLORS;

    const layer = document.createElement('span');
    layer.className = 'fizz';
    layer.setAttribute('aria-hidden', 'true');

    for (let i = 0; i < 40; i += 1) {
      const spot = document.createElement('span');
      const angle = (i / 40) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const distance = 34 + Math.random() * 70;

      spot.className = 'fizz__spot';
      spot.textContent = '♥';
      spot.style.setProperty('--fz-left', `${8 + Math.random() * 84}%`);
      spot.style.setProperty('--fz-top', `${15 + Math.random() * 70}%`);
      spot.style.setProperty('--fz-x', `${Math.cos(angle) * distance}px`);
      spot.style.setProperty('--fz-y', `${Math.sin(angle) * distance}px`);
      spot.style.setProperty('--fz-size', `${10 + Math.random() * 6}px`);
      spot.style.setProperty('--fz-delay', `${Math.random() * 0.18}s`);
      spot.style.setProperty('--fz-scale', `${0.6 + Math.random() * 0.9}`);
      spot.style.setProperty('--fz-color', colors[i % colors.length]);
      layer.appendChild(spot);
    }

    element.appendChild(layer);
    element.classList.remove('is-fizzing');
    void element.offsetWidth;
    element.classList.add('is-fizzing');

    setTimeout(() => {
      layer.remove();
      element.classList.remove('is-fizzing');
    }, 1400);
  });
});

/* ========== Блок 5 — карта и маршрут ==========
  Все данные берутся из атрибутов <section id="venue">:
  data-name, data-address, data-lat, data-lon. */
const venue = document.getElementById('venue');

if (venue) {
  const { name, address, lat, lon } = venue.dataset;

  venue.querySelector('[data-venue-name]').textContent = name;
  venue.querySelector('[data-venue-address]').textContent = address;

  document.getElementById('venueMap').src =
    `https://yandex.ru/map-widget/v1/?ll=${lon}%2C${lat}&z=15&pt=${lon}%2C${lat}%2Cpm2rdm`;

  document.getElementById('routeLink').href =
    `https://yandex.ru/maps/?rtext=~${lat}%2C${lon}&rtt=auto`;

  document.getElementById('taxiLink').href =
    `https://taxi.yandex.ru/order?to=${lat},${lon}`;
}

/* ========== Блок 7 — ссылки на Яндекс Диск ==========
   Адреса берутся из data-disk-* у секции #gallery. */
const gallery = document.getElementById('gallery');

if (gallery) {
  const diskLinks = {
    wedding: gallery.dataset.diskWedding,
    childhood: gallery.dataset.diskChildhood,
    upload: gallery.dataset.diskUpload,
  };

  gallery.querySelectorAll('[data-disk-link]').forEach((card) => {
    const url = diskLinks[card.dataset.diskLink];
    if (url) card.href = url;
  });
}

/* ========== Блок 6 — форма → мессенджеры ==========
   Никаких ботов и токенов: гость сам отправляет готовое сообщение.
   Если вставить свои ссылки, текст откроется сразу в вашем чате. */
const TELEGRAM_USERNAME = 'dmitru_fairy'; // без @ — получатель анкеты
const MAX_PHONE = '89966878304';
const MAX_PROFILE_URL = '';
const RSVP_STORAGE_KEY = 'wedding-v3-rsvp';
const FIREBASE_DB = 'https://wedding-liza-dima-default-rtdb.firebaseio.com';
const ALL_GUESTS = [
  'Дмитрий',
  'Алексей Смирнов',
  'Михаил Петров',
  'Сергей Волков',
  'Андрей Кузнецов',
  'Дмитрий Соколов',
  'Елизавета',
  'Анна Иванова',
  'Екатерина Морозова',
  'Ольга Новикова',
  'Татьяна Лебедева',
  'Мария Павлова'
];

const rsvpForm = document.getElementById('rsvpForm');
const rsvpStatus = document.getElementById('rsvpStatus');
const rsvpReports = document.getElementById('rsvpReports');
const rsvpReportsList = document.getElementById('rsvpReportsList');
const rsvpReportsEmpty = document.getElementById('rsvpReportsEmpty');
const rsvpNameInput = document.getElementById('rsvpName');
const rsvpChangeUser = document.getElementById('rsvpChangeUser');

function getRegisteredGuestData() {
  try {
    const raw = window.localStorage.getItem('wedding-v3-guest');
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.guest !== 'string') return null;
    return data;
  } catch (error) {
    return null;
  }
}

function setRsvpStatus(message, kind) {
  if (!rsvpStatus) return;
  rsvpStatus.textContent = message;
  rsvpStatus.classList.remove('is-success', 'is-error');
  if (kind) rsvpStatus.classList.add(`is-${kind}`);
}

function openExternal(url) {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function copyText(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch (error) {
    copied = false;
  }

  textarea.remove();
  return copied;
}

let rsvpCache = null;
let rsvpFetchPromise = null;

function normalizeRsvpResponses(data) {
  const map = new Map();
  const list = Array.isArray(data) ? data : (data && typeof data === 'object' ? Object.values(data) : []);
  list.forEach((item) => {
    if (!item || typeof item.name !== 'string') return;
    map.set(item.name, item);
  });
  try {
    const raw = window.localStorage.getItem(RSVP_STORAGE_KEY);
    const localList = raw ? JSON.parse(raw) : [];
    if (Array.isArray(localList)) {
      localList.forEach((item) => {
        if (!item || typeof item.name !== 'string') return;
        if (!map.has(item.name)) map.set(item.name, item);
      });
    }
  } catch (error) {
    /* ignore */
  }
  return Array.from(map.values());
}

function loadRsvpResponses() {
  return rsvpCache || normalizeRsvpResponses(null);
}

function saveRsvpResponses(list) {
  rsvpCache = Array.isArray(list) ? list : [];
  try {
    localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(rsvpCache));
  } catch (error) {
    /* ignore */
  }
}

function fetchRsvpResponses() {
  if (rsvpFetchPromise) return rsvpFetchPromise;
  rsvpFetchPromise = fetch(FIREBASE_DB + '/rsvp.json')
    .then((res) => res.ok ? res.json() : null)
    .then((data) => {
      rsvpCache = normalizeRsvpResponses(data);
      try { localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(rsvpCache)); } catch (e) { /* ignore */ }
      return rsvpCache;
    })
    .catch(() => {
      rsvpCache = normalizeRsvpResponses(null);
      return rsvpCache;
    })
    .then((result) => {
      rsvpFetchPromise = null;
      return result;
    }, (err) => {
      rsvpFetchPromise = null;
      throw err;
    });
  return rsvpFetchPromise;
}

function saveRsvpResponse(response) {
  const list = loadRsvpResponses().slice();
  const index = list.findIndex((item) => item && item.name === response.name);
  if (index >= 0) list[index] = response;
  else list.push(response);
  saveRsvpResponses(list);

  const key = encodeURIComponent(response.name);
  return fetch(FIREBASE_DB + '/rsvp/' + key + '.json', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(response)
  }).then((res) => {
    if (!res.ok) throw new Error('Firebase save failed');
    return { ok: true, list };
  }).catch(() => {
    return { ok: false, list };
  });
}

function renderRsvpReports() {
  if (!rsvpReportsList || !rsvpReportsEmpty) return;
  const responses = loadRsvpResponses();
  const responseMap = new Map();
  responses.forEach((item) => {
    if (item && item.name) responseMap.set(item.name, item);
  });

  rsvpReportsList.innerHTML = '';

  ALL_GUESTS.forEach((guestName) => {
    const item = responseMap.get(guestName);
    const hasResponse = Boolean(item);
    const isComing = Boolean(item && item.attending === 'Да, с радостью!');

    const wrapper = document.createElement('div');
    wrapper.className = 'rsvp-reports__item';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'rsvp-reports__toggle';

    const name = document.createElement('span');
    name.className = 'rsvp-reports__name';
    name.textContent = guestName;

    const badge = document.createElement('span');
    if (!hasResponse) {
      badge.className = 'rsvp-reports__badge is-no';
      badge.textContent = '✕';
      badge.setAttribute('aria-label', 'Нет ответа');
    } else if (isComing) {
      badge.className = 'rsvp-reports__badge is-yes';
      badge.textContent = 'Придёт';
      badge.setAttribute('aria-label', 'Придёт');
    } else {
      badge.className = 'rsvp-reports__badge is-declined';
      badge.textContent = 'Не придёт';
      badge.setAttribute('aria-label', 'Не придёт');
    }

    toggle.appendChild(name);
    toggle.appendChild(badge);

    const details = document.createElement('div');
    details.className = 'rsvp-reports__details';
    details.hidden = true;
    if (item) {
      details.innerHTML = `
        <p><strong>Присутствие:</strong> ${escapeHtml(item.attending || 'не указано')}</p>
        <p><strong>С кем:</strong> ${escapeHtml(item.companions || 'не указано')}</p>
        <p><strong>Аллергены:</strong> ${escapeHtml(item.allergens || 'не указаны')}</p>
        <p><strong>Вкусовые предпочтения:</strong> ${escapeHtml(item.preferences || 'не указаны')}</p>
        <p><strong>Отправлено:</strong> ${escapeHtml(item.submittedAt || '')}</p>
      `;
    } else {
      details.innerHTML = '<p>Гость ещё не отправил ответ на сайт.</p>';
    }

    toggle.addEventListener('click', () => {
      details.hidden = !details.hidden;
    });

    wrapper.appendChild(toggle);
    wrapper.appendChild(details);
    rsvpReportsList.appendChild(wrapper);
  });

  rsvpReportsEmpty.hidden = true;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function applyRsvpExisting(existing) {
  if (!existing || !rsvpForm) return;
  const siteBtn = document.getElementById('rsvpSubmitSite');
  rsvpForm.querySelectorAll('input[name="attending"]').forEach((input) => {
    input.checked = input.value === (existing.attending || '');
  });
  rsvpForm.querySelectorAll('input[name="companions"]').forEach((input) => {
    input.checked = input.value === (existing.companions || '');
  });
  const allergensInput = rsvpForm.querySelector('input[name="allergens"]');
  if (allergensInput) allergensInput.value = existing.allergens || '';
  const preferencesInput = rsvpForm.querySelector('textarea[name="preferences"]');
  if (preferencesInput) preferencesInput.value = existing.preferences || '';
  if (siteBtn) siteBtn.textContent = 'Редактировать и отправить';
  setRsvpStatus('Вы уже отправляли ответ. Можно изменить данные и отправить снова.', 'success');
}

function initRsvp() {
  const guestData = getRegisteredGuestData();
  const isOwner = guestData && (
    guestData.role === 'groom' ||
    guestData.role === 'bride' ||
    guestData.guest === 'Дмитрий' ||
    guestData.guest === 'Елизавета'
  );

  if (rsvpChangeUser) {
    rsvpChangeUser.addEventListener('click', () => {
      window.location.href = 'index.html?reset=1';
    });
  }

  if (rsvpNameInput && guestData && guestData.guest) {
    rsvpNameInput.value = guestData.guest;
  }

  if (isOwner) {
    if (rsvpForm) rsvpForm.hidden = true;
    if (rsvpReports) rsvpReports.hidden = false;
    const eyebrow = document.querySelector('.rsvp .section-heading__eyebrow');
    const title = document.querySelector('.rsvp .section-heading__title');
    const subtitle = document.querySelector('.rsvp .section-heading__subtitle');
    if (eyebrow) eyebrow.textContent = 'Для жениха и невесты';
    if (title) title.textContent = 'Отчёты по гостям';
    if (subtitle) subtitle.textContent = 'Все гости и статус подтверждения присутствия';
    const navTitle = document.querySelector('.nav-card[href="#rsvp"] .nav-card__title');
    if (navTitle) navTitle.textContent = 'Отчёты по гостям';
    const heroRsvpButton = document.getElementById('rsvpButton');
    if (heroRsvpButton) heroRsvpButton.textContent = 'Посмотреть ответы';
    renderRsvpReports();
    fetchRsvpResponses().then(() => renderRsvpReports());
    window.setInterval(() => {
      fetchRsvpResponses().then(() => renderRsvpReports());
    }, 30000);
    return;
  }

  if (rsvpReports) rsvpReports.hidden = true;

  const siteBtn = document.getElementById('rsvpSubmitSite');
  if (siteBtn) siteBtn.textContent = 'Отправить на сайт';

  const existingLocal = guestData && guestData.guest
    ? loadRsvpResponses().find((item) => item && item.name === guestData.guest)
    : null;
  if (existingLocal) applyRsvpExisting(existingLocal);

  if (guestData && guestData.guest) {
    fetchRsvpResponses().then(() => {
      const existing = loadRsvpResponses().find((item) => item && item.name === guestData.guest);
      if (existing) applyRsvpExisting(existing);
    });
  }
}

if (rsvpForm) {
  initRsvp();

  rsvpForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const data = new FormData(rsvpForm);
    const name = (data.get('name') || '').trim();
    const attending = data.get('attending') || '';
    const companions = data.get('companions') || '';
    const allergens = (data.get('allergens') || '').trim();
    const preferences = (data.get('preferences') || '').trim();

    if (!name || !attending) {
      setRsvpStatus('Пожалуйста, укажите имя и ответ о присутствии.', 'error');
      return;
    }

    const message = [
      '💌 Ответ на приглашение — Дмитрий & Елизавета',
      '',
      `Имя: ${name}`,
      `Присутствие: ${attending}`,
      `С кем: ${companions || 'не указано'}`,
      `Аллергены: ${allergens || 'не указаны'}`,
      `Вкусовые предпочтения: ${preferences || 'не указаны'}`,
      '',
      `Отправлено: ${new Date().toLocaleString('ru-RU')}`,
    ].join('\n');

    const messenger = event.submitter?.value || 'telegram';

    if (messenger === 'site') {
      const siteBtn = document.getElementById('rsvpSubmitSite');
      if (siteBtn) { siteBtn.disabled = true; siteBtn.textContent = 'Сохраняем...'; }
      setRsvpStatus('Сохраняем ответ...', '');
      saveRsvpResponse({
        name,
        attending,
        companions,
        allergens,
        preferences,
        submittedAt: new Date().toLocaleString('ru-RU'),
      }).then((result) => {
        if (siteBtn) { siteBtn.disabled = false; siteBtn.textContent = 'Редактировать и отправить'; }
        if (result && result.ok) {
          setRsvpStatus('Ответ сохранён на сайте. Жених и невеста смогут увидеть его в отчётах.', 'success');
        } else {
          setRsvpStatus('Ответ сохранён локально, но не удалось отправить на сервер. Проверьте интернет.', 'error');
        }
      });
      return;
    }

    if (messenger === 'telegram') {
      const copied = copyText(message);
      const url = TELEGRAM_USERNAME
        ? `https://t.me/${TELEGRAM_USERNAME}?text=${encodeURIComponent(message)}`
        : `https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(message)}`;

      openExternal(url);
      setRsvpStatus(
        copied
          ? 'Открыли личный чат: анкета уже в поле ввода и скопирована — осталось нажать «Отправить».'
          : 'Открыли личный чат с готовым текстом — нажмите «Отправить».',
        'success'
      );
      return;
    }

    const copied = copyText(message);
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

    if (MAX_PROFILE_URL) {
      openExternal(MAX_PROFILE_URL);
    } else if (isMobile) {
      try {
        window.location.href = 'max://';
      } catch (error) {
        openExternal('max://');
      }

      setTimeout(() => {
        if (document.visibilityState === 'visible') openExternal('https://max.ru/');
      }, 900);
    } else {
      openExternal('https://max.ru/');
    }

    const phoneHint = MAX_PROFILE_URL
      ? ''
      : ` Если чат не открылся, найдите меня в MAX по номеру ${MAX_PHONE}.`;

    setRsvpStatus(
      copied
        ? `Анкета скопирована — вставьте её в чат MAX и отправьте.${phoneHint}`
        : `Открыли MAX. Скопируйте текст анкеты из формы и отправьте.${phoneHint}`,
      'success'
    );
  });
}

/* ========== ����-�������: ����-������ iframe ========== */
function initGameAmbient() {
  const container = document.getElementById('gameAmbient');
  if (!container) return;
  const items = ['♥', '♡', '❤', '💕', '♥'];

  function setRise() {
    const rise = Math.max(container.offsetHeight, window.innerHeight) + 80;
    container.style.setProperty('--rise-distance', `-${rise}px`);
  }

  setRise();
  window.addEventListener('resize', setRise);
  window.addEventListener('load', setRise);
  setTimeout(setRise, 500);
  setTimeout(setRise, 1500);

  for (let i = 0; i < 36; i += 1) {
    const s = document.createElement('span');
    s.textContent = items[i % items.length];
    s.style.left = (Math.random() * 100) + '%';
    s.style.fontSize = (12 + Math.random() * 20) + 'px';
    s.style.animationDuration = (12 + Math.random() * 16) + 's';
    s.style.animationDelay = (Math.random() * 12) + 's';
    s.style.setProperty('--drift', (Math.random() * 80 - 40) + 'px');
    container.appendChild(s);
  }
}

initGameAmbient();

(() => {
  const gameFrame = document.getElementById('gameFrame');
  if (!gameFrame) return;
  window.addEventListener('message', (event) => {
    if (!event.data || typeof event.data !== 'object') return;
    if (event.source !== gameFrame.contentWindow) return;
    if (event.data.type === 'wedding-game-height') {
      const h = Number(event.data.height);
      if (h > 0) gameFrame.style.height = Math.max(720, Math.min(2200, Math.ceil(h))) + 'px';
    }
  });
})();
