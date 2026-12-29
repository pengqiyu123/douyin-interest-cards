export type Player = 1 | 2
export type GameMode = 'ai' | 'local' | 'challenge'
export type Difficulty = 'easy' | 'medium' | 'hard'

export interface Level {
  id: number
  name: string
  cols: number
  rows: number
  aiFirst: boolean
  difficulty: Difficulty
}

/** 九关闯关：棋盘从 1×1 递增到 5×4，AI 难度只到 medium（困难只保留在人机对战里） */
export const LEVELS: Level[] = [
  { id: 1, name: '热身', cols: 1, rows: 1, aiFirst: true, difficulty: 'easy' },
  { id: 2, name: '试水', cols: 2, rows: 1, aiFirst: true, difficulty: 'easy' },
  { id: 3, name: '入局', cols: 2, rows: 2, aiFirst: false, difficulty: 'easy' },
  { id: 4, name: '小试', cols: 3, rows: 2, aiFirst: false, difficulty: 'easy' },
  { id: 5, name: '进阶', cols: 3, rows: 2, aiFirst: false, difficulty: 'medium' },
  { id: 6, name: '中盘', cols: 3, rows: 3, aiFirst: false, difficulty: 'medium' },
  { id: 7, name: '陷阱', cols: 4, rows: 3, aiFirst: false, difficulty: 'medium' },
  { id: 8, name: '高手', cols: 4, rows: 4, aiFirst: false, difficulty: 'medium' },
  { id: 9, name: '大师', cols: 5, rows: 4, aiFirst: false, difficulty: 'medium' },
]

export interface Move {
  type: 'h' | 'v'
  row: number
  col: number
}

export type CellPos = [number, number]

export interface BoardState {
  h: number[][]
  v: number[][]
  sq: number[][]
  selected: [number, number] | null
  player: Player
  scores: [number, number]
  over: boolean
  hint: Move | null
}

export function createBoard(cols: number, rows: number, starter: Player = 1): BoardState {
  return {
    h: Array.from({ length: rows + 1 }, () => Array(cols).fill(0)),
    v: Array.from({ length: rows }, () => Array(cols + 1).fill(0)),
    sq: Array.from({ length: rows }, () => Array(cols).fill(0)),
    selected: null,
    player: starter,
    scores: [0, 0],
    over: false,
    hint: null,
  }
}

function cloneBoard(board: BoardState): BoardState {
  return {
    h: board.h.map((row) => [...row]),
    v: board.v.map((row) => [...row]),
    sq: board.sq.map((row) => [...row]),
    selected: board.selected ? [...board.selected] : null,
    player: board.player,
    scores: [...board.scores],
    over: board.over,
    hint: board.hint ? { ...board.hint } : null,
  }
}

export function snapshotBoard(board: BoardState): BoardState {
  return cloneBoard(board)
}

export function restoreBoard(board: BoardState): BoardState {
  return cloneBoard(board)
}

export function moveFromDots(
  first: [number, number],
  second: [number, number],
): Move | null {
  const [sr, sc] = first
  const [er, ec] = second
  if (sr === er && Math.abs(sc - ec) === 1) {
    return { type: 'h', row: sr, col: Math.min(sc, ec) }
  }
  if (sc === ec && Math.abs(sr - er) === 1) {
    return { type: 'v', row: Math.min(sr, er), col: sc }
  }
  return null
}

function fillSquares(
  h: number[][],
  v: number[][],
  sq: number[][],
  player: Player,
  move: Move,
  cols: number,
  rows: number,
): CellPos[] {
  const cells: CellPos[] = []
  const candidates: CellPos[] =
    move.type === 'h'
      ? [[move.row - 1, move.col], [move.row, move.col]]
      : [[move.row, move.col - 1], [move.row, move.col]]

  for (const [r, c] of candidates) {
    if (r < 0 || r >= rows || c < 0 || c >= cols) continue
    if (sq[r][c] !== 0) continue
    if (h[r][c] !== 0 && h[r + 1][c] !== 0 && v[r][c] !== 0 && v[r][c + 1] !== 0) {
      sq[r][c] = player
      cells.push([r, c])
    }
  }
  return cells
}

export function applyMove(
  prev: BoardState,
  move: Move,
  player: Player,
  cols: number,
  rows: number,
): { next: BoardState; gained: number; cells: CellPos[] } {
  const next = cloneBoard(prev)
  if (move.type === 'h') {
    next.h[move.row][move.col] = player
  } else {
    next.v[move.row][move.col] = player
  }

  const cells = fillSquares(next.h, next.v, next.sq, player, move, cols, rows)
  next.scores[player - 1] += cells.length
  if (cells.length === 0) {
    next.player = player === 1 ? 2 : 1
  }
  next.over = next.scores[0] + next.scores[1] === cols * rows
  next.selected = null
  next.hint = null
  return { next, gained: cells.length, cells }
}


/* ------------------------------------------------------------------ */
/* 快速棋盘（扁平数组）：复刻 PipeChess 的分层 AI 搜索                  */
/* ------------------------------------------------------------------ */

interface FastState {
  C: number
  R: number
  HN: number
  h: Int8Array
  v: Int8Array
  sq: Int8Array
  s1: number
  s2: number
  turn: Player
  over: boolean
}

interface Candidate {
  m: number
  gain: number
  lost: number
}

type Rng = () => number

function toFast(board: BoardState, cols: number, rows: number): FastState {
  const h = new Int8Array((rows + 1) * cols)
  const v = new Int8Array(rows * (cols + 1))
  const sq = new Int8Array(rows * cols)
  for (let r = 0; r <= rows; r += 1) {
    for (let c = 0; c < cols; c += 1) h[r * cols + c] = board.h[r][c]
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c <= cols; c += 1) v[r * (cols + 1) + c] = board.v[r][c]
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) sq[r * cols + c] = board.sq[r][c]
  }
  return {
    C: cols,
    R: rows,
    HN: (rows + 1) * cols,
    h,
    v,
    sq,
    s1: board.scores[0],
    s2: board.scores[1],
    turn: board.player,
    over: board.over,
  }
}

function fastClone(s: FastState): FastState {
  return {
    C: s.C,
    R: s.R,
    HN: s.HN,
    h: s.h.slice(),
    v: s.v.slice(),
    sq: s.sq.slice(),
    s1: s.s1,
    s2: s.s2,
    turn: s.turn,
    over: s.over,
  }
}

function makeRng(): Rng {
  let seed = (Date.now() & 0x7fffffff) || 1
  return () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x80000000
  }
}

/** 一格四条边里已经落了几条 */
function edgeCountAt(h: Int8Array, v: Int8Array, C: number, sr: number, sc: number): number {
  return (
    (h[sr * C + sc] ? 1 : 0) +
    (h[(sr + 1) * C + sc] ? 1 : 0) +
    (v[sr * (C + 1) + sc] ? 1 : 0) +
    (v[sr * (C + 1) + sc + 1] ? 1 : 0)
  )
}

function fastClaim(s: FastState, sr: number, sc: number, player: Player): number {
  if (sr < 0 || sr >= s.R || sc < 0 || sc >= s.C) return 0
  const idx = sr * s.C + sc
  if (s.sq[idx] !== 0) return 0
  if (
    s.h[sr * s.C + sc] &&
    s.h[(sr + 1) * s.C + sc] &&
    s.v[sr * (s.C + 1) + sc] &&
    s.v[sr * (s.C + 1) + sc + 1]
  ) {
    s.sq[idx] = player
    return 1
  }
  return 0
}

/** 落一条边：围住的格子归 player，没围住则换手（与 applyMove 同规则） */
function fastApply(s: FastState, m: number, player: Player): number {
  const { C, HN } = s
  let cells = 0
  if (m < HN) {
    const r = Math.floor(m / C)
    const c = m % C
    s.h[m] = player
    cells += fastClaim(s, r - 1, c, player)
    cells += fastClaim(s, r, c, player)
  } else {
    const vi = m - HN
    const r = Math.floor(vi / (C + 1))
    const c = vi % (C + 1)
    s.v[vi] = player
    cells += fastClaim(s, r, c - 1, player)
    cells += fastClaim(s, r, c, player)
  }
  if (player === 1) s.s1 += cells
  else s.s2 += cells
  if (cells === 0) s.turn = player === 1 ? 2 : 1
  if (s.s1 + s.s2 >= C * s.R) s.over = true
  return cells
}

/** 与 PipeChess 一致的走法分类：能直接围格 / 安全 / 送格（让对手立即可围） */
function scanMoves(s: FastState): Candidate[] {
  const { C, R, HN, h, v, sq } = s
  const out: Candidate[] = []
  for (let r = 0; r <= R; r += 1) {
    for (let c = 0; c < C; c += 1) {
      const m = r * C + c
      if (h[m] !== 0) continue
      let gain = 0
      let lost = 0
      if (r > 0 && sq[(r - 1) * C + c] === 0) {
        const cnt = edgeCountAt(h, v, C, r - 1, c)
        if (cnt === 3) gain += 1
        else if (cnt === 2) lost += 1
      }
      if (r < R && sq[r * C + c] === 0) {
        const cnt = edgeCountAt(h, v, C, r, c)
        if (cnt === 3) gain += 1
        else if (cnt === 2) lost += 1
      }
      out.push({ m, gain, lost })
    }
  }
  for (let r = 0; r < R; r += 1) {
    for (let c = 0; c <= C; c += 1) {
      const vi = r * (C + 1) + c
      if (v[vi] !== 0) continue
      const m = HN + vi
      let gain = 0
      let lost = 0
      if (c > 0 && sq[r * C + c - 1] === 0) {
        const cnt = edgeCountAt(h, v, C, r, c - 1)
        if (cnt === 3) gain += 1
        else if (cnt === 2) lost += 1
      }
      if (c < C && sq[r * C + c] === 0) {
        const cnt = edgeCountAt(h, v, C, r, c)
        if (cnt === 3) gain += 1
        else if (cnt === 2) lost += 1
      }
      out.push({ m, gain, lost })
    }
  }
  return out
}

function classify(s: FastState): { gains: Candidate[]; normals: Candidate[]; losts: Candidate[] } {
  const all = scanMoves(s)
  const gains: Candidate[] = []
  const normals: Candidate[] = []
  const losts: Candidate[] = []
  for (const c of all) {
    if (c.gain > 0) gains.push(c)
    else if (c.lost === 0) normals.push(c)
    else losts.push(c)
  }
  return { gains, normals, losts }
}

/** 连续吃掉所有能吃的格子（不吃就换手的贪心收尾），返回共吃到的格数 */
function eatAll(s: FastState, player: Player): number {
  let total = 0
  let guard = s.C * s.R * 4 + 16
  while (guard > 0) {
    guard -= 1
    const { gains } = classify(s)
    if (gains.length === 0) break
    let best = gains[0]
    for (const g of gains) {
      if (g.gain > best.gain) best = g
    }
    total += fastApply(s, best.m, player)
  }
  return total
}

/**
 * 走进「送格」的一条边后，对手连锁最多能吃多少格。
 * 对应 PipeChess 的 max_losts / max_gains：先让对手吃掉全部能吃的，再统计连锁收益。
 */
function chainLossAfter(s: FastState, m: number, opp: Player): number {
  const trial = fastClone(s)
  fastApply(trial, m, opp === 1 ? 2 : 1)
  return eatAll(trial, opp)
}

/** 棋盘正中一格的 4 条边（先手偏爱、后手避开，来自 PipeChess） */
function centerPipes(cols: number, rows: number): number[] {
  const hn = (rows + 1) * cols
  const cr = Math.floor((rows - 1) / 2)
  const cc = Math.floor((cols - 1) / 2)
  return [
    cr * cols + cc,
    (cr + 1) * cols + cc,
    hn + cr * (cols + 1) + cc,
    hn + cr * (cols + 1) + cc + 1,
  ]
}

function pickOne(pool: number[], rng: Rng): number {
  if (pool.length === 1) return pool[0]
  return pool[Math.floor(rng() * pool.length)]
}

/**
 * 启发式一手（PipeChess get_best_draw 的移植）：
 * 1) 能围格就吃，优先一次围两格；
 * 2) 否则走安全边（先手偏中心、后手避中心）；
 * 3) 都被迫送格时，选对手连锁收益最少的；并列时优先一次造两个三面格（双 3 陷阱）。
 */
function heuristicPick(s: FastState, player: Player, rng: Rng, center: number[]): number {
  const { gains, normals, losts } = classify(s)

  if (gains.length > 0) {
    let bestGain = 0
    let pool: number[] = []
    for (const g of gains) {
      if (g.gain > bestGain) {
        bestGain = g.gain
        pool = [g.m]
      } else if (g.gain === bestGain) {
        pool.push(g.m)
      }
    }
    return pickOne(pool, rng)
  }

  if (normals.length > 0) {
    let pool = normals.map((c) => c.m)
    if (center.length > 0) {
      const inCenter = pool.filter((m) => center.indexOf(m) >= 0)
      if (player === 1 && inCenter.length > 0) pool = inCenter
      if (player !== 1) {
        const outside = pool.filter((m) => center.indexOf(m) < 0)
        if (outside.length > 0) pool = outside
      }
    }
    return pickOne(pool, rng)
  }

  if (losts.length === 0) return -1

  const opp: Player = player === 1 ? 2 : 1
  let minLoss = Infinity
  let maxThreat = -1
  let pool: number[] = []
  for (const c of losts) {
    const loss = chainLossAfter(s, c.m, opp)
    if (loss < minLoss) {
      minLoss = loss
      maxThreat = c.lost
      pool = [c.m]
    } else if (loss === minLoss) {
      if (c.lost > maxThreat) {
        maxThreat = c.lost
        pool = [c.m]
      } else if (c.lost === maxThreat) {
        pool.push(c.m)
      }
    }
  }
  return pickOne(pool, rng)
}

/** 从当前局面按启发式把双方走完，返回对 me 的净胜格数 */
function rolloutScore(start: FastState, me: Player, center: number[], rng: Rng): number {
  const s = fastClone(start)
  let guard = s.C * s.R * 4 + 16
  while (!s.over && guard > 0) {
    guard -= 1
    const m = heuristicPick(s, s.turn, rng, center)
    if (m < 0) break
    fastApply(s, m, s.turn)
  }
  return me === 1 ? s.s1 - s.s2 : s.s2 - s.s1
}

function decodeFast(m: number, cols: number, rows: number): Move {
  const hn = (rows + 1) * cols
  if (m < hn) return { type: 'h', row: Math.floor(m / cols), col: m % cols }
  const vi = m - hn
  return { type: 'v', row: Math.floor(vi / (cols + 1)), col: vi % (cols + 1) }
}

/**
 * 分层 AI（规则与 PipeChess 一致）：
 * - easy：45% 随机落子，其余按启发式（会漏吃、会送格）
 * - medium：PipeChess 完整启发式（吃格 / 安全边 / 连锁送格最小 / 双 3 陷阱）
 * - hard：对每个候选落子做「双方按启发式走完」的整局推演，选净胜格最大的一手（会算让龙）
 */
export function getBestMove(
  board: BoardState,
  cols: number,
  rows: number,
  player: Player,
  difficulty: Difficulty = 'medium',
): Move | null {
  const fast = toFast(board, cols, rows)
  fast.turn = player
  const all = scanMoves(fast)
  if (all.length === 0) return null
  const rng = makeRng()
  const center = centerPipes(cols, rows)

  if (difficulty === 'easy') {
    if (rng() < 0.45) {
      return decodeFast(all[Math.floor(rng() * all.length)].m, cols, rows)
    }
    const pick = heuristicPick(fast, player, rng, center)
    return decodeFast(pick >= 0 ? pick : all[0].m, cols, rows)
  }

  if (difficulty === 'medium') {
    const pick = heuristicPick(fast, player, rng, center)
    return decodeFast(pick >= 0 ? pick : all[0].m, cols, rows)
  }

  const steady: Rng = () => 0.5
  let bestScore = -Infinity
  let bestMoves: number[] = []
  for (const c of all) {
    const trial = fastClone(fast)
    fastApply(trial, c.m, player)
    let score: number
    if (trial.over) {
      score = player === 1 ? trial.s1 - trial.s2 : trial.s2 - trial.s1
    } else {
      score = rolloutScore(trial, player, center, steady)
    }
    if (score > bestScore) {
      bestScore = score
      bestMoves = [c.m]
    } else if (score === bestScore) {
      bestMoves.push(c.m)
    }
  }
  const chosen = pickOne(bestMoves, rng)
  return decodeFast(chosen, cols, rows)
}
