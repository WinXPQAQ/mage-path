// 书房专用 SVG：整本摊开的书（页厚、羊皮纸、书签丝带、页角装饰）、卡角书签、分隔花饰。

const LEFT = 'M62 102 Q350 88 636 106 L636 662 Q350 648 62 664 Z';
const RIGHT = 'M644 106 Q930 88 1218 102 L1218 664 Q930 648 644 662 Z';

function corner(x: number, y: number, fx: number, fy: number): string {
  return `<g transform="translate(${x} ${y}) scale(${fx} ${fy})" fill="none" stroke="#7a5a30" stroke-linecap="round">
  <path d="M0 40 Q0 0 40 0" stroke-width="1.6" stroke-opacity="0.75"/>
  <path d="M7 30 Q7 7 30 7" stroke-width="1" stroke-opacity="0.6"/>
  <path d="M12 16 Q16 12 20 12 M16 22 Q20 18 24 18" stroke-width="1" stroke-opacity="0.5"/>
  <circle cx="12" cy="12" r="2.2" fill="#9a7338" stroke="none" fill-opacity="0.85"/>
  <path d="M40 0 L46 -3 L46 3 Z M0 40 L-3 46 L3 46 Z" fill="#9a7338" stroke="none" fill-opacity="0.8"/>
</g>`;
}

/** 摊开的书，整幅 1280×720，书外透明 */
export function studyBook(): string {
  let stack = '';
  for (let k = 5; k >= 1; k -= 1) {
    const fill = k % 2 ? '#cdb585' : '#dcc89c';
    stack += `<path d="${LEFT}" transform="translate(${-k * 2.2} ${k * 1.9})" fill="${fill}" stroke="#7a5e38" stroke-opacity="0.7" stroke-width="0.9"/>`;
    stack += `<path d="${RIGHT}" transform="translate(${k * 2.2} ${k * 1.9})" fill="${fill}" stroke="#7a5e38" stroke-opacity="0.7" stroke-width="0.9"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
<defs>
  <linearGradient id="pgL" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#e6d3a6"/><stop offset="0.7" stop-color="#ecdcb4"/><stop offset="0.93" stop-color="#d6bf90"/><stop offset="1" stop-color="#b79d70"/>
  </linearGradient>
  <linearGradient id="pgR" x1="1" y1="0" x2="0" y2="0">
    <stop offset="0" stop-color="#e6d3a6"/><stop offset="0.7" stop-color="#ecdcb4"/><stop offset="0.93" stop-color="#d6bf90"/><stop offset="1" stop-color="#b79d70"/>
  </linearGradient>
  <linearGradient id="cover" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#47262e"/><stop offset="1" stop-color="#2e171d"/></linearGradient>
  <linearGradient id="gutL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2410" stop-opacity="0"/><stop offset="1" stop-color="#3a2410" stop-opacity="0.42"/></linearGradient>
  <linearGradient id="gutR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#3a2410" stop-opacity="0"/><stop offset="1" stop-color="#3a2410" stop-opacity="0.42"/></linearGradient>
  <linearGradient id="rib" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a1418"/><stop offset="0.45" stop-color="#c8302c"/><stop offset="1" stop-color="#8a1a1c"/></linearGradient>
  <radialGradient id="fox1" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#9a6a28" stop-opacity="0.16"/><stop offset="1" stop-color="#9a6a28" stop-opacity="0"/></radialGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.24  0 0 0 0 0.10  0 0 0 0.55 -0.18"/>
  </filter>
  <filter id="fibre" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.35" numOctaves="2" seed="3" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.32  0 0 0 0 0.16  0 0 0 0.5 -0.16"/>
  </filter>
  <filter id="leather" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="11" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 -0.12"/>
  </filter>
  <filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="blur2"><feGaussianBlur stdDeviation="2"/></filter>
  <clipPath id="cL"><path d="${LEFT}"/></clipPath>
  <clipPath id="cR"><path d="${RIGHT}"/></clipPath>
  <clipPath id="cCov"><path d="M26 82 Q640 54 1254 82 L1260 688 Q640 710 20 688 Z"/></clipPath>
</defs>
<!-- 书皮 -->
<path d="M26 82 Q640 54 1254 82 L1260 688 Q640 710 20 688 Z" fill="url(#cover)" stroke="#120e18" stroke-width="5" stroke-linejoin="round"/>
<rect width="1280" height="720" fill="#000" filter="url(#leather)" clip-path="url(#cCov)" opacity="0.7"/>
<path d="M44 98 Q640 72 1238 98 L1242 676 Q640 696 38 676 Z" fill="none" stroke="#b08a3e" stroke-width="1.6" stroke-opacity="0.65"/>
<path d="M50 104 Q640 79 1232 104 L1236 670 Q640 690 44 670 Z" fill="none" stroke="#b08a3e" stroke-width="0.8" stroke-opacity="0.4" stroke-dasharray="5 4"/>
<g fill="#b08a3e" fill-opacity="0.9" stroke="#120e18" stroke-width="1.5">
  <path d="M26 82 L58 86 L26 116 Z"/><path d="M1254 82 L1222 86 L1254 116 Z"/>
  <path d="M20 688 L52 682 L20 654 Z"/><path d="M1260 688 L1228 682 L1260 654 Z"/>
</g>
<!-- 页厚 -->
${stack}
<ellipse cx="640" cy="686" rx="560" ry="6" fill="#000" opacity="0.18" filter="url(#blur6)"/>
<!-- 左页 -->
<path d="${LEFT}" fill="url(#pgL)" stroke="#120e18" stroke-width="2.6" stroke-linejoin="round"/>
<g clip-path="url(#cL)">
  <rect x="40" y="80" width="620" height="600" filter="url(#fibre)"/>
  <rect x="40" y="80" width="620" height="600" filter="url(#grain)" opacity="0.8"/>
  <ellipse cx="120" cy="620" rx="110" ry="60" fill="url(#fox1)"/>
  <ellipse cx="500" cy="130" rx="130" ry="50" fill="url(#fox1)"/>
  <path d="${LEFT}" fill="none" stroke="#5a3c1c" stroke-width="16" stroke-opacity="0.22" filter="url(#blur6)"/>
  <rect x="576" y="90" width="64" height="590" fill="url(#gutL)"/>
</g>
<!-- 右页 -->
<path d="${RIGHT}" fill="url(#pgR)" stroke="#120e18" stroke-width="2.6" stroke-linejoin="round"/>
<g clip-path="url(#cR)">
  <rect x="640" y="80" width="600" height="600" filter="url(#fibre)"/>
  <rect x="640" y="80" width="600" height="600" filter="url(#grain)" opacity="0.8"/>
  <ellipse cx="1150" cy="610" rx="110" ry="60" fill="url(#fox1)"/>
  <ellipse cx="760" cy="125" rx="130" ry="50" fill="url(#fox1)"/>
  <path d="${RIGHT}" fill="none" stroke="#5a3c1c" stroke-width="16" stroke-opacity="0.22" filter="url(#blur6)"/>
  <rect x="640" y="90" width="64" height="590" fill="url(#gutR)"/>
</g>
<!-- 装订缝 -->
<path d="M640 104 L640 664" stroke="#3a2410" stroke-width="3" stroke-opacity="0.55"/>
<path d="M636 106 L636 662 M644 106 L644 662" stroke="#120e18" stroke-width="1.2" stroke-opacity="0.5"/>
<!-- 页角装饰 -->
${corner(76, 118, 1, 1)}
${corner(1204, 116, -1, 1)}
${corner(76, 648, 1, -1)}
${corner(1204, 648, -1, -1)}
<!-- 书签丝带 -->
<g>
  <path d="M606 100 L622 100 L622 232 L614 218 L606 232 Z" fill="#000" opacity="0.28" transform="translate(3 3)" filter="url(#blur2)"/>
  <path d="M606 92 L622 92 L622 232 L614 218 L606 232 Z" fill="url(#rib)" stroke="#2a0a0c" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M610 94 L610 224" stroke="#ff9a8a" stroke-opacity="0.35" stroke-width="1.4"/>
  <path d="M608 112 L620 112" stroke="#e2b452" stroke-width="1.2" stroke-opacity="0.8"/>
  <path d="M608 116 L620 116" stroke="#e2b452" stroke-width="0.7" stroke-opacity="0.6"/>
</g>
</svg>`;
}

/** 卡角书签：表示这张牌在法术书内。14×30，挂在卡牌上沿。 */
export function bookMark(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="30" viewBox="0 0 14 30">
<defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a1a1c"/><stop offset="0.5" stop-color="#d23a32"/><stop offset="1" stop-color="#8a1a1c"/></linearGradient></defs>
<path d="M2 1 L12 1 L12 29 L7 23 L2 29 Z" fill="url(#m)" stroke="#2a0a0c" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M4.5 3 L4.5 22" stroke="#ffb0a0" stroke-opacity="0.45" stroke-width="1.2"/>
<path d="M2.5 5.5 L11.5 5.5" stroke="#e2b452" stroke-width="1"/>
</svg>`;
}

/** 页内分隔花饰，520×14 */
export function divider(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="14" viewBox="0 0 520 14">
<defs><linearGradient id="d" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#6a4a24" stop-opacity="0"/><stop offset="0.12" stop-color="#6a4a24" stop-opacity="0.75"/>
  <stop offset="0.88" stop-color="#6a4a24" stop-opacity="0.75"/><stop offset="1" stop-color="#6a4a24" stop-opacity="0"/></linearGradient></defs>
<path d="M0 7 L236 7 M284 7 L520 7" stroke="url(#d)" stroke-width="1.4"/>
<path d="M0 9.5 L230 9.5 M290 9.5 L520 9.5" stroke="url(#d)" stroke-width="0.6"/>
<path d="M260 1 L268 7 L260 13 L252 7 Z" fill="#9a7338" stroke="#5a3a14" stroke-width="1"/>
<path d="M240 7 Q246 1 250 7 Q246 13 240 7 M280 7 Q274 1 270 7 Q274 13 280 7" fill="none" stroke="#7a5a30" stroke-width="1.1"/>
<circle cx="232" cy="7" r="1.6" fill="#7a5a30"/><circle cx="288" cy="7" r="1.6" fill="#7a5a30"/>
</svg>`;
}
