import { BOARD, type Drink, type Effect, type Game, type Mood, type Player } from './rules'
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
  souls(who: Player | Player[], n: number): void
  effect(who: Player, e: Effect): void
  handOut(n: number): void
  move(who: Player, steps: number): Promise<void>
  teleport(who: Player, pos: number): Promise<void>
  swap(a: Player, b: Player): Promise<void>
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
const t = tr

// ─── Blood Offering: drinking ────────────────────────────────────────────────
export const BLOOD: Card[] = [
  { title: ['A Little Taste', 'Un petit goût de sang'], icon: '🩸', text: ['The crypt is thirsty. **Drink 2 sips.**', 'La crypte a soif. **Bois 2 gorgées.**'], tone: 'bad', run: (c) => c.drink(c.me, 2) },
  { title: ['Open Wound', 'Plaie ouverte'], icon: '🗡️', text: ['Something cut you on the way here. **Drink 4 sips.**', 'Quelque chose t\'a griffé en chemin. **Bois 4 gorgées.**'], tone: 'bad', run: (c) => c.drink(c.me, 4) },
  {
    title: ['Deal With the Devil', 'Pacte avec le Diable'], icon: '😈', tone: 'scary',
    text: ['**A**: take a shot and get +8 souls.\n**B**: drink 3 sips and get nothing.', '**A** : un shot et +8 âmes.\n**B** : 3 gorgées et rien du tout.'],
    choice: [['Shot + 8 souls', 'Shot + 8 âmes'], ['3 sips', '3 gorgées']], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'shot'), c.souls(c.me, 8)) : c.drink(c.me, 3)),
  },
  {
    title: ['Waterfall of Blood', 'Cascade de sang'], icon: '🌊', tone: 'party',
    text: ['Everyone starts drinking with you. **Nobody stops until the person before them stops.** You start, you stop first.', 'Tout le monde boit en même temps que toi. **Personne ne s\'arrête avant que la personne d\'avant s\'arrête.** Tu commences, tu t\'arrêtes en premier.'],
    run: (c) => c.drink(c.game.players, 'waterfall'),
  },
  {
    title: ['Vampire Bite', 'Morsure de vampire'], icon: '🧛', tone: 'scary', text: ['Pick a neck. **They drink 3 sips, you steal 3 souls.**', 'Choisis un cou. **Il boit 3 gorgées, tu lui voles 3 âmes.**'],
    run: async (c) => {
      const p = await c.pick(t(['Vampire Bite', 'Morsure de vampire']), t(['Whose neck?', 'Quel cou ?']), '🧛', [c.me.id])
      c.drink(p, 3)
      c.souls(p, -3)
      c.souls(c.me, 3)
    },
  },
  {
    title: ['Blood Pact', 'Pacte de sang'], icon: '🩸', tone: 'party', text: ['Pick a drinking buddy. **For 2 rounds, whenever one of you drinks, the other drinks too.**', 'Choisis un binôme. **Pendant 2 tours, quand l\'un de vous boit, l\'autre boit aussi.**'],
    run: async (c) => {
      const p = await c.pick(t(['Blood Pact', 'Pacte de sang']), t(['Who drinks with you?', 'Qui boit avec toi ?']), '🩸', [c.me.id])
      c.effect(c.me, { kind: 'buddy', rounds: 3, target: p.id, label: `🩸 ${p.name}` })
      c.effect(p, { kind: 'buddy', rounds: 3, target: c.me.id, label: `🩸 ${c.me.name}` })
    },
  },
  { title: ['Social Hour of the Dead', 'L\'apéro des morts'], icon: '🍻', tone: 'party', text: ['The dead raise a glass. **Everyone drinks 2 sips.**', 'Les morts lèvent leur verre. **Tout le monde boit 2 gorgées.**'], run: (c) => c.drink(c.game.players, 2) },
  {
    title: ['Drink Until the Candle Dies', 'Bois jusqu\'à ce que la bougie s\'éteigne'], icon: '🕯️', tone: 'bad', text: ['Drink **non-stop** until the candle burns out.', 'Bois **sans t\'arrêter** jusqu\'à ce que la bougie s\'éteigne.'],
    run: async (c) => (await c.timer(t(['Drink!', 'Bois !']), t([`${c.me.name}, don't stop`, `${c.me.name}, t'arrête pas`]), '🕯️', randInt(3, 7)), c.drink(c.me, 4)),
  },
  {
    title: ['Pour One for the Rich', 'Une tournée pour le riche'], icon: '💀', tone: 'neutral', text: ['The player with the **most souls** drinks 3 sips. Being rich is a curse.', 'Le joueur avec **le plus d\'âmes** boit 3 gorgées. La richesse est une malédiction.'],
    run: (c) => c.drink([...c.game.players].sort((a, b) => b.souls - a.souls)[0], 3),
  },
  {
    title: ['Tax the Living', 'Impôt sur les vivants'], icon: '⚖️', tone: 'good', text: ['Everyone with **more souls than you** drinks 2 sips.', 'Tous ceux qui ont **plus d\'âmes que toi** boivent 2 gorgées.'],
    run: (c) => c.drink(c.others.filter((p) => p.souls > c.me.souls), 2),
  },
  {
    title: ['Generous Ghost', 'Fantôme généreux'], icon: '🎁', tone: 'good', text: ['**Hand out 5 sips** however you like. Split them or dump them all on one person.', '**Distribue 5 gorgées** comme tu veux. Partage-les ou balance tout sur une seule personne.'],
    run: (c) => c.handOut(5),
  },
  { title: ['Thirsty Neighbours', 'Voisins assoiffés'], icon: '🏚️', tone: 'bad', text: ['**You and the players on both sides of you** drink 2 sips.', '**Toi et tes deux voisins** buvez 2 gorgées.'], run: (c) => c.drink([c.me, ...neighbours(c)], 2) },
  {
    title: ['Coffin Roulette', 'Roulette des cercueils'], icon: '⚰️', tone: 'scary', text: ['Two coffins. One holds **+6 souls**, the other a **shot**. Choose.', 'Deux cercueils. L\'un cache **+6 âmes**, l\'autre un **shot**. Choisis.'],
    choice: [['Left coffin', 'Cercueil de gauche'], ['Right coffin', 'Cercueil de droite']],
    run: async (c) => {
      if (Math.random() < 0.5) return c.announce({ title: t(['Candy!', 'Bonbons !']), body: t(['+6 souls. The coffin was kind.', '+6 âmes. Le cercueil a été gentil.']), icon: '🍬', tone: 'good' }).then(() => c.souls(c.me, 6))
      c.scare()
      await c.announce({ title: t(['A hand grabs you', 'Une main t\'attrape']), body: t(['Take your **shot**.', 'Prends ton **shot**.']), icon: '🖐️', tone: 'scary' })
      c.drink(c.me, 'shot')
    },
  },
  {
    title: ['Last Hand Up', 'Le dernier levé'], icon: '✋', tone: 'party', text: ['**Everyone raise your glass NOW.** The last person to do it drinks 3 sips.', '**Tout le monde lève son verre MAINTENANT.** Le dernier boit 3 gorgées.'],
    run: async (c) => c.drink(await c.pick(t(['Last Hand Up', 'Le dernier levé']), t(['Who was last?', 'Qui était le dernier ?']), '✋'), 3),
  },
  {
    title: ['Coin of Fate', 'La pièce du destin'], icon: '🪙', tone: 'neutral', text: ['Flip a **real coin**.\nHeads: hand out 4 sips. Tails: drink 4.', 'Lance une **vraie pièce**.\nFace : distribue 4 gorgées. Pile : bois-en 4.'],
    choice: [['Heads', 'Face'], ['Tails', 'Pile']], run: (c, b) => (b === 'A' ? c.handOut(4) : c.drink(c.me, 4)),
  },
  {
    title: ['D20 of Doom', 'Le D20 maudit'], icon: '🎲', tone: 'scary',
    text: ['Roll a **real d20**.\n**11+**: hand out 4 sips. **10 or less**: drink 4.\nNatural 20: everyone else takes a shot. Natural 1: bottoms up.', 'Lance un **vrai d20**.\n**11+** : distribue 4 gorgées. **10 ou moins** : bois-en 4.\n20 naturel : tous les autres prennent un shot. 1 naturel : cul sec.'],
    choice: [['11 or more', '11 ou plus'], ['10 or less', '10 ou moins']], run: (c, b) => (b === 'A' ? c.handOut(4) : c.drink(c.me, 4)),
  },
  {
    title: ['Bottoms Up, Mortal', 'Cul sec, mortel'], icon: '🍺', tone: 'bad', text: ['The Undertaker demands it. **Finish your drink.**\nOr pay 10 souls to buy your way out.', 'Le Fossoyeur l\'exige. **Finis ton verre.**\nOu paie 10 âmes pour t\'en sortir.'],
    choice: [['Bottoms up', 'Cul sec'], ['Pay 10 souls', 'Payer 10 âmes']], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'bottoms'), c.souls(c.me, 3)) : c.souls(c.me, -10)),
  },
  {
    title: ['Two Truths and a Shot', 'Deux vérités et un shot'], icon: '🤥', tone: 'party',
    text: ['Say 2 truths and 1 lie about yourself. The table votes. **If they find the lie, you drink 3. If not, they all drink 2.**', 'Dis 2 vérités et 1 mensonge sur toi. La table vote. **S\'ils trouvent le mensonge, tu bois 3. Sinon, ils boivent tous 2.**'],
    choice: [['They found it', 'Ils ont trouvé'], ['They got fooled', 'Ils se sont fait avoir']], run: (c, b) => (b === 'A' ? c.drink(c.me, 3) : c.drink(c.others, 2)),
  },
]

// ─── Hex cards: chaos ───────────────────────────────────────────────────────
const RULES: [string, string][] = [
  ['No first names. Say a name: drink 2.', 'Interdit de dire les prénoms. Un prénom : 2 gorgées.'],
  ['Drink with your left hand only.', 'On boit uniquement de la main gauche.'],
  ['No swearing. Every curse word: 1 sip.', 'Pas de gros mots. Chaque juron : 1 gorgée.'],
  ['Say "boo" before you drink.', 'Dire « bouh » avant de boire.'],
  ['No pointing. Point: drink 2.', 'Interdit de pointer du doigt : 2 gorgées.'],
  ['Everyone talks in a whisper.', 'Tout le monde chuchote.'],
  ['Call the player on your right "my liege".', 'Appeler le joueur à ta droite « mon seigneur ».'],
  ['No phones on the table.', 'Pas de téléphone sur la table.'],
]
export const HEX: Card[] = [
  { title: ['Candy Stash', 'Réserve de bonbons'], icon: '🍬', tone: 'good', text: ['You found a dead kid\'s candy. **+6 souls.**', 'Tu as trouvé les bonbons d\'un enfant mort. **+6 âmes.**'], run: (c) => c.souls(c.me, 6) },
  {
    title: ['Soul Thief', 'Voleur d\'âmes'], icon: '👻', tone: 'good', text: ['Pick someone and **steal 5 souls** from them.', 'Choisis quelqu\'un et **vole-lui 5 âmes**.'],
    run: async (c) => {
      const p = await c.pick(t(['Soul Thief', 'Voleur d\'âmes']), t(['Who do you rob?', 'Tu dépouilles qui ?']), '👻', [c.me.id])
      const n = Math.min(5, p.souls)
      c.souls(p, -n)
      c.souls(c.me, n)
    },
  },
  {
    title: ['Grave Swap', 'Échange de tombes'], icon: '🔄', tone: 'neutral', text: ['Pick someone. **You swap places on the board.**', 'Choisis quelqu\'un. **Vous échangez vos places sur le plateau.**'],
    run: async (c) => c.swap(c.me, await c.pick(t(['Grave Swap', 'Échange de tombes']), t(['Swap places with…', 'Échanger avec…']), '🔄', [c.me.id])),
  },
  { title: ['Cold Wind', 'Vent glacial'], icon: '🌬️', tone: 'bad', text: ['A cold wind pushes you **back 3 tiles.**', 'Un vent glacial te fait **reculer de 3 cases.**'], run: (c) => c.move(c.me, -3) },
  { title: ['Bat Wings', 'Ailes de chauve-souris'], icon: '🦇', tone: 'good', text: ['You grow wings. **Fly forward 4 tiles.**', 'Il te pousse des ailes. **Avance de 4 cases.**'], run: (c) => c.move(c.me, 4) },
  {
    title: ['Garlic Necklace', 'Collier d\'ail'], icon: '🧄', tone: 'good', text: ['**Shield:** the next time you have to drink, you don\'t.', '**Bouclier :** la prochaine fois que tu dois boire, tu ne bois pas.'],
    run: (c) => c.effect(c.me, { kind: 'shield', rounds: 99, label: t(['🧄 Shield', '🧄 Bouclier']) }),
  },
  {
    title: ['Cursed Mirror', 'Miroir maudit'], icon: '🪞', tone: 'good', text: ['The next drink you get **goes to the player after you** instead.', 'La prochaine boisson que tu reçois **part au joueur suivant**.'],
    run: (c) => c.effect(c.me, { kind: 'mirror', rounds: 99, label: t(['🪞 Mirror', '🪞 Miroir']) }),
  },
  {
    title: ['Curse of the Six', 'La malédiction du 6'], icon: '6️⃣', tone: 'scary', text: ['Pick a victim. **For 3 rounds, they drink 2 sips every time anyone rolls a 6.**', 'Choisis une victime. **Pendant 3 tours, elle boit 2 gorgées à chaque 6 lancé.**'],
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
    title: ['Soul Magnet', 'Aimant à âmes'], icon: '🧲', tone: 'good', text: ['The next **Candy tiles you land on pay double.**', 'Les prochaines **cases Bonbons rapportent double.**'],
    run: (c) => c.effect(c.me, { kind: 'double', rounds: 4, label: t(['🧲 x2 candy', '🧲 x2 bonbons']) }),
  },
  {
    title: ['Possession', 'Possession'], icon: '👁️', tone: 'party', text: ['Pick someone. **Until your next turn they talk like a creepy doll.** Every slip: 2 sips.', 'Choisis quelqu\'un. **Jusqu\'à ton prochain tour, il parle comme une poupée flippante.** Chaque oubli : 2 gorgées.'],
    run: async (c) => {
      const p = await c.pick('Possession', t(['Who gets possessed?', 'Qui est possédé ?']), '👁️', [c.me.id])
      c.effect(p, { kind: 'rule', rounds: 1, label: t(['👁️ Possessed', '👁️ Possédé']) })
    },
  },
  {
    title: ['Robin Hood of the Dead', 'Robin des Morts'], icon: '🏹', tone: 'neutral', text: ['The **richest** player gives 6 souls to the **poorest**.', 'Le joueur **le plus riche** donne 6 âmes au **plus pauvre**.'],
    run: (c) => {
      const s = [...c.game.players].sort((a, b) => b.souls - a.souls)
      const n = Math.min(6, s[0].souls)
      c.souls(s[0], -n)
      c.souls(s[s.length - 1], n)
    },
  },
  { title: ['Blood Moon Rising', 'La Lune de Sang se lève'], icon: '🌕', tone: 'scary', text: ['You call the **Blood Moon**. For 2 rounds every sip counts double.', 'Tu invoques la **Lune de Sang**. Pendant 2 tours, chaque gorgée compte double.'], run: (c) => c.mood('blood', 2) },
  { title: ['Lights Out', 'Coupure de courant'], icon: '🔦', tone: 'scary', text: ['You **cut the power**. Good luck.', 'Tu **coupes le courant**. Bonne chance.'], run: (c) => c.mood('blackout', 1) },
  { title: ['Graveyard Rave', 'Rave au cimetière'], icon: '🪩', tone: 'party', text: ['You **wake the dead and they want to party.** Everyone +3 souls and drinks 2.', 'Tu **réveilles les morts et ils veulent faire la fête.** Tout le monde +3 âmes et 2 gorgées.'], run: (c) => c.mood('rave', 1) },
  { title: ['Portal Key', 'Clé du portail'], icon: '🗝️', tone: 'neutral', text: ['You **teleport to a random tile.**', 'Tu es **téléporté sur une case au hasard.**'], run: (c) => c.teleport(c.me, randInt(1, BOARD.length - 1)) },
  {
    title: ['Ancient Toll', 'Le péage ancien'], icon: '🪦', tone: 'bad', text: ['**Pay 4 souls or drink 4 sips.**', '**Paie 4 âmes ou bois 4 gorgées.**'],
    choice: [['Pay 4 souls', 'Payer 4 âmes'], ['Drink 4', 'Boire 4']], run: (c, b) => (b === 'A' ? c.souls(c.me, -4) : c.drink(c.me, 4)),
  },
  {
    title: ['Necromancer', 'Nécromancien'], icon: '🧟', tone: 'good', text: ['The player in **last place** rises from the grave with **+8 souls.**', 'Le joueur **en dernière place** sort de sa tombe avec **+8 âmes.**'],
    run: (c) => c.souls([...c.game.players].sort((a, b) => a.souls - b.souls)[0], 8),
  },
  {
    title: ['Body Snatcher', 'Voleur de corps'], icon: '🫥', tone: 'scary', text: ['You **swap souls** with the player just above you in the ranking.', 'Tu **échanges tes âmes** avec le joueur juste au-dessus de toi au classement.'],
    run: (c) => {
      const s = [...c.game.players].sort((a, b) => b.souls - a.souls)
      const above = s[s.indexOf(c.me) - 1]
      if (!above)
        return c
          .announce({ title: t(['Nobody above you', 'Personne au-dessus']), body: t(['You\'re already first. Drink 2 for the arrogance.', 'Tu es déjà premier. Bois 2 pour l\'arrogance.']), icon: '👑', tone: 'bad' })
          .then(() => c.drink(c.me, 2))
      const v = above.souls
      c.souls(above, c.me.souls - v)
      c.souls(c.me, v - c.me.souls)
    },
  },
  {
    title: ['Double or Nothing', 'Quitte ou double'], icon: '🃏', tone: 'scary', text: ['Draw a **real card** from the deck. Red: your souls go up by half. Black: you lose a quarter of them and take a shot.', 'Tire une **vraie carte**. Rouge : tes âmes augmentent de moitié. Noire : tu en perds un quart et tu prends un shot.'],
    choice: [['Red', 'Rouge'], ['Black', 'Noire']],
    run: (c, b) => (b === 'A' ? c.souls(c.me, Math.ceil(c.me.souls / 2)) : (c.souls(c.me, -Math.ceil(c.me.souls / 4)), c.drink(c.me, 'shot'))),
  },
]

export const ruleIdea = () => tr(rand(RULES))

// ─── Confession booth: truth or dare ─────────────────────────────────────────
export const TRUTHS: [string, string][] = [
  ['What\'s the most embarrassing thing you\'ve done while drunk?', 'Le truc le plus gênant que tu aies fait bourré ?'],
  ['Who here would help you hide a body, and who would call the cops?', 'Qui ici t\'aiderait à cacher un corps, et qui appellerait les flics ?'],
  ['What was your last Google search? Read it out loud.', 'Ta dernière recherche Google ? Lis-la à voix haute.'],
  ['Worst date you\'ve ever been on. Details.', 'Ton pire date. Avec les détails.'],
  ['What\'s a red flag of yours that you know about and won\'t fix?', 'Un de tes red flags que tu connais et que tu ne corrigeras jamais ?'],
  ['Have you ever stalked an ex\'s new partner online? How deep did you go?', 'T\'as déjà stalké le ou la nouvelle de ton ex ? Jusqu\'où ?'],
  ['What\'s the pettiest reason you ever stopped talking to someone?', 'La raison la plus mesquine pour laquelle t\'as arrêté de parler à quelqu\'un ?'],
  ['What\'s the biggest lie you\'ve told someone in this room?', 'Le plus gros mensonge que t\'aies dit à quelqu\'un ici ?'],
  ['What\'s your most toxic trait in a relationship?', 'Ton trait le plus toxique en couple ?'],
  ['Who was your last secret crush?', 'C\'était qui ton dernier crush secret ?'],
  ['What\'s the weirdest place you\'ve ever hooked up?', 'L\'endroit le plus bizarre où t\'as conclu ?'],
  ['What\'s the most money you\'ve wasted on something stupid?', 'Le plus d\'argent que t\'aies claqué pour un truc débile ?'],
  ['What\'s a secret you\'ve never told your parents?', 'Un secret que tes parents ne connaissent pas ?'],
  ['What\'s the worst thing you did at school or work and never got caught for?', 'Le pire truc que t\'aies fait au boulot ou en cours sans te faire choper ?'],
  ['Have you ever ghosted someone? Why?', 'T\'as déjà ghosté quelqu\'un ? Pourquoi ?'],
  ['What would your ex say is your worst quality?', 'Ton ex dirait quoi de ton pire défaut ?'],
  ['What\'s the most unhinged text you\'ve sent drunk?', 'Le message le plus taré que t\'aies envoyé bourré ?'],
  ['What\'s the last thing you lied about today?', 'Ton dernier mensonge de la journée ?'],
  ['Body count: above or below the average of this room? Just say above or below.', 'Body count : au-dessus ou en dessous de la moyenne de la pièce ? Juste « au-dessus » ou « en dessous ».'],
  ['Whose partner in your friend group do you secretly not like?', 'Le ou la partenaire de quel pote tu ne supportes pas en secret ?'],
  ['What\'s something you pretended to like to impress someone?', 'Un truc que t\'as fait semblant d\'aimer pour impressionner quelqu\'un ?'],
  ['What was your first impression of the person on your right?', 'Ta première impression de la personne à ta droite ?'],
  ['What\'s the most embarrassing nickname you\'ve ever had?', 'Ton surnom le plus gênant ?'],
  ['Have you ever been kicked out of somewhere? Where and why?', 'T\'as déjà été viré de quelque part ? Où et pourquoi ?'],
  ['Which app on your phone would you hate most for us to scroll through?', 'Quelle appli de ton tel tu détesterais qu\'on fouille ?'],
  ['If you had to date someone\'s sibling from this room, whose?', 'Si tu devais sortir avec le frère ou la sœur de quelqu\'un ici, qui ?'],
  ['What\'s the longest you\'ve gone without showering?', 'Le plus longtemps que t\'aies tenu sans te doucher ?'],
  ['What\'s a night you wish you could delete from your memory?', 'Une soirée que tu voudrais effacer de ta mémoire ?'],
  ['Who here do you think is the worst kisser? You have to guess.', 'Qui ici embrasse le plus mal selon toi ? Tu dois deviner.'],
  ['Most awkward moment with a friend\'s parent?', 'Ton moment le plus gênant avec les parents d\'un pote ?'],
  ['Rank everyone here by who would survive a horror movie longest.', 'Classe tout le monde ici selon qui survivrait le plus longtemps dans un film d\'horreur.'],
  ['What\'s the most childish thing you still do?', 'Le truc le plus gamin que tu fais encore ?'],
  ['Who was your most cringe ex, and why did you date them?', 'Ton ex le plus gênant, et pourquoi t\'es sorti avec ?'],
  ['What\'s your most irrational fear?', 'Ta peur la plus irrationnelle ?'],
  ['What\'s the dumbest way you\'ve ever hurt yourself?', 'La façon la plus débile dont tu t\'es blessé ?'],
  ['What rumour about you was actually true?', 'Quelle rumeur sur toi était en fait vraie ?'],
]
export const DARES: [string, string][] = [
  ['Read your **last sent text** out loud, no context.', 'Lis ton **dernier message envoyé** à voix haute, sans contexte.'],
  ['Show the table the **7th photo** in your camera roll.', 'Montre à la table la **7e photo** de ta galerie.'],
  ['Let the player on your left **post a story** of their choice on your Instagram (you can delete it in an hour).', 'Laisse le joueur à ta gauche **poster une story** de son choix sur ton Insta (tu peux la supprimer dans une heure).'],
  ['Text your last contact **"I know what you did."** and don\'t explain until the game ends.', 'Envoie à ton dernier contact **« Je sais ce que t\'as fait. »** et n\'explique rien avant la fin de la partie.'],
  ['Do your best **horror-movie scream**. Full volume.', 'Fais ton meilleur **cri de film d\'horreur**. À fond.'],
  ['Talk in a **vampire accent** until your next turn.', 'Parle avec un **accent de vampire** jusqu\'à ton prochain tour.'],
  ['Let the table **judge your recently played** on Spotify, out loud.', 'Laisse la table **juger tes écoutes récentes** sur Spotify, à voix haute.'],
  ['Call someone not in this room and **sing them happy birthday**. It\'s not their birthday.', 'Appelle quelqu\'un qui n\'est pas là et **chante-lui joyeux anniversaire**. C\'est pas son anniversaire.'],
  ['Do **10 push-ups** while the table counts.', 'Fais **10 pompes** pendant que la table compte.'],
  ['Do an **impression** of someone in the room until someone guesses who.', 'Fais une **imitation** de quelqu\'un ici jusqu\'à ce qu\'on devine qui.'],
  ['Let the table pick your **phone wallpaper** for the rest of the night.', 'Laisse la table choisir ton **fond d\'écran** pour le reste de la soirée.'],
  ['Eat a spoonful of something from the kitchen that **the table picks**.', 'Mange une cuillère d\'un truc de la cuisine **choisi par la table**.'],
  ['Tell a **30-second scary story** where someone in this room dies.', 'Raconte une **histoire d\'horreur de 30 secondes** où quelqu\'un ici meurt.'],
  ['Send a voice message to your 3rd WhatsApp contact saying **"the ritual is tonight"**.', 'Envoie un vocal à ton 3e contact WhatsApp : **« le rituel, c\'est ce soir »**.'],
  ['Put an **ice cube down your shirt** and let it melt.', 'Mets un **glaçon dans ton t-shirt** et laisse-le fondre.'],
  ['Show everyone your **screen time** stats.', 'Montre à tout le monde ton **temps d\'écran**.'],
  ['Let the table **change your WhatsApp name** for 24 hours.', 'Laisse la table **changer ton nom WhatsApp** pendant 24 h.'],
  ['Speak in the **third person** until your next turn.', 'Parle de toi à la **troisième personne** jusqu\'à ton prochain tour.'],
  ['Hold a **plank** for 40 seconds.', 'Tiens la **planche** pendant 40 secondes.'],
  ['Let someone **draw on your arm** with a pen.', 'Laisse quelqu\'un **dessiner sur ton bras** au stylo.'],
  ['Do your best **zombie walk** across the room and back.', 'Fais ta meilleure **démarche de zombie** jusqu\'au bout de la pièce et retour.'],
  ['Read the **last message from your mum or dad** out loud.', 'Lis le **dernier message de ta mère ou ton père** à voix haute.'],
  ['Show everyone your **last 3 used emojis** and explain them.', 'Montre tes **3 derniers emojis utilisés** et explique-les.'],
  ['Let the table pick a song and **lip-sync the chorus** like you mean it.', 'Laisse la table choisir une chanson et **fais le refrain en playback** à fond.'],
  ['Swap your **hoodie or jacket** with the player on your right until your next turn.', 'Échange ton **sweat ou ta veste** avec le joueur à ta droite jusqu\'à ton prochain tour.'],
  ['Give a 20-second **TED talk** about your favourite snack.', 'Fais un **TED talk** de 20 secondes sur ton snack préféré.'],
  ['Let the player on your right **scroll your Instagram explore page** for 10 seconds.', 'Laisse le joueur à ta droite **scroller ta page Explorer Insta** pendant 10 secondes.'],
  ['Do your best **evil laugh**. The table rates it out of 10.', 'Fais ton meilleur **rire maléfique**. La table note sur 10.'],
]

// ─── Group stuff ───────────────────────────────────────────────────────────
export const NEVER: [string, string][] = [
  ['Never have I ever texted an ex after midnight.', 'Je n\'ai jamais écrit à un ex après minuit.'],
  ['Never have I ever lied about my age.', 'Je n\'ai jamais menti sur mon âge.'],
  ['Never have I ever slept through an exam or a work shift.', 'Je n\'ai jamais raté un exam ou le boulot parce que je dormais.'],
  ['Never have I ever been caught sneaking in or out.', 'Je ne me suis jamais fait choper en faisant le mur.'],
  ['Never have I ever cried at a movie in the cinema.', 'Je n\'ai jamais pleuré devant un film au cinéma.'],
  ['Never have I ever pretended to be sick to skip something.', 'Je n\'ai jamais fait semblant d\'être malade pour esquiver un truc.'],
  ['Never have I ever gone through someone\'s phone.', 'Je n\'ai jamais fouillé le téléphone de quelqu\'un.'],
  ['Never have I ever kissed someone in this room.', 'Je n\'ai jamais embrassé quelqu\'un dans cette pièce.'],
  ['Never have I ever thrown up in public.', 'Je n\'ai jamais vomi en public.'],
  ['Never have I ever had a crush on a friend\'s partner.', 'Je n\'ai jamais craqué sur le ou la partenaire d\'un pote.'],
  ['Never have I ever been on a dating app date.', 'Je n\'ai jamais fait de date Tinder.'],
  ['Never have I ever said "I love you" without meaning it.', 'Je n\'ai jamais dit « je t\'aime » sans le penser.'],
  ['Never have I ever woken up not knowing where I was.', 'Je ne me suis jamais réveillé sans savoir où j\'étais.'],
  ['Never have I ever stalked someone\'s Instagram back to 2016.', 'Je n\'ai jamais stalké un Insta jusqu\'en 2016.'],
  ['Never have I ever lost my phone on a night out.', 'Je n\'ai jamais perdu mon tel en soirée.'],
  ['Never have I ever faked laughing at a joke I didn\'t get.', 'Je n\'ai jamais fait semblant de rire à une blague que j\'avais pas comprise.'],
  ['Never have I ever been scared by a horror movie for more than a week.', 'Je n\'ai jamais eu peur plus d\'une semaine après un film d\'horreur.'],
  ['Never have I ever skinny dipped.', 'Je ne me suis jamais baigné tout nu.'],
  ['Never have I ever lied in this game.', 'Je n\'ai jamais menti pendant ce jeu.'],
  ['Never have I ever had a one-night stand.', 'Je n\'ai jamais eu de coup d\'un soir.'],
  ['Never have I ever drunk-ordered food I regretted.', 'Je n\'ai jamais commandé à manger bourré en le regrettant.'],
  ['Never have I ever forgotten someone\'s name right after hearing it.', 'Je n\'ai jamais oublié un prénom juste après l\'avoir entendu.'],
  ['Never have I ever believed in ghosts.', 'Je n\'ai jamais cru aux fantômes.'],
  ['Never have I ever gotten a tattoo I regret.', 'Je n\'ai jamais fait un tatouage que je regrette.'],
]

export const CATEGORIES: [string, string][] = [
  ['Horror movies', 'Films d\'horreur'], ['Horror movie villains', 'Méchants de films d\'horreur'], ['Things in a graveyard', 'Choses dans un cimetière'],
  ['Halloween costumes', 'Déguisements d\'Halloween'], ['Cocktails', 'Cocktails'], ['Words that rhyme with "tomb"', 'Mots qui riment avec « tombe »'],
  ['Pokémon', 'Pokémon'], ['Footballers', 'Footballeurs'], ['Rappers', 'Rappeurs'], ['Netflix series', 'Séries Netflix'], ['Disney villains', 'Méchants Disney'],
  ['Beer brands', 'Marques de bière'], ['Excuses for being late', 'Excuses pour être en retard'], ['Things in a witch\'s kitchen', 'Choses dans la cuisine d\'une sorcière'],
  ['Words starting with Z', 'Mots qui commencent par Z'], ['Ways to die in a horror movie', 'Façons de mourir dans un film d\'horreur'], ['Video games', 'Jeux vidéo'],
  ['Car brands', 'Marques de voiture'], ['Things that are orange', 'Choses orange'], ['Fast-food chains', 'Chaînes de fast-food'], ['Countries in Europe', 'Pays d\'Europe'],
  ['Cheeses', 'Fromages'], ['Dating app red flags', 'Red flags sur Tinder'], ['Board games', 'Jeux de société'], ['French singers', 'Chanteurs français'],
]

export const OUIJA: [string, string][] = [
  ['Who dies first in a horror movie?', 'Qui meurt en premier dans un film d\'horreur ?'], ['Who is secretly the killer?', 'Qui est secrètement le tueur ?'],
  ['Who texts their ex tonight?', 'Qui écrit à son ex ce soir ?'], ['Who is the worst driver?', 'Qui conduit le plus mal ?'],
  ['Who has the most cursed search history?', 'Qui a l\'historique de recherche le plus maudit ?'], ['Who survives the zombie apocalypse?', 'Qui survit à l\'apocalypse zombie ?'],
  ['Who would sell this group for 1000€?', 'Qui vendrait le groupe pour 1000 € ?'], ['Who\'s most likely to cry tonight?', 'Qui va pleurer ce soir ?'],
  ['Who would join a cult?', 'Qui rejoindrait une secte ?'], ['Who\'s the worst roommate?', 'Qui est le pire coloc ?'], ['Who\'s the biggest flirt?', 'Qui est le plus dragueur ?'],
  ['Who befriends the ghost instead of running?', 'Qui devient pote avec le fantôme au lieu de fuir ?'], ['Who gets lost in a corn maze for three days?', 'Qui se perd trois jours dans un labyrinthe de maïs ?'],
  ['Who\'s the most dramatic?', 'Qui est le plus dramatique ?'], ['Who\'s secretly the most competitive?', 'Qui est secrètement le plus mauvais perdant ?'],
  ['Who gets married first?', 'Qui se marie en premier ?'], ['Who has the most chaotic camera roll?', 'Qui a la galerie photo la plus chaotique ?'],
  ['Who goes into the basement alone first?', 'Qui descend seul à la cave en premier ?'], ['Who\'s most likely to be famous?', 'Qui a le plus de chances de devenir célèbre ?'],
  ['Who has the worst taste in partners?', 'Qui a les pires goûts en amour ?'], ['Who\'s going to be the drunkest by midnight?', 'Qui sera le plus bourré à minuit ?'],
]

/** Duels that use what's on the table: d20s, a deck of cards, coins. */
export const PHYSICAL_DUELS: { title: Tx; icon: string; text: Tx }[] = [
  { title: ['D20 Roll-Off', 'Duel de D20'], icon: '🎲', text: ['You both roll a **real d20**. Highest wins. A natural 1 means **bottoms up**.', 'Vous lancez chacun un **vrai d20**. Le plus haut gagne. Un 1 naturel = **cul sec**.'] },
  { title: ['High Card', 'Carte haute'], icon: '🂡', text: ['You both draw a **card** from the deck. Highest wins (Ace high).', 'Vous tirez chacun une **carte**. La plus haute gagne (l\'As est le plus fort).'] },
  { title: ['Staring Contest', 'Concours de regard'], icon: '👁️', text: ['**Stare into each other\'s eyes.** First to blink, laugh or look away loses.', '**Regardez-vous dans les yeux.** Le premier qui cligne, rit ou détourne le regard perd.'] },
  { title: ['Rock Paper Scissors', 'Pierre-feuille-ciseaux'], icon: '✊', text: ['**Best of 3.** No take-backs.', '**En 2 manches gagnantes.** Pas de triche.'] },
  { title: ['Coin Bounce', 'Rebond de pièce'], icon: '🪙', text: ['Take turns bouncing a **coin** into a glass. First to land it wins.', 'Chacun votre tour, faites rebondir une **pièce** dans un verre. Le premier qui réussit gagne.'] },
  { title: ['Thumb War', 'Bataille de pouces'], icon: '👍', text: ['1, 2, 3, 4, I declare a thumb war. **Best of 1.**', '1, 2, 3, 4… bataille de pouces. **Une seule manche.**'] },
]

// ─── Narrator ──────────────────────────────────────────────────────────────
const L = (lines: [string, string][]) => (name = '') => tr(rand(lines)).replaceAll('{n}', name)
export const say = {
  turn: L([
    ['{n}. The dead are watching. Roll.', '{n}. Les morts te regardent. Lance.'],
    ['Your turn, {n}. Try not to die.', 'À toi, {n}. Essaie de ne pas mourir.'],
    ['{n}, step forward. The graveyard is hungry.', '{n}, avance. Le cimetière a faim.'],
    ['Ah, {n}. My favourite victim.', 'Ah, {n}. Ma victime préférée.'],
    ['{n}. Roll the bones.', '{n}. Lance les os.'],
    ['The clock ticks, {n}. Roll.', 'L\'horloge tourne, {n}. Lance.'],
    ['{n}, your soul looks delicious tonight.', '{n}, ton âme a l\'air délicieuse ce soir.'],
  ]),
  candy: L([['Sweet. Enjoy it while you can, {n}.', 'Sucré. Profites-en tant que tu peux, {n}.'], ['Candy for {n}. How disappointing.', 'Des bonbons pour {n}. Quelle déception.']]),
  blood: L([['Blood is owed, {n}.', 'Tu dois du sang, {n}.'], ['Drink, {n}. Drink for the dead.', 'Bois, {n}. Bois pour les morts.'], ['The crypt is thirsty, {n}.', 'La crypte a soif, {n}.']]),
  hex: L([['Draw a card, {n}. Let fate decide.', 'Tire une carte, {n}. Le destin décidera.'], ['The cards whisper your name, {n}.', 'Les cartes murmurent ton nom, {n}.']]),
  duel: L([['A duel. Choose your victim, {n}.', 'Un duel. Choisis ta victime, {n}.'], ['Two enter. One drinks.', 'Deux entrent. Un seul boit.']]),
  portal: L([['The portal swallows {n}.', 'Le portail avale {n}.'], ['Where are you going, {n}? Nobody knows.', 'Où vas-tu, {n} ? Personne ne sait.']]),
  crypt: L([['{n} is trapped in the crypt. Roll for your life.', '{n} est enfermé dans la crypte. Lance pour ta vie.'], ['The door slams shut behind {n}.', 'La porte claque derrière {n}.']]),
  party: L([['Everyone. Gather around. The haunting begins.', 'Approchez tous. La hantise commence.'], ['The spirits want all of you.', 'Les esprits vous veulent tous.']]),
  confess: L([['Confess your sins, {n}.', 'Confesse tes péchés, {n}.'], ['Truth, or dare, {n}. Choose wisely.', 'Action ou vérité, {n}. Choisis bien.']]),
  chicken: L([['Coward. Drink.', 'Lâche. Bois.'], ['Pathetic, {n}. Drink your shame.', 'Pathétique, {n}. Bois ta honte.'], ['The dead are laughing at you, {n}.', 'Les morts se moquent de toi, {n}.']]),
  win: L([['{n} wins. The dead are impressed.', '{n} gagne. Les morts sont impressionnés.'], ['Victory for {n}.', 'Victoire pour {n}.']]),
  lose: L([['{n} loses. Drink.', '{n} perd. Bois.'], ['Too slow, {n}. Drink.', 'Trop lent, {n}. Bois.']]),
  lap: L([['{n} passes the gate. Five souls.', '{n} passe la grille. Cinq âmes.']]),
  six: L([['A six. Somebody cursed is drinking.', 'Un six. Un maudit va boire.']]),
  risky: L([['Greedy, {n}. I like it.', 'Gourmand, {n}. J\'aime ça.'], ['Two dice. Bold, {n}.', 'Deux dés. Audacieux, {n}.']]),
  ones: L([['A one. The risk bites back, {n}. Shot.', 'Un un. Le risque te mord, {n}. Shot.']]),
}

export const EVENT_INTRO: Record<string, [string, string]> = {
  blood: ['The Blood Moon rises. Every sip counts double.', 'La Lune de Sang se lève. Chaque gorgée compte double.'],
  blackout: ['The lights die. Something is in the room with you.', 'Les lumières s\'éteignent. Quelque chose est dans la pièce avec vous.'],
  rave: ['The dead have woken up. And they want to dance.', 'Les morts se sont réveillés. Et ils veulent danser.'],
  train: ['The ghost train is coming. Everybody aboard.', 'Le train fantôme arrive. Tout le monde à bord.'],
  tax: ['The Reaper collects his tax.', 'La Faucheuse vient collecter son impôt.'],
  never: ['Confess, all of you. Never have I ever.', 'Confessez-vous, tous. Je n\'ai jamais.'],
  witching: ['It is the witching hour. Every soul is worth double. This is the end.', 'C\'est l\'heure des sorcières. Chaque âme vaut double. C\'est la fin.'],
}

// ─── Secret pairs: the spirits "randomly" pick two souls ─────────────────────
/** {a} and {b} are the two players. `duel` = someone wins; `do` = done or refused together. */
export const PAIR_CHALLENGES: { kind: 'duel' | 'do'; icon: string; title: Tx; text: Tx }[] = [
  { kind: 'duel', icon: '👁️', title: ['Staring Contest', 'Concours de regard'], text: ['**{a}** and **{b}**, eyes locked, 30 cm apart. First to laugh, blink or look away loses.', '**{a}** et **{b}**, les yeux dans les yeux, à 30 cm. Le premier qui rit, cligne ou détourne le regard perd.'] },
  { kind: 'duel', icon: '🤫', title: ['Don\'t Smile', 'Interdit de sourire'], text: ['**{a}** tries to make **{b}** smile without touching. 20 seconds. Then swap.', '**{a}** doit faire sourire **{b}** sans le toucher. 20 secondes. Puis on inverse.'] },
  { kind: 'duel', icon: '✋', title: ['Hand Slap', 'Tape-main'], text: ['**{a}** and **{b}**, palms against palms. Slap the other\'s hands before they pull away. Best of 3.', '**{a}** et **{b}**, paumes contre paumes. Tape les mains de l\'autre avant qu\'il les retire. En 3 manches.'] },
  { kind: 'do', icon: '🥂', title: ['Arm in Arm', 'Bras dessus, bras dessous'], text: ['**{a}** and **{b}** link arms and drink **3 sips** together, eyes locked.', '**{a}** et **{b}** croisent les bras et boivent **3 gorgées** ensemble, les yeux dans les yeux.'] },
  { kind: 'do', icon: '💬', title: ['A Secret in the Dark', 'Un secret dans le noir'], text: ['**{a}** whispers something true about **{b}** in their ear. Nobody else hears. **{b}** decides if it counts.', '**{a}** chuchote un truc vrai sur **{b}** à son oreille. Personne d\'autre n\'entend. **{b}** décide si ça compte.'] },
  { kind: 'do', icon: '🪦', title: ['Bound Souls', 'Âmes liées'], text: ['**{a}** and **{b}** sit side by side until the next round. Whenever one drinks, the other drinks too.', '**{a}** et **{b}** s\'assoient côte à côte jusqu\'au prochain tour. Quand l\'un boit, l\'autre boit aussi.'] },
  { kind: 'do', icon: '🌹', title: ['Honest Compliment', 'Compliment sincère'], text: ['**{a}** and **{b}**, one honest compliment each, looking at each other. No jokes allowed.', '**{a}** et **{b}**, un compliment sincère chacun, en se regardant. Interdit de plaisanter.'] },
  { kind: 'do', icon: '🔄', title: ['Swap Your Poison', 'Échange de poison'], text: ['**{a}** and **{b}** swap drinks until the next round.', '**{a}** et **{b}** échangent leur verre jusqu\'au prochain tour.'] },
  { kind: 'do', icon: '👉', title: ['On Three', 'À trois'], text: ['On three, **{a}** and **{b}** point at whoever in this room they\'d rather be stuck in a haunted house with. Everyone else watches.', 'À trois, **{a}** et **{b}** pointent la personne de la pièce avec qui ils préféreraient être coincés dans une maison hantée. Les autres regardent.'] },
  { kind: 'do', icon: '💃', title: ['Danse Macabre', 'Danse macabre'], text: ['**{a}** and **{b}** slow dance for 15 seconds. The dead are watching.', '**{a}** et **{b}** dansent un slow pendant 15 secondes. Les morts regardent.'] },
]

/** Asked to one half of a pair: about "someone in this room", never naming anyone. */
export const CLOSE_TRUTHS: [string, string][] = [
  ['Who in this room has the best smile?', 'Qui dans cette pièce a le plus beau sourire ?'],
  ['Who here would you go into a haunted house with, just the two of you?', 'Avec qui ici irais-tu dans une maison hantée, seul à seul ?'],
  ['If you had to share a coffin with someone here, who?', 'Si tu devais partager un cercueil avec quelqu\'un ici, qui ?'],
  ['Has anyone here ever made you blush? Who?', 'Quelqu\'un ici t\'a déjà fait rougir ? Qui ?'],
  ['Who here would you watch horror movies with all night?', 'Avec qui ici tu regarderais des films d\'horreur toute la nuit ?'],
  ['Who here would you like to get to know better?', 'Qui ici aimerais-tu mieux connaître ?'],
  ['Who here would you save first from a zombie?', 'Qui ici sauverais-tu en premier face à un zombie ?'],
  ['Whose texts do you answer the fastest, in this room?', 'Dans cette pièce, à qui tu réponds le plus vite par message ?'],
  ['Who here gives the best hugs?', 'Qui ici fait les meilleurs câlins ?'],
  ['Who here would you dress up with in a duo costume?', 'Avec qui ici ferais-tu un déguisement en duo ?'],
]
