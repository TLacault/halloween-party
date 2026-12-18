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

const TRUTHS: [string, string][] = [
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
const DARES: [string, string][] = [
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
const NEVER: [string, string][] = [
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
const CATEGORIES: [string, string][] = [
  ['Horror movies', 'Films d\'horreur'], ['Horror movie villains', 'Méchants de films d\'horreur'], ['Things in a graveyard', 'Choses dans un cimetière'],
  ['Halloween costumes', 'Déguisements d\'Halloween'], ['Cocktails', 'Cocktails'], ['Words that rhyme with "tomb"', 'Mots qui riment avec « tombe »'],
  ['Pokémon', 'Pokémon'], ['Footballers', 'Footballeurs'], ['Rappers', 'Rappeurs'], ['Netflix series', 'Séries Netflix'], ['Disney villains', 'Méchants Disney'],
  ['Beer brands', 'Marques de bière'], ['Excuses for being late', 'Excuses pour être en retard'], ['Things in a witch\'s kitchen', 'Choses dans la cuisine d\'une sorcière'],
  ['Words starting with Z', 'Mots qui commencent par Z'], ['Ways to die in a horror movie', 'Façons de mourir dans un film d\'horreur'], ['Video games', 'Jeux vidéo'],
  ['Car brands', 'Marques de voiture'], ['Things that are orange', 'Choses orange'], ['Fast-food chains', 'Chaînes de fast-food'], ['Countries in Europe', 'Pays d\'Europe'],
  ['Cheeses', 'Fromages'], ['Dating app red flags', 'Red flags sur Tinder'], ['Board games', 'Jeux de société'], ['French singers', 'Chanteurs français'],
]
const PAIR_CHALLENGES: typeof C.PAIR_CHALLENGES = [
  { kind: 'duel', icon: '👁️', title: ['Staring Contest', 'Concours de regard'], text: ['**{a}** and **{b}**, eyes locked, 30 cm apart. First to laugh, blink or look away loses.', '**{a}** et **{b}**, les yeux dans les yeux, à 30 cm. Le premier qui rit, cligne ou détourne le regard perd.'] },
  { kind: 'duel', icon: '🤫', title: ['Don\'t Smile', 'Interdit de sourire'], text: ['**{a}** tries to make **{b}** smile without touching. 20 seconds. Then swap.', '**{a}** doit faire sourire **{b}** sans le toucher. 20 secondes. Puis on inverse.'] },
  { kind: 'duel', icon: '✋', title: ['Hand Slap', 'Tape-main'], text: ['**{a}** and **{b}**, palms against palms. Slap the other\'s hands before they pull away. Best of 3.', '**{a}** et **{b}**, paumes contre paumes. Tape les mains de l\'autre avant qu\'il les retire. En 3 manches.'] },
  { kind: 'do', icon: '🥂', title: ['Arm in Arm', 'Bras dessus, bras dessous'], text: ['**{a}** and **{b}** link arms and drink **3 sips** together, eyes locked.', '**{a}** et **{b}** croisent les bras et boivent **3 gorgées** ensemble, les yeux dans les yeux.'] },
  { kind: 'do', icon: '💬', title: ['A Secret in the Dark', 'Un secret dans le noir'], text: ['**{a}** whispers something true about **{b}** in their ear. Nobody else hears. **{b}** decides if it counts.', '**{a}** chuchote un truc vrai sur **{b}** à son oreille. Personne d\'autre n\'entend. **{b}** décide si ça compte.'] },
  { kind: 'do', icon: '🪦', title: ['Bound Spirits', 'Esprits liés'], text: ['**{a}** and **{b}** sit side by side until the next round. Whenever one drinks, the other drinks too.', '**{a}** et **{b}** s\'assoient côte à côte jusqu\'au prochain tour. Quand l\'un boit, l\'autre boit aussi.'] },
  { kind: 'do', icon: '🌹', title: ['Honest Compliment', 'Compliment sincère'], text: ['**{a}** and **{b}**, one honest compliment each, looking at each other. No jokes allowed.', '**{a}** et **{b}**, un compliment sincère chacun, en se regardant. Interdit de plaisanter.'] },
  { kind: 'do', icon: '🔄', title: ['Swap Your Poison', 'Échange de poison'], text: ['**{a}** and **{b}** swap drinks until the next round.', '**{a}** et **{b}** échangent leur verre jusqu\'au prochain tour.'] },
  { kind: 'do', icon: '👉', title: ['On Three', 'À trois'], text: ['On three, **{a}** and **{b}** point at whoever in this room they\'d rather be stuck in a haunted house with. Everyone else watches.', 'À trois, **{a}** et **{b}** pointent la personne de la pièce avec qui ils préféreraient être coincés dans une maison hantée. Les autres regardent.'] },
  { kind: 'do', icon: '💃', title: ['Danse Macabre', 'Danse macabre'], text: ['**{a}** and **{b}** slow dance for 15 seconds. The dead are watching.', '**{a}** et **{b}** dansent un slow pendant 15 secondes. Les morts regardent.'] },
]
const CLOSE_TRUTHS: [string, string][] = [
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
  duel: L([['A duel. Choose your victim, {n}.', 'Un duel. Choisis ta victime, {n}.'], ['Two enter. One drinks.', 'Deux entrent. Un seul boit.']]),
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
  swap(C.TRUTHS, TRUTHS)
  swap(C.DARES, DARES)
  swap(C.NEVER, NEVER)
  swap(C.CATEGORIES, CATEGORIES)
  swap(C.PAIR_CHALLENGES, PAIR_CHALLENGES)
  swap(C.CLOSE_TRUTHS, CLOSE_TRUTHS)
  Object.assign(C.say, say)
  Object.assign(C.EVENT_INTRO, EVENT_INTRO)
  Object.assign(C.MINIGAMES, MINIGAMES)
  for (const [k, icon] of Object.entries(ICONS)) C.ITEMS[k as keyof typeof C.ITEMS].icon = icon!
}
