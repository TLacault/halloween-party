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
  bell: { icon: '🔔', name: ['Golden Bell', 'Grelot doré'], text: ['Roll your die twice and add them up.', 'Lance ton dé deux fois et additionne.'], price: 4 },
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
    text: ['**Hum a Christmas song**, no words. The table has 15 seconds.\nThey find it: they all drink 1. They don\'t: you drink 3.', '**Fredonne un chant de Noël**, sans les paroles. La table a 15 secondes.\nIls trouvent : ils boivent tous 1. Sinon : tu bois 3.'],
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

// ─── Mistletoe: truth or dare ─────────────────────────────────────────────────
export const TRUTHS: [string, string][] = [
  ['What\'s the most embarrassing thing you\'ve done while drunk?', 'Le truc le plus gênant que tu aies fait bourré ?'],
  ['What\'s the worst present you ever got, and who gave it?', 'Le pire cadeau que t\'aies reçu, et de qui ?'],
  ['Have you ever regifted something? To whom?', 'T\'as déjà refilé un cadeau reçu ? À qui ?'],
  ['What was your last Google search? Read it out loud.', 'Ta dernière recherche Google ? Lis-la à voix haute.'],
  ['Worst date you\'ve ever been on. Details.', 'Ton pire date. Avec les détails.'],
  ['What\'s a red flag of yours that you know about and won\'t fix?', 'Un de tes red flags que tu connais et que tu ne corrigeras jamais ?'],
  ['Have you ever stalked an ex\'s new partner online? How deep did you go?', 'T\'as déjà stalké le ou la nouvelle de ton ex ? Jusqu\'où ?'],
  ['What\'s the pettiest reason you ever stopped talking to someone?', 'La raison la plus mesquine pour laquelle t\'as arrêté de parler à quelqu\'un ?'],
  ['What\'s the biggest lie you\'ve told someone in this room?', 'Le plus gros mensonge que t\'aies dit à quelqu\'un ici ?'],
  ['Who was your last secret crush?', 'C\'était qui ton dernier crush secret ?'],
  ['Worst Christmas dinner you\'ve survived. What happened?', 'Le pire repas de Noël que t\'aies survécu. Il s\'est passé quoi ?'],
  ['How old were you when you stopped believing in Santa, and who broke it to you?', 'T\'avais quel âge quand t\'as arrêté de croire au Père Noël, et qui te l\'a dit ?'],
  ['What\'s the most money you\'ve wasted on something stupid?', 'Le plus d\'argent que t\'aies claqué pour un truc débile ?'],
  ['What\'s a secret you\'ve never told your parents?', 'Un secret que tes parents ne connaissent pas ?'],
  ['Have you ever ghosted someone? Why?', 'T\'as déjà ghosté quelqu\'un ? Pourquoi ?'],
  ['What would your ex say is your worst quality?', 'Ton ex dirait quoi de ton pire défaut ?'],
  ['What\'s the most unhinged text you\'ve sent drunk?', 'Le message le plus taré que t\'aies envoyé bourré ?'],
  ['Which relative do you dodge at family Christmas?', 'Quel membre de ta famille tu esquives à Noël ?'],
  ['Whose partner in your friend group do you secretly not like?', 'Le ou la partenaire de quel pote tu ne supportes pas en secret ?'],
  ['What\'s something you pretended to like to impress someone?', 'Un truc que t\'as fait semblant d\'aimer pour impressionner quelqu\'un ?'],
  ['What was your first impression of the person on your right?', 'Ta première impression de la personne à ta droite ?'],
  ['Most awkward New Year\'s Eve kiss (or lack of one)?', 'Ton bisou de minuit du Nouvel An le plus gênant (ou l\'absence de bisou) ?'],
  ['Have you ever been kicked out of somewhere? Where and why?', 'T\'as déjà été viré de quelque part ? Où et pourquoi ?'],
  ['Which app on your phone would you hate most for us to scroll through?', 'Quelle appli de ton tel tu détesterais qu\'on fouille ?'],
  ['What\'s a night you wish you could delete from your memory?', 'Une soirée que tu voudrais effacer de ta mémoire ?'],
  ['What gift did you pretend to love and secretly throw away?', 'Quel cadeau t\'as fait semblant d\'adorer avant de le jeter en douce ?'],
  ['Rank everyone here by who would be the best Santa.', 'Classe tout le monde ici selon qui ferait le meilleur Père Noël.'],
  ['What\'s the most childish thing you still do?', 'Le truc le plus gamin que tu fais encore ?'],
  ['Who was your most cringe ex, and why did you date them?', 'Ton ex le plus gênant, et pourquoi t\'es sorti avec ?'],
  ['What rumour about you was actually true?', 'Quelle rumeur sur toi était en fait vraie ?'],
  ['Who here would you least want to be stuck in a snowed-in chalet with?', 'Avec qui ici tu voudrais le moins être coincé dans un chalet sous la neige ?'],
]
export const DARES: [string, string][] = [
  ['Read your **last sent text** out loud, no context.', 'Lis ton **dernier message envoyé** à voix haute, sans contexte.'],
  ['Show the table the **7th photo** in your camera roll.', 'Montre à la table la **7e photo** de ta galerie.'],
  ['Sing the chorus of **All I Want for Christmas** like you mean it. Full volume.', 'Chante le refrain de **All I Want for Christmas** à fond. Volume max.'],
  ['Text your last contact **"Santa told me everything."** and don\'t explain until the game ends.', 'Envoie à ton dernier contact **« Le Père Noël m\'a tout raconté. »** et n\'explique rien avant la fin de la partie.'],
  ['Do your best **Santa "ho ho ho"**. The table rates it out of 10.', 'Fais ton meilleur **« ho ho ho » de Père Noël**. La table note sur 10.'],
  ['Talk like a **reindeer commentator** until your next turn.', 'Commente tout comme un **présentateur de course de rennes** jusqu\'à ton prochain tour.'],
  ['Let the table **judge your recently played** on Spotify, out loud.', 'Laisse la table **juger tes écoutes récentes** sur Spotify, à voix haute.'],
  ['Call someone not in this room and **sing them a Christmas carol**.', 'Appelle quelqu\'un qui n\'est pas là et **chante-lui un chant de Noël**.'],
  ['Do **10 push-ups** while the table counts.', 'Fais **10 pompes** pendant que la table compte.'],
  ['Do an **impression** of someone in the room until someone guesses who.', 'Fais une **imitation** de quelqu\'un ici jusqu\'à ce qu\'on devine qui.'],
  ['Let the table pick your **phone wallpaper** for the rest of the night.', 'Laisse la table choisir ton **fond d\'écran** pour le reste de la soirée.'],
  ['Wear something on your head as a **Christmas tree topper** until your next turn.', 'Porte un truc sur la tête comme une **étoile de sapin** jusqu\'à ton prochain tour.'],
  ['Tell a **30-second Christmas story** where Kramptus kidnaps someone in this room.', 'Raconte une **histoire de Noël de 30 secondes** où Kramptus kidnappe quelqu\'un ici.'],
  ['Send a voice message to your 3rd WhatsApp contact saying **"the reindeer are ready"**.', 'Envoie un vocal à ton 3e contact WhatsApp : **« les rennes sont prêts »**.'],
  ['Put an **ice cube down your shirt** and let it melt.', 'Mets un **glaçon dans ton t-shirt** et laisse-le fondre.'],
  ['Show everyone your **screen time** stats.', 'Montre à tout le monde ton **temps d\'écran**.'],
  ['Let the table **change your WhatsApp name** for 24 hours.', 'Laisse la table **changer ton nom WhatsApp** pendant 24 h.'],
  ['Speak in the **third person** until your next turn.', 'Parle de toi à la **troisième personne** jusqu\'à ton prochain tour.'],
  ['Hold a **plank** for 40 seconds.', 'Tiens la **planche** pendant 40 secondes.'],
  ['Let someone **draw a Christmas tree on your arm** with a pen.', 'Laisse quelqu\'un **dessiner un sapin sur ton bras** au stylo.'],
  ['Do your best **reindeer gallop** across the room and back.', 'Fais ton meilleur **galop de renne** jusqu\'au bout de la pièce et retour.'],
  ['Read the **last message from your mum or dad** out loud.', 'Lis le **dernier message de ta mère ou ton père** à voix haute.'],
  ['Give a 20-second **TED talk** about why your Christmas dish is the best.', 'Fais un **TED talk** de 20 secondes sur pourquoi ton plat de Noël est le meilleur.'],
  ['Swap your **sweater or jacket** with the player on your right until your next turn.', 'Échange ton **pull ou ta veste** avec le joueur à ta droite jusqu\'à ton prochain tour.'],
  ['Do your best **evil Kramptus laugh**. The table rates it out of 10.', 'Fais ton meilleur **rire de Kramptus**. La table note sur 10.'],
  ['Wrap the player on your left in **anything you can find** like a present. 30 seconds.', 'Emballe le joueur à ta gauche avec **tout ce que tu trouves**, comme un cadeau. 30 secondes.'],
]

// ─── Group stuff ───────────────────────────────────────────────────────────
export const NEVER: [string, string][] = [
  ['Never have I ever texted an ex on Christmas Eve.', 'Je n\'ai jamais écrit à un ex le soir de Noël.'],
  ['Never have I ever regifted a present.', 'Je n\'ai jamais refilé un cadeau qu\'on m\'avait offert.'],
  ['Never have I ever opened a present before I was allowed to.', 'Je n\'ai jamais ouvert un cadeau en avance en douce.'],
  ['Never have I ever pretended to love a gift.', 'Je n\'ai jamais fait semblant d\'adorer un cadeau.'],
  ['Never have I ever fallen asleep at the Christmas table.', 'Je ne me suis jamais endormi à table à Noël.'],
  ['Never have I ever been caught sneaking in or out.', 'Je ne me suis jamais fait choper en faisant le mur.'],
  ['Never have I ever cried at a Christmas movie.', 'Je n\'ai jamais pleuré devant un film de Noël.'],
  ['Never have I ever bought a present for myself and said it was from someone else.', 'Je ne me suis jamais acheté un cadeau en disant qu\'on me l\'avait offert.'],
  ['Never have I ever gone through someone\'s phone.', 'Je n\'ai jamais fouillé le téléphone de quelqu\'un.'],
  ['Never have I ever kissed someone in this room.', 'Je n\'ai jamais embrassé quelqu\'un dans cette pièce.'],
  ['Never have I ever kissed someone under the mistletoe.', 'Je n\'ai jamais embrassé quelqu\'un sous le gui.'],
  ['Never have I ever thrown up at a party.', 'Je n\'ai jamais vomi en soirée.'],
  ['Never have I ever had a crush on a friend\'s partner.', 'Je n\'ai jamais craqué sur le ou la partenaire d\'un pote.'],
  ['Never have I ever been on a dating app date.', 'Je n\'ai jamais fait de date Tinder.'],
  ['Never have I ever lied about believing in Santa to get more presents.', 'Je n\'ai jamais fait semblant de croire au Père Noël pour avoir plus de cadeaux.'],
  ['Never have I ever woken up not knowing where I was.', 'Je ne me suis jamais réveillé sans savoir où j\'étais.'],
  ['Never have I ever burned something in the kitchen at Christmas.', 'Je n\'ai jamais cramé un plat à Noël.'],
  ['Never have I ever lost my phone on a night out.', 'Je n\'ai jamais perdu mon tel en soirée.'],
  ['Never have I ever bought all my presents on December 24th.', 'Je n\'ai jamais acheté tous mes cadeaux le 24 décembre.'],
  ['Never have I ever skinny dipped.', 'Je ne me suis jamais baigné tout nu.'],
  ['Never have I ever lied in this game.', 'Je n\'ai jamais menti pendant ce jeu.'],
  ['Never have I ever had a one-night stand.', 'Je n\'ai jamais eu de coup d\'un soir.'],
  ['Never have I ever eaten a whole box of chocolates by myself.', 'Je n\'ai jamais mangé une boîte de chocolats entière tout seul.'],
  ['Never have I ever forgotten someone\'s name right after hearing it.', 'Je n\'ai jamais oublié un prénom juste après l\'avoir entendu.'],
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
  ['Who ends up on the naughty list?', 'Qui finit sur la liste des vilains ?'], ['Who regifts their presents?', 'Qui refile ses cadeaux ?'],
  ['Who texts their ex tonight?', 'Qui écrit à son ex ce soir ?'], ['Who falls asleep before midnight?', 'Qui s\'endort avant minuit ?'],
  ['Who has the most cursed search history?', 'Qui a l\'historique de recherche le plus maudit ?'], ['Who survives a night alone with Kramptus?', 'Qui survit à une nuit seul avec Kramptus ?'],
  ['Who would sell this group for 1000€?', 'Qui vendrait le groupe pour 1000 € ?'], ['Who\'s most likely to cry tonight?', 'Qui va pleurer ce soir ?'],
  ['Who buys all their presents on the 24th?', 'Qui achète tous ses cadeaux le 24 ?'], ['Who\'s the worst roommate?', 'Qui est le pire coloc ?'], ['Who\'s the biggest flirt?', 'Qui est le plus dragueur ?'],
  ['Who burns the Christmas dinner?', 'Qui crame le repas de Noël ?'], ['Who gets lost going home tonight?', 'Qui se perd en rentrant ce soir ?'],
  ['Who\'s the most dramatic?', 'Qui est le plus dramatique ?'], ['Who\'s secretly the most competitive?', 'Qui est secrètement le plus mauvais perdant ?'],
  ['Who gets married first?', 'Qui se marie en premier ?'], ['Who has the most chaotic camera roll?', 'Qui a la galerie photo la plus chaotique ?'],
  ['Who gives the worst presents?', 'Qui fait les pires cadeaux ?'], ['Who\'s most likely to be famous?', 'Qui a le plus de chances de devenir célèbre ?'],
  ['Who has the worst taste in partners?', 'Qui a les pires goûts en amour ?'], ['Who\'s going to be the drunkest by midnight?', 'Qui sera le plus bourré à minuit ?'],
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
  duel: L([['A snowball fight. Choose your victim, {n}.', 'Une bataille de boules de neige. Choisis ta victime, {n}.'], ['Two elves enter. One drinks.', 'Deux lutins entrent. Un seul boit.']]),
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
  { kind: 'duel', icon: '🤫', title: ['Don\'t Smile', 'Interdit de sourire'], text: ['**{a}** tries to make **{b}** smile without touching. 20 seconds. Then swap.', '**{a}** doit faire sourire **{b}** sans le toucher. 20 secondes. Puis on inverse.'] },
  { kind: 'duel', icon: '✋', title: ['Hand Slap', 'Tape-main'], text: ['**{a}** and **{b}**, palms against palms. Slap the other\'s hands before they pull away. Best of 3.', '**{a}** et **{b}**, paumes contre paumes. Tape les mains de l\'autre avant qu\'il les retire. En 3 manches.'] },
  { kind: 'do', icon: '🥂', title: ['Arm in Arm', 'Bras dessus, bras dessous'], text: ['**{a}** and **{b}** link arms and drink **3 sips** together, eyes locked.', '**{a}** et **{b}** croisent les bras et boivent **3 gorgées** ensemble, les yeux dans les yeux.'] },
  { kind: 'do', icon: '🌿', title: ['Under the Mistletoe', 'Sous le gui'], text: ['**{a}** and **{b}** are under the mistletoe. **A kiss on the cheek**, or you both drink.', '**{a}** et **{b}** sont sous le gui. **Un bisou sur la joue**, ou vous buvez tous les deux.'] },
  { kind: 'do', icon: '💬', title: ['A Secret by the Fire', 'Un secret au coin du feu'], text: ['**{a}** whispers something true about **{b}** in their ear. Nobody else hears. **{b}** decides if it counts.', '**{a}** chuchote un truc vrai sur **{b}** à son oreille. Personne d\'autre n\'entend. **{b}** décide si ça compte.'] },
  { kind: 'do', icon: '🔗', title: ['Tied Together', 'Liés par le ruban'], text: ['**{a}** and **{b}** sit side by side until the next round. Whenever one drinks, the other drinks too.', '**{a}** et **{b}** s\'assoient côte à côte jusqu\'au prochain tour. Quand l\'un boit, l\'autre boit aussi.'] },
  { kind: 'do', icon: '🌹', title: ['Honest Compliment', 'Compliment sincère'], text: ['**{a}** and **{b}**, one honest compliment each, looking at each other. No jokes allowed.', '**{a}** et **{b}**, un compliment sincère chacun, en se regardant. Interdit de plaisanter.'] },
  { kind: 'do', icon: '🔄', title: ['Swap Your Glass', 'Échange de verre'], text: ['**{a}** and **{b}** swap drinks until the next round.', '**{a}** et **{b}** échangent leur verre jusqu\'au prochain tour.'] },
  { kind: 'do', icon: '💃', title: ['Christmas Slow Dance', 'Le slow de Noël'], text: ['**{a}** and **{b}** slow dance for 15 seconds. Kramptus is watching.', '**{a}** et **{b}** dansent un slow pendant 15 secondes. Kramptus regarde.'] },
]

/** Asked to one half of a pair: about "someone in this room", never naming anyone. */
export const CLOSE_TRUTHS: [string, string][] = [
  ['Who in this room has the best smile?', 'Qui dans cette pièce a le plus beau sourire ?'],
  ['Who here would you be snowed in with, just the two of you?', 'Avec qui ici tu voudrais être bloqué par la neige, seul à seul ?'],
  ['If you had to share a sleigh with someone here, who?', 'Si tu devais partager un traîneau avec quelqu\'un ici, qui ?'],
  ['Has anyone here ever made you blush? Who?', 'Quelqu\'un ici t\'a déjà fait rougir ? Qui ?'],
  ['Who here would you watch Christmas movies with all night?', 'Avec qui ici tu regarderais des films de Noël toute la nuit ?'],
  ['Who here would you like to get to know better?', 'Qui ici aimerais-tu mieux connaître ?'],
  ['Who here would you kiss under the mistletoe?', 'Qui ici embrasserais-tu sous le gui ?'],
  ['Whose texts do you answer the fastest, in this room?', 'Dans cette pièce, à qui tu réponds le plus vite par message ?'],
  ['Who here gives the best hugs?', 'Qui ici fait les meilleurs câlins ?'],
  ['Who here would you buy the most expensive present for?', 'À qui ici tu offrirais le cadeau le plus cher ?'],
]
