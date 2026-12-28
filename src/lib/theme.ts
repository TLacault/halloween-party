// One game, several skins. The rules, cards and code are written for Christmas; a theme swaps the
// words and icons of every displayed string, the card decks that don't translate (content.halloween.ts),
// and the scene's props and colours. The theme is fixed for the page's life: changing it reloads.
import { settings, persist, setSkin, type Theme } from './settings.svelte'
import { TILE_INFO, useMap } from './rules'

export const THEME: Theme = settings.theme
export const HW = THEME === 'halloween'
export const DISCO = THEME === 'disco'
useMap(DISCO ? 'disco' : 'classic')

export function setTheme(t: Theme) {
  if (t === THEME) return
  settings.theme = t
  persist()
  location.reload()
}

export const THEMES: { id: Theme; icon: string; name: [string, string] }[] = [
  { id: 'disco', icon: '🪩', name: ['New Year 80s', 'Nouvel An 80'] },
  { id: 'xmas', icon: '🎄', name: ['Christmas', 'Noël'] },
  { id: 'halloween', icon: '🎃', name: ['Halloween', 'Halloween'] },
]

/** The characters a player can be: ten disco ones, or the five slots Christmas and Halloween share. */
export const AVATARS = DISCO
  ? ['disco-afro', 'disco-diva', 'disco-dj', 'disco-skater', 'disco-king', 'disco-robot', 'disco-punk', 'disco-astro', 'disco-ball', 'disco-bottle']
  : ['character-vampire', 'character-skeleton', 'character-zombie', 'character-ghost', 'character-keeper']

/** Icons the UI shows directly (not through a translated string). */
export const I = DISCO
  ? { gift: '🎁', star: '⭐', ride: '🚗', coal: '💣', shield: '🕶️', back: '🪩' }
  : HW
  ? { gift: '🍬', star: '🎃', ride: '⚰️', coal: '🪨', shield: '🧄', back: '💀' }
  : { gift: '🎁', star: '⭐', ride: '🛷', coal: '🪨', shield: '🧦', back: '🎄' }

// Longest first: phrases before the words inside them. French gender is kept (cadeau → bonbon, étoile → citrouille…).
const HALLOWEEN: [RegExp | string, string][] = [
  // whole phrases
  ['Douce nuit', 'Nuit noire'], ['Silent Night', 'Dead of Night'], ['Dernière heure', 'Heure des sorcières'], ['Last hour', 'Witching hour'],
  ['Le Traîneau de Minuit', 'La Crypte de Minuit'], ['Midnight Sleigh', 'Midnight Crypt'],
  ['du Père Noël', 'de Dracula'], ['au Père Noël', 'à Dracula'], ['le Père Noël', 'Dracula'], ['Père Noël secret', 'Dracula secret'], ['Père Noël', 'Dracula'],
  ['Marché de Noël', 'Marché des sorcières'], ['Christmas Market', 'Witch Market'], ['Joyeux Noël', 'Joyeux Halloween'], ['Merry Christmas', 'Happy Halloween'],
  ['esprit de Noël', 'esprit d\'Halloween'], ['de Noël', 'd\'Halloween'], ['Noël', 'Halloween'], ['Christmas Eve', 'Witching Night'], ['Christmas', 'Halloween'],
  ['Pôle Nord', 'cimetière'], ['North Pole', 'graveyard'],
  ['Rennes dopés', 'Chauves-souris dopées'], ['Turbo Reindeer', 'Turbo Bats'], ['Robin des Neiges', 'Robin des Morts'], ['Robin Hood of the Snow', 'Robin Hood of the Dead'],
  ['Miroir de glace', 'Miroir maudit'], ['Ice Mirror', 'Cursed Mirror'], ['Le péage du Pôle', 'Le péage ancien'],
  ['La hotte surprise', 'Le cercueil surprise'], ['dans la hotte', 'dans le cercueil'], ['in the sack', 'in the coffin'], ["Santa's Sack", 'Surprise Coffin'],
  ['Fièvre du vin chaud', 'Lune de sang'], ['Mulled Wine Fever', 'Blood Moon'], ['Un petit vin chaud', 'Un petit goût de sang'],
  ['vin chaud', 'potion'], ['Vin chaud', 'Potion'], ['Mulled Wine', 'Witch\'s Brew'], ['mulled wine', 'witch\'s brew'],
  ['Aurore boréale', 'Feux follets'], ['aurores boréales', 'feux follets'], ['Northern Lights', 'Will-o\'-the-wisps'], ['northern lights', 'will-o\'-the-wisps'],
  ['Chaussette blindée', 'Collier d\'ail'], ['Armoured Stocking', 'Garlic Necklace'], ['Chaussette bien remplie', 'Sac bien rempli'], ['Full Stocking', 'Full Bag'],
  ['chaussette', 'ail'], ['Chaussette', 'Ail'], ['stocking', 'garlic'], ['Stocking', 'Garlic'],
  ['Duel de boules de neige', 'Duel de sorts'], ['Snowball Duel', 'Spell Duel'], ['bataille de boules de neige', 'bataille de sorts'], ['snowball fight', 'spell fight'],
  ['boules de neige', 'sorts'], ['boule de neige', 'sort'], ['bonhomme de neige', 'fantôme'], [/\bsnowballs\b/g, 'spells'], [/\bsnowball\b/gi, 'spell'], ['snowman', 'ghost'],
  ['Liste des vilains', 'Liste noire'], ['liste des vilains', 'liste noire'], ['Naughty List', 'Black List'], ['naughty list', 'black list'],
  ['Veillée', 'Sabbat'], ['veillée', 'sabbat'], ['Mistletoe', 'Spider Web'], ['mistletoe', 'spider web'], [/\bGui\b/g, 'Toile d\'araignée'], [/\b(s|S)ous le gui\b/g, '$1ous la toile'],
  ['Mauvaise cheminée', 'Mauvaise tombe'], ['Clé de cheminée', 'Clé de crypte'], ['Chimney Key', 'Crypt Key'], ['la cheminée', 'la tombe'], ['Cheminée', 'Tombe'], ['cheminée', 'tombe'], ['Chimney', 'Grave'], ['chimney', 'grave'],
  ['Pétard surprise', 'Fiole de poison'], ['Christmas Cracker', 'Poison Vial'], ['Grelot doré', 'Cloche du glas'], ['Golden Bell', 'Death Knell'], ['Gant de Kramptus', 'Griffe de Dracula'],
  ['Abats le sapin', 'Coupe la corde'], ['Chop the Tree', 'Cut the Rope'], ['du sapin', 'du chaudron'], ['the tree', 'the cauldron'], ['sapin', 'chaudron'],
  ['Emballage express', 'Fabrique de momies'], ['Express Wrapping', 'Mummy Factory'], ['emballer le cadeau', 'emballer la momie'], ['wrap the present', 'wrap the mummy'],
  ['Les grelots', 'Les cloches'], ['Jingle Bells', 'Death Bells'], ['grelots', 'cloches'],
  ['blizzard', 'brouillard'], ['Blizzard', 'Brouillard'], ['Avalanche', 'Glissement de tombes'],
  // words
  ['traîneaux', 'corbillards'], ['traîneau', 'corbillard'], ['Traîneau', 'Corbillard'], [/\bsleighs\b/g, 'hearses'], [/\bsleigh\b/g, 'hearse'], [/\bSleigh\b/g, 'Hearse'],
  ['Cadeaux', 'Bonbons'], ['cadeaux', 'bonbons'], ['Cadeau', 'Bonbon'], ['cadeau', 'bonbon'],
  [/\bgifts\b/g, 'candies'], [/\bgift\b/g, 'candy'], [/\bGifts\b/g, 'Candies'], [/\bGift\b/g, 'Candy'], [/\bpresents\b/g, 'treats'], [/\bpresent\b/g, 'treat'],
  ['L\'étoile', 'La citrouille'], ['l\'étoile', 'la citrouille'], ['d\'étoile', 'de citrouille'], ['Étoiles', 'Citrouilles'], ['étoiles', 'citrouilles'], ['Étoile', 'Citrouille'], ['étoile', 'citrouille'],
  [/\bstars\b/g, 'pumpkins'], [/\bstar\b/g, 'pumpkin'], [/\bStars\b/g, 'Pumpkins'], [/\bStar\b/g, 'Pumpkin'],
  ['Kramptus', 'Dracula'], [/\bSanta's\b/g, 'Dracula\'s'], [/\bSanta\b/g, 'Dracula'],
  ['lutins', 'diablotins'], ['lutin', 'diablotin'], ['Lutin', 'Diablotin'], [/\belves\b/g, 'imps'], [/\belf\b/g, 'imp'], [/\bElf\b/g, 'Imp'],
  ['rennes', 'chauves-souris'], ['renne', 'chauve-souris'], ['Rennes', 'Chauves-souris'], [/\breindeer\b/g, 'bats'], [/\bReindeer\b/g, 'Bat'],
  // icons
  ['🎁', '🍬'], ['⭐', '🎃'], ['🛷', '⚰️'], ['🎄', '🎃'], ['🦌', '🦇'], ['☃️', '👻'], ['❄️', '🔮'], ['🧦', '🧄'], ['🎅', '🧛'], ['🌨️', '🌫️'], ['🧝', '😈'],
  ['🍷', '🩸'], ['🌿', '🕸️'], ['🧱', '🪦'], ['🏔️', '🪦'], ['🌌', '🧚'], ['🔔', '🔔'], ['🧨', '🧪'], ['🧤', '🦇'], ['🗝️', '🗝️'],
]

function skinFor(map: [RegExp | string, string][]) {
  const rules = map.map(([a, b]) => [typeof a === 'string' ? new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : a, b] as const)
  return (s: string) => rules.reduce((acc, [a, b]) => acc.replace(a, b), s)
}

// New Year: the same trick, from Christmas to the 80s disco.
const NEWYEAR: [RegExp | string, string][] = [
  ['Le Traîneau de Minuit', 'La Dernière Danse'], ['Midnight Sleigh', 'The Last Dance'],
]

if (HW || DISCO) {
  const skin = skinFor(HW ? HALLOWEEN : NEWYEAR)
  setSkin(skin)
  for (const t of Object.values(TILE_INFO)) t.icon = skin(t.icon)
  document.documentElement.dataset.theme = THEME
}
document.title = DISCO ? 'La Dernière Danse' : HW ? 'La Crypte de Minuit' : 'Le Traîneau de Minuit'
