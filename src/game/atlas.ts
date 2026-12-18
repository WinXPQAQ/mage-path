import type { Element, MapNode, RegionView } from './types'
import { attack, enemy, guard, type Enemy, type Intent } from './combat'
export interface Biome {
  name: string
  element: Element
  law: string
  terrain: string
  monsters: [string, string, string]
  sovereign: string
  tell: string
  event: string
  relic: string
  fork: string
  clue: string
}
export function rng(seed: number) {
  let n = seed >>> 0
  return () => {
    n += 0x6d2b79f5
    let x = Math.imul(n ^ (n >>> 15), 1 | n)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
export function shuffle<T>(items: T[], random: () => number) {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export interface Site {
  id: string
  kind: MapNode['kind']
  x: number
  y: number
  links: string[]
  variant: number
}
export interface DetourChallenge {
  nodeId: string
  element: Element
  materials: [string, string]
}
export interface ExamChallenge {
  nodeId: string
  prize: string
  extraIntentName: string
  extraIntentDamage: number
}
export interface Floor {
  theme: number
  echo: number
  sites: Site[]
  pocket: Site[]
  visited: string[]
  at: string
  portal: string
  detour?: DetourChallenge
  exam?: ExamChallenge
}
const routeKinds = ['battle', 'elite', 'camp', 'event'] as const
const routeMin = [4, 1, 2, 2], routeMax = [7, 4, 4, 4]
function mainRows(level: number, roll: () => number): Site['kind'][][] {
  const pattern: Site['kind'][][] = [
    ['battle','battle','battle'], ['battle','battle','event'], ['battle','event','event'],
    ['camp','battle','event'], ['elite','battle','event'], ['camp','rift','battle'],
    ['elite','battle','event'], ['camp','event',level === 1 ? 'battle' : 'rift'],
    ['elite','battle','battle'], ['battle','event',level >= 2 ? 'elite' : 'battle'],
  ]
  // Balance the three guaranteed lanes before adding optional forks.
  for (;;) {
    const rows = pattern.map(row => shuffle(row, roll))
    const valid = [0,1,2].every(col => routeKinds.every((kind, k) => {
      const count = rows.filter(row => row[col] === kind || (kind === 'event' && row[col] === 'rift')).length + Number(kind === 'camp')
      return count >= routeMin[k] && count <= routeMax[k]
    }))
    if (valid) return [...rows, ['camp','camp'], ['boss']]
  }
}
function balancedRoutes(rows: Site[][]) {
  for (const [k, kind] of routeKinds.entries()) {
    const bounds = new Map<string, [number, number]>()
    for (const row of rows) for (const site of row) {
      const [lo, hi] = bounds.get(site.id) ?? [0,0]
      const add = Number(site.kind === kind || (kind === 'event' && site.kind === 'rift'))
      if (!site.links.length && (lo < routeMin[k] || hi > routeMax[k])) return false
      for (const id of site.links) {
        const old = bounds.get(id)
        bounds.set(id, [Math.min(old?.[0] ?? Infinity, lo + add), Math.max(old?.[1] ?? -Infinity, hi + add)])
      }
    }
  }
  return true
}
export function makeFloorSites(level: number, roll: () => number, pocket = false): Site[] {
  const layers: Site['kind'][][] = pocket ? [['event'], ['battle', 'elite'], ['camp']] : mainRows(level, roll)
  const rows = layers.map((kinds, r) =>
    kinds.map((kind, i) => ({
      id: (pocket ? 'p' : 's') + r + '-' + i,
      kind,
      y: r / (layers.length - 1),
      x: kinds.length === 1 ? 0.5 : (i + 0.5) / kinds.length + (roll() - 0.5) * 0.08,
      links: [] as string[],
      variant: Math.floor(roll() * 65536),
    })),
  )
  for (let r = 0; r < rows.length - 1; r++) {
    const next = rows[r + 1]
    for (const [i, node] of rows[r].entries()) node.links = [next[Math.min(i, next.length - 1)].id]
    if (rows[r].length === 1) rows[r][0].links = next.map((n) => n.id)
  }
  if (!pocket) {
    // Add adjacent forks only while every complete main route retains its encounter budget.
    for (let row = 0; row < 10; row++) {
      for (const i of shuffle([0, 1, 2], roll)) {
        const j = i + (i === 0 ? 1 : i === 2 ? -1 : roll() < 0.5 ? -1 : 1)
        const from = rows[row][i],
          to = rows[row + 1][j]
        if (!to || from.links.includes(to.id)) continue
        from.links.push(to.id)
        if (!balancedRoutes(rows)) from.links.pop()
      }
    }
  }
  return rows.flat()
}
export function reachableSites(sites: Site[]): Site[] {
  const byId = new Map(sites.map((s) => [s.id, s]))
  const seen = new Set<string>()
  const queue: Site[] = sites.filter((s) => s.y === 0)
  for (const s of queue) seen.add(s.id)
  for (let i = 0; i < queue.length; i++) {
    for (const nextId of queue[i].links) {
      const next = byId.get(nextId)
      if (next && !seen.has(next.id)) {
        seen.add(next.id)
        queue.push(next)
      }
    }
  }
  return queue
}
export function makeAtlas(seed: number, themes: Biome[]): Floor[] {
  const roll = rng(seed),
    pick = shuffle(
      themes.map((_, i) => i),
      roll,
    )
  const main = pick.slice(0, 3),
    outer = pick.slice(3)
  const partners: Record<Element, string> = {
    火: '冰电光重风蚀',
    冰: '火电蚀',
    电: '冰火光',
    魔: '光',
    力: '重',
    光: '火魔电',
    重: '火力蚀',
    风: '火蚀',
    蚀: '风火冰重',
  }
  // 从不同外域中选择三个。至少两层有配方搭档时，第三层仍可出现异质组合。
  const fits = (i: number, other: number) => partners[themes[main[i]].element].includes(themes[other].element)
  const matching: number[][] = []
  for (const a of outer)
    for (const b of outer)
      for (const c of outer) {
        if (
          a !== b &&
          a !== c &&
          b !== c &&
          Number(fits(0, a)) + Number(fits(1, b)) + Number(fits(2, c)) >= 2
        )
          matching.push([a, b, c])
      }
  const echoes = matching.length ? matching[Math.floor(roll() * matching.length)] : outer
  return main.map((theme, level) => {
    const echo = echoes[level]
    return {
      theme,
      echo,
      sites: makeFloorSites(level + 1, roll, false),
      pocket: makeFloorSites(level + 1, roll, true),
      visited: [],
      at: '',
      portal: '',
    }
  })
}
export const regionView = (d: Biome, level: number): RegionView => ({
  name: d.name,
  element: d.element,
  law: d.law,
  level,
})
export function accessible(f: Floor, pocket: boolean) {
  const all = pocket ? f.pocket : f.sites
  return f.at ? (all.find((x) => x.id === f.at)?.links ?? []) : all.filter((n) => n.y === 0).map((n) => n.id)
}
export function training(): Enemy[] {
  const slime = enemy('凝胶史莱姆', 'slime', 34, [
    [
      attack('猛扑', 7),
      guard('凝胶护体', 4),
      { kind: 'heal', name: '再生术', value: 6, element: '魔', tier: '术' },
    ],
    [attack('弹跳', 5), guard('收缩', 3)],
  ])
  slime.hp = 28
  return [slime]
}
export function makeTutorialFloor(): Floor {
  return {
    theme: 0, echo: 0, at: '', portal: '', visited: [], pocket: [],
    sites: [
      { id: 't0', kind: 'battle', x: 0.46, y: 0, links: ['t1'], variant: 1 },
      { id: 't1', kind: 'camp', x: 0.56, y: 1 / 3, links: ['t2'], variant: 2 },
      { id: 't2', kind: 'elite', x: 0.45, y: 2 / 3, links: ['t3'], variant: 3 },
      { id: 't3', kind: 'battle', x: 0.50, y: 1, links: [], variant: 4 },
    ],
  }
}
const tutorialHeat = (): Intent => ({ kind: 'charge', name: '蓄温', value: 0, element: '火', tier: '咒', trait: 'heat' })
export function tutorialGroup(): Enemy[] {
  return [
    enemy('熔核锻造者', 'golem', 37, [
      [attack('熔铁重锤', 15), attack('铁砧压击', 14)],
      [{ ...guard('铸甲蓄锤', 4), trait: 'windup' }, attack('熔铁重锤', 15)],
    ]),
    enemy('火焰小鬼', 'wisp', 19, [
      [tutorialHeat(), guard('火纹护体', 2), attack('火花弹', 5, '火')],
      [attack('火花弹', 6, '火')],
    ]),
  ]
}
export function tutorialCounter(): Enemy[] {
  return [
    enemy('铜石守卫', 'golem', 42, [
      [guard('石臂合防', 6), attack('重锤', 9)],
      [attack('重锤', 8), guard('石臂合防', 5)],
    ]),
    enemy('火焰小鬼', 'wisp', 24, [
      [attack('爆裂火球', 10, '火'), tutorialHeat()],
      [attack('火花弹', 6, '火'), tutorialHeat()],
    ]),
  ]
}
const PHASE3_ELEMENTS: Element[] = ['火', '魔', '重', '力', '风', '电', '冰', '光', '蚀']
function soloElitePattern(el: '火' | '魔' | '重' | '力' | '风' | '电' | '冰' | '蚀', l: number): Intent[][] {
  const grow = l - 1
  const a = (n: string, v: number, elem?: Element, h = 1, trait?: Intent['trait']): Intent => ({
    ...attack(n, v + grow * (h > 1 ? 2 : 3), elem, h),
    trait,
  })
  const g = (n: string, v: number, elem?: Element): Intent => ({
    ...guard(n, v + 3 * grow),
    tier: elem ? '术' : '物理',
    element: elem,
  })
  if (el === '蚀') {
    return [
      [a('剧毒酸涌', 6, '蚀', 1, 'shatter'), g('粘液厚膜', 7, '蚀')],
      [a('蚀液连喷', 4, '蚀', 2), { name: '酸囊膨大', kind: 'charge', value: 1, element: '蚀', tier: '术' }],
      [g('粘液厚膜', 6, '蚀'), a('腐沼压顶', 9, '蚀')],
    ]
  }
  if (el === '火') {
    const hammer = (): Intent => ({
      name: '白热熔锤',
      kind: 'attack',
      value: 10 + grow * 3,
      hits: 1,
      element: '火',
      tier: '式',
      trait: 'white_hot',
    })
    return [
      [{ name: '鼓风熔炉', kind: 'charge', value: 0, element: '火', tier: '咒', trait: 'heat' }, a('炉心火花', 5, '火'), hammer()],
      [g('焦铁护壳', 7), { name: '鼓风熔炉', kind: 'charge', value: 1, element: '火', tier: '术', trait: 'heat' }, hammer()],
      [a('炉渣重击', 8), hammer()],
    ]
  }
  if (el === '魔') {
    return [
      [a('折页飞刃', 6, '魔'), g('墨幕护页', 6, '魔')],
      [a('断章抽击', 5, '魔'), a('墨点连射', 3, '魔', 2)],
      [g('装订护封', 7, '魔'), a('钢笔直刺', 8)],
    ]
  }
  if (el === '力') {
    const heavy = (base: number): Intent => ({
      ...attack('右斧断岳', base + grow * 3),
      trait: 'axe_heavy',
    })
    return [
      [a('左斧轻劈', 6, undefined, 1, 'axe_light'), heavy(11)],
      [g('架斧蓄势', 6), a('左斧轻劈', 7, undefined, 1, 'axe_light'), heavy(12)],
      [a('左斧轻劈', 7, undefined, 1, 'axe_light'), heavy(13), { name: '战意沸腾', kind: 'charge', value: 1, tier: '物理' }],
    ]
  }
  if (el === '风') {
    return [
      [a('疾风试探', l === 1 ? 4 : 5, '风'), a('风暴回旋', l === 1 ? 3 : 4, '风', 2), g('风障收翼', 5, '风')],
      [a('裂风俯冲', 7), a('狂风骤刃', 5, '风', 2), a('追风收势', 6, '风')],
      [g('风墙聚势', 6, '风'), a('呼啸突袭', 7, '风'), a('风暴回旋', 5, '风', 2)],
    ]
  }
  if (el === '电') {
    const storm = (base: number): Intent => ({
      name: '过载磁暴',
      kind: 'attack',
      value: base + grow * 2,
      hits: 2,
      element: '电',
      tier: '式',
      trait: 'mag_storm',
    })
    return [
      [a('高压电弧', 6, '电'), g('铜壳蓄容', 6), a('静电磁链', 5, '电')],
      [a('杂散电弧', 4, '电'), storm(5)],
      [a('静电磁链', 6, '电'), a('高压电弧', 7, '电'), g('铜壳蓄容', 7)],
      [a('杂散电弧', 5, '电'), storm(6)],
    ]
  }
  if (el === '冰') {
    return [
      [a('寒骨飞矛', 6, '冰', 1, 'frost_empowered'), g('冰骸织甲', 6, '冰')],
      [{ name: '霜降凝结', kind: 'charge', value: 0, element: '冰', tier: '咒', trait: 'cold' }, a('碎冰穿刺', 7, '冰', 1, 'frost_empowered')],
      [a('寒骨飞矛', 5, '冰', 2, 'frost_empowered'), g('冰骸织甲', 7, '冰')],
    ]
  }
  return [
    [g('铜壳闭防', 6), { name: '沉眠卸甲', kind: 'charge', value: 0, tier: '物理', trait: 'shed' }, a('石肘轻砸', 6)],
    [a('重石扫击', 7), g('铜壳闭防', 7), { name: '沉眠卸甲', kind: 'charge', value: 0, tier: '物理', trait: 'shed' }],
  ]
}
export function encounter(d: Biome, l: number, site: Site): Enemy[] {
  const r = rng(site.variant),
    boss = site.kind === 'boss',
    elite = site.kind === 'elite',
    isP3 = PHASE3_ELEMENTS.includes(d.element)
  if (elite && isP3) {
    if (d.element === '光') {
      const grow = l - 1
      const a = (n: string, v: number, elem?: Element, h = 1, trait?: Intent['trait']): Intent => ({
        ...attack(n, v + grow * 2, elem, h),
        trait,
      })
      const g = (n: string, v: number, elem?: Element, ally = false): Intent => ({
        ...guard(n, v + 2 * grow),
        tier: elem ? '术' : '物理',
        element: elem,
        ally,
      })
      const offTwin = enemy('辉镜使', 'golem', [38, 82, 144][l - 1], [
        [a('辉光斩', 5, '光'), a('双镜流光', 3, '光', 2)],
        [g('折光步', 5, '光'), a('耀斑裂光', 7, '光')],
      ])
      offTwin.formal = true
      offTwin.elite = true
      offTwin.eliteKind = 'twins'
      offTwin.plaque = '同轮碎镜，否则复生'
      offTwin.status['剩余复生'] = 2
      const guardTwin = enemy('棱镜使', 'golem', [40, 86, 150][l - 1], [
        [g('镜盾护持', 6, '光', true), a('折光微刺', 4, '光')],
        [{ name: '镜光共鸣', kind: 'heal', value: 6 + grow * 3, element: '光', tier: '术', ally: true }, g('棱镜壁障', 6, '光')],
      ])
      guardTwin.formal = true
      guardTwin.elite = true
      guardTwin.eliteKind = 'twins'
      guardTwin.plaque = '同轮碎镜，否则复生'
      guardTwin.status['剩余复生'] = 2
      return [offTwin, guardTwin]
    }
    const el = d.element as '火' | '魔' | '重' | '力' | '风' | '电' | '冰' | '蚀'
    const meta = {
      火: { name: '熔核锻造者', hp: [76, 162, 285][l - 1], plaque: '白热降温，锤落空', eliteKind: 'furnace' as const },
      魔: { name: '裂页抄写员', hp: [70, 152, 265][l - 1], plaque: '上轮首牌，今轮墨弹', eliteKind: 'scribe' as const },
      重: { name: '铜石守卫', hp: [84, 176, 304][l - 1], plaque: '失血四分之一苏醒', eliteKind: 'sentinel' as const },
      力: { name: '双斧狂战士', hp: [76, 162, 282][l - 1], plaque: '双斧夹击，挡一破二', eliteKind: 'berserker' as const },
      风: { name: '风暴长姊', hp: [68, 148, 258][l - 1], plaque: '漏挡，下招抢拍', eliteKind: 'tempest' as const },
      电: { name: '超频线圈魔像', hp: [78, 166, 290][l - 1], plaque: '破甲断电，磁暴反噬', eliteKind: 'coil' as const },
      冰: { name: '冰骸编织者', hp: [74, 158, 276][l - 1], plaque: '冻末页，解冻迟一拍', eliteKind: 'weaver' as const },
      蚀: { name: '剧毒母泥', hp: [76, 164, 286][l - 1], plaque: '低于半血，轮末分裂', eliteKind: 'mother' as const },
    }[el]
    const scaledHp = Math.round(meta.hp * [1, 1.25, 1.35][l - 1])
    const e = enemy(meta.name, 'golem', scaledHp, soloElitePattern(el, l))
    e.formal = true
    e.elite = true
    e.eliteKind = meta.eliteKind
    e.plaque = meta.plaque
    if (meta.eliteKind === 'sentinel') e.wakeThreshold = Math.ceil(e.maxHp * 0.25)
    return [e]
  }
  const count = boss
    ? 1
    : elite
      ? Math.min(3, l + 1)
      : isP3
        ? l === 1
          ? r() < 0.5
            ? 1
            : 2
          : r() < 0.35
            ? 1
            : 2
        : l === 1
          ? r() < 0.5
            ? 1
            : 2
          : Math.min(l === 2 && site.y === 0 ? 2 : 3, l + Number(r() > 0.6))
  const hpPool = (boss ? [150, 400, 720] : elite ? [100, 220, 375] : [45, 175, 340])[l - 1]
  const seats = shuffle([0, 1, 2], r)
  return Array.from({ length: count }, (_, i) => {
    const role = seats[i],
      name = boss ? d.sovereign : d.monsters[role],
      hp = Math.round(hpPool * (site.kind === 'battle' ? .78 + .36 * site.y : 1) * (count === 1 ? 1 : i === 0 ? 0.43 : count === 2 ? 0.57 : 0.285))
    const script = boss ? bossPattern(d, l) : stagger(creaturePattern(name, d, l), i, count, name === '疾风隼妖')
    if (elite && i === 0) {
      const title: Record<Element, string> = {
        火: '熔核锻造者',
        冰: '冰骸编织者',
        电: '超频线圈魔像',
        魔: '裂页抄写员',
        力: '双斧狂战士',
        光: '双生镜使',
        重: '铜石守卫',
        风: '风暴长姊',
        蚀: '剧毒母泥',
      }
      const e = enemy(title[d.element], 'golem', hp, script)
      e.formal = true
      e.elite = true
      const unique: Record<Element, Intent> = {
        火: { name: '鼓风升温', kind: 'charge', value: 1, trait: 'heat', element: '火', tier: '式' },
        冰: { name: '编织冰甲', kind: 'block', value: 6 + l, ally: true, element: '冰', tier: '式' },
        电: { name: '过载充能', kind: 'charge', value: 1, trait: 'debt', element: '电', tier: '式' },
        魔: { name: '重抄页序', kind: 'charge', value: 1, trait: 'turn', element: '魔', tier: '式' },
        力: attack('交叉双斧', 2 + l, undefined, 2),
        光: { name: '折光镜面', kind: 'charge', value: 0, trait: 'mirror', element: '光', tier: '式' },
        重: { ...attack('盾沿碾压', 3 + l), trait: 'bash' },
        风: { name: '疾风号令', kind: 'charge', value: 2, ally: true, element: '风', tier: '式' },
        蚀: { name: '母巢再生', kind: 'heal', value: 6 + l, ally: true, element: '蚀', tier: '式' },
      }
      e.script[1] = [...e.script[1], unique[d.element]]
      return e
    }
    const foe = enemy(name, boss ? 'boss' : role === 0 ? 'golem' : role === 1 ? 'wisp' : 'beast', hp, script)
    foe.formal = true
    return foe
  })
}
export const bossTells: Record<Element, string> = {
  火: '烈焰风暴受场温影响；降温削伤，反制可截断火术。',
  冰: '冰壁挡住正面命中；先穿挡或破壁，再迎接寒潮。',
  电: '线圈先充能后释放双脉冲；反制或冻结脉冲。',
  魔: '书库的主要杀招都是法术；物理摆锤仍会穿过反制。',
  力: '铁冠重击是【物理】招式；用格挡承伤，靠内伤反击。',
  光: '审判光矛穿格挡；保留魔盾，或插入法术反制。',
  重: '巨像把重锤压在队尾；中途有两拍准备防御或抢杀。',
  风: '风刃分多段结算；破盾后裸吃的第二段最危险。',
  蚀: '黏王在攻击后吞噬再生；把禁疗排在它回血前。',
}
function bossPattern(d: Biome, l: number): Intent[][] {
  const a = (n: string, v: number, el?: Element, h = 1) => attack(n, v + l * 2 + (h === 1 ? l - 1 : 0), el, h)
  const g = (n: string, v: number, el?: Element): Intent => ({
    ...guard(n, v + l),
    element: el,
    tier: el ? '术' : '物理',
  })
  const c = (n: string): Intent => ({ kind: 'charge', name: n, value: 1, tier: '式', element: d.element })
  const heal: Intent = { kind: 'heal', name: '吞噬再生', tier: '术', element: '魔', value: 5 + l * 2 }
  const table: Record<Element, Intent[][]> = {
    火: [
      [g('灰烬护甲', 5, '火'), a('烈焰风暴', 6, '火')],
      [a('炽炎重斩', 7), c('鼓风')],
      [a('焚世火环', 4, '火', 2)],
    ],
    冰: [
      [g('凛冬护壁', 9, '冰'), a('冰枪穿刺', 6, '冰')],
      [a('寒潮碾压', 4, undefined, 2), c('结晶')],
    ],
    电: [
      [c('极化充能'), a('高压脉冲', 8, '电')],
      [g('磁极护罩', 6, '电'), a('双极放电', 4, '电', 2)],
    ],
    魔: [
      [a('奥能长矛', 7, '魔'), g('绝对护界', 4, '魔')],
      [a('星仪摆锤', 7), a('墨印', 2, '魔')],
    ],
    力: [
      [g('铁壁反架', 7), a('重剑劈砍', 8)],
      [a('崩地连砸', 4, undefined, 2), g('卸力', 3)],
    ],
    光: [
      [{ ...a('审判光矛', 6, '光'), trait: 'pierce' }, g('致盲圣环', 5, '光')],
      [c('镜面聚焦'), a('多棱连射', 4, '光', 2)],
    ],
    重: [
      [g('岩层堡垒', 8), c('蓄积势能'), a('陨铁重锤', 11)],
      [a('重力塌缩', 7, '重'), g('落岩', 4)],
    ],
    风: [
      [a('折返风刃', 3, '风', 2), g('风墙', 3, '风')],
      [a('羽刃', 5), a('回风', 3, '风')],
    ],
    蚀: [
      [a('腐沼重压', 7), heal],
      [g('凝胶外壳', 5), a('酸雨喷涌', 4, '蚀', 2), heal],
    ],
  }
  const script = table[d.element]
  if (l >= 2) {
    const strike = a(d.tell, 5 + l, d.element)
    strike.tier = '式'
    script.push([g('刻印蓄势', 4), strike])
  }
  if (l === 3) {
    const final = a('界域终章', 5, d.element, 2)
    final.tier = '阵'
    script.push([c('展开领域'), final])
  }
  return script
}
// 同一名字始终使用相同战术。编队器只错开已有招式的首个攻击位置。
function creaturePattern(name: string, d: Biome, l: number): Intent[][] {
  const grow = l - 1
  const a = (n: string, v: number, el?: Element, h = 1, trait?: Intent['trait']): Intent => ({
    ...attack(n, v + [0, 3, 7][l - 1], el, h),
    trait,
  })
  const g = (n: string, v: number, el?: Element, ally = false): Intent => ({
    ...guard(n, v + 2 * grow),
    tier: el ? '术' : '物理',
    element: el,
    ally,
  })
  const heal = (n: string, v: number, el: Element, ally = false): Intent => ({
    name: n,
    kind: 'heal',
    value: v + grow * 2,
    element: el,
    tier: '术',
    ally,
  })
  const buff = (n: string, el?: Element, ally = false): Intent => ({
    name: n,
    kind: 'charge',
    value: 1 + Number(l === 3),
    element: el,
    tier: el ? '术' : '物理',
    ally,
  })
  const windup = (n: string, trait: Intent['trait'], val = 0): Intent => ({
    name: n,
    kind: 'charge',
    value: val,
    element: d.element,
    tier: '咒',
    trait,
  })
  const set: Record<string, Intent[][]> = {
    火焰小鬼: [
      [a('火花弹', 5, '火'), windup('鼓风升温', 'heat')],
      [g('灰烬外衣', 3), a('煤火迸裂', 7, '火')],
    ],
    灰烬盾卫: [
      [g('焦炭举盾', 7), a('熔岩挥击', 7)],
      [g('替友覆甲', 5, '火', true), a('余烬重劈', 7)],
    ],
    炙油甲虫: [
      [windup('喷洒炙油', 'oil'), a('啃咬', 5)],
      [a('点燃油膜', 5, '火', 1, 'ignite'), g('焦壳', 4)],
    ],
    霜晶幼灵: [
      [a('寒针', 5, '冰'), g('霜雾护友', 6, '冰', true)],
      [windup('凝霜', 'cold'), a('落冰', 8, '冰')],
    ],
    冻土重盾兵: [
      [g('举冰壁', 8), a('盾拍', 4, undefined, 1, 'bash')],
      [a('冰锥突刺', 7, '冰'), g('重整冰壁', 5)],
    ],
    裂冰猎手: [
      [a('滑冰轻斩', 6, '冰'), buff('瞄准裂缝')],
      [a('碎冰二连', 4, '冰', 2), g('侧步', 3)],
    ],
    电弧飞蛾: [
      [a('静电蜇击', 4, '电', 1, 'hit_debt'), g('薄翼闪避', 4, '电')],
      [a('电鳞双闪', 3, '电', 2, 'hit_debt'), g('薄翼闪避', 4, '电')],
    ],
    铜缆哨兵: [
      [buff('缠绕蓄电', '电'), a('铜拳重击', 9)],
      [g('接地', 6), a('放电', 6, '电')],
    ],
    磁暴导体: [
      [{ ...buff('磁场同步', '电', true), trait: 'solo_charge' }, a('雷球', 6, '电')],
      [{ ...g('感应护幕', 5, '电', true), trait: 'solo_charge' }, a('极性脉冲', 7, '电')],
    ],
    活体魔典: [
      [a('奥术飞弹', 6, '魔'), g('翻页壁障', 5, '魔')],
      [a('墨点连缀', 3, '魔', 2), buff('重写章节', '魔')],
    ],
    禁咒司书: [
      [a('魔力汲取', 5, '魔', 1, 'debt'), g('封套', 4)],
      [windup('禁忌翻页', 'turn'), a('书刃', 7, '魔')],
    ],
    星象仪偶: [
      [g('星盘护仪', 5, '魔'), a('摆锤撞击', 8)],
      [a('星轨扫击', 7, '魔'), g('合拢星盘', 6)],
    ],
    铁拳斗奴: [
      [a('直拳', 6), g('架势', 5)],
      [a('组合拳', 4, undefined, 2), g('护脸', 3)],
    ],
    破城槌兵: [
      [g('蓄势架盾', 6), a('破城猛撞', 6, undefined, 1, 'ram_shred')],
      [a('槌柄横扫', 5, undefined, 1, 'ram_shred'), buff('重新上肩')],
    ],
    战鼓激励者: [
      [{ ...buff('战吼', undefined, true), trait: 'drum_rally' }, a('木槌轻敲', 5)],
      [g('鼓舞士气', 5, undefined, true), a('双槌齐鸣', 3, undefined, 2)],
    ],
    镜面斥候: [
      [a('细束光箭', 5, '光'), g('镜面闪身', 4, '光')],
      [windup('铺设镜面', 'mirror'), a('碎镜飞刺', 7, '光')],
    ],
    棱镜卫士: [
      [g('棱镜光幕', 7, '光'), a('折射激光', 6, '光', 1, 'pierce')],
      [g('光幕转移', 5, '光', true), a('碎片撞击', 6)],
    ],
    圣咏祭司: [
      [heal('圣光愈合', 8, '光', true), a('圣言', 5, '光')],
      [g('护持友军', 6, '光', true), a('审判微光', 7, '光')],
    ],
    遗迹石像: [
      [g('石臂合防', 6), a('沉重砸击', 9)],
      [a('碎石投掷', 5), g('石肤', 7)],
    ],
    浮石术士: [
      [windup('重力压制', 'block_tax'), a('落石', 7, '重')],
      [g('悬岩遮蔽', 6, '重', true), a('陨铁旋落', 5, '重')],
    ],
    陨铁重甲兽: [
      [a('铁甲冲撞', 6), a('甲壳反砸', 5, undefined, 1, 'shell_slam')],
      [g('铁壳蓄势', 6), a('甲壳反砸', 6, undefined, 1, 'shell_slam')],
    ],
    疾风隼妖: [
      [a('羽刃', 3, undefined, 2), g('乘风', 4, '风')],
      [a('顺风掠击', 7), g('掠过树梢', 3)],
    ],
    气旋行者: [
      [buff('疾风号角', '风', true), a('乱流斩', 6, '风')],
      [g('风幕', 5, '风', true), a('折返风刃', 3, '风', 2)],
    ],
    云翼射手: [
      [a('穿风箭', 7), buff('校准风向')],
      [a('风压弹', 5, '风', 1, 'shatter'), g('升空', 4)],
    ],
    酸蚀史莱姆: [
      [a('猛扑', 7), g('凝胶护体', 4), heal('再生术', 6, '魔')],
      [a('分体弹跳', 3, undefined, 2), g('收缩', 4)],
    ],
    腐液喷吐者: [
      [a('酸液喷射', 6, '蚀', 1, 'shatter'), heal('毒囊膨胀', 5, '蚀')],
      [g('酸膜', 4), a('破囊喷溅', 4, '蚀', 2)],
    ],
    瘟疫壳虫: [
      [g('硬壳', 8), a('毒刺撞击', 7)],
      [a('锈刺', 5, '蚀', 1, 'shatter'), g('蜷缩', 7)],
    ],
  }
  return set[name]
}
function stagger(scripts: Intent[][], seat: number, count: number, keepOpening = false) {
  if (count === 1) return scripts
  return scripts.map((intents, round) => {
    if (keepOpening && round === 0) return intents
    const attacks = intents.filter((i) => i.kind === 'attack'),
      support = intents.filter((i) => i.kind !== 'attack')
    const first = (seat + round) % count
    while (support.length < first) support.push(guard('调整阵位', 2))
    return [...support.slice(0, first), ...attacks, ...support.slice(first)]
  })
}
