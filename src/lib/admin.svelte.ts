// Whoever opens /admin.html runs the evening from their phone: they play like everyone else, and they start the game,
// tap the general cards on, and queue mini-games and events. Nobody on /admin.html = the driver taps, as before.
import type { AdminDo } from './protocol'
import { flushSync } from 'svelte'
import { game, lobby, loadSave } from './state.svelte'
import { press } from './input'

export const admin = $state({
  /** Phones opened on /admin.html, by player id: true while connected. */
  online: {} as Record<string, boolean>,
  /** The lobby has enough ready players (Setup.svelte keeps it up to date). */
  canStart: false,
  rounds: 0,
  /** What the admin asked for, played between two turns, oldest first. */
  queue: [] as { kind: 'game' | 'event'; id: string }[],
})

/** The admin at the table, if there is one: takes over the taps nobody in particular owes. */
export const adminPlayer = () => game.players.find((p) => admin.online[p.id])

/** Minutes `r` rounds take: about 75 s per vehicle turn, plus a 45 s minigame everyone plays each round. */
export const minutes = (r: number) => Math.round((r * (Math.ceil(Math.max(2, lobby.players.filter((p) => p.ready).length) / lobby.crew) * 75 + 45)) / 60)
/** Until somebody picks a length: as many rounds as fit in about an hour and a half. */
export const rounds = () => admin.rounds || [12, 10, 8, 6, 5].find((r) => minutes(r) <= 95) || 4

export function onAdmin(m: AdminDo) {
  // With an interrupted game on the TV, A means "resume" and B "new game" (Setup.svelte): never start by accident.
  if (m.do === 'resume' || m.do === 'fresh') return void (!game.started && loadSave() && press(m.do === 'resume' ? 'A' : 'B'))
  if (m.do === 'start') {
    if (game.started || loadSave()) return
    const ready = lobby.players.filter((p) => p.ready)
    if (m.force && ready.length >= 2) flushSync(() => (lobby.players = ready)) // canStart follows, before the others can join again
    return void (admin.canStart && press('A'))
  }
  if (m.do === 'next') return void (game.started && press('A'))
  if (m.do === 'rounds') return void (!game.started && Number.isInteger(m.v) && m.v >= 1 && m.v <= 30 && (admin.rounds = m.v))
  if (!game.started || game.over) return
  if (m.do === 'cancel') Number.isInteger(m.i) ? admin.queue.splice(m.i!, 1) : (admin.queue = [])
  else if (m.do === 'launch' && admin.queue.length < 5) admin.queue.push({ kind: m.kind, id: String(m.id) })
}
