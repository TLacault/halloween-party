// "The Undertaker": Piper TTS in a worker (French "tom" or English "alan"), clear by default.
// The creepy effect (slower, sub-octave double, more reverb) is an opt-in setting.
import * as Tone from 'tone'
import { ui } from './state.svelte'
import { duck } from './spotify.svelte'
import { settings, type Lang } from './settings.svelte'

const VOICES: Record<Lang, string> = { fr: 'fr_FR-tom-medium', en: 'en_GB-alan-medium' }

export const voiceStatus = $state({ state: 'off' as 'off' | 'loading' | 'ready' | 'error', progress: 0, voice: '' })

let worker: Worker | null = null
let nextId = 0
const pending = new Map<number, (buf: ArrayBuffer | null) => void>()
let queue: Promise<void> = Promise.resolve()
let queued = 0

export function initVoice() {
  worker = new Worker(new URL('./voice.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress' && data.total) voiceStatus.progress = data.loaded / data.total
    if (data.type === 'ready') (voiceStatus.state = 'ready'), (voiceStatus.progress = 1)
    if (data.type === 'error') (voiceStatus.state = 'error'), console.warn('[voice]', data.error)
    if (data.type === 'audio') pending.get(data.id)?.(data.buf ?? null), pending.delete(data.id)
  }
  loadVoice(settings.lang)
}

export function loadVoice(lang: Lang) {
  if (!worker || voiceStatus.voice === VOICES[lang]) return
  voiceStatus.voice = VOICES[lang]
  voiceStatus.state = 'loading'
  voiceStatus.progress = 0
  worker.postMessage({ type: 'load', voice: VOICES[lang] })
}

// Two chains built once: clear (light room) and creepy (sub-octave double, big reverb).
let clear: Tone.Gain | null = null
let creepy: Tone.Gain | null = null
let out: Tone.Volume | null = null
function chains() {
  if (out) return
  out = new Tone.Volume(0).toDestination()
  const room = new Tone.Reverb({ decay: 1.6, wet: 0.12 }).connect(out)
  clear = new Tone.Gain(1).connect(room)
  const cave = new Tone.Reverb({ decay: 3.5, wet: 0.3 }).connect(out)
  const low = new Tone.PitchShift({ pitch: -12 }).connect(new Tone.Volume(-16).connect(cave))
  creepy = new Tone.Gain(1)
  creepy.connect(cave)
  creepy.connect(low)
}

function generate(text: string) {
  return new Promise<ArrayBuffer | null>((r) => {
    const id = ++nextId
    pending.set(id, r)
    worker!.postMessage({ type: 'say', id, text })
    setTimeout(() => pending.has(id) && (pending.delete(id), r(null)), 15000)
  })
}

// Whatever is speaking right now, so a new card can cut it off.
let stopCurrent: (() => void) | null = null
let generation = 0

async function play(buf: ArrayBuffer) {
  chains()
  const ctx = Tone.getContext().rawContext as AudioContext
  const audio = await ctx.decodeAudioData(buf)
  out!.volume.value = settings.voice <= 0 ? -Infinity : Tone.gainToDb(settings.voice)
  return new Promise<void>((done) => {
    const src = ctx.createBufferSource()
    src.buffer = audio
    src.playbackRate.value = settings.voiceFx ? 0.9 : 1
    Tone.connect(src, settings.voiceFx ? creepy! : clear!)
    src.onended = () => done()
    stopCurrent = () => {
      try {
        src.stop()
      } catch {}
      done()
    }
    src.start()
  })
}

function browserSay(text: string) {
  return new Promise<void>((done) => {
    if (!('speechSynthesis' in window)) return done()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = settings.lang === 'fr' ? 'fr-FR' : 'en-GB'
    u.volume = settings.voice * settings.master
    u.rate = 0.95
    u.onend = u.onerror = () => done()
    stopCurrent = () => (speechSynthesis.cancel(), done())
    speechSynthesis.speak(u)
    setTimeout(done, 20000)
  })
}

/** Card text → something a voice can read: no markdown, no emoji, line breaks become pauses. */
export function speakable(s: string) {
  return s
    .replace(/\*\*/g, '')
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u20E3/gu, '')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\s+/g, ' ')
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s=\s/g, ' : ')
    .replace(/\s+([.,!?])/g, '$1')
    .replace(/([!?:])\./g, '$1')
    .replace(/\.\s*\./g, '.')
    .trim()
}

/**
 * Queue a line. Stale flavour lines are dropped if the table moves faster than the voice.
 * `interrupt` (used to read the card on screen) cuts whatever is playing and skips everything queued,
 * so the voice always matches what people are looking at.
 */
export function say(text: string, opts: { interrupt?: boolean; subtitle?: boolean } = {}) {
  if (!settings.voiceOn || !text) return Promise.resolve()
  if (opts.interrupt) {
    generation++
    stopCurrent?.()
  } else if (queued > 1) return Promise.resolve()
  const gen = generation
  queued++
  const audio = voiceStatus.state === 'ready' ? generate(text) : null
  const job = queue.then(async () => {
    try {
      if (gen !== generation) return
      duck(true)
      const buf = audio ? await audio : null
      if (gen !== generation) return
      if (opts.subtitle !== false) ui.subtitle = text
      if (buf) await play(buf)
      else await browserSay(text)
    } catch (e) {
      console.warn('[voice]', e)
    } finally {
      stopCurrent = null
      if (gen === generation || !queued) duck(false)
      if (ui.subtitle === text) ui.subtitle = ''
      queued--
    }
  })
  queue = job
  return job
}
