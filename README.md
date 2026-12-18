<img src=".github/readme/banner.webp" alt="Midnight Sleigh: a 3D party board game for one big screen" width="100%">

<p align="center">
  <img src="https://img.shields.io/badge/Svelte-5-ff9a8a?style=flat-square&logo=svelte&logoColor=white" alt="Svelte 5">
  <img src="https://img.shields.io/badge/three.js-Threlte-ffd17b?style=flat-square&logo=threedotjs&logoColor=white" alt="three.js">
  <img src="https://img.shields.io/badge/players-2%E2%80%9310-bba8ff?style=flat-square" alt="2 to 10 players">
  <img src="https://img.shields.io/badge/lang-FR%20%C2%B7%20EN-c2394d?style=flat-square" alt="French and English">
</p>

A 3D drinking board game for one big screen, played from everyone's phone. 2 to 10 players scan a QR code, pick a name and a character, and the phone becomes their remote and their pocket scoreboard. Kramptus stole Santa's sleighs: alone or in crews of up to 4, take turns at the reins, grab the gifts on the road, buy stars, and at midnight the one with the fewest stars goes bottoms up.

It comes in two worlds, picked on the setup screen: **Midnight Sleigh** (*Le Traîneau de Minuit*), a star-shaped road around a Christmas tree, and **Midnight Crypt** (*La Crypte de Minuit*), a skull-shaped road ridden in an open hearse. Same rules, different world. French by default, English in the settings.

<table>
  <tr>
    <td width="50%"><img src=".github/readme/xmas-setup.webp" alt="Setup screen, Christmas"><br><b>Setup</b> · name the crew, pick the theme and how many rounds until midnight.</td>
    <td width="50%"><img src=".github/readme/xmas-turn0.webp" alt="Picking a randomizer"><br><b>Your turn</b> · pick one of six randomizers; the banner shows the next 12 tiles.</td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/xmas-turn6.webp" alt="The sleigh on the board"><br><b>On the road</b> · the driver moves the sleigh and collects every gift it passes.</td>
    <td width="50%"><img src=".github/readme/xmas-turn3.webp" alt="A truth card"><br><b>Cards</b> · truth or dare, drink cards, duels; refuse and you take a shot.</td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/halloween-setup.webp" alt="Setup screen, Halloween"><br><b>Midnight Crypt</b> · the Halloween world: monsters, candies and golden pumpkins.</td>
    <td width="50%"><img src=".github/readme/halloween-turn2.webp" alt="The hearse on the skull road"><br><b>The skull road</b> · green-fire eye sockets, the dice altar in the nose, gravestone teeth.</td>
  </tr>
</table>

## Run it

```bash
pnpm install
pnpm dev            # http://localhost:5173 on the TV (F11); phones join through the QR code on the setup screen
pnpm test           # the pure game rules
```

**Narrator**: Piper TTS runs in a worker on the CPU, leaving the GPU to the 3D scene (French `tom`, English `alan`). The first launch downloads the voice (about 63 MB) and keeps it in the browser; until then the browser's own voice stands in. Open the page a few minutes before people arrive.

**Spotify** (optional) goes through a local proxy (`~/Documents/brain/_web`, `pnpm dev`, port 3000; set `BRAIN_PORT` if it's elsewhere). Open Spotify on the PC first so there's an active device. The game shows what's playing, lowers the volume while the narrator talks, and switches playlists on events. Without the proxy the game runs the same, just without music integration.

**Settings**: press **Esc** for language, volumes, narrator, music and graphics. If the laptop heats up or stutters, choose **Graphics → Low** and keep 30 fps. Every card and challenge is listed in the game: Esc → *All cards*.

The game saves after every turn. If the page dies, reload and press **Resume**.

## Controls

**Phones.** The setup screen shows a QR code (the laptop's address on the Wi-Fi, so phones must be on the same network). A phone that joins appears in the lineup; it shows *ready* once its player taps **I'm ready**, and the game starts when everyone is. During the game the phone stays quiet with your stars, gifts, bag and crew, and only vibrates and takes the full screen when it's your call: pick how to roll, choose a target, buy the star, answer a vote, play a minigame. A phone that locks or reloads reconnects to its player by itself.

**Laptop.** Space / Enter / click answers for any phone that's stuck (first sensible option) and skips popups; the screen says when an asked phone is offline. Esc opens the settings.

## How it plays

- **Sleighs and crews**: pick *Solo* (a sleigh each) or random crews of 2, 3 or 4 on the setup screen. Crews share a sleigh and a score and take the reins in turn. The driver moves it, picks up every floating 🎁 it passes (worth 1 to 4), and gets the tile's effect. Passing another sleigh is an overtake (it hops over); landing on one is a bump that steals 2 🎁 from its richest rider.
- **Stars**: one ⭐ waits on the road and costs 15 🎁 when a sleigh passes it (a crew pays together), then flies elsewhere. Ranking is stars, then gifts. Three **bonus stars** at midnight: biggest thief, minigame champion, biggest drinker.
- **Randomizers**: every turn the driver picks one of six, free:
  - their monster's own die (every die sums to 21 but gambles differently: skeleton 3-3-3-4-4-4, vampire 0-0-1-6-7-7, zombie 1-1-1-2-6-10, ghost 1–6, keeper 0-2-4-4-5-6)
  - two dice (a 1 = shot, a double = +5 🎁), a coin (8, or 1 plus sips), a roulette (0–12 with gifts and shots), a card (♥ gifts, ♠ sips), a d20 (half; a natural 20 makes everyone drink, a natural 1 is a shot).
- **Items** from the Christmas Market (max 3): Kramptus Glove (steal 5), Golden Bell (roll twice), Santa's Compass (pick 1–10), Armoured Stocking (blocks a drink or a theft), Cracker (someone's shot), Chimney Key (jump before the star).
- **Tiles**: Gift, Mulled Wine (drink cards), Kramptus (chaos and theft), Snowball Duel (with stakes), Chimney (warp), Naughty List (d20), Christmas Eve (group game), Mistletoe (truth or dare), Market.
- **End of every round**: a minigame for everyone at once, each on their phone, the big screen showing the race: Express Wrapping (tap), Reindeer Sprint (left-right), Midnight Sharp (stop a hidden clock at 10.00), Chop the Tree, Snowball Quick Draw, Jingle Bells (Simon), Higher or Lower.
- **Group games on the phones**: secret votes, *Never have I ever* answered privately, counting reindeer with a number pad, the trapped bauble passed phone to phone. The winner gets +6 🎁; the last one drinks and pays 2 🎁.
- **Events**: Mulled Wine Fever (sips ×2), Blizzard, Northern Lights, Avalanche, Kramptus' Tax, Secret Santa, Shooting Star, and the last hour (gifts ×2).

## How it's built

Svelte 5 · [Threlte](https://threlte.xyz) 8 (three.js) · Rapier physics for the dice · pmndrs postprocessing · Tone.js (every sound effect and the ambient drone are synthesized) · Piper TTS ([piper-tts-web](https://github.com/Mintplex-Labs/piper-tts-web))

| Where | What |
|---|---|
| `src/lib/rules.ts` | the pure game rules, tested (`pnpm test`) |
| `src/lib/director.ts` | the game flow: turns, tiles, events, minigames |
| `relay.ts`, `src/lib/phones.svelte.ts`, `src/lib/protocol.ts` | the phone link: a websocket relay inside Vite, and the game's side (each phone's view, `ask()` for answers) |
| `src/phone/` | the phone app (`phone.html`): joining, the pocket view, questions, minigames |
| `src/lib/content.ts`, `content.halloween.ts` | every card and challenge, in both languages |
| `src/lib/theme.ts` | each world's vocabulary and icons |
| `src/scene/` | the 3D board, cast, dice and camera (`cast.ts`, `xmas.ts`: procedural sleigh, reindeer, tree and props) |

Characters come from [Kenney](https://kenney.nl)'s Graveyard Kit and Holiday Kit (CC0, in `public/models`). The original Halloween-only version is tagged `halloween-v1`.

