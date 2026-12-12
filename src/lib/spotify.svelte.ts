// Spotify through Brain Web's loopback proxy (Vite forwards /spotify to it). Controls whatever device
// is active (the desktop app). Every call is best-effort: the game never waits on Spotify.
import type { Mood } from './rules'
import { HW } from './theme'
import { settings } from './settings.svelte'

export const spotify = $state({
  ok: false,
  error: '',
  track: '',
  artist: '',
  art: '',
  playing: false,
  progress: 0,
  duration: 0,
  volume: 65,
})

let baseVolume = 65
let homeContext: string | null = null
let ducked = false

async function api(method: string, path: string, query?: Record<string, string>, body?: unknown) {
  try {
    const r = await fetch('/spotify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method, path, query, body }),
    })
    const j = await r.json()
    if (!j.ok && j.status !== 204) spotify.error = j.data?.error?.message ?? `Spotify ${j.status}`
    return j
  } catch {
    spotify.ok = false
    spotify.error = 'Brain Web is not running (start it for Spotify)'
    return null
  }
}

async function poll() {
  const j = await api('GET', '/me/player')
  if (j?.ok && j.data) {
    const d = j.data
    spotify.ok = true
    spotify.error = ''
    spotify.playing = d.is_playing
    spotify.track = d.item?.name ?? ''
    spotify.artist = d.item?.artists?.map((a: any) => a.name).join(', ') ?? d.item?.show?.name ?? ''
    spotify.art = d.item?.album?.images?.[0]?.url ?? d.item?.images?.[0]?.url ?? ''
    spotify.progress = d.progress_ms
    spotify.duration = d.item?.duration_ms ?? 0
    if (!ducked && d.device?.volume_percent != null) (baseVolume = d.device.volume_percent), (spotify.volume = baseVolume)
    if (!homeContext && d.context?.uri) homeContext = d.context.uri
  } else if (j) {
    spotify.ok = j.status === 204 ? true : false
    if (j.status === 204) spotify.error = 'Nothing playing: start Spotify on any device'
  }
}

export function startSpotify() {
  poll()
  setInterval(poll, 4000)
}

const setVolume = (v: number) => api('PUT', '/me/player/volume', { volume_percent: String(Math.round(v)) })

export function duck(on: boolean) {
  if (!spotify.ok || ducked === on) return
  ducked = on
  setVolume(on ? baseVolume * 0.35 : baseVolume)
}

/** Music volume slider. Ducking for the narrator works relative to this. */
let volTimer = 0
export function setMusicVolume(v: number) {
  baseVolume = spotify.volume = v
  clearTimeout(volTimer)
  volTimer = setTimeout(() => !ducked && setVolume(v), 250) as unknown as number
}

export const previous = () => api('POST', '/me/player/previous').then(poll)
export const skip = () => api('POST', '/me/player/next').then(poll)
export const toggle = () => api('PUT', spotify.playing ? '/me/player/pause' : '/me/player/play').then(poll)

const MOOD_QUERY: Partial<Record<Mood, string>> = HW ? {
  mulled: 'halloween metal',
  aurora: 'halloween party hits',
  midnight: 'horror movie themes',
  blizzard: 'dark ambient horror',
} : {
  mulled: 'christmas jazz',
  aurora: 'christmas party hits',
  midnight: 'epic christmas',
  blizzard: 'dark christmas',
}

/** Search returns generic stuff too: prefer playlists that actually sound like Christmas. */
async function findPlaylist(q: string, random = true) {
  const j = await api('GET', '/search', { q, type: 'playlist', limit: '10' })
  const lists = (j?.data?.playlists?.items ?? []).filter(Boolean)
  const spooky = lists.filter((p: any) => (HW ? /hallow|spook|horror|scary|haunt|witch|metal|dark|monster/i : /christmas|noël|noel|xmas|holiday|winter|jingle|santa/i).test(p.name))
  const pool = spooky.length ? spooky : lists
  return pool[random ? Math.floor(Math.random() * Math.min(pool.length, 4)) : 0] as { uri: string } | undefined
}

/** Events switch the music, then the home playlist comes back. */
export async function playMood(m: Mood) {
  if (!spotify.ok || !settings.moods) return
  if (m === 'night') {
    if (homeContext) api('PUT', '/me/player/play', undefined, { context_uri: homeContext })
    return
  }
  const q = MOOD_QUERY[m]
  if (!q) return
  const pick = await findPlaylist(q)
  if (pick) await api('PUT', '/me/player/play', undefined, { context_uri: pick.uri })
  setTimeout(poll, 800)
}

/** Kick off a Christmas playlist if nothing is loaded yet. */
export async function ensureMusic() {
  await poll()
  if (spotify.playing) return
  const pick = await findPlaylist(HW ? 'halloween party' : 'christmas party', false)
  if (pick) {
    homeContext = pick.uri
    await api('PUT', '/me/player/play', undefined, { context_uri: pick.uri })
  } else await api('PUT', '/me/player/play')
  setTimeout(poll, 800)
}
