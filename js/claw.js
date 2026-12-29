import { html, useState, useEffect, useRef, usePub, Toast, toast } from './ui.js'
import { staff, staffReady, demo, newId, NOW } from './db.js'
import { list } from './logic.js'
import { Lock } from './staff.js'
import { play, unlock } from './sound.js'
import { Machine } from './machine.js'

const LIMIT = 25 // 한 번 움직일 수 있는 시간(초)
const KEYS = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['z', -1], ArrowDown: ['z', 1], KeyA: ['x', -1], KeyD: ['x', 1], KeyW: ['z', -1], KeyS: ['z', 1] }

export function Claw() {
  const [ok, setOk] = useState(staffReady())
  return ok ? html`<${Booth} />` : html`<${Lock} onDone=${() => setOk(true)}>인형뽑기<//>`
}

// 저장이 될 때까지 다시 시도한다. 같은 내용을 두 번 보내도 결과가 같도록 값을 만들어 보낸다.
async function keep(updates) {
  for (let i = 0; ; i++) {
    try { return await staff(updates) } catch (e) {
      if (e.denied) return toast('저장이 거부됐어요. 설정에서 잠근 뒤 비밀번호를 다시 넣어 주세요.', true)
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
  // phase: idle(손님 기다림) ready(시작 누르기 전) move(조종) busy(집게 움직임) miss(못 뽑음) win(당첨) over(기회 끝)
  const [s, setS] = useState({ phase: 'idle' })
  const now = useRef(s); now.current = s
  const go = v => { now.current = { ...now.current, ...v }; setS(now.current) }
  latest.current = pub
  const [sec, setSec] = useState(LIMIT)

  useEffect(() => {
    document.title = '인형뽑기'
    let m
    try {
      m = game.current = new Machine(canvas.current, end); canvas.current._machine = m
      setPics(Object.fromEntries(['bear', 'bunny', 'chick', 'frog', 'penguin', 'cat'].map(k => [k, m.thumb(k)])))
    } catch (e) { console.error(e); setBroken(true) }
    return () => m?.destroy()
  }, [])

  const prizes = list(pub?.p), stock = prizes.map(p => p.id + p.k + (p.q > 0)).join()
  useEffect(() => { if (pub && ['idle', 'ready'].includes(now.current.phase)) game.current?.fill(prizes) }, [stock, !pub])

  // 스태프가 새 손님을 시작시키거나 끝냈을 때
  const cur = pub?.claw
  useEffect(() => {
    if (!pub) return
    if (cur && cur.id !== now.current.id && cur.left > 0) {
      game.current?.fill(prizes); game.current?.demo()
      go({ phase: 'ready', id: cur.id, n: cur.n, left: cur.left, prize: null })
    } else if (!cur && ['ready', 'move'].includes(now.current.phase)) { game.current?.demo(); go({ phase: 'idle' }) }
  }, [cur?.id])

  function begin() { unlock(); game.current.grip = latest.current?.cfg?.grip || 'normal'; game.current.start(); setSec(LIMIT); go({ phase: 'move' }) }
  function grab() {
    if (!game.current?.grab()) return
    go({ phase: 'busy', left: now.current.left - 1 })
    keep({ 'claw/left': now.current.left })
  }
  function end({ won, near }) {
    const st = now.current, p = won && latest.current?.p?.[won]
    if (won) {
      play.win(); go({ phase: 'win', prize: { n: p?.n || '상품', k: p?.k } })
      keep({ ['w/' + newId()]: { n: st.n, pr: p?.n || '상품', t: NOW }, ...(p ? { [`p/${won}/q`]: Math.max(0, p.q - 1) } : {}), claw: null })
    } else {
      play.miss(); go({ phase: st.left > 0 ? 'miss' : 'over', near })
      if (st.left > 0) setTimeout(() => now.current.phase === 'miss' && now.current.id === st.id && begin(), 2200)
      else keep({ claw: null })
    }
  }
  useEffect(() => { // 결과 화면은 잠시 뒤 닫힌다
    if (!['win', 'over'].includes(s.phase)) return
    const t = setTimeout(() => { game.current?.demo(); game.current?.fill(list(latest.current?.p)); go({ phase: 'idle' }) }, s.phase === 'win' ? 15000 : 6000)
    return () => clearTimeout(t)
  }, [s.phase, s.id])

  useEffect(() => { // 남은 시간
    if (s.phase !== 'move') return
    const t0 = Date.now(), t = setInterval(() => { const v = Math.max(0, LIMIT - Math.floor((Date.now() - t0) / 1000)); setSec(v); if (!v) grab() }, 200)
    return () => clearInterval(t)
  }, [s.phase, s.left])

  const press = () => now.current.phase === 'ready' ? begin() : now.current.phase === 'move' ? grab() : null
  useEffect(() => {
    const held = new Set()
    const steer = () => {
      const d = { x: 0, z: 0 }
      for (const k of held) d[KEYS[k][0]] += KEYS[k][1]
      if (game.current) game.current.dir = d
    }
    const down = e => {
      if (KEYS[e.code]) { e.preventDefault(); held.add(e.code); steer() }
      else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); press() }
    }
    const up = e => { if (held.delete(e.code)) steer() }
    const clear = () => { held.clear(); steer() }
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', clear)
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', clear) }
  }, [])

  const left = s.phase === 'idle' ? 0 : s.left
  const msg = broken ? ['이 컴퓨터에서는 3D 화면이 안 열려요', '크롬이나 엣지 최신 버전, 또는 다른 컴퓨터로 열어 주세요.']
    : s.phase === 'idle' ? (prizes.some(p => p.q > 0) ? ['인형뽑기', '폰으로 줄을 서면 차례에 불러 드려요.'] : ['상품 준비 중', '스태프 화면의 인형뽑기에서 상품을 넣어 주세요.'])
    : s.phase === 'ready' ? [s.n, '버튼을 누르면 시작해요. 인형 한가운데를 잡아야 안 떨어져요.']
    : s.phase === 'miss' ? [s.near ? '아깝다!' : '빗나갔어요', `${s.left}번 남았어요.`]
    : s.phase === 'over' ? [s.near ? '아깝다!' : '여기까지!', '다시 줄을 서면 또 할 수 있어요.']
    : s.phase === 'win' ? ['당첨!', s.prize.n] : null
  return html`<main class=${'booth ' + s.phase}>
    <div class="glass"><canvas ref=${canvas} aria-label="인형뽑기 기계"></canvas>
      ${s.phase === 'move' && html`<p class=${'clock' + (sec <= 5 ? ' hurry' : '')} role="timer">${sec}</p>`}
      ${msg && html`<div class="board-msg" role="status">${s.phase === 'win' && pics[s.prize.k] && html`<img src=${pics[s.prize.k]} alt="" />`}
        <h1>${msg[0]}</h1><p>${msg[1]}</p>${s.phase === 'win' && html`<p>스태프에게 이 화면을 보여 주고 상품을 받으세요.</p>`}</div>`}
    </div>
    <aside>
      ${!on && html`<p class="offline">연결이 끊겨 다시 연결하는 중이에요.</p>`}
      <div class="player"><h2>${s.phase === 'idle' ? '다음 손님' : s.n}</h2>
        <p>${s.phase === 'idle' ? '기다리는 중' : s.phase === 'win' ? '축하해요!' : html`남은 기회 <b>${left}번</b>`}</p></div>
      <ul class="prizes">${prizes.map(p => html`<li key=${p.id} class=${p.q > 0 ? '' : 'gone'}>${pics[p.k] ? html`<img src=${pics[p.k]} alt="" />` : html`<i></i>`}<b>${p.n}</b><span>${p.q > 0 ? p.q + '개' : '끝'}</span></li>`)}</ul>
      <div class="panel">
        <${Stick} onMove=${(x, z) => { if (game.current) game.current.dir = { x, z } }} />
        <button type="button" class="btn dome" disabled=${!['ready', 'move'].includes(s.phase)} onClick=${press}>${s.phase === 'ready' ? '시작' : '집기'}</button>
        <p>키보드는 방향키로 움직이고 스페이스로 집어요.</p>
      </div>
      ${demo && html`<a href="#staff">스태프 화면</a>`}
    </aside>
    <${Toast} />
  </main>`
}
