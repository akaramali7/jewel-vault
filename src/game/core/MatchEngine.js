import { SCORING, SPAWN_TUNING, SPECIAL_TYPES } from '../config/gameConfig.js';

/**
 * Pure headless match-3 engine (zero Phaser dependency).
 * Supports shaped board masks, ice (1-2 layers), locks, wild moss,
 * chests (hp 2-3), stone walls, drop crowns, and special bombs.
 */
export const CELL_TYPES = {
  CROWN: -1,
  CHEST: -2,
  HEAVY_CHEST: -3,
  STONE: -4,
  COLOR_BOMB: -5,
};

export class MatchEngine {
  constructor(rows, cols, jewelCount) {
    this.rows = rows;
    this.cols = cols;
    this.jewelCount = jewelCount;
    this.grid = [];
    this.specials = [];
    this.mask = [];
    this.ice = [];
    this.locks = [];
    this.moss = [];
    this.chestHp = [];
    this.crownCols = new Set();
    this.reverseGravity = false;
    this.portals = [];
    this.exitPortalMap = new Map();
    this.entryPortalMap = new Map();
  }

  randomType() {
    return Math.floor(Math.random() * this.jewelCount);
  }

  inBounds(r, c) {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols;
  }

  isActive(r, c) {
    return this.inBounds(r, c) && this.mask[r][c] === 1;
  }

  isStaticBlocker(r, c) {
    if (!this.isActive(r, c)) return true;
    const v = this.grid[r][c];
    return v === CELL_TYPES.CHEST || v === CELL_TYPES.HEAVY_CHEST || v === CELL_TYPES.STONE;
  }

  isCrown(r, c) {
    return this.isActive(r, c) && this.grid[r][c] === CELL_TYPES.CROWN;
  }

  isColorBomb(r, c) {
    return this.isActive(r, c) && this.grid[r][c] === CELL_TYPES.COLOR_BOMB;
  }

  getSpecial(r, c) {
    if (!this.isActive(r, c)) return SPECIAL_TYPES.NONE;
    if (this.grid[r][c] === CELL_TYPES.COLOR_BOMB) return SPECIAL_TYPES.COLOR;
    return this.specials[r]?.[c] || SPECIAL_TYPES.NONE;
  }

  isBomb(r, c) {
    return this.getSpecial(r, c) !== SPECIAL_TYPES.NONE;
  }

  isMatchable(r, c) {
    if (!this.isActive(r, c)) return false;
    const v = this.grid[r][c];
    return typeof v === 'number' && v >= 0;
  }

  isSwappable(r, c) {
    if (!this.isActive(r, c)) return false;
    if (this.locks[r][c] > 0) return false;
    const v = this.grid[r][c];
    return v !== null && v !== CELL_TYPES.CHEST && v !== CELL_TYPES.HEAVY_CHEST && v !== CELL_TYPES.STONE;
  }

  areAdjacent(a, b) {
    return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
  }

  bottomActiveRow(c) {
    let bottom = -1;
    for (let r = 0; r < this.rows; r += 1) {
      if (this.mask[r][c] === 1) bottom = r;
    }
    return bottom;
  }

  topActiveRow(c) {
    for (let r = 0; r < this.rows; r += 1) {
      if (this.mask[r][c] === 1) return r;
    }
    return -1;
  }

  /**
   * Detects vertical gap portal pairs from the board mask.
   * For every column, whenever an active row is separated from a lower active row by
   * one or more inactive cells, records a portal pair { col, exitRow, entryRow, gapSize }.
   */
  computePortals() {
    const portals = [];
    const exitMap = new Map();
    const entryMap = new Map();

    for (let c = 0; c < this.cols; c += 1) {
      let lastActive = -1;
      for (let r = 0; r < this.rows; r += 1) {
        if (this.mask[r] && this.mask[r][c] === 1) {
          if (lastActive !== -1 && r - lastActive > 1) {
            const portal = {
              col: c,
              exitRow: lastActive,
              entryRow: r,
              gapSize: r - lastActive - 1,
            };
            portals.push(portal);
            exitMap.set(`${lastActive},${c}`, portal);
            entryMap.set(`${r},${c}`, portal);
          }
          lastActive = r;
        }
      }
    }

    this.portals = portals;
    this.exitPortalMap = exitMap;
    this.entryPortalMap = entryMap;
    return portals;
  }

  getPortals() {
    return this.portals || [];
  }

  hasPortals() {
    return Boolean(this.portals && this.portals.length > 0);
  }

  /**
   * Returns the next active row opposite to the fall direction (jumping across portal gaps),
   * or -1 if at the spawn edge of the column.
   */
  getPrevInFallDir(r, c) {
    const step = this.reverseGravity ? 1 : -1;
    let cur = r + step;
    while (cur >= 0 && cur < this.rows) {
      if (this.mask[cur] && this.mask[cur][c] === 1) return cur;
      cur += step;
    }
    return -1;
  }

  /**
   * Returns the first active row at the spawn edge of column `c` (top of upper board
   * in normal gravity; bottom of lower board in reverse gravity).
   */
  topSpawnRow(c) {
    return this.reverseGravity ? this.bottomActiveRow(c) : this.topActiveRow(c);
  }

  isMovablePiece(r, c) {
    return (
      this.isActive(r, c) &&
      this.grid[r][c] !== null &&
      !this.isStaticBlocker(r, c) &&
      this.locks[r][c] === 0
    );
  }

  /**
   * Generates a valid board matching the level config (mask, ice, chests, crowns, locks, stones, moss).
   * Guarantees zero starting matches and at least one valid move.
   */
  generateBoard(levelConfig = null) {
    this.mask = levelConfig && levelConfig.mask
      ? levelConfig.mask.map((row) => row.slice())
      : Array.from({ length: this.rows }, () => Array(this.cols).fill(1));

    this.ice = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    this.locks = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    this.moss = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    this.chestHp = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    this.specials = Array.from({ length: this.rows }, () => Array(this.cols).fill(SPECIAL_TYPES.NONE));
    this.crownCols = new Set();
    this.reverseGravity = Boolean(levelConfig && levelConfig.reverseGravity);
    this.computePortals();

    if (levelConfig) {
      (levelConfig.ice || []).forEach(([r, c, layers]) => {
        if (this.isActive(r, c)) this.ice[r][c] = layers || 1;
      });
      (levelConfig.locks || []).forEach(([r, c]) => {
        if (this.isActive(r, c)) this.locks[r][c] = 1;
      });
      (levelConfig.moss || []).forEach(([r, c]) => {
        if (this.isActive(r, c)) this.moss[r][c] = 1;
      });
    }

    let attempts = 0;
    do {
      this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
      this.specials = Array.from({ length: this.rows }, () => Array(this.cols).fill(SPECIAL_TYPES.NONE));

      // Place fixed objects & crowns first
      if (levelConfig) {
        (levelConfig.stones || []).forEach(([r, c]) => {
          if (this.isActive(r, c)) this.grid[r][c] = CELL_TYPES.STONE;
        });
        (levelConfig.chests || []).forEach(([r, c, hp]) => {
          if (this.isActive(r, c)) {
            this.grid[r][c] = hp >= 3 ? CELL_TYPES.HEAVY_CHEST : CELL_TYPES.CHEST;
            this.chestHp[r][c] = hp || 2;
          }
        });
        (levelConfig.crowns || []).forEach(([r, c]) => {
          if (this.isActive(r, c)) {
            this.grid[r][c] = CELL_TYPES.CROWN;
            this.crownCols.add(c);
          }
        });
      }

      // Fill remaining active cells with matchable jewels avoiding initial 3-in-a-row
      for (let r = 0; r < this.rows; r += 1) {
        for (let c = 0; c < this.cols; c += 1) {
          if (!this.isActive(r, c) || this.grid[r][c] !== null) continue;
          const forbidden = new Set();
          if (
            c >= 2 &&
            this.isMatchable(r, c - 1) &&
            this.isMatchable(r, c - 2) &&
            this.grid[r][c - 1] === this.grid[r][c - 2]
          ) {
            forbidden.add(this.grid[r][c - 1]);
          }
          if (
            r >= 2 &&
            this.isMatchable(r - 1, c) &&
            this.isMatchable(r - 2, c) &&
            this.grid[r - 1][c] === this.grid[r - 2][c]
          ) {
            forbidden.add(this.grid[r - 1][c]);
          }
          const choices = [];
          for (let t = 0; t < this.jewelCount; t += 1) {
            if (!forbidden.has(t)) choices.push(t);
          }
          this.grid[r][c] = choices.length > 0 ? choices[Math.floor(Math.random() * choices.length)] : this.randomType();
        }
      }
      attempts += 1;
    } while (this.findValidMoves().length === 0 && attempts < 30);

    return this.grid;
  }

  swapCells(a, b) {
    const tmp = this.grid[a.row][a.col];
    this.grid[a.row][a.col] = this.grid[b.row][b.col];
    this.grid[b.row][b.col] = tmp;

    const spTmp = this.specials[a.row][a.col];
    this.specials[a.row][a.col] = this.specials[b.row][b.col];
    this.specials[b.row][b.col] = spTmp;
  }

  /**
   * Finds all connected match groups (merging intersecting H/V runs of same jewel type).
   * Ignores holes, crowns, chests, and stone blocks.
   */
  findMatches() {
    const runs = [];

    // Horizontal runs
    for (let r = 0; r < this.rows; r += 1) {
      let start = -1;
      for (let c = 0; c <= this.cols; c += 1) {
        const matchable = c < this.cols && this.isMatchable(r, c);
        if (start === -1) {
          if (matchable) start = c;
          continue;
        }
        const same = matchable && this.grid[r][c] === this.grid[r][start];
        if (!same) {
          const len = c - start;
          if (len >= 3) {
            const cells = [];
            for (let k = start; k < c; k += 1) cells.push({ row: r, col: k });
            runs.push({ type: this.grid[r][start], cells, len, orientation: 'h' });
          }
          start = matchable ? c : -1;
        }
      }
    }

    // Vertical runs
    for (let c = 0; c < this.cols; c += 1) {
      let start = -1;
      for (let r = 0; r <= this.rows; r += 1) {
        const matchable = r < this.rows && this.isMatchable(r, c);
        if (start === -1) {
          if (matchable) start = r;
          continue;
        }
        const same = matchable && this.grid[r][c] === this.grid[start][c];
        if (!same) {
          const len = r - start;
          if (len >= 3) {
            const cells = [];
            for (let k = start; k < r; k += 1) cells.push({ row: k, col: c });
            runs.push({ type: this.grid[start][c], cells, len, orientation: 'v' });
          }
          start = matchable ? r : -1;
        }
      }
    }

    if (runs.length === 0) return [];

    const cellKey = (r, c) => `${r},${c}`;
    const cellToRun = new Map();
    const parent = runs.map((_, i) => i);

    const find = (i) => {
      while (parent[i] !== i) {
        parent[i] = parent[parent[i]];
        i = parent[i];
      }
      return i;
    };
    const union = (a, b) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    runs.forEach((run, i) => {
      run.cells.forEach(({ row, col }) => {
        const key = cellKey(row, col);
        if (cellToRun.has(key)) {
          const other = cellToRun.get(key);
          if (runs[other].type === run.type) {
            union(i, other);
          }
        } else {
          cellToRun.set(key, i);
        }
      });
    });

    const grouped = new Map();
    runs.forEach((run, i) => {
      const root = find(i);
      if (!grouped.has(root)) {
        grouped.set(root, {
          type: run.type,
          cellMap: new Map(),
          maxRun: 0,
          maxH: 0,
          maxV: 0,
          hasH: false,
          hasV: false,
        });
      }
      const g = grouped.get(root);
      g.maxRun = Math.max(g.maxRun, run.len);
      if (run.orientation === 'h') {
        g.hasH = true;
        g.maxH = Math.max(g.maxH, run.len);
      }
      if (run.orientation === 'v') {
        g.hasV = true;
        g.maxV = Math.max(g.maxV, run.len);
      }
      run.cells.forEach((cell) => {
        g.cellMap.set(cellKey(cell.row, cell.col), cell);
      });
    });

    return Array.from(grouped.values()).map((g) => {
      const isCross = g.hasH && g.hasV;
      let spawnSpecial = SPECIAL_TYPES.NONE;
      if (g.maxH >= 5 || g.maxV >= 5) {
        spawnSpecial = SPECIAL_TYPES.COLOR;
      } else if (isCross) {
        spawnSpecial = SPECIAL_TYPES.AREA;
      } else if (g.maxH === 4) {
        spawnSpecial = SPECIAL_TYPES.LINE_H;
      } else if (g.maxV === 4) {
        spawnSpecial = SPECIAL_TYPES.LINE_V;
      }
      return {
        type: g.type,
        cells: Array.from(g.cellMap.values()),
        maxRun: g.maxRun,
        maxH: g.maxH,
        maxV: g.maxV,
        isCross,
        spawnSpecial,
      };
    });
  }

  scoreGroup(group, comboStep = 1) {
    const count = group.cells.length;
    let perTile = SCORING.basePerTile3;
    if (count >= 5 || group.maxRun >= 5 || group.isCross) {
      perTile = SCORING.basePerTile5Plus;
    } else if (count === 4 || group.maxRun === 4) {
      perTile = SCORING.basePerTile4;
    }
    const raw = count * perTile * SCORING.comboMultiplier(comboStep);
    return Math.round(raw / 10) * 10;
  }

  clearMatches(groups) {
    groups.forEach((g) => {
      g.cells.forEach(({ row, col }) => {
        this.grid[row][col] = null;
        this.specials[row][col] = SPECIAL_TYPES.NONE;
      });
    });
  }

  /**
   * Checks whether placing color `type` at (r, c) creates an immediate 3+ match.
   */
  _wouldMatchAt(r, c, type) {
    let hCount = 1;
    for (let k = c - 1; k >= 0 && this.isMatchable(r, k) && this.grid[r][k] === type; k -= 1) hCount += 1;
    for (let k = c + 1; k < this.cols && this.isMatchable(r, k) && this.grid[r][k] === type; k += 1) hCount += 1;
    if (hCount >= 3) return true;

    let vCount = 1;
    for (let k = r - 1; k >= 0 && this.isMatchable(k, c) && this.grid[k][c] === type; k -= 1) vCount += 1;
    for (let k = r + 1; k < this.rows && this.isMatchable(k, c) && this.grid[k][c] === type; k += 1) vCount += 1;
    return vCount >= 3;
  }

  /**
   * Returns true if `type` placed at (r, c) forms a 4+, 5+, or L/T cross match.
   */
  _isFourPlusOrCrossAt(r, c, type) {
    let hCount = 1;
    for (let k = c - 1; k >= 0 && this.isMatchable(r, k) && this.grid[r][k] === type; k -= 1) hCount += 1;
    for (let k = c + 1; k < this.cols && this.isMatchable(r, k) && this.grid[r][k] === type; k += 1) hCount += 1;

    let vCount = 1;
    for (let k = r - 1; k >= 0 && this.isMatchable(k, c) && this.grid[k][c] === type; k -= 1) vCount += 1;
    for (let k = r + 1; k < this.rows && this.isMatchable(k, c) && this.grid[k][c] === type; k += 1) vCount += 1;

    return hCount >= 4 || vCount >= 4 || (hCount >= 3 && vCount >= 3);
  }

  /**
   * Scores how strongly color `type` at empty slot (r, c) helps set up a 4/5-match or L/T swap
   * without triggering an immediate free auto-match.
   */
  _scoreSpecialSetupColor(r, c, type) {
    const prev = this.grid[r][c];
    this.grid[r][c] = type;

    if (this._wouldMatchAt(r, c, type)) {
      this.grid[r][c] = prev;
      return -1;
    }

    let score = 0;

    // 1. Direct 1-swap 4/5-match or L/T cross with any adjacent swappable tile.
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (let i = 0; i < dirs.length; i += 1) {
      const nr = r + dirs[i][0];
      const nc = c + dirs[i][1];
      if (!this.isSwappable(nr, nc) || !this.isMatchable(nr, nc)) continue;
      if (this.grid[nr][nc] === type) continue;
      this.swapCells({ row: r, col: c }, { row: nr, col: nc });
      const formsSpecial =
        this._isFourPlusOrCrossAt(nr, nc, type) ||
        this._isFourPlusOrCrossAt(r, c, this.grid[r][c]);
      this.swapCells({ row: r, col: c }, { row: nr, col: nc });
      if (formsSpecial) {
        score = 3;
        break;
      }
    }

    // 2. Secondary setup: nearby same-color cluster along row/col or 5x5 neighborhood.
    if (score === 0) {
      let lineNear = 0;
      for (let dc = -3; dc <= 3; dc += 1) {
        if (dc === 0) continue;
        const nc = c + dc;
        if (this.isMatchable(r, nc) && this.grid[r][nc] === type) lineNear += 1;
      }
      for (let dr = -3; dr <= 3; dr += 1) {
        if (dr === 0) continue;
        const nr = r + dr;
        if (this.isMatchable(nr, c) && this.grid[nr][c] === type) lineNear += 1;
      }
      if (lineNear >= 2) {
        score = 1;
      }
    }

    this.grid[r][c] = prev;
    return score;
  }

  /**
   * Picks a refill color for (r, c) with a moderate bias (15-20%, tuned in SPAWN_TUNING)
   * toward 4/5-match opportunities while decaying on cascades to prevent endless chains.
   */
  _pickRefillType(r, c, cascadeDepth = 0) {
    // Deep cascade guard: suppress accidental immediate matches when possible.
    if (cascadeDepth >= SPAWN_TUNING.antiEndlessCascadeDepth) {
      const safe = [];
      for (let t = 0; t < this.jewelCount; t += 1) {
        if (!this._wouldMatchAt(r, c, t)) safe.push(t);
      }
      if (safe.length > 0) {
        return safe[Math.floor(Math.random() * safe.length)];
      }
      return this.randomType();
    }

    const baseChance = SPAWN_TUNING.specialRefillBiasChance;
    const effectiveBias =
      cascadeDepth > SPAWN_TUNING.maxBiasedCascadeDepth
        ? 0
        : baseChance * Math.pow(SPAWN_TUNING.cascadeBiasDecay, Math.max(0, cascadeDepth - 1));

    if (effectiveBias > 0 && Math.random() < effectiveBias) {
      let bestScore = 0;
      let candidates = [];
      for (let t = 0; t < this.jewelCount; t += 1) {
        const s = this._scoreSpecialSetupColor(r, c, t);
        if (s > bestScore) {
          bestScore = s;
          candidates = [t];
        } else if (s === bestScore && s > 0) {
          candidates.push(t);
        }
      }
      if (candidates.length > 0) {
        return candidates[Math.floor(Math.random() * candidates.length)];
      }
    }

    return this.randomType();
  }

  /**
   * Standard global gravity & refill (kept for headless testing & single-call use).
   * Respects holes, stones, chests, and locked jewels.
   * On split boards (boards with vertical gap portals), routes gravity seamlessly through
   * portals as one column, spawns new gems only at the top active edge of the upper board,
   * and uses diagonal filling around fixed blockers so no empty cells remain.
   */
  applyGravityAndRefill(cascadeDepth = 0) {
    if (this.hasPortals()) {
      return this.applyGravityAndRefillWithPortals(cascadeDepth);
    }

    const moves = [];
    const spawns = [];

    for (let c = 0; c < this.cols; c += 1) {
      const result = this.applyGravityForColumn(c, cascadeDepth);
      moves.push(...result.moves);
      spawns.push(...result.spawns);
    }

    return { moves, spawns };
  }

  /**
   * Portal-aware board gravity for split boards.
   * - Straight vertical flow crosses inactive gaps through portals as one single column.
   * - New gems spawn strictly at the spawn edge (top of the upper board in normal gravity).
   * - When a column is blocked by a stone/chest/lock, empty cells beneath fill diagonally
   *   from neighboring columns (preferring direct non-portal diagonals before portal diagonals).
   * - Static blockers (stones, chests, heavy chests) and locked gems never move.
   * - Returns { moves, spawns, affectedCols } where each entry carries clean animation `legs`.
   */
  applyGravityAndRefillWithPortals(cascadeDepth = 0) {
    const dir = this.reverseGravity ? -1 : 1; // +1 = falling down, -1 = floating up
    const prevDir = -dir;
    const pieces = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    const allPieces = [];
    const affectedCols = new Set();
    const spawnCountByCol = Array(this.cols).fill(0);

    // Initialize piece trackers for every existing movable piece on the board.
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        if (this.isMovablePiece(r, c)) {
          const piece = {
            isSpawn: false,
            startRow: r,
            startCol: c,
            row: r,
            col: c,
            type: this.grid[r][c],
            special: this.specials[r][c] || SPECIAL_TYPES.NONE,
            steps: [],
          };
          pieces[r][c] = piece;
          allPieces.push(piece);
        }
      }
    }

    const movePiece = (fromR, fromC, toR, toC, isPortal) => {
      const piece = pieces[fromR][fromC];
      pieces[toR][toC] = piece;
      pieces[fromR][fromC] = null;

      this.grid[toR][toC] = this.grid[fromR][fromC];
      this.grid[fromR][fromC] = null;
      this.specials[toR][toC] = this.specials[fromR][fromC];
      this.specials[fromR][fromC] = SPECIAL_TYPES.NONE;

      piece.row = toR;
      piece.col = toC;
      piece.steps.push({
        fromRow: fromR,
        fromCol: fromC,
        toRow: toR,
        toCol: toC,
        viaPortal: Boolean(isPortal),
        isDiag: fromC !== toC,
      });

      affectedCols.add(fromC);
      affectedCols.add(toC);
    };

    const spawnAtEdge = (r, c) => {
      const type = this._pickRefillType(r, c, cascadeDepth);
      spawnCountByCol[c] += 1;
      const spawnRow = r - dir * spawnCountByCol[c];
      this.grid[r][c] = type;
      this.specials[r][c] = SPECIAL_TYPES.NONE;
      const piece = {
        isSpawn: true,
        startRow: spawnRow,
        startCol: c,
        row: r,
        col: c,
        type,
        special: SPECIAL_TYPES.NONE,
        steps: [],
      };
      pieces[r][c] = piece;
      allPieces.push(piece);
      affectedCols.add(c);
    };

    // Row iteration orders
    const bottomToTop = [];
    for (let r = this.rows - 1; r >= 0; r -= 1) bottomToTop.push(r);
    const fallOrderRows = dir === 1 ? bottomToTop : bottomToTop.slice().reverse();

    const maxIters = this.rows * this.cols * 8;
    let diagParity = 0;

    for (let iter = 0; iter < maxIters; iter += 1) {
      // Pass A: Straight vertical collapse (single column through portals!)
      let straightMoved = false;
      for (let pass = 0; pass < this.rows * 2; pass += 1) {
        let anyInPass = false;
        for (let i = 0; i < fallOrderRows.length; i += 1) {
          const r = fallOrderRows[i];
          for (let c = 0; c < this.cols; c += 1) {
            if (!this.isActive(r, c) || this.grid[r][c] !== null) continue;
            const prevR = this.getPrevInFallDir(r, c);
            if (prevR !== -1 && this.isMovablePiece(prevR, c)) {
              const isPortal = Math.abs(r - prevR) > 1;
              movePiece(prevR, c, r, c, isPortal);
              anyInPass = true;
              straightMoved = true;
            }
          }
        }
        if (!anyInPass) break;
      }

      if (straightMoved) continue;

      // Pass B: Spawn strictly at the top active row (bottom active row in reverse gravity)
      let spawned = false;
      for (let c = 0; c < this.cols; c += 1) {
        const edgeR = this.topSpawnRow(c);
        if (edgeR !== -1 && this.isActive(edgeR, c) && this.grid[edgeR][c] === null) {
          spawnAtEdge(edgeR, c);
          spawned = true;
        }
      }
      if (spawned) continue;

      // Pass C: Diagonal fill around fixed blockers (prefer direct non-portal diagonals first)
      let diagMoved = false;
      const sideOrder = diagParity % 2 === 0 ? [-1, 1] : [1, -1];

      // C1: Direct (adjacent-row) diagonal fills
      for (let i = 0; i < fallOrderRows.length && !diagMoved; i += 1) {
        const r = fallOrderRows[i];
        const adjPrevR = r + prevDir;
        if (adjPrevR < 0 || adjPrevR >= this.rows) continue;
        for (let c = 0; c < this.cols && !diagMoved; c += 1) {
          if (!this.isActive(r, c) || this.grid[r][c] !== null) continue;
          for (let s = 0; s < sideOrder.length; s += 1) {
            const sc = c + sideOrder[s];
            if (this.isMovablePiece(adjPrevR, sc)) {
              movePiece(adjPrevR, sc, r, c, false);
              diagMoved = true;
              diagParity += 1;
              break;
            }
          }
        }
      }

      // C2: Portal-bridged diagonal fills (e.g., cell immediately beneath a stone on exit row)
      if (!diagMoved) {
        for (let i = 0; i < fallOrderRows.length && !diagMoved; i += 1) {
          const r = fallOrderRows[i];
          for (let c = 0; c < this.cols && !diagMoved; c += 1) {
            if (!this.isActive(r, c) || this.grid[r][c] !== null) continue;
            const prevR = this.getPrevInFallDir(r, c);
            if (prevR === -1 || Math.abs(r - prevR) <= 1) continue;
            for (let s = 0; s < sideOrder.length; s += 1) {
              const sc = c + sideOrder[s];
              if (this.isMovablePiece(prevR, sc)) {
                movePiece(prevR, sc, r, c, true);
                diagMoved = true;
                diagParity += 1;
                break;
              }
            }
          }
        }
      }

      if (diagMoved) continue;

      // Pass D: Safety net for completely walled-off pockets (cannot be reached from top or diagonals)
      let pocketFilled = false;
      for (let i = 0; i < fallOrderRows.length; i += 1) {
        const r = fallOrderRows[i];
        for (let c = 0; c < this.cols; c += 1) {
          if (this.isActive(r, c) && this.grid[r][c] === null) {
            spawnAtEdge(r, c);
            pocketFilled = true;
            break;
          }
        }
        if (pocketFilled) break;
      }
      if (!pocketFilled) break;
    }

    // Compress each piece's step list into clean animation legs (merging straight runs,
    // preserving diagonal bends and explicit exit->entry portal transitions).
    const buildLegs = (piece) => {
      const legs = [];
      let curLeg = null;

      const startPt = { row: piece.startRow, col: piece.startCol };
      if (piece.steps.length === 0) {
        // Spawned directly at the top edge and stayed there
        if (piece.isSpawn) {
          legs.push({
            fromRow: piece.startRow,
            fromCol: piece.startCol,
            toRow: piece.row,
            toCol: piece.col,
            enterPortal: null,
            exitPortal: null,
            isDiag: false,
          });
        }
        return legs;
      }

      for (let i = 0; i < piece.steps.length; i += 1) {
        const st = piece.steps[i];
        if (st.viaPortal) {
          if (curLeg) {
            curLeg.enterPortal = { row: st.fromRow, col: st.fromCol };
            legs.push(curLeg);
            curLeg = null;
          } else {
            legs.push({
              fromRow: i === 0 ? startPt.row : st.fromRow,
              fromCol: i === 0 ? startPt.col : st.fromCol,
              toRow: st.fromRow,
              toCol: st.fromCol,
              enterPortal: { row: st.fromRow, col: st.fromCol },
              exitPortal: null,
              isDiag: false,
            });
          }
          curLeg = {
            fromRow: st.toRow,
            fromCol: st.toCol,
            toRow: st.toRow,
            toCol: st.toCol,
            enterPortal: null,
            exitPortal: { row: st.toRow, col: st.toCol },
            isDiag: false,
          };
        } else if (st.isDiag) {
          if (curLeg) {
            legs.push(curLeg);
            curLeg = null;
          }
          legs.push({
            fromRow: i === 0 ? startPt.row : st.fromRow,
            fromCol: i === 0 ? startPt.col : st.fromCol,
            toRow: st.toRow,
            toCol: st.toCol,
            enterPortal: null,
            exitPortal: null,
            isDiag: true,
          });
        } else if (curLeg && !curLeg.isDiag && curLeg.toCol === st.toCol && curLeg.toRow === st.fromRow) {
          curLeg.toRow = st.toRow;
        } else {
          if (curLeg) legs.push(curLeg);
          curLeg = {
            fromRow: i === 0 ? startPt.row : st.fromRow,
            fromCol: i === 0 ? startPt.col : st.fromCol,
            toRow: st.toRow,
            toCol: st.toCol,
            enterPortal: null,
            exitPortal: null,
            isDiag: false,
          };
        }
      }

      if (curLeg) legs.push(curLeg);
      return legs;
    };

    const moves = [];
    const spawns = [];

    for (let i = 0; i < allPieces.length; i += 1) {
      const piece = allPieces[i];
      if (!piece.isSpawn && piece.startRow === piece.row && piece.startCol === piece.col) {
        continue;
      }
      const legs = buildLegs(piece);
      if (piece.isSpawn) {
        spawns.push({
          col: piece.col,
          spawnCol: piece.startCol,
          spawnRow: piece.startRow,
          toRow: piece.row,
          toCol: piece.col,
          type: piece.type,
          legs,
        });
      } else {
        moves.push({
          fromRow: piece.startRow,
          fromCol: piece.startCol,
          col: piece.startCol,
          toRow: piece.row,
          toCol: piece.col,
          legs,
        });
      }
    }

    return { moves, spawns, affectedCols };
  }

  /**
   * Collapses and refills a single column segment-by-segment around holes, stones, chests, and locks.
   * Preserves special bombs attached to falling jewels.
   */
  applyGravityForColumn(c, cascadeDepth = 0) {
    const moves = [];
    const spawns = [];

    if (this.reverseGravity) {
      let r = 0;
      while (r < this.rows) {
        if (!this.isActive(r, c) || this.isStaticBlocker(r, c) || this.locks[r][c] > 0) {
          r += 1;
          continue;
        }

        const segTop = r;
        while (r < this.rows && this.isActive(r, c) && !this.isStaticBlocker(r, c) && this.locks[r][c] === 0) {
          r += 1;
        }
        const segBottom = r - 1;

        let writeRow = segTop;
        for (let row = segTop; row <= segBottom; row += 1) {
          if (this.grid[row][c] !== null) {
            if (row !== writeRow) {
              this.grid[writeRow][c] = this.grid[row][c];
              this.grid[row][c] = null;
              this.specials[writeRow][c] = this.specials[row][c];
              this.specials[row][c] = SPECIAL_TYPES.NONE;
              moves.push({ fromRow: row, col: c, toRow: writeRow });
            }
            writeRow += 1;
          }
        }

        let spawnOffset = 1;
        for (let row = writeRow; row <= segBottom; row += 1) {
          const type = this._pickRefillType(row, c, cascadeDepth);
          this.grid[row][c] = type;
          this.specials[row][c] = SPECIAL_TYPES.NONE;
          spawns.push({
            col: c,
            toRow: row,
            spawnRow: segBottom + spawnOffset,
            type,
          });
          spawnOffset += 1;
        }
      }

      return { moves, spawns };
    }

    let r = this.rows - 1;
    while (r >= 0) {
      if (!this.isActive(r, c) || this.isStaticBlocker(r, c) || this.locks[r][c] > 0) {
        r -= 1;
        continue;
      }

      const segBottom = r;
      while (r >= 0 && this.isActive(r, c) && !this.isStaticBlocker(r, c) && this.locks[r][c] === 0) {
        r -= 1;
      }
      const segTop = r + 1;

      let writeRow = segBottom;
      for (let row = segBottom; row >= segTop; row -= 1) {
        if (this.grid[row][c] !== null) {
          if (row !== writeRow) {
            this.grid[writeRow][c] = this.grid[row][c];
            this.grid[row][c] = null;
            this.specials[writeRow][c] = this.specials[row][c];
            this.specials[row][c] = SPECIAL_TYPES.NONE;
            moves.push({ fromRow: row, col: c, toRow: writeRow });
          }
          writeRow -= 1;
        }
      }

      let spawnOffset = 1;
      for (let row = writeRow; row >= segTop; row -= 1) {
        const type = this._pickRefillType(row, c, cascadeDepth);
        this.grid[row][c] = type;
        this.specials[row][c] = SPECIAL_TYPES.NONE;
        spawns.push({
          col: c,
          toRow: row,
          spawnRow: segTop - spawnOffset,
          type,
        });
        spawnOffset += 1;
      }
    }

    return { moves, spawns };
  }

  findValidMoves() {
    const valid = [];

    const checkSwap = (r1, c1, r2, c2) => {
      if (!this.isSwappable(r1, c1) || !this.isSwappable(r2, c2)) return;

      // Swapping two bombs or a color bomb + any matchable jewel is ALWAYS a valid blast move!
      const b1 = this.isBomb(r1, c1);
      const b2 = this.isBomb(r2, c2);
      const c1Color = this.isColorBomb(r1, c1);
      const c2Color = this.isColorBomb(r2, c2);
      if ((b1 && b2) || (c1Color && this.isMatchable(r2, c2)) || (c2Color && this.isMatchable(r1, c1))) {
        valid.push({ a: { row: r1, col: c1 }, b: { row: r2, col: c2 } });
        return;
      }

      if (this.grid[r1][c1] === this.grid[r2][c2]) return;
      this.swapCells({ row: r1, col: c1 }, { row: r2, col: c2 });
      const hasMatch = this.hasQuickMatchAt(r1, c1) || this.hasQuickMatchAt(r2, c2);
      this.swapCells({ row: r1, col: c1 }, { row: r2, col: c2 });
      if (hasMatch) {
        valid.push({
          a: { row: r1, col: c1 },
          b: { row: r2, col: c2 },
        });
      }
    };

    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        if (c + 1 < this.cols) checkSwap(r, c, r, c + 1);
        if (r + 1 < this.rows) checkSwap(r, c, r + 1, c);
      }
    }

    return valid;
  }

  hasQuickMatchAt(r, c) {
    if (!this.isMatchable(r, c)) return false;
    const t = this.grid[r][c];

    let hCount = 1;
    for (let k = c - 1; k >= 0 && this.isMatchable(r, k) && this.grid[r][k] === t; k -= 1) hCount += 1;
    for (let k = c + 1; k < this.cols && this.isMatchable(r, k) && this.grid[r][k] === t; k += 1) hCount += 1;
    if (hCount >= 3) return true;

    let vCount = 1;
    for (let k = r - 1; k >= 0 && this.isMatchable(k, c) && this.grid[k][c] === t; k -= 1) vCount += 1;
    for (let k = r + 1; k < this.rows && this.isMatchable(k, c) && this.grid[k][c] === t; k += 1) vCount += 1;
    return vCount >= 3;
  }

  /**
   * Shuffles only free regular matchable jewels (preserves bombs, color bombs, crowns, chests, stones, holes, and locks!).
   * Guarantees zero immediate matches and at least one valid swap move when any swappable pair exists.
   */
  shuffleBoard() {
    const coords = [];
    const pool = [];
    const freeSet = new Set();
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        if (this.isMatchable(r, c) && this.locks[r][c] === 0 && !this.isBomb(r, c)) {
          coords.push([r, c]);
          pool.push(this.grid[r][c]);
          freeSet.add(`${r},${c}`);
        }
      }
    }

    if (coords.length === 0) return this.grid;

    for (let attempt = 0; attempt < 40; attempt += 1) {
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      coords.forEach(([r, c], idx) => {
        this.grid[r][c] = pool[idx];
      });
      if (this.findMatches().length === 0 && this.findValidMoves().length > 0) {
        return this.grid;
      }
    }

    // Fallback 1: Conflict-free random re-coloring of free cells
    const fillMatchFree = () => {
      coords.forEach(([r, c]) => {
        this.grid[r][c] = null;
      });
      coords.forEach(([r, c]) => {
        const safe = [];
        for (let t = 0; t < this.jewelCount; t += 1) {
          if (!this._wouldMatchAt(r, c, t)) safe.push(t);
        }
        this.grid[r][c] =
          safe.length > 0 ? safe[Math.floor(Math.random() * safe.length)] : this.randomType();
      });
    };

    for (let attempt = 0; attempt < 25; attempt += 1) {
      fillMatchFree();
      if (this.findMatches().length === 0 && this.findValidMoves().length > 0) {
        return this.grid;
      }
    }

    // Fallback 2: Deterministic constructive valid-move injection on a match-free grid.
    // Find any 4 free cells where swapping A <-> B aligns A with two neighbors in a row or column.
    fillMatchFree();
    const isFree = (r, c) => freeSet.has(`${r},${c}`);
    const patterns = [
      // Horizontal 3-in-a-row after vertical swap of middle or end
      (r, c) => [[r, c], [r + 1, c], [r, c - 1], [r, c + 1]],
      (r, c) => [[r, c], [r - 1, c], [r, c - 1], [r, c + 1]],
      (r, c) => [[r, c], [r + 1, c], [r, c + 1], [r, c + 2]],
      (r, c) => [[r, c], [r - 1, c], [r, c + 1], [r, c + 2]],
      // Vertical 3-in-a-row after horizontal swap
      (r, c) => [[r, c], [r, c + 1], [r - 1, c], [r + 1, c]],
      (r, c) => [[r, c], [r, c - 1], [r - 1, c], [r + 1, c]],
      (r, c) => [[r, c], [r, c + 1], [r + 1, c], [r + 2, c]],
      (r, c) => [[r, c], [r, c - 1], [r + 1, c], [r + 2, c]],
    ];

    outer: for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        for (let p = 0; p < patterns.length; p += 1) {
          const [a, b, q1, q2] = patterns[p](r, c);
          if (
            !isFree(a[0], a[1]) ||
            !isFree(b[0], b[1]) ||
            !isFree(q1[0], q1[1]) ||
            !isFree(q2[0], q2[1])
          ) {
            continue;
          }
          for (let t = 0; t < this.jewelCount; t += 1) {
            const origB = this.grid[b[0]][b[1]];
            const origQ1 = this.grid[q1[0]][q1[1]];
            const origQ2 = this.grid[q2[0]][q2[1]];
            this.grid[b[0]][b[1]] = null;
            this.grid[q1[0]][q1[1]] = null;
            this.grid[q2[0]][q2[1]] = null;
            const okB = !this._wouldMatchAt(b[0], b[1], t);
            this.grid[b[0]][b[1]] = t;
            const okQ1 = !this._wouldMatchAt(q1[0], q1[1], t);
            this.grid[q1[0]][q1[1]] = t;
            const okQ2 = !this._wouldMatchAt(q2[0], q2[1], t);
            this.grid[q2[0]][q2[1]] = t;
            if (okB && okQ1 && okQ2) {
              // Ensure A has a different safe color
              for (let alt = 0; alt < this.jewelCount; alt += 1) {
                if (alt === t) continue;
                this.grid[a[0]][a[1]] = null;
                if (!this._wouldMatchAt(a[0], a[1], alt)) {
                  this.grid[a[0]][a[1]] = alt;
                  if (this.findMatches().length === 0 && this.findValidMoves().length > 0) {
                    break outer;
                  }
                }
              }
            }
            this.grid[b[0]][b[1]] = origB;
            this.grid[q1[0]][q1[1]] = origQ1;
            this.grid[q2[0]][q2[1]] = origQ2;
          }
        }
      }
    }

    return this.grid;
  }

  /**
   * Spreads wild moss by 1 cell adjacent to existing moss (capped safely so boards never flood).
   * Returns { row, col } if moss grew, or null.
   */
  spreadMossOneCell(maxMossCells = 16) {
    let totalMoss = 0;
    const candidates = [];
    const candidateKeys = new Set();

    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        if (this.moss[r][c] > 0) {
          totalMoss += 1;
          dirs.forEach(([dr, dc]) => {
            const nr = r + dr;
            const nc = c + dc;
            const key = `${nr},${nc}`;
            if (
              this.isMatchable(nr, nc) &&
              this.moss[nr][nc] === 0 &&
              this.locks[nr][nc] === 0 &&
              !candidateKeys.has(key)
            ) {
              candidateKeys.add(key);
              candidates.push({ row: nr, col: nc });
            }
          });
        }
      }
    }

    if (totalMoss === 0 || totalMoss >= maxMossCells || candidates.length === 0) return null;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    this.moss[pick.row][pick.col] = 1;
    return pick;
  }

  countRemainingMoss() {
    let count = 0;
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        if (this.moss[r][c] > 0) count += 1;
      }
    }
    return count;
  }
}
