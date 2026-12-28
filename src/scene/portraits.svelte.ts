// Small renders of each monster for the HUD and the turn banner. One throwaway WebGL context, five renders.
import { AmbientLight, AnimationMixer, DirectionalLight, PerspectiveCamera, Scene, WebGLRenderer, SRGBColorSpace } from 'three'
import { cloneModel } from './models'
import { AVATARS, DISCO } from '../lib/theme'
import { clubEnvironment, groove } from './disco/kit'

export const portraits: Record<string, string> = $state({})

let started = false
export async function renderPortraits() {
  if (started) return
  started = true
  const size = 256
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(size, size)
  renderer.outputColorSpace = SRGBColorSpace
  const scene = new Scene()
  scene.add(new AmbientLight('#b8a8ff', 1.6))
  const key = new DirectionalLight('#fff2dd', 3)
  key.position.set(1.5, 2.5, 3)
  scene.add(key)
  const rim = new DirectionalLight('#a35cff', 2.5)
  rim.position.set(-2, 1.5, -2)
  scene.add(rim)
  if (DISCO) scene.environment = clubEnvironment(renderer)
  const cam = new PerspectiveCamera(30, 1, 0.1, 20)
  cam.position.set(0.35, 0.9, 2.4)
  cam.lookAt(0, 0.62, 0)

  for (const name of AVATARS) {
    const { object, animations } = await cloneModel(name)
    object.scale.setScalar(1.6)
    object.rotation.y = 0.35
    const idle = animations.find((a) => a.name === 'idle')
    if (idle) {
      const mixer = new AnimationMixer(object)
      mixer.clipAction(idle).play()
      mixer.update(0.4)
    }
    scene.add(object)
    const dots = groove.dots.value // no mirror-ball spots on a portrait
    groove.dots.value = 0
    renderer.render(scene, cam)
    groove.dots.value = dots
    portraits[name] = renderer.domElement.toDataURL('image/png')
    scene.remove(object)
  }
  renderer.dispose()
  renderer.forceContextLoss()
}
