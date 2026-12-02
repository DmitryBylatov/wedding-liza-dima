const GUESTS = {
  groom: {
    label: 'Сторона жениха',
    owner: 'Дмитрий',
    people: [
      'Дмитрий',
      'Алексей Смирнов',
      'Михаил Петров',
      'Сергей Волков',
      'Андрей Кузнецов',
      'Дмитрий Соколов',
    ],
  },
  bride: {
    label: 'Сторона невесты',
    owner: 'Елизавета',
    people: [
      'Елизавета',
      'Анна Иванова',
      'Екатерина Морозова',
      'Ольга Новикова',
      'Татьяна Лебедева',
      'Мария Павлова',
    ],
  },
};

const STORAGE_KEY = 'wedding-v3-guest';
const OWNER_PASSWORD = '1212';

const steps = Array.from(document.querySelectorAll('.step[data-step]'));
const guestList = document.getElementById('guestList');
const guestTitle = document.getElementById('guestTitle');
const guestLead = document.getElementById('guestLead');
const toConfirmBtn = document.getElementById('toConfirmBtn');
const confirmName = document.getElementById('confirmName');
const confirmSide = document.getElementById('confirmSide');
const doneTitle = document.getElementById('doneTitle');
const doneLead = document.getElementById('doneLead');
const doneNote = document.getElementById('doneNote');
const passwordModal = document.getElementById('passwordModal');
const passwordInput = document.getElementById('passwordInput');
const passwordStatus = document.getElementById('passwordStatus');
const passwordSubmit = document.getElementById('passwordSubmit');
const passwordCancel = document.getElementById('passwordCancel');

const state = {
  side: null,
  guest: null,
  ownerVerified: false,
  pendingOwner: null,
};

function showStep(name) {
  steps.forEach((step) => {
    const active = step.dataset.step === name;
    step.hidden = !active;
    step.classList.toggle('is-active', active);
  });

  const activeStep = steps.find((step) => step.dataset.step === name);
  if (activeStep) {
    const focusTarget = activeStep.querySelector('button:not([disabled]), [href], input, select, textarea');
    if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
    }
  }

  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderGuests() {
  const group = GUESTS[state.side];
  if (!group) return;

  guestTitle.textContent = state.side === 'groom' ? 'Гости со стороны жениха' : 'Гости со стороны невесты';
  guestLead.textContent = 'Найдите и выберите своё имя в списке.';
  guestList.innerHTML = '';

  group.people.forEach((name) => {
    const isOwner = name === group.owner;
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'guest-option';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', state.guest === name ? 'true' : 'false');
    option.dataset.guest = name;
    option.innerHTML = `
      <span class="guest-option__mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6 9 17l-5-5"/></svg>
      </span>
      <span class="guest-option__name"></span>
      ${isOwner ? '<span class="guest-option__role">Пароль</span>' : ''}
    `;
    option.querySelector('.guest-option__name').textContent = name;
    option.addEventListener('click', () => selectGuest(name));
    guestList.appendChild(option);
  });

  toConfirmBtn.disabled = !state.guest;
}

function isOwnerGuest(side, name) {
  return Boolean(side && GUESTS[side] && GUESTS[side].owner === name);
}

function openPasswordModal(name) {
  state.pendingOwner = name;
  passwordStatus.textContent = '';
  passwordInput.value = '';
  passwordModal.hidden = false;
  passwordInput.focus({ preventScroll: true });
}

function closePasswordModal() {
  passwordModal.hidden = true;
  passwordStatus.textContent = '';
  passwordInput.value = '';
  state.pendingOwner = null;
}

function confirmOwnerPassword() {
  const value = passwordInput.value.trim();
  if (value !== OWNER_PASSWORD) {
    passwordStatus.textContent = 'Неверный пароль. Попробуйте ещё раз.';
    passwordInput.focus({ preventScroll: true });
    passwordInput.select();
    return;
  }

  state.guest = state.pendingOwner;
  state.ownerVerified = true;
  guestList.querySelectorAll('.guest-option').forEach((option) => {
    option.setAttribute('aria-selected', option.dataset.guest === state.guest ? 'true' : 'false');
  });
  toConfirmBtn.disabled = false;
  closePasswordModal();
}

function selectGuest(name) {
  if (isOwnerGuest(state.side, name) && !(state.ownerVerified && state.guest === name)) {
    openPasswordModal(name);
    return;
  }

  state.guest = name;
  if (!isOwnerGuest(state.side, name)) {
    state.ownerVerified = false;
  }
  guestList.querySelectorAll('.guest-option').forEach((option) => {
    option.setAttribute('aria-selected', option.dataset.guest === name ? 'true' : 'false');
  });
  toConfirmBtn.disabled = false;
}

function openConfirm() {
  if (!state.side || !state.guest) return;
  confirmName.textContent = state.guest;
  confirmSide.textContent = GUESTS[state.side].label;
  showStep('confirm');
}

function enterSite() {
  if (!state.side || !state.guest) return;

  const owner = isOwnerGuest(state.side, state.guest);
  const role = owner ? (state.side === 'groom' ? 'groom' : 'bride') : 'guest';
  const payload = { side: state.side, guest: state.guest, role: role };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    // localStorage may be unavailable in private mode; ignore.
  }

  window.location.href = 'site.html';
}

function restoreState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    if (!saved || !GUESTS[saved.side] || !GUESTS[saved.side].people.includes(saved.guest)) {
      return false;
    }
    state.side = saved.side;
    state.guest = saved.guest;
    return true;
  } catch (error) {
    return false;
  }
}

document.querySelector('[data-action="to-side"]').addEventListener('click', () => {
  showStep('side');
});

document.querySelector('[data-action="back-welcome"]').addEventListener('click', () => {
  showStep('welcome');
});

document.querySelectorAll('[data-side]').forEach((button) => {
  button.addEventListener('click', () => {
    const side = button.dataset.side;
    if (!GUESTS[side]) return;
    if (state.side !== side) {
      state.guest = null;
      state.ownerVerified = false;
      state.pendingOwner = null;
    }
    state.side = side;
    renderGuests();
    showStep('guest');
  });
});

document.querySelector('[data-action="back-side"]').addEventListener('click', () => {
  showStep('side');
});

toConfirmBtn.addEventListener('click', openConfirm);

document.querySelector('[data-action="back-guest"]').addEventListener('click', () => {
  renderGuests();
  showStep('guest');
});

document.querySelector('[data-action="enter"]').addEventListener('click', enterSite);

passwordSubmit.addEventListener('click', confirmOwnerPassword);
passwordCancel.addEventListener('click', closePasswordModal);
passwordInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    confirmOwnerPassword();
  }
});
passwordModal.addEventListener('click', (event) => {
  if (event.target === passwordModal) closePasswordModal();
});

var params = new URLSearchParams(window.location.search);
if (params.get('reset') === '1') {
  try { localStorage.removeItem(STORAGE_KEY); } catch (error) {}
  state.side = null;
  state.guest = null;
} else {
  restoreState();
}

showStep('welcome');