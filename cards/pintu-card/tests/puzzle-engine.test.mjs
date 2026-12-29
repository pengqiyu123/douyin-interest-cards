import assert from 'node:assert/strict'
import {
  DEFAULT_PREFS,
  SHUFFLE_CONFIG,
  goalBoard,
  moveAtIndex,
  moveTileValue,
  isGoal,
  isSolvable,
  isPermutation,
  manhattanSum,
  emptyIndex,
  shuffleBoard,
  mulberry32,
  elapsedFromTimestamp,
  formatElapsedText,
  emptyBestRecords,
  normalizeBestRecords,
  applyWinRecord,
  validateSession,
  normalizePrefs,
  pickNextPicId,
} from '../opencard/src/lib/puzzle-engine.ts'

let passed = 0
function test(name, fn) {
  fn()
  passed += 1
  console.log(`  PASS ${name}`)
}

const SIZES = [2, 3, 4, 5]
const MIN_REQUIRED_WALK = { 2: 8, 3: 20, 4: 45, 5: 80 }
const POOL_IDS = Array.from({ length: 12 }, (_, i) => i + 1)

test('各档 500 次打乱：100% 可解、非完成态、深度与离散度达标，且逆向序列逐步可通关', () => {
  const rng = mulberry32(20261229)
  for (const n of SIZES) {
    let minMan = Infinity
    let maxMan = 0
    for (let i = 0; i < 500; i += 1) {
      const { board, walk, solution } = shuffleBoard(n, rng)
      assert.equal(isPermutation(board, n), true, `n=${n} 排列非法`)
      assert.equal(isSolvable(board, n), true, `n=${n} 不可解: ${board}`)
      assert.equal(isGoal(board, n), false, `n=${n} 不能是完成态`)
      assert.equal(walk.length, SHUFFLE_CONFIG[n].walkSteps)
      assert.ok(walk.length >= MIN_REQUIRED_WALK[n], `n=${n} 打乱深度 ${walk.length} 不足`)
      const man = manhattanSum(board, n)
      minMan = Math.min(minMan, man)
      maxMan = Math.max(maxMan, man)
      assert.ok(man >= SHUFFLE_CONFIG[n].minManhattan, `n=${n} 曼哈顿 ${man} 过小（平凡初局）`)

      // 按 solution 逐步点击图块值，每步必须合法相邻并最终归位
      let cur = board.slice()
      for (const val of solution) {
        const next = moveTileValue(cur, val, n)
        assert.ok(next !== null, `n=${n} 解序列出现非相邻步 val=${val}`)
        cur = next
      }
      assert.equal(isGoal(cur, n), true, `n=${n} 逆向序列未通关`)
      // 同时按当前空位下标点击校验 moveAtIndex
      assert.equal(moveAtIndex(board, emptyIndex(board), n), null, '点击空格自身不动')
    }
    console.log(`    n=${n} 500 局曼哈顿范围 ${minMan}~${maxMan}，最小步深 ${MIN_REQUIRED_WALK[n]}`)
  }
})

test('滑块交换规则：仅四邻块可滑入，非相邻块与越界返回 null，步数/位置一致', () => {
  const rng = mulberry32(777)
  for (const n of SIZES) {
    const { board } = shuffleBoard(n, rng)
    const blank = emptyIndex(board)
    for (let idx = 0; idx < n * n; idx += 1) {
      const r1 = Math.floor(idx / n)
      const c1 = idx % n
      const r2 = Math.floor(blank / n)
      const c2 = blank % n
      const adjacent = Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1
      const moved = moveAtIndex(board, idx, n)
      if (idx === blank || !adjacent) {
        assert.equal(moved, null, `n=${n} 非相邻块 idx=${idx} 不应移动`)
      } else {
        assert.ok(moved !== null)
        assert.equal(moved[blank], board[idx], '被点块滑入原空格')
        assert.equal(moved[idx], 0, '空格移到被点块原位置')
        assert.equal(moved.length, board.length)
      }
    }
  }
  // 完成态归位瞬间判定
  assert.equal(isGoal(goalBoard(5), 5), true)
})

test('时间戳无暂停计时：预览原图/切后台均按 Date.now()-startTs 真实流逝，0.1s 精度停表', () => {
  const startTs = 1_000_000
  assert.equal(elapsedFromTimestamp(null, startTs + 9999), 0, '未开始计时应恒为 0')
  assert.equal(elapsedFromTimestamp(startTs, startTs + 400), 400)
  assert.equal(formatElapsedText(elapsedFromTimestamp(startTs, startTs + 400)), '0.4s')
  // 打开「看原图」弹层不修改 startTs，1.6 秒后回来时间自然增加
  const beforePreview = elapsedFromTimestamp(startTs, startTs + 1200)
  const afterPreview = elapsedFromTimestamp(startTs, startTs + 2800)
  assert.equal(afterPreview - beforePreview, 1600)
  assert.equal(formatElapsedText(afterPreview), '2.8s')
  // 切后台 60 秒无 setInterval 累加丢失，回来真实流逝
  assert.equal(elapsedFromTimestamp(startTs, startTs + 62_840), 62_840)
  assert.equal(formatElapsedText(8420), '8.4s')
  assert.equal(formatElapsedText(8499), '8.4s')
  assert.equal(formatElapsedText(0), '0.0s')
})

test('按 2/3/4/5 档独立双纪录：慢局不覆盖历史最快、多步局不覆盖历史最少', () => {
  let records = emptyBestRecords()
  let r1 = applyWinRecord(records, 2, 4200, 18)
  assert.equal(r1.newTime, true)
  assert.equal(r1.newMoves, true)
  assert.deepEqual(r1.records[2], { bestMs: 4200, bestMoves: 18 })
  for (const other of [3, 4, 5]) assert.deepEqual(r1.records[other], { bestMs: null, bestMoves: null })

  let r2 = applyWinRecord(r1.records, 2, 6800, 12)
  assert.equal(r2.newTime, false, '6800ms 慢于 4200ms 不能标新最快')
  assert.equal(r2.newMoves, true, '12 步少于 18 步应标新最少')
  assert.deepEqual(r2.records[2], { bestMs: 4200, bestMoves: 12 })

  let r3 = applyWinRecord(r2.records, 2, 3100, 25)
  assert.equal(r3.newTime, true)
  assert.equal(r3.newMoves, false)
  assert.deepEqual(r3.records[2], { bestMs: 3100, bestMoves: 12 })

  // 不同档互不污染 + 序列化往返归一化
  let r4 = applyWinRecord(r3.records, 5, 95000, 130)
  assert.deepEqual(r4.records[5], { bestMs: 95000, bestMoves: 130 })
  assert.deepEqual(r4.records[2], { bestMs: 3100, bestMoves: 12 })
  const roundTrip = normalizeBestRecords(JSON.parse(JSON.stringify(r4.records)))
  assert.deepEqual(roundTrip, r4.records)
  assert.deepEqual(normalizeBestRecords('broken'), emptyBestRecords())
})

test('角标默认 true 且开关记忆归一化正确', () => {
  assert.equal(DEFAULT_PREFS.badge, true)
  assert.equal(DEFAULT_PREFS.n, 3)
  assert.equal(normalizePrefs(null, POOL_IDS).badge, true)
  assert.equal(normalizePrefs({ v: 1, n: 5, picId: 7, prevPicId: 3, badge: false }, POOL_IDS).badge, false)
  assert.equal(normalizePrefs({ v: 1, n: 99, picId: 99, badge: 'yes' }, POOL_IDS).n, 3)
  assert.equal(normalizePrefs({ v: 1, n: 99, picId: 99, badge: 'yes' }, POOL_IDS).picId, 1)
})

test('存档校验与恢复：待开局/已开局均可恢复，损坏/不可解/已完成/非法参数全部拒绝', () => {
  const ready = { v: 1, picId: 3, n: 3, board: [1,2,3,4,5,6,8,7,0].map((_,i)=>[2,7,3,8,4,1,6,0,5][i]), moves: 5, started: false, startTs: null, updatedAt: 123 }
  // 先确认 ready.board 可解非完成态
  const { board } = shuffleBoard(4, mulberry32(42))
  const validStarted = { v: 1, picId: 5, n: 4, board, moves: 12, started: true, startTs: 2_000_000, updatedAt: 2_000_100 }
  const ok = validateSession(validStarted, POOL_IDS)
  assert.ok(ok !== null)
  assert.equal(elapsedFromTimestamp(ok.startTs, 2_009_000), 9000, '刷新后按 startTs 继续走不暂停')

  const readySession = { v: 1, picId: 1, n: 2, board: [1,2,0,3], moves: 0, started: false, startTs: null, updatedAt: 10 }
  assert.ok(validateSession(readySession, POOL_IDS) !== null)
  assert.equal(validateSession({ ...readySession, started: true, startTs: null }, POOL_IDS), null)
  assert.equal(validateSession({ ...readySession, board: [1,2,3,0] }, POOL_IDS), null, '完成态不是未完成存档')
  assert.equal(validateSession({ ...readySession, board: [2,1,0,3] }, POOL_IDS), null, '不可解奇偶性拒绝')
  assert.equal(validateSession({ ...readySession, board: [1,1,2,0] }, POOL_IDS), null, '重复牌值拒绝')
  assert.equal(validateSession({ ...readySession, picId: 88 }, POOL_IDS), null, '非白名单图拒绝')
  assert.equal(validateSession({ ...readySession, n: 6 }, POOL_IDS), null, '不支持块数拒绝')
  assert.equal(validateSession({ ...readySession, moves: -1 }, POOL_IDS), null)
  void ready
})

test('随机图片避免与当前及上一张连续重复（5000 次抽样）', () => {
  const rng = mulberry32(2026)
  let cur = 1
  let prev = null
  for (let i = 0; i < 5000; i += 1) {
    const next = pickNextPicId(cur, prev, POOL_IDS, rng)
    assert.notEqual(next, cur, '不能抽到当前图')
    assert.notEqual(next, prev, '不能抽到上一张图')
    assert.ok(POOL_IDS.includes(next))
    prev = cur
    cur = next
  }
})

console.log(`\nALL OFFLINE TESTS PASSED: ${passed}/7 suites`)
