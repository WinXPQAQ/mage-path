// 战场与书房背景。远景压低反差，亮部留给角色、杖尖和目标。

const INK = '#120e18';

type Rnd = () => number;

/** 不规则圆润团块路径 */
export function blobPath(rnd: Rnd, cx: number, cy: number, rx: number, ry: number, n = 9): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.8 + rnd() * 0.36;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  const m = (p: [number, number], q: [number, number]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const s0 = m(pts[n - 1], pts[0]);
  let d = `M${s0[0].toFixed(1)} ${s0[1].toFixed(1)}`;
  for (let i = 0; i < n; i += 1) {
    const e = m(pts[i], pts[(i + 1) % n]);
    d += ` Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
  }
  return d + ' Z';
}

/** 一簇树叶：暗底 + 中间色 + 亮部，三块平涂 */
export function foliage(rnd: Rnd, x: number, y: number, w: number, h: number, count: number, c: [string, string, string], ink = 0, light = true): string {
  let o = '';
  const items: [number, number, number, number][] = [];
  for (let i = 0; i < count; i += 1) {
    items.push([x + (rnd() - 0.5) * w, y + (rnd() - 0.5) * h, (0.18 + rnd() * 0.16) * w * 0.6 + 14, (0.2 + rnd() * 0.16) * h * 0.8 + 12]);
  }
  const st = ink ? ` stroke="${INK}" stroke-width="${ink}" stroke-linejoin="round"` : '';
  for (const [cx, cy, rx, ry] of items) o += `<path d="${blobPath(rnd, cx, cy, rx, ry)}" fill="${c[0]}"${st}/>`;
  for (const [cx, cy, rx, ry] of items) o += `<path d="${blobPath(rnd, cx - rx * 0.1, cy - ry * 0.18, rx * 0.8, ry * 0.7)}" fill="${c[1]}"/>`;
  if (light) for (const [cx, cy, rx, ry] of items) o += `<path d="${blobPath(rnd, cx - rx * 0.22, cy - ry * 0.38, rx * 0.44, ry * 0.32, 7)}" fill="${c[2]}"/>`;
  return o;
}

/** 树干：上窄下宽，左暗右亮 */
export function trunk(x: number, top: number, bot: number, wt: number, wb: number, c: [string, string, string], ink: number, lean = 0): string {
  const l0 = x - wt / 2 + lean, r0 = x + wt / 2 + lean, l1 = x - wb / 2, r1 = x + wb / 2;
  const my = top + (bot - top) * 0.7;
  const mw = (a: number, b: number) => (a + b) / 2;
  const body = `M${l0} ${top} C ${mw(l0, l1) - 4} ${top + (bot - top) * 0.35}, ${mw(l0, l1) + 3} ${my}, ${l1 - wb * 0.18} ${bot} L ${r1 + wb * 0.18} ${bot} C ${mw(r0, r1) + 4} ${my}, ${mw(r0, r1) - 3} ${top + (bot - top) * 0.35}, ${r0} ${top} Z`;
  const st = ink ? ` stroke="${INK}" stroke-width="${ink}" stroke-linejoin="round"` : '';
  let o = `<path d="${body}" fill="${c[0]}"${st}/>`;
  o += `<path d="M${x + lean * 0.5 + wt * 0.05} ${top} C ${x + wt * 0.1} ${top + (bot - top) * 0.4}, ${x + wb * 0.1} ${my}, ${x + wb * 0.05} ${bot} L ${r1 + wb * 0.15} ${bot} C ${mw(r0, r1) + 4} ${my}, ${mw(r0, r1) - 3} ${top + (bot - top) * 0.35}, ${r0} ${top} Z" fill="${c[1]}"/>`;
  o += `<path d="M${r0 - wt * 0.2} ${top} C ${r0 - wt * 0.1} ${top + (bot - top) * 0.4}, ${r1 - wb * 0.3} ${my}, ${r1 - wb * 0.2} ${bot} L ${r1 + wb * 0.15} ${bot} C ${mw(r0, r1) + 4} ${my}, ${mw(r0, r1) - 3} ${top + (bot - top) * 0.35}, ${r0} ${top} Z" fill="${c[2]}"/>`;
  o += `<g stroke="${INK}" stroke-opacity="0.35" stroke-width="2" fill="none" stroke-linecap="round">`;
  for (let i = 1; i < 6; i += 1) {
    const yy = top + (bot - top) * (i / 6.5);
    o += `<path d="M${x - wt * 0.25 + i * 2} ${yy} q ${wb * 0.05} ${(bot - top) * 0.05} 0 ${(bot - top) * 0.1}"/>`;
  }
  return o + '</g>';
}

/** 蕨叶：由中心向外的弯曲叶片 */
export function fern(rnd: Rnd, x: number, y: number, s: number, c: [string, string], n = 9, ink = 2): string {
  let o = '';
  for (let i = 0; i < n; i += 1) {
    const a = -Math.PI + 0.25 + (i / (n - 1)) * (Math.PI - 0.5);
    const L = (60 + rnd() * 40) * s;
    const tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L * 0.8 + L * 0.15;
    const cx = x + Math.cos(a) * L * 0.5, cy = y + Math.sin(a) * L * 0.95 - L * 0.12;
    const wd = 9 * s;
    const nx = -Math.sin(a) * wd, ny = Math.cos(a) * wd;
    o += `<path d="M${x} ${y} Q${cx + nx} ${cy + ny} ${tx} ${ty} Q${cx - nx} ${cy - ny} ${x} ${y} Z" fill="${c[i % 2]}" stroke="${INK}" stroke-width="${ink}" stroke-linejoin="round"/>`;
    o += `<path d="M${x} ${y} Q${cx} ${cy} ${tx} ${ty}" stroke="${INK}" stroke-opacity="0.45" stroke-width="1.5" fill="none"/>`;
  }
  return o;
}

export function battleBg(): string {
  const rnd = mulberry(11);
  // 远景：细树干 + 冷暗树冠
  let far = '';
  for (let i = 0; i < 18; i += 1) {
    const x = 20 + i * 72 + rnd() * 40;
    far += `<rect x="${x}" y="0" width="${10 + rnd() * 10}" height="410" fill="#17292c" opacity="0.8"/>`;
  }
  far += foliage(rnd, 640, 60, 1500, 170, 30, ['#152a2d', '#1a3535', '#21403b'], 0, true);
  far += foliage(rnd, 640, 290, 1500, 110, 22, ['#1a3434', '#1e3b39', '#24433f'], 0, false);
  // 中景树干
  let mid = '';
  mid += trunk(560, 0, 420, 26, 40, ['#1d2e27', '#243b2f', '#2d4a38'], 3, 4);
  mid += trunk(850, 0, 424, 30, 48, ['#1d2e27', '#243b2f', '#2d4a38'], 3, -6);
  mid += trunk(1120, 0, 420, 36, 56, ['#1b2b25', '#223729', '#2b4533'], 3, 3);
  mid += trunk(300, 0, 420, 24, 36, ['#1d2e27', '#243b2f', '#2d4a38'], 3, 0);
  // 中景灌木
  let bush = '';
  bush += foliage(rnd, 640, 420, 260, 56, 8, ['#1f3a2a', '#2a4c33', '#3a6a40'], 2.5);
  bush += foliage(rnd, 1220, 430, 180, 60, 6, ['#1f3a2a', '#2a4c33', '#3a6a40'], 2.5);
  bush += foliage(rnd, 780, 438, 100, 40, 4, ['#244230', '#2f5638', '#417448'], 2.5);
  bush += foliage(rnd, 90, 470, 200, 60, 6, ['#1f3a2a', '#2a4c33', '#3a6a40'], 2.5);
  // 地面散景
  let grass = '';
  for (let i = 0; i < 90; i += 1) {
    const x = rnd() * 1280, y = 410 + rnd() * 300;
    const h = 8 + (y - 410) * 0.035;
    grass += `<path d="M${x} ${y} q ${-3} ${-h * 0.6} ${-5 + rnd() * 10} ${-h} M${x + 3} ${y} q 1 ${-h * 0.5} ${4} ${-h * 0.8}"/>`;
  }
  // 顶部树冠
  let top = '';
  top += foliage(rnd, 640, 10, 1500, 120, 26, ['#0f1f1b', '#173126', '#1f4030'], 3, false);
  top += foliage(rnd, 110, 110, 380, 240, 12, ['#11231c', '#1b3a2a', '#2a5a3a'], 3.5);
  top += foliage(rnd, 1170, 70, 340, 150, 10, ['#11231c', '#1b3a2a', '#2a5a3a'], 3.5);
  top += foliage(rnd, 440, 54, 300, 70, 7, ['#13281f', '#1f4430', '#2f6a42'], 3);
  top += foliage(rnd, 760, 46, 260, 60, 6, ['#13281f', '#1f4430', '#2f6a42'], 3);
  // 前景
  let fg = '';
  fg += trunk(24, 0, 740, 78, 118, ['#0f1713', '#17241c', '#233a2b'], 5, 4);
  fg += trunk(1250, 0, 740, 70, 112, ['#0f1713', '#17241c', '#233a2b'], 5, -4);
  fg += `<path d="M40 560 C 70 540, 110 560, 130 610 L 40 620 Z" fill="#101a15" stroke="${INK}" stroke-width="4"/>`;
  fg += `<path d="M1240 560 C 1210 540, 1170 560, 1150 610 L 1240 620 Z" fill="#101a15" stroke="${INK}" stroke-width="4"/>`;
  fg += fern(rnd, 100, 560, 1.15, ['#1d3b26', '#2a5230'], 9, 2.5);
  fg += fern(rnd, 1190, 556, 1.1, ['#1d3b26', '#2a5230'], 9, 2.5);
  fg += fern(rnd, 250, 596, 0.8, ['#244a2c', '#32603a'], 7, 2.5);
  fg += fern(rnd, 1060, 592, 0.8, ['#244a2c', '#32603a'], 7, 2.5);
  fg += fern(rnd, 700, 640, 0.9, ['#1d3b26', '#2a5230'], 7, 2.5);
  // 苔藓石台（敌人脚底 y≈440）
  const stone = `
<ellipse cx="990" cy="488" rx="190" ry="26" fill="${INK}" opacity="0.4"/>
<path d="M838 436 C 836 456, 846 476, 866 484 C 920 498, 1060 498, 1114 484 C 1134 476, 1146 456, 1144 436 Z" fill="#4a5148" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
<path d="M1060 440 L 1144 436 C 1146 456, 1134 476, 1114 484 C 1100 488, 1080 492, 1060 494 Z" fill="#363c36"/>
<path d="M838 436 C 836 456, 846 476, 866 484 L 890 488 C 876 470, 872 454, 872 438 Z" fill="#646d60"/>
<g stroke="${INK}" stroke-width="2.5" fill="none" opacity="0.7" stroke-linecap="round">
  <path d="M930 450 L 936 492"/><path d="M1000 452 L 1004 496"/><path d="M880 462 L 960 464 L 1030 458"/><path d="M1060 448 L 1066 478"/>
</g>
<ellipse cx="990" cy="436" rx="152" ry="28" fill="#7a8a76" stroke="${INK}" stroke-width="5"/>
<path d="M850 432 C 880 412, 1100 412, 1130 432 C 1100 428, 880 428, 850 432 Z" fill="#9aa890"/>
<path d="M848 438 C 840 456, 870 462, 880 450 C 900 462, 930 450, 940 442 C 900 436, 870 440, 848 438 Z" fill="#4f8040" stroke="${INK}" stroke-width="3"/>
<path d="M1040 446 C 1060 456, 1090 454, 1100 444 C 1120 452, 1140 446, 1138 436 C 1110 440, 1070 440, 1040 446 Z" fill="#4f8040" stroke="${INK}" stroke-width="3"/>
<path d="M900 420 C 920 412, 950 412, 960 418 C 940 422, 920 424, 900 420 Z" fill="#5f9a4c"/>
<path d="M1020 418 C 1040 412, 1070 414, 1084 420 C 1060 424, 1040 424, 1020 418 Z" fill="#5f9a4c"/>
<g fill="#7aba5c"><circle cx="880" cy="446" r="2.5"/><circle cx="1108" cy="440" r="2.5"/><circle cx="930" cy="446" r="2"/></g>
<path d="M1078 410 q 4 -8 10 -4 q 4 4 -2 8 z" fill="#d8c8e8" stroke="${INK}" stroke-width="2"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#173034"/>
    <stop offset="0.55" stop-color="#27483f"/>
    <stop offset="1" stop-color="#3b5e47"/>
  </linearGradient>
  <linearGradient id="gnd" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#4a7544"/>
    <stop offset="0.35" stop-color="#355e38"/>
    <stop offset="1" stop-color="#1b3322"/>
  </linearGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f4f6b4" stop-opacity="0.42"/>
    <stop offset="1" stop-color="#f4f6b4" stop-opacity="0.07"/>
  </linearGradient>
  <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#7fb597" stop-opacity="0"/>
    <stop offset="0.6" stop-color="#7fb597" stop-opacity="0.3"/>
    <stop offset="1" stop-color="#7fb597" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="vign" cx="0.5" cy="0.45" r="0.75">
    <stop offset="0.55" stop-color="#050a08" stop-opacity="0"/>
    <stop offset="1" stop-color="#050a08" stop-opacity="0.6"/>
  </radialGradient>
  <radialGradient id="patch" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#f0f2a0" stop-opacity="0.32"/>
    <stop offset="1" stop-color="#f0f2a0" stop-opacity="0"/>
  </radialGradient>
  <filter id="bl" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<rect width="1280" height="720" fill="url(#sky)"/>
${far}
<rect y="300" width="1280" height="130" fill="url(#mist)"/>
${mid}
<!-- 穿过树冠的光束 -->
<g filter="url(#bl)" fill="url(#beam)">
  <polygon points="980,0 1060,0 1010,460 900,460"/>
  <polygon points="690,0 740,0 600,560 520,560"/>
  <polygon points="1150,0 1190,0 1130,420 1070,420"/>
  <polygon points="360,0 410,0 330,520 250,520"/>
</g>
<!-- 林间空地地面 -->
<path d="M0 410 C 140 398, 300 404, 460 398 C 640 392, 820 400, 1000 394 C 1120 390, 1200 398, 1280 404 L 1280 720 L 0 720 Z" fill="url(#gnd)"/>
<path d="M0 410 C 140 398, 300 404, 460 398 C 640 392, 820 400, 1000 394 C 1120 390, 1200 398, 1280 404" stroke="${INK}" stroke-opacity="0.5" stroke-width="3" fill="none"/>
<ellipse cx="990" cy="450" rx="260" ry="50" fill="url(#patch)"/>
<ellipse cx="260" cy="540" rx="260" ry="60" fill="url(#patch)" opacity="0.6"/>
<g fill="#2a4a2d" opacity="0.7"><ellipse cx="640" cy="560" rx="200" ry="22"/><ellipse cx="520" cy="470" rx="120" ry="12"/><ellipse cx="720" cy="620" rx="160" ry="16"/></g>
<g fill="#5a8c4a" opacity="0.5"><ellipse cx="420" cy="500" rx="90" ry="10"/><ellipse cx="860" cy="560" rx="80" ry="9"/></g>
<g stroke="#2a4a2d" stroke-width="2" fill="none" stroke-linecap="round">${grass}</g>
${bush}
${stone}
${top}
${fg}
<rect width="1280" height="720" fill="url(#vign)"/>
</svg>`;
}

export function studyBg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
<defs>
  <radialGradient id="candle" cx="0.5" cy="0.45" r="0.7">
    <stop offset="0" stop-color="#5a3a26"/>
    <stop offset="0.6" stop-color="#2a1c17"/>
    <stop offset="1" stop-color="#0d0909"/>
  </radialGradient>
  <linearGradient id="page" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#d9c49a"/>
    <stop offset="0.88" stop-color="#e8d6ae"/>
    <stop offset="1" stop-color="#b79d70"/>
  </linearGradient>
  <linearGradient id="page2" x1="1" y1="0" x2="0" y2="0">
    <stop offset="0" stop-color="#d9c49a"/>
    <stop offset="0.88" stop-color="#e8d6ae"/>
    <stop offset="1" stop-color="#b79d70"/>
  </linearGradient>
</defs>
<rect width="1280" height="720" fill="url(#candle)"/>
<g stroke="#0c0808" stroke-opacity="0.5" stroke-width="2">
  <line x1="0" y1="120" x2="1280" y2="110"/><line x1="0" y1="610" x2="1280" y2="620"/>
</g>
<!-- 书皮 -->
<path d="M34 84 Q640 58 1246 84 L1252 680 Q640 700 28 680 Z" fill="#3b1f26" stroke="#120e18" stroke-width="5" stroke-linejoin="round"/>
<path d="M50 96 Q640 74 1230 96 L1234 668 Q640 686 46 668 Z" fill="none" stroke="#b08a3e" stroke-width="2" stroke-opacity="0.6"/>
<!-- 书页 -->
<path d="M60 100 Q360 84 636 104 L636 664 Q360 648 60 664 Z" fill="url(#page)" stroke="#120e18" stroke-width="3"/>
<path d="M644 104 Q920 84 1220 100 L1220 664 Q920 648 644 664 Z" fill="url(#page2)" stroke="#120e18" stroke-width="3"/>
<path d="M632 104 L632 664" stroke="#7a5f3c" stroke-width="6" stroke-opacity="0.5"/>
<path d="M648 104 L648 664" stroke="#7a5f3c" stroke-width="4" stroke-opacity="0.3"/>
<g fill="none" stroke="#8a6a40" stroke-opacity="0.35" stroke-width="1.5">
  <path d="M86 126 Q360 112 612 128"/><path d="M668 128 Q920 112 1194 126"/>
  <path d="M86 640 Q360 626 612 642"/><path d="M668 642 Q920 626 1194 640"/>
</g>
</svg>`;
}

export function mulberry(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
