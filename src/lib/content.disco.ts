// New Year: cards that only make sense in a club, all played sitting down. Everything else in content.ts is reskinned by NEWYEAR (skins.ts).
import * as C from './content'
import { rand, type Card } from './content'
import { tr as t } from './settings.svelte'

const PUNCH: Card[] = [
  {
    title: ['The DJ Takes Requests', 'Le DJ prend les demandes'], icon: '🎧', tone: 'party', text: ['In turn, starting with you, **name a song from the 2020s.** No repeats, no "wait, wait". The first to run dry drinks 4 sips.', 'Chacun son tour, en commençant par toi, **cite une chanson sortie depuis 2020.** Pas deux fois la même, pas de « attends, attends ». Qui sèche boit 4 gorgées.'],
    run: async (c) => c.drink(await c.pick(t(['The DJ Takes Requests', 'Le DJ prend les demandes']), t(['Who ran dry?', 'Qui a séché ?']), '🎧'), 4),
  },
  {
    title: ['Practice Countdown', 'Répétition générale'], icon: '🕛', tone: 'party', text: ['**Count down from 10 to 0 together**, one number each, in no agreed order. Two voices at once and it\'s lost.', '**Comptez de 10 à 0 tous ensemble**, un chiffre chacun, sans vous concerter. Deux voix en même temps, c\'est perdu.'],
    choice: [['Zero! +3 gifts each', 'Zéro ! +3 cadeaux chacun'], ['Lost: 2 sips each', 'Raté : 2 gorgées chacun']], run: (c, b) => (b === 'A' ? c.gifts(c.game.players, 3) : c.drink(c.game.players, 2)),
  },
  {
    title: ['One for You, One for Me', 'Je t\'offre un verre ?'], icon: '🍹', tone: 'good', text: ['Bring someone to the bar. **You both drink 2 sips and get 4 gifts.**', 'Emmène quelqu\'un au bar. **Vous buvez 2 gorgées et gagnez 4 cadeaux chacun.**'],
    run: async (c) => {
      const p = await c.pick(t(['One for You, One for Me', 'Je t\'offre un verre ?']), t(['Who comes with you?', 'Tu emmènes qui ?']), '🍹', [c.me.id])
      c.drink([c.me, p], 2)
      c.gifts([c.me, p], 4)
    },
  },
  {
    title: ['The Bill, Please', 'L\'addition, s\'il vous plaît'], icon: '📄', tone: 'scary', text: ['**Someone pays for the table.** The coin decides.\nHeads: you drink 4 sips. Tails: everyone else drinks 1.', '**Il faut bien que quelqu\'un paie.** La pièce décide.\nFace : tu bois 4 gorgées. Pile : tous les autres en boivent 1.'],
    run: async (c) => ((await c.coin(t(['The Bill, Please', 'L\'addition, s\'il vous plaît']))) ? c.drink(c.me, 4) : c.drink(c.others, 1)),
  },
  {
    title: ['Designated Driver', 'Capitaine de soirée'], icon: '🔑', tone: 'good', text: ['Pick your driver for tonight. **They get a glass of water and 4 gifts**, you drink 3 sips for them.', 'Choisis ton capitaine de soirée. **Un verre d\'eau et 4 cadeaux pour cette personne**, 3 gorgées pour toi.'],
    run: async (c) => {
      const p = await c.pick(t(['Designated Driver', 'Capitaine de soirée']), t(['Who drives you home?', 'Qui te ramène ?']), '🔑', [c.me.id])
      c.gifts(p, 4)
      c.drink(c.me, 3)
    },
  },
  {
    title: ['Lost in the Crowd', 'T\'es où ?'], icon: '📱', tone: 'party', text: ['**Everyone with more than 50 unread messages** drinks 2 sips. More than 200: 4.', '**Plus de 50 messages non lus ?** 2 gorgées. Plus de 200 ? 4 gorgées.'],
    run: () => {},
  },
]

const KRAMPUS: Card[] = [
  {
    title: ['Wrong Coat', 'Mauvais manteau'], icon: '🧥', tone: 'good', text: ['The cloakroom gives you someone else\'s coat. **Steal 4 gifts** from a random player.', 'Au vestiaire, on te rend le manteau de quelqu\'un d\'autre. **Vole 4 cadeaux** à une personne au hasard.'],
    run: (c) => { if (c.others.length) c.steal(rand(c.others), c.me, 4) },
  },
  {
    title: ['On the List?', 'T\'es sur la liste ?'], icon: '📜', tone: 'neutral', text: ['Gino checks his list with the d20.\n**11 or more**: VIP, you get an item. **10 or less**: 3 sips on the pavement.', 'Gino vérifie sa liste au d20.\n**11 ou plus** : VIP, tu gagnes un objet. **10 ou moins** : 3 gorgées sur le trottoir.'],
    run: async (c) => ((await c.d20(t(['On the List?', 'T\'es sur la liste ?']))) >= 11 ? c.give(c.me, rand(['glove', 'bell', 'compass', 'stocking', 'cracker'] as const)) : c.drink(c.me, 3)),
  },
  {
    title: ['Last Orders', 'Dernière commande'], icon: '🍸', tone: 'party', text: ['Challenge someone at the bar: **fastest thumbs win 5 gifts** from the other.', 'Défie quelqu\'un au comptoir : **les pouces les plus rapides volent 5 cadeaux** à l\'autre.'],
    run: async (c) => {
      const p = await c.pick(t(['Last Orders', 'Dernière commande']), t(['Who do you challenge?', 'Tu défies qui ?']), '🍸', [c.me.id])
      ;(await c.versus(p, 'mash')) ? c.steal(p, c.me, 5) : c.steal(c.me, p, 5)
    },
  },
  { title: ['One More Song!', 'Allez, la dernière !'], icon: '🔁', tone: 'party', text: ['Nobody wants to go home. **Move 2 more tiles**, and everyone drinks 1 sip.', 'Personne ne veut rentrer. **Avance encore de 2 cases**, et tout le monde boit 1 gorgée.'], run: (c) => { c.drink(c.game.players, 1); return c.move(2) } },
]

/** Called once at startup when the theme is New Year (main.ts). */
export function applyDisco() {
  C.PUNCH.push(...PUNCH)
  C.KRAMPUS.push(...KRAMPUS)
  C.CATEGORIES.push(['Terrible pickup lines', 'Phrases de drague nulles'], ['Things in a club', 'Trucs qu\'on trouve en boîte'], ['Haircuts', 'Coupes de cheveux'], ['TikTok trends', 'Trends TikTok'])
  C.MINIGAMES.mash.icon = '🍾'
  C.MINIGAMES.bells.icon = '💡'
}
