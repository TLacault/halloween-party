# 🎃 MIDNIGHT CRYPT: a race against the clock

> Pitch, 2026-10-16. Not approved yet.

**One line:** up to 10 players race their pawns around a 3D haunted island toward a mansion while a giant clock ticks toward midnight. When it strikes 12, the player holding the most **Souls** wins. Drinks are the penalty currency, so you can lose and still have a great night.

## A wrong assumption first

"Multiplayer" here means **hot-seat on one screen**, not a network game. Everyone is at the same table with one remote, so there's **no server, no phones and no lobby**. That takes a whole class of bugs out of a build that has to work tonight. Phone controllers would be v2.

## How a turn works (2 buttons only)

- **Button A = do it.** Roll the physics dice (real 3D dice that tumble on the table), draw a card, confirm.
- **Button B = the other choice.** Pick A/B, use a card you're holding, or skip it.
- **Choosing a player** (who drinks, who you duel): B moves the highlight around the pawns and A confirms.
- On the first launch a screen says "press your two buttons" and the game **learns your remote's keys**, so any clicker works.
- After a roll the pawn hops along by itself and the camera follows. A turn takes about 15 to 25 seconds, so nobody waits long.

## The board (~40 tiles, 7 types)

| Tile | Effect |
|---|---|
| 🍬 Candy | +Souls |
| 🩸 Blood | you drink 1–3 sips |
| 🃏 Hex | draw a card: steal Souls, swap places, hand out sips, a shield, or a **Curse** |
| ⚔️ Duel | pick a rival and play a quick mini-game; the winner takes Souls and the loser drinks |
| 🌀 Portal | teleports you somewhere at random |
| ⚰️ Crypt | trap: drink, or pay Souls to get out |
| 👻 Everyone | a group mini-game |

**Curses** stay on you and show above your pawn, so the table remembers them. Examples: "You drink every time someone rolls a 6" and "Your Souls go to whoever is behind you".

## Events: where the colorful-to-scary switch comes from

At the end of each round the clock moves forward and an event can fire:

- **Blood Moon**: the whole scene turns red, sips are doubled and the music changes.
- **Blackout**: the lights die, you only see your pawn's lantern, and a jumpscare can happen.
- **Ghost Train**: everyone gets shuffled to new positions.
- **Graveyard Rave**: candy colors and strobe lights, and everyone gets Souls.
- **Witching Hour** (finale at 11:45): Souls are worth double, and the last 3 turns are chaos.

The game runs on a timer (about 60–90 min) instead of a finish line, so it ends while everyone is still having fun.

## Mini-games built for one remote and a loud table

1. **Hot Skull**: a skull ticks, you press A and pass the remote to the next person, and whoever holds it when it explodes drinks.
2. **Stop the Pendulum**: a duel where each player stops a swinging blade, and the closest to the mark wins.
3. **Séance**: Simon Says on 2 buttons with candles that flash left and right.
4. **Count the Bats**: bats swarm the screen, everyone shouts a number, the real count is shown, and whoever was furthest off drinks.
5. **Grave Guess**: higher or lower on the numbers on tombstones, with a streak; when you miss, you drink the streak.
6. **Ouija Vote**: on 3, everyone points at someone ("first to die in a horror movie"). Votes are light and never embarrassing.

**No dares, no stripping, no "call your ex".** Sips, not shots, and each player can switch on water mode.

## The atmosphere

- **Narrator "The Undertaker"**: a deep voice made in the browser (kokoro-js, an open TTS model, pitched down with reverb). It announces turns and teases players with lines that have their names filled in, at no cost.
- **Spotify** plays in the browser itself (Web Playback SDK). The current track shows on a 3D gramophone, the music gets quieter whenever the narrator talks, and events switch playlists.
- **Sound effects and a low spooky hum** play under everything (Tone.js), so it still feels spooky if Spotify drops.
- **Video**: short clips play on a haunted mirror in the scene for jumpscares and events. Drop your own mp4s in a folder.
- **Wide screen layout**: the board is in the center, the Souls and sips leaderboard is on a rail on the left, and the clock and current track are on the right.

## The stack (avoiding the usual Nuxt/TresJS/GSAP)

- **Svelte 5 + Threlte 8** (three.js): the 3D scene is written as components, and it's the lightest option.
- **@threlte/rapier**: physics for the real dice.
- **pmndrs postprocessing**: glow, vignette, chromatic aberration and glitch effects. Turned up, they give the scary moments.
- **Kenney Graveyard Kit** (90 free CC0 models: graves, coffins, characters, v5 remade Oct 2025) plus fog, fireflies and moonlight effects. **Spline is skipped**: its player is heavy, and designing scenes in it would cost an hour.
- **Tone.js** for audio, **kokoro-js** for the voice, Vite + pnpm.
- **The game saves itself in the browser after every turn**, so if the page crashes at midnight, a reload picks up where you left off.

## What's needed from Tim

- **Spotify Premium** and a Client ID from developer.spotify.com, with redirect `http://127.0.0.1:5173/callback`. Since the February 2026 rules, test apps only work if the owner has Premium and are capped at 5 users, which is fine for one host. The app behind the `spotify-control` skill can be reused if it exists.
- The **remote model** isn't needed; the game learns its keys when it starts.

## Tonight: what's realistic

- **Core** (about 3–4 h): board, dice, all 7 tiles, about 30 cards, curses, 4 events, 4 mini-games, narrator, Spotify, leaderboard, save/reload.
- **If time allows**: the other 2 mini-games, mirror videos, more polish.

## Sources

- [Spotify Feb 2026 Dev Mode migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide)
- [TechCrunch: Spotify dev mode requires Premium, limits test users](https://techcrunch.com/2026/02/06/spotify-changes-developer-mode-api-to-require-premium-accounts-limits-test-users/embed/)
- [Kenney Graveyard Kit](https://kenney.nl/assets/graveyard-kit)
- [kokoro-js](https://www.npmjs.com/package/kokoro-js)
