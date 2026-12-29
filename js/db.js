// 저장소 연결. Firebase REST + 실시간 스트림을 쓴다.
// 주소 뒤에 ?demo 를 붙이면 연습 모드로 열리고, 기록이 이 브라우저 안에만 남는다.
//
// 학생 폰은 실시간 연결을 붙잡지 않고 몇 초마다 자기 기록만 읽는다.
// 무료 요금제의 동시 연결 한도(100)를 300명이 접속해도 넘지 않게 하기 위해서다.
import { DB_URL } from '../config.js'

const ROOT = DB_URL.replace(/\/+$/, '') + '/fest'
export const demo = !DB_URL || new URLSearchParams(location.search).has('demo')
export const NOW = { '.sv': 'timestamp' }
export const newId = (n = 12) => {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789'
  return [...crypto.getRandomValues(new Uint8Array(n))].map(b => abc[b % 32]).join('')
}
const box = s => ({
  get: k => { try { return JSON.parse(s.getItem(k)) } catch { return null } },
  set: (k, v) => { try { v == null ? s.removeItem(k) : s.setItem(k, JSON.stringify(v)) } catch {} },
})
export const store = box(localStorage)
// 연습 모드에서는 탭마다 다른 학생이 될 수 있다
export const mineStore = demo ? box(sessionStorage) : store

// ---- 트리 다루기 ----
const clean = v => {
  if (v === null || typeof v !== 'object') return v
  if (Array.isArray(v) && v.every(x => typeof x === 'number')) return v.length ? v : null
  const o = {}
  for (const k in v) { const c = clean(v[k]); if (c !== null && c !== undefined) o[k] = c }
  return Object.keys(o).length ? o : null
}
function put(tree, path, value) {
  const keys = path.split('/').filter(Boolean)
  if (!keys.length) return clean(value) || {}
  const root = { ...tree }
  let at = root
  keys.slice(0, -1).forEach(k => { at = at[k] = { ...(at[k] && typeof at[k] === 'object' ? at[k] : {}) } })
  at[keys.at(-1)] = value
  return clean(root) || {}
}
const at = (tree, path) => path.split('/').filter(Boolean).reduce((t, k) => t?.[k], tree) ?? null

// ---- 연습 모드 ----
const KEY = 'fest-practice'
let memory = store.get(KEY) || {}
const listeners = new Set()
const tell = () => listeners.forEach(f => f())
addEventListener('storage', e => { if (demo && e.key === KEY) { memory = store.get(KEY) || {}; tell() } })
function localPatch(updates) {
  memory = store.get(KEY) || memory
  const t = Date.now()
  const solve = x => {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return x
    return x['.sv'] ? t : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, solve(y)]))
  }
  for (const [path, v] of Object.entries(updates)) memory = put(memory, path, solve(v))
  store.set(KEY, memory); tell()
}
export const demoReset = pub => { memory = { pub }; store.set(KEY, memory); tell() }

// ---- 통신 ----
async function call(path, method = 'GET', body) {
  let res
  try {
    res = await fetch(`${ROOT}${path ? '/' + path : ''}.json`, {
      method, cache: 'no-store', signal: AbortSignal.timeout(10000),
      body: body && JSON.stringify(body),
    })
  } catch { throw new Error('인터넷 연결을 확인하고 다시 눌러 주세요.') }
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('저장이 거부됐어요.'), { denied: true })
  if (!res.ok) throw new Error('저장소 오류(' + res.status + ')예요. 잠시 뒤 다시 눌러 주세요.')
  return res.json()
}
const patch = updates => demo ? localPatch(updates) : call('', 'PATCH', updates)

export async function read(path) {
  if (demo) { memory = store.get(KEY) || memory; return at(memory, 'pub/' + path) }
  return clean(await call('pub/' + path))
}

// 스태프, 관리자, 전광판용: 공개 데이터 전체를 실시간으로 받는다.
export function watch(cb) {
  if (demo) {
    const f = () => cb(memory.pub || {}, true)
    listeners.add(f); f()
    return () => listeners.delete(f)
  }
  let tree = {}, es, timer, stopped
  const open = () => {
    es = new EventSource(ROOT + '/pub.json')
    const on = (type, f) => es.addEventListener(type, e => {
      const { path, data } = JSON.parse(e.data)
      tree = f(path, data); cb(tree, true)
    })
    on('put', (path, data) => put(tree, path, data))
    on('patch', (path, data) => Object.entries(data).reduce((t, [k, v]) => put(t, path + '/' + k, v), tree))
    es.onerror = () => {
      cb(tree, false)
      if (es.readyState === EventSource.CLOSED && !stopped) { clearTimeout(timer); timer = setTimeout(open, 3000) }
    }
  }
  open()
  return () => { stopped = true; clearTimeout(timer); es.close() }
}

// ---- 스태프와 메인 관리자 ----
// 쓸 때마다 "비밀번호-일회용값"을 함께 보내고, 보안 규칙이 이를 확인한다.
// 스태프 비밀번호는 gate, 관리자 비밀번호는 agate 자리로 가고, 둘 다 아무도 읽을 수 없다.
const SLOT = { staff: 'gate', admin: 'agate' }
const pins = { staff: store.get('fest-pin'), admin: store.get('fest-admin') }
const pass = (role, p) => { const n = newId(16); return { [SLOT[role]]: { n, v: p + '-' + n } } }
const keepPin = (role, p) => { pins[role] = p; store.set(role === 'admin' ? 'fest-admin' : 'fest-pin', p) }

export const ready = role => demo || !!pins.admin || (role === 'staff' && !!pins.staff)
export async function login(role, p) {
  try { await patch(pass(role, p)) } catch (e) { throw e.denied ? new Error('비밀번호가 맞지 않아요.') : e }
  keepPin(role, p)
}
export async function setupStaff(p) {
  try { await patch({ 'secret/pin': p }) } catch (e) {
    throw e.denied ? new Error('이미 스태프 비밀번호가 만들어져 있어요. 그 비밀번호로 들어가세요.') : e
  }
  return login('staff', p)
}
// 관리자 비밀번호는 스태프 비밀번호를 아는 사람만, 한 번만 만들 수 있다
export async function setupAdmin(staffPin, p) {
  try { await patch({ 'secret/admin': p, ...pass('staff', staffPin) }) } catch (e) {
    throw e.denied ? new Error('스태프 비밀번호가 다르거나, 이미 관리자 비밀번호가 만들어져 있어요.') : e
  }
  return login('admin', p)
}
export async function changePin(role, p) {
  await save({ [role === 'admin' ? '/secret/admin' : '/secret/pin']: p })
  keepPin(role, role === 'admin' ? p : pins.staff && p)
}
export const logout = () => { keepPin('staff', null); keepPin('admin', null) }

// 경로가 / 로 시작하면 공개 기록(pub) 바깥이다. 관리자만 쓸 수 있다.
export async function save(updates) {
  const u = Object.fromEntries(Object.entries(updates).map(([k, v]) => [k[0] === '/' ? k.slice(1) : 'pub/' + k, v]))
  try { await patch(demo ? u : { ...u, ...(pins.admin ? pass('admin', pins.admin) : pass('staff', pins.staff)) }) } catch (e) {
    throw e.denied ? Object.assign(new Error('저장이 거부됐어요. 비밀번호가 바뀌었다면 화면을 잠갔다가 다시 들어오세요.'), { denied: true }) : e
  }
}

// ---- 학생 ----
// 학번이 곧 등록 번호라서 한 학번은 한 번만 등록된다.
// 폰을 바꾼 학생은 스태프가 "폰 다시 연결"(re)을 눌러 줘야 새 폰에서 이어 할 수 있다.
export async function register(id, n) {
  const key = newId(24), old = await read('players/' + id)
  if (old && !old.re) throw new Error('이미 등록된 학번이라 다시 등록할 수 없어요. 폰을 바꿨다면 스태프에게 말해 주세요.')
  if (old && old.n !== n) throw new Error('처음 등록한 이름과 달라요. 스태프에게 말해 주세요.')
  try {
    await patch({ ['own/' + id]: key, ...(old ? { [`pub/players/${id}/re`]: null } : { ['pub/players/' + id]: { n, t: NOW } }) })
  } catch (e) { throw e.denied ? new Error('등록이 안 됐어요. 등록이 마감됐거나 이미 등록된 학번이에요. 스태프에게 물어보세요.') : e }
  const me = { id, key }
  mineStore.set('fest-me', me)
  return me
}
export async function mine(me, updates) {
  const n = newId(16)
  const u = Object.fromEntries(Object.entries(updates).map(([k, v]) => ['pub/' + k, v]))
  try { await patch(demo ? u : { ...u, ['proof/' + me.id]: { n, v: me.key + '-' + n } }) } catch (e) {
    throw e.denied ? new Error('저장이 안 됐어요. 잠시 뒤 다시 누르고, 계속 안 되면 스태프에게 말해 주세요.') : e
  }
}
