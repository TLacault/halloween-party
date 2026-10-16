import { CatmullRomCurve3, Vector3 } from 'three'
import { BOARD } from './rules'

// The path: a wobbly loop around the central crypt, wide enough for a 21:9 screen.
const ctrl: Vector3[] = []
for (let i = 0; i < 24; i++) {
  const t = (i / 24) * Math.PI * 2
  const r = 1 + 0.09 * Math.sin(3 * t + 0.6) + 0.05 * Math.cos(5 * t)
  ctrl.push(new Vector3(Math.cos(t) * 13 * r, 0, Math.sin(t) * 7.6 * r))
}
export const curve = new CatmullRomCurve3(ctrl, true, 'centripetal')
export const tiles = curve.getSpacedPoints(BOARD.length).slice(0, BOARD.length)

/** Where a pawn stands: spread around the tile centre when several share it. */
export function pawnSpot(tile: number, slot: number, crowd: number): [number, number, number] {
  const c = tiles[tile]
  if (crowd <= 1) return [c.x, 0, c.z]
  const a = (slot / crowd) * Math.PI * 2
  const r = 0.5
  return [c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r]
}

/** Dice land on the stone altar at the front of the island. */
export const ALTAR: [number, number, number] = [0, 0, 3.2]
