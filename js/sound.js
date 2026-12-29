// 브라우저는 화면을 한 번 누른 뒤에만 소리를 허용한다. 첫 누름에서 unlock()을 부른다.
let ctx
export const soundOn = () => ctx?.state === 'running'
export async function unlock() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)()
    await ctx.resume()
  } catch {}
  return soundOn()
}
export function tone(freq, at = 0, len = 0.12, vol = 0.25, type = 'square') {
  if (!soundOn()) return
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at
  o.type = type; o.frequency.value = freq
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len)
}
export const play = {
  don: () => { tone(150, 0, 0.22, 0.7, 'sine'); tone(75, 0, 0.3, 0.6, 'sine') },
  pop: () => { tone(420, 0, 0.08, 0.3, 'triangle'); [784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.08 + i * 0.07, 0.16, 0.2)) },
  call: () => [660, 880, 660, 880, 1175].forEach((f, i) => tone(f, i * 0.16, 0.15, 0.5)),
  rank: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 0.15)),
  drop: () => tone(220, 0, 0.3, 0.12, 'sawtooth'),
  miss: () => [330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.2, 0.2)),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.12, 0.18, 0.25)),
}
