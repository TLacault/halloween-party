// The disco look: everything that doesn't move on its own is baked into a few big meshes sharing one
// glossy material. Colour, glow, metal, roughness and blink phase live in the vertices, so a whole
// district (Kenney models included) costs one draw call, and one more for its reflection in the floor.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, Euler, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PMREMGenerator, Quaternion, Scene, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { loadModel } from '../models'

export type V3 = [number, number, number]
/** `phase` > 0 blinks: neighbours with growing phases make a chase. */
export type Look = { p?: V3; r?: V3; s?: number | V3; glow?: number; metal?: number; rough?: number; phase?: number }

/** Shared by every disco shader. `beat` counts beats, `lights` dims the neon (blackout, evil), `ball` is where the mirror ball hangs. */
export const groove = {
  beat: { value: 0 }, time: { value: 0 }, lights: { value: 1 }, dots: { value: 1 }, dotCol: { value: new Color('#ffffff') }, ball: { value: new Vector3(0, 6, -2) },
}

/** The mirror ball's spots of light sweeping over whatever is at `w`. */
export const DOTS = /* glsl */ `
uniform float uTime, uDots; uniform vec3 uBall, uDotCol;
vec3 ballDots(vec3 w) {
  vec3 d = w - uBall; float l = length(d); d /= l;
  float lat = acos(clamp(d.y, -1., 1.)) * 9.;
  float row = floor(lat), n = 7. + 5. * sin(row * .35);
  float lon = (atan(d.z, d.x) + uTime * (mod(row, 2.) < .5 ? .16 : .13)) * n / 1.5708;
  float id = fract(sin(row * 12.9898 + floor(mod(lon, n * 4.)) * 78.233) * 43758.5453);
  vec2 f = vec2(fract(lon) - .5, fract(lat) - .5);
  float s = smoothstep(.3, .1, max(abs(f.x), abs(f.y))) * step(.5, id);
  return uDotCol * mix(vec3(1.), .6 + .4 * cos(6.283 * (id + vec3(0., .33, .67))), .55) * s * uDots * clamp(16. / l, .25, 1.2);
}`

export const uniforms = () => ({ uBeat: groove.beat, uTime: groove.time, uLights: groove.lights, uDots: groove.dots, uDotCol: groove.dotCol, uBall: groove.ball })

export const gloss = new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1 })
gloss.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, uniforms())
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 fx; varying vec4 vFx; varying vec3 vW;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vFx = fx; vec4 wp = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      vW = (modelMatrix * wp).xyz;`)
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec4 vFx; varying vec3 vW; uniform float uBeat, uLights;${DOTS}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFx.z;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFx.y;')
    .replace('#include <emissivemap_fragment>', `
      float g = vFx.x;
      if (vFx.w > 0.) g *= .12 + .88 * step(.5, fract(vFx.w - uBeat * .5));
      totalEmissiveRadiance += vColor.rgb * g * uLights + ballDots(vW) * (.12 + diffuseColor.rgb * .5);`)
}

const col = new Color()
const m4 = new Matrix4()
const euler = new Euler()
const quat = new Quaternion()
const one = new Vector3()
const matrix = ({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Look) =>
  new Matrix4().compose(new Vector3(...p), quat.setFromEuler(euler.set(...r)), typeof s === 'number' ? one.setScalar(s) : one.set(...s))

export class Kit {
  private parts: BufferGeometry[] = []
  private frame = new Matrix4()

  /** Runs `draw` with everything it adds placed, turned and scaled together. */
  at(where: Look, draw: () => void) {
    const before = this.frame
    this.frame = before.clone().multiply(matrix(where))
    draw()
    this.frame = before
  }
  add(geo: BufferGeometry, color: string | Float32Array, o: Look = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    const n = g.attributes.position.count
    const fx = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) fx.set([o.glow ?? 0, o.metal ?? 0, o.rough ?? 0.35, o.phase ? ((o.phase % 1) + 1) % 1 || 1 : 0], i * 4)
    g.setAttribute('fx', new BufferAttribute(fx, 4))
    let c = color as Float32Array
    if (typeof color === 'string') {
      col.set(color)
      c = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3)
    }
    g.setAttribute('color', new BufferAttribute(c, 3))
    this.parts.push(g.applyMatrix4(m4.multiplyMatrices(this.frame, matrix(o))))
    return this
  }
  /** Rounded edges catch the light: nearly every box is one. */
  box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, o: Look = {}) {
    const r = Math.min(w, h, d) * 0.22
    return this.add(r < 0.006 ? new BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(r, 0.08)), color, { p: [x, y, z], ...o })
  }
  cyl(top: number, bottom: number, h: number, color: string, x = 0, y = 0, z = 0, o: Look = {}, seg = 14) {
    return this.add(new CylinderGeometry(top, bottom, h, seg), color, { p: [x, y, z], ...o })
  }
  cone(r: number, h: number, color: string, x = 0, y = 0, z = 0, o: Look = {}, seg = 8) {
    return this.add(new ConeGeometry(r, h, seg), color, { p: [x, y, z], ...o })
  }
  ball(r: number, color: string, x = 0, y = 0, z = 0, o: Look = {}, seg = 12) {
    return this.add(new SphereGeometry(r, seg, Math.ceil(seg * 0.7)), color, { p: [x, y, z], ...o })
  }
  torus(R: number, r: number, color: string, x = 0, y = 0, z = 0, o: Look = {}, arc = Math.PI * 2) {
    return this.add(new TorusGeometry(R, r, 6, 24, arc), color, { p: [x, y, z], ...o })
  }
  /** A neon tube through points. */
  neon(points: V3[], color: string, o: Look = {}, r = 0.045, round = true) {
    const c = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, round ? 'centripetal' : 'catmullrom', round ? 0.5 : 0)
    return this.add(new TubeGeometry(c, points.length * (round ? 6 : 8), r, 6), color, { glow: 2.2, ...o })
  }
  /** A Kenney model, its little palette texture turned into vertex colours. Load it first (`loadModels`). */
  model(name: string, o: Look = {}) {
    for (const { geo, colors } of loaded.get(name) ?? []) this.add(geo, colors, { rough: 0.3, ...o })
    return this
  }
  geometry() {
    const g = mergeGeometries(this.parts)
    this.parts = []
    return g
  }
  mesh() {
    return new Mesh(this.geometry(), gloss)
  }
}

const loaded = new Map<string, { geo: BufferGeometry; colors: Float32Array }[]>()
export async function loadModels(names: string[]) {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  for (const name of names) {
    if (loaded.has(name)) continue
    const { scene } = await loadModel(name)
    scene.updateMatrixWorld(true)
    const out: { geo: BufferGeometry; colors: Float32Array }[] = []
    scene.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const geo = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrixWorld)
      const m = mesh.material as MeshStandardMaterial
      const img = m.map?.image as ImageBitmap | undefined
      let px: Uint8ClampedArray | undefined
      if (img) {
        ctx.canvas.width = img.width
        ctx.canvas.height = img.height
        ctx.drawImage(img, 0, 0)
        px = ctx.getImageData(0, 0, img.width, img.height).data
      }
      const uv = geo.attributes.uv
      const colors = new Float32Array(geo.attributes.position.count * 3)
      for (let i = 0; i < colors.length / 3; i++) {
        if (img && px) {
          const k = (Math.min(img.height - 1, Math.floor(uv.getY(i) * img.height)) * img.width + Math.min(img.width - 1, Math.floor(uv.getX(i) * img.width))) * 4
          col.setRGB(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255, 'srgb')
        } else col.copy(m.color)
        colors.set([col.r, col.g, col.b], i * 3)
      }
      out.push({ geo, colors })
    })
    loaded.set(name, out)
  }
}

/** What chrome and gloss reflect: a dark club with neon strips and lamps. */
export function clubEnvironment(renderer: WebGLRenderer) {
  const room = new Scene()
  const lamp = (c: string, power: number, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const o = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(power) }))
    o.position.set(x, y, z)
    room.add(o)
  }
  room.background = new Color('#0a0614')
  lamp('#ff2d95', 7, 0.6, 5, 9, -9, 3, 0)
  lamp('#00d5ff', 7, 0.6, 5, 9, 9, 3, 0)
  lamp('#8a4bff', 6, 10, 3, 0.6, 0, 3, -9)
  lamp('#ffc46b', 7, 8, 2.5, 0.6, 0, 5, 9)
  for (let i = 0; i < 9; i++) lamp('#ffffff', 11, 1.1, 0.3, 1.1, (i % 3) * 5 - 5, 9, Math.floor(i / 3) * 5 - 5)
  lamp('#2a1050', 1, 22, 0.4, 22, 0, -6, 0)
  const pmrem = new PMREMGenerator(renderer)
  const tex = pmrem.fromScene(room, 0.03).texture
  pmrem.dispose()
  return tex
}
