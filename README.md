<img src=".github/readme/banner.webp" alt="Midnight Sleigh: a 3D party board game for one big screen" width="100%">

<p align="center">
  <img src="https://img.shields.io/badge/Svelte-5-ff9a8a?style=flat-square&logo=svelte&logoColor=white" alt="Svelte 5">
  <img src="https://img.shields.io/badge/three.js-Threlte-ffd17b?style=flat-square&logo=threedotjs&logoColor=white" alt="three.js">
  <img src="https://img.shields.io/badge/players-2%E2%80%9316-bba8ff?style=flat-square" alt="2 to 16 players">
  <img src="https://img.shields.io/badge/lang-FR%20%C2%B7%20EN-c2394d?style=flat-square" alt="French and English">
</p>

A 3D drinking board game for one big screen, played from everyone's phone. 2 to 16 players scan a QR code, pick a name and a character, and the phone becomes their remote and their pocket scoreboard. Kramptus stole Santa's sleighs: alone or in crews of up to 4, take turns at the reins, grab the gifts on the road, buy stars, and at midnight the one with the fewest stars goes bottoms up.

It comes in three worlds, picked on the setup screen: **The Last Dance** (*La Dernière Danse*, the default), a club on New Year's Eve with six districts and side roads; **Midnight Sleigh** (*Le Traîneau de Minuit*), a star-shaped road around a Christmas tree; and **Midnight Crypt** (*La Crypte de Minuit*), a skull-shaped road ridden in an open hearse. The rules are the same in all three; the club adds its districts and side roads. French by default, English in the settings.

<table>
  <tr>
    <td width="50%"><img src=".github/readme/disco-setup.webp" alt="Setup screen, disco club"><br><b>The Last Dance</b> · scan the code, pick a dancer, choose a world and a number of rounds.</td>
    <td width="50%"><img src=".github/readme/disco-turn.webp" alt="A turn on the disco floor"><br><b>Your turn</b> · two randomizers to choose from, on a floor that keeps changing.</td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/disco-fork.webp" alt="Choosing between two roads"><br><b>Side roads</b> · see what is ahead on each road before you choose.</td>
    <td width="50%"><img src=".github/readme/disco-arena.webp" alt="A 3D game on the dancefloor"><br><b>3D games</b> · everyone on the floor at once, moved from the phones.</td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/xmas-turn6.webp" alt="The sleigh on the board"><br><b>Midnight Sleigh</b> · the Christmas world: sleighs, presents and a star-shaped road.</td>
    <td width="50%"><img src=".github/readme/halloween-setup.webp" alt="Setup screen, Halloween"><br><b>Midnight Crypt</b> · the Halloween world: monsters, candies and golden pumpkins.</td>
  </tr>
</table>

## Run it

```bash
pnpm install
pnpm dev            # http://localhost:5173 on the TV (F11); phones join through the QR code on the setup screen
pnpm party          # party night: the built game, faster to load on phones, same address
pnpm party:https    # the same through an https tunnel, so the games that use the phone's motion sensors work
pnpm test           # game rules, 3D game rules, icons, New Year wording
```

Phones only give a page their motion sensors over https. `pnpm party:https` opens a tunnel with [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) (install it first) and puts its address in the QR code. With plain `pnpm party`, those games are played by touch instead. Any other https tunnel to port 5173 works too: `PHONE_URL=https://your-tunnel pnpm party`.

**Admin**: whoever runs the party opens `/admin.html` on their phone instead of scanning the code. They play like everyone else, and can also move the cards on and launch a mini-game whenever they like.

**Settings**: press **Esc** for language, volumes and graphics. If the laptop heats up or stutters, choose **Graphics → Low** and keep 30 fps. Every card and challenge is listed in the game: Esc → *All cards*.

The game saves after every turn. If the page dies, reload and press **Resume**.

## Controls

**Phones.** The setup screen shows a QR code (the laptop's address on the Wi-Fi, so phones must be on the same network). A phone that joins appears in the lineup; it shows *ready* once its player taps **I'm ready**, and the game starts when everyone is. During the game the phone stays quiet with your stars, gifts, bag and crew, and only vibrates and takes the full screen when it's your call: pick how to roll, choose a target, buy the star, answer a vote, play a minigame. A button on the pocket view pulls the TV's camera back to show the whole board for a moment. A phone that locks or reloads reconnects to its player by itself.

**Laptop.** Space / Enter / click answers for any phone that's stuck (first sensible option) and skips popups; the screen says when an asked phone is offline. Esc opens the settings.

## How it plays

- **Sleighs and crews**: pick *Solo* (a sleigh each) or random crews of 2, 3 or 4 on the setup screen. Crews share a sleigh and a score and take the reins in turn. The driver moves it, picks up every floating 🎁 it passes (worth 1 to 4), and gets the tile's effect. Passing another sleigh is an overtake (it hops over); landing on one is a bump that steals 2 🎁 from its richest rider.
- **Stars**: they are only bought, never given. Several ⭐ wait on the road (4 or more in the club, 2 elsewhere, up to 10 for a table of 16). One costs 20 🎁 when you pass it (14 at the end of the VIP lane), a crew pays together, and another one appears elsewhere. While the gifts are cursed, the stars are too: driving past one costs you a star. In the star auction, the highest bid buys one. Ranking is stars, then gifts. Everyone starts on a random tile with 10 🎁. The prices are set by a simulation in `rules.test.ts`: over 5 rounds a player buys one or two stars, the leader three or four.
- **Randomizers**: each turn offers two of the six at random: a die, two dice, a coin, a roulette, a card, a d20. The shop sells tickets for the others.
- **Items** (names from the Christmas skin): Kramptus Glove (steal 5 gifts), Golden Bell (pick up to 12 tiles), Santa's Compass (pick 1 to 10), Armoured Stocking (blocks a drink or a theft), Christmas Cracker (someone takes a shot), Chimney Key (jump right before the star), Velvet Gloves (steal 10 gifts). A shop shows two items and two tickets.
- **Tiles**: Gift, Mulled Wine (drink cards), Kramptus (chaos and theft), Duel (with stakes), Chimney (warp), Naughty List (d20), Christmas Eve (bar game), Market. The club adds Game, Jackpot and Trap.
- **Group games**: everyone plays at once on their phone, on Game tiles and at the end of every round. The first five get 10, 8, 6, 4 and 3 🎁, the last one drinks 3.
  - Everyone's answer shows on the TV until the countdown ends: the card ladder, rock-paper-scissors, pick a side, against the crowd, bet on the wheel, lucky seven, star auction, the quiz, who's most likely to, cheers, never have I ever.
  - Phones and TV together: sweep a torch over the dark TV with your phone, draw a word while one forger has no idea what it is, find the one picture your screen shares with the TV, hold your phone like the one on the TV, throw balls into the cups, photograph something of the right colour, follow the compass, pull the rope.
  - On the phone itself: on the beat, a tapping race, quick draw, a sequence to repeat, higher or lower, the trapped bauble, counting reindeer.
- **Districts** (club): the district decides the game. Rhythm on the dancefloor, drinking games at the bar, reflexes in the arcade, bets in the casino, races at the rink, countdowns and auctions on the rooftop.
- **Side roads** (club): the VIP lane, backstage, the secret level, the back alley and the express lane leave the main road and come back further on. The game says what's ahead before you choose, and you get a reward at the exit.
- **Events**: a surprise after most rounds, such as cursed gifts, +3 tiles for everyone, a power cut, a share or steal vote, a raffle, swapped places, gift rain, a thief. The last round pays double.

## How it's built

Svelte 5 · [Threlte](https://threlte.xyz) 8 (three.js) · Rapier physics for the dice · pmndrs postprocessing · Tone.js (every sound effect is synthesized)

| Where | What |
|---|---|
| `src/lib/rules.ts` | the pure game rules, tested (`pnpm test`) |
| `src/lib/director.ts`, `games.ts`, `stage.ts` | the game flow (turns, tiles, events), the group games, and what both use to talk to the screen |
| `relay.ts`, `src/lib/phones.svelte.ts`, `src/lib/protocol.ts` | the phone link: a websocket relay inside Vite, and the game's side (each phone's view, `ask()` for answers) |
| `src/phone/` | the phone app (`phone.html`): joining, the pocket view, questions, minigames |
| `src/lib/content.ts`, `content.disco.ts`, `content.halloween.ts` | every card and challenge, in both languages |
| `src/lib/theme.ts`, `skins.ts` | each world's vocabulary and icons |
| `src/scene/` | the 3D board, cast, dice and camera (`cast.ts`, `xmas.ts`: procedural sleigh, reindeer, tree and props) |

Characters come from [Kenney](https://kenney.nl)'s Graveyard Kit and Holiday Kit (CC0, in `public/models`). The original Halloween-only version is tagged `halloween-v1`.

