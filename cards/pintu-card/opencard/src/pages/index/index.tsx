import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Text, View } from "@tarojs/components";
import { useCardTaro, useDidHide } from "@tarojs/taro";
import { navigateToMiniProgram } from "@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard";
import {
  DEFAULT_PREFS,
  applyWinRecord,
  elapsedFromTimestamp,
  emptyBestRecords,
  formatBestMovesText,
  formatBestTimeText,
  formatElapsedText,
  isGoal,
  moveTileValue,
  normalizeBestRecords,
  normalizePrefs,
  pickNextPicId,
  shuffleBoard,
  validateSession,
  type BestRecords,
} from "../../lib/puzzle-engine";
import { PET_POOL, PET_PIC_IDS } from "../../lib/pet-pool";
import "./index.css";

type Phase = "ready" | "playing" | "wonReveal" | "wonModal" | "wonIdle";

interface WinSummary {
  ms: number;
  moves: number;
  newTime: boolean;
  newMoves: boolean;
}

interface CardGameState {
  ready: boolean;
  n: number;
  picId: number;
  prevPicId: number | null;
  badge: boolean;
  board: number[];
  moves: number;
  started: boolean;
  phase: Phase;
  best: BestRecords;
  win: WinSummary | null;
  previewOpen: boolean;
  failedPics: number[];
}

type StageQueryChain = {
  select(selector: string): { boundingClientRect(): unknown };
  exec(cb: (res: unknown[]) => void): void;
};

const K_PREFS = "moe_puzzle_v1_prefs";
const K_BEST = "moe_puzzle_v1_best";
const K_SESSION = "moe_puzzle_v1_session";
const SIZES: readonly number[] = [2, 3, 4, 5];

const INITIAL_STATE: CardGameState = {
  ready: false,
  n: DEFAULT_PREFS.n,
  picId: DEFAULT_PREFS.picId,
  prevPicId: null,
  badge: true,
  board: [],
  moves: 0,
  started: false,
  phase: "ready",
  best: emptyBestRecords(),
  win: null,
  previewOpen: false,
  failedPics: [],
};

function readStorage(taro: openCardTaro, key: string): unknown {
  try {
    const raw = taro.getStorageSync(key) as unknown;
    if (typeof raw === "string" && raw.length > 0) {
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    }
    return raw;
  } catch {
    return undefined;
  }
}

function writeStorage(taro: openCardTaro, key: string, value: unknown): void {
  try {
    taro.setStorageSync(key, value);
  } catch {
    // 存储不可用时降级为纯内存态，不中断游戏
  }
}

function removeStorage(taro: openCardTaro, key: string): void {
  try {
    taro.removeStorageSync(key);
  } catch {
    // 忽略清理异常
  }
}

export default function IndexPage() {
  const taroRef = useRef<openCardTaro | null>(null);
  const bootRef = useRef(false);
  const readyRef = useRef(false);
  const startTsRef = useRef<number | null>(null);
  const epochRef = useRef(1);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const [game, setGame] = useState<CardGameState>(INITIAL_STATE);
  const gameRef = useRef<CardGameState>(INITIAL_STATE);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [shakeState, setShakeState] = useState<{ val: number; dx: number } | null>(null);

  const commit = useCallback((patch: Partial<CardGameState>) => {
    const next = { ...gameRef.current, ...patch };
    gameRef.current = next;
    setGame(next);
  }, []);

  const clearRevealTimer = useCallback(() => {
    epochRef.current += 1;
    if (revealTimerRef.current) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  const clearShakeTimers = useCallback(() => {
    for (const t of shakeTimersRef.current) clearTimeout(t);
    shakeTimersRef.current = [];
  }, []);

  const triggerShake = useCallback((val: number) => {
    clearShakeTimers();
    setShakeState({ val, dx: 3 });
    shakeTimersRef.current.push(
      setTimeout(() => setShakeState({ val, dx: -3 }), 55),
      setTimeout(() => setShakeState({ val, dx: 2 }), 110),
      setTimeout(() => {
        setShakeState(null);
      }, 175),
    );
  }, [clearShakeTimers]);

  const persistCurrent = useCallback((state: CardGameState) => {
    const taro = taroRef.current;
    if (!taro || !readyRef.current) return;
    writeStorage(taro, K_PREFS, {
      v: 1,
      n: state.n,
      picId: state.picId,
      prevPicId: state.prevPicId,
      badge: state.badge,
    });
    if (state.phase === "wonReveal" || state.phase === "wonModal" || state.phase === "wonIdle") {
      removeStorage(taro, K_SESSION);
      return;
    }
    writeStorage(taro, K_SESSION, {
      v: 1,
      picId: state.picId,
      n: state.n,
      board: state.board,
      moves: state.moves,
      started: state.started,
      startTs: state.started ? startTsRef.current : null,
      updatedAt: Date.now(),
    });
  }, []);

  const bootstrap = useCallback((taro: openCardTaro) => {
    taroRef.current = taro;
    if (bootRef.current) return;
    bootRef.current = true;

    const prefs = normalizePrefs(readStorage(taro, K_PREFS), PET_PIC_IDS);
    const best = normalizeBestRecords(readStorage(taro, K_BEST));
    const session = validateSession(readStorage(taro, K_SESSION), PET_PIC_IDS);

    let next: CardGameState;
    if (session) {
      const prevPicId = prefs.picId === session.picId ? prefs.prevPicId : prefs.picId;
      startTsRef.current = session.started ? session.startTs : null;
      next = {
        ...gameRef.current,
        ready: true,
        n: session.n,
        picId: session.picId,
        prevPicId,
        badge: prefs.badge,
        board: session.board,
        moves: session.moves,
        started: session.started,
        phase: session.started ? "playing" : "ready",
        best,
        win: null,
        previewOpen: false,
      };
    } else {
      startTsRef.current = null;
      next = {
        ...gameRef.current,
        ready: true,
        n: prefs.n,
        picId: prefs.picId,
        prevPicId: prefs.prevPicId,
        badge: prefs.badge,
        board: shuffleBoard(prefs.n).board,
        moves: 0,
        started: false,
        phase: "ready",
        best,
        win: null,
        previewOpen: false,
      };
    }
    readyRef.current = true;
    gameRef.current = next;
    setGame(next);
    persistCurrent(next);
  }, [persistCurrent]);

  useCardTaro((taro) => {
    taroRef.current = taro;
    bootstrap(taro);
  });

  useDidHide(() => {
    if (readyRef.current) persistCurrent(gameRef.current);
  });

  useEffect(() => {
    return () => {
      clearRevealTimer();
      clearShakeTimers();
    };
  }, [clearRevealTimer, clearShakeTimers]);

  // 计时展示仅通过 Date.now() - startTs 计算；interval 只负责刷新屏幕帧，不累加秒数、不暂停
  useEffect(() => {
    if (!game.ready || !game.started) return undefined;
    if (game.phase !== "playing" && game.phase !== "ready") return undefined;
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 100);
    return () => clearInterval(timer);
  }, [game.ready, game.started, game.phase]);

  // 实测棋盘舞台宽高，保证标准卡与小档 343x300 下 5x5 都不超高、不溢出
  useEffect(() => {
    if (!game.ready) return undefined;
    let cancelled = false;
    const measure = () => {
      const taro = taroRef.current;
      if (!taro || cancelled) return;
      try {
        const query = taro.createSelectorQuery() as unknown as StageQueryChain;
        query.select("#board-stage").boundingClientRect();
        query.exec((res: unknown[]) => {
          if (cancelled) return;
          const first = Array.isArray(res) && res.length > 0 ? res[0] : null;
          if (first && typeof first === "object") {
            const rect = first as Record<string, unknown>;
            const w = typeof rect.width === "number" ? rect.width : 0;
            const h = typeof rect.height === "number" ? rect.height : 0;
            if (w > 30 && h > 30) {
              setStageSize((prev) =>
                Math.abs(prev.w - Math.floor(w)) <= 1 && Math.abs(prev.h - Math.floor(h)) <= 1
                  ? prev
                  : { w: Math.floor(w), h: Math.floor(h) },
              );
            }
          }
        });
      } catch {
        // 测量暂不可用时保留上一尺寸
      }
    };
    measure();
    const t1 = setTimeout(measure, 200);
    const t2 = setTimeout(measure, 700);
    return () => {
      cancelled = true;
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [game.ready, game.n, game.phase]);

  const resetToReady = useCallback((picId: number, prevPicId: number | null, n: number) => {
    clearRevealTimer();
    clearShakeTimers();
    startTsRef.current = null;
    const nextBoard = shuffleBoard(n).board;
    commit({
      n,
      picId,
      prevPicId,
      board: nextBoard,
      moves: 0,
      started: false,
      phase: "ready",
      win: null,
      previewOpen: false,
    });
    setNowMs(Date.now());
    persistCurrent(gameRef.current);
  }, [clearRevealTimer, clearShakeTimers, commit, persistCurrent]);

  const handleTierChange = useCallback((targetN: number) => {
    if (!readyRef.current) return;
    const g = gameRef.current;
    if (targetN === g.n) return;
    resetToReady(g.picId, g.prevPicId, targetN);
  }, [resetToReady]);

  const handleRandomPic = useCallback(() => {
    if (!readyRef.current) return;
    const g = gameRef.current;
    const nextPic = pickNextPicId(g.picId, g.prevPicId, PET_PIC_IDS);
    resetToReady(nextPic, g.picId, g.n);
  }, [resetToReady]);

  const handleShuffle = useCallback(() => {
    if (!readyRef.current) return;
    const g = gameRef.current;
    resetToReady(g.picId, g.prevPicId, g.n);
  }, [resetToReady]);

  const handleToggleBadge = useCallback(() => {
    if (!readyRef.current) return;
    commit({ badge: !gameRef.current.badge });
    persistCurrent(gameRef.current);
  }, [commit, persistCurrent]);

  const handleTogglePreview = useCallback(() => {
    if (!readyRef.current) return;
    commit({ previewOpen: !gameRef.current.previewOpen });
  }, [commit]);

  const handleClosePreview = useCallback(() => {
    if (gameRef.current.previewOpen) commit({ previewOpen: false });
  }, [commit]);

  // 全卡面唯一落地页跳转入口：右上角低饱和「画廊」胶囊，独立 handler + onClickCatch + stopPropagation
  const handleGalleryEntry = useCallback(() => {
    const taro = taroRef.current;
    if (!taro) return;
    void navigateToMiniProgram(taro, {
      path: "pages/index/index",
    });
  }, []);

  const handleStartGame = useCallback(() => {
    if (!readyRef.current) return;
    const g = gameRef.current;
    if (g.started || g.phase !== "ready") return;
    const ts = Date.now();
    startTsRef.current = ts;
    setNowMs(ts);
    commit({ started: true, phase: "playing" });
    persistCurrent(gameRef.current);
  }, [commit, persistCurrent]);

  const handleTileClick = useCallback((value: number) => {
    if (!readyRef.current) return;
    const g = gameRef.current;
    if (g.previewOpen) return;
    if (g.phase !== "ready" && g.phase !== "playing") {
      triggerShake(value);
      return;
    }
    if (!g.started) {
      // 待开局锁定：只轻晃，不动步数、不起表
      triggerShake(value);
      return;
    }
    const nextBoard = moveTileValue(g.board, value, g.n);
    if (!nextBoard) {
      triggerShake(value);
      return;
    }
    setShakeState(null);
    clearShakeTimers();
    const nextMoves = g.moves + 1;

    if (isGoal(nextBoard, g.n)) {
      const taro = taroRef.current;
      const finishMs = elapsedFromTimestamp(startTsRef.current, Date.now());
      const upd = applyWinRecord(g.best, g.n, finishMs, nextMoves);
      if (taro) {
        writeStorage(taro, K_BEST, upd.records);
        removeStorage(taro, K_SESSION);
      }
      clearRevealTimer();
      const epoch = epochRef.current;
      commit({
        board: nextBoard,
        moves: nextMoves,
        started: false,
        phase: "wonReveal",
        best: upd.records,
        win: {
          ms: finishMs,
          moves: nextMoves,
          newTime: upd.newTime,
          newMoves: upd.newMoves,
        },
        previewOpen: false,
      });
      revealTimerRef.current = setTimeout(() => {
        if (epochRef.current === epoch && gameRef.current.phase === "wonReveal") {
          commit({ phase: "wonModal" });
        }
      }, 800);
      return;
    }

    commit({ board: nextBoard, moves: nextMoves });
    persistCurrent(gameRef.current);
  }, [clearRevealTimer, clearShakeTimers, commit, persistCurrent, triggerShake]);

  const handleCloseWinModal = useCallback(() => {
    if (gameRef.current.phase === "wonModal") {
      commit({ phase: "wonIdle" });
    }
  }, [commit]);

  const handleReplaySamePic = useCallback(() => {
    if (!readyRef.current) return;
    const g = gameRef.current;
    resetToReady(g.picId, g.prevPicId, g.n);
  }, [resetToReady]);

  const handleNextPicFromWin = useCallback(() => {
    if (!readyRef.current) return;
    handleRandomPic();
  }, [handleRandomPic]);

  const handlePicError = useCallback((picId: number) => {
    const list = gameRef.current.failedPics;
    if (list.indexOf(picId) !== -1) return;
    commit({ failedPics: [...list, picId] });
  }, [commit]);

  const pic = PET_POOL.find((p) => p.id === game.picId) || PET_POOL[0];
  const currentBest = game.best[game.n] || { bestMs: null, bestMoves: null };
  const isWonPhase = game.phase === "wonReveal" || game.phase === "wonModal" || game.phase === "wonIdle";
  const displayMs = isWonPhase && game.win
    ? game.win.ms
    : game.started
      ? elapsedFromTimestamp(startTsRef.current, nowMs)
      : 0;

  const boardPx = stageSize.w > 0 && stageSize.h > 0 ? Math.max(0, Math.floor(Math.min(stageSize.w, stageSize.h))) : 0;
  const n = game.n;
  const tilePx = boardPx > 0 ? boardPx / n : 0;
  const insetPx = n >= 4 ? 1.5 : 2.5;
  const boxPx = Math.max(12, tilePx - insetPx * 2);
  const radiusPx = Math.max(5, Math.min(14, Math.round(tilePx * 0.12)));
  const badgeFontPx = Math.max(10, Math.min(14, Math.round(tilePx * 0.17)));
  const badgeSidePx = Math.max(15, Math.min(22, Math.round(tilePx * 0.27)));
  const startFontPx = Math.max(11, Math.min(16, Math.round(tilePx * 0.27)));
  const startW = Math.round(boxPx * 0.94);
  const startH = Math.round(boxPx * 0.76);
  const blankIndex = game.board.indexOf(0);
  const grooveRow = blankIndex >= 0 ? Math.floor(blankIndex / n) : n - 1;
  const grooveCol = blankIndex >= 0 ? blankIndex % n : n - 1;
  const posMap: Record<number, number> = {};
  for (let i = 0; i < game.board.length; i += 1) posMap[game.board[i]] = i;

  const recordSummary = `最快 ${formatBestTimeText(currentBest.bestMs)} · 最少 ${formatBestMovesText(currentBest.bestMoves)}`;
  const winCardWidth = stageSize.w > 0 ? Math.max(190, Math.min(236, stageSize.w - 24)) : 220;
  const winIsRecord = game.win ? game.win.newTime || game.win.newMoves : false;
  const timeLabel = `用时 ${formatElapsedText(game.win ? game.win.ms : 0)}`;
  const movesLabel = `步数 ${game.win ? game.win.moves : 0}步`;
  const hudMovesLabel = `${game.moves}步`;

  return (
    <View className="widget-root">
      <View className="widget-body" __lynx_timing_flag="__lynx_timing_actual_fmp">
        <View className="moe-top-row">
          <View className="tier-group">
            {SIZES.map((sizeVal) => (
              <View
                key={sizeVal}
                id={`btn-n-${sizeVal}`}
                data-testid={`btn-n-${sizeVal}`}
                className={game.n === sizeVal ? "tier-pill tier-pill-active" : "tier-pill"}
                onClick={() => handleTierChange(sizeVal)}
              >
                <Text className={game.n === sizeVal ? "tier-pill-text tier-pill-text-active" : "tier-pill-text"}>
                  {`${sizeVal}×${sizeVal}`}
                </Text>
              </View>
            ))}
          </View>
          <View
            id="gallery-entry"
            data-testid="gallery-entry"
            className="gallery-hit"
            ariaLabel="打开萌宠画廊"
            onClickCatch={(event) => {
              event.stopPropagation();
              handleGalleryEntry();
            }}
          >
            <View className="gallery-pill">
              <Text className="gallery-pill-text">画廊</Text>
            </View>
          </View>
        </View>

        <View className="moe-stats-row">
          <View className="hud-left">
            <View className="hud-time-chip">
              <Text id="hud-time" data-testid="hud-time" className="hud-time-text">{formatElapsedText(displayMs)}</Text>
            </View>
            <Text id="hud-moves" data-testid="hud-moves" className="hud-moves-text">{hudMovesLabel}</Text>
          </View>
          <View className="hud-right">
            <View className="record-best-wrap">
              <Text id="record-best" data-testid="record-best" className="record-best-text">{recordSummary}</Text>
            </View>
            <View
              id="btn-badge"
              data-testid="btn-badge"
              className={game.badge ? "badge-toggle badge-toggle-on" : "badge-toggle"}
              ariaLabel={game.badge ? "关闭数字角标" : "开启数字角标"}
              onClick={handleToggleBadge}
            >
              <View
                className="badge-toggle-dot"
                style={{
                  width: "6px",
                  height: "6px",
                  borderRadius: "6px",
                  background: game.badge ? "#FF7A3D" : "#C4B39C",
                }}
              />
              <Text className={game.badge ? "badge-toggle-text badge-toggle-text-on" : "badge-toggle-text"}>{game.badge ? "角标开" : "角标关"}</Text>
            </View>
          </View>
        </View>

        <View className="moe-board-stage" id="board-stage" data-testid="board-stage">
          {!game.ready || boardPx <= 0 ? (
            <View className="moe-skeleton-box">
              <Text className="moe-skeleton-text">萌宠棋盘准备中…</Text>
            </View>
          ) : (
            <View
              id="board-grid"
              data-testid="board-grid"
              className="board-grid"
              data-n={String(n)}
              data-moves={String(game.moves)}
              data-started={game.started ? "1" : "0"}
              data-phase={game.phase}
              data-pic={String(pic.id)}
              data-board={game.board.join(",")}
              data-badge={game.badge ? "1" : "0"}
              style={{ width: `${boardPx}px`, height: `${boardPx}px` }}
            >
              {isWonPhase ? (
                <Image
                  id="win-full-image"
                  data-testid="win-full-image"
                  className="board-full-img"
                  src={pic.url}
                  mode="aspectFill"
                  style={{ width: `${boardPx}px`, height: `${boardPx}px`, borderRadius: `${radiusPx + 2}px` }}
                />
              ) : (
                <View
                  id="groove-slot"
                  data-testid="groove-slot"
                  className="groove-slot"
                  style={{
                    width: `${tilePx}px`,
                    height: `${tilePx}px`,
                    transform: `translate(${grooveCol * tilePx}px, ${grooveRow * tilePx}px)`,
                  }}
                >
                  {game.started ? (
                    <View
                      id="groove-paw"
                      data-testid="groove-paw"
                      className="groove-paw-box"
                      style={{ position: "relative", width: `${boxPx}px`, height: `${boxPx}px`, borderRadius: `${radiusPx}px` }}
                    >
                      {[
                        [0.5, 0.66, 0.44, 0.34],
                        [0.24, 0.42, 0.19, 0.22],
                        [0.41, 0.27, 0.19, 0.22],
                        [0.59, 0.27, 0.19, 0.22],
                        [0.76, 0.42, 0.19, 0.22],
                      ].map((pawSpec, pawIdx) => {
                        const dotW = Math.max(4, Math.round(boxPx * pawSpec[2]));
                        const dotH = Math.max(4, Math.round(boxPx * pawSpec[3]));
                        const dotL = Math.round(boxPx * pawSpec[0] - dotW / 2);
                        const dotT = Math.round(boxPx * pawSpec[1] - dotH / 2);
                        return (
                          <View
                            key={pawIdx}
                            className="paw-dot"
                            style={{
                              left: `${dotL}px`,
                              top: `${dotT}px`,
                              width: `${dotW}px`,
                              height: `${dotH}px`,
                              borderRadius: `${Math.max(dotW, dotH)}px`,
                            }}
                          />
                        );
                      })}
                    </View>
                  ) : (
                    <View
                      className="groove-ready-box"
                      style={{ width: `${boxPx}px`, height: `${boxPx}px`, borderRadius: `${radiusPx}px` }}
                    >
                      <View
                        id="groove-start"
                        data-testid="groove-start"
                        className="groove-start-btn"
                        ariaLabel="开始拼图并计时"
                        style={{ width: `${startW}px`, height: `${startH}px`, borderRadius: `${Math.round(startH * 0.32)}px` }}
                        onClickCatch={(event) => {
                          event.stopPropagation();
                          handleStartGame();
                        }}
                      >
                        <Text className="groove-start-text" style={{ fontSize: `${startFontPx}px` }}>开始</Text>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {!isWonPhase
                ? Array.from({ length: n * n - 1 }, (_, idx) => idx + 1).map((val) => {
                    const slot = posMap[val] !== undefined ? posMap[val] : val - 1;
                    const row = Math.floor(slot / n);
                    const col = slot % n;
                    const extraDx = shakeState && shakeState.val === val ? shakeState.dx : 0;
                    const clipLeft = insetPx;
                    const clipTop = insetPx;
                    const failed = game.failedPics.indexOf(pic.id) !== -1;
                    return (
                      <View
                        key={val}
                        id={`tile-${val}`}
                        data-testid={`tile-${val}`}
                        data-pos={String(slot)}
                        className="puzzle-tile"
                        style={{
                          width: `${tilePx}px`,
                          height: `${tilePx}px`,
                          transform: `translate(${col * tilePx + extraDx}px, ${row * tilePx}px)`,
                        }}
                        onClick={() => handleTileClick(val)}
                      >
                        <View
                          className="tile-clip"
                          style={{
                            left: `${clipLeft}px`,
                            top: `${clipTop}px`,
                            width: `${boxPx}px`,
                            height: `${boxPx}px`,
                            borderRadius: `${radiusPx}px`,
                          }}
                        >
                          {failed ? (
                            <View
                              className="tile-fallback"
                              style={{ left: "0px", top: "0px", width: `${boxPx}px`, height: `${boxPx}px` }}
                            />
                          ) : (
                            <Image
                              className="tile-img"
                              src={pic.url}
                              mode="scaleToFill"
                              style={{
                                width: `${boardPx}px`,
                                height: `${boardPx}px`,
                                left: `${-(col * tilePx + insetPx)}px`,
                                top: `${-(row * tilePx + insetPx)}px`,
                              }}
                              onError={() => handlePicError(pic.id)}
                            />
                          )}
                        </View>
                        {game.badge ? (
                          <View
                            className="tile-badge"
                            style={{
                              left: `${insetPx + 2}px`,
                              top: `${insetPx + 2}px`,
                              width: `${badgeSidePx}px`,
                              height: `${badgeSidePx}px`,
                              borderRadius: `${Math.round(badgeSidePx / 2)}px`,
                            }}
                          >
                            <Text className="tile-badge-text" style={{ fontSize: `${badgeFontPx}px` }}>{String(val)}</Text>
                          </View>
                        ) : null}
                      </View>
                    );
                  })
                : null}
            </View>
          )}

          {game.previewOpen && boardPx > 0 ? (
            <View
              id="preview-overlay"
              data-testid="preview-overlay"
              className="preview-overlay"
              style={{ width: `${boardPx}px`, height: `${boardPx}px` }}
              onClick={handleClosePreview}
            >
              <Image
                className="board-full-img"
                src={pic.url}
                mode="aspectFill"
                style={{ width: `${boardPx}px`, height: `${boardPx}px` }}
              />
              <View className="preview-tip-pill">
                <Text className="preview-tip-text">原图预览 · 计时不停</Text>
              </View>
            </View>
          ) : null}

          {game.phase === "wonModal" && game.win ? (
            <View className="win-layer">
              <View
                id="win-modal"
                data-testid="win-modal"
                className="win-card"
                style={{ width: `${winCardWidth}px` }}
              >
                <View className="win-title-row">
                  <Text className="win-title-text">{winIsRecord ? "新纪录！" : "拼好啦！"}</Text>
                  <View
                    id="btn-close-win"
                    data-testid="btn-close-win"
                    className="win-close-btn"
                    ariaLabel="关闭结果卡片"
                    onClick={handleCloseWinModal}
                  >
                    <Text className="win-close-text">×</Text>
                  </View>
                </View>
                <View className="win-stat-row">
                  <Text className="win-stat-text">{timeLabel}</Text>
                  {game.win.newTime ? (
                    <View className="win-tag">
                      <Text className="win-tag-text">新最快！</Text>
                    </View>
                  ) : null}
                </View>
                <View className="win-stat-row">
                  <Text className="win-stat-text">{movesLabel}</Text>
                  {game.win.newMoves ? (
                    <View className="win-tag win-tag-moves">
                      <Text className="win-tag-text win-tag-text-moves">新最少！</Text>
                    </View>
                  ) : null}
                </View>
                <View className="win-btn-row">
                  <View
                    id="btn-again"
                    data-testid="btn-again"
                    className="win-btn win-btn-primary"
                    onClick={handleReplaySamePic}
                  >
                    <Text className="win-btn-text win-btn-text-primary">再拼这幅</Text>
                  </View>
                  <View
                    id="btn-next-pic"
                    data-testid="btn-next-pic"
                    className="win-btn"
                    onClick={handleNextPicFromWin}
                  >
                    <Text className="win-btn-text">换张萌宠</Text>
                  </View>
                </View>
              </View>
            </View>
          ) : null}
        </View>

        <View className="moe-bottom-row">
          <View
            id="btn-random-pic"
            data-testid="btn-random-pic"
            className="moe-action-btn"
            onClick={handleRandomPic}
          >
            <Text className="moe-action-text">随机图片</Text>
          </View>
          <View
            id="btn-shuffle"
            data-testid="btn-shuffle"
            className={game.started ? "moe-action-btn moe-action-btn-accent" : "moe-action-btn"}
            onClick={handleShuffle}
          >
            <Text className={game.started ? "moe-action-text moe-action-text-accent" : "moe-action-text"}>随机打乱</Text>
          </View>
          <View
            id="btn-preview"
            data-testid="btn-preview"
            className={game.previewOpen ? "moe-action-btn moe-action-btn-on" : "moe-action-btn"}
            onClick={handleTogglePreview}
          >
            <Text className="moe-action-text">看原图</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
