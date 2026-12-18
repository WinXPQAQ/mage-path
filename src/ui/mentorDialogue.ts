import { playMentorChirp, soundEnabled, stopMentorVoice, unlockAudioOnGesture } from '../game/sound'
import { esc } from './cardViews'
import { getAutoSlowRead, getBattleFast, isReducedMotion } from './prefs'

export type BubbleKind = 'rule' | 'demo' | 'rescue' | 'help' | 'warn' | 'coach'

export interface BubbleEntry {
  round: number
  text: string
  kind: BubbleKind
  key?: string
}

export interface MentorTimerBackend {
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(id: unknown): void
}

const defaultTimers: MentorTimerBackend = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (id) => {
    if (id !== undefined) globalThis.clearTimeout(id as ReturnType<typeof setTimeout>)
  },
}

const STACK_KEY = 'mage-path.academy.stack.v1'
const BRIEFING_KEY = 'mage-path.academy.briefing.v1'
const TAP_HINT_KEY = 'mage-path.academy.taphint.v1'
const MAX_STORED_BUBBLES = 6
const MAX_VISIBLE_BUBBLES = 4

export type BriefingPhase = 'opening' | 'ringPush' | 'rescue'

export interface BriefingProgress {
  seed: number
  lesson: number
  round: number
  lineIndex: number
  phase?: BriefingPhase
  queueSig?: string
  pendingAction?: 'resolve' | 'rescue'
}

type BriefingStore = Record<string, BriefingProgress>
let briefingMem: BriefingStore = {}
let briefingLoaded = false

function loadBriefingStore(): BriefingStore {
  if (briefingLoaded) return briefingMem
  briefingLoaded = true
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(BRIEFING_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') briefingMem = parsed as BriefingStore
      }
    }
  } catch {}
  return briefingMem
}

function saveBriefingStore() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BRIEFING_KEY, JSON.stringify(briefingMem))
    }
  } catch {}
}

export function getBriefingEntry(seed: number, lesson: number, round: number): BriefingProgress | undefined {
  const s = loadBriefingStore()
  const entry = s[String(lesson)]
  if (!entry || entry.seed !== seed || entry.lesson !== lesson || entry.round !== round) return undefined
  if (typeof entry.lineIndex !== 'number' || entry.lineIndex < 0) return undefined
  return {
    ...entry,
    phase: entry.phase ?? 'opening',
  }
}

export function getBriefingProgress(
  seed: number,
  lesson: number,
  round: number,
  phase: BriefingPhase = 'opening',
): number | undefined {
  const entry = getBriefingEntry(seed, lesson, round)
  if (!entry || (entry.phase ?? 'opening') !== phase) return undefined
  return entry.lineIndex
}

export function saveBriefingProgress(
  seed: number,
  lesson: number,
  round: number,
  lineIndex: number,
  extra?: { phase?: BriefingPhase; queueSig?: string; pendingAction?: 'resolve' | 'rescue' },
): void {
  const s = loadBriefingStore()
  const next: BriefingProgress = {
    seed,
    lesson,
    round,
    lineIndex,
    phase: extra?.phase ?? 'opening',
  }
  if (extra?.queueSig !== undefined) next.queueSig = extra.queueSig
  if (extra?.pendingAction !== undefined) next.pendingAction = extra.pendingAction
  s[String(lesson)] = next
  saveBriefingStore()
}

export function clearBriefingProgress(lesson?: number): void {
  const s = loadBriefingStore()
  if (lesson === undefined) {
    briefingMem = {}
  } else {
    delete s[String(lesson)]
  }
  saveBriefingStore()
}

export function resetBriefingProgressForTest(): void {
  briefingMem = {}
  briefingLoaded = true
  saveBriefingStore()
}

export const CHAR_DELAY_MS = 42
export const COMMA_PAUSE_MS = 165
export const END_PAUSE_MS = 365
export const AUTO_SLOW_HOLD_MS = 1450

const HAN_RE = /[\u4e00-\u9fff]/
const COMMA_RE = /[，、；：,;:]/
const END_RE = /[。！？!?…]/

export function charDelayMs(ch: string): number {
  if (END_RE.test(ch)) return CHAR_DELAY_MS + END_PAUSE_MS
  if (COMMA_RE.test(ch)) return CHAR_DELAY_MS + COMMA_PAUSE_MS
  return CHAR_DELAY_MS
}

export function isHanChar(ch: string): boolean {
  return HAN_RE.test(ch)
}

let tapHintDismissed: boolean | undefined
export function isTapHintDismissed(): boolean {
  if (tapHintDismissed !== undefined) return tapHintDismissed
  try {
    if (typeof localStorage !== 'undefined') {
      tapHintDismissed = localStorage.getItem(TAP_HINT_KEY) === '1'
      return tapHintDismissed
    }
  } catch {}
  tapHintDismissed = false
  return false
}

export function dismissTapHint(): void {
  tapHintDismissed = true
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(TAP_HINT_KEY, '1')
  } catch {}
}

export function resetTapHint(): void {
  tapHintDismissed = false
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(TAP_HINT_KEY)
  } catch {}
}

type StackStore = Record<string, BubbleEntry[]>
let stackMem: StackStore = {}
let stackLoaded = false

function loadStackStore(): StackStore {
  if (stackLoaded) return stackMem
  stackLoaded = true
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STACK_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') stackMem = parsed as StackStore
      }
    }
  } catch {}
  return stackMem
}

function saveStackStore() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STACK_KEY, JSON.stringify(stackMem))
    }
  } catch {}
}

export function getMentorStack(lesson: number): BubbleEntry[] {
  const s = loadStackStore()
  return (s[String(lesson)] ?? []).map((e) => ({ ...e }))
}

export function clearMentorHistory(lesson?: number): void {
  const s = loadStackStore()
  if (lesson === undefined) {
    stackMem = {}
    resetTapHint()
  } else {
    delete s[String(lesson)]
  }
  saveStackStore()
}

export function resetMentorHistoryForTest(): void {
  stackMem = {}
  stackLoaded = true
  resetTapHint()
  saveStackStore()
}

/**
 * Remove expired live action forecasts (`coach` / `warn`) from earlier rounds so cross-round
 * stale warnings or safety promises (e.g. L6 R1 "火球划掉了" on R4) can never persist or highlight.
 */
export function pruneStaleActionBubbles(lesson: number, currentRound: number): boolean {
  const s = loadStackStore()
  const key = String(lesson)
  const list = s[key]
  if (!list?.length) return false
  const filtered = list.filter((e) => !((e.kind === 'coach' || e.kind === 'warn') && e.round < currentRound))
  if (filtered.length === list.length) return false
  s[key] = filtered
  saveStackStore()
  return true
}

/**
 * Two-track de-noised bubble push:
 * - Scripted briefing/demo/rescue lines pass an idempotent `idempotentKey` (phase:lesson:round:idx)
 *   so reload/resume or early skip NEVER duplicates lines already recorded in the stack.
 * - Paragraph track (`rule | demo | rescue | help | warn`): permanently pushes up previous lines.
 * - Live coach track (`coach`): updates in place within the same round if top is already `coach`,
 *   otherwise pushes up previous rule/help/warn/prior-round line.
 * - Consecutive identical texts are deduplicated (promoting `coach` -> `warn`/`help` if needed).
 */
export function pushMentorBubble(
  lesson: number,
  round: number,
  text: string,
  kind: BubbleKind = 'coach',
  idempotentKey?: string,
): 'push' | 'replace' | 'noop' {
  const clean = text.trim()
  if (!clean) return 'noop'
  const s = loadStackStore()
  const key = String(lesson)
  const list = (s[key] ??= [])
  if (idempotentKey) {
    const existing = list.find(
      (e) => e.key === idempotentKey || (!e.key && e.round === round && e.kind === kind && e.text === clean),
    )
    if (existing) {
      let dirty = false
      if (existing.key !== idempotentKey) {
        existing.key = idempotentKey
        dirty = true
      }
      if (existing.text !== clean) {
        existing.text = clean
        dirty = true
      }
      if (dirty) saveStackStore()
      return 'noop'
    }
  }
  const last = list[list.length - 1]
  if (last && last.text === clean) {
    let dirty = false
    if (last.kind === 'coach' && kind !== 'coach') {
      last.kind = kind
      last.round = round
      dirty = true
    }
    if (idempotentKey && !last.key) {
      last.key = idempotentKey
      dirty = true
    }
    if (dirty) saveStackStore()
    return 'noop'
  }
  if (kind === 'coach' && last && last.kind === 'coach' && last.round === round) {
    last.text = clean
    saveStackStore()
    return 'replace'
  }
  const entry: BubbleEntry = idempotentKey ? { round, text: clean, kind, key: idempotentKey } : { round, text: clean, kind }
  list.push(entry)
  if (list.length > MAX_STORED_BUBBLES) list.splice(0, list.length - MAX_STORED_BUBBLES)
  saveStackStore()
  return 'push'
}

export function renderBubbleItemsHtml(
  entries: readonly BubbleEntry[],
  opts: {
    lesson: number
    state: 'idle' | 'typing' | 'waiting'
    hasActive?: boolean
    activeVisibleText?: string
    flash?: boolean
    animateEnter?: boolean
  },
): string {
  const hasActive = opts.hasActive !== false
  const visible = hasActive
    ? entries.slice(-MAX_VISIBLE_BUBBLES)
    : entries.filter((e) => e.kind !== 'coach' && e.kind !== 'warn').slice(-(MAX_VISIBLE_BUBBLES - 1))
  const total = visible.length
  return visible
    .map((entry, idx) => {
      const age = hasActive ? total - 1 - idx : total - idx
      const isActive = hasActive && age === 0
      const shown = isActive && opts.activeVisibleText !== undefined ? opts.activeVisibleText : entry.text
      const cls = [
        'cl-bubble',
        entry.kind === 'warn' ? 'warn' : '',
        isActive && opts.flash ? 'flash' : '',
        isActive && opts.animateEnter ? 'enter' : '',
      ]
        .filter(Boolean)
        .join(' ')
      const remoteTag = opts.lesson === 10 && isActive ? '<span class="mentor-remote-tag">✦ 导师</span>' : ''
      const caret = isActive ? '<span class="bubble-caret" aria-hidden="true">▾</span>' : ''
      return `<div class="${cls}" data-age="${age}" data-kind="${entry.kind}"${isActive ? ` data-state="${opts.state}"` : ''}>${remoteTag}<span class="cl-bubble-text">${esc(shown)}</span>${caret}</div>`
    })
    .join('')
}

export interface MentorNarratorHooks {
  onText: (visibleText: string, fullText: string, state: 'idle' | 'typing' | 'waiting') => void
  onAnnounce?: (fullText: string) => void
  onRecord?: (fullText: string) => void
  isFast?: () => boolean
  isReduced?: () => boolean
  isAutoRead?: () => boolean
  isSilent?: () => boolean
  timers?: MentorTimerBackend
}

/**
 * Manual-turn mentor dialogue controller with Voice A pacing, strict utterance-ID timer rejection,
 * first-tap complete / second-tap advance, and zero residual timers or chirps on stop/skip/dispose.
 */
export class MentorNarrator {
  private hooks: MentorNarratorHooks
  private timers: MentorTimerBackend
  private utteranceId = 0
  private activeTimer: unknown = undefined
  private disposed = false
  private fullText = ''
  private chars: string[] = []
  private charPos = 0
  private state: 'idle' | 'typing' | 'waiting' = 'idle'
  private waitingResolve: ((outcome: 'next' | 'skip' | 'cancel') => void) | null = null
  private waitForUser = false
  private allowAutoAdvance = false
  private paused = false
  private pendingAutoFinish = false

  constructor(hooks: MentorNarratorHooks) {
    this.hooks = hooks
    this.timers = hooks.timers ?? defaultTimers
  }

  get currentUtteranceId(): number {
    return this.utteranceId
  }

  get status(): 'idle' | 'typing' | 'waiting' {
    return this.state
  }

  get isPaused(): boolean {
    return this.paused
  }

  get currentFullText(): string {
    return this.fullText
  }

  private clearTimer() {
    if (this.activeTimer !== undefined) {
      this.timers.clearTimeout(this.activeTimer)
      this.activeTimer = undefined
    }
  }

  private finishWait(outcome: 'next' | 'skip' | 'cancel') {
    const fn = this.waitingResolve
    this.waitingResolve = null
    fn?.(outcome)
  }

  /** Immediately show a full dynamic line without typewriter delay or voice (e.g. live battle forecast). */
  showImmediate(text: string, record = true): void {
    if (this.disposed) return
    this.utteranceId++
    this.clearTimer()
    stopMentorVoice()
    this.finishWait('cancel')
    this.fullText = text
    this.chars = [...text]
    this.charPos = this.chars.length
    this.waitForUser = false
    this.allowAutoAdvance = false
    this.state = 'idle'
    if (record && text) this.hooks.onRecord?.(text)
    if (text) this.hooks.onAnnounce?.(text)
    this.hooks.onText(text, text, 'idle')
  }

  /**
   * Speak a single line with Voice A typewriter pacing, then wait for player tap (manual turn-page)
   * unless `waitForUser === false`. Returns `'next'`, `'skip'`, or `'cancel'`.
   */
  speakLine(
    text: string,
    opts?: { waitForUser?: boolean; allowAutoAdvance?: boolean; silent?: boolean; record?: boolean },
  ): Promise<'next' | 'skip' | 'cancel'> {
    if (this.disposed) return Promise.resolve('cancel')
    const id = ++this.utteranceId
    this.clearTimer()
    stopMentorVoice()
    this.finishWait('cancel')

    this.fullText = text
    this.chars = [...text]
    this.charPos = 0
    this.waitForUser = opts?.waitForUser ?? true
    this.allowAutoAdvance = opts?.allowAutoAdvance ?? true

    if (opts?.record !== false && text) this.hooks.onRecord?.(text)
    if (text) this.hooks.onAnnounce?.(text)

    const fast = this.hooks.isFast?.() ?? getBattleFast()
    const reduced = this.hooks.isReduced?.() ?? isReducedMotion()
    const silent = Boolean(opts?.silent || this.paused || this.hooks.isSilent?.() || fast || reduced || !soundEnabled())

    return new Promise<'next' | 'skip' | 'cancel'>((resolve) => {
      if (id !== this.utteranceId || this.disposed) {
        resolve('cancel')
        return
      }
      this.waitingResolve = resolve

      if (!text) {
        this.state = 'idle'
        this.hooks.onText('', '', 'idle')
        this.finishWait('next')
        return
      }

      if (silent) {
        this.charPos = this.chars.length
        this.state = this.waitForUser ? 'waiting' : 'idle'
        this.hooks.onText(text, text, this.state)
        if (!this.waitForUser) {
          if (this.paused) this.pendingAutoFinish = true
          else this.finishWait('next')
        } else if (!this.paused && this.allowAutoAdvance && (this.hooks.isAutoRead?.() ?? getAutoSlowRead())) {
          this.scheduleAutoAdvance(id)
        }
        return
      }

      this.state = 'typing'
      let hanCount = 0
      const step = () => {
        if (id !== this.utteranceId || this.disposed) return
        if (
          this.paused ||
          this.hooks.isSilent?.() ||
          (this.hooks.isFast?.() ?? getBattleFast()) ||
          (this.hooks.isReduced?.() ?? isReducedMotion()) ||
          !soundEnabled()
        ) {
          this.silenceCurrent()
          return
        }
        const idx = this.charPos
        if (idx >= this.chars.length) {
          this.activeTimer = undefined
          this.state = this.waitForUser ? 'waiting' : 'idle'
          this.hooks.onText(this.fullText, this.fullText, this.state)
          if (!this.waitForUser) {
            this.finishWait('next')
          } else if (!this.paused && this.allowAutoAdvance && (this.hooks.isAutoRead?.() ?? getAutoSlowRead())) {
            this.scheduleAutoAdvance(id)
          }
          return
        }
        const ch = this.chars[idx]
        this.charPos = idx + 1
        const visible = this.chars.slice(0, this.charPos).join('')
        this.hooks.onText(visible, this.fullText, 'typing')

        if (isHanChar(ch)) {
          hanCount++
          if (hanCount % 2 === 1) {
            const nearEnd = this.charPos >= this.chars.length - 2
            playMentorChirp({
              charIndex: hanCount,
              sentenceEnd: nearEnd,
              fast: this.hooks.isFast?.() ?? getBattleFast(),
              reduced: this.hooks.isReduced?.() ?? isReducedMotion(),
            })
          }
        }

        if (this.charPos >= this.chars.length) {
          this.activeTimer = undefined
          this.state = this.waitForUser ? 'waiting' : 'idle'
          this.hooks.onText(this.fullText, this.fullText, this.state)
          if (!this.waitForUser) {
            this.finishWait('next')
          } else if (!this.paused && this.allowAutoAdvance && (this.hooks.isAutoRead?.() ?? getAutoSlowRead())) {
            this.scheduleAutoAdvance(id)
          }
          return
        }

        const delay = charDelayMs(ch)
        this.activeTimer = this.timers.setTimeout(step, delay)
      }

      step()
    })
  }

  private scheduleAutoAdvance(id: number) {
    this.clearTimer()
    if (this.paused || this.disposed) return
    this.activeTimer = this.timers.setTimeout(() => {
      if (id !== this.utteranceId || this.disposed || this.paused) return
      this.activeTimer = undefined
      if (this.state === 'waiting') {
        this.state = 'idle'
        this.finishWait('next')
      }
    }, AUTO_SLOW_HOLD_MS)
  }

  /**
   * Invalidate current typing timer, stop Voice A, and finish revealing the current sentence silently.
   * Ensures toggling sound off->on or 2x->1x mid-line can NEVER resume old sentence chirps.
   */
  silenceCurrent(): void {
    if (this.disposed) return
    stopMentorVoice()
    if (this.state !== 'typing') return
    const id = ++this.utteranceId
    this.clearTimer()
    this.charPos = this.chars.length
    this.state = this.waitForUser ? 'waiting' : 'idle'
    this.hooks.onText(this.fullText, this.fullText, this.state)
    if (!this.waitForUser) {
      if (this.paused) this.pendingAutoFinish = true
      else this.finishWait('next')
    } else if (!this.paused && this.allowAutoAdvance && (this.hooks.isAutoRead?.() ?? getAutoSlowRead())) {
      this.scheduleAutoAdvance(id)
    }
  }

  /**
   * Pause narration & auto-advance completely (e.g. while system menu is open).
   * Cancels pending typing and auto-slow-read timers, stops Voice A, silently finishes visible text,
   * and holds waiting state without advancing until `resume()`.
   */
  pause(): void {
    if (this.disposed) return
    this.paused = true
    this.utteranceId++
    this.clearTimer()
    stopMentorVoice()
    if (this.state === 'typing') {
      this.charPos = this.chars.length
      this.state = this.waitForUser ? 'waiting' : 'idle'
      this.hooks.onText(this.fullText, this.fullText, this.state)
      if (!this.waitForUser) this.pendingAutoFinish = true
    }
  }

  /** Resume after menu closes; preserves waiting state without replaying current line audio. */
  resume(): void {
    if (this.disposed || !this.paused) return
    this.paused = false
    if (this.pendingAutoFinish) {
      this.pendingAutoFinish = false
      this.finishWait('next')
      return
    }
    if (this.state === 'waiting' && this.allowAutoAdvance && (this.hooks.isAutoRead?.() ?? getAutoSlowRead())) {
      this.scheduleAutoAdvance(this.utteranceId)
    }
  }

  /**
   * First tap while typing completes current sentence immediately (stops timers & Voice A).
   * Second tap while waiting advances to next sentence.
   * Returns `'completed'`, `'advanced'`, or `'ignored'`.
   */
  tap(): 'completed' | 'advanced' | 'ignored' {
    if (this.disposed) return 'ignored'
    unlockAudioOnGesture()
    if (this.state === 'typing') {
      this.utteranceId++
      this.clearTimer()
      stopMentorVoice()
      this.charPos = this.chars.length
      this.state = this.waitForUser ? 'waiting' : 'idle'
      this.hooks.onText(this.fullText, this.fullText, this.state)
      if (!this.waitForUser) this.finishWait('next')
      return 'completed'
    }
    if (this.state === 'waiting') {
      this.utteranceId++
      this.clearTimer()
      stopMentorVoice()
      this.state = 'idle'
      this.finishWait('next')
      return 'advanced'
    }
    return 'ignored'
  }

  /** Skip current speaking/waiting line immediately with 0 extra audio sources. */
  skip(): void {
    this.utteranceId++
    this.clearTimer()
    stopMentorVoice()
    this.state = 'idle'
    this.finishWait('skip')
  }

  dispose(): void {
    this.disposed = true
    this.utteranceId++
    this.clearTimer()
    stopMentorVoice()
    this.state = 'idle'
    this.finishWait('cancel')
  }
}
