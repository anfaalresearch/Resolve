import { liveQuery } from 'dexie'
import { format, parseISO } from 'date-fns'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { repository } from '../../data/repository'
import { filterReviews, reviewStats, reviewsMarkdown, type ReviewFilters } from '../../domain/reviews'
import type { ResolutionReview } from '../../domain/types'
import { useLocalToday } from '../../hooks/useLocalToday'

const defaults: ReviewFilters = { search: '', minimum: 1, maximum: 5, from: '', to: '' }
const ratings = [1, 2, 3, 4, 5]

function downloadReviews(reviews: ResolutionReview[], today: string) {
  const file = new Blob([reviewsMarkdown(reviews)], { type: 'text/markdown;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = `reflections-${today}.md`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function Rating({ label, value, onChange }: {
  label: string
  value: number
  onChange: (rating: number) => void
}) {
  return <label className="field">
    <span>{label}</span>
    <select value={value} onChange={event => onChange(Number(event.target.value))}>
      {ratings.map(rating => <option key={rating}>{rating}</option>)}
    </select>
  </label>
}

function ReviewCard({ review }: { review: ResolutionReview }) {
  const [draft, setDraft] = useState<ResolutionReview>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const date = format(parseISO(review.date), 'EEEE, MMM d, yyyy')

  async function persist(action: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await action()
      setDraft(undefined)
    } catch {
      setError('Could not update this reflection. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    if (window.confirm(`Delete your reflection for ${date}? This cannot be undone.`)) {
      void persist(() => repository.deleteReview(review.id))
    }
  }

  return <article className="surface-panel review-card" aria-label={date}>
    <header className="flex items-center justify-between gap-2">
      <h2 className="section-title"><time dateTime={review.date}>{date}</time></h2>
      <span className="review-rating">{review.rating}/5</span>
    </header>
    {draft ? (
      <form className="grid gap-3" onSubmit={event => {
        event.preventDefault()
        void persist(() => repository.saveReview(draft))
      }}>
        <Rating label="Rating" value={draft.rating} onChange={rating => setDraft({ ...draft, rating })} />
        <label className="field"><span>Reflection</span>
          <textarea rows={3} value={draft.reflection} onChange={event => setDraft({ ...draft, reflection: event.target.value })} />
        </label>
        <label className="field"><span>Next step</span>
          <input value={draft.nextStep} onChange={event => setDraft({ ...draft, nextStep: event.target.value })} />
        </label>
        <div className="flex gap-2">
          <button className="button-primary" disabled={busy}>Save changes</button>
          <button className="button-secondary" type="button" disabled={busy} onClick={() => setDraft(undefined)}>Cancel</button>
        </div>
      </form>
    ) : (
      <>
        {review.reflection && <p>{review.reflection}</p>}
        {review.nextStep && <p><strong>Next step</strong> · {review.nextStep}</p>}
        <div className="flex gap-4">
          <button className="review-link" disabled={busy} onClick={() => setDraft(review)}>Edit</button>
          <button className="review-link" disabled={busy} onClick={remove}>Delete</button>
        </div>
      </>
    )}
    {error && <p role="alert">{error}</p>}
  </article>
}

export function ReviewsPage() {
  const today = useLocalToday()
  const [reviews, setReviews] = useState<ResolutionReview[]>()
  const [failed, setFailed] = useState(false)
  const [filters, setFilters] = useState(defaults)

  useEffect(() => {
    const subscription = liveQuery(repository.reviews).subscribe({
      next: setReviews,
      error: () => setFailed(true),
    })
    return () => subscription.unsubscribe()
  }, [])

  if (failed) return <p role="alert">Could not load reflections. Reload to try again.</p>
  if (!reviews) return <p role="status">Loading reflections…</p>
  const filtered = filterReviews(reviews, filters)
  const { average, distribution, streak } = reviewStats(filtered, today)
  const trend = filtered.slice(0, 14).reverse()
  const invalidDates = filters.to && filters.from > filters.to
  const invalidRatings = filters.minimum > filters.maximum

  return <section className="reviews">
    <header className="page-heading-row flex-wrap">
      <h1 className="page-title">Reflections</h1>
      <button className="button-secondary" disabled={!filtered.length} onClick={() => downloadReviews(filtered, today)}>
        Download Markdown
      </button>
    </header>
    {!reviews.length ? <p>No reflections yet. <Link className="review-link" to="/">Check in today</Link></p> : (
      <>
        <div className="surface-panel review-filters">
          <label className="field"><span>Search reflections and next steps</span>
            <input type="search" value={filters.search} onChange={event => setFilters({ ...filters, search: event.target.value })} />
          </label>
          <Rating label="Min rating" value={filters.minimum} onChange={minimum => setFilters({ ...filters, minimum })} />
          <Rating label="Max rating" value={filters.maximum} onChange={maximum => setFilters({ ...filters, maximum })} />
          <label className="field"><span>From</span>
            <input type="date" max={today} value={filters.from} onChange={event => setFilters({ ...filters, from: event.target.value })} />
          </label>
          <label className="field"><span>To</span>
            <input type="date" max={today} value={filters.to} onChange={event => setFilters({ ...filters, to: event.target.value })} />
          </label>
          <button className="review-link" onClick={() => setFilters(defaults)}>Clear filters</button>
        </div>
        {invalidDates && <p role="alert">The end date must be on or after the start date.</p>}
        {invalidRatings && <p role="alert">The maximum rating must be at least the minimum.</p>}
        {!invalidDates && !invalidRatings && !filtered.length && <p role="status">No reflections match these filters.</p>}
        {average !== null && (
          <section className="review-stats surface-panel" aria-label="Filtered summary">
            <div>
              <h2 className="section-title">{filtered.length} {filtered.length === 1 ? 'reflection' : 'reflections'}</h2>
              <p>Average {average.toFixed(1)}/5 · Current streak {streak} {streak === 1 ? 'day' : 'days'}</p>
              <ul className="flex flex-wrap gap-2" aria-label="Rating distribution">
                {distribution.map((count, index) => <li key={index} className="review-rating">{index + 1}★ × {count}</li>)}
              </ul>
            </div>
            <figure>
              <figcaption>Recent ratings · oldest first</figcaption>
              <ol className="review-trend">
                {trend.map(item => <li key={item.id} title={`${item.date} · ${item.rating}/5`} style={{ height: `${item.rating * 20}%` }}>
                  <span className="sr-only">{item.date} · {item.rating}/5</span>
                </li>)}
              </ol>
            </figure>
          </section>
        )}
        {filtered.map(review => <ReviewCard key={review.id} review={review} />)}
      </>
    )}
  </section>
}
