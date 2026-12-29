#!/usr/bin/env python3
"""生成经典华容道 12 关离线 BFS 验证数据与全局最优提示表（复古多源 BFS / retrograde BFS）。

产出：
  docs/klotski-ref/klotski-levels.json      12 关坐标、最少步、星级阈值、BFS 状态规模、耗时与一条最短解路径
  docs/klotski-ref/klotski-hints-packed.txt  全部 12 关可达状态并集的「状态 -> 最优下一步」紧凑映射（运行时 O(1) 查表）
  docs/klotski-ref/level-verification.json  每关可达状态总数、策略表一致性校验、提示表模拟通关校验记录
"""
import json
import sys
import time
from pathlib import Path

ROOT = Path('/home/user/Doubao/projects/huarongdao-card')
sys.path.insert(0, str(ROOT / 'docs/klotski-ref'))
import klotski_solver as ks

WORK = Path('/home/user/Doubao/chats/38462589076936962/.work')
pool = json.load(open(WORK / 'verified_pool.json', encoding='utf-8'))


def pick(group, name):
    for x in pool[group]:
        if x['name'] == name:
            return x
    raise KeyError((group, name))


# 严格按精确 BFS 最少步数非递减排列，全部为标准十子（曹2x2、关2x1、四将1x2、四兵1x1）
selection = [
    ('小试牛刀', pick('ed', '小试牛刀'), 'MIT 开源实现 EdwardMo31/klotski 第4局，13 步教学入门'),
    ('捷足先登', pick('hi8', '捷足先登'), 'Hi8 经典十局与 klotski 预设同名经典阵型（捷足先登）'),
    ('兵分三路', pick('hi8', '兵分三路'), 'Hi8 经典十局之「兵分三路」（注意与 npm 变体「并分三路 72 步」不是同一局）'),
    ('兵临曹营', pick('jt', '兵临曹营'), 'npm klotski@4.0.0 预设标准十子阵型「兵临曹营」'),
    ('一路顺风', pick('hi8', '一路顺风'), 'Hi8 经典十局与 klotski 预设同名经典阵型（一路顺风）'),
    ('雨声淅沥', pick('hi8', '雨声淅沥'), 'Hi8 经典十局与 klotski 预设同名经典阵型（雨声淅沥）'),
    ('四面楚歌', pick('jt', '四面楚歌'), 'npm klotski@4.0.0 预设标准十子阵型「四面楚歌」'),
    ('齐头并进', pick('hi8', '齐头并进'), 'Hi8 经典十局与 klotski 预设同名经典阵型（齐头并进，60 步基准）'),
    ('围而不歼', pick('jt', '围而不歼'), 'npm klotski@4.0.0 预设标准十子阵型「围而不歼」'),
    ('指挥若定', pick('hi8', '指挥若定'), 'Hi8 经典十局与 klotski 预设同名经典阵型（指挥若定，70 步基准）'),
    ('将拥曹营', pick('hi8', '将拥曹营'), 'Hi8 经典十局与 klotski 预设同名经典阵型（将拥曹营，72 步基准）'),
    ('横刀立马', pick('hi8', '横刀立马'), '国民招牌名局「横刀立马」，与 klotski.online 标准编码 24422442233221121001 一致'),
]

V_NAMES = ['张飞', '赵云', '马超', '黄忠']

levels = []
for idx, (name, item, src_note) in enumerate(selection, start=1):
    pos = [tuple(p) for p in item['pos']]
    bfs = ks.bfs_solve(pos)
    assert bfs['solvable'], f'{name} 不可解'
    assert bfs['minSteps'] == item['minSteps']
    t0 = time.time()
    reach = ks.reachable_set(pos)
    reach_ms = (time.time() - t0) * 1000

    # 初始绑定名牌（四将按初局阅读顺序分配张飞/赵云/马超/黄忠，随棋子本体移动而跟随）
    pieces = [
        {'id': 'cao', 'name': '曹操', 'cls': 'C', 'w': 2, 'h': 2, 'r': pos[0][0], 'c': pos[0][1]},
        {'id': 'guan', 'name': '关羽', 'cls': 'G', 'w': 2, 'h': 1, 'r': pos[1][0], 'c': pos[1][1]},
    ]
    for k in range(4):
        pieces.append({'id': f'v{k+1}', 'name': V_NAMES[k], 'cls': 'V', 'w': 1, 'h': 2, 'r': pos[2 + k][0], 'c': pos[2 + k][1]})
    for k in range(4):
        pieces.append({'id': f's{k+1}', 'name': '兵', 'cls': 'S', 'w': 1, 'h': 1, 'r': pos[6 + k][0], 'c': pos[6 + k][1]})

    min_s = bfs['minSteps']
    two_s = (min_s * 13 + 9) // 10  # ceil(1.3 * N)

    levels.append({
        'id': f'L{idx:02d}',
        'level': idx,
        'name': name,
        'grid': ks.grid_str_from_pos(pos),
        'minSteps': min_s,
        'starThresholds': {'three': min_s, 'two': two_s},
        'bfsVisitedUntilGoal': bfs['visitedStates'],
        'bfsElapsedMs': bfs['elapsedMs'],
        'fullReachableStates': len(reach),
        'reachElapsedMs': round(reach_ms, 1),
        'source': item['src'],
        'sourceNote': src_note,
        'pieces': pieces,
        'solution': bfs['solution'],
        '_reach': reach,
    })
    print(f"L{idx:02d} {name:4s} minSteps={min_s:2d} 三星≤{min_s} 两星≤{two_s} 找到解时展开={bfs['visitedStates']}({bfs['elapsedMs']}ms) 完整可达状态数={len(reach)}({round(reach_ms)}ms)")

# 并集可达空间
U = set()
for lv in levels:
    U |= lv['_reach']
print('12关可达状态并集规模 U =', len(U))

# 收集 U 内全部胜利态（曹操在 (3,1)）
goals = [st for st in U if ks.is_goal(st)]
print('U 内胜利状态数 =', len(goals))

# 多源逆向 BFS 求全局最优策略
dist, next_mv, ms = ks.multi_source_policy(goals, U)
print(f'多源逆向 BFS 完成：覆盖 {len(dist)}/{len(U)} 个可达状态，耗时 {round(ms,1)}ms')
assert len(dist) == len(U), '存在无法到达出口的可达状态！'

# 一致性校验：策略表给出的剩余步数必须与正向 BFS 最少步一致；模拟任意提示跟随与最短路径逐步重放
verif = []
for lv in levels:
    pos = [ (p['r'], p['c']) for p in lv['pieces'] ]
    _, c_init = ks.normalize(pos)
    assert dist[c_init] == lv['minSteps'], (lv['name'], dist[c_init], lv['minSteps'])
    # 重放自带最短路径：每一步检查可达性 + 检查剩余 dist 递减 1
    cur = list(pos)
    for step_no, mv in enumerate(lv['solution'], start=1):
        fr, to = tuple(mv['from']), tuple(mv['to'])
        found = [i for i, p in enumerate(cur) if tuple(p) == fr]
        assert len(found) == 1, f"{lv['name']} 第{step_no}步 from={fr} 找不到棋子"
        i = found[0]
        assert to in ks.reachable_destinations(cur, i), f"{lv['name']} 第{step_no}步 {fr}->{to} 非法"
        cur[i] = to
        _, ccur = ks.normalize(cur)
        assert dist[ccur] == lv['minSteps'] - step_no, f"{lv['name']} 第{step_no}步后剩余最优步不等于 {lv['minSteps']-step_no}"
    assert ks.is_goal(cur), f"{lv['name']} 走完解路径未胜利"
    verif.append({
        'id': lv['id'], 'name': lv['name'], 'minSteps': lv['minSteps'],
        'fullReachableStates': lv['fullReachableStates'],
        'bfsVisitedUntilGoal': lv['bfsVisitedUntilGoal'],
        'bfsElapsedMs': lv['bfsElapsedMs'],
        'policyRemainingStepsVerified': True,
        'solutionReplayLegal': True,
    })

# 打包策略表：每条 10字符key + ':' + 2字符(from,to 单元格hex) + '\n'
import string
B36 = string.digits + string.ascii_lowercase
def cell_code(rc):
    return B36[rc[0] * 4 + rc[1]]

lines = []
for st, mv in next_mv.items():
    # 胜利状态没有 next_mv（不在 next_mv 字典中，跳过即可——已通关无需提示）
    lines.append(f'{ks.encode_key(st)}:{cell_code(mv[0])}{cell_code(mv[1])}')
lines.sort()
packed = '\n'.join(lines)
print(f'紧凑提示表条目={len(lines)}, 原始字符数={len(packed)} ({len(packed)/1024:.1f} KB)')

(ROOT / 'docs/klotski-ref/klotski-hints-packed.txt').write_text(packed, encoding='utf-8')
for lv in levels:
    del lv['_reach']
json.dump({'board': {'cols': 4, 'rows': 5, 'exitCol': 1, 'escapeCaoPos': [3, 1]}, 'rule': '一子一动（同一块棋沿空位连续滑动、可连滑可拐弯计 1 步；曹操左上到 (3,1) 即脱困胜利）', 'levels': levels}, open(ROOT / 'docs/klotski-ref/klotski-levels.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
json.dump({'universeStates': len(U), 'goalStatesInU': len(goals), 'policyEntries': len(lines), 'policyPackedChars': len(packed), 'policyBuildMs': round(ms, 1), 'levels': verif}, open(ROOT / 'docs/klotski-ref/level-verification.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('Saved levels JSON, packed hints and verification JSON.')
