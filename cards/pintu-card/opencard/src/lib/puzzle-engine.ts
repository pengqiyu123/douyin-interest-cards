/**
 * 萌宠滑块拼图 · 通用滑块纯逻辑引擎（支持 N = 2 / 3 / 4 / 5）。
 * 不依赖 Taro / React / CSS；仅使用可擦除 TS 语法（无 enum / namespace / 参数属性），
 * 可被 OpenCard 卡面直接引用，也可由 Node 22+ 原生类型擦除直接执行离线测试。
 * 棋盘约定：行优先一维数组，1..N*N-1 表示萌宠图片块编号，0 表示空位凹槽。
 */

export type Board = number[]

export interface BestRecord {
  bestMs: number | null
  bestMoves: number | null
}

export type BestRecords = Record<number, BestRecord>

export interface PrefsData {
  v: 1
  n: number
  picId: number
  prevPicId: number | null
  badge: boolean
}

export interface SessionSnapshot {
  v: 1
  picId: number
  n: number
  board: Board
  moves: number
  started: boolean
  startTs: number | null
  updatedAt: number
}

export interface ShuffleConfig {
  /** 非立即回退随机游走步数（高于产品下限 8/20/45/80） */
  walkSteps: number
  /** 曼哈顿距离之和下限，过滤平凡接近完成的初局 */
  minManhattan: number
}

export interface ShuffleResult {
  board: Board
  walk: number[]
  solution: number[]
}

export const DEFAULT_SIZE = 3
export const SUPPORTED_SIZES: readonly number[] = [2, 3, 4, 5]

export const SHUFFLE_CONFIG: Record<number, ShuffleConfig> = {
  2: { walkSteps: 16, minManhattan: 4 },
  3: { walkSteps: 28, minManhattan: 11 },
  4: { walkSteps: 56, minManhattan: 20 },
  5: { walkSteps: 100, minManhattan: 32 },
}

export const DEFAULT_PREFS: PrefsData = {
  v: 1,
  n: DEFAULT_SIZE,
  picId: 1,
  prevPicId: null,
  badge: true,
}

export function isValidSize(n: unknown): n is number {
  return typeof n === 'number' && SUPPORTED_SIZES.indexOf(n) !== -1
}

export function goalBoard(n: number): Board {
  const total = n * n
  const board: Board = []
  for (let i = 1; i < total; i += 1) board.push(i)
  board.push(0)
  return board
}

export function emptyIndex(board: Board): number {
  return board.indexOf(0)
}

export function indexToRowCol(index: number, n: number): { row: number; col: number } {
  return { row: Math.floor(index / n), col: index % n }
}

export function isAdjacentIndex(a: number, b: number, n: number): boolean {
  if (a < 0 || b < 0 || a >= n * n || b >= n * n) return false
  const pa = indexToRowCol(a, n)
  const pb = indexToRowCol(b, n)
  return Math.abs(pa.row - pb.row) + Math.abs(pa.col - pb.col) === 1
}

/** 点击棋盘下标 tileIndex 处的图块：只有空格四邻图块才能滑入空格 */
export function moveAtIndex(board: Board, tileIndex: number, n: number): Board | null {
  if (!Array.isArray(board) || board.length !== n * n) return null
  if (tileIndex < 0 || tileIndex >= n * n || board[tileIndex] === 0) return null
  const blank = emptyIndex(board)
  if (!isAdjacentIndex(tileIndex, blank, n)) return null
  const next = board.slice()
  next[blank] = board[tileIndex]
  next[tileIndex] = 0
  return next
}

/** 按图块数值（1..N²-1）点击滑入：返回新棋盘或 null（不相邻/数值非法） */
export function moveTileValue(board: Board, value: number, n: number): Board | null {
  if (value <= 0 || value >= n * n) return null
  const idx = board.indexOf(value)
  if (idx < 0) return null
  return moveAtIndex(board, idx, n)
}

export function isGoal(board: Board, n: number): boolean {
  if (!Array.isArray(board) || board.length !== n * n) return false
  for (let i = 0; i < n * n - 1; i += 1) {
    if (board[i] !== i + 1) return false
  }
  return board[n * n - 1] === 0
}

export function manhattanSum(board: Board, n: number): number {
  let sum = 0
  for (let i = 0; i < board.length; i += 1) {
    const v = board[i]
    if (v === 0) continue
    const cur = indexToRowCol(i, n)
    const goal = indexToRowCol(v - 1, n)
    sum += Math.abs(cur.row - goal.row) + Math.abs(cur.col - goal.col)
  }
  return sum
}

export function inversionCount(board: Board): number {
  const values = board.filter((v) => v !== 0)
  let count = 0
  for (let i = 0; i < values.length; i += 1) {
    for (let j = i + 1; j < values.length; j += 1) {
      if (values[i] > values[j]) count += 1
    }
  }
  return count
}

export function isPermutation(board: Board, n: number): boolean {
  if (!Array.isArray(board) || board.length !== n * n) return false
  const seen = new Set<number>()
  for (const v of board) {
    if (!Number.isInteger(v) || v < 0 || v >= n * n || seen.has(v)) return false
    seen.add(v)
  }
  return true
}

export function isSolvable(board: Board, n: number): boolean {
  if (!isPermutation(board, n)) return false
  const inv = inversionCount(board)
  const blank = emptyIndex(board)
  const blankRowFromBottom = n - Math.floor(blank / n)
  if (n % 2 === 1) return inv % 2 === 0
  return (inv + blankRowFromBottom) % 2 === 1
}

/** 确定性伪随机数发生器（离线测试注入种子复现） */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function next(): number {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 从完成态做非立即回退的合法随机游走生成初局，保证 100% 可解、非完成态且不平凡。
 * 返回的 solution 是反向重放游走图块值的合法通关序列（供离线自测与校验使用）。
 */
export function shuffleBoard(n: number, rng: () => number = Math.random): ShuffleResult {
  const cfg = SHUFFLE_CONFIG[n] || SHUFFLE_CONFIG[DEFAULT_SIZE]
  let fallback: ShuffleResult | null = null

  for (let attempt = 0; attempt < 160; attempt += 1) {
    let board = goalBoard(n)
    let prevMoved = -1
    const walk: number[] = []

    for (let step = 0; step < cfg.walkSteps; step += 1) {
      const blank = emptyIndex(board)
      const candidates: number[] = []
      const up = blank - n
      const down = blank + n
      const left = blank % n === 0 ? -1 : blank - 1
      const right = blank % n === n - 1 ? -1 : blank + 1
      const allowBacktrack = n === 2 // 2x2 可解图是单环，禁回退会锁死在固定两步局；允许回退后按曼哈顿>=4过滤
      for (const pos of [up, down, left, right]) {
        if (pos >= 0 && pos < n * n) {
          const val = board[pos]
          if (val !== 0 && (allowBacktrack || val !== prevMoved)) candidates.push(val)
        }
      }
      const pick = candidates[Math.floor(rng() * candidates.length) % candidates.length]
      const next = moveTileValue(board, pick, n)
      if (next) {
        board = next
        prevMoved = pick
        walk.push(pick)
      }
    }

    const result: ShuffleResult = {
      board,
      walk,
      solution: walk.slice().reverse(),
    }
    if (!isGoal(board, n)) {
      if (!fallback || manhattanSum(board, n) > manhattanSum(fallback.board, n)) {
        fallback = result
      }
      if (manhattanSum(board, n) >= cfg.minManhattan) {
        return result
      }
    }
  }

  if (fallback) return fallback
  // 理论不可达兜底：仍用非回退随机游走保证非完成态与可解
  let board = goalBoard(n)
  const walk: number[] = []
  for (let i = 0; i < 8; i += 1) {
    const blank = emptyIndex(board)
    const pos = blank + n < n * n ? blank + n : blank - n
    const val = board[pos]
    const next = moveTileValue(board, val, n)
    if (next) {
      board = next
      walk.push(val)
    }
  }
  return { board, walk, solution: walk.slice().reverse() }
}

/** 时间戳差值计时：无暂停，切后台/预览原图都继续流逝；停表由调用方固定 nowMs */
export function elapsedFromTimestamp(startTs: number | null, nowMs: number): number {
  if (typeof startTs !== 'number' || !Number.isFinite(startTs)) return 0
  return Math.max(0, nowMs - startTs)
}

/** 精确到 0.1s 展示，如 8.4s（向下取整到 0.1s，不虚增成绩） */
export function formatElapsedText(ms: number): string {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0
  const tenths = Math.floor(safe / 100)
  return `${(tenths / 10).toFixed(1)}s`
}

export function emptyBestRecords(): BestRecords {
  return {
    2: { bestMs: null, bestMoves: null },
    3: { bestMs: null, bestMoves: null },
    4: { bestMs: null, bestMoves: null },
    5: { bestMs: null, bestMoves: null },
  }
}

export function normalizeBestRecords(raw: unknown): BestRecords {
  const base = emptyBestRecords()
  if (!raw || typeof raw !== 'object') return base
  const src = raw as Record<string, unknown>
  for (const n of SUPPORTED_SIZES) {
    const item = src[String(n)] as { bestMs?: unknown; bestMoves?: unknown } | undefined
    if (!item || typeof item !== 'object') continue
    const bestMs =
      typeof item.bestMs === 'number' && Number.isFinite(item.bestMs) && item.bestMs >= 0
        ? item.bestMs
        : null
    const bestMoves =
      typeof item.bestMoves === 'number' && Number.isInteger(item.bestMoves) && item.bestMoves > 0
        ? item.bestMoves
        : null
    base[n] = { bestMs, bestMoves }
  }
  return base
}

/** 按块数档独立更新最快/最少纪录；未破纪录时保留历史最好值 */
export function applyWinRecord(
  records: BestRecords,
  n: number,
  elapsedMs: number,
  moves: number,
): { records: BestRecords; newTime: boolean; newMoves: boolean } {
  const cur = records[n] || { bestMs: null, bestMoves: null }
  const safeMs = Math.max(0, elapsedMs)
  const safeMoves = Math.max(1, Math.round(moves))
  const newTime = cur.bestMs === null || safeMs < cur.bestMs
  const newMoves = cur.bestMoves === null || safeMoves < cur.bestMoves
  const next: BestRecords = {
    ...records,
    [n]: {
      bestMs: newTime ? safeMs : cur.bestMs,
      bestMoves: newMoves ? safeMoves : cur.bestMoves,
    },
  }
  return { records: next, newTime, newMoves }
}

export function formatBestTimeText(bestMs: number | null): string {
  return bestMs === null ? '—' : formatElapsedText(bestMs)
}

export function formatBestMovesText(bestMoves: number | null): string {
  return bestMoves === null ? '—' : `${bestMoves}步`
}

export function validateSession(raw: unknown, validPicIds: readonly number[]): SessionSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.v !== 1) return null
  if (typeof r.picId !== 'number' || validPicIds.indexOf(r.picId) === -1) return null
  if (!isValidSize(r.n)) return null
  const n = r.n
  if (!isPermutation(r.board as Board, n) || !isSolvable(r.board as Board, n)) return null
  if (isGoal(r.board as Board, n)) return null
  if (typeof r.moves !== 'number' || !Number.isInteger(r.moves) || r.moves < 0) return null
  if (typeof r.started !== 'boolean') return null
  if (r.started) {
    if (typeof r.startTs !== 'number' || !Number.isFinite(r.startTs) || r.startTs <= 0) return null
  }
  const updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0
  return {
    v: 1,
    picId: r.picId,
    n,
    board: (r.board as Board).slice(),
    moves: r.moves,
    started: r.started,
    startTs: r.started ? (r.startTs as number) : null,
    updatedAt,
  }
}

export function normalizePrefs(raw: unknown, validPicIds: readonly number[]): PrefsData {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS }
  const r = raw as Record<string, unknown>
  const n = isValidSize(r.n) ? r.n : DEFAULT_SIZE
  const picId = typeof r.picId === 'number' && validPicIds.indexOf(r.picId) !== -1 ? r.picId : DEFAULT_PREFS.picId
  const prevPicId =
    typeof r.prevPicId === 'number' && validPicIds.indexOf(r.prevPicId) !== -1 && r.prevPicId !== picId
      ? r.prevPicId
      : null
  const badge = typeof r.badge === 'boolean' ? r.badge : true
  return { v: 1, n, picId, prevPicId, badge }
}

/** 随机换图：避免与当前图及上一张图连续重复 */
export function pickNextPicId(
  currentPicId: number,
  prevPicId: number | null,
  poolIds: readonly number[],
  rng: () => number = Math.random,
): number {
  let candidates = poolIds.filter((id) => id !== currentPicId && id !== prevPicId)
  if (candidates.length === 0) candidates = poolIds.filter((id) => id !== currentPicId)
  if (candidates.length === 0) candidates = poolIds.slice()
  const idx = Math.floor(rng() * candidates.length) % candidates.length
  return candidates[idx]
}
