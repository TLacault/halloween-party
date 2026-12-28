import { iconCanvas } from '../lib/icons'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { Box3, CanvasTexture, SRGBColorSpace, Vector3, type Object3D, type Mesh } from 'three'
import { HW } from '../lib/theme'
import { christmasCharacter } from './cast'
import { discoCharacter } from './disco/cast'

const loader = new GLTFLoader()
const cache = new Map<string, Promise<GLTF>>()

export const loadModel = (name: string) => {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`/models/${name}.glb`))
  return cache.get(name)!
}

/** A fresh copy of a Kenney model, shadows on. Skinned characters need the skeleton-aware clone.
 *  At Christmas, a player slot (`character-*`) gives that slot's Christmas character instead,
 *  unless `monster` is set (Kramptus' jumpscare is still a monster). */
export async function cloneModel(name: string, monster = false): Promise<{ object: Object3D; animations: import('three').AnimationClip[] }> {
  if (name.startsWith('disco-')) return discoCharacter(name, await monsterHeight())
  if (!HW && !monster && name.startsWith('character-')) return christmasCharacter(name, await monsterHeight(), async (n) => (await cloneModel(n)).object)
  const g = await loadModel(name)
  const o = skeletonClone(g.scene) as Object3D
  o.traverse((c) => {
    const m = c as Mesh
    if (m.isMesh) (m.castShadow = true), (m.receiveShadow = true)
  })
  return { object: o, animations: g.animations }
}

let height: Promise<number> | null = null
/** How tall the Kenney monsters stand, so the Christmas cast fits the same seats and nameplates. */
const monsterHeight = () =>
  (height ??= cloneModel('character-vampire', true).then(({ object }) => new Box3().setFromObject(object).getSize(new Vector3()).y))

const iconCache = new Map<string, CanvasTexture>()
/** A tile's icon, embossed: a light rim under dark ink, as a texture. */
export function iconTexture(icon: string, size = 512) {
  const key = icon + size
  if (iconCache.has(key)) return iconCache.get(key)!
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.globalAlpha = 0.45
  g.drawImage(iconCanvas(icon, '#ffffff', size, 2.4), 0, size * 0.012)
  g.globalAlpha = 1
  g.drawImage(iconCanvas(icon, '#140b1e', size, 2.4), 0, 0)
  const t = new CanvasTexture(c)
  t.anisotropy = 8
  t.colorSpace = SRGBColorSpace
  iconCache.set(key, t)
  return t
}

/** A character-die face: a big number instead of pips. */
export function numberFace(n: number) {
  const s = 256
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = '#f6f1e4'
  g.fillRect(0, 0, s, s)
  g.strokeStyle = '#1fbf5f'
  g.lineWidth = 16
  g.strokeRect(14, 14, s - 28, s - 28)
  g.fillStyle = n === 0 ? '#8a8f9c' : '#c3102b'
  g.font = '800 150px Unbounded, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(String(n), s / 2, s / 2 + 8)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** Snow-white die face with red pips. */
export function dieFace(n: number) {
  const s = 256
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = '#f6f1e4'
  g.fillRect(0, 0, s, s)
  const grd = g.createRadialGradient(s / 2, s / 2, s * 0.2, s / 2, s / 2, s * 0.75)
  grd.addColorStop(0, 'rgba(0,0,0,0)')
  grd.addColorStop(1, 'rgba(40,60,90,0.35)')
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
  g.fillStyle = '#c3102b'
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
