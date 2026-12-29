// 앞에 크게 띄우는 전광판(#screen). 1부에는 태고 순위, 2부에는 킹오파 컴퓨터 자리와 승수존이 저절로 나온다.
import { html, useState, useEffect, useLayoutEffect, useRef, usePub, Fire, Qr, still, homeUrl } from './ui.js'
import { cfgOf, ranking, live, person, ROW, seatZones, NAME } from './logic.js'
import { Pools } from './staff.js'
import { play, unlock } from './sound.js'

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
function useFresh(rows) {
  const [fresh, set] = useState(null), last = useRef(null)
  const top = rows.reduce((a, r) => (!a || r.t > a.t ? r : a), null), key = top?.t || 0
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

function TaikoBoard({ pub }) {
  const rows = ranking(pub), fresh = useFresh(rows), box = usePages(fresh)
  useSlide(box, rows.map(r => r.id + r.s).join())
  if (!rows.length) return html`<p class="no-score">아직 기록이 없어요. 첫 1등이 되어 보세요.</p>`
  return html`<ol class="scores" ref=${box} tabindex="0" aria-label="태고의 달인 순위">${rows.map((r, i) => html`<li key=${r.id} data-k=${r.id} class=${(r.rank <= 3 ? 'top r' + r.rank : i % 2 ? 'ka' : '') + (fresh === r.id ? ' fresh' : '')}>
    <span class="rank">${r.rank}</span><span class="who"><small>${r.id}</small> <b>${r.n}</b></span><span class="pts">${r.s.toLocaleString()}</span></li>`)}</ol>`
}

function KofBoard({ pub, cfg }) {
  const by = Object.fromEntries(live(pub).map(m => [m.pc, m]))
  const side = (m, k) => html`<span class=${k}><small>${m[k]}</small><b>${person(pub, m[k]).n}</b></span>`
  return html`<div class="kof-board">
    <div class="floor">${seatZones(cfg).map(z => html`<section key=${z.name} style=${`--rows:${Math.ceil(z.pcs.length / ROW)}`}><h2 class=${z.z ? 'up' : ''}>${z.name}</h2>
      <ul>${z.pcs.map(n => { const m = by[n]; return html`<li key=${n} class=${m ? '' : 'none'}><p><b>${n}</b>번 ${m && html`<em>${m.aw || 0}승 대전</em>`}</p>
        ${m ? html`<div>${side(m, 'a')}<i>VS</i>${side(m, 'b')}</div>` : html`<div>${cfg.off?.['p' + n] ? '안 쓰는 자리' : '비어 있어요'}</div>`}</li>` })}</ul></section>`)}</div>
    <${Pools} pub=${pub} cfg=${cfg} />
    <p class="rule">승수가 같은 사람끼리 붙어요. 먼저 ${cfg.goal}승하면 우승하고 상품을 뽑아요. ${cfg.ko}패하면 끝나요.</p></div>`
}
export function Screen() {
  const [pub, on] = usePub(), cfg = cfgOf(pub)
  const [part, setPart] = useState(0) // 0이면 관리자가 연 부를 따라간다
  useEffect(() => { document.title = '순위 화면' }, [])
  useEffect(() => setPart(0), [cfg.part])
  const view = part || cfg.part
  if (!pub) return html`<main class="page plain-page"><div class="col"><p>${on ? '불러오는 중이에요.' : '연결이 안 돼요. 인터넷을 확인해 주세요.'}</p></div></main>`
  return html`<main class=${'screen ' + (view === 2 ? 'kof' : 'taiko')}>
    ${view === 2 && html`<${Fire} w=${180} h=${30} />`}
    <header><h1>${view === 2 ? NAME.kof : NAME.taiko}</h1>
      <div class="ctl" role="group" aria-label="화면 고르기">${[1, 2].map(v => html`<button type="button" key=${v} aria-pressed=${view === v} onClick=${() => { unlock(); setPart(v) }}>${v}부</button>`)}
        <button type="button" onClick=${() => { unlock(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}) }}>전체 화면</button></div>
      <p class="join-us">폰으로 찍고<br />${cfg.part === 2 ? '대전 신청' : '줄 서기'}</p><${Qr} url=${homeUrl()} /></header>
    ${!on && html`<p class="offline">연결이 끊겨 다시 연결하는 중이에요.</p>`}
    ${view === 2 ? html`<${KofBoard} pub=${pub} cfg=${cfg} />` : html`<${TaikoBoard} pub=${pub} />`}
  </main>`
}
