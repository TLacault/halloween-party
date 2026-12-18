import { CatmullRomCurve3, Vector3 } from 'three'
import { BOARD } from './rules'
import { HW } from './theme'

// A five-pointed star, top point at the back (raised like a bridge), around the tree in the middle.
// Two extra points per edge keep the edges straight and the tips sharp. [x, z, height]
const STAR_R = 13, STAR_r = 6.6, STAR_Z = -0.6
const STAR: [number, number, number][] = (() => {
  const v = Array.from({ length: 10 }, (_, k) => {
    const a = Math.PI / 2 + (k * Math.PI) / 5 // k = 0: the inner corner at the front
    const r = k % 2 ? STAR_R : STAR_r
    return [Math.cos(a) * r * 1.22, Math.sin(a) * r + STAR_Z] as const
  })
  return v.flatMap(([x, z], k) => {
    const [x2, z2] = v[(k + 1) % 10]
    return [0, 1 / 3, 2 / 3].map((f) => {
      const px = x + (x2 - x) * f
      const pz = z + (z2 - z) * f
      return [px, pz, Math.max(0, (-pz - 5.5) / 3.2)] as [number, number, number]
    })
  })
})()
// Halloween: a skull seen from above. Chin at the front (start), jaw, cheekbones, round cranium at the back.
// The eye sockets, nose and teeth are props (Decor.svelte, SKULL_FEATURES).
const SKULL: [number, number, number][] = (() => {
  const half: [number, number][] = [
    [0, 9], [-2.6, 8.8], [-4.3, 7.6], [-4.6, 5.6], [-5.6, 3.9], [-8.4, 3.1], [-11, 1.4], [-12.6, -1.6], [-12.8, -5],
    [-11.6, -8.4], [-8.8, -11], [-4.8, -12.6],
  ]
  const pts = [...half, [0, -13.1] as [number, number], ...half.slice(1).reverse().map(([x, z]) => [-x, z] as [number, number])]
  return pts.map(([x, z]) => [x, z, Math.max(0, (-z - 7.5) / 3)] as [number, number, number])
})()
export const SKULL_FEATURES = { eyes: [[-6.4, -3.6], [6.4, -3.6]] as [number, number][], eyeR: 2.4, teeth: { z: 7.65, from: -2.4, to: 2.4 } }
const CTRL = HW ? SKULL : STAR
export const curve = new CatmullRomCurve3(CTRL.map(([x, z, y]) => new Vector3(x, y, z)), true, 'centripetal')
export const tiles = curve.getSpacedPoints(BOARD.length).slice(0, BOARD.length)

/** Where a pawn stands: spread around the tile centre when several share it. */
export function pawnSpot(tile: number, slot: number, crowd: number): [number, number, number] {
  const c = tiles[tile]
  if (crowd <= 1) return [c.x, c.y, c.z]
  const a = (slot / crowd) * Math.PI * 2
  const r = 0.5
  return [c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r]
}

/** Where the dice, coin, roulette and cards land. Christmas: the centre of the star; the skull: its nose cavity. */
export const ALTAR: [number, number, number] = HW ? [0, 0, 4.4] : [0, 0, -1.2]
/** Christmas: the presents piled around the altar, on its back half so the camera keeps a clear view.
 *  The drawn card comes out of one of them. [x, z, model, yaw] */
export const ALTAR_PRESENTS: [number, number, string, number][] = HW
  ? []
  : Array.from({ length: 9 }, (_, k) => {
      const a = Math.PI * (0.92 + (k / 8) * 1.16) // from left, round the back, to right
      return [ALTAR[0] + Math.cos(a) * 3.25, ALTAR[2] + Math.sin(a) * 2.9, ['present-a-cube', 'present-b-round', 'present-a-rectangle', 'present-b-cube'][k % 4], k * 1.7]
    })

/** Where the sleigh is drawn right now (it glides between tiles). The camera and spotlight follow it. */
export const sleighAt = new Vector3(tiles[0].x, tiles[0].y, tiles[0].z)
