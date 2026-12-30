// The words each theme swaps in every displayed string (applied by theme.ts). Plain data, so scripts/skin.mjs can check it.
// Longest first: phrases before the words inside them. French gender is kept (cadeau → bonbon, étoile → citrouille…).
export const HALLOWEEN: [RegExp | string, string][] = [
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
  ['Tempête de neige', 'Brouillard'], ['TEMPÊTE DE NEIGE', 'BROUILLARD'], ['blizzard', 'fog'], ['Blizzard', 'Fog'], ['BLIZZARD', 'FOG'], ['Avalanche', 'Glissement de tombes'],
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

export function skinFor(map: [RegExp | string, string][]) {
  const rules = map.map(([a, b]) => [typeof a === 'string' ? new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : a, b] as const)
  return (s: string) => rules.reduce((acc, [a, b]) => acc.replace(a, b), s)
}

// New Year: the same trick, from Christmas to a club on New Year's Eve. Kramptus is Gino, the bouncer; the sleigh is a car
// ("bolide", to stay masculine).
export const NEWYEAR: [RegExp | string, string][] = [
  ['Hot chocolate by the fire.', 'A stamp on the hand, a glass in the other.'], ['Un chocolat chaud au coin du feu.', 'Un tampon sur la main, un verre dans l\'autre.'],
  // cards, events and phone games whose picture doesn't survive a word swap
  ['A Little Mulled Wine', 'A Little Bubbly'], ['Un petit vin chaud', 'Une petite coupe'], ['It\'s cold out.', 'It\'s hot in here.'], ['Il fait froid dehors.', 'Il fait chaud ici.'],
  ['Tongue on the Pole', 'Dared You'], ['La langue collée au poteau', 'Cap ou pas cap'],
  ['You licked a frozen lamppost. Again. **Drink 4 sips** to unstick it.', 'Dared to lick the mirror ball? You did it. **Drink 4 sips** to rinse.'],
  ['Tu as encore léché un lampadaire gelé. **Bois 4 gorgées** pour te décoller.', 'Cap de lécher la boule à facettes ? Tu l\'as fait. **Bois 4 gorgées** pour rincer.'],
  ['Matching Ugly Sweaters', 'Matching Outfits'], ['Pulls moches assortis', 'Tenues assorties'], ['🧶', '🔗'],
  ['The Yule Log Burns', 'The Fuse Burns'], ['La bûche brûle', 'La mèche brûle'], ['while the log burns', 'while the fuse burns'], ['la bûche brûle', 'la mèche brûle'], ['🪵', '🧨'],
  ['Generous Elf', 'Open Bar'], ['Lutin généreux', 'Open bar'], ['Bottoms Up, Elf', 'Bottoms Up, Superstar'], ['Cul sec, lutin', 'Cul sec, la star'],
  ['Cracker Roulette', 'Popper Roulette'], ['Roulette des papillotes', 'Roulette des cotillons'], ['Two papillotes.', 'Two party poppers.'], ['Deux papillotes : **6 cadeaux** dans l\'une, un **shot** dans l\'autre.', 'Deux cotillons : **6 cadeaux** dans l\'un, un **shot** dans l\'autre.'], ['🍬', '🎉'],
  ['Full Stocking', 'Full Pockets'], ['Chaussette bien remplie', 'Poches bien remplies'], ['Someone filled your stocking.', 'Someone at the cloakroom filled your pockets.'], ['Quelqu\'un a rempli ta chaussette.', 'Quelqu\'un au vestiaire a rempli tes poches.'],
  ['North Wind', 'Wrong Queue'], ['Vent du nord', 'Mauvaise file'], ['A gust pushes your **sleigh back 3 tiles.**', 'You queued for the toilets, not the bar. **Move back 3 tiles.**'], ['Une rafale fait **reculer ton traîneau de 3 cases.**', 'C\'était la file des toilettes, pas celle du bar. **Recule de 3 cases.**'], ['🌬️', '🚧'],
  ['Turbo Reindeer', 'Espresso Martini'], ['Rennes dopés', 'Espresso martini'], ['Someone fed the reindeer sugar.', 'One espresso martini later…'], ['Quelqu\'un a donné du sucre aux rennes.', 'Un espresso martini et ça repart.'],
  ['Ice Mirror', 'Mirror Suit'], ['Miroir de glace', 'Veste à miroirs'],
  ['You heat the cauldron.', 'You turn up the heat on the floor.'], ['Tu fais chauffer le chaudron.', 'Tu fais monter la température.'], ['The cauldron boils.', 'The floor is on fire.'], ['Le chaudron bout.', 'La piste est en feu.'],
  ['You **call the blizzard**.', 'You **start the smoke machine**.'], ['Tu **déclenches le blizzard**.', 'Tu **lances la machine à fumée**.'], ['The blizzard hits.', 'The smoke machine goes wild.'], ['Le blizzard arrive.', 'La machine à fumée s\'emballe.'],
  ['The sky **lights up.**', 'The ceiling **lights up.**'], ['Le ciel **s\'illumine.**', 'Le plafond **s\'illumine.**'], ['The northern lights. 3 gifts', 'Every spotlight at once. 3 gifts'], ['Les aurores boréales. 3 cadeaux', 'Tous les spots s\'allument. 3 cadeaux'],
  ['Wrong Chimney', 'Wrong Door'], ['Mauvaise cheminée', 'Mauvaise porte'], ['Ancient Toll', 'Parking Ticket'], ['Le péage du Pôle', 'Le ticket de parking'],
  ['Santa\'s Sack', 'Lost Property'], ['La hotte surprise', 'Les objets trouvés'], ['in the sack.', 'in the lost property box.'], ['dans la hotte.', 'aux objets trouvés.'],
  ['Saying "Christmas" costs a sip.', 'Saying "midnight" costs a sip.'], ['Dire « Noël » coûte une gorgée.', 'Dire « minuit » coûte une gorgée.'],
  ['Paper Snowball', 'Paper Ball'], ['Boule de neige en papier', 'Boulette en papier'],
  ['Express Wrapping', 'Champagne Shake'], ['Emballage express', 'Secoue la bouteille'], ['**Tap the present** as fast as you can to wrap it. 5 seconds. Most wraps wins.', '**Tap the bottle** as fast as you can to pop the cork. 5 seconds. Most shakes wins.'], ['**Tape sur le cadeau** le plus vite possible pour l\'emballer. 5 secondes. Le plus d\'emballages gagne.', '**Tape sur la bouteille** le plus vite possible pour faire sauter le bouchon. 5 secondes. Le plus de secousses gagne.'],
  ['Reindeer Sprint', 'Roller Sprint'], ['Sprint de rennes', 'Sprint en rollers'], ['The wrong side makes the reindeer trip.', 'The wrong foot and you trip.'], ['Le mauvais côté fait trébucher le renne.', 'Le mauvais pied et tu trébuches.'],
  ['Chop the Tree', 'Drop the Needle'], ['Abats le sapin', 'Pose le diamant'], ['The axe swings on your phone.', 'The needle swings over the record.'], ['La hache balance sur ton téléphone.', 'Le diamant balance au-dessus du disque.'], ['🪓', '💿'],
  ['Snowball Quick Draw', 'Confetti Quick Draw'], ['Dégaine la boule de neige', 'Dégaine les confettis'], ['When the snowman appears', 'When the confetti cannon appears'], ['Quand le bonhomme de neige apparaît', 'Quand le canon à confettis apparaît'],
  ['Jingle Bells', 'The Four Spots'], ['Les grelots', 'Les quatre spots'], ['Watch the bells ring on your phone.', 'Watch the spotlights flash on your phone.'], ['Regarde les grelots sonner sur ton téléphone.', 'Regarde les spots clignoter sur ton téléphone.'],
  ['Christmas songs', 'Summer hits'], ['Chansons de Noël', 'Tubes de l\'été'], ['Christmas movies', 'Marvel characters'], ['Films de Noël', 'Personnages Marvel'], ['Things on a Christmas tree', 'Things you lose in a club'], ['Choses sur un sapin', 'Trucs qu\'on perd en soirée'],
  ['Things you eat at Christmas', 'Things you eat at 5 am'], ['Plats de Noël', 'Trucs qu\'on mange à 5 h du matin'], ['Things in Santa\'s sack', 'New Year\'s resolutions'], ['Choses dans la hotte du Père Noël', 'Bonnes résolutions'], ['Ski resorts', 'Music festivals'], ['Stations de ski', 'Festivals de musique'],
  ['Things that are cold', 'Things that shine'], ['Choses froides', 'Choses qui brillent'], ['Winter sports', 'Streamers and YouTubers'], ['Sports d\'hiver', 'Streamers et youtubeurs'],
  // whole phrases
  ['Le Traîneau de Minuit', 'La Dernière Danse'], ['Midnight Sleigh', 'The Last Dance'], ['Douce nuit', 'La piste est chaude'], ['Silent Night', 'The floor is warm'],
  ['Kramptus Stole the Sleigh', 'Gino Towed the Car'], ['Kramptus a volé le traîneau', 'Gino a piqué le bolide'],
  ['in Kramptus\' sack', 'out on the pavement with Gino'], ['dans le sac de Kramptus', 'sur le trottoir avec Gino'],
  ['Kramptus found your name', 'Gino, on the door, found your name'], ['Kramptus a trouvé ton nom', 'Gino, à l\'entrée, a trouvé ton nom'],
  ['Kramptus Card', 'Bouncer Card'], ['Carte Kramptus', 'Carte du videur'], [/Kramptus' /g, 'Gino\'s '], ['Kramptus', 'Gino'],
  ['du Père Noël', 'du DJ'], ['Père Noël secret', 'Cadeau mystère'], ['Secret Santa', 'Mystery Gift'], ['Santa\'s', 'The DJ\'s'],
  ['spirit of Christmas chooses', 'mirror ball chooses'], ['esprit de Noël', 'esprit de la fête'], ['Christmas Spirit', 'Party Spirit'],
  ['Marché de Noël', 'Boutique du club'], ['Christmas Market', 'Club Shop'], ['Joyeux Noël', 'Bonne année'], ['Merry Christmas', 'Happy New Year'],
 
  ['Christmas Pickpocket', 'Dancefloor Pickpocket'], ['Pickpocket de Noël', 'Pickpocket du dancefloor'], ['Christmas Eve', 'After Party'], ['Veillée', 'L\'after'],
  ['Tour du Pôle Nord', 'Tour de piste'], ['North Pole lap', 'Full lap'], ['Pôle Nord', 'Entrée du club'], ['North Pole', 'Club Door'],
  ['les rennes refusent', 'le moteur cale'], ['the reindeer refuse', 'the engine stalls'],
  ['Compte les rennes', 'Compte les patineurs'], ['Count the Reindeer', 'Count the Skaters'], ['reindeer', 'skaters'], ['rennes', 'patineurs'],
  ['Fièvre du vin chaud', 'Fièvre du dancefloor'], ['Mulled Wine Fever', 'Dancefloor Fever'], ['FIÈVRE DU VIN CHAUD', 'FIÈVRE DU DANCEFLOOR'], ['MULLED WINE FEVER', 'DANCEFLOOR FEVER'],
  ['vin chaud', 'champagne'], ['Vin chaud', 'Champagne'], ['Mulled Wine', 'Champagne'], ['mulled wine', 'champagne'],
  ['Aurore boréale', 'Pluie de lumières'], ['AURORE BORÉALE', 'PLUIE DE LUMIÈRES'], ['Northern Lights', 'Light Show'], ['NORTHERN LIGHTS', 'LIGHT SHOW'],
  ['Tempête de neige', 'Machine à fumée'], ['TEMPÊTE DE NEIGE', 'MACHINE À FUMÉE'], ['Blizzard', 'Smoke Machine'], ['BLIZZARD', 'SMOKE MACHINE'], ['Avalanche', 'Pogo'],
  ['bloqué par la chaussette', 'bloqué par les lunettes noires'], ['Chaussette blindée', 'Lunettes noires'], ['Armoured Stocking', 'Dark Shades'], ['Armoured stocking', 'Dark shades'], ['the stocking', 'the shades'], ['Chaussette', 'Lunettes noires'], ['Stocking', 'Shades'],
  ['boules de neige', 'confettis'], ['Snowball', 'Confetti'],
  ['La liste des vilains', 'La liste noire'], ['Liste des vilains', 'Liste noire'], ['Naughty List', 'Blacklist'],
  ['la cheminée', 'la trappe'], ['Clé de cheminée', 'Clé des coulisses'], ['Chimney Key', 'Backstage Key'], ['cheminée', 'trappe'], ['Cheminée', 'Trappe'], ['chimney', 'trapdoor'], ['Chimney', 'Trapdoor'],
  ['Christmas Cracker', 'Party Popper'], ['Golden Bell', 'Golden Mic'], ['Grelot doré', 'Micro en or'], ['Robin des Neiges', 'Robin des Boîtes'], ['Robin Hood of the Snow', 'Robin Hood of the Clubs'],
  ['La boule piégée', 'La boule à facettes piégée'], ['The Trapped Bauble', 'The Trapped Mirror Ball'],
  // words
  ['Traîneaux', 'Bolides'], ['traîneaux', 'bolides'], ['Traîneau', 'Bolide'], ['traîneau', 'bolide'], [/\bsleigh(s?)\b/g, 'car$1'], [/\bSleigh(s?)\b/g, 'Car$1'],
  // icons
  ['🛷', '🚗'], ['🎄', '🪩'], ['🦌', '🛼'], ['☃️', '🎉'], ['❄️', '🎉'], ['🧦', '🕶️'], ['🎅', '🕺'], ['🌨️', '🌫️'], ['🧝', '🤖'], ['🍷', '🍸'], ['🧱', '🚪'], ['🏔️', '🌪️'], ['🌌', '🪩'], ['🔔', '🎤'], ['😈', '🕴️'],
]
