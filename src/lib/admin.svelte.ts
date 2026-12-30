// Whoever opens /admin.html runs the evening from their phone: they play like everyone else, and they start the game,
// tap the general cards on, and queue mini-games and events. Nobody on /admin.html = the driver taps, as before.
import type { AdminDo } from './protocol'
import { game } from './state.svelte'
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

export function onAdmin(m: AdminDo) {
  if (m.do === 'start') return void (!game.started && admin.canStart && press('A'))
  if (m.do === 'next') return void (game.started && press('A'))
  if (m.do === 'rounds') return void (!game.started && Number.isInteger(m.v) && m.v >= 1 && m.v <= 30 && (admin.rounds = m.v))
  if (!game.started || game.over) return
  if (m.do === 'cancel') admin.queue = []
  else if (m.do === 'launch' && admin.queue.length < 5) admin.queue.push({ kind: m.kind, id: String(m.id) })
}
