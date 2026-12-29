import { html, useState, useEffect, useRef, Toast, Act, Life, Fire, toast } from './ui.js'
import { read, mine, register, store, mineStore, demo, NOW } from './db.js'
import { NAME, REAL, SID, sid, list, cfgOf, kofState, zeros, rankOf } from './logic.js'
import { play, unlock, soundOn } from './sound.js'

const POLL = 4000

function useMe(me, forget) {
  const [s, set] = useState({ p: null, q: null, seat: null, rank: null, cfg: cfgOf(), on: true })
  const again = useRef(() => {})
  useEffect(() => {
    if (!me) return
    let stop, timer, n = 0, missing = 0, part = 0, last = ''
    const tick = async full => {
      clearTimeout(timer)
      try {
        const p = await read('players/' + me.id)
        if (stop) return
        if (!p && ++missing > 1) return forget() // 관리자가 등록을 지운 경우
        // 호출, 승패, 점수가 바뀌었으면 목록도 바로 다시 읽는다
        const mark = JSON.stringify([p?.call, p?.w, p?.l, p?.s])
        if (mark !== last) { last = mark; full = true }
        const more = {}
        if (full || n % 2 === 0) {
          more.cfg = cfgOf({ cfg: await read('cfg') })
          if (more.cfg.part !== part) { part = more.cfg.part; full = true }
        }
        // 목록은 커서 네 번에 한 번만 읽는다
        if (full || n % 4 === 0) {
          more.q = await read('q')
          if (part === 2) more.seat = await read('seat')
          if (p?.s != null) more.rank = await read('rank')
        }
        n++
        if (stop) return
        if (p) { missing = 0; set(old => ({ ...old, ...more, p, on: true })) }
      } catch { if (!stop) set(old => ({ ...old, on: false })) }
      if (!stop) timer = setTimeout(tick, POLL + Math.random() * 800)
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

// ---- 등록 ----
function Join({ onDone }) {
  const [cfg, setCfg] = useState(cfgOf())
  const [g, setG] = useState(0), [c, setC] = useState(0), [no, setNo] = useState(''), [n, setN] = useState('')
  useEffect(() => { read('cfg').then(cfg => setCfg(cfgOf({ cfg }))).catch(() => {}) }, [])
  const id = g && c && no ? sid(g, c, +no) : '', okId = SID.test(id), name = n.trim(), okName = REAL.test(name)
  const cells = (g ? g : '_') + (c ? '0' + c : '__') + (no ? no.padStart(2, '0') : '__')
  const choose = (label, count, value, set, unit) => html`<fieldset><legend>${label}</legend><div class="keys">${
    Array.from({ length: count }, (_, i) => i + 1).map(v => html`<button type="button" key=${v} aria-pressed=${value === v} onClick=${() => { unlock(); set(v) }}><b>${v}</b>${unit}</button>`)}</div></fieldset>`
  return html`<main class=${'page join ' + (cfg.part === 2 ? 'kof' : 'taiko')}>
    ${cfg.part === 2 && html`<${Fire} />`}
    <div class="col">
      <h1 class="logo">${cfg.title || '축제 오락실'}</h1>
      <p class="today">지금은 ${cfg.part}부, <b>${cfg.part === 2 ? NAME.kof : NAME.taiko}</b></p>
      <form class="card" onSubmit=${e => { e.preventDefault(); e.currentTarget.querySelector('.go')?.click() }}>
        ${choose('학년', 3, g, setG, '학년')}
        ${choose('반', 6, c, setC, '반')}
        <div class="two">
          <label>번호<input inputmode="numeric" autocomplete="off" maxlength="2" value=${no} onInput=${e => { const v = e.target.value.replace(/\D/g, ''); e.target.value = v; setNo(v) }} /></label>
          <label>이름<input autocomplete="off" maxlength="10" value=${n} onInput=${e => setN(e.target.value)} /></label>
        </div>
        <p class="plate" aria-live="polite"><span class="digits">${[...cells].map((x, i) => html`<i key=${i} class=${x === '_' ? 'none' : ''}>${x === '_' ? '' : x}</i>`)}</span> <b>${name}</b></p>
        <p class="hint">${name && !okName ? '이름은 한글로만 적어 주세요.' : no && g && c && !okId ? '번호를 다시 확인해 주세요.' : '별명은 안 돼요. 한 번 등록하면 다시 등록할 수 없으니 위 학번과 이름을 확인하세요.'}</p>
        <${Act} class="go big" disabled=${!okId || !okName} run=${async () => { unlock(); onDone(await register(id, name)) }}>등록하기<//>
        <button type="submit" hidden></button>
      </form>
      <a class="quiet" href="#staff">스태프 화면</a>
    </div>
    <${Toast} />
  </main>`
}

// 지금 뭘 해야 하는지 한 줄로 알려 주는 신호판. 화면마다 같은 자리에 있다.
const SIGN = { act: '지금 할 일', wait: '기다려요', go: '지금 가요', end: '끝났어요' }
const Sign = ({ s, children }) => html`<div class=${'sign ' + s} role="status"><b>${SIGN[s]}</b><span>${children}</span></div>`

// ---- 1부 태고의 달인 ----
// 줄은 악보처럼 그린다. 왼쪽 판정 고리에 가까울수록 먼저 치는 사람이다.
function Lane({ ahead }) {
  const show = Math.min(ahead, 4)
  return html`<div class="lane" role="img" aria-label=${`내 앞에 ${ahead}명`}><i class="ring"></i>
    ${Array.from({ length: show }, (_, i) => html`<i key=${ahead - i} class=${'note' + (i % 3 === 2 ? ' ka' : '')}></i>`)}
    ${ahead > show && html`<em>+${ahead - show}</em>`}<i class="note me">나</i></div>`
}

function Rank({ p, rank }) {
  if (p.s == null) return null
  const all = rank?.length || 1
  return html`<section class="myrank"><h2>내 등수</h2>
    <p class="big-num"><b>${rankOf(rank, p.s)}</b>위 <small>${all}명 중</small></p><p class="pts">${p.s.toLocaleString()}점</p></section>`
}

function Taiko({ s, me, refresh, no }) {
  const { p, q, cfg, rank } = s
  const line = list(q?.taiko).sort((a, b) => a.t - b.t), i = line.findIndex(x => x.id === me.id)
  const put = v => async () => { unlock(); play.don(); await mine(me, { ['q/taiko/' + me.id]: v }); await refresh() }
  const leave = html`<${Act} class="ghost" run=${put(null)} done="줄에서 빠졌어요">줄에서 빠지기<//>`
  if (p.call?.taiko) return no
    ? html`<${Sign} s="wait">못 간다고 알렸어요. 스태프가 줄에서 빼면 다시 설 수 있어요.<//><${Rank} p=${p} rank=${rank} />`
    : html`<${Sign} s="go">태고의 달인 자리로 오세요.<//>
      <div class="drum gold"><span><b>내 차례!</b>북 앞으로</span></div><${Rank} p=${p} rank=${rank} />`
  if (i >= 0) return html`<${Sign} s="wait">차례가 되면 이 폰이 울려요. 화면을 켜 두세요.<//>
    <div class="drum blue"><span>${i ? html`내 앞에<b>${i}명</b>` : html`<b>다음 차례</b>내 앞에 아무도 없어요`}</span></div>
    <${Lane} ahead=${i} />${leave}<${Rank} p=${p} rank=${rank} />`
  if (cfg.part !== 1) return html`<${Rank} p=${p} rank=${rank} />`
  return html`<${Sign} s="act">${p.s == null ? '북을 치면 줄을 서요.' : '내 등수를 확인하세요. 더 하고 싶으면 북을 치세요.'}<//>
    <${Rank} p=${p} rank=${rank} />
    <${Act} class=${'drum' + (p.s == null ? '' : ' again')} run=${put({ t: NOW })} done="줄을 섰어요"><span><b>${p.s == null ? '줄 서기' : '한 번 더'}</b>기다리는 사람 ${line.length}명</span><//>`
}
// ---- 2부 킹오파98 ----
const Wins = ({ w = 0, goal }) => html`<span class="wins" role="img" aria-label=${`${goal}승 중 ${w}승`}>${Array.from({ length: goal }, (_, i) => html`<i class=${i < w ? 'on' : ''}></i>`)}</span>`

function Hud({ p, cfg }) {
  return html`<div class="hud"><p><b>${p.w || 0}승 ${p.l || 0}패</b> <small>지금 ${p.w || 0}승존</small></p>
    <${Life} l=${p.l} ko=${cfg.ko} /><${Wins} w=${p.w} goal=${cfg.goal} /></div>`
}

// 규칙은 관리자가 정한 승수와 패수에 맞춰 나온다
const Rules = ({ w, cfg }) => html`<dl class="rules">
  <div><dt>상대</dt><dd>나와 똑같은 <b>${w}승</b>끼리만 붙어요.</dd></div>
  <div><dt>우승</dt><dd>먼저 <b>${cfg.goal}승</b>을 하면 우승하고 상품을 뽑아요.</dd></div>
  <div><dt>끝</dt><dd><b>${cfg.ko}패</b>를 하면 끝나요. 다른 부스로 가요.</dd></div></dl>`

const Versus = ({ p, id, call }) => html`<div class="versus">
  <div class="p1"><small>${id}</small><b>${p.n}</b><span>${p.w || 0}승</span></div><i>VS</i>
  <div class="p2"><small>${call.vs.split(' ')[0]}</small><b>${call.vs.split(' ').slice(1).join(' ')}</b><span>${call.vw || 0}승</span></div></div>`

function Kof({ s, me, refresh, no }) {
  const { p, q, cfg, seat } = s
  const st = kofState(p, q?.kof?.[me.id], cfg), w = p.w || 0
  const full = st === 'fresh' && zeros(q, seat) >= cfg.cap, mates = list(q?.kof).filter(x => (x.w || 0) === w).length
  const put = v => async () => {
    unlock()
    // 누르기 직전에 자리를 다시 센다
    if (v && st === 'fresh') {
      const [q2, seat2] = [await read('q'), await read('seat')]
      if (zeros(q2, seat2) >= cfg.cap) { await refresh(); throw new Error('방금 자리가 다 찼어요. 자리가 나면 버튼이 다시 켜져요.') }
    }
    await mine(me, { ['q/kof/' + me.id]: v }); await refresh()
  }
  if (st === 'champ') return html`<div class="ending champ">
    ${p.gift ? html`<${Sign} s="end">상품을 받았어요.<//><h2>우승!</h2><p class="lead">뽑은 상품은 <b>${p.gift}</b></p><p>축하해요. 다른 부스도 즐기고 가세요.</p>`
      : html`<${Sign} s="go">메인 컴퓨터로 와서 상품을 뽑으세요.<//><h2>우승하셨습니다!</h2><p class="lead">상품 뽑아 가세요</p><p>메인 관리자에게 이 화면을 보여 주세요.</p>`}
    <${Wins} w=${w} goal=${cfg.goal} /></div>`
  if (st === 'out') return html`<div class="ending bye"><${Sign} s="end">킹오파 도전이 끝났어요.<//>
    <h2>수고했어요!</h2><p class="lead">최종 기록 ${w}승 ${p.l}패</p><p>참여해 주셔서 감사합니다.<br />다른 부스로 이동하세요.</p></div>`
  const c = p.call?.kof
  let body
  if (st === 'fight') body = no
    ? html`<${Sign} s="wait">못 간다고 알렸어요. 스태프가 정리하면 다시 신청할 수 있어요.<//>`
    : html`<${Sign} s="go">${c.pc}번 컴퓨터로 가세요.<//><p class="pc"><b>${c.pc}</b>번 컴퓨터</p><${Versus} p=${p} id=${me.id} call=${c} />
      <p class="note-line">대전이 끝나면 스태프가 결과를 넣어요. 둘이 같이 스태프에게 알려 주세요.</p>`
  else if (st === 'wait') body = html`<${Sign} s="wait">상대가 정해지면 이 폰이 울려요. 화면을 켜 두세요.<//>
      <p class="search">상대를 찾는 중</p>
      <p class="note-line">${cfg.first && w ? "첫 판이 모두 끝나면 1승존 자리가 열려요." : mates > 1 ? `지금 ${w}승 ${mates}명이 같이 기다려요.` : `${w}승인 사람이 한 명 더 오면 시작해요.`}</p><${Rules} w=${w} cfg=${cfg} />
      <${Act} class="ghost" run=${put(null)} done="대전 신청을 취소했어요">신청 취소<//>`
  else if (full) body = html`<${Sign} s="wait">지금은 자리가 다 찼어요. 자리가 나면 버튼이 켜져요.<//>
      <button type="button" class="btn push" disabled>자리 없음</button><p class="note-line">0승존 ${zeros(q, seat)}명, 정원 ${cfg.cap}명</p><${Rules} w=${w} cfg=${cfg} />`
  else body = html`<${Sign} s="act">${st === 'fresh' ? '버튼을 누르면 상대를 찾아 줘요.' : w ? `${w}승! 버튼을 누르면 ${w}승인 상대를 찾아 줘요.` : '아직 기회가 남았어요. 버튼을 누르면 다시 상대를 찾아요.'}<//>
      <${Act} class="push" run=${put({ t: NOW, w })} done="대전을 신청했어요">${st === 'fresh' ? '대전 신청' : '다음 대전 신청'}<//>
      ${st === 'fresh' && html`<p class="note-line">같이 온 친구와 붙고 싶으면 누르기 전에 스태프에게 말하세요.</p>`}<${Rules} w=${w} cfg=${cfg} />`
  return html`<${Hud} p=${p} cfg=${cfg} />${body}`
}

// ---- 호출 ----
function Call({ game, call, me, p, close }) {
  useEffect(() => {
    const ring = () => { play.call(); navigator.vibrate?.([300, 120, 300, 120, 500]) }
    ring()
    const t = setInterval(ring, 2200), old = document.title
    document.title = '내 차례!'
    return () => { clearInterval(t); document.title = old; navigator.vibrate?.(0) }
  }, [])
  const reply = v => async () => { await mine(me, { [`ack/${me.id}/${game}`]: v }); close(v) }
  return html`<div class=${'call ' + game} role="alertdialog" aria-labelledby="call-title" aria-modal="true">
    ${game === 'kof' && html`<${Fire} />`}
    <div class="col">
      ${game === 'kof' ? html`<p class="pc"><b>${call.pc}</b>번 컴퓨터</p><h1 id="call-title">대전 시작!</h1><${Versus} p=${p} id=${me.id} call=${call} />`
        : html`<div class="drum gold"><span><b id="call-title">내 차례!</b>북 앞으로</span></div><p class="call-msg">지금 태고의 달인 자리로 오세요.</p>`}
      <${Act} class="go big" run=${reply(call.t)}>지금 갈게요<//>
      <${Act} class="ghost" run=${reply(-call.t)}>이번에는 못 가요<//>
    </div>
  </div>`
}

export function Student() {
  const [me, setMe] = useState(() => { const m = mineStore.get('fest-me'); return m && SID.test(m.id) ? m : null })
  const [seen, setSeen] = useState(() => mineStore.get('fest-seen') || {})
  const [sound, setSound] = useState(soundOn())
  const forget = () => { mineStore.set('fest-me', null); setMe(null); toast('등록이 지워졌어요. 다시 등록해 주세요.', true) }
  const [s, refresh] = useMe(me, forget)
  useAwake(!!me)
  useEffect(() => {
    const f = async () => setSound(await unlock())
    addEventListener('pointerdown', f)
    return () => removeEventListener('pointerdown', f)
  }, [])

  if (!me) return html`<${Join} onDone=${m => { setSound(soundOn()); setMe(m) }} />`
  if (!s.p) return html`<main class="page taiko"><div class="col"><p class="loading">${s.on ? '불러오는 중이에요.' : '연결이 안 돼요. 인터넷을 확인해 주세요. 자동으로 다시 시도하고 있어요.'}</p></div></main>`

  const { p, cfg, q } = s, two = cfg.part === 2
  const calls = ['kof', 'taiko'].filter(g => p.call?.[g] && (g === 'taiko' || two))
  const ringing = calls.find(g => Math.abs(seen[g]) !== p.call[g].t)
  const close = g => t => { const v = { ...seen, [g]: t }; setSeen(v); mineStore.set('fest-seen', v) }
  const no = g => seen[g] < 0 && -seen[g] === p.call?.[g]?.t
  // 2부에서 태고 칸은 1부에 했거나 아직 줄에 남은 사람에게만 보인다
  const taiko = !two || p.s != null || q?.taiko?.[me.id] || p.call?.taiko
  const st = kofState(p, null, cfg), over = two && (st === 'out' || st === 'champ')
  return html`<main class=${'page student ' + (two ? 'kof' : 'taiko') + (over ? ' over ' + st : '')}>
    ${two && html`<${Fire} />`}
    <div class="col">
      <header class="plate"><span class="digits">${[...me.id].map((x, i) => html`<i key=${i}>${x}</i>`)}</span> <b>${p.n}</b></header>
      ${!s.on && html`<p class="offline">연결이 끊겼어요. 다시 연결하는 중이에요.</p>`}
      ${s.on && !sound && !over && html`<button type="button" class="warn">여기를 한 번 눌러야 알림 소리가 나요</button>`}
      ${two && html`<section class="game" aria-label=${NAME.kof}><${Kof} s=${s} me=${me} refresh=${refresh} no=${no('kof')} /></section>`}
      ${taiko && html`<section class=${'game' + (two ? ' tucked' : '')} aria-label=${NAME.taiko}>${two && html`<h2 class="tucked-title">1부 ${NAME.taiko}</h2>`}<${Taiko} s=${s} me=${me} refresh=${refresh} no=${no('taiko')} /></section>`}
    </div>
    ${ringing && html`<${Call} key=${ringing + p.call[ringing].t} game=${ringing} call=${p.call[ringing]} me=${me} p=${p} close=${close(ringing)} />`}
    <${Toast} />
  </main>`
}
