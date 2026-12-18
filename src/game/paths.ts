import type { Element } from './types'
export const paths = {
  thermal: {
    label: '调温分流',
    element: '火',
    note: '火焰箭升温，沸点分流耗温清群。火球也可留给热冲击配方。',
    payoff: '燃烬仪式',
    grant: ['沸点分流', '炎幕蒸腾'],
    book: ['火焰箭', '沸点分流', '火球', '炎幕蒸腾'],
  },
  current: {
    label: '蓄电错拍',
    element: '电',
    note: '闪电箭和链式电弧布电；接地回路可推迟即将出手的攻击，其他拍位用来蓄电防御。',
    payoff: '链式电弧',
    grant: ['闪电箭', '接地回路'],
    book: ['闪电箭', '接地回路', '斥力壁垒', '火球'],
  },
  riposte: {
    label: '架势反打',
    element: '力',
    note: '先判断来袭，再架印。完整挡住一段才会反击，安静回合用冲量拳接连环震击。',
    payoff: '连环震击',
    grant: ['冲量拳', '架返印'],
    book: ['架返印', '冲量拳', '斥力壁垒', '火球'],
  },
} satisfies Record<
  string,
  { label: string; element: Element; note: string; payoff: string; grant: string[]; book: string[] }
>
export type PathId = keyof typeof paths
