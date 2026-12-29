// 화면과 상관없는 계산만 모아 둔 파일 (순위, 승수, 대전 짝짓기)

export const GAMES = {
  rhythm: { name: '리듬게임', join: '줄 서기' },
  kof: { name: '킹오파98', join: '대전 신청' },
  claw: { name: '인형뽑기', join: '줄 서기' },
}

export const list = o => Object.entries(o || {}).map(([id, v]) => ({ id, ...v }))
export const who = p => (p?.c ? p.c + ' ' : '') + (p?.n || '?')
const same = p => (p.c || '').trim() + '|' + (p.n || '').trim()

// 한 사람당 최고 점수 하나. 동점은 같은 등수.
export function ranking(rhythm) {
  const best = new Map()
  for (const r of list(rhythm)) {
    const old = best.get(same(r))
    if (!old || r.s > old.s || (r.s === old.s && r.t < old.t)) best.set(same(r), r)
  }
  const rows = [...best.values()].sort((a, b) => b.s - a.s || a.t - b.t)
  rows.forEach((r, i) => { r.rank = i && rows[i - 1].s === r.s ? rows[i - 1].rank : i + 1 })
  return rows
}

// 경기 기록에서 승패를 계산한다. { 참가자id: { w, l, last } }
export function records(matches) {
  const rec = {}
  const of = id => (rec[id] ||= { w: 0, l: 0, last: 0 })
  for (const m of list(matches)) {
    if (!m.w) continue
    const win = of(m.w), lose = of(m.w === m.a ? m.b : m.a)
    win.w++; lose.l++
    win.last = Math.max(win.last, m.e || m.t)
  }
  return rec
}

export const NONE = { w: 0, l: 0, last: 0 }
// 몇 번 지면 끝나는지. 설정하지 않으면 3패, 0이면 탈락 없음.
export const koOf = cfg => cfg?.ko ?? 3
export const isOut = (rec, cfg) => koOf(cfg) > 0 && (rec?.l || 0) >= koOf(cfg)

// 승수별 순위표: 높은 승수부터 [{ w, people: [...] }]
export function tiers(players, matches, cfg) {
  const rec = records(matches), by = new Map()
  for (const p of list(players)) {
    const r = rec[p.id]
    if (!r) continue
    if (!by.has(r.w)) by.set(r.w, [])
    by.get(r.w).push({ ...p, ...r, out: isOut(r, cfg) })
  }
  for (const a of by.values()) a.sort((x, y) => x.l - y.l || x.last - y.last)
  return [...by].sort((a, b) => b[0] - a[0]).map(([w, people]) => ({ w, people }))
}

export const live = matches => list(matches).filter(m => !m.w).sort((a, b) => a.t - b.t)

// 대전 신청자를 승수별로 묶고, 오래 기다린 순서로 짝을 제안한다.
// 이미 붙었던 상대는 되도록 피하고, 어쩔 수 없으면 재대결로 표시한다.
export function pools(pub) {
  const rec = records(pub.m)
  const busy = new Set(live(pub.m).flatMap(m => [m.a, m.b]))
  const met = new Set(list(pub.m).flatMap(m => [m.a + m.b, m.b + m.a]))
  const by = new Map()
  for (const q of list(pub.q?.kof).sort((a, b) => a.t - b.t)) {
    const p = pub.players?.[q.id]
    if (!p || busy.has(q.id)) continue
    const r = rec[q.id] || NONE
    if (isOut(r, pub.cfg)) continue
    if (!by.has(r.w)) by.set(r.w, [])
    by.get(r.w).push({ ...p, ...r, id: q.id, qt: q.t })
  }
  return [...by].sort((a, b) => b[0] - a[0]).map(([w, people]) => {
    const rest = [...people], pairs = []
    while (rest.length > 1) {
      const a = rest.shift()
      let i = rest.findIndex(b => !met.has(a.id + b.id))
      const again = i < 0
      if (again) i = 0
      pairs.push({ a, b: rest.splice(i, 1)[0], again })
    }
    return { w, people, pairs, alone: rest[0] }
  })
}

// 리듬게임·인형뽑기 줄. 호출한 사람이 위로 온다.
export function line(pub, game) {
  return list(pub.q?.[game])
    .filter(q => pub.players?.[q.id])
    .map(q => ({ ...pub.players[q.id], id: q.id, qt: q.t, called: pub.players[q.id].call?.[game]?.t }))
    .sort((a, b) => (b.called ? 1 : 0) - (a.called ? 1 : 0) || (a.called || a.qt) - (b.called || b.qt))
}

export const ackOf = (pub, id, game) => {
  const t = pub.players?.[id]?.call?.[game]?.t, a = pub.ack?.[id]?.[game]
  return !t || !a || Math.abs(a) !== t ? '' : a > 0 ? 'yes' : 'no'
}
