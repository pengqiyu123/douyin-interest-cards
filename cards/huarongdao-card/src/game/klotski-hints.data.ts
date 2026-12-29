/**
 * 经典华容道 K1C1 全局提示表 Base64 数据（运行时拼接桶文件，值与原自动生成单行常量逐字节一致）。
 * 开源说明：原始生成文件为单行 225,936 字符 Base64 常量，为适配纯文本 MCP 上传单次无损传输，
 * 拆分为 6 个 part 模块（每段长度均为 4 的倍数），此处按序拼接还原；不改变任何运行时字节。
 * 重新生成来源：docs/klotski-ref/encode_hints_k1c1.py。
 */
import { HINTS_B64_PART1 } from './klotski-hints.b64.part1'
import { HINTS_B64_PART2 } from './klotski-hints.b64.part2'
import { HINTS_B64_PART3 } from './klotski-hints.b64.part3'
import { HINTS_B64_PART4 } from './klotski-hints.b64.part4'
import { HINTS_B64_PART5 } from './klotski-hints.b64.part5'
import { HINTS_B64_PART6 } from './klotski-hints.b64.part6'

export const HINTS_B64 =
  HINTS_B64_PART1 +
  HINTS_B64_PART2 +
  HINTS_B64_PART3 +
  HINTS_B64_PART4 +
  HINTS_B64_PART5 +
  HINTS_B64_PART6
