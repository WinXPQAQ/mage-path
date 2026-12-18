import type { Beat } from '../game/types'
import { statIcon } from './art/assets'
import { glyphIcon } from './art/glyphs'
import { esc, svgImg } from './cardViews'
import { tip } from './spellFace'
import './vitalsBars.css'

export interface VitalsInput {
  hp: number
  maxHp: number
  shield: number
  initialShield?: number
  block: number
  forecast?: { hp: number; shield: number; block?: number }
  compactPreview?: { hp: number; shield: number; block?: number; active?: boolean }
  timeline?: readonly Beat[]
  practice?: boolean
  hasIncomingAttack?: boolean
  playing?: boolean
}

export interface VitalsTraceStep {
  actor: string
  action: string
  summary: string
  shieldGate?: boolean
}

export interface VitalsTrace {
  hp: number
  maxHp: number
  fHp: number
  shield: number
  initialShield: number
  scaleMax: number
  fShield: number
  shieldOverflow: number
  fShieldOverflow: number
  block: number
  fBlock: number
  blockPeak: number
  shieldPeak: number
  shieldMin: number
  showBlockBadge: boolean
  blockLabel: string
  shieldNetZeroWave: boolean
  shieldGateBeat?: VitalsTraceStep
  l4AllBlocked: boolean
  steps: VitalsTraceStep[]
}

export function analyzeVitalsTrace(input: VitalsInput): VitalsTrace {
  const hp = Math.max(0, input.hp)
  const maxHp = Math.max(1, input.maxHp)
  const shield = Math.max(0, input.shield)
  const initialShield = Math.max(0, input.initialShield ?? shield)
  const block = Math.max(0, input.block)
  const forecast = input.playing ? undefined : input.forecast
  const fHp = forecast ? Math.max(0, forecast.hp) : hp
  const fShield = forecast ? Math.max(0, forecast.shield) : shield
  const fBlock = forecast?.block !== undefined ? Math.max(0, forecast.block) : block

  // Scale denominator: use initialShield when > 0; fallback to max(10, shield, fShield) so shield=0 never divides by 0
  const scaleMax = initialShield > 0 ? initialShield : Math.max(10, shield, fShield)
  const shieldOverflow = initialShield > 0 && shield > initialShield ? shield - initialShield : 0
  const fShieldOverflow = initialShield > 0 && fShield > initialShield ? fShield - initialShield : 0

  let blockPeak = Math.max(block, fBlock)
  let shieldPeak = Math.max(shield, fShield)
  let shieldMin = Math.min(shield, fShield)
  let shieldGateBeat: VitalsTraceStep | undefined
  let anyEnemyAttackDamagedPlayer = false
  let sawEnemyAttack = false
  const steps: VitalsTraceStep[] = []

  const shieldName = input.practice ? '练习盾' : '魔盾'
  const HIT_CIRCLES = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩']

  if (!input.playing && input.timeline?.length) {
    for (const beat of input.timeline) {
      const bef = beat.before
      const aft = beat.after
      if (!bef || !aft) continue
      blockPeak = Math.max(blockPeak, bef.block, aft.block)
      shieldPeak = Math.max(shieldPeak, bef.shield, aft.shield)
      shieldMin = Math.min(shieldMin, bef.shield, aft.shield)

      const isEnemyHit = beat.side === 'enemy' && (beat.actionKind === 'attack' || aft.block < bef.block || aft.shield < bef.shield || aft.hp < bef.hp)
      if (isEnemyHit) {
        sawEnemyAttack = true
        if (aft.shield < bef.shield || aft.hp < bef.hp) anyEnemyAttackDamagedPlayer = true
      }

      if (beat.playerHitSteps && beat.playerHitSteps.length > 1) {
        for (const h of beat.playerHitSteps) {
          blockPeak = Math.max(blockPeak, h.beforeBlock, h.afterBlock)
          shieldPeak = Math.max(shieldPeak, h.beforeShield, h.afterShield)
          shieldMin = Math.min(shieldMin, h.beforeShield, h.afterShield)
          const hParts: string[] = []
          if (h.afterBlock !== h.beforeBlock) hParts.push(`格挡 ${h.beforeBlock}→${h.afterBlock}`)
          if (h.afterShield !== h.beforeShield) hParts.push(`${shieldName} ${h.beforeShield}→${h.afterShield}`)
          if (h.afterHp !== h.beforeHp) hParts.push(`生命 ${h.beforeHp}→${h.afterHp}`)
          if (!hParts.length) continue
          const step: VitalsTraceStep = {
            actor: beat.actor,
            action: `${beat.name}${HIT_CIRCLES[h.hitIndex] ?? `(${h.hitIndex + 1})`}`,
            summary: hParts.join('，') + (h.shieldGate ? '（盾门）' : ''),
            shieldGate: h.shieldGate,
          }
          steps.push(step)
          if (h.shieldGate && !shieldGateBeat) shieldGateBeat = step
        }
        continue
      }

      const gate =
        Boolean(beat.playerHitSteps?.[0]?.shieldGate) ||
        (bef.shield > 0 && aft.shield === 0 && aft.hp < bef.hp)
      const parts: string[] = []
      if (aft.block !== bef.block) parts.push(`格挡 ${bef.block}→${aft.block}`)
      if (aft.shield !== bef.shield) parts.push(`${shieldName} ${bef.shield}→${aft.shield}`)
      if (aft.hp !== bef.hp) parts.push(`生命 ${bef.hp}→${aft.hp}`)
      if (parts.length) {
        const step: VitalsTraceStep = {
          actor: beat.actor,
          action: beat.name,
          summary: parts.join('，') + (gate ? '（触发护盾门）' : ''),
          shieldGate: gate,
        }
        steps.push(step)
        if (gate && !shieldGateBeat) shieldGateBeat = step
      }
    }
  }

  const showBlockBadge = block > 0 || fBlock > 0 || blockPeak > 0
  let blockLabel = String(block)
  if (forecast) {
    if (block === 0 && fBlock === 0 && blockPeak > 0) {
      blockLabel = `0→${blockPeak}→0`
    } else if (blockPeak > Math.max(block, fBlock)) {
      blockLabel = `${block}→${blockPeak}→${fBlock}`
    } else if (fBlock !== block) {
      blockLabel = `${block}→${fBlock}`
    }
  }

  const shieldNetZeroWave =
    Boolean(forecast) && fShield === shield && (shieldPeak > shield || shieldMin < shield)

  const l4AllBlocked = Boolean(
    input.practice &&
      !input.playing &&
      input.hasIncomingAttack &&
      forecast &&
      fShield >= shield &&
      shieldMin >= shield &&
      !anyEnemyAttackDamagedPlayer &&
      (blockPeak > 0 || sawEnemyAttack),
  )

  return {
    hp,
    maxHp,
    fHp,
    shield,
    initialShield,
    scaleMax,
    fShield,
    shieldOverflow,
    fShieldOverflow,
    block,
    fBlock,
    blockPeak,
    shieldPeak,
    shieldMin,
    showBlockBadge,
    blockLabel,
    shieldNetZeroWave,
    shieldGateBeat,
    l4AllBlocked,
    steps,
  }
}

const pct = (n: number, d: number) => Math.max(0, Math.min(100, (100 * n) / Math.max(1, d)))

export function vitalsBarsHtml(input: VitalsInput): string {
  const cp = !input.playing && input.compactPreview?.active ? input.compactPreview : undefined
  const baseF = !input.playing ? input.forecast : undefined
  const cpHpDiff = Boolean(cp && baseF && cp.hp !== baseF.hp)
  const cpShDiff = Boolean(cp && baseF && cp.shield !== baseF.shield)
  const effectiveInput: VitalsInput =
    cp && baseF && (cpHpDiff || cpShDiff)
      ? {
          ...input,
          forecast: {
            ...baseF,
            hp: cp.hp,
            shield: cp.shield,
            block: cp.block ?? baseF.block,
          },
        }
      : input
  const tr = analyzeVitalsTrace(effectiveInput)
  const hasForecast = !input.playing && Boolean(effectiveInput.forecast)

  // HP segments
  const hpNowPct = pct(tr.hp, tr.maxHp)
  const hpEndPct = pct(tr.fHp, tr.maxHp)
  const hpKeepPct = Math.min(hpNowPct, hpEndPct)
  const hpLossLeft = hpEndPct
  const hpLossW = Math.max(0, hpNowPct - hpEndPct)
  const hpGainLeft = hpNowPct
  const hpGainW = Math.max(0, hpEndPct - hpNowPct)

  // Shield segments (clamped at 100% visually, overflow highlighted without fake cap)
  const shNowPct = pct(tr.shield, tr.scaleMax)
  const shEndPct = pct(tr.fShield, tr.scaleMax)
  const shKeepPct = Math.min(shNowPct, shEndPct)
  const shLossLeft = shEndPct
  const shLossW = Math.max(0, shNowPct - shEndPct)
  const shGainLeft = shNowPct
  const shGainW = Math.max(0, shEndPct - shNowPct)
  const shOverflow = tr.shieldOverflow > 0 || tr.fShieldOverflow > 0

  const hpVal =
    hasForecast && tr.fHp !== tr.hp
      ? `${tr.hp}<b class="${tr.fHp > tr.hp ? 'gain' : 'loss'}">→${tr.fHp}</b><small>/${tr.maxHp}</small>`
      : `${tr.hp}<small>/${tr.maxHp}</small>`

  const shDelta =
    hasForecast && tr.fShield !== tr.shield
      ? `<b class="${tr.fShield > tr.shield ? 'gain' : 'loss'}">→${tr.fShield}</b>`
      : tr.shieldNetZeroWave
        ? `<b class="wave" aria-label="本轮魔盾先增后抵">↻${tr.shieldPeak > tr.shield ? tr.shieldPeak : tr.shieldMin}</b>`
        : ''

  const shOverflowTag =
    tr.fShieldOverflow > 0 && tr.fShield !== tr.shield
      ? `<i class="vb-over-tag">+${tr.fShieldOverflow}</i>`
      : tr.shieldOverflow > 0
        ? `<i class="vb-over-tag">+${tr.shieldOverflow}</i>`
        : ''

  const tipSummary = [
    input.practice ? '练习防御' : '生命与魔盾',
    `防御顺序：格挡 → ${input.practice ? '练习盾' : '魔盾'} → 生命`,
    `生命 ${tr.hp}/${tr.maxHp}${hasForecast && tr.fHp !== tr.hp ? ` → ${tr.fHp}` : ''}`,
    `${input.practice ? '练习盾' : '魔盾'} ${tr.shield}${hasForecast && tr.fShield !== tr.shield ? ` → ${tr.fShield}` : tr.shieldNetZeroWave ? `（途经 ${tr.shieldPeak > tr.shield ? tr.shieldPeak : tr.shieldMin}）` : ''}`,
    tr.showBlockBadge ? `格挡 ${tr.blockLabel}` : '',
    tr.shieldGateBeat ? '本轮触发护盾门（破盾单段只扣 1 生命）' : tr.shield > 0 ? '正魔盾破盾单段仅扣 1 血（护盾门）' : '',
    '点击展开逐拍结算顺序',
  ]
    .filter(Boolean)
    .join('｜')

  const ariaLabel = `${input.practice ? '练习盾' : '生命与魔盾'}：生命 ${tr.hp}/${tr.maxHp}${hasForecast && tr.fHp !== tr.hp ? ' 预计 ' + tr.fHp : ''}，${input.practice ? '练习盾' : '魔盾'} ${tr.shield}${hasForecast && tr.fShield !== tr.shield ? ' 预计 ' + tr.fShield : ''}${tr.showBlockBadge ? '，格挡 ' + tr.blockLabel : ''}`

  const popSteps = tr.steps.length
    ? `<ol class="vb-steps">${tr.steps
        .map(
          (s) =>
            `<li${s.shieldGate ? ' class="gate"' : ''}><b>${esc(s.action)}</b><span>${esc(s.summary)}</span></li>`,
        )
        .join('')}</ol>`
    : `<p class="vb-empty">当前队列暂无防御变动。</p>`

  const hpCompactTag = cpHpDiff
    ? `<u class="vb-compact-tag${cp!.hp < baseF!.hp ? ' drop' : ''}" data-compact-hp="${cp!.hp}">前移后 ${cp!.hp}</u>`
    : ''
  const shCompactTag = cpShDiff
    ? `<u class="vb-compact-tag${cp!.shield < baseF!.shield ? ' drop' : ''}" data-compact-shield="${cp!.shield}">前移后 ${cp!.shield}</u>`
    : ''

  return `<div class="vb-wrap${input.practice ? ' vb-practice' : ''}${cpHpDiff || cpShDiff ? ' vb-compact-armed' : ''}" data-vb-root>
    <button type="button" class="vb-trigger" data-vb-toggle aria-expanded="false" aria-label="${esc(ariaLabel)}" ${tip(tipSummary)}>
      <span class="vb-bar vb-hp${tr.shieldGateBeat ? ' has-gate' : ''}${cpHpDiff ? ' vb-compact-shift' : ''}">
        <i class="vb-fill" style="width:${hpKeepPct.toFixed(1)}%"></i>
        ${hpLossW > 0 ? `<i class="vb-loss" style="left:${hpLossLeft.toFixed(1)}%;width:${hpLossW.toFixed(1)}%"></i>` : ''}
        ${hpGainW > 0 ? `<i class="vb-gain" style="left:${hpGainLeft.toFixed(1)}%;width:${hpGainW.toFixed(1)}%"></i>` : ''}
        <span class="vb-text">${svgImg('field-heart', () => statIcon('heart'), 'sf-icon')}<em>${hpVal}</em>${hpCompactTag || (tr.shieldGateBeat ? '<u class="vb-gate-tag">盾门</u>' : '')}</span>
      </span>
      <span class="vb-bar vb-sh${shOverflow ? ' vb-over' : ''}${tr.shield === 0 && tr.fShield === 0 ? ' vb-zero' : ''}${cpShDiff ? ' vb-compact-shift' : ''}">
        <i class="vb-fill" style="width:${shKeepPct.toFixed(1)}%"></i>
        ${shLossW > 0 ? `<i class="vb-loss" style="left:${shLossLeft.toFixed(1)}%;width:${shLossW.toFixed(1)}%"></i>` : ''}
        ${shGainW > 0 ? `<i class="vb-gain" style="left:${shGainLeft.toFixed(1)}%;width:${shGainW.toFixed(1)}%"></i>` : ''}
        <span class="vb-text">${glyphIcon('shield')}${input.practice ? '<u class="vb-ptag">练</u>' : ''}<em>${tr.shield}${shDelta}</em>${shCompactTag || shOverflowTag}${!shCompactTag && tr.l4AllBlocked ? `<u class="vb-ok-tag">${input.playing ? '已全挡' : '可全挡'}</u>` : ''}</span>
      </span>
      ${
        tr.showBlockBadge
          ? `<span class="vb-block-pill">${glyphIcon('block')}<b>格挡 ${esc(tr.blockLabel)}</b></span>`
          : ''
      }
    </button>
    <div class="vb-pop" role="region" aria-label="防御结算顺序" hidden>
      <div class="vb-pop-head">
        <strong>格挡 → ${input.practice ? '练习盾' : '魔盾'} → 生命</strong>
        <small>${tr.shield > 0 ? '护盾门：有盾破盾单段只扣 1 血' : '当前无护盾，伤害直扣生命'}</small>
      </div>
      ${popSteps}
    </div>
  </div>`
}
