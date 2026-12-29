/**
 * 提示表懒加载服务：模块级缓存 Promise，首次点提示或空闲预热时动态 import。
 * 解码失败时清空缓存允许重试，不弹错阻断游戏。
 */
import { decodeHintsK1C1, type HintMove } from './hints-codec'

let cache: Promise<Map<string, HintMove>> | null = null

export function loadHints(): Promise<Map<string, HintMove>> {
  if (cache) return cache
  cache = import('./klotski-hints.data')
    .then((mod) => decodeHintsK1C1(mod.HINTS_B64))
    .catch((err) => {
      cache = null
      throw err
    })
  return cache
}
