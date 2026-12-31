// The game has no emoji on screen. Code and card data still use emoji as short icon keys (and the
// Halloween skin swaps them), and every place that shows text turns them into line icons here:
// Lucide (generated into icon-data.ts by scripts/icons.mjs) plus a few drawn for the game.
import { NODES } from './icon-data'

export type Node = [string, Record<string, string>][]

/** Icons Lucide doesn't have, on its 24-unit grid with its stroke style. */
const CUSTOM: Record<string, Node> = {
  sleigh: [
    ['path', { d: 'M3 6v6a4 4 0 0 0 4 4h11l3-4' }],
    ['path', { d: 'M3 9h9l3 3h5' }],
    ['path', { d: 'M2 20h16a3 3 0 0 0 3-3' }],
    ['path', { d: 'M7 16v4M15 16v4' }],
  ],
  sock: [['path', { d: 'M9 2h7v9l-6 8a3.5 3.5 0 0 1-5.5-4.3L9 10z' }], ['path', { d: 'M9 6h7' }]],
  reindeer: [
    ['path', { d: 'M8 10 5 3M5 6 3 5M6.5 8 4 9M16 10l3-7M19 6l2-1M17.5 8 20 9' }],
    ['path', { d: 'M8 10h8l-1 7a3 3 0 0 1-6 0z' }],
    ['circle', { cx: '12', cy: '19', r: '1.5' }],
  ],
  pumpkin: [
    ['path', { d: 'M12 7c-2-1-6-1-7.5 2s-1 9 3 10.5c1.6.6 3 .2 4.5-.5 1.5.7 2.9 1.1 4.5.5 4-1.5 4.5-7.5 3-10.5S14 6 12 7z' }],
    ['path', { d: 'M12 7c-1.5 3-1.5 9 0 12.5M12 7c1.5 3 1.5 9 0 12.5' }],
    ['path', { d: 'M12 7c0-2 1-4 3-4.5' }],
  ],
  bat: [['path', { d: 'M12 9c-1-1-1.5-2-1.5-3l1.5 1 1.5-1c0 1-.5 2-1.5 3zM12 9c-2-2-6-3-10-1 2 1 2 3 2 5 2-1 4 0 5 2 1-1 2-2 3-2s2 1 3 2c1-2 3-3 5-2 0-2 0-4 2-5-4-2-8-1-10 1z' }]],
  coffin: [['path', { d: 'M9 2h6l3 6-3 14H9L6 8z' }], ['path', { d: 'M12 7v7M9.5 9.5h5' }]],
  snowman: [['circle', { cx: '12', cy: '7', r: '3.5' }], ['circle', { cx: '12', cy: '16', r: '5.5' }], ['path', { d: 'M6.5 13 3 11M17.5 13l3.5-2' }]],
  web: [
    ['path', { d: 'M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1' }],
    ['path', { d: 'M12 6l4.2 1.8L18 12l-1.8 4.2L12 18l-4.2-1.8L6 12l1.8-4.2z' }],
  ],
  discoball: [
    ['path', { d: 'M12 1v4' }],
    ['circle', { cx: '12', cy: '14', r: '8.5' }],
    ['path', { d: 'M3.5 14h17M5 9.5h14M5 18.5h14' }],
    ['path', { d: 'M12 5.5c-5 4.5-5 12.5 0 17M12 5.5c5 4.5 5 12.5 0 17' }],
  ],
  skate: [
    ['path', { d: 'M5 3h7v6l6 2.5a3 3 0 0 1 2 2.8V16H5z' }],
    ['circle', { cx: '8', cy: '19.5', r: '2' }],
    ['circle', { cx: '16.5', cy: '19.5', r: '2' }],
    ['path', { d: 'M9 6h3' }],
  ],
  firework: [
    ['path', { d: 'M12 9V3M12 15v6M9 12H3M15 12h6M9.9 9.9 6 6M14.1 9.9 18 6M9.9 14.1 6 18M14.1 14.1 18 18' }],
    ['circle', { cx: '12', cy: '12', r: '.6' }],
  ],
  devil: [
    ['path', { d: 'M5 3c0 3 1 5 3 6M19 3c0 3-1 5-3 6' }],
    ['circle', { cx: '12', cy: '14', r: '7' }],
    ['path', { d: 'M9 12.5l1.5 1M15 12.5l-1.5 1M9 17c2 1.3 4 1.3 6 0' }],
  ],
}

/** Emoji key → icon name. Anything missing is dropped from the screen, never shown as an emoji. */
const MAP: Record<string, string> = {
  '🎁': 'gift', '⭐': 'star', '🌟': 'star', '💫': 'sparkles', '✨': 'sparkles', '🧦': 'sock', '😈': 'devil',
  '🍺': 'beer', '🍻': 'wine', '🥂': 'wine', '🍷': 'wine', '🥃': 'glass-water', '🦌': 'reindeer',
  '♥': 'heart', '♦': 'diamond', '♣': 'club', '♠': 'spade', '🪨': 'mountain', '🔔': 'bell', '🔗': 'link',
  '🏆': 'trophy', '🛷': 'sleigh', '🧝': 'users', '🩸': 'droplet', '✋': 'hand', '🖐': 'hand', '👋': 'hand',
  '🪙': 'coins', '💰': 'coins', '🎄': 'tree-pine', '🧨': 'bomb', '💣': 'bomb', '🎲': 'dices', '🐉': 'dices',
  '6⃣': 'dice-6', '📜': 'scroll-text', '🧲': 'magnet', '🕛': 'clock-12', '🕰': 'clock', '⏱': 'timer',
  '📱': 'smartphone', '🎃': 'pumpkin', '🍬': 'candy', '⚰': 'coffin', '🦇': 'bat', '❄': 'snowflake', '🥶': 'snowflake',
  '🎅': 'gift', '🧛': 'venetian-mask', '🌨': 'cloud-snow', '🌫': 'cloud-fog', '🌿': 'leaf', '🧱': 'brick-wall',
  '🪦': 'tombstone', '🌌': 'moon-star', '🌙': 'moon', '🫳': 'hand-grab', '👑': 'crown', '🪞': 'shield',
  '👍': 'thumbs-up', '🎯': 'target', '🏹': 'target', '🥇': 'medal', '🥈': 'medal', '🥉': 'medal', '✓': 'check',
  '🙊': 'eye-off', '🙈': 'eye-off', '🤫': 'eye-off', '👁': 'eye', '👀': 'eye', '🐔': 'egg', '🧄': 'shield',
  '💀': 'skull', '🧟': 'skull', '👻': 'ghost', '🧤': 'boxing-glove', '🗝': 'key-round', '🎶': 'mic-vocal',
  '🗣': 'mic-vocal', '❓': 'circle-question-mark', '🤷': 'circle-question-mark', '🔄': 'repeat', '🏠': 'house',
  '🏘': 'house', '🏚': 'house', '🛍': 'shopping-bag', '💥': 'zap', '📵': 'wifi-off', '☃': 'snowman',
  '🔮': 'wand-sparkles', '🧚': 'sparkles', '🏔': 'mountain-snow', '🧪': 'flask-conical', '🧭': 'compass',
  '🌊': 'waves-horizontal', '🧶': 'shirt', '🪵': 'flame-kindling', '🕯': 'flame', '⚖': 'scale', '🤥': 'venetian-mask',
  '💬': 'message-circle', '🌹': 'rose', '💃': 'person-arms-spread', '🃏': 'spade', '🂡': 'spade',
  '😇': 'sparkles', '✕': 'x', '♪': 'disc', '🕸': 'web', '🌬': 'wind', '💨': 'wind', '🚧': 'ban', '📦': 'package',
  '✊': 'hand-fist', '🗡': 'sword', '👉': 'pointer', '🧻': 'scroll', '🎡': 'ferris-wheel', '👣': 'footprints',
  '⏮': 'skip-back', '⏸': 'pause', '▶': 'play', '⏭': 'skip-forward', '🎮': 'gamepad-2', '🎓': 'graduation-cap', '💻': 'laptop', '💞': 'heart-handshake',
  '⚙': 'settings', '🍾': 'bottle-wine', '🔥': 'flame', '😬': 'face-slightly-frowning', '🤡': 'venetian-mask', '📸': 'camera',
  '🎤': 'mic-vocal', '💋': 'heart', '🤝': 'handshake', '⚡': 'zap', '🏰': 'castle', '🎉': 'party-popper', '🐛': 'bug', '🧠': 'brain', '🗳': 'vote', '🕵': 'search',
  '🪩': 'discoball', '🕶': 'glasses', '🛣': 'route', '🔀': 'split', '🔦': 'flashlight', '🕹': 'joystick', '🎰': 'cherry',
  '🛼': 'skate', '🎆': 'firework', '🎇': 'firework', '🎟': 'ticket', '🎭': 'drama', '👾': 'ghost', '🌃': 'building',
  '🚗': 'car', '🚀': 'rocket', '🧊': 'snowflake', '🎈': 'party-popper', '🍸': 'martini', '🍹': 'martini', '💎': 'gem',
  '📄': 'file-text', '✂': 'scissors', '🔴': 'circle', '⚫': 'circle', '⬆': 'arrow-up', '⬇': 'arrow-down',
  '⬅': 'arrow-left', '➡': 'arrow-right', '↔': 'arrow-left-right', '🔨': 'hammer', '🌈': 'rainbow', '🏁': 'flag',
  '🤖': 'bot', '💡': 'lightbulb', '🕴': 'user-round-check', '🌪': 'tornado',
  '🎵': 'drum', '🎧': 'headphones', '📻': 'radio', '📼': 'cassette-tape', '☎': 'phone', '🎬': 'clapperboard', '🚨': 'siren',
  '🔑': 'key-round', '🧮': 'calculator', '🐍': 'worm', '🎳': 'circle-dot', '🎱': 'circle-dot', '🔐': 'vault', '🍋': 'citrus', '🪢': 'cable', '🥊': 'boxing-glove', '🛟': 'life-buoy',
  '🕺': 'person-arms-spread', '🎸': 'guitar', '☀': 'sun', '🍕': 'pizza', '🥙': 'sandwich', '💿': 'disc-3', '🏖': 'umbrella',
  '🎨': 'palette', '👯': 'copy', '🏓': 'cup-soda', '🐱': 'cat', '🐶': 'dog', '🧀': 'cheese', '🍰': 'cake-slice', '📞': 'phone', '🚕': 'car-taxi-front', '🚶': 'footprints',
  '⏪': 'rewind', '⏩': 'fast-forward', '🔁': 'repeat', '🧥': 'shirt', '👏': 'thumbs-up', '🍅': 'thumbs-down', '🚪': 'door-open', '🙅': 'ban',
}

// Emoji, with their variation selector / keycap tail.
const EMOJI = /(?:[\u{1F1E6}-\u{1F1FF}]{2}|[0-9#*]\uFE0F?\u20E3|[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2194\u2B05-\u2B07\u2B50\u2B55\u231A-\u23FF\u2660-\u2667\u2713\u2715\u25B6])\uFE0F?/gu

const keyOf = (e: string) => e.replace(/\uFE0F/g, '')
export const iconName = (e: string) => MAP[keyOf(e)]
const nodeOf = (name?: string): Node | undefined => (name ? (CUSTOM[name] ?? NODES[name]) : undefined)
/** An emoji key or an icon name. */
const lookup = (k: string) => nodeOf(iconName(k) ?? k)

const inner = (n: Node) => n.map(([tag, a]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')
/** An icon as inline SVG, sized to the text around it (1em) unless a class says otherwise. */
export function svg(name: string, cls = 'ic') {
  const n = nodeOf(name)
  return n ? `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner(n)}</svg>` : ''
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
/** Escapes text for {@html} and turns every emoji in it into an icon. */
export const ico = (s: string | number | undefined | null) => (s == null ? '' : iconize(esc(String(s))))
/** Same, for text that is already HTML (markdown output). */
export const iconize = (html: string) => html.replace(EMOJI, (e) => svg(iconName(e)))
/** Plain text with the emoji taken out (attributes, speech, the phone's title bar). */
export const noEmoji = (s: string) => s.replace(EMOJI, '').replace(/\s{2,}/g, ' ').trim()

const texCache = new Map<string, HTMLCanvasElement>()
/** An emoji key drawn as its icon on a transparent canvas, for 3D textures. */
export function iconCanvas(e: string, color: string, size = 256, width = 2.2, fill = false) {
  const key = `${e}|${color}|${size}|${width}|${fill}`
  const hit = texCache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const n = lookup(e)
  if (n) {
    const s = (size * 0.8) / 24
    g.translate(size * 0.1, size * 0.1)
    g.scale(s, s)
    g.strokeStyle = color
    g.lineWidth = width
    g.lineCap = g.lineJoin = 'round'
    g.fillStyle = color
    for (const [tag, a] of n) (fill && g.fill(path(tag, a)), g.stroke(path(tag, a)))
  }
  texCache.set(key, c)
  return c
}

function path(tag: string, a: Record<string, string>) {
  const p = new Path2D()
  const f = (k: string) => parseFloat(a[k] ?? '0')
  if (tag === 'path') return new Path2D(a.d)
  if (tag === 'circle') p.arc(f('cx'), f('cy'), f('r'), 0, Math.PI * 2)
  else if (tag === 'ellipse') p.ellipse(f('cx'), f('cy'), f('rx'), f('ry'), 0, 0, Math.PI * 2)
  else if (tag === 'line') p.moveTo(f('x1'), f('y1')), p.lineTo(f('x2'), f('y2'))
  else if (tag === 'rect') p.roundRect(f('x'), f('y'), f('width'), f('height'), f('rx'))
  else if (tag === 'polyline' || tag === 'polygon') {
    const pts = a.points.trim().split(/[\s,]+/).map(Number)
    for (let i = 0; i < pts.length; i += 2) (i ? p.lineTo : p.moveTo).call(p, pts[i], pts[i + 1])
    if (tag === 'polygon') p.closePath()
  }
  return p
}

/** Lucide names this file uses, for scripts/icons.mjs. */
export const LUCIDE = [...new Set(Object.values(MAP))].filter((n) => !CUSTOM[n])
