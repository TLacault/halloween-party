// The seeded games must be the same on every phone and fit in their time; directions must be judged around the circle. Run: pnpm test
import assert from 'node:assert/strict'
import { CARDS, CUPS, DOT, MATCH, TALL, THINGS, apart, colourScore, combination, crowd, cues, deal, dots, elbow, held, hsv, inCup, landing, loners, slot, tableSize, troubles, tug, volleys, wrap } from './logic.ts'

for (let k = 0; k < 200; k++) {
  const seed = k / 200
  const d = dots(seed)
  assert.deepEqual(d, dots(seed))
  const last = d.list.at(-1)!
  assert.ok(last.at + (last.ms ?? 0) < 28500, `dots end at ${last.at}`)
  for (const p of [...d.list, ...d.rush.flatMap((r) => r.pts)]) assert.ok(p.x > DOT && p.x < 1 - DOT && p.y > DOT && p.y < TALL - DOT, 'a dot off the board')
  // Two dots on screen at the same time never overlap.
  d.list.forEach((a, i) => d.list.slice(i + 1).forEach((b) => b.at - a.at < 900 && assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > DOT * 1.4, `dots on top of each other (${seed})`)))
  const c = combination(seed)
  c.forEach((a, i) => assert.ok(apart(a, c[i - 1] ?? 0) >= 79))
  assert.ok(troubles(seed, 24000).every((e) => e.at < 24000))
  assert.ok(volleys(seed, 20000).length > 20)
  // Never the same pose twice in a row, never two traps in a row, a trap keeps the last pose.
  const q = cues(seed)
  assert.deepEqual(q, cues(seed))
  q.forEach((a, i) => i && (assert.ok(!(a.trap && q[i - 1].trap)), a.trap ? assert.equal(a.want, q[i - 1].want) : assert.notEqual(a.want, q[i - 1].want), assert.notEqual(a.show, q[i - 1].want)))
  // Everybody has exactly one thing in common with the TV, every round.
  const { tv, hands } = deal(16, seed)
  for (const h of hands) for (let n = 0; n < MATCH.rounds; n++) assert.deepEqual(h.slice(n * 7, n * 7 + 6).filter((k) => tv[n].includes(k)), [h[n * 7 + 6]])
}
assert.ok(tableSize(0) === 1 && tableSize(0.99) > 0.6)

assert.equal(wrap(-10), 350)
assert.equal(apart(350, 10), 20)
assert.deepEqual(crowd({ a: 350, b: 10, c: 180 }, 40).sort(), ['a', 'b'])
assert.deepEqual(crowd({ a: 0, b: 90, c: 180 }, 40), [])
assert.deepEqual(crowd({ a: 0, b: 10, c: 180, d: 190 }, 40).sort(), ['a', 'b', 'c', 'd'])
assert.deepEqual(loners({ a: 355, b: 5, c: 90 }, 15), ['c'])
// Thirteen players sharing the circle evenly are all safe, with room to spare.
const even = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`p${i}`, wrap(i * (360 / 13) + (i % 2 ? 6 : -6))]))
assert.equal(loners(even, elbow(13)).length, 13)
assert.deepEqual([slot(0, 6), slot(359, 6), slot(60, 6), slot(300, 6)], [0, 0, 1, 5])
// Six against seven pull the same; together is twice as strong.
assert.ok(Math.abs(6 * tug(1, 6, false, 0) - 7 * tug(1, 7, false, 0)) < 1e-9)
assert.equal(tug(1, 6, true, 0), 2 * tug(1, 6, false, 0))
assert.ok(new Set(THINGS).size === 31 && new Set(CARDS.flat()).size === 31 && CARDS.length === 31)
assert.deepEqual([held(0, 1, 0), held(0, -1, 0), held(0, 0, 1), held(0, 0, -1), held(1, 0, 0), held(-1, 0, 0), held(0.6, 0.6, 0.5)], ['up', 'down', 'flat', 'over', 'left', 'right', null])
// From any lane, some throw reaches any cup.
for (const x0 of [-0.75, 0, 0.75]) for (const c of CUPS) {
  let ok = false
  for (let a = -1.1; a < 1.1; a += 0.02) for (let p = 0.3; p <= 1; p += 0.02) ok ||= inCup(c, landing(x0, a, p), 0)
  assert.ok(ok, `cup ${c.u},${c.d} out of reach from ${x0}`)
}
assert.deepEqual(hsv(255, 0, 0), [0, 1, 1])
assert.ok(colourScore(0, hsv(200, 20, 30)) > 85 && colourScore(0, hsv(30, 60, 200)) < 10 && colourScore(0, hsv(120, 118, 119)) < 60)
console.log('phone games ok')
