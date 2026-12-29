import { html, render, useState, useEffect, useLayoutEffect, useRef } from '../vendor/preact-htm.js'
import { watch } from './db.js'
import qrcode from '../vendor/qrcode.js'
export { html, render, useState, useEffect, useLayoutEffect, useRef }

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches

export function usePub() {
  const [s, set] = useState({ pub: null, on: true })
  useEffect(() => watch((pub, on) => set({ pub, on })), [])
  return [s.pub, s.on]
}

export function useNow(ms = 5000) {
  const [now, set] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t) }, [])
  return now
}
export const ago = (now, t) => {
  const m = Math.floor((now - t) / 60000)
  return m < 1 ? '방금' : m < 60 ? m + '분 전' : Math.floor(m / 60) + '시간 전'
}

// ---- 짧은 알림 줄 ----
let say = () => {}
export const toast = (text, bad) => say({ text, bad, k: Math.random() })
export function Toast() {
  const [t, set] = useState(null)
  say = set
  useEffect(() => { if (!t) return; const id = setTimeout(() => set(null), t.bad ? 6000 : 2500); return () => clearTimeout(id) }, [t])
  return html`<div class=${'toast' + (t?.bad ? ' bad' : '')} role="status" hidden=${!t}>${t?.text}</div>`
}

// 누르면 저장하고, 저장하는 동안 잠기는 버튼
export function Act({ run, done, class: cls = '', disabled, children, ...rest }) {
  const [busy, set] = useState(false)
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])
  const go = async () => {
    set(true)
    try { await run(); if (done) toast(done) } catch (e) { toast(e.message, true) }
    if (alive.current) set(false)
  }
  return html`<button type="button" class=${'btn ' + cls} disabled=${busy || disabled} onClick=${go} ...${rest}>${children}</button>`
}

// 잘못 누르면 곤란한 일: 한 번 누르면 확인 문구로 바뀌고, 4초 안에 다시 눌러야 실행된다
export function Sure({ ask = '정말 지울까요?', children, run, tone = 'danger', ...rest }) {
  const [on, set] = useState(false)
  useEffect(() => { if (!on) return; const t = setTimeout(() => set(false), 4000); return () => clearTimeout(t) }, [on])
  return on
    ? html`<${Act} key="sure" ...${rest} class=${(rest.class || '') + ' ' + tone} run=${async () => { await run(); set(false) }}>${ask}<//>`
    : html`<button key="ask" type="button" class=${'btn ' + (rest.class || '')} disabled=${rest.disabled} onClick=${() => set(true)}>${children}</button>`
}

// 여러 값 중 하나 고르기
export function Pick({ label, value, opts, set }) {
  return html`<div class="pick-one" role="group" aria-label=${label}><span>${label}</span><div>${opts.map(([v, t]) =>
    html`<${Act} key=${v} aria-pressed=${value === v} run=${() => set(v)}>${t}<//>`)}</div></div>`
}

// 킹오파 체력 막대. 한 번 질 때마다 한 칸이 빈다.
export const Life = ({ l = 0, ko }) => html`<span class="life" role="img" aria-label=${`남은 기회 ${Math.max(0, ko - l)}번`}>${
  Array.from({ length: ko }, (_, i) => html`<i class=${i < ko - l ? 'on' : ''}></i>`)}</span>`

export const homeUrl = () => location.href.split('#')[0]
export function Qr({ url }) {
  const q = qrcode(0, 'M'); q.addData(url); q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
  return html`<svg class="qr" viewBox=${`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="학생 등록 QR 코드"><path fill="#fff" d=${`M-2-2h${n + 4}v${n + 4}h-${n + 4}z`} /><path fill="#0b1030" d=${d} /></svg>`
}

// 킹오파 화면 바닥의 도트 불꽃. 아래 줄을 뜨겁게 두고 위로 올라가며 식는다.
const HOT = [[0, 0, 0, 0], [70, 6, 20, 120], [120, 10, 24, 190], [170, 16, 30, 230], [212, 20, 42, 255], [236, 58, 30, 255], [255, 106, 22, 255], [255, 150, 24, 255], [255, 200, 30, 255], [255, 234, 140, 255]]
export function Fire({ w = 96, h = 30 }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current, x = c.getContext('2d'), img = x.createImageData(w, h)
    const heat = new Float32Array(w * h).fill(0); heat.fill(9.4, w * (h - 1))
    const step = () => {
      for (let i = 0; i < w * (h - 1); i++) {
        const side = (Math.random() * 3 | 0) - 1, y = i / w | 0, from = (y + 1) * w + Math.min(w - 1, Math.max(0, i % w + side))
        heat[i] = Math.max(0, heat[from] - Math.random() * 0.86)
      }
    }
    const draw = () => {
      for (let i = 0; i < heat.length; i++) img.data.set(HOT[Math.min(9, heat[i] | 0)], i * 4)
      x.putImageData(img, 0, 0)
    }
    for (let i = 0; i < 50; i++) step()
    draw()
    if (still) return
    const t = setInterval(() => { if (!document.hidden) { step(); draw() } }, 90)
    return () => clearInterval(t)
  }, [])
  return html`<canvas class="fire" ref=${ref} width=${w} height=${h} aria-hidden="true"></canvas>`
}
