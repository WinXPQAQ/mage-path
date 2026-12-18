import type { Beat, Element } from './types'

export type FeedbackCue = 'page' | 'spell' | 'turn' | 'reward' | 'victory' | 'defeat'

export type BattleSfxKind =
  | 'cast'
  | 'physical_cast'
  | 'pulse'
  | 'hit'
  | 'heavy_hit'
  | 'block_absorb'
  | 'shield_absorb'
  | 'shield_break'
  | 'mirror_absorb'
  | 'guard_up'
  | 'heal'
  | 'heal_blocked'
  | 'counter'
  | 'split_revive'
  | 'intercept'

export interface BattleSfxOptions {
  element?: Element
  fast?: boolean
  reduced?: boolean
  amount?: number
  subtype?: 'split' | 'revive' | 'quench' | 'parry' | 'backlash' | 'shutdown' | 'cancel' | 'thaw' | 'enemy' | 'player'
}

export type VoicePriority = 0 | 1 | 2 | 3

export interface MentorChirpOptions {
  pitch?: number
  charIndex?: number
  sentenceEnd?: boolean
  fast?: boolean
  reduced?: boolean
}

export interface BattleSfxEvent {
  kind: BattleSfxKind | `feedback:${FeedbackCue}` | 'mentor_chirp'
  opts?: BattleSfxOptions
  priority: VoicePriority
  sources: number
  activeSources: number
  timeMs: number
  merged?: boolean
  dropped?: boolean
  preempted?: number
}

export interface SoundAudioParamLike {
  value?: number
  setValueAtTime(value: number, startTime: number): void
  exponentialRampToValueAtTime(value: number, endTime: number): void
  linearRampToValueAtTime(value: number, endTime: number): void
  cancelScheduledValues?(cancelTime: number): void
}

export interface SoundNodeLike {
  connect(dest: unknown): unknown
  disconnect?(): void
}

export interface SoundGainLike extends SoundNodeLike {
  gain: SoundAudioParamLike
}

export interface SoundOscLike extends SoundNodeLike {
  type: OscillatorType
  frequency: SoundAudioParamLike
  setPeriodicWave?(wave: PeriodicWave): void
  start(when?: number): void
  stop(when?: number): void
  onended?: (() => void) | null
}

export interface SoundBufferSourceLike extends SoundNodeLike {
  buffer: AudioBuffer | null
  start(when?: number): void
  stop(when?: number): void
  onended?: (() => void) | null
}

export interface SoundFilterLike extends SoundNodeLike {
  type: BiquadFilterType
  frequency: SoundAudioParamLike
  Q: SoundAudioParamLike
}

export interface SoundContextLike {
  readonly currentTime: number
  readonly sampleRate: number
  readonly state?: string
  readonly destination: SoundNodeLike
  resume?(): Promise<void> | void
  addEventListener?(type: string, listener: () => void): void
  createOscillator(): SoundOscLike
  createGain(): SoundGainLike
  createPeriodicWave?(real: Float32Array, imag: Float32Array): PeriodicWave
  createBuffer?(channels: number, length: number, sampleRate: number): AudioBuffer
  createBufferSource?(): SoundBufferSourceLike
  createBiquadFilter?(): SoundFilterLike
  createDynamicsCompressor?(): SoundNodeLike & {
    threshold?: SoundAudioParamLike
    knee?: SoundAudioParamLike
    ratio?: SoundAudioParamLike
    attack?: SoundAudioParamLike
    release?: SoundAudioParamLike
  }
  createWaveShaper?(): SoundNodeLike & {
    curve: Float32Array | null
    oversample: OverSampleType
  }
}

export interface SoundBackend {
  nowMs(): number
  createContext(): SoundContextLike | null
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(id: unknown): void
}

interface ActiveVoice {
  id: number
  priority: VoicePriority
  sourceCount: number
  remainingSources: number
  startAudioTime: number
  endAudioTime: number
  ctx: SoundContextLike
  gain: SoundGainLike
  sources: { stop(when?: number): void; disconnect?(): void; onended?: (() => void) | null }[]
  timerId?: unknown
  stopped: boolean
  isMentor?: boolean
}

interface DrainingSlot {
  ctx: SoundContextLike
  stopAt: number
  count: number
}

const MAX_ACTIVE_SOURCES = 8
const MERGE_WINDOW_MS = 40
const MASTER_GAIN = 0.76
const PREEMPT_FADE_SEC = 0.005
const PREEMPT_STOP_SEC = 0.006
const PREEMPT_GAP_SEC = 0.0015
const STOP_FADE_SEC = 0.008
const STOP_CUT_SEC = 0.01

const PRIORITY: Record<BattleSfxKind, 1 | 2 | 3> = {
  cast: 1,
  physical_cast: 1,
  pulse: 1,
  hit: 2,
  heavy_hit: 2,
  block_absorb: 2,
  shield_absorb: 2,
  mirror_absorb: 2,
  guard_up: 2,
  heal: 2,
  heal_blocked: 2,
  shield_break: 3,
  counter: 3,
  split_revive: 3,
  intercept: 3,
}

const FEEDBACK_PRIORITY: Record<FeedbackCue, 1 | 2 | 3> = {
  page: 1,
  spell: 1,
  turn: 1,
  reward: 2,
  victory: 2,
  defeat: 2,
}

const ELEMENT_CAST: Record<Element, { type: OscillatorType; f0: number; f1: number; dur: number; noise?: number }> = {
  火: { type: 'triangle', f0: 260, f1: 430, dur: 0.115, noise: 950 },
  冰: { type: 'sine', f0: 1180, f1: 1580, dur: 0.115 },
  电: { type: 'square', f0: 920, f1: 1620, dur: 0.095 },
  魔: { type: 'sine', f0: 440, f1: 660, dur: 0.115 },
  力: { type: 'triangle', f0: 145, f1: 220, dur: 0.105 },
  光: { type: 'sine', f0: 980, f1: 1470, dur: 0.11 },
  重: { type: 'triangle', f0: 132, f1: 78, dur: 0.13 },
  风: { type: 'sine', f0: 640, f1: 1120, dur: 0.11, noise: 1650 },
  蚀: { type: 'sawtooth', f0: 235, f1: 175, dur: 0.125 },
}

const defaultBackend: SoundBackend = {
  nowMs: () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()),
  createContext: () => {
    const AudioCtor =
      typeof window === 'undefined'
        ? undefined
        : window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return null
    try {
      return new AudioCtor() as unknown as SoundContextLike
    } catch {
      return null
    }
  },
  setTimeout: (fn, ms) => (typeof globalThis.setTimeout === 'function' ? globalThis.setTimeout(fn, ms) : 0),
  clearTimeout: (id) => {
    if (typeof globalThis.clearTimeout === 'function' && id !== undefined) {
      globalThis.clearTimeout(id as ReturnType<typeof setTimeout>)
    }
  },
}

let backend: SoundBackend = defaultBackend
let ctx: SoundContextLike | null = null
const downstream = new WeakMap<object, SoundGainLike>()
const masterBusMap = new WeakMap<object, SoundGainLike>()
const noiseBufferMap = new WeakMap<object, AudioBuffer>()
const watchedCtxSet = new WeakSet<object>()
const activeVoices = new Set<ActiveVoice>()
const activeTimers = new Set<unknown>()
const drainingSlots: DrainingSlot[] = []
const lastClassTime = new Map<string, number>()
let observer: ((ev: BattleSfxEvent) => void) | null = null
let voiceSeq = 0
let suppressDepth = 0
let tutorVoice: ActiveVoice | undefined
let lastMentorChirpMs = -Infinity
const MENTOR_THROTTLE_MS = 80
const MENTOR_BASE_HZ = 234
const MENTOR_DUR_SEC = 0.042
const MENTOR_WAVE_IMAG = new Float32Array([0, 1, 0, -0.052, 0, 0.051, 0, 0.007])
const MENTOR_PITCH_CURVE = [1.0, 1.028, 0.982, 1.016, 0.991]
const mentorWaveMap = new WeakMap<object, PeriodicWave>()

function readStoredEnabled(): boolean {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem('mage-sound') !== 'off'
  } catch {
    return true
  }
}

let enabled = readStoredEnabled()

export const soundEnabled = () => enabled

export function runWithSfxSuppressed<T>(fn: () => T): T {
  suppressDepth++
  try {
    return fn()
  } finally {
    suppressDepth--
  }
}

function isContextPaused(c: SoundContextLike): boolean {
  return c.state === 'suspended' || c.state === 'interrupted'
}

function setMasterGate(targetCtx: SoundContextLike | null, on: boolean) {
  if (!targetCtx) return
  const mg = masterBusMap.get(targetCtx as object)
  if (!mg) return
  try {
    const t = targetCtx.currentTime
    const out = downstream.get(targetCtx as object)
    if (out && (on || isContextPaused(targetCtx))) {
      out.gain.cancelScheduledValues?.(t)
      out.gain.setValueAtTime(on ? 1 : 0, t)
      if (!on) {
        // 挂起时清掉末端开关的自动化事件，避免恢复首采样仍使用原增益。
        out.gain.cancelScheduledValues?.(0)
        out.gain.value = 0
        out.gain.cancelScheduledValues?.(0)
      }
    }
    mg.gain.cancelScheduledValues?.(t)
    if (on) {
      mg.gain.setValueAtTime(MASTER_GAIN, t)
    } else if (isContextPaused(targetCtx)) {
      mg.gain.setValueAtTime(0, t)
    } else {
      const cur = typeof mg.gain.value === 'number' && mg.gain.value > 0.0001 ? Math.min(MASTER_GAIN, mg.gain.value) : MASTER_GAIN
      mg.gain.setValueAtTime(cur, t)
      mg.gain.linearRampToValueAtTime(0, t + STOP_FADE_SEC)
    }
  } catch {}
}

export function setSoundEnabled(on: boolean): boolean {
  enabled = Boolean(on)
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem('mage-sound', enabled ? 'on' : 'off')
  } catch {}
  if (!enabled) {
    stopAllSfx()
    setMasterGate(ctx, false)
  } else {
    setMasterGate(ctx, true)
  }
  return enabled
}

export function toggleSound(): boolean {
  return setSoundEnabled(!enabled)
}

export function setBattleSfxObserver(fn: ((ev: BattleSfxEvent) => void) | null) {
  observer = fn
}

export function setAudioBackendForTest(custom: SoundBackend | null) {
  stopAllSfx()
  ctx = null
  drainingSlots.length = 0
  backend = custom ?? defaultBackend
}

export function resetSoundForTest(initialEnabled?: boolean) {
  stopAllSfx()
  ctx = null
  drainingSlots.length = 0
  lastClassTime.clear()
  lastMentorChirpMs = -Infinity
  tutorVoice = undefined
  suppressDepth = 0
  enabled = initialEnabled ?? readStoredEnabled()
}

export function activeVoiceCount(): number {
  pruneExpired()
  let total = 0
  for (const v of activeVoices) total += v.sourceCount
  return total
}

export function pendingTimerCount(): number {
  return activeTimers.size
}

function getContext(): SoundContextLike | null {
  if (!enabled || suppressDepth > 0) return null
  if (!ctx) ctx = backend.createContext()
  if (!ctx) return null
  if (!watchedCtxSet.has(ctx as object) && typeof ctx.addEventListener === 'function') {
    watchedCtxSet.add(ctx as object)
    const watched = ctx
    try {
      watched.addEventListener?.('statechange', () => {
        if (!enabled) {
          stopAllSfx()
          setMasterGate(watched, false)
        }
      })
    } catch {}
  }
  if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    try {
      Promise.resolve(ctx.resume()).catch(() => {})
    } catch {}
  }
  return ctx
}

function makeSoftClipCurve(): Float32Array {
  const n = 256
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1
    curve[i] = Math.tanh(x * 1.25) * 0.92
  }
  return curve
}

function getMasterBus(targetCtx: SoundContextLike): SoundGainLike {
  const cached = masterBusMap.get(targetCtx as object)
  if (cached) return cached
  const masterGain = targetCtx.createGain()
  const now = targetCtx.currentTime
  masterGain.gain.setValueAtTime(enabled ? MASTER_GAIN : 0, now)
  let tail: SoundNodeLike = masterGain
  if (typeof targetCtx.createDynamicsCompressor === 'function') {
    try {
      const comp = targetCtx.createDynamicsCompressor()
      comp.threshold?.setValueAtTime(-10, now)
      comp.knee?.setValueAtTime(12, now)
      comp.ratio?.setValueAtTime(6, now)
      comp.attack?.setValueAtTime(0.003, now)
      comp.release?.setValueAtTime(0.075, now)
      tail.connect(comp)
      tail = comp
    } catch {}
  }
  if (typeof targetCtx.createWaveShaper === 'function') {
    try {
      const shaper = targetCtx.createWaveShaper()
      shaper.curve = makeSoftClipCurve() as Float32Array<ArrayBuffer>
      shaper.oversample = '2x'
      tail.connect(shaper)
      tail = shaper
    } catch {}
  }
  const out = targetCtx.createGain()
  out.gain.setValueAtTime(enabled ? 1 : 0, now)
  tail.connect(out)
  out.connect(targetCtx.destination)
  downstream.set(targetCtx as object, out)
  masterBusMap.set(targetCtx as object, masterGain)
  return masterGain
}

function getNoiseBuffer(targetCtx: SoundContextLike): AudioBuffer | null {
  const cached = noiseBufferMap.get(targetCtx as object)
  if (cached) return cached
  if (typeof targetCtx.createBuffer !== 'function') return null
  try {
    const sr = Math.max(8000, targetCtx.sampleRate || 44100)
    const len = Math.floor(sr * 0.35)
    const buf = targetCtx.createBuffer(1, len, sr)
    const ch = buf.getChannelData(0)
    let state = 0x13579bdf
    for (let i = 0; i < len; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      ch[i] = (state / 0xffffffff) * 2 - 1
    }
    noiseBufferMap.set(targetCtx as object, buf)
    return buf
  } catch {
    return null
  }
}

function clearVoiceTimer(v: ActiveVoice) {
  if (v.timerId !== undefined) {
    activeTimers.delete(v.timerId)
    backend.clearTimeout(v.timerId)
    v.timerId = undefined
  }
}

/**
 * Release a voice from active tracking.
 * - `mode === 'natural'`: voice already finished on audio clock / onended; disconnect cleanly.
 * - `mode === 'stop'`: mute / skip / dispose cancellation; hard-disconnects suspended or unstarted voices immediately,
 *   and cleanly fades running voices to 0 within 10ms.
 * - `mode === 'preempt'`: evicts a lower-priority voice to free physical source slots; returns the audio timestamp
 *   at which all evicted source nodes are guaranteed to be stopped.
 */
function releaseVoice(v: ActiveVoice, mode: 'natural' | 'stop' | 'preempt'): number {
  if (v.stopped) return v.ctx.currentTime
  v.stopped = true
  if (tutorVoice === v) tutorVoice = undefined
  activeVoices.delete(v)
  clearVoiceTimer(v)
  const t = v.ctx.currentTime
  if (mode === 'natural') {
    for (const s of v.sources) {
      s.onended = null
      try {
        s.disconnect?.()
      } catch {}
    }
    try {
      v.gain.disconnect?.()
    } catch {}
    return t
  }

  const unstartedOrSuspended = isContextPaused(v.ctx) || t < v.startAudioTime
  if (unstartedOrSuspended) {
    try {
      v.gain.gain.cancelScheduledValues?.(t)
      v.gain.gain.setValueAtTime(0, t)
      v.gain.disconnect?.()
    } catch {}
    for (const s of v.sources) {
      s.onended = null
      try {
        s.stop(t)
      } catch {}
      try {
        s.disconnect?.()
      } catch {}
    }
    return t
  }

  const fadeDur = mode === 'preempt' ? PREEMPT_FADE_SEC : STOP_FADE_SEC
  const stopAt = t + (mode === 'preempt' ? PREEMPT_STOP_SEC : STOP_CUT_SEC)
  try {
    v.gain.gain.cancelScheduledValues?.(t)
    const cur = typeof v.gain.gain.value === 'number' && v.gain.gain.value > 0.0001 ? Math.min(1, v.gain.gain.value) : 0.2
    v.gain.gain.setValueAtTime(cur, t)
    v.gain.gain.linearRampToValueAtTime(0, t + fadeDur)
  } catch {}
  for (const s of v.sources) {
    s.onended = null
    try {
      s.stop(stopAt)
    } catch {}
  }
  drainingSlots.push({ ctx: v.ctx, stopAt, count: v.sourceCount })
  return stopAt
}

function pruneDraining() {
  for (let i = drainingSlots.length - 1; i >= 0; i--) {
    const d = drainingSlots[i]
    if (!isContextPaused(d.ctx) && d.ctx.currentTime >= d.stopAt) {
      drainingSlots.splice(i, 1)
    }
  }
}

function pruneExpired() {
  pruneDraining()
  for (const v of [...activeVoices]) {
    if (!isContextPaused(v.ctx) && v.ctx.currentTime >= v.endAudioTime) {
      releaseVoice(v, 'natural')
    }
  }
}

function currentSourceLoad(): number {
  let total = 0
  for (const v of activeVoices) total += v.sourceCount
  return total
}

function drainingLoadAt(targetCtx: SoundContextLike, atTime: number): { count: number; maxStopAt: number } {
  let count = 0
  let maxStopAt = atTime
  for (const d of drainingSlots) {
    if (d.ctx === targetCtx && d.stopAt > atTime) {
      count += d.count
      if (d.stopAt > maxStopAt) maxStopAt = d.stopAt
    }
  }
  return { count, maxStopAt }
}

function ensureHeadroom(
  targetCtx: SoundContextLike,
  needed: number,
  incomingPriority: VoicePriority,
): { ok: boolean; preempted: number; minStartAt: number } {
  pruneExpired()
  let preempted = 0
  let minStartAt = targetCtx.currentTime + 0.004
  while (currentSourceLoad() + needed > MAX_ACTIVE_SOURCES) {
    const candidates = [...activeVoices]
      .filter((v) => v.priority < incomingPriority || (incomingPriority === 3 && v.priority === 3))
      .sort((a, b) => a.priority - b.priority || a.endAudioTime - b.endAudioTime)
    const victim = candidates[0]
    if (!victim) return { ok: false, preempted, minStartAt }
    const stopAt = releaseVoice(victim, 'preempt')
    if (stopAt > targetCtx.currentTime) {
      minStartAt = Math.max(minStartAt, stopAt + PREEMPT_GAP_SEC)
    }
    preempted++
  }
  // Guarantee physical non-overlap with any recently preempted/stopped sources still in their fade-out tail
  const drain = drainingLoadAt(targetCtx, minStartAt)
  if (currentSourceLoad() + drain.count + needed > MAX_ACTIVE_SOURCES) {
    minStartAt = Math.max(minStartAt, drain.maxStopAt + PREEMPT_GAP_SEC)
  }
  return { ok: true, preempted, minStartAt }
}

export function stopMentorVoice(): void {
  if (tutorVoice && !tutorVoice.stopped) {
    releaseVoice(tutorVoice, 'stop')
  }
  tutorVoice = undefined
}

export function stopAllSfx(): void {
  tutorVoice = undefined
  for (const v of [...activeVoices]) releaseVoice(v, 'stop')
  for (const id of [...activeTimers]) {
    activeTimers.delete(id)
    backend.clearTimeout(id)
  }
  lastClassTime.clear()
  lastMentorChirpMs = -Infinity
}

interface SynthResult {
  sources: { stop(when?: number): void; disconnect?(): void; onended?: (() => void) | null }[]
  durationSec: number
  voiceGain: SoundGainLike
}

function connectFilteredNoise(
  targetCtx: SoundContextLike,
  dest: SoundNodeLike,
  t0: number,
  dur: number,
  peak: number,
  filterType: BiquadFilterType,
  freq0: number,
  freq1: number,
  q = 1.4,
): SoundBufferSourceLike | null {
  if (typeof targetCtx.createBufferSource !== 'function') return null
  const buf = getNoiseBuffer(targetCtx)
  if (!buf) return null
  const src = targetCtx.createBufferSource()
  src.buffer = buf
  const ng = targetCtx.createGain()
  ng.gain.setValueAtTime(0.0001, t0)
  ng.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.008, dur * 0.2))
  ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  if (typeof targetCtx.createBiquadFilter === 'function') {
    const flt = targetCtx.createBiquadFilter()
    flt.type = filterType
    flt.frequency.setValueAtTime(freq0, t0)
    if (freq1 !== freq0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), t0 + dur)
    flt.Q.setValueAtTime(q, t0)
    src.connect(flt)
    flt.connect(ng)
  } else {
    src.connect(ng)
  }
  ng.connect(dest)
  src.start(t0)
  src.stop(t0 + dur + 0.015)
  return src
}

function connectTone(
  targetCtx: SoundContextLike,
  dest: SoundNodeLike,
  type: OscillatorType,
  t0: number,
  dur: number,
  f0: number,
  f1: number,
  peak: number,
  filterHz?: number,
): SoundOscLike {
  const osc = targetCtx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(30, f0), t0)
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur)
  const g = targetCtx.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.01, dur * 0.22))
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  if (filterHz && typeof targetCtx.createBiquadFilter === 'function') {
    const flt = targetCtx.createBiquadFilter()
    flt.type = 'lowpass'
    flt.frequency.setValueAtTime(filterHz, t0)
    flt.Q.setValueAtTime(1.1, t0)
    osc.connect(flt)
    flt.connect(g)
  } else {
    osc.connect(g)
  }
  g.connect(dest)
  osc.start(t0)
  osc.stop(t0 + dur + 0.015)
  return osc
}

function durationScale(kind: BattleSfxKind, opts?: BattleSfxOptions): number {
  const critical = PRIORITY[kind] === 3
  if (opts?.reduced) return critical ? 0.74 : 0.5
  if (opts?.fast) return critical ? 0.84 : 0.64
  return 1
}

function estimatedSources(kind: BattleSfxKind, opts?: BattleSfxOptions): number {
  if (kind === 'cast') return opts?.element === '火' || opts?.element === '风' ? 2 : 1
  if (kind === 'pulse') return 1
  if (kind === 'guard_up' || kind === 'heal_blocked' || kind === 'shield_absorb' || kind === 'mirror_absorb') return 1
  return 2
}

function synthBattle(targetCtx: SoundContextLike, kind: BattleSfxKind, opts: BattleSfxOptions | undefined, t0: number): SynthResult {
  const bus = getMasterBus(targetCtx)
  const voiceGain = targetCtx.createGain()
  voiceGain.gain.setValueAtTime(1, t0)
  voiceGain.connect(bus)
  const scale = durationScale(kind, opts)
  const sources: { stop(when?: number): void; disconnect?(): void; onended?: (() => void) | null }[] = []
  let dur = 0.14 * scale

  switch (kind) {
    case 'cast': {
      const cfg = ELEMENT_CAST[opts?.element ?? '魔']
      dur = cfg.dur * scale
      const filterHz = cfg.type === 'sawtooth' ? 760 : cfg.type === 'square' ? 1850 : undefined
      sources.push(connectTone(targetCtx, voiceGain, cfg.type, t0, dur, cfg.f0, cfg.f1, 0.11, filterHz))
      if (cfg.noise) {
        const n = connectFilteredNoise(targetCtx, voiceGain, t0, dur * 0.9, 0.08, 'bandpass', cfg.noise, cfg.noise * 1.4, 1.8)
        if (n) sources.push(n)
      }
      break
    }
    case 'physical_cast': {
      dur = 0.11 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 128, 76, 0.11))
      const n = connectFilteredNoise(targetCtx, voiceGain, t0, dur * 0.85, 0.1, 'bandpass', 420, 210, 1.3)
      if (n) sources.push(n)
      break
    }
    case 'pulse': {
      dur = 0.055 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 290, 145, 0.085))
      break
    }
    case 'hit': {
      dur = 0.135 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 195, 76, 0.2))
      const n = connectFilteredNoise(targetCtx, voiceGain, t0, dur * 0.55, 0.14, 'bandpass', 920, 320, 1.2)
      if (n) sources.push(n)
      break
    }
    case 'heavy_hit': {
      dur = 0.22 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 138, 44, 0.3))
      const n = connectFilteredNoise(targetCtx, voiceGain, t0, dur * 0.65, 0.22, 'lowpass', 780, 180, 1.1)
      if (n) sources.push(n)
      break
    }
    case 'block_absorb': {
      dur = 0.125 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 520, 310, 0.17, 1500))
      const n = connectFilteredNoise(targetCtx, voiceGain, t0, dur * 0.45, 0.1, 'bandpass', 1450, 750, 2.5)
      if (n) sources.push(n)
      break
    }
    case 'shield_absorb': {
      dur = 0.145 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'sine', t0, dur, 680, 520, 0.16))
      break
    }
    case 'mirror_absorb': {
      dur = 0.14 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'sine', t0, dur, 1440, 1060, 0.15))
      break
    }
    case 'shield_break': {
      dur = 0.28 * scale
      const n = connectFilteredNoise(targetCtx, voiceGain, t0, dur * 0.85, 0.26, 'highpass', 1800, 720, 1.6)
      if (n) sources.push(n)
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 1280, 380, 0.22))
      break
    }
    case 'guard_up': {
      dur = 0.15 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 300, 465, 0.13))
      break
    }
    case 'heal': {
      dur = 0.24 * scale
      const step = 0.08 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'sine', t0, dur * 0.65, 523, 659, 0.13))
      sources.push(connectTone(targetCtx, voiceGain, 'sine', t0 + step, dur - step, 659, 784, 0.12))
      break
    }
    case 'heal_blocked': {
      dur = 0.15 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 290, 168, 0.15, 700))
      break
    }
    case 'counter': {
      dur = 0.26 * scale
      const step = 0.055 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur * 0.6, 740, 988, 0.21))
      sources.push(connectTone(targetCtx, voiceGain, 'sine', t0 + step, dur - step, 1110, 1480, 0.19))
      break
    }
    case 'split_revive': {
      dur = 0.29 * scale
      const step = 0.085 * scale
      if (opts?.subtype === 'split') {
        sources.push(connectTone(targetCtx, voiceGain, 'sawtooth', t0, dur * 0.55, 185, 115, 0.17, 620))
        sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0 + step, dur - step, 240, 360, 0.18, 920))
      } else {
        sources.push(connectTone(targetCtx, voiceGain, 'sine', t0, dur * 0.6, 480, 720, 0.17))
        sources.push(connectTone(targetCtx, voiceGain, 'sine', t0 + step, dur - step, 720, 1080, 0.18))
      }
      break
    }
    case 'intercept': {
      dur = 0.22 * scale
      const step = 0.06 * scale
      sources.push(connectTone(targetCtx, voiceGain, 'sine', t0, dur * 0.55, 660, 880, 0.19))
      sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0 + step, dur - step, 880, 440, 0.16))
      break
    }
  }
  return { sources, durationSec: dur, voiceGain }
}

function synthFeedback(targetCtx: SoundContextLike, cue: FeedbackCue, t0: number): SynthResult {
  const bus = getMasterBus(targetCtx)
  const voiceGain = targetCtx.createGain()
  voiceGain.gain.setValueAtTime(1, t0)
  voiceGain.connect(bus)
  const sources: { stop(when?: number): void; disconnect?(): void; onended?: (() => void) | null }[] = []
  let dur = 0.12
  if (cue === 'page') {
    dur = 0.075
    sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 520, 620, 0.08))
  } else if (cue === 'spell') {
    dur = 0.11
    sources.push(connectTone(targetCtx, voiceGain, 'sine', t0, dur, 392, 587, 0.095))
  } else if (cue === 'turn') {
    dur = 0.15
    sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, dur, 330, 440, 0.085))
  } else if (cue === 'reward') {
    dur = 0.22
    sources.push(connectTone(targetCtx, voiceGain, 'sine', t0, 0.13, 523, 659, 0.11))
    sources.push(connectTone(targetCtx, voiceGain, 'sine', t0 + 0.07, 0.15, 659, 784, 0.11))
  } else if (cue === 'victory') {
    dur = 0.3
    sources.push(connectTone(targetCtx, voiceGain, 'sine', t0, 0.16, 523, 659, 0.12))
    sources.push(connectTone(targetCtx, voiceGain, 'sine', t0 + 0.1, 0.2, 784, 1046, 0.12))
  } else {
    dur = 0.28
    sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0, 0.16, 294, 220, 0.12))
    sources.push(connectTone(targetCtx, voiceGain, 'triangle', t0 + 0.1, 0.18, 220, 175, 0.11))
  }
  return { sources, durationSec: dur, voiceGain }
}

function registerVoice(
  targetCtx: SoundContextLike,
  priority: VoicePriority,
  res: SynthResult,
  t0: number,
): ActiveVoice {
  const endAudioTime = t0 + res.durationSec + 0.018
  const waitMs = Math.max(25, Math.ceil((endAudioTime - targetCtx.currentTime) * 1000) + 12)
  const voice: ActiveVoice = {
    id: ++voiceSeq,
    priority,
    sourceCount: Math.max(1, res.sources.length),
    remainingSources: res.sources.length,
    startAudioTime: t0,
    endAudioTime,
    ctx: targetCtx,
    gain: res.voiceGain,
    sources: res.sources,
    stopped: false,
  }
  for (const s of res.sources) {
    try {
      s.onended = () => {
        if (voice.stopped) return
        voice.remainingSources--
        if (voice.remainingSources <= 0) releaseVoice(voice, 'natural')
      }
    } catch {}
  }
  const timerId = backend.setTimeout(() => {
    activeTimers.delete(timerId)
    if (voice.timerId === timerId) voice.timerId = undefined
    if (voice.stopped) return
    // Only release when the audio clock has genuinely reached endAudioTime (never release early while suspended!).
    if (!isContextPaused(voice.ctx) && voice.ctx.currentTime >= voice.endAudioTime) {
      releaseVoice(voice, 'natural')
    }
  }, waitMs)
  voice.timerId = timerId
  activeTimers.add(timerId)
  activeVoices.add(voice)
  return voice
}

/** Render a single battle SFX directly onto an OfflineAudioContext (or any BaseAudioContext) for waveform verification. */
export function renderBattleSfxOnContext(
  targetCtx: SoundContextLike,
  kind: BattleSfxKind,
  opts?: BattleSfxOptions,
  startAt = 0,
): number {
  getMasterBus(targetCtx)
  setMasterGate(targetCtx, true)
  const res = synthBattle(targetCtx, kind, opts, startAt)
  return res.durationSec
}

export function playBattleSfx(kind: BattleSfxKind, opts?: BattleSfxOptions): boolean {
  if (!enabled || suppressDepth > 0) return false
  if (kind === 'pulse' && opts?.reduced) return false
  const nowMs = backend.nowMs()
  const priority = PRIORITY[kind]
  const mergeKey = kind === 'split_revive' ? `split_revive:${opts?.subtype ?? 'any'}` : kind
  const prevMs = lastClassTime.get(mergeKey)
  if (prevMs !== undefined && nowMs - prevMs < MERGE_WINDOW_MS) {
    observer?.({
      kind,
      opts,
      priority,
      sources: 0,
      activeSources: activeVoiceCount(),
      timeMs: nowMs,
      merged: true,
    })
    return false
  }
  const targetCtx = getContext()
  if (!targetCtx) {
    observer?.({
      kind,
      opts,
      priority,
      sources: 0,
      activeSources: activeVoiceCount(),
      timeMs: nowMs,
      dropped: true,
    })
    return false
  }
  setMasterGate(targetCtx, true)
  const needed = estimatedSources(kind, opts)
  const room = ensureHeadroom(targetCtx, needed, priority)
  if (!room.ok) {
    observer?.({
      kind,
      opts,
      priority,
      sources: 0,
      activeSources: currentSourceLoad(),
      timeMs: nowMs,
      dropped: true,
    })
    return false
  }
  try {
    const t0 = room.minStartAt
    const res = synthBattle(targetCtx, kind, opts, t0)
    const voice = registerVoice(targetCtx, priority, res, t0)
    lastClassTime.set(mergeKey, nowMs)
    observer?.({
      kind,
      opts,
      priority,
      sources: voice.sourceCount,
      activeSources: currentSourceLoad(),
      timeMs: nowMs,
      preempted: room.preempted || undefined,
    })
    return true
  } catch {
    return false
  }
}

export function unlockAudioOnGesture(): void {
  if (!enabled || suppressDepth > 0) return
  if (!ctx) ctx = backend.createContext()
  if (!ctx) return
  if (!watchedCtxSet.has(ctx as object) && typeof ctx.addEventListener === 'function') {
    watchedCtxSet.add(ctx as object)
    const watched = ctx
    try {
      watched.addEventListener?.('statechange', () => {
        if (!enabled) {
          stopAllSfx()
          setMasterGate(watched, false)
        }
      })
    } catch {}
  }
  if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    try {
      Promise.resolve(ctx.resume()).catch(() => {})
    } catch {}
  }
}

export function playMentorChirp(opts?: MentorChirpOptions): boolean {
  if (!enabled || suppressDepth > 0) return false
  if (opts?.fast || opts?.reduced) return false
  const nowMs = backend.nowMs()
  if (nowMs - lastMentorChirpMs < MENTOR_THROTTLE_MS) {
    observer?.({
      kind: 'mentor_chirp',
      priority: 0,
      sources: 0,
      activeSources: activeVoiceCount(),
      timeMs: nowMs,
      merged: true,
    })
    return false
  }
  if (!ctx) ctx = backend.createContext()
  const targetCtx = ctx
  if (!targetCtx || targetCtx.state === 'closed' || isContextPaused(targetCtx)) {
    observer?.({
      kind: 'mentor_chirp',
      priority: 0,
      sources: 0,
      activeSources: activeVoiceCount(),
      timeMs: nowMs,
      dropped: true,
    })
    return false
  }
  if (!watchedCtxSet.has(targetCtx as object) && typeof targetCtx.addEventListener === 'function') {
    watchedCtxSet.add(targetCtx as object)
    const watched = targetCtx
    try {
      watched.addEventListener?.('statechange', () => {
        if (!enabled) {
          stopAllSfx()
          setMasterGate(watched, false)
        }
      })
    } catch {}
  }
  // Mentor occupies at most 1 source; release any residual previous mentor voice before checking room.
  if (tutorVoice && !tutorVoice.stopped) {
    releaseVoice(tutorVoice, 'stop')
    tutorVoice = undefined
  }
  setMasterGate(targetCtx, true)
  const room = ensureHeadroom(targetCtx, 1, 0)
  if (!room.ok) {
    observer?.({
      kind: 'mentor_chirp',
      priority: 0,
      sources: 0,
      activeSources: currentSourceLoad(),
      timeMs: nowMs,
      dropped: true,
    })
    return false
  }
  try {
    const t = room.minStartAt
    const d = MENTOR_DUR_SEC
    const basePitch =
      opts?.pitch ??
      MENTOR_BASE_HZ * MENTOR_PITCH_CURVE[(opts?.charIndex ?? 0) % MENTOR_PITCH_CURVE.length] * (opts?.sentenceEnd ? 0.935 : 1)
    const bus = getMasterBus(targetCtx)
    const out = targetCtx.createGain()
    out.gain.setValueAtTime(1, t)
    const env = targetCtx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(0.081, t + 0.005)
    env.gain.linearRampToValueAtTime(0.052, t + d * 0.54)
    env.gain.linearRampToValueAtTime(0, t + d)

    const osc = targetCtx.createOscillator()
    if (typeof targetCtx.createPeriodicWave === 'function' && typeof osc.setPeriodicWave === 'function') {
      let wave = mentorWaveMap.get(targetCtx as object)
      if (!wave) {
        wave = targetCtx.createPeriodicWave(new Float32Array(MENTOR_WAVE_IMAG.length), MENTOR_WAVE_IMAG)
        mentorWaveMap.set(targetCtx as object, wave)
      }
      osc.setPeriodicWave(wave)
    } else {
      osc.type = 'triangle'
    }
    osc.frequency.setValueAtTime(Math.max(40, basePitch * 1.025), t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, basePitch * 0.94), t + d)

    if (typeof targetCtx.createBiquadFilter === 'function') {
      const flt = targetCtx.createBiquadFilter()
      flt.type = 'bandpass'
      flt.frequency.setValueAtTime(440, t)
      flt.Q.setValueAtTime(0.58, t)
      osc.connect(flt)
      flt.connect(env)
    } else {
      osc.connect(env)
    }
    env.connect(out)
    out.connect(bus)
    osc.start(t)
    osc.stop(t + d + 0.001)

    const voice = registerVoice(targetCtx, 0, { sources: [osc], durationSec: d + 0.001, voiceGain: out }, t)
    voice.isMentor = true
    tutorVoice = voice
    lastMentorChirpMs = nowMs
    observer?.({
      kind: 'mentor_chirp',
      priority: 0,
      sources: 1,
      activeSources: currentSourceLoad(),
      timeMs: nowMs,
    })
    return true
  } catch {
    return false
  }
}

export function feedback(cue: FeedbackCue): void {
  if (!enabled || suppressDepth > 0) return
  const nowMs = backend.nowMs()
  const mergeKey = 'feedback:' + cue
  const prevMs = lastClassTime.get(mergeKey)
  const priority = FEEDBACK_PRIORITY[cue]
  if (prevMs !== undefined && nowMs - prevMs < MERGE_WINDOW_MS) {
    observer?.({
      kind: `feedback:${cue}`,
      priority,
      sources: 0,
      activeSources: activeVoiceCount(),
      timeMs: nowMs,
      merged: true,
    })
    return
  }
  const targetCtx = getContext()
  if (!targetCtx) return
  setMasterGate(targetCtx, true)
  const needed = ['reward', 'victory', 'defeat'].includes(cue) ? 2 : 1
  const room = ensureHeadroom(targetCtx, needed, priority)
  if (!room.ok) return
  try {
    const t0 = room.minStartAt
    const res = synthFeedback(targetCtx, cue, t0)
    const voice = registerVoice(targetCtx, priority, res, t0)
    lastClassTime.set(mergeKey, nowMs)
    observer?.({
      kind: `feedback:${cue}`,
      priority,
      sources: voice.sourceCount,
      activeSources: currentSourceLoad(),
      timeMs: nowMs,
      preempted: room.preempted || undefined,
    })
  } catch {}
}

// ---------- Beat-to-SFX Deterministic Classifier (Shared by Formal Battle, Classroom & Unit Tests) ----------

const PLAYER_COUNTER_EFFECTS = new Set(['cancel', 'quench', 'parry_break', 'backlash', 'shutdown', 'thaw_delay'])

export function classifyBeatWindupSfx(beat: Beat): { kind: BattleSfxKind; opts: BattleSfxOptions } | null {
  if (beat.turnStart || beat.side === 'world') return null
  if (beat.side === 'enemy') {
    if (beat.tier === '物理' || !beat.element) {
      return { kind: 'physical_cast', opts: { subtype: 'enemy' } }
    }
    return { kind: 'cast', opts: { element: beat.element, subtype: 'enemy' } }
  }
  return { kind: 'cast', opts: { element: beat.element, subtype: 'player' } }
}

export function classifyBeatLandSfx(beat: Beat): { kind: BattleSfxKind; opts: BattleSfxOptions }[] {
  const out: { kind: BattleSfxKind; opts: BattleSfxOptions }[] = []

  // 1. Round transition events (Venom Mother split / Twin Mirrors direct or DoT revive)
  if (beat.turnStart) {
    const evs = beat.transitionEvents ?? []
    if (evs.some((e) => e.kind === 'split')) {
      out.push({ kind: 'split_revive', opts: { subtype: 'split', element: '蚀' } })
    }
    if (evs.some((e) => e.kind === 'revive')) {
      out.push({ kind: 'split_revive', opts: { subtype: 'revive', element: '光' } })
    }
    return out
  }

  const popups = beat.popups ?? []
  const effects = beat.queueEffects ?? []
  const before = beat.before
  const after = beat.after

  const playerShieldBroke = Boolean((before?.shield ?? 0) > 0 && (after?.shield ?? 0) === 0)
  const playerHpLoss = Math.max(0, (before?.hp ?? 0) - (after?.hp ?? 0))
  const playerShieldLoss = Math.max(0, (before?.shield ?? 0) - (after?.shield ?? 0))
  const playerBlockLoss = Math.max(0, (before?.block ?? 0) - (after?.block ?? 0))
  const playerBlockGain = Math.max(0, (after?.block ?? 0) - (before?.block ?? 0))
  const playerShieldGain = Math.max(0, (after?.shield ?? 0) - (before?.shield ?? 0))

  // Compute enemy HP/block changes matched by entityId (falling back to index)
  let maxEnemyHpLoss = 0
  let anyEnemyBlockLoss = false
  let anyEnemyBlockGain = false
  let anyEnemyHeal = false
  if (before && after) {
    for (const be of before.enemies) {
      const ae =
        (be.entityId ? after.enemies.find((x) => x.entityId === be.entityId) : undefined) ?? after.enemies[be.index]
      if (!ae) continue
      const loss = Math.max(0, be.hp - ae.hp)
      if (loss > maxEnemyHpLoss) maxEnemyHpLoss = loss
      if (be.block > ae.block) anyEnemyBlockLoss = true
      if (ae.block > be.block) anyEnemyBlockGain = true
      if (ae.hp > be.hp) anyEnemyHeal = true
    }
  }

  // 2. High-priority player shield break (strictly once per beat, even on multi-hit against 1 shield)
  if (playerShieldBroke) {
    out.push({ kind: 'shield_break', opts: { element: beat.element } })
    return out
  }

  // 3. High-priority player counter / break-move success (deduped to 1 per beat; excludes enemy mirror/cover/intercept & death-rattle)
  const hasCounterEffect = effects.some((fx) => PLAYER_COUNTER_EFFECTS.has(fx.kind))
  const hasCounterPopup = popups.some(
    (p) =>
      (p.kind === 'counter' && p.targetSide === 'enemy') ||
      (p.kind === 'parry' && (p.text.includes('挡一破二') || p.text.includes('架返'))),
  )
  if (hasCounterEffect || hasCounterPopup) {
    const sub: BattleSfxOptions['subtype'] = effects.some((fx) => fx.kind === 'quench')
      ? 'quench'
      : effects.some((fx) => fx.kind === 'parry_break')
        ? 'parry'
        : effects.some((fx) => fx.kind === 'backlash')
          ? 'backlash'
          : effects.some((fx) => fx.kind === 'shutdown')
            ? 'shutdown'
            : effects.some((fx) => fx.kind === 'thaw_delay')
              ? 'thaw'
              : 'cancel'
    out.push({ kind: 'counter', opts: { element: beat.element, subtype: sub } })
    return out
  }

  // 4. Heal & heal-blocked
  const healBlocked = Boolean(beat.healBlocked || popups.some((p) => p.kind === 'blocked_heal'))
  if (healBlocked) {
    out.push({ kind: 'heal_blocked', opts: { element: beat.element } })
    return out
  }
  const playerHealed = (after?.hp ?? 0) > (before?.hp ?? 0)
  if (beat.actionKind === 'heal') {
    if (playerHealed || anyEnemyHeal || popups.some((p) => p.kind === 'heal' && (p.amount ?? 0) > 0)) {
      out.push({ kind: 'heal', opts: { element: beat.element } })
    }
    return out
  }

  // 5. Mirror absorb / immune / attack impact
  const mirrorHits = popups.filter((p) => p.kind === 'parry' && p.text.includes('光镜')).length
  const totalHits = Math.max(1, beat.actualHits ?? beat.hits ?? 1)
  const effectiveHits = Math.max(1, totalHits - mirrorHits)

  if (beat.side === 'player') {
    if (maxEnemyHpLoss > 0) {
      const perHit =
        beat.maxSingleHitDamage && beat.maxSingleHitDamage > 0
          ? beat.maxSingleHitDamage
          : Math.floor(maxEnemyHpLoss / effectiveHits)
      out.push({ kind: perHit >= 8 ? 'heavy_hit' : 'hit', opts: { element: beat.element, amount: perHit } })
      return out
    }
    if (mirrorHits > 0) {
      out.push({ kind: 'mirror_absorb', opts: { element: '光' } })
      return out
    }
    if (beat.immuneBlocked || anyEnemyBlockLoss) {
      out.push({ kind: 'block_absorb', opts: { element: beat.element } })
      return out
    }
    if (beat.actionKind === 'block' || beat.actionKind === 'shield' || beat.actionKind === 'field' || playerBlockGain > 0 || playerShieldGain > 0) {
      out.push({ kind: 'guard_up', opts: { element: beat.element } })
      return out
    }
    return out
  }

  if (beat.side === 'enemy') {
    if (beat.actionKind === 'attack') {
      // Redirected or reflected attack hitting an enemy
      if (beat.targetSide === 'enemy' && maxEnemyHpLoss > 0) {
        const perHit = Math.floor(maxEnemyHpLoss / effectiveHits)
        out.push({ kind: perHit >= 8 ? 'heavy_hit' : 'hit', opts: { element: beat.element, amount: perHit } })
        return out
      }
      if (playerHpLoss > 0) {
        let perHit = Math.floor(playerHpLoss / effectiveHits)
        if (beat.hitDetails?.length) {
          let remBlock = before?.block ?? 0
          let remShield = before?.shield ?? 0
          let maxSingle = 0
          for (const d of beat.hitDetails) {
            if (d.side !== 'player') continue
            let dmg = Math.max(0, d.damage)
            const blocked = Math.min(remBlock, dmg)
            remBlock -= blocked
            dmg -= blocked
            if (dmg > 0 && remShield > 0) {
              if (dmg >= remShield) {
                remShield = 0
                maxSingle = Math.max(maxSingle, 1)
              } else {
                remShield -= dmg
              }
            } else if (dmg > 0) {
              maxSingle = Math.max(maxSingle, dmg)
            }
          }
          if (maxSingle > 0) perHit = Math.min(playerHpLoss, maxSingle)
        }
        out.push({ kind: perHit >= 8 ? 'heavy_hit' : 'hit', opts: { element: beat.element, amount: perHit } })
        return out
      }
      if (playerShieldLoss > 0) {
        out.push({ kind: 'shield_absorb', opts: { element: beat.element } })
        return out
      }
      if (playerBlockLoss > 0 || anyEnemyBlockLoss) {
        out.push({ kind: 'block_absorb', opts: { element: beat.element } })
        return out
      }
      if (mirrorHits > 0) {
        out.push({ kind: 'mirror_absorb', opts: { element: '光' } })
        return out
      }
      return out
    }
    if (beat.actionKind === 'block' || anyEnemyBlockGain) {
      out.push({ kind: 'guard_up', opts: { element: beat.element } })
      return out
    }
  }

  return out
}

export function playBeatWindupSfx(beat: Beat, opts?: { fast?: boolean; reduced?: boolean }): boolean {
  const cue = classifyBeatWindupSfx(beat)
  if (!cue) return false
  return playBattleSfx(cue.kind, { ...cue.opts, fast: opts?.fast, reduced: opts?.reduced })
}

export function playBeatLandSfx(beat: Beat, opts?: { fast?: boolean; reduced?: boolean }): boolean {
  const cues = classifyBeatLandSfx(beat)
  let played = false
  for (const cue of cues) {
    if (playBattleSfx(cue.kind, { ...cue.opts, fast: opts?.fast, reduced: opts?.reduced })) played = true
  }
  return played
}

/** Merge concurrent same-group beats (e.g. L9 dual enemies striking in the same beat) into one highest-priority land sound. */
export function playGroupLandSfx(beats: Beat[], opts?: { fast?: boolean; reduced?: boolean }): boolean {
  const all = beats.flatMap((b) => classifyBeatLandSfx(b))
  if (!all.length) return false
  all.sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind] || (b.opts.amount ?? 0) - (a.opts.amount ?? 0))
  const top = all[0]
  return playBattleSfx(top.kind, { ...top.opts, fast: opts?.fast, reduced: opts?.reduced })
}
