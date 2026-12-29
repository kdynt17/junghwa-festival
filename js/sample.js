// 체험 모드에서 쓰는 가짜 기록. 이름은 모두 지어낸 별명이다.
const A = ['번개', '라면', '초코', '구름', '감자', '호두', '레몬', '참치', '만두', '딸기', '콜라', '우주', '바람', '치즈', '별빛']
const B = ['왕', '손', '맨', '킥', '짱', '콩', '펀치', '봇']
export function sample() {
  let seed = 98
  const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
  const now = Date.now(), min = 60000
  const pub = { cfg: { title: '축제 오락실' }, players: {}, q: { rhythm: {}, kof: {}, claw: {} }, rhythm: {}, m: {}, p: {}, w: {} }
  const ids = []
  for (let i = 0; i < 120; i++) {
    const id = 'demo' + i
    ids.push(id)
    pub.players[id] = { n: A[i % 15] + B[Math.floor(i / 15)], c: `${1 + i % 3}-${1 + rnd(6)}`, t: now - (200 - i) * min }
  }
  ids.slice(20, 62).forEach((id, i) => { const p = pub.players[id]; pub.rhythm['r' + i] = { n: p.n, c: p.c, s: 312000 + rnd(68000) * 10, t: now - (90 - i) * min } })
  const rec = Object.fromEntries(ids.slice(0, 64).map(id => [id, { w: 0, l: 0 }]))
  let k = 0
  for (let round = 0; round < 7; round++) {
    const alive = Object.keys(rec).filter(id => rec[id].l < 3).sort((a, b) => rec[b].w - rec[a].w || rnd(3) - 1)
    for (let i = 0; i + 1 < alive.length; i += 2) {
      if (rec[alive[i]].w !== rec[alive[i + 1]].w || (round > 2 && rnd(3) === 0)) continue
      const [a, b] = [alive[i], alive[i + 1]], w = rnd(2) ? a : b
      rec[w].w++; rec[w === a ? b : a].l++
      const pa = pub.players[a], pb = pub.players[b]
      pub.m['m' + k] = { a, b, an: pa.c + ' ' + pa.n, bn: pb.c + ' ' + pb.n, w, t: now - (170 - k) * min, e: now - (168 - k) * min }
      k++
    }
  }
  for (const id in rec) Object.assign(pub.players[id], { w: rec[id].w, l: rec[id].l })
  Object.keys(rec).filter(id => rec[id].l < 3).slice(0, 15).forEach((id, i) => { pub.q.kof[id] = { t: now - (30 - i) * min } })
  ids.slice(70, 76).forEach((id, i) => { pub.q.rhythm[id] = { t: now - (12 - i) * min } })
  ids.slice(80, 84).forEach((id, i) => { pub.q.claw[id] = { t: now - (9 - i) * min } })
  pub.p = { p1: { n: '큰 인형', q: 2, k: 'bear' }, p2: { n: '문화상품권', q: 3, k: 'penguin' }, p3: { n: '과자 세트', q: 10, k: 'bunny' }, p4: { n: '젤리', q: 25, k: 'chick' } }
  return pub
}
