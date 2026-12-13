import { calendarDaysBetween } from './dates'
import type { ResolutionReview } from './types'

export interface ReviewFilters {
  search: string
  minimum: number
  maximum: number
  from: string
  to: string
}

export function filterReviews(reviews: ResolutionReview[], filters: ReviewFilters) {
  const term = filters.search.trim().toLowerCase()
  return reviews.filter(review =>
    review.rating >= filters.minimum && review.rating <= filters.maximum &&
    review.date >= filters.from && (!filters.to || review.date <= filters.to) &&
    [review.reflection, review.nextStep].some(text => text.toLowerCase().includes(term)),
  )
}

export function reviewStats(reviews: ResolutionReview[], today: string) {
  const distribution = [0, 0, 0, 0, 0]
  const days = new Set<number>()
  let total = 0
  for (const review of reviews) {
    total += review.rating
    distribution[review.rating - 1]++
    days.add(calendarDaysBetween(review.date, today))
  }
  // Yesterday's streak remains active until today ends.
  const start = days.has(0) ? 0 : 1
  let streak = 0
  while (days.has(start + streak)) streak++
  return { average: reviews.length ? total / reviews.length : null, distribution, streak }
}

function markdownText(text: string) {
  return text.replace(/[&<>]/g, char => char === '&' ? '&amp;' : char === '<' ? '&lt;' : '&gt;')
    .replace(/[\\`*_{}[\]()#+.!|~-]/g, '\\$&')
    .replace(/\r?\n/g, '  \n')
}

export function reviewsMarkdown(reviews: ResolutionReview[]) {
  const lines = ['# Reflections', '']
  for (const review of reviews) {
    lines.push(`## ${review.date} · ${review.rating}/5`, '')
    if (review.reflection) lines.push(markdownText(review.reflection), '')
    if (review.nextStep) lines.push(`**Next step:** ${markdownText(review.nextStep)}`, '')
  }
  return lines.join('\n')
}
