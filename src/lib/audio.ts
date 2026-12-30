// Sound effects only: the music plays outside the game.
import * as Tone from 'tone'
import { settings } from './settings.svelte'
import { DISCO, HW } from './theme'

/** The disco's clock, in beats: lights and floor follow it. */
export const BPM = 118
export const beat = () => (performance.now() / 60000) * BPM

let ready = false
let master: Tone.Volume
let reverb: Tone.Reverb
let heart: Tone.MembraneSynth
let heartLoop: Tone.Loop | null = null
let pluck: Tone.PolySynth
let fm: Tone.FMSynth
let noise: Tone.NoiseSynth
let thunderNoise: Tone.NoiseSynth
let thunderFilter: Tone.Filter
let kick: Tone.MembraneSynth
let wood: Tone.Synth
let screamOsc: Tone.Oscillator
let screamGain: Tone.Gain
let bells: Tone.MetalSynth
let crackle: Tone.NoiseSynth

export async function startAudio() {
  await Tone.start() // waits for a tap or a key on this screen
  if (ready) return
  master = new Tone.Volume(-4).toDestination()
  reverb = new Tone.Reverb({ decay: 6, wet: 0.45 }).connect(master)

  heart = new Tone.MembraneSynth({ pitchDecay: 0.05, octaves: 4, envelope: { attack: 0.001, decay: 0.3, sustain: 0 } }).connect(new Tone.Volume(-6).connect(master))
  pluck = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 0.25, sustain: 0, release: 0.3 } }).connect(new Tone.Volume(-12).connect(reverb))
  fm = new Tone.FMSynth({ harmonicity: 3.01, modulationIndex: 14, envelope: { attack: 0.001, decay: 4, sustain: 0, release: 4 } }).connect(new Tone.Volume(-10).connect(reverb))
  noise = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0 } }).connect(new Tone.Volume(-14).connect(master))
  thunderFilter = new Tone.Filter(400, 'lowpass').connect(new Tone.Volume(0).connect(reverb))
  thunderNoise = new Tone.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.02, decay: 3, sustain: 0 } }).connect(thunderFilter)
  kick = new Tone.MembraneSynth().connect(new Tone.Volume(-4).connect(master))
  wood = new Tone.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.04, sustain: 0 } }).connect(new Tone.Volume(-18).connect(master))

  const dist = new Tone.Distortion(0.8).connect(new Tone.Volume(-8).connect(reverb))
  screamGain = new Tone.Gain(0).connect(dist)
  screamOsc = new Tone.Oscillator(600, 'sawtooth').connect(screamGain).start()

  bells = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 0.25, release: 0.1 }, harmonicity: 5.1, modulationIndex: 16, resonance: 5000, octaves: 1.2 }).connect(new Tone.Volume(-26).connect(reverb))
  bells.frequency.value = 600

  crackle = new Tone.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.002, decay: 0.7, sustain: 0 } }).connect(new Tone.Volume(-15).connect(reverb))

  ready = true
  applyVolumes()
}

const db = (g: number) => (g <= 0 ? -Infinity : Tone.gainToDb(g))
/** Settings sliders → buses. Safe to call any time. */
export function applyVolumes() {
  if (!ready) return
  Tone.getDestination().volume.rampTo(db(settings.master), 0.1)
  master.volume.rampTo(db(settings.sfx) - 4, 0.1)
}

const now = () => Tone.now()
const ok = () => ready

/** A heartbeat while a timer runs. */
export function setTension(on: boolean, bpm = 70) {
  if (!ok()) return
  heartLoop?.dispose()
  heartLoop = null
  if (!on) return
  Tone.getTransport().bpm.value = bpm
  heartLoop = new Tone.Loop((t) => {
    // Restarted mid-beat, the synth refuses a start older than its last one: skip that beat.
    try {
      heart.triggerAttackRelease('C1', '16n', t)
      heart.triggerAttackRelease('C1', '16n', t + 0.25, 0.6)
    } catch {}
  }, '2n').start(0)
  Tone.getTransport().start()
}

const raw = {
  click(b: 'A' | 'B') {
    if (ok()) wood.triggerAttackRelease(b === 'A' ? 'E5' : 'A4', '32n')
  },
  dice() {
    if (!ok()) return
    for (let i = 0; i < 6; i++) noise.triggerAttackRelease(0.03, now() + i * 0.07 + Math.random() * 0.04, 1 - i * 0.12)
  },
  hop(i = 0) {
    if (!ok()) return
    if (HW) return pluck.triggerAttackRelease(['C4', 'D4', 'E4', 'G4', 'A4', 'C5'][i % 6], '16n')
    if (DISCO) return pluck.triggerAttackRelease([['A3', 'E4'], ['C4', 'G4'], ['D4', 'A4'], ['E4', 'B4'], ['G4', 'D5'], ['A4', 'E5']][i % 6], '16n')
    pluck.triggerAttackRelease(['E4', 'E4', 'E4', 'G4', 'C4', 'D4'][i % 6], '16n')
    for (let k = 0; k < 3; k++) bells.triggerAttackRelease('32n', now() + k * 0.06, 0.6 - k * 0.15)
  },
  good() {
    if (!ok()) return
    ;['C5', 'E5', 'G5', 'C6'].forEach((n, i) => pluck.triggerAttackRelease(n, '16n', now() + i * 0.08))
  },
  bad() {
    if (!ok()) return
    ;['A4', 'F4', 'D4', 'A3'].forEach((n, i) => pluck.triggerAttackRelease(n, '8n', now() + i * 0.12))
  },
  gong() {
    if (ok()) fm.triggerAttackRelease('C2', 3)
  },
  bell() {
    if (ok()) fm.triggerAttackRelease('G1', 4)
  },
  thunder() {
    if (!ok()) return
    thunderFilter.frequency.setValueAtTime(900, now())
    thunderFilter.frequency.exponentialRampToValueAtTime(120, now() + 2.5)
    thunderNoise.triggerAttackRelease(3)
  },
  scream() {
    if (!ok()) return
    screamOsc.frequency.setValueAtTime(1400, now())
    screamOsc.frequency.exponentialRampToValueAtTime(180, now() + 1.2)
    screamGain.gain.setValueAtTime(0.9, now())
    screamGain.gain.exponentialRampToValueAtTime(0.001, now() + 1.3)
    thunderNoise.triggerAttackRelease(0.8)
  },
  tick(fast = false) {
    if (ok()) wood.triggerAttackRelease(fast ? 'C6' : 'G5', '64n')
  },
  boom() {
    if (!ok()) return
    kick.triggerAttackRelease('C1', '2n')
    thunderNoise.triggerAttackRelease(1.2)
  },
  /** The rocket bursts a little after it leaves. */
  firework() {
    if (ok()) crackle.triggerAttackRelease(0.5, now() + 0.55, 0.5 + Math.random() * 0.5)
  },
  whoosh() {
    if (!ok()) return
    thunderFilter.frequency.setValueAtTime(200, now())
    thunderFilter.frequency.exponentialRampToValueAtTime(2000, now() + 0.4)
    thunderNoise.triggerAttackRelease(0.5)
  },
  note(i: number) {
    if (ok()) pluck.triggerAttackRelease(['E4', 'B4'][i] ?? 'C4', '8n')
  },
}

// Overlapping triggers on one synth make Tone throw ("start time must be strictly greater"). A dropped click beats a crash.
export const sfx = Object.fromEntries(
  Object.entries(raw).map(([k, fn]) => [k, (...a: any[]) => {
    try {
      ;(fn as any)(...a)
    } catch {}
  }]),
) as typeof raw
