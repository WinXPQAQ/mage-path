// Presentation only. Each value fits the card face; its tooltip carries conditions and timing.
import type catalog from './catalog.json'
import type { CardGlyphIcon, CardToken, Element } from './types'

export function token(icon: CardGlyphIcon, value: string, label: string, tip: string, tone?: CardToken['tone']): CardToken {
  return { icon, value, label, tip, tone }
}
// The modifier applies to the printed cast amount, never to a hit count, threshold,
// delayed reward or scaling coefficient that happens to use the same icon.
export interface PrintedGlyph extends CardToken {
  withBonus?: (bonus: number) => string
}
function adjusted(t: CardToken, statKey: string, withBonus: (bonus: number) => string): PrintedGlyph {
  return { ...t, statKey, value: withBonus(0), withBonus }
}
type Amount = number | string | ((bonus: number) => string)
const signed = (n: number) => n > 0 ? '+' + n : String(n)
const hits = (base: number, count: number) => (n: number) => Math.max(0, base + n) + '×' + count
function amount(icon: CardGlyphIcon, key: string, base: Amount, label: string, tip: string, tone: CardToken['tone'],
  format: (value: number) => string = String): PrintedGlyph {
  const t = token(icon, String(base), label, tip, tone)
  if (typeof base === 'string') return t
  return adjusted(t, key, typeof base === 'function' ? base : n => format(Math.max(0, base + n)))
}
const dmg = (v: Amount, tip = '对选定目标造成 ' + v + ' 点基础伤害。') =>
  amount('dmg', '直伤', v, '直伤', tip, 'dmg')
const aoe = (v: Amount, tip = '对所有存活敌人各造成 ' + v + ' 点基础伤害。') =>
  amount('aoe', '直伤', v, '全体伤害', tip, 'dmg')
const block = (v: Amount, tip = '本回合获得 ' + v + ' 点格挡，轮转时清空。') =>
  amount('block', '格挡', v, '格挡', tip, 'def')
const shield = (n: number, tip = '获得 ' + n + ' 点魔力护盾，剩余护盾跨回合保留。') =>
  amount('shield', '护盾', n, '魔力护盾', tip, 'def', signed)
const temp = (n: number) => adjusted(token(n > 0 ? 'temp_up' : 'temp_down', signed(n),
  n > 0 ? '升温' : '降温', '使战场温度' + (n > 0 ? '升高 ' : '降低 ') + Math.abs(n) + ' 点。'), '场温', d => signed(n + d))
const ice = (n: number, tip = '对目标施加 ' + n + '% 基础冰冻，影响行动后的滞缓积累。') =>
  amount('freeze', '冰冻', n, '冰冻', tip, 'debuff', v => v + '%')
const volt = (v: Amount, tip = '对目标施加 ' + v + '% 麻痹，每累计 100% 推迟一次行动。') =>
  amount('paralyze', '麻痹', v, '麻痹', tip, 'debuff', n => n + '%')
const burn = (n: number, tip = '对命中的敌人施加 ' + n + ' 层焚烧，轮转时造成伤害。') =>
  amount('burn', '焚烧', n, '焚烧', tip, 'debuff')
const ignite = (n: number, tip = '施加 ' + n + ' 层引燃。每层在轮转时扣除当前生命的 10%，敌人行动后消耗一层。') =>
  token('ignite', String(n), '引燃', tip, 'debuff')
const corrode = (n: number, tip = '对命中的敌人施加 ' + n + ' 层侵蚀，削弱其获得的格挡并增强含蚀直伤。') =>
  amount('corrode', '侵蚀', n, '侵蚀', tip, 'debuff')
const glare = (n: number, tip = '施加 ' + n + ' 层炫目。每层使下次攻击伤害降低 25%，最多计算三层。') =>
  amount('dazzle', '炫目', n, '炫目', tip, 'debuff')
const inside = (n: number) => amount('bleed', '内伤', n, '内伤', '施加 ' + n + ' 层内伤。目标攻击前受等层穿挡伤，轮转时层数减半。', 'debuff')
const overload = (n: number, tip = '下回合锁定 ' + n + ' 点魔力。') => amount('overload', '过载', n, '过载', tip, 'cost')
const momentum = amount('momentum', '动量', 1, '动量', '获得 1 层动量，本回合后续力主导牌的伤害和格挡获得加成。', 'buff', signed)
const pierce = token('pierce', '穿挡', '穿透格挡', '直伤绕过敌方格挡，直接扣除生命。', 'dmg')
const disperse = token('special', '驱散', '吹散增益', '目标有力量时移除 1 点力量，否则削减最多 4 点格挡。')
const through = token('splash', '后排60%', '贯通', '后方第一个存活敌人受到主伤的 60%。击杀前排时，较高的溢出伤害贯通至后排。', 'dmg')
const mana = (value: string, label: string, tip: string) => token('mana', value, label, tip)
const extra = (value: string, label: string, tip: string) => token('special', value, label, tip)
const potential = (n: number) => adjusted(token('potential', '', '势能', '每个非快速拍位增加 ' + n + ' 点基础伤害，第一拍起算。', 'dmg'), '势能', d => '拍×' + (n + d))
const windowMove = (n: number) => token('window', n > 0 ? '+2' : '−2', '移动书窗', '入队即锁定已排法术，并将当前窗口向' + (n > 0 ? '前' : '后') + '移动两张。')
export const quickToken = token('quick', '快速', '快速施法', '本牌不占非快速拍位，敌方不会仅因打出本牌而插入一动。')
export const spellGlyphs = {
  火焰箭: [dmg(4), temp(1)],
  引火种: [dmg(2), burn(2), temp(1)],
  炎幕蒸腾: [block(4), token('temp_down', '蒸发换格挡', '蒸发换挡', '场温为正时消耗其一半（向下取整，至少 1），每点换取 3 点额外格挡。')],
  燃页急催: [token('sleep', '左1', '灼毁休眠', '入队即锁定已排法术，本轮窗口最左侧书页休眠。'),
    token('window', '+2', '展开书窗', '本轮最多再展开两张，至少留一张在窗外。'), dmg('+4', '本回合下张造成直伤的火主导法术增加 4 点伤害。')],
  烈焰封锁: [dmg(7), token('seal', '禁疗', '封锁治疗', '目标本回合无法恢复生命。'), temp(1)],
  火球: [dmg(n => Math.max(0, 11 + n) + '(单' + Math.max(0, 12 + n) + ')', '主目标受到 11 点基础伤害，只剩一个敌人时集中为 12 点。'),
    token('splash', '4', '相邻溅射', '多敌时，主目标左右相邻的存活敌人各受 4 点基础溅射伤害。', 'dmg'), temp(2)],
  天火印记: [dmg(4), burn(3), extra('≥10变形', '天火印', '标记目标。其焚烧达到 10 层后，本牌在本战变为天火降临，全体 16 伤并施加 2 层引燃。')],
  炎锋献祭: [token('purity', '+2', '临时纯度', '本回合魔力纯度提高 2 点，基础直伤倍率增加 30 个百分点。'),
    extra('炽刃', '下轮追加', '下回合开始免费施放一次炽刃，造成 6 伤并升温 1 点。')],
  燃烬仪式: [aoe(7), burn(3), ignite(2), mana('下轮+2', '击杀奖励', '直接击杀时场温 +3。若仍有敌人，下回合额外获得 2 魔力。一次击杀多名敌人也只触发一次。')],
  焚天余烬阵: [temp(3), token('charge', '4轮', '余烬蓄能', '激活后每轮开始升温 2 点。'),
    aoe('火伤×80%', '经过四次轮转，引爆期间累计火系伤害的 80%，对全体造成可格挡伤害。')],
  寒冰锥: [dmg(5), ice(15), temp(-1)],
  霜雾护壁: [block(6), ice(15, '对所有敌人各施加 15% 基础冰冻。'), temp(-1)],
  凝滞锚点: [token('window', '锚1', '冰封锚定', '入队锁定队列，选定另一张当前书页，下轮优先留在窗口内。'), block(5), temp(-1)],
  极寒凝视: [dmg(4), ice(30), temp(-2), token('slow', '≥50%', '冻结判定', '基础冰冻达 50% 时判定冻结，极纯冰主导降至 40%。只保留目标的一张行动并推到队尾。')],
  暴风雪幕: [aoe(6, '全体各受 6 伤；本战曾被推迟的目标额外受 4 伤。'), ice(20, '对全体各施加 20% 基础冰冻。'), temp(-2)],
  冰刃蓄凝: [block(7), ice(20), extra('碎冰绝杀', '变形', '施放后变为 2 费碎冰绝杀，消耗目标一半冰冻，造成 10 加原冰冻值四分之一的伤害，随后还原。')],
  脆化深寒: [dmg(hits(5, 2), '造成两段各 5 伤，目标已冻结或冰封时改为四段，并阻止本回合末场温自然回归。'), temp(-1)],
  冰封仪式: [block(9), ice(35), temp(-3), token('ice_seal', '满冻≤−4', '冻结与冰封', '冰冻达到 50%（极纯冰主导为 40%）判定冻结。满 100% 且降温后场温不高于 −4 时清空剩余意图。')],
  永冬凛域阵: [temp(-5), token('freeze', '15%', '每轮积冻', '持续整战，冰冻不再自然衰减，每次轮转全体冰冻增加 15%。'), block('推迟+6', '每次触发冰冻滞缓推迟时获得 6 格挡。')],
  闪电箭: [dmg(6), volt(25)],
  偏转磁场: [block(n => (3 + n) + '+2/过载', '获得 3 格挡，每点当前或待锁定过载额外增加 2 格挡。'), token('delay', '+6挡', '磁场防护', '本回合每次麻痹推迟额外获得 6 格挡。')],
  熔断解锁: [token('overload', '清空', '解除过载', '入队时锁定队列并清除全部已锁定与待锁定过载。'), mana('+1/点', '返还魔力', '每清除一点过载，立即返还一点本回合魔力。'),
    dmg(n => Math.max(0, 4 + n) + '/点', '每清除一点，对目标结算一段 4 伤。'), volt(n => '15%/点' + (n ? signed(n) + '%' : ''), '每清除一点过载，向目标施加 15% 基础麻痹。')],
  跃迁线圈: [dmg(3), volt(20), token('delay', '电火花', '触发线圈', '本回合每次电推迟向队首插入免费电火花，造成 4 伤与 15% 麻痹。')],
  过载雷矛: [dmg(n => Math.max(0, 12 + n) + '(载' + Math.max(0, 16 + n) + ')', '造成 12 伤，已有过载或待锁定过载时提高至 16 伤。'), volt(30), overload(1)],
  链式电弧: [dmg(hits(4, 3), '在敌人之间弹射三次，每次 4 伤；单敌时击中同一目标两次。'), volt(20, '每次弹射命中施加 20% 麻痹。'),
    token('surge', '+1', '电涌', '每次击中曾被推迟的目标额外叠加 1 层电涌。')],
  过载电容: [mana('+3', '临时魔力', '入队即锁定队列并立即获得 3 点本回合魔力。'), volt(20), overload(2)],
  电能涌动: [volt(40), token('surge', '3轮', '累积电涌', '持续三回合，每次麻痹推迟叠加 1 层电涌。'),
    token('short_circuit', '5层', '短路', '积满 5 层时消耗 5 层，销毁敌方下一张意图；本轮已无意图则在下轮生效。')],
  高压雷暴: [aoe(n => Math.max(0, 13 + n) + '(单' + Math.max(0, 19 + n) + ')', '全体各受 13 伤，单敌时集中为 19 伤。'), volt(n => (60 + n) + '%/' + (80 + n) + '%', '全体各受 60% 麻痹，单敌时改为 80%。'), overload(2, '下回合过载 2；本次击杀任意敌人则免除这两点。')],
  超频谐振阵: [volt(50, '初次激活施加 50% 麻痹。'), token('charge', '+1/轮', '指数蓄能', '每轮蓄能加一，上限六层，同时持续承受 1 点过载。'),
    dmg(n => '4×2^层' + (n ? signed(n) : ''), '再次施放为 0 费：造成 4 × 2 的蓄能层数次方的伤害，附 100% 麻痹并终止法阵。')],
  源魔弹: [dmg(2), shield(1)], 凝魔咒: [dmg(3)],
  魔力护盾: [shield(4)], 快进咒: [windowMove(2), shield(2)], 回退咒: [windowMove(-2), shield(2)],
  瞬悟扩思: [token('window', '+2', '临时展窗', '入队锁定队列，本轮最多再展开两张，至少留一张在窗外。'), token('shield', '+2', '下轮获盾', '下回合开始时获得 2 魔力护盾。')],
  法术反制: [token('counter', '1张', '法术反制', '取消目标剩余意图中首张法术（咒/术/式/阵），跳过物理意图。'), shield(3)],
  奥能震荡波: [aoe(n => (4 + n) + '+盾×25%', '对全体各造成 4 加当前护盾四分之一（向下取整）的基础伤害。')],
  闪回术: [mana('耗尽', '满魔施放', '仅满魔时可打出，支付本轮魔力上限。'), extra('重放', '闪回', '按上回合记录的原顺序重放我方队列中的非闪回法术。')],
  源魔永恒阵: [shield(8), mana('递增减缓', '咒语永动', '普通咒同轮每打两次才递增一费，凝魔咒每三次才递增一费。'), token('shield', '+3', '每三牌获盾', '法阵持续期间，本回合每结算第三张我方牌获得 3 护盾。')],
  冲量拳: [dmg(2), momentum], 斥力壁垒: [block(7), momentum],
  强行突进: [dmg(5), momentum, token('delay', '换拍', '突进换拍', '让我方下一张牌先结算。若目标没有格挡，推迟其下一动。')],
  暗劲透体: [dmg(5), inside(4)],
  破盾冲撞: [dmg(9, '造成 9 伤，同时额外破坏目标格挡。'), momentum, mana('下轮+1', '破挡奖励', '击破已有格挡时额外获得 2 层动量，下回合额外获得 1 魔力。')],
  贯通重拳: [dmg(11), through, inside(2)], 连环震击: [dmg(hits(5, 3), '三段各造成 5 伤，每段均获得动量加成。'), block(3)],
  崩山一击: [dmg(28, '造成 28 伤，动量对本次伤害的加成翻倍。'), through, inside(5), block(10)],
  反震力场阵: [block(12), token('counter', '60%', '完全格挡反震', '用格挡完全挡住攻击时反震 60% 的该段伤害，并附 2 层内伤。'),
    token('momentum', '保留½', '动量延续', '每轮保留上一轮一半动量，向下取整。')],
  光矢: [dmg(2)], 炫目闪光: [dmg(3), glare(1, '施加 1 层炫目；若已有炫目，改为 2 层并在下回合开始多获 1 魔力。')],
  幻光迷惑: [token('deflect', '换序', '迷惑', '互换目标敌人剩余队列中指定的两张意图。'), glare(1)],
  折光投影: [token('mirror', '60%', '光影投影', '在队尾免费重放当前窗口另一张选定的非阵牌，以 60% 强度结算。')],
  折射光束: [dmg(n => Math.max(0, 9 + n) + '/' + Math.max(0, 12 + n), '造成 9 伤，有格挡或炫目的目标受到 12 伤。'), pierce],
  移花接木: [token('deflect', '转向', '攻击偏折', '使目标下一次攻击转向另一名指定敌人；仅剩它时以 75% 伤害攻击自身。')],
  散射光瀑: [aoe(5), pierce, glare(1)], 棱镜连射: [dmg(hits(6, 2), '造成两段各 6 伤；击杀后下张牌获得快速。'), pierce, glare(1)],
  折光棱镜阵: [glare(2, '激活时对全体敌人施加 2 层炫目。'), extra('首慢变快', '棱镜领域', '每轮打出的第一张非快速牌获得快速。所有快速牌的伤害增加 35%。')],
  引力牵引: [dmg(3), potential(2)], 重力压制: [dmg(3), token('fragile', '2轮', '易碎', '目标两轮内获得格挡减少 25%，被破挡时额外受伤。'), token('weak', '1轮', '虚弱', '目标本轮攻击伤害降低 25%。')],
  重力沉锚: [block(4), token('sleep', '下轮施放', '沉底蓄势', '入队锁定队列，使指定的另一张窗口牌本轮休眠，并在下轮开始免费施放。')],
  厚重壁垒: [block(n => (6 + n) + '+页×70%', '获得 6 加全书总页数的 70%（向下取整）点格挡。')],
  引力塌陷: [aoe(4), potential(2), token('heavy', '2轮', '易碎与重压', '全体敌人获得两轮易碎与重压，压低获得的格挡。')],
  引力拓页: [token('page', '+4', '临时书页', '书尾加入一张占四页的陨铁压石：2 费、16 伤、虚弱两轮，施放后本战移除。')],
  黑洞坠击: [dmg(9), potential(3), token('fragile', '破挡+25%', '易碎压碎', '若目标易碎且本击足以破除已有格挡，本次伤害提高 25%。')],
  星辰碾压: [aoe(26, '先粉碎所有敌人的全部格挡，再对全体各造成 26 基础伤害。'), potential(5), token('weak', '3轮', '虚弱与易碎', '全体敌人获得三轮虚弱与易碎。')],
  奇点引力阵: [token('heavy', '永久', '永久重压', '对全体施加持续本战的重压。'), token('potential', '1/页', '压轴势能', '每轮开始按全书总页数蓄积势能，队尾牌结算直伤时附加等量伤害并清空。')],
  风刃: [dmg(n => Math.max(0, 2 + n) + '(第3张起×2)', '基础 2 伤，本轮第三张及以后的我方牌改为两段。')],
  顺风步: [block(5), mana('下张−1', '顺风减费', '紧随本牌入队的一张牌少付 1 魔力，最低为零。')],
  吹翻书页: [token('window', '+1', '临时展窗', '入队锁定队列，本轮最多再展开一张，至少留一张在窗外。本牌为本轮第三张或更后时，新显露的书页少付 1 费。')],
  驱散狂风: [dmg(7), disperse, token('temp', '±1', '放大温差', '正温时升温 1，负温时降温 1，零度不变。')],
  疾风骤雨: [extra('微风刃', '追加风刃', '本轮随后每张非衍生且不是微风刃的牌结算后，队首插入免费微风刃，造成 3 伤。')],
  龙卷风墙: [aoe(6, '每个目标先失去最多 4 格挡，再受到 6 基础伤害。'), block(5), mana('下轮+1', '顺风回魔', '下轮开始获得一点临时魔力。')],
  烈风连斩: [dmg(n => hits(4, 3)(n) + '/5', '每段 4 伤，通常三段，本轮第三张及以后改为五段。'), token('temp', '热+2/冷冻', '场温附效', '结算前为正温时升温 2，负温时施加 20% 冰冻。')],
  风神之怒: [aoe(hits(5, 2), '全体敌人各受两段 5 伤。'), mana('下轮−1', '下轮减费', '下轮打出的牌少付 1 费，最低为零。')],
  苍穹御风阵: [mana('上限+1', '超限施放', '打出费用以本轮魔力上限加一为起点计算。'), mana('全书−1', '御风领域', '激活后整战所有卡牌少付 1 费，最低为零。')],
  酸液滴: [dmg(1), corrode(2)], 蚀甲箭: [dmg(4), corrode(2)],
  腐血凝壳: [block(n => (3 + n) + '+蚀×1.5', '获得 3 加目标侵蚀层数的 1.5 倍（向下取整）点格挡。'), corrode(1)],
  吞噬废页: [token('sleep', '溶解1', '酸蚀废页', '入队锁定队列并溶解指定的另一张非阵书页，本战移出轮转，至少保留一张。'), block(4), corrode(3)],
  溶甲喷雾: [dmg(5), token('corrode', '转挡≤6', '溶甲', '先将目标最多六点格挡等量转化为侵蚀。')],
  蚀骨蔓延: [dmg(4), corrode(3), token('pierce', '无挡增殖', '蚀骨蔓延', '若轮转时目标没有格挡，侵蚀增殖 50%（向上取整），再按增殖后的层数造成穿挡伤害。')],
  瘟疫酸雾: [aoe(4), corrode(2), extra('传染', '死亡传染', '本回合结算中死亡的敌人将全部侵蚀层数传给另一名存活敌人。')],
  剧蚀爆发: [dmg(hits(4, 2), '对目标造成两段各 4 基础伤害。'), corrode(4), token('pierce', '蚀×1', '剧蚀引爆', '附加等于目标当前侵蚀层数的穿格挡伤害。')],
  酸雨侵蚀阵: [token('corrode', '融挡', '酸雨领域', '激活时将全敌现有格挡等量转成侵蚀；每轮侵蚀增长 25%（向上取整，至少两层）。'),
    token('pierce', '蚀×50%', '行动酸蚀', '敌方行动后承受当前侵蚀一半的穿挡伤害，向下取整。')],
  穿魂咒: [dmg(8), pierce], 二重唱: [dmg(hits(3, 2), '连续造成两段各 3 伤。')],
  蔓延: [dmg(3), extra('续2轮', '延长施放', '除当下造成伤害外，接下来两轮开始时各重放一次。')],
  瞬光引: [dmg(4)], 回响律: [dmg(n => Math.max(0, 9 + n) + '/' + Math.max(0, 13 + n), '通常造成 9 伤，上一张我方牌同主导属性时提高至 13 伤。')],
  扩域环: [aoe(6)], 聚能核: [dmg(18), overload(2)], 回溯印: [dmg(10), shield(3)],
  热冲击: [dmg(11), token('temp', '清零×2伤', '消耗温差', '清零场温，每消耗一点绝对温差增加 2 点基础伤害。'),
    extra('热燃/冷冻', '冷热转化', '每点正温转为一层焚烧，每点负温转为 10% 冰冻，立即判定冻结（基础阈值 50%）或冰封（100%）。')],
  超导寒流: [dmg(7), volt(25), token('defer', '冰电双延', '超导延期', '本轮施加麻痹时额外计入目标冰冻值，并触发一次滞缓判定。冰电同时推迟时，首张意图移入下回合末。')],
  等离子弧: [dmg(11), volt(n => '10%/燃' + (n ? signed(n) + '%' : ''), '目标每层焚烧额外施加 10% 麻痹。'), token('delay', '升温+2', '等离子放电', '本轮每次电推迟升温 2，并按目标当前焚烧层数造成一次穿挡伤害。')],
  聚光射线: [dmg(9), pierce, burn(2), temp(1), ignite(1, '命中已有焚烧的目标时追加一层引燃。')],
  熔岩陨星: [dmg(10), adjusted(token('potential', '', '熔岩势能', '每个非快速拍位及目标每层焚烧各增加 3 点基础伤害。'), '势能', n => '(拍+燃)×' + (3 + n))],
  坍缩重锤: [dmg(11), token('potential', '碎挡转伤', '坍缩', '清空目标格挡，按碎挡数 ×（1 + 0.2 × 非快速拍位）向下取整追加伤害，再加双倍动量。')],
  折射光幕: [shield(2), token('mirror', '反弹1段', '折射', '免受下一次对法师的单段攻击，并将该段伤害反弹给攻击者。')],
  爆燃飓风: [dmg(8), temp(2), token('temp_up', '施法+1/2', '爆燃风场', '本轮敌我法术结算额外升温 1，火系法术改为额外升温 2。')],
  酸雾风暴: [dmg(hits(3, 4), '四段各 3 基础伤害，每段均计算侵蚀增伤。'), corrode(3), disperse],
  炽腐火毒: [dmg(6), token('fire_poison', '4', '火毒', '施加四层火毒，轮转时与焚烧一同扣血；火或蚀主导直伤按层增伤并继续积毒。'), temp(1)],
  冻蚀霜毒: [block(5), token('ice_poison', '4', '冰毒', '施加四层冰毒，阻止冰冻自然衰减，每轮每层追加 4% 冰冻，冰或蚀主导直伤按层增伤。'), temp(-2)],
  电磁脉冲: [aoe(6), pierce, volt(45), glare(1), disperse],
  压蚀坍塌: [dmg(4, '基础 4 伤，目标每层侵蚀额外增加 2 伤。'), potential(2), token('fragile', '2轮', '施加易碎', '目标获得两轮易碎。'), corrode(2)],
  等离子风暴: [burn(4), token('surge', '2', '电涌', '施加两层电涌。'), mana('队首−1', '三系减费', '首张入队时，本轮后续火、电、风主导牌少付 1 费。'),
    dmg(n => '队尾引爆' + (n ? signed(n) : ''), '队尾结算时，按原有两种层数互转：追加等量焚烧和最多五层电涌，再按焚烧×2 加电涌×3 造成伤害。')],
  沸点分流: [block(n => (5 + n) + '/' + (6 + n), '绝对温差小于 2 时获得 5 格挡并升温 2。'), aoe(11, '否则消耗两点温差，全体各受 11 伤；消耗正温追加 2 焚烧，消耗负温另获 6 格挡。')],
  接地回路: [token('defer', '攻击延至下轮', '攻击延期', '目标下一动为攻击且至少有 25% 麻痹时，消耗 25% 麻痹，把该攻击移至下轮末并造成 14 伤。'), dmg(14, '成功延期时对目标造成 14 基础伤害。'), block(7, '无法延期时获得 7 格挡。'), volt(40, '无法延期时施加 40% 麻痹。')],
  架返印: [block(6), token('counter', '12～22', '首击架返', '盯防目标本轮下一意图。其首段攻击完全被格挡时，反打 12 加被挡伤害（最多加 10）。')],
  陨铁压石: [dmg(16), token('weak', '2轮', '虚弱', '施加两轮虚弱，目标攻击伤害降低 25%。'), extra('一次', '临时书页', '施放后本战移出法术书。')],
  炽刃: [dmg(6), temp(1)], 电火花: [dmg(4), volt(15)], 微风刃: [dmg(3)],
  天火降临: [aoe(16), ignite(2)], 碎冰绝杀: [dmg(n => (10 + n) + '+冻×¼', '按原冰冻值的四分之一向下取整增加伤害，消耗目标一半冰冻，随后恢复冰刃蓄凝。')],
} satisfies Record<keyof typeof catalog | '陨铁压石' | '炽刃' | '电火花' | '微风刃' | '天火降临' | '碎冰绝杀', CardToken[]>

export const lawGlyphs: Record<Element, CardToken[]> = {
  火: [burn(4, '立即对全体敌人施加四层焚烧。'), temp(3)], 冰: [ice(40, '全体敌人冰冻增加 40%。'), temp(-4)], 电: [volt(75, '全体敌人麻痹增加 75%。')],
  魔: [shield(10)], 力: [block(12)], 光: [glare(2, '对全体施加两层炫目。')], 重: [token('weak', '3轮', '全体虚弱', '对全体施加三轮虚弱。')],
  风: [mana('下轮+3', '风域回魔', '下轮开始多获三点魔力。')], 蚀: [corrode(5, '立即对全体敌人施加五层侵蚀。')],
}

// These keys are the modifier names consumed by fusion/cast, including boolean-like modifiers.
const modifierGlyphs: Record<string, [CardGlyphIcon, string]> = {
  直伤: ['dmg', '调整主体每段基础直伤。'], 格挡: ['block', '调整施放时获得的格挡。'],
  护盾: ['shield', '调整施放时获得的魔力护盾，护盾跨轮保留。'], 焚烧: ['burn', '对命中目标施加焚烧。'],
  冰冻: ['freeze', '增加对目标施加的基础冰冻百分比。'], 麻痹: ['paralyze', '增加对目标施加的基础麻痹百分比。'],
  场温: ['temp', '调整施放后战场温度的变化。'], 禁疗: ['seal', '使目标本轮无法回血。'],
  引燃: ['ignite', '对焚烧达到六层的目标额外施加引燃。'], 动量: ['momentum', '获得动量，强化本轮后续力主导牌。'],
  过载: ['overload', '增加下轮锁定的魔力点数。'], 内伤: ['bleed', '目标攻击前按内伤层数自损生命。'],
  侵蚀: ['corrode', '对目标施加侵蚀，削弱其获得的格挡并增强含蚀直伤。'],
  炫目: ['dazzle', '对目标施加炫目，降低其下次攻击伤害。'],
  破格挡: ['block', '主体造成直伤前额外破坏格挡。'], 势能: ['potential', '每个非快速拍位增加相应点数的伤害。'],
  易碎: ['fragile', '施加两轮易碎，降低新获格挡，破挡时追加伤害。'], 虚弱: ['weak', '施加虚弱，降低目标攻击伤害。'],
  重压: ['heavy', '施加两轮重压，压低目标新获格挡。'], 减费: ['mana', '紧随主体入队的一张牌减费，最低为零。'],
  追击: ['dmg', '主体直伤结算后向目标追加一次伤害。'], 吹散: ['special', '削减力量；无力量时最多削减四点格挡。'],
  下张火伤: ['dmg', '强化本轮下一张火主导直伤牌。'], 咒减费: ['mana', '主体为咒时抵消同轮重复施放的递增费用，最低为零。'],
}
export function modifierToken(key: string, n: number, material: boolean): CardToken {
  const [glyph, rule] = modifierGlyphs[key] ?? ['special', '调整主体的' + key + '属性。']
  const icon = key === '场温' ? (n > 0 ? 'temp_up' : 'temp_down') : glyph
  const amount = (n > 0 ? '+' : '') + n + (key === '冰冻' || key === '麻痹' ? '%' : '')
  const explanation = material ? '普通融合基础值；正收益随主体疲劳衰减，向下取整。'
    + (key === '直伤' && n > 0 ? '咒阶主体的直伤正收益另减半。' : '') : '此数值是已计入本牌的融合修正。'
  return token(icon, amount, (material ? '' : '融合') + key, key + amount + '。' + rule + explanation,
    n < 0 || key === '过载' ? 'cost' : icon === 'dmg' ? 'dmg' : 'buff')
}
