import { FOUNDATION, STOCK, WASTE, destinations, legal, movable, nameOf } from './game.js'
import { pick, dropTarget } from './layout.js'

export function controls(table, { busy, move, undo, hint, clearHint, onCancel, say }) {
  const { canvas } = table
  let press = null
  let focus = null

  function point(event) {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function target(item, point, dx, dy) {
    const y = item.y + dy - (table.drag.touch ? table.board.size * .47 : 0)
    return dropTarget(table.board, item.pile, point, { x: item.x + dx, y })
  }

  function tap(item) {
    if (item.pile === STOCK) return move({ from: STOCK })
    const { pile: from, index, id } = item
    const choices = destinations(table.state, from, index)
    const to = choices.find(dest => table.state.piles[dest].length || dest >= FOUNDATION || index > 0 || from >= FOUNDATION)
    if (to !== undefined) move({ from, index, to })
    else if (id !== undefined) table.shake(id)
  }

  function cancel() {
    if (table.drag) {
      table.update(table.state, 'cancel')
      onCancel()
    }
    press = null
    canvas.style.cursor = ''
  }

  canvas.addEventListener('pointerdown', event => {
    if (busy() || press || event.button !== 0) return
    clearHint()
    focus = null
    const start = point(event)
    const item = pick(table.board, start)
    if (!item) return
    const canDrag = movable(table.state, item.pile, item.index)
    if (!canDrag && item.pile !== STOCK) return
    press = {
      start, item, canDrag, pointerId: event.pointerId,
      ids: canDrag ? table.state.piles[item.pile].slice(item.index) : [],
      touch: event.pointerType === 'touch',
    }
    canvas.setPointerCapture(event.pointerId)
  })

  canvas.addEventListener('pointermove', event => {
    if (busy()) return
    const pos = point(event)
    if (!press) {
      const hit = pick(table.board, pos)
      const grab = hit && movable(table.state, hit.pile, hit.index)
      canvas.style.cursor = hit?.pile === STOCK ? 'pointer' : grab ? 'grab' : ''
      return
    }
    if (!press.canDrag || press.pointerId !== event.pointerId) return
    const { start, item } = press
    const dx = pos.x - start.x
    const dy = pos.y - start.y
    if (!table.drag && Math.hypot(dx, dy) < (press.touch ? 7 : 4)) return
    canvas.style.cursor = 'grabbing'
    table.dragBy(press.ids, dx, dy, press.touch)
    const to = target(item, pos, dx, dy)
    const action = { from: item.pile, index: item.index, to }
    table.highlight(legal(table.state, action) ? to : null)
  })

  canvas.addEventListener('pointerup', event => {
    if (!press || press.pointerId !== event.pointerId) return
    const { item, start } = press
    const pos = point(event)
    const dx = pos.x - start.x
    const dy = pos.y - start.y
    press = null
    canvas.style.cursor = ''
    if (busy()) return cancel()
    if (table.drag) {
      const to = target(item, pos, dx, dy)
      if (!move({ from: item.pile, index: item.index, to })) cancel()
    } else if (Math.hypot(dx, dy) < 10) tap(item)
  })
  canvas.addEventListener('lostpointercapture', event => {
    if (press?.pointerId === event.pointerId) cancel()
  })
  canvas.addEventListener('pointercancel', cancel)
  window.addEventListener('resize', cancel)
  window.addEventListener('blur', cancel)

  function focusCard(pile, index) {
    const row = table.state.piles[pile]
    const card = row[index] ?? row.at(-1)
    focus = table.board.cards[card] ?? table.board.slots[pile]
    table.highlight(focus)
    if (pile === STOCK) say('Tumpukan, ' + row.length + ' kartu')
    else say((pile < FOUNDATION ? 'Kolom ' + (pile + 1) : pile === WASTE ? 'Kartu terbuka' : 'Fondasi') +
      ', ' + (card === undefined ? 'kosong' : nameOf(card)))
  }
  canvas.addEventListener('focus', () => {
    if (canvas.matches(':focus-visible')) focusCard(STOCK)
  })
  canvas.addEventListener('blur', () => {
    if (focus) table.highlight()
    focus = null
  })

  window.addEventListener('keydown', event => {
    if (busy() || event.altKey) return
    const key = event.key.toLowerCase()
    if (key === 'escape') {
      cancel()
      clearHint()
      return
    }
    if (press) return
    if (key === 'z') {
      event.preventDefault()
      undo()
      return
    }
    if (event.metaKey || event.ctrlKey) return
    if (key === 'h') return hint()
    if (event.target instanceof HTMLButtonElement) return
    if (key === ' ') {
      event.preventDefault()
      move({ from: STOCK })
      return
    }
    if (!key.startsWith('arrow') && key !== 'enter') return
    event.preventDefault()
    clearHint()
    if (document.activeElement !== canvas) canvas.focus({ preventScroll: true })
    if (!focus) focusCard(STOCK)
    const { pile, index } = focus
    const upper = [STOCK, WASTE, 7, 8, 9, 10]
    const row = pile < FOUNDATION ? [0, 1, 2, 3, 4, 5, 6] : upper
    if (key === 'enter') {
      focusCard(pile, index)
      tap(focus)
      focusCard(pile)
    } else if (key === 'arrowleft' || key === 'arrowright') {
      const direction = key === 'arrowleft' ? -1 : 1
      focusCard(row[(row.indexOf(pile) + direction + row.length) % row.length])
    } else if (key === 'arrowup') {
      if (index > table.state.hidden[pile]) focusCard(pile, index - 1)
      else if (pile < FOUNDATION) focusCard(upper[pile < 2 ? pile : Math.max(1, pile - 1)])
      else focusCard(pile)
    } else if (pile >= FOUNDATION) {
      focusCard(pile === STOCK ? 0 : pile === WASTE ? 1 : pile - 4)
    } else focusCard(pile, index + 1)
  })
}
