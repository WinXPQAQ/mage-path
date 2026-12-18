import { cssArt, academyArt, BITMAP_CARDS, BITMAP_TUTORIAL_BACKDROP } from './art/bitmapManifest'
import { glyphIcon } from './art/glyphs'
import { art, dedupTokens, effects, essentials, glyphRow, glyphTip, needsExtraEffectText, rim, stamp, tip } from './spellFace'
import { conciseEffect } from './phase2'
import { esc } from './cardViews'
import type { GameView, CardView } from '../game/types'
import './academy.css'

const button = (action: string, title: string, disabled = false) =>
  `<button class="ac-go" data-action="${action}" ${disabled ? 'aria-disabled="true" data-tip="首窗缺少反制｜将法术反制移到前三张"' : ''}>${title}</button>`
const tiles = (
  c: CardView,
  action = '',
  style = '',
  sourceBadge = '',
  sourceTone: 'book' | 'mentor' = 'mentor',
  opts?: { showPages?: boolean; lootPreview?: boolean },
) => {
  const tokens = dedupTokens(effects(c))
  const faceTokens = essentials(c, tokens, 10)
  const costStr = c.cost < 0 ? '?' : String(c.cost)
  const shortText = conciseEffect(c, 18)
  const tipNote = needsExtraEffectText(c, tokens) ? shortText : ''
  const isSlot = action.startsWith('slot:')
  const previewAttrs =
    opts?.lootPreview && action
      ? ` data-loot-preview="${esc(action)}" data-loot-name="${esc(c.name)}" data-loot-meta="${esc(`${c.tier} · ${costStr} 费 · ${c.pages} 页`)}" data-loot-effect="${esc(shortText)}" aria-pressed="false"`
      : action
        ? ` data-action="${esc(action)}"`
        : ''
  const priceHtml = `<span class="ac-price" ${tip(`魔力｜${costStr} 费`)}>${costStr}</span>`
  const pagesHtml = opts?.showPages
    ? `<span class="ac-pages" ${tip(`页数｜占 ${c.pages} 页`)}>${glyphIcon('page', 'ac-pg-ic')}${c.pages}页</span>`
    : ''
  return `<button type="button" class="ac-card ${style}" data-el="${c.element}" data-rank="${c.tier}" aria-label="${esc(c.name + ' · ' + c.tier + '，' + costStr + ' 费，' + c.pages + ' 页，' + shortText)}"${previewAttrs} ${glyphTip(c.name + ' · ' + c.tier, tokens, tipNote)}>
    ${art(c.baseName)}${rim(c)}${stamp(c.tier, c.baseName)}${priceHtml}${isSlot ? `<span class="ac-index">${Number(action.slice(5)) + 1}</span>` : ''}${sourceBadge ? `<span class="ac-src-badge ${sourceTone}" aria-label="来源：${esc(sourceBadge)}">${esc(sourceBadge)}</span>` : ''}${pagesHtml}<b>${esc(c.name)}</b>${glyphRow(faceTokens, 2)}</button>`
}

function capacityBar(pages: CardView[], cap: number, delta: number, placed: boolean) {
  const used = pages.reduce((n, p) => n + p.pages, 0)
  const projected = placed ? used + delta : used
  const basePct = Math.min(100, (used / Math.max(1, cap)) * 100)
  const extraPct = placed && delta > 0 ? Math.min(100 - basePct, (delta / Math.max(1, cap)) * 100) : 0
  return `<div class="ac-cap" ${tip('法术书容量｜精炼会把材料融进主体，页数随之增加，超出容量时无法全部装入书内。')}>
    <span>全书</span>
    <span class="ac-cap-bar"><i style="width:${basePct.toFixed(1)}%"></i>${extraPct > 0 ? `<em style="left:${basePct.toFixed(1)}%;width:${extraPct.toFixed(1)}%"></em>` : ''}</span>
    <b>${placed && delta !== 0 ? `${used}/${cap}→${projected}/${cap}` : `${used}/${cap}`} 页</b>
  </div>`
}

function fusionStats(before: CardView, after: CardView) {
  const dmg = (c: CardView) => c.effectTokens.find((t) => t.icon === 'dmg')?.value
  const change = (icon: string, explain: string, label: string, start: unknown, end: unknown) =>
    `<span ${tip(explain)} tabindex="0">${icon}<small class="ac-stat-lbl">${esc(label)}</small>${esc(start)}<em>→</em><b>${esc(end)}</b></span>`
  const spell =
    before.baseName === after.baseName
      ? change(glyphIcon('dmg'), '基础伤害｜同名精炼提高法术威力。', '伤害', dmg(before), dmg(after))
      : change('', '配方创造｜异系组合炼成全新法术。', '成品', before.name, after.name)
  const pageStat = change(glyphIcon('page'), '单牌页数｜融合后该牌占用的页数。', '单牌', `${before.pages}页`, `${after.pages}页`)
  return `<div class="ac-next ac-stats">${spell}${pageStat}</div>`
}
const seals: [CardView['tier'], string][] = [
  ['咒', '同一张可以反复用'],
  ['术', '每张每回合一次'],
  ['式', '每回合共用一次'],
  ['阵', '通常一场只开一个'],
]
export function academyScreen(v: GameView) {
  const a = v.academy!,
    n = a.lesson
  const chapter = n < 6 ? 'Ⅰ　理论联系实际' : n < 9 ? 'Ⅱ　第一次实战' : 'Ⅲ　毕业前摸底'
  const frame = (
    title: string,
    sub: string,
    body: string,
    foot = '',
  ) => `<article class="ac ${a.scene} ${a.wrong ? 'wrong' : ''}" ><img class="ac-back" alt="" draggable="false" src="${esc(n === 8 ? academyArt.desk : n < 6 || a.scene === 'pass' ? academyArt.hall : BITMAP_TUTORIAL_BACKDROP.url)}">
    <div class="ac-guide ${n === 10 ? 'exam' : ''}" style="--mentor:url(${cssArt(academyArt.mentor)})"></div><div class="ac-inner"><button class="ac-home" data-action="title" aria-label="保存并返回标题" data-tip="保存并返回标题">⌂</button><small>✧　${chapter}　✧</small><h1>${title}</h1>
    <div class="ac-sub" aria-live="polite">${sub}</div>
    <div class="ac-cards">${body}</div><footer>${foot}</footer></div></article>`
  switch (a.scene) {
    case 'review':
      return frame(
        '四枚法印',
        '首窗先出前三张，通常把「阵」或「反制」排进去。',
        seals.map(([t, desc]) => `<div class="ac-seal">${stamp(t)}<span>${desc}</span></div>`).join(''),
        '<div class="ac-example" data-tip="例子｜前三张构成首窗。阵放第三张，第一回合就能展开。">' +
          ['火焰箭', '火球', '源魔永恒阵', '寒冰锥', '霜雾护壁']
            .map(
              (name, i) =>
                '<img class="' +
                (i < 3 ? 'lit' : '') +
                '" src="' +
                esc(BITMAP_CARDS[name]) +
                '" alt="' +
                name +
                '">',
            )
            .join('') +
          '</div>' +
          button('prepare', '走出训练场 →'),
      )
    case 'sort': {
      const thermalInFirst3 = a.pages.slice(0, 3).some((p) => p.baseName === '热冲击')
      const counterInFirst2 = a.pages.slice(0, 2).some((p) => p.baseName === '法术反制')
      const recommendCounter = n === 10 && Boolean(a.l10Failed) && !counterInFirst2
      const title =
        n === 6
          ? '把法术反制放进首窗'
          : n === 9
            ? '双敌演练 · 调整书序'
            : '毕业考核 · 最后一道题'
      const sub =
        a.pick !== undefined
          ? '再点另一张，交换书序。'
          : n === 6
            ? a.wrong
              ? '拖动或点选交换，把「法术反制」换进金色首窗。'
              : '排好了。开战后不能改书序，出发吧。'
            : n === 9
              ? thermalInFirst3
                ? '先解决哪只，你定。排好首窗三张开战。'
                : '建议把「热冲击」换进金色首窗，首轮就能用。'
              : recommendCounter
                ? '监考魔像首轮会放爆裂火球——建议把「法术反制」排进前两位。'
                : '「这次，我不提示你。」拖动或点选排好首窗，上场。'
      const cardTile = (c: CardView, i: number) =>
        tiles(
          c,
          c.id,
          (i < 3 ? 'lit' : 'dim') +
            (i === a.pick ? ' picked' : '') +
            (recommendCounter && c.baseName === '法术反制' ? ' rec-pick' : ''),
        )
      const firstWindow = `<div class="ac-win-frame" aria-label="首窗前三张"><span class="ac-win-tag">首窗</span><div class="ac-win-cards">${a.pages
        .slice(0, 3)
        .map((c, i) => cardTile(c, i))
        .join('')}</div></div>`
      const restCards = a.pages
        .slice(3)
        .map((c, i) => cardTile(c, i + 3))
        .join('')
      return frame(
        title,
        sub,
        firstWindow + (restCards ? `<div class="ac-rest-cards">${restCards}</div>` : ''),
        `<div class="ac-next ac-order" data-tip="下一窗｜每回合前进三格，翻到书尾从头继续" tabindex="0">下一窗　${[3, 4, 0].map((i) => `<span>${art(a.pages[i].baseName)}${i + 1}</span>`).join(' › ')}</div>` +
          button('fight', '开始实战', !!a.wrong),
      )
    }
    case 'loot':
      return frame(
        '挑一张带走',
        '火系魔物偏爱掉火牌。点选预览效果，再收入藏卷。',
        v.choices.map((c) => tiles(c.card!, c.id, '', '', 'mentor', { showPages: true, lootPreview: true })).join(''),
        `<div class="loot-preview-bar ac-loot-bar" data-loot-bar>
          <div class="lp-info"><strong data-lp-name>点一张牌预览效果</strong><small data-lp-meta></small><p data-lp-effect>选定后再收入藏卷</p></div>
          <button type="button" class="ac-go lp-confirm" data-loot-confirm aria-disabled="true">收进藏卷 →</button>
        </div>` +
          '<div class="ac-pouch" data-loot-pouch aria-label="藏卷"><i>✦</i> 藏卷 · 备用牌库，书房可换装或融合</div>',
      )
    case 'forge': {
      const second = !!a.experiment
      const usedNow = a.pages.reduce((sum, p) => sum + p.pages, 0)
      const deltaPages = a.subject && a.product ? a.product.pages - a.subject.pages : 0
      const cap = v.stats.memory
      const lootName = a.pickedLootName || '战利品'
      const sub = second
        ? a.materialPlaced
          ? '异系配方，炼出新法术「热冲击」，页数不变。'
          : '冰与火撞在一起会怎样？把寒冰锥融进火球。'
        : a.materialPlaced
          ? '同名精炼：威力拔高，书页也会变厚。'
          : `「${esc(lootName)}」收进藏卷了。把我给的火焰箭融进书里那张。`
      return frame(
        second ? '融合② · 配方创造' : '融合① · 同名精炼',
        sub,
        tiles(a.subject!, '', '', '书中', 'book') +
          '<em>＋</em>' +
          tiles(
            a.ingredient!,
            a.materialPlaced ? '' : 'place',
            a.materialPlaced ? 'lit' : 'ingredient',
            '导师提供',
            'mentor',
          ) +
          '<em>→</em>' +
          (a.materialPlaced ? tiles(a.product!, '', 'lit') : '<div class="ac-empty">？</div>'),
        capacityBar(a.pages, cap, deltaPages, !!a.materialPlaced) +
          (!a.materialPlaced
            ? `<div class="ac-forge-place">${button('place', '放入材料')}</div>`
            : `<div class="ac-forge-preview">${fusionStats(a.subject!, a.product!)}</div><div class="ac-forge-confirm">${button('combine', '确认融合')}</div>`),
      )
    }
    case 'result': {
      return frame(
        a.experiment ? '创造完成' : '精炼完成',
        a.experiment
          ? '<span class="ac-thesis-quote">「这个倒是可以写篇论文。」</span><span class="ac-result-note">温差越远伤越高、打完归零 · 魔力之地可自由融合</span>'
          : '还是火焰箭，更狠，也多占一页。再试下一种。',
        tiles(a.product!, '', 'lit'),
        button('next', a.experiment ? '前往双敌演练 →' : '再试一次融合 →'),
      )
    }
    case 'retry':
      return frame(
        '再试一次',
        n >= 6 && a.canRestartRound
          ? '「研究嘛，哪有一次就成功的。」重排这一回合，或调调书序再来。'
          : '「研究嘛，哪有一次就成功的。」调调书序再来吧。',
        '<strong>↻</strong>',
        n >= 6 && a.canRestartRound
          ? `<div class="ac-retry-acts">${button('restartRound', '重排本回合')}${button('retry', '重新整备')}</div>`
          : button('retry', '重新整备'),
      )
    case 'pass': {
      const totalPages = a.pages.reduce((sum, p) => sum + p.pages, 0)
      return frame(
        '考核合格',
        `「那我的论文……」「带好这本 ${a.pages.length} 张（${totalPages} 页）书，去收集素材吧。」`,
        `<div class="ac-pass-wrap"><div class="ac-pass-deck">${a.pages.map((c) => tiles(c, '', 'lit pass-card')).join('')}</div><strong class="ac-pass-seal">合格</strong></div>`,
        button('graduate', '选赠礼 →'),
      )
    }
    default:
      return ''
  }
}
