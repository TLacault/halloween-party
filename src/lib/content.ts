import { BOARD, type Drink, type Effect, type Game, type Item, type Mood, type Player } from './rules'
import type { Tone } from './state.svelte'
import type { Btn } from './input'
import { tr, type Tx } from './settings.svelte'

/** What a card can do to the table. Implemented by the director. */
export interface Ctx {
  me: Player
  game: Game
  others: Player[]
  announce(o: { title: string; body: string; icon: string; tone?: Tone; speak?: string | false; sub?: string }): Promise<void>
  choose(o: { title: string; body: string; icon: string; a: string; b: string; tone?: Tone; speak?: string | false }): Promise<Btn>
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
  say(text: string): Promise<void>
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

// ─── Items: bought at the Christmas market, used before rolling ─────────────
export const ITEMS: Record<Item, { icon: string; name: Tx; text: Tx; price: number }> = {
  glove: { icon: '🧤', name: ['Kramptus Glove', 'Gant de Kramptus'], text: ['Steal 5 gifts from anyone.', 'Vole 5 cadeaux à qui tu veux.'], price: 6 },
  bell: { icon: '🔔', name: ['Golden Bell', 'Grelot doré'], text: ['Pick up to 12 tiles instead of 6.', 'Choisis jusqu\'à 12 cases au lieu de 6.'], price: 4 },
  compass: { icon: '🧭', name: ['Santa\'s Compass', 'Boussole du Père Noël'], text: ['Pick exactly how far the sleigh goes (1 to 10).', 'Choisis exactement de combien avance le traîneau (1 à 10).'], price: 8 },
  stocking: { icon: '🧦', name: ['Armoured Stocking', 'Chaussette blindée'], text: ['Blocks the next drink or theft aimed at you.', 'Bloque la prochaine boisson ou le prochain vol contre toi.'], price: 3 },
  cracker: { icon: '🧨', name: ['Christmas Cracker', 'Pétard surprise'], text: ['Someone of your choice takes a shot.', 'La personne de ton choix prend un shot.'], price: 5 },
  key: { icon: '🗝️', name: ['Chimney Key', 'Clé de cheminée'], text: ['The sleigh jumps to the tile right before the star.', 'Le traîneau saute juste avant l\'étoile.'], price: 12 },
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
  { title: ['Wrong Chimney', 'Mauvaise cheminée'], icon: '🧱', tone: 'neutral', text: ['The sleigh **lands somewhere at random.**', 'Le traîneau **atterrit au hasard.**'], run: (c) => c.teleport(randInt(1, BOARD.length - 1)) },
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
    title: ['Star Heist', 'Braquage d\'étoile'], icon: '⭐', tone: 'scary', text: ['**Pay 10 gifts to steal a star** from someone who has one. Or walk away.', '**Paie 10 cadeaux pour voler une étoile** à quelqu\'un qui en a une. Ou passe ton chemin.'],
    choice: [['Heist (10 gifts)', 'Braquer (10 cadeaux)'], ['Walk away', 'Passer']],
    run: async (c, b) => {
      if (b === 'B') return
      const victims = c.others.filter((p) => p.stars > 0)
      if (!victims.length || c.me.gifts < 10)
        return c.announce({ title: t(['Nothing to steal', 'Rien à voler']), body: t(['No star to take, or not enough gifts. **Drink 1** for trying.', 'Pas d\'étoile à prendre, ou pas assez de cadeaux. **Bois 1** pour l\'effort.']), icon: '🤷', tone: 'bad' }).then(() => c.drink(c.me, 1))
      const v = await c.pick(t(['Star Heist', 'Braquage d\'étoile']), t(['Whose star?', 'L\'étoile de qui ?']), '⭐', c.game.players.filter((p) => !victims.includes(p)).map((p) => p.id))
      c.gifts(c.me, -10)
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

// ─── Mistletoe: truth or dare. One adult deck for every theme: roast, confessions, a little spice. ─
export const TRUTHS: [string, string][] = [
  ['Who here has disappointed you the most? Explain.', 'Qui ici t\'a le plus déçu ? Explique.'],
  ['Read your last Google search out loud. No skipping.', 'Lis ta dernière recherche Google à voix haute. Sans tricher.'],
  ['What have you said about someone here behind their back? Word for word.', 'Qu\'est-ce que t\'as déjà dit sur quelqu\'un ici dans son dos ? Mot pour mot.'],
  ['Your biggest lie on a CV or in a job interview.', 'Ton plus gros mensonge sur un CV ou en entretien.'],
  ['Your worst party moment that nobody here knows about yet.', 'Ta pire honte en soirée que personne ici ne connaît encore.'],
  ['Who here would make the worst partner? Argue your case.', 'Qui ici ferait le pire partenaire de couple ? Argumente.'],
  ['The most pathetic text you\'ve sent at 3 a.m.', 'Le message le plus pathétique que t\'aies envoyé à 3 h du matin.'],
  ['If you had to block one person here on everything, who?', 'Si tu devais bloquer quelqu\'un ici sur tous les réseaux, ce serait qui ?'],
  ['Your worst date. How did it end?', 'Ton pire date. Ça s\'est fini comment ?'],
  ['The most illegal thing you\'ve ever done. Statute of limitations applies.', 'Le truc le plus illégal que t\'aies fait. Il y a prescription.'],
  ['Who here have you had a crush on, even for five minutes?', 'Sur qui ici t\'as déjà craqué, même cinq minutes ?'],
  ['Your biggest rejection. All the details.', 'Ton plus gros râteau. Tous les détails.'],
  ['Something you do alone that you\'d never do in front of us.', 'Un truc que tu fais seul et que tu ne ferais jamais devant nous.'],
  ['Rate your last ex out of 10. Then justify it.', 'Note ton dernier ex sur 10. Puis justifie.'],
  ['Your honest opinion of the outfit of the person on your left.', 'Ton avis honnête sur la tenue de la personne à ta gauche.'],
  ['Who here has changed the most, for the worse?', 'Qui ici a le plus changé, en pire ?'],
  ['You must kiss someone here to save the planet. Who?', 'Tu dois embrasser quelqu\'un ici pour sauver la planète. Qui ?'],
  ['How many people have you ghosted this year?', 'Combien de personnes t\'as ghostées cette année ?'],
  ['What\'s the last thing you stole? A pen counts.', 'La dernière chose que t\'as volée ? Un stylo compte.'],
  ['What do you really think of the partner of someone here?', 'Ce que tu penses vraiment du ou de la partenaire de quelqu\'un ici.'],
  ['Which rumour about you is true?', 'Quelle rumeur sur toi est vraie ?'],
  ['Your biggest fail at work.', 'Ton plus gros fail au boulot.'],
  ['Who here would you invite last to your wedding?', 'Qui ici tu inviterais en dernier à ton mariage ?'],
  ['The last time you lied to someone here. About what?', 'La dernière fois que t\'as menti à quelqu\'un ici. C\'était quoi ?'],
  ['Your first kiss. No embellishing.', 'Ton premier baiser. Sans rien embellir.'],
  ['What\'s your type? Point at whoever here comes closest.', 'C\'est quoi ton type ? Montre qui ici s\'en rapproche le plus.'],
  ['The most expensive thing you broke and hid.', 'Le truc le plus cher que t\'as cassé et caché.'],
  ['How many drinks have you really had tonight?', 'Combien de verres t\'as vraiment bus ce soir ?'],
  ['Have you ever faked being sick to avoid someone here?', 'T\'as déjà fait semblant d\'être malade pour éviter quelqu\'un ici ?'],
  ['Your worst advice that someone actually followed.', 'Le pire conseil que t\'aies donné et que quelqu\'un a suivi.'],
  ['Which app on your phone must never fall into our hands? Why?', 'Quelle appli de ton tel ne doit jamais tomber entre nos mains ? Pourquoi ?'],
  ['Your most unhinged moment over an ex.', 'Ton moment le plus taré à cause d\'un ex.'],
  ['Who here do you think is the most fake?', 'Qui ici te paraît le plus faux ?'],
  ['Your wildest night in one sentence.', 'Ta nuit la plus folle, en une phrase.'],
  ['The worst thing you\'ve done to get out of a date early.', 'Le pire truc que t\'as fait pour écourter un date.'],
  ['Something you\'re jealous of in someone here.', 'Un truc que tu jalouses chez quelqu\'un ici.'],
  ['Your exact salary. Or you drink.', 'Ton salaire exact. Ou tu bois.'],
  ['Who here would you never lend money to?', 'À qui ici tu ne prêterais jamais d\'argent ?'],
]
export const DARES: [string, string][] = [
  ['Read your **last sent text** out loud, no context.', 'Lis ton **dernier message envoyé** à voix haute, sans contexte.'],
  ['Text **"We need to talk."** to your 5th contact. No explaining until the game ends.', 'Envoie **« Il faut qu\'on parle. »** à ton 5e contact. Aucune explication avant la fin de la partie.'],
  ['**Roast** the player on your left for 20 seconds. They get a right of reply.', '**Clashe** le joueur à ta gauche pendant 20 secondes. Il a droit de réponse.'],
  ['Give a **30-second wedding speech** for two players the table picks.', 'Fais un **discours de mariage** de 30 secondes pour deux joueurs choisis par la table.'],
  ['Do an **impression** of someone here until the table guesses who.', 'Fais une **imitation** de quelqu\'un ici jusqu\'à ce que la table devine qui.'],
  ['Show the table your **YouTube or TikTok history**.', 'Montre à la table ton **historique YouTube ou TikTok**.'],
  ['Show your **most embarrassing photo**. The table decides if it\'s embarrassing enough.', 'Montre ta **photo la plus gênante**. La table décide si c\'est assez gênant.'],
  ['**Like the oldest Instagram photo** of an ex. Or take a shot.', '**Like la plus vieille photo Instagram** d\'un ex. Ou prends un shot.'],
  ['Let the table **change your WhatsApp name** for 24 hours.', 'Laisse la table **changer ton nom WhatsApp** pendant 24 h.'],
  ['Let the table **post a story** from your account. You can\'t delete it before tomorrow.', 'Laisse la table **poster une story** depuis ton compte. Interdit de la supprimer avant demain.'],
  ['Swap **one piece of clothing** with the player opposite until your next turn.', 'Échange **un vêtement** avec le joueur en face jusqu\'à ton prochain tour.'],
  ['Make a **passionate love declaration** to the nearest object, looking someone in the eye.', 'Fais une **déclaration d\'amour passionnée** à l\'objet le plus proche, en regardant quelqu\'un dans les yeux.'],
  ['Talk with an **accent** the table picks until your next turn.', 'Parle avec un **accent** choisi par la table jusqu\'à ton prochain tour.'],
  ['**Dance for 20 seconds** in the middle of the room. No music.', '**Danse 20 secondes** au milieu de la pièce. Sans musique.'],
  ['Sit on the **lap of the player on your left** until your next turn.', 'Assieds-toi sur les **genoux du joueur à ta gauche** jusqu\'à ton prochain tour.'],
  ['Do the **sexiest striptease of one sock**. 15 seconds, the table picks the music.', 'Fais le **strip-tease le plus sexy d\'une chaussette**. 15 secondes, musique choisie par la table.'],
  ['Drink your next sip **with no hands**.', 'Bois ta prochaine gorgée **sans les mains**.'],
  ['**Pitch yourself** like a product for 30 seconds. The table decides if it buys.', '**Vends-toi** comme un produit pendant 30 secondes. La table décide si elle achète.'],
  ['Act out **your ex arguing with you**. Give them a voice.', 'Joue **ton ex qui se dispute avec toi**. Donne-lui une voix.'],
  ['Take the **worst selfie possible** and make it your profile picture for 24 hours.', 'Prends le **pire selfie possible** et mets-le en photo de profil pendant 24 h.'],
  ['Let the player on your right **write a text to your crush or partner**. You only choose whether to send it.', 'Le joueur à ta droite **écrit un message à ton crush ou ton/ta partenaire**. Tu choisis seulement si tu l\'envoies.'],
  ['**Call the last person you called** and sing them happy birthday.', '**Appelle la dernière personne que t\'as appelée** et chante-lui joyeux anniversaire.'],
  ['Give everyone here a **sincere compliment** in 30 seconds flat.', 'Fais un **compliment sincère** à chaque joueur, en 30 secondes chrono.'],
  ['Let someone draw a **moustache** on you with a pen.', 'Laisse quelqu\'un te dessiner une **moustache** au stylo.'],
  ['Commentate the game like a **sports commentator** until your next turn.', 'Commente la partie comme un **commentateur sportif** jusqu\'à ton prochain tour.'],
  ['Show everyone your **screen time** and explain the top app.', 'Montre ton **temps d\'écran** et justifie l\'appli numéro un.'],
  ['Let the table read your **last 5 Google searches**.', 'Laisse la table lire tes **5 dernières recherches Google**.'],
  ['Send a **voice message** to your 3rd contact: **"I know what you did."**', 'Envoie un **vocal** à ton 3e contact : **« Je sais ce que t\'as fait. »**'],
  ['Whisper something **true and embarrassing** to the player on your right. They decide if it counts.', 'Chuchote un truc **vrai et gênant** au joueur à ta droite. Il décide si ça compte.'],
  ['Do **15 push-ups** while the table heckles you.', 'Fais **15 pompes** pendant que la table te chambre.'],
]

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
  ['Never have I ever slept at the place of someone I\'d just met.', 'Je n\'ai jamais dormi chez quelqu\'un que je venais de rencontrer.'],
  ['Never have I ever lied in this game.', 'Je n\'ai jamais menti pendant ce jeu.'],
  ['Never have I ever flirted for a free drink.', 'Je n\'ai jamais dragué pour un verre gratuit.'],
  ['Never have I ever made a drunk video call I regret.', 'Je n\'ai jamais passé un appel vidéo bourré que je regrette.'],
  ['Never have I ever had a crush on a teacher or a boss.', 'Je n\'ai jamais craqué sur un prof ou un chef.'],
  ['Never have I ever texted an ex after midnight.', 'Je n\'ai jamais écrit à un ex après minuit.'],
  ['Never have I ever made up an excuse to skip plans with someone here.', 'Je n\'ai jamais inventé une excuse pour annuler avec quelqu\'un ici.'],
  ['Never have I ever lied about how many people I\'ve slept with.', 'Je n\'ai jamais menti sur mon nombre de partenaires.'],
  ['Never have I ever peed somewhere I really shouldn\'t have.', 'Je n\'ai jamais fait pipi là où il ne fallait vraiment pas.'],
  ['Never have I ever partied until sunrise on a weeknight.', 'Je n\'ai jamais fait la fête jusqu\'au lever du soleil en semaine.'],
  ['Never have I ever forgotten a partner\'s birthday.', 'Je n\'ai jamais oublié l\'anniversaire de mon ou ma partenaire.'],
  ['Never have I ever badmouthed someone in this room.', 'Je n\'ai jamais dit du mal de quelqu\'un dans cette pièce.'],
  ['Never have I ever cheated at a board game. Tonight included.', 'Je n\'ai jamais triché à un jeu de société. Ce soir compris.'],
  ['Never have I ever pretended to have read a book.', 'Je n\'ai jamais fait semblant d\'avoir lu un livre.'],
  ['Never have I ever had a one-night stand.', 'Je n\'ai jamais eu de coup d\'un soir.'],
  ['Never have I ever been sick in a taxi.', 'Je n\'ai jamais vomi dans un taxi.'],
  ['Never have I ever been dumped by text.', 'Je ne me suis jamais fait larguer par message.'],
  ['Never have I ever used a fake name on a dating app.', 'Je n\'ai jamais mis un faux prénom sur une appli de rencontre.'],
  ['Never have I ever sent a photo I regretted.', 'Je n\'ai jamais envoyé une photo que j\'ai regrettée.'],
  ['Never have I ever woken up not knowing where I was.', 'Je ne me suis jamais réveillé sans savoir où j\'étais.'],
  ['Never have I ever kissed two people the same night.', 'Je n\'ai jamais embrassé deux personnes le même soir.'],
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
  ['Who kisses a stranger tonight?', 'Qui embrasse un inconnu ce soir ?'],
  ['Who\'s secretly into someone here?', 'Qui en pince secrètement pour quelqu\'un ici ?'],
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

// ─── Narrator: Kramptus ──────────────────────────────────────────────────────
const L = (lines: [string, string][]) => (name = '') => tr(rand(lines)).replaceAll('{n}', name)
export const say = {
  turn: L([
    ['{n}. Take the reins.', '{n}. Prends les rênes.'],
    ['Your turn to drive, {n}. Try not to crash.', 'À toi de conduire, {n}. Essaie de pas nous planter.'],
    ['{n}, the reindeer are waiting.', '{n}, les rennes t\'attendent.'],
    ['Ah, {n}. My favourite little elf.', 'Ah, {n}. Mon petit lutin préféré.'],
    ['{n}. Kramptus is watching. Choose well.', '{n}. Kramptus te regarde. Choisis bien.'],
    ['The clock ticks, {n}. Drive.', 'L\'horloge tourne, {n}. Conduis.'],
    ['{n}, you look delicious in that sweater.', '{n}, t\'as l\'air délicieux dans ce pull.'],
  ]),
  gift: L([['A gift for {n}. Enjoy it while it lasts.', 'Un cadeau pour {n}. Profites-en tant que ça dure.'], ['Presents for {n}. How disappointing.', 'Des cadeaux pour {n}. Quelle déception.']]),
  punch: L([['Drink, {n}. It\'s Christmas.', 'Bois, {n}. C\'est Noël.'], ['The wine is hot, {n}.', 'Le vin est chaud, {n}.'], ['A toast, {n}. To your downfall.', 'Un toast, {n}. À ta chute.']]),
  krampus: L([['Draw a card, {n}. Kramptus decides.', 'Tire une carte, {n}. Kramptus décide.'], ['My cards whisper your name, {n}.', 'Mes cartes murmurent ton nom, {n}.']]),
  chimney: L([['Down the chimney, {n}.', 'Par la cheminée, {n}.'], ['Where are we going, {n}? Nobody knows.', 'On va où, {n} ? Personne ne sait.']]),
  naughty: L([['{n} is on the naughty list. Roll for your life.', '{n} est sur la liste des vilains. Lance pour ta vie.'], ['I checked my list twice, {n}.', 'J\'ai vérifié ma liste deux fois, {n}.']]),
  party: L([['Everyone. Gather around the tree.', 'Approchez tous du sapin.'], ['It\'s Christmas Eve. Nobody escapes.', 'C\'est la veillée. Personne n\'y échappe.']]),
  mistletoe: L([['Under the mistletoe, {n}. Confess.', 'Sous le gui, {n}. Confesse-toi.'], ['Truth, or dare, {n}. Choose wisely.', 'Action ou vérité, {n}. Choisis bien.']]),
  shop: L([['The market is open, {n}. Spend.', 'Le marché est ouvert, {n}. Dépense.']]),
  chicken: L([['Coward. Drink.', 'Lâche. Bois.'], ['Pathetic, {n}. Drink your shame.', 'Pathétique, {n}. Bois ta honte.'], ['Even the reindeer are laughing at you, {n}.', 'Même les rennes se moquent de toi, {n}.']]),
  win: L([['{n} wins. Kramptus is impressed.', '{n} gagne. Kramptus est impressionné.'], ['Victory for {n}.', 'Victoire pour {n}.']]),
  lose: L([['{n} loses. Drink.', '{n} perd. Bois.'], ['Too slow, {n}. Drink.', 'Trop lent, {n}. Bois.']]),
  lap: L([['The sleigh passes the North Pole. Five gifts for {n}.', 'Le traîneau passe le Pôle Nord. Cinq cadeaux pour {n}.']]),
  six: L([['Six. Somebody cursed is drinking.', 'Six. Un maudit va boire.']]),
  star: L([['The star, {n}. Will you pay?', 'L\'étoile, {n}. Tu paies ?']]),
  coal: L([['Coal for {n}. You were naughty.', 'Du charbon pour {n}. T\'as pas été sage.']]),
  steal: L([['Thief. I like it.', 'Voleur. J\'aime ça.']]),
}

export const EVENT_INTRO: Record<string, [string, string]> = {
  mulled: ['The cauldron boils. Every sip counts double.', 'Le chaudron bout. Chaque gorgée compte double.'],
  blizzard: ['The blizzard hits. You can\'t see a thing.', 'Le blizzard frappe. On n\'y voit plus rien.'],
  aurora: ['The northern lights. The sky wants to party.', 'Les aurores boréales. Le ciel veut faire la fête.'],
  avalanche: ['Avalanche! Hold on to the sleigh.', 'Avalanche ! Accrochez-vous au traîneau.'],
  tax: ['Kramptus collects his tax.', 'Kramptus vient collecter son impôt.'],
  never: ['Confess, all of you. Never have I ever.', 'Confessez-vous, tous. Je n\'ai jamais.'],
  midnight: ['Midnight is coming. Every gift is worth double. This is the end.', 'Minuit approche. Chaque cadeau vaut double. C\'est la fin.'],
  santa: ['Secret Santa. Everyone gives to the player on their left.', 'Père Noël secret. Chacun donne au joueur à sa gauche.'],
}

// ─── Round minigames: everyone plays at once, each on their own phone ───
export type Minigame = 'mash' | 'alt' | 'blind' | 'axe' | 'snowball' | 'bells' | 'guess'
export const MINIGAMES: Record<Minigame, { icon: string; title: Tx; text: Tx }> = {
  mash: { icon: '🎁', title: ['Express Wrapping', 'Emballage express'], text: ['**Tap the present** as fast as you can to wrap it. 5 seconds. Most wraps wins.', '**Tape sur le cadeau** le plus vite possible pour l\'emballer. 5 secondes. Le plus d\'emballages gagne.'] },
  alt: { icon: '🦌', title: ['Reindeer Sprint', 'Sprint de rennes'], text: ['**Left, right, left, right…** with both thumbs for 6 seconds. The wrong side makes the reindeer trip.', '**Gauche, droite, gauche, droite…** avec les deux pouces pendant 6 secondes. Le mauvais côté fait trébucher le renne.'] },
  blind: { icon: '🕛', title: ['Midnight Sharp', 'Minuit pile'], text: ['A clock counts to **10 seconds**, then hides. **Tap at exactly 10.00.** Closest wins.', 'Une horloge compte jusqu\'à **10 secondes**, puis disparaît. **Tape à 10,00 pile.** Le plus proche gagne.'] },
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

/** Asked to one half of a pair: about "someone in this room", never naming anyone. */
export const CLOSE_TRUTHS: [string, string][] = [
  ['Who here is the most charming, honestly?', 'Qui ici a le plus de charme, honnêtement ?'],
  ['Who here would you run off with for a weekend on a whim?', 'Avec qui ici tu partirais en week-end sur un coup de tête ?'],
  ['Has anyone here ever made you blush? Who?', 'Quelqu\'un ici t\'a déjà fait rougir ? Qui ?'],
  ['Who here do you call at 3 a.m. when it goes wrong?', 'Qui ici tu appelles à 3 h du matin quand ça va mal ?'],
  ['Who here could you have had a story with, in another life?', 'Avec qui ici tu aurais pu avoir une histoire, dans une autre vie ?'],
  ['Who here would you kiss if nobody ever found out?', 'Qui ici embrasserais-tu si personne ne le savait jamais ?'],
  ['Who here has the most beautiful eyes?', 'Qui ici a les plus beaux yeux ?'],
  ['Who here did you judge too quickly?', 'Qui ici t\'as jugé trop vite ?'],
  ['Who here understands you without a word?', 'Qui ici te comprend sans un mot ?'],
  ['Who here would you swap lives with for a week?', 'Avec qui ici tu échangerais ta vie pendant une semaine ?'],
  ['Who here would you trust with your phone unlocked?', 'À qui ici tu confierais ton téléphone déverrouillé ?'],
]
