# Le Traîneau de Minuit 🛷 (Midnight Sleigh)

A 3D Christmas drinking board game for one big screen and a 2-button remote. 2–10 players, hot-seat.
Kramptus stole Santa's sleigh and the monsters are all aboard: take turns at the reins, grab the gifts on
the road, buy stars, and at midnight the one with the fewest stars goes bottoms up.
French by default, English in the settings. Pick the theme on the setup screen: **Christmas** (Le Traîneau de Minuit) or **Halloween** (La Crypte de Minuit, a hearse, candies and golden pumpkins). Same rules, different world: Christmas is a star-shaped road around the tree, ridden in Santa's sleigh by a Christmas crew (Santa, an elf, a snowman, a gingerbread man and a reindeer: `src/scene/cast.ts`, with decorations and three of the characters from [Kenney's Holiday Kit](https://kenney.nl/assets/holiday-kit), CC0, in `public/models/holiday`); Halloween is a skull-shaped road (green-fire eye sockets, the dice altar in the nose, gravestone teeth) ridden in an open hearse by the monsters. Code: `src/lib/theme.ts` (vocabulary, icons) and `src/lib/content.halloween.ts` (decks). The original Halloween version is tagged `halloween-v1`.

**Every card and challenge** is listed in game: Esc → *Toutes les cartes*.

## Run it

```bash
pnpm install
pnpm dev            # http://127.0.0.1:5173, open it fullscreen (F11) on the TV
```

**Spotify** goes through Brain Web's proxy (`~/Documents/brain/_web`, `pnpm dev`, port 3000; set
`BRAIN_PORT` if it's elsewhere). Open Spotify on the PC first so there's an active device. The game shows
what's playing, lowers the volume while the narrator talks, and switches playlists on events (you can turn
that off in setup). Without Brain Web the game still runs; you just lose the music integration.

**Narrator**: Piper TTS in a worker, on the CPU so it leaves the GPU to the 3D scene (French `tom`,
English `alan`). The first launch downloads the voice (~63 MB) and keeps it in the browser. Until then the
browser's own voice stands in. Open the page a few minutes before people arrive.

**Settings**: press **Esc** (or the button on the setup screen) for language, volumes, narrator,
music and graphics. If the laptop heats up or stutters, choose **Graphics → Low** and keep 30 fps.

## Controls

| Button | Does |
|---|---|
| **A** | roll with the highlighted randomizer, confirm, the left choice, choose in a menu |
| **B** | next randomizer, the right choice, next in a menu or player list |

Space / Enter / → / ↓ / PageDown / left click = A. ← / ↑ / PageUp / Backspace / right click = B.
Any other remote: use "Teach my remote" in setup.

The game saves after every turn. If the page dies, reload and press **Resume**.

## How it plays

- **One sleigh for everyone** (Mario Party 9 style). The driver (whoever's turn it is) moves it, picks up
  every floating 🎁 it passes (worth 1 to 4: three sizes of present, or candy / lollipop / pumpkin bucket at Halloween), and gets the tile's effect. The driver sits up front.
- **Stars**: one ⭐ waits on the road and costs 15 🎁 when the sleigh passes it, then flies elsewhere.
  Ranking is stars, then gifts. Three **bonus stars** at midnight (biggest thief, minigame champion, biggest drinker).
- **Randomizers**: every turn the driver picks one of six (B cycles, A rolls), free: their monster's own die (all sum to 21, different gambles: skeleton 3-3-3-4-4-4,
  vampire 0-0-1-6-7-7, zombie 1-1-1-2-6-10, ghost 1–6, keeper 0-2-4-4-5-6), or two dice (a 1 = shot, a double = +5 🎁), coin (8 or 1 + sips), roulette (0–12 with gifts and shots),
  a card (♥ gifts, ♠ sips), a d20 (half, nat 20 everyone drinks, nat 1 shot). The banner shows the next 12 tiles.
- **Items** from the Christmas Market (max 3): Kramptus Glove (steal 5), Golden Bell (die twice),
  Santa's Compass (pick 1–10), Armoured Stocking (blocks a drink or theft), Cracker (someone's shot),
  Chimney Key (jump before the star).
- **Tiles**: Gift, Mulled Wine (drink cards), Kramptus (chaos and theft), Snowball Duel (with stakes),
  Chimney (warp), Naughty List (d20), Christmas Eve (group game), Mistletoe (truth or dare), Market.
- **End of every round**: a minigame for everyone, one after another with the remote: Express Wrapping
  (mash), Reindeer Sprint (A-B-A-B), Midnight Sharp (stop a hidden clock at 10.00), Chop the Tree,
  Snowball Quick Draw, Jingle Bells (Simon), Higher or Lower. Winner +6 🎁, last drinks and pays 2 🎁.
- **Events**: Mulled Wine Fever (sips x2), Blizzard, Northern Lights, Avalanche, Kramptus' Tax,
  Secret Santa, Shooting Star, and the last hour (gifts x2).

## Stack

Svelte 5 · Threlte 8 (three.js) · Rapier physics dice · pmndrs postprocessing · Tone.js (all SFX
and the drone are synthesized) · Piper TTS (piper-tts-web) · Kenney Graveyard Kit (CC0) characters; the sleigh, reindeer, tree and props are procedural (`src/scene/xmas.ts`).

Content (both languages) lives in `src/lib/content.ts`, the game flow in `src/lib/director.ts`, and pure rules in
`src/lib/rules.ts` (`pnpm test`).
