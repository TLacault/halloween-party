import type { Drink, Effect, Game, Mood, Player } from './rules'
import type { Tone } from './state.svelte'
import type { Btn } from './input'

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
  move(who: Player, steps: number): Promise<void>
  teleport(who: Player, pos: number): Promise<void>
  swap(a: Player, b: Player): Promise<void>
  timer(title: string, body: string, icon: string, seconds: number): Promise<void>
  mood(m: Mood, rounds: number): Promise<void>
  scare(): void
  say(text: string): Promise<void>
}

export interface Card {
  title: string
  icon: string
  text: string
  tone?: Tone
  /** If set, the card itself is a choice and run gets the button pressed. */
  choice?: [string, string]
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

// ─── Blood Offering: drinking ────────────────────────────────────────────────
export const BLOOD: Card[] = [
  { title: 'A Little Taste', icon: '🩸', text: 'The crypt is thirsty. **Drink 2 sips.**', tone: 'bad', run: (c) => c.drink(c.me, 2) },
  { title: 'Open Wound', icon: '🗡️', text: 'Something cut you on the way here. **Drink 4 sips.**', tone: 'bad', run: (c) => c.drink(c.me, 4) },
  {
    title: 'Deal With the Devil', icon: '😈', text: '**A**: take a shot and get +8 souls.\n**B**: drink 3 sips and get nothing.', tone: 'scary',
    choice: ['Shot + 8 souls', '3 sips'], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'shot'), c.souls(c.me, 8)) : c.drink(c.me, 3)),
  },
  {
    title: 'Waterfall of Blood', icon: '🌊', text: 'Everyone starts drinking with you. **Nobody stops until the person before them stops.** You start, you stop first.', tone: 'party',
    run: (c) => c.drink(c.game.players, 'waterfall'),
  },
  {
    title: 'Vampire Bite', icon: '🧛', text: 'Pick a neck. **They drink 3 sips, you steal 3 souls.**', tone: 'scary',
    run: async (c) => {
      const p = await c.pick('Vampire Bite', 'Whose neck?', '🧛', [c.me.id])
      c.drink(p, 3)
      c.souls(p, -3)
      c.souls(c.me, 3)
    },
  },
  {
    title: 'Blood Pact', icon: '🩸', text: 'Pick a drinking buddy. **For 2 rounds, whenever one of you drinks, the other drinks too.**', tone: 'party',
    run: async (c) => {
      const p = await c.pick('Blood Pact', 'Who drinks with you?', '🩸', [c.me.id])
      c.effect(c.me, { kind: 'buddy', rounds: 3, target: p.id, label: `🩸 ${p.name}` })
      c.effect(p, { kind: 'buddy', rounds: 3, target: c.me.id, label: `🩸 ${c.me.name}` })
    },
  },
  { title: 'Social Hour of the Dead', icon: '🍻', text: 'The dead raise a glass. **Everyone drinks 2 sips.**', tone: 'party', run: (c) => c.drink(c.game.players, 2) },
  {
    title: 'Drink Until the Candle Dies', icon: '🕯️', text: 'Drink **non-stop** until the candle burns out.', tone: 'bad',
    run: async (c) => (await c.timer('Drink!', `${c.me.name}, don't stop`, '🕯️', randInt(3, 7)), c.drink(c.me, 4)),
  },
  {
    title: 'Pour One for the Rich', icon: '💀', text: 'The player with the **most souls** drinks 3 sips. Being rich is a curse.', tone: 'neutral',
    run: (c) => c.drink([...c.game.players].sort((a, b) => b.souls - a.souls)[0], 3),
  },
  {
    title: 'Tax the Living', icon: '⚖️', text: 'Everyone with **more souls than you** drinks 2 sips.', tone: 'good',
    run: (c) => c.drink(c.others.filter((p) => p.souls > c.me.souls), 2),
  },
  {
    title: 'Generous Ghost', icon: '🎁', text: '**Hand out 5 sips** however you like. Split them or dump them all on one person.', tone: 'good',
    run: (c) => (c.me.given += 5),
  },
  { title: 'Thirsty Neighbours', icon: '🏚️', text: '**You and the players on both sides of you** drink 2 sips.', tone: 'bad', run: (c) => c.drink([c.me, ...neighbours(c)], 2) },
  {
    title: 'Coffin Roulette', icon: '⚰️', text: 'Two coffins. One holds **+6 souls**, the other a **shot**. Choose.', tone: 'scary',
    choice: ['Left coffin', 'Right coffin'],
    run: async (c) => {
      if (Math.random() < 0.5) return c.announce({ title: 'Candy!', body: '+6 souls. The coffin was kind.', icon: '🍬', tone: 'good' }).then(() => c.souls(c.me, 6))
      c.scare()
      await c.announce({ title: 'A hand grabs you', body: 'Take your **shot**.', icon: '🖐️', tone: 'scary' })
      c.drink(c.me, 'shot')
    },
  },
  {
    title: 'Last Hand Up', icon: '✋', text: '**Everyone raise your glass NOW.** The last person to do it drinks 3 sips.', tone: 'party',
    run: async (c) => c.drink(await c.pick('Last Hand Up', 'Who was last?', '✋'), 3),
  },
  {
    title: 'Coin of Fate', icon: '🪙', text: 'Flip a **real coin**.\nHeads: hand out 4 sips. Tails: drink 4.', tone: 'neutral',
    choice: ['Heads', 'Tails'], run: (c, b) => (b === 'A' ? (c.me.given += 4) : c.drink(c.me, 4)),
  },
  {
    title: 'D20 of Doom', icon: '🎲', text: 'Roll a **real d20**.\n**11+**: hand out 4 sips. **10 or less**: drink 4.\nNatural 20: everyone else takes a shot. Natural 1: bottoms up.', tone: 'scary',
    choice: ['11 or more', '10 or less'], run: (c, b) => (b === 'A' ? (c.me.given += 4) : c.drink(c.me, 4)),
  },
  {
    title: 'Bottoms Up, Mortal', icon: '🍺', text: 'The Undertaker demands it. **Finish your drink.**\nOr pay 10 souls to buy your way out.', tone: 'bad',
    choice: ['Bottoms up', 'Pay 10 souls'], run: (c, b) => (b === 'A' ? (c.drink(c.me, 'bottoms'), c.souls(c.me, 3)) : c.souls(c.me, -10)),
  },
  {
    title: 'Two Truths and a Shot', icon: '🤥', text: 'Say 2 truths and 1 lie about yourself. The table votes. **If they find the lie, you drink 3. If not, they all drink 2.**', tone: 'party',
    choice: ['They found it', 'They got fooled'], run: (c, b) => (b === 'A' ? c.drink(c.me, 3) : c.drink(c.others, 2)),
  },
]

// ─── Hex cards: chaos ───────────────────────────────────────────────────────
const RULES = [
  'No first names. Say a name: drink 2.',
  'Drink with your left hand only.',
  'No swearing. Every curse word: 1 sip.',
  'Say "boo" before you drink.',
  'No pointing. Point: drink 2.',
  'Everyone talks in a whisper.',
  'You must call the player on your right "my liege".',
  'No phones on the table.',
]
export const HEX: Card[] = [
  { title: 'Candy Stash', icon: '🍬', text: 'You found a dead kid\'s candy. **+6 souls.**', tone: 'good', run: (c) => c.souls(c.me, 6) },
  {
    title: 'Soul Thief', icon: '👻', text: 'Pick someone and **steal 5 souls** from them.', tone: 'good',
    run: async (c) => {
      const p = await c.pick('Soul Thief', 'Who do you rob?', '👻', [c.me.id])
      const n = Math.min(5, p.souls)
      c.souls(p, -n)
      c.souls(c.me, n)
    },
  },
  {
    title: 'Grave Swap', icon: '🔄', text: 'Pick someone. **You swap places on the board.**', tone: 'neutral',
    run: async (c) => c.swap(c.me, await c.pick('Grave Swap', 'Swap places with…', '🔄', [c.me.id])),
  },
  { title: 'Cold Wind', icon: '🌬️', text: 'A cold wind pushes you **back 3 tiles.**', tone: 'bad', run: (c) => c.move(c.me, -3) },
  { title: 'Bat Wings', icon: '🦇', text: 'You grow wings. **Fly forward 4 tiles.**', tone: 'good', run: (c) => c.move(c.me, 4) },
  {
    title: 'Garlic Necklace', icon: '🧄', text: '**Shield:** the next time you have to drink, you don\'t.', tone: 'good',
    run: (c) => c.effect(c.me, { kind: 'shield', rounds: 99, label: '🧄 Shield' }),
  },
  {
    title: 'Cursed Mirror', icon: '🪞', text: 'The next drink you get **goes to the player after you** instead.', tone: 'good',
    run: (c) => c.effect(c.me, { kind: 'mirror', rounds: 99, label: '🪞 Mirror' }),
  },
  {
    title: 'Curse of the Six', icon: '6️⃣', text: 'Pick a victim. **For 3 rounds, they drink 2 sips every time anyone rolls a 6.**', tone: 'scary',
    run: async (c) => {
      const p = await c.pick('Curse of the Six', 'Who gets cursed?', '6️⃣', [c.me.id])
      c.effect(p, { kind: 'six', rounds: 3, label: '6️⃣ Cursed' })
    },
  },
  {
    title: 'Rule Maker', icon: '📜', text: '**Make a rule** for 3 rounds. Anyone who breaks it drinks.\nIdea: ' + '{rule}', tone: 'party',
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 3, label: '📜 Rule maker' }),
  },
  {
    title: 'Thumb Master', icon: '👍', text: 'Until your next turn, whenever you put your thumb on the table, **everyone has to copy you. Last one drinks 3.**', tone: 'party',
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 1, label: '👍 Thumb master' }),
  },
  {
    title: 'Question Master', icon: '❓', text: 'Until your next turn, **anyone who answers one of your questions drinks 2.**', tone: 'party',
    run: (c) => c.effect(c.me, { kind: 'rule', rounds: 1, label: '❓ Question master' }),
  },
  {
    title: 'Soul Magnet', icon: '🧲', text: 'The next **2 Candy tiles you land on pay double.**', tone: 'good',
    run: (c) => c.effect(c.me, { kind: 'double', rounds: 4, label: '🧲 x2 candy' }),
  },
  {
    title: 'Possession', icon: '👁️', text: 'Pick someone. **Until your next turn they talk like a creepy doll.** Every slip: 2 sips.', tone: 'party',
    run: async (c) => {
      const p = await c.pick('Possession', 'Who gets possessed?', '👁️', [c.me.id])
      c.effect(p, { kind: 'rule', rounds: 1, label: '👁️ Possessed' })
    },
  },
  {
    title: 'Robin Hood of the Dead', icon: '🏹', text: 'The **richest** player gives 6 souls to the **poorest**.', tone: 'neutral',
    run: (c) => {
      const s = [...c.game.players].sort((a, b) => b.souls - a.souls)
      const n = Math.min(6, s[0].souls)
      c.souls(s[0], -n)
      c.souls(s[s.length - 1], n)
    },
  },
  { title: 'Blood Moon Rising', icon: '🌕', text: 'You call the **Blood Moon**. For 2 rounds every sip counts double.', tone: 'scary', run: (c) => c.mood('blood', 2) },
  { title: 'Lights Out', icon: '🔦', text: 'You **cut the power**. Good luck.', tone: 'scary', run: (c) => c.mood('blackout', 1) },
  { title: 'Graveyard Rave', icon: '🪩', text: 'You **wake the dead and they want to party.** Everyone +3 souls and drinks 2.', tone: 'party', run: (c) => c.mood('rave', 1) },
  { title: 'Portal Key', icon: '🗝️', text: 'You **teleport to a random tile.**', tone: 'neutral', run: (c) => c.teleport(c.me, randInt(1, 39)) },
  {
    title: 'Ancient Toll', icon: '🪦', text: '**Pay 4 souls or drink 4 sips.**', tone: 'bad',
    choice: ['Pay 4 souls', 'Drink 4'], run: (c, b) => (b === 'A' ? c.souls(c.me, -4) : c.drink(c.me, 4)),
  },
  {
    title: 'Necromancer', icon: '🧟', text: 'The player in **last place** rises from the grave with **+8 souls.**', tone: 'good',
    run: (c) => c.souls([...c.game.players].sort((a, b) => a.souls - b.souls)[0], 8),
  },
  {
    title: 'Body Snatcher', icon: '🫥', text: 'You **swap souls** with the player just above you in the ranking.', tone: 'scary',
    run: (c) => {
      const s = [...c.game.players].sort((a, b) => b.souls - a.souls)
      const above = s[s.indexOf(c.me) - 1]
      if (!above) return c.announce({ title: 'Nobody above you', body: 'You\'re already first. Drink 2 for the arrogance.', icon: '👑', tone: 'bad' }).then(() => c.drink(c.me, 2))
      const t = above.souls
      c.souls(above, c.me.souls - t)
      c.souls(c.me, t - c.me.souls)
    },
  },
  {
    title: 'Double or Nothing', icon: '🃏', text: 'Draw a **real card** from the deck. Red: your souls go up by half. Black: you lose a quarter of them and take a shot.', tone: 'scary',
    choice: ['Red', 'Black'],
    run: (c, b) => (b === 'A' ? c.souls(c.me, Math.ceil(c.me.souls / 2)) : (c.souls(c.me, -Math.ceil(c.me.souls / 4)), c.drink(c.me, 'shot'))),
  },
]

export const ruleIdea = () => rand(RULES)

// ─── Confession booth: truth or dare ─────────────────────────────────────────
export const TRUTHS = [
  'What\'s the most embarrassing thing you\'ve done while drunk?',
  'Who here would help you hide a body, and who would call the cops?',
  'What was your last Google search? Read it out loud.',
  'Worst date you\'ve ever been on. Details.',
  'What\'s a red flag of yours that you know about and won\'t fix?',
  'Have you ever stalked an ex\'s new partner online? How deep did you go?',
  'What\'s the pettiest reason you ever stopped talking to someone?',
  'What\'s the biggest lie you\'ve told someone in this room?',
  'What\'s your most toxic trait in a relationship?',
  'Who was your last secret crush?',
  'What\'s the weirdest place you\'ve ever hooked up?',
  'What\'s the most money you\'ve wasted on something stupid?',
  'What\'s a secret you\'ve never told your parents?',
  'What\'s the worst thing you did at school or work and never got caught for?',
  'Have you ever ghosted someone? Why?',
  'What would your ex say is your worst quality?',
  'What\'s the most unhinged text you\'ve sent drunk?',
  'What\'s the last thing you lied about today?',
  'Body count: above or below the average of this room? Just say above or below.',
  'Whose partner in your friend group do you secretly not like?',
  'What\'s something you pretended to like to impress someone?',
  'What was your first impression of the person on your right?',
  'What\'s the most embarrassing nickname you\'ve ever had?',
  'Have you ever been kicked out of somewhere? Where and why?',
  'Which app on your phone would you hate most for us to scroll through?',
  'If you had to date someone\'s sibling from this room, whose?',
  'What\'s the longest you\'ve gone without showering?',
  'What\'s a night you wish you could delete from your memory?',
  'Who here do you think is the worst kisser? You have to guess.',
  'What\'s the most awkward thing that happened to you with a friend\'s parent?',
  'Rank everyone here by who would survive a horror movie longest.',
  'What\'s the most childish thing you still do?',
  'Who was your most cringe ex, and why did you date them?',
  'What\'s your most irrational fear?',
  'What\'s the dumbest way you\'ve ever hurt yourself?',
  'What rumour about you was actually true?',
]
export const DARES = [
  'Read your **last sent text** out loud, no context.',
  'Show the table the **7th photo** in your camera roll.',
  'Let the player on your left **post a story** of their choice on your Instagram (you can delete it in an hour).',
  'Text your last contact **"I know what you did."** and don\'t explain until the game ends.',
  'Do your best **horror-movie scream**. Full volume.',
  'Talk in a **vampire accent** until your next turn.',
  'Let the table **judge your recently played** on Spotify, out loud.',
  'Call someone not in this room and **sing them happy birthday**. It\'s not their birthday.',
  'Do **10 push-ups** while the table counts.',
  'Do an **impression** of someone in the room until someone guesses who.',
  'Let the table pick your **phone wallpaper** for the rest of the night.',
  'Eat a spoonful of something from the kitchen that **the table picks**.',
  'Tell a **30-second scary story** where someone in this room dies.',
  'Send a voice message to your 3rd WhatsApp contact saying **"the ritual is tonight"**.',
  'Put an **ice cube down your shirt** and let it melt.',
  'Show everyone your **screen time** stats.',
  'Let the table **change your WhatsApp name** for 24 hours.',
  'Speak in the **third person** until your next turn.',
  'Hold a **plank** for 40 seconds. The candle counts.',
  'Let someone **draw on your arm** with a pen.',
  'Do your best **zombie walk** across the room and back.',
  'Read the **last message from your mum or dad** out loud.',
  'Show everyone your **last 3 used emojis** and explain them.',
  'Let the table pick a song and **lip-sync the chorus** like you mean it.',
  'Swap your **hoodie or jacket** with the player on your right until your next turn.',
  'Give a 20-second **TED talk** about your favourite snack.',
  'Let the player on your right **scroll your Instagram explore page** for 10 seconds.',
  'Do your best **evil laugh**. The table rates it out of 10.',
]

// ─── Group stuff ───────────────────────────────────────────────────────────
export const NEVER = [
  'Never have I ever texted an ex after midnight.',
  'Never have I ever lied about my age.',
  'Never have I ever slept through an exam or a work shift.',
  'Never have I ever been caught sneaking in or out.',
  'Never have I ever cried at a movie in the cinema.',
  'Never have I ever pretended to be sick to skip something.',
  'Never have I ever gone through someone\'s phone.',
  'Never have I ever kissed someone in this room.',
  'Never have I ever thrown up in public.',
  'Never have I ever had a crush on a friend\'s partner.',
  'Never have I ever been on a dating app date.',
  'Never have I ever said "I love you" without meaning it.',
  'Never have I ever woken up not knowing where I was.',
  'Never have I ever stalked someone\'s Instagram back to 2016.',
  'Never have I ever lost my phone on a night out.',
  'Never have I ever faked laughing at a joke I didn\'t get.',
  'Never have I ever been scared by a horror movie for more than a week.',
  'Never have I ever skinny dipped.',
  'Never have I ever lied in this game.',
  'Never have I ever had a one-night stand.',
  'Never have I ever drunk-ordered food I regretted.',
  'Never have I ever forgotten someone\'s name right after hearing it.',
  'Never have I ever believed in ghosts.',
  'Never have I ever gotten a tattoo I regret.',
]

export const CATEGORIES = [
  'Horror movies', 'Horror movie villains', 'Things you find in a graveyard', 'Halloween costumes', 'Cocktails',
  'Words that rhyme with "grave"', 'Pokémon', 'Footballers', 'Rappers', 'Netflix series', 'Disney villains',
  'Beer brands', 'Excuses for being late', 'Things in a witch\'s kitchen', 'Words starting with Z', 'Ways to die in a horror movie',
  'Video games', 'Car brands', 'Things that are orange', 'Fast-food chains', 'Countries in Europe', 'Famous serial killers',
  'Dating app red flags', 'Body parts', 'Board games', 'Kinds of cheese',
]

export const OUIJA = [
  'Who dies first in a horror movie?', 'Who is secretly the killer?', 'Who texts their ex tonight?', 'Who is the worst driver?',
  'Who has the most cursed search history?', 'Who survives the zombie apocalypse?', 'Who would sell this group for 1000€?',
  'Who\'s most likely to cry tonight?', 'Who would join a cult?', 'Who\'s the worst roommate?', 'Who\'s the biggest flirt?',
  'Who befriends the ghost instead of running?', 'Who would get lost in a corn maze for three days?', 'Who\'s the most dramatic?',
  'Who\'s secretly the most competitive?', 'Who gets married first?', 'Who has the most chaotic camera roll?',
  'Who would be first to go into the basement alone?', 'Who\'s most likely to be famous?', 'Who has the worst taste in partners?',
  'Who would survive the longest without their phone?', 'Who\'s going to be the drunkest by midnight?',
]

/** Duels and solo trials that use what's on the table: d20s, a deck of cards, coins. */
export const PHYSICAL_DUELS = [
  { title: 'D20 Roll-Off', icon: '🎲', text: 'You both roll a **real d20**. Highest wins. A natural 1 means **bottoms up**.' },
  { title: 'High Card', icon: '🂡', text: 'You both draw a **card** from the deck. Highest wins (Ace high).' },
  { title: 'Staring Contest', icon: '👁️', text: '**Stare into each other\'s eyes.** First to blink, laugh or look away loses.' },
  { title: 'Rock Paper Scissors', icon: '✊', text: '**Best of 3.** No take-backs.' },
  { title: 'Coin Bounce', icon: '🪙', text: 'Take turns bouncing a **coin** into a glass. First to land it wins.' },
  { title: 'Thumb War', icon: '👍', text: '1, 2, 3, 4, I declare a thumb war. **Best of 1.**' },
]

// ─── Narrator ──────────────────────────────────────────────────────────────
const L = (lines: string[]) => (name = '') => rand(lines).replaceAll('{n}', name)
export const say = {
  turn: L([
    '{n}. The dead are watching. Roll.',
    'Your turn, {n}. Try not to die.',
    '{n}, step forward. The graveyard is hungry.',
    'Ah, {n}. My favourite victim.',
    '{n}. Roll the bones.',
    'The clock ticks, {n}. Roll.',
    '{n}, your soul looks delicious tonight.',
  ]),
  candy: L(['Sweet. Enjoy it while you can, {n}.', 'Candy for {n}. How disappointing.', 'The dead share their candy with {n}.']),
  blood: L(['Blood is owed, {n}.', 'Drink, {n}. Drink for the dead.', 'The crypt is thirsty, {n}.']),
  hex: L(['Draw a card, {n}. Let fate decide.', 'A hex, {n}. How exciting.', 'The cards whisper your name, {n}.']),
  duel: L(['A duel. Choose your victim, {n}.', '{n} wants blood. Pick a rival.', 'Two enter. One drinks.']),
  portal: L(['The portal swallows {n}.', 'Where are you going, {n}? Nobody knows.']),
  crypt: L(['{n} is trapped in the crypt. Roll for your life.', 'The door slams shut behind {n}.']),
  party: L(['Everyone. Gather around. The haunting begins.', 'The spirits want all of you.']),
  confess: L(['Confess your sins, {n}.', 'Truth, or dare, {n}. Choose wisely.']),
  chicken: L(['Coward. Drink.', 'Pathetic, {n}. Drink your shame.', 'The dead are laughing at you, {n}.']),
  win: L(['{n} wins. The dead are impressed.', 'Victory for {n}.']),
  lose: L(['{n} loses. Drink.', 'Too slow, {n}. Drink.']),
  lap: L(['{n} passes the gate. Five souls.']),
  six: L(['A six. Somebody cursed is drinking.']),
  risky: L(['Greedy, {n}. I like it.', 'Two dice. Bold, {n}.']),
  ones: L(['Snake eyes on the bones. A shot for you, {n}.', 'A one. The risk bites back, {n}. Shot.']),
}

export const EVENT_INTRO: Record<string, string> = {
  blood: 'The Blood Moon rises. Every sip counts double.',
  blackout: 'The lights die. Something is in the room with you.',
  rave: 'The dead have woken up. And they want to dance.',
  train: 'The ghost train is coming. Everybody aboard.',
  tax: 'The Reaper collects his tax.',
  never: 'Confess, all of you. Never have I ever.',
  skull: 'The skull is ticking. Pass it, or die holding it.',
  ouija: 'The spirits want a name.',
  witching: 'It is the witching hour. Every soul is worth double. This is the end.',
}
