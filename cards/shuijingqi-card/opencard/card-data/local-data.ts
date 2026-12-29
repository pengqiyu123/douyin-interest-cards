import type { CardData } from './types'

export const localCardData: CardData = {
  contractVersion: '1.0.0',
  displayMode: 'card',
  views: {
    initial: {
      title: '水井棋',
      subtitle: '点子连线围线棋',
      highlight: '点击相邻圆点连线，围住格子得分',
    },
    expanded: {
      title: '完整对局',
      body: '支持AI对战、双人对战和十关闯关；围住格子继续行动，占满后比分高者胜。',
      tags: ['AI对战', '双人对战', '闯关模式', '悔棋提示'],
    },
  },
  meta: {
    source: 'local',
  },
}
