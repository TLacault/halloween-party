import { CatmullRomCurve3, Vector3 } from 'three'
import { BOARD } from './rules'

// A five-pointed star, top point at the back (raised like a bridge), around the tree in the middle.
// Two extra points per edge keep the edges straight and the tips sharp. [x, z, height]
const STAR_R = 13, STAR_r = 6.6, STAR_Z = -0.6
const CTRL: [number, number, number][] = (() => {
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

/** Dice land on the stone altar at the front of the island. */
export const ALTAR: [number, number, number] = [0, 0, 2.7]

/** Where the sleigh is drawn right now (it glides between tiles). The camera and spotlight follow it. */
export const sleighAt = new Vector3(tiles[0].x, tiles[0].y, tiles[0].z)
