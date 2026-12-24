// Artwork coordinates use a 100 × 140 card. Every deck has a design for regular
// cards and one with a larger index for small cards. The index sits high on the
// card, so a covered card reads the same as an open one.
//
// step is the usual distance between stacked cards and fan the distance between
// drawn cards, both in card widths.
export const decks = {
  // The rank above its suit in two corners, with a pip for every point.
  classic: {
    regular: {
      x: 8.2, y: 10.5, height: 16, suitX: 8.2, suitY: 25.5, size: 12,
      pip: 19, column: 20, row: 44.5, ace: 46, court: 68, step: .39, fan: .26,
    },
    small: {
      x: 9.7, y: 13.5, height: 22, suitX: 9.7, suitY: 33.2, size: 15.5,
      pip: 20, column: 19, row: 36.8, ace: 42, court: 62, step: .46, fan: .34,
    },
  },
  // The rank beside its suit, above one large pip or portrait.
  large: {
    regular: {
      x: 26, y: 17, height: 25, suitX: 78, suitY: 17, size: 26,
      ace: 72, aceY: 88, step: .38, fan: .46,
    },
    small: {
      x: 27, y: 19.5, height: 29, suitX: 77, suitY: 19.5, size: 31,
      ace: 72, aceY: 90, step: .45, fan: .5,
    },
  },
}

export function cardMetrics(deck, small) {
  return decks[deck][small ? 'small' : 'regular']
}

// The smallest exposed edge that still shows the whole rank and suit. A diamond,
// the tallest suit, reaches .55 of its size below the center.
export function minimumStep(deck, small) {
  const { y, height, suitY, size } = cardMetrics(deck, small)
  return (Math.max(y + height / 2, suitY + size * .55) + .5) / 100
}
