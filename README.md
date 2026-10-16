# Midnight Crypt 🎃

A 3D Halloween drinking board game for one big screen and a 2-button remote. 2–10 players, hot-seat.
Race around the graveyard, collect souls, and at midnight the poorest soul goes bottoms up.
French by default, English in the settings.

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
| **A** | roll, confirm, the left choice, stop the blade, pass the skull |
| **B** | risky roll (2 dice, a 1 = shot), the right choice, next player when picking |

Space / Enter / → / ↓ / PageDown / left click = A. ← / ↑ / PageUp / Backspace / right click = B.
Any other remote: use "Teach my remote" in setup.

The game saves after every turn. If the page dies, reload and press **Resume**.

## What's in it

- **Tiles**: Candy (souls, or a solo trial), Blood Offering (drink cards), Hex (chaos cards),
  Duel, Portal, Crypt (d20 saving throw), Haunting (group game), Confession (truth or dare).
- **Mini-games**: Stop the Blade, Quick Draw, Séance (Simon on 2 buttons), Grave Guess
  (higher/lower), Hot Skull (pass the remote), Count the Bats, Ouija Vote, Never Have I Ever.
- **Uses the table**: real d20s, a deck of cards (Ride the Hearse, High Card, Double or Nothing)
  and coins (Coin of Fate, Coin in the Coffin).
- **Board**: 48 tiles on a winding path, with a raised bone bridge behind the crypt.
- **Events** between rounds: Blood Moon (sips x2), Blackout (jumpscare plus a reaction round),
  Graveyard Rave, Ghost Train, the Reaper's Tax, and the Witching Hour finale (souls x2).

## Stack

Svelte 5 · Threlte 8 (three.js) · Rapier physics dice · pmndrs postprocessing · Tone.js (all SFX
and the drone are synthesized) · Piper TTS (piper-tts-web) · Kenney Graveyard Kit (CC0).

Content (both languages) lives in `src/lib/content.ts`, the game flow in `src/lib/director.ts`, and pure rules in
`src/lib/rules.ts` (`pnpm test`).
