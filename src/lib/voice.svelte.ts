// "The Undertaker": Kokoro TTS in a worker, played slowed down with a sub-octave double and a big reverb.
// Until the model is downloaded (~90 MB, cached after the first run) the browser's own voice stands in.
import * as Tone from 'tone'
import { ui } from './state.svelte'
import { duck } from './spotify.svelte'

const VOICE = 'bm_george'
let worker: Worker | null = null
let kokoroReady = false
let enabled = true
let chain: Tone.ToneAudioNode | null = null
let nextId = 0
const pending = new Map<number, (a: { samples?: Float32Array; rate?: number }) => void>()
let queue: Promise<void> = Promise.resolve()
let queued = 0

export const voiceStatus = $state({ state: 'off' as 'off' | 'loading' | 'kokoro' | 'browser' })

export function initVoice() {
  worker = new Worker(new URL('./voice.worker.ts', import.meta.url), { type: 'module' })
  voiceStatus.state = 'loading'
  worker.onmessage = ({ data }) => {
    if (data.type === 'ready') (kokoroReady = true), (voiceStatus.state = 'kokoro')
    if (data.type === 'error') (voiceStatus.state = 'browser'), console.warn('kokoro failed', data.error)
    if (data.type === 'audio') pending.get(data.id)?.(data), pending.delete(data.id)
  }
  worker.postMessage({ type: 'load' })
}

export const setVoiceEnabled = (on: boolean) => (enabled = on)

function getChain() {
  if (chain) return chain
  const out = new Tone.Volume(2).toDestination()
  const verb = new Tone.Reverb({ decay: 3.5, wet: 0.3 }).connect(out)
  const low = new Tone.PitchShift({ pitch: -12, wet: 1 }).connect(new Tone.Volume(-10).connect(verb))
  const eq = new Tone.EQ3({ low: 5, mid: 0, high: -3 }).connect(verb)
  const input = new Tone.Gain(1)
  input.connect(eq)
  input.connect(low)
  return (chain = input)
}

function generate(text: string) {
  return new Promise<{ samples?: Float32Array; rate?: number }>((r) => {
    const id = ++nextId
    pending.set(id, r)
    worker!.postMessage({ type: 'say', id, text, voice: VOICE })
    setTimeout(() => pending.has(id) && (pending.delete(id), r({})), 12000)
  })
}

function playSamples(samples: Float32Array, rate: number) {
  return new Promise<void>((done) => {
    const ctx = Tone.getContext().rawContext as AudioContext
    const buf = ctx.createBuffer(1, samples.length, rate)
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = 0.86
    Tone.connect(src, getChain())
    src.onended = () => done()
    src.start()
  })
}

function browserSay(text: string) {
  return new Promise<void>((done) => {
    if (!('speechSynthesis' in window)) return done()
    const u = new SpeechSynthesisUtterance(text)
    u.pitch = 0.1
    u.rate = 0.85
    u.onend = u.onerror = () => done()
    speechSynthesis.speak(u)
    setTimeout(done, 10000)
  })
}

/** Queue a line. Returns when it has been spoken (or skipped). Stale lines are dropped if the table moves faster than the voice. */
export function say(text: string) {
  if (!enabled || !text) return Promise.resolve()
  if (queued > 1) return Promise.resolve()
  queued++
  const audio = kokoroReady ? generate(text) : null
  const job = queue.then(async () => {
    ui.subtitle = text
    duck(true)
    const a = audio ? await audio : null
    if (a?.samples) await playSamples(a.samples, a.rate!)
    else await browserSay(text)
    duck(false)
    ui.subtitle = ''
    queued--
  })
  queue = job
  return job
}
