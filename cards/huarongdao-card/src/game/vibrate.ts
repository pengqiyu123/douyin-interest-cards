/**
 * 振动封装：仅在用户手势同步调用栈内触发；平台不支持 / 模拟器报错时静默降级。
 * 60ms 内最多触发一次，防止连震。
 */
import Taro from '@tarojs/taro'

type VibrateApi = {
  vibrateShort?: (options?: { fail?: (err: unknown) => void }) => void
}

let lastTriggerAt = 0

export function vibrateShort(force = false): void {
  const now = Date.now()
  if (!force && now - lastTriggerAt < 60) return
  lastTriggerAt = now

  try {
    const api = Taro as unknown as VibrateApi
    if (typeof api.vibrateShort !== 'function') return
    api.vibrateShort({
      fail: (err) => {
        console.warn('[klotski] vibrate unavailable', err)
      },
    })
  } catch (err) {
    console.warn('[klotski] vibrate unavailable', err)
  }
}
