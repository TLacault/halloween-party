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
  choose(o: { title: string; body: string; icon: string; a: string; b: string; tone?: Tone }): Promise<Btn>
  confirm(title: string, body: string, icon: string, yes?: string, no?: string): Promise<boolean>
  pick(title: string, body: string, icon: string, exclude?: string[]): Promise<Player>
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
  mood(m: Mood, rounds: number): Promise<void>
  scare(): void
}

export interface Card {
  title: Tx
  icon: string
  text: Tx
  tone?: Tone
  /** If set, the card itself is a choice and run gets the button pressed. */
  choice?: [Tx, Tx]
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
  die: { icon: '🎯', name: ['Pick 1 to 6', 'Choisis 1 à 6'], text: ['then a die sets your sips · 1 = shot', 'puis un dé fixe tes gorgées · 1 = shot'] },
  double: { icon: '🎲', name: ['Two dice', 'Deux dés'], text: ['2–12 · a 1 = shot · a double = +5 🎁', '2–12 · un 1 = shot · un double = +5 🎁'] },
  coin: { icon: '🪙', name: ['Coin flip', 'Pile ou face'], text: ['Heads 8 · Tails 1 and 2 sips', 'Face 8 · Pile 1 et 2 gorgées'] },
  wheel: { icon: '🎡', name: ['Roulette', 'Roulette'], text: ['0 to 12 · gifts or shots', '0 à 12 · cadeaux ou shots'] },
  card: { icon: '🃏', name: ['Draw a card', 'Tirer une carte'], text: ['A–10, faces 10 · ♥ +2 🎁 · ♠ 2 sips', 'A–10, figures 10 · ♥ +2 🎁 · ♠ 2 gorgées'] },
  d20: { icon: '🐉', name: ['D20', 'D20'], text: ['half the roll · 20 = everyone drinks · 1 = shot', 'la moitié · 20 = tout le monde boit · 1 = shot'] },
}

// ─── Items: bought at the Christmas market, used before rolling ─────────────
export const ITEMS: Record<Item, { icon: string; name: Tx; text: Tx; price: number }> = {
  glove: { icon: '🧤', name: ['Kramptus Glove', 'Gant de Kramptus'], text: ['Steal 5 gifts from anyone.', 'Vole 5 cadeaux à qui tu veux.'], price: 6 },
  bell: { icon: '🔔', name: ['Golden Bell', 'Grelot doré'], text: ['Pick up to 12 tiles instead of 6.', 'Choisis jusqu\'à 12 cases au lieu de 6.'], price: 4 },
  compass: { icon: '🧭', name: ['Santa\'s Compass', 'Boussole du Père Noël'], text: ['Pick exactly how far the sleigh goes (1 to 10).', 'Choisis exactement de combien avance le traîneau (1 à 10).'], price: 8 },
  stocking: { icon: '🧦', name: ['Armoured Stocking', 'Chaussette blindée'], text: ['Blocks the next drink or theft aimed at you.', 'Bloque la prochaine boisson ou le prochain vol contre toi.'], price: 3 },
  cracker: { icon: '🧨', name: ['Christmas Cracker', 'Pétard surprise'], text: ['Someone of your choice takes a shot.', 'La personne de ton choix prend un shot.'], price: 5 },
  key: { icon: '🗝️', name: ['Chimney Key', 'Clé de cheminée'], text: ['The sleigh jumps to the tile right before the star.', 'Le traîneau saute juste avant l\'étoile.'], price: 12 },
  velvet: { icon: '🫳', name: ['Velvet Gloves', 'Gants de velours'], text: ['Steal a star from anyone.', 'Vole une étoile à qui tu veux.'], price: 14 },
  ...(Object.fromEntries(Object.entries(RNG_INFO).map(([k, r]) => [k, {
    icon: r.icon, name: [`Ticket: ${r.name[0]}`, `Ticket : ${r.name[1]}`], text: r.text, price: 3,
  }])) as unknown as Record<Rng, { icon: string; name: Tx; text: Tx; price: number }>),
}

// ─── Mulled wine tiles: drinking ─────────────────────────────────────────────
export const PUNCH: Card[] = [
  { title: ['A Little Mulled Wine', 'Un petit vin chaud'], icon: '🍷', text: ['It\'s cold out. **Drink 2 sips.**', 'Il fait froid dehors. **Bois 2 gorgées.**'], tone: 'bad', run: (c) => c.drink(c.me, 2) },
  { title: ['Tongue on the Pole', 'La langue collée au poteau'], icon: '🥶', text: ['You licked a frozen lamppost. Again. **Drink 4 sips** to unstick it.', 'Tu as léché un lampadaire gelé. Encore. **Bois 4 gorgées** pour te décoller.'], tone: 'bad', run: (c) => c.drink(c.me, 4) },
  {
    title: ['Deal With Kramptus', 'Pacte avec Kramptus'], icon: '😈', tone: 'scary',
    text: ['**A**: take a shot and get +8 gifts.\n**B**: drink 3 sips and get nothing.', '**A** : un shot et +8 cadeaux.\n**B** : 3 gorgées et rien du tout.'],
    choice: [['Shot + 8 gifts', 'Shot + 8 cadeaux'], ['3 sips', '3 gorgées']], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'shot'), c.gifts(c.me, 8)) : c.drink(c.me, 3)),
  },
  {
    title: ['Mulled Wine Waterfall', 'Cascade de vin chaud'], icon: '🌊', tone: 'party',
    text: ['Everyone starts drinking with you. **Nobody stops until the person before them stops.** You start, you stop first.', 'Tout le monde boit en même temps que toi. **Personne ne s\'arrête avant que la personne d\'avant s\'arrête.** Tu commences, tu t\'arrêtes en premier.'],
    run: (c) => c.drink(c.game.players, 'waterfall'),
  },
  {
    title: ['Christmas Pickpocket', 'Pickpocket de Noël'], icon: '🫳', tone: 'scary', text: ['Pick a pocket. **They drink 3 sips, you steal 3 gifts.**', 'Choisis une poche. **Elle boit 3 gorgées, tu lui voles 3 cadeaux.**'],
    run: async (c) => {
      const p = await c.pick(t(['Christmas Pickpocket', 'Pickpocket de Noël']), t(['Whose pocket?', 'Quelle poche ?']), '🫳', [c.me.id])
      c.drink(p, 3)
      c.steal(p, c.me, 3)
    },
  },
  {
    title: ['Matching Ugly Sweaters', 'Pulls moches assortis'], icon: '🧶', tone: 'party', text: ['Pick a sweater twin. **For 2 rounds, whenever one of you drinks, the other drinks too.**', 'Choisis ton jumeau de pull. **Pendant 2 tours, quand l\'un de vous boit, l\'autre boit aussi.**'],
    run: async (c) => {
      const p = await c.pick(t(['Matching Ugly Sweaters', 'Pulls moches assortis']), t(['Who wears the same sweater?', 'Qui porte le même pull ?']), '🧶', [c.me.id])
      c.effect(c.me, { kind: 'buddy', rounds: 3, target: p.id, label: `🔗 ${p.name}` })
      c.effect(p, { kind: 'buddy', rounds: 3, target: c.me.id, label: `🔗 ${c.me.name}` })
    },
  },
  { title: ['Merry Christmas!', 'Joyeux Noël !'], icon: '🥂', tone: 'party', text: ['Raise your glasses. **Everyone drinks 2 sips.**', 'Levez vos verres. **Tout le monde boit 2 gorgées.**'], run: (c) => c.drink(c.game.players, 2) },
  {
    title: ['The Yule Log Burns', 'La bûche brûle'], icon: '🪵', tone: 'bad', text: ['Drink **non-stop** while the log burns.', 'Bois **sans t\'arrêter** tant que la bûche brûle.'],
    run: async (c) => (await c.timer(t(['Drink!', 'Bois !']), t([`${c.me.name}, don't stop`, `${c.me.name}, t'arrête pas`]), '🪵', randInt(3, 7)), c.drink(c.me, 4)),
  },
  {
    title: ['A Round for the Rich', 'Une tournée pour le riche'], icon: '👑', tone: 'neutral', text: ['The player **in first place** drinks 3 sips. Heavy is the crown.', 'Le joueur **en tête** boit 3 gorgées. La couronne pèse lourd.'],
    run: (c) => c.drink(byGifts(c.game.players)[0], 3),
  },
  {
    title: ['Tax the Rich', 'Impôt sur la fortune'], icon: '⚖️', tone: 'good', text: ['Everyone **ranked above you** drinks 2 sips.', 'Tous ceux **classés devant toi** boivent 2 gorgées.'],
    run: (c) => {
      const r = byGifts(c.game.players)
      c.drink(r.slice(0, r.indexOf(c.me)), 2)
    },
  },
  { title: ['Generous Elf', 'Lutin généreux'], icon: '🧝', tone: 'good', text: ['**Hand out 5 sips** however you like.', '**Distribue 5 gorgées** comme tu veux.'], run: (c) => c.handOut(5) },
  { title: ['Thirsty Neighbours', 'Voisins assoiffés'], icon: '🏘️', tone: 'bad', text: ['**You and the players on both sides of you** drink 2 sips.', '**Toi et tes deux voisins** buvez 2 gorgées.'], run: (c) => c.drink([c.me, ...neighbours(c)], 2) },
  {
    title: ['Cracker Roulette', 'Roulette des papillotes'], icon: '🍬', tone: 'scary', text: ['Two papillotes. One hides **+6 gifts**, the other a **shot**. Choose.', 'Deux papillotes. L\'une cache **+6 cadeaux**, l\'autre un **shot**. Choisis.'],
    choice: [['Left one', 'Celle de gauche'], ['Right one', 'Celle de droite']],
    run: async (c) => {
      if (Math.random() < 0.5) return c.announce({ title: t(['Sweet!', 'Gagné !']), body: t(['+6 gifts.', '+6 cadeaux.']), icon: '🎁', tone: 'good' }).then(() => c.gifts(c.me, 6))
      c.scare()
      await c.announce({ title: t(['BANG', 'PAN']), body: t(['Take your **shot**.', 'Prends ton **shot**.']), icon: '🧨', tone: 'scary' })
      c.drink(c.me, 'shot')
    },
  },
  {
    title: ['Last Glass Up', 'Le dernier levé'], icon: '✋', tone: 'party', text: ['**Everyone raise your glass NOW.** The last person to do it drinks 3 sips.', '**Tout le monde lève son verre MAINTENANT.** Le dernier boit 3 gorgées.'],
    run: async (c) => c.drink(await c.pick(t(['Last Glass Up', 'Le dernier levé']), t(['Who was last?', 'Qui était le dernier ?']), '✋'), 3),
  },
  {
    title: ['Coin of Fate', 'Pile ou face du destin'], icon: '🪙', tone: 'neutral', text: ['Call it, then the coin flips.\nRight: hand out 4 sips. Wrong: drink 4.', 'Annonce, puis la pièce tourne.\nGagné : distribue 4 gorgées. Perdu : bois-en 4.'],
    choice: [['Heads', 'Face'], ['Tails', 'Pile']],
    run: async (c, b) => ((await c.coin(t(['Coin of Fate', 'Pile ou face du destin']))) === (b === 'A') ? c.handOut(4) : c.drink(c.me, 4)),
  },
  {
    title: ['D20 of Kramptus', 'Le D20 de Kramptus'], icon: '🎲', tone: 'scary',
    text: ['The d20 decides.\n**11+**: hand out 4 sips. **10 or less**: drink 4.\nNatural 20: everyone else takes a shot. Natural 1: bottoms up.', 'Le d20 décide.\n**11+** : distribue 4 gorgées. **10 ou moins** : bois-en 4.\n20 naturel : tous les autres prennent un shot. 1 naturel : cul sec.'],
    run: async (c) => {
      const n = await c.d20(t(['D20 of Kramptus', 'Le D20 de Kramptus']))
      if (n === 20) return c.drink(c.others, 'shot')
      if (n === 1) return c.scare(), c.drink(c.me, 'bottoms')
      return n >= 11 ? c.handOut(4) : c.drink(c.me, 4)
    },
  },
  {
    title: ['Bottoms Up, Elf', 'Cul sec, lutin'], icon: '🍺', tone: 'bad', text: ['Kramptus demands it. **Finish your drink.**\nOr pay 10 gifts to buy your way out.', 'Kramptus l\'exige. **Finis ton verre.**\nOu paie 10 cadeaux pour t\'en sortir.'],
    choice: [['Bottoms up', 'Cul sec'], ['Pay 10 gifts', 'Payer 10 cadeaux']], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'bottoms'), c.gifts(c.me, 3)) : c.gifts(c.me, -10)),
  },
  {
    title: ['Two Truths and a Shot', 'Deux vérités et un shot'], icon: '🤥', tone: 'party',
    text: ['Say 2 truths and 1 lie about yourself. The table votes. **If they find the lie, you drink 3. If not, they all drink 2.**', 'Dis 2 vérités et 1 mensonge sur toi. La table vote. **S\'ils trouvent le mensonge, tu bois 3. Sinon, ils boivent tous 2.**'],
    choice: [['They found it', 'Ils ont trouvé'], ['They got fooled', 'Ils se sont fait avoir']], run: (c, b) => (b === 'A' ? c.drink(c.me, 3) : c.drink(c.others, 2)),
  },
  {
    title: ['Hum a Carol', 'Fredonne un chant'], icon: '🎶', tone: 'party',
    text: ['**Hum a song**, no words. The table has 15 seconds.\nThey find it: they all drink 1. They don\'t: you drink 3.', '**Fredonne une chanson**, sans les paroles. La table a 15 secondes.\nIls trouvent : ils boivent tous 1. Sinon : tu bois 3.'],
    run: async (c) => {
      await c.timer(t(['Hum!', 'Fredonne !']), t([`${c.me.name} hums, the table guesses`, `${c.me.name} fredonne, la table devine`]), '🎶', 15)
      const found = await c.confirm(t(['Hum a Carol', 'Fredonne un chant']), t(['Did someone find it?', 'Quelqu\'un a trouvé ?']), '🎶', t(['Found', 'Trouvé']), t(['Nobody', 'Personne']))
      found ? c.drink(c.others, 1) : c.drink(c.me, 3)
    },
  },
]

// ─── Kramptus cards: chaos, theft, strategy ───────────────────────────────────
const RULES: [string, string][] = [
  ['No first names. Say a name: drink 2.', 'Interdit de dire les prénoms. Un prénom : 2 gorgées.'],
  ['Drink with your left hand only.', 'On boit uniquement de la main gauche.'],
  ['Say "ho ho ho" before you drink.', 'Dire « ho ho ho » avant de boire.'],
  ['No swearing. Every curse word: 1 sip.', 'Pas de gros mots. Chaque juron : 1 gorgée.'],
  ['No pointing. Point: drink 2.', 'Interdit de pointer du doigt : 2 gorgées.'],
  ['Everyone talks like an elf (high voice).', 'Tout le monde parle comme un lutin (voix aiguë).'],
  ['Call the player on your right "Your Majesty".', 'Appeler le joueur à ta droite « Votre Majesté ».'],
  ['Saying "Christmas" costs a sip.', 'Dire « Noël » coûte une gorgée.'],
]
export const KRAMPUS: Card[] = [
  { title: ['Full Stocking', 'Chaussette bien remplie'], icon: '🧦', tone: 'good', text: ['Someone filled your stocking. **+6 gifts.**', 'Quelqu\'un a rempli ta chaussette. **+6 cadeaux.**'], run: (c) => c.gifts(c.me, 6) },
  {
    title: ['Kramptus\' Hand', 'La main de Kramptus'], icon: '😈', tone: 'good', text: ['Pick someone and **steal 5 gifts** from them.', 'Choisis quelqu\'un et **vole-lui 5 cadeaux**.'],
    run: async (c) => c.steal(await c.pick(t(['Kramptus\' Hand', 'La main de Kramptus']), t(['Who do you rob?', 'Tu dépouilles qui ?']), '😈', [c.me.id]), c.me, 5),
  },
  { title: ['North Wind', 'Vent du nord'], icon: '🌬️', tone: 'bad', text: ['A gust pushes the **sleigh back 3 tiles.** Everyone feels it.', 'Une rafale fait **reculer le traîneau de 3 cases.** Tout le monde le sent passer.'], run: (c) => c.move(-3) },
  { title: ['Turbo Reindeer', 'Rennes dopés'], icon: '🦌', tone: 'good', text: ['Someone fed the reindeer sugar. **The sleigh flies 4 tiles** and you grab what\'s on the road.', 'Quelqu\'un a donné du sucre aux rennes. **Le traîneau vole de 4 cases** et tu ramasses ce qu\'il y a sur la route.'], run: (c) => c.move(4) },
  { title: ['Armoured Stocking', 'Chaussette blindée'], icon: '🧦', tone: 'good', text: ['**You get a 🧦**: it blocks the next drink or theft aimed at you.', '**Tu gagnes une 🧦** : elle bloque la prochaine boisson ou le prochain vol contre toi.'], run: (c) => c.give(c.me, 'stocking') },
  {
    title: ['Ice Mirror', 'Miroir de glace'], icon: '🪞', tone: 'good', text: ['The next drink you get **goes to the player after you** instead.', 'La prochaine boisson que tu reçois **part au joueur suivant**.'],
    run: (c) => c.effect(c.me, { kind: 'mirror', rounds: 99, label: t(['🪞 Mirror', '🪞 Miroir']) }),
  },
  {
    title: ['Curse of the Six', 'La malédiction du 6'], icon: '6️⃣', tone: 'scary', text: ['Pick a victim. **For 3 rounds, they drink 2 sips every time the sleigh moves exactly 6.**', 'Choisis une victime. **Pendant 3 tours, elle boit 2 gorgées à chaque fois que le traîneau avance de 6 pile.**'],
    run: async (c) => {
      const p = await c.pick(t(['Curse of the Six', 'La malédiction du 6']), t(['Who gets cursed?', 'Qui est maudit ?']), '6️⃣', [c.me.id])
      c.effect(p, { kind: 'six', rounds: 3, label: t(['6️⃣ Cursed', '6️⃣ Maudit']) })
    },
  },
  {
    title: ['Rule Maker', 'Maître des règles'], icon: '📜', tone: 'party', text: ['**Make a rule** for 3 rounds. Anyone who breaks it drinks.\nIdea: {rule}', '**Invente une règle** pour 3 tours. Celui qui la brise boit.\nIdée : {rule}'],
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 3, label: t(['📜 Rule maker', '📜 Maître des règles']) }),
  },
  {
    title: ['Thumb Master', 'Maître du pouce'], icon: '👍', tone: 'party', text: ['Until your next turn, whenever you put your thumb on the table, **everyone has to copy you. Last one drinks 3.**', 'Jusqu\'à ton prochain tour, quand tu poses ton pouce sur la table, **tout le monde doit t\'imiter. Le dernier boit 3.**'],
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 1, label: t(['👍 Thumb master', '👍 Maître du pouce']) }),
  },
  {
    title: ['Question Master', 'Maître des questions'], icon: '❓', tone: 'party', text: ['Until your next turn, **anyone who answers one of your questions drinks 2.**', 'Jusqu\'à ton prochain tour, **quiconque répond à une de tes questions boit 2.**'],
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 1, label: t(['❓ Question master', '❓ Maître des questions']) }),
  },
  {
    title: ['Gift Magnet', 'Aimant à cadeaux'], icon: '🧲', tone: 'good', text: ['The next **Gift tiles you land on pay double.**', 'Les prochaines **cases Cadeau rapportent double.**'],
    run: (c) => c.effect(c.me, { kind: 'double', rounds: 4, label: t(['🧲 x2 gifts', '🧲 x2 cadeaux']) }),
  },
  {
    title: ['Elf Voice', 'Voix de lutin'], icon: '🧝', tone: 'party', text: ['Pick someone. **Until your next turn they talk in a tiny elf voice.** Every slip: 2 sips.', 'Choisis quelqu\'un. **Jusqu\'à ton prochain tour, il parle avec une petite voix de lutin.** Chaque oubli : 2 gorgées.'],
    run: async (c) => {
      const p = await c.pick(t(['Elf Voice', 'Voix de lutin']), t(['Who becomes an elf?', 'Qui devient un lutin ?']), '🧝', [c.me.id])
      c.effect(p, { kind: 'rule', rounds: 1, label: t(['🧝 Elf voice', '🧝 Voix de lutin']) })
    },
  },
  {
    title: ['Robin Hood of the Snow', 'Robin des Neiges'], icon: '🏹', tone: 'neutral', text: ['The player **in first place** gives 6 gifts to the **last**.', 'Le joueur **en tête** donne 6 cadeaux au **dernier**.'],
    run: (c) => {
      const s = byGifts(c.game.players)
      c.steal(s[0], s[s.length - 1], 6)
    },
  },
  { title: ['Mulled Wine Fever', 'Fièvre du vin chaud'], icon: '🍷', tone: 'scary', text: ['You heat the cauldron. For 2 rounds **every sip counts double.**', 'Tu fais chauffer le chaudron. Pendant 2 tours, **chaque gorgée compte double.**'], run: (c) => c.mood('mulled', 2) },
  { title: ['Blizzard', 'Blizzard'], icon: '🌨️', tone: 'scary', text: ['You **call the blizzard**. Good luck.', 'Tu **appelles le blizzard**. Bonne chance.'], run: (c) => c.mood('blizzard', 1) },
  { title: ['Northern Lights', 'Aurore boréale'], icon: '🌌', tone: 'party', text: ['The sky **starts to dance.** Everyone +3 gifts and drinks 2.', 'Le ciel **se met à danser.** Tout le monde +3 cadeaux et 2 gorgées.'], run: (c) => c.mood('aurora', 1) },
  { title: ['Wrong Chimney', 'Mauvaise cheminée'], icon: '🧱', tone: 'neutral', text: ['The sleigh **lands somewhere at random.**', 'Le traîneau **atterrit au hasard.**'], run: (c) => c.teleport(randInt(1, LOOP - 1)) },
  {
    title: ['Ancient Toll', 'Le péage du Pôle'], icon: '🚧', tone: 'bad', text: ['**Pay 4 gifts or drink 4 sips.**', '**Paie 4 cadeaux ou bois 4 gorgées.**'],
    choice: [['Pay 4 gifts', 'Payer 4 cadeaux'], ['Drink 4', 'Boire 4']], run: (c, b) => (b === 'A' ? c.gifts(c.me, -4) : c.drink(c.me, 4)),
  },
  {
    title: ['Christmas Spirit', 'L\'esprit de Noël'], icon: '✨', tone: 'good', text: ['The player in **last place** gets **+8 gifts.**', 'Le joueur **en dernière place** reçoit **+8 cadeaux.**'],
    run: (c) => c.gifts(byGifts(c.game.players).at(-1)!, 8),
  },
  {
    title: ['Gift Exchange', 'Échange de cadeaux'], icon: '🔄', tone: 'scary', text: ['You **swap gifts** with the player just above you in the ranking.', 'Tu **échanges tes cadeaux** avec le joueur juste au-dessus de toi au classement.'],
    run: (c) => {
      const s = byGifts(c.game.players)
      const above = s[s.indexOf(c.me) - 1]
      if (!above)
        return c
          .announce({ title: t(['Nobody above you', 'Personne au-dessus']), body: t(['You\'re already first. Drink 2 for the arrogance.', 'Tu es déjà premier. Bois 2 pour l\'arrogance.']), icon: '👑', tone: 'bad' })
          .then(() => c.drink(c.me, 2))
      ;[above.gifts, c.me.gifts] = [c.me.gifts, above.gifts]
    },
  },
  {
    title: ['Double or Nothing', 'Quitte ou double'], icon: '🪙', tone: 'scary', text: ['The coin flips. **Heads**: your gifts go up by half. **Tails**: you lose a quarter of them and take a shot.', 'La pièce tourne. **Face** : tes cadeaux augmentent de moitié. **Pile** : tu en perds un quart et tu prends un shot.'],
    choice: [['Flip it', 'Lancer'], ['Chicken out (2 sips)', 'Me dégonfler (2 gorgées)']],
    run: async (c, b) => {
      if (b === 'B') return c.drink(c.me, 2)
      if (await c.coin(t(['Double or Nothing', 'Quitte ou double']))) c.gifts(c.me, Math.ceil(c.me.gifts / 2))
      else c.gifts(c.me, -Math.ceil(c.me.gifts / 4)), c.drink(c.me, 'shot')
    },
  },
  {
    title: ['Star Heist', 'Braquage d\'étoile'], icon: '⭐', tone: 'scary', text: ['**Pay 20 gifts to steal a star** from someone who has one. Or walk away.', '**Paie 20 cadeaux pour voler une étoile** à quelqu\'un qui en a une. Ou passe ton chemin.'],
    choice: [['Heist (20 gifts)', 'Braquer (20 cadeaux)'], ['Walk away', 'Passer']],
    run: async (c, b) => {
      if (b === 'B') return
      const victims = c.others.filter((p) => p.stars > 0)
      if (!victims.length || c.me.gifts < 20)
        return c.announce({ title: t(['Nothing to steal', 'Rien à voler']), body: t(['No star to take, or not enough gifts. **Drink 1** for trying.', 'Pas d\'étoile à prendre, ou pas assez de cadeaux. **Bois 1** pour l\'effort.']), icon: '🤷', tone: 'bad' }).then(() => c.drink(c.me, 1))
      const v = await c.pick(t(['Star Heist', 'Braquage d\'étoile']), t(['Whose star?', 'L\'étoile de qui ?']), '⭐', c.game.players.filter((p) => !victims.includes(p)).map((p) => p.id))
      c.gifts(c.me, -20)
      v.stars--
      c.me.stars++
      c.scare()
    },
  },
  {
    title: ['Santa\'s Sack', 'La hotte surprise'], icon: '🎅', tone: 'good', text: ['You find an **item** in the sack.', 'Tu trouves un **objet** dans la hotte.'],
    run: (c) => c.give(c.me, rand(['glove', 'bell', 'compass', 'stocking', 'cracker'] as Item[])),
  },
  { title: ['The Star Moves', 'L\'étoile se déplace'], icon: '💫', tone: 'scary', text: ['Kramptus doesn\'t like where the star is. **It flies somewhere else.**', 'Kramptus n\'aime pas où est l\'étoile. **Elle s\'envole ailleurs.**'], run: (c) => c.moveStar() },
  {
    title: ['Lost Cargo', 'Le chargement tombe'], icon: '📦', tone: 'scary', text: ['The sleigh hits a bump. **Everyone else drops 2 gifts.**', 'Le traîneau tape une bosse. **Tous les autres perdent 2 cadeaux.**'],
    run: (c) => c.gifts(c.others, -2),
  },
]

export const ruleIdea = () => tr(rand(RULES))

// ─── Group stuff ───────────────────────────────────────────────────────────
export const NEVER: [string, string][] = [
  ['Never have I ever lied about my age.', 'Je n\'ai jamais menti sur mon âge.'],
  ['Never have I ever sent a text to the wrong person.', 'Je n\'ai jamais envoyé un message à la mauvaise personne.'],
  ['Never have I ever stalked someone in this room online.', 'Je n\'ai jamais stalké quelqu\'un de cette pièce sur les réseaux.'],
  ['Never have I ever said "I love you" without meaning it.', 'Je n\'ai jamais dit « je t\'aime » sans le penser.'],
  ['Never have I ever ended a night out in A&E.', 'Je n\'ai jamais fini une soirée aux urgences.'],
  ['Never have I ever pretended not to see someone in the street.', 'Je n\'ai jamais fait semblant de ne pas voir quelqu\'un dans la rue.'],
  ['Never have I ever kissed someone without knowing their name.', 'Je n\'ai jamais embrassé quelqu\'un sans connaître son prénom.'],
  ['Never have I ever gone through a partner\'s phone.', 'Je n\'ai jamais fouillé le téléphone de mon ou ma partenaire.'],
  ['Never have I ever been kicked out of a bar or a club.', 'Je ne me suis jamais fait virer d\'un bar ou d\'une boîte.'],
  ['Never have I ever lied in this game.', 'Je n\'ai jamais menti pendant ce jeu.'],
  ['Never have I ever flirted for a free drink.', 'Je n\'ai jamais dragué pour un verre gratuit.'],
  ['Never have I ever made a drunk video call I regret.', 'Je n\'ai jamais passé un appel vidéo bourré que je regrette.'],
  ['Never have I ever had a crush on a teacher or a boss.', 'Je n\'ai jamais craqué sur un prof ou un chef.'],
  ['Never have I ever texted an ex after midnight.', 'Je n\'ai jamais écrit à un ex après minuit.'],
  ['Never have I ever made up an excuse to skip plans with someone here.', 'Je n\'ai jamais inventé une excuse pour annuler avec quelqu\'un ici.'],
  ['Never have I ever partied until sunrise on a weeknight.', 'Je n\'ai jamais fait la fête jusqu\'au lever du soleil en semaine.'],
  ['Never have I ever forgotten a partner\'s birthday.', 'Je n\'ai jamais oublié l\'anniversaire de mon ou ma partenaire.'],
  ['Never have I ever badmouthed someone in this room.', 'Je n\'ai jamais dit du mal de quelqu\'un dans cette pièce.'],
  ['Never have I ever cheated at a board game. Tonight included.', 'Je n\'ai jamais triché à un jeu de société. Ce soir compris.'],
  ['Never have I ever pretended to have read a book.', 'Je n\'ai jamais fait semblant d\'avoir lu un livre.'],
  ['Never have I ever been sick in a taxi.', 'Je n\'ai jamais vomi dans un taxi.'],
  ['Never have I ever been dumped by text.', 'Je ne me suis jamais fait larguer par message.'],
  ['Never have I ever used a fake name on a dating app.', 'Je n\'ai jamais mis un faux prénom sur une appli de rencontre.'],
  ['Never have I ever sent a photo I regretted.', 'Je n\'ai jamais envoyé une photo que j\'ai regrettée.'],
  ['Never have I ever woken up not knowing where I was.', 'Je ne me suis jamais réveillé sans savoir où j\'étais.'],
]

export const CATEGORIES: [string, string][] = [
  ['Christmas songs', 'Chansons de Noël'], ['Christmas movies', 'Films de Noël'], ['Things on a Christmas tree', 'Choses sur un sapin'],
  ['Things you eat at Christmas', 'Plats de Noël'], ['Cocktails', 'Cocktails'], ['Ski resorts', 'Stations de ski'],
  ['Pokémon', 'Pokémon'], ['Footballers', 'Footballeurs'], ['Rappers', 'Rappeurs'], ['Netflix series', 'Séries Netflix'], ['Disney movies', 'Films Disney'],
  ['Beer brands', 'Marques de bière'], ['Bad presents', 'Mauvais cadeaux'], ['Things in Santa\'s sack', 'Choses dans la hotte du Père Noël'],
  ['Words starting with N', 'Mots qui commencent par N'], ['Things that are cold', 'Choses froides'], ['Video games', 'Jeux vidéo'],
  ['Car brands', 'Marques de voiture'], ['Things that are red', 'Choses rouges'], ['Fast-food chains', 'Chaînes de fast-food'], ['Countries in Europe', 'Pays d\'Europe'],
  ['Cheeses', 'Fromages'], ['Dating app red flags', 'Red flags sur Tinder'], ['Board games', 'Jeux de société'], ['French singers', 'Chanteurs français'],
  ['Chocolate brands', 'Marques de chocolat'], ['Winter sports', 'Sports d\'hiver'],
]

export const VOTES: [string, string][] = [
  ['Who ends up in a police cell first?', 'Qui finit en garde à vue en premier ?'],
  ['Who\'s the best liar here?', 'Qui ment le mieux ici ?'],
  ['Who has the most skeletons in the closet?', 'Qui a le plus de cadavres dans le placard ?'],
  ['Who texts their ex tonight?', 'Qui écrit à son ex ce soir ?'],
  ['Who has the most cursed search history?', 'Qui a l\'historique de recherche le plus maudit ?'],
  ['Who would sell this group for 1000€?', 'Qui vendrait le groupe pour 1000 € ?'],
  ['Who\'s the stingiest?', 'Qui est le plus radin ?'],
  ['Who ends the night in tears?', 'Qui finit la soirée en larmes ?'],
  ['Who\'s the worst flirt?', 'Qui drague le plus mal ?'],
  ['Who has the worst taste in partners?', 'Qui a les pires goûts en amour ?'],
  ['Who\'s the drunkest by the end?', 'Qui sera le plus bourré à la fin ?'],
  ['Who dies first in a horror movie?', 'Qui meurt en premier dans un film d\'horreur ?'],
  ['Who would start a cult?', 'Qui lancerait une secte ?'],
  ['Who\'s on a dating app tonight?', 'Qui est sur une appli de rencontre ce soir ?'],
  ['Who would marry for money?', 'Qui se marierait pour l\'argent ?'],
  ['Who\'s the sorest loser?', 'Qui est le plus mauvais perdant ?'],
  ['Who always tells the same story?', 'Qui raconte toujours la même histoire ?'],
  ['Who has the most compromising camera roll?', 'Qui a la galerie photo la plus compromettante ?'],
  ['Who would dine and dash?', 'Qui partirait sans payer l\'addition ?'],
  ['Who would make the worst parent?', 'Qui ferait le pire parent ?'],
  ['Who ends up on reality TV?', 'Qui finit en téléréalité ?'],
  ['Who forgets their date\'s name?', 'Qui oublie le prénom de son date ?'],
  ['Who\'s the most two-faced?', 'Qui est le plus hypocrite ?'],
  ['Who would survive the longest on a desert island?', 'Qui survivrait le plus longtemps sur une île déserte ?'],
]

/** Duels that use what's on the table. */
export const PHYSICAL_DUELS: { title: Tx; icon: string; text: Tx }[] = [
  { title: ['High Card', 'Carte haute'], icon: '🂡', text: ['You both draw a **card** from a real deck. Highest wins (Ace high).', 'Vous tirez chacun une **carte** d\'un vrai jeu. La plus haute gagne (l\'As est le plus fort).'] },
  { title: ['Staring Contest', 'Concours de regard'], icon: '👁️', text: ['**Stare into each other\'s eyes.** First to blink, laugh or look away loses.', '**Regardez-vous dans les yeux.** Le premier qui cligne, rit ou détourne le regard perd.'] },
  { title: ['Rock Paper Scissors', 'Pierre-feuille-ciseaux'], icon: '✊', text: ['**Best of 3.** No take-backs.', '**En 2 manches gagnantes.** Pas de triche.'] },
  { title: ['Coin Bounce', 'Rebond de pièce'], icon: '🪙', text: ['Take turns bouncing a **coin** into a glass. First to land it wins.', 'Chacun votre tour, faites rebondir une **pièce** dans un verre. Le premier qui réussit gagne.'] },
  { title: ['Thumb War', 'Bataille de pouces'], icon: '👍', text: ['1, 2, 3, 4, I declare a thumb war. **Best of 1.**', '1, 2, 3, 4… bataille de pouces. **Une seule manche.**'] },
  { title: ['Paper Snowball', 'Boule de neige en papier'], icon: '❄️', text: ['Crumple a paper ball. **First to land it in a glass** from 2 metres wins.', 'Faites une boule de papier. **Le premier qui la met dans un verre** à 2 mètres gagne.'] },
]

export const EVENT_INTRO: Record<string, [string, string]> = {
  mulled: ['The cauldron boils. Every sip counts double.', 'Le chaudron bout. Chaque gorgée compte double.'],
  blizzard: ['The blizzard hits. You can\'t see a thing.', 'Le blizzard frappe. On n\'y voit plus rien.'],
  aurora: ['The northern lights. The sky wants to party.', 'Les aurores boréales. Le ciel veut faire la fête.'],
  fever: ['Last round. Everything pays double.', 'Dernier tour. Tout paie double.'],
  evil: ['Every present on the road turns bad. Step on one and you lose what it holds.', 'Tous les cadeaux de la route deviennent mauvais. Marche dessus et tu perds ce qu\'il contient.'],
  blackout: ['The power is out. Nobody sees where they land.', 'Plus de courant. Personne ne voit où il tombe.'],
  rush: ['Everyone moves 3 tiles further.', 'Tout le monde avance de 3 cases en plus.'],
}

// ─── Round minigames: everyone plays at once, each on their own phone ───
export type Minigame = 'dots' | 'tilt' | 'safe' | 'slice' | 'freeze' | 'mash' | 'blind' | 'axe' | 'snowball' | 'bells' | 'guess'
export const MINIGAMES: Record<Minigame, { icon: string; title: Tx; text: Tx }> = {
  mash: { icon: '🎁', title: ['Express Wrapping', 'Emballage express'], text: ['**Tap the present** as fast as you can to wrap it. 5 seconds. Most wraps wins.', '**Tape sur le cadeau** le plus vite possible pour l\'emballer. 5 secondes. Le plus d\'emballages gagne.'] },
  dots: { icon: '🎯', title: ['In Order', 'Dans l\'ordre'], text: ['**Tap the dots in order**, right when the ring touches them. Leave the red ones alone.', '**Tape les ronds dans l\'ordre**, pile quand l\'anneau les touche. Les rouges, tu laisses.'] },
  tilt: { icon: '🎱', title: ['Wobbly Table', 'La table bancale'], text: ['Lean your phone to **keep the marble on the table**. The middle counts double. Watch out for the wind.', 'Penche ton téléphone pour **garder la bille sur la table**. Au milieu, ça compte double. Méfie-toi du vent.'] },
  safe: { icon: '🔐', title: ['Crack the Safe', 'Le coffre'], text: ['Lay your phone flat and turn it like a dial. **It trembles when you\'re close:** hold still and the number gives.', 'Pose ton téléphone à plat et fais-le tourner. **Quand ça tremble, tu chauffes :** bouge plus et le cran saute.'] },
  slice: { icon: '🍋', title: ['Citrus Cut', 'Coupe les citrons'], text: ['**Slice the fruit** with your finger. Three in one swipe: 3 bonus points. A glass costs you 3.', '**Tranche les agrumes** avec ton doigt. Trois d\'un coup : 3 points en plus. Un verre : 3 en moins.'] },
  blind: { icon: '🕛', title: ['Midnight Sharp', 'Minuit pile'], text: ['Your phone counts **down from 10**, then goes dark. **Tap at exactly zero.** Closest wins.', 'Ton téléphone compte **à rebours depuis 10**, puis s\'éteint. **Tape à zéro pile.** Le plus proche gagne.'] },
  freeze: { icon: '🧊', title: ['Freeze!', 'On ne bouge plus !'], text: ['**Tap to dance** while the light is green. On red, freeze: **every tap costs you 3.**', '**Tape pour danser** tant que c\'est vert. Au rouge, plus un geste : **chaque tape te coûte 3.**'] },
  axe: { icon: '🪓', title: ['Chop the Tree', 'Abats le sapin'], text: ['The axe swings on your phone. **Tap to stop it dead centre.**', 'La hache balance sur ton téléphone. **Tape pour l\'arrêter pile au centre.**'] },
  snowball: { icon: '☃️', title: ['Snowball Quick Draw', 'Dégaine la boule de neige'], text: ['When the snowman appears on your phone, **tap as fast as you can.** Too early = penalty.', 'Quand le bonhomme de neige apparaît sur ton téléphone, **tape le plus vite possible.** Trop tôt = pénalité.'] },
  bells: { icon: '🔔', title: ['Jingle Bells', 'Les grelots'], text: ['Watch the bells ring on your phone. **Repeat the order.** Longest chain wins.', 'Regarde les grelots sonner sur ton téléphone. **Répète l\'ordre.** La plus longue suite gagne.'] },
  guess: { icon: '🎁', title: ['Higher or Lower', 'Plus ou moins'], text: ['Is the next card **higher or lower**? Longest streak wins.', 'La carte suivante est **plus haute ou plus basse** ? La plus longue série gagne.'] },
}

// ─── Secret pairs: the spirits of Christmas "randomly" pick two elves ─────────
/** {a} and {b} are the two players. `duel` = someone wins; `do` = done or refused together. */
export const PAIR_CHALLENGES: { kind: 'duel' | 'do'; icon: string; title: Tx; text: Tx }[] = [
  { kind: 'duel', icon: '👁️', title: ['Staring Contest', 'Concours de regard'], text: ['**{a}** and **{b}**, eyes locked, 30 cm apart. First to laugh, blink or look away loses.', '**{a}** et **{b}**, les yeux dans les yeux, à 30 cm. Le premier qui rit, cligne ou détourne le regard perd.'] },
  { kind: 'duel', icon: '🤫', title: ['Don\'t Laugh', 'Interdit de rire'], text: ['**{a}** has 20 seconds to make **{b}** laugh without touching. Then swap. Whoever cracks first loses.', '**{a}** a 20 secondes pour faire rire **{b}** sans le toucher. Puis on inverse. Le premier qui craque perd.'] },
  { kind: 'duel', icon: '✊', title: ['Arm Wrestling', 'Bras de fer'], text: ['**{a}** against **{b}**. Elbows on the table. No excuses.', '**{a}** contre **{b}**. Coudes sur la table. Pas d\'excuses.'] },
  { kind: 'duel', icon: '🤥', title: ['Best Liar', 'Le meilleur menteur'], text: ['**{a}** and **{b}** each tell a story about themselves. One is true, one is invented. The table guesses: whoever fooled it wins.', '**{a}** et **{b}** racontent chacun une anecdote sur eux. L\'une est vraie, l\'autre inventée. La table devine : celui qui l\'a bernée gagne.'] },
  { kind: 'duel', icon: '💬', title: ['Poisoned Compliments', 'Compliments empoisonnés'], text: ['**{a}** and **{b}** take turns giving each other a "compliment" that hurts. The table picks the best one.', '**{a}** et **{b}** se font chacun leur tour un « compliment » qui pique. La table choisit le meilleur.'] },
  { kind: 'do', icon: '🥂', title: ['Arm in Arm', 'Bras dessus, bras dessous'], text: ['**{a}** and **{b}** link arms and drink **3 sips** together, eyes locked.', '**{a}** et **{b}** croisent les bras et boivent **3 gorgées** ensemble, les yeux dans les yeux.'] },
  { kind: 'do', icon: '🔗', title: ['Tied Together', 'Liés'], text: ['**{a}** and **{b}** sit side by side until the next round. Whenever one drinks, the other drinks too.', '**{a}** et **{b}** s\'assoient côte à côte jusqu\'au prochain tour. Quand l\'un boit, l\'autre boit aussi.'] },
  { kind: 'do', icon: '💋', title: ['Cheek or Drink', 'Bisou ou cul sec'], text: ['**{a}** gives **{b}** a kiss on the cheek. Refuse, and you both drink.', '**{a}** fait un bisou sur la joue de **{b}**. Vous refusez : vous buvez tous les deux.'] },
  { kind: 'do', icon: '📱', title: ['Phone Swap', 'Échange de téléphone'], text: ['**{a}** and **{b}** swap unlocked phones. Each reads out the other\'s **last received message**.', '**{a}** et **{b}** échangent leur téléphone déverrouillé. Chacun lit à voix haute le **dernier message reçu** de l\'autre.'] },
  { kind: 'do', icon: '🎤', title: ['Three Honest Words', 'Trois mots honnêtes'], text: ['**{a}** describes **{b}** in three honest words, then the other way round. "Nice" is banned.', '**{a}** décrit **{b}** en trois mots honnêtes, puis l\'inverse. « Sympa » est interdit.'] },
  { kind: 'do', icon: '🤝', title: ['First Impression', 'Première impression'], text: ['**{a}** and **{b}** each say what they really thought of the other the first time they met. No softening.', '**{a}** et **{b}** disent chacun ce qu\'ils ont vraiment pensé de l\'autre la première fois. Sans adoucir.'] },
  { kind: 'do', icon: '💃', title: ['Slow Dance', 'Le slow'], text: ['**{a}** and **{b}** slow dance for 20 seconds. The table hums the music.', '**{a}** et **{b}** dansent un slow pendant 20 secondes. La table fredonne la musique.'] },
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
  ['What about Erling Haaland went viral at the World Cup?', 'Qu\'est-ce qui a fait le buzz chez Erling Haaland au Mondial ?', [['His hair', 'Ses cheveux'], ['His tattoos', 'Ses tatouages'], ['His singing', 'Sa voix'], ['His dog', 'Son chien']]],
  ['Who did PSG beat in the 2026 Champions League final?', 'Qui le PSG a-t-il battu en finale de la Ligue des champions 2026 ?', ['Arsenal', 'Inter', 'Real Madrid', 'Bayern']],
  ['Who won the men\'s Ballon d\'Or in 2026?', 'Qui a gagné le Ballon d\'Or masculin 2026 ?', ['Harry Kane', 'Kylian Mbappé', 'Lamine Yamal', 'Rodri']],
  ['Who became F1\'s youngest world champion in 2026, at 20?', 'Qui est devenu le plus jeune champion du monde de F1 en 2026, à 20 ans ?', ['Kimi Antonelli', 'Isack Hadjar', 'Oscar Piastri', 'Lando Norris']],
  ['Which team won the NBA title in 2026?', 'Quelle équipe a gagné le titre NBA en 2026 ?', ['New York Knicks', 'San Antonio Spurs', 'Los Angeles Lakers', 'Boston Celtics']],
  ['How many golds did Léon Marchand win at Paris 2024?', 'Combien de médailles d\'or pour Léon Marchand à Paris 2024 ?', ['4', '2', '3', '6']],
  ['Which animal did the breakdancer Raygun hop like at Paris 2024?', 'Quel animal imitait la breakdanceuse Raygun à Paris 2024 ?', [['A kangaroo', 'Un kangourou'], ['A flamingo', 'Un flamant rose'], ['A frog', 'Une grenouille'], ['A penguin', 'Un pingouin']]],
  // internet, news
  ['"2026 is the new…"', '« 2026 is the new… »', ['2016', '2006', '1999', '2020']],
  ['What does "mogging" someone mean?', 'Ça veut dire quoi, « mog » quelqu\'un ?', [['Outshining them', 'L\'éclipser par son physique'], ['Ghosting them', 'Le ghoster'], ['Copying them', 'Le copier'], ['Paying for them', 'Payer pour lui']]],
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
  [['🌙', 'Bed at 6 a.m.', 'Couché à 6 h'], ['☀️', 'Up at 6 a.m.', 'Debout à 6 h']],
  [['🍕', 'Pizza', 'Pizza'], ['🥙', 'Kebab', 'Kebab']],
  [['🎶', 'TikTok', 'TikTok'], ['📸', 'Instagram', 'Insta']],
  [['🏖️', 'Beach', 'Plage'], ['🏔️', 'Mountains', 'Montagne']],
  [['🐱', 'Cat', 'Chat'], ['🐶', 'Dog', 'Chien']],
  [['🎤', 'Sing', 'Chanter'], ['💃', 'Dance', 'Danser']],
  [['🧀', 'Cheese', 'Fromage'], ['🍰', 'Dessert', 'Dessert']],
  [['📞', 'Call', 'Appeler'], ['💬', 'Text', 'Écrire']],
  [['🚕', 'Taxi home', 'Rentrer en taxi'], ['🚶', 'Walk home', 'Rentrer à pied']],
  [['💰', 'Rich', 'Riche'], ['👑', 'Famous', 'Célèbre']],
  [['⏪', 'Redo 2026', 'Refaire 2026'], ['⏩', 'Skip to 2036', 'Filer en 2036']],
  [['🔥', 'Too hot', 'Trop chaud'], ['🧊', 'Too cold', 'Trop froid']],
]
