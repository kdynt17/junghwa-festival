// 연습 모드에서 쓰는 가짜 기록. 이름은 모두 지어낸 것이다.
import { sid, scoresWith } from './logic.js'

const A = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임']
const B = ['하늘', '바다', '가람', '누리', '다온', '라온', '마루', '새봄', '아라', '한별', '슬기', '보람', '은솔']

export function sample(part) {
  let seed = 98
  const rnd = n => (seed = seed * 48271 % 2147483647) % n
  const now = Date.now(), min = 60000, ids = []
  const pub = {
    cfg: { part, first: false }, players: {}, q: { taiko: {}, kof: {} }, taiko: {}, m: {}, seat: {},
    p: { p1: { n: '블루투스 스피커', q: 2, k: 'speaker' }, p2: { n: '보조배터리', q: 1, k: 'battery' }, p3: { n: '헬로키티 우산', q: 1, k: 'umbrella' }, p4: { n: '인형', q: 4, k: 'doll' }, p5: { n: '쿠로미 가방', q: 1, k: 'bag' } },
  }
  for (let i = 0; ids.length < 80; i++) {
    const id = sid(1 + i % 3, 1 + rnd(6), 1 + rnd(28))
    if (pub.players[id]) continue
    ids.push(id)
    pub.players[id] = { n: A[rnd(10)] + B[rnd(13)], t: now - (200 - ids.length) * min }
  }
  ids.slice(0, 34).forEach((id, i) => { const s = 312000 + rnd(68000) * 10; pub.players[id].s = s; pub.taiko[id] = { s, t: now - (90 - i) * min } })
  pub.rank = scoresWith(pub.taiko)
  if (part === 1) { ids.slice(34, 42).forEach((id, i) => { pub.q.taiko[id] = { t: now - (16 - i * 2) * min } }); return pub }

  const P = pub.players, of = id => [P[id].w || 0, P[id].l || 0]
  let k = 0
  for (let round = 0; round < 6; round++) {
    const alive = ids.slice(0, 58).filter(id => of(id)[1] < 2 && of(id)[0] < 4).sort((a, b) => of(b)[0] - of(a)[0] || rnd(3) - 1)
    for (let i = 0; i + 1 < alive.length; i += 2) {
      const a = alive[i], b = alive[i + 1]
      if (of(a)[0] !== of(b)[0] || (round > 0 && rnd(4) === 0)) continue
      const w = rnd(2) ? a : b, l = w === a ? b : a
      pub.m['m' + k] = { a, b, aw: of(a)[0], bw: of(b)[0], pc: 1 + k % 12, w, t: now - (170 - k) * min, e: now - (166 - k) * min }
      P[w].w = of(w)[0] + 1; P[l].l = of(l)[1] + 1
      k++
    }
  }
  const free = ids.slice(0, 58).filter(id => of(id)[1] < 2 && of(id)[0] < 4), used = new Set()
  let up = 1, low = 7
  const seat = (a, b) => {
    const pc = of(a)[0] ? up++ : low++
    const m = 'live' + pc, t = now - rnd(5) * min
    pub.m[m] = { a, b, aw: of(a)[0], bw: of(b)[0], pc, t }
    pub.seat['p' + pc] = { m, z: (of(a)[0] ? 0 : 1) + (of(b)[0] ? 0 : 1) }
    for (const [x, y] of [[a, b], [b, a]]) { used.add(x); P[x].call = { kof: { t, m, pc, vs: y + ' ' + P[y].n, vw: of(y)[0], vl: of(y)[1] } } }
  }
  for (const w of [0, 1, 2, 3]) { const g = free.filter(id => of(id)[0] === w); for (let i = 0; i + 1 < g.length && i < 4; i += 2) seat(g[i], g[i + 1]) }
  for (let i = 58; i < 66; i += 2) seat(ids[i], ids[i + 1])
  free.filter(id => !used.has(id)).slice(0, 4).forEach((id, i) => { pub.q.kof[id] = { t: now - (4 - i) * min, w: of(id)[0] } })
  return pub
}
