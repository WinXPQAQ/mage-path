import { resonance } from './biomes'
import catalog from './catalog.json'
import { lawGlyphs, modifierToken, quickToken, spellGlyphs, token, type PrintedGlyph } from './cardGlyphs'
import type { CardToken, CardView, Element } from './types'

export type Tier = CardView['tier']
export type Mix = Partial<Record<Element, number>>
export interface Definition {
  tier: Tier
  cost: number
  pages: number
  mix: Mix
  text: string
  material: string
  pool: string
}
export const defs = { ...catalog } as Record<string, Definition>
// 衍生牌可被结算和展示，但不会进入掉落与炼金配方池。
for (const [name, tier, cost, pages, element, text] of [
  ['陨铁压石', '术', 2, 4, '重', '16 伤，施加 2 回合虚弱，使用后本战移除'],
  ['炽刃', '咒', 0, 0, '火', '6 伤，场温 +1'],
  ['电火花', '咒', 0, 0, '电', '4 伤 + 15% 麻痹'],
  ['微风刃', '咒', 0, 0, '风', '3 伤'],
] as const)
  defs[name] = { tier, cost, pages, mix: { [element]: 100 }, text, material: '一次性衍生牌', pool: 'token' }

export const elements: Element[] = ['火', '冰', '电', '魔', '力', '光', '重', '风', '蚀']
for (const el of elements)
  defs[el + '域界页'] = {
    tier: '术',
    cost: 0,
    pages: 1,
    mix: { [el]: 100 },
    text: '【快速】' + resonance[el] + '，将本战法则改为' + el + '域。每战限一次。',
    material: '界页不可融合',
    pool: 'law',
  }
export const tierOrder: Tier[] = ['咒', '术', '式', '阵']
export interface Card {
  charges?: number
  borrowed?: boolean
  uid: string
  name: string
  cost: number
  pages: number
  mix: Mix
  k: number
  handles: string[]
  mods: Record<string, number>
  lineage: Element[]
}
export function card(name: string, uid: string): Card {
  const d = defs[name]
  return {
    uid,
    name,
    cost: d.cost,
    pages: d.pages,
    mix: { ...d.mix },
    k: 0,
    handles: [],
    mods: {},
    lineage: [],
  }
}
export const mainElement = (c: { mix: Mix }) =>
  Object.entries(c.mix).sort((a, b) => b[1] - a[1])[0][0] as Element
export const fullName = (c: Card) => c.handles.join('') + c.name + (c.k > c.handles.length ? '✦' : '')
export const mixText = (c: Card) =>
  Object.entries(c.mix)
    .map(([e, n]) => e + ' ' + n + '%')
    .join(' · ')
export const handle: Record<string, string> = {
  穿魂咒: '穿魂',
  二重唱: '二重',
  蔓延: '延长',
  瞬光引: '瞬发',
  回响律: '共振',
  扩域环: '扩散',
  聚能核: '超载',
  回溯印: '锚驻',
}
const summaries: Record<string, string> = {
  火焰箭: '4伤 · 升温+1',
  引火种: '2伤 · 焚烧2 · 升温+1',
  炎幕蒸腾: '4格挡 · 蒸发半数正温，每点加3挡',
  燃页急催: '左页休眠 · 最多展窗2 · 下张火伤+4',
  烈焰封锁: '7伤 · 禁疗 · 升温+1',
  火球: '11伤(单12) · 溅射4 · 升温+2',
  天火印记: '4伤 · 焚烧3 · 满10焚烧变身',
  炎锋献祭: '纯度+2 · 下轮追加炽刃',
  燃烬仪式: '群7伤 · 焚烧3 · 引燃2 · 击杀下轮+2魔',
  焚天余烬阵: '升温+3 · 四轮后群爆累计火伤80%',
  寒冰锥: '5伤 · 冰冻15% · 降温1',
  霜雾护壁: '6格挡 · 群冰冻15% · 降温1',
  凝滞锚点: '锚定一页 · 5格挡 · 降温1',
  极寒凝视: '4伤 · 冰冻30% · 降温2，可冻结',
  暴风雪幕: '群6伤 · 冰冻20% · 降温2',
  冰刃蓄凝: '7格挡 · 冰冻20% · 转碎冰绝杀',
  脆化深寒: '5伤×2 · 冻结时四段 · 降温1',
  冰封仪式: '9格挡 · 冰冻35% · 降温3，可冰封',
  永冬凛域阵: '降温5 · 每轮积冻15% · 冰延获6挡',
  闪电箭: '6伤 · 麻痹25%',
  偏转磁场: '3格挡，每过载加2挡 · 麻痹推迟获6挡',
  熔断解锁: '解全部过载 · 每点返1魔、4伤和麻痹15%',
  跃迁线圈: '3伤 · 麻痹20% · 麻痹推迟追加电火花',
  过载雷矛: '12伤(过载16)·麻痹30%·过载1',
  链式电弧: '4伤 · 麻痹20% · 弹射三段(单二段)',
  过载电容: '魔力+3 · 麻痹20% · 过载2',
  电能涌动: '麻痹40% · 三轮内麻痹推迟叠电涌',
  高压雷暴: '群13伤麻60%·单19伤麻80%·过载2',
  超频谐振阵: '麻痹50% · 每轮过载蓄能，再放引爆',
  源魔弹: '2伤 · 护盾+1',
  凝魔咒: '3伤 · 每两次施放递增1费',
  魔力护盾: '护盾+4 · 跨轮保留',
  快进咒: '书窗前进2格 · 护盾+2',
  回退咒: '书窗后退2格 · 护盾+2',
  瞬悟扩思: '本轮最多展窗2格 · 下轮护盾+2',
  法术反制: '反制有阶意图 · 护盾+3',
  奥能震荡波: '群4伤，附加护盾值的25%',
  闪回术: '耗尽满魔力 · 重放上轮非闪回法术',
  源魔永恒阵: '护盾+8 · 咒递增减缓 · 每三牌获3盾',
  冲量拳: '2伤 · 动量+1',
  斥力壁垒: '7格挡 · 动量+1',
  强行突进: '5伤 · 动量+1 · 后牌先行，无挡则推迟',
  暗劲透体: '5伤 · 内伤4',
  破盾冲撞: '9伤 · 碎挡 · 动量+1 · 破挡下轮+1魔',
  贯通重拳: '11伤 · 贯通后排 · 内伤2',
  连环震击: '5伤×3 · 3格挡',
  崩山一击: '28伤·双倍动量贯通·内伤5·10格挡',
  反震力场阵: '12格挡·完挡反震60%·跨轮留半动量',
  光矢: '快速 · 单体2伤',
  炫目闪光: '快速 · 3伤 · 炫目1，已有炫目则增强',
  幻光迷惑: '快速 · 互换两招意图 · 炫目1',
  折光投影: '快速 · 队尾以60%强度重放指定书页',
  折射光束: '9伤穿挡 · 有挡或炫目加3伤',
  移花接木: '快速 · 偏折敌方下次攻击，独敌自击75%',
  散射光瀑: '快速 · 群5伤穿挡 · 炫目1',
  棱镜连射: '快速 · 6伤×2穿挡 · 炫目1',
  折光棱镜阵: '群炫目2 · 每轮首张慢牌变快 · 快牌增伤',
  引力牵引: '3伤 · 每拍加2势能伤',
  重力压制: '3伤 · 易碎2轮 · 虚弱1轮',
  重力沉锚: '4格挡 · 指定页休眠，下轮免费释放',
  厚重壁垒: '6格挡 · 追加书页数×70%格挡',
  引力塌陷: '群4伤 · 每拍加2伤 · 易碎重压2轮',
  引力拓页: '书尾加入一次性4页陨铁压石',
  黑洞坠击: '9伤 · 每拍加3伤 · 易碎破挡增伤',
  星辰碾压: '碎全挡·群26伤每拍加5·易碎虚弱3轮',
  奇点引力阵: '群永久重压 · 按页蓄势，队尾释伤',
  风刃: '2伤 · 第三张起双段',
  顺风步: '5格挡 · 下张减1费',
  吹翻书页: '最多展窗1格 · 第三张起新页减1费',
  驱散狂风: '7伤 · 驱散增益 · 非零温差扩大1',
  疾风骤雨: '后续每张非衍生牌追加3伤微风刃',
  龙卷风墙: '群6伤·削挡4·5格挡·下轮加1魔',
  烈风连斩: '4伤×3 · 第三张起五段，随场温升温或积冻',
  风神之怒: '群5伤×2 · 下轮全窗减1费',
  苍穹御风阵: '本战全部卡牌减1费',
  酸液滴: '1伤 · 侵蚀2',
  蚀甲箭: '4伤 · 侵蚀2',
  腐血凝壳: '3格挡，加目标侵蚀×1.5 · 侵蚀1',
  吞噬废页: '溶解指定页 · 4格挡 · 侵蚀3',
  溶甲喷雾: '5伤 · 转至多6敌挡为侵蚀',
  蚀骨蔓延: '4伤 · 侵蚀3 · 无挡则下轮扩蚀穿伤',
  瘟疫酸雾: '群4伤 · 侵蚀2 · 击杀传染',
  剧蚀爆发: '4伤×2 · 侵蚀4 · 附加侵蚀穿伤',
  酸雨侵蚀阵: '群融挡为蚀 · 逐轮增蚀 · 敌行动受蚀伤',
  穿魂咒: '8伤 · 穿透格挡',
  二重唱: '连续两段 · 每段3伤',
  蔓延: '3伤 · 后两轮各重放一次',
  瞬光引: '快速 · 单体4伤',
  回响律: '9伤 · 同属性连放加4伤',
  扩域环: '群6伤 · 命中全敌',
  聚能核: '18伤 · 过载2',
  回溯印: '10伤 · 护盾+3',
  热冲击: '11伤 · 清温每点加2伤，热焚冷冻',
  超导寒流: '7伤 · 麻痹25% · 冰电双延移至下轮',
  等离子弧: '11伤 · 焚烧转麻痹 · 电延升温触发焚烧',
  聚光射线: '快速 · 9伤穿挡 · 焚烧2 · 升温+1',
  熔岩陨星: '10伤 · 每拍及每层焚烧加3伤',
  坍缩重锤: '11伤 · 碎全挡按拍增伤，动量双倍',
  折射光幕: '快速 · 护盾+2 · 反弹下次单段攻击',
  爆燃飓风: '8伤 · 升温+2 · 本轮敌我法术额外升温',
  酸雾风暴: '3伤×4 · 侵蚀3 · 驱散增益',
  炽腐火毒: '6伤 · 火毒4 · 升温+1',
  冻蚀霜毒: '5格挡 · 冰毒4 · 降温2',
  电磁脉冲: '群6伤穿挡·麻痹45%·炫目1·驱散',
  压蚀坍塌: '4伤 · 拍位和侵蚀各加2伤 · 易碎侵蚀',
  等离子风暴: '焚烧4电涌2 · 队首减费，队尾引爆',
  沸点分流: '低温差5挡升温2 · 耗温差群11伤',
  接地回路: '耗25%麻痹延攻 · 成功14伤 · 否则7挡',
  架返印: '6格挡 · 完挡指定首击反打12至22伤',
  陨铁压石: '16伤 · 虚弱2轮 · 本战移除',
  炽刃: '6伤 · 升温+1',
  电火花: '4伤 · 麻痹15%',
  微风刃: '单体3伤 · 衍生风刃',
}

export function isQuick(c: Card) {
  return defs[c.name].text.startsWith('【快速】') || ['瞬光引', '折光棱镜阵'].includes(c.name)
    || c.handles.includes('瞬发') || (mainElement(c) === '光' && (c.mix.光 ?? 0) >= 95)
}
export type BattleCardForm = '碎冰绝杀' | '天火降临'
const iconFaces = new Set([
  '火焰箭', '引火种', '烈焰封锁', '火球', '寒冰锥', '霜雾护壁', '闪电箭', '源魔弹', '魔力护盾',
  '冲量拳', '斥力壁垒', '暗劲透体', '连环震击', '光矢', '散射光瀑', '引力牵引', '重力压制',
  '风刃', '顺风步', '酸液滴', '蚀甲箭', '剧蚀爆发', '穿魂咒', '二重唱', '瞬光引', '扩域环',
  '聚能核', '回溯印', '炽刃', '电火花', '微风刃', '天火降临',
])
const conciseRules: Record<string, string> = {
  炎幕蒸腾: '获得 4 格挡。正温时消耗一半场温（向下取整，至少 1），每点另获 3 格挡。',
  燃页急催: '入队即锁定队列，本轮最左页休眠，最多再展开两张，至少一张留在窗外。下张火系直伤牌伤害 +4。',
  天火印记: '造成 4 伤并施加 3 层焚烧。被标记目标焚烧达 10 层时，本牌变为天火降临，全体 16 伤并施加 2 层引燃。',
  炎锋献祭: '本轮纯度提高 2 点，直伤倍率增加 30 个百分点；下轮开始免费施放炽刃，造成 6 伤并升温 1 点。',
  燃烬仪式: '对全体造成 7 伤、3 层焚烧和 2 层引燃。直接击杀时场温 +3。若仍有敌人，下回合额外获得 2 魔力。一次施法只触发一次。',
  焚天余烬阵: '升温 3 点，随后每轮升温 2 点。经过四次轮转后，按期间累计火伤的 80% 对全敌造成可格挡伤害。',
  凝滞锚点: '入队即锁定队列，选定另一张书页在下轮优先留窗。结算时获得 5 格挡并降温 1 点。',
  冰刃蓄凝: '获得 7 格挡并施加 20% 冰冻，随后变为 2 费碎冰绝杀。再次施放消耗一半冰冻，造成 10 加原冰冻值四分之一的伤害后还原。',
  脆化深寒: '造成两段各 5 伤并降温 1 点。目标已冻结或冰封时改为四段，本轮末场温也不会自然回归。',
  永冬凛域阵: '降温 5 点。本战冰冻不再自然衰减，每轮增加 15%；每次冰冻滞缓推迟敌方行动时获得 6 格挡。',
  偏转磁场: '获得 3 格挡，每点过载再加 2 格挡。本轮每次触发麻痹推迟时另获 6 格挡。',
  熔断解锁: '入队时解除所有已锁定与待锁定的过载，每点立即返还 1 魔力；结算时每点对目标造成一段 4 伤并施加 15% 麻痹。',
  跃迁线圈: '造成 3 伤并施加 20% 麻痹。本轮每次电推迟都在队首追加电火花，造成 4 伤并施加 15% 麻痹。',
  链式电弧: '在敌人之间弹射三次，单敌时两次；每次造成 4 伤、施加 20% 麻痹，对曾被推迟的目标再加一层电涌。',
  电能涌动: '施加 40% 麻痹。三轮内每次麻痹推迟叠一层电涌，每满五层消耗五层并短路下一意图。',
  高压雷暴: '对全敌造成 13 伤并施加 60% 麻痹，单敌时提高至 19 伤和 80%。下轮过载 2，本次击杀则免除。',
  超频谐振阵: '首次激活施加 50% 麻痹，此后每轮过载 1 并蓄能一层（最多六层）。再次施放免费引爆，造成 4 × 2 的层数次方伤害和 100% 麻痹，结束法阵。',
  法术反制: '取消目标下一张法术意图（咒/术/式/阵），跳过【物理】意图，并获得 3 护盾。此牌占用一个常规拍位。',
  源魔永恒阵: '激活获得 8 护盾。普通咒每两次施放才递增一费，凝魔咒每三次递增；本轮每结算第三张我方牌再获 3 护盾。',
  反震力场阵: '获得 12 格挡。本战每轮保留一半动量，完全格挡时反弹该段伤害的 60% 并施加两层内伤。',
  折光投影: '快速。在本轮队尾免费重放指定的另一张窗口牌，按 60% 强度结算；不能投影法阵。',
  移花接木: '快速。将目标下一次攻击偏折至另一名指定敌人；仅有一个敌人时，它以 75% 伤害攻击自身。',
  折光棱镜阵: '快速。对全体施加两层炫目；本战每轮首张慢牌获得快速，所有快速牌增伤 35%。',
  重力沉锚: '入队锁定队列，使指定的另一张窗口牌本轮休眠，下轮开始免费施放它。结算时获得 4 格挡。',
  引力拓页: '本战在书尾加入一张四页的陨铁压石：2 费，造成 16 伤并施加两轮虚弱，用后移除。',
  黑洞坠击: '造成 9 伤，每个非快速拍位增加 3 伤。若目标易碎且本击足以破挡，伤害再提高 25%。',
  星辰碾压: '摧毁所有敌人的全部格挡，对全体造成 26 加拍位 × 5 的伤害，并施加三轮易碎和虚弱。',
  奇点引力阵: '对全体施加持续本战的重压。每轮按书页数蓄积势能，队尾牌结算时将势能加进其直伤并清空。',
  疾风骤雨: '本轮后续每张非衍生且不是微风刃的法术结算后，在队首免费插入一张 3 伤微风刃。',
  苍穹御风阵: '施放费用以本轮魔力上限加一为起点计算。激活后，本战所有卡牌减一费，最低为零。',
  腐血凝壳: '获得 3 加目标侵蚀层数 × 1.5 的格挡（向下取整），再施加一层侵蚀。',
  吞噬废页: '入队锁定队列，将指定的另一张非阵书页移出本战轮转，至少保留一张。施放时获得 4 格挡并施加三层侵蚀。',
  蚀骨蔓延: '造成 4 伤并施加三层侵蚀。若轮转时目标没有格挡，侵蚀增加 50%（向上取整），立即按新层数造成穿挡伤害。',
  酸雨侵蚀阵: '把全敌格挡转为等量侵蚀。每轮侵蚀增加 25%（向上取整，至少两层），敌人每次行动后受等于侵蚀一半的穿挡伤害。',
  热冲击: '造成 11 伤并清零场温，每点温差增加 2 伤。每点正温转为一层焚烧，每点负温转为 10% 冰冻并立即判定冻结或冰封。',
  超导寒流: '造成 7 伤并施加 25% 麻痹。本轮施加麻痹时额外计入冰冻值并触发滞缓判定，冰电同时推迟时将首张意图移至下轮末。',
  等离子弧: '造成 11 伤，目标每层焚烧令其受到 10% 麻痹。本轮每次电推迟升温 2 点，并按目标焚烧层数造成穿挡伤害。',
  熔岩陨星: '造成 10 伤，每个非快速拍位及目标每层焚烧各增加 3 伤。',
  坍缩重锤: '清空目标格挡，造成 11 加碎挡数 ×（1 + 0.2 × 拍位）的伤害，再加双倍动量。',
  折射光幕: '快速。获得 2 护盾，完全反弹下一次对法师的攻击的第一段伤害。',
  冻蚀霜毒: '获得 5 格挡、施加四层冰毒并降温 2 点。冰毒阻止冰冻自然衰减，每轮每层增加 4% 冰冻，冰或蚀主导直伤按层增伤。',
  压蚀坍塌: '造成 4 伤，每个非快速拍位与目标每层侵蚀各增加 2 伤，再施加两轮易碎与两层侵蚀。',
  等离子风暴: '施加四层焚烧与两层电涌。队首施放使本轮后续火、电、风主导牌减一费；队尾时按原层数互转（新增电涌最多五层），再造成焚烧 × 2 加电涌 × 3 的伤害。',
  沸点分流: '温差不足 2 时获得 5 格挡并升温 2 点；否则消耗两点温差，对全体造成 11 伤。消耗正温追加两层焚烧，消耗负温另获 6 格挡。',
  接地回路: '若目标的下一意图是攻击且麻痹至少 25%，消耗 25% 麻痹，将该攻击移至下轮末并造成 14 伤；否则获得 7 格挡，并对目标施加 40% 麻痹。',
  架返印: '获得 6 格挡并盯防目标的下一意图。若完全格挡其首段攻击，反击 12 加该段伤害（最多加 10）；穿挡或格挡不足时落空。',
  天火降临: '对全体造成 16 伤并施加两层引燃。',
  碎冰绝杀: '消耗目标一半冰冻，造成 10 加原冰冻值四分之一的伤害，随后还原为冰刃蓄凝。',
}

// These branches in cast() test presence, so adding the same property twice confers no second effect.
const intrinsicModifiers: Record<string, string[]> = {
  烈焰封锁: ['禁疗'], 破盾冲撞: ['破格挡'], 重力压制: ['易碎', '虚弱'], 引力塌陷: ['易碎', '重压'],
  压蚀坍塌: ['易碎'], 星辰碾压: ['易碎', '虚弱'], 陨铁压石: ['虚弱'],
  驱散狂风: ['吹散'], 酸雾风暴: ['吹散'], 电磁脉冲: ['吹散'], 燃页急催: ['下张火伤'],
}
const flagValues: Record<string, string> = {
  禁疗: '本轮禁疗', 破格挡: '破格挡', 易碎: '2轮', 虚弱: '1轮', 重压: '2轮', 吹散: '驱散',
}
const handleShortTips: Record<string, string> = {
  穿魂: '直伤无视敌方格挡',
  二重: '同拍连续触发两次',
  延长: '减半，后两轮再各放一次',
  瞬发: '获得快速，不占拍位',
  共振: '同系连放效果 +50%',
  扩散: '改全体，副目标 75%',
  超载: '数值 ×1.6，附过载 2',
  锚驻: '下回合优先留在窗内',
}
const handleRules = Object.fromEntries(
  Object.entries(handle).map(([name, h]) => [h, handleShortTips[h] ?? defs[name].material]),
)
function effectTokens(c: Card, form?: BattleCardForm): CardToken[] {
  const d = defs[c.name], el = mainElement(c)
  const faceName = form ?? c.name
  const printed: PrintedGlyph[] = d.pool === 'law' ? lawGlyphs[el] : spellGlyphs[faceName as keyof typeof spellGlyphs]
  const applied = new Set(intrinsicModifiers[faceName])
  const tokens: CardToken[] = printed.map(({withBonus, ...t}, slot) => {
    const result = { ...t, effectId: 'printed:' + slot }
    if (t.label === '直伤') result.label = el + '系伤害'
    if (t.statKey && withBonus) {
      const n = c.mods[t.statKey] ?? 0
      applied.add(t.statKey)
      if (n) {
        result.value = withBonus(n)
        // Conditions and timing refer to the printed spell. The final cast value includes the bonus.
        result.tip = '融合后' + t.statKey + '为 ' + result.value + '（修正 ' + signed(n) + '）。原牌：' + t.tip
        if (t.statKey === '场温') {
          const degrees = Number(result.value)
          result.icon = degrees > 0 ? 'temp_up' : degrees < 0 ? 'temp_down' : 'temp'
          result.label = degrees > 0 ? '升温' : degrees < 0 ? '降温' : '场温不变'
        }
      }
    }
    return result
  })
  if (d.pool === 'law') tokens.push(token('law', el + '域', '改写法则',
    '消耗一次界页使用次数，将本战法则改为' + el + '域。每场战斗只能释放一次界页。'))
  if (isQuick(c) && !c.handles.includes('瞬发')) tokens.unshift({ ...quickToken, effectId: 'quick' })
  if (c.name === '凝魔咒') tokens.push(token('mana', '每2次+1费', '缓慢递增',
    '同轮每打出本牌两次，后续费用增加一点。源魔永恒阵使间隔延长至三次。', 'cost'))
  for (const [key, n] of Object.entries(c.mods)) {
    if (!n || applied.has(key) || (key === '直伤' && n < 0)) continue
    const extra = modifierToken(key, n, false)
    if (flagValues[key]) extra.value = flagValues[key]
    tokens.push({ ...extra, statKey: key, effectId: 'mod:' + key })
  }
  for (const h of c.handles) tokens.push({ ...token('handle', h, '批注 · ' + h, handleRules[h], 'special'), effectId: 'handle:' + h })
  return tokens
}

const signed = (n: number) => n > 0 ? '+' + n : String(n)
function shortToken(t: CardToken): string {
  const value = t.value ?? ''
  if (t.effectId?.startsWith('mod:')) return value.includes(t.statKey!) ? value : t.statKey + value
  if (t.icon === 'mana' && (t.label === '击杀奖励' || t.label === '破挡奖励')) return t.label.slice(0, 2) + value + '魔'
  switch (t.icon) {
    case 'dmg': return value + '伤'
    case 'aoe': return '群' + value + '伤'
    case 'block': return value + '挡'
    case 'splash': return '溅射' + value
    case 'temp_up': case 'temp_down': case 'temp': return '场温' + value
    case 'freeze': return '冰冻' + value
    case 'paralyze': return '麻痹' + value
    case 'shield': return '护盾' + value
    default: return /[\u3400-\u9fff]/u.test(value) ? value : t.label + value
  }
}
function summarize(c: Card, body: string, tokens: CardToken[], form?: BattleCardForm) {
  const modified = Object.values(c.mods).some(Boolean)
  if (!modified && !c.handles.length) return body
  let parts = body.split(/\s*·\s*/).filter(Boolean)
  if (c.name === '接地回路') {
    const value = (key: string) => tokens.find(t => t.statKey === key)!.value
    parts = ['耗25%麻痹延攻', '成功' + value('直伤') + '伤', '否则' + value('格挡') + '挡']
  } else if (modified && (iconFaces.has(form ?? c.name) || tokens[0]?.statKey)) {
    // The same merged values drive the face, hover and fusion preview.
    parts = tokens.filter(t => t.icon !== 'handle' && t.icon !== 'quick').map(shortToken)
    if (isQuick(c) && !c.handles.includes('瞬发')) parts.push('快速')
  } else if (modified) {
    parts.push(...tokens.filter(t => t.statKey && c.mods[t.statKey]).map(shortToken))
  }
  if (parts[0] === '快速' && parts.length > 1) parts.splice(0, 2, '快速 · ' + parts[1])
  const [primary, ...rest] = parts
  // Reserve the complete primary clause before considering handles or secondary clauses.
  let line = primary
  for (const h of [...c.handles].reverse()) {
    if ((h + ' · ' + line).length <= 30) line = h + ' · ' + line
  }
  for (const part of rest) {
    if ((line + ' · ' + part).length > 30) return line.length < 30 ? line + '…' : line
    line += ' · ' + part
  }
  return line
}
const formSummaries: Record<BattleCardForm, string> = {
  碎冰绝杀: '10伤加原冰冻的25% · 消耗半数冰冻', 天火降临: '群16伤 · 引燃2',
}
function baseSummary(c: Card, form?: BattleCardForm) {
  if (form) return formSummaries[form]
  const el = mainElement(c)
  return defs[c.name].pool === 'law' ? resonance[el].replaceAll(' ', '') + ' · 改写' + el + '域' : summaries[c.name]
}
export function shortEffect(c: Card, variant?: string, form?: BattleCardForm) {
  const body = variant ?? baseSummary(c, form)
  if (!c.handles.length && !Object.values(c.mods).some(Boolean)) return body
  return summarize(c, body, effectTokens(c, form), form)
}
function materialTokens(c: Card): CardToken[] {
  const d = defs[c.name]
  const h = c.k === 0 && handle[c.name]
  if (h) {
    const tokens = [token('handle', h, '赋予批注', d.material + '。主体不能是阵，也不能重复附魔。', 'special')]
    if (h === '二重' || h === '扩散') tokens.push(token('mana', h === '二重' ? '×2' : '+1', '融合费用',
      h === '二重' ? '主体费用翻倍，至少增加一费。' : '主体的基础费用增加一。', 'cost'))
    tokens.push(token('page', h === '穿魂' ? '+0' : '+1', '批注占页',
      '首次附加此批注的基础占页增加量。附加第二项批注时，再增加一页。', 'cost'))
    return tokens
  }
  const effects = materialEffects[c.name]
  if (!effects || d.pool === 'creation' || d.tier === '阵' || d.pool === 'law') {
    const reason = d.pool === 'law' ? '界页无法参与融合。' : c.k && handle[c.name] ? '已融合的批注牌无法再次作为批注材料。'
      : c.name + '没有可传给主体的普通材料效果。'
    return [token('special', '不可作材料', '材料限制', reason)]
  }
  const tokens = effects.map(([key, n]) => modifierToken(key, n, true))
  const fee = d.material.match(/^\+(\d+)费/)
  if (fee) tokens.unshift(token('mana', '+' + fee[1], '融合费用', '普通融合后，主体的基础费用增加 ' + fee[1] + '。', 'cost'))
  if (d.material.startsWith('+1页')) tokens.push(token('page', '+1', '融合占页',
    '普通融合的基础占页增加一页。主体已有融合疲劳时还会额外占页。', 'cost'))
  return tokens
}
export function cardView(c: Card, id: string, cost = c.cost, form?: BattleCardForm): CardView {
  const d = defs[c.name],
    name = fullName(c)
  const change = Object.entries(c.mods)
    .filter(([, v]) => v)
    .map(([key, v]) => key + (v > 0 ? '+' : '') + v)
  const clean = d.text.replace(/[（(]同回合递增\s*\+1\s*费[）)]\s*$/u, '').trim()
  const tokens = effectTokens(c, form)
  const faceName = form ?? c.name
  const rule = conciseRules[faceName] ?? clean
  const modified = tokens.filter(t => t.statKey && c.mods[t.statKey])
  const totals = modified.map(t => t.statKey + ' ' + t.value).join('、')
  const readable = totals ? rule.replace(/[。；;]$/u, '') + '。融合后：' + totals + '。' : rule
  const effect = [
    clean,
    ...change,
    ...c.handles.map((h) => defs[Object.keys(handle).find((n) => handle[n] === h)!].material),
  ].join(' · ')
  return {
    id,
    uid: c.uid,
    baseName: c.name,
    mixParts: elements.filter(el => c.mix[el] !== undefined).map(element => ({ element, pct: c.mix[element]! }))
      .sort((a, b) => b.pct - a.pct),
    effectMode: iconFaces.has(faceName) ? 'icons' : 'text',
    readableEffect: readable,
    handleTokens: tokens.filter(t => t.icon === 'handle'),
    effectTokens: tokens,
    materialTokens: materialTokens(c),
    shortEffect: summarize(c, baseSummary(c, form), tokens, form),
    handles: [...c.handles],
    baseCost: c.cost,
    castCount: 0,
    isQuick: isQuick(c),
    charges: c.charges,
    borrowed: c.borrowed,
    materialEffect: d.material,
    name,
    label: name,
    tier: d.tier,
    element: mainElement(c),
    pages: c.pages,
    cost,
    effect,
    detail: effect + '｜材料：' + d.material,
    composition: mixText(c) + (c.charges === undefined ? '' : ' · 剩余 ' + c.charges + ' 次'),
    fatigue: c.k,
  }
}
const recipes: [string, string[], Element, Element, number, number][] = [
  ['热冲击', ['火球', '烈焰封锁', '炎幕蒸腾'], '火', '冰', 1, 3],
  ['超导寒流', ['链式电弧', '过载雷矛', '偏转磁场'], '电', '冰', 1, 3],
  ['等离子弧', ['火球', '天火印记'], '火', '电', 1, 3],
  ['聚光射线', ['折射光束', '炫目闪光', '散射光瀑'], '光', '火', 1, 3],
  ['熔岩陨星', ['黑洞坠击'], '重', '火', 1, 3],
  ['坍缩重锤', ['连环震击'], '力', '重', 1, 3],
  ['折射光幕', ['魔力护盾', '法术反制'], '魔', '光', 1, 4.5],
  ['爆燃飓风', ['火球', '炎锋献祭'], '火', '风', 1, 3],
  ['酸雾风暴', ['剧蚀爆发'], '蚀', '风', 1, 3],
  ['炽腐火毒', ['火球', '天火印记', '溶甲喷雾'], '火', '蚀', 1 / 3, 3],
  ['冻蚀霜毒', ['极寒凝视', '暴风雪幕', '溶甲喷雾'], '冰', '蚀', 1 / 3, 3],
  [
    '电磁脉冲',
    ['偏转磁场', '熔断解锁', '跃迁线圈', '过载雷矛', '链式电弧', '过载电容', '散射光瀑'],
    '电',
    '光',
    1 / 3,
    3,
  ],
  ['压蚀坍塌', ['引力塌陷', '重力压制'], '重', '蚀', 1, 3],
]
const materialEffects: Record<string, [string, number][]> = {}
function mat(names: string, effects: [string, number][]) {
  for (const n of names.split(' ')) materialEffects[n] = effects
}
mat('火焰箭 风刃 折光投影', [['直伤', 2]])
mat('寒冰锥 冰刃蓄凝', [['冰冻', 20]])
mat('闪电箭', [
  ['直伤', 1],
  ['麻痹', 25],
])
mat('引火种 天火印记', [['焚烧', 1]])
mat('斥力壁垒 凝滞锚点 偏转磁场 快进咒 回退咒 强行突进 重力沉锚 引力拓页 吹翻书页 龙卷风墙 腐血凝壳', [
  ['格挡', 2],
])
mat('源魔弹 瞬悟扩思', [['护盾', 1]])
mat('魔力护盾 法术反制', [
  ['护盾', 1],
  ['格挡', 1],
])
mat('火球 奥能震荡波 贯通重拳', [['直伤', 3]])
mat('冲量拳', [['动量', 1]])
mat('炎幕蒸腾', [
  ['格挡', 2],
  ['场温', 1],
])
mat('霜雾护壁', [
  ['格挡', 2],
  ['场温', -1],
])
mat('烈焰封锁', [
  ['直伤', -2],
  ['禁疗', 1],
])
mat('极寒凝视', [
  ['直伤', -1],
  ['冰冻', 30],
])
mat('暴风雪幕 脆化深寒', [['格挡', 3]])
mat('熔断解锁 跃迁线圈', [['麻痹', 25]])
mat('链式电弧', [['麻痹', 40]])
mat('过载电容', [['麻痹', 50]])
mat('电能涌动', [['麻痹', 60]])
mat('过载雷矛', [
  ['直伤', 4],
  ['过载', 1],
])
mat('高压雷暴', [
  ['直伤', 7],
  ['过载', 2],
])
mat('暗劲透体', [
  ['直伤', -1],
  ['内伤', 2],
])
mat('燃烬仪式', [
  ['直伤', -2],
  ['焚烧', 2],
])
mat('冰封仪式', [
  ['直伤', -4],
  ['格挡', 4],
])
mat('连环震击', [
  ['直伤', -3],
  ['格挡', 3],
])
mat('破盾冲撞', [
  ['直伤', -2],
  ['破格挡', 1],
  ['格挡', 1],
])
mat('崩山一击 星辰碾压', [['直伤', 7]])
mat('光矢 幻光迷惑 散射光瀑', [
  ['直伤', -1],
  ['炫目', 1],
])
mat('炫目闪光 移花接木', [['炫目', 1]])
mat('沸点分流', [['直伤', 2]])
mat('接地回路', [['麻痹', 15]])
mat('架返印', [['格挡', 3]])
mat('折射光束', [['直伤', 3]])
mat('棱镜连射', [
  ['直伤', -3],
  ['炫目', 1],
])
mat('引力牵引 黑洞坠击', [
  ['直伤', -2],
  ['势能', 2],
])
mat('重力压制', [
  ['易碎', 2],
  ['虚弱', 1],
])
mat('引力塌陷', [['重压', 1]])
mat('厚重壁垒', [['格挡', 3]])
mat('酸液滴 蚀甲箭 蚀骨蔓延 瘟疫酸雾 吞噬废页', [
  ['直伤', -1],
  ['侵蚀', 2],
])
mat('溶甲喷雾', [['侵蚀', 2]])
mat('剧蚀爆发', [
  ['直伤', -3],
  ['侵蚀', 2],
])
mat('顺风步 风神之怒', [['减费', 1]])
mat('疾风骤雨 烈风连斩', [['追击', 3]])
mat('驱散狂风', [
  ['直伤', -1],
  ['吹散', 1],
])
mat('燃页急催', [['下张火伤', 3]])
mat('炎锋献祭', [['引燃', 1]])
mat('凝魔咒', [['咒减费', 1]])

export function fusion(base: Card, other: Card): Card | string {
  const d = defs[base.name],
    m = defs[other.name],
    h = other.k === 0 ? handle[other.name] : undefined
  if (base.borrowed || other.borrowed) return '借阅夹试读牌已锁定，不可作为融合主体或材料'
  if (d.pool === 'law' || m.pool === 'law') return '界页用于改写位面法则，不可融合'
  if (base.uid === other.uid) return '主体和材料须为两张不同的牌'
  if (tierOrder.indexOf(m.tier) > tierOrder.indexOf(d.tier)) return '材料阶位高于主体'
  if (h && (d.tier === '阵' || base.handles.includes(h) || handle[base.name] === h))
    return '法阵或重复批注无法承接'
  if (!h && (m.pool === 'creation' || m.tier === '阵' || !materialEffects[other.name]))
    return '这张牌只可用作主体'
  const c = structuredClone(base),
    e = mainElement(base),
    f = mainElement(other)
  c.k++
  if (h) {
    c.handles.push(h)
    c.pages += (h === '穿魂' ? 0 : 1) + (c.handles.length > 1 ? 1 : 0)
    if (h === '二重') c.cost = Math.max(c.cost + 1, c.cost * 2)
    if (h === '扩散') c.cost++
    return c
  }
  if (!c.lineage.includes(f)) c.lineage.push(f)
  for (const el of elements) {
    const n = e === f ? (base.mix[el] ?? 0) / 2 : (base.mix[el] ?? 0) * 0.7 + (other.mix[el] ?? 0) * 0.3
    const v = (e === f ? Math.floor(n * 10 + 1e-8) : Math.round(n * 10)) / 10
    if (v) c.mix[el] = v
    else delete c.mix[el]
  }
  c.mix[e] =
    Math.round((100 - Object.entries(c.mix).reduce((s, [k, v]) => s + (k === e ? 0 : v), 0)) * 10) / 10
  if (
    ((base.name === '等离子弧' && f === '风') || (base.name === '爆燃飓风' && f === '电')) &&
    (['火', '电', '风'] as Element[]).every((el) => (c.mix[el] ?? 0) >= 22 && (c.mix[el] ?? 0) <= 45)
  )
    return card('等离子风暴', c.uid)
  for (const [name, bases, left, right, min, max] of recipes) {
    const a = c.mix[left] ?? 0,
      b = c.mix[right] ?? 0
    if (
      bases.includes(c.name) &&
      c.lineage.includes(e === left ? right : left) &&
      a >= 15 &&
      b >= 15 &&
      a / b >= min &&
      a / b <= max
    )
      return card(name, c.uid)
  }
  const fee = m.material.match(/^\+(\d+)费/)
  if (fee) c.cost += Number(fee[1])
  c.pages += (m.material.startsWith('+1页') ? 1 : 0) + (base.k === 0 ? 0 : base.k < 3 ? 1 : 2)
  const rate = [1, 0.75, 0.5, 0.25][Math.min(3, base.k)]
  for (const [key, v] of materialEffects[other.name]) {
    const value = v < 0 ? v : Math.floor(v * rate * (d.tier === '咒' && key === '直伤' ? 0.5 : 1))
    c.mods[key] = (c.mods[key] ?? 0) + value
  }
  return c
}
