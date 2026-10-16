import assert from 'node:assert/strict'
import { BOARD, walk, resolveDrink, tickRound, clockTime, type Game, type Player } from './rules.ts'

const player = (id: string, extra: Partial<Player> = {}): Player => ({
  id, name: id, color: '', avatar: '', pos: 0, souls: 0, sips: 0, shots: 0, bottoms: 0, given: 0, effects: [], ...extra,
})
const game = (players: Player[], extra: Partial<Game> = {}): Game => ({
  players, turn: 0, round: 1, rounds: 12, mood: 'night', moodRounds: 0, lastEvent: '', started: true, over: false, ...extra,
})

assert.equal(BOARD.length, 48)
assert.equal(BOARD[0], 'start')
for (let i = 0; i < BOARD.length; i++) assert.notEqual(BOARD[i], BOARD[(i + 1) % BOARD.length], `tiles ${i} and ${i + 1} match`)

assert.deepEqual(walk(46, 3), { path: [47, 0, 1], to: 1, lapped: true })
assert.deepEqual(walk(1, -3), { path: [0, 47, 46], to: 46, lapped: false })

{
  const g = game([player('a'), player('b')], { mood: 'blood' })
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
  const g = game([player('a', { effects: [{ kind: 'six', rounds: 1 }] })], { mood: 'rave', moodRounds: 1 })
  tickRound(g)
  assert.equal(g.players[0].effects.length, 0)
  assert.equal(g.mood, 'night')
}
assert.deepEqual(clockTime(1, 12), { h: 21, m: 0, frac: 0 })
assert.equal(clockTime(13, 12).h, 0)

console.log('rules ok')
