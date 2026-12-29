#!/usr/bin/env python3
"""经典华容道 (Klotski) 离线 BFS 求解与提示表生成（纯标准库）。

棋盘：4 列 (col 0..3) × 5 行 (row 0..4)。出口在底部中央 col 1..2。
曹操左上角到达 (row=3, col=1)（占据第 4、5 行的第 2、3 列）即判定「曹操脱困」胜利；
  —— 视觉与交互上配合棋盘底部中央「华容道口」凹槽，曹操落位到底部出口区即触发胜利弹窗。

棋子（固定顺序）：
  idx 0: C 曹操  宽2 高2
  idx 1: G 关羽  宽2 高1
  idx 2..5: V1..V4 四将（张飞/赵云/马超/黄忠，初始按阅读顺序绑定名牌）  宽1 高2
  idx 6..9: S1..S4 四兵  宽1 高1

计步与移动口径（「一子一动」，维基百科经典 81 步口径）：
  一枚棋子在其余棋子不动的前提下，可沿当前空出的相邻格连续滑动（可直滑 1 格/多格，
  也可顺着空档拐弯），最终落到任意一个可达落点，均记为 1 步。
  按此口径离线 BFS 测得「横刀立马」最少 81 步，与 jeantimex/klotski 的 Wikipedia 基准
  以及 klotski.online 公开解法（81 个移动 token）完全一致；若按每次仅挪 1 格则为 116 格步。
"""
import json
import time
from collections import deque
from pathlib import Path

W, H = 4, 5
# (w, h)
SHAPES = [(2, 2), (2, 1)] + [(1, 2)] * 4 + [(1, 1)] * 4
DIRS = [(-1, 0, 'up'), (1, 0, 'down'), (0, -1, 'left'), (0, 1, 'right')]


def is_goal(pos):
    return pos[0] == (3, 1)


def normalize(pos):
    """同形状等价规范化：四将(V)可互换、四兵(S)可互换；曹操、关羽唯一。
    返回 key=(c,g,sorted_vs,sorted_ss)。canonical_pos 为其扁平展开后的 10 个 (r,c) 位置。"""
    c = pos[0]
    g = pos[1]
    vs = tuple(sorted(pos[2:6]))
    ss = tuple(sorted(pos[6:10]))
    key = (c, g, vs, ss)
    canon_pos = (c, g) + vs + ss
    return key, canon_pos


def encode_key(canon_pos):
    """10 字符紧凑编码：C(0..11)->1字符, G(0..14)->1字符, 4V(0..19)->4字符hex, 4S->4字符hex。"""
    # 每个棋子位置都编码为 0..19 对应的 1 个字符（共10个位置=10字符定长，严格一一对应）
    alphabet20 = '0123456789abcdefghij'
    return ''.join(alphabet20[r * 4 + col] for (r, col) in canon_pos)


def build_occ(pos):
    occ = {}
    for i, (r, c) in enumerate(pos):
        w, h = SHAPES[i]
        for dr in range(h):
            for dc in range(w):
                occ[(r + dr, c + dc)] = i
    return occ


def reachable_destinations(pos, idx):
    """给定当前局面与棋子序号 idx，返回它在空格内可一次滑到的全部落点 [(nr, nc), ...]（不含原位）。"""
    occ = build_occ(pos)
    w, h = SHAPES[idx]
    r0, c0 = pos[idx]
    seen = {(r0, c0)}
    q = deque([(r0, c0)])
    dests = []
    while q:
        r, c = q.popleft()
        for dr, dc, _ in DIRS:
            nr, nc = r + dr, c + dc
            if nr < 0 or nc < 0 or nr + h > H or nc + w > W or (nr, nc) in seen:
                continue
            ok = True
            for rr in range(nr, nr + h):
                for cc in range(nc, nc + w):
                    o = occ.get((rr, cc), -1)
                    if o != -1 and o != idx:
                        ok = False
                        break
                if not ok:
                    break
            if ok:
                seen.add((nr, nc))
                dests.append((nr, nc))
                q.append((nr, nc))
    return dests


def neighbors_canon(canon_pos):
    """输入规范顺序的 10 个位置，生成所有一步可达的规范局面：
    返回 (nxt_canon_pos, from_rc, to_rc, piece_class) 列表。from_rc 唯一标识当前被移动的那块牌。"""
    pos = canon_pos
    out = []
    for i in range(10):
        frm = pos[i]
        wcls = 'C' if i == 0 else ('G' if i == 1 else ('V' if i < 6 else 'S'))
        for to in reachable_destinations(pos, i):
            npos = list(pos)
            npos[i] = to
            _, ncanon = normalize(npos)
            out.append((ncanon, frm, to, wcls))
    return out


def bfs_solve(init_pos):
    """单关最短解 BFS（找到首个到达出口区的状态即停），返回步数、已展开状态数、耗时与路径。"""
    t0 = time.time()
    _, init_canon = normalize(init_pos)
    parent = {init_canon: None}
    q = deque([init_canon])
    goal = None
    while q:
        cur = q.popleft()
        if is_goal(cur):
            goal = cur
            break
        for ncanon, frm, to, wcls in neighbors_canon(cur):
            if ncanon not in parent:
                parent[ncanon] = (cur, (frm, to, wcls))
                q.append(ncanon)
    dt_ms = (time.time() - t0) * 1000
    if goal is None:
        return {'solvable': False, 'minSteps': None, 'visitedStates': len(parent), 'elapsedMs': round(dt_ms, 1), 'solution': []}
    path = []
    k = goal
    while parent[k] is not None:
        pk, mv = parent[k]
        path.append({'from': list(mv[0]), 'to': list(mv[1]), 'cls': mv[2]})
        k = pk
    path.reverse()
    return {
        'solvable': True,
        'minSteps': len(path),
        'visitedStates': len(parent),
        'elapsedMs': round(dt_ms, 1),
        'solution': path,
    }


def reachable_set(init_pos, cap=500000):
    """返回从 init_pos 出发的所有可达规范局面集合（用于统计关卡完整可达状态规模）。"""
    _, init_canon = normalize(init_pos)
    seen = {init_canon}
    q = deque([init_canon])
    while q and len(seen) < cap:
        cur = q.popleft()
        for ncanon, *_ in neighbors_canon(cur):
            if ncanon not in seen:
                seen.add(ncanon)
                q.append(ncanon)
    return seen


def multi_source_policy(goal_states, universe):
    """从 universe 内的全部胜利状态出发沿无向可逆边做 BFS，得到任意状态 -> 精确最少剩余步数 与 一步最优移动。"""
    t0 = time.time()
    dist = {}
    next_mv = {}
    q = deque()
    for g in goal_states:
        if g in universe and g not in dist:
            dist[g] = 0
            q.append(g)
    while q:
        cur = q.popleft()
        d = dist[cur]
        for ncanon, frm, to, wcls in neighbors_canon(cur):
            # 注意：neighbors_canon(cur) 给出的是 cur -> nxt 的移动 (cur的frm -> nxt的to)。
            # 由于边可逆，nxt -> cur 的最优下一步就是同一枚牌从 to 滑回 frm！
            if ncanon in universe and ncanon not in dist:
                dist[ncanon] = d + 1
                next_mv[ncanon] = (to, frm, wcls)
                q.append(ncanon)
    dt_ms = (time.time() - t0) * 1000
    return dist, next_mv, dt_ms


def grid_str_from_pos(pos):
    grid = [0] * 20
    code = {0: 4, 1: 3}
    for i, (r, c) in enumerate(pos):
        w, h = SHAPES[i]
        ch = 4 if i == 0 else (3 if i == 1 else (2 if i < 6 else 1))
        for dr in range(h):
            for dc in range(w):
                rr, cc = r + dr, c + dc
                assert 0 <= rr < H and 0 <= cc < W, f'越界 idx={i} pos={(r,c)}'
                assert grid[rr * W + cc] == 0, f'重叠 idx={i} pos={(r,c)}'
                grid[rr * W + cc] = ch
    assert grid.count(4) == 4 and grid.count(3) == 2 and grid.count(2) == 8 and grid.count(1) == 4
    return ''.join(str(x) for x in grid)


def pos_from_jt_blocks(blocks):
    """jeantimex/klotski hrd-games.json: shape=[h,w], position=[row,col]。"""
    c_pos = None
    g_pos = None
    vs, ss = [], []
    for b in blocks:
        h, w = b['shape']
        r, c = b['position']
        if (w, h) == (2, 2):
            c_pos = (r, c)
        elif (w, h) == (2, 1):
            g_pos = (r, c)
        elif (w, h) == (1, 2):
            vs.append((r, c))
        elif (w, h) == (1, 1):
            ss.append((r, c))
        else:
            raise ValueError(f'未知 shape {b}')
    assert c_pos and g_pos and len(vs) == 4 and len(ss) == 4
    pos = [c_pos, g_pos] + sorted(vs) + sorted(ss)
    grid_str_from_pos(pos)  # 自检不重叠、数量正确
    return pos


def pos_from_edward(pieces):
    """EdwardMo31/klotski: [type, col, row]。"""
    mp = {'C': [], 'H': [], 'V': [], 'S': []}
    for t, c, r in pieces:
        mp[t].append((r, c))
    pos = mp['C'] + mp['H'] + sorted(mp['V']) + sorted(mp['S'])
    assert len(pos) == 10
    grid_str_from_pos(pos)
    return pos
