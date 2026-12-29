/**
 * 八项奖章纯函数判定（离线测试可测）。
 * 注意：ctx 中的 totalWins / starsByLevel 必须是本次通关结算更新后的值。
 */

export type AchievementId =
  | 'first-win'
  | 'no-undo'
  | 'star3'
  | 'star3-5'
  | 'win-5'
  | 'win-hengdao'
  | 'win-all'
  | 'all-star'

export interface AchievementDef {
  id: AchievementId
  name: string
  desc: string
  seal: string
}

/** 严格沿用预览 HTML 的八项定义与顺序。 */
export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  { id: 'first-win', name: '初出茅庐', desc: '首次通关任意关卡', seal: '印' },
  { id: 'no-undo', name: '一往无前', desc: '本局零悔棋通关任意关', seal: '锋' },
  { id: 'star3', name: '妙手三星', desc: '任意关卡获得三星评价', seal: '★' },
  { id: 'star3-5', name: '五阵全优', desc: '累计 5 个关卡取得三星', seal: '伍' },
  { id: 'win-5', name: '连破五关', desc: '累计曹操脱困 5 次', seal: '捷' },
  { id: 'win-hengdao', name: '名局破阵', desc: '通关 L12 横刀立马', seal: '刀' },
  { id: 'win-all', name: '十二阵全通', desc: '12 关均至少通关一次', seal: '冠' },
  { id: 'all-star', name: '金印宗师', desc: '12 关全部三星', seal: '尊' },
]

export interface AchievementContext {
  /** 本次结算后的累计通关次数 */
  totalWins: number
  /** 本次通关关卡号 1..12 */
  level: number
  /** 本次获得星数 1..3 */
  stars: number
  /** 本局（本关）已使用悔棋次数 */
  undosUsed: number
  /** 本次结算后的各关最佳星数 */
  starsByLevel: Record<string, number>
}

function hasAllLevels(starsByLevel: Record<string, number>, predicate: (s: number) => boolean): boolean {
  for (let n = 1; n <= 12; n += 1) {
    const s = starsByLevel[String(n)] ?? 0
    if (!predicate(s)) return false
  }
  return true
}

/** 计算本次结算后应拥有的全部奖章 id（与 prev 合并去重，保持定义顺序）。 */
export function computeAchievements(
  prevAchievements: string[],
  ctx: AchievementContext,
): string[] {
  const earned = new Set<string>(prevAchievements)

  if (ctx.totalWins >= 1) earned.add('first-win')
  if (ctx.undosUsed === 0) earned.add('no-undo')
  if (ctx.stars === 3) earned.add('star3')

  const threeStarCount = Object.values(ctx.starsByLevel).filter((s) => s >= 3).length
  if (threeStarCount >= 5) earned.add('star3-5')
  if (ctx.totalWins >= 5) earned.add('win-5')
  if (ctx.level === 12) earned.add('win-hengdao')
  if (hasAllLevels(ctx.starsByLevel, (s) => s >= 1)) earned.add('win-all')
  if (hasAllLevels(ctx.starsByLevel, (s) => s === 3)) earned.add('all-star')

  return ACHIEVEMENT_DEFS.filter((d) => earned.has(d.id)).map((d) => d.id)
}
