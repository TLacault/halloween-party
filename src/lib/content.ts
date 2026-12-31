import { LOOP, type Drink, type Effect, type Game, type Item, type Mood, type Player, type Rng } from './rules'
import type { Tone } from './state.svelte'
import type { Btn } from './input'
import { tr, type Tx } from './settings.svelte'

/** What a card can do to the table. Implemented by the director. */
export interface Ctx {
  me: Player
  game: Game
  others: Player[]
  announce(o: { title: string; body: string; icon: string; tone?: Tone; sub?: string }): Promise<void>
  /** `who` answers, me by default. */
  choose(o: { title: string; body: string; icon: string; a: string; b: string; tone?: Tone; who?: Player }): Promise<Btn>
  /** Without `exclude`, anyone at the table, me included. */
  pick(title: string, body: string, icon: string, exclude?: string[]): Promise<Player>
  /** Everyone votes for a player on their phone (never for themselves). Resolves with the most voted. */
  vote(title: string, body: string, icon: string): Promise<Player>
  /** Everyone picks a side on their phone. Resolves with who chose a, and who chose b. */
  sides(title: string, body: string, icon: string, a: string, b: string): Promise<[Player[], Player[]]>
  /** A phone duel, me against `rival`. true = I win. */
  versus(rival: Player, g: Minigame): Promise<boolean>
  drink(who: Player | Player[], d: Drink, why?: string): void
  gifts(who: Player | Player[], n: number): void
  /** Takes up to n gifts from `from` and gives them to `to`. Returns how many moved. */
  steal(from: Player, to: Player, n: number): number
  effect(who: Player, e: Effect): void
  give(who: Player, item: Item): void
  handOut(n: number): void
  /** Moves the sleigh (everyone). Forward collects what lies on the road. */
  move(steps: number): Promise<void>
  teleport(pos: number): Promise<void>
  moveStar(): Promise<void>
  /** An on-screen coin. true = heads. */
  coin(title: string): Promise<boolean>
  /** An on-screen d20. */
  d20(title: string): Promise<number>
  timer(title: string, body: string, icon: string, seconds: number): Promise<void>
  mood(m: Mood, rounds: number): Promise<unknown>
  scare(): void
}

export interface Card {
  title: Tx
  icon: string
  text: Tx
  tone?: Tone
  /** If set, the card itself is a choice and run gets the button pressed. */
  choice?: [Tx, Tx]
  /** Straight to run: the vote on screen explains itself, so no card to tap away first. */
  direct?: true
  run: (c: Ctx, b?: Btn) => Promise<unknown> | unknown
}

export const rand = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
export const randInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1))
export function shuffle<T>(a: T[]) {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}
/** Draws without repeats until the deck runs out, then reshuffles. */
export function deck<T>(cards: T[]) {
  let pile: T[] = []
  return () => (pile.length || (pile = shuffle(cards)), pile.pop()!)
}

const neighbours = (c: Ctx) => {
  const ps = c.game.players
  const i = ps.indexOf(c.me)
  return [...new Set([ps[(i - 1 + ps.length) % ps.length], ps[(i + 1) % ps.length]])].filter((p) => p !== c.me)
}
const byGifts = (ps: Player[]) => [...ps].sort((a, b) => b.stars - a.stars || b.gifts - a.gifts)
const t = tr

/** What each randomizer is, for the banner. */
export const RNG_INFO: Record<Rng, { icon: string; name: Tx; text: Tx }> = {
  die: { icon: '🎯', name: ['Pick 1 to 6', 'De 1 à 6, au choix'], text: ['then a die sets your sips · 1 = shot', 'puis un dé décide de tes gorgées · 1 = shot'] },
  double: { icon: '🎲', name: ['Two dice', 'Deux dés'], text: ['2 to 12 tiles · a 1 = shot · a double = +5 🎁', '2 à 12 cases · un 1 = shot · un double = +5 🎁'] },
  coin: { icon: '🪙', name: ['Coin flip', 'Pile ou face'], text: ['Heads: 8 tiles · Tails: 1 tile and 2 sips', 'Face : 8 cases · Pile : 1 case et 2 gorgées'] },
  wheel: { icon: '🎡', name: ['Roulette', 'Roulette'], text: ['0 to 12 tiles · gifts or shots', '0 à 12 cases · cadeaux ou shots'] },
  card: { icon: '🃏', name: ['Draw a card', 'Tirer une carte'], text: ['1 to 10 tiles · ♥ +2 🎁 · ♠ 2 sips', '1 à 10 cases · ♥ +2 🎁 · ♠ 2 gorgées'] },
  d20: { icon: '🐉', name: ['D20', 'D20'], text: ['half the roll in tiles · 20 = everyone drinks · 1 = shot', 'la moitié du dé en cases · 20 = tout le monde boit · 1 = shot'] },
}

// ─── Items: bought at the Christmas market, used before rolling ─────────────
export const ITEMS: Record<Item, { icon: string; name: Tx; text: Tx; price: number }> = {
  glove: { icon: '🧤', name: ['Kramptus Glove', 'Gant de Kramptus'], text: ['Steal 5 gifts from anyone.', 'Vole 5 cadeaux à qui tu veux.'], price: 4 },
  bell: { icon: '🔔', name: ['Golden Bell', 'Grelot doré'], text: ['Move up to 12 tiles instead of 6, your choice.', 'Avance jusqu\'à 12 cases au lieu de 6, au choix.'], price: 4 },
  compass: { icon: '🧭', name: ['Santa\'s Compass', 'Boussole du Père Noël'], text: ['Choose exactly how far you go (1 to 10), nothing to drink.', 'Choisis pile de combien tu avances (1 à 10), sans rien boire.'], price: 6 },
  stocking: { icon: '🧦', name: ['Armoured Stocking', 'Chaussette blindée'], text: ['Blocks the next drink or theft aimed at you.', 'Bloque la prochaine boisson ou le prochain vol contre toi.'], price: 3 },
  cracker: { icon: '🧨', name: ['Christmas Cracker', 'Pétard surprise'], text: ['Someone of your choice takes a shot.', 'La personne de ton choix prend un shot.'], price: 4 },
  key: { icon: '🗝️', name: ['Chimney Key', 'Clé de cheminée'], text: ['Jump to the tile right before the next star.', 'Saute sur la case juste avant la prochaine étoile.'], price: 8 },
  velvet: { icon: '🫳', name: ['Velvet Gloves', 'Gants de velours'], text: ['Steal 10 gifts from anyone.', 'Vole 10 cadeaux à qui tu veux.'], price: 8 },
  ...(Object.fromEntries(Object.entries(RNG_INFO).map(([k, r]) => [k, {
    icon: r.icon, name: [`Ticket: ${r.name[0]}`, `Ticket : ${r.name[1]}`], text: r.text, price: 3,
  }])) as unknown as Record<Rng, { icon: string; name: Tx; text: Tx; price: number }>),
}

// ─── Mulled wine tiles: drinking. Everything is played sitting down: nobody performs for the others. ───
export const PUNCH: Card[] = [
  { title: ['A Little Mulled Wine', 'Un petit vin chaud'], icon: '🍷', text: ['It\'s cold out. **Drink 2 sips.**', 'Il fait froid dehors. **Bois 2 gorgées.**'], tone: 'bad', run: (c) => c.drink(c.me, 2) },
  { title: ['Tongue on the Pole', 'La langue collée au poteau'], icon: '🥶', text: ['You licked a frozen lamppost. Again. **Drink 4 sips** to unstick it.', 'Tu as encore léché un lampadaire gelé. **Bois 4 gorgées** pour te décoller.'], tone: 'bad', run: (c) => c.drink(c.me, 4) },
  {
    title: ['Deal With Kramptus', 'Pacte avec Kramptus'], icon: '😈', tone: 'scary',
    text: ['**A**: take a shot and get 8 gifts.\n**B**: drink 3 sips and get nothing.', '**A** : un shot, et 8 cadeaux pour toi.\n**B** : 3 gorgées, et rien du tout.'],
    choice: [['Shot + 8 gifts', 'Shot + 8 cadeaux'], ['3 sips', '3 gorgées']], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'shot'), c.gifts(c.me, 8)) : c.drink(c.me, 3)),
  },
  {
    title: ['Mulled Wine Waterfall', 'Cascade de vin chaud'], icon: '🌊', tone: 'party',
    text: ['Everyone starts drinking at the same time. You stop when you like. **Then nobody stops before the person ahead of them.**', 'Tout le monde commence à boire en même temps. Tu t\'arrêtes quand tu veux. **Ensuite, chacun attend que la personne d\'avant s\'arrête.**'],
    run: (c) => c.drink(c.game.players, 'waterfall'),
  },
  {
    title: ['Christmas Pickpocket', 'Pickpocket de Noël'], icon: '🫳', tone: 'scary', text: ['Pick someone. **They drink 3 sips and you take 3 of their gifts.**', 'Choisis quelqu\'un. **Cette personne boit 3 gorgées et tu lui prends 3 cadeaux.**'],
    run: async (c) => {
      const p = await c.pick(t(['Christmas Pickpocket', 'Pickpocket de Noël']), t(['Whose pockets?', 'Tu fais les poches de qui ?']), '🫳', [c.me.id])
      c.drink(p, 3)
      c.steal(p, c.me, 3)
    },
  },
  {
    title: ['Matching Ugly Sweaters', 'Pulls moches assortis'], icon: '🧶', tone: 'party', text: ['Pick someone. **For 2 rounds, whenever one of you drinks, the other drinks too.**', 'Choisis quelqu\'un. **Pendant 2 tours, quand l\'un de vous deux boit, l\'autre boit aussi.**'],
    run: async (c) => {
      const p = await c.pick(t(['Matching Ugly Sweaters', 'Pulls moches assortis']), t(['Who drinks with you?', 'Qui boit avec toi ?']), '🧶', [c.me.id])
      c.effect(c.me, { kind: 'buddy', rounds: 3, target: p.id, label: `🔗 ${p.name}` })
      c.effect(p, { kind: 'buddy', rounds: 3, target: c.me.id, label: `🔗 ${c.me.name}` })
    },
  },
  { title: ['Merry Christmas!', 'Joyeux Noël !'], icon: '🥂', tone: 'party', text: ['Raise your glasses. **Everyone drinks 2 sips.**', 'Levez vos verres. **Tout le monde boit 2 gorgées.**'], run: (c) => c.drink(c.game.players, 2) },
  {
    title: ['The Yule Log Burns', 'La bûche brûle'], icon: '🪵', tone: 'bad', text: ['Drink **non-stop** while the log burns. Nobody knows how long that is.', 'Bois **sans t\'arrêter** tant que la bûche brûle. Personne ne sait combien de temps.'],
    run: async (c) => (await c.timer(t(['Drink!', 'Bois !']), t([`${c.me.name}, don't stop`, `${c.me.name}, ne t'arrête pas`]), '🪵', randInt(3, 6)), c.drink(c.me, 4)),
  },
  {
    title: ['A Round for the Rich', 'Le prix de la gloire'], icon: '👑', tone: 'neutral', text: ['The player **in first place** drinks 3 sips. It\'s lonely at the top.', 'La personne **en tête** boit 3 gorgées. Fallait pas être aussi fort.'],
    run: (c) => c.drink(byGifts(c.game.players)[0], 3),
  },
  {
    title: ['Tax the Rich', 'Impôt sur la fortune'], icon: '⚖️', tone: 'good', text: ['Everyone **ranked above you** drinks 2 sips.', 'Tous ceux qui sont **devant toi au classement** boivent 2 gorgées.'],
    run: (c) => {
      const r = byGifts(c.game.players)
      c.drink(r.slice(0, r.indexOf(c.me)), 2)
    },
  },
  { title: ['Generous Elf', 'Lutin généreux'], icon: '🧝', tone: 'good', text: ['**Hand out 5 sips** however you like.', '**Distribue 5 gorgées** à qui tu veux.'], run: (c) => c.handOut(5) },
  { title: ['Thirsty Neighbours', 'Fête des voisins'], icon: '🏘️', tone: 'bad', text: ['**You and the players just before and after you** drink 2 sips.', '**Toi, la personne qui joue avant toi et celle qui joue après** : 2 gorgées chacun.'], run: (c) => c.drink([c.me, ...neighbours(c)], 2) },
  {
    title: ['Cracker Roulette', 'Roulette des papillotes'], icon: '🍬', tone: 'scary', text: ['Two papillotes. One hides **6 gifts**, the other a **shot**. Choose.', 'Deux papillotes : **6 cadeaux** dans l\'une, un **shot** dans l\'autre. Choisis.'],
    choice: [['Left', 'À gauche'], ['Right', 'À droite']],
    run: async (c) => {
      if (Math.random() < 0.5) return c.gifts(c.me, 6)
      c.scare()
      c.drink(c.me, 'shot')
    },
  },
  {
    title: ['Last Glass Up', 'Le dernier verre levé'], icon: '✋', tone: 'party', text: ['**Everyone raise your glass NOW.** The last one drinks 3 sips.', '**Tout le monde lève son verre MAINTENANT.** Le dernier boit 3 gorgées.'],
    run: async (c) => c.drink(await c.pick(t(['Last Glass Up', 'Le dernier verre levé']), t(['Who was last?', 'C\'était qui, le dernier ?']), '✋'), 3),
  },
  {
    title: ['Coin of Fate', 'Pile ou face du destin'], icon: '🪙', tone: 'neutral', text: ['Call it.\nRight: hand out 4 sips. Wrong: drink 4.', 'Pile ou face ?\nGagné : distribue 4 gorgées. Perdu : tu les bois.'],
    choice: [['Heads', 'Face'], ['Tails', 'Pile']],
    run: async (c, b) => ((await c.coin(t(['Coin of Fate', 'Pile ou face du destin']))) === (b === 'A') ? c.handOut(4) : c.drink(c.me, 4)),
  },
  {
    title: ['D20 of Kramptus', 'Le D20 de Kramptus'], icon: '🎲', tone: 'scary',
    text: ['**11 or more**: hand out 4 sips. **10 or less**: drink them.\nA 20: everyone else takes a shot. A 1: bottoms up.', '**11 ou plus** : distribue 4 gorgées. **10 ou moins** : tu les bois.\nUn 20 : un shot pour tous les autres. Un 1 : cul sec.'],
    run: async (c) => {
      const n = await c.d20(t(['D20 of Kramptus', 'Le D20 de Kramptus']))
      if (n === 20) return c.drink(c.others, 'shot')
      if (n === 1) return c.scare(), c.drink(c.me, 'bottoms')
      return n >= 11 ? c.handOut(4) : c.drink(c.me, 4)
    },
  },
  {
    title: ['Bottoms Up, Elf', 'Cul sec, lutin'], icon: '🍺', tone: 'bad', text: ['Kramptus insists. **Finish your drink**, and get 3 gifts.\nOr pay 8 gifts to get out of it.', 'Kramptus insiste. **Finis ton verre** et gagne 3 cadeaux.\nOu paie 8 cadeaux pour y échapper.'],
    choice: [['Bottoms up', 'Cul sec'], ['Pay 8 gifts', 'Payer 8 cadeaux']],
    run: (c, b) => (b === 'B' && c.me.gifts >= 8 ? c.gifts(c.me, -8) : (c.drink(c.me, 'bottoms'), c.gifts(c.me, 3))), // too poor to pay: drink
  },
  {
    title: ['Two Truths and a Shot', 'Deux vérités, un mensonge'], icon: '🤥', tone: 'party',
    text: ['Say 2 true things and 1 lie about yourself. **If they find the lie, drink 3. If not, they all drink 2.**', 'Raconte 2 vérités et 1 mensonge sur toi. **S\'ils trouvent le mensonge, bois 3 gorgées. Sinon, ils en boivent tous 2.**'],
    choice: [['They found it', 'Ils ont trouvé'], ['They fell for it', 'Ils sont tombés dans le panneau']], run: (c, b) => (b === 'A' ? c.drink(c.me, 3) : c.drink(c.others, 2)),
  },
  {
    title: ['Low Battery', 'Batterie faible'], icon: '📱', tone: 'party', text: ['Everyone looks at their phone. **The lowest battery drinks 3 sips.** They can also ask for a charger.', 'Tout le monde regarde son téléphone. **La batterie la plus basse boit 3 gorgées.** Et a le droit de demander un chargeur.'],
    run: async (c) => c.drink(await c.pick(t(['Low Battery', 'Batterie faible']), t(['Who has the lowest battery?', 'Qui a la batterie la plus basse ?']), '📱'), 3),
  },
  {
    title: ['Screen Time', 'Temps d\'écran'], icon: '📱', tone: 'party', text: ['Everyone opens their screen time. **The highest daily average drinks 4 sips.** No excuses, not even "it\'s for work".', 'Tout le monde ouvre son temps d\'écran. **La plus grosse moyenne par jour boit 4 gorgées.** « C\'est pour le boulot » ne marche pas.'],
    run: async (c) => c.drink(await c.pick(t(['Screen Time', 'Temps d\'écran']), t(['Who has the worst one?', 'Qui a la pire moyenne ?']), '📱'), 4),
  },
  {
    title: ['Left on Read', 'Message sans réponse'], icon: '💬', tone: 'party', text: ['**Everyone with an unanswered message older than a week** drinks 2 sips. Yes, your mum counts.', '**Tous ceux qui ont un message sans réponse depuis plus d\'une semaine** boivent 2 gorgées. Oui, ta mère ça compte.'],
    run: () => {},
  },
  {
    title: ['The Dilemma', 'Le dilemme'], icon: '⚖️', tone: 'scary', text: ['**A**: you drink 4 sips.\n**B**: everyone drinks 2, you too.', '**A** : tu bois 4 gorgées.\n**B** : tout le monde en boit 2, toi aussi.'],
    choice: [['Me: 4 sips', 'Moi : 4 gorgées'], ['Everyone: 2 sips', 'Tous : 2 gorgées']], run: (c, b) => (b === 'A' ? c.drink(c.me, 4) : c.drink(c.game.players, 2)),
  },
  {
    title: ['Hot Take', 'Débat du siècle'], icon: '🔥', tone: 'party', direct: true, text: ['Everyone takes a side on their phone. **The minority drinks 2 sips.**', 'Tout le monde choisit son camp sur son téléphone. **La minorité boit 2 gorgées.**'],
    run: hotTake,
  },
  {
    title: ['Hot Take', 'Débat du siècle'], icon: '🔥', tone: 'party', direct: true, text: ['Same again, another question. **The minority drinks 2 sips.**', 'Même principe, autre question. **La minorité boit 2 gorgées.**'],
    run: hotTake,
  },
  {
    title: ['The Table Has Spoken', 'La table a parlé'], icon: '🗳️', tone: 'scary', direct: true, text: ['Everyone votes for who deserves a drink. **The most voted drinks 3 sips.**', 'Tout le monde vote pour qui mérite de boire. **La personne la plus citée boit 3 gorgées.**'],
    run: async (c) => c.drink(await c.vote(t(['The Table Has Spoken', 'La table a parlé']), t(['Who has been drinking the least? **The most voted drinks 3.**', 'Qui n\'a pas assez bu ? **La personne la plus citée boit 3.**']), '🗳️'), 3),
  },
  {
    title: ['Quick Draw', 'Premier qui dégaine'], icon: '⚡', tone: 'party', text: ['**Challenge someone** on your phones: first to tap wins. The loser drinks 3 sips.', '**Défie quelqu\'un** sur vos téléphones : le plus rapide gagne. L\'autre boit 3 gorgées.'],
    run: async (c) => {
      const p = await c.pick(t(['Quick Draw', 'Premier qui dégaine']), t(['Who do you challenge?', 'Tu défies qui ?']), '⚡', [c.me.id])
      c.drink((await c.versus(p, 'snowball')) ? p : c.me, 3)
    },
  },
  {
    title: ['Your Champion', 'Ton poulain'], icon: '🐉', tone: 'neutral', text: ['Pick someone and bet on their luck with the d20.\n**11 or more**: 5 gifts each. **10 or less**: 2 sips each.', 'Choisis quelqu\'un et parie sur sa chance au d20.\n**11 ou plus** : 5 cadeaux chacun. **10 ou moins** : 2 gorgées chacun.'],
    run: async (c) => {
      const p = await c.pick(t(['Your Champion', 'Ton poulain']), t(['Who do you bet on?', 'Tu mises sur qui ?']), '🐉', [c.me.id])
      ;(await c.d20(p.name)) >= 11 ? c.gifts([c.me, p], 5) : c.drink([c.me, p], 2)
    },
  },
]

/** Everyone picks a side; the smaller camp drinks. */
async function hotTake(c: Ctx) {
  const [yes, no] = await c.sides(t(['Hot Take', 'Débat du siècle']), t(nextTake()), '🔥', t(['Agree', 'D\'accord']), t(['No way', 'Pas d\'accord']))
  c.drink(yes.length === no.length ? c.game.players : yes.length < no.length ? yes : no, yes.length === no.length ? 1 : 2)
}

// ─── Kramptus cards: chaos, theft, strategy ───────────────────────────────────
const RULES: [string, string][] = [
  ['No first names. Say one: 2 sips.', 'Interdit de dire un prénom. Un prénom : 2 gorgées.'],
  ['Everyone drinks with their left hand (left-handers, the right).', 'On boit de la main gauche (les gauchers, de la droite).'],
  ['No swearing. One swear word: 1 sip.', 'Pas de gros mots. Un gros mot : 1 gorgée.'],
  ['No pointing at people: 2 sips.', 'Interdit de montrer quelqu\'un du doigt : 2 gorgées.'],
  ['Saying "drink" costs a sip. Good luck.', 'Dire « boire » coûte une gorgée. Bon courage.'],
  ['No phone in hand between two games: 2 sips.', 'Pas de téléphone en main entre deux jeux : 2 gorgées.'],
  ['Nobody says "yes" or "no".', 'Ni oui ni non.'],
  ['Clink with someone before every sip.', 'Il faut trinquer avec quelqu\'un avant chaque gorgée.'],
  ['Saying "Christmas" costs a sip.', 'Dire « Noël » coûte une gorgée.'],
  ['No English words: 1 sip each.', 'Pas de mot anglais : 1 gorgée à chaque fois.'],
]
export const KRAMPUS: Card[] = [
  { title: ['Full Stocking', 'Chaussette bien remplie'], icon: '🧦', tone: 'good', text: ['Someone filled your stocking. **+6 gifts.**', 'Quelqu\'un a rempli ta chaussette. **+6 cadeaux.**'], run: (c) => c.gifts(c.me, 6) },
  {
    title: ['Kramptus\' Hand', 'La main de Kramptus'], icon: '😈', tone: 'good', text: ['Pick someone and **steal 5 gifts** from them.', 'Choisis quelqu\'un et **vole-lui 5 cadeaux**.'],
    run: async (c) => c.steal(await c.pick(t(['Kramptus\' Hand', 'La main de Kramptus']), t(['Who do you rob?', 'Tu dépouilles qui ?']), '😈', [c.me.id]), c.me, 5),
  },
  { title: ['North Wind', 'Vent du nord'], icon: '🌬️', tone: 'bad', text: ['A gust pushes your **sleigh back 3 tiles.**', 'Une rafale fait **reculer ton traîneau de 3 cases.**'], run: (c) => c.move(-3) },
  { title: ['Turbo Reindeer', 'Rennes dopés'], icon: '🚀', tone: 'good', text: ['Someone fed the reindeer sugar. **Move 4 more tiles** and grab what\'s on the road.', 'Quelqu\'un a donné du sucre aux rennes. **Avance encore de 4 cases** et ramasse ce qui traîne.'], run: (c) => c.move(4) },
  { title: ['Armoured Stocking', 'Chaussette blindée'], icon: '🧦', tone: 'good', text: ['**The next drink or theft aimed at you is blocked.**', '**La prochaine boisson ou le prochain vol contre toi est bloqué.**'], run: (c) => c.give(c.me, 'stocking') },
  {
    title: ['Ice Mirror', 'Miroir de glace'], icon: '🪞', tone: 'good', text: ['The next drink you get **goes to the player after you** instead.', 'La prochaine fois que tu dois boire, **c\'est la personne suivante qui boit à ta place**.'],
    run: (c) => c.effect(c.me, { kind: 'mirror', rounds: 99, label: t(['🪞 Mirror', '🪞 Miroir']) }),
  },
  {
    title: ['Curse of the Six', 'La malédiction du 6'], icon: '6️⃣', tone: 'scary', text: ['Pick a victim. **For 3 rounds, they drink 2 sips every time anyone moves exactly 6 tiles.**', 'Choisis une victime. **Pendant 3 tours, elle boit 2 gorgées chaque fois que quelqu\'un avance de 6 cases pile.**'],
    run: async (c) => {
      const p = await c.pick(t(['Curse of the Six', 'La malédiction du 6']), t(['Who gets cursed?', 'Tu maudis qui ?']), '6️⃣', [c.me.id])
      c.effect(p, { kind: 'six', rounds: 3, label: t(['6️⃣ Cursed', '6️⃣ Malédiction']) })
    },
  },
  {
    title: ['Rule Maker', 'Nouvelle règle'], icon: '📜', tone: 'party', text: ['**Make up a rule** for 3 rounds. Break it and you drink.\nNo idea? {rule}', '**Invente une règle** pour 3 tours. Qui l\'oublie boit.\nPas d\'idée ? {rule}'],
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 3, label: t(['📜 Rule maker', '📜 Sa règle']) }),
  },
  {
    title: ['Forbidden Word', 'Mot interdit'], icon: '🤫', tone: 'party', text: ['**Ban one word for 2 rounds**: whoever says it drinks 2 sips. "Phone" does a lot of damage.', '**Interdis un mot pendant 2 tours** : qui le dit boit 2 gorgées. « Téléphone », ça fait des dégâts.'],
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 2, label: t(['🤫 Forbidden word', '🤫 Mot interdit']) }),
  },
  {
    title: ['Thumb Master', 'Maître du pouce'], icon: '👍', tone: 'party', text: ['Until your next turn, put your thumb on the table whenever you like. **The last one to do the same drinks 3 sips.**', 'Jusqu\'à ton prochain tour, pose ton pouce sur la table quand tu veux, l\'air de rien. **Le dernier à faire pareil boit 3 gorgées.**'],
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 1, label: t(['👍 Thumb master', '👍 Maître du pouce']) }),
  },
  {
    title: ['Question Master', 'Maître des questions'], icon: '❓', tone: 'party', text: ['Until your next turn, **anyone who answers one of your questions drinks 2 sips.**', 'Jusqu\'à ton prochain tour, **toute personne qui répond à une de tes questions boit 2 gorgées.**'],
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 1, label: t(['❓ Question master', '❓ Maître des questions']) }),
  },
  {
    title: ['Gift Magnet', 'Aimant à cadeaux'], icon: '🧲', tone: 'good', text: ['Your next **Gift tile pays double.**', 'Ta prochaine **case Cadeau rapporte le double.**'],
    run: (c) => c.effect(c.me, { kind: 'double', rounds: 4, label: t(['🧲 x2 gifts', '🧲 Cadeaux x2']) }),
  },
  {
    title: ['Blackmail', 'Chantage'], icon: '🕵️', tone: 'scary', text: ['You know something about someone. **They give you 5 gifts, or they take a shot.** Their call.', 'Tu sais un truc sur quelqu\'un. **Soit cette personne te donne 5 cadeaux, soit elle prend un shot.** C\'est elle qui choisit.'],
    run: async (c) => {
      const p = await c.pick(t(['Blackmail', 'Chantage']), t(['Who do you blackmail?', 'Tu fais chanter qui ?']), '🕵️', [c.me.id])
      const b = await c.choose({ title: t(['Blackmail', 'Chantage']), body: t([`**${p.name}**, 5 gifts for **${c.me.name}**, or a shot?`, `**${p.name}**, 5 cadeaux pour **${c.me.name}**, ou un shot ?`]), icon: '🕵️', a: t(['Pay 5 gifts', 'Payer 5 cadeaux']), b: t(['Take the shot', 'Prendre le shot']), who: p })
      b === 'A' && p.gifts ? c.steal(p, c.me, 5) : c.drink(p, 'shot')
    },
  },
  {
    title: ['Popularity Contest', 'Cote de popularité'], icon: '🗳️', tone: 'good', direct: true, text: ['Everyone votes. **The most voted gets 6 gifts.** Voting for yourself doesn\'t count.', 'Tout le monde vote. **La personne la plus citée gagne 6 cadeaux.** Voter pour soi ne compte pas.'],
    run: async (c) => c.gifts(await c.vote(t(['Popularity Contest', 'Cote de popularité']), t(['Who deserves **6 gifts**? Voting for yourself doesn\'t count.', 'Qui mérite **6 cadeaux** ? Voter pour soi ne compte pas.']), '🗳️'), 6),
  },
  {
    title: ['Robin Hood of the Snow', 'Robin des Neiges'], icon: '🏹', tone: 'neutral', text: ['The player **in first place** gives 6 gifts to the **last**.', 'La personne **en tête** donne 6 cadeaux à la **dernière**.'],
    run: (c) => {
      const s = byGifts(c.game.players)
      c.steal(s[0], s[s.length - 1], 6)
    },
  },
  { title: ['Mulled Wine Fever', 'Fièvre du vin chaud'], icon: '🍷', tone: 'scary', text: ['You heat the cauldron. For 2 rounds **every sip counts double.**', 'Tu fais chauffer le chaudron. Pendant 2 tours, **chaque gorgée compte double.**'], run: (c) => c.mood('mulled', 2) },
  { title: ['Blizzard', 'Tempête de neige'], icon: '🌨️', tone: 'scary', text: ['You **call the blizzard**. Everyone on their phone!', 'Tu **déclenches le blizzard**. Tous à vos téléphones !'], run: (c) => c.mood('blizzard', 1) },
  { title: ['Northern Lights', 'Aurore boréale'], icon: '🌌', tone: 'party', text: ['The sky **lights up.** 3 gifts and 2 sips for everyone.', 'Le ciel **s\'illumine.** 3 cadeaux et 2 gorgées pour tout le monde.'], run: (c) => c.mood('aurora', 1) },
  { title: ['Wrong Chimney', 'Mauvaise cheminée'], icon: '🧱', tone: 'neutral', text: ['You **come out somewhere at random.**', 'Tu **ressors n\'importe où sur la route.**'], run: (c) => c.teleport(randInt(1, LOOP - 1)) },
  {
    title: ['Ancient Toll', 'Le péage du Pôle'], icon: '🚧', tone: 'bad', text: ['**Pay 4 gifts or drink 4 sips.**', '**Paie 4 cadeaux ou bois 4 gorgées.**'],
    choice: [['Pay 4 gifts', 'Payer 4 cadeaux'], ['Drink 4', 'Boire 4 gorgées']], run: (c, b) => (b === 'A' && c.me.gifts >= 4 ? c.gifts(c.me, -4) : c.drink(c.me, 4)),
  },
  {
    title: ['Christmas Spirit', 'L\'esprit de Noël'], icon: '✨', tone: 'good', text: ['The player in **last place** gets **8 gifts.**', 'La personne **dernière au classement** reçoit **8 cadeaux.**'],
    run: (c) => c.gifts(byGifts(c.game.players).at(-1)!, 8),
  },
  {
    title: ['Gift Exchange', 'Échange de cadeaux'], icon: '🔄', tone: 'scary', text: ['You **swap all your gifts** with the player just above you in the ranking. Already first? Drink 2.', 'Tu **échanges tous tes cadeaux** avec la personne juste devant toi au classement. Personne devant ? Bois 2 gorgées.'],
    run: (c) => {
      const s = byGifts(c.game.players)
      const above = s[s.indexOf(c.me) - 1]
      if (!above) return c.drink(c.me, 2)
      ;[above.gifts, c.me.gifts] = [c.me.gifts, above.gifts]
    },
  },
  {
    title: ['Double or Nothing', 'Quitte ou double'], icon: '🪙', tone: 'scary', text: ['**Heads**: half as many gifts again. **Tails**: lose a quarter of them and take a shot.', '**Face** : tu gagnes la moitié de tes cadeaux en plus. **Pile** : tu en perds un quart et tu prends un shot.'],
    choice: [['Flip it', 'Je tente'], ['Chicken out (2 sips)', 'Je me dégonfle (2 gorgées)']],
    run: async (c, b) => {
      if (b === 'B') return c.drink(c.me, 2)
      if (await c.coin(t(['Double or Nothing', 'Quitte ou double']))) c.gifts(c.me, Math.ceil(c.me.gifts / 2))
      else c.gifts(c.me, -Math.ceil(c.me.gifts / 4)), c.drink(c.me, 'shot')
    },
  },
  {
    title: ['The Heist', 'Le casse du siècle'], icon: '💰', tone: 'scary', text: ['You go for the leader\'s safe with the d20.\n**11 or more**: steal 8 gifts from them. **10 or less**: you get caught, a shot.', 'Tu t\'attaques au coffre de la personne en tête, au d20.\n**11 ou plus** : vole-lui 8 cadeaux. **10 ou moins** : tu te fais prendre, un shot.'],
    choice: [['Go for it', 'J\'y vais'], ['Walk away', 'Je passe']],
    run: async (c, b) => {
      const rich = byGifts(c.others)[0]
      if (b === 'B' || !rich) return
      ;(await c.d20(t(['The Heist', 'Le casse du siècle']))) >= 11 ? c.steal(rich, c.me, 8) : c.drink(c.me, 'shot')
    },
  },
  {
    title: ['Santa\'s Sack', 'La hotte surprise'], icon: '🎅', tone: 'good', text: ['You find an **item** in the sack.', 'Tu trouves un **objet** dans la hotte.'],
    run: (c) => c.give(c.me, rand(['glove', 'bell', 'compass', 'stocking', 'cracker'] as Item[])),
  },
  { title: ['The Star Moves', 'L\'étoile file'], icon: '💫', tone: 'scary', text: ['Kramptus doesn\'t like where that star is. **It moves somewhere else.**', 'Kramptus trouve cette étoile mal placée. **Elle change de case.**'], run: (c) => c.moveStar() },
  {
    title: ['Lost Cargo', 'Oups, le chargement'], icon: '📦', tone: 'scary', text: ['You drive over a bump, they all brake. **Everyone else drops 2 gifts.**', 'Tu freines d\'un coup, ils pilent tous derrière. **Tous les autres perdent 2 cadeaux.**'],
    run: (c) => c.gifts(c.others, -2),
  },
]

export const ruleIdea = () => tr(rand(RULES))

// ─── Group stuff ───────────────────────────────────────────────────────────
/** Statements that split a room, for the Hot Take card. Nobody is right. */
const TAKES: [string, string][] = [
  ['Voice messages over a minute should be banned.', 'Les vocaux de plus d\'une minute devraient être interdits.'],
  ['You can go through your partner\'s phone if you have a doubt.', 'On peut fouiller le tél de son mec ou sa meuf si on a un doute.'],
  ['Splitting the bill on a first date is normal.', 'Partager l\'addition au premier date, c\'est normal.'],
  ['Pineapple belongs on pizza.', 'L\'ananas a sa place sur une pizza.'],
  ['You can stay friends with an ex.', 'On peut rester pote avec son ex.'],
  ['A night in beats a night out.', 'Une soirée canapé, c\'est mieux qu\'une soirée en boîte.'],
  ['Being 15 minutes late is being on time.', 'Arriver avec 15 minutes de retard, c\'est être à l\'heure.'],
  ['You should tell a friend their partner is no good for them.', 'Il faut dire à un pote que son couple est une mauvaise idée.'],
  ['Dating apps are over. Nothing beats real life.', 'Les applis de rencontre, c\'est fini. Rien ne vaut la vraie vie.'],
  ['Kebab beats burger.', 'Le kebab est meilleur que le burger.'],
  ['Going to the cinema alone is great.', 'Aller seul au ciné, c\'est génial.'],
  ['Leaving a party without saying goodbye is fine.', 'Partir d\'une soirée sans dire au revoir, ça passe.'],
  ['New Year\'s Eve is overrated.', 'Le réveillon du 31, c\'est surcoté.'],
  ['ChatGPT can write your break-up text.', 'On peut faire écrire son message de rupture par ChatGPT.'],
  ['One great date is enough to know they\'re the one.', 'Un date de rêve suffit pour savoir que c\'est la bonne personne.'],
  ['Sharing your location with friends is weird.', 'Partager sa localisation avec ses potes, c\'est bizarre.'],
  ['Money lent to a friend is money lost.', 'L\'argent prêté à un pote, c\'est de l\'argent perdu.'],
  ['You can text an ex on New Year\'s Eve.', 'On a le droit d\'écrire à son ex le soir du 31.'],
  ['It\'s "pain au chocolat", not "chocolatine".', 'On dit pain au chocolat, pas chocolatine.'],
  ['Dating a friend\'s ex: never.', 'Sortir avec l\'ex d\'un pote : jamais.'],
]
const nextTake = deck(TAKES)

export const NEVER: [string, string][] = [
  ['Never have I ever lied about my age.', 'Je n\'ai jamais menti sur mon âge.'],
  ['Never have I ever sent a text to the very person it was about.', 'Je n\'ai jamais envoyé un message à la personne dont je parlais dedans.'],
  ['Never have I ever stalked someone in this room online.', 'Je n\'ai jamais stalké quelqu\'un ici sur les réseaux.'],
  ['Never have I ever said "I love you" without meaning it.', 'Je n\'ai jamais dit « je t\'aime » sans le penser.'],
  ['Never have I ever ended a night out in A&E.', 'Je n\'ai jamais fini une soirée aux urgences.'],
  ['Never have I ever pretended not to see someone in the street.', 'Je n\'ai jamais fait semblant de ne pas voir quelqu\'un dans la rue.'],
  ['Never have I ever kissed someone without knowing their name.', 'Je n\'ai jamais embrassé quelqu\'un sans connaître son prénom.'],
  ['Never have I ever gone through a partner\'s phone.', 'Je n\'ai jamais fouillé dans le téléphone de quelqu\'un.'],
  ['Never have I ever been kicked out of a bar or a club.', 'Je ne me suis jamais fait virer d\'un bar ou d\'une boîte.'],
  ['Never have I ever lied in this game.', 'Je n\'ai jamais menti à ce jeu.'],
  ['Never have I ever flirted for a free drink.', 'Je n\'ai jamais dragué pour me faire payer un verre.'],
  ['Never have I ever posted a drunk story I deleted in the morning.', 'Je n\'ai jamais supprimé au réveil une story de la veille.'],
  ['Never have I ever had a crush on a teacher or a boss.', 'Je n\'ai jamais eu de crush sur un prof ou un boss.'],
  ['Never have I ever texted an ex after midnight.', 'Je n\'ai jamais écrit à un ou une ex après minuit.'],
  ['Never have I ever made up an excuse to skip plans with someone here.', 'Je n\'ai jamais inventé une excuse pour annuler avec quelqu\'un ici.'],
  ['Never have I ever gone to work or class straight from a party.', 'Je n\'ai jamais enchaîné une soirée et une journée de cours ou de boulot.'],
  ['Never have I ever forgotten a close friend\'s birthday.', 'Je n\'ai jamais oublié l\'anniversaire d\'un pote proche.'],
  ['Never have I ever badmouthed someone in this room.', 'Je n\'ai jamais dit du mal de quelqu\'un ici.'],
  ['Never have I ever cheated at a board game. Tonight included.', 'Je n\'ai jamais triché à un jeu de société. Ce soir compris.'],
  ['Never have I ever done homework with ChatGPT and claimed it was mine.', 'Je n\'ai jamais rendu un devoir écrit par ChatGPT.'],
  ['Never have I ever been sick in a taxi or an Uber.', 'Je n\'ai jamais vomi dans un taxi ou un Uber.'],
  ['Never have I ever been dumped by text.', 'Je ne me suis jamais fait larguer par message.'],
  ['Never have I ever ghosted someone.', 'Je n\'ai jamais ghosté quelqu\'un.'],
  ['Never have I ever sent a photo I regretted.', 'Je n\'ai jamais regretté une photo envoyée.'],
  ['Never have I ever fallen asleep at a party.', 'Je n\'ai jamais fait une sieste en pleine soirée.'],
  ['Never have I ever liked a very old photo by accident.', 'Je n\'ai jamais liké par erreur une photo d\'il y a trois ans.'],
  ['Never have I ever spent a whole pay in one weekend.', 'Je n\'ai jamais fini un week-end à découvert.'],
  ['Never have I ever taken the metro without a ticket.', 'Je n\'ai jamais fraudé dans les transports.'],
]

export const CATEGORIES: [string, string][] = [
  ['Christmas songs', 'Chansons de Noël'], ['Christmas movies', 'Films de Noël'], ['Things on a Christmas tree', 'Trucs sur un sapin'],
  ['Things you eat at Christmas', 'Plats de Noël'], ['Cocktails', 'Cocktails'], ['Ski resorts', 'Stations de ski'],
  ['Pokémon', 'Pokémon'], ['Footballers', 'Footballeurs'], ['Rappers', 'Rappeurs'], ['Netflix series', 'Séries Netflix'], ['Disney movies', 'Films Disney'],
  ['Beer brands', 'Marques de bière'], ['Bad presents', 'Cadeaux nuls'], ['Things in Santa\'s sack', 'Trucs dans la hotte du Père Noël'],
  ['Words starting with N', 'Mots qui commencent par N'], ['Things that are cold', 'Trucs froides'], ['Video games', 'Jeux vidéo'],
  ['Car brands', 'Marques de voiture'], ['Things that are red', 'Trucs rouges'], ['Fast-food chains', 'Chaînes de fast-food'], ['Countries in Europe', 'Pays d\'Europe'],
  ['Cheeses', 'Fromages'], ['Red flags on a date', 'Red flags en date'], ['Board games', 'Jeux de société'], ['French singers', 'Chanteurs et chanteuses français'],
  ['Chocolate brands', 'Marques de chocolat'], ['Winter sports', 'Sports d\'hiver'], ['Apps on your phone', 'Applis sur ton téléphone'], ['Excuses for being late', 'Excuses pour un retard'],
]

export const VOTES: [string, string][] = [
  ['Who ends up in a police cell first?', 'Qui finira en garde à vue en premier ?'],
  ['Who\'s the best liar here?', 'Qui ment le mieux ici ?'],
  ['Who has the most to hide?', 'Qui a le plus de trucs à cacher ?'],
  ['Who texts their ex tonight?', 'Qui va écrire à son ex ce soir ?'],
  ['Who has the most cursed search history?', 'Qui a le pire historique de recherche ?'],
  ['Who would sell this group for 1000€?', 'Qui vendrait le groupe pour 1000 € ?'],
  ['Who always "forgets" their card at the restaurant?', 'Qui « oublie » toujours sa carte au resto ?'],
  ['Who cries before the end of the night?', 'Qui va pleurer avant la fin de la soirée ?'],
  ['Who\'s the worst flirt?', 'Qui drague le plus mal ?'],
  ['Who has the worst taste in love?', 'Qui a les pires goûts en amour ?'],
  ['Who falls asleep first tonight?', 'Qui va s\'endormir en premier ce soir ?'],
  ['Who dies first in a horror movie?', 'Qui meurt en premier dans un film d\'horreur ?'],
  ['Who would start a cult?', 'Qui serait capable de monter une secte ?'],
  ['Who swipes on a dating app before midnight?', 'Qui va swiper sur une appli avant la fin de la soirée ?'],
  ['Who would marry for money?', 'Qui se marierait pour l\'argent ?'],
  ['Who\'s the sorest loser?', 'Qui sait le moins perdre ?'],
  ['Who always tells the same story?', 'Qui raconte toujours la même histoire ?'],
  ['Whose camera roll would you never show your parents?', 'Qui a la galerie photo à ne surtout pas montrer à ses parents ?'],
  ['Who would leave without paying the bill?', 'Qui partirait sans payer l\'addition ?'],
  ['Who has kids first?', 'Qui aura des enfants en premier ?'],
  ['Who ends up on reality TV?', 'Qui finira dans une téléréalité ?'],
  ['Who forgets their date\'s name?', 'Qui oublierait le prénom de son date ?'],
  ['Who says "on my way" from their bed?', 'Qui dit « j\'arrive » depuis son lit ?'],
  ['Who would last longest on a desert island?', 'Qui tiendrait le plus longtemps sur une île déserte ?'],
  ['Who will be rich in ten years?', 'Qui sera riche dans dix ans ?'],
  ['Who takes three days to answer a text?', 'Qui met trois jours à répondre à un message ?'],
  ['Who would survive a week without a phone?', 'Qui tiendrait une semaine sans téléphone ?'],
  ['Who gives great advice and never follows it?', 'Qui donne de super conseils et ne les suit jamais ?'],
  ['Who is already thinking about food?', 'Qui pense déjà à manger, là, maintenant ?'],
  ['Who will still be here at 6 in the morning?', 'Qui sera encore là à 6 h du matin ?'],
]

/** Duels that use what's on the table. */
export const PHYSICAL_DUELS: { title: Tx; icon: string; text: Tx }[] = [
  { title: ['Staring Contest', 'Droit dans les yeux'], icon: '👁️', text: ['**Look each other in the eye.** First to blink, laugh or look away loses.', '**Regardez-vous dans les yeux.** Qui cligne, rit ou détourne le regard a perdu.'] },
  { title: ['Rock Paper Scissors', 'Pierre-feuille-ciseaux'], icon: '✊', text: ['**First to 2 wins.**', '**En 2 manches gagnantes.**'] },
  { title: ['Coin Bounce', 'La pièce dans le verre'], icon: '🪙', text: ['Take turns bouncing a **coin** off the table into a glass. First one in wins.', 'Chacun son tour, faites rebondir une **pièce** sur la table jusque dans un verre. La première dedans gagne.'] },
  { title: ['Paper Snowball', 'Boule de neige en papier'], icon: '❄️', text: ['Make a paper ball each. From your seat, **first in the glass** wins.', 'Une boulette de papier chacun. Sans bouger de sa place, **la première dans un verre** gagne.'] },
  { title: ['Battery Bluff', 'Bluff de batterie'], icon: '📱', text: ['**Guess each other\'s battery level.** Closest wins.', '**Devinez chacun la batterie de l\'autre.** Le plus proche gagne.'] },
  { title: ['Oldest Photo', 'La plus vieille photo'], icon: '📸', text: ['Find the **oldest photo** in your phone. The older one wins, and you have to show it.', 'Cherchez la **plus vieille photo** de votre téléphone. La plus ancienne gagne, et vous devez la montrer.'] },
  { title: ['Word Ping-pong', 'Ping-pong de mots'], icon: '💬', text: ['Name **car brands** in turn, no repeats. The first to hesitate loses.', 'Chacun son tour, une **marque de voiture**. Qui hésite ou répète a perdu.'] },
]

export const EVENT_INTRO: Record<string, [string, string]> = {
  mulled: ['The cauldron boils. Every sip counts double.', 'Le chaudron bout. Chaque gorgée compte double.'],
  blizzard: ['The blizzard hits. Grab your phones: the slowest drink.', 'Le blizzard arrive. Prenez vos téléphones, ça va aller vite.'],
  aurora: ['The northern lights. 3 gifts and 2 sips for everyone.', 'Les aurores boréales. 3 cadeaux et 2 gorgées pour tout le monde.'],
  fever: ['Every gift you win counts double. Last chance to buy a star.', 'Tous les cadeaux gagnés comptent double. Dernière chance d\'acheter une étoile.'],
  evil: ['For one round, everything on the road is cursed. **Drive over a gift** and you lose what it holds. **Drive past a star** and you lose one of yours.', 'Pendant un tour, tout ce qui traîne sur la route est maudit. **Tu passes sur un cadeau** : tu perds ce qu\'il y a dedans. **Tu passes devant une étoile** : tu en perds une.'],
  blackout: ['For one round, every tile hides a jackpot or a trap.', 'Pendant un tour, chaque case cache un jackpot ou un piège.'],
  rush: ['For one round, everyone moves 3 extra tiles.', 'Pendant un tour, tout le monde avance de 3 cases en plus.'],
}

// ─── Round minigames: everyone plays at once, each on their own phone ───
export type Minigame = 'dots' | 'tilt' | 'safe' | 'slice' | 'mash' | 'snowball' | 'bells' | 'guess'
export const MINIGAMES: Record<Minigame, { icon: string; title: Tx; text: Tx }> = {
  mash: { icon: '🎁', title: ['Express Wrapping', 'Emballage express'], text: ['**Shake your phone** as hard as you can to wrap the present. 8 seconds. Hold on tight.', '**Secoue ton téléphone** le plus fort possible pour emballer le cadeau. 8 secondes. Tiens-le bien.'] },
  dots: { icon: '🎯', title: ['In Order', 'Dans l\'ordre'], text: ['**Tap the dots in order**, right when the ring touches them. Leave the red ones alone.', '**Tape les ronds dans l\'ordre**, pile quand l\'anneau les touche. Les rouges, tu laisses.'] },
  tilt: { icon: '🎱', title: ['Wobbly Table', 'La table bancale'], text: ['Lean your phone to **keep the marble on the table**. The middle counts double. Watch out for the wind.', 'Penche ton téléphone pour **garder la bille sur la table**. Au milieu, ça compte double. Méfie-toi du vent.'] },
  safe: { icon: '🔐', title: ['Crack the Safe', 'Le coffre'], text: ['Lay your phone flat and turn it like a dial. **It trembles when you\'re close:** hold still and the number gives.', 'Pose ton téléphone à plat et fais-le tourner. **Quand ça tremble, tu chauffes :** bouge plus et le cran saute.'] },
  slice: { icon: '🍋', title: ['Citrus Cut', 'Coupe les citrons'], text: ['**Slice the fruit** with your finger. Three in one swipe: 3 bonus points. A glass costs you 3.', '**Tranche les agrumes** avec ton doigt. Trois d\'un coup : 3 points en plus. Un verre : 3 en moins.'] },
  snowball: { icon: '☃️', title: ['Snowball Quick Draw', 'Dégaine la boule de neige'], text: ['When the snowman appears on your phone, **tap as fast as you can.** Too early = penalty.', 'Quand le bonhomme de neige apparaît sur ton téléphone, **tape le plus vite possible.** Trop tôt = pénalité.'] },
  bells: { icon: '🔔', title: ['Jingle Bells', 'Les grelots'], text: ['Watch the bells ring on your phone. **Repeat the order.** Longest chain wins.', 'Regarde les grelots sonner sur ton téléphone. **Répète l\'ordre.** La plus longue suite gagne.'] },
  guess: { icon: '🎁', title: ['Higher or Lower', 'Plus ou moins'], text: ['Is the next card **higher or lower**? Longest streak wins.', 'La carte suivante est **plus haute ou plus basse** ? La plus longue série gagne.'] },
}

// ─── Secret pairs: the spirits of Christmas "randomly" pick two elves ─────────
/** {a} and {b} are the two players. `duel` = someone wins; `do` = done or refused together. */
export const PAIR_CHALLENGES: { kind: 'duel' | 'do'; icon: string; title: Tx; text: Tx }[] = [
  { kind: 'duel', icon: '👁️', title: ['Staring Contest', 'Droit dans les yeux'], text: ['**{a}** and **{b}**, look each other in the eye. First to laugh, blink or look away loses.', '**{a}** et **{b}**, regardez-vous dans les yeux. Qui rit, cligne ou détourne le regard a perdu.'] },
  { kind: 'duel', icon: '🤥', title: ['Best Liar', 'Vrai ou faux'], text: ['**{a}** and **{b}** each say one surprising thing about themselves, true or made up. The table guesses: whoever fools it wins.', '**{a}** et **{b}** racontent chacun un truc surprenant sur eux, vrai ou inventé. La table devine. Qui la trompe gagne.'] },
  { kind: 'duel', icon: '📱', title: ['Battery Bluff', 'Bluff de batterie'], text: ['**{a}** and **{b}** guess each other\'s battery level. Closest wins.', '**{a}** et **{b}** devinent chacun la batterie de l\'autre. Le plus proche gagne.'] },
  { kind: 'duel', icon: '🧠', title: ['Who Knows Who', 'Qui connaît qui'], text: ['Star sign, favourite drink, dream trip: **{a}** and **{b}** guess them about each other. Most right answers wins.', 'Signe astro, boisson préférée, voyage de rêve : **{a}** et **{b}** devinent les réponses de l\'autre. Le plus de bonnes réponses gagne.'] },
  { kind: 'duel', icon: '📸', title: ['Oldest Photo', 'La plus vieille photo'], text: ['**{a}** and **{b}** find the oldest photo in their phone. The older one wins, and they show each other.', '**{a}** et **{b}** cherchent la plus vieille photo de leur téléphone. La plus ancienne gagne, et ils se les montrent.'] },
  { kind: 'do', icon: '🥂', title: ['Cheers', 'Santé !'], text: ['**{a}** and **{b}** clink glasses, look each other in the eye and drink **3 sips** together.', '**{a}** et **{b}** trinquent en se regardant dans les yeux et boivent **3 gorgées** ensemble.'] },
  { kind: 'do', icon: '🔗', title: ['Tied Together', 'Inséparables'], text: ['**{a}** and **{b}** sit next to each other until the next round. When one drinks, the other drinks too.', '**{a}** et **{b}** s\'installent côte à côte jusqu\'au prochain tour. Quand l\'un boit, l\'autre boit aussi.'] },
  { kind: 'do', icon: '📸', title: ['Last Photo', 'La dernière photo'], text: ['**{a}** and **{b}** show each other the last photo they took. No scrolling first.', '**{a}** et **{b}** se montrent la dernière photo qu\'ils ont prise. Sans faire le tri avant.'] },
  { kind: 'do', icon: '🎧', title: ['Last Played', 'Dernière écoute'], text: ['**{a}** and **{b}** say the last song they listened to. The other one rates it out of 10.', '**{a}** et **{b}** avouent la dernière chanson qu\'ils ont écoutée. L\'autre met une note sur 10.'] },
  { kind: 'do', icon: '💬', title: ['Three Honest Words', 'Trois mots honnêtes'], text: ['**{a}** describes **{b}** in three honest words, then the other way round. "Nice" is banned.', '**{a}** décrit **{b}** en trois mots honnêtes, puis on inverse. « Sympa » est interdit.'] },
  { kind: 'do', icon: '🤝', title: ['First Impression', 'Première impression'], text: ['**{a}** and **{b}** say what they really thought of each other the first time they met.', '**{a}** et **{b}** disent ce qu\'ils ont vraiment pensé l\'un de l\'autre la première fois.'] },
  { kind: 'do', icon: '⚡', title: ['Same Wavelength', 'Sur la même longueur d\'onde'], text: ['On three, **{a}** and **{b}** answer together: sea or mountains? Sweet or savoury? Call or text? **1 sip per different answer.**', 'À trois, **{a}** et **{b}** répondent en même temps : mer ou montagne ? Sucré ou salé ? Appel ou message ? **1 gorgée par désaccord.**'] },
]

// ─── Trivia: 2024 to 2026, for people in their twenties. The right answer is always written FIRST; the game shuffles them. ───
type Answers = [string | Tx, string | Tx, string | Tx, string | Tx]
export const TRIVIA: [en: string, fr: string, answers: Answers][] = [
  // films, series, games
  ['Which film won Best Picture at the 2026 Oscars?', 'Quel film a gagné l\'Oscar du meilleur film en 2026 ?', [['One Battle After Another', 'Une bataille après l\'autre'], 'Sinners', 'Hamnet', 'Marty Supreme']],
  ['Who beat Timothée Chalamet to the Best Actor Oscar in 2026?', 'Qui a battu Timothée Chalamet à l\'Oscar du meilleur acteur en 2026 ?', ['Michael B. Jordan', 'Pedro Pascal', 'Austin Butler', 'Paul Mescal']],
  ['Tom Holland\'s 2026 Spider-Man film is called…', 'Le Spider-Man de 2026 avec Tom Holland s\'appelle…', ['Brand New Day', 'No Way Home', 'Far From Home', 'Homecoming']],
  ['Who does Robert Downey Jr. play in "Avengers: Doomsday"?', 'Qui joue Robert Downey Jr. dans « Avengers: Doomsday » ?', [['Doctor Doom', 'Docteur Fatalis'], 'Iron Man', 'Thanos', 'Loki']],
  ['Who directed "The Odyssey", out in 2026?', 'Qui a réalisé « L\'Odyssée », sorti en 2026 ?', ['Christopher Nolan', 'Denis Villeneuve', 'Ridley Scott', 'Steven Spielberg']],
  ['Who is back as Miranda in "The Devil Wears Prada 2"?', 'Qui rejoue Miranda dans « Le Diable s\'habille en Prada 2 » ?', ['Meryl Streep', 'Anne Hathaway', 'Emily Blunt', 'Sandra Bullock']],
  ['What is the girl group in "KPop Demon Hunters" called?', 'Comment s\'appelle le groupe de filles de « KPop Demon Hunters » ?', ['HUNTR/X', 'BLACKPINK', 'Saja Boys', 'aespa']],
  ['Which "KPop Demon Hunters" song won an Oscar?', 'Quelle chanson de « KPop Demon Hunters » a gagné un Oscar ?', ['Golden', 'Soda Pop', 'Takedown', 'Your Idol']],
  ['What does Jack Black shout in "A Minecraft Movie"?', 'Que crie Jack Black dans le film « Minecraft » ?', ['Chicken jockey!', 'Creeper!', 'Diamonds!', 'Game over!']],
  ['How many seasons does "Stranger Things" have?', 'Combien de saisons compte « Stranger Things » ?', ['5', '4', '6', '7']],
  ['How many players enter each "Squid Game"?', 'Combien de joueurs entrent dans chaque « Squid Game » ?', ['456', '100', '218', '365']],
  ['Who plays Glinda in "Wicked"?', 'Qui joue Glinda dans « Wicked » ?', ['Ariana Grande', 'Cynthia Erivo', 'Zendaya', 'Sabrina Carpenter']],
  ['Where does "GTA VI" take place?', 'Où se passe « GTA VI » ?', ['Vice City', 'Los Santos', 'Liberty City', 'San Fierro']],
  ['How long did we wait between "GTA V" and "GTA VI"?', 'Combien de temps a-t-on attendu entre « GTA V » et « GTA VI » ?', [['13 years', '13 ans'], ['6 years', '6 ans'], ['9 years', '9 ans'], ['18 years', '18 ans']]],
  ['Which French game was Game of the Year in 2025?', 'Quel jeu français a été élu jeu de l\'année 2025 ?', ['Clair Obscur: Expedition 33', 'Assassin\'s Creed Shadows', 'Stray', 'Dead Cells']],
  // music
  ['Who played the Super Bowl halftime show in 2026?', 'Qui a chanté à la mi-temps du Super Bowl 2026 ?', ['Bad Bunny', 'Kendrick Lamar', 'Drake', 'Rihanna']],
  ['Where is Bad Bunny from?', 'D\'où vient Bad Bunny ?', [['Puerto Rico', 'Porto Rico'], ['Colombia', 'Colombie'], ['Mexico', 'Mexique'], ['Spain', 'Espagne']]],
  ['Which country won Eurovision 2026 with "Bangaranga"?', 'Quel pays a gagné l\'Eurovision 2026 avec « Bangaranga » ?', [['Bulgaria', 'La Bulgarie'], ['Sweden', 'La Suède'], ['Italy', 'L\'Italie'], ['Finland', 'La Finlande']]],
  ['Who was the most streamed artist in France on Spotify in 2026?', 'Qui a été l\'artiste le plus écouté en France sur Spotify en 2026 ?', ['Jul', 'Gims', 'Ninho', 'PLK']],
  ['Who sings "Melodrama" with Disiz?', 'Qui chante « Melodrama » avec Disiz ?', ['Theodora', 'Aya Nakamura', 'Angèle', 'Shay']],
  ['What did Justin Bieber play from a laptop at Coachella 2026?', 'Qu\'a lancé Justin Bieber depuis un ordi à Coachella 2026 ?', [['His old YouTube videos', 'Ses vieilles vidéos YouTube'], ['A football match', 'Un match de foot'], ['His wedding film', 'Le film de son mariage'], ['A game of Fortnite', 'Une partie de Fortnite']]],
  ['Which "Stranger Things" actor sings "End of Beginning" as Djo?', 'Quel acteur de « Stranger Things » chante « End of Beginning » sous le nom de Djo ?', ['Joe Keery (Steve)', 'Finn Wolfhard (Mike)', 'Gaten Matarazzo (Dustin)', 'Joseph Quinn (Eddie)']],
  ['Which album did BTS come back with in 2026?', 'Avec quel album BTS est revenu en 2026 ?', ['ARIRANG', 'Proof', 'BE', 'Wings']],
  ['Which coffee made Sabrina Carpenter a star?', 'Quel café a fait exploser Sabrina Carpenter ?', ['Espresso', 'Latte', 'Americano', 'Cappuccino']],
  ['What colour is Charli xcx\'s "brat"?', 'De quelle couleur est « brat » de Charli xcx ?', [['Green', 'Vert'], ['Pink', 'Rose'], ['Black', 'Noir'], ['Orange', 'Orange']]],
  ['Who is Kendrick Lamar\'s "Not Like Us" aimed at?', 'Qui Kendrick Lamar vise-t-il dans « Not Like Us » ?', ['Drake', 'Kanye West', 'J. Cole', 'Travis Scott']],
  ['Where did Céline Dion sing to open the Paris 2024 Olympics?', 'D\'où Céline Dion a-t-elle chanté à l\'ouverture de Paris 2024 ?', [['The Eiffel Tower', 'La tour Eiffel'], ['A boat on the Seine', 'Un bateau sur la Seine'], ['The Louvre', 'Le Louvre'], ['The Stade de France', 'Le Stade de France']]],
  ['Who danced with Aya Nakamura at the Paris 2024 opening?', 'Qui a dansé avec Aya Nakamura à l\'ouverture de Paris 2024 ?', [['The Republican Guard', 'La Garde républicaine'], ['The firefighters', 'Les pompiers'], ['Daft Punk', 'Daft Punk'], ['The French football team', 'Les Bleus']]],
  ['Who won Star Academy in February 2026?', 'Qui a gagné la Star Academy en février 2026 ?', ['Ambre', 'Léa', 'Anouk', 'Marine']],
  // sport
  ['Who won the 2026 World Cup?', 'Qui a gagné la Coupe du monde 2026 ?', [['Spain', 'L\'Espagne'], ['Argentina', 'L\'Argentine'], ['France', 'La France'], ['England', 'L\'Angleterre']]],
  ['Who was top scorer at the 2026 World Cup?', 'Qui a fini meilleur buteur de la Coupe du monde 2026 ?', ['Kylian Mbappé', 'Erling Haaland', 'Harry Kane', 'Lionel Messi']],
  ['How many teams played the 2026 World Cup?', 'Combien d\'équipes ont joué la Coupe du monde 2026 ?', ['48', '32', '40', '64']],
  ['What about Erling Haaland went viral at the World Cup?', 'Qu\'est-ce qui a fait le buzz chez Haaland au Mondial ?', [['His hair', 'Ses cheveux'], ['His tattoos', 'Ses tatouages'], ['His singing', 'Sa voix'], ['His dog', 'Son chien']]],
  ['Who did PSG beat in the 2026 Champions League final?', 'Qui le PSG a-t-il battu en finale de la Ligue des champions 2026 ?', ['Arsenal', 'Inter', 'Real Madrid', 'Bayern']],
  ['Who won the men\'s Ballon d\'Or in 2026?', 'Qui a gagné le Ballon d\'Or masculin 2026 ?', ['Harry Kane', 'Kylian Mbappé', 'Lamine Yamal', 'Rodri']],
  ['Who became F1\'s youngest world champion in 2026, at 20?', 'Qui est devenu le plus jeune champion du monde de F1 en 2026, à 20 ans ?', ['Kimi Antonelli', 'Isack Hadjar', 'Oscar Piastri', 'Lando Norris']],
  ['Which team won the NBA title in 2026?', 'Quelle équipe a gagné le titre NBA en 2026 ?', ['New York Knicks', 'San Antonio Spurs', 'Los Angeles Lakers', 'Boston Celtics']],
  ['How many golds did Léon Marchand win at Paris 2024?', 'Combien de médailles d\'or pour Léon Marchand à Paris 2024 ?', ['4', '2', '3', '6']],
  ['Which animal did the breakdancer Raygun hop like at Paris 2024?', 'Quel animal imitait la breakdanceuse Raygun à Paris 2024 ?', [['A kangaroo', 'Un kangourou'], ['A flamingo', 'Un flamant rose'], ['A frog', 'Une grenouille'], ['A penguin', 'Un pingouin']]],
  // internet, news
  ['"2026 is the new…"', '« 2026 is the new… »', ['2016', '2006', '1999', '2020']],
  ['What does "mogging" someone mean?', 'Ça veut dire quoi, « mogger » quelqu\'un ?', [['Outshining them', 'L\'éclipser par son physique'], ['Ghosting them', 'Le ghoster'], ['Copying them', 'Copier son style'], ['Paying for them', 'Lui payer un verre']]],
  ['Which two numbers drove every teacher mad in 2025?', 'Quels deux chiffres ont rendu fous tous les profs en 2025 ?', ['6-7', '4-2', '1-9', '3-8']],
  ['In Italian brainrot, what is Tralalero Tralala?', 'Dans l\'Italian brainrot, c\'est quoi, Tralalero Tralala ?', [['A shark in trainers', 'Un requin en baskets'], ['A crocodile plane', 'Un crocodile-avion'], ['A ballerina with a cup for a head', 'Une ballerine à tête de tasse'], ['A log with a bat', 'Un rondin avec une batte']]],
  ['What is a Labubu?', 'C\'est quoi, un Labubu ?', [['A toothy little monster', 'Un petit monstre à dents'], ['A Korean dessert', 'Un dessert coréen'], ['A TikTok dance', 'Une danse TikTok'], ['A dating app', 'Une appli de rencontre']]],
  ['What is inside Dubai chocolate?', 'Qu\'y a-t-il dans le chocolat de Dubaï ?', [['Pistachio', 'De la pistache'], ['Coconut', 'De la noix de coco'], ['Mango', 'De la mangue'], ['Peanut butter', 'Du beurre de cacahuète']]],
  ['At whose concert did a kiss cam catch the wrong couple in 2025?', 'Au concert de qui une kiss cam a-t-elle grillé un couple en 2025 ?', ['Coldplay', 'Taylor Swift', 'Ed Sheeran', 'Beyoncé']],
  ['Who did Taylor Swift marry in 2026?', 'Avec qui Taylor Swift s\'est-elle mariée en 2026 ?', ['Travis Kelce', 'Harry Styles', 'Joe Alwyn', 'Matty Healy']],
  ['What did the thieves take from the Louvre in October 2025?', 'Qu\'ont volé les cambrioleurs du Louvre en octobre 2025 ?', [['Jewels', 'Des bijoux'], ['The Mona Lisa', 'La Joconde'], ['A mummy', 'Une momie'], ['A statue', 'Une statue']]],
  ['Where did four astronauts go in April 2026?', 'Où sont allés quatre astronautes en avril 2026 ?', [['Around the Moon', 'Autour de la Lune'], ['Onto the Moon', 'Sur la Lune'], ['Around Mars', 'Autour de Mars'], ['Around Venus', 'Autour de Vénus']]],
  ['Which singer spent eleven minutes on a space flight in 2025?', 'Quelle chanteuse a fait un vol spatial de onze minutes en 2025 ?', ['Katy Perry', 'Lady Gaga', 'Miley Cyrus', 'Dua Lipa']],
  ['Which mountain did Inoxtag climb?', 'Quelle montagne Inoxtag a-t-il gravie ?', [['Everest', 'L\'Everest'], 'K2', ['Kilimanjaro', 'Le Kilimandjaro'], ['The Matterhorn', 'Le Cervin']]],
  ['Which studio\'s style did AI photos copy all over the internet in 2025?', 'Le style de quel studio les photos IA ont-elles copié partout en 2025 ?', ['Ghibli', 'Pixar', 'DreamWorks', 'Aardman']],
]

/** Two sides, no right answer. For the games where only the crowd or luck decides. */
export const SIDES: [[icon: string, en: string, fr: string], [icon: string, en: string, fr: string]][] = [
  [['🎤', 'Rap', 'Rap'], ['🎧', 'Techno', 'Techno']],
  [['🍾', 'Champagne', 'Champagne'], ['🍺', 'Beer', 'Bière']],
  [['🌙', 'To bed at 6 a.m.', 'Se coucher à 6 h'], ['☀️', 'Up at 6 a.m.', 'Se lever à 6 h']],
  [['🍕', 'Pizza', 'Pizza'], ['🥙', 'Kebab', 'Kebab']],
  [['🎶', 'TikTok', 'TikTok'], ['📸', 'Instagram', 'Insta']],
  [['🏖️', 'Beach', 'Plage'], ['🏔️', 'Mountains', 'Montagne']],
  [['🐱', 'Cat', 'Chat'], ['🐶', 'Dog', 'Chien']],
  [['📱', 'Lose your phone', 'Perdre ton tél'], ['🔑', 'Lose your keys', 'Perdre tes clés']],
  [['🎬', 'Cinema', 'Ciné'], ['🎮', 'Video games', 'Jeux vidéo']],
  [['🎉', 'Big party', 'Grosse soirée'], ['🍻', 'Ten close friends', 'Dix potes proches']],
  [['🚀', 'See the future', 'Voir le futur'], ['🕰️', 'Change the past', 'Changer le passé']],
  [['🧀', 'Cheese', 'Fromage'], ['🍰', 'Dessert', 'Dessert']],
  [['📞', 'Call', 'Appeler'], ['💬', 'Text', 'Écrire']],
  [['🚕', 'Taxi home', 'Rentrer en taxi'], ['🚶', 'Walk home', 'Rentrer à pied']],
  [['💰', 'Rich', 'Riche'], ['👑', 'Famous', 'Célèbre']],
  [['⏪', 'Redo 2026', 'Revivre 2026'], ['⏩', 'Skip to 2036', 'Sauter en 2036']],
  [['🔥', 'Too hot', 'Trop chaud'], ['🧊', 'Too cold', 'Trop froid']],
]

// ─── The forger: everyone draws the first word, one person the second (or the other way round) ───
export const WORDS: [Tx, Tx][] = [
  [['a cat', 'un chat'], ['a fox', 'un renard']], [['a pizza', 'une pizza'], ['a clock', 'une horloge']], [['a guitar', 'une guitare'], ['a violin', 'un violon']],
  [['a ghost', 'un fantôme'], ['a sheep', 'un mouton']], [['a banana', 'une banane'], ['a croissant', 'un croissant']], [['a rocket', 'une fusée'], ['a bottle of champagne', 'une bouteille de champagne']],
  [['a jellyfish', 'une méduse'], ['an umbrella', 'un parapluie']], [['a helicopter', 'un hélicoptère'], ['a plane', 'un avion']], [['a mushroom', 'un champignon'], ['a palm tree', 'un palmier']],
  [['a burger', 'un burger'], ['a cake', 'un gâteau']], [['a snail', 'un escargot'], ['a turtle', 'une tortue']], [['the Eiffel Tower', 'la tour Eiffel'], ['a windmill', 'un moulin']],
  [['a lollipop', 'une sucette'], ['a tennis racket', 'une raquette de tennis']], [['a cactus', 'un cactus'], ['a hand', 'une main']], [['a pair of glasses', 'des lunettes'], ['a bike', 'un vélo']],
  [['a duck', 'un canard'], ['a penguin', 'un pingouin']], [['a shark', 'un requin'], ['a dolphin', 'un dauphin']], [['a boat', 'un bateau'], ['a hat', 'un chapeau']],
  [['a spider', 'une araignée'], ['a crab', 'un crabe']], [['a hammock', 'un hamac'], ['a smile', 'un sourire']], [['a candle', 'une bougie'], ['a lighthouse', 'un phare']],
  [['a UFO', 'une soucoupe volante'], ['a fried egg', 'un œuf au plat']], [['a giraffe', 'une girafe'], ['a dinosaur', 'un dinosaure']], [['a toilet', 'des toilettes'], ['a throne', 'un trône']],
]
/** What the photo game asks for: a hue and its name. */
export const HUES: { hue: number; name: Tx }[] = [
  { hue: 0, name: ['red', 'du rouge'] }, { hue: 28, name: ['orange', 'du orange'] }, { hue: 52, name: ['yellow', 'du jaune'] }, { hue: 130, name: ['green', 'du vert'] }, { hue: 215, name: ['blue', 'du bleu'] }, { hue: 325, name: ['pink', 'du rose'] },
]
