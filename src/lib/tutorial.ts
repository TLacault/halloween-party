// The guided tour before the first round: the camera flies over the real board while the mirror ball explains.
// Every step passes by itself; the TV's buttons and any phone can move on (A) or skip the lot (B).
import { game, scene, ui, crews } from './state.svelte'
import { ask, cancel, phones } from './phones.svelte'
import { onButton, type Btn } from './input'
import { tr, tx, type Tx } from './settings.svelte'
import { BOARD, QUESTS, starCount, STAR_PRICE, MAX_ITEMS, questTiles, type TileKind } from './rules'
import { tiles, ALTAR } from './layout'

export const STEP_MS = 13_000 // 12 steps: under 3 minutes when nobody touches anything

type Step = { title: Tx; body: Tx; at: [number, number, number]; dist: number }

function steps(): Step[] {
  const on = (i: number): [number, number, number] => [tiles[i].x, tiles[i].y, tiles[i].z]
  const kind = (k: TileKind) => on(Math.max(0, BOARD.indexOf(k)))
  const teams = game.teams.map((t) => t.name).join(' · ')
  const [first, second] = QUESTS
  return [
    {
      title: ['The goal', 'Le but'], at: ALTAR, dist: 34,
      body: [
        `Most **stars** at the end wins. If it's a tie, **gifts** decide. Last place goes bottoms up.` + (crews() ? ` Tonight's crews: ${teams}.` : ''),
        `Le plus d'**étoiles** à la fin gagne. En cas d'égalité, on compte les **cadeaux**. La dernière place boit cul sec.` + (crews() ? ` Les équipes du soir : ${teams}.` : ''),
      ],
    },
    {
      title: ['Moving', 'Avancer'], at: on(0), dist: 19,
      body: ['On your turn your phone buzzes and offers **two random draws**: dice, coin, roulette, card… Pick one, it decides how far you go.', 'À ton tour, ton téléphone vibre et propose **deux tirages au hasard** : dés, pièce, roulette, carte… Choisis-en un, il décide de combien tu avances.'],
    },
    {
      title: ['Gifts', 'Les cadeaux'], at: on(Math.max(0, game.piles.findIndex((v) => v > 0))), dist: 16,
      body: ['They lie on the road. **Drive over them to grab them.** When they turn **cursed**, you lose what they hold instead.', 'Ils traînent sur la route. **Passe dessus pour les ramasser.** Quand ils deviennent **maudits**, tu perds ce qu\'ils contiennent.'],
    },
    {
      title: ['Tiles', 'Les cases'], at: kind('krampus'), dist: 18,
      body: ['The tile you **stop on** does something: a drink, a card, a duel, a game for everyone, sometimes a trap.', 'La case où tu **t\'arrêtes** fait quelque chose : un verre, une carte, un duel, un jeu pour tout le monde, parfois un piège.'],
    },
    {
      title: ['Stars', 'Les étoiles'], at: on(game.stars[0] ?? 0), dist: 18,
      body: [`There are always **${starCount(game)} on the road**. Reach one and buy it for **${STAR_PRICE} gifts**. It then moves somewhere else.`, `Il y en a toujours **${starCount(game)} sur la route**. Quand tu en croises une, achète-la **${STAR_PRICE} cadeaux**. Elle réapparaît ensuite ailleurs.`],
    },
    {
      title: ['More stars', 'Encore des étoiles'], at: on(game.stars[1] ?? 0), dist: 18,
      body: ['You can **steal** one with the right item. And at the very end, **three bonus stars**: biggest thief, best player of the games, thirstiest throat.', 'On peut en **voler** une avec le bon objet. Et tout à la fin, **trois étoiles bonus** : plus gros vol, champion des jeux, gosier sans fond.'],
    },
    ...(first ? [
      {
        title: ['Side roads', 'Les détours'] as Tx, at: on(questTiles(first)[2]), dist: 24,
        body: ['At every fork, you choose. The main road is quiet. The detour **pays more and stings more**.', 'À chaque embranchement, tu choisis. La route principale est tranquille. Le détour **rapporte plus et pique plus**.'] as Tx,
      },
      {
        title: ['Districts', 'Les quartiers'] as Tx, at: on(questTiles(second)[3]), dist: 30,
        body: ['Dancefloor, bar, arcade, casino, roller rink, rooftop. **Each district has its own games** and its own traps.', 'Dancefloor, bar, arcade, casino, roller, rooftop. **Chaque quartier a ses jeux** et ses coups tordus.'] as Tx,
      },
    ] : []),
    {
      title: ['The shop', 'La boutique'], at: kind('shop'), dist: 17,
      body: [`Spend gifts on **items**, ${MAX_ITEMS} at most. Use them from your phone just before you move.`, `Échange tes cadeaux contre des **objets**, ${MAX_ITEMS} au maximum. Ils se jouent depuis ton téléphone, juste avant d'avancer.`],
    },
    {
      title: ['Games and duels', 'Jeux et duels'], at: kind('game'), dist: 18,
      body: ['Everything is played on the phone. Everyone\'s answers show live, and you can **change yours until the countdown ends**.', 'Tout se joue sur le téléphone. Les réponses s\'affichent en direct, et tu peux **changer la tienne jusqu\'à la fin du compte à rebours**.'],
    },
    {
      title: ['Special events', 'Les événements'], at: ALTAR, dist: 26,
      body: ['Between rounds anything can happen: blackout, rush hour, double sips. In the **last round, gifts count double**.', 'Entre deux tours, tout peut arriver : panne de courant, heure de pointe, gorgées doublées. Au **dernier tour, les cadeaux comptent double**.'],
    },
    {
      title: ['Drink your way', 'Boire à ta façon'], at: on(0), dist: 19,
      body: ['Water counts. **You can pass whenever you like**, no reason needed. Look after each other, and nobody drives home drunk.', 'L\'eau, ça compte. **Tu peux passer quand tu veux**, sans te justifier. On veille les uns sur les autres, et personne ne reprend le volant.'],
    },
  ]
}

export async function runTutorial() {
  const list = steps()
  const ids = game.players.map((p) => p.id).filter((id) => phones.online[id])
  let open = true
  let go: (b: Btn | null) => void = () => {}
  // One standing question per phone, asked again only to the phone that pressed: nobody's phone buzzes at every step.
  const question = () => ({
    kind: 'choice' as const, title: tx('Tutorial', 'Tutoriel'), icon: '🎓', body: tx('Watch the big screen.', 'Regarde le grand écran.'),
    options: [{ icon: '▶', label: tx('Next step', 'Étape suivante') }, { icon: '⏭', label: tx('Skip the whole tutorial', 'Passer tout le tutoriel') }],
  })
  const listen = async (id: string) => {
    while (open) {
      const v = await ask(id, question())
      if (open && v !== null) go(v === 1 ? 'B' : 'A')
    }
  }
  const off = onButton((b) => go(b))
  ids.forEach(listen)
  for (const [step, s] of list.entries()) {
    scene.look = { at: s.at, dist: s.dist }
    ui.panel = { kind: 'guide', step, steps: list.length, title: tr(s.title), body: tr(s.body) }
    const shown = performance.now()
    const b = await new Promise<Btn | null>((r) => {
      const t = setTimeout(() => r(null), STEP_MS)
      // Two people pressing "next" together move one step, not two.
      go = (b) => (b === 'B' || performance.now() - shown > 600) && (clearTimeout(t), r(b))
    })
    if (b === 'B') break
  }
  open = false
  off()
  ids.forEach(cancel)
  scene.look = null
  ui.panel = null
}
