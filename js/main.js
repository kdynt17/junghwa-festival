import { html, render, useState, useEffect } from './ui.js'
import { Student } from './student.js'
import { Staff, Admin } from './staff.js'
import { Screen } from './screen.js'

// 인형뽑기는 3D 라이브러리가 커서 그 화면을 열 때만 불러온다
function ClawPage() {
  const [C, set] = useState(null), [bad, setBad] = useState(false)
  useEffect(() => { import('./claw.js').then(m => set(() => m.Claw)).catch(e => { console.error(e); setBad(true) }) }, [])
  return C ? html`<${C} />` : html`<main class="page plain-page"><div class="col"><p>${bad ? '뽑기 화면을 불러오지 못했어요. 새로고침해 주세요.' : '뽑기 기계를 준비하고 있어요.'}</p></div></main>`
}

const PAGES = { staff: Staff, admin: Admin, screen: Screen, claw: ClawPage }
function App() {
  const [h, set] = useState(location.hash.slice(1))
  useEffect(() => {
    const f = () => { set(location.hash.slice(1)); scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const Page = PAGES[h] || Student
  return html`<${Page} key=${h} />`
}
render(html`<${App} />`, document.getElementById('app'))
