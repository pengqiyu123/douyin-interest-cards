import { useEffect, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Image } from '@tarojs/components'
import { Check, ChevronRight, Lightbulb, Lock, RotateCcw, Trophy, Undo2 } from '@open-dy/lucide-taro'
import { CustomNavSpace } from '@/components/custom-nav-space'
import {
  applyMove,
  createBoard,
  getBestMove,
  LEVELS,
  moveFromDots,
  restoreBoard,
  snapshotBoard,
  type BoardState,
  type Difficulty,
  type GameMode,
  type Player,
} from '@/lib/wellchess'
import {
  sfxCapture,
  sfxDeny,
  sfxLose,
  sfxPlace,
  sfxSelect,
  sfxUndo,
  sfxWin,
  vibrate,
} from '@/lib/sfx'

const AI_COLS = 5
const AI_ROWS = 3
const AI_DELAY = 420
const IDLE_TAUNT_DELAY = 6500
const STORAGE_KEY = 'shuijingqi_unlocked_v1'
const ACHV_KEY = 'shuijingqi_achv_v1'

/* 小井鱼角色立绘（开源 dafeiyu-pet 青碧色变种，MIT） */
const MASCOT_FRONT = 'https://lf-aihub.douyinpic.com/obj/developer/card_7724300138918906675_ext/4c77574b2ba9.png'
const MASCOT_SIDE = 'https://lf-aihub.douyinpic.com/obj/developer/card_7724300138918906675_ext/27778df9959a.png'

type Mood = 'idle' | 'think' | 'happy' | 'cheer' | 'sad' | 'taunt'
type MoveLike = { type: 'h' | 'v'; row: number; col: number }

const MODES: { key: GameMode; label: string }[] = [
  { key: 'ai', label: '人机' },
  { key: 'local', label: '双人' },
  { key: 'challenge', label: '闯关' },
]
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard']
const DIFF_LABEL: Record<Difficulty, string> = {
  easy: '简单',
  medium: '中等',
  hard: '困难',
}
const DIFF_STARS: Record<Difficulty, string> = {
  easy: '★',
  medium: '★★',
  hard: '★★★',
}

/* 每关通关成就：通关即在结算浮层弹出一枚奖章 */
const LEVEL_ACHIEVEMENTS: { name: string; desc: string }[] = [
  { name: '初出茅庐', desc: '通过第 1 关' },
  { name: '站稳脚跟', desc: '通过第 2 关' },
  { name: '小试牛刀', desc: '通过第 3 关' },
  { name: '步步为营', desc: '通过第 4 关' },
  { name: '半程突围', desc: '通过第 5 关' },
  { name: '中盘高手', desc: '通过第 6 关' },
  { name: '势如破竹', desc: '通过第 7 关' },
  { name: '迎难而上', desc: '通过第 8 关' },
  { name: '水井棋大师', desc: '通关全部 9 关' },
]

/* 通关礼花：固定一份纸屑，避免每次渲染抖动 */
const CONFETTI: { left: number; w: number; h: number; color: string; delay: number; rot: number }[] = [
  { left: 4, w: 6, h: 10, color: '#F2C879', delay: 0, rot: 18 },
  { left: 12, w: 5, h: 8, color: '#46C8E8', delay: 140, rot: -24 },
  { left: 20, w: 7, h: 11, color: '#FF7A45', delay: 60, rot: 40 },
  { left: 29, w: 5, h: 9, color: '#FFE3A6', delay: 220, rot: -12 },
  { left: 37, w: 6, h: 8, color: '#F2C879', delay: 90, rot: 30 },
  { left: 45, w: 7, h: 10, color: '#9BE3F5', delay: 300, rot: -36 },
  { left: 53, w: 5, h: 9, color: '#FFB08A', delay: 30, rot: 22 },
  { left: 61, w: 6, h: 11, color: '#F2C879', delay: 180, rot: -18 },
  { left: 69, w: 5, h: 8, color: '#46C8E8', delay: 260, rot: 44 },
  { left: 77, w: 7, h: 10, color: '#FFE3A6', delay: 110, rot: -28 },
  { left: 85, w: 5, h: 9, color: '#FF7A45', delay: 70, rot: 16 },
  { left: 93, w: 6, h: 8, color: '#F2C879', delay: 210, rot: -40 },
]

function readViewport(): { w: number; h: number } {
  try {
    const taro: any = Taro
    const info: any = typeof taro.getWindowInfo === 'function' ? taro.getWindowInfo() : Taro.getSystemInfoSync()
    if (info && info.windowWidth) {
      return { w: Number(info.windowWidth) || 375, h: Number(info.windowHeight) || 812 }
    }
  } catch (err) {
    console.warn('[shuijingqi] read viewport failed', err)
  }
  return { w: 375, h: 812 }
}

function flipMove(move: MoveLike): MoveLike {
  return { type: move.type === 'h' ? 'v' : 'h', row: move.col, col: move.row }
}

function playerLabel(player: Player, mode: GameMode): string {
  if (mode === 'local') return `玩家${player}`
  return player === 1 ? '你' : '小井鱼'
}

function resultTitle(current: BoardState, mode: GameMode): string {
  if (current.scores[0] === current.scores[1]) return '平局'
  const winner: Player = current.scores[0] > current.scores[1] ? 1 : 2
  if (mode === 'local') return `玩家${winner}获胜`
  return winner === 1 ? '你获胜' : '小井鱼获胜'
}

function moveMessage(next: BoardState, gained: number, actor: Player, mode: GameMode): string {
  if (next.over) return '对局结束'
  if (gained > 0) return `${playerLabel(actor, mode)}围住 ${gained} 格，继续落子`
  if (mode === 'local') return `轮到${playerLabel(next.player, mode)}`
  return next.player === 1 ? '轮到你，点击圆点连线' : '小井鱼正在思考…'
}

export default function Index() {
  const [mode, setMode] = useState<GameMode>('ai')
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [levelIndex, setLevelIndex] = useState(0)
  const [unlocked, setUnlocked] = useState(1)
  const [showLevels, setShowLevels] = useState(false)
  const [board, setBoard] = useState<BoardState>(() => createBoard(AI_COLS, AI_ROWS, 1))
  const [history, setHistory] = useState<BoardState[]>([])
  const [aiThinking, setAiThinking] = useState(false)
  const [message, setMessage] = useState('你先手，点击圆点连成一线')
  const [lastCells, setLastCells] = useState<string[]>([])
  const [lastMove, setLastMove] = useState<MoveLike | null>(null)
  /* 小井鱼：台词气泡 + 情绪动作 */
  const [mascotLine, setMascotLine] = useState('来一局？本鱼陪你下！')
  const [mascotMood, setMascotMood] = useState<Mood>('idle')
  const [talkTick, setTalkTick] = useState(0)
  /* 视口尺寸 + 棋盘实测容器：格子按真实可用宽高现算，不写死高度 */
  const [vp, setVp] = useState(() => readViewport())
  const [stage, setStage] = useState({ w: 0, h: 0 })
  /* 闯关通关成就（结算浮层展示） */
  const [achv, setAchv] = useState<{ name: string; desc: string; isNew: boolean; bonus: string } | null>(null)
  const achvKeyRef = useRef('')

  const level = LEVELS[levelIndex]
  const boardCols = mode === 'challenge' ? level.cols : AI_COLS
  const boardRows = mode === 'challenge' ? level.rows : AI_ROWS
  const isAiOpponent = mode !== 'local'
  const activeDifficulty: Difficulty = mode === 'challenge' ? level.difficulty : difficulty

  const say = (line: string, mood: Mood = 'idle') => {
    setMascotLine(line)
    setMascotMood(mood)
    setTalkTick((n) => n + 1)
  }

  /* 读取本地闯关进度（失败不影响游戏） */
  useEffect(() => {
    try {
      const raw = Taro.getStorageSync(STORAGE_KEY)
      const num = Number(raw)
      if (Number.isFinite(num) && num >= 1) {
        setUnlocked(Math.max(1, Math.min(LEVELS.length, Math.floor(num))))
      }
    } catch (err) {
      console.warn('[shuijingqi] read progress failed', err)
    }
  }, [])

  /* 窗口尺寸变化（预览切视口 / 转屏）时重新算格子 */
  useEffect(() => {
    if (typeof window === 'undefined' || !window.addEventListener) return undefined
    const onResize = () => setVp(readViewport())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const inChallenge = mode === 'challenge' && !showLevels

  /* 实测棋盘容器（.sjq-board-stage）宽高：棋盘由剩余空间推导，不依赖写死的导航/区块高度 */
  useEffect(() => {
    if (showLevels) return undefined
    let cancelled = false
    const apply = (w: number, h: number) => {
      if (cancelled) return
      const nw = Math.round(w * 10) / 10
      const nh = Math.round(h * 10) / 10
      if (nw <= 0 || nh <= 0) return
      setStage((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }))
    }
    const measure = () => {
      if (cancelled) return
      try {
        if (typeof document !== 'undefined') {
          const el = document.querySelector('.sjq-board-stage') as HTMLElement | null
          if (el) {
            const rect = el.getBoundingClientRect()
            apply(rect.width, rect.height)
            return
          }
        }
        const query = Taro.createSelectorQuery()
        query.select('.sjq-board-stage').boundingClientRect((rect: any) => {
          if (rect) apply(Number(rect.width) || 0, Number(rect.height) || 0)
        })
        query.exec()
      } catch (err) {
        console.warn('[shuijingqi] measure board stage failed', err)
      }
    }
    measure()
    const timer = setTimeout(measure, 80)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [mode, showLevels, boardCols, boardRows, vp.w, vp.h])

  const startFresh = (nextBoard: BoardState, nextMessage: string) => {
    setBoard(nextBoard)
    setHistory([])
    setAiThinking(false)
    setLastCells([])
    setLastMove(null)
    setMessage(nextMessage)
    setAchv(null)
    achvKeyRef.current = ''
  }

  const openChallenge = () => {
    const lv = LEVELS[levelIndex]
    setMode('challenge')
    setShowLevels(true)
    setAiThinking(false)
    startFresh(createBoard(lv.cols, lv.rows, lv.aiFirst ? 2 : 1), '挑一关开打，赢下就解锁下一关')
    say('挑一关吧！本鱼可不会放水哦～', 'taunt')
  }

  const openLevels = () => {
    setAiThinking(false)
    setShowLevels(true)
  }

  const selectMode = (nextMode: GameMode) => {
    sfxSelect()
    if (nextMode === 'challenge') {
      openChallenge()
      return
    }
    setMode(nextMode)
    setShowLevels(false)
    startFresh(
      createBoard(AI_COLS, AI_ROWS, 1),
      nextMode === 'local' ? '玩家 1 先手，点击圆点连线' : '你先手，点击圆点连成一线',
    )
    say(
      nextMode === 'local' ? '你俩下，本鱼当裁判！' : '你先手，本鱼先让让你～',
      nextMode === 'local' ? 'idle' : 'taunt',
    )
  }

  const selectLevel = (index: number) => {
    if (index < 0 || index >= LEVELS.length) return
    const lv = LEVELS[index]
    sfxSelect()
    setMode('challenge')
    setLevelIndex(index)
    setShowLevels(false)
    startFresh(
      createBoard(lv.cols, lv.rows, lv.aiFirst ? 2 : 1),
      lv.aiFirst ? `${lv.name}关 · 小井鱼先手` : `${lv.name}关 · 你先手`,
    )
    say(
      lv.aiFirst ? `第 ${lv.id} 关本鱼先手，接招！` : `第 ${lv.id} 关你先，可别漏风哦～`,
      'taunt',
    )
  }

  const selectDifficulty = (next: Difficulty) => {
    if (mode === 'ai' && difficulty === next && !showLevels) return
    sfxSelect()
    setMode('ai')
    setShowLevels(false)
    setDifficulty(next)
    startFresh(createBoard(AI_COLS, AI_ROWS, 1), `难度 ${DIFF_LABEL[next]} · 你先手`)
    say(
      next === 'easy'
        ? '简单模式？本鱼先打个盹…'
        : next === 'medium'
          ? '中等难度，本鱼要认真了！'
          : '困难模式，本鱼掏出真本事！',
      'taunt',
    )
  }

  /* AI 回合：在关卡列表界面、对局结束或不是 AI 回合时不行动 */
  useEffect(() => {
    if (!isAiOpponent || showLevels || board.over || board.player !== 2) return
    let cancelled = false
    setAiThinking(true)
    const timer = setTimeout(() => {
      if (cancelled) return
      const move = getBestMove(board, boardCols, boardRows, 2, activeDifficulty)
      if (move) {
        const { next, gained, cells } = applyMove(board, move, 2, boardCols, boardRows)
        const snap = snapshotBoard(board)
        snap.selected = null
        snap.hint = null
        setHistory((prev) => [...prev, snap])
        setBoard(next)
        setLastMove({ type: move.type, row: move.row, col: move.col })
        setLastCells(cells.map(([r, c]) => `${r}-${c}`))
        setMessage(moveMessage(next, gained, 2, mode))
        if (!next.over) {
          if (gained > 0) {
            sfxCapture(gained)
            vibrate('medium')
            say(gained >= 2 ? `连收 ${gained} 格！本鱼太强了～` : '嘿嘿，这格本鱼收下啦～', 'happy')
          } else {
            sfxPlace()
            say(next.player === 1 ? '该你啦，好好想想～' : '哼，该本鱼了！', 'taunt')
          }
        }
      }
      setAiThinking(false)
    }, AI_DELAY)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [isAiOpponent, showLevels, board, boardCols, boardRows, activeDifficulty, mode])

  /* 闯关解锁：统一在对局结束后判定，玩家赢才解锁下一关 */
  useEffect(() => {
    if (mode !== 'challenge' || showLevels || !board.over) return
    if (board.scores[0] <= board.scores[1]) return
    const nextUnlocked = Math.max(unlocked, Math.min(LEVELS.length, levelIndex + 2))
    if (nextUnlocked !== unlocked) {
      setUnlocked(nextUnlocked)
      try {
        Taro.setStorageSync(STORAGE_KEY, nextUnlocked)
      } catch (err) {
        console.warn('[shuijingqi] save progress failed', err)
      }
    }
    const stamp = `${levelIndex}:${board.scores[0]}:${board.scores[1]}`
    if (achvKeyRef.current === stamp) return
    achvKeyRef.current = stamp
    const def = LEVEL_ACHIEVEMENTS[levelIndex] || LEVEL_ACHIEVEMENTS[LEVEL_ACHIEVEMENTS.length - 1]
    const levelNo = levelIndex + 1
    let isNew = true
    try {
      const raw: any = Taro.getStorageSync(ACHV_KEY)
      const list: number[] = Array.isArray(raw) ? raw.map((n: any) => Number(n)) : []
      isNew = list.indexOf(levelNo) < 0
      if (isNew) {
        list.push(levelNo)
        Taro.setStorageSync(ACHV_KEY, list)
      }
    } catch (err) {
      console.warn('[shuijingqi] save achievement failed', err)
    }
    const diff = board.scores[0] - board.scores[1]
    const bonus = board.scores[1] === 0 ? '零封对手' : diff >= 3 ? '大胜对手' : ''
    setAchv({ name: def.name, desc: def.desc, isNew, bonus })
  }, [mode, showLevels, board, levelIndex, unlocked])

  /* 对局结束：小井鱼跟着胜负换表情台词 + 胜负音 */
  useEffect(() => {
    if (showLevels || !board.over) return
    const [s1, s2] = board.scores
    if (s1 === s2) {
      say('平局！谁也不欠谁～', 'idle')
      return
    }
    if (mode === 'local') {
      say(s1 > s2 ? '玩家 1 获胜！漂亮！' : '玩家 2 获胜！厉害！', 'cheer')
      return
    }
    if (s1 > s2) {
      sfxWin()
      vibrate('heavy')
      say(mode === 'challenge' ? '呜…这一关算你赢，下一关见！' : '呜…本鱼认输，你赢啦！', 'sad')
    } else {
      sfxLose()
      vibrate('heavy')
      say('嘿嘿，本鱼赢咯，再来一局？', 'cheer')
    }
  }, [board.over, board.scores, mode, showLevels])

  /* 玩家发呆催促：轮到你却迟迟不落子，小井鱼就催 */
  useEffect(() => {
    if (showLevels || board.over || aiThinking) return
    if (isAiOpponent && board.player !== 1) return
    const timer = setTimeout(() => {
      say('你在屏幕前发啥呆呢，走啊！', 'taunt')
    }, IDLE_TAUNT_DELAY)
    return () => clearTimeout(timer)
  }, [board, showLevels, aiThinking, isAiOpponent, talkTick])

  const toast = (title: string) => {
    Taro.showToast({ title, icon: 'none', duration: 1200 })
  }

  const handleDot = (row: number, col: number) => {
    if (showLevels || board.over || aiThinking) return
    if (isAiOpponent && board.player !== 1) return

    if (!board.selected) {
      sfxSelect()
      vibrate('light')
      setBoard({ ...board, selected: [row, col], hint: null })
      setMessage('再点相邻圆点连线')
      say('再点旁边那点，连线！', 'idle')
      return
    }

    const [sr, sc] = board.selected
    if (sr === row && sc === col) {
      sfxSelect()
      setBoard({ ...board, selected: null, hint: null })
      setMessage(isAiOpponent ? '轮到你，点击圆点连线' : `轮到${playerLabel(board.player, mode)}`)
      return
    }

    const move = moveFromDots([sr, sc], [row, col])
    if (!move) {
      sfxSelect()
      setBoard({ ...board, selected: [row, col], hint: null })
      setMessage('已改选，再点相邻圆点')
      return
    }

    const occupied = move.type === 'h' ? board.h[move.row][move.col] : board.v[move.row][move.col]
    if (occupied !== 0) {
      sfxDeny()
      setBoard({ ...board, selected: [row, col], hint: null })
      setMessage('这里已经连过线，换一条')
      say('这条线已经画过啦，换一条～', 'taunt')
      return
    }

    const actor = board.player
    const snap = snapshotBoard(board)
    snap.selected = null
    snap.hint = null
    const { next, gained, cells } = applyMove(board, move, actor, boardCols, boardRows)
    setHistory([...history, snap])
    setBoard(next)
    setLastMove({ type: move.type, row: move.row, col: move.col })
    setLastCells(cells.map(([r, c]) => `${r}-${c}`))
    setMessage(moveMessage(next, gained, actor, mode))
    if (next.over) return
    if (gained > 0) {
      sfxCapture(gained)
      vibrate('medium')
      if (mode === 'local') say(`玩家${actor}围住 ${gained} 格，漂亮！`, 'cheer')
      else if (actor === 1) say(gained >= 2 ? `连围 ${gained} 格？！本鱼看呆了！` : '围住一格！漂亮！', 'sad')
      else say('这格本鱼收下啦～', 'happy')
    } else {
      sfxPlace()
      vibrate('light')
      if (mode === 'local') say(`轮到${playerLabel(next.player, mode)}，稳住！`, 'idle')
      else say('嗯…让本鱼想想怎么接！', 'think')
    }
  }

  const undo = () => {
    if (aiThinking || (isAiOpponent && board.player !== 1)) {
      sfxDeny()
      toast('还没轮到你')
      return
    }
    if (history.length === 0) {
      sfxDeny()
      toast('还没有可以悔的棋')
      return
    }
    if (!isAiOpponent) {
      const prev = restoreBoard(history[history.length - 1])
      prev.selected = null
      prev.hint = null
      setHistory(history.slice(0, -1))
      setBoard(prev)
      setLastCells([])
      setLastMove(null)
      setMessage(`已悔棋，轮到${playerLabel(prev.player, mode)}`)
      sfxUndo()
      say('悔棋？行吧，本鱼当没看见～', 'taunt')
      return
    }
    /* 人机 / 闯关：回退到最近一次「轮到你」之前的局面，避免固定退两步吃掉连走 */
    let idx = -1
    for (let i = history.length - 1; i >= 0; i -= 1) {
      if (history[i].player === 1) {
        idx = i
        break
      }
    }
    if (idx < 0) {
      sfxDeny()
      toast('没有可悔的步')
      return
    }
    const prev = restoreBoard(history[idx])
    prev.selected = null
    prev.hint = null
    setHistory(history.slice(0, idx))
    setBoard(prev)
    setLastCells([])
    setLastMove(null)
    setAiThinking(false)
    setMessage('已悔棋，回到你的回合')
    sfxUndo()
    say('悔棋？行吧，本鱼当没看见～', 'taunt')
  }

  const restart = () => {
    if (mode === 'challenge') selectLevel(levelIndex)
    else selectMode(mode)
    say('再来一局！这次别放水哦～', 'taunt')
  }

  const showHint = () => {
    if (board.over) {
      sfxDeny()
      toast('对局已结束')
      return
    }
    if (aiThinking || (isAiOpponent && board.player !== 1)) {
      sfxDeny()
      toast('还没轮到你')
      return
    }
    const move = getBestMove(board, boardCols, boardRows, board.player, 'hard')
    if (!move) return
    sfxSelect()
    setBoard({ ...board, selected: null, hint: move })
    setMessage('金线位置就是推荐落子')
    say('听本鱼的，走金线那儿！', 'think')
  }

  /* ---- 竖屏摆盘：列数 ≤ 行数（5×3 → 3 列 × 5 行，闯关按列≤行转置） ---- */
  const transposed = boardCols > boardRows
  const dCols = transposed ? boardRows : boardCols
  const dRows = transposed ? boardCols : boardRows
  const uiRows = dRows * 2 + 1
  const uiCols = dCols * 2 + 1

  const p1Name = mode === 'local' ? '玩家1' : '你'
  const p2Name = mode === 'local' ? '玩家2' : '小井鱼'
  const p1Active = !board.over && !showLevels && board.player === 1
  const p2Active = !board.over && !showLevels && board.player === 2
  const isOver = board.over && !showLevels
  const clearedCount = Math.max(0, unlocked - 1)
  const levelCleared = mode === 'challenge' && isOver && board.scores[0] > board.scores[1]
  const nextAvailable = levelCleared && levelIndex < LEVELS.length - 1
  /* 通关最后一关（第 9 关）后解锁「最终关卡」：人机模式 · 困难难度 */
  const finalUnlocked = levelCleared && levelIndex === LEVELS.length - 1
  const resultTitleText = isOver
    ? levelCleared
      ? '闯关成功'
      : resultTitle(board, mode)
    : ''
  /* 双人对战是本地轮流：不套用单人的「这局你赢了」与礼花 */
  const showWinFx = isOver && (mode === 'challenge' ? levelCleared : mode !== 'local' && board.scores[0] > board.scores[1])
  /* 悔棋可用性：不可用时置灰（仍可点，点后轻提示原因） */
  const canUndo =
    !aiThinking &&
    (isAiOpponent ? board.player === 1 && history.some((h) => h.player === 1) : history.length > 0)
  const statusDotClass = isOver
    ? 'sjq-status-dot sjq-status-dot-over'
    : board.player === 1
      ? 'sjq-status-dot sjq-status-dot-p1'
      : 'sjq-status-dot sjq-status-dot-p2'

  /* ---- 棋盘尺寸：从实测容器推导，格边长 = min(可用宽/列数, 可用高/行数)，格保持正方形 ---- */
  const scale = Math.min(vp.w / 375, 1)
  /* 上下各留的呼吸位（底部同时容纳状态胶囊），保证棋盘上下留白对称 */
  const minPad = 24 * scale
  const stageW = stage.w > 0 ? stage.w : Math.min(276 * scale, vp.w - 32 * scale)
  const stageH = stage.h > 0 ? stage.h : 420 * scale
  const availW = Math.min(276 * scale, stageW)
  const availH = Math.max(60, stageH - minPad * 2)
  const cellCap = mode === 'challenge' ? Infinity : 92 * scale
  const cell = Math.max(28, Math.min(availW / dCols, availH / dRows, cellCap))
  const boardBoxStyle = { width: `${cell * dCols}px`, height: `${cell * dRows}px` }
  /* 棋盘网格 2n+1 列；用负偏移让最外圈圆点正好落在棋盘框边线上，格距 = cell */
  const boardStyle = {
    width: `${cell * (dCols + 0.5)}px`,
    height: `${cell * (dRows + 0.5)}px`,
    left: `${-cell / 4}px`,
    top: `${-cell / 4}px`,
    gridTemplateColumns: `repeat(${uiCols}, 1fr)`,
    gridTemplateRows: `repeat(${uiRows}, 1fr)`,
  }

  /* ---- 显示 → 逻辑 坐标换算（转置时行列互换、横竖线互换） ---- */
  const dispH = (dr: number, dc: number) => (transposed ? board.v[dc][dr] : board.h[dr][dc])
  const dispV = (dr: number, dc: number) => (transposed ? board.h[dc][dr] : board.v[dr][dc])
  const dispSq = (dr: number, dc: number) => (transposed ? board.sq[dc][dr] : board.sq[dr][dc])
  const dispHint: MoveLike | null = board.hint ? (transposed ? flipMove(board.hint) : board.hint) : null
  const dispLast: MoveLike | null = lastMove ? (transposed ? flipMove(lastMove) : lastMove) : null
  const poppedKeys = lastCells.map((key) => {
    const [r, c] = key.split('-').map(Number)
    return transposed ? `${c}-${r}` : `${r}-${c}`
  })

  const renderCell = (row: number, col: number) => {
    const isDot = row % 2 === 0 && col % 2 === 0

    if (isDot) {
      const dotRow = row / 2
      const dotCol = col / 2
      const lr = transposed ? dotCol : dotRow
      const lc = transposed ? dotRow : dotCol
      const selected = board.selected !== null && board.selected[0] === lr && board.selected[1] === lc
      let target = false
      if (board.selected !== null && !selected) {
        const possible = moveFromDots(board.selected, [lr, lc])
        if (possible) {
          const occupied =
            possible.type === 'h'
              ? board.h[possible.row][possible.col]
              : board.v[possible.row][possible.col]
          target = occupied === 0
        }
      }
      const dotClass = selected ? 'sjq-dot is-selected' : target ? 'sjq-dot is-target' : 'sjq-dot'
      return (
        <View key={`dot-${row}-${col}`} className="sjq-hit" onClick={() => handleDot(lr, lc)}>
          <View className="sjq-hot" />
          <View className={dotClass} />
        </View>
      )
    }

    if (row % 2 === 0 && col % 2 === 1) {
      const lineRow = row / 2
      const lineCol = (col - 1) / 2
      const owner = dispH(lineRow, lineCol)
      const hinted =
        dispHint !== null && dispHint.type === 'h' && dispHint.row === lineRow && dispHint.col === lineCol
      const fresh =
        dispLast !== null &&
        dispLast.type === 'h' &&
        dispLast.row === lineRow &&
        dispLast.col === lineCol &&
        owner !== 0
      const ownerClass = owner === 1 ? ' is-p1' : owner === 2 ? ' is-p2' : ''
      return (
        <View key={`h-${row}-${col}`} className="sjq-cell">
          <View
            className={`sjq-line sjq-hline${ownerClass}${hinted ? ' is-hint' : ''}${fresh ? ' is-fresh' : ''}`}
          />
        </View>
      )
    }

    if (row % 2 === 1 && col % 2 === 0) {
      const lineRow = (row - 1) / 2
      const lineCol = col / 2
      const owner = dispV(lineRow, lineCol)
      const hinted =
        dispHint !== null && dispHint.type === 'v' && dispHint.row === lineRow && dispHint.col === lineCol
      const fresh =
        dispLast !== null &&
        dispLast.type === 'v' &&
        dispLast.row === lineRow &&
        dispLast.col === lineCol &&
        owner !== 0
      const ownerClass = owner === 1 ? ' is-p1' : owner === 2 ? ' is-p2' : ''
      return (
        <View key={`v-${row}-${col}`} className="sjq-cell">
          <View
            className={`sjq-line sjq-vline${ownerClass}${hinted ? ' is-hint' : ''}${fresh ? ' is-fresh' : ''}`}
          />
        </View>
      )
    }

    const squareRow = (row - 1) / 2
    const squareCol = (col - 1) / 2
    const owner = dispSq(squareRow, squareCol)
    const pop = poppedKeys.indexOf(`${squareRow}-${squareCol}`) >= 0
    const ownerClass = owner === 1 ? ' is-p1' : owner === 2 ? ' is-p2' : ''
    return (
      <View key={`sq-${row}-${col}`} className="sjq-cell">
        <View className={`sjq-square${ownerClass}${pop ? ' is-pop' : ''}`}>
          {owner !== 0 ? <View className="sjq-seal" /> : null}
          {pop && owner !== 0 ? (
            <Text key={`g-${squareRow}-${squareCol}-${history.length}`} className="sjq-gain">
              +1
            </Text>
          ) : null}
        </View>
      </View>
    )
  }

  const mascotSrc = mascotMood === 'think' ? MASCOT_SIDE : MASCOT_FRONT

  return (
    <View className="sjq-page">
      {/* 顶部让位：CustomNavSpace 按宿主实测（状态栏 + 胶囊行）占位，再垫 12px 安全间距，避免顶栏按钮被胶囊挡住 */}
      <CustomNavSpace />
      <View className="sjq-nav-gap" />
      <View className="sjq-shell">
        {/* 顶栏 36px：闯关对局显示返回条，其余显示品牌 + 模式切换 */}
        {inChallenge ? (
          <View className="sjq-top">
            <View className="sjq-crumb-btn" onClick={openLevels}>
              <View className="sjq-crumb-arrow">
                <ChevronRight size={14} color="#F2C879" strokeWidth={2.4} />
              </View>
              <Text className="sjq-crumb-text">返回</Text>
            </View>
            <Text className="sjq-crumb-title">{`第 ${level.id} 关 · ${level.name}`}</Text>
            <View className="sjq-crumb-btn" onClick={openLevels}>
              <Text className="sjq-crumb-text">选关</Text>
              <ChevronRight size={14} color="#F2C879" strokeWidth={2.4} />
            </View>
          </View>
        ) : (
          <View className="sjq-top">
            <View className="sjq-top-brand">
              <Text className="sjq-top-title">水井棋</Text>
              <View className="sjq-top-badge">
                <Text className="sjq-top-badge-text">围线棋</Text>
              </View>
            </View>
            <View className="sjq-modes">
              {MODES.map((item) => (
                <View
                  key={item.key}
                  className={mode === item.key ? 'sjq-mode is-active' : 'sjq-mode'}
                  onClick={() => selectMode(item.key)}
                >
                  <Text className={mode === item.key ? 'sjq-mode-text is-active' : 'sjq-mode-text'}>
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {showLevels ? (
          <View className="sjq-levels">
            <View className="sjq-levels-head">
              <Text className="sjq-levels-title">闯关挑战</Text>
              <Text className="sjq-levels-sub">{`已解锁 ${unlocked} / ${LEVELS.length} · 赢下一关即可解锁下一关`}</Text>
            </View>
            <View className="sjq-level-grid">
              {LEVELS.map((lv, i) => {
                const locked = i >= unlocked
                const done = i < clearedCount
                const current = i === levelIndex
                const cls = locked
                  ? 'sjq-level is-locked'
                  : done
                    ? 'sjq-level is-done'
                    : current
                      ? 'sjq-level is-current'
                      : 'sjq-level'
                return (
                  <View
                    key={lv.id}
                    className={cls}
                    onClick={() => {
                      if (!locked) selectLevel(i)
                    }}
                  >
                    <View className="sjq-level-top">
                      <Text className="sjq-level-no">{String(lv.id).padStart(2, '0')}</Text>
                      {locked ? (
                        <Lock size={14} color="rgba(255,246,230,0.42)" strokeWidth={2.2} />
                      ) : done ? (
                        <Check size={16} color="#F2C879" strokeWidth={2.8} />
                      ) : (
                        <Text className="sjq-level-diff">{DIFF_STARS[lv.difficulty]}</Text>
                      )}
                    </View>
                    <Text className="sjq-level-name">{lv.name}</Text>
                    <Text className="sjq-level-meta">{`${lv.cols}×${lv.rows} · ${DIFF_LABEL[lv.difficulty]}`}</Text>
                  </View>
                )
              })}
            </View>
            <View className="sjq-back" onClick={() => setShowLevels(false)}>
              <Text className="sjq-back-text">返回棋盘</Text>
            </View>
          </View>
        ) : (
          <View className="sjq-game">
            {mode === 'ai' ? (
              <View className="sjq-diffs">
                {DIFFICULTIES.map((item) => (
                  <View
                    key={item}
                    className={difficulty === item ? 'sjq-diff is-active' : 'sjq-diff'}
                    onClick={() => selectDifficulty(item)}
                  >
                    <Text className={difficulty === item ? 'sjq-diff-text is-active' : 'sjq-diff-text'}>
                      {DIFF_LABEL[item]}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {mode === 'challenge' ? (
              <View className="sjq-progress">
                {LEVELS.map((lv, i) => (
                  <View
                    key={lv.id}
                    className={
                      i < clearedCount
                        ? 'sjq-progress-seg is-done'
                        : i === clearedCount
                          ? 'sjq-progress-seg is-next'
                          : 'sjq-progress-seg'
                    }
                  />
                ))}
              </View>
            ) : null}

            {/* 比分条：永远在棋盘外（人机/双人 40px，闯关 32px） */}
            <View className={mode === 'challenge' ? 'sjq-scorebar is-compact' : 'sjq-scorebar'}>
              <View className={p1Active ? 'sjq-pbox sjq-pbox-p1 is-active' : 'sjq-pbox sjq-pbox-p1'}>
                <View className="sjq-token sjq-token-p1" />
                <Text className="sjq-pbox-name">{p1Name}</Text>
                <Text key={`s1-${board.scores[0]}`} className="sjq-pbox-score">
                  {String(board.scores[0])}
                </Text>
              </View>
              {mode === 'challenge' ? (
                <Text className="sjq-scorebar-meta">{`${level.cols}×${level.rows} · ${DIFF_LABEL[level.difficulty]}`}</Text>
              ) : (
                <Text className="sjq-vs">VS</Text>
              )}
              <View className={p2Active ? 'sjq-pbox sjq-pbox-p2 is-active' : 'sjq-pbox sjq-pbox-p2'}>
                <Text key={`s2-${board.scores[1]}`} className="sjq-pbox-score">
                  {String(board.scores[1])}
                </Text>
                <Text className="sjq-pbox-name">{p2Name}</Text>
                <View className="sjq-token sjq-token-p2" />
              </View>
            </View>

            <View className={isOver ? 'sjq-board-wrap is-over' : 'sjq-board-wrap'}>
              <View className="sjq-board-stage">
                <View className="sjq-board-box" style={boardBoxStyle}>
                  <View className="sjq-board" style={boardStyle}>
                    {Array.from({ length: uiRows }).map((_, row) =>
                      Array.from({ length: uiCols }).map((_, col) => renderCell(row, col)),
                    )}
                  </View>
                </View>
              </View>
              {isOver ? (
                <View className={showWinFx ? 'sjq-result is-win' : 'sjq-result'}>
                  {showWinFx ? (
                    <View className="sjq-confetti">
                      {CONFETTI.map((c, i) => (
                        <View
                          key={`cf-${i}`}
                          className="sjq-confetti-bit"
                          style={{
                            left: `${c.left}%`,
                            width: `${c.w}px`,
                            height: `${c.h}px`,
                            backgroundColor: c.color,
                            animationDelay: `${c.delay}ms`,
                            transform: `rotate(${c.rot}deg)`,
                          }}
                        />
                      ))}
                    </View>
                  ) : null}
                  <Text className="sjq-result-kicker">
                    {showWinFx && mode === 'challenge'
                      ? `第 ${LEVELS[levelIndex].id} 关 · ${LEVELS[levelIndex].name} 通过`
                      : showWinFx
                        ? '这局你赢了'
                        : mode === 'local'
                          ? '双人对战'
                          : '对局结束'}
                  </Text>
                  <Text className="sjq-result-title">{resultTitleText}</Text>
                  {showWinFx && achv && mode === 'challenge' ? (
                    <View className="sjq-achv">
                      <View className="sjq-achv-medal">
                        <Trophy size={20} color="#10201F" strokeWidth={2.4} />
                      </View>
                      <View className="sjq-achv-info">
                        <Text className="sjq-achv-kicker">{achv.isNew ? '成就解锁' : '成就已达成'}</Text>
                        <Text className="sjq-achv-name">{achv.name}</Text>
                      </View>
                      {achv.bonus ? <Text className="sjq-achv-bonus">{achv.bonus}</Text> : null}
                    </View>
                  ) : null}
                  <Text className="sjq-result-score">{`${p1Name} ${board.scores[0]} : ${board.scores[1]} ${p2Name}`}</Text>
                  {finalUnlocked ? (
                    <Text className="sjq-result-final">最终关卡已开放 · 人机模式「困难」难度</Text>
                  ) : null}
                  {nextAvailable ? (
                    <View className="sjq-result-primary" onClick={() => selectLevel(levelIndex + 1)}>
                      <Text className="sjq-result-primary-text">进入下一关</Text>
                      <ChevronRight size={16} color="#10201F" strokeWidth={2.6} />
                    </View>
                  ) : finalUnlocked ? (
                    <View className="sjq-result-primary" onClick={() => selectDifficulty('hard')}>
                      <Text className="sjq-result-primary-text">前往最终关卡</Text>
                      <ChevronRight size={16} color="#10201F" strokeWidth={2.6} />
                    </View>
                  ) : null}
                  <View
                    className={nextAvailable || finalUnlocked ? 'sjq-result-ghost' : 'sjq-result-primary'}
                    onClick={restart}
                  >
                    <Text className={nextAvailable || finalUnlocked ? 'sjq-result-ghost-text' : 'sjq-result-primary-text'}>
                      {mode === 'challenge' ? '再战本关' : '再来一局'}
                    </Text>
                  </View>
                </View>
              ) : null}
              {isOver ? null : (
                <View className="sjq-status">
                  <View className={statusDotClass} />
                  <Text className="sjq-status-text">{message}</Text>
                </View>
              )}
            </View>

            <View className="sjq-talk">
              <View className={`sjq-mascot sjq-mascot-${mascotMood}`}>
                <Image className="sjq-mascot-img" src={mascotSrc} mode="aspectFit" />
              </View>
              <View className="sjq-bubble">
                <View className="sjq-bubble-tail" />
                <Text key={`bubble-${talkTick}`} className="sjq-bubble-text">
                  {mascotLine}
                </Text>
              </View>
            </View>

            <View className="sjq-actions">
              <View className="sjq-action" onClick={showHint}>
                <Lightbulb size={16} color="#FFE3A6" strokeWidth={2.2} />
                <Text className="sjq-action-text">提示</Text>
              </View>
              <View className={canUndo ? 'sjq-action' : 'sjq-action is-disabled'} onClick={undo}>
                <Undo2 size={16} color="#FFE3A6" strokeWidth={2.2} />
                <Text className="sjq-action-text">悔棋</Text>
              </View>
              <View className="sjq-action sjq-action-primary" onClick={restart}>
                <RotateCcw size={16} color="#10201F" strokeWidth={2.4} />
                <Text className="sjq-action-text sjq-action-text-primary">重开</Text>
              </View>
            </View>

            <Text className="sjq-tip">围住一格得 1 分并可连走一步，占满棋盘分高者胜</Text>
          </View>
        )}
      </View>
    </View>
  )
}