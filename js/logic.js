// 화면과 상관없는 계산만 모아 둔 파일 (학번, 순위, 승수존, 자리, 대전 짝짓기)

// 관리자가 바꾸지 않았을 때 쓰는 값
export const DEFAULTS = { part: 1, pcs: 12, goal: 4, ko: 2, cap: 24, auto: true, first: true, grip: 'easy' }
export const cfgOf = pub => ({ ...DEFAULTS, ...pub?.cfg })
export const NAME = { taiko: '태고의 달인', kof: '킹오파98' }

// 2학년 3반 8번 -> 20308
export const sid = (g, c, no) => `${g}0${c}${String(no).padStart(2, '0')}`
export const SID = /^[1-3]0[1-6](0[1-9]|[1-4]\d)$/
export const REAL = /^[가-힣]{2,10}$/

export const list = o => Object.entries(o || {}).filter(([, v]) => v).map(([id, v]) => ({ id, ...v }))
export const who = p => `${p?.id || ''} ${p?.n || ''}`.trim()
export const person = (pub, id) => ({ id, ...pub.players?.[id] })
export const people = pub => list(pub.players).filter(p => p.n)

// ---- 태고의 달인 ----
// 점수가 높은 순서. 동점은 같은 등수.
export function ranking(pub) {
  const rows = list(pub.taiko).map(r => ({ ...r, n: pub.players?.[r.id]?.n || '' })).sort((a, b) => b.s - a.s || a.t - b.t)
  rows.forEach((r, i) => { r.rank = i && rows[i - 1].s === r.s ? rows[i - 1].rank : i + 1 })
  return rows
}
// 학생 폰이 등수를 셀 때 읽는 점수 목록. 이름 없이 숫자만 담아 작게 유지한다.
export const scoresWith = (taiko, id, s) => {
  const all = { ...Object.fromEntries(list(taiko).map(r => [r.id, r.s])), [id]: s }
  return Object.values(all).filter(v => v != null).sort((a, b) => b - a)
}
export const rankOf = (scores, s) => 1 + (scores || []).filter(v => v > s).length

// 태고 줄. 호출한 사람이 위로 온다.
export function line(pub) {
  return list(pub.q?.taiko).filter(q => pub.players?.[q.id])
    .map(q => ({ ...person(pub, q.id), qt: q.t, called: pub.players[q.id].call?.taiko?.t }))
    .sort((a, b) => (b.called ? 1 : 0) - (a.called ? 1 : 0) || (a.called || a.qt) - (b.called || b.qt))
}

// ---- 킹오파 ----
// champ 우승, out 탈락, fight 대전 중, wait 상대 찾는 중, idle 다음 신청 전, fresh 아직 한 번도 안 함
export function kofState(p, queued, cfg) {
  if ((p.w || 0) >= cfg.goal) return 'champ'
  if ((p.l || 0) >= cfg.ko) return 'out'
  if (p.call?.kof) return 'fight'
  if (queued) return 'wait'
  return p.w || p.l ? 'idle' : 'fresh'
}
export const canFight = (p, cfg) => !['champ', 'out', 'fight'].includes(kofState(p, null, cfg))

// 지금 0승존에서 대기하거나 대전 중인 사람 수
export const zeros = (q, seat) => list(q?.kof).filter(x => !x.w).length + list(seat).reduce((n, s) => n + (s.z || 0), 0)

export const matches = pub => list(pub.m).filter(m => m.a && m.b)
export const live = pub => matches(pub).filter(m => !m.w).sort((a, b) => a.pc - b.pc)

// 경기 기록에서 승패를 다시 센다. { 학번: { w, l } }
export function records(ms) {
  const rec = {}, of = id => (rec[id] ||= { w: 0, l: 0 })
  for (const m of ms) if (m.w) { of(m.w).w++; of(m.w === m.a ? m.b : m.a).l++ }
  return rec
}

// 승수존별 명단. 탈락한 사람은 빠진다. [{ w, champ, people }]
export function tiers(pub, cfg) {
  const rows = Array.from({ length: cfg.goal + 1 }, (_, w) => ({ w, champ: w === cfg.goal, people: [] }))
  let out = 0
  for (const p of people(pub)) {
    const q = pub.q?.kof?.[p.id], st = kofState(p, q, cfg)
    if (st === 'fresh') continue
    if (st === 'out') { out++; continue }
    rows[Math.min(p.w || 0, cfg.goal)].people.push({ ...p, st, qt: q?.t })
  }
  const order = { fight: 0, wait: 1, idle: 2, champ: 0 }
  for (const r of rows) r.people.sort((a, b) => order[a.st] - order[b.st] || (a.qt || a.t) - (b.qt || b.t))
  return { rows, out }
}

// 컴퓨터는 한 줄에 3대씩 놓여 있다. 앞 절반 줄(1~6번)은 1승존 이상, 뒤 절반 줄(7~12번)은 0승존.
// 첫 판(cfg.first)에는 모두 0승이라 전부 0승존으로 쓴다. 줄이 하나뿐이면 나누지 않는다.
export const ROW = 3
export function seatZones(cfg) {
  const cut = cfg.first ? 0 : Math.floor(Math.ceil(cfg.pcs / ROW) / 2) * ROW
  const nums = (from, to) => Array.from({ length: to - from }, (_, i) => from + i + 1)
  if (!cut) return [{ z: cfg.first ? 0 : null, name: cfg.first ? '첫 판, 모두 0승존' : '모든 승수', pcs: nums(0, cfg.pcs) }]
  return [{ z: 1, name: '1승존 이상', pcs: nums(0, cut) }, { z: 0, name: '0승존', pcs: nums(cut, cfg.pcs) }]
}
// 비어 있는 컴퓨터. w 를 주면 그 승수가 앉을 수 있는 존에서만 찾는다.
export const freeSeats = (pub, cfg, w) => seatZones(cfg)
  .filter(s => w == null || s.z == null || s.z === (w ? 1 : 0)).flatMap(s => s.pcs)
  .filter(n => !pub.seat?.['p' + n] && !cfg.off?.['p' + n])

// 기다리는 사람을 승수별로 묶는다. 먼저 신청한 사람이 앞.
export function pools(pub, cfg) {
  const by = new Map()
  for (const q of list(pub.q?.kof).sort((a, b) => a.t - b.t)) {
    const p = pub.players?.[q.id]
    if (!p || !canFight(p, cfg)) continue
    const w = p.w || 0
    if (!by.has(w)) by.set(w, [])
    by.get(w).push({ ...person(pub, q.id), qt: q.t, hold: q.h })
  }
  return [...by].sort((a, b) => b[0] - a[0]).map(([w, people]) => ({ w, people }))
}

// 자동 매칭: 같은 승수끼리, 신청한 순서대로. 이미 붙었던 상대는 피하고,
// 1분을 기다려도 다른 상대가 없으면 다시 붙인다. 오래 기다린 짝부터 자기 존의 빈 컴퓨터에 앉힌다.
// 취소된 대전에서 돌아온 사람(h)은 30초 동안 두어, 스태프가 원하는 상대와 직접 붙일 틈을 준다.
const REMATCH = 60000, HOLD = 30000
export function autoPairs(pub, cfg, now) {
  if (cfg.part !== 2 || !cfg.auto) return []
  const pairs = [], used = new Set()
  if (!freeSeats(pub, cfg).length) return []
  const met = new Set(matches(pub).flatMap(m => [m.a + m.b, m.b + m.a]))
  for (const { people } of pools(pub, cfg)) {
    const rest = people.filter(p => !(Math.abs(now - p.hold) < HOLD))
    while (rest.length > 1) {
      const a = rest.shift()
      let i = rest.findIndex(b => !met.has(a.id + b.id))
      if (i < 0 && now - a.qt > REMATCH && now - rest[0].qt > REMATCH) i = 0
      if (i >= 0) pairs.push({ a, b: rest.splice(i, 1)[0] })
    }
  }
  return pairs.sort((x, y) => x.a.qt - y.a.qt).flatMap(p => {
    const pc = freeSeats(pub, cfg, p.a.w || 0).find(n => !used.has(n))
    return pc ? (used.add(pc), [{ ...p, pc }]) : []
  })
}

// 실력이 반반일 때 ko패 전에 goal승을 채울 확률. 우승자가 몇 명 나올지 어림하는 데 쓴다.
export function champRate(goal, ko) {
  let sum = 0, c = 1
  for (let k = 0; k < ko; k++) { sum += c / 2 ** (goal + k); c = c * (goal + k) / (k + 1) }
  return sum
}

// 호출에 대한 학생의 대답
export const ackOf = (pub, id, game) => {
  const t = pub.players?.[id]?.call?.[game]?.t, a = pub.ack?.[id]?.[game]
  return !t || !a || Math.abs(a) !== t ? '' : a > 0 ? 'yes' : 'no'
}
