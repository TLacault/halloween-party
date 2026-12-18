// Halloween: the card decks and lines that a word swap can't turn spooky (drinking cards, truth or dare,
// the narrator, minigame names). Most of it comes from Midnight Crypt (git tag halloween-v1).
// Everything else in content.ts is reskinned by theme.ts's vocabulary.
import * as C from './content'
import { rand, randInt, type Card, type Ctx, type Minigame } from './content'
import { tr, type Tx } from './settings.svelte'

const t = tr
const neighbours = (c: Ctx) => {
  const ps = c.game.players
  const i = ps.indexOf(c.me)
  return [...new Set([ps[(i - 1 + ps.length) % ps.length], ps[(i + 1) % ps.length]])].filter((p) => p !== c.me)
}
void randInt

// ─── Blood tiles (the Mulled Wine tiles of Christmas) ────────────────────────
const PUNCH: Card[] = [
  { title: ['A Little Taste', 'Un petit goût de sang'], icon: '🩸', text: ['The crypt is thirsty. **Drink 2 sips.**', 'La crypte a soif. **Bois 2 gorgées.**'], tone: 'bad', run: (c) => c.drink(c.me, 2) },
  { title: ['Open Wound', 'Plaie ouverte'], icon: '🗡️', text: ['Something cut you on the way here. **Drink 4 sips.**', 'Quelque chose t\'a griffé en chemin. **Bois 4 gorgées.**'], tone: 'bad', run: (c) => c.drink(c.me, 4) },
  {
    title: ['Deal With the Devil', 'Pacte avec le Diable'], icon: '😈', tone: 'scary',
    text: ['**A**: take a shot and get +8 candies.\n**B**: drink 3 sips and get nothing.', '**A** : un shot et +8 bonbons.\n**B** : 3 gorgées et rien du tout.'],
    choice: [['Shot + 8 candies', 'Shot + 8 bonbons'], ['3 sips', '3 gorgées']], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'shot'), c.gifts(c.me, 8)) : c.drink(c.me, 3)),
  },
  {
    title: ['Waterfall of Blood', 'Cascade de sang'], icon: '🌊', tone: 'party',
    text: ['Everyone starts drinking with you. **Nobody stops until the person before them stops.** You start, you stop first.', 'Tout le monde boit en même temps que toi. **Personne ne s\'arrête avant que la personne d\'avant s\'arrête.** Tu commences, tu t\'arrêtes en premier.'],
    run: (c) => c.drink(c.game.players, 'waterfall'),
  },
  {
    title: ['Vampire Bite', 'Morsure de vampire'], icon: '🧛', tone: 'scary', text: ['Pick a neck. **They drink 3 sips, you steal 3 candies.**', 'Choisis un cou. **Il boit 3 gorgées, tu lui voles 3 bonbons.**'],
    run: async (c) => {
      const p = await c.pick(t(['Vampire Bite', 'Morsure de vampire']), t(['Whose neck?', 'Quel cou ?']), '🧛', [c.me.id])
      c.drink(p, 3)
      c.steal(p, c.me, 3)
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
    title: ['Pour One for the Rich', 'Une tournée pour le riche'], icon: '💀', tone: 'neutral', text: ['The player with the **most candies** drinks 3 sips. Being rich is a curse.', 'Le joueur avec **le plus de bonbons** boit 3 gorgées. La richesse est une malédiction.'],
    run: (c) => c.drink([...c.game.players].sort((a, b) => b.gifts - a.gifts)[0], 3),
  },
  {
    title: ['Tax the Living', 'Impôt sur les vivants'], icon: '⚖️', tone: 'good', text: ['Everyone with **more candies than you** drinks 2 sips.', 'Tous ceux qui ont **plus de bonbons que toi** boivent 2 gorgées.'],
    run: (c) => c.drink(c.others.filter((p) => p.gifts > c.me.gifts), 2),
  },
  {
    title: ['Generous Ghost', 'Fantôme généreux'], icon: '🎁', tone: 'good', text: ['**Hand out 5 sips** however you like. Split them or dump them all on one person.', '**Distribue 5 gorgées** comme tu veux. Partage-les ou balance tout sur une seule personne.'],
    run: (c) => c.handOut(5),
  },
  { title: ['Thirsty Neighbours', 'Voisins assoiffés'], icon: '🏚️', tone: 'bad', text: ['**You and the players on both sides of you** drink 2 sips.', '**Toi et tes deux voisins** buvez 2 gorgées.'], run: (c) => c.drink([c.me, ...neighbours(c)], 2) },
  {
    title: ['Coffin Roulette', 'Roulette des cercueils'], icon: '⚰️', tone: 'scary', text: ['Two coffins. One holds **+6 candies**, the other a **shot**. Choose.', 'Deux cercueils. L\'un cache **+6 bonbons**, l\'autre un **shot**. Choisis.'],
    choice: [['Left coffin', 'Cercueil de gauche'], ['Right coffin', 'Cercueil de droite']],
    run: async (c) => {
      if (Math.random() < 0.5) return c.announce({ title: t(['Candy!', 'Bonbons !']), body: t(['+6 candies. The coffin was kind.', '+6 bonbons. Le cercueil a été gentil.']), icon: '🍬', tone: 'good' }).then(() => c.gifts(c.me, 6))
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
    title: ['Bottoms Up, Mortal', 'Cul sec, mortel'], icon: '🍺', tone: 'bad', text: ['The Undertaker demands it. **Finish your drink.**\nOr pay 10 candies to buy your way out.', 'Le Fossoyeur l\'exige. **Finis ton verre.**\nOu paie 10 bonbons pour t\'en sortir.'],
    choice: [['Bottoms up', 'Cul sec'], ['Pay 10 candies', 'Payer 10 bonbons']], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'bottoms'), c.gifts(c.me, 3)) : c.gifts(c.me, -10)),
  },
  {
    title: ['Two Truths and a Shot', 'Deux vérités et un shot'], icon: '🤥', tone: 'party',
    text: ['Say 2 truths and 1 lie about yourself. The table votes. **If they find the lie, you drink 3. If not, they all drink 2.**', 'Dis 2 vérités et 1 mensonge sur toi. La table vote. **S\'ils trouvent le mensonge, tu bois 3. Sinon, ils boivent tous 2.**'],
    choice: [['They found it', 'Ils ont trouvé'], ['They got fooled', 'Ils se sont fait avoir']], run: (c, b) => (b === 'A' ? c.drink(c.me, 3) : c.drink(c.others, 2)),
  },
]

const CATEGORIES: [string, string][] = [
  ['Horror movies', 'Films d\'horreur'], ['Horror movie villains', 'Méchants de films d\'horreur'], ['Things in a graveyard', 'Choses dans un cimetière'],
  ['Halloween costumes', 'Déguisements d\'Halloween'], ['Cocktails', 'Cocktails'], ['Words that rhyme with "tomb"', 'Mots qui riment avec « tombe »'],
  ['Pokémon', 'Pokémon'], ['Footballers', 'Footballeurs'], ['Rappers', 'Rappeurs'], ['Netflix series', 'Séries Netflix'], ['Disney villains', 'Méchants Disney'],
  ['Beer brands', 'Marques de bière'], ['Excuses for being late', 'Excuses pour être en retard'], ['Things in a witch\'s kitchen', 'Choses dans la cuisine d\'une sorcière'],
  ['Words starting with Z', 'Mots qui commencent par Z'], ['Ways to die in a horror movie', 'Façons de mourir dans un film d\'horreur'], ['Video games', 'Jeux vidéo'],
  ['Car brands', 'Marques de voiture'], ['Things that are orange', 'Choses orange'], ['Fast-food chains', 'Chaînes de fast-food'], ['Countries in Europe', 'Pays d\'Europe'],
  ['Cheeses', 'Fromages'], ['Dating app red flags', 'Red flags sur Tinder'], ['Board games', 'Jeux de société'], ['French singers', 'Chanteurs français'],
]

// ─── Narrator: Dracula ───────────────────────────────────────────────────────
const L = (lines: [string, string][]) => (name = '') => tr(rand(lines)).replaceAll('{n}', name)
const say: typeof C.say = {
  turn: L([
    ['{n}. The dead are watching. Drive.', '{n}. Les morts te regardent. Conduis.'],
    ['Your turn at the wheel, {n}. Try not to die.', 'À toi le volant, {n}. Essaie de ne pas mourir.'],
    ['{n}, the graveyard is hungry.', '{n}, le cimetière a faim.'],
    ['Ah, {n}. My favourite victim.', 'Ah, {n}. Ma victime préférée.'],
    ['{n}. Roll the bones.', '{n}. Lance les os.'],
    ['The clock ticks, {n}. Drive.', 'L\'horloge tourne, {n}. Conduis.'],
    ['{n}, your neck looks delicious tonight.', '{n}, ton cou a l\'air délicieux ce soir.'],
  ]),
  gift: L([['Sweet. Enjoy it while you can, {n}.', 'Sucré. Profites-en tant que tu peux, {n}.'], ['Candy for {n}. How disappointing.', 'Des bonbons pour {n}. Quelle déception.']]),
  punch: L([['Blood is owed, {n}.', 'Tu dois du sang, {n}.'], ['Drink, {n}. Drink for the dead.', 'Bois, {n}. Bois pour les morts.'], ['The crypt is thirsty, {n}.', 'La crypte a soif, {n}.']]),
  krampus: L([['Draw a card, {n}. Dracula decides.', 'Tire une carte, {n}. Dracula décide.'], ['The cards whisper your name, {n}.', 'Les cartes murmurent ton nom, {n}.']]),
  chimney: L([['The grave swallows us, {n}.', 'La tombe nous avale, {n}.'], ['Where are we going, {n}? Nobody knows.', 'On va où, {n} ? Personne ne sait.']]),
  naughty: L([['{n} is on the black list. Roll for your life.', '{n} est sur la liste noire. Lance pour ta vie.'], ['The door slams shut behind {n}.', 'La porte claque derrière {n}.']]),
  party: L([['Everyone. Gather around. The haunting begins.', 'Approchez tous. La hantise commence.'], ['The spirits want all of you.', 'Les esprits vous veulent tous.']]),
  mistletoe: L([['Caught in the web, {n}. Confess.', 'Pris dans la toile, {n}. Confesse-toi.'], ['Truth, or dare, {n}. Choose wisely.', 'Action ou vérité, {n}. Choisis bien.']]),
  shop: L([['The witches are selling, {n}. Spend.', 'Les sorcières vendent, {n}. Dépense.']]),
  chicken: L([['Coward. Drink.', 'Lâche. Bois.'], ['Pathetic, {n}. Drink your shame.', 'Pathétique, {n}. Bois ta honte.'], ['The dead are laughing at you, {n}.', 'Les morts se moquent de toi, {n}.']]),
  win: L([['{n} wins. The dead are impressed.', '{n} gagne. Les morts sont impressionnés.'], ['Victory for {n}.', 'Victoire pour {n}.']]),
  lose: L([['{n} loses. Drink.', '{n} perd. Bois.'], ['Too slow, {n}. Drink.', 'Trop lent, {n}. Bois.']]),
  lap: L([['The hearse passes the gate. Five candies for {n}.', 'Le corbillard passe la grille. Cinq bonbons pour {n}.']]),
  six: L([['Six. Somebody cursed is drinking.', 'Six. Un maudit va boire.']]),
  star: L([['The golden pumpkin, {n}. Will you pay?', 'La citrouille d\'or, {n}. Tu paies ?']]),
  coal: L([['Coal for {n}. The dead don\'t like you.', 'Du charbon pour {n}. Les morts t\'aiment pas.']]),
  steal: L([['Thief. I like it.', 'Voleur. J\'aime ça.']]),
}

const EVENT_INTRO: typeof C.EVENT_INTRO = {
  mulled: ['The Blood Moon rises. Every sip counts double.', 'La Lune de Sang se lève. Chaque gorgée compte double.'],
  blizzard: ['The fog rolls in. You can\'t see a thing.', 'Le brouillard tombe. On n\'y voit plus rien.'],
  aurora: ['The will-o\'-the-wisps dance. The dead want to party.', 'Les feux follets dansent. Les morts veulent faire la fête.'],
  avalanche: ['The graves open! Hold on to the hearse.', 'Les tombes s\'ouvrent ! Accrochez-vous au corbillard.'],
  tax: ['Dracula collects his tax.', 'Dracula vient collecter son impôt.'],
  never: ['Confess, all of you. Never have I ever.', 'Confessez-vous, tous. Je n\'ai jamais.'],
  midnight: ['It is the witching hour. Every candy is worth double. This is the end.', 'C\'est l\'heure des sorcières. Chaque bonbon vaut double. C\'est la fin.'],
  santa: ['Trick or treat. Everyone gives to the player on their left.', 'Un bonbon ou un sort. Chacun donne au joueur à sa gauche.'],
}

const MINIGAMES: Record<Minigame, { icon: string; title: Tx; text: Tx }> = {
  mash: { icon: '🧻', title: ['Mummy Factory', 'Fabrique de momies'], text: ['**Tap the mummy** as fast as you can to wrap it. 5 seconds. Most wraps wins.', '**Tape sur la momie** le plus vite possible pour l\'emballer. 5 secondes. Le plus de bandages gagne.'] },
  alt: { icon: '🦇', title: ['Bat Sprint', 'Sprint de chauves-souris'], text: ['**Left, right, left, right…** with both thumbs for 6 seconds. The wrong side makes the bat crash.', '**Gauche, droite, gauche, droite…** avec les deux pouces pendant 6 secondes. Le mauvais côté fait tomber la chauve-souris.'] },
  blind: { icon: '🕛', title: ['Midnight Sharp', 'Minuit pile'], text: ['A clock counts to **10 seconds**, then hides. **Tap at exactly 10.00.** Closest wins.', 'Une horloge compte jusqu\'à **10 secondes**, puis disparaît. **Tape à 10,00 pile.** Le plus proche gagne.'] },
  axe: { icon: '🪓', title: ['The Pendulum', 'Le pendule'], text: ['The blade swings on your phone. **Tap to stop it dead centre.**', 'La lame balance sur ton téléphone. **Tape pour l\'arrêter pile au centre.**'] },
  snowball: { icon: '👻', title: ['Ghost Quick Draw', 'Dégaine sur le fantôme'], text: ['When the ghost appears on your phone, **tap as fast as you can.** Too early = penalty.', 'Quand le fantôme apparaît sur ton téléphone, **tape le plus vite possible.** Trop tôt = pénalité.'] },
  bells: { icon: '🔔', title: ['Séance', 'Séance'], text: ['Watch the spirits knock on your phone. **Repeat the order.** Longest chain wins.', 'Regarde les esprits frapper sur ton téléphone. **Répète l\'ordre.** La plus longue suite gagne.'] },
  guess: { icon: '⚰️', title: ['Higher or Lower', 'Plus ou moins'], text: ['Is the next card **higher or lower**? Longest streak wins.', 'La carte suivante est **plus haute ou plus basse** ? La plus longue série gagne.'] },
}

const ICONS: Partial<Record<keyof typeof C.ITEMS, string>> = { glove: '🦇', stocking: '🧄', cracker: '🧪', compass: '🔮' }

const swap = <T,>(a: T[], b: T[]) => a.splice(0, a.length, ...b)
/** Called once at startup when the theme is Halloween (main.ts). */
export function applyHalloween() {
  const onScreen = C.PUNCH.filter((c) => (c.title as [string, string])[0] === 'Coin of Fate' || (c.title as [string, string])[0] === 'D20 of Kramptus')
  swap(C.PUNCH, [...PUNCH, ...onScreen])
  swap(C.CATEGORIES, CATEGORIES)
  Object.assign(C.say, say)
  Object.assign(C.EVENT_INTRO, EVENT_INTRO)
  Object.assign(C.MINIGAMES, MINIGAMES)
  for (const [k, icon] of Object.entries(ICONS)) C.ITEMS[k as keyof typeof C.ITEMS].icon = icon!
}
