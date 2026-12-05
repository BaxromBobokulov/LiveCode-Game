import { describe, expect, it } from 'vitest'
import { carouselOffset } from './BookCarousel'

describe('carouselOffset', () => {
  it('puts the focused book in the middle and two on each side of five', () => {
    expect([0, 1, 2, 3, 4].map((i) => carouselOffset(i, 0, 5))).toEqual([0, 1, 2, -2, -1])
    expect([0, 1, 2, 3, 4].map((i) => carouselOffset(i, 2, 5))).toEqual([-2, -1, 0, 1, 2])
  })

  it('wraps from the last book to the first', () => {
    expect(carouselOffset(0, 4, 5)).toBe(1)
    expect(carouselOffset(4, 0, 5)).toBe(-1)
  })
})
