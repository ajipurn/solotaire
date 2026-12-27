import './pwa.js'
import { cardBack, cardFace, deckReady } from './art.js'
import { felt, sound } from './ambience.js'
import { planFinish, celebrate } from './autoplay.js'
import { controls } from './controls.js'
import { FOUNDATION, STOCK, hint, nameOf, won } from './game.js'
import { icon, initIcons } from './icons.js'
import { bestTime, logWin, wins } from './records.js'
import { apply, restore, save, session, undo } from './session.js'
import { Table } from './table.js'

const $ = id => document.getElementById(id)
const modal = $('modal')
const settings = { deck: 'classic', theme: 'blue', sound: true, animation: !matchMedia('(prefers-reduced-motion: reduce)').matches }
let game = restore(settings)
let draw = game.current.draw
let started = null
let finishing = false
let solver = null
let pendingPlan = null
let skip = false
let hintTimeout
let winTimeout

initIcons()
felt()
await Promise.allSettled([
  document.fonts.load('400 24px "DM Serif Display"'),
  document.fonts.load('700 24px "DM Sans Variable"'),
])
const table = new Table($('table'), settings)
deckReady.then(() => table.invalidate())
const audio = type => { if (settings.sound) sound(type) }

function formatTime(ms) {
  const secs = Math.floor(ms / 1000)
  return String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0')
}

// A line may break between the parts, never between a number and its unit.
function summary(parts) {
  return parts.map(part => part.replace(' ', '\u00a0')).join(' · ')
}

function tick() {
  const now = performance.now()
  if (started !== null) game.elapsed += now - started
  started = document.hidden || modal.open || won(game.current) || (!game.current.moves && !game.elapsed) ? null : now
  const next = formatTime(game.elapsed)
  if ($('time').textContent !== next) $('time').textContent = next
}

function refresh(reason) {
  clearTimeout(winTimeout)
  const state = game.current
  tick()
  table.update(state, reason)
  if (settings.animation && reason === 'move' && state.score > Number($('score').textContent)) {
    $('score').animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.18)', color: '#ffe194', offset: .38 },
      { transform: 'scale(1)' },
    ], { duration: 320, easing: 'ease-out' })
  }
  $('score').textContent = state.score
  $('moves').textContent = state.moves
  $('undo').disabled = finishing || !game.history.length
  $('hint').disabled = finishing || won(state)
  $('new').hidden = finishing
  $('finish').hidden = !finishing
  if (won(state)) logWin(game)
  if (!finishing) {
    save(game, settings)
    solver?.terminate()
    pendingPlan = null
    solver = reason === 'undo' ? null : planFinish(state, plan => {
      if (game.current !== state) return
      pendingPlan = plan
      resumeFinish()
    })
  }
  if (won(state)) {
    const parts = [state.score + ' poin', state.moves + ' langkah', formatTime(game.elapsed)]
    $('result').textContent = summary(parts)
    const best = bestTime(wins(), state.draw)
    $('record').textContent = best === null || Math.floor(game.elapsed) <= best
      ? 'Waktu terbaik baru!' : 'Waktu terbaikmu ' + formatTime(best)
    const fireworks = settings.animation && reason === 'auto'
    if (fireworks) {
      table.effects.fireworks()
      audio('win')
    }
    winTimeout = setTimeout(() => {
      if (reason !== 'resize' && !fireworks) audio('win')
      openPanel('victory', 'Kamu menang!')
      if (fireworks) celebrate(modal)
    }, fireworks ? 1120 : 0)
  }
}

function clearHint() {
  clearTimeout(hintTimeout)
  $('notice').classList.remove('active')
  table.highlight()
}

function move(action) {
  clearHint()
  if (!apply(game, action)) return false
  audio(action.from === STOCK ? 'draw' : action.to >= FOUNDATION ? 'score' : 'move')
  refresh('move')
  return true
}

function takeBack() {
  if (finishing || !undo(game)) return
  clearHint()
  audio('move')
  refresh('undo')
}

function showHint() {
  if (won(game.current)) return
  clearHint()
  const choice = hint(game.current)
  let text
  if (!choice) {
    text = 'Petunjuk tidak menemukan langkah berguna lagi. Coba urungkan atau mulai game baru.'
  } else if (choice.from === STOCK) {
    table.highlight(STOCK)
    text = game.current.piles[STOCK].length ? 'Buka kartu dari tumpukan kanan atas.' : 'Balik tumpukan untuk mengambil kartu lagi.'
  } else {
    const { from, index, to } = choice
    const id = game.current.piles[from][index]
    table.highlight(table.board.cards[id], to)
    const target = to >= FOUNDATION ? 'fondasi' : 'kolom ' + (to + 1)
    text = 'Pindahkan ' + nameOf(id) + ' ke ' + target + '.'
  }
  $('notice').textContent = text
  $('notice').classList.add('active')
  hintTimeout = setTimeout(clearHint, 3400)
}

function syncOptions() {
  for (const el of document.querySelectorAll('[data-draw]')) {
    el.setAttribute('aria-pressed', Number(el.dataset.draw) === draw)
  }
  for (const el of document.querySelectorAll('[data-theme]')) {
    el.setAttribute('aria-pressed', el.dataset.theme === settings.theme)
  }
  for (const el of document.querySelectorAll('[data-deck]')) {
    el.setAttribute('aria-pressed', el.dataset.deck === settings.deck)
  }
  $('sound').checked = settings.sound
  $('animation').checked = settings.animation
  $('audio').title = settings.sound ? 'Matikan suara' : 'Nyalakan suara'
  $('audio').setAttribute('aria-label', $('audio').title)
  $('audio').querySelector('i').innerHTML = icon(settings.sound ? 'audio' : 'muted')
}

const dates = new Intl.DateTimeFormat('id', { dateStyle: 'medium', timeStyle: 'short' })

function listWins() {
  const list = wins()
  for (const el of document.querySelectorAll('[data-best]')) {
    const best = bestTime(list, Number(el.dataset.best))
    el.textContent = best === null ? '–' : formatTime(best)
  }
  $('no-wins').hidden = list.length > 0
  $('wins-title').hidden = $('wins').hidden = !list.length
  $('wins').replaceChildren(...list.slice(-50).reverse().map(({ draw, moves, score, time, date }) => {
    const item = document.createElement('li')
    const day = document.createElement('span')
    const result = document.createElement('small')
    const clock = document.createElement('strong')
    day.textContent = dates.format(date)
    result.textContent = summary([draw + ' kartu', moves + ' langkah', score + ' poin'])
    clock.textContent = formatTime(time)
    clock.classList.toggle('record', time === bestTime(list, draw))
    item.append(day, clock, result)
    return item
  }))
}

// Paint the choices when the settings first open instead of delaying the first deal.
function paintChoices() {
  const show = (el, artwork) => { el.style.backgroundImage = 'url(' + artwork.toDataURL() + ')' }
  const sevenOfHearts = 19
  for (const el of document.querySelectorAll('[data-theme]')) show(el, cardBack(el.dataset.theme, 186, 260))
  for (const el of document.querySelectorAll('[data-deck]')) show(el, cardFace(sevenOfHearts, el.dataset.deck, false, 186, 260))
}

function openPanel(id, title) {
  if (finishing) return
  clearTimeout(winTimeout)
  clearHint()
  $('modal-title').textContent = title
  modal.querySelectorAll('section').forEach(el => { el.hidden = el.id !== id })
  syncOptions()
  modal.showModal()
  tick()
}

function start(seed) {
  modal.close()
  $('table').focus({ preventScroll: true })
  clearHint()
  started = null
  game = session(seed, draw)
  refresh('deal')
  audio('shuffle')
}

function shuffle() {
  start(crypto.getRandomValues(new Uint32Array(1))[0])
}

function toggleAudio() {
  settings.sound = !settings.sound
  syncOptions()
  save(game, settings)
  audio('score')
}

$('audio').onclick = $('sound').onchange = toggleAudio
$('animation').onchange = e => {
  settings.animation = e.target.checked
  if (!settings.animation) table.update(game.current, 'instant')
  save(game, settings)
}
for (const el of document.querySelectorAll('[data-theme]')) {
  el.onclick = () => {
    settings.theme = el.dataset.theme
    syncOptions()
    table.invalidate()
    save(game, settings)
  }
}
for (const el of document.querySelectorAll('[data-deck]')) {
  el.onclick = () => {
    settings.deck = el.dataset.deck
    syncOptions()
    table.update(game.current, 'instant')
    save(game, settings)
  }
}
for (const el of document.querySelectorAll('[data-draw]')) {
  el.onclick = () => {
    draw = Number(el.dataset.draw)
    syncOptions()
  }
}

$('new').onclick = () => {
  draw = game.current.draw
  openPanel('new-game', 'Game baru')
}
$('shuffle').onclick = shuffle
$('again').onclick = () => { draw = game.current.draw; shuffle() }
$('restart').onclick = () => start(game.current.seed)
$('undo').onclick = takeBack
$('hint').onclick = showHint
$('help').onclick = () => openPanel('rules', 'Cara bermain')
$('history').onclick = () => {
  listWins()
  openPanel('records', 'Riwayat')
}
$('settings').addEventListener('click', paintChoices, { once: true })
$('settings').onclick = () => openPanel('preferences', 'Pengaturan')
$('close').onclick = () => modal.close()
// A clicked button does not take the focus, so Space keeps drawing cards.
for (const el of document.querySelectorAll('header button, footer button')) {
  el.onmousedown = event => event.preventDefault()
}
modal.onclose = () => { tick(); resumeFinish() }
modal.onclick = event => {
  if (event.target !== modal) return
  const { left, right, top, bottom } = modal.getBoundingClientRect()
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) modal.close()
}
$('finish').onclick = () => { skip = true }

function resumeFinish() {
  if (!pendingPlan || table.drag || modal.open || finishing) return
  const plan = pendingPlan
  pendingPlan = null
  finish(plan)
}

async function finish(plan) {
  finishing = true
  skip = !settings.animation
  clearHint()
  game.autoStart ??= game.current.moves
  $('new').hidden = $('undo').disabled = $('hint').disabled = true
  $('finish').hidden = false
  $('reading').textContent = 'Menyelesaikan permainan secara otomatis.'
  if (!skip) await new Promise(resolve => setTimeout(resolve, 350))
  const stepTime = Math.max(62, Math.min(130, 3400 / plan.length))
  for (const action of plan) {
    if (!apply(game, action)) break
    if (skip || won(game.current)) continue
    refresh('auto')
    audio(action.from === STOCK ? 'draw' : 'move')
    await new Promise(resolve => setTimeout(resolve, stepTime))
  }
  finishing = false
  refresh(skip ? 'instant' : 'auto')
}

controls(table, {
  busy: () => modal.open || finishing || won(game.current),
  move, undo: takeBack, hint: showHint, clearHint, onCancel: resumeFinish,
  say: message => { $('reading').textContent = message },
})
syncOptions()
refresh(game.current.moves ? 'resize' : 'deal')
setInterval(tick, 500)
function persist() {
  tick()
  save(game, settings)
}
window.addEventListener('pagehide', persist)
document.addEventListener('visibilitychange', persist)
