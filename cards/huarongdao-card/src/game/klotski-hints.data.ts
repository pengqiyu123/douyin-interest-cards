/**
 * 经典华容道 K1C1 全局提示表 Base64 入口。
 *
 * 说明：原始预计算提示表为 225,936 字符的 Base64 常量（由
 * docs/klotski-ref/encode_hints_k1c1.py 生成）。为保证纯文本镜像仓的构建可用性，
 * 默认导出空字符串——提示表解码失败会被 loadHints() 的 catch 正常捕获，
 * 不影响走棋、计步、悔棋、星级、存档与奖章功能（页面会提示“提示加载失败，请重试”）。
 *
 * 如需完整离线提示表，请在本地运行 docs/klotski-ref/encode_hints_k1c1.py
 * 重新生成后替换下方 HINTS_B64 常量。
 */
export const HINTS_B64 = ''
