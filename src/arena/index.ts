import { sfx } from '../lib/audio'
import { askPad, cancel } from '../lib/phones.svelte'
import type { Tx } from '../lib/settings.svelte'
import { tr } from '../lib/settings.svelte'
import { ui } from '../lib/state.svelte'
import { JUMPS, PRACTICE, makeWorld, ranked, type GameId, type World } from './sim'

/** The 3D games: everyone at once on the TV, phones as gamepads (`askPad`). Best first in the returned ranking. */
export interface Arena { id: GameId; icon: string; title: Tx; text: Tx; button: Tx; play(ids: string[]): Promise<string[]> }

/** What Arena.svelte is stepping right now. */
export const stage = { w: null as World | null, end: () => {} }

const game = (id: GameId, icon: string, title: Tx, text: Tx, button: Tx): Arena => ({
  id, icon, title, text, button,
  async play(ids) {
    const w = makeWorld(id, ids)
    const secs = PRACTICE + w.dur + 4
    const finished = new Promise<void>((r) => (stage.end = r))
    ui.panel = { kind: 'arena', game: id, title: tr(title), text: tr(text), icon, start: performance.now(), ms: w.dur * 1000, phase: 'intro', scores: {}, out: [] }
    stage.w = w
    sfx.whoosh()
    askPad(ids, { title: tr(title), text: tr(text), icon, stick: 'free', a: tr(button), ms: secs * 1000 })
    await Promise.race([finished, new Promise((r) => setTimeout(r, (secs + 8) * 1000))]) // a hidden tab stops stepping
    const order = ranked(w)
    for (const p of ids) cancel(p)
    if (ui.panel?.kind === 'arena') Object.assign(ui.panel, { phase: 'done', out: ids.filter((p) => p !== order[0]) })
    sfx.good()
    await new Promise((r) => setTimeout(r, 3800))
    stage.w = null
    ui.panel = null
    return order
  },
})

const JUMP: Tx = ['Jump', 'Saute']
const DASH: Tx = ['Charge', 'Fonce']
export const ARENAS: Arena[] = [
  game('sumo', '🪩', ['Hip Check', 'Coup de hanche'], ['Push the others off the dancefloor. It keeps shrinking.', 'Pousse les autres hors de la piste. Elle rétrécit.'], DASH),
  game('floor', '🧊', ['Hot Floor', 'Piste piégée'], ['Every tile you touch falls. Keep moving.', 'Chaque dalle touchée tombe. Reste pas planté là.'], JUMP),
  game('color', '🌈', ['Right Colour', 'La bonne couleur'], ['A colour is called: get on it before the rest of the floor drops.', 'Une couleur est annoncée : cours dessus, le reste s\'effondre.'], JUMP),
  game('laser', '⚡', ['Laser Jump', 'Saute-laser'], ['Jump over the beams. They speed up.', 'Saute par-dessus les rayons. Ils accélèrent.'], JUMP),
  game('grab', '🪙', ['Gold Rain', 'Pluie d\'or'], ['Catch the gold records. A bomb costs you 3.', 'Attrape les disques d\'or. Une bombe t\'en coûte 3.'], JUMP),
  game('bomb', '💣', ['Hot Potato', 'La bombe'], ['Touch someone to pass the bomb before it blows.', 'Touche quelqu\'un pour refiler la bombe avant qu\'elle pète.'], DASH),
  game('derby', '🛼', ['Roller Derby', 'Roller derby'], ['Dodge the speakers, jump the bars. The back edge is the exit.', 'Évite les enceintes, saute les barres. Derrière, c\'est le vide.'], JUMP),
]
if (ARENAS.some((a) => (tr(a.button) === tr(JUMP)) !== JUMPS(a.id))) throw new Error('an arena button lies')
