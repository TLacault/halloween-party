// No Christmas word may survive the New Year skin: skins every string literal of the game and looks for leftovers.
// node --experimental-strip-types scripts/skin.mjs [--dump] (--dump prints each skinned string that changed)
import { readFileSync, globSync } from 'node:fs'
import { NEWYEAR, skinFor } from '../src/lib/skins.ts'

const skin = skinFor(NEWYEAR)
const BAD = /no[ëe]l|christmas|xmas|santa|\bsapin|tra[iî]neau|sleigh|\brennes?\b|reindeer|lutin|\bel(f|ves)\b|vin chaud|mulled|chaussette|stocking|chemin[ée]e|chimney|kramp|p[ôo]le nord|north pole|papillote|blizzard|neige|snow|grelot|jingle|(?<!é)b[ûu]che|avalanche|hotte\b|\bgui\b|mistletoe|patinoire|igloo|flocon|boréal|northern light|veill[ée]e|cracker|guirlande|bauble|yule|naughty|vilain|frozen lamppost|lampadaire gelé|boules? de no|pain d'épice|gingerbread|🎅|🧝|🦌|☃|❄|🛷|🎄|🧦|🌨|🏔|🤶|⛄|🧱|🌿/i
// Ids in the code, never shown. (Below, spotify queries and image paths are skipped too.)
const KEYS = /^(xmas|classic|snowball|blizzard|mulled|stocking|cracker|krampus|chimney|naughty)$/
const files = globSync('src/**/*.{ts,svelte}').filter((f) => !/halloween|skins\.ts|theme\.ts|icon|scene\/|test\./.test(f))
let bad = 0
for (const f of files) {
  const src = readFileSync(f, 'utf8').replace(/^\s*(\/\/|import ).*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<style>[\s\S]*/, '')
  for (const [lit] of src.matchAll(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g)) {
    const s = lit.slice(1, -1).replace(/\\(['"`])/g, '$1')
    const out = skin(s)
    if (process.argv.includes('--dump') && out !== s) console.log(`${f}: ${out}`)
    if (!KEYS.test(s) && !/spotify|url\(\/phone/.test(f + s) && BAD.test(out)) bad++, console.log(`✗ ${f}: ${out}`)
  }
}
if (bad) throw new Error(`${bad} strings still sound like Christmas in the disco`)
console.log(`skin ok, ${files.length} files`)
