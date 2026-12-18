// 牌画、牌框、意图图标与特效贴图。全部原创矢量，墨线 + 平涂。

type Elem='fire'|'thunder'|'ice'|'arcane'|'earth';
type Tier='zhou'|'shu'|'shi'|'zhen';

const INK = '#120e18';
export const ART_W = 121;
export const ART_H = 82;

export const ELEM_BG: Record<Elem, [string, string, string]> = {
  fire: ['#3a1016', '#a8402a', '#ffb357'],
  thunder: ['#171a3f', '#5a4fb0', '#ffe66b'],
  ice: ['#0f2e40', '#3f8fae', '#d8fbff'],
  arcane: ['#21122f', '#6a3c94', '#e7b6ff'],
  earth: ['#2a2216', '#7d6436', '#ffe1a0'],
};

function artWrap(elem: Elem, body: string, lightX = 0.5, lightY = 0.5): string {
  const [a, b, c] = ELEM_BG[elem];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ART_W}" height="${ART_H}" viewBox="0 0 ${ART_W} ${ART_H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
  <radialGradient id="lt" cx="${lightX}" cy="${lightY}" r="0.55"><stop offset="0" stop-color="${c}" stop-opacity="0.55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${ART_W}" height="${ART_H}" fill="url(#bg)"/>
<rect width="${ART_W}" height="${ART_H}" fill="url(#lt)"/>
${body}
</svg>`;
}

const flame = (x: number, y: number, s: number, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
<path d="M0 -20 C 10 -8, 14 4, 8 14 C 4 20, -4 20, -8 14 C -14 4, -8 -6, 0 -20 Z" fill="#ff8a2a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M0 -8 C 5 0, 6 8, 2 12 C -2 14, -5 10, -4 4 C -3 0, -2 -4, 0 -8 Z" fill="#ffe27a"/></g>`;

export const CARD_ART: Record<string, () => string> = {
  firebolt: () => artWrap('fire', `
<path d="M8 66 C 30 58, 50 50, 70 40 C 52 52, 34 62, 14 74 Z" fill="#ff7a2a" opacity="0.9"/>
<path d="M14 58 C 34 52, 52 46, 72 38 C 56 48, 36 56, 18 64 Z" fill="#ffd35a"/>
<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
  <path d="M40 52 L 92 26" stroke-width="7"/>
  <path d="M40 52 L 92 26" stroke="#7a4a2a" stroke-width="3"/>
  <path d="M86 20 L 108 16 L 98 36 Z" fill="#ffe27a"/>
  <path d="M40 52 L 30 50 L 36 60 L 46 58 Z" fill="#d8b48a"/>
</g>`, 0.8, 0.25),

  fireball: () => artWrap('fire', `
<circle cx="62" cy="42" r="30" fill="#ffb357" opacity="0.25"/>
<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
  <path d="M62 14 C 84 14, 94 32, 90 48 C 86 64, 70 72, 56 70 C 40 68, 32 54, 34 42 C 36 26, 48 14, 62 14 Z" fill="#e8562a"/>
</g>
<path d="M62 20 C 80 22, 86 36, 82 48 C 76 40, 66 36, 56 38 C 46 40, 42 48, 44 56 C 38 46, 40 30, 62 20 Z" fill="#ff9a3a"/>
<path d="M60 34 C 72 34, 78 44, 72 54 C 66 62, 54 60, 52 52 C 50 44, 54 36, 60 34 Z" fill="#ffe27a" stroke="${INK}" stroke-width="2"/>
<path d="M64 42 C 66 46, 62 50, 58 48" stroke="${INK}" stroke-width="2" fill="none"/>
${flame(30, 30, 0.6, -40)}${flame(96, 58, 0.5, 60)}`),

  shield: () => artWrap('earth', `
<g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round">
  <path d="M60 10 L 88 20 C 88 44, 80 62, 60 74 C 40 62, 32 44, 32 20 Z" fill="#7aa0c8"/>
  <path d="M60 18 L 80 25 C 80 44, 74 58, 60 66 Z" fill="#a9cbe8" stroke="none"/>
  <path d="M60 10 L 88 20 C 88 44, 80 62, 60 74 C 40 62, 32 44, 32 20 Z" fill="none"/>
  <path d="M60 22 L 60 62 M 44 34 L 76 34" stroke="#2d4a6a" stroke-width="3"/>
</g>
<g stroke="#ffe1a0" stroke-width="3" stroke-linecap="round">
  <path d="M100 20 L 90 28"/><path d="M106 36 L 94 38"/><path d="M100 54 L 90 48"/>
</g>
<g fill="#ffe1a0"><circle cx="90" cy="34" r="3"/></g>`, 0.6, 0.45),

  seal: () => artWrap('fire', `
<g fill="none" stroke-linecap="round">
  <ellipse cx="60" cy="44" rx="36" ry="26" stroke="${INK}" stroke-width="9"/>
  <ellipse cx="60" cy="44" rx="36" ry="26" stroke="#ff8a2a" stroke-width="5" stroke-dasharray="9 5"/>
</g>
<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
  <rect x="48" y="34" width="24" height="22" rx="3" fill="#c9952f"/>
  <path d="M52 34 L 52 26 C 52 18, 68 18, 68 26 L 68 34" fill="none" stroke-width="4"/>
  <circle cx="60" cy="44" r="3.5" fill="${INK}"/>
</g>
${flame(22, 30, 0.45, -20)}${flame(98, 30, 0.45, 20)}`),

  lightning: () => artWrap('thunder', `
<g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round">
  <path d="M70 4 L 40 44 L 58 44 L 44 78 L 86 32 L 66 32 L 82 4 Z" fill="#ffe66b"/>
  <path d="M70 4 L 52 30 L 66 30 L 82 4 Z" fill="#fff8c8" stroke="none"/>
</g>
<g stroke="#ffe66b" stroke-width="2" fill="none" opacity="0.7">
  <path d="M20 20 L 28 30 L 22 36"/><path d="M100 50 L 108 58 L 102 66"/>
</g>`, 0.55, 0.4),

  icicle: () => artWrap('ice', `
<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
  <path d="M12 60 L 96 26 L 88 46 Z" fill="#bff3ff"/>
  <path d="M12 60 L 96 26 L 92 36 Z" fill="#ffffff" stroke="none"/>
  <path d="M12 60 L 96 26 L 88 46 Z" fill="none"/>
  <path d="M30 70 L 70 54 L 66 64 Z" fill="#8fdcf2"/>
</g>
<g fill="#e8fdff"><circle cx="104" cy="22" r="2.5"/><circle cx="98" cy="12" r="1.8"/><circle cx="110" cy="34" r="1.6"/></g>`, 0.75, 0.3),

  duet: () => artWrap('arcane', `
<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
  <path d="M30 60 C 26 52, 36 46, 44 50 L 44 14 L 52 14 L 52 58 C 52 68, 34 70, 30 60 Z" fill="#e7b6ff"/>
  <path d="M70 66 C 66 58, 76 52, 84 56 L 84 20 L 92 20 L 92 64 C 92 74, 74 76, 70 66 Z" fill="#ffd27a"/>
  <path d="M52 14 C 62 18, 70 22, 70 32" fill="none" stroke-width="3"/>
  <path d="M92 20 C 102 24, 108 28, 108 38" fill="none" stroke-width="3"/>
</g>
<path d="M14 40 C 40 30, 80 30, 108 44" stroke="#e7b6ff" stroke-width="1.5" fill="none" stroke-dasharray="3 4"/>`, 0.5, 0.5),

  creep: () => artWrap('fire', `
<path d="M0 66 C 30 60, 60 70, 121 60 L 121 82 L 0 82 Z" fill="#2a0d12" stroke="${INK}" stroke-width="3"/>
<g stroke="#ff8a2a" stroke-width="3" fill="none" stroke-linecap="round">
  <path d="M10 70 C 26 66, 34 74, 50 68 C 66 62, 76 72, 94 66 L 112 64"/>
</g>
${flame(22, 60, 0.55)}${flame(56, 54, 0.75)}${flame(96, 50, 0.95)}`, 0.7, 0.6),

  soulpierce: () => artWrap('arcane', `
<g opacity="0.6" stroke="#e7b6ff" stroke-width="2" fill="none">
  <ellipse cx="86" cy="42" rx="20" ry="28"/>
</g>
<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
  <path d="M6 50 L 92 32" stroke-width="8"/>
  <path d="M6 50 L 92 32" stroke="#c9a8ff" stroke-width="4"/>
  <path d="M88 24 L 116 28 L 92 42 Z" fill="#f4e6ff"/>
</g>
<path d="M96 30 L 114 30" stroke="#ffffff" stroke-width="2"/>`, 0.75, 0.45),

  emberRite: () => artWrap('fire', `
<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
  <path d="M34 50 L 86 50 L 78 64 L 42 64 Z" fill="#6a4a2a"/>
  <path d="M42 64 L 34 78 M 60 64 L 60 78 M 78 64 L 86 78" stroke-width="4"/>
  <path d="M30 46 L 90 46 L 86 52 L 34 52 Z" fill="#c9952f"/>
</g>
${flame(60, 30, 1.1)}${flame(44, 38, 0.55, -20)}${flame(76, 38, 0.55, 20)}
<g fill="#ffb357"><circle cx="20" cy="20" r="2"/><circle cx="100" cy="14" r="2.4"/><circle cx="108" cy="30" r="1.6"/></g>`, 0.5, 0.4),

  frostRite: () => artWrap('ice', `
<ellipse cx="60" cy="70" rx="44" ry="8" fill="#0b2230" opacity="0.6"/>
<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
  <path d="M60 8 L 74 40 L 60 72 L 46 40 Z" fill="#bff3ff"/>
  <path d="M60 8 L 74 40 L 60 40 Z" fill="#ffffff" stroke="none"/>
  <path d="M60 8 L 74 40 L 60 72 L 46 40 Z" fill="none"/>
  <path d="M30 34 L 38 52 L 30 70 L 22 52 Z" fill="#8fdcf2"/>
  <path d="M90 34 L 98 52 L 90 70 L 82 52 Z" fill="#8fdcf2"/>
</g>`, 0.5, 0.45),

  moltenCircle: () => artWrap('fire', circleArt('#ff8a2a', '#ffe27a')),
  guardCircle: () => artWrap('earth', circleArt('#ffe1a0', '#a9cbe8')),
};

function circleArt(c1: string, c2: string): string {
  let runes = '';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const x = 60 + Math.cos(a) * 42;
    const y = 46 + Math.sin(a) * 18;
    runes += `<rect x="${(x - 3).toFixed(1)}" y="${(y - 3).toFixed(1)}" width="6" height="6" fill="${c2}" stroke="${INK}" stroke-width="1.5" transform="rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  return `<g fill="none" stroke-linecap="round">
  <ellipse cx="60" cy="46" rx="48" ry="22" stroke="${INK}" stroke-width="7"/>
  <ellipse cx="60" cy="46" rx="48" ry="22" stroke="${c1}" stroke-width="3.5"/>
  <ellipse cx="60" cy="46" rx="30" ry="13" stroke="${c1}" stroke-width="2"/>
  <path d="M30 46 L 60 34 L 90 46 L 60 58 Z" stroke="${c2}" stroke-width="2"/>
</g>${runes}
<path d="M60 4 L 60 40" stroke="${c2}" stroke-width="3" opacity="0.6"/>`;
}

// ---------- 牌框：外圈按等阶，内圈按属性 ----------

export const CARD_W = 145;
export const CARD_H = 205;
export const TIER_COLOR: Record<Tier, { frame: string; dark: string; light: string; banner: string }> = {
  zhou: { frame: '#5a667c', dark: '#2a3142', light: '#aab6c8', banner: '#38425a' },
  shu: { frame: '#94672e', dark: '#3e2a16', light: '#e8bd70', banner: '#5c3e1c' },
  shi: { frame: '#842c40', dark: '#3a1020', light: '#e6d6dc', banner: '#5a1c2c' },
  zhen: { frame: '#c79e3c', dark: '#5a4212', light: '#fff0b0', banner: '#7a5a14' },
};

const TEXT_AREA = `<path d="M13 132 L 132 132 L 132 188 Q 72.5 196 13 188 Z" fill="url(#tx)" stroke="${INK}" stroke-width="2.5"/>`;
const ART_HOLE = `<rect x="10" y="40" width="125" height="86" rx="3" fill="${INK}"/>`;

/** 牌身颜色按属性 */
export const ELEM_CARD: Record<Elem, { base: string; dark: string; banner: string; gem: string }> = {
  fire: { base: '#b4482c', dark: '#4a1610', banner: '#6e2216', gem: '#ff7a3a' },
  thunder: { base: '#5c52b8', dark: '#1c184a', banner: '#352b74', gem: '#ffe066' },
  ice: { base: '#3c90b2', dark: '#10344a', banner: '#1d5674', gem: '#9af0ff' },
  arcane: { base: '#7c3ea4', dark: '#2a1238', banner: '#4a1f62', gem: '#e0a8ff' },
  earth: { base: '#8e6c34', dark: '#382810', banner: '#5a4420', gem: '#ffd27a' },
};

const METAL: Record<Exclude<Tier, 'zhou'>, [string, string, string]> = {
  shu: ['#f2c286', '#b8742e', '#5e3412'],
  shi: ['#ffffff', '#c4ccd8', '#6a7080'],
  zhen: ['#fff4c0', '#e0aa3c', '#7a5210'],
};

const OUTLINE: Record<Tier, string> = {
  zhou: 'M13 4 H132 Q141 4 141 13 V192 Q141 201 132 201 H13 Q4 201 4 192 V13 Q4 4 13 4 Z',
  shu: 'M18 5 H127 L140 18 V187 L127 200 H18 L5 187 V18 Z',
  shi: 'M6 32 Q6 12 26 11 L58 9 Q72.5 2 87 9 L119 11 Q139 12 139 32 V180 L118 195 L72.5 202 L27 195 L6 180 Z',
  zhen: 'M16 7 H129 Q139 7 139 17 V188 Q139 198 129 198 H16 Q6 198 6 188 V17 Q6 7 16 7 Z',
};

/** 外圈：牌身颜色表示属性，金属饰边的材质与繁复程度表示等阶（咒无饰边 → 术青铜 → 式银 → 阵金） */
export function cardFrame(t: Tier, e: Elem): string {
  const c = ELEM_CARD[e];
  const out = OUTLINE[t];
  const m = t === 'zhou' ? null : METAL[t];
  const defs = `<defs>
  <linearGradient id="fr" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${c.base}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
  <linearGradient id="tx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.dark}"/><stop offset="1" stop-color="#120e16"/></linearGradient>
  ${m ? `<linearGradient id="mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset="0.45" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient>` : ''}
</defs>`;
  const banner = `<path d="M10 14 L 135 14 L 130 26 L 135 38 L 10 38 L 15 26 Z" fill="${c.banner}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const core = `<path d="${out}" fill="url(#fr)"/>${ART_HOLE}${TEXT_AREA}`;
  let deco = '';
  let border = '';
  if (t === 'zhou') {
    border = `<path d="${out}" fill="none" stroke="${INK}" stroke-width="4"/><path d="M14 9 H131 Q136 9 136 14 V191 Q136 196 131 196 H14 Q9 196 9 191 V14 Q9 9 14 9 Z" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1.2"/>`;
  } else {
    const w = t === 'shu' ? 7 : t === 'shi' ? 8 : 10;
    border = `<path d="${out}" fill="none" stroke="${INK}" stroke-width="${w + 5}" stroke-linejoin="round"/><path d="${out}" fill="none" stroke="url(#mt)" stroke-width="${w}" stroke-linejoin="round"/>`;
    const S = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"`;
    if (t === 'shu') {
      // 青铜：四角包铁片 + 铆钉
      const plate = `<path d="M0 0 L 26 0 L 26 6 L 6 26 L 0 26 Z" fill="url(#mt)" ${S}/><circle cx="8" cy="8" r="2.8" fill="${m![2]}" stroke="${INK}" stroke-width="1.2"/>`;
      deco = [
        `<g transform="translate(2 2)">${plate}</g>`,
        `<g transform="translate(143 2) scale(-1 1)">${plate}</g>`,
        `<g transform="translate(2 203) scale(1 -1)">${plate}</g>`,
        `<g transform="translate(143 203) scale(-1 -1)">${plate}</g>`,
      ].join('') + `<g fill="${m![1]}" stroke="${INK}" stroke-width="1.5"><circle cx="5" cy="84" r="2.6"/><circle cx="5" cy="122" r="2.6"/><circle cx="140" cy="84" r="2.6"/><circle cx="140" cy="122" r="2.6"/></g>`;
    } else if (t === 'shi') {
      // 银：拱顶冠饰 + 属性宝石、侧边双钉、底部尖饰
      deco = `<path d="M50 10 Q 60 -1 72.5 -1 Q 85 -1 95 10 L 86 13 Q 80 8 72.5 8 Q 65 8 59 13 Z" fill="url(#mt)" ${S}/>
<path d="M72.5 1 L 79 8 L 72.5 15 L 66 8 Z" fill="${c.gem}" ${S}/>
<g fill="url(#mt)" ${S}><path d="M0 92 L 9 86 L 9 120 L 0 114 Z"/><path d="M145 92 L 136 86 L 136 120 L 145 114 Z"/></g>
<g fill="${c.gem}" stroke="${INK}" stroke-width="1.4"><circle cx="4.5" cy="103" r="2.6"/><circle cx="140.5" cy="103" r="2.6"/></g>
<path d="M60 199 L 72.5 194 L 85 199 L 72.5 205 Z" fill="url(#mt)" ${S}/>`;
    } else {
      // 金：王冠、侧翼、四角卷纹、底部宝石、内侧第二道金线
      const curl = `<path d="M0 0 C 18 0, 26 6, 26 16 C 20 10, 12 10, 10 14 C 8 8, 4 6, 0 8 Z" fill="url(#mt)" ${S}/>`;
      deco = `<path d="M13 20 H132 V185 Q132 191 126 191 H19 Q13 191 13 185 Z" fill="none" stroke="url(#mt)" stroke-width="1.8" opacity="0.9"/>
${[`<g transform="translate(3 4)">${curl}</g>`, `<g transform="translate(142 4) scale(-1 1)">${curl}</g>`, `<g transform="translate(3 201) scale(1 -1)">${curl}</g>`, `<g transform="translate(142 201) scale(-1 -1)">${curl}</g>`].join('')}
<path d="M48 12 L 52 0 L 60 7 L 72.5 -2 L 85 7 L 93 0 L 97 12 Z" fill="url(#mt)" ${S}/>
<circle cx="72.5" cy="7" r="4.5" fill="#ff4a5a" stroke="${INK}" stroke-width="1.8"/>
<circle cx="56" cy="8" r="2.2" fill="${c.gem}" stroke="${INK}" stroke-width="1"/><circle cx="89" cy="8" r="2.2" fill="${c.gem}" stroke="${INK}" stroke-width="1"/>
<g fill="url(#mt)" ${S}>
  <path d="M8 82 C -2 86, -2 96, 4 100 C -2 104, -2 116, 8 122 Z"/>
  <path d="M137 82 C 147 86, 147 96, 141 100 C 147 104, 147 116, 137 122 Z"/>
</g>
<path d="M72.5 192 L 80 199 L 72.5 206 L 65 199 Z" fill="${c.gem}" ${S}/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">${defs}${core}${banner}${border}${deco}</svg>`;
}

/** 内圈：包住牌画的属性框。尺寸 133×94，中心对齐牌画窗 */
export const INNER_W = 133;
export const INNER_H = 94;
export const ELEM_RIM: Record<Elem, string> = { fire: '#ff8a3a', thunder: '#ffe066', ice: '#8ee8ff', arcane: '#c88aff', earth: '#d8b070' };

export function innerFrame(e: Elem): string {
  const col = ELEM_RIM[e];
  const x0 = 4; const y0 = 4; const w = 125; const h = 86;
  const rim = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="3" fill="none" stroke="${INK}" stroke-width="5"/>
<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="3" fill="none" stroke="${col}" stroke-width="2.4"/>`;
  const corner = (body: string) => [
    `<g transform="translate(${x0} ${y0})">${body}</g>`,
    `<g transform="translate(${x0 + w} ${y0}) scale(-1 1)">${body}</g>`,
    `<g transform="translate(${x0} ${y0 + h}) scale(1 -1)">${body}</g>`,
    `<g transform="translate(${x0 + w} ${y0 + h}) scale(-1 -1)">${body}</g>`,
  ].join('');
  const s = `stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"`;
  const motif: Record<Elem, string> = {
    fire: corner(`<path d="M-3 12 C -2 4, 4 -2, 12 -3 C 6 2, 6 6, 10 8 C 4 8, 2 10, -3 12 Z" fill="${col}" ${s}/>`),
    thunder: corner(`<path d="M-3 -3 L 12 -3 L 6 3 L 11 3 L -1 14 L 3 6 L -3 6 Z" fill="${col}" ${s}/>`),
    ice: corner(`<path d="M-4 -4 L 10 0 L 2 2 L 0 10 Z" fill="${col}" ${s}/><path d="M8 -3 L 14 -1 L 10 2 Z" fill="#ffffff" ${s}/>`),
    arcane: corner(`<circle cx="2" cy="2" r="5" fill="${col}" ${s}/><circle cx="2" cy="2" r="2" fill="${INK}"/>`),
    earth: corner(`<rect x="-4" y="-4" width="11" height="9" fill="${col}" ${s}/><rect x="-4" y="5" width="6" height="7" fill="#a88648" ${s}/>`),
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${INNER_W}" height="${INNER_H}" viewBox="0 0 ${INNER_W} ${INNER_H}">${rim}${motif[e]}</svg>`;
}

export function costOrb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
<defs><radialGradient id="o" cx="0.38" cy="0.32" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#c8c8c8"/><stop offset="1" stop-color="#4a4a4a"/></radialGradient></defs>
<circle cx="20" cy="20" r="17" fill="url(#o)" stroke="${INK}" stroke-width="3.5"/>
<path d="M9 16 C 12 9, 20 6, 26 8" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2.5" fill="none" stroke-linecap="round"/>
</svg>`;
}

/** 阶位小徽：咒圆、术八角、式拱形、阵冠星 */
export function tierSeal(t: Tier): string {
  const c = TIER_COLOR[t];
  const shape: Record<Tier, string> = {
    zhou: `<circle cx="15" cy="15" r="10" fill="${c.frame}" stroke="${INK}" stroke-width="3"/>`,
    shu: `<path d="M10 4 L 20 4 L 26 10 L 26 20 L 20 26 L 10 26 L 4 20 L 4 10 Z" fill="${c.frame}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="15" cy="15" r="3" fill="${c.light}"/>`,
    shi: `<path d="M4 12 Q 4 4 15 3 Q 26 4 26 12 L 26 20 L 15 27 L 4 20 Z" fill="${c.frame}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M15 9 L 19 15 L 15 21 L 11 15 Z" fill="${c.light}"/>`,
    zhen: `<path d="M15 2 L 19 10 L 28 11 L 21 17 L 23 27 L 15 22 L 7 27 L 9 17 L 2 11 L 11 10 Z" fill="${c.frame}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="15" cy="15" r="3" fill="#ff5a6a" stroke="${INK}" stroke-width="1.2"/>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 30 30">${shape[t]}</svg>`;
}

export function manaOrb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" viewBox="0 0 110 110">
<defs>
  <radialGradient id="o" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#c8f4ff"/><stop offset="0.4" stop-color="#3fa6e8"/><stop offset="1" stop-color="#162a6e"/></radialGradient>
  <radialGradient id="h" cx="0.5" cy="0.5" r="0.5"><stop offset="0.6" stop-color="#5fd8ff" stop-opacity="0.45"/><stop offset="1" stop-color="#5fd8ff" stop-opacity="0"/></radialGradient>
</defs>
<circle cx="55" cy="55" r="54" fill="url(#h)"/>
<circle cx="55" cy="55" r="40" fill="#1a1428" stroke="${INK}" stroke-width="5"/>
<circle cx="55" cy="55" r="36" fill="url(#o)"/>
<path d="M30 52 C 34 34, 52 24, 70 28" stroke="#ffffff" stroke-opacity="0.65" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M28 70 C 40 84, 64 88, 80 74" stroke="#0e1a4a" stroke-opacity="0.5" stroke-width="4" fill="none" stroke-linecap="round"/>
<g fill="#c9952f" stroke="${INK}" stroke-width="2.5">
  <path d="M55 8 L 61 18 L 55 22 L 49 18 Z"/><path d="M55 102 L 61 92 L 55 88 L 49 92 Z"/>
  <path d="M8 55 L 18 49 L 22 55 L 18 61 Z"/><path d="M102 55 L 92 49 L 88 55 L 92 61 Z"/>
</g>
</svg>`;
}

// ---------- 意图图标 ----------

export function intentIcon(kind: 'attack' | 'heavy' | 'defend' | 'heal'): string {
  const body: Record<string, string> = {
    attack: `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
      <path d="M10 34 L 30 8 L 36 10 L 34 16 L 14 38 Z" fill="#e8e2d0"/>
      <path d="M8 30 L 18 40 M 6 36 L 12 42" stroke-width="4"/>
      <path d="M30 8 L 36 10 L 34 16 Z" fill="#ffffff"/></g>
      <path d="M22 4 C 30 10, 38 18, 40 28" stroke="#ff6a5a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
    heavy: `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
      <path d="M8 14 L 30 10 L 36 30 L 18 38 L 6 30 Z" fill="#a39c92"/>
      <path d="M8 14 L 30 10 L 32 16 L 10 20 Z" fill="#d2cbbf"/></g>
      <path d="M14 26 L 22 24 L 28 28" stroke="#ffae45" stroke-width="2.5" fill="none"/>
      <g stroke="#ff6a5a" stroke-width="2.5" stroke-linecap="round"><path d="M36 6 L 40 2"/><path d="M38 12 L 43 10"/></g>`,
    defend: `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
      <path d="M22 4 L 38 10 C 38 26, 32 36, 22 42 C 12 36, 6 26, 6 10 Z" fill="#7aa0c8"/>
      <path d="M22 9 L 33 13 C 33 25, 29 32, 22 36 Z" fill="#a9cbe8" stroke="none"/>
      <path d="M22 4 L 38 10 C 38 26, 32 36, 22 42 C 12 36, 6 26, 6 10 Z" fill="none"/></g>`,
    heal: `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
      <path d="M22 40 C 8 30, 4 22, 6 14 C 8 6, 18 4, 22 12 C 26 4, 36 6, 38 14 C 40 22, 36 30, 22 40 Z" fill="#7ad86a"/>
      <path d="M19 16 L 25 16 L 25 20 L 29 20 L 29 26 L 25 26 L 25 30 L 19 30 L 19 26 L 15 26 L 15 20 L 19 20 Z" fill="#effff0" stroke-width="2"/></g>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">${body[kind]}</svg>`;
}

export function statIcon(kind: 'heart' | 'armor' | 'book' | 'noheal' | 'para'): string {
  const b: Record<string, string> = {
    heart: `<path d="M12 21 C 4 15, 2 10, 3 7 C 4 3, 9 2, 12 6 C 15 2, 20 3, 21 7 C 22 10, 20 15, 12 21 Z" fill="#e0454a" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M6 8 C 7 6, 9 5, 10 6" stroke="#ffb0a8" stroke-width="1.6" fill="none"/>`,
    armor: `<path d="M12 2 L 21 5 C 21 14, 18 19, 12 22 C 6 19, 3 14, 3 5 Z" fill="#7aa0c8" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 5 L 18 7 C 18 13, 16 17, 12 19 Z" fill="#b9d6f0"/>`,
    book: `<path d="M3 5 L 11 4 L 12 6 L 13 4 L 21 5 L 21 19 L 13 18 L 12 20 L 11 18 L 3 19 Z" fill="#c9952f" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M12 6 L 12 20" stroke="${INK}" stroke-width="1.5"/>`,
    noheal: `<circle cx="12" cy="12" r="9" fill="#5a1a24" stroke="${INK}" stroke-width="2.2"/><path d="M10 7 L 14 7 L 14 10 L 17 10 L 17 14 L 14 14 L 14 17 L 10 17 L 10 14 L 7 14 L 7 10 L 10 10 Z" fill="#7ad86a"/><path d="M5 19 L 19 5" stroke="#ff8a2a" stroke-width="3"/>`,
    para: `<circle cx="12" cy="12" r="9" fill="#2a2a5a" stroke="${INK}" stroke-width="2.2"/><path d="M13 4 L 8 13 L 12 13 L 10 20 L 16 10 L 12 10 Z" fill="#ffe66b"/>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">${b[kind]}</svg>`;
}

// ---------- 特效 ----------

export function fxArrow(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="36" viewBox="0 0 120 36">
<path d="M0 18 C 30 6, 60 10, 86 14 L 86 22 C 60 26, 30 30, 0 18 Z" fill="#ff7a2a" opacity="0.75"/>
<path d="M20 18 C 40 12, 64 14, 86 16 L 86 20 C 64 22, 40 24, 20 18 Z" fill="#ffe27a"/>
<path d="M60 18 L 100 18" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
<path d="M60 18 L 100 18" stroke="#8a5d3b" stroke-width="3" stroke-linecap="round"/>
<path d="M96 8 L 118 18 L 96 28 Z" fill="#fff1b0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
</svg>`;
}

export function fxOrb(c1: string, c2: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
<defs><radialGradient id="g" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="${c2}"/><stop offset="0.7" stop-color="${c1}" stop-opacity="0.8"/><stop offset="1" stop-color="${c1}" stop-opacity="0"/></radialGradient></defs>
<circle cx="32" cy="32" r="32" fill="url(#g)"/></svg>`;
}

export function fxShield(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="170" viewBox="0 0 150 170">
<defs><radialGradient id="g" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stop-color="#e6f6ff" stop-opacity="0.75"/><stop offset="1" stop-color="#5fa8e8" stop-opacity="0.25"/></radialGradient></defs>
<path d="M75 6 L 140 30 C 140 96, 118 140, 75 164 C 32 140, 10 96, 10 30 Z" fill="url(#g)" stroke="#d8f0ff" stroke-width="5" stroke-linejoin="round"/>
<path d="M75 22 L 124 40 C 124 92, 106 126, 75 146" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="3"/>
<g stroke="#a9d8ff" stroke-opacity="0.6" stroke-width="2" fill="none"><path d="M40 60 L 75 46 L 110 60 L 110 96 L 75 110 L 40 96 Z"/></g>
</svg>`;
}

export function fxChain(): string {
  let links = '';
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2;
    const x = 120 + Math.cos(a) * 104;
    const y = 50 + Math.sin(a) * 34;
    const rot = (a * 180) / Math.PI + 90;
    links += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="9" ry="5" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="none" stroke="${INK}" stroke-width="6"/>
<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="9" ry="5" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="none" stroke="#ff9a3a" stroke-width="3"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="100" viewBox="0 0 240 100">${links}
<g stroke="${INK}" stroke-width="3"><rect x="106" y="70" width="28" height="24" rx="3" fill="#c9952f"/><circle cx="120" cy="82" r="4" fill="${INK}"/></g></svg>`;
}

export function fxSpark(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
<path d="M40 2 L 47 32 L 78 40 L 47 48 L 40 78 L 33 48 L 2 40 L 33 32 Z" fill="#fff6d0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<path d="M40 14 L 44 36 L 66 40 L 44 44 L 40 66 L 36 44 L 14 40 L 36 36 Z" fill="#ffffff"/></svg>`;
}

export function fxSlash(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
<g stroke-linecap="round" fill="none">
<path d="M20 30 C 70 60, 110 100, 140 140" stroke="${INK}" stroke-width="14"/>
<path d="M20 30 C 70 60, 110 100, 140 140" stroke="#ffffff" stroke-width="7"/>
<path d="M50 14 C 90 50, 120 86, 150 110" stroke="${INK}" stroke-width="10"/>
<path d="M50 14 C 90 50, 120 86, 150 110" stroke="#ffd0c8" stroke-width="4"/>
</g></svg>`;
}
