/**
 * 经典华容道 · 双端共享纯逻辑引擎（落地页 src 与卡面 opencard 同源复制）。
 *
 * 硬约束：
 * - 只含 type 类型与纯函数 / 常量，不 import React/Taro/CSS/DOM/Node；
 * - 仅使用可擦除 TS 语法（type/interface/泛型），禁止 enum / namespace / 构造函数参数属性；
 * - 卡面 UI、落地页 UI、离线测试序列生成器三方都调用本文件同一套状态机。
 *
 * 棋盘 4 列 × 5 行，行列均从 0 开始；曹操左上格到 (3,1) 即脱困。
 * 计步口径：一子一动（同一枚棋沿空位连续滑动、可连滑可拐弯，落子一次计 1 步）。
 */

export const COLS = 4
export const ROWS = 5
export const EXIT_ROW = 3
export const EXIT_COL = 1

export type PieceId =
  | 'cao'
  | 'guan'
  | 'v1'
  | 'v2'
  | 'v3'
  | 'v4'
  | 's1'
  | 's2'
  | 's3'
  | 's4'

export interface PieceDef {
  id: PieceId
  name: string
  w: number
  h: number
}

/** 十枚棋子的固定几何定义（顺序即渲染顺序）。 */
export const PIECE_DEFS: Record<PieceId, PieceDef> = {
  cao: { id: 'cao', name: '曹操', w: 2, h: 2 },
  guan: { id: 'guan', name: '关羽', w: 2, h: 1 },
  v1: { id: 'v1', name: '张飞', w: 1, h: 2 },
  v2: { id: 'v2', name: '赵云', w: 1, h: 2 },
  v3: { id: 'v3', name: '马超', w: 1, h: 2 },
  v4: { id: 'v4', name: '黄忠', w: 1, h: 2 },
  s1: { id: 's1', name: '兵', w: 1, h: 1 },
  s2: { id: 's2', name: '兵', w: 1, h: 1 },
  s3: { id: 's3', name: '兵', w: 1, h: 1 },
  s4: { id: 's4', name: '兵', w: 1, h: 1 },
}

export const PIECE_IDS: PieceId[] = [
  'cao',
  'guan',
  'v1',
  'v2',
  'v3',
  'v4',
  's1',
  's2',
  's3',
  's4',
]

export interface PiecePos {
  id: PieceId
  r: number
  c: number
}

export interface PieceInit {
  id: PieceId
  name: string
  w: number
  h: number
  r: number
  c: number
}

export interface LevelDef {
  level: number
  id: string
  name: string
  minSteps: number
  three: number
  two: number
  pieces: PieceInit[]
}

export interface CellPos {
  r: number
  c: number
}

/** 状态键使用的 20 个字符（格号 0..19 的 36 进制小写表示，与提示表一致）。 */
export const ALPHA20 = '0123456789abcdefghij'

export function cellIndex(r: number, c: number): number {
  return r * COLS + c
}

export function createInitialPieces(level: LevelDef): PiecePos[] {
  return level.pieces.map((p) => ({ id: p.id, r: p.r, c: p.c }))
}

function footprintCells(id: PieceId, r: number, c: number): Array<[number, number]> {
  const def = PIECE_DEFS[id]
  const cells: Array<[number, number]> = []
  for (let dr = 0; dr < def.h; dr += 1) {
    for (let dc = 0; dc < def.w; dc += 1) {
      cells.push([r + dr, c + dc])
    }
  }
  return cells
}

/** 由除移动棋外的棋子构建占用表，key = r*COLS+c。 */
function buildOccupancy(pieces: PiecePos[], excludeId: PieceId): Set<number> {
  const occupied = new Set<number>()
  for (const p of pieces) {
    if (p.id === excludeId) continue
    for (const [r, c] of footprintCells(p.id, p.r, p.c)) {
      occupied.add(cellIndex(r, c))
    }
  }
  return occupied
}

function canPlace(
  id: PieceId,
  r: number,
  c: number,
  occupied: Set<number>,
): boolean {
  const def = PIECE_DEFS[id]
  if (r < 0 || c < 0 || r + def.h > ROWS || c + def.w > COLS) return false
  for (const [rr, cc] of footprintCells(id, r, c)) {
    if (occupied.has(cellIndex(rr, cc))) return false
  }
  return true
}

/**
 * 计算某枚棋当前可到达的全部左上格（四邻平移 BFS，允许连滑与拐弯）。
 * 去重、不含起点，按 r 再 c 升序返回。O(20) 量级。
 */
export function reachableSquares(pieces: PiecePos[], id: PieceId): CellPos[] {
  const current = pieces.find((p) => p.id === id)
  if (!current) return []
  const occupied = buildOccupancy(pieces, id)
  const visited = new Set<string>()
  const queue: CellPos[] = [{ r: current.r, c: current.c }]
  visited.add(`${current.r},${current.c}`)
  const result: CellPos[] = []

  const pushIfNew = (r: number, c: number) => {
    const key = `${r},${c}`
    if (visited.has(key)) return
    if (!canPlace(id, r, c, occupied)) return
    visited.add(key)
    queue.push({ r, c })
  }

  while (queue.length > 0) {
    const cur = queue.shift() as CellPos
    if (cur.r !== current.r || cur.c !== current.c) {
      result.push({ r: cur.r, c: cur.c })
    }
    pushIfNew(cur.r - 1, cur.c)
    pushIfNew(cur.r + 1, cur.c)
    pushIfNew(cur.r, cur.c - 1)
    pushIfNew(cur.r, cur.c + 1)
  }

  result.sort((a, b) => (a.r === b.r ? a.c - b.c : a.r - b.r))
  return result
}

/** 仅当目标在可达集合内时返回移动后的新 positions 数组，否则 null（不可变更新）。 */
export function attemptMove(
  pieces: PiecePos[],
  id: PieceId,
  tr: number,
  tc: number,
): PiecePos[] | null {
  const reachable = reachableSquares(pieces, id)
  const ok = reachable.some((q) => q.r === tr && q.c === tc)
  if (!ok) return null
  return pieces.map((p) => (p.id === id ? { ...p, r: tr, c: tc } : { ...p }))
}

/** 曹操左上格到达底部出口位 (3,1) 即胜利（占第 4–5 行、第 2–3 列）。 */
export function isWin(pieces: PiecePos[]): boolean {
  const cao = pieces.find((p) => p.id === 'cao')
  return !!cao && cao.r === EXIT_ROW && cao.c === EXIT_COL
}

/** 星级：moves<=three 三星，<=two 两星，其余一星。 */
export function computeStars(level: LevelDef, moves: number): 1 | 2 | 3 {
  if (moves <= level.three) return 3
  if (moves <= level.two) return 2
  return 1
}

/**
 * 10 字符规范状态键（与提示表一致）：
 * 曹操左上格 idx、关羽左上格 idx、4 个竖将左上格 idx 升序、4 个兵左上格 idx 升序，
 * 每个格 idx = r*4+c 映射 ALPHA20 单字符。
 */
export function buildStateKey(pieces: PiecePos[]): string {
  const byId = new Map<PieceId, PiecePos>()
  for (const p of pieces) byId.set(p.id, p)
  const cao = byId.get('cao')
  const guan = byId.get('guan')
  if (!cao || !guan) return ''

  const verticals = pieces
    .filter((p) => p.id === 'v1' || p.id === 'v2' || p.id === 'v3' || p.id === 'v4')
    .map((p) => cellIndex(p.r, p.c))
    .sort((a, b) => a - b)
  const soldiers = pieces
    .filter((p) => p.id === 's1' || p.id === 's2' || p.id === 's3' || p.id === 's4')
    .map((p) => cellIndex(p.r, p.c))
    .sort((a, b) => a - b)

  return (
    ALPHA20[cellIndex(cao.r, cao.c)] +
    ALPHA20[cellIndex(guan.r, guan.c)] +
    verticals.map((i) => ALPHA20[i]).join('') +
    soldiers.map((i) => ALPHA20[i]).join('')
  )
}

export interface HintMoveLike {
  /** from 原字符 ASCII 码 */
  from: number
  /** to 原字符 ASCII 码 */
  to: number
  dist: number
}

export interface HintResult {
  pieceId: PieceId
  fr: number
  fc: number
  tr: number
  tc: number
  dist: number
}

function decodeCellCode(code: number): number {
  // from/to 是 ASCII 码，还原为 ALPHA20 字符后按 36 进制解析得到 0..19 格号。
  return parseInt(String.fromCharCode(code), 36)
}

/**
 * 查提示 Map：定位 from 格上的棋子，校验 to 落在该棋可达集合内。
 * 查不到 / 校验失败返回 null。
 */
export function getHintForPieces(
  map: Map<string, HintMoveLike>,
  pieces: PiecePos[],
): HintResult | null {
  const key = buildStateKey(pieces)
  const hint = map.get(key)
  if (!hint) return null

  const fromIdx = decodeCellCode(hint.from)
  const toIdx = decodeCellCode(hint.to)
  if (!Number.isInteger(fromIdx) || !Number.isInteger(toIdx)) return null
  if (fromIdx < 0 || fromIdx >= COLS * ROWS || toIdx < 0 || toIdx >= COLS * ROWS) {
    return null
  }
  const fr = Math.floor(fromIdx / COLS)
  const fc = fromIdx % COLS
  const tr = Math.floor(toIdx / COLS)
  const tc = toIdx % COLS

  const piece = pieces.find((p) => p.r === fr && p.c === fc)
  if (!piece) return null

  const reachable = reachableSquares(pieces, piece.id)
  const valid = reachable.some((q) => q.r === tr && q.c === tc)
  if (!valid) return null

  return { pieceId: piece.id, fr, fc, tr, tc, dist: hint.dist }
}

/* ===================== 唯一直滑单击状态机 ===================== */

export interface TapState {
  pieces: PiecePos[]
  selected: PieceId | null
  moves: number
}

export interface TapResult {
  pieces: PiecePos[]
  selected: PieceId | null
  moves: number
  /** 本次调用是否产生了落子（唯一直滑或落点点击）。 */
  moved: boolean
  /** 同 moved，语义化别名：点击是否直接完成一次移动。 */
  landed: boolean
  movedTo?: CellPos
  pieceId?: PieceId
}

function unchanged(state: TapState): TapResult {
  return {
    pieces: state.pieces,
    selected: state.selected,
    moves: state.moves,
    moved: false,
    landed: false,
  }
}

/**
 * 点击棋子：
 * - 可达落点恰好 1 个：直接滑到唯一落点，计 1 步，不选中；
 * - 可达落点 >1 个：选中该棋并由 UI 渲染全部可达圆点；再点已选棋取消，点其他棋切换；
 * - 0 个可达落点：保持现状（不选中）。
 */
export function tapPiece(state: TapState, id: PieceId): TapResult {
  const reachable = reachableSquares(state.pieces, id)
  if (reachable.length === 1) {
    const target = reachable[0]
    const next = attemptMove(state.pieces, id, target.r, target.c)
    if (!next) return unchanged(state)
    return {
      pieces: next,
      selected: null,
      moves: state.moves + 1,
      moved: true,
      landed: true,
      movedTo: { r: target.r, c: target.c },
      pieceId: id,
    }
  }

  if (reachable.length === 0) {
    return unchanged(state)
  }

  if (state.selected === id) {
    return {
      pieces: state.pieces,
      selected: null,
      moves: state.moves,
      moved: false,
      landed: false,
      pieceId: id,
    }
  }

  return {
    pieces: state.pieces,
    selected: id,
    moves: state.moves,
    moved: false,
    landed: false,
    pieceId: id,
  }
}

/** 点击落点圆点：仅当 (r,c) 在当前选中棋可达集合内才滑过去，计 1 步并清除选中。 */
export function tapLanding(state: TapState, r: number, c: number): TapResult {
  if (!state.selected) return unchanged(state)
  const id = state.selected
  const reachable = reachableSquares(state.pieces, id)
  const target = reachable.find((q) => q.r === r && q.c === c)
  if (!target) return unchanged(state)

  const next = attemptMove(state.pieces, id, target.r, target.c)
  if (!next) return unchanged(state)
  return {
    pieces: next,
    selected: null,
    moves: state.moves + 1,
    moved: true,
    landed: true,
    movedTo: { r: target.r, c: target.c },
    pieceId: id,
  }
}

/* ===================== 触摸拖动松手落点解析（仅落地页使用） ===================== */

/**
 * 取位移主轴方向，在可达落点中找位移向量与拖动向量同向（点积 >0）、
 * 主轴投影 >= 0.35 格的候选，选欧氏距离最贴近拖动距离者；找不到返回 null。
 */
export function resolveDragTarget(
  pieces: PiecePos[],
  id: PieceId,
  dx: number,
  dy: number,
  cellPx: number,
): CellPos | null {
  const current = pieces.find((p) => p.id === id)
  if (!current || cellPx <= 0) return null
  const reachable = reachableSquares(pieces, id)
  if (reachable.length === 0) return null

  const horizontal = Math.abs(dx) >= Math.abs(dy)
  // 拖动主轴位移不足 0.35 格视为误触，直接忽略。
  const dragMain = horizontal ? Math.abs(dx) : Math.abs(dy)
  if (dragMain < 0.35 * cellPx) return null
  const dragLen = Math.sqrt(dx * dx + dy * dy)
  let best: CellPos | null = null
  let bestDistance = Infinity

  for (const target of reachable) {
    const vx = (target.c - current.c) * cellPx
    const vy = (target.r - current.r) * cellPx
    const dot = vx * dx + vy * dy
    if (dot <= 0) continue

    const mainProjection = horizontal ? Math.abs(vx) : Math.abs(vy)
    if (mainProjection < 0.35 * cellPx) continue

    const candidateLen = Math.sqrt(vx * vx + vy * vy)
    const distance = Math.abs(candidateLen - dragLen)
    if (distance < bestDistance) {
      bestDistance = distance
      best = { r: target.r, c: target.c }
    }
  }

  return best
}
