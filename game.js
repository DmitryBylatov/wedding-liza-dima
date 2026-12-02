/* Интерфейс свадебной игры «три в ряд». Логика — в game-core.js. */
(function () {
  'use strict';

  var Core = window.Match3Core;
  var SIZE = 8;
  var GAP = 6;
  var PAD = 10;
  var HINTS_PER_LEVEL = 3;
  var SAVE_KEY = 'wedding-match3-v1';
  var LEADERBOARD_KEY = 'wedding-match3-leaderboard-v1';
  var GUEST_STORAGE_KEY = 'wedding-v3-guest';
  var FIREBASE_DB = 'https://wedding-liza-dima-default-rtdb.firebaseio.com';
  var ALL_GUESTS = [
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
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var embedded = new URLSearchParams(window.location.search).has('embed');

  var els = {
    board: document.getElementById('board'),
    boardFx: document.getElementById('boardFx'),
    boardFlash: document.getElementById('boardFlash'),
    comboPop: document.getElementById('comboPop'),
    comboMeter: document.getElementById('comboMeter'),
    comboFill: document.getElementById('comboFill'),
    comboValue: document.getElementById('comboValue'),
    levelIntro: document.getElementById('levelIntro'),
    levelIntroEyebrow: document.getElementById('levelIntroEyebrow'),
    levelIntroTitle: document.getElementById('levelIntroTitle'),
    levelIntroSub: document.getElementById('levelIntroSub'),
    ambient: document.getElementById('ambient'),
    confetti: document.getElementById('confetti'),
    goals: document.getElementById('goals'),
    levelNumber: document.getElementById('levelNumber'),
    levelTitle: document.getElementById('levelTitle'),
    levelSubtitle: document.getElementById('levelSubtitle'),
    moves: document.getElementById('movesValue'),
    score: document.getElementById('scoreValue'),
    status: document.getElementById('status'),
    hintButton: document.getElementById('hintButton'),
    hintCount: document.getElementById('hintCount'),
    restartButton: document.getElementById('restartButton'),
    levelList: document.getElementById('levelList'),
    badgeGrid: document.getElementById('badgeGrid'),
    totalStars: document.getElementById('totalStars'),
    finalNote: document.getElementById('finalNote'),
    resetButton: document.getElementById('resetButton'),
    modal: document.getElementById('resultModal'),
    resultEyebrow: document.getElementById('resultEyebrow'),
    resultTitle: document.getElementById('resultTitle'),
    resultStars: document.getElementById('resultStars'),
    resultScore: document.getElementById('resultScore'),
    reward: document.getElementById('resultReward'),
    rewardIcon: document.getElementById('rewardIcon'),
    rewardTitle: document.getElementById('rewardTitle'),
    rewardText: document.getElementById('rewardText'),
    resultHint: document.getElementById('resultHint'),
    primaryAction: document.getElementById('primaryAction'),
    retryAction: document.getElementById('retryAction'),
    levelsAction: document.getElementById('levelsAction'),
    leadersList: document.getElementById('leadersList'),
    leadersEmpty: document.getElementById('leadersEmpty'),
    leaderSave: document.getElementById('leaderSave'),
    leaderSaveName: document.getElementById('leaderSaveName'),
    leaderSaveBtn: document.getElementById('leaderSaveBtn'),
    leaderSaveStatus: document.getElementById('leaderSaveStatus'),
  };

  var tileEls = new Map();
  var tileLayer = null;
  var save = loadSave();
  var session = null;
  var selected = null;
  var busy = false;
  var hintTimer = null;
  var modalMode = 'next';
  var rng = Math.random;
  var nextId = Core.makeIdGenerator(1);

  function emptySave() {
    return { unlocked: 1, best: {}, stars: {}, badges: {}, infiniteBest: 0 };
  }

  function loadSave() {
    var base = emptySave();
    try {
      var raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return base;
      var data = JSON.parse(raw);
      return {
        unlocked: Math.min(Core.LEVELS.length, Math.max(1, Number(data.unlocked) || 1)),
        best: data.best && typeof data.best === 'object' ? data.best : {},
        stars: data.stars && typeof data.stars === 'object' ? data.stars : {},
        badges: data.badges && typeof data.badges === 'object' ? data.badges : {},
        infiniteBest: Math.max(0, Number(data.infiniteBest) || 0),
      };
    } catch (error) {
      return base;
    }
  }

  function allLevelsComplete() {
    return Core.LEVELS.every(function (_, index) { return Boolean(save.badges[index]); });
  }

  function buildInfiniteLevel() {
    return {
      id: '∞',
      title: 'Бесконечный режим',
      subtitle: 'Играйте, пока хватает ходов',
      types: Core.TILE_TYPES.slice(),
      moves: 30,
      goals: [{ kind: 'score', target: 999999 }],
      starScores: [3000, 7000, 12000],
      badge: { title: 'Бесконечность', icon: 'star', text: 'Игра продолжается!' },
      infinite: true,
    };
  }

  function getRegisteredGuest() {
    try {
      var raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
      if (!raw) return '';
      var data = JSON.parse(raw);
      return data && typeof data.guest === 'string' ? data.guest : '';
    } catch (error) {
      return '';
    }
  }

  var leadersCache = null;
  var leadersFetchPromise = null;

  function defaultLeaders() {
    return ALL_GUESTS.map(function (name) {
      return { name: name, score: 0, date: '' };
    });
  }

  function normalizeLeaders(data) {
    var savedMap = Object.create(null);
    var list = [];
    if (Array.isArray(data)) list = data;
    else if (data && typeof data === 'object') list = Object.keys(data).map(function (k) { return data[k]; });

    list.forEach(function (item) {
      if (!item || typeof item.name !== 'string') return;
      var name = String(item.name).slice(0, 24);
      var score = Math.max(0, Number(item.score) || 0);
      if (!savedMap[name] || score > savedMap[name].score) {
        savedMap[name] = { name: name, score: score, date: item.date || '' };
      }
    });

    try {
      var raw = window.localStorage.getItem(LEADERBOARD_KEY);
      var localList = raw ? JSON.parse(raw) : [];
      if (Array.isArray(localList)) {
        localList.forEach(function (item) {
          if (!item || typeof item.name !== 'string') return;
          var name = String(item.name).slice(0, 24);
          var score = Math.max(0, Number(item.score) || 0);
          if (!savedMap[name] || score > savedMap[name].score) {
            savedMap[name] = { name: name, score: score, date: item.date || '' };
          }
        });
      }
    } catch (error) {
      /* ignore */
    }

    return ALL_GUESTS.map(function (name) {
      return savedMap[name] || { name: name, score: 0, date: '' };
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return ALL_GUESTS.indexOf(a.name) - ALL_GUESTS.indexOf(b.name);
    });
  }

  function loadLeaders() {
    return leadersCache || defaultLeaders();
  }

  function fetchLeaders() {
    if (leadersFetchPromise) return leadersFetchPromise;
    leadersFetchPromise = fetch(FIREBASE_DB + '/leaderboard.json')
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        leadersCache = normalizeLeaders(data);
        try { window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(leadersCache)); } catch (e) { /* ignore */ }
        renderLeaders();
        return leadersCache;
      })
      .catch(function () {
        leadersCache = normalizeLeaders(null);
        renderLeaders();
        return leadersCache;
      })
      .then(function (result) {
        leadersFetchPromise = null;
        return result;
      }, function (err) {
        leadersFetchPromise = null;
        throw err;
      });
    return leadersFetchPromise;
  }

  function saveLeaderToFirebase(entry) {
    var key = encodeURIComponent(entry.name);
    return fetch(FIREBASE_DB + '/leaderboard/' + key + '.json', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry)
    }).then(function (res) {
      if (!res.ok) throw new Error('Firebase save failed');
      return res.json();
    });
  }

  function renderLeaders() {
    if (!els.leadersList) return;
    var leaders = loadLeaders();
    els.leadersList.innerHTML = '';
    leaders.forEach(function (entry, index) {
      var li = document.createElement('li');
      li.className = 'leaders-item' + (index === 0 && entry.score > 0 ? ' is-top' : '');
      li.innerHTML =
        '<span class="leaders-item__rank">' + (index + 1) + '</span>' +
        '<span class="leaders-item__name"></span>' +
        '<span class="leaders-item__score"></span>';
      li.querySelector('.leaders-item__name').textContent = entry.name;
      li.querySelector('.leaders-item__score').textContent = entry.score;
      els.leadersList.appendChild(li);
    });
    if (els.leadersEmpty) els.leadersEmpty.hidden = leaders.length > 0;
  }

  function addLeaderEntry(name, score) {
    var cleanName = String(name || '').trim().slice(0, 24);
    if (!cleanName) cleanName = getRegisteredGuest() || 'Гость';
    var leaders = loadLeaders().map(function (e) { return { name: e.name, score: e.score, date: e.date }; });
    var found = false;
    var entryToSave = null;
    leaders.forEach(function (entry) {
      if (entry.name === cleanName) {
        found = true;
        if (score > entry.score) {
          entry.score = Math.max(0, Number(score) || 0);
          entry.date = new Date().toISOString();
          entryToSave = entry;
        } else {
          entryToSave = entry;
        }
      }
    });
    if (!found) {
      entryToSave = { name: cleanName, score: Math.max(0, Number(score) || 0), date: new Date().toISOString() };
      leaders.push(entryToSave);
    }
    leaders.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return ALL_GUESTS.indexOf(a.name) - ALL_GUESTS.indexOf(b.name);
    });
    leadersCache = leaders;
    try { window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(leaders)); } catch (e) { /* ignore */ }
    renderLeaders();

    if (entryToSave && score > 0) {
      return saveLeaderToFirebase(entryToSave).then(function () {
        return { ok: true };
      }).catch(function () {
        return { ok: false };
      });
    }
    return Promise.resolve({ ok: true });
  }

  function notifyParent(type, payload) {
    if (!embedded || window.parent === window) return;
    try {
      window.parent.postMessage(Object.assign({ type: type }, payload || {}), '*');
    } catch (error) {
      /* ignore */
    }
  }

  function reportHeight() {
    if (!embedded) return;
    var page = document.querySelector('.page');
    var height = page ? (page.getBoundingClientRect().bottom + window.scrollY) : document.body.scrollHeight;
    notifyParent('wedding-game-height', { height: Math.ceil(height) });
  }

  function persist() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (error) {
      /* Приватный режим или file:// без хранилища — игра всё равно работает. */
    }
  }

  function wait(ms) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, reducedMotion ? 0 : ms);
    });
  }

  function nextPaint() {
    if (reducedMotion) return wait(0);
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        resolve();
      }
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(finish);
      });
      window.setTimeout(finish, 250);
    });
  }

  var statusTimer = null;
  function setStatus(text, highlight) {
    els.status.textContent = text;
    els.status.classList.toggle('is-highlight', Boolean(highlight));
    if (statusTimer) window.clearTimeout(statusTimer);
    if (highlight) {
      statusTimer = window.setTimeout(function () {
        els.status.classList.remove('is-highlight');
      }, 1800);
    }
  }

  function cellCenter(r, c) {
    var slot = getSlot(r, c);
    if (!slot || !els.boardFx) return null;
    var boardRect = els.board.getBoundingClientRect();
    var slotRect = slot.getBoundingClientRect();
    return {
      x: (slotRect.left - boardRect.left) + slotRect.width / 2,
      y: (slotRect.top - boardRect.top) + slotRect.height / 2,
    };
  }

  function sparklesAtCells(cells) {
    if (!els.boardFx || reducedMotion || !cells || cells.length === 0) return;
    var maxCells = Math.min(cells.length, 8);
    cells.slice(0, maxCells).forEach(function (cell, idx) {
      var p = cellCenter(cell.r, cell.c);
      if (!p) return;
      var colors = ['#f0c36a', '#ffd89b', '#fff8dc', '#e8a4b8', '#9dc2d3'];
      var count = cells.length >= 4 ? 7 : 5;
      for (var i = 0; i < count; i += 1) {
        var s = document.createElement('span');
        s.className = 'sparkle';
        var angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
        var dist = 14 + Math.random() * (cells.length >= 4 ? 28 : 20);
        s.style.left = p.x + 'px';
        s.style.top = p.y + 'px';
        s.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
        s.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
        s.style.setProperty('--size', (5 + Math.random() * 7) + 'px');
        s.style.setProperty('--spark', colors[(i + idx) % colors.length]);
        els.boardFx.appendChild(s);
        (function (el) { window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 760); })(s);
      }
    });
  }

  function floatScoreAt(cells, text, isCombo) {
    if (!els.boardFx || reducedMotion || !cells || cells.length === 0) return;
    var sumX = 0, sumY = 0, count = 0;
    cells.slice(0, 4).forEach(function (cell) {
      var p = cellCenter(cell.r, cell.c);
      if (!p) return;
      sumX += p.x; sumY += p.y; count += 1;
    });
    if (count === 0) return;
    var el = document.createElement('div');
    el.className = 'float-score' + (isCombo ? ' is-combo' : '');
    el.textContent = text;
    el.style.left = (sumX / count) + 'px';
    el.style.top = (sumY / count) + 'px';
    els.boardFx.appendChild(el);
    window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1000);
  }

  function showCombo(text) {
    if (!els.comboPop || reducedMotion) return;
    els.comboPop.textContent = text;
    els.comboPop.classList.remove('show');
    void els.comboPop.offsetWidth;
    els.comboPop.classList.add('show');
    window.setTimeout(function () { els.comboPop.classList.remove('show'); }, 1000);
  }

  function shakeBoard() {
    if (!els.board || reducedMotion) return;
    els.board.classList.remove('is-shaking');
    void els.board.offsetWidth;
    els.board.classList.add('is-shaking');
    window.setTimeout(function () { els.board.classList.remove('is-shaking'); }, 340);
  }

  function spawnConfetti() {
    if (!els.confetti || reducedMotion) return;
    els.confetti.innerHTML = '';
    var colors = ['#e8c77b', '#f2dbe0', '#fff4cc', '#c58fb5', '#9dc2d3', '#b8e2ba'];
    for (var i = 0; i < 60; i += 1) {
      var p = document.createElement('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.setProperty('--c', colors[Math.floor(Math.random() * colors.length)]);
      p.style.setProperty('--dur', (1800 + Math.random() * 2000) + 'ms');
      p.style.setProperty('--rot', (360 + Math.random() * 720) + 'deg');
      p.style.animationDelay = (Math.random() * 400) + 'ms';
      els.confetti.appendChild(p);
    }
    window.setTimeout(function () { if (els.confetti) els.confetti.innerHTML = ''; }, 5000);
  }

  function initAmbient() {
    if (!els.ambient) return;
    els.ambient.innerHTML = '';
    var items = ['✧', '♡', '✦', '✶', '❋'];
    for (var i = 0; i < 18; i += 1) {
      var s = document.createElement('span');
      s.textContent = items[i % items.length];
      s.style.left = (Math.random() * 100) + '%';
      s.style.fontSize = (10 + Math.random() * 16) + 'px';
      s.style.animationDuration = (10 + Math.random() * 16) + 's';
      s.style.animationDelay = (Math.random() * 10) + 's';
      s.style.setProperty('--drift', (Math.random() * 80 - 40) + 'px');
      els.ambient.appendChild(s);
    }
  }

  function setComboMeter(cascade) {
    if (!els.comboMeter || !els.comboFill || !els.comboValue) return;
    var level = Math.max(1, cascade || 1);
    var pct = Math.min(100, (level - 1) * 28);
    els.comboFill.style.width = pct + '%';
    els.comboValue.textContent = 'x' + level;
    els.comboMeter.classList.toggle('is-hot', level >= 2);
    if (level >= 2) {
      els.comboValue.classList.remove('bump');
      void els.comboValue.offsetWidth;
      els.comboValue.classList.add('bump');
    }
  }

  function flashBoard() {
    if (!els.boardFlash || reducedMotion) return;
    els.boardFlash.classList.remove('show');
    void els.boardFlash.offsetWidth;
    els.boardFlash.classList.add('show');
    window.setTimeout(function () {
      if (els.boardFlash) els.boardFlash.classList.remove('show');
    }, 550);
  }

  function showLevelIntro(level, index) {
    if (!els.levelIntro || reducedMotion) return;
    els.levelIntroEyebrow.textContent = level.infinite ? 'Специальный режим' : 'Уровень ' + (index + 1) + ' из ' + Core.LEVELS.length;
    els.levelIntroTitle.textContent = level.title;
    els.levelIntroSub.textContent = level.subtitle;
    els.levelIntro.classList.remove('show');
    void els.levelIntro.offsetWidth;
    els.levelIntro.classList.add('show');
    window.setTimeout(function () {
      if (els.levelIntro) els.levelIntro.classList.remove('show');
    }, 1750);
  }

  function updateSizes() {
    els.board.style.setProperty('--gap', GAP + 'px');
    els.board.style.setProperty('--pad', PAD + 'px');
    var available = els.board.clientWidth - PAD * 2 - GAP * (SIZE - 1);
    var cell = available > 0 ? available / SIZE : 40;
    els.board.style.setProperty('--cell', cell + 'px');
  }

  function getSlot(r, c) {
    return els.board.querySelector('.slot[data-r="' + r + '"][data-c="' + c + '"]');
  }

  function focusSlot(r, c) {
    var target = getSlot(r, c);
    if (!target) return;
    els.board.querySelectorAll('.slot').forEach(function (slot) {
      slot.tabIndex = -1;
    });
    target.tabIndex = 0;
    target.focus();
  }

  function buildSlots() {
    els.board.innerHTML = '';
    tileLayer = document.createElement('div');
    tileLayer.className = 'tile-layer';
    tileLayer.setAttribute('aria-hidden', 'true');

    for (var r = 0; r < SIZE; r += 1) {
      for (var c = 0; c < SIZE; c += 1) {
        var slot = document.createElement('button');
        slot.type = 'button';
        slot.className = 'slot';
        slot.dataset.r = r;
        slot.dataset.c = c;
        slot.tabIndex = r === 0 && c === 0 ? 0 : -1;
        slot.setAttribute('role', 'gridcell');
        slot.setAttribute('aria-label', 'Клетка ' + (r + 1) + ', ' + (c + 1));
        els.board.appendChild(slot);
      }
    }

    els.board.appendChild(tileLayer);

    var shine = document.createElement('div');
    shine.className = 'board-shine';
    shine.setAttribute('aria-hidden', 'true');
    els.board.appendChild(shine);

    var flash = document.createElement('div');
    flash.className = 'board-flash';
    flash.id = 'boardFlash';
    flash.setAttribute('aria-hidden', 'true');
    els.board.appendChild(flash);
    els.boardFlash = flash;

    var fx = document.createElement('div');
    fx.className = 'board-fx';
    fx.id = 'boardFx';
    fx.setAttribute('aria-hidden', 'true');
    els.board.appendChild(fx);
    els.boardFx = fx;
  }

  function createTileElement(tile) {
    var element = document.createElement('div');
    element.className = 'tile';
    element.dataset.id = tile.id;
    element.dataset.type = tile.type;
    element.innerHTML =
      '<div class="tile__face">' +
      '<svg aria-hidden="true"><use href="#icon-' + tile.type + '"></use></svg>' +
      '</div>';
    return element;
  }

  function setTilePosition(tile, r, c) {
    var element = tileEls.get(tile.id);
    if (!element) return;
    element.style.setProperty('--row', r);
    element.style.setProperty('--col', c);
  }

  function renderPositions(animate) {
    if (!animate) els.board.classList.add('no-anim');
    session.board.forEach(function (row, r) {
      row.forEach(function (tile, c) {
        setTilePosition(tile, r, c);
      });
    });
    if (!animate) {
      nextPaint().then(function () {
        els.board.classList.remove('no-anim');
      });
    }
  }

  function renderFreshBoard() {
    updateSizes();
    buildSlots();
    tileEls.clear();
    els.board.classList.add('no-anim');

    session.board.forEach(function (row, r) {
      row.forEach(function (tile, c) {
        var element = createTileElement(tile);
        element.style.setProperty('--row', r);
        element.style.setProperty('--col', c);
        tileLayer.appendChild(element);
        tileEls.set(tile.id, element);
      });
    });

    nextPaint().then(function () {
      els.board.classList.remove('no-anim');
    });
  }

  function goalLabel(goal) {
    if (goal.kind === 'score') return 'Очки';
    return Core.TILE_LABELS[goal.type] || goal.type;
  }

  function goalTarget(goal) {
    return goal.kind === 'score' ? goal.target : goal.count;
  }

  function renderGoals() {
    if (!session) return;
    els.goals.innerHTML = '';

    if (session.isInfinite) {
      var best = Math.max(Number(save.infiniteBest) || 0, session.score);
      var chip = document.createElement('div');
      chip.className = 'goal';
      chip.dataset.type = 'star';
      var pct = best > 0 ? Math.min(100, Math.round((session.score / best) * 100)) : 100;
      chip.style.setProperty('--percent', pct + '%');
      chip.innerHTML =
        '<svg class="goal__icon" aria-hidden="true"><use href="#icon-star"></use></svg>' +
        '<span class="goal__label">Счёт</span>' +
        '<span class="goal__value">' + session.score + '</span>' +
        '<span class="goal__bar" aria-hidden="true"><span></span></span>';
      els.goals.appendChild(chip);

      var bestChip = document.createElement('div');
      bestChip.className = 'goal' + (session.score >= best && session.score > 0 ? ' is-done' : '');
      bestChip.dataset.type = 'heart';
      bestChip.style.setProperty('--percent', '100%');
      bestChip.innerHTML =
        '<svg class="goal__icon" aria-hidden="true"><use href="#icon-heart"></use></svg>' +
        '<span class="goal__label">Рекорд</span>' +
        '<span class="goal__value">' + best + '</span>' +
        '<span class="goal__bar" aria-hidden="true"><span></span></span>';
      els.goals.appendChild(bestChip);
      return;
    }

    var progress = Core.goalProgress(session.level.goals, session.score, session.collected);
    progress.forEach(function (item) {
      var chipNormal = document.createElement('div');
      chipNormal.className = 'goal' + (item.done ? ' is-done' : '');
      chipNormal.dataset.type = item.type || 'star';
      chipNormal.style.setProperty('--percent', item.percent + '%');
      chipNormal.innerHTML =
        '<svg class="goal__icon" aria-hidden="true"><use href="#icon-' + (item.type || 'star') + '"></use></svg>' +
        '<span class="goal__label">' + goalLabel(item) + '</span>' +
        '<span class="goal__value">' + item.current + '/' + goalTarget(item) + '</span>' +
        '<span class="goal__bar" aria-hidden="true"><span></span></span>';
      els.goals.appendChild(chipNormal);
    });
  }

  function updateHUD() {
    if (!session) return;
    if (session.isInfinite) {
      var bestNow = Math.max(Number(save.infiniteBest) || 0, session.score);
      els.levelNumber.textContent = 'Бесконечный режим';
      els.levelTitle.textContent = '∞ ' + session.level.title;
      els.levelSubtitle.textContent = 'Лучший результат: ' + bestNow;
    } else {
      els.levelNumber.textContent = 'Уровень ' + (session.index + 1) + ' из ' + Core.LEVELS.length;
      els.levelTitle.textContent = session.level.title;
      els.levelSubtitle.textContent = session.level.subtitle;
    }
    els.moves.textContent = session.movesLeft;
    els.moves.classList.toggle('is-low', session.movesLeft <= 4);
    var prevScore = Number(els.score.textContent) || 0;
    els.score.textContent = session.score;
    if (session.score > prevScore) {
      els.score.classList.remove('bump');
      void els.score.offsetWidth;
      els.score.classList.add('bump');
      window.setTimeout(function () { els.score.classList.remove('bump'); }, 400);
    }
    els.hintCount.textContent = session.hintsLeft;
    els.hintButton.disabled = session.hintsLeft <= 0 || busy;
    renderGoals();
  }

  function renderSidebar() {
    var activeIndex = session && !session.isInfinite ? session.index : (session && session.isInfinite ? -1 : Math.max(0, save.unlocked - 1));

    els.levelList.innerHTML = '';
    Core.LEVELS.forEach(function (level, index) {
      var unlocked = index + 1 <= save.unlocked;
      var stars = Math.min(3, Math.max(0, Number(save.stars[index]) || 0));
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-item' +
        (unlocked ? '' : ' is-locked') +
        (index === activeIndex ? ' is-active' : '');
      button.disabled = !unlocked;
      button.setAttribute('aria-label',
        'Уровень ' + (index + 1) + ': ' + level.title +
        (unlocked ? ', звёзд ' + stars : ', закрыт'));
      button.innerHTML =
        '<span class="level-item__number">' + (unlocked ? level.id : '·') + '</span>' +
        '<span class="level-item__body">' +
        '<span class="level-item__title">' + level.title + '</span>' +
        '<span class="level-item__stars">' +
        (unlocked ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : 'закрыт') +
        '</span></span>' +
        (unlocked ? '' : '<span class="level-item__lock" aria-hidden="true">✧</span>');
      if (unlocked) {
        button.addEventListener('click', function () {
          if (busy && els.modal.hidden) return;
          startLevel(index);
        });
      }
      els.levelList.appendChild(button);
    });

    if (allLevelsComplete()) {
      var infBtn = document.createElement('button');
      infBtn.type = 'button';
      infBtn.className = 'level-item' + (session && session.isInfinite ? ' is-active' : '');
      infBtn.innerHTML =
        '<span class="level-item__number">∞</span>' +
        '<span class="level-item__body">' +
        '<span class="level-item__title">Бесконечный режим</span>' +
        '<span class="level-item__stars">рекорд: ' + (Number(save.infiniteBest) || 0) + '</span></span>';
      infBtn.addEventListener('click', function () {
        if (busy && els.modal.hidden) return;
        startInfinite();
      });
      els.levelList.appendChild(infBtn);
    }

    els.badgeGrid.innerHTML = '';
    var unlockedBadges = 0;
    Core.LEVELS.forEach(function (level, index) {
      var unlocked = Boolean(save.badges[index]);
      if (unlocked) unlockedBadges += 1;
      var badge = document.createElement('div');
      badge.className = 'badge' + (unlocked ? ' is-unlocked' : '');
      badge.dataset.type = level.badge.icon;
      badge.innerHTML =
        '<svg class="badge__icon" aria-hidden="true"><use href="#icon-' + level.badge.icon + '"></use></svg>' +
        '<span class="badge__title">' + (unlocked ? level.badge.title : '???') + '</span>' +
        '<span class="badge__note">' + (unlocked ? 'получена' : 'уровень ' + level.id) + '</span>';
      els.badgeGrid.appendChild(badge);
    });

    var totalStars = Core.LEVELS.reduce(function (sum, level, index) {
      return sum + (Number(save.stars[index]) || 0);
    }, 0);
    els.totalStars.textContent = totalStars;

    if (unlockedBadges === Core.LEVELS.length) {
      els.finalNote.textContent = 'Все награды собраны. Этот день — наш общий подарок!';
      els.finalNote.classList.add('is-complete');
    } else {
      els.finalNote.textContent = 'Пройдите все уровни, чтобы собрать поздравление.';
      els.finalNote.classList.remove('is-complete');
    }
  }

  function clearSelectionMarks() {
    els.board.querySelectorAll('.is-selected').forEach(function (element) {
      element.classList.remove('is-selected');
    });
    tileEls.forEach(function (element) {
      element.classList.remove('is-selected');
    });
  }

  function clearHover() {
    tileEls.forEach(function (element) {
      element.classList.remove('is-hover');
    });
  }

  function clearSelection() {
    selected = null;
    clearSelectionMarks();
  }

  function markSelection() {
    clearSelectionMarks();
    if (!selected) return;
    var slot = getSlot(selected.r, selected.c);
    if (slot) slot.classList.add('is-selected');
    var tile = session.board[selected.r][selected.c];
    if (tile) {
      var element = tileEls.get(tile.id);
      if (element) element.classList.add('is-selected');
    }
  }

  function clearHint() {
    if (hintTimer) {
      window.clearTimeout(hintTimer);
      hintTimer = null;
    }
    els.board.querySelectorAll('.is-hint').forEach(function (element) {
      element.classList.remove('is-hint');
    });
  }

  function handleSelect(r, c) {
    if (!session || busy || !session.board[r][c]) return;
    clearHint();

    if (!selected) {
      selected = { r: r, c: c };
      markSelection();
      setStatus('Фишка выбрана. Теперь выберите соседнюю.');
      return;
    }

    if (selected.r === r && selected.c === c) {
      clearSelection();
      setStatus('Выбор снят.');
      return;
    }

    if (Core.areAdjacent(selected, { r: r, c: c })) {
      attemptSwap(selected, { r: r, c: c });
      return;
    }

    selected = { r: r, c: c };
    markSelection();
    setStatus('Можно обменять только соседние фишки.');
  }

  function attemptSwap(a, b) {
    busy = true;
    clearSelection();
    clearHint();
    els.hintButton.disabled = true;
    setComboMeter(1);
    els.board.classList.remove('is-combo');

    Core.swap(session.board, a, b);
    renderPositions(true);
    setStatus('Меняем фишки…');

    wait(250).then(function () {
      var matches = Core.findMatches(session.board);
      if (!matches.runs.length) {
        Core.swap(session.board, a, b);
        renderPositions(true);
        shakeBoard();
        [a, b].forEach(function (pos) {
          var tile = session.board[pos.r][pos.c];
          var el = tile && tileEls.get(tile.id);
          if (el) {
            el.classList.add('is-invalid');
            window.setTimeout(function () { el.classList.remove('is-invalid'); }, 340);
          }
        });
        setStatus('Обмен не подошёл — нужна линия из трёх.');
        return wait(250).then(function () {
          busy = false;
          updateHUD();
        });
      }

      session.movesLeft = Math.max(0, session.movesLeft - 1);
      updateHUD();
      return resolveMatches().then(function () {
        var progress = Core.goalProgress(session.level.goals, session.score, session.collected);
        if (Core.allGoalsDone(progress)) {
          finishLevel(true);
          return;
        }
        if (session.movesLeft <= 0) {
          finishLevel(false);
          return;
        }
        if (!Core.findPossibleMove(session.board)) {
          finishLevel(false, 'no-moves');
          return;
        }
        setComboMeter(1);
        els.board.classList.remove('is-combo');
        busy = false;
        updateHUD();
      }).catch(function (err) {
        console.error('Match3 resolve error', err);
        busy = false;
        updateHUD();
      });
    }).catch(function (err) {
      console.error('Match3 swap error', err);
      busy = false;
      updateHUD();
    });
  }

  function resolveMatches() {
    var cascade = 1;

    function step() {
      var matches = Core.findMatches(session.board);
      if (!matches.runs.length) return Promise.resolve();

      var points = Core.scoreForMatches(matches, cascade);
      var collected = Core.collectedFromMatches(matches, session.board);
      session.score += points;
      Object.keys(collected).forEach(function (type) {
        session.collected[type] = (session.collected[type] || 0) + collected[type];
      });
      updateHUD();
      setComboMeter(cascade);
      els.board.classList.toggle('is-combo', cascade >= 2);
      var hasBigMatch = matches.runs.some(function (run) { return run.length >= 4; });
      if (hasBigMatch || cascade >= 2) flashBoard();
      setStatus(cascade > 1
        ? 'Цепочка ×' + cascade + '! +' + points + ' очков.'
        : (hasBigMatch ? 'Отличный ход! +' + points + ' очков.' : 'Линия собрана: +' + points + ' очков.'),
        cascade > 1 || hasBigMatch);

      sparklesAtCells(matches.cells);
      floatScoreAt(matches.cells, '+' + points, cascade > 1 || hasBigMatch);
      if (cascade > 1) showCombo('Комбо ×' + cascade + '!');
      else if (hasBigMatch) showCombo('Супер-ход!');

      matches.cells.forEach(function (cell) {
        var tile = session.board[cell.r][cell.c];
        var element = tile && tileEls.get(tile.id);
        if (element) element.classList.add('is-clearing');
      });

      return wait(250).then(function () {
        matches.cells.forEach(function (cell) {
          var tile = session.board[cell.r][cell.c];
          var element = tile && tileEls.get(tile.id);
          if (element) {
            element.remove();
            tileEls.delete(tile.id);
          }
          session.board[cell.r][cell.c] = null;
        });

        var collapse = Core.collapseAndRefill(
          session.board,
          session.level.types,
          rng,
          nextId
        );

        collapse.moves.forEach(function (move) {
          setTilePosition(move.tile, move.to.r, move.to.c);
        });

        collapse.spawns.forEach(function (spawn) {
          var element = createTileElement(spawn.tile);
          element.classList.add('is-spawning');
          element.style.setProperty('--row', spawn.fromRow);
          element.style.setProperty('--col', spawn.c);
          tileLayer.appendChild(element);
          tileEls.set(spawn.tile.id, element);
          window.setTimeout(function () { element.classList.remove('is-spawning'); }, 320);
        });

        return nextPaint().then(function () {
          collapse.spawns.forEach(function (spawn) {
            setTilePosition(spawn.tile, spawn.r, spawn.c);
          });
          return wait(300);
        });
      }).then(function () {
        cascade += 1;
        return step();
      });
    }

    return step();
  }

  function doShuffle() {
    setStatus('Ходов больше нет — перемешиваем поле.');
    var result = Core.reshuffle(session.board, session.level.types, rng);

    result.placements.forEach(function (place) {
      var element = tileEls.get(place.tile.id);
      if (element && element.dataset.type !== place.tile.type) {
        element.dataset.type = place.tile.type;
        var use = element.querySelector('use');
        if (use) use.setAttribute('href', '#icon-' + place.tile.type);
      }
      setTilePosition(place.tile, place.r, place.c);
    });

    return nextPaint().then(function () {
      return wait(360);
    }).then(function () {
      setStatus('Поле обновлено — ищите новую линию.');
    });
  }

  function showHint() {
    if (!session || busy || session.hintsLeft <= 0) return;
    var move = Core.findPossibleMove(session.board);
    if (!move) {
      finishLevel(false, 'no-moves');
      return;
    }

    session.hintsLeft -= 1;
    clearHint();
    [move.a, move.b].forEach(function (position) {
      var slot = getSlot(position.r, position.c);
      if (slot) slot.classList.add('is-hint');
      var tile = session.board[position.r] && session.board[position.r][position.c];
      var el = tile && tileEls.get(tile.id);
      if (el) el.classList.add('is-hint');
    });
    updateHUD();
    setStatus('Подсказка: попробуйте обменять подсвеченные фишки.', true);
    hintTimer = window.setTimeout(clearHint, 2800);
  }

  function hideModal() {
    els.modal.hidden = true;
    if (els.confetti) els.confetti.innerHTML = '';
    reportHeight();
  }

  function showResult(won, stars, reason) {
    var level = session.level;
    var progress = Core.goalProgress(level.goals, session.score, session.collected);
    els.resultStars.innerHTML = '';
    els.reward.hidden = !won;
    els.retryAction.hidden = !won;
    els.levelsAction.textContent = 'К списку уровней';
    if (els.leaderSave) { els.leaderSave.hidden = true; els.leaderSaveStatus.textContent = ''; }

    if (session.isInfinite) {
      var noMovesInf = reason === 'no-moves';
      els.resultEyebrow.textContent = 'Бесконечный режим';
      els.resultTitle.textContent = noMovesInf ? 'Комбинаций больше нет' : 'Игра окончена';
      els.resultScore.textContent = 'Очки: ' + session.score + ' · рекорд: ' + (Number(save.infiniteBest) || 0);
      var guestName = getRegisteredGuest();
      els.resultHint.textContent = noMovesInf
        ? 'Доступных ходов не осталось. Вы можете опубликовать результат в таблице лидеров.'
        : 'Ходы закончились. Вы можете опубликовать результат в таблице лидеров.';
      els.reward.hidden = true;
      els.retryAction.hidden = true;
      modalMode = 'infinite-retry';
      els.primaryAction.textContent = 'Сыграть ещё раз';
      els.primaryAction.hidden = false;
      els.levelsAction.textContent = 'К списку уровней';
      if (els.leaderSave) {
        els.leaderSave.hidden = session.score <= 0;
        if (els.leaderSaveName) {
          els.leaderSaveName.textContent = guestName || 'Гость';
        }
        if (els.leaderSaveBtn) {
          els.leaderSaveBtn.disabled = !guestName;
          els.leaderSaveBtn.textContent = 'Опубликовать';
        }
        if (els.leaderSaveStatus) {
          els.leaderSaveStatus.textContent = !guestName
            ? 'Не удалось определить гостя. Вернитесь на сайт и войдите заново.'
            : (session.score > 0 ? 'Рекорд будет сохранён под вашим именем.' : '');
        }
      }
      els.modal.hidden = false;
      els.primaryAction.focus();
      reportHeight();
      return;
    }

    if (won) {
      var i;
      for (i = 0; i < 3; i += 1) {
        var star = document.createElement('span');
        star.textContent = i < stars ? '★' : '☆';
        els.resultStars.appendChild(star);
      }
      els.resultEyebrow.textContent = level.final ? 'Финальная награда' : 'Уровень ' + level.id + ' пройден';
      els.resultTitle.textContent = level.final ? 'Все уровни пройдены!' : level.title;
      els.resultScore.textContent = 'Очки: ' + session.score + ' · звёзд: ' + stars + ' из 3';
      els.rewardIcon.innerHTML = '<svg aria-hidden="true"><use href="#icon-' + level.badge.icon + '"></use></svg>';
      els.rewardTitle.textContent = 'Награда: ' + level.badge.title;
      els.rewardText.textContent = level.badge.text;
      if (level.final) {
        els.resultHint.textContent = 'Вы собрали все награды! Теперь доступен бесконечный режим — играйте, сколько хочется.';
        modalMode = 'infinite';
        els.primaryAction.textContent = 'Бесконечный режим';
        els.primaryAction.hidden = false;
        els.retryAction.hidden = false;
        els.retryAction.textContent = 'Сыграть ещё раз';
        els.levelsAction.textContent = 'Посмотреть награды';
      } else {
        els.resultHint.textContent = 'Награда добавлена в коллекцию — её можно посмотреть справа.';
        modalMode = 'next';
        els.primaryAction.textContent = 'Следующий уровень';
        els.primaryAction.hidden = false;
        els.retryAction.textContent = 'Сыграть ещё раз';
      }
    } else {
      var noMoves = reason === 'no-moves';
      var incomplete = progress.filter(function (item) {
        return !item.done;
      }).map(function (item) {
        return goalLabel(item) + ': ' + item.current + '/' + goalTarget(item);
      });
      els.resultEyebrow.textContent = noMoves ? 'Комбинаций больше нет' : 'Попробуйте ещё раз';
      els.resultTitle.textContent = noMoves ? 'Нет доступных ходов' : 'Ходы закончились';
      els.resultScore.textContent = 'Итоговый счёт: ' + session.score + ' очков';
      els.resultHint.textContent = noMoves
        ? 'На поле не осталось доступных комбинаций. Игра завершена с итоговым счётом ' + session.score + '.'
        : 'Не хватило: ' + (incomplete.join(', ') || 'нескольких удачных ходов') + '.';
      modalMode = 'retry';
      els.primaryAction.textContent = 'Повторить уровень';
      els.primaryAction.hidden = false;
      els.retryAction.hidden = true;
    }

    els.modal.hidden = false;
    els.primaryAction.focus();
    reportHeight();
  }

  function finishLevel(won, reason) {
    busy = true;
    clearSelection();
    clearHint();
    var stars = won ? Core.starsForScore(session.score, session.level.starScores) : 0;

    if (session.isInfinite) {
      save.infiniteBest = Math.max(Number(save.infiniteBest) || 0, session.score);
      persist();
      renderSidebar();
      showResult(false, 0, reason);
      return;
    }

    if (won) {
      var index = session.index;
      save.best[index] = Math.max(Number(save.best[index]) || 0, session.score);
      save.stars[index] = Math.max(Number(save.stars[index]) || 0, stars);
      save.badges[index] = true;
      save.unlocked = Math.max(save.unlocked, Math.min(index + 2, Core.LEVELS.length));
      persist();
    }

    renderSidebar();
    showResult(won, stars, reason);
    if (won) spawnConfetti();
  }

  function startInfinite() {
    if (!allLevelsComplete()) {
      setStatus('Сначала пройдите все уровни, чтобы открыть бесконечный режим.');
      return;
    }
    hideModal();
    clearHint();
    clearSelection();
    clearHover();
    busy = false;
    if (els.boardFx) els.boardFx.innerHTML = '';
    if (els.comboPop) { els.comboPop.classList.remove('show'); els.comboPop.textContent = ''; }
    els.board.classList.remove('is-combo');
    setComboMeter(1);

    var level = buildInfiniteLevel();
    rng = Core.createRng((Date.now() ^ 0x9e3779b9) >>> 0);
    nextId = Core.makeIdGenerator(1);
    session = {
      index: -1,
      level: level,
      board: Core.createBoard(SIZE, level.types, rng, nextId),
      movesLeft: level.moves,
      score: 0,
      collected: Object.create(null),
      hintsLeft: HINTS_PER_LEVEL,
      isInfinite: true,
    };

    renderFreshBoard();
    renderSidebar();
    updateHUD();
    setStatus('Бесконечный режим: набирайте как можно больше очков!', true);
    showLevelIntro(level, -1);
  }

  function startLevel(index) {
    if (index < 0 || index >= Core.LEVELS.length) return;
    if (index + 1 > save.unlocked) {
      setStatus('Этот уровень пока закрыт.');
      return;
    }

    hideModal();
    clearHint();
    clearSelection();
    clearHover();
    busy = false;
    if (els.boardFx) els.boardFx.innerHTML = '';
    if (els.comboPop) { els.comboPop.classList.remove('show'); els.comboPop.textContent = ''; }
    els.board.classList.remove('is-combo');
    setComboMeter(1);

    var level = Core.getLevel(index);
    rng = Core.createRng((Date.now() ^ (index * 2654435761)) >>> 0);
    nextId = Core.makeIdGenerator(1);
    session = {
      index: index,
      level: level,
      board: Core.createBoard(SIZE, level.types, rng, nextId),
      movesLeft: level.moves,
      score: 0,
      collected: Object.create(null),
      hintsLeft: HINTS_PER_LEVEL,
    };

    renderFreshBoard();
    renderSidebar();
    updateHUD();
    setStatus(level.subtitle + '. Выберите две соседние фишки.');
    showLevelIntro(level, index);
  }

  els.board.addEventListener('click', function (event) {
    var slot = event.target.closest('.slot');
    if (!slot) return;
    handleSelect(Number(slot.dataset.r), Number(slot.dataset.c));
  });

  els.board.addEventListener('pointerover', function (event) {
    var slot = event.target.closest('.slot');
    if (!slot || !session) return;
    clearHover();
    var r = Number(slot.dataset.r);
    var c = Number(slot.dataset.c);
    var tile = session.board[r] && session.board[r][c];
    if (tile) {
      var el = tileEls.get(tile.id);
      if (el) el.classList.add('is-hover');
    }
  });

  els.board.addEventListener('pointerleave', clearHover);

  els.board.addEventListener('keydown', function (event) {
    var slot = event.target.closest('.slot');
    if (!slot) return;
    var r = Number(slot.dataset.r);
    var c = Number(slot.dataset.c);
    var directions = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };

    if (directions[event.key]) {
      event.preventDefault();
      var dr = directions[event.key][0];
      var dc = directions[event.key][1];
      var targetR = Math.min(SIZE - 1, Math.max(0, r + dr));
      var targetC = Math.min(SIZE - 1, Math.max(0, c + dc));
      focusSlot(targetR, targetC);
    } else if (event.key === 'Escape') {
      clearSelection();
      clearHint();
    }
  });

  els.hintButton.addEventListener('click', showHint);
  els.restartButton.addEventListener('click', function () {
    if (!session || busy) return;
    if (session.isInfinite) startInfinite();
    else startLevel(session.index);
  });

  els.primaryAction.addEventListener('click', function () {
    if (modalMode === 'infinite' || modalMode === 'infinite-retry') {
      startInfinite();
      return;
    }
    if (modalMode === 'rewards') {
      hideModal();
      document.querySelector('.side-card--rewards').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      return;
    }
    if (modalMode === 'retry') {
      startLevel(session.index);
      return;
    }
    startLevel(Math.min(session.index + 1, Core.LEVELS.length - 1));
  });

  els.retryAction.addEventListener('click', function () {
    if (session && session.isInfinite) {
      startInfinite();
      return;
    }
    startLevel(session.index);
  });

  els.levelsAction.addEventListener('click', function () {
    hideModal();
    if (modalMode === 'infinite') {
      document.querySelector('.side-card--rewards').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      return;
    }
    document.querySelector('.side-card--levels').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
  });

  els.modal.querySelector('[data-close-modal]').addEventListener('click', hideModal);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !els.modal.hidden) hideModal();
  });

  els.resetButton.addEventListener('click', function () {
    if (!window.confirm('Сбросить все уровни, звёзды и награды?')) return;
    save = emptySave();
    persist();
    startLevel(0);
    setStatus('Прогресс сброшен. Начинаем заново!');
  });

  if (els.leaderSaveBtn) {
    els.leaderSaveBtn.addEventListener('click', function () {
      if (!session || !session.isInfinite) return;
      var name = getRegisteredGuest();
      if (!name) {
        if (els.leaderSaveStatus) els.leaderSaveStatus.textContent = 'Не удалось определить гостя. Вернитесь на сайт и войдите заново.';
        return;
      }
      els.leaderSaveBtn.disabled = true;
      els.leaderSaveBtn.textContent = 'Публикуем...';
      addLeaderEntry(name, session.score).then(function (result) {
        if (result && result.ok) {
          if (els.leaderSaveStatus) els.leaderSaveStatus.textContent = 'Результат опубликован в таблице лидеров.';
          els.leaderSaveBtn.textContent = 'Опубликовано';
        } else {
          if (els.leaderSaveStatus) els.leaderSaveStatus.textContent = 'Результат сохранён локально, но не удалось отправить на сервер. Проверьте интернет.';
          els.leaderSaveBtn.disabled = false;
          els.leaderSaveBtn.textContent = 'Опубликовать';
        }
        renderLeaders();
        reportHeight();
      });
    });
  }

  window.addEventListener('resize', function () {
    updateSizes();
    reportHeight();
  });
  if (window.ResizeObserver) {
    new window.ResizeObserver(updateSizes).observe(els.board);
  }

  renderLeaders();
  fetchLeaders();
  window.setInterval(fetchLeaders, 30000);
  initAmbient();
  startLevel(0);

  if (embedded) {
    window.addEventListener('load', reportHeight);
    window.setTimeout(reportHeight, 300);
    window.setTimeout(reportHeight, 1200);
  }
})();
