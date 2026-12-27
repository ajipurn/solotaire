import { decks } from './card-metrics.js'
import { deal, play } from './game.js'

const STORAGE = 'solitaire.klondike.v1'

export function session(seed, draw) {
  return { current: deal(seed, draw), history: [], actions: [], elapsed: 0, autoStart: null, logged: false }
}

export function apply(game, action) {
  const next = play(game.current, action)
  if (!next) return false
  game.history.push(game.current)
  game.actions.push(action)
  game.current = next
  return true
}

export function undo(game) {
  if (!game.history.length) return false
  const length = game.autoStart ?? game.history.length
  game.autoStart = null
  game.history.length = length
  game.actions.length = length - 1
  game.current = game.history.pop()
  return true
}

export function save(game, settings) {
  const { seed, draw } = game.current
  const { elapsed, actions, autoStart, logged } = game
  try {
    localStorage.setItem(STORAGE, JSON.stringify({ seed, draw, actions, elapsed, autoStart, logged, settings }))
  } catch {
    // The session remains playable even when private browsing restricts storage.
  }
}

export function restore(settings) {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE))
    if (Number.isInteger(data?.seed) && [1, 3].includes(data.draw) && Array.isArray(data.actions)) {
      const game = session(data.seed, data.draw)
      for (const action of data.actions) {
        if (!apply(game, action)) throw new Error('Invalid saved move')
      }
      if (Number.isInteger(data.autoStart) && data.autoStart > 0 && data.autoStart <= game.history.length) {
        game.autoStart = data.autoStart
      }
      game.logged = data.logged === true
      game.elapsed = Number.isFinite(data.elapsed) ? Math.max(0, data.elapsed) : 0
      if (['blue', 'wine', 'violet'].includes(data.settings?.theme)) settings.theme = data.settings.theme
      if (Object.hasOwn(decks, data.settings?.deck)) settings.deck = data.settings.deck
      for (const key of ['animation', 'sound']) {
        if (typeof data.settings?.[key] === 'boolean') settings[key] = data.settings[key]
      }
      return game
    }
  } catch {
    // Discard corrupt or inaccessible saved games.
  }
  return session(185843, 1)
}
