// 战斗关键词：24×24 墨线图标 + 名称 + 一句话解释。
// 牌面详情按效果文本自动匹配；顶栏、铭牌的状态徽标按状态键取图标。
import type { CardView } from '../../game/types'

const INK = '#120e18'

export interface Keyword {
  name: string
  /** 文本中同义出现的写法（如「升温」归到「场温」） */
  alias?: string[]
  desc: string
  color: string
  /** 24×24 内的图形，fill 用 {C} 占位 */
  shape: string
  /** 只作图标，不在详情里单列解释（伤害、魔力这类不言自明的词） */
  plain?: boolean
}

const S = `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`
const line = (d: string, c = '{C}') =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
const SHIELD = 'M12 2.5 L20 5.5 C20 13 17 18 12 21.5 C7 18 4 13 4 5.5Z'
const HEART = 'M12 21 C5 16 2.5 12 3 8.5 C3.5 5 7.5 4 12 8 C16.5 4 20.5 5 21 8.5 C21.5 12 19 16 12 21Z'
const DROP = 'M12 2.5 C15 7 19 11 19 15 A7 7 0 0 1 5 15 C5 11 9 7 12 2.5Z'
const BOLT = 'M13.5 2 L5 13.5 H11 L9.5 22 L19 9.5 H13Z'
const STAR = 'M12 2 L14.3 8.8 L21 7 L16.6 12 L21 17 L14.3 15.2 L12 22 L9.7 15.2 L3 17 L7.4 12 L3 7 L9.7 8.8Z'
const CUBE = 'M4 8 L12 4 L20 8 V16 L12 20 L4 16Z'
/** 物理：交叉短刃压在锻铁重锤上的徽章 */
export const PHYSICAL = `<path d="M4.5 4.5 L15 15 M19.5 4.5 L9 15" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="M4.5 4.5 L15 15 M19.5 4.5 L9 15" fill="none" stroke="#eef2f8" stroke-width="2.2" stroke-linecap="round"/><path d="M6 13.5 L10.5 18 M18 13.5 L13.5 18" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><rect x="7" y="16" width="10" height="6" rx="1.4" fill="{C}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M12 16 V12.5" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M8.6 18 H15.4" stroke="#fff" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>`
const SNOW = 'M12 3 V21 M4.2 7.5 L19.8 16.5 M4.2 16.5 L19.8 7.5'

export const KEYWORDS: Keyword[] = [
  { name: '伤害', alias: ['伤'], plain: true, color: '#ff6a4a', desc: '扣除目标格挡后再扣生命。', shape: `<path d="${STAR}" fill="{C}" ${S}/>` },
  { name: '魔力', plain: true, color: '#5ae0ff', desc: '排入法术时扣除，下回合重置。', shape: `<path d="M12 2 L18.5 9 L12 22 L5.5 9Z" fill="{C}" ${S}/><path d="M5.5 9 H18.5 M12 2 V22" fill="none" ${S}/>` },
  { name: '回血', alias: ['回复', '治疗'], plain: true, color: '#6ad05a', desc: '回复生命，不超过上限。', shape: `<path d="${HEART}" fill="{C}" ${S}/><path d="M10.2 9 H13.8 V11.6 H16.4 V15.2 H13.8 V17.8 H10.2 V15.2 H7.6 V11.6 H10.2Z" fill="#f0fff0" stroke="${INK}" stroke-width="1"/>` },
  { name: '格挡', color: '#c8dcff', desc: '本回合先于魔盾和生命抵挡伤害，回合结束清零。', shape: `<path d="${SHIELD}" fill="{C}" ${S}/><path d="M8 9 H16" fill="none" ${S}/>` },
  { name: '魔盾', alias: ['护盾', '魔力护盾'], color: '#7fe8ff', desc: '先于生命吸收伤害，可跨回合保留；被一击打穿时仍扣 1 生命。', shape: `<path d="M12 2 L20 6.5 V14 L12 22 L4 14 V6.5Z" fill="{C}" ${S}/><path d="M12 6 L16.5 8.6 V13 L12 17.5Z" fill="#e6fbff"/>` },
  { name: '动量', color: '#ffc85a', desc: '力系法术获得的格挡额外加上动量层数。', shape: `<path d="M3 5 H8 L14 12 L8 19 H3 L9 12Z M11 5 H16 L22 12 L16 19 H11 L17 12Z" fill="{C}" ${S}/>` },
  { name: '场温', alias: ['升温', '降温'], color: '#ff9a50', desc: '全场温度 −10 到 +10；每 +1 度火系伤害 +5%，低温利于冰冻。', shape: `<path d="M10 4 A2 2 0 0 1 14 4 V13.6 A4.6 4.6 0 1 1 10 13.6Z" fill="#fff4e8" ${S}/><circle cx="12" cy="17.4" r="2.6" fill="{C}"/><path d="M12 8 V16" stroke="{C}" stroke-width="2.4" stroke-linecap="round"/>` },
  { name: '快速', alias: ['瞬发'], color: '#7ff6ff', desc: '不占交错拍位：抢在敌人下一动之前连续施放。', shape: `<path d="M3 13 L14 4 L12.5 9.5 H21 L10 20 L11.5 14.5Z" fill="{C}" ${S}/>` },
  { name: '焚烧', color: '#ff6a3a', desc: '回合结束时受等量伤害，随后层数 −1。', shape: `<path d="M12 2 C16 7 19 10 18 15 C17 19 14.5 21.5 12 21.5 C8 21.5 5.5 18.5 6 14.5 C6.5 11 9 10 9 6.5 C11 8.5 11 10 12 11 C13 8 12 5 12 2Z" fill="{C}" ${S}/><path d="M12 13 C14 15 14 18 12 19.5 C10 18 10 15 12 13Z" fill="#ffd27a"/>` },
  { name: '引燃', color: '#ffb040', desc: '每层在回合结束时造成目标当前生命 10% 的伤害。', shape: `<path d="${STAR}" fill="{C}" ${S}/><circle cx="12" cy="12" r="3" fill="#fff4c8"/>` },
  { name: '涂油', color: '#c8a050', desc: '你被涂上油；敌人遇油的攻击会额外 +5 伤。', shape: `<path d="${DROP}" fill="#3a2c18" ${S}/><path d="M9 14 C9 12 10 10.5 11 9.5" fill="none" stroke="{C}" stroke-width="2" stroke-linecap="round"/>` },
  { name: '冰冻', color: '#a4f2ff', desc: '敌人每次行动累积等量滞缓；冰冻满 100% 可被冻结或冰封。', shape: line(SNOW) },
  { name: '滞缓', color: '#9fe0ff', desc: '累积到 100% 时推迟敌人下一次行动。', shape: `<path d="M6 3 H18 V5 C18 9 14 10.5 14 12 C14 13.5 18 15 18 19 V21 H6 V19 C6 15 10 13.5 10 12 C10 10.5 6 9 6 5Z" fill="{C}" ${S}/><path d="M9 19 H15 L12 16Z" fill="${INK}"/>` },
  { name: '冻结', color: '#a4f2ff', desc: '敌人本回合只保留一次攻击，并等你的队列全部打完才出手。', shape: `<path d="${CUBE}" fill="{C}" ${S}/><path d="M4 8 L12 12 L20 8 M12 12 V20" fill="none" ${S}/>` },
  { name: '冰封', color: '#6fc8ff', desc: '清空敌人本回合全部意图，之后 3 回合免疫冻结。', shape: `<path d="${CUBE}" fill="{C}" ${S}/><path d="M12 7 V17 M7.7 9.5 L16.3 14.5 M7.7 14.5 L16.3 9.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>` },
  { name: '麻痹', color: '#ffe45c', desc: '满 100% 推迟敌人下一次行动；接地回路可消耗 25% 把它的攻击移入下回合。', shape: `<path d="${BOLT}" fill="{C}" ${S}/>` },
  { name: '电涌', color: '#c9bcff', desc: '积满 5 层时短路，直接销毁敌人下一张意图。', shape: `<path d="${BOLT}" fill="{C}" ${S}/><path d="M2 20 Q5 17 8 20 T14 20" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>` },
  { name: '短路', color: '#ffe45c', desc: '敌人的一张意图被销毁，本回合不会发动。', shape: `<path d="M12.5 2 L5 12 H10 L9.2 14Z M15 10.5 L14.2 12.5 H19 L10.5 22 L12 14.5Z" fill="{C}" ${S}/><path d="M17 3 L21 7 M21 3 L17 7" fill="none" ${S}/>` },
  { name: '推迟', alias: ['顺延', '移入下轮'], color: '#7fd8ff', desc: '敌人的下一次行动顺延一拍（或整张移到下回合）。', shape: `<circle cx="11" cy="13" r="8" fill="{C}" ${S}/><path d="M11 8.5 V13 L14.5 15" fill="none" ${S}/><path d="M16 2.5 L20.5 5 L16 7.5Z" fill="${INK}"/>` },
  { name: '侵蚀', color: '#bcff44', desc: '敌方格挡意图减少侵蚀值的一半；蚀系伤害逐段利用侵蚀，回合末 −1。', shape: `<path d="${DROP}" fill="{C}" ${S}/><circle cx="10" cy="15" r="1.8" fill="#f2ffd8"/><circle cx="14" cy="11.5" r="1.2" fill="#f2ffd8"/>` },
  { name: '禁疗', color: '#ff9a5a', desc: '本回合目标无法回血，回血意图失效。', shape: `<path d="${HEART}" fill="#6ad05a" ${S}/>${line('M4.5 4.5 L19.5 19.5')}` },
  { name: '易碎', color: '#d8c8ff', desc: '格挡被打破的那一击额外 +4 伤；重系纯伤 +20%。', shape: `<circle cx="12" cy="12" r="9" fill="{C}" ${S}/><path d="M12 3 L10.5 9 L14 12 L11 16 L12.5 21" fill="none" ${S}/>` },
  { name: '虚弱', color: '#b8b0c8', desc: '敌人攻击伤害 −25%。', shape: `<path d="M9 3 H15 V12 H19 L12 21 L5 12 H9Z" fill="{C}" ${S}/>` },
  { name: '重压', color: '#a878ff', desc: '敌人格挡意图减半；重系纯伤 +20%。', shape: `<circle cx="12" cy="6" r="3" fill="none" ${S}/><path d="M7 9.5 H17 L20.5 21 H3.5Z" fill="{C}" ${S}/>` },
  { name: '炫目', color: '#fff2a8', desc: '每层使敌人攻击伤害 −25%（最多 3 层）。', shape: `<path d="M2 12 C6 6 18 6 22 12 C18 18 6 18 2 12Z" fill="{C}" ${S}/><circle cx="12" cy="12" r="3.2" fill="${INK}"/>` },
  { name: '内伤', color: '#ff5a6a', desc: '敌人每次攻击前先受等量伤害，回合末减半。', shape: `<path d="${DROP}" fill="{C}" ${S}/><path d="M12 9 L10.5 13 L13 14.5 L11.5 18" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>` },
  { name: '火毒', color: '#ff7a3a', desc: '火系和蚀系伤害 +层数，回合末随焚烧一起灼烧。', shape: `<path d="${DROP}" fill="{C}" ${S}/><circle cx="9.6" cy="14" r="1.4" fill="${INK}"/><circle cx="14.4" cy="14" r="1.4" fill="${INK}"/>` },
  { name: '冰毒', color: '#7fd8ff', desc: '冰系和蚀系伤害 +层数，冰冻不再自然消退。', shape: `<path d="${DROP}" fill="{C}" ${S}/><circle cx="9.6" cy="14" r="1.4" fill="${INK}"/><circle cx="14.4" cy="14" r="1.4" fill="${INK}"/>` },
  { name: '永蚀', color: '#bcff44', desc: '侵蚀不再在回合末衰减。', shape: line('M12 12 C9 7 3 7 3 12 C3 17 9 17 12 12 C15 7 21 7 21 12 C21 17 15 17 12 12Z') },
  { name: '镜面', color: '#e8f4ff', desc: '抵消下一次受到的伤害。', shape: `<path d="M12 2 L20 12 L12 22 L4 12Z" fill="{C}" ${S}/><path d="M9 9 L12 5.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>` },
  { name: '偏折', color: '#ffd27a', desc: '敌人这次攻击转向另一名敌人。', shape: `${line('M3 19 C9 19 9 7 18 6')}<path d="M16 2.5 L21.5 6 L16 9.5Z" fill="${INK}"/>` },
  { name: '休眠', color: '#cfc4dc', desc: '下回合不行动。', shape: line('M4 6 H11 L4 13 H11 M13 12 H20 L13 19 H20') },
  { name: '免疫', color: '#8af07a', desc: '免疫冻结与冰封。', shape: `<path d="${SHIELD}" fill="{C}" ${S}/><path d="M8 12 L11 15 L16.5 8.5" fill="none" ${S}/>` },
  { name: '抗冻', color: '#a4f2ff', desc: '免疫冻结（冰封仍然有效）。', shape: `<path d="${SHIELD}" fill="{C}" ${S}/><path d="M12 7 V16 M8.2 9.2 L15.8 13.8 M8.2 13.8 L15.8 9.2" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>` },
  { name: '蓄电', color: '#ffe45c', desc: '蓄电期间受到足量伤害，铜拳重击就会失效。', shape: `<rect x="3" y="7" width="16" height="10" rx="2" fill="{C}" ${S}/><path d="M19 10 H21 V14 H19" fill="none" ${S}/><path d="M12 8.5 L9 12.5 H12 L10.5 15.5" fill="none" ${S}/>` },
  { name: '禁咒', color: '#d490ff', desc: '每道咒使禁咒司书下次攻击 +2。', shape: `<path d="M4 4 H11 C12 4 12 5 12 5 C12 5 12 4 13 4 H20 V19 H13 C12 19 12 20 12 20 C12 20 12 19 11 19 H4Z" fill="{C}" ${S}/>${line('M4 4 L20 20', '#ff9a5a')}` },
  { name: '力量', color: '#ff8a70', desc: '敌人每次攻击 +力量值。', shape: `<path d="M12 2 L14 5 V14 H17 V16.5 H13.2 V21 H10.8 V16.5 H7 V14 H10 V5Z" fill="{C}" ${S}/>` },
  { name: '过载', alias: ['待锁过载'], color: '#ff8a70', desc: '锁住下回合的部分魔力（熔断解锁可以释放）。', shape: `<rect x="3" y="7" width="16" height="10" rx="2" fill="{C}" ${S}/><path d="M19 10 H21 V14 H19" fill="none" ${S}/><path d="M11 9 V13" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/><circle cx="11" cy="15.4" r="1.2" fill="${INK}"/>` },
  { name: '穿挡', alias: ['穿透', '穿魂'], color: '#ffd27a', desc: '伤害无视格挡，直接打在生命上。', shape: `<path d="M9 6 L15 8 C15 14 13 17 9 19.5 C5 17 3 14 3 8Z" fill="#c8dcff" ${S}/>${line('M3 21 L20 4')}<path d="M16 3 L21.5 2.5 L21 8Z" fill="${INK}"/>` },
  { name: '势能', color: '#a878ff', desc: '重系伤害随队列位置提升：排得越靠后越重。', shape: `${line('M12 3 V13 M7.5 9 L12 13.5 L16.5 9')}<path d="M4 18 H20 V21 H4Z" fill="{C}" ${S}/>` },
  { name: '物理', color: '#c8cfdc', desc: '物理攻击与防御不属于法术等阶，无法被「法术反制」打断。', shape: PHYSICAL },
  { name: '反制', alias: ['反击', '架返'], color: '#ffd27a', desc: '用同阶或更高阶的法术打断敌方有阶意图，或在挡下攻击后反打。', shape: line('M5 5 L19 19 M19 5 L5 19') },
  { name: '二重', color: '#ffd27a', desc: '附魔：法术连续结算两段；费用至少翻倍。', shape: `<rect x="3" y="5" width="11" height="15" rx="2" fill="#3a2a10" ${S}/><rect x="10" y="3" width="11" height="15" rx="2" fill="{C}" ${S}/>` },
  { name: '延长', color: '#ffd27a', desc: '附魔：之后两回合各回响一次，每次 50% 效果。', shape: `<circle cx="7" cy="12" r="3.5" fill="{C}" ${S}/>${line('M12 6 C15 9 15 15 12 18 M16 4 C20.5 8 20.5 16 16 20')}` },
  { name: '扩散', color: '#ffd27a', desc: '附魔：对所有敌人生效（副目标 75%），费用 +1。', shape: `<circle cx="12" cy="12" r="3.5" fill="{C}" ${S}/><circle cx="4.5" cy="6" r="2" fill="{C}" ${S}/><circle cx="19.5" cy="6" r="2" fill="{C}" ${S}/><circle cx="4.5" cy="18" r="2" fill="{C}" ${S}/><circle cx="19.5" cy="18" r="2" fill="{C}" ${S}/>` },
  { name: '锚驻', alias: ['锚定'], color: '#ffd27a', desc: '附魔：下回合这张牌优先留在法术窗口内。', shape: `${line('M12 5 V20 M6 14 C6 18 9 20 12 20 C15 20 18 18 18 14 M8.5 9 H15.5')}<circle cx="12" cy="4" r="2" fill="none" ${S}/>` },
  { name: '共振', color: '#ffd27a', desc: '附魔：紧跟同系法术施放时效果 ×1.5。', shape: line('M2 12 C4.5 6 7 6 9.5 12 C12 18 14.5 18 17 12 C18.5 8.5 20 8.5 22 12') },
  { name: '超载', color: '#ffd27a', desc: '附魔：效果 ×1.6，但附加 2 层过载。', shape: `<path d="${BOLT}" fill="{C}" ${S}/><path d="M19 15 V21 M16 18 H22" fill="none" ${S}/>` },
  { name: '白热', color: '#ff9a50', desc: '场温 ≥ +5：熔核锻造者的白热熔锤已点燃（+4 伤且穿挡，仍吃魔盾）。主动降温至 < +5 可熄火取消下一锤（每轮 1 次）。', shape: `<path d="${STAR}" fill="{C}" ${S}/>` },
  { name: '炉温', color: '#ffb878', desc: '熔核锻造者炉温达 +5 时点燃白热穿挡锤；主动从 ≥ +5 降至 < +5 可熄火取消（每轮限 1 次，自然冷却不算）。', shape: `<circle cx="12" cy="12" r="7" fill="{C}" ${S}/>` },
  { name: '熄火', color: '#8de2ff', desc: '本轮已主动降温熄火，下一记白热熔锤已取消（每轮限 1 次）。', shape: line(SNOW) },
  { name: '已拓', color: '#d490ff', desc: '裂页抄写员已拓印你上轮首张手动施放的牌阶，本轮化为固定可反制墨弹（不执行玩家牌面脚本）。', shape: `<path d="${CUBE}" fill="{C}" ${S}/>` },
  { name: '未拓墨', color: '#b8b0c8', desc: '裂页抄写员尚未拓印牌阶（首轮或上轮空过/仅用界页拓本）；本轮无墨弹。', shape: `<path d="${CUBE}" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '沉睡', color: '#a890ff', desc: '铜石守卫沉睡中：法术窗口暂缩窄 1 张（最少保留 2 张，原本 1 张不反增）；累计失血达到最大生命的 25% 当拍破壳苏醒，下轮恢复窗口。', shape: line('M4 6 H11 L4 13 H11 M13 12 H20 L13 19 H20') },
  { name: '苏醒进度', color: '#ffd27a', desc: '铜石守卫累计失血进度；达到 25% 最大生命当拍破壳苏醒，下轮恢复窗口并切换重锤表。', shape: `<circle cx="12" cy="12" r="8" fill="{C}" ${S}/>` },
  { name: '苏醒', color: '#ff8a70', desc: '铜石守卫已破壳苏醒，下轮起恢复原窗口并切换强力重锤脚本。', shape: `<path d="${STAR}" fill="{C}" ${S}/>` },
  { name: '代承', color: '#ff9a50', desc: '灰烬盾卫每轮代承同伴受到的首次单体直伤（群攻与炙油甲虫火炸不代承）。', shape: `<path d="${SHIELD}" fill="{C}" ${S}/>` },
  { name: '自护', color: '#ff9a50', desc: '灰烬盾卫单怪登场：每轮首次受直伤前立刻举甲自护。', shape: `<path d="${SHIELD}" fill="{C}" ${S}/>` },
  { name: '增幅上限', color: '#d490ff', desc: '活体魔典每轮存活增幅与重写章节力量总计受该层上限封顶（6/8/10），全有阶法术皆可反制。', shape: `<path d="${STAR}" fill="{C}" ${S}/>` },
  { name: '校准', color: '#ffe45c', desc: '星象仪偶上轮未失血完成校准，本轮首击伤害额外提高并在出手后消耗。', shape: `<circle cx="12" cy="12" r="8" fill="none" stroke="{C}" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="{C}"/>` },
  { name: '校准中', color: '#9fe0ff', desc: '星象仪偶本轮尚未失血；若回合结束仍未失血（格挡全吃伤害不断校准），下轮首击将获大幅强化。', shape: `<circle cx="12" cy="12" r="8" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '待缩壳', color: '#c8a882', desc: '陨铁重甲兽本战尚未失血：首次失血后立刻缩壳举甲，下拍按剩余格挡追加伤害（全挡不缩，首击致死不补）。', shape: `<path d="${SHIELD}" fill="{C}" ${S}/>` },
  { name: '已缩壳', color: '#9ea8b8', desc: '陨铁重甲兽已触发过首次失血缩壳举甲。', shape: `<path d="${SHIELD}" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '首挡压制', color: '#a878ff', desc: '浮石术士重力压制：你本轮打出的第一张产挡牌格挡降低，随后立即解除（后续产挡牌不受影响）。', shape: `<circle cx="12" cy="6" r="3" fill="none" ${S}/><path d="M7 9.5 H17 L20.5 21 H3.5Z" fill="{C}" ${S}/>` },
  { name: '下轮首挡压制', color: '#a878ff', desc: '浮石术士重力压制将在下轮生效，仅降低你下轮第一张产挡牌的格挡。', shape: `<circle cx="12" cy="6" r="3" fill="none" ${S}/><path d="M7 9.5 H17 L20.5 21 H3.5Z" fill="{C}" ${S}/>` },
  { name: '破势', color: '#ff9666', desc: '双斧狂战士首斧被完全格挡后露出破势：第二斧取消，本轮所受直接伤害提高 40%。', shape: `<path d="${STAR}" fill="{C}" ${S}/>` },
  { name: '抢拍', color: '#7ff6ff', desc: '风暴长姊攻击穿透格挡：她下一未结算动作将抢拍到你下一张普通法术前出手（快速牌仍保先手）。', shape: `<path d="M3 13 L14 4 L12.5 9.5 H21 L10 20 L11.5 14.5Z" fill="{C}" ${S}/>` },
  { name: '已抢拍', color: '#8ea8b8', desc: '风暴长姊本轮已触发过漏挡抢拍（每轮限 1 次）。', shape: `<path d="M3 13 L14 4 L12.5 9.5 H21 L10 20 L11.5 14.5Z" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '绝缘盾', color: '#ffe45c', desc: '超频线圈魔像偶数轮的绝缘护盾：本轮将其从正击破归零，或把过载磁暴取消、推迟、移入下轮，都会触发磁暴反噬自损（每轮限 1 次）。', shape: `<path d="${SHIELD}" fill="{C}" ${S}/>` },
  { name: '已反噬', color: '#9fe0ff', desc: '超频线圈魔像本轮已触发磁暴反噬自损，过载磁暴已取消。', shape: `<path d="${BOLT}" fill="{C}" ${S}/>` },
  { name: '蓄能待发', color: '#c8d6e5', desc: '超频线圈魔像将在偶数轮亮起绝缘盾与多段过载磁暴。', shape: `<path d="${BOLT}" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '冻页', color: '#9fe8ff', desc: '冰骸编织者冻结了你自然窗口的末页：首次施放该页 +1 费，或主动升温即可解冻并推迟她下一动 1 拍；未解冻将强化她下一记冰攻。', shape: line(SNOW) },
  { name: '冻页已解', color: '#a8f0c6', desc: '本轮冻结书页已解冻，冰骸编织者下一动已推迟 1 拍。', shape: line(SNOW) },
  { name: '先手蓄势', color: '#ffb866', desc: '铁拳斗奴本轮尚未失血，攻击额外 +4；受到任意生命伤害即破除（格挡全吃不破）。', shape: `<path d="${STAR}" fill="{C}" ${S}/>` },
  { name: '首动先制', color: '#7ff6ff', desc: '疾风隼妖开战第 1 回合首个动作先制出手，抢在你的首张普通法术前（快速牌仍保先手）。', shape: `<path d="M3 13 L14 4 L12.5 9.5 H21 L10 20 L11.5 14.5Z" fill="{C}" ${S}/>` },
  { name: '追风进度', color: '#8ee8d8', desc: '气旋行者计数本轮你手动施放的法术数：第 4 张结算后立刻插拍追加 1 次追风轻击（衍生牌与界页不计，每轮限 1 次）。', shape: `<circle cx="12" cy="12" r="8" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '已追风', color: '#8ea8b8', desc: '气旋行者本轮已触发追风轻击（每轮限 1 次）。', shape: `<circle cx="12" cy="12" r="8" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '前排掩护', color: '#a8e8ff', desc: '云翼射手在有非射手前排同伴存活时免疫单体直接伤害（群攻、溅射与持续伤有效）；前排倒下当拍立刻解除。', shape: `<path d="${SHIELD}" fill="{C}" ${S}/>` },
  { name: '导电蓄能', color: '#ffe45c', desc: '磁暴导体吸收同伴所受麻痹或独自自充的蓄能进度；蓄满 100% 时立即停机并取消下一动。', shape: `<path d="${BOLT}" fill="{C}" ${S}/>` },
  { name: '已停机', color: '#9fe0ff', desc: '磁暴导体蓄能满载已停机，已取消下一动，本轮不再吸收同伴麻痹。', shape: `<path d="${BOLT}" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '低温覆霜', color: '#a4f2ff', desc: '霜晶幼灵在场温 ≤ −2 时，每轮首次行动为血比最低的存活同伴（单怪为自身）额外覆挡。', shape: line(SNOW) },
  { name: '鼓舞', color: '#ffc85a', desc: '来自战鼓激励者的鼓舞力量；战鼓倒下时将收回这部分力量，保留其他来源的力量。', shape: `<path d="${STAR}" fill="{C}" ${S}/>` },
  { name: '可复生', color: '#fff2b0', desc: '双生镜使剩余复生次数：归零化为残镜停手，若另一面活至回合末（先结持续伤），下轮初将以半血向上取整复生并清空异常。', shape: `<path d="M12 2 L20 12 L12 22 L4 12Z" fill="{C}" ${S}/>` },
  { name: '末镜', color: '#ff9666', desc: '该面双生镜使已耗尽复生次数，归零后将彻底碎裂不再复生。', shape: `<path d="M12 2 L20 12 L12 22 L4 12Z" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '残镜', color: '#9fe0ff', desc: '已化为残镜立刻停手且不可选靶；若另一面活至轮末（先结持续伤），将在下轮初复生。', shape: `<path d="M12 2 L20 12 L12 22 L4 12Z" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '分裂阈值', color: '#a6e04a', desc: '剧毒母泥生命首次严格低于半血（正好 50% 不裂）且活至回合末时，母体退场并将余血向上/向下平分分裂为两只不可再裂的子泥（余 1 血只生 1 只）。', shape: `<path d="${DROP}" fill="{C}" ${S}/>` },
  { name: '分裂预警', color: '#bcff44', desc: '剧毒母泥已严格低于半血！若本轮未能击杀，回合末母体退场并按余血平分分裂为子泥，下轮初行动。', shape: `<path d="${DROP}" fill="{C}" ${S}/>` },
  { name: '不可再裂', color: '#9ea8b8', desc: '由剧毒母泥分裂产生的子泥，不可再次分裂。', shape: `<path d="${DROP}" fill="none" stroke="{C}" stroke-width="2"/>` },
  { name: '应急回血', color: '#8af07a', desc: '酸蚀史莱姆生命首次严格低于半血时触发一次应急回血（每战限 1 次，可被禁疗拦截）。', shape: `<path d="${HEART}" fill="{C}" ${S}/>` },
  { name: '已应急回血', color: '#9ea8b8', desc: '酸蚀史莱姆本战已触发过应急回血，不会再次触发。', shape: `<path d="${HEART}" fill="none" stroke="{C}" stroke-width="2"/>` },
]

const byName = new Map<string, Keyword>()
for (const k of KEYWORDS) {
  byName.set(k.name, k)
  for (const a of k.alias ?? []) if (!byName.has(a)) byName.set(a, k)
}

export function keyword(name: string): Keyword | undefined {
  return byName.get(name)
}

const iconCache = new Map<string, string>()
/** 24×24 图标 data URI。mono=true 时用浅色填充，放在彩色徽标上 */
export function keywordIconUrl(k: Keyword, mono = false): string {
  const key = k.name + (mono ? ':m' : '')
  let u = iconCache.get(key)
  if (!u) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${k.shape.replaceAll('{C}', mono ? '#fff8ec' : k.color)}</svg>`
    u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    iconCache.set(key, u)
  }
  return u
}

export function keywordIcon(k: Keyword, cls = 'kw-ic', mono = false): string {
  return `<img class="${cls}" src="${keywordIconUrl(k, mono)}" alt="" draggable="false">`
}

/** 按出现顺序匹配效果文本和句柄里的关键词（只列需要解释的词，最多 limit 个） */
export function keywordsIn(c: Pick<CardView, 'effect' | 'handles' | 'isQuick'>, limit = 5): Keyword[] {
  const hits: [number, Keyword][] = []
  const seen = new Set<Keyword>()
  const names = [...byName.keys()].sort((a, b) => b.length - a.length)
  for (const n of names) {
    const k = byName.get(n)!
    if (k.plain || seen.has(k)) continue
    const at = c.effect.indexOf(n)
    if (at >= 0) {
      seen.add(k)
      hits.push([at, k])
    }
  }
  hits.sort((a, b) => a[0] - b[0])
  const out = hits.map((h) => h[1])
  for (const h of c.handles) {
    const k = byName.get(h)
    if (k && !out.includes(k)) out.push(k)
  }
  const quick = byName.get('快速')!
  if (c.isQuick && !out.includes(quick)) out.push(quick)
  return out.slice(0, limit)
}
