<script lang="ts">
  // The last picture of the night: the top three on the stage, under the mirror ball.
  import { T, useTask } from '@threlte/core'
  import { AnimationMixer, Group } from 'three'
  import type { Player } from '../../lib/rules'
  import { cloneModel } from '../models'
  import { Kit } from './kit'

  let { players }: { players: Player[] } = $props()
  const PLACES = [[0, 1.5, '#ffc531'], [-2.15, 1, '#dfe6ff'], [2.15, 0.65, '#ff9a4a']] as const

  const k = new Kit()
  PLACES.forEach(([x, h, c], i) => {
    k.cyl(0.98, 1.02, h, '#160b2e', x, h / 2 + 0.07, 0, { rough: 0.15, metal: 0.55 }, 32)
    for (const y of [0.12, h + 0.05]) k.torus(1, 0.05, c, x, y, 0, { r: [Math.PI / 2, 0, 0], glow: 2 })
    for (let j = 0; j <= i; j++) k.box(0.13, 0.4, 0.06, c, x + (j - i / 2) * 0.24, h * 0.55, 1.02, { glow: 1.6 }) // I, II, III
  })
  const steps = k.mesh()
  const cast = $state<{ rig: Group; i: number }[]>([])
  const mixers: AnimationMixer[] = []
  players.slice(0, 3).forEach(async (p, i) => {
    const { object, animations } = await cloneModel(p.avatar)
    const rig = new Group().add(object)
    object.scale.setScalar(2.1)
    rig.position.set(PLACES[i][0], PLACES[i][1] + 0.1, 0)
    const mixer = new AnimationMixer(object)
    const clip = animations.find((a) => a.name === (i ? 'jump' : 'emote-yes'))
    if (clip) mixer.clipAction(clip).play().timeScale = i ? 0.75 : 0.6
    mixers.push(mixer)
    cast.push({ rig, i })
  })
  useTask((dt) => mixers.forEach((m) => m.update(dt)))
</script>

<T.Group position={[0, 0, 0.6]}>
  <T is={steps} />
  {#each cast as c (c.i)}<T is={c.rig} />{/each}
</T.Group>
