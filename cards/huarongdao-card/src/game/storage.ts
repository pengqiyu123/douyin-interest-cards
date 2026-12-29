/**
 * 本地存档：固定键 klotski_save_v1。
 * 全部 Taro Storage 调用 try/catch + 版本校验，损坏时回退内存默认态。
 */
import Taro from '@tarojs/taro'

export const SAVE_KEY = 'klotski_save_v1'
export const SAVE_VERSION = 1

export interface SaveData {
  v: 1
  unlocked: number
  starsByLevel: Record<string, number>
  bestSteps: Record<string, number>
  totalWins: number
  achievements: string[]
  vibrateOn: boolean
}

export function createDefaultSave(): SaveData {
  return {
    v: 1,
    unlocked: 1,
    starsByLevel: {},
    bestSteps: {},
    totalWins: 0,
    achievements: [],
    vibrateOn: true,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalize(raw: unknown): SaveData | null {
  if (!isRecord(raw) || raw.v !== SAVE_VERSION) return null
  const fallback = createDefaultSave()

  const unlockedNum = Number(raw.unlocked)
  const unlocked =
    Number.isInteger(unlockedNum) && unlockedNum >= 1 && unlockedNum <= 11
      ? unlockedNum
      : fallback.unlocked

  const starsByLevel: Record<string, number> = {}
  if (isRecord(raw.starsByLevel)) {
    for (const [k, v] of Object.entries(raw.starsByLevel)) {
      const n = Number(k)
      const s = Number(v)
      if (n >= 1 && n <= 12 && Number.isInteger(s) && s >= 1 && s <= 3) {
        starsByLevel[String(n)] = s
      }
    }
  }

  const bestSteps: Record<string, number> = {}
  if (isRecord(raw.bestSteps)) {
    for (const [k, v] of Object.entries(raw.bestSteps)) {
      const n = Number(k)
      const steps = Number(v)
      if (n >= 1 && n <= 12 && Number.isInteger(steps) && steps > 0) {
        bestSteps[String(n)] = steps
      }
    }
  }

  const totalWinsNum = Number(raw.totalWins)
  const totalWins =
    Number.isInteger(totalWinsNum) && totalWinsNum >= 0 ? totalWinsNum : 0

  const achievements = Array.isArray(raw.achievements)
    ? raw.achievements.filter((x): x is string => typeof x === 'string')
    : []

  const vibrateOn = typeof raw.vibrateOn === 'boolean' ? raw.vibrateOn : true

  return {
    v: 1,
    unlocked,
    starsByLevel,
    bestSteps,
    totalWins,
    achievements,
    vibrateOn,
  }
}

/** 同步读取一次；任何异常 / 损坏都回退默认内存态（不抛错）。 */
export function loadSave(): SaveData {
  try {
    const raw = Taro.getStorageSync(SAVE_KEY)
    if (raw === '' || raw === null || raw === undefined) return createDefaultSave()
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    const normalized = normalize(parsed)
    if (!normalized) {
      console.warn('[klotski] save invalid, fallback to memory defaults')
      return createDefaultSave()
    }
    return normalized
  } catch (err) {
    console.warn('[klotski] load save failed, fallback to memory defaults', err)
    return createDefaultSave()
  }
}

/** 立即写盘；失败仅告警，不阻断游戏。 */
export function saveSave(data: SaveData): boolean {
  try {
    Taro.setStorageSync(SAVE_KEY, JSON.stringify(data))
    return true
  } catch (err) {
    console.warn('[klotski] save failed', err)
    return false
  }
}

/** 重置进度：清空解锁 / 成绩 / 奖章，但保留震动偏好。 */
export function resetProgressKeepVibrate(prev: SaveData): SaveData {
  return {
    ...createDefaultSave(),
    vibrateOn: prev.vibrateOn,
  }
}
