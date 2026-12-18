import assert from 'node:assert/strict'
import {
  BOARD, SUPER_DICE, WHEEL, walk, resolveDrink, tickRound, clockTime, steal, ranking, scatterPiles, placeStar,
  cardOutcome, d20Outcome, doubleOutcome, makeTeams, teamRanking, driverOf, type Game, type Player,
} from './rules.ts'

const player = (id: string, extra: Partial<Player> = {}): Player => ({
  id, name: id, color: '', avatar: '', gifts: 0, stars: 0, items: [], sips: 0, shots: 0, bottoms: 0, given: 0, stolen: 0, wins: 0, effects: [], ...extra,
})
const game = (players: Player[], extra: Partial<Game> = {}): Game => ({
  players, teams: makeTeams(players, 1), turn: 0, round: 1, rounds: 12, mood: 'night', moodRounds: 0, lastEvent: '', started: true, over: false,
  star: 20, piles: Array(BOARD.length).fill(0), wild: 'coin', ...extra,
})

assert.equal(BOARD.length, 48)
assert.equal(BOARD[0], 'start')
for (let i = 0; i < BOARD.length; i++) {
  assert.notEqual(BOARD[i], BOARD[(i + 1) % BOARD.length], `tiles ${i} and ${i + 1} match`)
  const w = [0, 1, 2, 3, 4, 5].map((k) => BOARD[(i + k) % BOARD.length])
  assert.ok(w.includes('punch') && w.includes('gift'), `window at ${i} lacks a drink or a gift`)
}

// Character dice are all fair-average gambles.
for (const [k, faces] of Object.entries(SUPER_DICE)) assert.equal(faces.reduce((a, b) => a + b, 0), 21, k)
assert.equal(WHEEL.length, 10)

assert.deepEqual(walk(46, 3), { path: [47, 0, 1], to: 1, lapped: true })
assert.deepEqual(walk(1, -3), { path: [0, 47, 46], to: 46, lapped: false })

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
  assert.equal(g.piles[g.star], 0)
  for (let i = 0; i < 50; i++) {
    placeStar(g)
    const d = Math.abs(g.star - 5)
    assert.ok(g.star !== 0 && Math.min(d, 48 - d) >= 10)
  }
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
assert.deepEqual(clockTime(1, 12), { h: 21, m: 0, frac: 0 })
assert.equal(clockTime(13, 12).h, 0)

console.log('rules ok')
