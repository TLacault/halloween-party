// Secret pairs (couples, crushes). Configured from a hidden panel (Ctrl+Shift+Y), never shown by name.
// The game then "randomly" lands two-player challenges and ambiguous questions on them.
const KEY = 'mc-sync'
export const norm = (n: string) => n.trim().toLowerCase()

function load(): [string, string][] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export const secret = $state({ open: false, pairs: load() })

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(secret.pairs))
  } catch {}
}

const same = (p: [string, string], a: string, b: string) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a)

export function togglePair(a: string, b: string) {
  a = norm(a)
  b = norm(b)
  if (!a || !b || a === b) return
  const i = secret.pairs.findIndex((p) => same(p, a, b))
  if (i >= 0) secret.pairs.splice(i, 1)
  else secret.pairs.push([a, b])
  persist()
}

export const isPair = (a: string, b: string) => secret.pairs.some((p) => same(p, norm(a), norm(b)))

/** Pairs where both people are actually playing, as [nameA, nameB] in their game spelling. */
export function activePairs<T extends { name: string }>(players: T[]): [T, T][] {
  const out: [T, T][] = []
  for (const [a, b] of secret.pairs) {
    const pa = players.find((p) => norm(p.name) === a)
    const pb = players.find((p) => norm(p.name) === b)
    if (pa && pb) out.push([pa, pb])
  }
  return out
}

export function partnersOf<T extends { name: string }>(player: T, players: T[]) {
  return activePairs(players).flatMap(([a, b]) => (a === player ? [b] : b === player ? [a] : []))
}
