// 角色：法师背影、史莱姆、石像。原创墨线 + 3–5 块平涂明暗。

const INK = '#120e18';

/** 法师贴图左上角在世界坐标中的位置与缩放；STAFF_TIP = 杖尖晶体中心（svg 内 (402, 44)） */
export const MAGE_Y = 270;
export const MAGE_X = 40;
export const MAGE_S = 1;
export const STAFF_TIP = { x: MAGE_X + 402 * MAGE_S, y: MAGE_Y + 44 * MAGE_S };

export function mageBack(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="450" viewBox="0 0 440 450">
<defs>
  <radialGradient id="cry" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#e9ffff" stop-opacity="0.95"/>
    <stop offset="0.35" stop-color="#6ff2ff" stop-opacity="0.55"/>
    <stop offset="1" stop-color="#2bc4e6" stop-opacity="0"/>
  </radialGradient>
</defs>
<!-- 地面投影 -->
<ellipse cx="170" cy="436" rx="108" ry="14" fill="${INK}" opacity="0.4"/>
<!-- 法杖 -->
<g stroke-linecap="round">
  <line x1="296" y1="272" x2="401" y2="52" stroke="${INK}" stroke-width="15"/>
  <line x1="296" y1="272" x2="401" y2="52" stroke="#5a3a26" stroke-width="8"/>
  <line x1="299" y1="266" x2="398" y2="58" stroke="#8a5d3b" stroke-width="2.5"/>
</g>
<g stroke="${INK}" stroke-width="3" fill="#c9952f">
  <path d="M380 98 L396 106 L392 116 L376 108 Z"/>
  <path d="M338 190 L354 198 L350 208 L334 200 Z"/>
</g>
<circle cx="402" cy="44" r="38" fill="url(#cry)"/>
<g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round">
  <path d="M394 66 C 380 56, 380 38, 388 28 L 394 40 C 390 50, 394 58, 402 64 Z" fill="#7a5532"/>
  <path d="M410 66 C 424 56, 424 38, 416 26 L 410 40 C 414 50, 410 58, 402 64 Z" fill="#6a472a"/>
  <path d="M402 16 L 416 44 L 402 70 L 388 44 Z" fill="#43d9f0"/>
  <path d="M402 16 L 416 44 L 402 44 Z" fill="#b6fbff" stroke="none"/>
  <path d="M388 44 L 402 70 L 402 44 Z" fill="#1d9fc2" stroke="none"/>
  <path d="M402 16 L 416 44 L 402 70 L 388 44 Z" fill="none"/>
</g>
<!-- 腿与靴 -->
<g stroke="${INK}" stroke-width="5" stroke-linejoin="round">
  <path d="M124 396 L 164 396 L 162 414 L 122 414 Z" fill="#2a2438"/>
  <path d="M180 396 L 220 396 L 218 414 L 178 414 Z" fill="#231e30"/>
  <path d="M112 398 L 166 396 C 172 408, 172 424, 168 432 L 104 434 C 100 420, 104 406, 112 398 Z" fill="#4a352b"/>
  <path d="M176 396 L 228 398 C 238 408, 240 424, 236 432 L 174 434 C 170 424, 172 406, 176 396 Z" fill="#3a2a24"/>
</g>
<path d="M112 400 L 164 398 L 166 408 L 108 410 Z" fill="#6a4b3a"/>
<path d="M104 428 L 168 428 L 168 434 L 104 434 Z" fill="#241a18"/>
<path d="M174 428 L 238 428 L 236 434 L 174 434 Z" fill="#241a18"/>
<!-- 袍身 -->
<path d="M98 164 C 110 146, 140 140, 170 140 C 202 140, 230 146, 244 164 C 256 220, 270 320, 290 400 C 236 418, 104 418, 50 400 C 74 320, 86 214, 98 164 Z"
  fill="#2b3470" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M170 150 C 214 150, 238 158, 244 170 C 258 224, 270 322, 290 400 C 266 410, 234 414, 202 416 C 220 330, 210 224, 170 150 Z" fill="#1d2455"/>
<path d="M98 168 C 106 154, 124 148, 140 146 C 118 210, 104 320, 94 408 C 78 406, 62 404, 50 400 C 74 320, 86 214, 98 168 Z" fill="#3a4690"/>
<g stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round" opacity="0.8">
  <path d="M170 160 C 172 230, 168 320, 172 412"/>
  <path d="M130 256 C 124 310, 112 360, 102 410"/>
  <path d="M216 256 C 224 310, 238 360, 252 410"/>
</g>
<!-- 滚边下摆 -->
<path d="M52 390 C 104 408, 236 408, 288 390 L 294 408 C 236 426, 104 426, 46 408 Z" fill="#a8782a" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
<path d="M52 392 C 104 408, 236 408, 286 392 L 288 398 C 236 414, 104 414, 50 398 Z" fill="#e0b458"/>
<g fill="${INK}" opacity="0.7"><path d="M94 404 l6 10 l6 -10 Z"/><path d="M148 408 l6 10 l6 -10 Z"/><path d="M200 408 l6 10 l6 -10 Z"/><path d="M250 404 l6 10 l6 -10 Z"/></g>
<!-- 腰带与垂带 -->
<path d="M86 232 C 130 246, 212 246, 254 232 L 252 250 C 212 264, 130 264, 88 250 Z" fill="#7a5420" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
<path d="M88 234 C 130 246, 212 246, 252 234 L 252 240 C 212 252, 130 252, 88 240 Z" fill="#d6a846"/>
<g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
  <path d="M180 252 L 200 252 L 214 312 L 198 318 Z" fill="#a8782a"/>
  <path d="M156 252 L 176 254 L 168 322 L 150 316 Z" fill="#8a5f20"/>
  <circle cx="178" cy="252" r="9" fill="#e0b458"/>
</g>
<!-- 垂下左臂 -->
<g stroke="${INK}" stroke-width="5" stroke-linejoin="round">
  <path d="M92 176 C 70 196, 62 250, 66 300 L 108 304 C 114 262, 112 218, 114 184 Z" fill="#2e3878"/>
  <path d="M60 296 L 112 300 L 114 316 L 58 312 Z" fill="#d6a846"/>
  <path d="M70 314 C 68 330, 74 344, 84 346 C 98 346, 104 332, 106 318 Z" fill="#7a5640"/>
</g>
<path d="M66 190 C 62 230, 66 270, 70 298 L 82 298 C 80 260, 82 214, 92 184 Z" fill="#232b62"/>
<g stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.75"><path d="M96 214 C 92 240, 90 266, 92 296"/><path d="M76 262 C 84 266, 94 266, 104 262"/></g>
<path d="M110 190 C 112 228, 110 266, 106 300" stroke="#4a58a8" stroke-width="3" fill="none" opacity="0.8"/>
<!-- 披肩 -->
<path d="M82 172 C 100 148, 140 142, 170 142 C 204 142, 240 148, 258 172 C 262 192, 252 206, 240 212 C 208 224, 132 224, 100 212 C 88 206, 78 190, 82 172 Z" fill="#344088" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
<path d="M170 144 C 204 144, 240 150, 256 172 C 260 190, 252 204, 240 210 C 222 216, 196 220, 170 220 C 206 196, 210 160, 170 144 Z" fill="#232b62"/>
<path d="M86 170 C 102 152, 130 146, 150 146 C 124 160, 108 190, 106 214 C 92 206, 80 190, 86 170 Z" fill="#4a58a8"/>
<path d="M92 204 C 120 224, 220 224, 248 204" stroke="#d6a846" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M90 212 C 120 232, 222 232, 250 212" stroke="${INK}" stroke-width="2.5" fill="none" opacity="0.7"/>
<!-- 兜帽 -->
<path d="M114 158 C 100 130, 102 84, 130 62 C 134 50, 128 40, 114 34 C 136 30, 156 38, 166 48 C 192 52, 214 72, 222 104 C 228 128, 226 146, 220 158 C 190 170, 144 170, 114 158 Z"
  fill="#2f3a7c" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
<path d="M118 158 C 104 128, 106 88, 130 66 C 126 100, 136 136, 150 166 C 138 166, 126 162, 118 158 Z" fill="#1d2455"/>
<path d="M170 164 C 176 130, 190 96, 168 52 C 200 58, 220 84, 224 118 C 226 138, 224 150, 220 158 C 204 164, 186 166, 170 164 Z" fill="#242d66"/>
<path d="M132 62 C 148 46, 172 48, 190 60 C 206 72, 214 88, 218 100" stroke="#8a9cf0" stroke-width="3.5" fill="none" stroke-linecap="round" opacity="0.85"/>
<g stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.75">
  <path d="M166 50 C 156 90, 154 130, 158 164"/>
  <path d="M138 80 C 140 110, 146 140, 150 162"/>
</g>
<path d="M112 158 C 144 172, 194 172, 224 158 L 226 168 C 194 184, 142 184, 110 168 Z" fill="#a8782a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
<path d="M114 160 C 144 172, 194 172, 222 160 L 222 164 C 194 177, 144 177, 112 164 Z" fill="#e0b458"/>
<!-- 举杖的右臂 -->
<g stroke="${INK}" stroke-width="5" stroke-linejoin="round">
  <path d="M232 162 C 262 150, 296 140, 330 136 L 342 178 C 310 186, 278 198, 246 214 Z" fill="#2e3878"/>
  <path d="M328 132 L 350 130 L 360 180 L 340 184 Z" fill="#d6a846"/>
</g>
<path d="M238 164 C 268 154, 298 146, 326 142 L 330 154 C 300 160, 272 170, 244 184 Z" fill="#4a58a8"/>
<path d="M246 210 C 276 194, 308 184, 340 178 L 342 184 C 310 190, 278 202, 248 216 Z" fill="#1d2455"/>
<path d="M348 128 C 366 126, 376 138, 372 154 C 368 168, 354 172, 346 164 Z" fill="#a8765a" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
<path d="M350 134 C 362 132, 368 140, 366 150" stroke="#d6a98a" stroke-width="2.5" fill="none"/>
<path d="M352 146 L 370 144 M352 154 L 368 154" stroke="${INK}" stroke-width="2.5"/>
</svg>`;
}

export function slime(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="160" viewBox="0 0 180 160">
<defs>
  <radialGradient id="sc" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#eaffff"/>
    <stop offset="0.3" stop-color="#7ff4ff" stop-opacity="0.85"/>
    <stop offset="1" stop-color="#2aa8e8" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#b9ec6a" stop-opacity="0.82"/>
    <stop offset="1" stop-color="#4f9a2a" stop-opacity="0.9"/>
  </linearGradient>
</defs>
<!-- 外层半透明胶体：不规则圆锥 -->
<path d="M8 150 C 2 144, 4 132, 14 124 C 18 114, 28 106, 30 96 C 32 84, 44 78, 50 66 C 56 52, 66 44, 74 32 C 80 20, 92 10, 102 12 C 112 14, 118 26, 126 36 C 132 46, 140 52, 144 64 C 148 76, 158 84, 162 96 C 166 108, 174 118, 176 132 C 178 144, 172 152, 164 154 C 120 158, 60 158, 20 156 C 14 156, 10 154, 8 150 Z"
  fill="url(#sg)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<!-- 内部更深的胶体层 -->
<path d="M26 146 C 20 134, 32 120, 40 108 C 46 92, 60 84, 66 68 C 72 52, 86 36, 100 30 C 110 40, 122 56, 130 70 C 138 84, 150 96, 154 112 C 158 128, 156 142, 150 148 C 110 152, 64 152, 26 146 Z"
  fill="#3f8a2e" opacity="0.7"/>
<path d="M44 148 C 40 128, 56 110, 70 96 C 84 82, 104 82, 118 96 C 134 110, 142 130, 140 148 Z" fill="#2c6a28" opacity="0.65"/>
<!-- 背光 -->
<path d="M126 36 C 132 46, 140 52, 144 64 C 148 76, 158 84, 162 96 C 166 108, 174 118, 176 132 C 178 144, 172 152, 164 154 C 150 155, 140 156, 130 156 C 152 140, 156 104, 140 74 C 136 62, 130 48, 126 36 Z" fill="#2f6e2a" opacity="0.75"/>
<!-- 暗红斑点 -->
<g fill="#7a2a3a" opacity="0.8">
  <circle cx="62" cy="118" r="4"/><circle cx="76" cy="130" r="3"/><circle cx="130" cy="122" r="3.5"/><circle cx="116" cy="136" r="2.5"/><circle cx="52" cy="96" r="2.5"/>
</g>
<!-- 内部悬浮气泡 -->
<g fill="#d8f8a0" fill-opacity="0.35" stroke="#e8ffc0" stroke-width="1.5">
  <circle cx="56" cy="136" r="5"/><circle cx="122" cy="108" r="4"/><circle cx="140" cy="132" r="6"/><circle cx="82" cy="60" r="3"/><circle cx="104" cy="52" r="2.5"/>
</g>
<!-- 核心 -->
<circle cx="92" cy="98" r="46" fill="url(#sc)"/>
<path d="M92 80 L 106 94 L 100 116 L 84 116 L 78 94 Z" fill="#3ccbf2" stroke="#0e3a5a" stroke-width="3" stroke-linejoin="round"/>
<path d="M92 80 L 106 94 L 92 98 Z" fill="#c8ffff"/>
<path d="M78 94 L 92 98 L 84 116 Z" fill="#1c8ec8"/>
<!-- 边缘高光 -->
<path d="M18 124 C 24 112, 34 104, 36 94" stroke="#e9ffb8" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>
<path d="M56 62 C 62 50, 72 42, 80 30" stroke="#f4ffd0" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<path d="M90 16 C 98 14, 106 18, 110 24" stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.9"/>
<ellipse cx="68" cy="52" rx="4" ry="7" fill="#fff" opacity="0.7" transform="rotate(30 68 52)"/>
<!-- 底部水渍 -->
<path d="M14 154 C 60 150, 124 150, 168 152" stroke="#9ad04c" stroke-width="2" fill="none" opacity="0.5"/>
</svg>`;
}

export function golem(): string {
  const S = { light: '#b5aea3', mid: '#8b857d', shade: '#5d5862', dark: '#3c3842' };
  const glow = '#ffae45';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="330" height="340" viewBox="0 0 330 340">
<defs>
  <radialGradient id="core" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#fff0b8"/>
    <stop offset="0.4" stop-color="${glow}"/>
    <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
  </radialGradient>
</defs>
<g stroke="${INK}" stroke-width="5" stroke-linejoin="round">
  <!-- 后臂 -->
  <path d="M232 84 L 290 92 L 306 150 L 280 170 L 238 150 Z" fill="${S.shade}"/>
  <path d="M262 160 L 300 156 L 314 250 L 270 258 Z" fill="${S.dark}"/>
  <path d="M258 248 L 318 240 L 326 296 L 300 310 L 262 300 Z" fill="${S.shade}"/>
  <!-- 腿 -->
  <path d="M104 236 L 158 236 L 160 318 L 98 322 Z" fill="${S.shade}"/>
  <path d="M176 236 L 228 232 L 236 316 L 180 320 Z" fill="${S.dark}"/>
  <path d="M90 314 L 166 310 L 170 332 L 84 334 Z" fill="${S.mid}"/>
  <path d="M174 312 L 242 308 L 246 330 L 172 332 Z" fill="${S.shade}"/>
  <!-- 躯干 -->
  <path d="M86 78 L 246 66 L 236 228 L 98 240 Z" fill="${S.mid}"/>
</g>
<path d="M86 78 L 246 66 L 242 104 L 92 118 Z" fill="${S.light}"/>
<path d="M200 100 L 242 104 L 236 228 L 190 232 Z" fill="${S.shade}"/>
<path d="M98 150 L 120 148 L 116 238 L 98 240 Z" fill="${S.light}" opacity="0.5"/>
<!-- 石块接缝 -->
<g stroke="${INK}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.75">
  <path d="M92 118 L 150 112 L 242 104"/>
  <path d="M120 112 L 118 146"/><path d="M196 106 L 200 150"/>
  <path d="M96 198 L 170 192 L 238 190"/><path d="M160 192 L 156 236"/>
  <path d="M32 110 L 108 98"/><path d="M40 200 L 104 196"/>
  <path d="M240 130 L 296 126"/><path d="M104 280 L 164 276"/><path d="M180 270 L 232 266"/>
</g>
<!-- 凿痕 -->
<g stroke="${INK}" stroke-width="2" fill="none" opacity="0.55" stroke-linecap="round">
  <path d="M104 90 l10 -2 M108 96 l14 -2 M214 82 l12 -1 M220 90 l10 0 M54 86 l12 -2 M60 94 l10 -1"/>
  <path d="M60 280 l10 4 M68 290 l12 3 M200 288 l8 3 M120 160 l8 -1"/>
</g>
<!-- 石缝发光 -->
<g stroke="${glow}" stroke-width="3.5" fill="none" stroke-linecap="round">
  <path d="M92 168 L 124 164 L 134 178"/>
  <path d="M206 160 L 232 166 L 238 154"/>
  <path d="M148 204 L 152 236"/>
</g>
<!-- 胸口核心 -->
<circle cx="164" cy="142" r="46" fill="url(#core)"/>
<g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
  <path d="M164 112 L 192 142 L 164 172 L 136 142 Z" fill="#5d5862"/>
</g>
<path d="M164 120 L 184 142 L 164 164 L 144 142 Z" fill="#ffd27a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M164 120 L 184 142 L 164 142 Z" fill="#fff6d0"/>
<path d="M144 142 L 164 164 L 164 142 Z" fill="${glow}"/>
<g stroke="${INK}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.7">
  <path d="M164 116 L 164 112 M192 142 L 196 142 M136 142 L 132 142"/>
  <path d="M170 172 L 176 192 L 168 206"/>
</g>
<!-- 头：缩小，埋进肩间 -->
<g stroke="${INK}" stroke-width="5" stroke-linejoin="round">
  <path d="M138 38 L 186 34 L 190 76 L 142 82 Z" fill="${S.mid}"/>
</g>
<path d="M138 38 L 186 34 L 187 48 L 139 52 Z" fill="${S.light}"/>
<path d="M170 46 L 188 44 L 190 76 L 168 80 Z" fill="${S.shade}"/>
<path d="M142 56 L 184 52 L 184 66 L 143 70 Z" fill="${S.dark}"/>
<g fill="#ffd27a" stroke="${INK}" stroke-width="2">
  <path d="M148 59 L 160 58 L 160 63 L 149 64 Z"/>
  <path d="M168 56 L 180 55 L 180 60 L 168 61 Z"/>
</g>
<path d="M146 30 L 160 28 L 162 34 L 148 36 Z" fill="${S.shade}" stroke="${INK}" stroke-width="2.5"/>
<!-- 前臂（近侧，更大） -->
<g stroke="${INK}" stroke-width="5" stroke-linejoin="round">
  <path d="M30 74 L 110 62 L 126 124 L 86 150 L 36 136 Z" fill="${S.mid}"/>
  <path d="M40 140 L 98 140 L 104 236 L 36 240 Z" fill="${S.shade}"/>
  <path d="M14 230 L 112 224 L 120 300 L 82 318 L 22 306 Z" fill="${S.mid}"/>
</g>
<path d="M30 74 L 110 62 L 116 86 L 34 100 Z" fill="${S.light}"/>
<path d="M14 230 L 112 224 L 114 246 L 16 252 Z" fill="${S.light}"/>
<path d="M86 230 L 112 226 L 120 300 L 82 318 Z" fill="${S.shade}"/>
<g stroke="${INK}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.7">
  <path d="M30 140 L 98 140"/><path d="M18 252 L 114 246"/><path d="M60 252 L 62 304"/><path d="M70 74 L 76 100"/>
</g>
<!-- 臂上符文 -->
<g stroke="${glow}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="M52 170 L 66 178 L 52 190 L 68 198"/>
  <path d="M82 168 L 82 200 M76 184 L 90 184"/>
  <path d="M50 266 L 72 262 L 74 300"/>
  <path d="M276 200 L 300 196 M288 188 L 288 214"/>
</g>
<!-- 苔 -->
<g fill="#6f8a4a" stroke="${INK}" stroke-width="2.5">
  <path d="M44 70 C 56 60, 76 62, 88 66 C 86 80, 80 86, 76 78 C 66 80, 54 78, 44 70 Z"/>
  <path d="M200 66 C 214 58, 232 60, 242 66 C 238 78, 230 82, 226 74 C 218 74, 208 72, 200 66 Z"/>
  <path d="M18 296 C 30 290, 44 292, 52 300 C 42 306, 28 308, 18 296 Z"/>
  <path d="M96 232 C 108 226, 124 228, 132 234 C 122 242, 106 242, 96 232 Z"/>
</g>
<g fill="#9cb86a"><circle cx="64" cy="66" r="2.5"/><circle cx="218" cy="62" r="2.5"/><circle cx="110" cy="232" r="2"/></g>
<!-- 裂纹 -->
<g stroke="${INK}" stroke-width="2.5" fill="none" opacity="0.7" stroke-linecap="round">
  <path d="M206 184 L 220 200 L 214 214 L 224 226"/><path d="M60 110 L 74 118 L 70 130"/><path d="M134 280 L 140 300 L 132 312"/>
  <path d="M262 104 L 270 120 L 262 132"/>
</g>
</svg>`;
}
