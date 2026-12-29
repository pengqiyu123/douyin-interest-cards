/**
 * 经典华容道 · 落地页（WebView + Taro + Tailwind）
 * 双模式操作：点选落点 / 唯一直滑单击；手指拖动仅在本页（src/）启用。
 * 状态机与卡面共用 src/game/engine.ts 纯函数；存档键 klotski_save_v1。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text, Image } from '@tarojs/components'
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button'
import { CustomNavSpace } from '@/components/custom-nav-space'
import {
  PIECE_DEFS,
  createInitialPieces,
  reachableSquares,
  tapPiece,
  tapLanding,
  attemptMove,
  isWin,
  computeStars,
  getHintForPieces,
  resolveDragTarget,
  type PieceId,
  type PiecePos,
  type CellPos,
  type TapResult,
} from '@/game/engine'
import { LEVELS } from '@/game/levels'
import {
  loadSave,
  saveSave,
  resetProgressKeepVibrate,
  type SaveData,
} from '@/game/storage'
import { vibrateShort } from '@/game/vibrate'
import { FISH_FRONT_URL, FISH_THINK_URL } from '@/game/assets'
import { loadHints } from '@/game/hints-service'
import { computeAchievements, ACHIEVEMENT_DEFS } from '@/game/achievements'
import { useActualTti } from '@/game/use-actual-tti'
import { getPointerPoint } from '@/lib/pointer'

/** 同时写 id 与 data-testid（沙箱 id: 选择器只匹配 data-testid）；extra 用于 data-* 等属性，统一展开规避多余属性检查。 */
function dt(t: string, extra: Record<string, string> = {}) {
  return { id: t, 'data-testid': t, ...extra }
}

interface HistorySnapshot {
  pieces: PiecePos[]
  moves: number
  undosUsed: number
}

interface TouchStartInfo {
  id: PieceId
  startX: number
  startY: number
  moved: boolean
}

const DEFAULT_NOTICE = '目标：让曹操从底部华容道口脱困'

const CONFETTI_COLORS = ['#F2C879', '#CC4532', '#F6EBD6', '#35E0C8', '#E3C084']
const CONFETTI = Array.from({ length: 12 }, (_, i) => ({
  left: 6 + ((i * 37) % 88),
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  duration: 1.5 + ((i * 13) % 7) / 10,
  delay: ((i * 17) % 6) / 10,
}))

function isValidLevelParam(raw: unknown): raw is string {
  return typeof raw === 'string' && /^(?:[1-9]|1[0-2])$/.test(raw)
}

function readRouterParams(): Record<string, unknown> | undefined {
  try {
    return Taro.getCurrentInstance().router?.params as Record<string, unknown> | undefined
  } catch {
    return undefined
  }
}

function resolveInitialLevel(
  options: Record<string, unknown> | undefined,
  save: SaveData,
): number {
  const raw = options?.level
  if (isValidLevelParam(raw)) {
    const n = Number(raw)
    if (n === 12 || n <= save.unlocked) return n
  }
  return save.unlocked
}

function computeCell(): number {
  try {
    const info = Taro.getSystemInfoSync()
    const winW = info.windowWidth || 375
    const winH = info.windowHeight || 667
    return Math.max(
      52,
      Math.min(84, Math.floor(Math.min((winW - 56) / 4, (winH - 250) / 5))),
    )
  } catch {
    return 60
  }
}

export default function Index() {
  const [save, setSave] = useState<SaveData>(() => loadSave())
  const saveRef = useRef<SaveData>(save)
  saveRef.current = save

  const [levelNo, setLevelNo] = useState<number>(() =>
    resolveInitialLevel(readRouterParams(), save),
  )
  const level = LEVELS[levelNo - 1]

  const [pieces, setPieces] = useState<PiecePos[]>(() =>
    createInitialPieces(LEVELS[levelNo - 1]),
  )
  const [moves, setMoves] = useState(0)
  const [selected, setSelected] = useState<PieceId | null>(null)
  const [history, setHistory] = useState<HistorySnapshot[]>([])
  const [undosUsed, setUndosUsed] = useState(0)
  const [won, setWon] = useState(false)
  const [showWin, setShowWin] = useState(false)
  const [starsEarned, setStarsEarned] = useState(0)
  const [newAchievements, setNewAchievements] = useState<string[]>([])

  const [hintTarget, setHintTarget] = useState<CellPos | null>(null)
  const [hintDist, setHintDist] = useState<number | null>(null)
  const [notice, setNotice] = useState(DEFAULT_NOTICE)

  const [showLevels, setShowLevels] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [levelNotice, setLevelNotice] = useState('')

  const [drag, setDrag] = useState<{ id: PieceId; dx: number; dy: number } | null>(null)
  const [fishFailed, setFishFailed] = useState(false)
  const [cell] = useState<number>(() => computeCell())

  const touchRef = useRef<TouchStartInfo | null>(null)
  const suppressClickRef = useRef(false)
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hintLockRef = useRef(false)

  const gameRef = useRef({ pieces, moves, undosUsed, won })
  gameRef.current = { pieces, moves, undosUsed, won }

  const font = useMemo(
    () => ({
      cao: Math.round(cell * 0.34),
      guan: Math.round(cell * 0.25),
      v: Math.round(cell * 0.27),
      s: Math.round(cell * 0.34),
      seal: Math.max(8, Math.round(cell * 0.13)),
    }),
    [cell],
  )

  useActualTti(pieces.length === 10, 'page', 'game_ready')

  /* 提示表空闲预热（失败只告警，不弹错）。 */
  useEffect(() => {
    const timer = setTimeout(() => {
      loadHints().catch((err) => {
        console.warn('[klotski] preheat hints failed', err)
      })
    }, 2000)
    return () => clearTimeout(timer)
  }, [])

  /* 卸载清理点击抑制定时器。 */
  useEffect(() => {
    return () => {
      if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current)
    }
  }, [])

  const loadLevel = (n: number) => {
    const lv = LEVELS[n - 1]
    if (!lv) return
    setLevelNo(n)
    setPieces(createInitialPieces(lv))
    setMoves(0)
    setSelected(null)
    setHistory([])
    setUndosUsed(0)
    setWon(false)
    setShowWin(false)
    setStarsEarned(0)
    setNewAchievements([])
    setHintTarget(null)
    setHintDist(null)
    setDrag(null)
    setNotice(DEFAULT_NOTICE)
    setLevelNotice('')
  }
  const loadLevelRef = useRef(loadLevel)
  loadLevelRef.current = loadLevel

  useLoad((options) => {
    const opts = (options ?? {}) as Record<string, unknown>
    const n = resolveInitialLevel(opts, saveRef.current)
    loadLevelRef.current(n)
  })

  /* ---------------- 结算与存档（同一事件栈内同步完成） ---------------- */

  const settleWin = (finalPieces: PiecePos[], finalMoves: number, usedUndos: number) => {
    const n = levelNo
    const stars = computeStars(level, finalMoves)
    setWon(true)
    setStarsEarned(stars)
    setShowWin(true)

    const prev = saveRef.current
    const prevBest = prev.bestSteps[String(n)]
    const nextSave: SaveData = {
      ...prev,
      starsByLevel: {
        ...prev.starsByLevel,
        [String(n)]: Math.max(prev.starsByLevel[String(n)] ?? 0, stars),
      },
      bestSteps: {
        ...prev.bestSteps,
        [String(n)]: Math.min(prevBest ?? Number.POSITIVE_INFINITY, finalMoves),
      },
      totalWins: prev.totalWins + 1,
      unlocked: n <= 11 ? Math.max(prev.unlocked, Math.min(11, n + 1)) : prev.unlocked,
    }
    nextSave.achievements = computeAchievements(prev.achievements, {
      totalWins: nextSave.totalWins,
      level: n,
      stars,
      undosUsed: usedUndos,
      starsByLevel: nextSave.starsByLevel,
    })
    setSave(nextSave)
    saveRef.current = nextSave
    saveSave(nextSave)

    const fresh = nextSave.achievements.filter((id) => !prev.achievements.includes(id))
    setNewAchievements(fresh)
    setNotice('曹操脱困！')
    if (nextSave.vibrateOn) vibrateShort(true)
  }

  /** 所有合法落子（点击 / 拖动）统一入口：快照、计步、震动、结算。 */
  const applyMoveResult = (
    res: TapResult,
    before: { pieces: PiecePos[]; moves: number; undosUsed: number },
  ) => {
    if (!res.moved || !res.pieceId) return
    setHistory((h) => [
      ...h,
      { pieces: before.pieces, moves: before.moves, undosUsed: before.undosUsed },
    ])
    setPieces(res.pieces)
    setMoves(res.moves)
    setSelected(null)
    setHintTarget(null)
    setHintDist(null)
    if (saveRef.current.vibrateOn) vibrateShort()
    if (isWin(res.pieces)) {
      settleWin(res.pieces, res.moves, before.undosUsed)
    }
  }

  /* ---------------- 点选状态机 ---------------- */

  const handlePieceClick = (id: PieceId) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    if (won) {
      setNotice('本关已脱困，可点下方按钮重开或选关')
      return
    }
    const res = tapPiece({ pieces, selected, moves }, id)
    if (res.moved) {
      applyMoveResult(res, { pieces, moves, undosUsed })
      return
    }
    setSelected(res.selected)
    setHintTarget(null)
    setHintDist(null)
    if (res.selected) setNotice('再点金色圆点滑牌，或点其他木牌切换')
  }

  const handleLandingClick = (r: number, c: number) => {
    if (won) return
    const res = tapLanding({ pieces, selected, moves }, r, c)
    if (res.moved) {
      applyMoveResult(res, { pieces, moves, undosUsed })
    }
  }

  /* ---------------- 触摸拖动（仅落地页） ---------------- */

  const handleTouchStart = (e: unknown, id: PieceId) => {
    const p = getPointerPoint(e as Parameters<typeof getPointerPoint>[0])
    if (!p) return
    touchRef.current = { id, startX: p.clientX, startY: p.clientY, moved: false }
  }

  const handleTouchMove = (e: unknown) => {
    const info = touchRef.current
    if (!info) return
    const p = getPointerPoint(e as Parameters<typeof getPointerPoint>[0])
    if (!p) return
    const dx = p.clientX - info.startX
    const dy = p.clientY - info.startY
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) info.moved = true
    if (info.moved) setDrag({ id: info.id, dx, dy })
  }

  const handleTouchEnd = (e: unknown) => {
    const info = touchRef.current
    touchRef.current = null
    if (!info || !info.moved) {
      setDrag(null)
      return
    }
    const p = getPointerPoint(e as Parameters<typeof getPointerPoint>[0])
    const dx = p ? p.clientX - info.startX : drag?.dx ?? 0
    const dy = p ? p.clientY - info.startY : drag?.dy ?? 0
    setDrag(null)

    suppressClickRef.current = true
    if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current)
    suppressTimerRef.current = setTimeout(() => {
      suppressClickRef.current = false
    }, 350)

    const current = gameRef.current
    const target = resolveDragTarget(current.pieces, info.id, dx, dy, cell)
    if (!target) return
    const next = attemptMove(current.pieces, info.id, target.r, target.c)
    if (!next) return
    const res: TapResult = {
      pieces: next,
      selected: null,
      moves: current.moves + 1,
      moved: true,
      landed: true,
      movedTo: target,
      pieceId: info.id,
    }
    applyMoveResult(res, {
      pieces: current.pieces,
      moves: current.moves,
      undosUsed: current.undosUsed,
    })
  }

  const handleTouchCancel = () => {
    touchRef.current = null
    setDrag(null)
    suppressClickRef.current = false
  }

  /* ---------------- 按钮动作 ---------------- */

  const handleHint = async () => {
    if (won) {
      setNotice('本关已脱困')
      return
    }
    if (hintLockRef.current) return
    hintLockRef.current = true
    setNotice('提示计算中…')
    try {
      const map = await loadHints()
      const current = gameRef.current.pieces
      const hint = getHintForPieces(map, current)
      if (!hint) {
        setNotice('当前局面暂无提示，可重开本关')
        return
      }
      setSelected(hint.pieceId)
      setHintTarget({ r: hint.tr, c: hint.tc })
      setHintDist(hint.dist)
      setNotice(`提示：移动此棋，走完剩 ${hint.dist} 步`)
    } catch (err) {
      console.warn('[klotski] hint load failed', err)
      setNotice('提示加载失败，请重试')
    } finally {
      hintLockRef.current = false
    }
  }

  const handleUndo = () => {
    if (history.length === 0) {
      setNotice('当前没有可悔棋的步数')
      return
    }
    const snapshot = history[history.length - 1]
    setHistory(history.slice(0, -1))
    setPieces(snapshot.pieces)
    setMoves(snapshot.moves)
    setUndosUsed((u) => u + 1)
    setSelected(null)
    setHintTarget(null)
    setHintDist(null)
    setWon(false)
    setShowWin(false)
    setNotice('已悔棋一步')
    if (saveRef.current.vibrateOn) vibrateShort()
  }

  const handleRestart = () => {
    loadLevel(levelNo)
  }

  const handleToggleVibrate = () => {
    const next: SaveData = { ...saveRef.current, vibrateOn: !saveRef.current.vibrateOn }
    setSave(next)
    saveRef.current = next
    saveSave(next)
    if (next.vibrateOn) vibrateShort(true)
  }

  const openLevels = () => {
    setLevelNotice('')
    setShowLevels(true)
  }

  const isLevelOpen = (n: number) => n === 12 || n <= save.unlocked

  const handlePickLevel = (n: number) => {
    if (!isLevelOpen(n)) {
      setLevelNotice(`先通过第 ${n - 1} 关再挑战本关`)
      return
    }
    setShowLevels(false)
    setLevelNotice('')
    loadLevel(n)
  }

  const handleConfirmReset = () => {
    const next = resetProgressKeepVibrate(saveRef.current)
    setSave(next)
    saveRef.current = next
    saveSave(next)
    setShowReset(false)
    setShowLevels(false)
    loadLevel(1)
  }

  /* ---------------- 渲染辅助 ---------------- */

  const landingCells: CellPos[] = hintTarget
    ? [hintTarget]
    : selected
      ? reachableSquares(pieces, selected)
      : []

  const renderPiece = (p: PiecePos) => {
    const def = PIECE_DEFS[p.id]
    const isSelected = selected === p.id
    const isDragging = drag?.id === p.id
    const dragDx = isDragging ? drag?.dx ?? 0 : 0
    const dragDy = isDragging ? drag?.dy ?? 0 : 0

    let tileKind = 'pc-tile-s'
    if (p.id === 'cao') tileKind = 'pc-tile-cao'
    else if (p.id === 'guan') tileKind = 'pc-tile-guan'
    else if (p.id.startsWith('v')) tileKind = 'pc-tile-v'

    const tileClass = [
      'pc-tile',
      tileKind,
      isSelected ? 'pc-tile-selected' : '',
      won && p.id === 'cao' ? 'pc-tile-cao-win' : '',
      isDragging ? 'pc-tile-dragging' : '',
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <View
        key={p.id}
        {...dt(`pc-piece-${p.id}`)}
        className="pc-piece"
        style={{
          left: `${p.c * 25}%`,
          top: `${p.r * 20}%`,
          width: `${def.w * 25}%`,
          height: `${def.h * 20}%`,
        }}
        onClick={() => handlePieceClick(p.id)}
        onTouchStart={(e) => handleTouchStart(e, p.id)}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
      >
        <View
          className={tileClass}
          style={
            isDragging
              ? { transform: `translate3d(${dragDx}px, ${dragDy}px, 0)` }
              : undefined
          }
        >
          {p.id === 'cao' ? (
            <>
              <Text className="pc-tile-text pc-tile-text-cao" style={{ fontSize: font.cao }}>
                曹操
              </Text>
              <View
                className="pc-seal"
                style={{
                  width: Math.round(font.seal * 1.55),
                  height: Math.round(font.seal * 1.55),
                  fontSize: font.seal,
                }}
              >
                <Text>魏</Text>
              </View>
            </>
          ) : null}
          {p.id === 'guan' ? (
            <Text className="pc-tile-text pc-tile-text-guan" style={{ fontSize: font.guan }}>
              关羽
            </Text>
          ) : null}
          {p.id.startsWith('v') ? (
            <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: '100%' }}>
              {def.name.split('').map((ch) => (
                <Text
                  key={ch}
                  className="pc-tile-text pc-tile-text-v"
                  style={{ fontSize: font.v, lineHeight: 1.12, width: '100%', textAlign: 'center', letterSpacing: 0 }}
                >
                  {ch}
                </Text>
              ))}
            </View>
          ) : null}
          {p.id.startsWith('s') ? (
            <Text className="pc-tile-text pc-tile-text-s" style={{ fontSize: font.s }}>
              兵
            </Text>
          ) : null}
        </View>
      </View>
    )
  }

  const starsText = starsEarned === 3 ? '★★★' : starsEarned === 2 ? '★★☆' : '★☆☆'

  return (
    <View className="pc-page">
      <CustomNavSpace />

      {/* 顶栏工具排 */}
      <View className="pc-topbar">
        <Text className="pc-topbar-title">{`经典华容道 · ${level.name}`}</Text>
        <View className="pc-tools">
          <Button {...dt('pc-btn-levels')} className="pc-pill" onClick={openLevels}>
            选关
          </Button>
          <Button
            {...dt('pc-btn-vibrate')}
            className="pc-pill pc-pill-vibrate"
            onClick={handleToggleVibrate}
          >
            {`震动：${save.vibrateOn ? '开' : '关'}`}
          </Button>
        </View>
      </View>

      {/* 关卡标题行 */}
      <View className="pc-title-row">
        <View className="pc-title-main">
          <Text {...dt('pc-hud-level')} className="pc-hud-level">
            {`第 ${levelNo} 关`}
          </Text>
          <Text className="pc-level-name">{`${level.id} · ${level.name}`}</Text>
        </View>
        <View className="pc-title-chip">
          <Text>{`最少 ${level.minSteps} 步`}</Text>
        </View>
      </View>

      {/* HUD 行 */}
      <View className="pc-hud-row">
        <View className="pc-hud-chip">
          <Text {...dt('pc-hud-moves')} className="pc-num pc-hud-moves">
            {`步数 ${moves}`}
          </Text>
        </View>
        <Text className="pc-hud-soft">{`最少 ${level.minSteps} 步`}</Text>
        <Text className="pc-hud-soft">{`最佳 ${save.bestSteps[String(levelNo)] ?? '—'}`}</Text>
      </View>

      {/* 棋盘 */}
      <View className="pc-board-stage">
        <View className="pc-board-frame" style={{ width: `${cell * 4}px` }}>
          <View
            {...dt('pc-board')}
            className="pc-board-inner"
            style={{ width: `${cell * 4}px`, height: `${cell * 5}px` }}
          >
            {Array.from({ length: 20 }).map((_, i) => {
              const r = Math.floor(i / 4)
              const c = i % 4
              return (
                <View
                  key={`cell-${i}`}
                  className="pc-cell"
                  style={{
                    left: `${c * 25}%`,
                    top: `${r * 20}%`,
                    width: '25%',
                    height: '20%',
                  }}
                />
              )
            })}

            {won ? (
              <View className="pc-confetti-layer">
                {CONFETTI.map((c, i) => (
                  <View
                    key={`confetti-${i}`}
                    className="pc-confetti-piece"
                    style={{
                      left: `${c.left}%`,
                      background: c.color,
                      animationDuration: `${c.duration}s`,
                      animationDelay: `${c.delay}s`,
                    }}
                  />
                ))}
              </View>
            ) : null}

            {pieces.map(renderPiece)}

            {landingCells.map((q) => (
              <View
                key={`land-${q.r}-${q.c}`}
                {...dt(`pc-land-${q.r}-${q.c}`)}
                className={`pc-land${hintTarget ? ' pc-land-hint' : ''}`}
                style={{
                  left: `${q.c * 25}%`,
                  top: `${q.r * 20}%`,
                  width: '25%',
                  height: '20%',
                }}
                onClick={() => handleLandingClick(q.r, q.c)}
              >
                <View
                  className="pc-land-dot"
                  style={{ width: Math.round(cell * 0.34), height: Math.round(cell * 0.34) }}
                />
              </View>
            ))}
          </View>

          <View className="pc-exit-row" style={{ width: `${cell * 4}px` }}>
            <View
              className="pc-exit-mouth"
              style={{ left: `${cell}px`, width: `${cell * 2}px` }}
            />
            <Text
              className="pc-exit-label"
              style={{ left: `${cell}px`, width: `${cell * 2}px` }}
            >
              华容道口
            </Text>
          </View>
        </View>
      </View>

      {hintTarget && hintDist !== null ? (
        <View className="pc-hint-banner" {...dt('pc-hint-banner')}>
          <Text>{`提示：移动此棋，走完剩 ${hintDist} 步`}</Text>
        </View>
      ) : null}

      <Text className="pc-notice">{notice}</Text>

      {/* 鱼气泡行（矮屏由 CSS 隐藏） */}
      <View className="pc-fish-row">
        {fishFailed ? null : (
          <Image
            className="pc-fish-img"
            src={hintTarget || selected ? FISH_THINK_URL : FISH_FRONT_URL}
            mode="aspectFit"
            onError={() => setFishFailed(true)}
          />
        )}
        <View className="pc-bubble">
          <Text>
            {won
              ? '曹操脱困啦！这局走得漂亮～'
              : hintTarget
                ? '金色圆点就是下一步，点它滑牌！'
                : '选一个木牌，剩下的交给小井鱼！'}
          </Text>
        </View>
      </View>

      {/* 主操作三键 */}
      <View className="pc-actions">
        <Button {...dt('pc-btn-hint')} className="pc-btn pc-btn-ghost" onClick={handleHint}>
          提示
        </Button>
        <Button {...dt('pc-btn-undo')} className="pc-btn pc-btn-ghost" onClick={handleUndo}>
          悔棋
        </Button>
        <Button {...dt('pc-btn-restart')} className="pc-btn pc-btn-ghost" onClick={handleRestart}>
          重开
        </Button>
      </View>

      <Text className="pc-tip-foot">连滑一格只计一步 · 提示与悔棋不扣星</Text>

      {/* 选关弹层 */}
      {showLevels ? (
        <View className="pc-overlay" {...dt('pc-levels-modal')}>
          <View className="pc-modal">
            <View className="pc-modal-title-row">
              <Text className="pc-modal-title">选择关卡</Text>
              <View
                {...dt('pc-btn-close-levels')}
                className="pc-modal-close"
                onClick={() => setShowLevels(false)}
              >
                <Text>关闭</Text>
              </View>
            </View>
            <Text className="pc-modal-sub">
              通关前一关解锁下一关 · 横刀立马名局随时可挑战
            </Text>
            <View className="pc-modal-scroll">
              <View className="pc-level-grid">
                {LEVELS.map((lv) => {
                  const open = isLevelOpen(lv.level)
                  const best = save.bestSteps[String(lv.level)]
                  const stars = save.starsByLevel[String(lv.level)] ?? 0
                  return (
                    <View
                      key={lv.level}
                      {...dt(`pc-level-${lv.level}`, {
                        'data-locked': open ? 'false' : 'true',
                      })}
                      className={[
                        'pc-level-card',
                        open ? 'pc-level-card-open' : 'pc-level-card-locked',
                        lv.level === levelNo ? 'pc-level-card-current' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => handlePickLevel(lv.level)}
                    >
                      <Text className="pc-level-card-name">{`第 ${lv.level} 关`}</Text>
                      <Text className="pc-level-card-meta">{lv.name}</Text>
                      {lv.level === 12 ? (
                        <Text className="pc-level-badge">名局直通</Text>
                      ) : null}
                      {!open ? (
                        <Text className="pc-level-lock-text">未解锁</Text>
                      ) : best !== undefined ? (
                        <Text className="pc-level-card-meta">
                          {`最佳 ${best} 步${stars > 0 ? ` · ${'★'.repeat(stars)}` : ''}`}
                        </Text>
                      ) : (
                        <Text className="pc-level-card-meta">未挑战</Text>
                      )}
                    </View>
                  )
                })}
              </View>

              <Text className="pc-level-notice">{levelNotice}</Text>

              <View {...dt('pc-achievements-panel')} className="pc-ach-panel">
                <Text className="pc-ach-title">八项奖章</Text>
                <View className="pc-ach-grid">
                  {ACHIEVEMENT_DEFS.map((a) => {
                    const on = save.achievements.includes(a.id)
                    return (
                      <View
                        key={a.id}
                        {...dt(`pc-ach-${a.id}`)}
                        className={`pc-ach-item${on ? ' pc-ach-on' : ''}`}
                      >
                        <View className="pc-ach-seal">
                          <Text>{a.seal}</Text>
                        </View>
                        <View className="pc-ach-text">
                          <Text className="pc-ach-name">{a.name}</Text>
                          <Text className="pc-ach-desc">{a.desc}</Text>
                        </View>
                        <Text className="pc-ach-state">{on ? '已点亮' : '未解锁'}</Text>
                      </View>
                    )
                  })}
                </View>
              </View>

              <View
                {...dt('pc-btn-reset-progress')}
                className="pc-reset-btn"
                onClick={() => setShowReset(true)}
              >
                <Text>重置进度</Text>
              </View>
            </View>
          </View>
        </View>
      ) : null}

      {/* 重置二次确认 */}
      {showReset ? (
        <View className="pc-overlay" {...dt('pc-reset-modal')}>
          <View className="pc-modal" style={{ maxWidth: '19rem' }}>
            <Text className="pc-modal-title">重置进度？</Text>
            <Text className="pc-modal-sub">
              将清空关卡解锁与最佳步数、奖章记录（L12 名局仍可直通），震动偏好会保留。
            </Text>
            <View className="pc-win-actions">
              <Button
                {...dt('pc-btn-confirm-reset')}
                className="pc-btn pc-btn-danger"
                onClick={handleConfirmReset}
              >
                确认重置
              </Button>
              <Button
                {...dt('pc-btn-cancel-reset')}
                className="pc-btn pc-btn-ghost"
                onClick={() => setShowReset(false)}
              >
                取消
              </Button>
            </View>
          </View>
        </View>
      ) : null}

      {/* 胜利结算层 */}
      {showWin && won ? (
        <View className="pc-overlay" {...dt('pc-win-overlay')}>
          <View className="pc-win-panel">
            <Text className="pc-win-level">{`第 ${levelNo} 关 · ${level.name}`}</Text>
            <Text className="pc-win-title">曹操脱困</Text>
            <Text className="pc-stars">{starsText}</Text>
            <Text className="pc-win-stats pc-num">{`步数 ${moves} · 最少 ${level.minSteps} 步`}</Text>

            {newAchievements.length > 0 ? (
              <View className="pc-win-ach">
                {newAchievements.map((id) => {
                  const def = ACHIEVEMENT_DEFS.find((a) => a.id === id)
                  return (
                    <Text key={id} className="pc-win-ach-item">
                      {`新奖章：${def ? def.name : id}`}
                    </Text>
                  )
                })}
              </View>
            ) : null}

            <View className="pc-win-actions">
              {levelNo < 12 ? (
                <Button
                  {...dt('pc-btn-next')}
                  className="pc-btn pc-btn-gold"
                  onClick={() => loadLevel(levelNo + 1)}
                >
                  下一关
                </Button>
              ) : null}
              <View className="pc-win-actions-row">
                <Button
                  {...dt('pc-btn-again')}
                  className="pc-btn pc-btn-ghost"
                  onClick={() => loadLevel(levelNo)}
                >
                  重玩本关
                </Button>
                <Button
                  {...dt('pc-btn-win-levels')}
                  className="pc-btn pc-btn-ghost"
                  onClick={() => {
                    setShowWin(false)
                    setShowLevels(true)
                  }}
                >
                  选关
                </Button>
              </View>
              <Button
                {...dt('pc-btn-close-win')}
                className="pc-btn pc-btn-ghost"
                onClick={() => setShowWin(false)}
              >
                关闭
              </Button>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  )
}
