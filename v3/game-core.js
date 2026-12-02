/* Логика «три в ряд» без привязки к DOM.
   Файл работает и в браузере (window.Match3Core), и в тестовой странице. */
(function (global) {
  'use strict';

  var TILE_TYPES = ['heart', 'ring', 'rose', 'glass', 'camera', 'star'];

  var TILE_LABELS = {
    heart: 'сердечко',
    ring: 'кольцо',
    rose: 'роза',
    glass: 'бокал',
    camera: 'фотоаппарат',
    star: 'звезда',
  };

  var LEVELS = [
    {
      id: 1,
      title: 'Первый тост',
      subtitle: 'Начнём с тёплого приветствия',
      types: ['heart', 'ring', 'rose', 'glass', 'camera'],
      moves: 20,
      goals: [
        { kind: 'score', target: 900 },
        { kind: 'collect', type: 'heart', count: 8 },
      ],
      starScores: [900, 1500, 2200],
      badge: {
        title: 'Первый тост',
        icon: 'glass',
        text: 'Настроение праздника создано.',
      },
    },
    {
      id: 2,
      title: 'Кольца и улыбки',
      subtitle: 'Соберите символы обещания',
      types: ['heart', 'ring', 'rose', 'glass', 'camera'],
      moves: 18,
      goals: [
        { kind: 'score', target: 1400 },
        { kind: 'collect', type: 'ring', count: 10 },
      ],
      starScores: [1400, 2100, 2900],
      badge: {
        title: 'Обещание',
        icon: 'ring',
        text: 'Кольца сошлись — пора произносить «да».',
      },
    },
    {
      id: 3,
      title: 'Букет невесты',
      subtitle: 'Цветы и сердца вместе',
      types: TILE_TYPES.slice(),
      moves: 18,
      goals: [
        { kind: 'score', target: 1700 },
        { kind: 'collect', type: 'rose', count: 8 },
        { kind: 'collect', type: 'heart', count: 7 },
      ],
      starScores: [1700, 2500, 3400],
      badge: {
        title: 'Букет',
        icon: 'rose',
        text: 'Букет собран, можно идти к церемонии.',
      },
    },
    {
      id: 4,
      title: 'Фейерверк',
      subtitle: 'Искры праздника повсюду',
      types: TILE_TYPES.slice(),
      moves: 17,
      goals: [
        { kind: 'score', target: 2100 },
        { kind: 'collect', type: 'glass', count: 8 },
      ],
      starScores: [2100, 3000, 4000],
      badge: {
        title: 'Искры',
        icon: 'star',
        text: 'Вечер заискрился.',
      },
    },
    {
      id: 5,
      title: 'Фотосессия',
      subtitle: 'Запечатлеем сладкий момент',
      types: TILE_TYPES.slice(),
      moves: 17,
      goals: [
        { kind: 'score', target: 2500 },
        { kind: 'collect', type: 'camera', count: 8 },
        { kind: 'collect', type: 'ring', count: 7 },
      ],
      starScores: [2500, 3500, 4600],
      badge: {
        title: 'Кадр на память',
        icon: 'camera',
        text: 'Самые яркие кадры вечера сохранены.',
      },
    },
    {
      id: 6,
      title: 'Счастье навсегда',
      subtitle: 'Последний уровень — самый важный',
      types: TILE_TYPES.slice(),
      moves: 17,
      goals: [
        { kind: 'score', target: 2800 },
        { kind: 'collect', type: 'star', count: 8 },
        { kind: 'collect', type: 'heart', count: 8 },
      ],
      starScores: [2800, 3800, 5000],
      badge: {
        title: 'Счастье навсегда',
        icon: 'heart',
        text: 'Главная награда — этот день.',
      },
      final: true,
    },
  ];

  function createRng(seed) {
    var value = (seed >>> 0) || 1;
    return function rng() {
      value = (value + 0x6d2b79f5) | 0;
      var t = Math.imul(value ^ (value >>> 15), 1 | value);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(items, rng) {
    return items[Math.floor(rng() * items.length)];
  }

  function makeIdGenerator(start) {
    var id = start || 0;
    return function nextId() {
      id += 1;
      return id;
    };
  }

  function createTile(type, id) {
    return { id: id, type: type };
  }

  function findMatches(board) {
    var size = board.length;
    var runs = [];
    var seen = Object.create(null);
    var cells = [];

    function addRun(run) {
      runs.push(run);
      run.cells.forEach(function (cell) {
        var key = cell.r + ':' + cell.c;
        if (!seen[key]) {
          seen[key] = true;
          cells.push(cell);
        }
      });
    }

    for (var r = 0; r < size; r += 1) {
      var c = 0;
      while (c < size) {
        var horizontalType = board[r][c] && board[r][c].type;
        if (!horizontalType) {
          c += 1;
          continue;
        }
        var end = c + 1;
        while (end < size && board[r][end] && board[r][end].type === horizontalType) {
          end += 1;
        }
        if (end - c >= 3) {
          var horizontalCells = [];
          for (var hc = c; hc < end; hc += 1) horizontalCells.push({ r: r, c: hc });
          addRun({ direction: 'horizontal', type: horizontalType, length: end - c, cells: horizontalCells });
        }
        c = end;
      }
    }

    for (var col = 0; col < size; col += 1) {
      var row = 0;
      while (row < size) {
        var verticalType = board[row][col] && board[row][col].type;
        if (!verticalType) {
          row += 1;
          continue;
        }
        var rowEnd = row + 1;
        while (rowEnd < size && board[rowEnd][col] && board[rowEnd][col].type === verticalType) {
          rowEnd += 1;
        }
        if (rowEnd - row >= 3) {
          var verticalCells = [];
          for (var vr = row; vr < rowEnd; vr += 1) verticalCells.push({ r: vr, c: col });
          addRun({ direction: 'vertical', type: verticalType, length: rowEnd - row, cells: verticalCells });
        }
        row = rowEnd;
      }
    }

    return { runs: runs, cells: cells };
  }

  function areAdjacent(a, b) {
    return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
  }

  function swap(board, a, b) {
    var temp = board[a.r][a.c];
    board[a.r][a.c] = board[b.r][b.c];
    board[b.r][b.c] = temp;
  }

  function wouldCreateMatch(board, a, b) {
    if (!areAdjacent(a, b)) return false;
    swap(board, a, b);
    var matched = findMatches(board).runs.length > 0;
    swap(board, a, b);
    return matched;
  }

  function findPossibleMove(board) {
    var size = board.length;
    for (var r = 0; r < size; r += 1) {
      for (var c = 0; c < size; c += 1) {
        if (!board[r][c]) continue;
        if (c + 1 < size && board[r][c + 1] && wouldCreateMatch(board, { r: r, c: c }, { r: r, c: c + 1 })) {
          return { a: { r: r, c: c }, b: { r: r, c: c + 1 } };
        }
        if (r + 1 < size && board[r + 1][c] && wouldCreateMatch(board, { r: r, c: c }, { r: r + 1, c: c })) {
          return { a: { r: r, c: c }, b: { r: r + 1, c: c } };
        }
      }
    }
    return null;
  }

  function createBoard(size, types, rng, nextId) {
    rng = rng || Math.random;
    nextId = nextId || makeIdGenerator();

    function build() {
      var board = [];
      for (var r = 0; r < size; r += 1) {
        var row = [];
        for (var c = 0; c < size; c += 1) {
          var banned = Object.create(null);
          if (c >= 2 && row[c - 1].type === row[c - 2].type) banned[row[c - 1].type] = true;
          if (r >= 2 && board[r - 1][c].type === board[r - 2][c].type) banned[board[r - 1][c].type] = true;

          var choices = types.filter(function (type) {
            return !banned[type];
          });
          row.push(createTile(pick(choices, rng), nextId()));
        }
        board.push(row);
      }
      return board;
    }

    for (var attempt = 0; attempt < 80; attempt += 1) {
      var board = build();
      if (!findMatches(board).runs.length && findPossibleMove(board)) return board;
    }

    var fallback = build();
    reshuffle(fallback, types, rng);
    return fallback;
  }

  function clearCells(board, cells) {
    cells.forEach(function (cell) {
      if (board[cell.r] && board[cell.r][cell.c]) board[cell.r][cell.c] = null;
    });
  }

  function collapseAndRefill(board, types, rng, nextId) {
    rng = rng || Math.random;
    nextId = nextId || makeIdGenerator();
    var size = board.length;
    var moves = [];
    var spawns = [];

    for (var c = 0; c < size; c += 1) {
      var write = size - 1;
      for (var r = size - 1; r >= 0; r -= 1) {
        var tile = board[r][c];
        if (!tile) continue;
        if (write !== r) {
          board[write][c] = tile;
          board[r][c] = null;
          moves.push({ tile: tile, from: { r: r, c: c }, to: { r: write, c: c } });
        }
        write -= 1;
      }

      var above = 1;
      for (var top = write; top >= 0; top -= 1) {
        var fresh = createTile(pick(types, rng), nextId());
        board[top][c] = fresh;
        spawns.push({ tile: fresh, r: top, c: c, fromRow: -above });
        above += 1;
      }
    }

    return { moves: moves, spawns: spawns };
  }

  function placementsOf(board) {
    var placements = [];
    for (var r = 0; r < board.length; r += 1) {
      for (var c = 0; c < board[r].length; c += 1) {
        if (board[r][c]) placements.push({ tile: board[r][c], r: r, c: c });
      }
    }
    return placements;
  }

  function reshuffle(board, types, rng) {
    rng = rng || Math.random;
    var tiles = placementsOf(board).map(function (place) {
      return place.tile;
    });

    for (var attempt = 0; attempt < 300; attempt += 1) {
      var pool = tiles.slice();
      for (var i = pool.length - 1; i > 0; i -= 1) {
        var j = Math.floor(rng() * (i + 1));
        var temp = pool[i];
        pool[i] = pool[j];
        pool[j] = temp;
      }
      var index = 0;
      for (var r = 0; r < board.length; r += 1) {
        for (var c = 0; c < board[r].length; c += 1) {
          board[r][c] = pool[index];
          index += 1;
        }
      }
      if (!findMatches(board).runs.length && findPossibleMove(board)) {
        return { placements: placementsOf(board), changedTypes: false };
      }
    }

    for (var retry = 0; retry < 300; retry += 1) {
      tiles.forEach(function (tile) {
        tile.type = pick(types, rng);
      });
      if (!findMatches(board).runs.length && findPossibleMove(board)) break;
    }

    return { placements: placementsOf(board), changedTypes: true };
  }

  function collectedFromMatches(matches, board) {
    var counts = Object.create(null);
    matches.cells.forEach(function (cell) {
      var tile = board[cell.r] && board[cell.r][cell.c];
      if (!tile) return;
      counts[tile.type] = (counts[tile.type] || 0) + 1;
    });
    return counts;
  }

  function scoreForMatches(matches, cascade) {
    var cleared = matches.cells.length;
    var bonus = 0;
    matches.runs.forEach(function (run) {
      if (run.length === 4) bonus += 120;
      if (run.length >= 5) bonus += 300;
    });
    var multiplier = 1 + Math.max(0, (cascade || 1) - 1) * 0.5;
    return Math.round((cleared * 60 + bonus) * multiplier);
  }

  function goalProgress(goals, score, collected) {
    collected = collected || Object.create(null);
    return goals.map(function (goal) {
      if (goal.kind === 'score') {
        var currentScore = Math.min(score, goal.target);
        return {
          kind: 'score',
          target: goal.target,
          current: currentScore,
          done: score >= goal.target,
          percent: Math.min(100, Math.round((score / goal.target) * 100)),
        };
      }
      var currentCount = Math.min(collected[goal.type] || 0, goal.count);
      return {
        kind: 'collect',
        type: goal.type,
        count: goal.count,
        current: currentCount,
        done: currentCount >= goal.count,
        percent: Math.min(100, Math.round((currentCount / goal.count) * 100)),
      };
    });
  }

  function allGoalsDone(progress) {
    return progress.every(function (item) {
      return item.done;
    });
  }

  function starsForScore(score, thresholds) {
    return thresholds.filter(function (threshold) {
      return score >= threshold;
    }).length;
  }

  function getLevel(index) {
    return LEVELS[index] || null;
  }

  var api = {
    TILE_TYPES: TILE_TYPES,
    TILE_LABELS: TILE_LABELS,
    LEVELS: LEVELS,
    createRng: createRng,
    makeIdGenerator: makeIdGenerator,
    createTile: createTile,
    createBoard: createBoard,
    findMatches: findMatches,
    areAdjacent: areAdjacent,
    swap: swap,
    wouldCreateMatch: wouldCreateMatch,
    findPossibleMove: findPossibleMove,
    clearCells: clearCells,
    collapseAndRefill: collapseAndRefill,
    reshuffle: reshuffle,
    placementsOf: placementsOf,
    collectedFromMatches: collectedFromMatches,
    scoreForMatches: scoreForMatches,
    goalProgress: goalProgress,
    allGoalsDone: allGoalsDone,
    starsForScore: starsForScore,
    getLevel: getLevel,
  };

  global.Match3Core = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
