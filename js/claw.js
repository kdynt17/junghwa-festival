// 상품 뽑기 화면(#claw). 메인 관리자가 "뽑기 시작"을 누른 우승자가 캡슐 하나를 뽑을 때까지 한다.
import { html, useState, useEffect, useRef, usePub, Toast, toast, Act } from './ui.js'
import { save, ready, newId, NOW } from './db.js'
import { list, cfgOf } from './logic.js'
import { useMatcher } from './acts.js'
import { Lock } from './staff.js'
import { KINDS } from './admin.js'
import { play, unlock } from './sound.js'
import { Machine } from './machine.js'

const LIMIT = 25 // 한 번 움직일 수 있는 시간(초)
const KEYS = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['z', -1], ArrowDown: ['z', 1], KeyA: ['x', -1], KeyD: ['x', 1], KeyW: ['z', -1], KeyS: ['z', 1] }

export function Claw() {
  const [ok, setOk] = useState(ready('admin'))
  return ok ? html`<${Booth} />` : html`<${Lock} role="admin" onDone=${() => setOk(true)}>상품 뽑기<//>`
}

// 저장이 될 때까지 다시 시도한다. 같은 내용을 두 번 보내도 결과가 같도록 값을 만들어 보낸다.
async function keep(updates) {
  for (let i = 0; ; i++) {
    try { return await save(updates) } catch (e) {
      if (e.denied) return toast(e.message, true)
      if (i === 0) toast('인터넷이 끊겨 기록을 다시 저장하고 있어요.', true)
      await new Promise(r => setTimeout(r, 3000))
    }
  }
}

function Stick({ onMove }) {
  const base = useRef(null), [p, set] = useState([0, 0])
  const move = e => {
    const r = base.current.getBoundingClientRect(), k = r.width / 2
    let x = (e.clientX - r.left) / k - 1, y = (e.clientY - r.top) / k - 1
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l }
    set([x, y]); onMove(l < 0.2 ? 0 : x, l < 0.2 ? 0 : y)
  }
  const end = () => { set([0, 0]); onMove(0, 0) }
  return html`<div class="stick" ref=${base} aria-hidden="true"
    onPointerDown=${e => { e.currentTarget.setPointerCapture(e.pointerId); unlock(); move(e) }}
    onPointerMove=${e => e.buttons && move(e)} onPointerUp=${end} onPointerCancel=${end}>
    <i style=${`transform:translate(${p[0] * 45}%,${p[1] * 45}%)`}></i></div>`
}

function Booth() {
  const [pub, on] = usePub()
  const canvas = useRef(null), game = useRef(null), latest = useRef(null)
  const [pics, setPics] = useState({}), [broken, setBroken] = useState(false)
  // phase: idle(기다림) ready(시작 전) move(조종) busy(집게 움직임) miss(놓침) got(캡슐이 나옴) open(열었음)
  const [s, setS] = useState({ phase: 'idle' })
  const now = useRef(s); now.current = s
  const go = v => { now.current = { ...now.current, ...v }; setS(now.current) }
  latest.current = pub
  const [sec, setSec] = useState(LIMIT)
  useMatcher(pub, on, true)

  useEffect(() => {
    document.title = '상품 뽑기'
    let m
    try {
      m = game.current = new Machine(canvas.current, end); canvas.current._machine = m
      setPics(Object.fromEntries(Object.keys(KINDS).map(k => [k, m.thumb(k)])))
    } catch (e) { console.error(e); setBroken(true) }
    return () => m?.destroy()
  }, [])

  const prizes = list(pub?.p), stock = prizes.map(p => p.id + p.k + p.q).join()
  useEffect(() => { if (pub && ['idle', 'ready'].includes(now.current.phase)) game.current?.fill(prizes) }, [stock, !pub])

  const cur = pub?.claw
  useEffect(() => {
    if (!pub) return
    if (cur && cur.id !== now.current.id) {
      game.current?.fill(prizes); game.current?.demo()
      go({ phase: 'ready', id: cur.id, n: cur.n, p: cur.p, test: cur.test, tries: 0, prize: null })
    } else if (!cur && ['ready', 'move', 'miss'].includes(now.current.phase)) { game.current?.demo(); go({ phase: 'idle' }) }
  }, [cur?.id, !pub])

  function begin() {
    unlock()
    const m = game.current
    m.grip = cfgOf(latest.current).grip; m.sure = now.current.tries >= 2 // 두 번 놓치면 다음은 꼭 잡힌다
    m.start(); setSec(LIMIT); go({ phase: 'move' })
  }
  function grab() { if (game.current?.grab()) go({ phase: 'busy', tries: now.current.tries + 1 }) }
  function end({ won, near }) {
    const st = now.current, p = won && latest.current?.p?.[won]
    if (!won) {
      play.miss(); go({ phase: 'miss', near })
      setTimeout(() => now.current.phase === 'miss' && now.current.id === st.id && begin(), 2200)
      return
    }
    play.win(); game.current.present(); go({ phase: 'got', prize: { n: p?.n || '상품' }, shelf: list(latest.current?.p) })
    keep(st.test || !p ? { claw: null } : {
      claw: null, ['w/' + newId()]: { p: st.p, pr: p.n, k: won, t: NOW }, [`p/${won}/q`]: Math.max(0, p.q - 1), [`players/${st.p}/gift`]: p.n,
    })
  }
  const openUp = () => { unlock(); game.current.open(); go({ phase: 'open' }) }
  const leave = () => { location.hash = 'admin' }

  useEffect(() => { // 남은 시간
    if (s.phase !== 'move') return
    const t0 = Date.now(), t = setInterval(() => { const v = Math.max(0, LIMIT - Math.floor((Date.now() - t0) / 1000)); setSec(v); if (!v) grab() }, 200)
    return () => clearInterval(t)
  }, [s.phase, s.tries])

  const press = () => ({ ready: begin, move: grab, got: openUp })[now.current.phase]?.()
  useEffect(() => {
    const held = new Set()
    const steer = () => {
      const d = { x: 0, z: 0 }
      for (const k of held) d[KEYS[k][0]] += KEYS[k][1]
      if (game.current) game.current.dir = d
    }
    const down = e => {
      if (KEYS[e.code]) { e.preventDefault(); held.add(e.code); steer() }
      else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !e.target.closest?.('a, .leave')) { e.preventDefault(); press() }
    }
    const up = e => { if (held.delete(e.code)) steer() }
    const clear = () => { held.clear(); steer() }
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', clear)
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', clear) }
  }, [])

  const total = prizes.reduce((n, p) => n + p.q, 0)
  const msg = broken ? ['이 컴퓨터에서는 3D 화면이 안 열려요', '크롬이나 엣지 최신 버전, 또는 다른 컴퓨터로 열어 주세요.']
    : s.phase === 'idle' ? (total ? ['상품 뽑기', '관리자 화면에서 우승자의 "뽑기 시작"을 누르세요.'] : ['상품 준비 중', '관리자 화면의 상품 뽑기에서 상품을 넣어 주세요.'])
    : s.phase === 'ready' ? [s.n, '시작을 누르고 집게를 움직여 캡슐 하나를 뽑으세요.']
    : s.phase === 'miss' ? [s.near ? '아깝다!' : '빗나갔어요', '뽑을 때까지 할 수 있어요. 한 번 더!'] : null
  const label = { ready: '시작', move: '집기', got: '열기' }[s.phase] || '집기'
  return html`<main class=${'booth ' + s.phase}>
    <div class="glass"><canvas ref=${canvas} aria-label="캡슐 뽑기 기계"></canvas>
      ${s.phase === 'move' && html`<p class=${'clock' + (sec <= 5 ? ' hurry' : '')} role="timer">${sec}</p>`}
      ${msg && html`<div class="board-msg" role="status"><h1>${msg[0]}</h1><p>${msg[1]}</p></div>`}
      ${s.phase === 'got' && html`<div class="reveal"><h1>캡슐이 나왔어요!</h1><button type="button" class="btn go big" onClick=${openUp}>캡슐 열기</button></div>`}
      ${s.phase === 'open' && html`<div class="reveal" role="status"><h1>${s.prize.n}</h1><p>${s.test ? '연습이라 상품은 그대로 남아 있어요.' : `${s.n}, 축하해요! 메인 관리자에게 상품을 받으세요.`}</p>
        <button type="button" class="btn big leave" onClick=${leave}>관리자 화면으로</button></div>`}
    </div>
    <aside>
      ${!on && html`<p class="offline">연결이 끊겨 다시 연결하는 중이에요.</p>`}
      <div class="player"><h2>${s.phase === 'idle' ? '기다리는 중' : s.n}</h2><p>${s.phase === 'idle' ? '' : ['got', 'open'].includes(s.phase) ? '뽑았어요!' : `${s.tries + (s.phase === 'busy' || s.phase === 'miss' ? 0 : 1)}번째 도전`}</p></div>
      <ul class="prizes">${(s.phase === 'got' ? s.shelf : prizes).map(p => html`<li key=${p.id} class=${p.q > 0 ? '' : 'gone'}>${pics[p.k] ? html`<img src=${pics[p.k]} alt="" />` : html`<i></i>`}<b>${p.n}</b><span>${p.q > 0 ? p.q + '개' : '끝'}</span></li>`)}</ul>
      <div class="panel">
        <${Stick} onMove=${(x, z) => { if (game.current) game.current.dir = { x, z } }} />
        <button type="button" class="btn dome" disabled=${!['ready', 'move', 'got'].includes(s.phase)} onClick=${press}>${label}</button>
        <p>키보드는 방향키로 움직이고 스페이스로 눌러요.</p>
      </div>
      ${['idle', 'ready'].includes(s.phase) && html`<${Act} class="leave" run=${async () => { if (pub?.claw) await save({ claw: null }); leave() }}>${s.phase === 'ready' ? '나중에 뽑기' : '관리자 화면으로'}<//>`}
    </aside>
    <${Toast} />
  </main>`
}
