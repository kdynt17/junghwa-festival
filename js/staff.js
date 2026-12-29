import { html, useState, useEffect, usePub, useNow, ago, Toast, toast, Act, Sure, Lives, homeUrl } from './ui.js'
import { staff, login, setup, logout, staffReady, demo, demoReset, newId, NOW } from './db.js'
import { GAMES, list, who, ranking, records, NONE, pools, live, line, ackOf, isOut, koOf } from './logic.js'
import { sample } from './sample.js'

// 실제 운영에서는 새 탭으로, 체험 모드에서는 같은 화면에서 연다
const tabTo = demo ? {} : { target: '_blank' }
const ANIMALS = { bear: '곰', bunny: '토끼', chick: '병아리', frog: '개구리', penguin: '펭귄', cat: '고양이' }

// ---- 저장 동작 ----
const uncall = (id, g) => ({ [`players/${id}/call/${g}`]: null, [`ack/${id}/${g}`]: null })
const callUp = (id, g) => staff({ [`players/${id}/call/${g}`]: { t: NOW }, [`ack/${id}/${g}`]: null })
const drop = (id, g) => staff({ [`q/${g}/${id}`]: null, ...uncall(id, g) })

const approve = (a, b) => staff({
  ['m/' + newId()]: { a: a.id, b: b.id, an: who(a), bn: who(b), t: NOW, qa: a.qt, qb: b.qt },
  [`q/kof/${a.id}`]: null, [`q/kof/${b.id}`]: null,
  [`players/${a.id}/call/kof`]: { t: NOW, m: who(b) }, [`players/${b.id}/call/kof`]: { t: NOW, m: who(a) },
  [`ack/${a.id}/kof`]: null, [`ack/${b.id}/kof`]: null,
})
// back: 다시 대기 줄로 돌려보낼 사람 (원래 신청 시각을 지켜 준다)
const cancel = (pub, m, back) => staff({
  ['m/' + m.id]: null,
  ...['a', 'b'].reduce((u, k) => pub.players?.[m[k]]
    ? { ...u, ...uncall(m[k], 'kof'), ...(back.includes(m[k]) ? { [`q/kof/${m[k]}`]: { t: m['q' + k] || NOW } } : {}) } : u, {}),
})
// 승패는 경기 기록에서 다시 계산하고, 학생 폰이 읽을 값만 참가자에 적어 둔다
const result = (pub, m, winner) => {
  const rec = records({ ...pub.m, [m.id]: { ...m, w: winner } }), u = {}
  for (const id of [m.a, m.b]) if (pub.players?.[id]) {
    u[`players/${id}/w`] = rec[id]?.w || 0
    u[`players/${id}/l`] = rec[id]?.l || 0
    if (winner) Object.assign(u, uncall(id, 'kof'))
  }
  return staff({ ...u, [`m/${m.id}/w`]: winner, [`m/${m.id}/e`]: winner ? NOW : null })
}

// ---- 공통 조각 ----
const Ack = ({ pub, id, game }) => {
  const a = ackOf(pub, id, game)
  return a === 'yes' ? html`<em class="tag ok">오는 중</em>` : a === 'no' ? html`<em class="tag no">못 온대요</em>` : html`<em class="tag">응답 없음</em>`
}

// 폰이 없는 사람도 이름으로 줄에 넣는다. 같은 이름과 반이 있으면 그 사람을 쓴다.
function AddPerson({ pub, game }) {
  const [n, setN] = useState(''), [c, setC] = useState('')
  const run = async () => {
    const old = list(pub.players).find(p => p.n === n.trim() && (p.c || '') === c.trim())
    if (old && game && pub.q?.[game]?.[old.id]) throw new Error('이미 줄에 있어요.')
    if (old && !game) throw new Error('이미 등록된 사람이에요.')
    if (old && game === 'kof' && live(pub.m).some(m => m.a === old.id || m.b === old.id)) throw new Error('지금 대전 중인 사람이에요.')
    if (old && game === 'kof' && isOut(records(pub.m)[old.id], pub.cfg)) throw new Error('이미 탈락한 사람이에요.')
    const id = old?.id || newId()
    await staff({
      ...(old ? {} : { ['players/' + id]: { n: n.trim(), c: c.trim(), t: NOW } }),
      ...(game ? { [`q/${game}/${id}`]: { t: NOW } } : {}),
    })
    setN(''); setC('')
  }
  return html`<div class="add">
    <input aria-label="이름" placeholder="이름" maxlength="10" value=${n} onInput=${e => setN(e.target.value)} />
    <input aria-label="학년-반" placeholder="2-3" maxlength="10" class="short" value=${c} onInput=${e => setC(e.target.value)} />
    <${Act} run=${run} disabled=${!n.trim()} done=${game ? '줄에 넣었어요' : '등록했어요'}>${game ? '줄에 넣기' : '등록'}<//>
  </div>`
}

function Queue({ pub, now, game, action, onAction }) {
  const rows = line(pub, game)
  return html`<section>
    <h2>기다리는 사람 <b>${rows.length}</b></h2>
    ${!rows.length && html`<p class="empty">줄이 비어 있어요. 폰이 없는 사람은 아래에서 이름으로 넣어 주세요.</p>`}
    <ol class="rows">${rows.map(p => html`<li key=${p.id} class=${p.called ? 'called' : ''}>
      <div class="name"><b>${who(p)}</b> ${p.called
        ? html`<${Ack} pub=${pub} id=${p.id} game=${game} /> <small>${ago(now, p.called)} 호출</small>`
        : html`<small>${ago(now, p.qt)}</small>`}</div>
      ${p.called && html`<${Act} class="go" run=${() => onAction(p)}>${action}<//>`}
      <${Act} run=${() => callUp(p.id, game)} done=${who(p) + ' 호출했어요'}>${p.called ? '다시 호출' : '호출'}<//>
      <${Sure} ask="뺄까요?" run=${() => drop(p.id, game)}>빼기<//>
    </li>`)}</ol>
    <${AddPerson} pub=${pub} game=${game} />
  </section>`
}

// ---- 리듬게임 ----
function Rhythm({ pub, now }) {
  const empty = { n: '', c: '', s: '', p: null, id: null }
  const [f, set] = useState(empty)
  const rows = ranking(pub.rhythm)
  const score = Number(String(f.s).replace(/[,\s]/g, ''))
  const good = f.n.trim() && String(f.s).trim() && Number.isFinite(score) && score >= 0
  const save = async () => {
    const row = { n: f.n.trim(), c: f.c.trim(), s: score, t: f.id ? pub.rhythm[f.id]?.t || NOW : NOW }
    await staff({ ['rhythm/' + (f.id || newId())]: row, ...(f.p ? { [`q/rhythm/${f.p}`]: null, ...uncall(f.p, 'rhythm') } : {}) })
    toast(f.id ? '점수를 고쳤어요' : `${who(row)} ${score.toLocaleString()}점`)
    set(empty)
  }
  const pick = p => { set({ ...empty, n: p.n, c: p.c || '', p: p.id }); setTimeout(() => document.getElementById('score')?.focus()) }
  return html`<div class="cols">
    <div>
      <section class="entry">
        <h2>${f.id ? '점수 고치기' : '점수 입력'}</h2>
        <form onSubmit=${e => { e.preventDefault(); e.currentTarget.querySelector('.go')?.click() }}>
          <label>이름<input id="score-name" maxlength="10" value=${f.n} autocomplete="off" onInput=${e => set({ ...f, n: e.target.value, p: null })} /></label>
          <label class="short">학년-반<input id="score-class" maxlength="10" value=${f.c} autocomplete="off" onInput=${e => set({ ...f, c: e.target.value })} /></label>
          <label>점수<input id="score" inputmode="numeric" value=${f.s} autocomplete="off" onInput=${e => set({ ...f, s: e.target.value })} /></label>
          <${Act} class="go" disabled=${!good} run=${save}>${f.id ? '고친 점수 저장' : '점수 올리기'}<//>
          ${(f.id || f.p) && html`<button type="button" class="btn" onClick=${() => set(empty)}>취소</button>`}
          <button type="submit" hidden></button>
        </form>
      </section>
      <${Queue} pub=${pub} now=${now} game="rhythm" action="점수 입력" onAction=${async p => pick(p)} />
    </div>
    <section>
      <h2>순위 <b>${rows.length}</b></h2>
      ${!rows.length && html`<p class="empty">아직 점수가 없어요. 첫 점수를 올려 보세요.</p>`}
      <ol class="rows">${rows.map(r => html`<li key=${r.id}>
        <span class="num">${r.rank}</span><div class="name"><b>${who(r)}</b></div><span class="num right">${r.s.toLocaleString()}</span>
        <button type="button" class="btn" onClick=${() => { set({ n: r.n, c: r.c || '', s: String(r.s), id: r.id, p: null }); scrollTo({ top: 0, behavior: 'smooth' }) }}>고치기</button>
        <${Sure} run=${() => staff({ ['rhythm/' + r.id]: null })} done="점수를 지웠어요">지우기<//>
      </li>`)}</ol>
    </section>
  </div>`
}

// ---- 킹오파 ----
function Match({ pub, m, now }) {
  const side = k => {
    const id = m[k], other = m[k === 'a' ? 'b' : 'a']
    const r = records(pub.m)[id] || NONE
    return html`<div class="side">
      <${Act} class="fighter" run=${() => result(pub, m, id)} done=${`${m[k + 'n']} 승리`}>
        <b>${m[k + 'n']}</b><small>${r.w}승 ${r.l}패</small><span>승리</span><//>
      <div class="under"><${Ack} pub=${pub} id=${id} game="kof" />
        <${Sure} ask="뺄까요?" class="small" run=${() => cancel(pub, m, [other])} done=${`${m[k + 'n']} 빼고, 상대는 다시 대기해요`}>안 왔어요<//></div>
    </div>`
  }
  return html`<li class="match">
    <div class="fight">${side('a')}<span class="vs">VS</span>${side('b')}</div>
    <div class="match-foot"><small>${ago(now, m.t)} 호출. 이긴 사람을 누르세요.</small>
      <${Act} class="small" run=${() => staff({ [`players/${m.a}/call/kof/t`]: NOW, [`players/${m.b}/call/kof/t`]: NOW })} done="다시 호출했어요">다시 호출<//>
      <${Sure} ask="취소할까요?" class="small" run=${() => cancel(pub, m, [m.a, m.b])} done="대전을 취소했어요. 둘 다 다시 대기해요">대전 취소<//></div>
  </li>`
}

function Kof({ pub, now }) {
  const [sel, setSel] = useState([])
  const groups = pools(pub), all = groups.flatMap(g => g.people)
  const picked = sel.map(id => all.find(p => p.id === id)).filter(Boolean)
  const toggle = id => setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s.slice(-1), id])
  const matches = live(pub.m)
  const past = list(pub.m).filter(m => m.w).sort((a, b) => b.e - a.e)
  return html`<div class="cols">
    <div>
      <section>
        <h2>지금 대전 <b>${matches.length}</b></h2>
        ${!matches.length && html`<p class="empty">진행 중인 대전이 없어요. 아래에서 대전을 승인하면 두 사람 폰으로 알림이 가요.</p>`}
        <ul class="matches">${matches.map(m => html`<${Match} key=${m.id} pub=${pub} m=${m} now=${now} />`)}</ul>
      </section>
      <section>
        <h2>승인할 대전</h2>
        ${!all.length && html`<p class="empty">대전 신청이 없어요. 학생이 폰에서 신청하면 여기에 짝이 나와요.</p>`}
        ${groups.map(g => html`<div class="tier" key=${g.w}>
          <h3>${g.w}승 <small>${g.people.length}명 대기</small></h3>
          <ul class="rows">${g.pairs.map(({ a, b, again }) => html`<li key=${a.id + b.id}>
            <div class="name"><b>${who(a)}</b> 대 <b>${who(b)}</b> ${again && html`<em class="tag no">재대결</em>`}
              <small>${ago(now, a.qt)} 신청</small></div>
            <${Act} class="go" run=${() => approve(a, b)} done="승인하고 두 사람을 호출했어요">대전 승인<//>
          </li>`)}
          ${g.alone && html`<li><div class="name"><b>${who(g.alone)}</b> <small>${g.w}승 상대를 기다리는 중</small></div></li>`}</ul>
        </div>`)}
      </section>
      ${all.length > 1 && html`<section>
        <h2>직접 짝짓기</h2>
        <p class="empty">두 사람을 누르세요. 승수가 달라도 붙일 수 있어요.</p>
        <div class="chips">${all.map(p => html`<button type="button" key=${p.id} aria-pressed=${sel.includes(p.id)} onClick=${() => toggle(p.id)}>${who(p)} <small>${p.w}승</small></button>`)}</div>
        ${picked.length === 2 && html`<div class="pick"><span><b>${who(picked[0])}</b> 대 <b>${who(picked[1])}</b>${picked[0].w !== picked[1].w && html` <em class="tag no">승수 다름</em>`}</span>
          <${Act} class="go" run=${async () => { await approve(...picked); setSel([]) }} done="승인하고 두 사람을 호출했어요">대전 승인<//></div>`}
      </section>`}
      <section><h2>폰 없는 사람 신청</h2><${AddPerson} pub=${pub} game="kof" />
        ${all.length > 0 && html`<details><summary>대기 줄에서 빼기</summary><ul class="rows">${all.map(p => html`<li key=${p.id}><div class="name"><b>${who(p)}</b> <small>${p.w}승</small></div>
          <${Sure} ask="뺄까요?" run=${() => drop(p.id, 'kof')}>빼기<//></li>`)}</ul></details>`}
      </section>
    </div>
    <section>
      <h2>끝난 대전 <b>${past.length}</b></h2>
      ${!past.length && html`<p class="empty">결과를 입력하면 여기에 쌓여요. 잘못 눌렀을 때 되돌릴 수 있어요.</p>`}
      <ol class="rows">${past.slice(0, 40).map(m => html`<li key=${m.id}>
        <div class="name"><b>${m.w === m.a ? m.an : m.bn}</b> 승 <small>상대 ${m.w === m.a ? m.bn : m.an}, ${ago(now, m.e)}</small></div>
        <${Sure} ask="되돌릴까요?" run=${async () => {
          const busy = live(pub.m).some(x => [x.a, x.b].some(id => id === m.a || id === m.b))
          if (busy) throw new Error('두 사람 중 한 명이 다른 대전 중이에요. 그 대전을 먼저 끝내 주세요.')
          await result(pub, m, null)
          await staff({ [`q/kof/${m.a}`]: null, [`q/kof/${m.b}`]: null })
        }} done="다시 진행 중으로 돌렸어요">되돌리기<//></li>`)}</ol>
    </section>
  </div>`
}

// ---- 인형뽑기 ----
function Claw({ pub, now }) {
  const [n, setN] = useState(''), [q, setQ] = useState('10'), [k, setK] = useState('bear')
  const tries = pub.cfg?.tries || 3, cur = pub.claw
  const start = (name, pid) => staff({
    claw: { id: newId(), n: name, left: tries, t: NOW },
    ...(pid ? { [`q/claw/${pid}`]: null, ...uncall(pid, 'claw') } : {}),
  })
  const prizes = list(pub.p), wins = list(pub.w).sort((a, b) => b.t - a.t)
  return html`<div class="cols">
    <div>
      <section>
        <h2>지금 뽑는 사람</h2>
        ${cur ? html`<div class="now"><b>${cur.n}</b><span>남은 기회 ${cur.left}번</span>
            <${Sure} ask="끝낼까요?" run=${() => staff({ claw: null })}>끝내기<//></div>`
          : html`<p class="empty">아무도 없어요. 호출한 사람이 오면 "시작"을 누르세요. 뽑기 화면이 ${tries}번 하게 열려요.</p>
            <${Act} disabled=${!prizes.some(p => p.q > 0)} run=${() => start('손님')}>이름 없이 시작<//>`}
        <a class="btn" href="#claw" ...${tabTo}>뽑기 화면 열기</a>
      </section>
      <${Queue} pub=${pub} now=${now} game="claw" action="시작" onAction=${async p => {
        if (cur) throw new Error(cur.n + ' 님이 아직 뽑고 있어요.')
        if (!prizes.some(x => x.q > 0)) throw new Error('남은 상품이 없어요. 상품을 먼저 넣어 주세요.')
        await start(who(p), p.id)
      }} />
    </div>
    <div>
      <section>
        <h2>상품</h2>
        ${!prizes.length && html`<p class="empty">상품을 넣어야 뽑기를 시작할 수 있어요. 상품마다 동물 인형 하나를 골라 주세요.</p>`}
        <ul class="rows">${prizes.map(p => html`<li key=${p.id} class=${p.q > 0 ? '' : 'gone'}>
          <div class="name"><b>${p.n}</b> <small>${ANIMALS[p.k]} 인형</small></div>
          <${Act} aria-label=${p.n + ' 하나 빼기'} disabled=${p.q < 1} run=${() => staff({ [`p/${p.id}/q`]: p.q - 1 })}>−<//>
          <span class="num">${p.q}개</span>
          <${Act} aria-label=${p.n + ' 하나 더하기'} run=${() => staff({ [`p/${p.id}/q`]: p.q + 1 })}>+<//>
          <${Sure} run=${() => staff({ ['p/' + p.id]: null })}>지우기<//></li>`)}</ul>
        <div class="add">
          <input aria-label="상품 이름" placeholder="상품 이름" maxlength="14" value=${n} onInput=${e => setN(e.target.value)} />
          <input aria-label="개수" inputmode="numeric" class="short" value=${q} onInput=${e => setQ(e.target.value.replace(/\D/g, ''))} />
          <select aria-label="동물 인형" value=${k} onChange=${e => setK(e.target.value)}>${Object.entries(ANIMALS).map(([v, t]) => html`<option value=${v}>${t}</option>`)}</select>
          <${Act} disabled=${!n.trim() || !+q} run=${async () => {
            await staff({ ['p/' + newId()]: { n: n.trim(), q: +q, k } }); setN('')
            const used = [...prizes.map(p => p.k), k]
            setK(Object.keys(ANIMALS).find(x => !used.includes(x)) || 'bear')
          }} done="상품을 넣었어요">상품 넣기<//>
        </div>
      </section>
      <section>
        <h2>당첨 <b>${wins.length}</b></h2>
        ${!wins.length && html`<p class="empty">당첨되면 여기에 나와요. 상품을 건네준 뒤 "상품 줬어요"를 누르세요.</p>`}
        <ol class="rows">${wins.map(w => html`<li key=${w.id}><div class="name"><b>${w.n}</b> ${w.pr} <small>${ago(now, w.t)}</small></div>
          ${w.ok ? html`<em class="tag ok">전달함</em>` : html`<${Act} class="go" run=${() => staff({ [`w/${w.id}/ok`]: true })}>상품 줬어요<//>`}</li>`)}</ol>
      </section>
      <section class="opts">
        <h2>뽑기 설정</h2>
        <${Pick} label="난이도" value=${pub.cfg?.grip || 'normal'} opts=${[['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']]} set=${v => staff({ 'cfg/grip': v })} />
        <${Pick} label="한 사람 기회" value=${tries} opts=${[[1, '1번'], [2, '2번'], [3, '3번'], [5, '5번']]} set=${v => staff({ 'cfg/tries': v })} />
      </section>
    </div>
  </div>`
}

function Pick({ label, value, opts, set }) {
  return html`<div class="pick-one" role="group" aria-label=${label}><span>${label}</span><div>${opts.map(([v, t]) =>
    html`<${Act} key=${v} aria-pressed=${value === v} run=${() => set(v)}>${t}<//>`)}</div></div>`
}

// ---- 참가자 ----
function People({ pub, now }) {
  const [find, setFind] = useState('')
  const all = list(pub.players).sort((a, b) => b.t - a.t)
  const rows = all.filter(p => who(p).includes(find.trim()))
  const rec = records(pub.m), fighting = new Set(live(pub.m).flatMap(m => [m.a, m.b]))
  return html`<section>
    <h2>참가자 <b>${all.length}</b></h2>
    <input class="find" type="search" aria-label="이름 찾기" placeholder="이름이나 반으로 찾기" value=${find} onInput=${e => setFind(e.target.value)} />
    ${!all.length && html`<p class="empty">학생이 QR로 들어와 등록하면 여기에 나와요.</p>`}
    <ol class="rows">${rows.slice(0, 100).map(p => html`<li key=${p.id}>
      <div class="name"><b>${who(p)}</b> <small>${rec[p.id] ? `킹오파 ${rec[p.id].w}승 ${rec[p.id].l}패, ` : ''}${ago(now, p.t)} 등록</small></div>
      <${Sure} disabled=${fighting.has(p.id)} run=${async () => {
        if (fighting.has(p.id)) throw new Error('대전 중인 사람은 지울 수 없어요.')
        await staff({ ['players/' + p.id]: null, ['ack/' + p.id]: null, ...Object.fromEntries(Object.keys(GAMES).map(g => [`q/${g}/${p.id}`, null])) })
      }} done="지웠어요">지우기<//></li>`)}</ol>
    ${rows.length > 100 && html`<p class="empty">최근 100명만 보여요. 나머지는 이름으로 찾아 주세요.</p>`}
    <${AddPerson} pub=${pub} />
  </section>`
}

// ---- 설정 ----
function Settings({ pub }) {
  const [title, setTitle] = useState(pub.cfg?.title || '')
  return html`<div class="cols"><div>
    <section class="opts">
      <h2>축제 설정</h2>
      <div class="add"><input aria-label="부스 이름" placeholder="축제 오락실" maxlength="20" value=${title} onInput=${e => setTitle(e.target.value)} />
        <${Act} run=${() => staff({ 'cfg/title': title.trim() || null })} done="이름을 저장했어요">부스 이름 저장<//></div>
      <${Pick} label="킹오파 탈락" value=${koOf(pub.cfg)} opts=${[[1, '1패'], [2, '2패'], [3, '3패'], [0, '탈락 없음']]} set=${v => staff({ 'cfg/ko': v })} />
      <${Pick} label="학생 등록" value=${!!pub.cfg?.closed} opts=${[[false, '받기'], [true, '마감']]} set=${v => staff({ 'cfg/closed': v })} />
    </section>
    <section>
      <h2>다른 화면</h2>
      <p class="links"><a class="btn" href="#screen" ...${tabTo}>순위 화면 열기</a> <a class="btn" href="#claw" ...${tabTo}>뽑기 화면 열기</a> <a class="btn" href="#home">학생 화면 보기</a></p>
      ${!demo && html`<p class="empty">학생 주소: ${homeUrl()}</p>`}
    </section>
  </div><div>
    ${demo && html`<section><h2>체험용 예시</h2><p class="empty">학생 120명이 이미 놀고 있는 상태로 채워요. 지금 있는 기록은 사라져요.</p>
      <${Sure} ask="예시로 바꿀까요?" run=${async () => demoReset(sample())} done="예시 기록을 채웠어요">예시 기록 채우기<//></section>`}
    <section><h2>축제가 끝나면</h2><p class="empty">참가자 이름, 점수, 대전 기록을 모두 지워요. 상품과 설정은 남아요. 되돌릴 수 없어요.</p>
      <${Sure} ask="모든 기록을 지울까요?" run=${() => staff(Object.fromEntries(['players', 'q', 'ack', 'm', 'rhythm', 'claw', 'w'].map(k => [k, null])))} done="기록을 모두 지웠어요">기록 모두 지우기<//></section>
    ${!demo && html`<section><h2>이 기기</h2><button type="button" class="btn" onClick=${() => { logout(); location.reload() }}>스태프 화면 잠그기</button></section>`}
  </div></div>`
}

export function Lock({ onDone, children }) {
  const [p, set] = useState(''), [first, setFirst] = useState(false)
  return html`<main class="join">
    <h1>${children}</h1>
    <p>${first ? '처음 한 번만 만들어요. 영어와 숫자를 섞어 4자 이상으로 정하고 스태프끼리만 공유하세요.' : '스태프 비밀번호를 넣어 주세요. 이 기기에서는 다음부터 묻지 않아요.'}</p>
    <form onSubmit=${e => { e.preventDefault(); e.currentTarget.querySelector('.go')?.click() }}>
      <label for="pin">${first ? '새 비밀번호' : '비밀번호'}</label>
      <input id="pin" type="password" autocomplete=${first ? 'new-password' : 'current-password'} maxlength="40" value=${p} onInput=${e => set(e.target.value)} />
      <${Act} class="go big" disabled=${p.length < 4} run=${async () => { await (first ? setup : login)(p); onDone() }}>${first ? '비밀번호 만들기' : '들어가기'}<//>
      <button type="submit" hidden></button>
    </form>
    <button type="button" class="quiet" onClick=${() => setFirst(!first)}>${first ? '이미 만든 비밀번호가 있어요' : '처음이라 비밀번호를 만들어야 해요'}</button>
    <${Toast} />
  </main>`
}

const TABS = { rhythm: ['리듬게임', Rhythm], kof: ['킹오파98', Kof], claw: ['인형뽑기', Claw], people: ['참가자', People], set: ['설정', Settings] }

export function Staff() {
  const [ok, setOk] = useState(staffReady())
  return ok ? html`<${Desk} />` : html`<${Lock} onDone=${() => setOk(true)}>스태프 화면<//>`
}
function Desk() {
  const [pub, on] = usePub(), now = useNow()
  const [tab, setTab] = useState('rhythm')
  useEffect(() => { document.title = '스태프 화면' }, [])
  if (!pub) return html`<main class="join"><p>${on ? '불러오는 중이에요.' : '연결이 안 돼요. 인터넷과 config.js의 주소를 확인해 주세요.'}</p></main>`
  const count = { rhythm: line(pub, 'rhythm').length, kof: pools(pub).reduce((n, g) => n + g.people.length, 0), claw: line(pub, 'claw').length }
  const Pane = TABS[tab][1]
  return html`<div class=${'staff ' + tab}>
    <nav aria-label="스태프 메뉴">${Object.entries(TABS).map(([k, [t]]) => html`<button type="button" key=${k} class=${k} aria-current=${tab === k ? 'page' : null} onClick=${() => { setTab(k); scrollTo(0, 0) }}>${t}${count[k] ? html` <b>${count[k]}</b>` : ''}</button>`)}</nav>
    ${!on && html`<p class="offline">연결이 끊겼어요. 다시 연결하는 중이에요. 지금 보이는 내용은 최신이 아닐 수 있어요.</p>`}
    ${demo && html`<p class="demo">체험 모드예요. 기록이 이 기기에만 저장돼요. ${!pub.players && !pub.rhythm && html`<button type="button" onClick=${() => { demoReset(sample()); toast('예시 기록을 채웠어요') }}>예시 기록 채우기</button>`}</p>`}
    <main><${Pane} key=${tab} pub=${pub} now=${now} /></main>
    <${Toast} />
  </div>`
}
