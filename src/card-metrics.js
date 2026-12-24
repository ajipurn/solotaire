// Artwork coordinates use a 100 × 140 card. The rank stays anchored at the
// same point whether the suit is below it or alongside it in a stack.
const regular = {
  x: 11, y: 13, width: 15, height: 19, suitY: 32, size: 14,
  pip: 19, column: 19, row: 38, ace: 46, court: 60,
}
const large = {
  x: 13.5, y: 16, width: 22, height: 26, suitY: 41, size: 19,
  pip: 19, column: 15.5, row: 43, ace: 42, court: 51,
}

export function cardIndex(small) {
  return small ? large : regular
}

export function minimumStep(small) {
  const { y, height, size } = cardIndex(small)
  return (y + Math.max(height, size) / 2 + 2) / 100
}
