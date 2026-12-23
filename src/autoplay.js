import { won } from './game.js'

// The worker explores draw orders independently of pointer events and rendering.
export function planFinish(state, onReady) {
  if (state.hidden.some(Boolean) || won(state)) return null
  const worker = new Worker(new URL('./solver.worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    worker.terminate()
    if (data) onReady(data)
  }
  worker.postMessage(state)
  return worker
}

export function celebrate(dialog) {
  const colors = ['#ffd585', '#faf4da', '#61dcb2', '#f99981']
  for (let i = 0; i < 52; i++) {
    const confetti = document.createElement('span')
    confetti.className = 'confetti'
    confetti.style.background = colors[i % colors.length]
    dialog.appendChild(confetti)
    const x = (Math.random() - .5) * dialog.clientWidth
    const end = dialog.clientHeight * .72
    const height = 50 + Math.random() * 112
    confetti.animate([
      { transform: 'scale(.4)', opacity: 0 },
      { transform: 'translate(' + x * .65 + 'px,-' + height + 'px) rotate(165deg)', opacity: 1, offset: .32 },
      { transform: 'translate(' + x + 'px,' + end + 'px) rotate(540deg)', opacity: 0 },
    ], { duration: 1100 + Math.random() * 750, delay: Math.random() * 220, easing: 'ease-out' })
      .onfinish = () => confetti.remove()
  }
}
