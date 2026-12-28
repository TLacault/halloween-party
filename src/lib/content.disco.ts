// New Year: cards that only make sense in a club. Everything else in content.ts is reskinned by NEWYEAR (skins.ts).
import * as C from './content'
import { rand, type Card } from './content'
import { tr as t } from './settings.svelte'

const PUNCH: Card[] = [
  {
    title: ['Moonwalk', 'Moonwalk'], icon: '🕺', tone: 'party', text: ['**Moonwalk to the nearest wall.** The table is the jury.', '**Fais le moonwalk jusqu\'au mur le plus proche.** La table est le jury.'],
    choice: [['Smooth: hand out 4', 'Ça glisse : distribue 4'], ['Not at all: drink 4', 'Pas du tout : bois 4']], run: (c, b) => (b === 'A' ? c.handOut(4) : c.drink(c.me, 4)),
  },
  {
    title: ['Air Guitar', 'Air guitar'], icon: '🎸', tone: 'party', text: ['**Ten seconds of solo**, on your knees if needed.\nStanding ovation: +5 gifts. Boos: drink 3.', '**Dix secondes de solo**, à genoux s\'il le faut.\nOvation : +5 cadeaux. Sifflets : bois 3.'],
    choice: [['Ovation', 'Ovation'], ['Boos', 'Sifflets']], run: (c, b) => (b === 'A' ? c.gifts(c.me, 5) : c.drink(c.me, 3)),
  },
  {
    title: ['The DJ Takes Requests', 'Le DJ prend les demandes'], icon: '🎧', tone: 'party', text: ['One after the other, **name an \'80s song.** No repeats, no "wait, wait". The first to dry up drinks 4.', 'Chacun son tour, **cite une chanson des années 80.** Pas deux fois la même, pas de « attends, attends ». Le premier à sec boit 4.'],
    run: async (c) => c.drink(await c.pick(t(['The DJ Takes Requests', 'Le DJ prend les demandes']), t(['Who dried up?', 'Qui est à sec ?']), '🎧'), 4),
  },
  {
    title: ['Practice Countdown', 'Répétition du décompte'], icon: '🕛', tone: 'party', text: ['**Count from 10 to 0 together**, one number each, in no agreed order. Two voices at once: it\'s lost.', '**Comptez de 10 à 0 ensemble**, un nombre chacun, sans vous mettre d\'accord. Deux voix en même temps : c\'est perdu.'],
    choice: [['Zero! +3 gifts each', 'Zéro ! +3 cadeaux chacun'], ['Lost: 2 sips each', 'Perdu : 2 gorgées chacun']], run: (c, b) => (b === 'A' ? c.gifts(c.game.players, 3) : c.drink(c.game.players, 2)),
  },
  {
    title: ['The Slow', 'Le quart d\'heure américain'], icon: '💿', tone: 'good', text: ['The lights go down and it\'s your call. **Pick someone: you both drink 2 and get 4 gifts.**', 'La lumière baisse et c\'est toi qui invites. **Choisis quelqu\'un : vous buvez 2 gorgées et gagnez 4 cadeaux chacun.**'],
    run: async (c) => {
      const p = await c.pick(t(['The Slow', 'Le quart d\'heure américain']), t(['Who do you invite?', 'Qui invites-tu ?']), '💿', [c.me.id])
      c.drink([c.me, p], 2)
      c.gifts([c.me, p], 4)
    },
  },
]

const KRAMPUS: Card[] = [
  {
    title: ['Wrong Coat', 'Mauvais manteau'], icon: '🧥', tone: 'good', text: ['The cloakroom hands you someone else\'s coat. **Steal 4 gifts** from the pockets of a random player.', 'Le vestiaire te rend le manteau d\'un autre. **Vole 4 cadeaux** dans les poches de quelqu\'un au hasard.'],
    run: (c) => { if (c.others.length) c.steal(rand(c.others), c.me, 4) },
  },
  {
    title: ['On the List?', 'Sur la liste ?'], icon: '📜', tone: 'neutral', text: ['Gino checks his list on the d20.\n**11+**: VIP, you get an item. **10 or less**: 3 sips on the pavement.', 'Gino vérifie sa liste au d20.\n**11+** : VIP, tu gagnes un objet. **10 ou moins** : 3 gorgées sur le trottoir.'],
    run: async (c) => ((await c.d20(t(['On the list?', 'Sur la liste ?']))) >= 11 ? c.give(c.me, rand(['glove', 'bell', 'compass', 'stocking', 'cracker'] as const)) : c.drink(c.me, 3)),
  },
  {
    title: ['Flash Mob', 'Flash mob'], icon: '💃', tone: 'party', text: ['**Strike a disco pose. Everyone copies it.** The last one gives you 4 gifts.', '**Prends une pose disco. Tout le monde t\'imite.** Le dernier te donne 4 cadeaux.'],
    run: async (c) => c.steal(await c.pick(t(['Flash Mob', 'Flash mob']), t(['Who was last?', 'Qui était dernier ?']), '💃', [c.me.id]), c.me, 4),
  },
  { title: ['One More Song!', 'Une autre ! Une autre !'], icon: '🔁', tone: 'party', text: ['Nobody wants to go home. **The car rolls 2 more tiles** and everyone drinks 1.', 'Personne ne veut rentrer. **Le bolide avance encore de 2 cases** et tout le monde boit 1.'], run: (c) => { c.drink(c.game.players, 1); return c.move(2) } },
]

/** Called once at startup when the theme is New Year (main.ts). */
export function applyDisco() {
  C.PUNCH.push(...PUNCH)
  C.KRAMPUS.push(...KRAMPUS)
  C.CATEGORIES.push(['Dance floor pickup lines', 'Phrases de drague en boîte'], ['Things in a disco', 'Choses dans une boîte de nuit'], ['Hairstyles', 'Coupes de cheveux'], ['One-hit wonders', 'Chanteurs d\'un seul tube'])
  C.MINIGAMES.mash.icon = '🍾'
  C.MINIGAMES.bells.icon = '💡'
}
