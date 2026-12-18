// 地图节点的怪物简笔画：46 只生物 + 魔力之地，单色线性图标。
// 每只单独构图，只使用 currentColor（描边为主，少量实心眼/宝石/体块），
// 在 40–52px 下靠剪影与标志物辨认；内容控制在 48×48 的 3px 安全边距内。

/** 46 只生物中文名（顺序：教学 1 + 普通 27 + 精英 9 + 层主 9） */
export const MONSTER_SKETCH_NAMES: readonly string[] = [
  // 教学
  '凝胶史莱姆',
  // 普通 · 火
  '火焰小鬼', '灰烬盾卫', '炙油甲虫',
  // 普通 · 冰
  '霜晶幼灵', '冻土重盾兵', '裂冰猎手',
  // 普通 · 电
  '电弧飞蛾', '铜缆哨兵', '磁暴导体',
  // 普通 · 重
  '遗迹石像', '浮石术士', '陨铁重甲兽',
  // 普通 · 风
  '疾风隼妖', '气旋行者', '云翼射手',
  // 普通 · 蚀
  '酸蚀史莱姆', '腐液喷吐者', '瘟疫壳虫',
  // 普通 · 魔
  '活体魔典', '禁咒司书', '星象仪偶',
  // 普通 · 力
  '铁拳斗奴', '破城槌兵', '战鼓激励者',
  // 普通 · 光
  '镜面斥候', '棱镜卫士', '圣咏祭司',
  // 精英
  '熔核锻造者', '冰骸编织者', '超频线圈魔像', '铜石守卫', '风暴长姊',
  '裂页抄写员', '双斧狂战士', '双生镜使', '剧毒母泥',
  // 层主
  '余烬大君', '永冬织构者', '雷穹谐振核', '奇点巨像', '苍穹风主',
  '渊蚀黏王', '大图书馆长', '不败铁冠王', '炽光审判官',
];

const BODIES: Record<string, string> = {
  凝胶史莱姆: `
<path d="M24 10 C28 15 36 22 37 30 C38 36 32 41 24 41 C16 41 10 36 11 30 C12 22 20 15 24 10 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M14 32 C16 36 19 38 24 38"/>
<path d="M19 11 C16 8 15 6 15 5"/>
<circle cx="15" cy="4.6" r="1.3" fill="currentColor" stroke="none"/>
<path d="M29 11 C32 8 33 6 33 5"/>
<circle cx="33" cy="4.6" r="1.3" fill="currentColor" stroke="none"/>
<path d="M15 23 L20 25"/><path d="M33 23 L28 25"/>
<circle cx="19" cy="27.5" r="1.7" fill="currentColor" stroke="none"/>
<circle cx="29" cy="27.5" r="1.7" fill="currentColor" stroke="none"/>
<path d="M20 34 C22 32.5 26 32.5 28 34"/>`,

  火焰小鬼: `
<path d="M12 22 C10 16 13 12 15 8 C16 12 18 11 19 7 C21 11 22 9 23 5 C25 9 27 8 28 6 C30 10 33 11 33 16 C35 13 37 15 36 21 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M24 13 C31 13 35 18 34 25 C33 30 35 36 33 40 L15 40 C13 36 15 30 14 25 C13 18 17 13 24 13 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M14 22 L7 17 L13 27 Z"/>
<path d="M34 22 L41 17 L35 27 Z"/>
<path d="M17 24 L22 25 L21 28 L17 27 Z" fill="currentColor" fill-opacity=".7" stroke="none"/>
<path d="M31 24 L26 25 L27 28 L31 27 Z" fill="currentColor" fill-opacity=".7" stroke="none"/>
<path d="M18 33 C21 36 27 36 30 33"/>
<path d="M20 33 L21 37 L23 34 Z" fill="currentColor" stroke="none"/>
<path d="M28 33 L27 37 L25 34 Z" fill="currentColor" stroke="none"/>
<path d="M14 35 L9 39"/><path d="M34 35 L39 39"/>`,

  灰烬盾卫: `
<path d="M6 23 L22 23 L22 41 L6 41 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M8 17 C8 9 20 9 20 17 L20 23 L8 23 Z" fill="currentColor" fill-opacity=".28"/>
<path d="M10 18 L18 18" stroke-width="2.2"/>
<circle cx="17" cy="18" r="1.2" fill="currentColor" stroke="none"/>
<path d="M9 12 L6 8" stroke-width="2.2"/>
<path d="M20 12 L41 9 L41 32 L30 43 L20 32 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M23 15 L38 13 L38 30 L30 39 L23 30 Z" stroke-width="2.2"/>
<path d="M30 17 C31 20 35 22 33 27 C31 30 26 29 27 24 C27.5 21 29 20 30 17 Z" fill="currentColor" fill-opacity=".3"/>
<path d="M7 44 L44 44" stroke-width="2.2"/>`,

  炙油甲虫: `
<path d="M8 32 C8 20 15 14 24 14 C33 14 40 20 40 32 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M9 32 L39 32"/>
<path d="M24 15 C24 10 22 6 19 3 C25 4 28 8 28 14"/>
<path d="M12 31 L8 38"/><path d="M19 32 L16 39"/>
<path d="M36 31 L40 38"/><path d="M29 32 L32 39"/>
<path d="M23 16 C22 21 22 26 23 31" stroke-width="2.2"/>
<path d="M33 20 C37 19 39 21 39 23"/>
<circle cx="35" cy="21" r="1.3" fill="currentColor" stroke="none"/>
<path d="M18 23 C18 19 21 17 21 17 C21 17 24 19 24 23 C24 25 22 26 21 26 C20 26 18 25 18 23 Z" fill="currentColor" fill-opacity=".35"/>
<path d="M20 21.5 C20 20.5 21 20 21 20" stroke-width="2.2"/>`,

  霜晶幼灵: `
<path d="M24 6 L24 38"/>
<path d="M10 13 L38 31"/>
<path d="M10 31 L38 13"/>
<path d="M21 9 L24 6 L27 9"/><path d="M21 35 L24 38 L27 35"/>
<path d="M12 17 L10 13 L14 12"/><path d="M36 27 L38 31 L34 32"/>
<path d="M12 27 L10 31 L14 32"/><path d="M36 17 L38 13 L34 12"/>
<path d="M24 17 L28 22 L24 27 L20 22 Z" fill="currentColor" fill-opacity=".25"/>
<circle cx="22.4" cy="21.4" r="1.2" fill="currentColor" stroke="none"/>
<circle cx="25.6" cy="21.4" r="1.2" fill="currentColor" stroke="none"/>
<path d="M22 24.5 C23 25.5 25 25.5 26 24.5" stroke-width="2.2"/>`,

  冻土重盾兵: `
<path d="M29 18 C36 18 41 23 41 31 L41 41 L29 41 Z" fill="currentColor" fill-opacity=".15"/>
<circle cx="35" cy="15" r="5.5" fill="currentColor" fill-opacity=".2"/>
<path d="M31.5 15 L38.5 15" stroke-width="2.2"/>
<circle cx="36.5" cy="15" r="1.2" fill="currentColor" stroke="none"/>
<path d="M8 11 L23 7 L29 13 L29 33 L18 43 L8 33 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M8 11 L18 27 L29 13" stroke-width="2.2"/>
<path d="M8 11 L3 5"/><path d="M23 7 L24 2"/><path d="M29 13 L36 11"/>
<path d="M11 36 L15 31" stroke-width="2.2"/>
<path d="M8 44 L44 44" stroke-width="2.2"/>`,

  裂冰猎手: `
<path d="M13 32 C6 26 4 17 7 10 C11 17 15 23 17 28 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M35 32 C42 26 44 17 41 10 C37 17 33 23 31 28 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M10 14 L14 20" stroke-width="2.2"/><path d="M38 14 L34 20" stroke-width="2.2"/>
<path d="M13 32 L15 37"/><path d="M35 32 L33 37" stroke-width="2.2"/>
<path d="M24 9 C32 9 36 16 36 25 L36 41 L12 41 L12 25 C12 16 16 9 24 9 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M18 18 C18 13 30 13 30 18 L28 26 L20 26 Z" fill="currentColor" fill-opacity=".32"/>
<circle cx="21.5" cy="20.5" r="1.3" fill="currentColor" stroke="none"/>
<circle cx="26.5" cy="20.5" r="1.3" fill="currentColor" stroke="none"/>
<path d="M20 30 L24 32 L28 30" stroke-width="2.2"/>`,

  电弧飞蛾: `
<path d="M23 16 C23 12 24 10 24 8 C24 10 25 12 25 16 L25 33 C25 36 23 36 23 33 Z" fill="currentColor" fill-opacity=".25"/>
<path d="M22 19 C15 11 7 9 5 15 C6 21 13 25 22 24 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M26 19 C33 11 41 9 43 15 C42 21 35 25 26 24 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M22 27 C16 28 12 32 13 36 C18 36 21 32 22 30 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M26 27 C32 28 36 32 35 36 C30 36 27 32 26 30 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M23 15 L17 10 L20.5 10 L15 6 L18.5 6 L13 3.5" stroke-width="2.6"/>
<path d="M25 15 L31 10 L27.5 10 L33 6 L29.5 6 L35 3.5" stroke-width="2.6"/>
<circle cx="21.5" cy="14" r="1.2" fill="currentColor" stroke="none"/>
<circle cx="26.5" cy="14" r="1.2" fill="currentColor" stroke="none"/>`,

  铜缆哨兵: `
<path d="M17 37 L17 16 C17 11 20 9 24 9 C28 9 31 11 31 16 L31 37 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M17 16 C20 14 28 14 31 16"/>
<path d="M17 23 C20 21 28 21 31 23"/>
<path d="M17 30 C20 28 28 28 31 30"/>
<path d="M20 18 L28 18" stroke-width="2.2"/>
<circle cx="25.5" cy="18" r="1.2" fill="currentColor" stroke="none"/>
<path d="M17 24 C12 24 10 27 10 31 C12 32 13 32 14 31"/>
<path d="M31 24 C36 24 38 27 38 31 C36 32 35 32 34 31"/>
<path d="M14 40 L34 40" stroke-width="2.2"/>
<path d="M17 37 L14 40"/><path d="M31 37 L34 40"/>`,

  磁暴导体: `
<circle cx="24" cy="12" r="6.5" fill="currentColor" fill-opacity=".18"/>
<circle cx="24" cy="36" r="6.5" fill="currentColor" fill-opacity=".18"/>
<path d="M24 18 L20 24 L27 24 L22 30"/>
<circle cx="24" cy="12" r="2.4" fill="currentColor" stroke="none"/>
<circle cx="24" cy="36" r="2.4" fill="currentColor" stroke="none"/>
<path d="M8 10 C4 18 4 30 8 38"/>
<path d="M40 10 C44 18 44 30 40 38"/>
<path d="M24 3 L24 5.5"/><path d="M24 42.5 L24 45"/>
<path d="M15 24 L9 24"/><path d="M33 24 L39 24" stroke-width="2.2"/>`,

  遗迹石像: `
<path d="M14 7 L34 7 L34 24 L29 28 L19 28 L14 24 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M17 13 L23 13 L23 17 L17 17 Z" fill="currentColor" fill-opacity=".55" stroke="none"/>
<path d="M31 13 L25 13 L25 17 L31 17 Z" fill="currentColor" fill-opacity=".55" stroke="none"/>
<path d="M23 7 L21 11 L24 14 L22 18" stroke-width="2.2"/>
<path d="M18 23 L30 23" stroke-width="2.2"/>
<path d="M21 23 L21 27"/><path d="M26 23 L26 27"/>
<path d="M11 27 L37 27 L39 41 L9 41 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M15 32 L33 32" stroke-width="2.2"/>
<path d="M11 27 L6 33 L8 38"/>
<path d="M37 27 L42 33 L40 38"/>`,

  浮石术士: `
<path d="M12 19 L24 5 L36 19 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M8 19 L40 19"/>
<path d="M17 22 C17 29 31 29 31 22" fill="currentColor" fill-opacity=".1"/>
<circle cx="21.5" cy="24.5" r="1.2" fill="currentColor" stroke="none"/>
<circle cx="26.5" cy="24.5" r="1.2" fill="currentColor" stroke="none"/>
<ellipse cx="24" cy="33" rx="18" ry="5" transform="rotate(-16 24 33)" stroke-width="2.2"/>
<ellipse cx="24" cy="33" rx="12" ry="3.6" transform="rotate(24 24 33)" stroke-width="2.2"/>
<path d="M42 8 L45 10 L43 13 L40 11 Z" fill="currentColor" fill-opacity=".3"/>
<path d="M39 37 L43 35 L45 39 L41 41 Z" fill="currentColor" fill-opacity=".3"/>
<path d="M5 37 L8 35 L10 38 L7 40 Z" fill="currentColor" fill-opacity=".3"/>
<circle cx="24" cy="43" r="1.6" fill="currentColor" stroke="none"/>`,

  陨铁重甲兽: `
<path d="M7 27 C7 19 14 14 24 14 C34 14 41 19 41 27 L41 34 L35 38 L13 38 L7 34 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M12 17 C9 13 7 9 8 6 C12 8 15 11 16 15"/>
<path d="M36 17 C39 13 41 9 40 6 C36 8 33 11 32 15"/>
<path d="M15 16 C19 14 29 14 33 16" stroke-width="2.2"/>
<path d="M14 21 C19 19 29 19 34 21" stroke-width="2.2"/>
<path d="M18 26 L30 26 L28 36 L20 36 Z" fill="currentColor" fill-opacity=".15"/>
<circle cx="21" cy="29" r="1.4" fill="currentColor" stroke="none"/>
<circle cx="27" cy="29" r="1.4" fill="currentColor" stroke="none"/>
<path d="M22 33 L26 33"/>
<path d="M12 38 L11 44"/><path d="M19 38 L19 44"/>
<path d="M29 38 L29 44"/><path d="M36 38 L37 44"/>`,

  疾风隼妖: `
<path d="M22 21 C16 12 8 7 4 9 C7 15 9 23 20 27 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M26 21 C32 12 40 7 44 9 C41 15 39 23 28 27 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M24 15 C28 20 28 32 24 41 C20 32 20 20 24 15 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M24 11 C21 9 18 9 16 11 C19 12 22 13 24 14 Z" fill="currentColor" fill-opacity=".35"/>
<circle cx="22.5" cy="13.5" r="1.2" fill="currentColor" stroke="none"/>
<circle cx="25.5" cy="13.5" r="1.2" fill="currentColor" stroke="none"/>
<path d="M12 12 L8 11" stroke-width="2.2"/>
<path d="M36 12 L40 11" stroke-width="2.2"/>
<path d="M22 39 L20 43"/><path d="M26 39 L28 43"/>`,

  气旋行者: `
<path d="M24 7 C31 7 34 13 34 19 L34 23 L14 23 L14 19 C14 13 17 7 24 7 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M20 17 C20 14 28 14 28 17 L28 21 L20 21 Z" fill="currentColor" fill-opacity=".35"/>
<circle cx="21.5" cy="18.5" r="1.1" fill="currentColor" stroke="none"/>
<circle cx="26.5" cy="18.5" r="1.1" fill="currentColor" stroke="none"/>
<path d="M15 23 C8 30 7 37 8 41 L40 41 C41 37 40 30 33 23 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M13 40 C24 44 38 38 35 30 C33 24 24 24 22 30 C20 35 27 37 30 33" stroke-width="2.2"/>
<path d="M38 8 C44 10 44 17 38 19" stroke-width="2.2"/>
<path d="M42 13 L45 14" stroke-width="2.2"/>
<path d="M8 34 C10 31 14 30 17 32" stroke-width="2.2"/>`,

  云翼射手: `
<path d="M19 21 C14 13 8 9 4 10 C7 16 9 22 17 26 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M18 25 C13 21 7 20 4 22 C7 28 11 31 18 30 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M36 7 C43 15 43 31 36 41" stroke-width="2.6"/>
<path d="M36 7 L33 24 L36 41" stroke-width="2.2"/>
<path d="M13 24 L41 24"/>
<path d="M41 24 L36 21 M41 24 L36 27" stroke-width="2.2"/>
<path d="M22 30 C21 26 22 23 24 21 L28 22 L27 30 Z" fill="currentColor" fill-opacity=".2"/>
<circle cx="25" cy="18.5" r="3.2" fill="currentColor" fill-opacity=".2"/>
<circle cx="26" cy="18" r="1.1" fill="currentColor" stroke="none"/>
<path d="M23 31 L24 41"/><path d="M27 31 L27 41"/>`,

  酸蚀史莱姆: `
<path d="M4 35 C4 30 10 27 17 27 C22 25 28 25 33 27 C40 27 45 31 44 36 C43 39 38 41 24 41 C10 41 5 39 4 35 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M18 25 C18 18 30 18 30 25 L30 31 C30 34 18 34 18 31 Z" fill="currentColor" fill-opacity=".22"/>
<circle cx="21" cy="24" r="2.2" fill="currentColor" stroke="none"/>
<circle cx="27" cy="24" r="2.2" fill="currentColor" stroke="none"/>
<path d="M24 26 L22.5 29 L25.5 29 Z" fill="currentColor" stroke="none"/>
<path d="M20 31 L20 34"/><path d="M24 31 L24 34"/><path d="M28 31 L28 34" stroke-width="2.2"/>
<circle cx="36" cy="16" r="3" stroke-width="2.2"/>
<circle cx="30" cy="9" r="2" stroke-width="2.2"/>
<circle cx="40" cy="8" r="1.4" fill="currentColor" stroke="none"/>
<path d="M10 29 L10 33" stroke-width="2.2"/>`,

  腐液喷吐者: `
<path d="M8 41 C6 35 10 30 15 30 C19 30 21 32 22 35 L22 41 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M19 34 C24 30 26 23 32 19 C36 16 38 14 39 10"/>
<path d="M24 37 C29 32 31 25 36 21 C39 18 41 16 42 12"/>
<path d="M39 10 C44 9 46 12 44 15 L40 16 L38 12 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M42 8 C46 7 47 5 46 4" stroke-width="2.2"/>
<path d="M43 17 C42 20 43 22 45 22 C46 21 46 19 45 17 Z" fill="currentColor" stroke="none"/>
<path d="M39 20 C38 22 38 24 39 25 C41 24 41 22 40 20 Z" fill="currentColor" stroke="none"/>
<circle cx="15" cy="35" r="2" fill="currentColor" stroke="none"/>
<path d="M11 41 L9 44"/><path d="M19 41 L20 44"/>`,

  瘟疫壳虫: `
<path d="M8 28 C8 17 15 11 24 11 C33 11 40 17 40 28 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M16 12 C14 20 14 25 15 28" stroke-width="2.2"/>
<path d="M24 11 L24 28" stroke-width="2.2"/>
<path d="M32 12 C34 20 34 25 33 28" stroke-width="2.2"/>
<circle cx="19" cy="18" r="2.2" fill="currentColor" fill-opacity=".5" stroke="none"/>
<circle cx="29" cy="17" r="1.8" fill="currentColor" fill-opacity=".5" stroke="none"/>
<circle cx="24" cy="23" r="1.6" fill="currentColor" fill-opacity=".5" stroke="none"/>
<path d="M8 28 C4 27 3 24 5 22 C7 24 9 25 11 25"/>
<circle cx="7.5" cy="24.5" r="1.1" fill="currentColor" stroke="none"/>
<path d="M11 28 L6 34 M15 29 L12 36 M37 28 L42 34 M33 29 L36 36"/>
<path d="M20 30 L19 33 M28 30 L29 33"/>`,

  活体魔典: `
<path d="M24 22 C18 16 12 13 6 14 L6 30 C12 29 18 32 24 37 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M24 22 C30 16 36 13 42 14 L42 30 C36 29 30 32 24 37 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M24 22 L24 37"/>
<path d="M10 19 L19 22"/><path d="M10 24 L17 26" stroke-width="2.2"/>
<path d="M29 21 L38 19"/><path d="M31 26 L38 24" stroke-width="2.2"/>
<circle cx="33" cy="20.5" r="2.6" fill="currentColor" fill-opacity=".3"/>
<circle cx="33" cy="20.5" r="1" fill="currentColor" stroke="none"/>
<path d="M19 33 L19 39 L22 34 Z" fill="currentColor" stroke="none"/>
<path d="M29 33 L29 39 L26 34 Z" fill="currentColor" stroke="none"/>
<path d="M5 12 L3 9" stroke-width="2.2"/><path d="M43 12 L45 9" stroke-width="2.2"/>`,

  禁咒司书: `
<path d="M24 7 C32 7 36 14 36 22 L36 40 L12 40 L12 22 C12 14 16 7 24 7 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M17 17 C17 12 31 12 31 17 L29 26 L19 26 Z" fill="currentColor" fill-opacity=".35"/>
<circle cx="21" cy="18.5" r="1.2" fill="currentColor" stroke="none"/>
<circle cx="27" cy="18.5" r="1.2" fill="currentColor" stroke="none"/>
<circle cx="24" cy="31" r="5" fill="currentColor" fill-opacity=".12"/>
<path d="M24 27 L24 35"/><path d="M20.5 31 L27.5 31" stroke-width="2.2"/>
<path d="M15 42 L15 44"/><path d="M33 42 L33 44"/>
<path d="M40 6 L40 40" stroke-width="2.6"/>
<path d="M37 6 L43 6"/>
<circle cx="40" cy="9" r="1.2" fill="currentColor" stroke="none"/>
<path d="M36 33 C36 30 40 30 40 33 L40 36 L36 36 Z" fill="currentColor" fill-opacity=".2"/>`,

  星象仪偶: `
<path d="M24 4 L24 44" stroke-width="2.2"/>
<path d="M21 4 L27 4" stroke-width="2.2"/><path d="M21 44 L27 44" stroke-width="2.2"/>
<ellipse cx="24" cy="24" rx="19" ry="7" transform="rotate(-24 24 24)" stroke-width="2.2"/>
<ellipse cx="24" cy="24" rx="19" ry="7" transform="rotate(24 24 24)" stroke-width="2.2"/>
<circle cx="24" cy="24" r="11" stroke-width="2.2"/>
<circle cx="24" cy="24" r="5.5" fill="currentColor" fill-opacity=".22"/>
<circle cx="22.5" cy="24" r="1.1" fill="currentColor" stroke="none"/>
<circle cx="25.5" cy="24" r="1.1" fill="currentColor" stroke="none"/>
<path d="M8 8 L10 6" stroke-width="2.2"/><path d="M40 40 L38 42" stroke-width="2.2"/>`,

  铁拳斗奴: `
<path d="M19 36 C17 27 21 20 29 20 C37 20 41 26 40 33 L40 37 C40 42 33 44 27 44 C21 44 18 41 19 36 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M23 21 C23 17 28 16 30 19"/>
<path d="M30 20 C31 16 36 16 37 20"/>
<path d="M37 21 C38 18 41 19 41 23"/>
<path d="M28 20 L28 24"/><path d="M34 20 L34 24" stroke-width="2.2"/>
<path d="M20 27 C26 25 33 26 38 29" stroke-width="2.2"/>
<path d="M20 33 C26 31 33 32 39 35" stroke-width="2.2"/>
<path d="M40 39 C43 41 44 44 43 45" stroke-width="2.2"/>
<circle cx="12" cy="17" r="4.5" fill="currentColor" fill-opacity=".2"/>
<circle cx="13" cy="17" r="1.1" fill="currentColor" stroke="none"/>
<path d="M8 22 C12 20 16 22 18 25 L18 33 L8 35 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M9 41 L9 44"/><path d="M15 42 L15 45"/>`,

  破城槌兵: `
<path d="M8 9 L29 9 L29 21 L8 21 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M13 9 L13 21"/><path d="M24 9 L24 21" stroke-width="2.2"/>
<path d="M8 12 L4 10"/><path d="M8 17 L3 17"/><path d="M8 21 L4 23"/>
<path d="M19 21 L31 39" stroke-width="2.6"/>
<path d="M31 39 L37 37" stroke-width="2.6"/>
<circle cx="36" cy="24" r="5" fill="currentColor" fill-opacity=".2"/>
<path d="M33 24 L39 24" stroke-width="2.2"/>
<circle cx="37" cy="24" r="1.1" fill="currentColor" stroke="none"/>
<path d="M32 29 L37 30 L40 38 L33 40 L30 34 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M30 44 L42 44" stroke-width="2.2"/>`,

  战鼓激励者: `
<circle cx="24" cy="12" r="4.6" fill="currentColor" fill-opacity=".2"/>
<circle cx="25" cy="12" r="1.2" fill="currentColor" stroke="none"/>
<path d="M8 3 L22 22" stroke-width="2.4"/>
<path d="M40 3 L26 22" stroke-width="2.4"/>
<circle cx="8" cy="3" r="2.4" fill="currentColor" stroke="none"/>
<circle cx="40" cy="3" r="2.4" fill="currentColor" stroke="none"/>
<path d="M12 26 L36 26 L36 36 C36 40 12 40 12 36 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M12 26 L36 36"/><path d="M36 26 L12 36" stroke-width="2.2"/>
<path d="M12 33 C18 31 30 31 36 33" stroke-width="2.2"/>
<path d="M41 10 C45 12 45 16 41 18" stroke-width="2.2"/>
<path d="M43 9 C49 12 49 17 43 20" stroke-width="2.2" opacity=".6"/>`,

  镜面斥候: `
<path d="M24 5 C34 5 40 13 40 24 L40 41 L8 41 L8 24 C8 13 14 5 24 5 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M24 8 L37 24 L24 40 L11 24 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M24 8 L24 40"/><path d="M11 24 L37 24" stroke-width="2.2"/>
<path d="M18 21 L22 22 L21 24 L18 23 Z" fill="currentColor" stroke="none"/>
<path d="M30 21 L26 22 L27 24 L30 23 Z" fill="currentColor" stroke="none"/>
<path d="M28 12 L33 15" stroke-width="2.2"/>`,

  棱镜卫士: `
<path d="M24 13 L43 40 L5 40 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M24 21 L35 37 L13 37 Z" stroke-width="2.2"/>
<path d="M2 23 L24 29"/>
<path d="M24 29 L44 17"/><path d="M24 29 L44 32" stroke-width="2.2"/>
<path d="M24 13 C24 8 30 8 29 13" fill="currentColor" fill-opacity=".2"/>
<circle cx="24" cy="10.5" r="1.2" fill="currentColor" stroke="none"/>
<path d="M10 40 L7 44"/><path d="M38 40 L41 44"/>
<path d="M17 40 L17 36" stroke-width="2.2"/><path d="M31 40 L31 36" stroke-width="2.2"/>`,

  圣咏祭司: `
<circle cx="24" cy="7" r="4.2" stroke-width="2.2"/>
<path d="M15 18 L17 9 L24 15 L31 9 L33 18 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M18 20 C18 28 30 28 30 20" fill="currentColor" fill-opacity=".12"/>
<path d="M19.5 23 C20.5 22 22 22 23 23" stroke-width="2.2"/>
<path d="M25 23 C26 22 27.5 22 28.5 23" stroke-width="2.2"/>
<circle cx="24" cy="26" r="1.8" fill="currentColor" stroke="none"/>
<path d="M16 29 L32 29 C36 34 38 39 38 42 L10 42 C10 39 12 34 16 29 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M20 30 L18 42"/><path d="M28 30 L30 42" stroke-width="2.2"/>
<path d="M14 34 L9 31"/><path d="M34 34 L39 31" stroke-width="2.2"/>`,

  熔核锻造者: `
<path d="M7 33 L36 33 L36 37 L26 37 L24 41 L12 41 L10 37 L7 37 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M11 37 L33 37" stroke-width="2.2"/>
<circle cx="25" cy="19" r="7" fill="currentColor" fill-opacity=".3"/>
<path d="M22 14 L24 18 L21 21 L24 24" stroke-width="2.2"/>
<path d="M25 12 L25 9.5"/><path d="M32 16 L35 14.5"/><path d="M19 13 L17 10.5" stroke-width="2.2"/>
<path d="M29 5 L39 4 L42 12 L32 14 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M35 13 L26 32" stroke-width="2.6"/>
<path d="M29 8 L38 7" stroke-width="2.2"/>`,

  冰骸编织者: `
<path d="M18 5 C24 5 30 9 30 14 L30 18 L18 18 Z" fill="currentColor" fill-opacity=".18"/>
<circle cx="21" cy="11" r="2.2" fill="currentColor" stroke="none"/>
<circle cx="27" cy="11" r="2.2" fill="currentColor" stroke="none"/>
<path d="M21 15 L21 18"/><path d="M27 15 L27 18" stroke-width="2.2"/>
<path d="M24 18 L24 35"/>
<path d="M18 22 C21 21 27 21 30 22"/>
<path d="M17 27 C20 26 28 26 31 27"/>
<path d="M18 32 C21 31 27 31 30 32" stroke-width="2.2"/>
<path d="M20 25 C14 22 10 23 7 26 M28 25 C34 22 38 23 41 26"/>
<path d="M7 26 L24 20 L41 26"/>
<path d="M7 26 C12 30 18 33 24 34 C30 33 36 30 41 26 M16 23 L24 33 L32 23" stroke-width="2.2"/>
<path d="M7 26 L4 29 L7 32 L10 29 Z" fill="currentColor" fill-opacity=".3"/>
<path d="M41 26 L38 29 L41 32 L44 29 Z" fill="currentColor" fill-opacity=".3"/>`,

  超频线圈魔像: `
<path d="M15 41 L15 21 C15 15 33 15 33 21 L33 41 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M16 19 C16 12 32 12 32 19" fill="currentColor" fill-opacity=".2"/>
<path d="M19 15 L29 15" stroke-width="2.2"/>
<circle cx="26" cy="15" r="1.2" fill="currentColor" stroke="none"/>
<path d="M15 23 C19 21 29 21 33 23"/>
<path d="M15 30 C19 28 29 28 33 30"/>
<path d="M15 37 C19 35 29 35 33 37" stroke-width="2.2"/>
<path d="M6 8 L12 14 L9 17 L15 23"/>
<path d="M42 6 L36 12 L39 15 L33 21" stroke-width="2.2"/>
<path d="M24 4 L24 9" stroke-width="2.2"/>
<circle cx="24" cy="3.5" r="1.2" fill="currentColor" stroke="none"/>
<path d="M14 41 L14 44"/><path d="M24 41 L24 44"/><path d="M34 41 L34 44" stroke-width="2.2"/>`,

  铜石守卫: `
<path d="M18 7 L30 7 L32 18 L16 18 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M19 12 L29 12" stroke-width="2.2"/>
<circle cx="26" cy="12" r="1.2" fill="currentColor" stroke="none"/>
<path d="M10 41 C8 30 12 20 24 20 C36 20 40 30 38 41 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M15 26 L19 31 L16 35" stroke-width="2.2"/>
<path d="M28 24 L26 30" stroke-width="2.2"/>
<path d="M36 26 L41 31 L41 36"/>
<circle cx="41" cy="30" r="2" fill="currentColor" stroke="none"/>
<circle cx="41" cy="36" r="2" fill="currentColor" stroke="none"/>
<path d="M36 39 L44 39 L44 44 L37 44 Z" fill="currentColor" fill-opacity=".25"/>
<path d="M13 41 L13 44"/><path d="M22 41 L22 44"/><path d="M31 41 L31 44" stroke-width="2.2"/>`,

  风暴长姊: `
<circle cx="23" cy="13" r="5" fill="currentColor" fill-opacity=".2"/>
<circle cx="21.5" cy="13" r="1.1" fill="currentColor" stroke="none"/>
<circle cx="24.5" cy="13" r="1.1" fill="currentColor" stroke="none"/>
<path d="M19 9 C13 6 7 8 4 14 C9 13 13 15 17 18" fill="currentColor" fill-opacity=".15"/>
<path d="M18 12 C11 12 6 17 3 24 C8 22 12 22 16 20" fill="currentColor" fill-opacity=".15"/>
<path d="M18 16 C12 19 9 25 8 32 C12 28 16 25 19 22" fill="currentColor" fill-opacity=".15"/>
<path d="M27 10 C32 8 37 10 40 14" stroke-width="2.2"/>
<path d="M28 13 C33 13 37 16 39 20" stroke-width="2.2"/>
<path d="M17 18 L30 18 C34 27 36 35 38 42 L10 42 C12 35 15 27 17 18 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M22 32 C29 32 32 39 25 41 C18 43 14 37 19 34" stroke-width="2.2"/>
<path d="M7 8 C4 6 2 7 2 10" stroke-width="2.2"/>`,

  裂页抄写员: `
<path d="M8 7 L30 7 L34 11 L30 15 L35 19 L30 23 L34 27 L30 31 L33 35 L30 41 L8 41 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M13 15 L26 15"/><path d="M13 21 L27 21"/><path d="M13 27 L24 27" stroke-width="2.2"/>
<path d="M13 33 L22 33" stroke-width="2.2"/>
<path d="M12 12 C12 9 18 9 18 12" stroke-width="2.2"/>
<circle cx="15" cy="12" r="1.1" fill="currentColor" stroke="none"/>
<path d="M42 5 C34 14 31 27 29 37" stroke-width="2.4"/>
<path d="M42 5 C36 9 34 15 33 20"/>
<path d="M42 5 C39 8 38 12 38 16" stroke-width="2.2"/>
<circle cx="38" cy="36" r="1.6" fill="currentColor" stroke="none"/>
<circle cx="33" cy="40" r="1.2" fill="currentColor" stroke="none"/>`,

  双斧狂战士: `
<path d="M9 43 L32 16 M39 43 L16 16" stroke-width="2.6"/>
<path d="M16 17 C9 16 4 11 4 5 C9 6 14 9 17 13 Z" fill="currentColor" fill-opacity=".32"/>
<path d="M32 17 C39 16 44 11 44 5 C39 6 34 9 31 13 Z" fill="currentColor" fill-opacity=".32"/>
<path d="M6 7 C9 10 13 13 16 15 M42 7 C39 10 35 13 32 15" stroke-width="2.2"/>
<path d="M18 24 L30 24 L32 28 L16 28 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M15 14 C15 7 33 7 33 14 L33 24 L15 24 Z" fill="currentColor" fill-opacity=".22"/>
<path d="M16 11 C11 9 8 5 9 2 C13 3 17 6 18 10 M32 11 C37 9 40 5 39 2 C35 3 31 6 30 10"/>
<path d="M18 15 L23 16 L22 19 L18 18 Z M30 15 L25 16 L26 19 L30 18 Z" fill="currentColor" stroke="none"/>
<path d="M19 21 L29 21 M22 21 L22 23 M26 21 L26 23" stroke-width="2.2"/>`,

  双生镜使: `
<path d="M15 8 C21 8 24 14 23 22 C22 30 18 36 15 36 C12 36 8 30 7 22 C6 14 9 8 15 8 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M33 8 C39 8 42 14 41 22 C40 30 36 36 33 36 C30 36 26 30 25 22 C24 14 27 8 33 8 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M24 5 L24 43" stroke-width="2.2"/>
<path d="M11 19 C12 17 15 17 16 19" stroke-width="2.2"/>
<path d="M32 19 C33 17 36 17 37 19" stroke-width="2.2"/>
<path d="M12 26 C13 28 15 28 16 26" stroke-width="2.2"/>
<path d="M32 26 C33 28 35 28 36 26" stroke-width="2.2"/>
<path d="M24 15 L26 12 L28 15 L26 18 Z" fill="currentColor" fill-opacity=".5"/>
<path d="M24 33 L26 30 L28 33 L26 36 Z" fill="currentColor" fill-opacity=".5"/>
<path d="M7 41 L41 41" stroke-width="2.2"/>`,

  剧毒母泥: `
<path d="M24 13 C34 13 40 21 40 29 C40 37 34 41 24 41 C14 41 8 37 8 29 C8 21 14 13 24 13 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M18 24 C18 17 30 17 30 24 L30 30 C30 33 18 33 18 30 Z" fill="currentColor" fill-opacity=".22"/>
<circle cx="21" cy="23" r="2" fill="currentColor" stroke="none"/>
<circle cx="27" cy="23" r="2" fill="currentColor" stroke="none"/>
<path d="M24 25 L22.5 28 L25.5 28 Z" fill="currentColor" stroke="none"/>
<path d="M20 30 L20 33"/><path d="M24 30 L24 33"/><path d="M28 30 L28 33" stroke-width="2.2"/>
<path d="M6 35 C6 31 11 30 14 32 C16 34 15 39 11 40 C8 40 6 38 6 35 Z M38 35 C39 31 43 31 44 34 C45 37 43 40 40 40 C38 40 37 38 38 35 Z" fill="currentColor" fill-opacity=".18"/>
<circle cx="10" cy="36" r="1" fill="currentColor" stroke="none"/>
<circle cx="41" cy="36" r="1" fill="currentColor" stroke="none"/>
<circle cx="34" cy="8" r="2.2" stroke-width="2.2"/>
<circle cx="28" cy="4" r="1.4" fill="currentColor" stroke="none"/>
<path d="M14 41 L13 44 M34 41 L35 44" stroke-width="2.2"/>`,

  余烬大君: `
<path d="M13 16 L15 7 L19 12 L24 4 L29 12 L33 7 L35 16 Z" fill="currentColor" fill-opacity=".25"/>
<path d="M13 16 L35 16" stroke-width="2.2"/>
<path d="M24 16 C34 16 40 22 40 30 C40 38 33 42 24 42 C15 42 8 38 8 30 C8 22 14 16 24 16 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M17 24 C17 21 23 21 23 24 L23 27 L17 27 Z" fill="currentColor" fill-opacity=".65" stroke="none"/>
<path d="M31 24 C31 21 25 21 25 24 L25 27 L31 27 Z" fill="currentColor" fill-opacity=".65" stroke="none"/>
<path d="M20 35 L24 32 L28 35 L24 38 Z" fill="currentColor" stroke="none"/>
<path d="M12 31 L15 34 L13 38" stroke-width="2.2"/>
<path d="M36 30 L33 34 L35 38" stroke-width="2.2"/>
<path d="M9 42 L7 45"/><path d="M39 42 L41 45" stroke-width="2.2"/>`,

  永冬织构者: `
<path d="M14 14 L12 5 L18 9 L24 2 L30 9 L36 5 L34 14 Z" fill="currentColor" fill-opacity=".25"/>
<path d="M14 14 L34 14" stroke-width="2.4"/>
<path d="M19 15 C19 20 29 20 29 15 L29 21 L19 21 Z" fill="currentColor" fill-opacity=".18"/>
<circle cx="21.5" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>
<circle cx="26.5" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>
<path d="M19 21 L29 21 L30 43 L18 43 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M19 23 L9 29 M29 23 L39 29" stroke-width="2.4"/>
<circle cx="9.5" cy="29.5" r="1.5" fill="currentColor" fill-opacity=".35"/>
<circle cx="38.5" cy="29.5" r="1.5" fill="currentColor" fill-opacity=".35"/>
<path d="M21 26 A6 6 0 1 1 21 36" stroke-width="2.2"/>
<path d="M29 23 A10 10 0 1 0 29 39" stroke-width="2.2"/>
<path d="M24 31 L16 23 M24 31 L32 23 M24 31 L16 39 M24 31 L32 39" stroke-width="2.2"/>
<path d="M9 29 L14 27 M39 29 L34 27" stroke-width="2.2"/>`,

  雷穹谐振核: `
<circle cx="24" cy="24" r="8" fill="currentColor" fill-opacity=".25"/>
<circle cx="24" cy="24" r="3.6"/>
<path d="M17 16 L13 10 L19 11" stroke-width="2.2"/>
<path d="M31 16 L35 10 L29 11" stroke-width="2.2"/>
<path d="M24 11 L24 5" stroke-width="2.2"/>
<ellipse cx="24" cy="24" rx="20" ry="6.5" transform="rotate(-28 24 24)" stroke-width="2.2"/>
<ellipse cx="24" cy="24" rx="20" ry="6.5" transform="rotate(28 24 24)" stroke-width="2.2"/>
<path d="M5 20 L9 24 L6 27 L10 31" stroke-width="2.2"/>
<path d="M43 20 L39 24 L42 27 L38 31" stroke-width="2.2"/>
<circle cx="24" cy="24" r="1.4" fill="currentColor" stroke="none"/>`,

  奇点巨像: `
<path d="M20 4 L28 4 L29 12 L19 12 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M21 8 L23.5 8 M24.5 8 L27 8" stroke-width="2.2"/>
<path d="M9 13 C14 11 34 11 39 13 L41 21 L7 21 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M8 16 L4 32 L10 38 L14 33 L13 21" fill="currentColor" fill-opacity=".12"/>
<path d="M40 16 L44 32 L38 38 L34 33 L35 21" fill="currentColor" fill-opacity=".12"/>
<path d="M14 21 L34 21 L33 36 L15 36 Z" fill="currentColor" fill-opacity=".1"/>
<circle cx="24" cy="27" r="6" fill="currentColor" stroke="none"/>
<circle cx="24" cy="27" r="9" stroke-width="2.2"/>
<path d="M16 26 C18 21 21 19 24 19 M29 31 C32 30 33 28 34 25" stroke-width="2.2"/>
<circle cx="7" cy="36" r="3.4" fill="currentColor" fill-opacity=".25"/>
<circle cx="41" cy="36" r="3.4" fill="currentColor" fill-opacity=".25"/>
<path d="M19 36 L19 43"/><path d="M29 36 L29 43" stroke-width="2.4"/>
<path d="M15 43 L23 43 M25 43 L33 43" stroke-width="2.2"/>`,

  苍穹风主: `
<path d="M15 15 L13 6 L18 10 L24 3 L30 10 L35 6 L33 15 Z" fill="currentColor" fill-opacity=".25"/>
<path d="M15 15 L33 15" stroke-width="2.4"/>
<path d="M20 16 C20 21 28 21 28 16 L28 22 L20 22 Z" fill="currentColor" fill-opacity=".2"/>
<circle cx="21.8" cy="18" r="1.1" fill="currentColor" stroke="none"/>
<circle cx="26.2" cy="18" r="1.1" fill="currentColor" stroke="none"/>
<path d="M18 22 L30 22 L34 33 L31 43 L17 43 L14 33 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M20 24 C13 19 7 13 3 7 C4 14 6 20 10 26 C6 25 4 22 3 19 C5 27 10 33 15 36 C15 31 17 27 21 27 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M28 24 C35 19 41 13 45 7 C44 14 42 20 38 26 C42 25 44 22 45 19 C43 27 38 33 33 36 C33 31 31 27 27 27 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M8 14 C11 19 14 23 17 26 M40 14 C37 19 34 23 31 26" stroke-width="2.2"/>
<path d="M7 36 C3 38 3 42 7 43 C10 43 11 40 9 39 M41 36 C45 38 45 42 41 43 C38 43 37 40 39 39" stroke-width="2.4"/>`,

  渊蚀黏王: `
<path d="M13 16 L15 7 L19 12 L24 4 L29 12 L33 7 L35 16 Z" fill="currentColor" fill-opacity=".25"/>
<path d="M13 16 L35 16" stroke-width="2.2"/>
<path d="M24 16 C36 16 43 22 43 30 C43 38 35 42 24 42 C13 42 5 38 5 30 C5 22 12 16 24 16 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M17 24 C17 20 23 20 24 24 L24 27 L17 27 Z" fill="currentColor" fill-opacity=".6" stroke="none"/>
<path d="M31 24 C31 20 25 20 24 24 L24 27 L31 27 Z" fill="currentColor" fill-opacity=".6" stroke="none"/>
<path d="M17 33 C20 38 28 38 31 33"/>
<path d="M20 34 L21 38 M24 35 L24 39 M28 34 L27 38" stroke-width="2.2"/>
<path d="M8 39 L7 43"/><path d="M40 39 L41 43" stroke-width="2.2"/>
<circle cx="39" cy="12" r="1.5" fill="currentColor" stroke="none"/>
<circle cx="9" cy="13" r="2" stroke-width="2.2"/>`,

  大图书馆长: `
<path d="M6 33 C13 29 19 30 24 33 C29 30 35 29 42 33 L42 41 L6 41 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M10 36 L20 36" stroke-width="2.2"/><path d="M28 36 L38 36" stroke-width="2.2"/>
<path d="M24 33 L24 41" stroke-width="2.2"/>
<path d="M13 30 L24 26 L35 30 L24 33 Z" fill="currentColor" fill-opacity=".2"/>
<circle cx="24" cy="19" r="7" fill="currentColor" fill-opacity=".18"/>
<circle cx="20.5" cy="18.5" r="2.6" stroke-width="2.2"/>
<circle cx="27.5" cy="18.5" r="2.6" stroke-width="2.2"/>
<path d="M23.1 18.5 L24.9 18.5" stroke-width="2.2"/>
<circle cx="20.5" cy="18.5" r="1" fill="currentColor" stroke="none"/>
<circle cx="27.5" cy="18.5" r="1" fill="currentColor" stroke="none"/>
<path d="M18 23 C18 30 20 33 24 35 C28 33 30 30 30 23"/>
<path d="M21 25 L21 31"/><path d="M27 25 L27 31" stroke-width="2.2"/>`,

  不败铁冠王: `
<path d="M13 15 L11 5 L17 10 L24 2 L31 10 L37 5 L35 15 Z" fill="currentColor" fill-opacity=".3"/>
<path d="M13 15 L35 15" stroke-width="2.2"/>
<path d="M16 16 C16 11 32 11 32 16 L32 21 L16 21 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M18 16 L23 17 L22 19 L18 18 Z M30 16 L25 17 L26 19 L30 18 Z" fill="currentColor" stroke="none"/>
<path d="M15 21 L33 21 L34 41 L14 41 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M18 28 L30 28 M17 34 L31 34" stroke-width="2.2"/>
<path d="M32 25 L37 28" stroke-width="2.4"/>
<path d="M34 18 L41 16 L44 21 L43 27 L35 28 L32 22 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M36 18 L37 28" stroke-width="2.2"/>
<path d="M40 28 L40 42" stroke-width="2.6"/>
<path d="M36 42 L44 42" stroke-width="2.4"/>
<path d="M15 41 L14 44 M33 41 L34 44" stroke-width="2.2"/>`,

  炽光审判官: `
<path d="M19 19 C13 15 8 9 4 5 L5 13 L2 18 L9 21 L7 28 L17 28 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M29 19 C35 15 40 9 44 5 L43 13 L46 18 L39 21 L41 28 L31 28 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M8 12 L13 19 M40 12 L35 19" stroke-width="2.2"/>
<circle cx="24" cy="8" r="4" stroke-width="2.2"/>
<path d="M19 14 C19 10 29 10 29 14 L29 20 L19 20 Z" fill="currentColor" fill-opacity=".2"/>
<path d="M19 15 L29 15" stroke-width="2.2"/>
<circle cx="24" cy="18" r="1.1" fill="currentColor" stroke="none"/>
<path d="M18 21 L30 21 L34 43 L14 43 Z" fill="currentColor" fill-opacity=".12"/>
<path d="M24 24 L24 33" stroke-width="2.2"/>
<path d="M17 27 L31 27" stroke-width="2.2"/>
<path d="M13 32 L17 27 L21 32 Z M27 32 L31 27 L35 32 Z" fill="currentColor" fill-opacity=".25"/>
<path d="M39 24 L39 43" stroke-width="2.4"/>
<path d="M37 27 L41 27" stroke-width="2.2"/>
<path d="M39 24 L39 21" stroke-width="2.2"/>`,
};

const UNKNOWN = `
<path d="M24 5 C34 5 40 13 40 23 L40 43 L34 39 L28 43 L22 39 L16 43 L8 39 L8 23 C8 13 14 5 24 5 Z" fill="currentColor" fill-opacity=".15"/>
<path d="M19 18 C19 13 29 13 29 18 C29 22 24 22 24 26"/>
<circle cx="24" cy="31" r="1.4" fill="currentColor" stroke="none"/>`;

const SANCTUARY = `
<path d="M11 40 L37 40 L37 33 L11 33 Z" fill="currentColor" fill-opacity=".18"/>
<path d="M7 43 L41 43" stroke-width="2.2"/>
<ellipse cx="24" cy="33" rx="13" ry="2.6" stroke-width="2.2"/>
<path d="M14 34 C15 31 18 30 20 31 C22 32 22 34 24 34 C26 34 26 32 28 31 C30 30 33 31 34 34" stroke-width="2.2"/>
<path d="M24 7 L31 16 L24 27 L17 16 Z" fill="currentColor" fill-opacity=".25"/>
<path d="M24 7 L24 27"/><path d="M17 16 L31 16" stroke-width="2.2"/>
<path d="M24 4 L24 1.5"/><path d="M15 8 L12 5"/><path d="M33 8 L36 5" stroke-width="2.2"/>
<path d="M12 33 L15 36"/><path d="M20 33 L20 36"/><path d="M28 33 L28 36"/><path d="M36 33 L33 36" stroke-width="2.2"/>`;

function wrap(body: string, cls: string): string {
  return `<svg class="${cls}" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/** 返回完整 <svg ...> 字符串；未知名返回一个通用"问号怪影"图标（不抛错） */
export function monsterSketch(name: string, cls = 'mk-sk'): string {
  return wrap(BODIES[name] ?? UNKNOWN, cls);
}

/** 魔力之地：符文泉坛 / 发光晶泉 */
export function sanctuarySketch(cls = 'mk-sk'): string {
  return wrap(SANCTUARY, cls);
}
