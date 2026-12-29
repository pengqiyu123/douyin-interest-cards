/**
 * 首屏可交互 TTI 打点（按 first-screen.md 参考实现内联）。
 * ready 由页面在棋盘已同步渲染且可交互时置 true；任何异常都不得阻断主交互。
 */
import { useEffect, useRef, useState } from 'react'
import Taro, { useDidHide, useDidShow, useUnload } from '@tarojs/taro'

export function useActualTti(
  ready: boolean,
  target: 'page' | 'card' = 'page',
  stage = 'content_ready',
): void {
  const pageRef = useRef(Taro.getCurrentInstance().page)
  const sent = useRef(false)
  const shown = useRef(false)
  const [showVersion, setShowVersion] = useState(0)

  useDidShow(() => {
    shown.current = true
    if (target === 'page') sent.current = false
    if (!sent.current) setShowVersion((v) => v + 1)
  })
  useDidHide(() => {
    shown.current = false
  })
  useUnload(() => {
    pageRef.current = null
  })

  useEffect(() => {
    const page = pageRef.current
    if (!shown.current || !ready || sent.current || typeof page?.setData !== 'function') {
      return
    }
    try {
      page.setData({ __lynx_timing_actual_tti: { stage } })
      sent.current = true
    } catch {
      // 观测能力异常不能阻断主交互。
    }
  }, [showVersion, ready, stage])
}
