import type { Tx } from '../lib/settings.svelte'

/** The 3D games: everyone at once on the TV, phones as gamepads (`askPad`). Best first in the returned ranking. */
export interface Arena { id: string; icon: string; title: Tx; text: Tx; play(ids: string[]): Promise<string[]> }
export const ARENAS: Arena[] = []
