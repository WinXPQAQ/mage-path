import type { Run } from './api'
import type { BattleView, Choice, GameView, TutorialGuideView } from './types'

export type TutorialSite = 't0' | 't1' | 't2' | 't3'
export type TutorialBattle = Exclude<TutorialSite, 't1'>
export type TutorialStep =
  | `map:${TutorialSite}`
  | `battle:${TutorialBattle}`
  | 'retry:t2'
  | 'retry:t3'
  | 'reward:t0'
  | 'reward:t2'
  | 'sanctuary:meditate'
  | 'sanctuary:study'
  | 'sanctuary:leave'
  | 'study:equip-ritual'
  | 'study:grow'
  | 'study:book'
  | 'study:fuse-normal'
  | 'study:fuse-variant'
  | 'study:return'
  | 'clear'
export interface TutorialIds {
  barrier: string
  bookFirebolt: string
  seal: string
  fireball: string
  colFirebolt?: string
  ice?: string
  ritual?: string
  field?: string
  counter?: string
}

const stations = [
  { id: 't0', index: 1, label: '凝胶史莱姆', topic: '交错施法与禁疗' },
  { id: 't1', index: 2, label: '暮光魔泉', topic: '加点、调书与双融合' },
  { id: 't2', index: 3, label: '熔核精英', topic: '先叠格挡、破盾与仪式爆发' },
  { id: 't3', index: 4, label: '反制试炼', topic: '群怪协同与法术反制' },
] as const

export const tutorialRegion = {
  name: '暮光秘林 · 序章',
  element: '火',
  level: 1,
  law: '固定 4 站教学攀登：依次掌握交错施法、魔泉双融合、精英破盾与法阵反制。',
} as const

interface Prompt {
  instruction: string
  highlightActions: string[]
  strict?: boolean
  aliases?: string[]
  highlightDropIndex?: number
  subStep?: number
  subTotal?: number
  anchor?: TutorialGuideView['anchor']
  calloutTag?: string
  calloutBody?: string
}
function prompt(r: Run, ids: TutorialIds, battle?: BattleView): Prompt {
  const step = r.tutorialStep!
  const point = (action: string, instruction: string, calloutTag?: string, calloutBody?: string): Prompt => ({
    highlightActions: [action],
    instruction,
    calloutTag,
    calloutBody,
  })
  if (step.startsWith('map:')) {
    const site = stations.find((s) => 'map:' + s.id === step)!
    return {
      ...point('node:' + site.id, '点击「' + site.label + '」，学习' + site.topic + '。'),
      aliases: ['title'],
    }
  }
  if (step === 'clear') return point('tutorial:complete', '携带锻造好的法术踏入三层星图。')
  if (step.startsWith('retry:')) return point('rehearse', '恢复生命和魔盾，重新挑战本站。')
  if (step === 'reward:t0')
    return point(
      'take:0',
      '选择「燃烬仪式」。',
      '战后掉落 · 新等阶【式】',
      '胜后三选一，或放弃选牌获得 100 经验升一级。【式】每回合限用一张，燃烬仪式占 3 页，对全体造成伤害并施加焚烧和引燃。',
    )
  if (step === 'reward:t2')
    return point(
      'take:0',
      '选择「源魔永恒阵」。',
      '精英固定升 2 级 · 新等阶【阵】',
      '精英固定给予 200 经验。本次两点成长将用于扩展记忆力至 14 页。【阵】展开后持续整场，这张法阵占 4 页。',
    )
  if (step === 'sanctuary:meditate')
    return {
      ...point(
        step,
        '选择冥想修行。',
        '魔力之地 · 修行与融合',
        '常规整备可调书和加点。魔力之地额外允许融合两次，并可修行一次：指定等阶拿牌、冥想升一级回血，或探索本域事件。',
      ),
      subStep: 1,
      subTotal: 8,
    }
  if (step === 'sanctuary:study')
    return { ...point(step, '进入法术书，使用本次的两次融合额度。'), subStep: 2, subTotal: 8 }
  if (step === 'sanctuary:leave')
    return { ...point(step, '离开暮光魔泉，前往熔核精英战。'), subStep: 8, subTotal: 8 }
  if (step.startsWith('study:')) {
    const study = (subStep: number, p: Prompt): Prompt => ({ ...p, subStep, subTotal: 8 })
    if (step === 'study:grow')
      return study(3, {
        ...point(
          'grow:mana',
          '点魔力量 +1，将每回合魔力提升至 7。',
          '四属性详解',
          '魔力量决定回合魔力；魔力纯度每点提升 15% 基础直伤；记忆力决定书页上限；思维力决定轮转窗宽与推进步长。',
        ),
        anchor: { kind: 'study-stats' },
      })
    if (step === 'study:book') {
      const i = r.book.indexOf(ids.fireball)
      const p = point(
        'study:pick-book:' + ids.fireball,
        '将火球拖到第一位，或选中后连续向前移动。',
        '法术循环流转',
        '记忆力允许装入 10 页。思维力为 3，首窗三张，每回合前移三格；书环下方的光带标出后续窗口。',
      )
      if (r.selected === ids.fireball) p.highlightActions.push('book:up')
      return study(4, {
        ...p,
        anchor: { kind: 'study-ring' },
        highlightDropIndex: 0,
        aliases: [
          'select:' + ids.fireball,
          ...Array.from({ length: i }, (_, to) => 'book:move:' + i + '-' + to),
        ],
      })
    }
    if (step === 'study:return') return study(8, point('map', '返回暮光魔泉。'))
    if (step === 'study:equip-ritual') {
      const uid = ids.ritual!
      return study(
        7,
        r.selected === uid
          ? { ...point('book:add', '将燃烬仪式装入书末，法术书共 9/10 页。'), aliases: ['book:add:' + uid] }
          : {
              ...point('study:pick-col:' + uid, '选择燃烬仪式，或将其从藏卷拖入书末。'),
              aliases: ['select:' + uid, 'book:add:' + uid],
            },
      )
    }
    const normal = step === 'study:fuse-normal',
      n = normal ? 5 : 6
    const base = normal ? ids.bookFirebolt : ids.fireball,
      material = normal ? ids.colFirebolt! : ids.ice!
    if (r.selected !== base)
      return study(n, {
        ...point('study:pick-book:' + base, '选择书内的' + (normal ? '火焰箭' : '火球') + '作为主体。'),
        aliases: ['select:' + base],
      })
    if (r.material !== material)
      return study(n, {
        ...point(
          'study:pick-col:' + material,
          '选择藏卷里的' + (normal ? '火焰箭' : '寒冰锥') + '作为材料。',
        ),
        aliases: ['select:' + material],
      })
    return study(n, {
      ...point(
        'book:fuse',
        normal ? '确认融合，获得火焰箭✦。' : '确认炼成热冲击。',
        normal ? '普通融合 vs 变体融合' : '变体融合 · 炼金创造',
        normal
          ? '普通融合强化主体并提纯元素占比，绿色标增益，红色标页数与疲劳代价。特定异系配比可创造全新法术，疲劳归零。'
          : '火球和寒冰锥炼成全新的热冲击。其他特殊配方与批注可在正式旅途中探索。',
      ),
      anchor: { kind: 'study-fusion' },
    })
  }
  const b = r.battle!,
    n = b.queue.length
  const cast = (uid: string, instruction: string, tag?: string, body?: string) =>
    point('cast:' + uid, instruction, tag, body)
  const target = (i: number, instruction: string, tag?: string, body?: string): Prompt => ({
    ...point('target:' + i, instruction, tag, body),
    anchor: { kind: 'enemy', index: i },
  })
  let moves: Prompt[]
  if (step === 'battle:t0') {
    moves =
      b.round === 1
        ? [
            cast(
              ids.barrier,
              '排入斥力壁垒，格挡猛扑的 7 点伤害。',
              '新等阶 · 术',
              '每张【术】每回合限用一次。格挡会先于魔盾承伤。',
            ),
            cast(
              ids.bookFirebolt,
              '排入 0 费火焰箭。',
              '新等阶 · 咒',
              '【咒】可反复施放，同回合每次费用递增 1。',
            ),
            cast(ids.seal, '在再生术前排入烈焰封锁，施加禁疗。'),
            cast(ids.bookFirebolt, '再排火焰箭，实扣 1 魔力。'),
            cast(ids.bookFirebolt, '用最后 2 魔力排入火焰箭。'),
            point('resolve', '结算五张法术与三张意图。'),
          ]
        : [
            cast(ids.fireball, '书窗轮转，排入火球斩杀剩余 13 生命的史莱姆。'),
            point('resolve', '结算本回合。'),
          ]
  } else if (step === 'battle:t2') {
    if (b.round === 1) {
      if (n === 1 && b.target !== 1) return target(1, '切换目标至后排火焰小鬼。')
      if (n === 3 && b.target !== 0) return target(0, '小鬼已被预报斩杀，转向熔核锻造者。')
      moves = [
        cast(ids.barrier, '先叠 7 格挡，迎击熔铁重锤。'),
        cast(ids.bookFirebolt, '排入火焰箭，为热冲击升温。'),
        cast(ids.fireball, '排入热冲击，借场温击败小鬼。'),
        cast(ids.bookFirebolt, '用 1 费火焰箭压低精英血量。'),
        cast(ids.bookFirebolt, '再排一张 2 费火焰箭。'),
        point('resolve', '结算回合，观察格挡与魔盾如何承伤。'),
      ]
    } else
      moves = [
        {
          ...cast(
            ids.seal,
            '排入烈焰封锁升温。',
            '格挡 · 魔盾 · 破盾扣 1 血',
            '格挡先承伤，每回合清零；魔盾跨回合保留，单次被击穿时只扣 1 点生命。现在魔盾归零，后续未格挡伤害将全额扣血，必须抢在重锤前斩杀。',
          ),
          anchor: { kind: 'top-vitals' },
        },
        cast(ids.ritual!, '趁重锤蓄势，排入燃烬仪式，击破格挡并施加焚烧与引燃。'),
        cast(ids.fireball, '排入热冲击，消耗场温击败精英。'),
        point('resolve', '结算斩杀。'),
      ]
  } else {
    if (b.round === 1 && b.enemies[1].hp && !b.queue.some((q) => q.uid === ids.counter && q.target === 1)) {
      return b.target === 1
        ? cast(ids.counter!, '施放本站首轮 1 费的法术反制，击碎爆裂火球并获得 3 魔盾。')
        : target(
            1,
            '点选后排的火焰小鬼。',
            '【物理】不可反制',
            '守卫使用【物理】。小鬼的爆裂火球属于【术】，可用法术反制粉碎。',
          )
    }
    return {
      instruction: '可展开源魔永恒阵获得 8 魔盾并减缓咒牌涨费，再用格挡和下一窗的热冲击、燃烬仪式击败双敌。',
      strict: false,
      highlightActions: battle?.hand.filter((c) => c.uid === ids.field && !c.disabled).map((c) => c.id) ?? [],
    }
  }
  return { ...moves[n], subStep: n + 1, subTotal: moves.length }
}
// Both dispatch and the view use the same exact whitelist, including alternate input methods.
export function tutorialPolicy(r: Run, battle?: BattleView) {
  if (!r.training || !r.tutorialStep || !r.tutorialFloor || !r.tutorialIds) return
  const { aliases = [], strict = true, ...p } = prompt(r, r.tutorialIds, battle)
  const allowed = new Set([...p.highlightActions, ...aliases])
  const id = r.phase === 'map' ? r.tutorialStep.slice(4) : r.tutorialFloor.at
  const site = stations.find((s) => s.id === id)!
  const guide: TutorialGuideView = {
    active: true,
    station: site.index,
    totalStations: 4,
    stepId: r.tutorialStep,
    title: site.label + ' · ' + site.topic,
    badge: '教学 ' + site.index + '/4',
    strict,
    anchor: p.highlightActions.length
      ? { kind: 'action', actionId: p.highlightActions[0] }
      : { kind: 'center' },
    ...p,
    stations: stations.map((s) => ({
      ...s,
      status: r.tutorialFloor!.visited.includes(s.id) ? 'done' : s.id === site.id ? 'current' : 'locked',
    })),
  }
  return { guide, permits: (action: string) => !strict || allowed.has(action) }
}

export function applyTutorialView(r: Run, v: GameView) {
  const policy = tutorialPolicy(r, v.battle)
  if (!policy) return
  const { guide, permits } = policy
  v.tutorialGuide = guide
  v.region = { ...tutorialRegion }
  v.regions = [v.region]
  if (v.phase === 'map') {
    v.title = tutorialRegion.name
    v.subtitle = tutorialRegion.law
    v.nodes = r.tutorialFloor!.sites.map((n, i) => {
      const s = guide.stations[i]
      const monsterName = ['凝胶史莱姆', undefined, '熔核锻造者', '铜石守卫'][i]
      return {
        monsterName,
        monsterCount: monsterName ? (i === 0 ? 1 : 2) : undefined,
        id: 'node:' + n.id,
        label: s.label,
        detail: s.topic,
        kind: n.kind,
        element: tutorialRegion.element,
        x: n.x,
        y: n.y,
        links: n.links.map((id) => 'node:' + id),
        status: s.status === 'current' ? 'open' : s.status === 'done' ? 'visited' : 'locked',
      }
    })
    v.choices = [
      { id: 'study', label: '整备法术书' },
      { id: 'title', label: '回到扉页', detail: '旅程已自动记录' },
    ]
  }
  if (v.battle) {
    v.battle.tip = guide.instruction
    v.subtitle = guide.title
  }
  if (!guide.strict) return
  const reason = v.phase === 'map' ? '请先点击高亮的路线节点前进' : '请按上方教学引导操作'
  const lock = (c?: Choice) => {
    if (c && !permits(c.id)) c.disabled = reason
  }
  v.choices.forEach((c) => {
    lock(c)
    lock(c.card)
  })
  v.sanctuary?.tierCounts.forEach((t) => {
    if (!permits(t.actionId)) t.disabled = reason
  })
  v.nodes.forEach(lock)
  if (v.battle) {
    v.battle.hand.forEach(lock)
    v.battle.enemies.forEach(lock)
    // Primary/secondary/tactical share Choice objects; danger includes its own confirmation state.
    lock(v.battle.actions.danger)
  }
  const s = v.study
  if (s) {
    for (const c of [
      ...s.book,
      ...s.collection,
      s.bookSelected,
      s.collectionSelected,
      s.selected,
      s.material,
      s.fusionPreview?.base,
      s.fusionPreview?.material,
    ])
      lock(c)
    for (const stat of s.stats)
      if (!permits(stat.actionId)) {
        stat.disabled = reason
        stat.canUpgrade = false
      }
  }
}
