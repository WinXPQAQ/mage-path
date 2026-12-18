import type { BattleView, Beat, CardToken, EnemyIntentView } from '../game/types'
import { intentArt } from './art/cardFace'
import { physicalIcon } from './art/glyphs'
import { esc, svgImg } from './cardViews'
import { art, effects, essentials, glyphTip, glyphRow, stamp, tip } from './spellFace'
import { aoeFanBadge, monsterHeadArt, unitBadge, unitBadgeLabel } from './unitBadge'
import { queueDiscoveryHintHtml } from './queueControls'

function playerCard(b: BattleView, n: number, i: number, slotIdx: number, beat?: Beat) {
  const q = b.queue[i]
  const c = b.hand.find((c) => c.uid === q.uid) ?? b.bookPages?.find((c) => c.uid === q.uid)
  const missed = q.baseName === '法术反制' && !beat?.queueEffects?.some((e) => e.kind === 'cancel')
  const tokens = (c ? effects(c, b, beat) : []).map((t) =>
    missed && t.icon === 'counter' ? { ...t, value: '0', tip: '出手太晚，目标没有待施放的法术。' } : t,
  )
  const visible = c ? essentials(c, tokens, n || 10) : []
  const target = beat?.retargetedFrom !== undefined ? (beat.targetIndices?.[0] ?? q.targetIndex) : q.targetIndex
  const self = beat?.targetSide === 'field' || beat?.targetSide === 'player'
  const isAll = beat?.targetSide === 'all_enemies'
  const multi = (n === 9 && b.enemies.filter((e) => !e.defeated).length > 1) || (!n && b.enemies.length > 1)
  const retargeted = !self && !isAll && beat?.retargetedFrom !== undefined && beat.retargetedFrom !== target
  const origName = retargeted ? (b.enemies[beat!.retargetedFrom!]?.label ?? '') : ''
  const to = self
    ? '自己'
    : isAll
      ? '全体'
      : n && n < 6
        ? '嫩芽召唤灵'
        : (b.enemies[target]?.label ?? q.targetName)
  const retargetNote = retargeted
    ? `原目标 ${unitBadgeLabel(beat!.retargetedFrom!)} ${origName} 已预计倒下，自动转向 ${unitBadgeLabel(target)} ${to}。`
    : ''
  const interceptNote =
    beat?.interceptedBy !== undefined
      ? `本拍直伤被 ${multi ? unitBadgeLabel(beat.interceptedBy) + ' ' : ''}${b.enemies[beat.interceptedBy]?.label ?? '灰烬盾卫'} 代承（每轮限 1 次）。`
      : ''
  const immuneNote = beat?.immuneBlocked
    ? '目标「云翼射手」有前排同伴掩护，免疫本次单体直接伤害（群攻与间接伤有效）。'
    : ''
  const explosionNote = beat?.explosionNote ? `${beat.explosionNote}。` : ''
  const desc = !beat
    ? '战斗提前结束，这张不会施放。'
    : missed
      ? '这次只能获得魔盾。'
      : b.queueSize > 1
        ? '拖动换序；右键或点右上 × 撤下留空位。'
        : '右键或点右上 × 撤回，返还 ' + q.cost + ' 点魔力。'
  const heading =
    q.name +
    ' → ' +
    (multi && !self && !isAll ? unitBadgeLabel(target) + ' ' : '') +
    to +
    (retargeted ? '（转向 ' + (target + 1) + '）' : '') +
    (q.auxName ? ' · ' + q.auxName : '')
  const branchNote =
    q.baseName === '接地回路' && beat
      ? beat.queueEffects?.some((e) => e.kind === 'defer') || beat.detail?.includes('攻击移入下回合末')
        ? '本拍分支：消耗 25% 麻痹，攻击移至下轮末并造成 ' + (tokens.find((t) => t.icon === 'dmg')?.value ?? '14') + ' 伤。'
        : (() => {
            const reason =
              beat.branchReason === 'not_attack'
                ? '目标下一动不是攻击'
                : beat.branchReason === 'both_unmet'
                  ? '麻痹不足 25% 且下一动不是攻击'
                  : '麻痹不足 25%'
            return (
              `本拍分支：${reason}，获得 ` +
              (tokens.find((t) => t.icon === 'block')?.value ?? '7') +
              ' 格挡并施加 ' +
              (tokens.find((t) => t.icon === 'paralyze')?.value ?? '40%') +
              ' 麻痹。'
            )
          })()
      : ''
  const note = [branchNote, immuneNote, interceptNote, explosionNote, retargetNote, q.locked ? '已生效锁定，无法移动或撤回。' : desc].filter(Boolean).join(' ')
  const intercepted = !self && !isAll && beat?.interceptedBy !== undefined
  const immune = !self && !isAll && Boolean(beat?.immuneBlocked)
  const targetPill = immune
    ? `<span class="cl-uwrap cl-ublue-bot cl-immune" aria-label="0 伤，前排掩护免疫"><i class="cl-rt-txt">0 伤 · 掩护</i></span>`
    : !multi || self
      ? ''
      : isAll
        ? `<span class="cl-uwrap cl-ublue-bot cl-uaoe">${aoeFanBadge()}</span>`
        : intercepted
          ? `<span class="cl-uwrap cl-ublue-bot cl-intercept" aria-label="被 ${beat!.interceptedBy! + 1} 代承"><i class="cl-rt-txt">代承</i>${unitBadge(beat!.interceptedBy!, 'mini', true)}</span>`
          : retargeted
            ? `<span class="cl-uwrap cl-ublue-bot cl-retarget" aria-label="转向 ${target + 1}"><i class="cl-rt-txt">转向</i>${unitBadge(target, 'mini', true)}</span>`
            : `<span class="cl-uwrap cl-ublue-bot cl-ublue"><i>→</i>${unitBadge(target, 'mini')}</span>`
  const removeBtn = q.locked
    ? ''
    : `<button type="button" class="cl-q-rm" data-q-rm="${slotIdx}" aria-label="撤下「${esc(q.name)}」" title="撤下（右键亦可）">×</button>`
  const dataTo = self ? '' : isAll ? 'data-to="all"' : 'data-to="' + target + '"'
  const liveShort = [branchNote || q.shortEffect, immuneNote, interceptNote, explosionNote].filter(Boolean).join(' ')
  return `<div role="button" tabindex="0" class="cl-step cl-mini ${beat ? '' : 'unused'}${retargeted ? ' retargeted' : ''}${immune ? ' immune-hit' : ''}" data-slot="${slotIdx}" data-q="${i}" data-locked="${q.locked ? '1' : '0'}" ${dataTo} data-rank="${q.tier}" aria-label="${esc(heading + '，' + liveShort)}" ${glyphTip(heading, tokens, (q.quick ? '快速。' : '') + (tokens.length ? '' : q.shortEffect + '。') + note)}>
    ${art(q.baseName)}<strong>${esc(q.name)}</strong>
    ${glyphRow(visible, 2)}
    ${stamp(q.tier, q.name, b.field)}
    ${removeBtn}
    ${targetPill}
    ${q.locked ? '<i class="fd-locked" aria-label="已锁定"></i>' : ''}
    ${!beat ? '<span class="cl-strike">—</span>' : ''}
  </div>`
}

function holeCard(b: BattleView, holeId: string, slotIdx: number) {
  const active = b.activeHoleId === holeId
  return `<div role="button" tabindex="0" class="cl-hole cl-mini${active ? ' active' : ''}" data-slot="${slotIdx}" data-hole-id="${esc(holeId)}" data-action="selecthole:${slotIdx}" aria-pressed="${active}" aria-label="待补空位，点下方手牌填入，右键或点右上角删去空位" ${tip('待补空位｜点下方手牌直接填入此处；右键或点右上 × 删除空位。')}>
    <span class="cl-hole-mark" aria-hidden="true">？</span>
    <small class="cl-hole-lbl">待补</small>
    <button type="button" class="cl-q-rm cl-hole-rm" data-hole-rm="${slotIdx}" aria-label="删除空位" title="删除空位">×</button>
  </div>`
}

function intentTokens(x: EnemyIntentView, off: boolean, liveSummary: string): CardToken[] {
  const value = off ? x.value : x.effectiveValue
  const hits = off ? x.hits : x.effectiveHits
  if (x.kind === 'attack') {
    const out: CardToken[] = [{ icon: 'dmg', value: String(value) + (hits > 1 ? '×' + hits : ''), label: '伤害', tip: liveSummary }]
    if (x.trait === 'white_hot' && x.whiteHotActive && !off) {
      out.push({ icon: 'pierce', value: '穿挡', label: '白热穿挡', tip: liveSummary })
    } else if (x.trait === 'pierce' && !x.pierceNegated && !off) {
      out.push({ icon: 'pierce', value: '穿挡', label: '穿挡攻击', tip: liveSummary })
    } else if (x.trait === 'ram_shred') {
      out.push({ icon: 'heavy', value: '2×挡', label: '双倍削挡', tip: liveSummary })
    } else if (x.trait === 'hit_debt') {
      out.push({ icon: 'overload', value: '-1魔', label: '命中锁魔', tip: liveSummary })
    }
    const atkTemp = off
      ? (x.element === '火' ? 1 : x.element === '冰' ? -1 : 0)
      : (x.actualTempDelta ?? 0)
    if (out.length < 2 && atkTemp !== 0) {
      out.push({
        icon: atkTemp > 0 ? 'temp_up' : 'temp_down',
        value: atkTemp > 0 ? '+' + atkTemp : String(atkTemp),
        label: atkTemp > 0 ? '升温' : '降温',
        tip: liveSummary,
      })
    }
    if (out.length < 2 && !off && x.frostCoverBlock) {
      out.push({ icon: 'block', value: '+' + x.frostCoverBlock, label: '低温覆挡', tip: liveSummary })
    }
    return out
  }
  if (x.kind === 'block') {
    return [{ icon: 'block', value: String(value), label: '格挡', tip: liveSummary }]
  }
  if (x.kind === 'heal') {
    return [
      {
        icon: 'heal',
        value: String(value),
        label: x.healBlocked && !off ? '禁疗无效' : '治疗',
        tip: liveSummary,
      },
    ]
  }
  const tokens: CardToken[] = []
  const isTempTrait = x.trait === 'heat' || x.trait === 'cold'
  if (x.trait === 'shed') {
    tokens.push({ icon: 'block', value: '卸甲', label: '沉眠卸甲', tip: liveSummary })
  } else if (x.trait === 'block_tax') {
    tokens.push({ icon: 'heavy', value: '-' + (value || 4) + '挡', label: '首挡压制', tip: liveSummary })
  } else if (x.trait === 'mirror') {
    tokens.push({ icon: 'mirror', value: '吞1段', label: '铺设镜面', tip: liveSummary })
  } else if (value > 0) {
    tokens.push({ icon: 'charge', value: '+' + value, label: '力量', tip: liveSummary })
  } else if (x.tempCapped && !isTempTrait) {
    tokens.push({ icon: 'charge', value: '上限', label: '增幅封顶', tip: liveSummary })
  }
  const tempDelta = x.actualTempDelta ?? (x.trait === 'heat' ? 2 : x.trait === 'cold' ? -2 : 0)
  if (tempDelta > 0) {
    tokens.push({ icon: 'temp_up', value: '+' + tempDelta, label: x.tempCapped ? '升温(上限)' : '升温', tip: liveSummary })
  } else if (tempDelta < 0) {
    tokens.push({ icon: 'temp_down', value: String(tempDelta), label: x.tempCapped ? '降温(上限)' : '降温', tip: liveSummary })
  } else if (isTempTrait && x.tempCapped) {
    tokens.push({
      icon: x.trait === 'heat' ? 'temp_up' : 'temp_down',
      value: '上限',
      label: x.trait === 'heat' ? '升温上限' : '降温上限',
      tip: liveSummary,
    })
  } else if (x.trait === 'oil') {
    tokens.push({ icon: 'oil', value: '涂油', label: '涂油', tip: liveSummary })
  } else if (x.trait === 'turn') {
    tokens.push({ icon: 'window', value: '+1', label: '翻书', tip: liveSummary })
  } else if (x.trait === 'debt') {
    tokens.push({ icon: 'overload', value: '-1', label: '锁魔', tip: liveSummary })
  } else if (x.trait === 'windup') {
    tokens.push({ icon: 'delay', value: '蓄势', label: '蓄势', tip: liveSummary })
  }
  if (!tokens.length) {
    tokens.push({ icon: 'charge', value: String(value), label: '蓄力', tip: liveSummary })
  }
  return tokens
}

function intentPic(x: EnemyIntentView) {
  return x.name === '爆裂火球'
    ? art('火球')
    : x.name === '火星'
      ? art('引火种')
      : x.name === '魔力脉冲'
        ? art('电磁脉冲')
        : svgImg('intent:' + x.kind + (x.element ?? ''), () => intentArt(x.kind, x.element), 'sf-art')
}

function avatarAttrs(label: string, unitIndex?: number) {
  const head = monsterHeadArt(label)
  if (!head) return ''
  const unitAttr = unitIndex !== undefined ? ` data-avatar-unit="${unitIndex}"` : ''
  return ` data-avatar="${esc(head.url)}"${unitAttr}${head.ember ? ' data-avatar-ember="1"' : ''}`
}

function delayOriginCard(b: BattleView, n: number, k: number, i: number) {
  const e = b.enemies[k]
  const x = e.intents[i]
  const multi = n === 9 || (!n && b.enemies.length > 1)
  const head = (multi ? unitBadgeLabel(k) + ' ' : '') + e.label + ' · ' + x.name + '（已推迟）'
  const note = '原拍已被推迟，将在后拍以实时数值结算一次。'
  return `<span tabindex="0" class="cl-hit cl-mini delay-origin" data-e-origin="${k}-${i}" data-source="${k}" data-to="${k}"${avatarAttrs(e.label, multi ? k : undefined)} aria-label="${esc(head + '，' + note)}" ${tip(head + '｜' + note)}>
    ${multi ? `<span class="cl-uwrap">${unitBadge(k, 'mini')}</span>` : ''}
    <strong>${esc(x.name)}</strong>
    <span class="cl-origin-arrow" aria-hidden="true">→<em>后拍</em></span>
  </span>`
}

const SEAL_SVG =
  '<svg class="cl-seal-svg" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="5 3"/><circle cx="18" cy="18" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 25 L25 11" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>'

const ADVANCE_SWORD_SVG =
  '<svg class="cl-sword-svg" viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M20.2 3.8L13.4 5.4L7.2 11.6L12.4 16.8L18.6 10.6Z" fill="#ffe998" stroke="#2c1206" stroke-width="1.5" stroke-linejoin="round"/>' +
  '<path d="M10.4 12.2L17.4 5.8" stroke="#fffbe6" stroke-width="1.2" stroke-linecap="round"/>' +
  '<path d="M5.6 10.4L13.6 18.4" stroke="#ffbf47" stroke-width="2.5" stroke-linecap="round"/>' +
  '<path d="M7.6 16.4L4 20" stroke="#ffe496" stroke-width="2.6" stroke-linecap="round"/>' +
  '</svg>'

function foeCard(
  b: BattleView,
  n: number,
  k: number,
  i: number,
  forceCancelled = false,
  unreachedDefeat = false,
  shieldGate = false,
) {
  const e = b.enemies[k]
  const x = e.intents[i]
  const multi = n === 9 || (!n && b.enemies.length > 1)
  const deferred = !unreachedDefeat && (x.outcome === 'deferred' || !!x.deferredToNextRound)
  const dead = !unreachedDefeat && (x.outcome === 'cancelled_dead' || x.cancelKind === 'dead')
  const quenched = !unreachedDefeat && x.cancelKind === 'quench'
  const parryBreak = !unreachedDefeat && x.cancelKind === 'parry_break'
  const backlashed = !unreachedDefeat && x.cancelKind === 'backlash'
  const shutdown = !unreachedDefeat && x.cancelKind === 'shutdown'
  const countered =
    !unreachedDefeat &&
    !quenched &&
    !parryBreak &&
    !backlashed &&
    !shutdown &&
    (forceCancelled ||
      x.outcome === 'cancelled_counter' ||
      ['counter', 'short_circuit', 'freeze', 'ice_seal', 'interrupted'].includes(x.cancelKind ?? ''))
  const off = unreachedDefeat || deferred || dead || countered || quenched || parryBreak || backlashed || shutdown || !!x.previewCancelled
  const healBlocked = x.kind === 'heal' && Boolean(x.healBlocked) && !off
  const physical = x.tier === '物理'
  const hitTargets = !off ? (x.hitTargets ?? []) : []
  const hitDetails = !off ? (x.hitDetails ?? []) : []
  const otherEnemyIndices = hitTargets
    .filter((ht): ht is { side: 'enemy'; index: number } => ht.side === 'enemy' && ht.index !== k)
    .map((ht) => ht.index)
  const recipient =
    otherEnemyIndices.length > 0
      ? otherEnemyIndices[0]
      : !off && x.actualTargetSide === 'enemy' && x.actualTargetIndices?.length
        ? x.actualTargetIndices.find((idx) => idx !== k)
        : x.ally
          ? b.enemies
              .map((foe, idx) => ({ foe, idx }))
              .filter((item) => !item.foe.defeated && item.idx !== k)
              .sort((a, z) => a.foe.hp * z.foe.maxHp - z.foe.hp * a.foe.maxHp || a.idx - z.idx)[0]?.idx
          : undefined
  const hasOtherRecipient = recipient !== undefined && recipient !== k
  const hasPerHitRedirect =
    x.kind === 'attack' &&
    hitTargets.length > 1 &&
    hitTargets.some((ht) => ht.side === 'enemy')
  const unitName = (idx: number) =>
    (multi ? unitBadgeLabel(idx) + ' ' : '') + (b.enemies[idx]?.label ?? '')
  const perHitDesc = hasPerHitRedirect
    ? hitTargets
        .map((ht, idx) => {
          if (ht.side === 'player') return `第 ${idx + 1} 段 → 你`
          const det = hitDetails[idx]
          if (ht.index === k) {
            const viaLabel =
              det?.side === 'enemy' && det.via === 'reflect'
                ? `折射反弹 ${det.damage}`
                : det?.side === 'enemy' && det.via === 'redirect'
                  ? `偏折自伤 ${det.damage}`
                  : ''
            return `第 ${idx + 1} 段 → ${unitName(k)}自身` + (viaLabel ? `（${viaLabel}）` : '')
          }
          return `第 ${idx + 1} 段 → ${unitName(ht.index)}`
        })
        .join('，')
    : ''
  const corner = !multi
    ? ''
    : hasOtherRecipient
      ? `<span class="cl-uwrap cl-upair" aria-label="出手 ${k + 1} 指向 ${recipient + 1}">${unitBadge(k, 'mini')}<i>→</i>${unitBadge(recipient, 'mini')}</span>`
      : `<span class="cl-uwrap">${unitBadge(k, 'mini')}</span>`
  const advancing =
    n === 6 &&
    b.round === 1 &&
    !off &&
    i === 1 &&
    b.enemies[0]?.intents[0]?.cancelKind === 'counter'
  const note = deferred
    ? '已移入下回合末，本轮不会发动。'
    : quenched
      ? x.previewNote || '已主动降温熄火，白热熔锤落空。'
      : parryBreak
        ? x.previewNote || '首斧被完全格挡，第二斧取消并露出破势。'
        : backlashed
          ? x.previewNote || '破甲断电或磁暴受阻，触发磁暴反噬自损。'
          : shutdown
            ? x.previewNote || '导电蓄能满载，停机取消。'
            : countered
              ? x.previewNote || '已被反制，不会发动。'
              : dead
                ? '出手前就会倒下，不会发动。'
                : healBlocked
                  ? '受者被禁疗，无法回血。'
                  : advancing
                    ? '反制截法术，撞击接着来。物理攻击无法反制。'
                    : x.outcome === 'delayed'
                      ? '由前拍推迟至此，仅结算一次。'
                      : x.previewNote ||
                        (physical ? '物理攻击，反制无效。' : '法术。可在它之前排入反制。')
  const val = off ? x.value : x.effectiveValue
  const hits = off ? x.hits : x.effectiveHits
  const tierMark = physical ? ' · 物理' : x.element ? ` · ${x.element}·${x.tier}` : ` · ${x.tier}`
  const liveMeasure = (() => {
    if (x.kind === 'attack') {
      const cur = val + (hits > 1 ? '×' + hits : '')
      const base = x.value + (x.hits > 1 ? '×' + x.hits : '')
      const whNote =
        x.trait === 'white_hot'
          ? x.whiteHotActive && !off
            ? ' · 白热穿挡（无视格挡，仍吃魔盾）'
            : ' · 未达白热（温≥+5 才穿挡）'
          : x.trait === 'frost_empowered'
            ? x.frostEmpoweredActive && !off
              ? ' · 未解冻强化'
              : !off
                ? ' · 已解冻'
                : ''
            : x.trait === 'pierce'
              ? x.pierceNegated && !off
                ? ' · 炫目/虚弱破穿挡（可被格挡吸收）'
                : ' · 穿挡（无视格挡，仍吃魔盾）'
              : x.trait === 'ram_shred'
              ? ' · 双倍削挡（每 2 格挡抵 1 伤，奇数格挡向上多抵 1 伤，余伤按原攻扣盾/血）'
              : x.trait === 'hit_debt'
                ? ' · 穿透格挡命中时下轮 −1 魔力'
                : ''
      const frostCoverNote =
        !off && x.frostCoverBlock && x.frostCoverIndex !== undefined
          ? ` · 低温覆挡 → ${x.frostCoverIndex === k ? '自身' : unitName(x.frostCoverIndex)} +${x.frostCoverBlock} 格挡`
          : ''
      const atkTemp = off
        ? (x.element === '火' ? 1 : x.element === '冰' ? -1 : 0)
        : (x.actualTempDelta ?? 0)
      const tempNote =
        atkTemp > 0
          ? ` · 升温 +${atkTemp}` + (x.tempCapped && !off ? '（上限）' : '')
          : atkTemp < 0
            ? ` · 降温 ${atkTemp}` + (x.tempCapped && !off ? '（上限）' : '')
            : x.tempCapped && !off && (x.element === '火' || x.element === '冰')
              ? ` · ${x.element === '火' ? '升温' : '降温'} 0（已达上限）`
              : ''
      return `本拍 ${cur} 伤` + (cur !== base ? `（基础 ${base}）` : '') + whNote + tempNote + frostCoverNote
    }
    if (x.kind === 'block') {
      const stormTemp = !off && x.actualTempDelta ? ` · ${x.actualTempDelta > 0 ? '升温 +' + x.actualTempDelta : '降温 ' + x.actualTempDelta}` : ''
      const frostCoverNote =
        !off && x.frostCoverBlock && x.frostCoverIndex !== undefined
          ? ` · 低温覆挡 → ${x.frostCoverIndex === k ? '自身' : unitName(x.frostCoverIndex)} +${x.frostCoverBlock}`
          : ''
      return `本拍 ${val} 格挡` + (val !== x.value ? `（基础 ${x.value}）` : '') + stormTemp + frostCoverNote
    }
    if (x.kind === 'heal') {
      const stormTemp = !off && x.actualTempDelta ? ` · ${x.actualTempDelta > 0 ? '升温 +' + x.actualTempDelta : '降温 ' + x.actualTempDelta}` : ''
      return (
        (healBlocked
          ? `禁疗无效，无法回血（原回复 ${x.value}）`
          : val === 0 && x.value > 0
            ? `本拍回复 0（基础 ${x.value}，目标已满血）`
            : `本拍回复 ${val}` + (val !== x.value ? `（基础 ${x.value}）` : '')) + stormTemp
      )
    }
    if (x.trait === 'shed') return '卸除自身格挡，露出破绽'
    if (x.trait === 'block_tax') return `压制下轮首张产挡牌 −${val} 格挡`
    const parts: string[] = []
    if (val > 0) parts.push(`力量 +${val}`)
    else if (x.tempCapped && x.trait !== 'heat' && x.trait !== 'cold') parts.push('力量 +0（已达增幅上限）')
    const tempDelta = x.actualTempDelta ?? (x.trait === 'heat' ? 2 : x.trait === 'cold' ? -2 : 0)
    if (x.trait === 'heat' || x.trait === 'cold') {
      const dir = x.trait === 'heat' ? '升温' : '降温'
      const signed = tempDelta >= 0 ? '+' + tempDelta : String(tempDelta)
      const capText = x.tempCapped ? `（已达上限 ${x.trait === 'heat' ? '+10' : '-10'}）` : ''
      parts.push(`本拍${dir} ${signed}${capText}`)
    } else if (x.trait === 'mirror') {
      parts.push('吞1段（抵消下一段正伤害）')
    } else if (x.traitTag) {
      parts.push(x.traitTag)
    }
    if (!off && x.frostCoverBlock && x.frostCoverIndex !== undefined) {
      parts.push(`低温覆挡 → ${x.frostCoverIndex === k ? '自身' : unitName(x.frostCoverIndex)} +${x.frostCoverBlock}`)
    }
    return parts.join(' · ') || x.name
  })()
  const extraTrait = [
    x.scribeSource ? `拓自上轮首牌「${x.scribeSource}」` : '',
    x.preemptive && !off ? '开战首动先制' : '',
    x.snatched && !off ? '漏挡抢拍' : '',
    x.kind !== 'charge' &&
    x.traitTag &&
    !['heat', 'cold', 'white_hot', 'frost_empowered', 'pierce', 'shed', 'block_tax', 'ram_shred', 'hit_debt'].includes(x.trait ?? '')
      ? x.traitTag
      : '',
  ]
    .filter(Boolean)
    .map((s) => ' · ' + s)
    .join('')
  const targetSummary = (() => {
    if (perHitDesc) return perHitDesc
    if (x.trait === 'block_tax') return '受者：你'
    if (x.kind === 'attack' && hitTargets.length > 0) {
      const ht = hitTargets[0]
      const det = hitDetails[0]
      if (ht.side === 'enemy') {
        const isSelf = ht.index === k
        const who = isSelf ? unitName(k) + '自身' : unitName(ht.index)
        if (det?.side === 'enemy' && det.via === 'redirect') {
          return isSelf ? `偏折至${who}，预计自伤 ${det.damage}` : `偏折至${who}，预计伤害 ${det.damage}`
        }
        if (det?.side === 'enemy' && det.via === 'reflect') {
          return `折射反弹至${who}，预计${isSelf ? '自伤' : '伤害'} ${det.damage}`
        }
        return `受者：${who}`
      }
      return '受者：你'
    }
    if (x.kind === 'attack' && !off && x.actualTargetSide === 'enemy' && x.actualTargetIndices?.length) {
      const idx = x.actualTargetIndices[0]
      return `受者：${idx === k ? unitName(k) + '自身' : unitName(idx)}`
    }
    if (hasOtherRecipient) return `受者：${unitName(recipient)}`
    if (x.kind === 'attack') return '受者：你'
    if (x.trait === 'heat' || x.trait === 'cold') return '作用于全场温度'
    return '受者：自身'
  })()
  const roleDesc = perHitDesc
    ? unitName(k)
    : hasOtherRecipient
      ? `出手者：${unitName(k)} → 受者：${unitName(recipient)}`
      : unitName(k)
  const head = (healBlocked ? '禁疗 · ' : '') + roleDesc + ' · ' + x.name
  const liveSummary = unreachedDefeat
    ? `${unitName(k)} · ${x.name}：战斗已结束，这招不会发动${tierMark}。`
    : `${healBlocked ? '禁疗无效 · ' : ''}${unitName(k)} · ${x.name}：${liveMeasure}${extraTrait} · ${targetSummary}${tierMark}。${note}`
  const tipMeasure = x.kind === 'charge' && x.trait === 'mirror' && !unreachedDefeat
    ? liveMeasure.replace('吞1段（抵消下一段正伤害）', '获得 1 层光镜，抵消下一段正伤害')
    : liveMeasure
  const cardNote = unreachedDefeat
    ? `战斗已结束，这招不会发动${tierMark}。`
    : `${tipMeasure}${extraTrait} · ${targetSummary}${tierMark}。${note}`
  const tokens = intentTokens(x, off, liveSummary)
  const isGateTrigger = n > 0 && !off && (shieldGate || Boolean(x.playerHitSteps?.some((s) => s.shieldGate)))
  const stateCls = [
    'cl-hit',
    'cl-mini',
    unreachedDefeat ? 'unused' : off ? 'cancelled' : '',
    quenched ? 'quenched' : '',
    parryBreak ? 'parry-break' : '',
    backlashed ? 'backlash' : '',
    shutdown ? 'shutdown' : '',
    countered ? 'countered' : '',
    dead ? 'dead' : '',
    deferred ? 'deferred' : '',
    healBlocked ? 'heal-blocked' : '',
    !off && x.outcome === 'delayed' ? 'delayed-dest' : '',
    !off && x.preemptive ? 'preemptive' : '',
    !off && x.snatched ? 'snatched' : '',
    advancing ? 'advancing' : '',
    isGateTrigger ? 'gate-anchor' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const strikeMarkup = unreachedDefeat
    ? '<span class="cl-strike" aria-label="战斗已结束，未执行">—</span>'
    : deferred
      ? '<span class="cl-strike defer"><i>下轮</i>↷</span>'
      : quenched
        ? '<span class="cl-strike quench" aria-label="降温熄火取消">熄</span>'
        : parryBreak
          ? '<span class="cl-strike parry-break" aria-label="首斧完挡取消">破</span>'
          : backlashed
            ? '<span class="cl-strike backlash" aria-label="磁暴反噬取消">反</span>'
            : shutdown
              ? '<span class="cl-strike shutdown" aria-label="满载停机取消">停</span>'
              : countered
                ? `<span class="cl-strike seal" aria-label="已被反制封印">${SEAL_SVG}</span>`
                : off
                  ? '<span class="cl-strike dead" aria-label="已取消">×</span>'
                  : healBlocked
                    ? '<span class="cl-heal-ban" aria-hidden="true">封</span>'
                    : x.outcome === 'delayed' || x.previewDelayed
                      ? '<i class="fd-shift" aria-label="已推迟">↷</i>'
                      : ''
  const speedTag =
    !off && x.snatched
      ? '<span class="cl-speed-tag snatch" aria-label="漏挡抢拍">抢拍</span>'
      : !off && x.preemptive
        ? '<span class="cl-speed-tag preempt" aria-label="开战首动先制">先制</span>'
        : ''
  return `<span tabindex="0" class="${stateCls}" data-e="${k}-${i}" data-source="${k}" data-to="${k}"${hasOtherRecipient ? ` data-recipient="${recipient}"` : ''}${avatarAttrs(e.label, multi ? k : undefined)} aria-label="${esc(liveSummary)}" ${glyphTip(head, unreachedDefeat ? [] : tokens, cardNote)}>
    ${intentPic(x)}<strong>${esc(x.name)}</strong>${glyphRow(tokens, 2)}
    ${x.tier === '物理' ? `<span class="cl-physical" ${tip('物理｜不会被法术反制取消。')}>${physicalIcon('sf-icon')}</span>` : stamp(x.tier, x.name)}
    ${corner}
    ${speedTag}
    ${isGateTrigger ? '<span class="cl-gate-badge" aria-label="触发护盾门，破盾这击只掉 1 血">盾门→-1♥</span>' : ''}
    ${advancing ? `<span class="cl-sword" aria-label="物理撞击补位">${ADVANCE_SWORD_SVG}</span>` : ''}
    ${strikeMarkup}
  </span>`
}

function bonusFoeCard(b: BattleView, n: number, beat: Beat) {
  const k = beat.sourceIndex ?? 0
  const e = b.enemies[k]
  const multi = n === 9 || (!n && b.enemies.length > 1)
  const val = beat.actualValue ?? 4
  const hits = beat.actualHits ?? 1
  const label = e?.label ?? beat.actor
  const unitName = (idx: number) => (multi ? unitBadgeLabel(idx) + ' ' : '') + (b.enemies[idx]?.label ?? (idx === k ? label : ''))
  const hitTargets = beat.hitTargets ?? []
  const hitDetails = beat.hitDetails ?? []
  const otherEnemyIndices = hitTargets
    .filter((ht): ht is { side: 'enemy'; index: number } => ht.side === 'enemy' && ht.index !== k)
    .map((ht) => ht.index)
  const recipient = otherEnemyIndices.length > 0 ? otherEnemyIndices[0] : undefined
  const hasOtherRecipient = recipient !== undefined && recipient !== k
  const targetSummary = (() => {
    if (hitTargets.length > 0) {
      const ht = hitTargets[0]
      const det = hitDetails[0]
      if (ht.side === 'enemy') {
        const isSelf = ht.index === k
        const who = isSelf ? unitName(k) + '自身' : unitName(ht.index)
        if (det?.side === 'enemy' && det.via === 'redirect') {
          return isSelf ? `偏折至${who}，预计自伤 ${det.damage}` : `偏折至${who}，预计伤害 ${det.damage}`
        }
        if (det?.side === 'enemy' && det.via === 'reflect') {
          return `折射反弹至${who}，预计${isSelf ? '自伤' : '伤害'} ${det.damage}`
        }
        return `受者：${who}`
      }
      return '受者：你'
    }
    return '受者：你'
  })()
  const atkTemp = beat.actualTempDelta ?? 0
  const tempNote =
    atkTemp > 0
      ? ` · 升温 +${atkTemp}` + (beat.tempCapped ? '（上限）' : '')
      : atkTemp < 0
        ? ` · 降温 ${atkTemp}` + (beat.tempCapped ? '（上限）' : '')
        : ''
  const roleDesc = hasOtherRecipient ? `出手者：${unitName(k)} → 受者：${unitName(recipient)}` : unitName(k)
  const head = `${roleDesc} · ${beat.name}（追风插拍）`
  const cur = val + (hits > 1 ? '×' + hits : '')
  const liveSummary = `${unitName(k)} · ${beat.name}：本拍 ${cur} 伤${tempNote} · 第 4 张手动法术结算后追加插拍 · ${targetSummary} · 风·术。`
  const cardNote = `本拍 ${cur} 伤${tempNote} · 第 4 张手动法术结算后追加插拍（衍生牌与界页不计，每轮限 1 次） · ${targetSummary} · 风·术。`
  const tokens: CardToken[] = [{ icon: 'dmg', value: cur, label: '伤害', tip: liveSummary }]
  if (atkTemp !== 0) {
    tokens.push({
      icon: atkTemp > 0 ? 'temp_up' : 'temp_down',
      value: atkTemp > 0 ? '+' + atkTemp : String(atkTemp),
      label: atkTemp > 0 ? '升温' : '降温',
      tip: liveSummary,
    })
  }
  const corner = !multi
    ? ''
    : hasOtherRecipient
      ? `<span class="cl-uwrap cl-upair" aria-label="出手 ${k + 1} 指向 ${recipient + 1}">${unitBadge(k, 'mini')}<i>→</i>${unitBadge(recipient, 'mini')}</span>`
      : `<span class="cl-uwrap">${unitBadge(k, 'mini')}</span>`
  return `<span tabindex="0" class="cl-hit cl-mini bonus-strike" data-e="${k}-bonus" data-source="${k}" data-to="${k}"${hasOtherRecipient ? ` data-recipient="${recipient}"` : ''}${avatarAttrs(label, multi ? k : undefined)} aria-label="${esc(liveSummary)}" ${glyphTip(head, tokens, cardNote)}>
    ${svgImg('intent:attack风', () => intentArt('attack', '风'), 'sf-art')}<strong>${esc(beat.name)}</strong>${glyphRow(tokens, 2)}
    ${stamp('术', beat.name)}
    ${corner}
    <span class="cl-speed-tag bonus" aria-label="第 4 牌追风插拍">追风</span>
  </span>`
}

// The real settlement order is the only source of the preview.
// Cancelled/pre-dead intents stay anchored at their cancellation beat (never drift to tail).
// Same-round delayed intents show a lightweight origin arrow at the skipped beat and the real card once at the new beat.
export function sequence(b: BattleView, n = 0) {
  const cells: { html: string; group?: number; enemy?: number; intent?: number }[] = []
  const seenPlayer = new Set<number>()
  const seenHole = new Set<string>()
  const seenEnemy = new Set<string>()
  let cardCount = 0

  const slots = b.queueSlots ?? b.queue.map((_, qIndex) => ({ kind: 'card' as const, qIndex }))
  const qToSlot = new Map<number, number>()
  slots.forEach((s, slotIdx) => {
    if (s.kind === 'card') qToSlot.set(s.qIndex, slotIdx)
  })

  const addPlayer = (i: number, x?: Beat) => {
    if (!b.queue[i] || seenPlayer.has(i)) return
    seenPlayer.add(i)
    cardCount++
    cells.push({ html: playerCard(b, n, i, qToSlot.get(i) ?? i, x) })
  }
  const addHole = (holeId: string, slotIdx: number, g?: number) => {
    if (seenHole.has(holeId)) return
    seenHole.add(holeId)
    cardCount++
    cells.push({ html: holeCard(b, holeId, slotIdx), group: g })
  }

  // Group timeline beats (excluding round-rotation turnStart)
  const activeBeats = b.timeline.filter((x) => !x.turnStart)
  const gateIntents = new Set<string>()
  if (n > 0) {
    for (const beat of activeBeats) {
      if (beat.side !== 'enemy' || beat.intentIndex == null) continue
      const triggered =
        Boolean(beat.playerHitSteps?.some((s) => s.shieldGate)) ||
        Boolean(
          beat.before &&
            beat.after &&
            beat.before.shield > 0 &&
            beat.after.shield === 0 &&
            beat.after.hp < beat.before.hp,
        )
      if (triggered) gateIntents.add(`${beat.sourceIndex ?? 0}-${beat.intentIndex}`)
    }
  }
  let maxGroup = activeBeats.reduce((m, x) => Math.max(m, x.group), 0)
  b.enemies.forEach((e) => {
    if (e.defeated) return
    e.intents.forEach((it) => {
      if (it.cancelledGroup) maxGroup = Math.max(maxGroup, it.cancelledGroup)
      if (it.actualGroup) maxGroup = Math.max(maxGroup, it.actualGroup)
      if (it.delayedFromGroups?.length) maxGroup = Math.max(maxGroup, it.delayedFromGroups[0])
    })
  })

  for (let g = 1; g <= maxGroup; g++) {
    const groupBeats = activeBeats.filter((x) => x.group === g)
    // 1. Player beats, holes, and immediate mid-group bonus strikes in exact timeline order
    for (const x of groupBeats) {
      if (x.holeId && x.holeSlotIndex != null) addHole(x.holeId, x.holeSlotIndex, g)
      else if (x.queueIndex != null) addPlayer(x.queueIndex, x)
      else if (x.side === 'enemy' && x.bonusStrike && (x.actualHits ?? 1) > 0) {
        cardCount++
        cells.push({ html: bonusFoeCard(b, n, x), group: g, enemy: x.sourceIndex ?? 0 })
      }
    }
    // 2. Enemy slot entries in this group (cancelled/deferred at g, delayed away from g, or executing at g)
    const enemyEntries: { k: number; i: number; html: string; isReal: boolean }[] = []
    b.enemies.forEach((e, k) => {
      if (e.defeated) return
      e.intents.forEach((it, i) => {
        const key = `${k}-${i}`
        // Origin placeholder at first skipped beat (only when delayed within round)
        if (it.delayedFromGroups?.length && it.delayedFromGroups[0] === g && it.actualGroup !== g) {
          enemyEntries.push({ k, i, html: delayOriginCard(b, n, k, i), isReal: false })
        }
        // Cancelled / deferred anchored at its event group
        if (it.cancelledGroup === g && !seenEnemy.has(key)) {
          seenEnemy.add(key)
          enemyEntries.push({ k, i, html: foeCard(b, n, k, i, it.cancelKind === 'counter'), isReal: true })
        }
      })
    })
    for (const x of groupBeats) {
      if (x.side === 'enemy' && x.intentIndex != null) {
        const k = x.sourceIndex ?? 0
        const i = x.intentIndex
        const key = `${k}-${i}`
        if (!seenEnemy.has(key) && b.enemies[k]?.intents[i]) {
          seenEnemy.add(key)
          enemyEntries.push({ k, i, html: foeCard(b, n, k, i, false, false, gateIntents.has(key)), isReal: true })
        }
      }
    }
    // Also capture any counter/quench/parry_break/backlash/shutdown-cancelled intent emitted via queueEffects without audit metadata (fallback)
    for (const x of groupBeats) {
      for (const fx of x.queueEffects ?? []) {
        if (['cancel', 'quench', 'parry_break', 'backlash', 'shutdown'].includes(fx.kind) && fx.intentIndex != null) {
          const key = `${fx.enemyIndex}-${fx.intentIndex}`
          if (!seenEnemy.has(key) && b.enemies[fx.enemyIndex]?.intents[fx.intentIndex]) {
            seenEnemy.add(key)
            enemyEntries.push({
              k: fx.enemyIndex,
              i: fx.intentIndex,
              html: foeCard(b, n, fx.enemyIndex, fx.intentIndex, fx.kind === 'cancel'),
              isReal: true,
            })
          }
        }
      }
    }
    if (enemyEntries.length) {
      enemyEntries.sort((a, z) => a.k - z.k || a.i - z.i)
      cardCount += enemyEntries.length
      const firstReal = enemyEntries.find((e) => e.isReal) ?? enemyEntries[0]
      cells.push({
        html: enemyEntries.map((e) => e.html).join(''),
        group: g,
        enemy: firstReal.k,
        intent: firstReal.i,
      })
    }
  }

  // Remaining unplayed player cards & holes (e.g. queued after expected victory)
  slots.forEach((s, slotIdx) => {
    if (s.kind === 'card') addPlayer(s.qIndex)
    else addHole(s.id, slotIdx)
  })
  b.queue.forEach((_, i) => addPlayer(i))

  // Fallback for any unreached enemy intents (e.g. player expected to die before later intents)
  if (!n || n === 9) {
    b.enemies.forEach((e, k) => {
      if (e.defeated) return
      e.intents.forEach((it, i) => {
        const key = `${k}-${i}`
        if (!seenEnemy.has(key) && (it.previewCancelled || it.deferredToNextRound || !n)) {
          seenEnemy.add(key)
          const unreachedDefeat = Boolean(
            b.forecastData?.defeat &&
              !it.cancelKind &&
              !it.deferredToNextRound &&
              it.outcome !== 'cancelled_dead' &&
              it.outcome !== 'cancelled_counter' &&
              it.outcome !== 'deferred',
          )
          cardCount++
          cells.push({ html: foeCard(b, n, k, i, false, unreachedDefeat), enemy: k, intent: i })
        }
      })
    })
  }

  const nextIntent = b.enemies[0]?.intents.findIndex((x) => x.previewState === 'next') ?? -1
  const nextSlot = cells.findIndex((c) => c.enemy === 0 && c.intent === nextIntent)
  const ghost = b.round === 1 && !b.holeCount && ((n === 1 && !b.queueSize) || (n === 6 && nextSlot >= 0))
  if (ghost) {
    cells.splice(Math.max(0, nextSlot), 0, {
      html: `<button class="cl-ghost" data-cl="slot" aria-label="下一张法术的位置" ${tip('下一张｜点下方法术，副本就会排在这里。')}>＋</button>`,
    })
  }
  const hint = queueDiscoveryHintHtml(b.queueSize)
  return `<div class="cl-track" data-queue-scroll data-count="${cardCount + Number(ghost)}">${cells.map((c) => '<div class="cl-beat">' + c.html + '</div>').join('<em>›</em>')}</div>${hint}`
}
