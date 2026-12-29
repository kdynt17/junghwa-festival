// 뽑기 기계 3D 장면과 움직임. 점수 저장이나 화면 글자는 claw.js 가 맡는다.
import * as T from '../vendor/three.js'
import { play, tone } from './sound.js'

const W = 3, D = 2.2, TOP = 4.1            // 기계 안쪽 반너비, 반깊이, 집게가 쉬는 높이
const HOME = { x: -2.35, z: 1.5 }          // 출구 위
const CHUTE = { x: -1.62, z: 0.82 }        // 이보다 왼쪽이면서 앞쪽이면 출구
const SPEED = 2.3
const HEAD = 1.22                          // 인형 머리 꼭대기 높이
// 인형 한가운데에서 이만큼 안이면 집는다. 그중 중심 62% 안쪽이면 끝까지 들고 오고, 바깥이면 중간에 놓친다.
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
    // 집게 바로 아래를 알려 주는 레이저와 고리. 고리는 인형 머리 높이에 떠서 어느 인형 위인지 보인다.
    const red = new T.MeshBasicMaterial({ color: '#ff1f3d', transparent: true, opacity: 0.95, depthTest: false })
    this.aim = new T.Mesh(new T.RingGeometry(0.3, 0.37, 40), red); this.aim.rotation.x = -Math.PI / 2
    this.ray = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 1, 6), red)
    for (const m of [this.aim, this.ray]) { m.renderOrder = 5; s.add(m) }
    this.dolls = []; this.x = 0; this.z = 0; this.y = TOP; this.sx = this.sz = this.vx = this.vz = 0
    this.dir = { x: 0, z: 0 }; this.mode = 'demo'; this.t = 0; this.grip = 'normal'; this.held = null
    this.size = new ResizeObserver(() => this.fit()); this.size.observe(canvas.parentElement); this.fit()
    let last = performance.now()
    const loop = now => { this.raf = requestAnimationFrame(loop); this.step(Math.min(0.04, (now - last) / 1000)); last = now; r.render(s, this.cam) }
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

  // 상품 재고에 맞춰 인형을 채운다. 재고보다 많이 넣지 않는다.
  fill(prizes, max = 15) {
    this.dolls.forEach(d => this.scene.remove(d.g)); this.dolls = []; this.held = null
    const stock = prizes.filter(p => p.q > 0), sum = stock.reduce((n, p) => n + p.q, 0)
    const bag = stock.flatMap(p => Array(Math.min(p.q, Math.max(1, Math.round(max * p.q / sum)))).fill(p)).slice(0, max + 3)
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[bag[i], bag[j]] = [bag[j], bag[i]] }
    for (const p of bag) {
      let x, z, n = 0, gap = 0.98
      do { x = (Math.random() * 2 - 1) * (W - 0.55); z = (Math.random() * 2 - 1) * (D - 0.5); if (++n % 60 === 0) gap -= 0.06 }
      while (inChute(x, z, 0.5) || this.dolls.some(d => Math.hypot(d.x - x, d.z - z) < gap))
      const g = doll(p.k); g.rotation.y = (Math.random() - 0.5) * 1.6; g.position.set(x, 0, z); this.scene.add(g)
      this.dolls.push({ g, x, z, y: 0, vy: 0, prize: p.id, kind: p.k, tilt: 0 })
    }
  }
  thumb(kind) {
    const s = new T.Scene(), c = new T.PerspectiveCamera(26, 1, 0.1, 20), o = document.createElement('canvas')
    lights(s); s.add(doll(kind)); c.position.set(0.7, 1.35, 4); c.lookAt(0, 0.74, 0)
    const r = new T.WebGLRenderer({ canvas: o, antialias: true, alpha: true, preserveDrawingBuffer: true })
    r.setSize(256, 256, false); r.render(s, c)
    const u = o.toDataURL(); r.dispose(); r.forceContextLoss(); return u
  }

  demo() { if (this.mode !== 'demo') { this.mode = 'demo'; this.t = 0 } }
  start() { this.mode = 'move'; this.dir = { x: 0, z: 0 }; this.t = 0 }
  grab() { if (this.mode !== 'move') return false; this.mode = 'drop'; this.t = 0; play.drop(); return true }

  settle(d) { // 겹친 인형끼리 살짝 밀어내고, 출구 안으로는 밀려들지 않게 한다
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
        const reach = REACH[this.grip] || REACH.normal
        const best = this.dolls.map(d => ({ d, l: Math.hypot(d.x - cx, d.z - cz) })).sort((a, b) => a.l - b.l)[0]
        this.close = best && best.l < reach + 0.4
        if (best && best.l < reach) {
          this.held = best.d; this.off = { x: best.d.x - cx, z: best.d.z - cz }
          this.slip = best.l > reach * HOLD ? 1.7 + (1 - best.l / reach) * 2.4 : 0
        } else if (this.close) { // 빗맞으면 옆으로 밀린다
          const d = best.d; d.x += (d.x - cx) / best.l * 0.16; d.z += (d.z - cz) / best.l * 0.16; d.hit = 0.35
        }
      }
    } else if (this.mode === 'close') {
      this.claw.open(1 - Math.min(1, this.t / 0.45) * (this.held ? 0.62 : 1))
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
      this.claw.open(Math.min(1, 0.38 + this.t * 3))
      if (this.t > 0.18 && this.held) { const d = this.held; this.held = null; d.x = HOME.x; d.z = HOME.z; d.won = true; d.vy = 0 }
    }

    for (const d of [...this.dolls]) {
      if (d === this.held) {
        d.x = cx + this.off.x * 0.7; d.z = cz + this.off.z * 0.7; d.y = this.y - 1.12
        d.g.rotation.z = -this.sx * 1.2 - this.off.x * 0.7; d.g.rotation.x = this.sz * 1.2 + this.off.z * 0.7
      } else {
        const ground = d.won ? -1.5 : 0
        if (d.y > ground) { d.vy -= 14 * dt; d.y = Math.max(ground, d.y + d.vy * dt); if (d.y === ground) { d.vy = 0; d.hit = 0.4; if (d.won) { this.scene.remove(d.g); this.dolls.splice(this.dolls.indexOf(d), 1); this.finish(d.prize); continue } else this.settle(d) } }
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
  letGo() { const d = this.held; this.held = null; this.close = true; d.vy = 0; tone(300, 0, 0.12, 0.15) }
  finish(won) { this.mode = 'wait'; this.on({ won, near: this.close }) }
}
