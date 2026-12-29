import { html, render, useState, useEffect, useLayoutEffect, useRef } from '../vendor/preact-htm.js'
import { watch } from './db.js'
import { koOf } from './logic.js'
export { html, render, useState, useEffect, useLayoutEffect, useRef }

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

// 되돌릴 수 없는 일: 한 번 누르면 확인 문구로 바뀌고, 4초 안에 다시 눌러야 실행된다
export function Sure({ ask = '정말 지울까요?', children, run, ...rest }) {
  const [on, set] = useState(false)
  useEffect(() => { if (!on) return; const t = setTimeout(() => set(false), 4000); return () => clearTimeout(t) }, [on])
  return on
    ? html`<${Act} key="sure" ...${rest} class=${(rest.class || '') + ' danger'} run=${async () => { await run(); set(false) }}>${ask}<//>`
    : html`<button key="ask" type="button" class=${'btn ' + (rest.class || '')} onClick=${() => set(true)}>${children}</button>`
}

// 킹오파 남은 기회. 3패제면 동그라미 3개.
export function Lives({ l = 0, cfg }) {
  const n = koOf(cfg)
  if (!n) return html`<span class="lives-text">${l}패</span>`
  const left = Math.max(0, n - l)
  return html`<span class="lives" role="img" aria-label=${`남은 기회 ${left}번`}>${
    Array.from({ length: n }, (_, i) => html`<i class=${i < left ? 'on' : ''}></i>`)}</span>`
}

export const homeUrl = () => location.href.split('#')[0]
