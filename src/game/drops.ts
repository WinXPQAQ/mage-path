import {defs,mainElement} from './cards'
import type {Element} from './types'

export const monsterSecondary: Record<string, Element> = {
  火焰小鬼: '风', 灰烬盾卫: '重', 炙油甲虫: '蚀', 熔核锻造者: '力', 余烬大君: '光',
  霜晶幼灵: '风', 冻土重盾兵: '重', 裂冰猎手: '力', 冰骸编织者: '魔', 永冬织构者: '电',
  电弧飞蛾: '风', 铜缆哨兵: '力', 磁暴导体: '光', 超频线圈魔像: '火', 雷穹谐振核: '冰',
  活体魔典: '光', 禁咒司书: '蚀', 星象仪偶: '重', 裂页抄写员: '光', 大图书馆长: '风',
  铁拳斗奴: '风', 破城槌兵: '重', 战鼓激励者: '光', 双斧狂战士: '火', 不败铁冠王: '魔',
  镜面斥候: '风', 棱镜卫士: '电', 圣咏祭司: '魔', 双生镜使: '冰', 炽光审判官: '火',
  遗迹石像: '力', 浮石术士: '魔', 陨铁重甲兽: '火', 铜石守卫: '电', 奇点巨像: '蚀',
  疾风隼妖: '力', 气旋行者: '冰', 云翼射手: '光', 风暴长姊: '电', 苍穹风主: '火',
  酸蚀史莱姆: '魔', 腐液喷吐者: '风', 瘟疫壳虫: '重', 剧毒母泥: '魔', 渊蚀黏王: '魔',
}
const dropAlias: Record<string, string> = {
  辉镜使: '双生镜使',
  棱镜使: '双生镜使',
  蚀盾子泥: '剧毒母泥',
  酸吐子泥: '剧毒母泥',
}
// Secondary affinity is a fraction. Unlisted creatures are single-element.
export const affinity=(name:string)=>{
  const key=dropAlias[name]??name
  return monsterSecondary[key] ? {
  element:monsterSecondary[key],
  share: ['灰烬盾卫','冻土重盾兵','双斧狂战士','陨铁重甲兽','磁暴导体','铜石守卫'].includes(key) ? .3 :
    ['霜晶幼灵','火焰小鬼','疾风隼妖','酸蚀史莱姆'].includes(key) ? .1 : .2
} : undefined
}
export const extraChance={battle:.10,elite:.35,boss:1}
const basics=Object.keys(defs).filter(k=>defs[k].pool==='basic')
const handles=Object.keys(defs).filter(k=>defs[k].pool==='handle')
const cardsOf=(el:Element)=>basics.filter(k=>mainElement(defs[k])===el)
export function monsterDrops(name:string,main:Element,kind:keyof typeof extraChance,roll:()=>number) {
  const result:string[]=[]
  const draw=(pool:string[])=>{
    const left=pool.filter(k=>!result.includes(k))
    result.push(left[Math.floor(roll()*left.length)])
  }
  const pool=cardsOf(main), second=affinity(name)
  draw(pool);draw(pool)
  draw(second&&roll()<Math.min(1,second.share*2)?cardsOf(second.element):pool)
  if(roll()<extraChance[kind]) draw(roll()<.5?handles:cardsOf('魔'))
  return result
}
