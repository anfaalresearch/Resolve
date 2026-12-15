import { describe, expect, it } from 'vitest'
import { filterReviews, reviewsMarkdown, reviewStats } from './reviews'

const reviews = ['2026-03-09', '2026-03-08', '2026-03-07', '2026-03-05'].map((date, index) => ({
  id: date, date, rating: index + 2, reflection: 'Morning walk', nextStep: 'Read more', createdAt: date, updatedAt: date,
}))

describe('reflection history', () => {
  it('combines inclusive rating and local date limits with trimmed text search', () => {
    const filters = { search: ' READ ', minimum: 3, maximum: 4, from: '2026-03-07', to: '2026-03-08' }
    expect(filterReviews(reviews, filters)).toEqual(reviews.slice(1, 3))
    expect(filterReviews(reviews, { ...filters, search: 'walk', minimum: 4 })).toEqual([reviews[2]])
    expect(filterReviews(reviews, { ...filters, from: '2026-03-09' })).toEqual([])
  })

  it('counts consecutive local days across the clock change and breaks at a gap', () => {
    expect(reviewStats(reviews, '2026-03-09')).toEqual({ average: 3.5, distribution: [0, 1, 1, 1, 1], streak: 3 })
    expect(reviewStats(reviews, '2026-03-10').streak).toBe(3)
    expect(reviewStats(reviews, '2026-03-11').streak).toBe(0)
    expect(reviewStats([], '2026-03-09')).toMatchObject({ average: null, streak: 0 })
  })

  it('exports only selected rows and treats reflection markup as text', () => {
    const markdown = reviewsMarkdown([{ ...reviews[0], reflection: '<img>\n![x](url)' }])
    expect(markdown).toContain('2026-03-09 · 2/5')
    expect(markdown).toContain('&lt;img&gt;')
    expect(markdown).not.toContain('![x](url)')
    expect(markdown).toContain('Read more')
    expect(markdown).not.toContain('2026-03-08')
  })
})
