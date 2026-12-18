// 战斗实体立绘：过肩法师、凶相史莱姆、火焰小鬼，以及按元素着色的其他敌人。
// 墨线外轮廓 + 3–5 块明暗平涂。背景透明，不含落地阴影（舞台另画）。
import { golem } from './characters'
import { creaturePortrait } from './creaturePortrait'

const INK = '#120e18'

/** 过肩法师：左下角对齐屏幕左下角 1:1 绘制。staffTip 为杖晶中心。 */
export const MAGE_SHOULDER = { w: 760, h: 720, staffTip: { x: 700, y: 112 } }

export function mageShoulder(): string {
  const cl = { hi: '#4b5bb0', mid: '#2f3a80', sh: '#1f275c', dk: '#141a40' }
  const gd = { hi: '#f4cf72', mid: '#c9952f', sh: '#8a5a1a' }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="720" viewBox="0 0 760 720">
<defs>
  <radialGradient id="cg" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#e8ffff"/><stop offset="0.3" stop-color="#7ff6ff" stop-opacity="0.7"/><stop offset="1" stop-color="#2ad0ff" stop-opacity="0"/></radialGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe8ff" stop-opacity="0.55"/><stop offset="1" stop-color="#7fe8ff" stop-opacity="0"/></linearGradient>
</defs>
<!-- 法杖（在手臂之后的下半段） -->
<g stroke="${INK}" stroke-linejoin="round" stroke-linecap="round">
  <path d="M520 720 L 616 372" stroke-width="22"/>
  <path d="M520 720 L 616 372" stroke="#6a4226" stroke-width="13"/>
  <path d="M524 712 L 614 384" stroke="#9a6a3e" stroke-width="4"/>
</g>
<!-- 斗篷主体：肩背，外缘止于 x≈540 -->
<path d="M0 520 C 90 486, 210 468, 330 474 C 400 478, 450 492, 492 530 C 520 560, 532 620, 540 720 L 0 720 Z" fill="${cl.mid}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
<path d="M300 480 C 380 482, 440 500, 482 540 C 508 572, 520 630, 528 720 L 400 720 C 396 640, 380 570, 300 520 Z" fill="${cl.sh}"/>
<path d="M0 560 C 80 530, 170 516, 250 516 C 200 540, 120 570, 0 610 Z" fill="${cl.hi}" opacity="0.85"/>
<path d="M0 640 C 120 600, 230 590, 330 610 C 230 630, 120 660, 0 700 Z" fill="${cl.sh}" opacity="0.8"/>
<g stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round" opacity="0.75">
  <path d="M180 560 C 200 610, 210 660, 206 720"/><path d="M330 540 C 350 600, 360 660, 360 720"/><path d="M90 600 C 96 640, 96 680, 90 720"/>
</g>
<!-- 兜帽（只露右缘，被画框左缘裁切） -->
<path d="M0 262 C 46 236, 120 240, 166 286 C 204 324, 222 384, 224 440 C 160 452, 80 470, 0 496 Z" fill="${cl.sh}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
<path d="M0 290 C 50 268, 112 274, 148 310 C 176 340, 190 390, 192 436 C 130 448, 60 466, 0 486 Z" fill="${cl.dk}"/>
<path d="M60 248 C 110 246, 150 268, 172 300 C 190 330, 204 372, 210 420" fill="none" stroke="${cl.hi}" stroke-width="7" stroke-linecap="round"/>
<path d="M70 246 C 116 246, 152 268, 172 298" fill="none" stroke="url(#rim)" stroke-width="5" stroke-linecap="round"/>
<path d="M28 300 C 60 290, 96 296, 120 314" fill="none" stroke="${INK}" stroke-width="3" opacity="0.6"/>
<!-- 暗金衣领：压住肩背 -->
<path d="M0 478 C 80 448, 170 424, 236 424 C 292 424, 334 444, 362 474 L 344 506 C 300 484, 246 476, 180 482 C 110 490, 50 508, 0 526 Z" fill="${gd.mid}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M0 478 C 80 448, 170 424, 236 424 C 292 424, 334 444, 362 474 L 352 488 C 320 458, 280 442, 232 442 C 168 444, 86 466, 0 496 Z" fill="${gd.hi}"/>
<path d="M180 482 C 246 476, 300 484, 344 506 L 352 492 C 316 472, 260 462, 196 468 Z" fill="${gd.sh}"/>
<g fill="${gd.sh}" stroke="${INK}" stroke-width="2"><circle cx="120" cy="472" r="5"/><circle cx="220" cy="448" r="5"/><circle cx="300" cy="458" r="5"/></g>
<!-- 举杖的右臂：肩线朝右上 -->
<path d="M296 452 C 360 420, 430 404, 490 384 C 530 370, 570 352, 604 344 L 652 404 C 616 418, 584 438, 556 466 C 528 496, 516 530, 512 572 C 470 584, 420 570, 380 540 C 340 510, 312 482, 296 452 Z" fill="${cl.mid}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
<path d="M392 534 C 440 500, 500 456, 560 420 C 586 404, 612 396, 636 392 L 652 404 C 616 418, 584 438, 556 466 C 528 496, 516 530, 512 572 C 470 584, 424 566, 392 534 Z" fill="${cl.sh}"/>
<path d="M330 448 C 400 422, 470 402, 540 376 C 562 368, 584 358, 600 352" fill="none" stroke="${cl.hi}" stroke-width="9" stroke-linecap="round"/>
<path d="M340 444 C 410 418, 480 398, 546 372" fill="none" stroke="url(#rim)" stroke-width="5" stroke-linecap="round"/>
<g stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round" opacity="0.7"><path d="M470 430 C 486 456, 500 480, 504 512"/><path d="M548 400 C 556 420, 560 440, 556 462"/></g>
<!-- 袖口金边 -->
<path d="M592 346 L 612 340 L 656 404 L 636 414 Z" fill="${gd.mid}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M600 346 L 610 343 L 648 400 L 640 404 Z" fill="${gd.hi}"/>
<!-- 握杖的手套 -->
<path d="M612 352 C 630 330, 656 330, 664 350 C 670 368, 664 392, 646 402 C 630 408, 614 396, 610 380 Z" fill="#3a2a2a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M626 346 C 640 338, 654 342, 658 354" fill="none" stroke="#6a5048" stroke-width="3"/>
<!-- 法杖上半段 -->
<g stroke-linejoin="round" stroke-linecap="round">
  <path d="M626 334 L 692 150" stroke="${INK}" stroke-width="20"/>
  <path d="M626 334 L 692 150" stroke="#6a4226" stroke-width="11"/>
  <path d="M630 320 L 690 158" stroke="#a8784a" stroke-width="3.5"/>
</g>
<!-- 杖首金爪 -->
<g stroke="${INK}" stroke-width="4.5" stroke-linejoin="round" fill="${gd.mid}">
  <path d="M680 168 C 660 150, 662 118, 676 96 L 686 102 C 678 122, 680 146, 694 160 Z"/>
  <path d="M704 166 C 726 154, 734 122, 724 98 L 714 102 C 720 124, 712 146, 698 158 Z"/>
  <path d="M684 172 L 706 172 L 702 186 L 688 186 Z"/>
</g>
<path d="M682 166 C 668 150, 668 124, 678 104" fill="none" stroke="${gd.hi}" stroke-width="2.5"/>
<!-- 青色杖晶 -->
<circle cx="700" cy="112" r="56" fill="url(#cg)"/>
<path d="M700 62 L 722 110 L 700 160 L 678 110 Z" fill="#2ab8e0" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M700 62 L 722 110 L 700 118 Z" fill="#9af4ff"/>
<path d="M700 62 L 678 110 L 700 118 Z" fill="#5ad8f4"/>
<path d="M678 110 L 700 160 L 700 118 Z" fill="#1a7aa8"/>
<path d="M694 78 L 700 70 L 704 84" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
</svg>`
}

/** 凝胶史莱姆：低伏蓄力，前重后轻，面朝左下 */
export const SLIME_FIERCE = { w: 360, h: 260, footY: 250 }

export function slimeFierce(): string {
  const g = { dk: '#2c6a18', mid: '#5cb82e', hi: '#a6e64a', rim: '#e4ffa0' }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="260" viewBox="0 0 360 260">
<!-- 主体 -->
<path d="M18 250 C 6 226, 14 192, 40 164 C 70 130, 110 96, 160 80 C 206 66, 246 74, 276 104 C 306 134, 330 178, 344 214 C 352 234, 348 246, 336 250 C 320 254, 306 246, 296 250 C 270 256, 240 250, 214 252 C 170 256, 120 250, 80 254 C 54 256, 30 256, 18 250 Z" fill="${g.mid}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
<!-- 背光暗面（右后方） -->
<path d="M230 84 C 262 92, 290 124, 312 160 C 330 190, 344 222, 340 244 C 320 250, 300 244, 286 248 C 286 200, 270 146, 230 84 Z" fill="${g.dk}"/>
<!-- 底部压扁的暗带 -->
<path d="M24 238 C 90 226, 200 224, 330 236 C 340 244, 330 252, 300 250 C 240 254, 120 252, 30 254 Z" fill="${g.dk}" opacity="0.8"/>
<!-- 顶部高光块 -->
<path d="M70 150 C 100 116, 140 94, 180 88 C 150 104, 118 130, 96 162 Z" fill="${g.hi}"/>
<path d="M120 100 C 140 90, 170 84, 196 86" fill="none" stroke="${g.rim}" stroke-width="5" stroke-linecap="round"/>
<!-- 气泡与内核碎晶 -->
<g fill="${g.hi}" stroke="${INK}" stroke-width="2"><circle cx="246" cy="150" r="7"/><circle cx="270" cy="190" r="4.5"/><circle cx="220" cy="206" r="5"/></g>
<path d="M226 120 L 244 112 L 252 132 L 236 140 Z" fill="#1d4a10" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" opacity="0.8"/>
<!-- 凶眼：窄、向内下斜 -->
<path d="M70 150 L 128 162 L 120 176 C 100 176, 80 168, 70 150 Z" fill="#fff36a" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
<path d="M200 140 L 146 162 L 154 176 C 176 174, 194 162, 200 140 Z" fill="#fff36a" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
<path d="M104 162 L 116 166 L 112 174 Z" fill="${INK}"/><path d="M164 164 L 152 167 L 156 174 Z" fill="${INK}"/>
<path d="M60 138 L 132 152" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
<path d="M212 126 L 144 152" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
<!-- 裂口与尖牙 -->
<path d="M50 196 C 80 214, 140 220, 196 204 C 186 222, 150 236, 110 234 C 80 232, 60 218, 50 196 Z" fill="#2a0a12" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<g fill="#fffbe8" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round">
  <path d="M64 204 L 74 224 L 82 208 Z"/><path d="M96 212 L 104 232 L 114 214 Z"/><path d="M132 214 L 140 232 L 150 212 Z"/><path d="M168 208 L 174 224 L 184 206 Z"/>
  <path d="M86 228 L 94 214 L 102 230 Z"/><path d="M122 232 L 130 218 L 138 232 Z"/>
</g>
<!-- 下垂胶滴 -->
<g fill="${g.mid}" stroke="${INK}" stroke-width="4" stroke-linejoin="round">
  <path d="M40 176 C 36 192, 34 206, 40 214 C 48 220, 54 210, 50 196 C 48 188, 46 182, 40 176 Z"/>
  <path d="M120 236 C 118 246, 118 254, 124 258 C 130 260, 134 252, 130 242 Z"/>
</g>
<path d="M42 186 C 40 196, 40 204, 44 208" stroke="${g.rim}" stroke-width="2.5" fill="none"/>
<!-- 轮廓边光 -->
<path d="M36 200 C 40 176, 60 150, 90 124" fill="none" stroke="${g.rim}" stroke-width="3.5" stroke-linecap="round" opacity="0.8"/>
</svg>`
}

/** 火焰小鬼：角、焰发、蝠翼、利爪，面朝左下 */
export const IMP_FIRE = { w: 300, h: 320, footY: 308 }

export function fireImp(): string {
  const c = { dk: '#6a1a10', mid: '#c8402a', hi: '#ff7a3a', fl: '#ffb347', fl2: '#ffe27a' }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="320" viewBox="0 0 300 320">
<!-- 后翼 -->
<path d="M170 120 C 210 70, 260 50, 292 60 C 270 76, 268 92, 284 104 C 260 104, 252 116, 262 134 C 240 128, 226 138, 230 156 C 210 146, 190 146, 176 156 Z" fill="${c.dk}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M80 128 C 50 84, 14 72, 2 84 C 22 92, 24 106, 12 118 C 32 116, 40 128, 32 144 C 52 138, 64 146, 62 162 C 76 152, 90 150, 100 156 Z" fill="${c.dk}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<!-- 尾巴与尾焰 -->
<path d="M190 250 C 230 260, 260 240, 264 210 C 268 190, 260 176, 250 172" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
<path d="M190 250 C 230 260, 260 240, 264 210 C 268 190, 260 176, 250 172" fill="none" stroke="${c.mid}" stroke-width="6" stroke-linecap="round"/>
<path d="M250 172 C 236 160, 240 140, 254 128 C 254 144, 266 148, 270 160 C 272 172, 262 180, 250 172 Z" fill="${c.fl}" stroke="${INK}" stroke-width="3.5"/>
<!-- 腿 -->
<g stroke="${INK}" stroke-width="5" stroke-linejoin="round">
  <path d="M110 230 L 96 278 L 80 306 L 112 308 L 116 284 L 132 240 Z" fill="${c.mid}"/>
  <path d="M168 232 L 178 276 L 196 304 L 166 308 L 158 282 L 148 240 Z" fill="${c.dk}"/>
</g>
<g fill="#2a0a0a" stroke="${INK}" stroke-width="2"><path d="M80 306 L 72 312 L 86 312 Z"/><path d="M96 308 L 92 314 L 104 314 Z"/><path d="M196 304 L 204 312 L 190 312 Z"/></g>
<!-- 躯干：前倾 -->
<path d="M96 150 C 100 124, 130 110, 160 114 C 192 120, 204 150, 196 190 C 190 222, 170 244, 140 246 C 110 248, 92 226, 92 196 C 92 180, 94 164, 96 150 Z" fill="${c.mid}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M160 118 C 190 126, 202 154, 194 192 C 188 220, 170 240, 146 244 C 170 214, 178 170, 160 118 Z" fill="${c.dk}"/>
<path d="M108 150 C 112 134, 126 124, 142 120 C 128 132, 120 146, 118 164 Z" fill="${c.hi}"/>
<path d="M118 190 C 130 196, 150 196, 164 188 M122 210 C 134 214, 150 214, 160 208" stroke="${INK}" stroke-width="3" fill="none" opacity="0.6"/>
<!-- 手臂与利爪（左臂前伸） -->
<path d="M104 160 C 80 170, 60 190, 46 214 L 60 224 C 74 204, 92 190, 112 182 Z" fill="${c.mid}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<g fill="#fff2d0" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M46 214 L 30 222 L 48 224 Z"/><path d="M50 220 L 36 236 L 54 228 Z"/><path d="M58 224 L 52 242 L 64 228 Z"/></g>
<path d="M188 164 C 208 176, 218 196, 220 216 L 206 220 C 202 202, 194 190, 182 184 Z" fill="${c.dk}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<!-- 头 -->
<path d="M96 96 C 96 66, 120 46, 148 46 C 178 46, 196 68, 194 96 C 192 122, 170 136, 144 136 C 116 136, 96 120, 96 96 Z" fill="${c.mid}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M150 48 C 178 50, 196 70, 192 100 C 188 122, 170 134, 150 134 C 170 112, 172 80, 150 48 Z" fill="${c.dk}"/>
<!-- 焰发 -->
<path d="M104 64 C 96 40, 110 20, 128 10 C 124 26, 134 30, 142 22 C 142 8, 156 0, 170 4 C 162 16, 170 26, 182 22 C 196 20, 200 36, 192 52 C 180 44, 160 44, 150 46 C 130 46, 114 52, 104 64 Z" fill="${c.fl}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
<path d="M124 40 C 126 30, 134 26, 140 30 C 138 36, 146 40, 152 34 C 158 40, 156 46, 150 46 C 138 44, 128 44, 124 40 Z" fill="${c.fl2}"/>
<!-- 角 -->
<g fill="#2a1414" stroke="${INK}" stroke-width="4" stroke-linejoin="round">
  <path d="M104 72 C 84 62, 74 42, 78 22 C 88 38, 100 50, 116 58 Z"/>
  <path d="M184 66 C 204 56, 214 38, 212 18 C 200 34, 188 44, 174 52 Z"/>
</g>
<!-- 凶眼与獠牙 -->
<path d="M108 88 L 140 100 L 134 110 C 120 110, 110 100, 108 88 Z" fill="#fff36a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M178 82 L 150 100 L 156 110 C 170 108, 178 96, 178 82 Z" fill="#fff36a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M126 100 L 132 103 L 130 108 Z M160 102 L 154 104 L 157 108 Z" fill="${INK}"/>
<path d="M114 118 C 130 128, 156 128, 172 116 C 166 130, 150 134, 140 134 C 128 134, 118 128, 114 118 Z" fill="#2a0a0a" stroke="${INK}" stroke-width="3"/>
<g fill="#fffbe8" stroke="${INK}" stroke-width="1.8"><path d="M124 120 L 128 130 L 132 122 Z"/><path d="M152 122 L 156 130 L 160 120 Z"/></g>
</svg>`
}

const actorCache = new Map<string, { svg: string; w: number; h: number; footY: number }>()

/** 按角色与元素取立绘。slime → 史莱姆；火+wisp → 火焰小鬼；力+golem → 原版石像；其余为元素着色的放大肖像 */
export function creatureActor(element: string, role: string): { svg: string; w: number; h: number; footY: number } {
  const key = element + ':' + role
  const hit = actorCache.get(key)
  if (hit) return hit
  let out: { svg: string; w: number; h: number; footY: number }
  if (role === 'slime') out = { svg: slimeFierce(), ...SLIME_FIERCE }
  else if (role === 'wisp' && element === '火') out = { svg: fireImp(), ...IMP_FIRE }
  else if (role === 'golem' && element === '力') out = { svg: golem(), w: 330, h: 340, footY: 334 }
  else {
    // 原肖像为 220×220、地面 y≈204；去掉自带阴影与背光圈后放大。
    const scale = role === 'boss' ? 2 : role === 'beast' ? 1.6 : 1.5
    const raw = creaturePortrait(element, role)
      .replace(/<ellipse cx="110" cy="204"[^>]*\/>/, '')
      .replace(/<ellipse cx="110" cy="112"[^>]*\/>/, '')
    const w = Math.round(220 * scale)
    const svg = raw.replace(/width="220" height="220"/, `width="${w}" height="${w}"`)
    out = { svg, w, h: w, footY: Math.round(206 * scale) }
  }
  actorCache.set(key, out)
  return out
}
