// Everything you hear that isn't Spotify or the narrator: a synthesized pad, the disco's own groove (silent while Spotify plays) and SFX.
import * as Tone from 'tone'
import type { Mood } from './rules'
import { settings } from './settings.svelte'
import { DISCO, HW } from './theme'
import { spotify } from './spotify.svelte'

/** The disco's clock, in beats: lights, floor and groove all follow it. */
export const BPM = 118
export const beat = () => (performance.now() / 60000) * BPM

let ready = false
let master: Tone.Volume
let ambientBus: Tone.Volume
let reverb: Tone.Reverb
let droneFilter: Tone.Filter
let drone: Tone.PolySynth
let droneVol: Tone.Volume
let wind: Tone.Noise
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
let groove: (m: Mood) => void = () => {}

export async function startAudio() {
  if (ready) return
  await Tone.start()
  master = new Tone.Volume(-4).toDestination()
  reverb = new Tone.Reverb({ decay: 6, wet: 0.45 }).connect(master)
  ambientBus = new Tone.Volume(0).toDestination()
  const ambientVerb = new Tone.Reverb({ decay: 6, wet: 0.45 }).connect(ambientBus)

  // Drone: detuned low saws through a breathing lowpass.
  droneVol = new Tone.Volume(-22).connect(ambientVerb)
  droneFilter = new Tone.Filter(260, 'lowpass').connect(droneVol)
  new Tone.LFO(0.05, 140, 520).connect(droneFilter.frequency).start()
  drone = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsawtooth', count: 3, spread: 30 } as any,
    envelope: { attack: 4, release: 6 },
  }).connect(droneFilter)
  drone.triggerAttack(HW ? ['A1', 'E2', 'C3'] : DISCO ? ['A1', 'E2', 'G2'] : ['C2', 'G2', 'E3'])

  const windFilter = new Tone.AutoFilter({ frequency: 0.07, baseFrequency: 300, octaves: 3 }).connect(new Tone.Volume(-30).connect(ambientVerb)).start()
  wind = new Tone.Noise('pink').connect(windFilter)
  if (!DISCO) wind.start()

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
  if (DISCO) groove = startGroove()

  ready = true
  applyVolumes()
}

/** Four on the floor, an octave bass and open hats, on the same beat as the lights. Quiet, and only when Spotify isn't playing. */
function startGroove() {
  // one root per bar, and the chord on top in semitones
  const SONG: Record<Mood, [string[], number[]]> = {
    night: [['A1', 'F1', 'D1', 'E1'], [0, 3, 7, 10]],
    mulled: [['F1', 'G1', 'E1', 'A1'], [0, 4, 7, 11]],
    blizzard: [['E1', 'E1', 'G1', 'F#1'], [0, 3, 7, 10]],
    aurora: [['D1', 'E1', 'F#1', 'A1'], [0, 4, 7, 11]],
    fever: [['G1', 'G1', 'C1', 'D1'], [0, 4, 7, 10]],
    evil: [['E1', 'F1', 'E1', 'D#1'], [0, 3, 6, 9]],
    blackout: [['A1', 'A1', 'A1', 'G1'], [0, 7]],
    rush: [['A1', 'C2', 'D1', 'E1'], [0, 3, 7, 10]],
  }
  const bus = new Tone.Volume(-15).connect(ambientBus)
  const bd = new Tone.MembraneSynth({ octaves: 5, envelope: { attack: 0.001, decay: 0.28, sustain: 0 } }).connect(bus)
  const bass = new Tone.MonoSynth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.005, decay: 0.16, sustain: 0.15, release: 0.05 }, filterEnvelope: { attack: 0.005, decay: 0.12, sustain: 0.2, baseFrequency: 140, octaves: 2.6 } }).connect(new Tone.Volume(-5).connect(bus))
  const hat = new Tone.NoiseSynth({ envelope: { attack: 0.001, decay: 0.07, sustain: 0 } }).connect(new Tone.Filter(7500, 'highpass').connect(new Tone.Volume(-9).connect(bus)))
  const strings = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 24 } as any, envelope: { attack: 0.01, decay: 0.18, sustain: 0.05, release: 0.12 } }).connect(new Tone.Filter(2400, 'lowpass').connect(new Tone.Volume(-15).connect(bus)))
  let mood: Mood = 'night', step = 0
  new Tone.Loop((t) => {
    const s = step % 16, [roots, chord] = SONG[mood], root = Tone.Frequency(roots[(step++ >> 4) % 4])
    if (spotify.playing) return
    if (s % 4 === 0) bd.triggerAttackRelease('C1', '8n', t)
    if (mood === 'blackout' ? s === 0 || s === 6 : s % 2 === 0) bass.triggerAttackRelease(root.transpose(s % 4 === 2 ? 12 : 0).toFrequency(), '16n', t)
    if (mood === 'blackout') return
    if (s % 4 === 2) hat.triggerAttackRelease('16n', t, 1)
    else if (s % 2) hat.triggerAttackRelease('64n', t, 0.25)
    if (s === 3 || s === 6 || s === 11) strings.triggerAttackRelease(chord.map((n) => root.transpose(24 + n).toFrequency()), '16n', t, 0.7)
  }, '16n').start(0)
  const T = Tone.getTransport()
  T.bpm.value = BPM
  // ponytail: lined up with beat() once; the audio and page clocks drift a few ms an hour, re-sync if it ever shows
  T.start(Tone.now() + ((1 - (beat() % 1)) * 60) / BPM)
  return (m: Mood) => void (mood = m)
}

const db = (g: number) => (g <= 0 ? -Infinity : Tone.gainToDb(g))
/** Settings sliders → buses. Safe to call any time. */
export function applyVolumes() {
  if (!ready) return
  Tone.getDestination().volume.rampTo(db(settings.master), 0.1)
  master.volume.rampTo(db(settings.sfx) - 4, 0.1)
  ambientBus.volume.rampTo(db(settings.ambient), 0.1)
}

const now = () => Tone.now()
const ok = () => ready

export function setMood(m: Mood) {
  if (!ok()) return
  const notes: Record<Mood, string[]> = HW ? {
    night: ['A1', 'E2', 'C3'],
    mulled: ['F1', 'B1', 'F2'],
    blizzard: ['C1', 'F#1', 'C2'],
    aurora: ['A1', 'E2', 'A2'],
    fever: ['D1', 'A1', 'F2'],
    evil: ['C1', 'F#1', 'C2'],
    blackout: ['A1', 'E2'],
    rush: ['D2', 'A2', 'F3'],
  } : DISCO ? {
    night: ['A1', 'E2', 'G2'],
    mulled: ['F1', 'C2', 'E2'],
    blizzard: ['E1', 'B1', 'F#2'],
    aurora: ['D2', 'A2', 'C#3'],
    fever: ['G1', 'D2', 'B2'],
    evil: ['E1', 'A#1', 'F2'],
    blackout: ['A1', 'E2'],
    rush: ['A1', 'E2', 'C3'],
  } : {
    night: ['C2', 'G2', 'E3'],
    mulled: ['F1', 'C2', 'A2'],
    blizzard: ['C1', 'F#1', 'C2'],
    aurora: ['A1', 'E2', 'C#3'],
    fever: ['D1', 'A1', 'F2'],
    evil: ['C1', 'F#1', 'C2'],
    blackout: ['A1', 'E2'],
    rush: ['D2', 'A2', 'F3'],
  }
  drone.releaseAll()
  drone.triggerAttack(notes[m])
  groove(m)
  setTension(m === 'blizzard' || m === 'fever' || m === 'evil')
}

export function setTension(on: boolean, bpm = 70) {
  if (!ok()) return
  heartLoop?.dispose()
  heartLoop = null
  if (!on) return
  if (!DISCO) Tone.getTransport().bpm.value = bpm
  heartLoop = new Tone.Loop((t) => {
    // Restarted mid-beat, the synth refuses a start older than its last one: skip that beat.
    try {
      heart.triggerAttackRelease('C1', '16n', t)
      heart.triggerAttackRelease('C1', '16n', t + 0.25, 0.6)
    } catch {}
  }, DISCO && bpm > 100 ? '4n' : '2n').start(0)
  if (!DISCO) Tone.getTransport().start()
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
