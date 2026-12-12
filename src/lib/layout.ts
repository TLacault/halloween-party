import { CatmullRomCurve3, Vector3 } from 'three'
import { BOARD } from './rules'

// A winding path: hooks in toward the crypt on both sides, and a bone bridge rising behind it.
// [x, z, height]
const CTRL: [number, number, number][] = [
  [5, 7.2, 0], [9, 7.4, 0], [12.5, 6, 0], [13.8, 3, 0], [11.5, 1.2, 0], [8.5, 1.5, 0], [7, -0.8, 0], [9, -3, 0],
  [12.5, -3.8, 0], [14, -6.5, 0.4], [11.5, -9, 1.2], [7.5, -9.2, 1.8], [4, -7.8, 2.2], [0, -8.6, 2.4], [-4, -7.8, 2.2],
  [-7.5, -9.2, 1.8], [-11.5, -9, 1.2], [-14, -6.5, 0.4], [-12.5, -3.8, 0], [-9, -3, 0], [-7, -0.8, 0], [-8.5, 1.5, 0],
  [-11.5, 1.2, 0], [-13.8, 3, 0], [-12.5, 6, 0], [-9, 7.4, 0], [-5, 7.2, 0], [-2, 8.2, 0], [2, 8.2, 0],
]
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
export const ALTAR: [number, number, number] = [0, 0, 3.2]

/** Where the sleigh is drawn right now (it glides between tiles). The camera and spotlight follow it. */
export const sleighAt = new Vector3(tiles[0].x, tiles[0].y, tiles[0].z)
