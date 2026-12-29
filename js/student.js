import { html, useState, useEffect, useRef, Toast, Act, Lives, toast } from './ui.js'
import { read, mine, register, store, demo, NOW } from './db.js'
import { GAMES, list, koOf } from './logic.js'
import { play, unlock, soundOn } from './sound.js'

const POLL = 4000

function useMe(me, forget) {
  const [s, set] = useState({ p: null, q: null, cfg: {}, on: true })
  const again = useRef(() => {})
  useEffect(() => {
    if (!me) return
    let stop, timer, n = 0, missing = 0
    const tick = async full => {
      clearTimeout(timer)
      try {
        const p = await read('players/' + me.id)
        if (stop) return
        if (!p && ++missing > 1) return forget() // 스태프가 등록을 지운 경우
        // 줄 전체는 크기가 커서 여섯 번에 한 번만 읽는다
        const more = full || n % 6 === 0 ? { q: await read('q'), cfg: (await read('cfg')) || {} } : {}
        n++
        if (stop) return
        if (p) { missing = 0; set(old => ({ ...old, ...more, p, on: true })) }
      } catch { if (!stop) set(old => ({ ...old, on: false })) }
      if (!stop) timer = setTimeout(tick, POLL)
    }
    again.current = () => tick(true)
    const seen = () => document.visibilityState === 'visible' && tick(true)
    document.addEventListener('visibilitychange', seen)
    tick(true)
    return () => { stop = true; clearTimeout(timer); document.removeEventListener('visibilitychange', seen) }
  }, [me])
  return [s, () => again.current()]
}

// 화면이 저절로 꺼지면 알림을 못 받으므로 켜 둔다 (지원하는 폰에서만)
function useAwake(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return
    let lock, stop
    const get = async () => {
      if (document.visibilityState !== 'visible') return
      try { lock = await navigator.wakeLock.request('screen'); if (stop) lock.release() } catch {}
    }
    get(); document.addEventListener('visibilitychange', get)
    return () => { stop = true; lock?.release?.(); document.removeEventListener('visibilitychange', get) }
  }, [on])
}

function Join({ onDone }) {
  const [n, setN] = useState(''), [c, setC] = useState('')
  const [title, setTitle] = useState('')
  useEffect(() => { read('cfg/title').then(setTitle).catch(() => {}) }, [])
  return html`<main class="join">
    <h1>${title || '축제 오락실'}</h1>
    <p>한 번만 등록하면 세 게임 모두 줄을 설 수 있어요. 차례가 되면 이 폰으로 알려드려요.</p>
    <form onSubmit=${e => e.preventDefault()}>
      <label for="me-name">이름 또는 별명</label>
      <input id="me-name" value=${n} maxlength="10" autocomplete="off" onInput=${e => setN(e.target.value)} />
      <label for="me-class">학년-반</label>
      <input id="me-class" value=${c} maxlength="10" placeholder="예: 2-3" autocomplete="off" onInput=${e => setC(e.target.value)} />
      <p class="hint">부스 화면의 순위에 이름과 반이 보여요. 싫으면 별명을 쓰세요.</p>
      <${Act} class="go big" disabled=${!n.trim()} run=${async () => { unlock(); onDone(await register(n.trim(), c.trim())) }}>등록하기<//>
    </form>
    <a class="quiet" href="#staff">스태프 화면</a>
  </main>`
}

function Band({ game, s, me, refresh, no }) {
  const { p, q, cfg } = s
  const called = p.call?.[game]
  const line = list(q?.[game]).sort((a, b) => a.t - b.t)
  const i = line.findIndex(x => x.id === me.id)
  const out = game === 'kof' && koOf(cfg) > 0 && (p.l || 0) >= koOf(cfg)
  const save = v => async () => { unlock(); await mine(me, { [`q/${game}/${me.id}`]: v }); await refresh() }
  let body
  if (called) body = no
    ? html`<p class="state">못 간다고 알렸어요. 스태프가 정리하면 다시 신청할 수 있어요.</p>`
    : html`<p class="state"><b>부스로 오세요!</b></p>${called.m && html`<p>상대는 ${called.m}</p>`}`
  else if (out) body = html`<p class="state"><b>${koOf(cfg)}패로 끝났어요</b></p><p>최종 ${p.w || 0}승. 순위 화면에서 확인하세요.</p>`
  else if (i >= 0) body = html`
    <p class="state">${game === 'kof' ? html`<b>상대를 찾는 중</b>` : i ? html`<b>앞에 ${i}명</b>` : html`<b>다음 차례</b>`}</p>
    <${Act} class="plain" run=${save(null)} done=${game === 'kof' ? '대전 신청을 취소했어요' : '줄에서 빠졌어요'}>${game === 'kof' ? '신청 취소' : '줄에서 빠지기'}<//>`
  else body = html`<p class="state">${game === 'kof' ? '승수가 같은 상대와 붙어요' : `기다리는 사람 ${line.length}명`}</p>
    <${Act} class="dome" run=${save({ t: NOW })} done=${game === 'kof' ? '대전을 신청했어요' : '줄을 섰어요'}>${GAMES[game].join}<//>`
  return html`<section class=${'band ' + game}>
    <h2>${GAMES[game].name}</h2>
    ${game === 'kof' && html`<div class="record"><span>${p.w || 0}승 ${p.l || 0}패</span> <${Lives} l=${p.l} cfg=${cfg} /></div>`}
    <div class="band-body">${body}</div>
  </section>`
}

function Call({ game, call, me, close }) {
  useEffect(() => {
    const ring = () => { play.call(); navigator.vibrate?.([300, 120, 300, 120, 500]) }
    ring()
    const t = setInterval(ring, 2200), old = document.title
    document.title = '내 차례!'
    return () => { clearInterval(t); document.title = old; navigator.vibrate?.(0) }
  }, [])
  const reply = v => async () => { await mine(me, { [`ack/${me.id}/${game}`]: v }); close(v) }
  return html`<div class=${'call ' + game} role="alertdialog" aria-labelledby="call-title" aria-modal="true">
    <p class="call-game">${GAMES[game].name}</p>
    <h1 id="call-title">내 차례!</h1>
    <p class="call-msg">${call.m ? html`상대는 <b>${call.m}</b>` : '지금 부스로 오세요'}</p>
    <${Act} class="go big" run=${reply(call.t)}>지금 갈게요<//>
    <${Act} class="plain" run=${reply(-call.t)}>이번에는 못 가요<//>
  </div>`
}

export function Student() {
  const [me, setMe] = useState(() => store.get('fest-me'))
  const [seen, setSeen] = useState(() => store.get('fest-seen') || {})
  const [sound, setSound] = useState(soundOn())
  const forget = () => { store.set('fest-me', null); setMe(null); toast('등록이 지워졌어요. 다시 등록해 주세요.', true) }
  const [s, refresh] = useMe(me, forget)
  useAwake(!!me)
  useEffect(() => {
    const f = async () => setSound(await unlock())
    addEventListener('pointerdown', f)
    return () => removeEventListener('pointerdown', f)
  }, [])

  if (!me) return html`<${Join} onDone=${m => { setSound(soundOn()); setMe(m) }} /><${Toast} />`
  if (!s.p) return html`<main class="join"><p>${s.on ? '불러오는 중이에요.' : '연결이 안 돼요. 인터넷을 확인해 주세요. 자동으로 다시 시도하고 있어요.'}</p></main>`
  const ringing = Object.keys(GAMES).find(g => s.p.call?.[g] && Math.abs(seen[g]) !== s.p.call[g].t)
  const close = g => t => { const v = { ...seen, [g]: t }; setSeen(v); store.set('fest-seen', v) }
  return html`<main class="student">
    <header><h1>${s.p.c} ${s.p.n}</h1>
      ${!s.on ? html`<p class="warn">연결이 끊겼어요. 다시 연결하는 중이에요.</p>`
        : !sound ? html`<button class="warn" onClick=${() => {}}>여기를 눌러야 알림 소리가 나요</button>`
        : html`<p>이 화면을 켜 두세요. 차례가 되면 소리로 알려드려요.</p>`}
    </header>
    ${Object.keys(GAMES).map(g => html`<${Band} key=${g} game=${g} s=${s} me=${me} refresh=${refresh} no=${seen[g] < 0} />`)}
    ${demo && html`<a class="quiet" href="#staff">스태프 화면 열기</a>`}
    ${ringing && html`<${Call} key=${ringing + s.p.call[ringing].t} game=${ringing} call=${s.p.call[ringing]} me=${me} close=${close(ringing)} />`}
    <${Toast} />
  </main>`
}
