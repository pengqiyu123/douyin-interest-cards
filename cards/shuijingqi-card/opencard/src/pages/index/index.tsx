import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Image } from "@tarojs/components";
import { useLoad, useCardTaro } from "@tarojs/taro";
import { navigateToMiniProgram } from "@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard";
import {
  extractOpenCardLoadData,
  resolveCardData,
  type CardData,
  type OpenCardLoadData,
} from "@/services/card-data";
import "./index.css";

const MINI_COLS = 2;
const MINI_ROWS = 2;
const AI_DELAY = 400;
const HUD_H = 44;
const HUD_GAP = 6;
const IDLE_TAUNT_DELAY = 6000;
const FALLBACK_BOARD = 176;
/* 小井鱼立绘（开源 dafeiyu-pet 青碧色变种，MIT）与侧身思考姿态 */
const MASCOT_FRONT = "https://lf-aihub.douyinpic.com/obj/developer/card_7724300138918906675_ext/4c77574b2ba9.png";
const MASCOT_SIDE = "https://lf-aihub.douyinpic.com/obj/developer/card_7724300138918906675_ext/27778df9959a.png";

type Mood = "idle" | "think" | "happy" | "cheer" | "sad" | "taunt";
type FxState = { key: string; popped: string[] };

function buildFx(prev: MiniBoard, next: MiniBoard, move: MiniMove): FxState {
  const popped: string[] = [];
  for (let r = 0; r < MINI_ROWS; r += 1) {
    for (let c = 0; c < MINI_COLS; c += 1) {
      if (prev.sq[r][c] === 0 && next.sq[r][c] !== 0) popped.push(`${r}-${c}`);
    }
  }
  return {
    key: `${move.type}-${move.row}-${move.col}-${next.scores[0]}-${next.scores[1]}`,
    popped,
  };
}

type Player = 1 | 2;
type MiniMove = { type: "h" | "v"; row: number; col: number };

interface MiniBoard {
  h: number[][];
  v: number[][];
  sq: number[][];
  selected: [number, number] | null;
  player: Player;
  scores: [number, number];
  over: boolean;
}

function createMiniBoard(): MiniBoard {
  return {
    h: Array.from({ length: MINI_ROWS + 1 }, () => Array(MINI_COLS).fill(0)),
    v: Array.from({ length: MINI_ROWS }, () => Array(MINI_COLS + 1).fill(0)),
    sq: Array.from({ length: MINI_ROWS }, () => Array(MINI_COLS).fill(0)),
    selected: null,
    player: 1,
    scores: [0, 0],
    over: false,
  };
}

function cloneMiniBoard(board: MiniBoard): MiniBoard {
  return {
    h: board.h.map((row) => [...row]),
    v: board.v.map((row) => [...row]),
    sq: board.sq.map((row) => [...row]),
    selected: board.selected ? [...board.selected] : null,
    player: board.player,
    scores: [...board.scores],
    over: board.over,
  };
}

function moveFromDots(first: [number, number], second: [number, number]): MiniMove | null {
  const [sr, sc] = first;
  const [er, ec] = second;
  if (sr === er && Math.abs(sc - ec) === 1) {
    return { type: "h", row: sr, col: Math.min(sc, ec) };
  }
  if (sc === ec && Math.abs(sr - er) === 1) {
    return { type: "v", row: Math.min(sr, er), col: sc };
  }
  return null;
}

function fillMiniSquares(board: MiniBoard, player: Player): number {
  let gained = 0;
  for (let r = 0; r < MINI_ROWS; r += 1) {
    for (let c = 0; c < MINI_COLS; c += 1) {
      if (board.sq[r][c] !== 0) continue;
      const complete =
        board.h[r][c] !== 0 &&
        board.h[r + 1][c] !== 0 &&
        board.v[r][c] !== 0 &&
        board.v[r][c + 1] !== 0;
      if (complete) {
        board.sq[r][c] = player;
        gained += 1;
      }
    }
  }
  return gained;
}

function applyMiniMove(board: MiniBoard, move: MiniMove, player: Player): MiniBoard {
  const next = cloneMiniBoard(board);
  if (move.type === "h") next.h[move.row][move.col] = player;
  else next.v[move.row][move.col] = player;
  const gained = fillMiniSquares(next, player);
  next.scores[player - 1] += gained;
  if (gained === 0) next.player = player === 1 ? 2 : 1;
  next.selected = null;
  next.over = next.scores[0] + next.scores[1] === MINI_COLS * MINI_ROWS;
  return next;
}

function listMiniMoves(board: MiniBoard): MiniMove[] {
  const moves: MiniMove[] = [];
  for (let r = 0; r < MINI_ROWS + 1; r += 1) {
    for (let c = 0; c < MINI_COLS; c += 1) {
      if (board.h[r][c] === 0) moves.push({ type: "h", row: r, col: c });
    }
  }
  for (let r = 0; r < MINI_ROWS; r += 1) {
    for (let c = 0; c < MINI_COLS + 1; c += 1) {
      if (board.v[r][c] === 0) moves.push({ type: "v", row: r, col: c });
    }
  }
  return moves;
}

function pickAiMove(board: MiniBoard): MiniMove | null {
  const moves = listMiniMoves(board);
  if (moves.length === 0) return null;
  let bestScore = -Infinity;
  let bestMoves: MiniMove[] = [];
  for (const move of moves) {
    const sim = cloneMiniBoard(board);
    if (move.type === "h") sim.h[move.row][move.col] = 2;
    else sim.v[move.row][move.col] = 2;
    const gained = fillMiniSquares(sim, 2);
    let score = gained * 3;
    if (gained === 0) {
      let oppBest = 0;
      for (const opp of listMiniMoves(sim)) {
        const sim2 = cloneMiniBoard(sim);
        if (opp.type === "h") sim2.h[opp.row][opp.col] = 1;
        else sim2.v[opp.row][opp.col] = 1;
        const g = fillMiniSquares(sim2, 1);
        if (g > oppBest) oppBest = g;
      }
      score -= oppBest * 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? null;
}

interface RectLike {
  width?: number;
  height?: number;
}

export default function IndexPage() {
  const taroRef = useRef<openCardTaro>();
  const mountedRef = useRef(true);
  const bootstrappedRef = useRef(false);
  const loadDataRef = useRef<OpenCardLoadData>();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, setCardData] = useState<CardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [board, setBoard] = useState<MiniBoard>(createMiniBoard);
  const [boardSize, setBoardSize] = useState(FALLBACK_BOARD);
  const [fx, setFx] = useState<FxState>({ key: "", popped: [] });
  const [mascotLine, setMascotLine] = useState("该你啦，画条线～");
  const [mascotMood, setMascotMood] = useState<Mood>("idle");
  const [talkTick, setTalkTick] = useState(0);

  const say = useCallback((line: string, mood: Mood = "idle") => {
    setMascotLine(line);
    setMascotMood(mood);
    setTalkTick((n) => n + 1);
  }, []);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const bootstrapCardData = useCallback(async () => {
    const taro = taroRef.current;
    if (!taro) return;
    const data = await resolveCardData(taro, loadDataRef.current);
    if (!mountedRef.current) return;
    setCardData(data ?? null);
    setIsLoading(false);
  }, []);

  const tryBootstrapCardData = useCallback(() => {
    if (bootstrappedRef.current || !taroRef.current) return;
    bootstrappedRef.current = true;
    void bootstrapCardData();
  }, [bootstrapCardData]);

  const measureBoard = useCallback(() => {
    const taro = taroRef.current;
    if (!taro) return;
    try {
      const query = (
        taro as unknown as {
          createSelectorQuery: () => {
            select: (selector: string) => {
              boundingClientRect: () => {
                exec: (cb: (res: RectLike[]) => void) => void;
              };
            };
          };
        }
      ).createSelectorQuery();
      query
        .select(".widget-body")
        .boundingClientRect()
        .exec((res) => {
          if (!mountedRef.current) return;
          const rect = Array.isArray(res) ? res[0] : undefined;
          const w = Number(rect?.width ?? 0);
          const h = Number(rect?.height ?? 0);
          if (w <= 0 || h <= 0) return;
          const size = Math.floor(Math.min(w, h - HUD_H - HUD_GAP));
          if (size < 100) return;
          setBoardSize(size);
        });
    } catch (err) {
      console.warn("measure board failed", err);
    }
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const kick = setTimeout(measureBoard, 60);
    return () => clearTimeout(kick);
  }, [isLoading, measureBoard]);

  useLoad((...args: unknown[]) => {
    const query = args[0] as Record<string, unknown> | undefined;
    const data = args[1] as OpenCardLoadData | undefined;
    loadDataRef.current = extractOpenCardLoadData(query, data);
    tryBootstrapCardData();
  });

  useCardTaro((taro) => {
    taroRef.current = taro;
    tryBootstrapCardData();
  });

  const resetGame = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setBoard(createMiniBoard());
    setFx({ key: "", popped: [] });
    say("再来一局！别放水哦～", "taunt");
  }, [say]);

  const handleDot = (row: number, col: number) => {
    if (board.over || board.player !== 1) return;

    if (!board.selected) {
      setBoard({ ...board, selected: [row, col] });
      say("再点旁边那点！", "idle");
      return;
    }

    if (board.selected[0] === row && board.selected[1] === col) {
      setBoard({ ...board, selected: null });
      return;
    }

    const move = moveFromDots(board.selected, [row, col]);
    if (!move) {
      setBoard({ ...board, selected: [row, col] });
      return;
    }

    const occupied = move.type === "h" ? board.h[move.row][move.col] : board.v[move.row][move.col];
    if (occupied !== 0) {
      setBoard({ ...board, selected: [row, col] });
      say("这条线画过啦～", "taunt");
      return;
    }

    const next = applyMiniMove(board, move, 1);
    const gained = next.scores[0] - board.scores[0];
    setFx(buildFx(board, next, move));
    setBoard(next);
    if (next.over) return;
    if (gained > 0) {
      say(gained >= 2 ? "连围两格！看呆了" : "哎呀，被你围了！", "sad");
    } else {
      say("轮到本鱼，看招！", "think");
    }
  };

  // AI 回合统一由局面驱动：只要轮到 AI 且未结束，就排一次落子。
  // 这样 AI 围住格子连走（player 仍为 2）时会继续自动落子，不会卡死。
  useEffect(() => {
    if (board.over || board.player !== 2) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (!mountedRef.current) return;
      const move = pickAiMove(board);
      if (!move) return;
      const next = applyMiniMove(board, move, 2);
      const gained = next.scores[1] - board.scores[1];
      setFx(buildFx(board, next, move));
      setBoard(next);
      if (next.over) return;
      if (gained > 0) {
        say(gained >= 2 ? "连收两格！太强了～" : "这格本鱼收下啦～", "happy");
      } else {
        say("轮到你啦，别发呆～", "idle");
      }
    }, AI_DELAY);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [board, say]);

  /* 对局结束：小井鱼换表情与台词 */
  useEffect(() => {
    if (!board.over) return;
    if (board.scores[0] === board.scores[1]) {
      say("平局！不服再来！", "idle");
    } else if (board.scores[0] > board.scores[1]) {
      say("呜…本鱼认输！", "sad");
    } else {
      say("嘿嘿，本鱼赢咯！", "cheer");
    }
  }, [board.over, board.scores, say]);

  /* 轮到玩家却发呆 6 秒：小井鱼催一声 */
  useEffect(() => {
    if (board.over || board.player !== 1) return;
    const timer = setTimeout(() => {
      say("发啥呆呢，走啊！", "taunt");
    }, IDLE_TAUNT_DELAY);
    return () => clearTimeout(timer);
  }, [board, talkTick, say]);

  const goLanding = () => {
    const taro = taroRef.current;
    if (taro) {
      void navigateToMiniProgram(taro, { path: "pages/index/index" });
    }
  };

  const resultShort =
    board.scores[0] === board.scores[1]
      ? "平局"
      : board.scores[0] > board.scores[1]
        ? "你赢了"
        : "AI 赢了";

  const statusText = board.over
    ? `${resultShort} · 再来一局`
    : board.player === 2
      ? "AI 思考中…"
      : board.selected
        ? "再点相邻点画线"
        : "轮到你落子";

  const uiRows = MINI_ROWS * 2 + 1;
  const uiCols = MINI_COLS * 2 + 1;
  const boardStyle = {
    width: `${boardSize}px`,
    height: `${boardSize}px`,
    gridTemplateColumns: `repeat(${uiCols}, 1fr)`,
    gridTemplateRows: `repeat(${uiRows}, 1fr)`,
  };

  const renderCell = (row: number, col: number) => {
    const isDot = row % 2 === 0 && col % 2 === 0;
    const isHline = row % 2 === 0 && col % 2 === 1;
    const isVline = row % 2 === 1 && col % 2 === 0;
    const isSquare = row % 2 === 1 && col % 2 === 1;

    if (isDot) {
      const dotRow = row / 2;
      const dotCol = col / 2;
      const selected =
        board.selected !== null && board.selected[0] === dotRow && board.selected[1] === dotCol;
      const adjacent =
        board.selected !== null &&
        Math.abs(board.selected[0] - dotRow) + Math.abs(board.selected[1] - dotCol) === 1;
      const canTap = adjacent && !board.over && board.player === 1;
      let dotClass = "mini-dot";
      if (selected) dotClass = "mini-dot mini-dot-selected";
      else if (canTap) dotClass = "mini-dot mini-dot-target";
      return (
        <View key={`dot-${row}-${col}`} className="mini-cell" onClick={() => handleDot(dotRow, dotCol)}>
          <View className={dotClass} />
        </View>
      );
    }

    if (isHline) {
      const lineRow = row / 2;
      const lineCol = (col - 1) / 2;
      const owner = board.h[lineRow][lineCol];
      const ownerClass = owner === 1 ? "mini-line-p1" : owner === 2 ? "mini-line-p2" : "";
      const fresh = fx.key.indexOf(`h-${lineRow}-${lineCol}-`) === 0;
      return (
        <View key={`h-${row}-${col}`} className="mini-cell">
          <View className={`mini-hline ${ownerClass}${fresh ? " mini-line-fresh" : ""}`} />
        </View>
      );
    }

    if (isVline) {
      const lineRow = (row - 1) / 2;
      const lineCol = col / 2;
      const owner = board.v[lineRow][lineCol];
      const ownerClass = owner === 1 ? "mini-line-p1" : owner === 2 ? "mini-line-p2" : "";
      const fresh = fx.key.indexOf(`v-${lineRow}-${lineCol}-`) === 0;
      return (
        <View key={`v-${row}-${col}`} className="mini-cell">
          <View className={`mini-vline ${ownerClass}${fresh ? " mini-line-fresh-v" : ""}`} />
        </View>
      );
    }

    if (isSquare) {
      const squareRow = (row - 1) / 2;
      const squareCol = (col - 1) / 2;
      const owner = board.sq[squareRow][squareCol];
      const pop = fx.popped.indexOf(`${squareRow}-${squareCol}`) >= 0;
      const ownerClass = owner === 1 ? "mini-square mini-square-p1" : owner === 2 ? "mini-square mini-square-p2" : "mini-square";
      return (
        <View key={`sq-${row}-${col}`} className="mini-cell">
          <View className={`${ownerClass}${pop ? " mini-square-pop" : ""}`}>
            {pop && owner !== 0 ? <Text className="mini-gain">+1</Text> : null}
          </View>
        </View>
      );
    }

    return <View key={`empty-${row}-${col}`} className="mini-cell" />;
  };

  return (
    <View className="widget-root">
      <View
        className="widget-body widget-adaptive"
        __lynx_timing_flag="__lynx_timing_actual_fmp"
      >
        {isLoading ? (
          <Text className="widget-state-message">棋盘摆好中…</Text>
        ) : (
          <View className="mini-hud">
            <View className="mini-chip">
              <View className="mini-token mini-token-p1" />
              <Text className="mini-chip-name">你</Text>
              <Text key={`ms1-${board.scores[0]}`} className="mini-chip-score">
                {String(board.scores[0])}
              </Text>
            </View>
            <View className="mini-dialog">
              <Image
                className={`mini-mascot mini-mascot-${mascotMood}`}
                src={mascotMood === "think" ? MASCOT_SIDE : MASCOT_FRONT}
                mode="aspectFit"
              />
              {board.over ? (
                <View className="mini-status mini-status-restart" onClick={resetGame}>
                  <Text className="mini-status-text mini-status-text-restart">{statusText}</Text>
                </View>
              ) : (
                <View className="mini-status">
                  <Text key={`mt-${talkTick}`} className="mini-status-text">
                    {mascotLine}
                  </Text>
                </View>
              )}
            </View>
            <View className="mini-chip">
              <Text key={`ms2-${board.scores[1]}`} className="mini-chip-score">
                {String(board.scores[1])}
              </Text>
              <Text className="mini-chip-name">小井鱼</Text>
              <View className="mini-token mini-token-p2" />
            </View>
          </View>
        )}
        {isLoading ? null : (
          <View className="mini-board" style={boardStyle}>
            {Array.from({ length: uiRows }).map((_, row) =>
              Array.from({ length: uiCols }).map((_, col) => renderCell(row, col)),
            )}
          </View>
        )}
      </View>
      <View className="widget-footer">
        <View className="widget-primary-cta" onClick={goLanding}>
          <Text className="widget-primary-cta-text">开始闯关</Text>
        </View>
      </View>
    </View>
  );
}