// 스태프 화면(#staff, 폰)과 메인 관리자 화면(#admin, 컴퓨터).
// 같은 창이고, 관리자에게만 admin.js 의 기능이 더 붙는다.
import { html, useState, useEffect, usePub, useNow, ago, Toast, Act, Sure, Pick, Life } from './ui.js'
import { read, save, login, setupStaff, setupAdmin, logout, ready, demo, demoReset } from './db.js'
import { NAME, SID, REAL, list, who, person, people, cfgOf, line, pools, live, matches, tiers, freeSeats, kofState, canFight, ackOf } from './logic.js'
import { callUp, drop, seatPairs, recall, cancel, moveSeat, win, swap, useMatcher, addPerson, joinLine, removePerson, champs } from './acts.js'
import { ScoreEntry, RankList, Prizes, Settings, PartSwitch } from './admin.js'
import { sample } from './sample.js'

// ---- 공통 조각 ----
const Ack = ({ pub, id, game }) => {
  const a = ackOf(pub, id, game)
  return a === 'yes' ? html`<em class="tag ok">오는 중</em>` : a === 'no' ? html`<em class="tag no">못 온대요</em>` : html`<em class="tag">응답 없음</em>`
}

// 폰이 없는 사람도 학번으로 넣는다. 등록된 학번이면 이름은 저절로 나온다.
function AddPerson({ pub, cfg, game }) {
  const [id, setId] = useState(''), [n, setN] = useState('')
  const old = pub.players?.[id]
  const run = async () => {
    if (!SID.test(id)) throw new Error('학번은 20308처럼 다섯 자리로 적어 주세요.')
    if (!old && !REAL.test(n.trim())) throw new Error('이름은 한글로 적어 주세요.')
    if (old && !game) throw new Error('이미 등록된 학번이에요.')
    if (old && pub.q?.[game]?.[id]) throw new Error('이미 줄에 있어요.')
    if (old && game === 'kof' && !canFight(old, cfg)) throw new Error({ champ: '이미 우승한 사람이에요.', out: '이미 끝난 사람이에요.', fight: '지금 대전 중인 사람이에요.' }[kofState(old, null, cfg)])
    await (old ? joinLine(person(pub, id), game) : addPerson(id, n.trim(), game))
    setId(''); setN('')
  }
  return html`<div class="add">
    <input aria-label="학번" placeholder="학번" inputmode="numeric" maxlength="5" class="short" value=${id} onInput=${e => { const v = e.target.value.replace(/\D/g, ''); e.target.value = v; setId(v) }} />
    ${old ? html`<output>${old.n}</output>` : html`<input aria-label="이름" placeholder="이름" maxlength="10" value=${n} onInput=${e => setN(e.target.value)} />`}
    <${Act} run=${run} disabled=${id.length < 5} done=${game ? '넣었어요' : '등록했어요'}>${game === 'kof' ? '대전 신청' : game ? '줄에 넣기' : '등록'}<//>
  </div>`
}

// ---- 1부 태고의 달인 ----
function TaikoPane({ pub, cfg, now, admin }) {
  const [pick, setPick] = useState(null)
  const rows = line(pub), called = rows.filter(p => p.called), rest = rows.filter(p => !p.called), next = rest[0]
  return html`<div class=${admin ? 'cols' : ''}><div>
    ${admin && html`<${ScoreEntry} pub=${pub} called=${called} pick=${pick} setPick=${setPick} />`}
    <section class="next">
      <h2>다음 사람</h2>
      ${next ? html`<p class="next-name">${who(next)}</p><${Act} class="go big" run=${() => callUp(next.id)} done=${who(next) + ' 불렀어요'}>오라고 부르기<//>`
        : html`<p class="empty">${called.length ? '부를 사람이 더 없어요.' : '줄이 비어 있어요. 학생이 폰에서 북을 치면 여기에 나와요.'}</p>`}
    </section>
    ${called.length > 0 && html`<section><h2>부른 사람 <b>${called.length}</b></h2>
      <ol class="rows">${called.map(p => html`<li key=${p.id} class="called"><div class="name"><b>${who(p)}</b> <${Ack} pub=${pub} id=${p.id} game="taiko" /> <small>${ago(now, p.called)}</small></div>
        ${admin && html`<button type="button" class="btn go" onClick=${() => setPick(p.id)}>점수 적기</button>`}
        <${Act} run=${() => callUp(p.id)} done="다시 불렀어요">다시 부르기<//>
        <${Sure} ask="뺄까요?" run=${() => drop(p.id, 'taiko')}>안 왔어요<//></li>`)}</ol>
      ${!admin && html`<p class="empty">치고 나면 메인 관리자가 점수를 적고, 그러면 여기서 사라져요.</p>`}</section>`}
    <section><h2>기다리는 줄 <b>${rest.length}</b></h2>
      <ol class="rows">${rest.map((p, i) => html`<li key=${p.id}><span class="num">${i + 1}</span><div class="name"><b>${who(p)}</b> <small>${ago(now, p.qt)}</small></div>
        <${Act} run=${() => callUp(p.id)} done=${who(p) + ' 불렀어요'}>부르기<//>
        <${Sure} ask="뺄까요?" run=${() => drop(p.id, 'taiko')}>빼기<//></li>`)}</ol>
      ${cfg.part === 1 && html`<h3>폰이 없는 사람 줄에 넣기</h3><${AddPerson} pub=${pub} cfg=${cfg} game="taiko" />`}
    </section>
  </div>${admin && html`<${RankList} pub=${pub} />`}</div>`
}

// ---- 2부 킹오파98 ----
function Seat({ pub, cfg, m, now, admin }) {
  const side = k => {
    const id = m[k], other = m[k === 'a' ? 'b' : 'a'], p = person(pub, id)
    return html`<div class=${'side ' + k}>
      <p class="fighter"><small>${id}</small><b>${p.n || '?'}</b><span>${p.w || 0}승</span> <${Life} l=${p.l} ko=${cfg.ko} /></p>
      <${Sure} class="winner" tone="go" ask="승리 확정" run=${() => win(pub, m, id)} done=${`${p.n} 승리로 저장했어요`}>승리<//>
      <div class="under"><${Ack} pub=${pub} id=${id} game="kof" />
        <${Sure} ask="뺄까요?" class="small" run=${() => cancel(m, [other])} done=${`${p.n} 빼고, 상대는 다시 기다려요`}>안 왔어요<//></div>
    </div>`
  }
  return html`<li class="seat"><p class="seat-no"><b>${m.pc}</b>번 컴퓨터 <small>${ago(now, m.t)}</small></p>
    <div class="fight">${side('a')}<i class="vs">VS</i>${side('b')}</div>
    <div class="seat-foot"><${Act} class="small" run=${() => recall(m)} done="두 사람을 다시 불렀어요">다시 부르기<//>
      <${Sure} ask="취소할까요?" class="small" run=${() => cancel(m, [m.a, m.b])} done="대전을 취소했어요. 30초 안에 직접 붙이지 않으면 자동으로 짝이 정해져요">대전 취소<//>
      <${Sure} ask="이 컴퓨터를 끌까요?" class="small" run=${() => moveSeat(pub, cfg, m)} done=${`${m.pc}번을 껐어요. 다시 쓰려면 메인 관리자가 켜 주세요`}>컴퓨터 고장<//></div></li>`
}

// 같이 온 친구나 상대가 없는 사람을 스태프가 직접 붙인다
function HandPick({ pub, cfg }) {
  const [sel, setSel] = useState([]), [find, setFind] = useState('')
  const waiting = pools(pub, cfg).flatMap(g => g.people), key = find.trim()
  const found = key ? people(pub).filter(p => who(p).includes(key) && canFight(p, cfg)).slice(0, 12) : waiting
  const picked = sel.map(id => person(pub, id)).filter(p => p.n && canFight(p, cfg)).map(p => ({ ...p, qt: pub.q?.kof?.[p.id]?.t }))
  const seat = freeSeats(pub, cfg)[0]
  const toggle = id => { setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s.slice(-1), id]); setFind('') }
  return html`<section><h2>직접 붙이기</h2>
    <p class="empty">같이 온 친구처럼 정해진 상대가 있을 때 두 사람을 고르세요. 신청하지 않은 사람도 학번이나 이름으로 찾을 수 있어요.</p>
    <input type="search" aria-label="학번이나 이름으로 찾기" placeholder="학번이나 이름" value=${find} onInput=${e => setFind(e.target.value)} />
    <div class="chips">${found.map(p => html`<button type="button" key=${p.id} aria-pressed=${sel.includes(p.id)} onClick=${() => toggle(p.id)}>${who(p)} <small>${p.w || 0}승</small></button>`)}</div>
    ${key && !found.length && html`<p class="empty">붙일 수 있는 사람이 없어요. 대전 중이거나 끝난 사람은 나오지 않아요.</p>`}
    ${picked.length > 0 && html`<div class="pick"><span><b>${who(picked[0])}</b>${picked[1] ? html` 대 <b>${who(picked[1])}</b>` : ', 상대를 골라 주세요'}
        ${picked[1] && (picked[0].w || 0) !== (picked[1].w || 0) && html` <em class="tag no">승수 다름</em>`}</span>
      ${picked[1] && html`<${Act} class="go" disabled=${!seat} run=${async () => { await seatPairs([{ a: picked[0], b: picked[1], pc: seat }]); setSel([]) }} done=${`${seat}번 컴퓨터로 불렀어요`}>${seat ? `${seat}번 컴퓨터에 붙이기` : '빈 컴퓨터 없음'}<//>`}</div>`}
  </section>`
}

function Waiting({ pub, cfg, now }) {
  const groups = pools(pub, cfg), total = groups.reduce((n, g) => n + g.people.length, 0)
  return html`<section><h2>상대를 기다리는 사람 <b>${total}</b></h2>
    ${!total && html`<p class="empty">지금은 없어요. 학생이 폰에서 대전을 신청하면 여기에 나와요.</p>`}
    ${groups.map(g => html`<div key=${g.w}><h3>${g.w}승 <small>${g.people.length}명</small></h3><ul class="rows">${g.people.map(p => html`<li key=${p.id}><div class="name"><b>${who(p)}</b> <small>${ago(now, p.qt)} 신청</small>
      ${g.people.length === 1 && now - p.qt > 180000 && html` <em class="tag no">같은 승수 상대 없음</em>`}</div>
      <${Sure} ask="뺄까요?" class="small" run=${() => drop(p.id, 'kof')}>빼기<//></li>`)}</ul></div>`)}
    <h3>폰이 없는 사람 신청</h3><${AddPerson} pub=${pub} cfg=${cfg} game="kof" />
  </section>`
}

function Past({ pub, now }) {
  const past = matches(pub).filter(m => m.w).sort((a, b) => b.e - a.e)
  return html`<section><h2>끝난 대전 <b>${past.length}</b></h2>
    ${!past.length && html`<p class="empty">결과를 넣으면 여기에 쌓여요. 잘못 눌렀을 때 승자를 바꿀 수 있어요.</p>`}
    <ol class="rows">${past.slice(0, 30).map(m => html`<li key=${m.id}><div class="name"><b>${who(person(pub, m.w))}</b> 승 <small>상대 ${who(person(pub, m.w === m.a ? m.b : m.a))}, ${ago(now, m.e)}</small></div>
      <${Sure} ask="상대가 이겼나요?" class="small" run=${() => swap(pub, m)} done="승자를 바꿨어요">승자 바꾸기<//></li>`)}</ol></section>`
}

// 승수조. 전광판에서도 같은 모양을 쓴다.
export function Pools({ pub, cfg }) {
  const { rows, out } = tiers(pub, cfg)
  return html`<div class="pools" style=${`--n:${rows.length}`}>${rows.map(r => html`<section key=${r.w} class=${'pool' + (r.champ ? ' champ' : '')} style=${`--size:${Math.max(1, Math.ceil(r.people.length / 12))}`}>
      <h3>${r.champ ? '우승' : r.w + '승조'} <b>${r.people.length}명</b></h3>
      <ul>${r.people.map(p => html`<li key=${p.id} data-k=${p.id} class=${p.st}><small>${p.id}</small><b>${p.n}</b>${p.st === 'fight' ? html`<em>${p.call.kof.pc}번</em>` : r.champ ? (p.gift ? html`<em>상품 받음</em>` : '') : html`<${Life} l=${p.l} ko=${cfg.ko} />`}</li>`)}</ul></section>`)}
    ${out > 0 && html`<p class="outs">도전을 마친 사람 ${out}명은 명단에서 뺐어요.</p>`}</div>`
}

function KofPane({ pub, cfg, now, admin }) {
  const seats = live(pub), by = Object.fromEntries(seats.map(m => [m.pc, m]))
  const all = Array.from({ length: Math.max(cfg.pcs, ...seats.map(m => m.pc)) }, (_, i) => i + 1)
  const head = html`<h2>지금 대전 <b>컴퓨터 ${cfg.pcs}대 중 ${seats.length}대</b></h2>`
  if (!admin) return html`<div>
    <section>${head}${!cfg.auto && html`<p class="empty">자동 매칭이 멈춰 있어요. 아래 "직접 붙이기"로 대전을 시작하세요.</p>`}
      ${!seats.length && html`<p class="empty">진행 중인 대전이 없어요. 신청한 사람이 둘이 되면 저절로 짝이 정해지고 두 사람 폰이 울려요.</p>`}
      <ul class="seats">${seats.map(m => html`<${Seat} key=${m.id} pub=${pub} cfg=${cfg} m=${m} now=${now} />`)}</ul></section>
    <${Waiting} pub=${pub} cfg=${cfg} now=${now} /><${HandPick} pub=${pub} cfg=${cfg} /><${Past} pub=${pub} now=${now} /></div>`
  return html`<div class="arena">
    <div class="stage">
      <section><div class="bar"><h2>승수조</h2><a class="btn" href="#screen" target="_blank">앞 화면에 띄우기</a></div><${Pools} pub=${pub} cfg=${cfg} /></section>
      <section><div class="bar">${head}<${Pick} label="자동 매칭" value=${cfg.auto} opts=${[[true, '켜기'], [false, '멈추기']]} set=${v => save({ 'cfg/auto': v })} /></div>
        <ul class="seats grid">${all.map(n => by[n] ? html`<${Seat} key=${by[n].id} pub=${pub} cfg=${cfg} m=${by[n]} now=${now} admin />`
          : html`<li key=${'e' + n} class=${'seat blank' + (cfg.off?.['p' + n] ? ' off' : '')}><p class="seat-no"><b>${n}</b>번 컴퓨터</p><p>${cfg.off?.['p' + n] ? '안 쓰는 중' : '비어 있음'}</p>
            <${Act} class="small" run=${() => save({ ['cfg/off/p' + n]: cfg.off?.['p' + n] ? null : true })}>${cfg.off?.['p' + n] ? '다시 쓰기' : '고장, 안 쓰기'}<//></li>`)}</ul></section>
    </div>
    <aside><${Waiting} pub=${pub} cfg=${cfg} now=${now} /><${HandPick} pub=${pub} cfg=${cfg} /><${Past} pub=${pub} now=${now} /></aside>
  </div>`
}

// ---- 참가자 ----
function PeoplePane({ pub, cfg, now, admin }) {
  const [find, setFind] = useState(''), [edit, setEdit] = useState(null)
  const all = people(pub).sort((a, b) => b.t - a.t), rows = all.filter(p => who(p).includes(find.trim()))
  const label = p => [p.s != null && `태고 ${p.s.toLocaleString()}점`, (p.w || p.l) && `킹오파 ${p.w || 0}승 ${p.l || 0}패`, p.gift && `상품 ${p.gift}`].filter(Boolean).join(', ') || ago(now, p.t) + ' 등록'
  return html`<section class="narrow">
    <h2>참가자 <b>${all.length}</b></h2>
    <input type="search" aria-label="학번이나 이름으로 찾기" placeholder="학번이나 이름" value=${find} onInput=${e => setFind(e.target.value)} />
    ${!all.length && html`<p class="empty">학생이 QR로 들어와 등록하면 여기에 나와요.</p>`}
    <ol class="rows">${rows.slice(0, 80).map(p => html`<li key=${p.id}>
      ${edit?.id === p.id ? html`<div class="add"><b>${p.id}</b><input aria-label="새 이름" maxlength="10" value=${edit.n} onInput=${e => setEdit({ id: p.id, n: e.target.value })} />
          <${Act} class="go" disabled=${!REAL.test(edit.n.trim())} run=${async () => { await save({ [`players/${p.id}/n`]: edit.n.trim() }); setEdit(null) }} done="이름을 고쳤어요">저장<//><button type="button" class="btn" onClick=${() => setEdit(null)}>취소</button></div>`
        : html`<div class="name"><b>${who(p)}</b> <small>${label(p)}</small></div>
          ${p.re ? html`<em class="tag ok">새 폰 기다리는 중</em>` : html`<${Sure} class="small" tone="go" ask="새 폰을 연결할까요?" run=${() => save({ [`players/${p.id}/re`]: true })} done="이제 새 폰에서 같은 학번과 이름으로 등록하면 이어져요">폰 다시 연결<//>`}
          ${admin && html`<button type="button" class="btn small" onClick=${() => setEdit({ id: p.id, n: p.n })}>이름 고치기</button><${Sure} class="small" run=${() => removePerson(pub, p.id)} done="지웠어요">지우기<//>`}`}</li>`)}</ol>
    ${rows.length > 80 && html`<p class="empty">최근 80명만 보여요. 나머지는 학번이나 이름으로 찾아 주세요.</p>`}
    <h3>폰이 없는 사람 등록</h3><${AddPerson} pub=${pub} cfg=${cfg} />
  </section>`
}

// ---- 비밀번호 ----
export function Lock({ role = 'staff', onDone, children }) {
  const admin = role === 'admin'
  const [p, set] = useState(''), [s, setS] = useState(''), [first, setFirst] = useState(false)
  useEffect(() => { if (admin) read('cfg/boss').then(v => setFirst(!v)).catch(() => {}) }, [])
  const run = async () => {
    if (!first) await login(role, p)
    else if (admin) { await setupAdmin(s, p); await save({ 'cfg/boss': true }) }
    else await setupStaff(p)
    onDone()
  }
  return html`<main class="page plain-page"><div class="col">
    <h1 class="logo">${children}</h1>
    <p>${first ? (admin ? '메인 관리자 비밀번호를 처음 한 번 만들어요. 스태프 비밀번호와 다르게 정하고, 관리자 혼자만 아세요.' : '처음 한 번만 만들어요. 4자 이상으로 정하고 스태프끼리만 공유하세요.')
      : `${admin ? '메인 관리자' : '스태프'} 비밀번호를 넣어 주세요. 이 기기에서는 다음부터 묻지 않아요.`}</p>
    <form class="card" onSubmit=${e => { e.preventDefault(); e.currentTarget.querySelector('.go')?.click() }}>
      ${first && admin && html`<label>스태프 비밀번호<input type="password" autocomplete="off" maxlength="40" value=${s} onInput=${e => setS(e.target.value)} /></label>`}
      <label>${first ? (admin ? '새 관리자 비밀번호 (4자 이상)' : '새 비밀번호') : '비밀번호'}<input type="password" autocomplete=${first ? 'new-password' : 'current-password'} maxlength="40" value=${p} onInput=${e => set(e.target.value)} /></label>
      ${first && admin && p && p === s && html`<p class="hint">스태프 비밀번호와 똑같아요. 다르게 정해 주세요.</p>`}
      <${Act} class="go big" disabled=${p.length < 4 || (first && admin && (s.length < 4 || p === s))} run=${run}>${first ? '비밀번호 만들기' : '들어가기'}<//>
      <button type="submit" hidden></button>
    </form>
    <button type="button" class="quiet" onClick=${() => setFirst(!first)}>${first ? '이미 만든 비밀번호가 있어요' : '처음이라 비밀번호를 만들어야 해요'}</button>
  </div><${Toast} /></main>`
}

// ---- 창 ----
const TABS = { taiko: [NAME.taiko, TaikoPane], kof: [NAME.kof, KofPane], prize: ['상품 뽑기', Prizes], people: ['참가자', PeoplePane], set: ['설정', Settings] }

export const Staff = () => html`<${Gate} role="staff" title="스태프 화면" />`
export const Admin = () => html`<${Gate} role="admin" title="메인 관리자" />`
function Gate({ role, title }) {
  const [ok, setOk] = useState(ready(role))
  useEffect(() => { document.title = title }, [])
  return ok ? html`<${Desk} admin=${role === 'admin'} />` : html`<${Lock} role=${role} onDone=${() => setOk(true)}>${title}<//>`
}

function Desk({ admin }) {
  const [pub, on] = usePub(), now = useNow(), cfg = cfgOf(pub)
  const [tab, setTab] = useState(null)
  useMatcher(pub, on, admin)
  useEffect(() => setTab(null), [cfg.part]) // 부가 바뀌면 그 부의 화면으로
  if (!pub) return html`<main class="page plain-page"><div class="col"><p>${on ? '불러오는 중이에요.' : '연결이 안 돼요. 인터넷을 확인해 주세요.'}</p></div></main>`
  const count = { taiko: line(pub).length, kof: live(pub).length, prize: champs(pub).filter(p => !p.gift).length }
  const tabs = admin ? Object.keys(TABS) : cfg.part === 1 ? ['taiko', 'people'] : count.taiko ? ['kof', 'taiko', 'people'] : ['kof', 'people']
  const cur = tabs.includes(tab) ? tab : cfg.part === 2 ? 'kof' : 'taiko', Pane = TABS[cur][1]
  return html`<div class=${`desk ${admin ? 'admin' : 'phone'} ${cur === 'kof' || cur === 'prize' ? 'kof' : cur === 'taiko' ? 'taiko' : 'plain'}`}>
    <header class="desk-top"><h1>${cfg.title || '축제 오락실'} <small>${admin ? '메인 관리자' : '스태프'}</small></h1>
      ${admin ? html`<${PartSwitch} pub=${pub} cfg=${cfg} />` : html`<p class="part">${cfg.part}부</p>`}</header>
    <nav aria-label="메뉴">${tabs.map(k => html`<button type="button" key=${k} aria-current=${cur === k ? 'page' : null} onClick=${() => { setTab(k); scrollTo(0, 0) }}>${TABS[k][0]}${count[k] ? html` <b>${count[k]}</b>` : ''}</button>`)}</nav>
    ${!on && html`<p class="offline">연결이 끊겼어요. 다시 연결하는 중이라 지금 보이는 내용이 최신이 아닐 수 있어요.</p>`}
    ${demo && html`<p class="demo">연습 모드예요. 여기서 한 일은 이 브라우저에만 남고, 진짜 축제 기록에는 영향이 없어요.
      <${Sure} class="small" ask="지금 기록을 바꿀까요?" run=${async () => demoReset(sample(1))} done="1부 예시를 채웠어요">1부 예시 채우기<//>
      <${Sure} class="small" ask="지금 기록을 바꿀까요?" run=${async () => demoReset(sample(2))} done="2부 예시를 채웠어요">2부 예시 채우기<//></p>`}
    <main><${Pane} key=${cur} pub=${pub} cfg=${cfg} now=${now} admin=${admin} />
      ${!admin && cur === 'people' && !demo && html`<p class="narrow"><button type="button" class="quiet" onClick=${() => { logout(); location.reload() }}>이 폰에서 스태프 화면 잠그기</button></p>`}</main>
    <${Toast} />
  </div>`
}
