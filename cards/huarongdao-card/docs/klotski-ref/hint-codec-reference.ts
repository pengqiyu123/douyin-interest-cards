/**
 * 经典华容道提示表 K1C1 纯 TS 解码器（落地页 WebView 可直接运行的参考实现）。
 *
 * 零环境依赖：不使用浏览器 DOM / Node API / atob，Base64 与 LZ77 均为内置实现，
 * 仅使用 ECMAScript 标准内置对象（Map / Uint8Array / DataView / Int8Array）。
 * 语法仅含可擦除类型（type/interface/泛型），兼容 Node 22 原生 type-stripping
 * 与 Taro/WebView 的 TS 编译；禁止 enum / namespace / 参数属性等不可擦除语法。
 *
 * 数据格式与 encode_hints_k1c1.py 严格对应：
 *   外层 K1C1：magic "K1C1" (4B) + uint32 LE bodyLen + LZ77 位流
 *   body：uint32 LE count + 每条记录 [p u8][(10-p) ASCII suffix][from u8][to u8][dist u8]
 *   key = prevKey.slice(0, p) + suffix（首条 p=0）
 *   LZ77：MSB 优先；flag 0 = literal(8bit)；flag 1 = match(offset-1 12bit, length-3 4bit)
 *
 * 返回值约定：
 *   key 为 10 位提示状态键（字符串）；
 *   from / to 是原文件中 from/to 字符的 ASCII 码（例如 '0' -> 48、'a' -> 97），
 *   可用 String.fromCharCode(move.from) 还原为原字符；
 *   dist 为该状态到通关的最少步数（十进制，原文件为 2 位 hex）。
 *
 * 用法：
 *   import { decodeHintsK1C1 } from './hint-codec-reference'
 *   const hints = decodeHintsK1C1(HINTS_K1C1_BASE64) // Map<string, HintMove>
 *   const move = hints.get(stateKey)
 */

export type HintMove = {
  /** 原 from 字符的 ASCII 码（'0'=48 ... 'j'=106） */
  from: number
  /** 原 to 字符的 ASCII 码（'0'=48 ... 'j'=106） */
  to: number
  /** 最少步数（1..93） */
  dist: number
}

const B64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

const B64_LOOKUP: Int8Array = (() => {
  const table = new Int8Array(256)
  table.fill(-1)
  for (let i = 0; i < B64_ALPHABET.length; i += 1) {
    table[B64_ALPHABET.charCodeAt(i)] = i
  }
  return table
})()

/** 纯 JS 标准 Base64 解码（兼容 padding 与空白字符），返回字节数组。 */
export function decodeBase64(input: string): Uint8Array {
  const clean = input.replace(/\s+/g, '')
  const padding = clean.endsWith('=') ? (clean.endsWith('==') ? 2 : 1) : 0
  const outLength = Math.floor((clean.length * 3) / 4) - padding
  const out = new Uint8Array(outLength)
  let outPos = 0

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_LOOKUP[clean.charCodeAt(i)]
    const c1 = B64_LOOKUP[clean.charCodeAt(i + 1)]
    const c2 = B64_LOOKUP[clean.charCodeAt(i + 2)]
    const c3 = B64_LOOKUP[clean.charCodeAt(i + 3)]
    const triple = ((c0 & 63) << 18) | ((c1 & 63) << 12) | ((c2 & 63) << 6) | (c3 & 63)

    out[outPos++] = (triple >> 16) & 0xff
    if (clean[i + 2] !== '=') {
      out[outPos++] = (triple >> 8) & 0xff
    }
    if (clean[i + 3] !== '=') {
      out[outPos++] = triple & 0xff
    }
  }
  return out
}

/** LZ77 位流解码：MSB 优先，按 expectedLength 停止（末字节零填充不影响）。 */
function decodeLz77(input: Uint8Array, expectedLength: number): Uint8Array {
  const output = new Uint8Array(expectedLength)
  let bitPos = 0

  const readBit = (): number => {
    const byte = input[bitPos >> 3]
    const bit = (byte >> (7 - (bitPos & 7))) & 1
    bitPos += 1
    return bit
  }

  const readBits = (width: number): number => {
    let value = 0
    for (let i = 0; i < width; i += 1) {
      value = (value << 1) | readBit()
    }
    return value
  }

  let outPos = 0
  while (outPos < expectedLength) {
    const flag = readBit()
    if (flag === 0) {
      output[outPos] = readBits(8)
      outPos += 1
    } else {
      const offset = readBits(12) + 1
      const length = readBits(4) + 3
      let srcPos = outPos - offset
      for (let i = 0; i < length; i += 1) {
        output[outPos] = output[srcPos]
        outPos += 1
        srcPos += 1
      }
    }
  }
  return output
}

/**
 * 解码 K1C1 Base64 提示表为 Map。
 * @param b64 由 encode_hints_k1c1.py 生成的单行 Base64 字符串
 * @returns key=10 位状态键，value=移动与步数
 */
export function decodeHintsK1C1(b64: string): Map<string, HintMove> {
  const container = decodeBase64(b64)

  if (
    container.length < 8 ||
    container[0] !== 0x4b || // 'K'
    container[1] !== 0x31 || // '1'
    container[2] !== 0x43 || // 'C'
    container[3] !== 0x31 // '1'
  ) {
    throw new Error('klotski hints: invalid K1C1 header')
  }

  const headerView = new DataView(
    container.buffer,
    container.byteOffset,
    container.byteLength,
  )
  const bodyLength = headerView.getUint32(4, true)
  // 压缩流长度必然小于 body，不能用容器长度反推；这里只做防损坏的宽松上界校验。
  if (bodyLength <= 4 || bodyLength > 1024 * 1024) {
    throw new Error('klotski hints: invalid body length')
  }

  const body = decodeLz77(container.subarray(8), bodyLength)
  const bodyView = new DataView(body.buffer, body.byteOffset, body.byteLength)
  const count = bodyView.getUint32(0, true)

  const hints = new Map<string, HintMove>()
  let pos = 4
  let previousKey = ''

  for (let record = 0; record < count; record += 1) {
    const prefixLength = body[pos]
    pos += 1

    const suffixLength = 10 - prefixLength
    let suffix = ''
    for (let i = 0; i < suffixLength; i += 1) {
      suffix += String.fromCharCode(body[pos])
      pos += 1
    }

    const from = body[pos]
    const to = body[pos + 1]
    const dist = body[pos + 2]
    pos += 3

    const key = previousKey.slice(0, prefixLength) + suffix
    previousKey = key
    hints.set(key, { from, to, dist })
  }

  return hints
}
