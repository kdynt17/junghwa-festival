// 저장소 연결. Firebase REST + 실시간 스트림을 쓰고, 주소가 없으면 이 기기 안에만 저장한다.
//
// 학생 폰은 실시간 연결을 붙잡지 않고 몇 초마다 자기 기록만 읽는다.
// 무료 요금제의 동시 연결 한도(100)를 300명이 접속해도 넘지 않게 하기 위해서다.
import { DB_URL } from '../config.js'

const ROOT = DB_URL.replace(/\/+$/, '') + '/fest'
export const demo = !DB_URL
export const NOW = { '.sv': 'timestamp' }
export const add = n => ({ '.sv': { increment: n } })
export const newId = (n = 12) => {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789'
  return [...crypto.getRandomValues(new Uint8Array(n))].map(b => abc[b % 32]).join('')
}
export const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch {} },
}

// ---- 트리 다루기 ----
const clean = v => {
  if (v === null || typeof v !== 'object') return v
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

// ---- 체험 모드 ----
const KEY = 'fest-demo'
let memory = store.get(KEY) || {}
const listeners = new Set()
const tell = () => listeners.forEach(f => f())
addEventListener('storage', e => { if (e.key === KEY) { memory = store.get(KEY) || {}; tell() } })
function localPatch(updates) {
  memory = store.get(KEY) || memory
  for (const [path, v] of Object.entries(updates)) {
    const solve = x => {
      if (!x || typeof x !== 'object') return x
      if (x['.sv'] === 'timestamp') return Date.now()
      if (x['.sv']) return (at(memory, path) || 0) + x['.sv'].increment
      return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, solve(y)]))
    }
    memory = put(memory, path, solve(v))
  }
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
  return call('pub/' + path)
}

// 스태프·메인 화면용: 공개 데이터 전체를 실시간으로 받는다.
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

// ---- 스태프 ----
// 쓸 때마다 "비밀번호-일회용값"을 함께 보내고, 보안 규칙이 이를 확인한다.
// 이 값은 아무도 읽을 수 없는 자리에 저장된다.
let pin = store.get('fest-pin')
const gate = p => { const n = newId(16); return { gate: { n, v: p + '-' + n } } }
export const staffReady = () => demo || !!pin
export async function login(p) {
  try { await patch(gate(p)) } catch (e) { throw e.denied ? new Error('비밀번호가 맞지 않아요.') : e }
  pin = p; store.set('fest-pin', p)
}
export async function setup(p) {
  try { await patch({ 'secret/pin': p }) } catch (e) {
    throw e.denied ? new Error('이미 비밀번호가 만들어져 있어요. 그 비밀번호로 들어가세요.') : e
  }
  return login(p)
}
export const logout = () => { pin = null; store.set('fest-pin', null) }
export async function staff(updates) {
  const u = Object.fromEntries(Object.entries(updates).map(([k, v]) => ['pub/' + k, v]))
  await patch(demo ? u : { ...u, ...gate(pin) })
}

// ---- 학생 ----
export async function register(n, c) {
  const me = { id: newId(), key: newId(24) }
  try {
    await patch({ ['own/' + me.id]: me.key, ['pub/players/' + me.id]: { n, c, t: NOW } })
  } catch (e) { throw e.denied ? new Error('지금은 등록을 받지 않아요. 스태프에게 물어보세요.') : e }
  store.set('fest-me', me)
  return me
}
export async function mine(me, updates) {
  const n = newId(16)
  const u = Object.fromEntries(Object.entries(updates).map(([k, v]) => ['pub/' + k, v]))
  await patch(demo ? u : { ...u, ['proof/' + me.id]: { n, v: me.key + '-' + n } })
}
