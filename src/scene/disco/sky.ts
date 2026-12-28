// Fireworks and confetti, all moved on the graphics card. They live in front of the camera, wherever it looks,
// so a star bought at the far end of the board is celebrated just as well as one in the middle.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector3, type Camera,
} from 'three'

const N = 420
type Shape = (i: number, r: () => number) => [number, number, number]
const heart: Shape = (i, r) => {
  const t = (i / N) * Math.PI * 2, k = 0.9 + 0.1 * r()
  return [(16 * Math.sin(t) ** 3 * k) / 17, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k) / 17, 0]
}
const ball: Shape = (_, r) => {
  const y = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - y * y), k = 0.86 + 0.14 * r()
  return [Math.cos(a) * s * k, y * k, Math.sin(a) * s * k]
}
const SHAPES: Shape[] = [
  ball,
  (i, r) => (i % 3 ? [Math.cos(i) * (0.97 + 0.03 * r()), Math.sin(i) * 0.35, Math.sin(i) * 0.93] : (ball(i, r).map((v) => v * 0.45) as [number, number, number])), // a ring round a core
  heart,
  (i, r) => {
    // a five-pointed star, drawn along its edge
    const u = (i / N) * 10, k = Math.floor(u), f = u - k, P = (n: number) => [Math.sin((n / 5) * Math.PI) * (n % 2 ? 0.42 : 1), Math.cos((n / 5) * Math.PI) * (n % 2 ? 0.42 : 1)]
    const [a, b] = [P(k), P(k + 1)], j = 0.95 + 0.05 * r()
    return [(a[0] + (b[0] - a[0]) * f) * j, (a[1] + (b[1] - a[1]) * f) * j, 0]
  },
  (i, r) => ball(i, r).map((v, k) => v * (k === 1 ? 0.7 : 0.8)) as [number, number, number], // willow: slow, golden, falls far
]
const WILLOW = 4

const geos = SHAPES.map((shape) => {
  const pos = new Float32Array(N * 3), seed = new Float32Array(N)
  for (let i = 0; i < N; i++) pos.set(shape(i, Math.random), i * 3), (seed[i] = Math.random())
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('seed', new BufferAttribute(seed, 1))
  return g
})
const RISE = 0.55

export function fireworks(slots = 9) {
  const rockets = Array.from({ length: slots }, () => {
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
      uniforms: {
        uT: { value: 9 }, uR: { value: 4 }, uFall: { value: 1 }, uAt: { value: new Vector3() }, uRight: { value: new Vector3() }, uUp: { value: new Vector3() },
        uA: { value: new Color() }, uB: { value: new Color() }, uPx: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uT, uR, uFall, uPx; uniform vec3 uAt, uRight, uUp, uA, uB;
        varying vec3 vC;
        void main() {
          float t = uT - ${RISE}; vec3 back = cross(uRight, uUp), p; float a, size;
          if (t < 0.) { // the rocket climbs, its sparks strung out behind it
            float k = max(0., uT / ${RISE} - seed * .35);
            p = uAt - uUp * uR * 1.5 * pow(1. - k, 2.) + uRight * sin(seed * 60.) * .05;
            a = (1. - seed) * step(seed, .3); size = 2.2; vC = vec3(1., .85, .55);
          } else {
            float life = 1.5 + seed * .9 + uFall * .5, f = 1. - exp(-t * (3.4 - uFall));
            vec3 d = uRight * position.x + uUp * position.y + back * position.z;
            p = uAt + d * uR * f; p.y -= uFall * t * t * (.5 + .3 * uFall);
            a = pow(max(0., 1. - t / life), 1.4) * (t > .7 ? .55 + .45 * sin(t * 34. + seed * 90.) : 1.);
            size = 3.6 - t * .7; vC = mix(uA, uB, smoothstep(.15, .9, t + seed * .3)) + vec3(1.) * exp(-t * 9.);
          }
          vC *= a * 1.7;
          vec4 v = viewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * v; gl_PointSize = a > .01 ? max(1.5, size * uPx * 40. / -v.z) : 0.;
        }`,
      fragmentShader: `varying vec3 vC; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * (smoothstep(.5, 0., d) * .6 + smoothstep(.2, .05, d)), 1.); }`,
    })
    const points = new Points(geos[0], mat)
    points.frustumCulled = false
    points.visible = false
    points.renderOrder = 20
    return points
  })
  let n = 0
  const PAIRS = [['#ff2f9a', '#ffd23f'], ['#00d5ff', '#ffffff'], ['#ffc531', '#ff5a1f'], ['#a35cff', '#ff5ad0'], ['#2bff9a', '#00d5ff'], ['#ff3344', '#ffc531']]
  const f = new Vector3()
  /** One rocket somewhere in view: `x`, `y` from -1 to 1 across the screen. */
  function launch(camera: Camera, x: number, y: number, px: number, gold = false) {
    const p = rockets[n++ % slots], u = (p.material as ShaderMaterial).uniforms, kind = Math.floor(Math.random() * SHAPES.length)
    const D = 24, h = Math.tan((19 / 180) * Math.PI) * D
    p.geometry = geos[kind]
    u.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0)
    u.uUp.value.setFromMatrixColumn(camera.matrixWorld, 1)
    camera.getWorldDirection(f)
    u.uAt.value.copy(camera.position).addScaledVector(f, D).addScaledVector(u.uRight.value, x * h * 1.7).addScaledVector(u.uUp.value, y * h)
    u.uT.value = 0
    u.uR.value = (kind === 2 || kind === 3 ? 1.9 : 2.5) + Math.random() * 0.8
    u.uFall.value = kind === WILLOW ? 1 : 0.35
    u.uPx.value = px
    const pair = gold || kind === WILLOW ? PAIRS[2] : PAIRS[Math.floor(Math.random() * PAIRS.length)]
    u.uA.value.set(pair[0]), u.uB.value.set(pair[1])
    p.visible = true
  }
  function update(dt: number) {
    for (const p of rockets) {
      const t = ((p.material as ShaderMaterial).uniforms.uT.value += dt)
      if (t > RISE + 3) p.visible = false
    }
  }
  return { rockets, launch, update }
}

/** Paper falling through the frame, for ever and nowhere else: each piece wraps round inside a box that follows the camera. */
export function confetti(count: number) {
  const g = new InstancedBufferGeometry()
  const quad = new PlaneGeometry(0.16, 0.1)
  g.index = quad.index
  g.setAttribute('position', quad.attributes.position)
  const seed = new Float32Array(count * 4)
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random()
  g.setAttribute('seed', new InstancedBufferAttribute(seed, 4))
  const mat = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uClock: { value: 0 }, uAmount: { value: 0 }, uWind: { value: 0 }, uMid: { value: new Vector3() }, uTint: { value: new Color('#ffffff') }, uOwn: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uClock, uAmount, uWind, uOwn; uniform vec3 uMid, uTint; varying vec3 vC;
      const vec3 BOX = vec3(30., 20., 22.);
      void main() {
        vec3 q = seed.xyz * BOX;
        q.y -= uClock * (1.6 + seed.w * 1.5);
        q.x += uWind * uClock * (5. + seed.y * 5.) + sin(uClock * (1. + seed.x) + seed.z * 20.) * .5;
        q = mod(q - uMid, BOX) - BOX * .5 + uMid;
        float a = uClock * (3. + seed.w * 5.) + seed.y * 40., b = uClock * (2. + seed.z * 3.) + seed.x * 30.;
        vec3 p = position; p.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.yz; p.xz = mat2(cos(b), -sin(b), sin(b), cos(b)) * p.xz;
        vec3 hue = .55 + .55 * cos(6.283 * (seed.w * 3. + vec3(0., .33, .67)));
        float near = smoothstep(3., 7., distance(q, cameraPosition));
        vC = mix(uTint, hue, uOwn) * (.45 + .85 * abs(sin(a)));
        gl_Position = projectionMatrix * viewMatrix * vec4(q + p * step(seed.x * .98 + .01, uAmount) * near, 1.);
      }`,
    fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.); }`,
  })
  const mesh = new Mesh(g, mat)
  mesh.frustumCulled = false
  return { mesh, u: mat.uniforms }
}
