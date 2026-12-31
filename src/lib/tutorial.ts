// The guided tour before the first round: the camera flies over the real board while the mirror ball explains.
// Every step passes by itself; the TV's buttons and any phone can move on (A) or skip the lot (B).
import { game, scene, ui, crews } from './state.svelte'
import { ask, cancel, phones } from './phones.svelte'
import { onButton, type Btn } from './input'
import { tr, tx, type Tx } from './settings.svelte'
import { BOARD, QUESTS, starCount, GAME_PRIZE, STAR_PRICE, VIP_PRICE, MAX_ITEMS, questTiles, type TileKind } from './rules'
import { tiles, ALTAR } from './layout'

export const STEP_MS = 13_000 // 11 steps: under 3 minutes when nobody touches anything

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
        `Qui a le plus d'**étoiles** à la fin gagne. Égalité ? On compte les **cadeaux**. La dernière place boit cul sec.` + (crews() ? ` Les équipes du soir : ${teams}.` : ''),
      ],
    },
    {
      title: ['Moving', 'Avancer'], at: on(game.teams[0]?.pos ?? 0), dist: 19,
      body: ['Everyone starts **somewhere different**. On your turn your phone buzzes: pick one of the **two draws** (dice, coin, roulette, card…) and it decides how far you go.', 'Chacun démarre à un endroit **au hasard**. À ton tour, ton téléphone vibre : choisis un des **deux tirages** (dé, pièce, roulette, carte…), c\'est lui qui dit de combien tu avances.'],
    },
    {
      title: ['Gifts', 'Les cadeaux'], at: on(Math.max(0, game.piles.findIndex((v) => v > 0))), dist: 16,
      body: ['Gifts are your money. **Drive over them to grab them.** Careful when they turn **cursed**: then gifts and stars cost you.', 'Les cadeaux, c\'est ta monnaie. **Passe dessus pour les ramasser.** Sauf quand ils sont **maudits** : là, les cadeaux et les étoiles t\'en font perdre.'],
    },
    {
      title: ['Stars', 'Les étoiles'], at: on(game.stars[0] ?? 0), dist: 18,
      body: [`**Nobody gives you a star: you buy it.** ${starCount(game)} are for sale on the road, **${STAR_PRICE} gifts** each. Drive past one with enough gifts and it's yours. Another one then shows up elsewhere.`, `**Une étoile, ça ne se gagne pas, ça s'achète.** Il y en a ${starCount(game)} en vente sur la route, à **${STAR_PRICE} cadeaux**. Passe devant avec de quoi payer et elle est à toi. Une autre apparaît ailleurs.`],
    },
    {
      title: ['Mini-games', 'Les mini-jeux'], at: kind('game'), dist: 18,
      body: [`One at the end of every round, on your phones. They pay in gifts: **${GAME_PRIZE[0]} for first place**, a bit less for the next ones. Last place drinks.`, `Il y en a un à la fin de chaque tour, sur vos téléphones. On y gagne des cadeaux : **${GAME_PRIZE[0]} pour la première place**, un peu moins pour les suivantes. La dernière boit.`],
    },
    {
      title: ['Tiles', 'Les cases'], at: kind('krampus'), dist: 18,
      body: ['The tile you **stop on** has something for you: a drink, a card, a duel, a game for everyone, sometimes a trap.', 'La case où tu **t\'arrêtes** te réserve un truc : un verre, une carte, un duel, un jeu pour tout le monde, parfois un piège.'],
    },
    ...(first ? [
      {
        title: ['Side roads', 'Les détours'] as Tx, at: on(questTiles(first)[2]), dist: 24,
        body: [`At a fork, you choose. The main road is quiet, the detour **pays more and stings more**. At the end of the VIP Lane, a star costs only **${VIP_PRICE} gifts**.`, `Aux embranchements, c'est toi qui choisis. La route principale est tranquille, le détour **rapporte plus mais pique plus**. Au bout de l'Allée VIP, l'étoile est à **${VIP_PRICE} cadeaux**.`] as Tx,
      },
      {
        title: ['Districts', 'Les quartiers'] as Tx, at: on(questTiles(second)[3]), dist: 30,
        body: ['Dancefloor, bar, arcade, casino, roller rink, rooftop. **Each district has its own games.**', 'Dancefloor, bar, salle d\'arcade, casino, piste de roller, rooftop. **Chaque quartier a ses propres jeux.**'] as Tx,
      },
    ] : []),
    {
      title: ['The shop', 'La boutique'], at: kind('shop'), dist: 17,
      body: [`Swap gifts for **items**, ${MAX_ITEMS} at most. Play them from your phone, just before you move.`, `Échange tes cadeaux contre des **objets**, ${MAX_ITEMS} au maximum. Tu les joues depuis ton téléphone, juste avant d'avancer.`],
    },
    {
      title: ['Surprises', 'Les surprises'], at: ALTAR, dist: 26,
      body: ['Between two rounds, anything can happen: a blackout, double sips, a raffle. Whoever runs the party can also **launch a mini-game any time**. In the **last round, gifts count double**.', 'Entre deux tours, tout peut arriver : panne de courant, gorgées doublées, tombola. Et la personne qui gère la partie peut **lancer un mini-jeu à tout moment**. Au **dernier tour, les cadeaux comptent double**.'],
    },
    {
      title: ['Drink your way', 'Chacun son rythme'], at: on(game.teams.at(-1)?.pos ?? 0), dist: 19,
      body: ['Water counts. **You can pass whenever you like**, no reason needed. Look after each other, and nobody drives after drinking.', 'L\'eau, ça compte. **Tu peux passer ton tour de boire quand tu veux**, sans te justifier. Gardez un œil les uns sur les autres, et personne ne prend le volant après avoir bu.'],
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
    kind: 'choice' as const, title: tx('Tutorial', 'Tutoriel'), icon: '🎓', body: tx('Watch the big screen.', 'Tout se passe sur le grand écran.'),
    options: [{ icon: '▶', label: tx('Next step', 'Suite') }, { icon: '⏭', label: tx('Skip the whole tutorial', 'Passer le tutoriel') }],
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
