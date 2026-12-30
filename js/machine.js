// 뽑기 기계 3D 장면과 움직임. 점수 저장이나 화면 글자는 claw.js 가 맡는다.
import * as T from '../vendor/three.js'
import { play, tone } from './sound.js'

const W = 3, D = 2.2, TOP = 4.1            // 기계 안쪽 반너비, 반깊이, 집게가 쉬는 높이
const HOME = { x: -2.35, z: 1.5 }          // 출구 위
const CHUTE = { x: -1.62, z: 0.82 }        // 이보다 왼쪽이면서 앞쪽이면 출구
const SPEED = 2.3
const HEAD = 1.0                          // 캡슐 꼭대기 높이
// 캡슐 한가운데에서 이만큼 안이면 집는다. 그중 중심 62% 안쪽이면 끝까지 들고 오고, 바깥이면 중간에 놓친다.
const REACH = { easy: 0.6, normal: 0.46, hard: 0.34 }
const HOLD = 0.62

const ball = new T.SphereGeometry(1, 28, 20)
const mat = {}
const paint = c => (mat[c] ||= new T.MeshStandardMaterial({ color: c, roughness: 0.85 }))
const blob = (g, c, x, y, z, sx, sy = sx, sz = sx) => {
  const m = new T.Mesh(ball, paint(c))
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true
  g.add(m); return m
}
const LOOK = {
  bear: ['#a4652f', '#f1d3a6'], bunny: ['#fbf7ff', '#ffb6cb'], chick: ['#ffd23d', '#ff8420'],
  frog: ['#3fae57', '#dcf6c4'], penguin: ['#2b448f', '#ffffff'], cat: ['#f28a35', '#fff1de'],
}
export function doll(kind) {
  const g = new T.Group(), [a, b] = LOOK[kind] || LOOK.bear, k = '#1b1b2b'
  blob(g, a, 0, 0.36, 0, 0.38, 0.38, 0.34)                                    // 몸
  if (kind !== 'chick') blob(g, b, 0, 0.36, 0.12, 0.27, 0.29, 0.25)           // 배
  blob(g, a, 0, 0.92, 0, 0.36, 0.33, 0.33)                                    // 머리
  const foot = kind === 'penguin' ? '#ffa52e' : kind === 'chick' ? b : a
  for (const s of [-1, 1]) {
    blob(g, foot, s * 0.2, 0.1, 0.26, 0.13, 0.1, 0.17)
    blob(g, a, s * 0.37, 0.46, 0.06, 0.1, 0.2, 0.12).rotation.z = s * 0.5
    if (kind !== 'frog') blob(g, k, s * 0.14, 0.97, 0.295, 0.042, 0.052, 0.03)
    if (kind === 'bear') { blob(g, a, s * 0.27, 1.2, -0.02, 0.13); blob(g, b, s * 0.27, 1.2, 0.07, 0.075) }
    if (kind === 'bunny') { blob(g, a, s * 0.14, 1.42, -0.02, 0.09, 0.3, 0.07).rotation.z = -s * 0.16; blob(g, b, s * 0.14, 1.42, 0.035, 0.045, 0.22, 0.035).rotation.z = -s * 0.16 }
    if (kind === 'cat') {
      const e = new T.Mesh(new T.ConeGeometry(0.13, 0.24, 20), paint(a))
      e.position.set(s * 0.22, 1.24, 0); e.rotation.z = -s * 0.3; e.castShadow = true; g.add(e)
    }
    if (kind === 'frog') { blob(g, a, s * 0.19, 1.2, 0.1, 0.13); blob(g, '#fff', s * 0.19, 1.22, 0.18, 0.085); blob(g, k, s * 0.19, 1.22, 0.255, 0.045) }
    if (kind === 'penguin') blob(g, b, s * 0.12, 0.92, 0.12, 0.19, 0.23, 0.215)
  }
  if (kind === 'bear' || kind === 'cat') { blob(g, b, 0, 0.84, 0.27, 0.15, 0.11, 0.1); blob(g, k, 0, 0.89, 0.365, 0.045, 0.034, 0.03) }
  if (kind === 'bunny') blob(g, b, 0, 0.87, 0.325, 0.045, 0.035, 0.03)
  if (kind === 'frog') blob(g, k, 0, 0.83, 0.322, 0.13, 0.014, 0.02)
  if (kind === 'chick' || kind === 'penguin') blob(g, '#ff8420', 0, 0.87, 0.36, 0.085, 0.05, 0.09)
  if (kind === 'penguin') for (const s of [-1, 1]) blob(g, k, s * 0.12, 0.98, 0.335, 0.04, 0.05, 0.02)
  return g
}

// 앉아 있는 강아지 인형. 요정 강아지는 날개와 별 지팡이가 있고, 나머지는 목걸이를 한다.
function puppy({ coat, ear, face, collar, fairy }) {
  const g = new T.Group(), k = '#1b1b2b'
  blob(g, coat, 0, 0.38, 0, 0.35, 0.39, 0.32); blob(g, face, 0, 0.4, 0.1, 0.24, 0.29, 0.25)
  blob(g, coat, 0, 0.95, 0.02, 0.38, 0.34, 0.33)
  blob(g, face, 0, 0.85, 0.29, 0.18, 0.135, 0.14); blob(g, k, 0, 0.92, 0.42, 0.062, 0.046, 0.04); blob(g, '#ff7d95', 0, 0.75, 0.385, 0.05, 0.065, 0.025)
  blob(g, coat, 0.12, 0.36, -0.36, 0.07, 0.19, 0.08).rotation.set(-0.5, 0, -0.4)
  for (const s of [-1, 1]) {
    blob(g, ear, s * 0.38, 0.93, 0.02, 0.1, 0.28, 0.17).rotation.z = s * 0.28
    blob(g, k, s * 0.15, 1.02, 0.315, 0.05, 0.06, 0.03); blob(g, '#fff', s * 0.15 + 0.016, 1.045, 0.343, 0.016)
    blob(g, coat, s * 0.3, 0.16, 0.02, 0.17, 0.17, 0.23)
    blob(g, coat, s * 0.17, 0.24, 0.22, 0.1, 0.22, 0.11); blob(g, face, s * 0.17, 0.07, 0.3, 0.125, 0.08, 0.15)
  }
  if (collar) {
    const c = new T.Mesh(new T.TorusGeometry(0.27, 0.04, 10, 32), paint(collar)); c.position.set(0, 0.65, 0.03); c.rotation.x = Math.PI / 2 + 0.12; g.add(c)
    blob(g, '#ffc81e', 0, 0.57, 0.32, 0.06, 0.06, 0.025)
  }
  if (fairy) {
    const wing = new T.MeshStandardMaterial({ color: '#a9e4ff', emissive: '#6fbfff', emissiveIntensity: 0.35, roughness: 0.2, transparent: true, opacity: 0.85 })
    for (const s of [-1, 1]) for (const [x, y, w, h, tilt] of [[0.56, 0.82, 0.2, 0.42, 0.85], [0.48, 0.4, 0.15, 0.28, 1.9]]) {
      const m = new T.Mesh(ball, wing); m.position.set(s * x, y, -0.24); m.scale.set(w, h, 0.03); m.rotation.z = -s * tilt; g.add(m)
    }
    const star = new T.Shape()
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? 0.075 : 0.17; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d) }
    const gold = new T.MeshStandardMaterial({ color: '#ffc81e', emissive: '#ffb400', emissiveIntensity: 0.35, roughness: 0.4 })
    const tip = new T.Mesh(new T.ExtrudeGeometry(star, { depth: 0.05, bevelEnabled: false }), gold), stick = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.62, 10), paint('#ffffff'))
    tip.position.set(0.44, 0.78, 0.36); stick.position.set(0.36, 0.45, 0.37); stick.rotation.z = -0.24; g.add(tip, stick)
  }
  g.position.y = -0.66
  return g
}
// 상어 인형. 머리가 +x 쪽이고, 얼굴이 앞에서 보이게 조금 돌려 놓는다.
function shark() {
  const g = new T.Group(), a = '#4f83b8', k = '#1b1b2b'
  blob(g, a, 0, 0, 0, 0.74, 0.37, 0.35); blob(g, '#ffffff', 0.1, -0.1, 0, 0.62, 0.3, 0.335)
  blob(g, a, -0.72, 0.04, 0, 0.34, 0.17, 0.15)
  blob(g, a, -1.04, 0.27, 0, 0.11, 0.32, 0.06).rotation.z = 0.55; blob(g, a, -1.0, -0.14, 0, 0.09, 0.2, 0.055).rotation.z = -0.7
  blob(g, a, -0.1, 0.42, 0, 0.17, 0.3, 0.065).rotation.z = 0.5
  blob(g, '#6e1022', 0.54, -0.14, 0, 0.195, 0.1, 0.215)
  for (let i = -2; i <= 2; i++) { const t = new T.Mesh(new T.ConeGeometry(0.034, 0.085, 4), paint('#ffffff')); t.position.set(0.722 - i * i * 0.0125, -0.115, i * 0.066); t.rotation.x = Math.PI; g.add(t) }
  for (const s of [-1, 1]) {
    blob(g, '#ffffff', 0.47, 0.12, s * 0.245, 0.085); blob(g, k, 0.505, 0.125, s * 0.29, 0.055)
    blob(g, a, 0.08, -0.22, s * 0.42, 0.14, 0.05, 0.27).rotation.set(s * 0.45, s * 0.35, 0)
    for (let i = 0; i < 3; i++) blob(g, '#2f5f92', 0.2 - i * 0.075, 0.03, s * (0.333 + i * 0.006), 0.012, 0.085, 0.02)
  }
  g.scale.setScalar(0.86); g.position.x = 0.08; g.rotation.y = -0.6
  return g
}

// ---- 캡슐 ----
export const SHELL = ['#e8332b', '#1b8fd6', '#ffb400', '#2fa84f', '#f2679b', '#7a4fd0']
const half = (color, top) => {
  const g = new T.SphereGeometry(0.46, 32, 16, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2)
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: 0.22, side: T.DoubleSide }))
  m.castShadow = true; m.receiveShadow = true; return m
}
export function capsule(color) {
  const g = new T.Group(), up = half(color, true), low = half('#fdf6ea', false)
  const band = new T.Mesh(new T.CylinderGeometry(0.475, 0.475, 0.07, 32, 1, true), new T.MeshStandardMaterial({ color, roughness: 0.3, side: T.DoubleSide }))
  g.add(up, low, band); g.up = up; g.low = low; g.band = band
  return g
}

// ---- 캡슐 속 상품 ---- 가운데가 원점이고 높이는 대략 1.4
const add = (g, geo, color, x = 0, y = 0, z = 0, extra) => {
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.55, ...extra }))
  m.position.set(x, y, z); m.castShadow = true; g.add(m); return m
}
const slab = (w, h, r, d) => { // 모서리가 둥근 판
  const s = new T.Shape(), x = w / 2, y = h / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2)
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5)
  const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4, curveSegments: 10 })
  g.translate(0, 0, -d / 2); return g
}
const MODEL = {
  speaker(g) {
    const body = add(g, new T.CylinderGeometry(0.42, 0.42, 1.25, 40), '#24356e', 0, 0, 0, { roughness: 0.9 }); body.rotation.z = Math.PI / 2
    for (const s of [-1, 1]) {
      const cap = add(g, new T.CylinderGeometry(0.44, 0.44, 0.12, 40), '#10162e', s * 0.66); cap.rotation.z = Math.PI / 2
      const cone = add(g, new T.CylinderGeometry(0.3, 0.34, 0.06, 40), '#c9d2ea', s * 0.74, 0, 0, { metalness: 0.4 }); cone.rotation.z = Math.PI / 2
      for (let i = 0; i < 3; i++) { const r = add(g, new T.TorusGeometry(0.425, 0.012, 8, 48), '#3c528f', s * (0.2 + i * 0.16) - 0.0); r.rotation.y = Math.PI / 2 }
    }
    for (let i = 0; i < 3; i++) add(g, new T.SphereGeometry(0.05, 16, 12), i === 1 ? '#ffb400' : '#ffffff', -0.2 + i * 0.2, 0.42, 0.06)
  },
  battery(g) {
    add(g, slab(0.8, 1.35, 0.14, 0.24), '#f4f6fb')
    add(g, slab(0.56, 0.5, 0.08, 0.02), '#dfe5f2', 0, 0.02, 0.17)
    const s = new T.Shape(); [[0.05, 0.2], [-0.13, -0.03], [-0.01, -0.03], [-0.05, -0.2], [0.13, 0.04], [0.01, 0.04]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y))
    add(g, new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), '#ffb400', 0, 0.02, 0.2)
    for (let i = 0; i < 4; i++) add(g, new T.SphereGeometry(0.03, 12, 10), '#2fd06a', -0.15 + i * 0.1, -0.5, 0.17, { emissive: '#2fd06a', emissiveIntensity: 0.7 })
    add(g, new T.BoxGeometry(0.22, 0.05, 0.1), '#20283f', 0, 0.7, 0)
  },
  umbrella(g) {
    const top = add(g, new T.SphereGeometry(0.85, 8, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), '#ff7fa8', 0, -0.25, 0, { side: T.DoubleSide, flatShading: true })
    top.scale.y = 0.95
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(g, new T.SphereGeometry(0.07, 12, 10), '#ffffff', Math.cos(a + 0.4) * 0.55, 0.36, Math.sin(a + 0.4) * 0.55) }
    add(g, new T.CylinderGeometry(0.03, 0.03, 1.5, 12), '#dfe5f2', 0, -0.12, 0, { metalness: 0.5 }); add(g, new T.ConeGeometry(0.05, 0.16, 12), '#e8332b', 0, 0.66)
    const hook = add(g, new T.TorusGeometry(0.13, 0.045, 12, 24, Math.PI), '#e8332b', 0.13, -0.86); hook.rotation.z = Math.PI
    for (const s of [-1, 1]) { const b = add(g, new T.SphereGeometry(0.13, 16, 12), '#e8332b', s * 0.14 + 0.35, 0.42, 0.5); b.scale.set(1, 0.7, 0.5); b.rotation.z = s * 0.4 }
  },
  bag(g) {
    add(g, slab(1.0, 1.1, 0.3, 0.42), '#3a2a4d', 0, -0.08); add(g, slab(0.74, 0.48, 0.14, 0.12), '#7a4fd0', 0, -0.3, 0.3)
    add(g, new T.BoxGeometry(0.6, 0.03, 0.03), '#f2a6d0', 0, -0.12, 0.41); add(g, new T.SphereGeometry(0.05, 12, 10), '#f2a6d0', 0.3, -0.16, 0.43)
    const zip = add(g, new T.TorusGeometry(0.4, 0.022, 8, 32, Math.PI), '#f2a6d0', 0, 0.02, 0.27); zip.scale.y = 0.85
    add(g, new T.TorusGeometry(0.16, 0.04, 10, 24, Math.PI), '#7a4fd0', 0, 0.52)
    for (const s of [-1, 1]) { const b = add(g, new T.TorusGeometry(0.34, 0.05, 10, 24, Math.PI), '#7a4fd0', s * 0.3, -0.1, -0.24); b.rotation.y = Math.PI / 2; b.rotation.z = -Math.PI / 2; b.scale.set(1.2, 1, 1) }
  },
  gift(g) {
    add(g, new T.BoxGeometry(0.95, 0.8, 0.95), '#1b8fd6', 0, -0.2); add(g, new T.BoxGeometry(1.05, 0.2, 1.05), '#2fa3ea', 0, 0.26)
    add(g, new T.BoxGeometry(0.18, 1.02, 1.07), '#ffb400', 0, -0.1); add(g, new T.BoxGeometry(1.07, 1.02, 0.18), '#ffb400', 0, -0.1)
    for (const s of [-1, 1]) { const b = add(g, new T.TorusGeometry(0.17, 0.05, 10, 24), '#ffb400', s * 0.19, 0.52); b.rotation.z = s * 0.5; b.scale.y = 0.75 }
  },
  doll(g) { const d = doll('bear'); d.position.y = -0.66; g.add(d) },
  fairy(g) { g.add(puppy({ coat: '#ffc4e0', ear: '#f284b9', face: '#fff4fa', fairy: true })) },
  brown(g) { g.add(puppy({ coat: '#a4652f', ear: '#6e3d18', face: '#f1d3a6', collar: '#e8332b' })) },
  white(g) { g.add(puppy({ coat: '#fbfbff', ear: '#dfe2ee', face: '#ffffff', collar: '#1b8fd6' })) },
  shark(g) { g.add(shark()) },
}
export const model = kind => { const g = new T.Group(); (MODEL[kind] || MODEL.gift)(g); return g }

function lights(scene, shadow) {
  scene.add(new T.HemisphereLight('#ffffff', '#9fb2ff', 2.1))
  const sun = new T.DirectionalLight('#fff4da', 2.3)
  sun.position.set(2.2, 9, 3.4)
  if (shadow) {
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0008
    Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 16 })
  }
  scene.add(sun)
}

function tiles() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#ffd9e4'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64)
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(5, 3.7); t.colorSpace = T.SRGBColorSpace
  return t
}

function makeClaw() {
  const g = new T.Group(), steel = new T.MeshStandardMaterial({ color: '#dfe5f2', metalness: 0.55, roughness: 0.28 })
  const add = (geo, m, y) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o }
  add(new T.CylinderGeometry(0.2, 0.26, 0.26, 24), steel, 0.12)
  add(new T.CylinderGeometry(0.27, 0.27, 0.08, 24), paint('#cf1029'), -0.03)
  const arms = [0, 1, 2].map(i => {
    const turn = new T.Group(), arm = new T.Group()
    turn.rotation.y = i * Math.PI * 2 / 3 + Math.PI / 6
    arm.position.set(0.17, -0.02, 0)
    const up = new T.Mesh(new T.CapsuleGeometry(0.045, 0.42, 4, 10), steel), low = new T.Mesh(new T.CapsuleGeometry(0.04, 0.4, 4, 10), steel)
    up.position.set(0.14, -0.2, 0); up.rotation.z = 0.6
    low.position.set(0.17, -0.6, 0); low.rotation.z = -0.52
    const tip = new T.Mesh(ball, paint('#cf1029')); tip.scale.setScalar(0.065); tip.position.set(0.05, -0.8, 0)
    for (const m of [up, low, tip]) { m.castShadow = true; arm.add(m) }
    turn.add(arm); g.add(turn); return arm
  })
  g.open = v => arms.forEach(a => { a.rotation.z = -0.12 + v * 0.62 })
  g.open(1)
  return g
}

const inChute = (x, z, pad = 0) => x < CHUTE.x + pad && z > CHUTE.z - pad
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

export class Machine {
  // on({ type: 'end', won: 상품id | null, near: bool })
  constructor(canvas, on) {
    this.on = on
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true })
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap
    const s = this.scene = new T.Scene(); s.background = new T.Color('#5f86f5')
    this.cam = new T.PerspectiveCamera(38, 1, 0.1, 50)
    lights(s, true)
    this.cabinet()
    this.claw = makeClaw(); s.add(this.claw)
    this.cable = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1, 8), paint('#14204a')); s.add(this.cable)
    this.cart = new T.Mesh(new T.BoxGeometry(0.7, 0.22, 0.6), paint('#14204a')); s.add(this.cart)
    this.rail = new T.Mesh(new T.BoxGeometry(0.14, 0.12, D * 2), paint('#dfe5f2')); s.add(this.rail)
    // 집게 바로 아래를 알려 주는 레이저와 고리. 고리는 캡슐 높이에 떠서 어느 캡슐 위인지 보인다.
    const red = new T.MeshBasicMaterial({ color: '#ff1f3d', transparent: true, opacity: 0.95, depthTest: false })
    this.aim = new T.Mesh(new T.RingGeometry(0.3, 0.37, 40), red); this.aim.rotation.x = -Math.PI / 2
    this.ray = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 1, 6), red)
    for (const m of [this.aim, this.ray]) { m.renderOrder = 5; s.add(m) }
    this.dolls = []; this.x = 0; this.z = 0; this.y = TOP; this.sx = this.sz = this.vx = this.vz = 0
    this.dir = { x: 0, z: 0 }; this.mode = 'demo'; this.t = 0; this.grip = 'normal'; this.held = null
    this.size = new ResizeObserver(() => this.fit()); this.size.observe(canvas.parentElement); this.fit()
    let last = performance.now()
    const loop = now => {
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(0.04, (now - last) / 1000); last = now
      if (this.show) this.stage(dt)
      else { this.step(dt); r.render(s, this.cam) }
    }
    this.raf = requestAnimationFrame(loop)
  }
  destroy() { cancelAnimationFrame(this.raf); this.size.disconnect(); this.r.dispose() }

  fit() {
    const p = this.r.domElement.parentElement, w = p.clientWidth || 2, h = p.clientHeight || 2
    this.r.setSize(w, h, false)
    const c = this.cam; c.aspect = w / h
    // 세로로 긴 화면에서도 기계 너비가 다 보이게 물러난다
    const back = Math.max(8.6, 7.9 / Math.min(c.aspect, 1.6) * 1.3)
    c.position.set(0, 2.7 + back * 0.36, back); c.lookAt(0, 1.55, 0); c.updateProjectionMatrix()
  }

  cabinet() {
    const s = this.scene, box = (w, h, d, c, x, y, z) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c === 'string' ? paint(c) : c)
      m.position.set(x, y, z); m.receiveShadow = true; s.add(m); return m
    }
    const floor = new T.MeshStandardMaterial({ map: tiles(), roughness: 0.9 })
    // 바닥은 출구 자리를 비우고 두 장으로 깐다
    const plane = (x0, x1, z0, z1) => {
      const g = new T.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv
      for (let i = 0; i < 4; i++) uv.setXY(i, ((i % 2 ? x1 : x0) + W) / (2 * W), (D - (i < 2 ? z0 : z1)) / (2 * D))
      const m = new T.Mesh(g, floor); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true; s.add(m)
    }
    plane(-W, W, -D, CHUTE.z); plane(CHUTE.x, W, CHUTE.z, D)
    box(W * 2 + 0.2, 6, 0.1, '#3d68ea', 0, 2.6, -D - 0.05)
    box(0.1, 6, D * 2, '#4c76f0', -W - 0.05, 2.6, 0); box(0.1, 6, D * 2, '#4c76f0', W + 0.05, 2.6, 0)
    for (const x of [-2, 0, 2]) box(0.9, 6, 0.02, '#5a83f7', x, 2.6, -D + 0.01)
    // 출구
    const glass = new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.42, roughness: 0.1 })
    const cw = CHUTE.x + W, cd = D - CHUTE.z
    box(0.06, 0.95, cd, glass, CHUTE.x, 0.47, CHUTE.z + cd / 2); box(cw, 0.95, 0.06, glass, -W + cw / 2, 0.47, CHUTE.z)
    box(0.1, 0.07, cd + 0.1, '#ffc71a', CHUTE.x, 0.97, CHUTE.z + cd / 2); box(cw, 0.07, 0.1, '#ffc71a', -W + cw / 2, 0.97, CHUTE.z)
    box(cw, 0.1, cd, '#14204a', -W + cw / 2, -1.6, CHUTE.z + cd / 2)
    box(0.05, 1.6, cd, '#0d1638', CHUTE.x, -0.82, CHUTE.z + cd / 2); box(cw, 1.6, 0.05, '#0d1638', -W + cw / 2, -0.82, CHUTE.z)
    box(W * 2 + 0.2, 1.9, 0.12, '#ffc71a', 0, -0.96, D + 0.06)
  }

  // 남은 상품 하나에 캡슐 하나. 겉만 보고는 뭐가 들었는지 모르게 색은 아무렇게나 섞는다.
  fill(prizes, max = 15) {
    this.show = null
    this.dolls.forEach(d => this.scene.remove(d.g)); this.dolls = []; this.held = null
    const stock = prizes.filter(p => p.q > 0), sum = stock.reduce((n, p) => n + p.q, 0)
    const bag = stock.flatMap(p => Array(Math.min(p.q, Math.max(1, Math.round(max * p.q / sum)))).fill(p)).slice(0, max + 3)
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[bag[i], bag[j]] = [bag[j], bag[i]] }
    for (const p of bag) {
      let x, z, n = 0, gap = 0.98
      do { x = (Math.random() * 2 - 1) * (W - 0.55); z = (Math.random() * 2 - 1) * (D - 0.5); if (++n % 60 === 0) gap -= 0.06 }
      while (inChute(x, z, 0.5) || this.dolls.some(d => Math.hypot(d.x - x, d.z - z) < gap))
      const color = SHELL[Math.floor(Math.random() * SHELL.length)], ball = capsule(color), g = new T.Group()
      ball.position.y = 0.47; ball.rotation.set((Math.random() - 0.5) * 1.4, Math.random() * 6, (Math.random() - 0.5) * 1.4); g.add(ball); g.position.set(x, 0, z); this.scene.add(g)
      this.dolls.push({ g, x, z, y: 0, vy: 0, prize: p.id, kind: p.k, color })
    }
  }
  thumb(kind) {
    const s = new T.Scene(), c = new T.PerspectiveCamera(26, 1, 0.1, 20), o = document.createElement('canvas')
    const g = model(kind); g.rotation.y = -0.35; lights(s); s.add(g); c.position.set(0, 0.75, 4.6); c.lookAt(0, -0.05, 0)
    const r = new T.WebGLRenderer({ canvas: o, antialias: true, alpha: true, preserveDrawingBuffer: true })
    r.setSize(256, 256, false); r.render(s, c)
    const u = o.toDataURL(); r.dispose(); r.forceContextLoss(); return u
  }

  demo() { if (this.mode !== 'demo') { this.mode = 'demo'; this.t = 0 } }
  start() { this.mode = 'move'; this.dir = { x: 0, z: 0 }; this.t = 0 }
  grab() { if (this.mode !== 'move') return false; this.mode = 'drop'; this.t = 0; play.drop(); return true }

  settle(d) { // 겹친 캡슐끼리 살짝 밀어내고, 출구 안으로는 밀려들지 않게 한다
    for (let n = 0; n < 6; n++) for (const a of this.dolls) for (const b of this.dolls) {
      if (a === b || a === this.held || b === this.held) continue
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 0.01, over = 0.82 - l
      if (over > 0) { const s = b === d ? 0.2 : 0.5; b.x += dx / l * over * s; b.z += dz / l * over * s }
    }
    for (const a of this.dolls) if (a !== this.held) {
      a.x = clamp(a.x, -W + 0.45, W - 0.45); a.z = clamp(a.z, -D + 0.42, D - 0.45)
      if (inChute(a.x, a.z, 0.42)) a.x - CHUTE.x > CHUTE.z - a.z ? a.x = CHUTE.x + 0.43 : a.z = CHUTE.z - 0.43
    }
  }

  step(dt) {
    this.t += dt
    const near = (v, to, s) => v < to ? Math.min(to, v + s * dt) : Math.max(to, v - s * dt)
    let ax = 0, az = 0
    const ox = this.x, oz = this.z
    if (this.mode === 'demo') { this.x = Math.sin(this.t * 0.5) * 1.9; this.z = Math.sin(this.t * 0.83) * 1.1; this.claw.open(0.6 + 0.4 * Math.sin(this.t * 1.4)) }
    if (this.mode === 'move') {
      const l = Math.max(1, Math.hypot(this.dir.x, this.dir.z))
      this.x = clamp(this.x + this.dir.x / l * SPEED * dt, -W + 0.5, W - 0.5)
      this.z = clamp(this.z + this.dir.z / l * SPEED * dt, -D + 0.4, D - 0.45)
      this.claw.open(1)
    }
    // 집게는 줄에 매달려 있어서 급하게 멈추면 흔들린다
    ax = (this.x - ox) / (dt || 1); az = (this.z - oz) / (dt || 1)
    const kick = 0.3
    this.vx += (-26 * this.sx - 3.4 * this.vx) * dt - (ax - (this.px || 0)) * kick
    this.vz += (-26 * this.sz - 3.4 * this.vz) * dt - (az - (this.pz || 0)) * kick
    this.px = ax; this.pz = az
    this.sx += this.vx * dt; this.sz += this.vz * dt
    const cx = this.x + this.sx, cz = this.z + this.sz

    if (this.mode === 'drop') {
      this.y = near(this.y, 1.12, 3)
      if (this.y === 1.12) {
        this.mode = 'close'; this.t = 0
        const reach = this.sure ? 1.5 : REACH[this.grip] || REACH.normal
        const best = this.dolls.map(d => ({ d, l: Math.hypot(d.x - cx, d.z - cz) })).sort((a, b) => a.l - b.l)[0]
        this.close = best && best.l < reach + 0.4
        if (best && best.l < reach) {
          this.held = best.d; this.off = { x: best.d.x - cx, z: best.d.z - cz }
          this.slip = !this.sure && best.l > reach * HOLD ? 1.7 + (1 - best.l / reach) * 2.4 : 0
        } else if (this.close) { // 빗맞으면 옆으로 밀린다
          const d = best.d; d.x += (d.x - cx) / best.l * 0.16; d.z += (d.z - cz) / best.l * 0.16; d.hit = 0.35
        }
      }
    } else if (this.mode === 'close') {
      this.claw.open(1 - Math.min(1, this.t / 0.45) * (this.held ? 0.4 : 1))
      if (this.t > 0.6) { this.mode = 'lift'; tone(160, 0, 0.5, 0.05, 'sawtooth') }
    } else if (this.mode === 'lift') {
      this.y = near(this.y, TOP, 1.9)
      if (this.held && this.slip && this.y > this.slip) this.letGo()
      if (this.y === TOP) this.held ? this.mode = 'carry' : this.finish(null)
    } else if (this.mode === 'carry') {
      const l = Math.hypot(HOME.x - this.x, HOME.z - this.z)
      if (l < 0.01) { if (Math.hypot(this.sx, this.sz) < 0.05 && this.t > 0.1) { this.mode = 'release'; this.t = 0 } }
      else { this.x += (HOME.x - this.x) / l * Math.min(l, 1.9 * dt); this.z += (HOME.z - this.z) / l * Math.min(l, 1.9 * dt); this.t = 0 }
    } else if (this.mode === 'release') {
      this.claw.open(Math.min(1, 0.6 + this.t * 3))
      if (this.t > 0.18 && this.held) { const d = this.held; this.held = null; d.x = HOME.x; d.z = HOME.z; d.won = true; d.vy = 0 }
    }

    for (const d of [...this.dolls]) {
      if (d === this.held) {
        d.x = cx + this.off.x * 0.7; d.z = cz + this.off.z * 0.7; d.y = this.y - 1.12
        d.g.rotation.z = -this.sx * 1.2 - this.off.x * 0.7; d.g.rotation.x = this.sz * 1.2 + this.off.z * 0.7
      } else {
        const ground = d.won ? -1.5 : 0
        if (d.y > ground) { d.vy -= 14 * dt; d.y = Math.max(ground, d.y + d.vy * dt); if (d.y === ground) { d.vy = 0; d.hit = 0.4; if (d.won) { this.scene.remove(d.g); this.dolls.splice(this.dolls.indexOf(d), 1); this.last = { kind: d.kind, color: d.color }; this.finish(d.prize); continue } else this.settle(d) } }
        d.hit = Math.max(0, (d.hit || 0) - dt)
        d.g.rotation.z += (Math.sin(d.hit * 30) * d.hit * 0.5 - d.g.rotation.z) * Math.min(1, dt * 12); d.g.rotation.x += -d.g.rotation.x * Math.min(1, dt * 10)
      }
      const s = d === this.held ? 1 : Math.min(1, dt * 12)
      d.g.position.x += (d.x - d.g.position.x) * s; d.g.position.z += (d.z - d.g.position.z) * s; d.g.position.y = d.y
    }

    this.claw.position.set(cx, this.y, cz); this.claw.rotation.set(-this.sz * 0.5, 0, this.sx * 0.5)
    const len = 4.95 - this.y - 0.25
    this.cable.scale.y = len; this.cable.position.set(this.x + this.sx / 2, this.y + 0.25 + len / 2, this.z + this.sz / 2); this.cable.rotation.set(-this.sz / len, 0, this.sx / len)
    this.cart.position.set(this.x, 5, this.z); this.rail.position.set(this.x, 5.1, 0)
    this.aim.visible = this.mode === 'move' || this.mode === 'drop'
    this.aim.position.set(cx, HEAD, cz)
    this.ray.visible = this.mode === 'move'
    this.ray.scale.y = this.y - HEAD; this.ray.position.set(cx, (this.y + HEAD) / 2, cz)
  }

  // ---- 캡슐 열기 ---- present(): 캡슐이 가운데에 뜬다. open(): 뚜껑이 날아가고 상품이 튀어나온다.
  present() {
    const { kind, color } = this.last || { kind: 'gift', color: SHELL[0] }
    const s = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 40); s.background = new T.Color('#1b3fc4'); lights(s, false)
    const ball = capsule(color), toy = model(kind), bits = []
    ball.scale.setScalar(2); ball.rotation.z = 0.16; toy.scale.setScalar(0.001); s.add(ball, toy)
    // 뒤에서 도는 햇살
    const rays = new T.Group()
    for (let i = 0; i < 12; i++) {
      const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(14, 1.7); sh.lineTo(14, -1.7)
      const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: false }), new T.MeshBasicMaterial({ color: '#2f57e0' })); m.rotation.z = i / 12 * Math.PI * 2; rays.add(m)
    }
    rays.position.z = -5; s.add(rays)
    this.show = { s, cam, ball, toy, bits, rays, t: 0, open: 0 }
  }
  open() {
    const v = this.show; if (!v || v.open) return
    v.open = 0.0001; play.pop()
    for (let i = 0; i < 90; i++) {
      const m = new T.Mesh(new T.BoxGeometry(0.09, 0.05, 0.01), new T.MeshBasicMaterial({ color: SHELL[i % 6], side: T.DoubleSide }))
      const a = Math.random() * Math.PI * 2, p = 2 + Math.random() * 3.5
      m.v = { x: Math.cos(a) * p, y: 2 + Math.random() * 4, z: Math.sin(a) * p * 0.6, r: Math.random() * 9 }; v.s.add(m); v.bits.push(m)
    }
  }
  stage(dt) {
    const v = this.show, c = v.cam, el = this.r.domElement
    v.t += dt; v.rays.rotation.z += dt * 0.12
    c.aspect = el.width / el.height; c.position.set(0, 0.35, 7.4 / Math.min(1, c.aspect)); c.lookAt(0, 0.1, 0); c.updateProjectionMatrix()
    if (!v.open) { // 열어 달라고 들썩인다
      const k = Math.max(0, Math.sin(v.t * 2.2)); v.ball.rotation.z = 0.16 + Math.sin(v.t * 26) * 0.07 * k; v.ball.position.y = 0.45 + Math.abs(Math.sin(v.t * 2.2)) * 0.12; v.ball.rotation.y += dt * 0.5
    } else {
      v.open += dt
      const o = v.open, out = Math.min(1, o / 0.5)
      v.ball.up.position.y = out * 2.6; v.ball.up.position.x = out * 1.1; v.ball.up.rotation.z = -out * 2.6; v.ball.up.visible = o < 0.7
      v.ball.low.position.y = -out * out * 1.6; v.ball.band.position.y = -out * out * 1.6
      v.ball.low.visible = v.ball.band.visible = o < 0.7
      // 뿅: 살짝 크게 튀어나왔다가 제자리로
      const q = Math.min(1, o / 0.75), e = 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2
      v.toy.scale.setScalar(Math.max(0.001, e * 1.12)); v.toy.position.y = 0.62 + Math.sin(o * 2) * 0.05; v.toy.rotation.y = -0.4 + Math.sin(o * 0.9) * 0.6 + (1 - q) * 6
      for (const b of v.bits) { b.v.y -= 7 * dt; b.position.x += b.v.x * dt; b.position.y += b.v.y * dt; b.position.z += b.v.z * dt; b.rotation.x += b.v.r * dt; b.rotation.y += b.v.r * dt * 0.7 }
    }
    this.r.render(v.s, c)
  }
  letGo() { const d = this.held; this.held = null; this.close = true; d.vy = 0; tone(300, 0, 0.12, 0.15) }
  finish(won) { this.mode = 'wait'; this.on({ won, near: this.close }) }
}
