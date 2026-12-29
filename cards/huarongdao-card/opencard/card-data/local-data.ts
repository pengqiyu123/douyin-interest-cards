import type { CardData } from './types'

/**
 * 卡面随包数据（deployMode=none，不发网络请求）。
 * 棋盘本体由 opencard/src/engine.ts + levels.ts 纯本地渲染，
 * 这里仅满足 resolveCardData 链路与壳层文案要求。
 */
export const localCardData: CardData = {
  contractVersion: '1.0.0',
  displayMode: 'widget',
  views: {
    initial: {
      title: '经典华容道',
      subtitle: '横刀立马 · 81 步名局',
      highlight: '点木牌选落点滑牌，助曹操从华容道口脱困',
    },
    expanded: {
      title: '经典华容道 · 横刀立马',
      body: '4×5 棋盘十枚木牌，点选木牌后点金色圆点滑动；唯一直滑落点单击即可落子。进入完整关卡可挑战 12 关、查看提示与奖章。',
      tags: ['华容道', '滑块解谜', '横刀立马', '国风棋匣'],
    },
  },
  meta: {
    source: 'local',
  },
}
