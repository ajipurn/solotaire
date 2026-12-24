// Artwork coordinates use a 100 × 140 card. Every deck has a design for regular
// cards and one with a larger index for small cards. The index sits high on the
// card, so a covered card reads the same as an open one, and its ink keeps the
// same margin from both edges of its corner.
//
// step is the usual distance between stacked cards and fan the distance between
// drawn cards, both in card widths.

// Extents of the artwork in shares of its size: the widest rank of the classic
// deck, half the width of a suit, and half the height of a diamond, the tallest.
const rankWidth = .643
const suitHalfWidth = .445
export const suitHalfHeight = .55

// The rank above its suit in two corners, with a pip for every point.
function classic({ margin, height, gap, size, ...rest }) {
  const x = margin + height * rankWidth / 2
  return {
    margin, x, y: margin + height / 2, height,
    suitX: x, suitY: margin + height + gap + size * suitHalfHeight, size, ...rest,
  }
}

// The rank beside its suit, with one large pip or portrait centered below them.
function large({ margin, height, size, ...rest }) {
  const y = margin + height / 2
  return {
    margin, y, height, suitX: 100 - margin - size * suitHalfWidth, suitY: y, size,
    pip: 72, pipY: (margin + height + 140) / 2, ...rest,
  }
}

export const decks = {
  classic: {
    // This court width leaves the same space on all four sides of the frame.
    regular: classic({
      margin: 3.5, height: 15.5, gap: 1.6, size: 11.5,
      pip: 19, column: 20.5, row: 43.8, ace: 46, court: 65.93, courtPip: 17, step: .39, fan: .26,
    }),
    small: classic({
      margin: 3, height: 21.5, gap: 1.8, size: 15,
      pip: 18.5, column: 18.5, row: 37, ace: 42, court: 62, courtPip: 17, step: .46, fan: .34,
    }),
  },
  large: {
    regular: large({ margin: 6.5, height: 24, size: 24.5, step: .4, fan: .41 }),
    small: large({ margin: 6, height: 28, size: 28.5, step: .45, fan: .45 }),
  },
}

export function cardMetrics(deck, small) {
  return decks[deck][small ? 'small' : 'regular']
}

// The smallest exposed edge that still shows the whole rank and suit.
export function minimumStep(deck, small) {
  const { y, height, suitY, size } = cardMetrics(deck, small)
  return (Math.max(y + height / 2, suitY + size * suitHalfHeight) + .5) / 100
}
