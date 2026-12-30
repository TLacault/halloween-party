import assert from 'node:assert/strict'
import {
  BOARD, LOOP, NEXT, PREV, QUESTS, QUEST_AT, WHEEL, ZONES, distances, moveStar, nextStar, offer, placeStars, starCount, questTiles, useMap, walk,
  resolveDrink, tickRound, steal, ranking, scatterPiles,
  cardOutcome, coinOutcome, d20Outcome, doubleOutcome, ALLEY_MAX, GAME_PRIZE, LAP_BONUS, STAR_PRICE, START_GIFTS, VIP_PRICE, type Rng, makeTeams, teamRanking, driverOf, type Game, type Player,
} from './rules.ts'

const player = (id: string, extra: Partial<Player> = {}): Player => ({
  id, name: id, color: '', avatar: '', gifts: 0, stars: 0, items: [], sips: 0, shots: 0, bottoms: 0, given: 0, stolen: 0, wins: 0, effects: [], ...extra,
})
const game = (players: Player[], extra: Partial<Game> = {}): Game => ({
  players, teams: makeTeams(players, 1), turn: 0, round: 1, rounds: 12, mood: 'night', moodRounds: 0, lastEvent: '', started: true, over: false,
  stars: [], piles: Array(BOARD.length).fill(0), ...extra,
})

// Both maps: loops with no two same tiles touching and a drink and a gift in every stretch of 6, side quests that merge back.
for (const map of ['classic', 'disco'] as const) {
  useMap(map)
  assert.equal(BOARD[0], 'start')
  for (let i = 0; i < LOOP; i++) {
    assert.notEqual(BOARD[i], BOARD[(i + 1) % LOOP], `${map}: tiles ${i} and ${i + 1} match`)
    const w = [0, 1, 2, 3, 4, 5].map((k) => BOARD[(i + k) % LOOP])
    assert.ok(w.includes('punch') && w.includes('gift'), `${map}: window at ${i} lacks a drink or a gift`)
  }
  for (const l of [NEXT, PREV, ZONES, QUEST_AT]) assert.equal(l.length, BOARD.length)
  assert.ok(BOARD.every(Boolean) && NEXT.every((n) => n.length === 1 || n.length === 2))
  assert.equal(NEXT.filter((n) => n.length === 2).length, QUESTS.length)
  assert.ok(distances(0).every(Number.isFinite), 'every tile can be reached')
}
assert.equal(LOOP, 72)
assert.equal(new Set(ZONES).size, 6)
for (const q of QUESTS) {
  const t = questTiles(q)
  assert.equal(walk(q.from, t.length + 1, (o) => o[1]).to, q.to)
  assert.equal(walk(q.from, 1).to, q.from + 1)
  assert.equal(walk(t[0], -1).to, q.from)
}

// Character dice are all fair-average gambles.
assert.equal(WHEEL.length, 12)

assert.deepEqual(walk(70, 3), { path: [71, 0, 1], to: 1, lapped: true })
assert.deepEqual(walk(1, -3), { path: [0, 71, 70], to: 70, lapped: false })

assert.deepEqual(cardOutcome(12, '♥'), { steps: 10, gifts: 2, drink: undefined })
assert.equal(cardOutcome(1, '♠').drink, 2)
assert.deepEqual(d20Outcome(1), { steps: 0, drink: 'shot' })
assert.equal(d20Outcome(20).steps, 10)
assert.equal(d20Outcome(7).steps, 4)
assert.equal(doubleOutcome(1, 4).drink, 'shot')
assert.equal(doubleOutcome(3, 3).gifts, 5)

{
  const g = game([player('a'), player('b')], { mood: 'mulled' })
  assert.deepEqual(resolveDrink(g, 'a', 2).map((h) => h.drink), [4])
  assert.equal(g.players[0].sips, 4)
}
{
  const g = game([player('a', { effects: [{ kind: 'shield', rounds: 9 }] }), player('b')])
  assert.equal(resolveDrink(g, 'a', 'shot')[0].drink, 0)
  assert.equal(g.players[0].effects.length, 0)
}
{
  // buddies both ways must not loop forever
  const g = game([
    player('a', { effects: [{ kind: 'buddy', rounds: 2, target: 'b' }] }),
    player('b', { effects: [{ kind: 'buddy', rounds: 2, target: 'a' }] }),
  ])
  assert.deepEqual(resolveDrink(g, 'a', 3).map((h) => h.id), ['a', 'b'])
}
{
  const g = game([player('a', { effects: [{ kind: 'mirror', rounds: 3 }] }), player('b')])
  const hits = resolveDrink(g, 'a', 'shot')
  assert.equal(hits[0].id, 'b')
  assert.equal(g.players[1].shots, 1)
}
{
  const g = game([player('a', { effects: [{ kind: 'six', rounds: 1 }] })], { mood: 'aurora', moodRounds: 1 })
  tickRound(g)
  assert.equal(g.players[0].effects.length, 0)
  assert.equal(g.mood, 'night')
}
{
  // stealing: capped by what they have, blocked by a stocking
  const a = player('a', { gifts: 3 })
  const b = player('b')
  assert.equal(steal(a, b, 5), 3)
  assert.deepEqual([a.gifts, b.gifts, b.stolen], [0, 3, 3])
  const c = player('c', { gifts: 9, effects: [{ kind: 'shield', rounds: 99 }] })
  assert.equal(steal(c, b, 5), 0)
  assert.equal(c.gifts, 9)
  assert.equal(c.effects.length, 0)
}
assert.deepEqual(ranking([player('a', { gifts: 40 }), player('b', { stars: 1 }), player('c', { gifts: 41 })]).map((p) => p.id), ['b', 'c', 'a'])
{
  const g = game([player('a')])
  g.teams[0].pos = 5
  scatterPiles(g, 10, 4)
  assert.equal(g.piles.filter((v) => v > 0).length, 10)
  assert.equal(g.piles.filter((v) => v < 0).length, 4)
  assert.equal(g.piles[0], 0)
  placeStars(g)
  for (let i = 0; i < 50; i++) {
    assert.equal(new Set(g.stars).size, starCount(g))
    for (const s of g.stars) assert.ok(s !== 0 && g.piles[s] === 0 && distances(5)[s] >= 3)
    const old = nextStar(g, 5)
    moveStar(g, old)
    assert.ok(!g.stars.includes(old))
  }
  const [x, y] = offer()
  assert.notEqual(x, y)
}
{
  // Crews: as even as possible, never above the size, everyone placed once.
  const ps = 'abcdefghij'.split('').map((id) => player(id))
  for (const [size, want] of [[1, [1,1,1,1,1,1,1,1,1,1]], [2, [2,2,2,2,2]], [3, [3,3,2,2]], [4, [4,3,3]]] as const) {
    const t = makeTeams(ps, size)
    assert.deepEqual(t.map((x) => x.members.length).sort().reverse(), [...want], `size ${size}`)
    assert.equal(new Set(t.flatMap((x) => x.members)).size, 10)
  }
  const g = game(ps.slice(0, 4), {})
  g.teams = makeTeams(g.players, 2, () => 0)
  g.players[0].stars = 1
  const top = teamRanking(g)[0]
  assert.ok(top.members.includes(g.players[0].id))
  // Members take the reins in turn.
  const t = g.teams[0]
  const first = driverOf(g).id
  t.drives++
  assert.notEqual(driverOf(g).id, first)
  t.drives++
  assert.equal(driverOf(g).id, first)
}

// ─── The economy: whole games on the real board, with the director's payouts, and one seed so it never flickers ───
function economy(n: number, rounds: number, size = 1, games = 60) {
  let seed = n * 1000 + rounds * 10 + size
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))
  const ROLL: Record<Rng, () => { steps: number; gifts?: number }> = {
    die: () => ({ steps: int(1, 6) }), double: () => doubleOutcome(int(1, 6), int(1, 6)), coin: () => coinOutcome(rnd() < 0.5),
    wheel: () => WHEEL[int(0, 11)], card: () => cardOutcome(int(1, 13), (['♥', '♦', '♣', '♠'] as const)[int(0, 3)]), d20: () => d20Outcome(int(1, 20)),
  }
  const stars: number[][] = []
  let stops = 0, broke = 0
  for (let k = 0; k < games; k++) {
    const g = game(Array.from({ length: n }, (_, i) => player(`p${i}`, { gifts: START_GIFTS })), { rounds })
    g.teams = makeTeams(g.players, size, rnd)
    for (const t of g.teams) t.pos = int(0, LOOP - 1)
    placeStars(g, rnd)
    scatterPiles(g, undefined, 0, rnd)
    const pay = (p: Player, x: number) => (p.gifts = Math.max(0, p.gifts + (x > 0 && g.mood === 'fever' ? 2 * x : x)))
    const party = () => {
      const o = [...g.players].sort(() => rnd() - 0.5)
      GAME_PRIZE.slice(0, Math.max(1, n - 1)).forEach((x, i) => o[i] && pay(o[i], x))
    }
    for (g.round = 1; g.round <= rounds; g.round++) {
      if (g.round === rounds) g.mood = 'fever'
      for (g.turn = 0; g.turn < g.teams.length; g.turn++) {
        const t = g.teams[g.turn]
        const p = driverOf(g)
        const seg = ROLL[offer(rnd)[0]]()
        pay(p, seg.gifts ?? 0)
        for (let i = 0; i < seg.steps; i++) {
          const q = QUEST_AT[t.pos]
          // With money in hand the driver takes the road to the nearest star, otherwise any.
          const roads = NEXT[t.pos]
          t.pos = roads[p.gifts >= STAR_PRICE ? (roads.length > 1 && Math.min(...g.stars.map((s) => distances(roads[1])[s])) < Math.min(...g.stars.map((s) => distances(roads[0])[s])) ? 1 : 0) : int(0, roads.length - 1)]
          if (q && !QUEST_AT[t.pos]) {
            if (q.id === 'vip') p.gifts >= VIP_PRICE ? (pay(p, -VIP_PRICE), p.stars++) : pay(p, 5)
            else if (q.id === 'alley') pay(p, rnd() < 0.5 ? Math.min(ALLEY_MAX, p.gifts) : -Math.ceil(p.gifts / 2))
            else pay(p, q.id === 'secret' && rnd() < 0.5 ? 10 : q.id === 'express' ? 6 : 0)
          }
          if (t.pos === 0) pay(p, LAP_BONUS)
          if (g.piles[t.pos] > 0) pay(p, g.piles[t.pos]), (g.piles[t.pos] = 0)
          if (g.stars.includes(t.pos)) {
            stops++
            if (p.gifts >= STAR_PRICE) pay(p, -STAR_PRICE), p.stars++, moveStar(g, t.pos, rnd)
            else broke++
          }
        }
        const kind = BOARD[t.pos]
        if (kind === 'gift') pay(p, rnd() < 0.75 ? int(3, 6) : rnd() < 0.5 ? 6 : 0)
        else if (kind === 'jackpot') pay(p, int(2, 12))
        else if (kind === 'duel') pay(rnd() < 0.5 ? p : g.players[int(0, n - 1)], 5)
        else if (kind === 'naughty') pay(p, rnd() < 0.5 ? 3 : -3)
        else if (kind === 'shop') p.gifts >= 6 && rnd() < 0.5 && pay(p, -4)
        else if (kind === 'game') party()
        else if (kind === 'punch' || kind === 'krampus') pay(p, rnd() < 0.2 ? 5 : rnd() < 0.15 ? -4 : 0)
      }
      party()
      scatterPiles(g, undefined, 0, rnd)
      if (g.round < rounds - 1 && rnd() < 0.6) for (const p of g.players) rnd() < 0.3 && pay(p, 5)
    }
    // Per vehicle: crews add their stars up.
    stars.push(g.teams.map((t) => t.members.reduce((a, id) => a + g.players.find((p) => p.id === id)!.stars, 0)).sort((a, b) => b - a))
  }
  const avg = (f: (s: number[]) => number) => stars.reduce((a, s) => a + f(s), 0) / games
  return { mean: avg((s) => s.reduce((a, b) => a + b, 0) / s.length), first: avg((s) => s[0]), none: avg((s) => s.filter((x) => !x).length / s.length), broke: broke / stops }
}
// A typical player buys one or two stars, the leader about three, and few end with none.
for (const n of [4, 13]) {
  const e = economy(n, 5)
  assert.ok(e.mean >= 1.1 && e.mean <= 2 && e.first >= 2 && e.first <= 4 && e.none <= 0.25 && e.broke <= 0.35, `${n} players: ${JSON.stringify(e)}`)
}
// `node --experimental-strip-types src/lib/rules.test.ts --economy` prints every table size.
if (process.argv.includes('--economy'))
  for (const [n, r, size] of [[2, 5], [4, 4], [4, 5], [4, 8], [8, 5], [13, 4], [13, 5], [13, 8], [13, 12], [16, 5], [16, 12], [13, 5, 2], [12, 5, 4]])
    console.log(`${n} players, ${r} rounds, ${size ?? 1} per ride`, Object.entries(economy(n, r, size)).map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  '))

console.log('rules ok')
