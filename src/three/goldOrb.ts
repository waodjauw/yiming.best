/**
 * 页尾「联系我」旁边的金色粒子球。
 *
 * - 斐波那契球面上均匀分布约 2,400 个点，外面套一圈倾斜的粒子环
 * - 点的半径随时间做轻微的噪声起伏，像在呼吸；朝向镜头的一面更亮
 * - 鼠标在区域里移动时，球跟着缓慢转向
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  NormalBlending,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three'
import type { SceneFactory, ThemeColors } from './types'

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uBreath;
  attribute float aSeed;
  varying float vLight;
  varying float vSeed;

  void main() {
    vec3 p = position;
    float n = sin(p.x * 3.1 + uTime * 0.9 + aSeed * 6.2831) * sin(p.y * 2.7 - uTime * 0.7) * sin(p.z * 2.3 + uTime * 0.5);
    p *= 1.0 + n * 0.07 * uBreath;

    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 mv = viewMatrix * world;
    // 朝向镜头（z 大）的一面更亮
    vLight = smoothstep(-1.4, 1.1, world.z);
    vSeed = aSeed;
    gl_PointSize = uSize * uPixelRatio * (0.55 + aSeed * 0.9) / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uGold;
  uniform vec3 uDeep;
  uniform float uDark;
  varying float vLight;
  varying float vSeed;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.18, d);
    vec3 col = mix(uDeep, uGold, vLight);
    // 少数点更亮，像闪光
    col = mix(col, vec3(1.0, 0.95, 0.82), step(0.985, vSeed) * vLight * uDark);
    gl_FragColor = vec4(col, a * mix(0.25, 1.0, vLight));
    #include <colorspace_fragment>
  }
`

function fibonacciSphere(n: number, radius: number, jitter: number): Float32Array {
  const out = new Float32Array(n * 3)
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = golden * i
    const rr = radius * (1 + (Math.random() - 0.5) * jitter)
    out[i * 3] = Math.cos(theta) * r * rr
    out[i * 3 + 1] = y * rr
    out[i * 3 + 2] = Math.sin(theta) * r * rr
  }
  return out
}

function ring(n: number, radius: number, width: number): Float32Array {
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.02
    const r = radius + (Math.random() - 0.5) * width
    out[i * 3] = Math.cos(a) * r
    out[i * 3 + 1] = (Math.random() - 0.5) * 0.03
    out[i * 3 + 2] = Math.sin(a) * r
  }
  return out
}

function seeds(n: number): Float32Array {
  const s = new Float32Array(n)
  for (let i = 0; i < n; i++) s[i] = Math.random()
  return s
}

export const createGoldOrb: SceneFactory = (canvas, initial) => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' })
  const scene = new Scene()
  const camera = new PerspectiveCamera(35, 1, 0.1, 50)
  camera.position.set(0, 0, 6.2)

  const uniforms = {
    uTime: { value: 0 },
    uSize: { value: 26 },
    uPixelRatio: { value: 1 },
    uBreath: { value: 1 },
    uGold: { value: new Color() },
    uDeep: { value: new Color() },
    uDark: { value: 0 },
  }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  })

  const sphereGeo = new BufferGeometry()
  const SPHERE = 2400
  sphereGeo.setAttribute('position', new BufferAttribute(fibonacciSphere(SPHERE, 1.35, 0.04), 3))
  sphereGeo.setAttribute('aSeed', new BufferAttribute(seeds(SPHERE), 1))

  const ringGeo = new BufferGeometry()
  const RING = 900
  ringGeo.setAttribute('position', new BufferAttribute(ring(RING, 2.05, 0.18), 3))
  ringGeo.setAttribute('aSeed', new BufferAttribute(seeds(RING), 1))

  const orb = new Group()
  const sphere = new Points(sphereGeo, material)
  const halo = new Points(ringGeo, material)
  halo.rotation.set(1.15, 0, 0.35)
  orb.add(sphere, halo)
  scene.add(orb)

  const tilt = new Vector2()
  const tiltTarget = new Vector2()

  function setColors(c: ThemeColors) {
    renderer.setClearColor(new Color(c.bg), 1)
    uniforms.uGold.value.set(c.dark ? c.goldStrong : c.gold)
    // 背面的点：浅色主题里往纸色靠，深色主题里往夜色靠
    uniforms.uDeep.value.set(c.line)
    uniforms.uDark.value = c.dark ? 1 : 0
    material.blending = c.dark ? AdditiveBlending : NormalBlending
    material.needsUpdate = true
  }
  setColors(initial)

  return {
    resize(width, height, pixelRatio) {
      renderer.setPixelRatio(pixelRatio)
      renderer.setSize(width, height, false)
      uniforms.uPixelRatio.value = pixelRatio
      camera.aspect = width / height
      // 竖长的容器里拉远一点，球不至于撑破
      camera.position.z = camera.aspect < 1 ? 6.2 / Math.max(camera.aspect, 0.55) : 6.2
      camera.updateProjectionMatrix()
    },
    setColors,
    pointer(x, y, inside) {
      if (inside) tiltTarget.set(y * 0.35, x * 0.6)
      else tiltTarget.set(0, 0)
    },
    frame(time, dt) {
      uniforms.uTime.value = time
      const k = dt === 0 ? 1 : 1 - Math.exp(-dt * 2.5)
      tilt.lerp(tiltTarget, k)
      sphere.rotation.set(0.25 + tilt.x, time * 0.12 + tilt.y, 0)
      halo.rotation.y = time * -0.08
      orb.rotation.set(tilt.x * 0.4, tilt.y * 0.4, 0)
      renderer.render(scene, camera)
    },
    dispose() {
      sphereGeo.dispose()
      ringGeo.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}
