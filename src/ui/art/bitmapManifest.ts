// 位图美术资产登记表：10 张战斗背景（含教学林地）、10 张魔力之地立绘、46 只怪物、122 张牌画，全量位图。
// 地址相对 Vite 的 BASE_URL（base: './'），文件放在 public/assets/，打包时原样拷贝。
// 新增资产：放文件 → 在下面登记一行 → 跑 capture 脚本核对站位与回退记录。未登记的项继续用矢量生成器兜底。
import type { Element } from '../../game/types'

const base = (import.meta.env?.BASE_URL ?? './') as string
const at = (path: string) => base + path

export interface BitmapBackdrop {
  url: string
  w: number
  h: number
  /** 石台顶面内圈椭圆（贴图像素）：怪物脚底落在 groundY 上，rx/ry 决定多敌站位的展开 */
  stage: { cx: number; groundY: number; rx: number; ry: number }
}

export type ActorRole = 'normal' | 'elite' | 'boss'
export interface BitmapActor {
  url: string
  w: number
  h: number
  /** 脚底在贴图中的 y */
  footY: number
  /** 1920 设计宽、单敌站位下的显示高度（整张贴图高度）；多敌阵型再乘阵型缩放 */
  displayH: number
  role: ActorRole
}

/** 分层显示高度：小型普通怪 / 普通怪 / 精英 / 层主 */
const H = { small: 315, normal: 335, elite: 375, boss: 420 }

/** 九域战斗背景，按法则元素。石台几何逐张标定（1920×1080）。 */
export const BITMAP_BACKDROPS: Partial<Record<Element, BitmapBackdrop>> = {
  火: { url: at('assets/bg/huo.webp'), w: 1920, h: 1080, stage: { cx: 1442, groundY: 596, rx: 400, ry: 78 } },
  冰: { url: at('assets/bg/bing.webp'), w: 1920, h: 1080, stage: { cx: 1442, groundY: 596, rx: 400, ry: 78 } },
  电: { url: at('assets/bg/dian.webp'), w: 1920, h: 1080, stage: { cx: 1445, groundY: 594, rx: 398, ry: 76 } },
  重: { url: at('assets/bg/zhong.webp'), w: 1920, h: 1080, stage: { cx: 1442, groundY: 596, rx: 400, ry: 78 } },
  风: { url: at('assets/bg/feng.webp'), w: 1920, h: 1080, stage: { cx: 1442, groundY: 596, rx: 400, ry: 78 } },
  蚀: { url: at('assets/bg/shi.webp'), w: 1920, h: 1080, stage: { cx: 1442, groundY: 596, rx: 400, ry: 78 } },
  魔: { url: at('assets/bg/mo.webp'), w: 1920, h: 1080, stage: { cx: 1445, groundY: 594, rx: 400, ry: 78 } },
  力: { url: at('assets/bg/li.webp'), w: 1920, h: 1080, stage: { cx: 1442, groundY: 596, rx: 398, ry: 78 } },
  光: { url: at('assets/bg/guang.webp'), w: 1920, h: 1080, stage: { cx: 1446, groundY: 592, rx: 400, ry: 78 } },
}

/** 教学关与双敌演练：暮光秘林 */
export const BITMAP_TUTORIAL_BACKDROP: BitmapBackdrop = { url: at('assets/bg/tutorial.webp'), w: 1920, h: 1080, stage: { cx: 1442, groundY: 596, rx: 400, ry: 78 } }

/** 按怪物中文名（含教学凝胶史莱姆、演练铜石守卫 / 火焰小鬼） */
export const BITMAP_ACTORS: Record<string, BitmapActor> = {
  凝胶史莱姆: { url: at('assets/actors/tutorial/ningjiao-shilaimu.webp'), w: 909, h: 765, footY: 727, displayH: H.small, role: 'normal' },
  酸蚀史莱姆: { url: at('assets/actors/shi/suanshi-shilaimu.webp'), w: 909, h: 766, footY: 728, displayH: H.small, role: 'normal' },
  腐液喷吐者: { url: at('assets/actors/shi/fuye-pentuzhe.webp'), w: 930, h: 841, footY: 801, displayH: H.normal, role: 'normal' },
  瘟疫壳虫: { url: at('assets/actors/shi/wenyi-kechong.webp'), w: 961, h: 785, footY: 746, displayH: H.normal, role: 'normal' },
  火焰小鬼: { url: at('assets/actors/huo/huoyan-xiaogui.webp'), w: 804, h: 813, footY: 774, displayH: H.small, role: 'normal' },
  灰烬盾卫: { url: at('assets/actors/huo/huijin-dunwei.webp'), w: 868, h: 868, footY: 827, displayH: H.normal, role: 'normal' },
  炙油甲虫: { url: at('assets/actors/huo/zhiyou-jiachong.webp'), w: 933, h: 871, footY: 830, displayH: H.normal, role: 'normal' },
  霜晶幼灵: { url: at('assets/actors/bing/shuangjing-youling.webp'), w: 821, h: 893, footY: 851, displayH: H.small, role: 'normal' },
  冻土重盾兵: { url: at('assets/actors/bing/dongtu-zhongdunbing.webp'), w: 981, h: 922, footY: 879, displayH: H.normal, role: 'normal' },
  裂冰猎手: { url: at('assets/actors/bing/liebing-lieshou.webp'), w: 884, h: 848, footY: 808, displayH: H.normal, role: 'normal' },
  电弧飞蛾: { url: at('assets/actors/dian/dianhu-feie.webp'), w: 811, h: 847, footY: 807, displayH: H.normal, role: 'normal' },
  铜缆哨兵: { url: at('assets/actors/dian/tonglan-shaobing.webp'), w: 888, h: 892, footY: 850, displayH: H.normal, role: 'normal' },
  磁暴导体: { url: at('assets/actors/dian/cibao-daoti.webp'), w: 936, h: 822, footY: 782, displayH: H.normal, role: 'normal' },
  遗迹石像: { url: at('assets/actors/zhong/yiji-shixiang.webp'), w: 920, h: 827, footY: 787, displayH: H.normal, role: 'normal' },
  浮石术士: { url: at('assets/actors/zhong/fushi-shushi.webp'), w: 797, h: 889, footY: 847, displayH: H.normal, role: 'normal' },
  陨铁重甲兽: { url: at('assets/actors/zhong/yuntie-zhongjiashou.webp'), w: 958, h: 820, footY: 780, displayH: H.normal, role: 'normal' },
  疾风隼妖: { url: at('assets/actors/feng/jifeng-sunyao.webp'), w: 872, h: 877, footY: 836, displayH: H.normal, role: 'normal' },
  气旋行者: { url: at('assets/actors/feng/qixuan-xingzhe.webp'), w: 801, h: 884, footY: 842, displayH: H.normal, role: 'normal' },
  云翼射手: { url: at('assets/actors/feng/yunyi-sheshou.webp'), w: 923, h: 887, footY: 845, displayH: H.normal, role: 'normal' },
  活体魔典: { url: at('assets/actors/mo/huoti-modian.webp'), w: 859, h: 842, footY: 802, displayH: H.normal, role: 'normal' },
  禁咒司书: { url: at('assets/actors/mo/jinzhou-sishu.webp'), w: 793, h: 875, footY: 834, displayH: H.normal, role: 'normal' },
  星象仪偶: { url: at('assets/actors/mo/xingxiang-yiou.webp'), w: 962, h: 947, footY: 904, displayH: H.normal, role: 'normal' },
  铁拳斗奴: { url: at('assets/actors/li/tiequan-dounu.webp'), w: 846, h: 881, footY: 840, displayH: H.normal, role: 'normal' },
  破城槌兵: { url: at('assets/actors/li/pocheng-chuibing.webp'), w: 925, h: 857, footY: 816, displayH: H.normal, role: 'normal' },
  战鼓激励者: { url: at('assets/actors/li/zhangu-jilizhe.webp'), w: 854, h: 892, footY: 850, displayH: H.normal, role: 'normal' },
  镜面斥候: { url: at('assets/actors/guang/jingmian-chihou.webp'), w: 786, h: 852, footY: 811, displayH: H.normal, role: 'normal' },
  棱镜卫士: { url: at('assets/actors/guang/lengjing-weishi.webp'), w: 865, h: 899, footY: 857, displayH: H.normal, role: 'normal' },
  圣咏祭司: { url: at('assets/actors/guang/shengyong-jisi.webp'), w: 765, h: 909, footY: 867, displayH: H.normal, role: 'normal' },
  剧毒母泥: { url: at('assets/actors/shi/judu-muni.webp'), w: 938, h: 885, footY: 843, displayH: H.elite, role: 'elite' },
  熔核锻造者: { url: at('assets/actors/huo/ronghe-duanzaozhe.webp'), w: 815, h: 899, footY: 857, displayH: H.elite, role: 'elite' },
  冰骸编织者: { url: at('assets/actors/bing/binghai-bianzhizhe.webp'), w: 929, h: 982, footY: 938, displayH: H.elite, role: 'elite' },
  超频线圈魔像: { url: at('assets/actors/dian/chaopin-xianquan-moxiang.webp'), w: 998, h: 994, footY: 949, displayH: H.elite, role: 'elite' },
  铜石守卫: { url: at('assets/actors/zhong/tongshi-shouwei.webp'), w: 1018, h: 902, footY: 860, displayH: H.elite, role: 'elite' },
  风暴长姊: { url: at('assets/actors/feng/fengbao-zhangzi.webp'), w: 1024, h: 981, footY: 937, displayH: H.elite, role: 'elite' },
  裂页抄写员: { url: at('assets/actors/mo/lieye-chaoxieyuan.webp'), w: 871, h: 957, footY: 913, displayH: H.elite, role: 'elite' },
  双斧狂战士: { url: at('assets/actors/li/shuangfu-kuangzhanshi.webp'), w: 881, h: 1008, footY: 963, displayH: H.elite, role: 'elite' },
  双生镜使: { url: at('assets/actors/guang/shuangsheng-jingshi.webp'), w: 976, h: 906, footY: 864, displayH: H.elite, role: 'elite' },
  渊蚀黏王: { url: at('assets/actors/shi/yuanshi-nianwang.webp'), w: 885, h: 900, footY: 858, displayH: H.boss, role: 'boss' },
  余烬大君: { url: at('assets/actors/huo/yujin-dajun.webp'), w: 967, h: 936, footY: 893, displayH: H.boss, role: 'boss' },
  永冬织构者: { url: at('assets/actors/bing/yongdong-zhigouzhe.webp'), w: 965, h: 1010, footY: 965, displayH: H.boss, role: 'boss' },
  雷穹谐振核: { url: at('assets/actors/dian/leiqiong-xiezhenhe.webp'), w: 993, h: 959, footY: 915, displayH: H.boss, role: 'boss' },
  奇点巨像: { url: at('assets/actors/zhong/qidian-juxiang.webp'), w: 979, h: 968, footY: 924, displayH: H.boss, role: 'boss' },
  苍穹风主: { url: at('assets/actors/feng/cangqiong-fengzhu.webp'), w: 1034, h: 1042, footY: 996, displayH: H.boss, role: 'boss' },
  大图书馆长: { url: at('assets/actors/mo/datushuguanzhang.webp'), w: 868, h: 969, footY: 925, displayH: H.boss, role: 'boss' },
  不败铁冠王: { url: at('assets/actors/li/bubai-tieguanwang.webp'), w: 962, h: 971, footY: 927, displayH: H.boss, role: 'boss' },
  炽光审判官: { url: at('assets/actors/guang/chiguang-shenpanguan.webp'), w: 980, h: 999, footY: 954, displayH: H.boss, role: 'boss' },
}

/** 按牌的 baseName：560×312 的 1.79:1 粗墨线牌画（109 正式牌 + 4 衍生牌 + 9 界页） */
export const BITMAP_CARDS: Record<string, string> = {
  火焰箭: at('assets/cards/huoyanjian.webp'),
  引火种: at('assets/cards/yinhuozhong.webp'),
  炎幕蒸腾: at('assets/cards/yanmu-zhengteng.webp'),
  燃页急催: at('assets/cards/ranye-jicui.webp'),
  烈焰封锁: at('assets/cards/lieyan-fengsuo.webp'),
  火球: at('assets/cards/huoqiu.webp'),
  天火印记: at('assets/cards/tianhuo-yinji.webp'),
  炎锋献祭: at('assets/cards/yanfeng-xianji.webp'),
  燃烬仪式: at('assets/cards/ranjin-yishi.webp'),
  焚天余烬阵: at('assets/cards/fentian-yujinzhen.webp'),
  热冲击: at('assets/cards/rechongji.webp'),
  等离子弧: at('assets/cards/denglizi-hu.webp'),
  爆燃飓风: at('assets/cards/baoran-jufeng.webp'),
  炽腐火毒: at('assets/cards/chifu-huodu.webp'),
  等离子风暴: at('assets/cards/denglizi-fengbao.webp'),
  沸点分流: at('assets/cards/feidian-fenliu.webp'),
  寒冰锥: at('assets/cards/hanbingzhui.webp'),
  霜雾护壁: at('assets/cards/shuangwu-hubi.webp'),
  凝滞锚点: at('assets/cards/ningzhi-maodian.webp'),
  极寒凝视: at('assets/cards/jihan-ningshi.webp'),
  暴风雪幕: at('assets/cards/baofeng-xuemu.webp'),
  冰刃蓄凝: at('assets/cards/bingren-xuning.webp'),
  脆化深寒: at('assets/cards/cuihua-shenhan.webp'),
  冰封仪式: at('assets/cards/bingfeng-yishi.webp'),
  永冬凛域阵: at('assets/cards/yongdong-lingyuzhen.webp'),
  冻蚀霜毒: at('assets/cards/dongshi-shuangdu.webp'),
  闪电箭: at('assets/cards/shandianjian.webp'),
  偏转磁场: at('assets/cards/pianzhuan-cichang.webp'),
  熔断解锁: at('assets/cards/rongduan-jiesuo.webp'),
  跃迁线圈: at('assets/cards/yueqian-xianquan.webp'),
  过载雷矛: at('assets/cards/guozai-leimao.webp'),
  链式电弧: at('assets/cards/lianshi-dianhu.webp'),
  过载电容: at('assets/cards/guozai-dianrong.webp'),
  电能涌动: at('assets/cards/dianneng-yongdong.webp'),
  高压雷暴: at('assets/cards/gaoya-leibao.webp'),
  超频谐振阵: at('assets/cards/chaopin-xiezhenzhen.webp'),
  聚能核: at('assets/cards/junenghe.webp'),
  超导寒流: at('assets/cards/chaodao-hanliu.webp'),
  电磁脉冲: at('assets/cards/dianci-maichong.webp'),
  接地回路: at('assets/cards/jiedi-huilu.webp'),
  源魔弹: at('assets/cards/yuanmodan.webp'),
  凝魔咒: at('assets/cards/ningmozhou.webp'),
  魔力护盾: at('assets/cards/moli-hudun.webp'),
  快进咒: at('assets/cards/kuaijinzhou.webp'),
  回退咒: at('assets/cards/huituizhou.webp'),
  瞬悟扩思: at('assets/cards/shunwu-kuosi.webp'),
  法术反制: at('assets/cards/fashu-fanzhi.webp'),
  奥能震荡波: at('assets/cards/aoneng-zhendangbo.webp'),
  闪回术: at('assets/cards/shanhuishu.webp'),
  源魔永恒阵: at('assets/cards/yuanmo-yonghengzhen.webp'),
  穿魂咒: at('assets/cards/chuanhunzhou.webp'),
  二重唱: at('assets/cards/erchongchang.webp'),
  蔓延: at('assets/cards/manyan.webp'),
  回响律: at('assets/cards/huixianglv.webp'),
  回溯印: at('assets/cards/huisuyin.webp'),
  折射光幕: at('assets/cards/zheshe-guangmu.webp'),
  冲量拳: at('assets/cards/chongliangquan.webp'),
  斥力壁垒: at('assets/cards/chili-bilei.webp'),
  强行突进: at('assets/cards/qiangxing-tujin.webp'),
  暗劲透体: at('assets/cards/anjin-touti.webp'),
  破盾冲撞: at('assets/cards/podun-chongzhuang.webp'),
  贯通重拳: at('assets/cards/guantong-zhongquan.webp'),
  连环震击: at('assets/cards/lianhuan-zhenji.webp'),
  崩山一击: at('assets/cards/bengshan-yiji.webp'),
  反震力场阵: at('assets/cards/fanzhen-lichangzhen.webp'),
  坍缩重锤: at('assets/cards/tansuo-zhongchui.webp'),
  架返印: at('assets/cards/jiafanyin.webp'),
  光矢: at('assets/cards/guangshi.webp'),
  炫目闪光: at('assets/cards/xuanmu-shanguang.webp'),
  幻光迷惑: at('assets/cards/huanguang-mihuo.webp'),
  折光投影: at('assets/cards/zheguang-touying.webp'),
  折射光束: at('assets/cards/zheshe-guangshu.webp'),
  移花接木: at('assets/cards/yihua-jiemu.webp'),
  散射光瀑: at('assets/cards/sanshe-guangpu.webp'),
  棱镜连射: at('assets/cards/lengjing-lianshe.webp'),
  折光棱镜阵: at('assets/cards/zheguang-lengjingzhen.webp'),
  瞬光引: at('assets/cards/shunguangyin.webp'),
  聚光射线: at('assets/cards/juguang-shexian.webp'),
  引力牵引: at('assets/cards/yinli-qianyin.webp'),
  重力压制: at('assets/cards/zhongli-yazhi.webp'),
  重力沉锚: at('assets/cards/zhongli-chenmao.webp'),
  厚重壁垒: at('assets/cards/houzhong-bilei.webp'),
  引力塌陷: at('assets/cards/yinli-taxian.webp'),
  引力拓页: at('assets/cards/yinli-tuoye.webp'),
  黑洞坠击: at('assets/cards/heidong-zhuiji.webp'),
  星辰碾压: at('assets/cards/xingchen-nianya.webp'),
  奇点引力阵: at('assets/cards/qidian-yinlizhen.webp'),
  熔岩陨星: at('assets/cards/rongyan-yunxing.webp'),
  压蚀坍塌: at('assets/cards/yashi-tanta.webp'),
  风刃: at('assets/cards/fengren.webp'),
  顺风步: at('assets/cards/shunfengbu.webp'),
  吹翻书页: at('assets/cards/chuifan-shuye.webp'),
  驱散狂风: at('assets/cards/qusan-kuangfeng.webp'),
  疾风骤雨: at('assets/cards/jifeng-zhouyu.webp'),
  龙卷风墙: at('assets/cards/longjuan-fengqiang.webp'),
  烈风连斩: at('assets/cards/liefeng-lianzhan.webp'),
  风神之怒: at('assets/cards/fengshen-zhinu.webp'),
  苍穹御风阵: at('assets/cards/cangqiong-yufengzhen.webp'),
  扩域环: at('assets/cards/kuoyuhuan.webp'),
  酸液滴: at('assets/cards/suanyedi.webp'),
  蚀甲箭: at('assets/cards/shijiajian.webp'),
  腐血凝壳: at('assets/cards/fuxue-ningke.webp'),
  吞噬废页: at('assets/cards/tunshi-feiye.webp'),
  溶甲喷雾: at('assets/cards/rongjia-penwu.webp'),
  蚀骨蔓延: at('assets/cards/shigu-manyan.webp'),
  瘟疫酸雾: at('assets/cards/wenyi-suanwu.webp'),
  剧蚀爆发: at('assets/cards/jushi-baofa.webp'),
  酸雨侵蚀阵: at('assets/cards/suanyu-qinshizhen.webp'),
  酸雾风暴: at('assets/cards/suanwu-fengbao.webp'),
  陨铁压石: at('assets/cards/yuntie-yashi.webp'),
  炽刃: at('assets/cards/chiren.webp'),
  电火花: at('assets/cards/dianhuohua.webp'),
  微风刃: at('assets/cards/weifengren.webp'),
  火域界页: at('assets/cards/jieye-huo.webp'),
  冰域界页: at('assets/cards/jieye-bing.webp'),
  电域界页: at('assets/cards/jieye-dian.webp'),
  魔域界页: at('assets/cards/jieye-mo.webp'),
  力域界页: at('assets/cards/jieye-li.webp'),
  光域界页: at('assets/cards/jieye-guang.webp'),
  重域界页: at('assets/cards/jieye-zhong.webp'),
  风域界页: at('assets/cards/jieye-feng.webp'),
  蚀域界页: at('assets/cards/jieye-shi.webp'),
}

/** 全部位图地址（预检与测试用） */
/** 魔力之地专属立绘（1280×720）：九域圣坛 + 教学暮光魔泉，按 SanctuaryView.key 取 */
export const BITMAP_SANCTUARIES: Record<Element | 'tutorial', string> = {
  tutorial: at('assets/sanctuary/tutorial.webp'),
  火: at('assets/sanctuary/huo.webp'),
  冰: at('assets/sanctuary/bing.webp'),
  电: at('assets/sanctuary/dian.webp'),
  重: at('assets/sanctuary/zhong.webp'),
  风: at('assets/sanctuary/feng.webp'),
  蚀: at('assets/sanctuary/shi.webp'),
  魔: at('assets/sanctuary/mo.webp'),
  力: at('assets/sanctuary/li.webp'),
  光: at('assets/sanctuary/guang.webp'),
}

export function allBitmapUrls(): string[] {
  return [
    BITMAP_TUTORIAL_BACKDROP.url,
    ...Object.values(BITMAP_SANCTUARIES),
    ...Object.values(BITMAP_BACKDROPS).map((b) => b!.url),
    ...Object.values(BITMAP_ACTORS).map((a) => a.url),
    ...Object.values(BITMAP_CARDS),
  ]
}

/** 位图加载失败记录（探针与截图脚本读取，回退不允许静默） */
export const bitmapFallbacks: string[] = []
;(globalThis as unknown as { __BITMAP_FALLBACKS__?: string[] }).__BITMAP_FALLBACKS__ = bitmapFallbacks

export function noteFallback(what: string, url: string) {
  bitmapFallbacks.push(what + ' ← ' + url)
  console.warn('位图加载失败，回退矢量：' + what + '（' + url + '）')
}

export const academyArt = {
  hall: at('assets/academy/hall.png'),
  mentor: at('assets/academy/mentor.png'),
  cast: at('assets/academy/cast.png'),
  desk: at('assets/academy/desk.png'),
  intro: at('assets/academy/intro.png')
}

// CSS custom properties can be consumed by an extracted stylesheet under assets/.
// Anchor their images at the document, as we do for ordinary <img> elements.
export function cssArt(path: string): string {
  return new URL(path, document.baseURI).href
}
