// The seeded games must be the same on every phone and fit in their time; directions must be judged around the circle. Run: pnpm test
import assert from 'node:assert/strict'
import { DOT, TALL, apart, combination, crowd, dots, elbow, loners, slot, tableSize, troubles, tug, volleys, wrap } from './logic.ts'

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
console.log('phone games ok')
