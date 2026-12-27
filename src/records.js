const STORAGE = 'solitaire.klondike.wins.v1'

// Every win, oldest first.
export function wins() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE))
    return Array.isArray(list) ? list.filter(win => Number.isFinite(win?.time) && Number.isFinite(win.date)) : []
  } catch {
    return []
  }
}

// A game counts once, with its first finish. Undoing a win and finishing again, or
// reloading a finished game, adds nothing.
export function logWin(game) {
  if (game.logged) return
  game.logged = true
  const { draw, moves, score } = game.current
  const win = { draw, moves, score, time: Math.floor(game.elapsed), date: Date.now() }
  try {
    localStorage.setItem(STORAGE, JSON.stringify([...wins(), win]))
  } catch {
    // The game goes on when private browsing restricts storage.
  }
}

// Drawing one card is easier than drawing three, so each mode has its own best.
export function bestTime(list, draw) {
  const times = list.filter(win => win.draw === draw).map(win => win.time)
  return times.length ? Math.min(...times) : null
}
