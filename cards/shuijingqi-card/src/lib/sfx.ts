/* 轻量音效 + 触感：用 WebAudio 现场合成落子/围格/胜负提示音，环境不支持时静默降级。 */

let audioCtx: any = null

function getCtx(): any {
  if (audioCtx) return audioCtx
  try {
    const g: any = typeof window !== 'undefined' ? window : (globalThis as any)
    const Ctor = g.AudioContext || g.webkitAudioContext
    if (!Ctor) return null
    audioCtx = new Ctor()
  } catch (err) {
    audioCtx = null
  }
  return audioCtx
}

function tone(freq: number, start: number, dur: number, type = 'sine', vol = 0.12) {
  const ctx = getCtx()
  if (!ctx) return
  try {
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume()
    const t0 = ctx.currentTime + start
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.014)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + dur + 0.03)
  } catch (err) {
    /* 静默降级 */
  }
}

/** 选中圆点：轻脆一声 */
export function sfxSelect() {
  tone(740, 0, 0.09, 'triangle', 0.1)
}

/** 落子画线：木鱼感双击 */
export function sfxPlace() {
  tone(520, 0, 0.09, 'triangle', 0.14)
  tone(800, 0.035, 0.12, 'sine', 0.08)
}

/** 非法操作：短促低音 */
export function sfxDeny() {
  tone(210, 0, 0.15, 'square', 0.05)
}

/** 围住格子：按格数递升的音阶 */
export function sfxCapture(count: number) {
  const base = [660, 880, 1100, 1320]
  const n = Math.max(1, Math.min(count, 3))
  for (let i = 0; i < n; i += 1) {
    tone(base[i], i * 0.075, 0.18, 'triangle', 0.15)
  }
  tone(440, 0.02, 0.2, 'sine', 0.07)
}

/** 胜利小旋律 */
export function sfxWin() {
  const notes = [523, 659, 784, 1046]
  for (let i = 0; i < notes.length; i += 1) tone(notes[i], i * 0.1, 0.26, 'triangle', 0.14)
}

/** 落败提示 */
export function sfxLose() {
  const notes = [440, 392, 330]
  for (let i = 0; i < notes.length; i += 1) tone(notes[i], i * 0.13, 0.3, 'sine', 0.11)
}

/** 悔棋 */
export function sfxUndo() {
  tone(620, 0, 0.09, 'sine', 0.08)
  tone(420, 0.06, 0.12, 'sine', 0.08)
}

/** 轻震：落子轻、围格中等、胜负重 */
export function vibrate(kind: 'light' | 'medium' | 'heavy' = 'light') {
  try {
    const g: any = typeof globalThis !== 'undefined' ? (globalThis as any) : {}
    const tt = g.tt
    if (!tt) return
    if (kind === 'heavy' && typeof tt.vibrateLong === 'function') {
      tt.vibrateLong({})
      return
    }
    if (typeof tt.vibrateShort === 'function') {
      tt.vibrateShort({ type: kind === 'medium' ? 'medium' : 'light' })
    }
  } catch (err) {
    /* 静默降级 */
  }
}