// 스태프와 관리자가 누르는 버튼이 실제로 저장하는 내용
import { save, newId, NOW } from './db.js'
import { who, live, matches, records, kofState, cfgOf, autoPairs, freeSeats, scoresWith, list } from './logic.js'
import { useEffect, useRef } from './ui.js'

const uncall = (id, g) => ({ [`players/${id}/call/${g}`]: null, [`ack/${id}/${g}`]: null })

// ---- 태고 ----
export const callUp = id => save({ [`players/${id}/call/taiko`]: { t: NOW }, [`ack/${id}/taiko`]: null })
export const drop = (id, g) => save({ [`q/${g}/${id}`]: null, ...uncall(id, g) })

// 점수를 저장하고 줄에서 뺀다. 두 번째 도전이면 더 높은 점수만 남긴다. fix 는 고치기.
export async function saveScore(pub, id, s, { n, fix } = {}) {
  const old = pub.taiko?.[id]?.s, best = fix || old == null ? s : Math.max(old, s)
  await save({
    // 처음 보는 학번이면 참가자로도 등록한다
    ...(pub.players?.[id] ? { [`players/${id}/s`]: best, ...(fix ? {} : { [`q/taiko/${id}`]: null, ...uncall(id, 'taiko') }) }
      : { ['players/' + id]: { n, t: NOW, s: best } }),
    ...(best === old ? {} : { ['taiko/' + id]: { s: best, t: fix ? pub.taiko[id].t : NOW } }),
    rank: scoresWith(pub.taiko, id, best),
  })
  return best
}
export const dropScore = (pub, id) => save({ ['taiko/' + id]: null, [`players/${id}/s`]: null, rank: scoresWith(pub.taiko, id, null) })

// ---- 킹오파 ----
// pairs: [{ a, b, pc }]
export function seatPairs(pairs) {
  const u = {}
  for (const { a, b, pc } of pairs) {
    const m = newId()
    u['m/' + m] = { a: a.id, b: b.id, aw: a.w || 0, bw: b.w || 0, pc, t: NOW, ...(a.qt && { qa: a.qt }), ...(b.qt && { qb: b.qt }) }
    u['seat/p' + pc] = { m, z: (a.w ? 0 : 1) + (b.w ? 0 : 1) }
    for (const [me, vs] of [[a, b], [b, a]]) {
      u[`q/kof/${me.id}`] = null
      u[`ack/${me.id}/kof`] = null
      u[`players/${me.id}/call/kof`] = { t: NOW, m, pc, vs: who(vs), vw: vs.w || 0, vl: vs.l || 0 }
    }
  }
  return save(u)
}
export const recall = m => save({ [`players/${m.a}/call/kof/t`]: NOW, [`players/${m.b}/call/kof/t`]: NOW })

// back: 다시 대기로 돌려보낼 사람. 원래 신청한 시각을 지켜 준다.
// hold: 자동 매칭이 바로 다시 붙이지 않게 잠깐 세워 둔다.
const undo = (m, back, hold) => ({
  ['m/' + m.id]: null, ['seat/p' + m.pc]: null,
  ...Object.assign({}, ...['a', 'b'].map(k => ({
    ...uncall(m[k], 'kof'),
    ...(back.includes(m[k]) ? { [`q/kof/${m[k]}`]: { t: m['q' + k] || m.t, w: m[k + 'w'] || 0, ...(hold && { h: NOW }) } } : {}),
  }))),
})
export const cancel = (m, back) => save(undo(m, back, back.length === 2))

// 컴퓨터가 고장 났을 때: 그 자리를 끄고 같은 존의 빈 컴퓨터로 옮긴다. 빈 곳이 없으면 둘 다 다시 기다린다.
export async function moveSeat(pub, cfg, m) {
  const pc = freeSeats(pub, cfg, m.aw || m.bw || 0)[0], off = { ['cfg/off/p' + m.pc]: true }
  if (!pc) return save({ ...off, ...undo(m, [m.a, m.b]) })
  return save({
    ...off, ['seat/p' + m.pc]: null, ['seat/p' + pc]: { m: m.id, z: (m.aw ? 0 : 1) + (m.bw ? 0 : 1) }, [`m/${m.id}/pc`]: pc,
    ...Object.assign({}, ...[m.a, m.b].map(id => ({ [`players/${id}/call/kof/pc`]: pc, [`players/${id}/call/kof/t`]: NOW }))),
  })
}

const tally = (ms, ids) => {
  const rec = records(ms)
  return Object.assign({}, ...ids.map(id => ({ [`players/${id}/w`]: rec[id]?.w || 0, [`players/${id}/l`]: rec[id]?.l || 0 })))
}
export async function win(pub, m, id) {
  const ms = matches(pub).filter(x => x.id !== m.id)
  try {
    await save({
      ...tally([...ms, { ...m, w: id }], [m.a, m.b]),
      [`m/${m.id}/w`]: id, [`m/${m.id}/e`]: NOW, ['seat/p' + m.pc]: null,
      ...uncall(m.a, 'kof'), ...uncall(m.b, 'kof'),
    })
  } catch (e) { throw e.denied ? new Error('저장이 거부됐어요. 다른 스태프가 먼저 결과를 넣었는지 확인해 주세요.') : e }
}
// 잘못 누른 결과를 바로잡는다. 기록을 새로 써서 승패를 다시 센다.
export async function swap(pub, m) {
  const cfg = cfgOf(pub), ids = [m.a, m.b]
  if (live(pub).some(x => ids.includes(x.a) || ids.includes(x.b))) throw new Error('두 사람 중 한 명이 다음 대전 중이에요. 그 대전을 먼저 끝내거나 취소해 주세요.')
  if (ids.some(id => pub.players?.[id]?.gift)) throw new Error('이미 상품을 받은 사람이 있어서 바꿀 수 없어요.')
  const { id, ...old } = m, fixed = { ...old, w: m.w === m.a ? m.b : m.a }
  await save({
    ...tally([...matches(pub).filter(x => x.id !== id), fixed], ids),
    ['m/' + id]: null, ['m/' + newId()]: fixed,
    ...Object.fromEntries(ids.map(x => [`q/kof/${x}`, null])),
  })
}

// 자동 매칭. 관리자 컴퓨터가 켜져 있으면 거기서 돌고, 꺼지면 스태프 폰이 대신 돌린다.
// 두 기기가 동시에 짝을 지어도 보안 규칙이 먼저 온 것만 받는다.
export function useMatcher(pub, on, admin) {
  const now = useRef(null)
  now.current = pub
  useEffect(() => {
    if (!on) return
    let busy
    const run = async () => {
      if (busy || !now.current) return
      const pairs = autoPairs(now.current, cfgOf(now.current), Date.now())
      if (!pairs.length) return
      busy = true
      try { await seatPairs(pairs) } catch {}
      busy = false
    }
    const t = setInterval(run, admin ? 1500 : 5000 + Math.random() * 4000)
    return () => clearInterval(t)
  }, [on, admin])
}

// ---- 참가자 ----
export const addPerson = (id, n, game) => save({
  ['players/' + id]: { n, t: NOW },
  ...(game ? { [`q/${game}/${id}`]: game === 'kof' ? { t: NOW, w: 0 } : { t: NOW } } : {}),
})
export const joinLine = (p, game) => save({ [`q/${game}/${p.id}`]: game === 'kof' ? { t: NOW, w: p.w || 0 } : { t: NOW } })
export async function removePerson(pub, id) {
  if (matches(pub).some(m => m.a === id || m.b === id)) throw new Error('킹오파 대전 기록이 있는 사람은 지울 수 없어요. 이름만 고칠 수 있어요.')
  await save({
    ['players/' + id]: null, ['ack/' + id]: null, ['taiko/' + id]: null, [`q/taiko/${id}`]: null, [`q/kof/${id}`]: null,
    rank: scoresWith(pub.taiko, id, null), ['/own/' + id]: null,
  })
}

// ---- 상품 ----
// 우승했는데 아직 상품을 안 뽑은 사람
export const champs = pub => {
  const cfg = cfgOf(pub)
  return list(pub.players).filter(p => p.n && kofState(p, null, cfg) === 'champ')
}
// 연습으로 쌓인 기록을 지울 때 뽑힌 상품은 다시 채워 넣는다
export function wipe(pub) {
  const back = {}
  for (const w of list(pub.w)) if (pub.p?.[w.k]) back[w.k] = (back[w.k] || 0) + 1
  return save({
    ...Object.fromEntries(['players', 'q', 'ack', 'm', 'taiko', 'rank', 'seat', 'claw', 'w'].map(k => [k, null])),
    ...Object.fromEntries(Object.entries(back).map(([k, n]) => [`p/${k}/q`, pub.p[k].q + n])),
    'cfg/part': 1, 'cfg/first': null, '/own': null, '/proof': null,
  })
}
