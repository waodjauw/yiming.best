/**
 * 首屏背景：一片铺向远处的「任务卡片」。
 *
 * - 约 1,800 张卡片用一个 InstancedMesh 画（一次 draw call），卡片上的「文字行」在片元着色器里画，不用贴图
 * - 鼠标位置投射到卡片平面上，附近的卡片浮起、文字行变成金色；鼠标不动时焦点自己沿李萨如曲线游走
 * - 一条金色的「扫描线」周期性地从近处扫到远处，扫过的卡片短暂亮起（像 AI 在逐张读任务）
 * - 页面往下滚时镜头抬起、整片卡片淡出
 */
import {
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { SceneFactory, ThemeColors } from './types'

const COLS = 46
const ROWS = 42
const STEP_X = 1.3
const STEP_Y = 1.62

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uFocus;
  uniform float uFocusPower;
  uniform float uScan;
  uniform float uCalm;
  attribute float aSeed;
  varying vec2 vUv;
  varying float vHeat;
  varying float vScan;
  varying float vSeed;
  varying float vDepth;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vec4 center = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);

    vec2 toFocus = center.xy - uFocus;
    float heat = exp(-dot(toFocus, toFocus) / 14.0) * uFocusPower;
    float scan = exp(-pow((center.y - uScan) / 1.4, 2.0));

    float wave = sin(uTime * 0.55 + center.x * 0.32 + center.y * 0.21) * 0.22
               + sin(uTime * 0.37 - center.y * 0.45 + aSeed * 6.2831) * 0.1;
    float lift = (heat * (1.6 + aSeed * 1.2) + scan * 0.45) * uCalm + wave;

    vec3 p = position * (1.0 + heat * 0.1);
    // 焦点附近的卡片微微转向镜头
    p.z += p.y * heat * 0.18;
    vec4 local = instanceMatrix * vec4(p, 1.0);
    local.z += lift;

    vec4 mv = modelViewMatrix * local;
    vDepth = -mv.z;
    vHeat = heat;
    vScan = scan;
    gl_Position = projectionMatrix * mv;
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uBg;
  uniform vec3 uPaper;
  uniform vec3 uLine;
  uniform vec3 uGold;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uFade;
  varying vec2 vUv;
  varying float vHeat;
  varying float vScan;
  varying float vSeed;
  varying float vDepth;

  float hash(float n) { return fract(sin(n) * 43758.5453123); }

  float rect(vec2 p, vec2 a, vec2 b) {
    vec2 fw = fwidth(p) * 0.75;
    vec2 s = smoothstep(a - fw, a + fw, p) * (1.0 - smoothstep(b - fw, b + fw, p));
    return s.x * s.y;
  }

  void main() {
    vec2 uv = vUv;
    vec2 fw = fwidth(uv);

    // 1px 描边
    float edge = min(min(uv.x, 1.0 - uv.x) / fw.x, min(uv.y, 1.0 - uv.y) / fw.y);
    float border = 1.0 - clamp(edge - 0.6, 0.0, 1.0);

    // 4 行「文字」：第一行短一点像标题
    float lines = 0.0;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float y0 = 0.8 - fi * 0.13;
      float w = mix(0.32, 0.7, hash(vSeed * 97.31 + fi * 13.7));
      if (i == 0) w *= 0.55;
      float h = i == 0 ? 0.04 : 0.026;
      lines = max(lines, rect(uv, vec2(0.14, y0 - h), vec2(0.14 + w, y0 + h)));
    }

    // 少数卡片右下角有个金色印章
    float sealOn = step(0.94, vSeed);
    float seal = sealOn * (1.0 - smoothstep(0.07, 0.07 + fw.x * 1.5, distance(uv * vec2(1.0, 1.3), vec2(0.76, 0.26))));

    float heat = clamp(vHeat + vScan * 0.55, 0.0, 1.0);
    vec3 col = uPaper;
    col = mix(col, mix(uLine, uGold, heat * 0.9), lines);
    col = mix(col, mix(uLine, uGold, smoothstep(0.15, 0.9, heat)), border);
    col = mix(col, uGold, seal * (0.45 + heat * 0.55));

    float fog = smoothstep(uFogNear, uFogFar, vDepth);
    col = mix(col, uBg, clamp(fog + (1.0 - uFade), 0.0, 1.0));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

export const createCardField: SceneFactory = (canvas, initial) => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' })
  const scene = new Scene()
  const camera = new PerspectiveCamera(30, 1, 0.1, 200)
  const basePos = new Vector3(0, -3.2, 25)
  const lookAt = new Vector3(0, 4.5, 0)
  camera.position.copy(basePos)
  camera.lookAt(lookAt)

  const geometry = new PlaneGeometry(1, 1.3)
  const count = COLS * ROWS
  const seeds = new Float32Array(count)
  for (let i = 0; i < count; i++) seeds[i] = Math.random()
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1))

  const uniforms = {
    uTime: { value: 0 },
    uFocus: { value: new Vector2(4, 4) },
    uFocusPower: { value: 1 },
    uScan: { value: -40 },
    uCalm: { value: 1 },
    uFade: { value: 1 },
    uFogNear: { value: 26 },
    uFogFar: { value: 62 },
    uBg: { value: new Color() },
    uPaper: { value: new Color() },
    uLine: { value: new Color() },
    uGold: { value: new Color() },
  }
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader })

  const mesh = new InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  const m = new Matrix4()
  let i = 0
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      // 每行错开半张卡片，避免看起来像表格
      const x = (c - (COLS - 1) / 2) * STEP_X + (r % 2) * STEP_X * 0.5
      const y = (r - ROWS * 0.32) * STEP_Y
      m.makeTranslation(x, y, 0)
      mesh.setMatrixAt(i++, m)
    }
  }
  mesh.instanceMatrix.needsUpdate = true

  const field = new Object3D()
  field.rotation.x = -0.78
  field.add(mesh)
  scene.add(field)

  // 指针 → 卡片平面上的点
  const raycaster = new Raycaster()
  const ndc = new Vector2()
  const hit = new Vector3()
  const fieldPlane = new Plane()
  const focusTarget = new Vector2(4, 4)
  let pointerActive = false
  let lastPointer = -10
  let now = 0
  let scroll = 0
  let wide = true

  function setColors(c: ThemeColors) {
    uniforms.uBg.value.set(c.bg)
    uniforms.uPaper.value.set(c.paper)
    uniforms.uLine.value.set(c.line)
    uniforms.uGold.value.set(c.gold)
    renderer.setClearColor(new Color(c.bg), 1)
  }
  setColors(initial)

  function updateFieldPlane() {
    field.updateMatrixWorld()
    const normal = new Vector3(0, 0, 1).applyQuaternion(field.quaternion)
    fieldPlane.setFromNormalAndCoplanarPoint(normal, field.position)
  }
  updateFieldPlane()

  return {
    resize(width, height, pixelRatio) {
      renderer.setPixelRatio(pixelRatio)
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      wide = camera.aspect > 1.1
      // 宽屏把卡片的「热区」放在右边，左边留给文字
      field.position.x = wide ? -2.5 : 0
      camera.fov = wide ? 30 : 42
      camera.updateProjectionMatrix()
      updateFieldPlane()
    },
    setColors,
    pointer(x, y, inside) {
      pointerActive = inside
      if (!inside) return
      lastPointer = now
      ndc.set(x, y)
      raycaster.setFromCamera(ndc, camera)
      if (raycaster.ray.intersectPlane(fieldPlane, hit)) {
        field.worldToLocal(hit)
        focusTarget.set(hit.x, hit.y)
      }
    },
    setScroll(p) {
      scroll = p
    },
    frame(time, dt) {
      now = time
      // 鼠标 2.5 秒没动（或者是触屏）：焦点自己游走
      if (!pointerActive || time - lastPointer > 2.5) {
        const cx = wide ? 8 : 2.5
        focusTarget.set(cx + Math.sin(time * 0.21) * (wide ? 7 : 4), 6 + Math.sin(time * 0.33 + 1.2) * 4.5)
      }
      const k = dt === 0 ? 1 : 1 - Math.exp(-dt * 3.2)
      uniforms.uFocus.value.lerp(focusTarget, k)
      uniforms.uTime.value = time
      // 扫描线：大约每 13 秒从近处扫到远处一次
      uniforms.uScan.value = ((time * 4.2) % 56) - 12

      // 滚动：镜头往上抬、卡片平静下来并淡出
      const s = scroll
      camera.position.set(basePos.x, basePos.y + s * 9, basePos.z - s * 4)
      camera.lookAt(lookAt.x, lookAt.y + s * 6, lookAt.z)
      uniforms.uCalm.value = 1 - s * 0.6
      uniforms.uFade.value = 1 - Math.min(1, s * 1.3)
      renderer.render(scene, camera)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}
