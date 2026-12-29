import { html, useState, useEffect, useLayoutEffect, useRef, usePub, Lives, homeUrl } from './ui.js'
import { store, demo } from './db.js'
import { ranking, tiers, live, records, NONE, koOf } from './logic.js'
import { play, unlock } from './sound.js'
import qrcode from '../vendor/qrcode.js'

const still = matchMedia('(prefers-reduced-motion: reduce)').matches

function Qr({ url }) {
  const q = qrcode(0, 'M'); q.addData(url); q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
  return html`<svg class="qr" viewBox=${`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="학생 등록 QR 코드"><path fill="#fff" d=${`M-2-2h${n + 4}v${n + 4}h-${n + 4}z`} /><path fill="#14204a" d=${d} /></svg>`
}

// 한 화면에 다 안 들어가면 몇 초마다 다음 쪽으로 넘기고, 끝나면 처음으로 돌아온다.
// focus 가 바뀌면 그 줄로 먼저 간다.
function usePages(focus) {
  const box = useRef(null), hold = useRef(0)
  const go = top => box.current?.scrollTo({ top, behavior: still ? 'auto' : 'smooth' })
  useEffect(() => {
    const t = setInterval(() => {
      const b = box.current
      if (!b || Date.now() < hold.current || b.scrollHeight <= b.clientHeight + 4) return
      go(b.scrollTop + b.clientHeight >= b.scrollHeight - 4 ? 0 : b.scrollTop + b.clientHeight * 0.92)
    }, 7000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (!focus) return
    hold.current = Date.now() + 9000
    const b = box.current, row = b?.querySelector(`[data-k="${focus}"]`)
    if (row) go(row.offsetTop - (b.clientHeight - row.offsetHeight) / 2)
  }, [focus])
  return box
}

// 순서가 바뀐 줄이 제자리로 미끄러져 올라가게 한다
function useSlide(ref, key) {
  const old = useRef(new Map())
  useLayoutEffect(() => {
    const next = new Map()
    for (const el of ref.current?.querySelectorAll('[data-k]') || []) {
      const k = el.dataset.k, y = el.offsetTop
      next.set(k, y)
      if (!still && old.current.has(k) && old.current.get(k) !== y) {
        el.animate([{ transform: `translateY(${old.current.get(k) - y}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' })
      }
    }
    old.current = next
  }, [key])
}

// 방금 올라온 기록의 id. 화면을 처음 열 때는 표시하지 않는다.
function useFresh(rows, stamp) {
  const [fresh, set] = useState(null), last = useRef(null)
  const top = rows.reduce((a, r) => (!a || stamp(r) > stamp(a) ? r : a), null)
  const key = top ? stamp(top) : 0
  useEffect(() => {
    if (last.current !== null && key > last.current) {
      set(top.id); play.rank()
      const t = setTimeout(() => set(null), 9000)
      last.current = key
      return () => clearTimeout(t)
    }
    last.current = key
  }, [key])
  return fresh
}

function RhythmBoard({ pub }) {
  const rows = ranking(pub.rhythm)
  const fresh = useFresh(rows, r => r.t)
  const box = usePages(fresh)
  useSlide(box, rows.map(r => r.id + r.s).join())
  return html`<section class="board rhythm">
    <h2>리듬게임</h2>
    ${!rows.length && html`<p class="wait">아직 기록이 없어요.<br />첫 1등의 주인공이 되어 보세요.</p>`}
    <ol class="scores" ref=${box} tabindex="0" aria-label="리듬게임 순위">${rows.map(r => html`<li key=${r.id} data-k=${r.id} class=${(r.rank <= 3 ? 'top r' + r.rank : '') + (fresh === r.id ? ' fresh' : '')}>
      <span class="rank">${r.rank}위</span><span class="who"><b style=${r.n.length > 5 ? `font-size:${5.5 / r.n.length}em` : ''}>${r.n}</b><small>${r.c}</small></span><span class="pts">${r.s.toLocaleString()}</span></li>`)}</ol>
  </section>`
}

function KofBoard({ pub }) {
  const groups = tiers(pub.players, pub.m, pub.cfg)
  const now = live(pub.m), rec = records(pub.m), ko = koOf(pub.cfg)
  const past = Object.entries(pub.m || {}).filter(([, m]) => m.w).map(([id, m]) => ({ id: m.w, e: m.e, m: id }))
  const fresh = useFresh(past, m => m.e)
  const box = usePages(fresh)
  return html`<section class="board kof">
    <h2>킹오파98</h2>
    ${now.length > 0 && html`<ul class="fights" aria-label="지금 대전">${now.slice(0, 3).map(m => html`<li key=${m.id}>
      <b>${m.an}</b><small>${(rec[m.a] || NONE).w}승</small><span>VS</span><small>${(rec[m.b] || NONE).w}승</small><b>${m.bn}</b></li>`)}</ul>`}
    ${!groups.length && html`<p class="wait">아직 끝난 대전이 없어요.<br />폰에서 대전을 신청해 보세요.</p>`}
    <div class="ladder" ref=${box} tabindex="0" aria-label="승수별 순위">${groups.map(g => html`<div class="rung" key=${g.w}>
      <h3>${g.w}승</h3>
      <ul>${g.people.map(p => html`<li key=${p.id} data-k=${p.id} class=${(p.out ? 'out' : '') + (fresh === p.id ? ' fresh' : '')}><b>${p.n}</b><small>${p.c}</small>${p.out ? html`<em>탈락</em>` : html`<${Lives} l=${p.l} cfg=${pub.cfg} />`}</li>`)}</ul>
    </div>`)}</div>
    ${groups.length > 0 && ko > 0 && html`<p class="rule">불빛은 남은 기회예요. ${ko}패하면 끝나요.</p>`}
  </section>`
}

const VIEWS = { both: '둘 다', rhythm: '리듬게임', kof: '킹오파98' }

export function Screen() {
  const [pub, on] = usePub()
  const [view, setView] = useState(store.get('fest-view') || 'both')
  const pick = v => { unlock(); setView(v); store.set('fest-view', v) }
  useEffect(() => { document.title = '순위 화면' }, [])
  if (!pub) return html`<main class="join"><p>${on ? '불러오는 중이에요.' : '연결이 안 돼요. 인터넷을 확인해 주세요.'}</p></main>`
  return html`<main class=${'screen ' + view}>
    <header>
      <h1>${pub.cfg?.title || '축제 오락실'}</h1>
      <div class="ctl" role="group" aria-label="화면 고르기">${Object.entries(VIEWS).map(([k, t]) => html`<button type="button" key=${k} aria-pressed=${view === k} onClick=${() => pick(k)}>${t}</button>`)}
        <button type="button" onClick=${() => { unlock(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}) }}>전체 화면</button>
        ${demo && html`<a href="#staff">스태프 화면</a>`}</div>
      ${demo ? html`<p class="join-us">체험 모드</p>` : html`<p class="join-us">폰으로 찍고<br />줄 서세요</p><${Qr} url=${homeUrl()} />`}
    </header>
    ${!on && html`<p class="offline">연결이 끊겨 다시 연결하는 중이에요.</p>`}
    <div class="boards">${view !== 'kof' && html`<${RhythmBoard} key="r" pub=${pub} />`}${view !== 'rhythm' && html`<${KofBoard} key="k" pub=${pub} />`}</div>
  </main>`
}
