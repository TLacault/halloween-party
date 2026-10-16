import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { CanvasTexture, SRGBColorSpace, type Object3D, type Mesh } from 'three'

const loader = new GLTFLoader()
const cache = new Map<string, Promise<GLTF>>()

export const loadModel = (name: string) => {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`/models/${name}.glb`))
  return cache.get(name)!
}

/** A fresh copy of a Kenney model, shadows on. Skinned characters need the skeleton-aware clone. */
export async function cloneModel(name: string) {
  const g = await loadModel(name)
  const o = skeletonClone(g.scene) as Object3D
  o.traverse((c) => {
    const m = c as Mesh
    if (m.isMesh) (m.castShadow = true), (m.receiveShadow = true)
  })
  return { object: o, animations: g.animations }
}

const emojiCache = new Map<string, CanvasTexture>()
/** Emoji (or text) drawn into a texture, for tile icons and dice. */
export function emojiTexture(emoji: string, size = 256) {
  const key = emoji + size
  if (emojiCache.has(key)) return emojiCache.get(key)!
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.font = `${size * 0.72}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(emoji, size / 2, size / 2 + size * 0.04)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  emojiCache.set(key, t)
  return t
}

/** Bone-white die face with blood-red pips. */
export function dieFace(n: number) {
  const s = 256
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = '#efe6d2'
  g.fillRect(0, 0, s, s)
  const grd = g.createRadialGradient(s / 2, s / 2, s * 0.2, s / 2, s / 2, s * 0.75)
  grd.addColorStop(0, 'rgba(0,0,0,0)')
  grd.addColorStop(1, 'rgba(60,30,10,0.45)')
  g.fillStyle = grd
  g.fillRect(0, 0, s, s)
  const spots: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.27, 0.27], [0.73, 0.73]],
    3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
    4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
    5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
    6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
  }
  g.fillStyle = '#b3001b'
  for (const [x, y] of spots[n]) {
    g.beginPath()
    g.arc(x * s, y * s, n === 1 ? s * 0.13 : s * 0.085, 0, Math.PI * 2)
    g.fill()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** Deterministic random so the graveyard looks the same every launch. */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}
