import { useCallback, useEffect, useRef, useState } from 'react'
import { View, Text } from '@tarojs/components'
import { useLoad, useCardTaro } from '@tarojs/taro'
import { navigateToMiniProgram } from '@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard'
import {
  extractOpenCardLoadData,
  resolveCardData,
  type CardData,
  type OpenCardLoadData,
} from '@/services/card-data'
import {
  PIECE_DEFS,
  createInitialPieces,
  reachableSquares,
  tapPiece,
  tapLanding,
  isWin,
  type PieceId,
  type PiecePos,
  type CellPos,
} from '../../engine'
import { LEVELS } from '../../levels'
import './index.css'

/** 同时写 id 与 data-testid（沙箱 id: 选择器只匹配 data-testid）。 */
function dt(t: string) {
  return { id: t, 'data-testid': t }
}

const FIXED_LEVEL = LEVELS[11] // L12 横刀立马初局
const FALLBACK_FRAME = { w: 176, h: 220 }
const FRAME_PAD = 4
const STATUS_H = 20

const CONFETTI_COLORS = ['#F2C879', '#CC4532', '#F6EBD6', '#35E0C8', '#E3C084']
const CONFETTI = Array.from({ length: 10 }, (_, i) => ({
  left: 8 + ((i * 41) % 84),
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  duration: 1.5 + ((i * 13) % 6) / 10,
  delay: ((i * 17) % 5) / 10,
}))

interface RectLike {
  width?: number
  height?: number
}

export default function IndexPage() {
  const taroRef = useRef<openCardTaro>()
  const mountedRef = useRef(true)
  const bootstrappedRef = useRef(false)
  const loadDataRef = useRef<OpenCardLoadData>()
  const jumpLockRef = useRef(false)
  const jumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [cardData, setCardData] = useState<CardData | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const [frame, setFrame] = useState(FALLBACK_FRAME)
  const [pieces, setPieces] = useState<PiecePos[]>(() => createInitialPieces(FIXED_LEVEL))
  const [moves, setMoves] = useState(0)
  const [selected, setSelected] = useState<PieceId | null>(null)
  const [won, setWon] = useState(false)
  const [statusText, setStatusText] = useState('点木牌选落点滑牌')

  useEffect(() => {
    return () => {
      mountedRef.current = false
      if (jumpTimerRef.current) clearTimeout(jumpTimerRef.current)
    }
  }, [])

  const bootstrapCardData = useCallback(async () => {
    const taro = taroRef.current
    if (!taro) return
    try {
      const data = await resolveCardData(taro, loadDataRef.current)
      if (mountedRef.current) setCardData(data ?? null)
    } catch (err) {
      console.warn('[card] resolveCardData fallback local', err)
    } finally {
      if (mountedRef.current) setIsLoading(false)
    }
  }, [])

  const tryBootstrapCardData = useCallback(() => {
    if (bootstrappedRef.current || !taroRef.current) return
    bootstrappedRef.current = true
    void bootstrapCardData()
  }, [bootstrapCardData])

  useLoad((...args: unknown[]) => {
    const query = args[0] as Record<string, unknown> | undefined
    const data = args[1] as OpenCardLoadData | undefined
    loadDataRef.current = extractOpenCardLoadData(query, data)
    tryBootstrapCardData()
  })

  useCardTaro((taro) => {
    taroRef.current = taro
    tryBootstrapCardData()
  })

  /* 量 .widget-body 尺寸，按 4:5 算棋盘外框；失败保留 176×220 兜底。 */
  const measureBoard = useCallback(() => {
    const taro = taroRef.current
    if (!taro) return
    try {
      const query = (
        taro as unknown as {
          createSelectorQuery: () => {
            select: (selector: string) => {
              boundingClientRect: () => {
                exec: (cb: (res: RectLike[]) => void) => void
              }
            }
          }
        }
      ).createSelectorQuery()
      query
        .select('.widget-body')
        .boundingClientRect()
        .exec((res) => {
          if (!mountedRef.current) return
          const rect = Array.isArray(res) ? res[0] : undefined
          const w = Number(rect?.width ?? 0)
          const h = Number(rect?.height ?? 0)
          if (w <= 0 || h <= 0) return
          const availW = w - 4
          const availH = h - STATUS_H
          const innerW = Math.floor(
            Math.min(availW - FRAME_PAD * 2, (availH - FRAME_PAD * 2) * 0.8),
          )
          if (innerW < 110) return
          const innerH = Math.round(innerW * 1.25)
          setFrame({ w: innerW + FRAME_PAD * 2, h: innerH + FRAME_PAD * 2 })
        })
    } catch (err) {
      console.warn('[card] measure board failed', err)
    }
  }, [])

  useEffect(() => {
    if (isLoading) return
    const first = setTimeout(measureBoard, 80)
    const second = setTimeout(measureBoard, 280)
    return () => {
      clearTimeout(first)
      clearTimeout(second)
    }
  }, [isLoading, measureBoard])

  const innerW = frame.w - FRAME_PAD * 2
  const innerH = frame.h - FRAME_PAD * 2
  const cell = innerW / 4
  const font = {
    cao: Math.round(cell * 0.34),
    guan: Math.round(cell * 0.25),
    v: Math.round(cell * 0.27),
    s: Math.round(cell * 0.34),
    seal: Math.max(7, Math.round(cell * 0.13)),
  }

  const resetDemo = useCallback(() => {
    setPieces(createInitialPieces(FIXED_LEVEL))
    setMoves(0)
    setSelected(null)
    setWon(false)
    setStatusText('点木牌选落点滑牌')
  }, [])

  const afterMove = useCallback((next: PiecePos[]) => {
    if (isWin(next)) {
      setWon(true)
      setStatusText('曹操脱困！可进入完整关卡挑战')
    } else {
      setStatusText('继续点木牌选落点滑牌')
    }
  }, [])

  const handlePieceClick = (id: PieceId) => {
    if (won) return
    const res = tapPiece({ pieces, selected, moves }, id)
    if (res.moved) {
      setPieces(res.pieces)
      setMoves(res.moves)
      setSelected(null)
      afterMove(res.pieces)
      return
    }
    setSelected(res.selected)
    setStatusText(res.selected ? '再点金色圆点滑牌' : '点木牌选落点滑牌')
  }

  const handleLandingClick = (r: number, c: number) => {
    if (won) return
    const res = tapLanding({ pieces, selected, moves }, r, c)
    if (res.moved) {
      setPieces(res.pieces)
      setMoves(res.moves)
      setSelected(null)
      afterMove(res.pieces)
    }
  }

  const goLanding = () => {
    const taro = taroRef.current
    if (!taro || jumpLockRef.current) return
    jumpLockRef.current = true
    try {
      void navigateToMiniProgram(taro, {
        path: 'pages/index/index?from=card&level=12',
      })
    } catch (err) {
      console.warn('[card] navigate failed', err)
    }
    if (jumpTimerRef.current) clearTimeout(jumpTimerRef.current)
    jumpTimerRef.current = setTimeout(() => {
      jumpLockRef.current = false
    }, 1500)
  }

  const landingCells: CellPos[] = selected ? reachableSquares(pieces, selected) : []

  const renderPiece = (p: PiecePos) => {
    const def = PIECE_DEFS[p.id]
    const isSelected = selected === p.id
    let tileKind = 'card-tile-s'
    if (p.id === 'cao') tileKind = 'card-tile-cao'
    else if (p.id === 'guan') tileKind = 'card-tile-guan'
    else if (p.id.startsWith('v')) tileKind = 'card-tile-v'

    const tileClass = [
      'card-tile',
      tileKind,
      isSelected ? 'card-tile-selected' : '',
      won && p.id === 'cao' ? 'card-tile-cao-win' : '',
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <View
        key={p.id}
        {...dt(`card-piece-${p.id}`)}
        className="card-piece"
        style={{
          left: `${p.c * 25}%`,
          top: `${p.r * 20}%`,
          width: `${def.w * 25}%`,
          height: `${def.h * 20}%`,
        }}
        onClick={() => handlePieceClick(p.id)}
      >
        <View className={tileClass}>
          {p.id === 'cao' ? (
            <>
              <Text className="card-tile-text card-tile-text-cao" style={{ fontSize: font.cao }}>
                曹操
              </Text>
              <View
                className="card-seal"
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
            <Text className="card-tile-text card-tile-text-guan" style={{ fontSize: font.guan }}>
              关羽
            </Text>
          ) : null}
          {p.id.startsWith('v') ? (
            <View style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: '100%' }}>
              {def.name.split('').map((ch) => (
                <Text
                  key={ch}
                  className="card-tile-text card-tile-text-v"
                  style={{ fontSize: font.v, lineHeight: 1.12, width: '100%', textAlign: 'center', letterSpacing: 0 }}
                >
                  {ch}
                </Text>
              ))}
            </View>
          ) : null}
          {p.id.startsWith('s') ? (
            <Text className="card-tile-text card-tile-text-s" style={{ fontSize: font.s }}>
              兵
            </Text>
          ) : null}
        </View>
      </View>
    )
  }

  return (
    <View className="widget-root" data-card-title={cardData?.views?.initial?.title ?? ''}>
      <View
        className="widget-body widget-adaptive"
        __lynx_timing_flag="__lynx_timing_actual_fmp"
      >
        {isLoading ? (
          <Text className="widget-state-message">棋盘摆好中…</Text>
        ) : (
          <>
            <View className="card-stage">
              <View
                className="card-board-frame"
                style={{ width: `${frame.w}px`, height: `${frame.h}px` }}
              >
                <View
                  {...dt('card-board')}
                  className="card-board-inner"
                  style={{ width: `${innerW}px`, height: `${innerH}px` }}
                >
                  {Array.from({ length: 20 }).map((_, i) => {
                    const r = Math.floor(i / 4)
                    const c = i % 4
                    return (
                      <View
                        key={`card-cell-${i}`}
                        className="card-cell"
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
                    <View className="card-confetti-layer">
                      {CONFETTI.map((c, i) => (
                        <View
                          key={`card-confetti-${i}`}
                          className="card-confetti-piece"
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
                      key={`card-land-${q.r}-${q.c}`}
                      {...dt(`card-land-${q.r}-${q.c}`)}
                      className="card-land"
                      style={{
                        left: `${q.c * 25}%`,
                        top: `${q.r * 20}%`,
                        width: '25%',
                        height: '20%',
                      }}
                      onClick={() => handleLandingClick(q.r, q.c)}
                    >
                      <View
                        className="card-land-dot"
                        style={{
                          width: Math.round(cell * 0.34),
                          height: Math.round(cell * 0.34),
                        }}
                      />
                    </View>
                  ))}

                  {won ? (
                    <View {...dt('card-win-tip')} className="card-win-tip">
                      <Text>曹操脱困</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            <Text {...dt('card-status-tip')} className="card-status-tip">
              {statusText}
            </Text>
          </>
        )}
      </View>

      <View className="widget-footer">
        <View className="card-hud">
          <View className="card-hud-chip">
            <Text className="card-hud-value">{`步数 ${moves}`}</Text>
          </View>
          <View className="card-hud-chip">
            <Text className="card-hud-value">{`最少 ${FIXED_LEVEL.minSteps}`}</Text>
          </View>
          <View
            {...dt('card-btn-restart-demo')}
            className="card-restart"
            onClick={resetDemo}
          >
            <Text>重开</Text>
          </View>
        </View>

        <View {...dt('btn-enter')} className="card-cta" onClick={goLanding}>
          <Text className="card-cta-text">进入完整关卡</Text>
        </View>
      </View>
    </View>
  )
}
