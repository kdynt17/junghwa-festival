// 메인 관리자에게만 붙는 기능: 1부·2부 전환, 태고 점수, 상품, 설정
import { html, useState, useEffect, useRef, ago, Act, Sure, Pick, Qr, toast, homeUrl } from './ui.js'
import { save, changePin, logout, newId, demo, NOW } from './db.js'
import { NAME, SID, REAL, list, who, person, people, ranking, line, live, champRate, seatZones } from './logic.js'
import { saveScore, dropScore, champs, wipe } from './acts.js'

export const KINDS = { speaker: '스피커', battery: '보조배터리', umbrella: '우산', fairy: '요정 강아지', brown: '갈색 강아지', white: '흰 강아지', shark: '상어', doll: '곰 인형', bag: '가방', gift: '선물 상자' }
// 준비한 상품
export const READY = { p1: { n: '블루투스 스피커', q: 2, k: 'speaker' }, p2: { n: '보조배터리', q: 1, k: 'battery' }, p3: { n: '헬로키티 우산', q: 1, k: 'umbrella' }, 
  p4: { n: '요정 강아지', q: 1, k: 'fairy' }, p5: { n: '갈색 강아지', q: 1, k: 'brown' }, p6: { n: '흰 강아지', q: 1, k: 'white' }, p7: { n: '상어 인형', q: 1, k: 'shark' }, p8: { n: '쿠로미 가방', q: 1, k: 'bag' } }

export function PartSwitch({ pub, cfg }) {
  const left = line(pub).length, fights = live(pub).length
  const go = part => save({ 'cfg/part': part })
  return html`<div class="parts" role="group" aria-label="1부와 2부 바꾸기">
    ${cfg.part === 1 ? html`<span class="on">1부 ${NAME.taiko}</span><${Sure} tone="go" ask=${left ? `태고 줄에 ${left}명이 남았어요. 2부를 열까요?` : '2부를 열까요?'} run=${() => go(2)} done="2부를 열었어요">2부 열기<//>`
      : html`<${Sure} ask=${fights ? `대전 ${fights}개가 진행 중이에요. 1부로 돌아갈까요?` : '1부로 돌아갈까요?'} run=${() => go(1)} done="1부로 돌아갔어요">1부로 돌아가기<//><span class="on">2부 ${NAME.kof}</span>`}</div>`
}

// ---- 태고 점수 ----
export function ScoreEntry({ pub, called, pick, setPick }) {
  const [id, setId] = useState(''), [n, setN] = useState(''), [s, setS] = useState('')
  const field = useRef(null)
  useEffect(() => { if (pick) { setId(pick); setPick(null); setTimeout(() => field.current?.focus()) } }, [pick])
  const old = pub.players?.[id], score = Number(s), good = SID.test(id) && s && (old || REAL.test(n.trim()))
  const digits = set => e => { const v = e.target.value.replace(/\D/g, ''); e.target.value = v; set(v) }
  const run = async () => {
    const before = pub.taiko?.[id]?.s, best = await saveScore(pub, id, score, { n: n.trim() })
    toast(before > score ? `${old.n} 최고 점수 ${best.toLocaleString()}점을 그대로 뒀어요` : `${id} ${old?.n || n.trim()} ${best.toLocaleString()}점`)
    setId(''); setN(''); setS('')
  }
  return html`<section class="entry"><h2>점수 적기</h2>
    ${called.length > 0 && html`<div class="chips">${called.map(p => html`<button type="button" key=${p.id} aria-pressed=${id === p.id} onClick=${() => setPick(p.id)}>${who(p)}</button>`)}</div>`}
    <form onSubmit=${e => { e.preventDefault(); e.currentTarget.querySelector('.go')?.click() }}>
      <label class="short">학번<input inputmode="numeric" maxlength="5" autocomplete="off" value=${id} onInput=${digits(setId)} /></label>
      <label>이름${old ? html`<output>${old.n}</output>` : html`<input maxlength="10" autocomplete="off" value=${n} disabled=${!SID.test(id)} placeholder=${SID.test(id) ? '등록 안 된 학번' : ''} onInput=${e => setN(e.target.value)} />`}</label>
      <label>태고 점수<input ref=${field} inputmode="numeric" maxlength="8" autocomplete="off" value=${s} onInput=${digits(setS)} /></label>
      <${Act} class="go" disabled=${!good} run=${run}>점수 올리기<//><button type="submit" hidden></button>
    </form></section>`
}

export function RankList({ pub }) {
  const rows = ranking(pub), [edit, setEdit] = useState(null)
  return html`<section><div class="bar"><h2>태고 순위 <b>${rows.length}</b></h2><a class="btn" href="#screen" target="_blank">앞 화면에 띄우기</a></div>
    ${!rows.length && html`<p class="empty">아직 점수가 없어요. 첫 점수를 올려 보세요.</p>`}
    <ol class="rows">${rows.map(r => html`<li key=${r.id}><span class="num">${r.rank}</span><div class="name"><b>${who(r)}</b></div>
      ${edit?.id === r.id ? html`<div class="add"><input aria-label="고칠 점수" inputmode="numeric" maxlength="8" value=${edit.s} onInput=${e => setEdit({ id: r.id, s: e.target.value.replace(/\D/g, '') })} />
          <${Act} class="go" disabled=${!edit.s} run=${async () => { await saveScore(pub, r.id, +edit.s, { fix: true }); setEdit(null) }} done="점수를 고쳤어요">저장<//><button type="button" class="btn" onClick=${() => setEdit(null)}>취소</button></div>`
        : html`<span class="num right">${r.s.toLocaleString()}</span><button type="button" class="btn small" onClick=${() => setEdit({ id: r.id, s: String(r.s) })}>고치기</button>
          <${Sure} class="small" run=${() => dropScore(pub, r.id)} done="점수를 지웠어요">지우기<//>`}</li>`)}</ol></section>`
}

// ---- 상품 뽑기 ----
export function Prizes({ pub, now }) {
  const [n, setN] = useState(''), [q, setQ] = useState('1'), [k, setK] = useState('gift')
  const prizes = list(pub.p), left = prizes.reduce((s, p) => s + p.q, 0), wins = list(pub.w).sort((a, b) => b.t - a.t)
  const wait = champs(pub).filter(p => !p.gift)
  const start = async (p, test) => {
    if (!left) throw new Error('남은 상품이 없어요. 상품을 먼저 넣어 주세요.')
    await save({ claw: { id: newId(), n: test ? '연습' : who(p), t: NOW, ...(test ? { test } : { p: p.id }) } })
    location.hash = 'claw'
  }
  return html`<div class="cols"><div>
    <section><h2>상품을 뽑을 우승자 <b>${wait.length}</b></h2>
      ${!wait.length && html`<p class="empty">아직 없어요. 킹오파에서 우승하면 여기에 나와요.</p>`}
      <ul class="rows">${wait.map(p => html`<li key=${p.id} class="called"><div class="name"><b>${who(p)}</b> <small>${p.w}승 ${p.l || 0}패</small></div><${Act} class="go" run=${() => start(p)}>뽑기 시작<//></li>`)}</ul>
      <p><${Act} run=${() => start(null, true)}>연습으로 뽑아 보기<//> <small>연습은 상품 수가 줄지 않아요.</small></p></section>
    <section><h2>뽑아 간 상품 <b>${wins.length}</b></h2>
      ${!wins.length && html`<p class="empty">뽑으면 여기에 남고, 남은 상품에서 하나가 빠져요.</p>`}
      <ol class="rows">${wins.map(w => html`<li key=${w.id}><div class="name"><b>${w.pr}</b> ${who(person(pub, w.p))} <small>${ago(now, w.t)}</small></div></li>`)}</ol></section>
  </div><div>
    <section><h2>기계 안 상품 <b>${left}개</b></h2>
      ${!prizes.length && html`<p class="empty">상품을 넣어야 뽑기를 시작할 수 있어요.</p>
        <p><${Act} class="go" run=${() => save({ p: READY })} done="준비한 상품을 넣었어요">준비한 상품 ${list(READY).reduce((s, p) => s + p.q, 0)}개 한 번에 넣기<//></p><p class="empty">${list(READY).map(p => p.n + ' ' + p.q).join(', ')}</p>`}
      <ul class="rows">${prizes.map(p => html`<li key=${p.id} class=${p.q > 0 ? '' : 'gone'}><div class="name"><b>${p.n}</b> <small>${KINDS[p.k]} 모양</small></div>
        <${Act} aria-label=${p.n + ' 하나 빼기'} disabled=${p.q < 1} run=${() => save({ [`p/${p.id}/q`]: p.q - 1 })}>−<//><span class="num mid">${p.q}개</span>
        <${Act} aria-label=${p.n + ' 하나 더하기'} run=${() => save({ [`p/${p.id}/q`]: p.q + 1 })}>+<//>
        <${Sure} class="small" run=${() => save({ ['p/' + p.id]: null })}>지우기<//></li>`)}</ul>
      <h3>상품 더 넣기</h3>
      <div class="add"><input aria-label="상품 이름" placeholder="상품 이름" maxlength="14" value=${n} onInput=${e => setN(e.target.value)} />
        <input aria-label="개수" inputmode="numeric" maxlength="2" class="short" value=${q} onInput=${e => setQ(e.target.value.replace(/\D/g, ''))} />
        <select aria-label="캡슐 속 모양" value=${k} onChange=${e => setK(e.target.value)}>${Object.entries(KINDS).map(([v, t]) => html`<option value=${v}>${t}</option>`)}</select>
        <${Act} disabled=${!n.trim() || !+q} run=${async () => { await save({ ['p/' + newId()]: { n: n.trim(), q: +q, k } }); setN('') }} done="상품을 넣었어요">넣기<//></div></section>
    <section><${Pick} label="집게 힘" value=${pub.cfg?.grip || 'easy'} opts=${[['easy', '잘 잡혀요'], ['normal', '보통'], ['hard', '어려워요']]} set=${v => save({ 'cfg/grip': v })} />
      <p class="empty">어떤 힘이든 우승자는 캡슐을 하나 뽑을 때까지 계속할 수 있어요. 두 번 놓치면 세 번째는 꼭 잡혀요.</p></section>
  </div></div>`
}

// ---- 설정 ----
function Num({ label, value, min, max, unit, set }) {
  return html`<div class="pick-one" role="group" aria-label=${label}><span>${label}</span><div>
    <${Act} aria-label="하나 줄이기" disabled=${value <= min} run=${() => set(value - 1)}>−<//><b class="num mid">${value}${unit}</b><${Act} aria-label="하나 늘리기" disabled=${value >= max} run=${() => set(value + 1)}>+<//></div></div>`
}
function Pin({ role, label }) {
  const [p, set] = useState('')
  return html`<label>${label}<span class="add"><input type="password" autocomplete="new-password" maxlength="40" value=${p} onInput=${e => set(e.target.value)} />
    <${Act} disabled=${p.length < 4 || demo} run=${async () => { await changePin(role, p); set('') }} done="비밀번호를 바꿨어요">바꾸기<//></span></label>`
}
export function Settings({ pub, cfg }) {
  const [title, setTitle] = useState(cfg.title || '')
  const stock = list(pub.p).reduce((s, p) => s + p.q, 0) + list(pub.w).length, joined = people(pub).filter(p => p.w || p.l || p.call?.kof || pub.q?.kof?.[p.id]).length
  const zones = seatZones({ ...cfg, first: false }), rate = champRate(cfg.goal, cfg.ko), fit = Math.round(stock / rate)
  return html`<div class="cols"><div>
    <section><h2>킹오파 규칙</h2>
      <${Pick} label="우승" value=${cfg.goal} opts=${[3, 4, 5, 6].map(v => [v, v + '승'])} set=${v => save({ 'cfg/goal': v })} />
      <${Pick} label="끝나는 패배" value=${cfg.ko} opts=${[1, 2, 3].map(v => [v, v + '패'])} set=${v => save({ 'cfg/ko': v })} />
      <p class="empty">${cfg.goal}승이면 열 명 중 ${(rate * 10).toFixed(1)}명쯤 우승해요. ${stock ? `상품 ${stock}개면 킹오파 참가자 ${fit}명까지 넉넉해요.` : ''} ${joined ? `지금까지 ${joined}명이 도전했어요.` : ''}</p>
      <${Num} label="컴퓨터" value=${cfg.pcs} min=${1} max=${30} unit="대" set=${v => save({ 'cfg/pcs': v })} />
      <p class="empty">한 대에 두 명씩, 한꺼번에 ${cfg.pcs * 2}명이 대전해요. ${zones.length > 1 ? `한 줄에 3대씩 놓고, 1~${zones[0].pcs.length}번은 1승존 이상, ${zones[1].pcs[0]}~${cfg.pcs}번은 0승존이에요. 첫 판에는 모두 0승존이고, 킹오파 화면에서 바꿔요.` : ""}</p>
      <${Pick} label="0승존 정원" value=${cfg.cap} opts=${[12, 24, 36, 48, 999].map(v => [v, v === 999 ? '제한 없음' : v + '명'])} set=${v => save({ 'cfg/cap': v })} />
      <p class="empty">0승존이 정원만큼 차면 새로 신청할 수 없고, 자리가 나면 다시 열려요. 이미 도전 중인 사람은 계속할 수 있어요.</p></section>
    <section><h2>부스</h2>
      <div class="add"><input aria-label="부스 이름" placeholder="축제 오락실" maxlength="20" value=${title} onInput=${e => setTitle(e.target.value)} /><${Act} run=${() => save({ 'cfg/title': title.trim() || null })} done="이름을 저장했어요">부스 이름 저장<//></div>
      <${Pick} label="새 학생 등록" value=${!!cfg.closed} opts=${[[false, '받기'], [true, '마감']]} set=${v => save({ 'cfg/closed': v })} /></section>
  </div><div>
    <section><h2>학생에게 보여 줄 QR</h2><div class="share"><${Qr} url=${homeUrl()} /><p>${homeUrl()}<br /><a href="#screen" target="_blank">순위 화면</a>에도 같은 QR이 나와요.<br />스태프 폰은 이 주소 뒤에 <b>#staff</b>를 붙여 들어와요.</p></div></section>
    <section><h2>비밀번호 바꾸기</h2><${Pin} role="staff" label="새 스태프 비밀번호 (4자 이상)" /><${Pin} role="admin" label="새 관리자 비밀번호 (4자 이상)" />
      <p class="empty">스태프 비밀번호를 바꾸면 스태프 폰에서 새 비밀번호로 다시 들어와야 해요.</p>
      ${!demo && html`<button type="button" class="btn" onClick=${() => { logout(); location.reload() }}>이 컴퓨터에서 잠그기</button>`}</section>
    <section><h2>처음부터 다시</h2><p class="empty">연습이 끝났거나 축제가 끝났을 때 쓰세요. 참가자, 점수, 대전 기록을 모두 지우고 1부로 돌아가요. 뽑힌 상품은 다시 채워지고 규칙은 그대로예요. 되돌릴 수 없어요.</p>
      <${Sure} ask="모든 기록을 지울까요?" run=${() => wipe(pub)} done="기록을 모두 지웠어요">기록 모두 지우기<//></section>
  </div></div>`
}
