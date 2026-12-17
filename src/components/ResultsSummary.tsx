import type { SearchResult } from '../types/hail'
import { SEARCH_RADIUS_MILES } from '../utils/geoUtils'

export function ResultsSummary({ result }: { result: SearchResult }) {
  const complete = result.status === 'complete' ? result : null
  const summary = complete?.summary
  return (
    <section className={result.status === 'idle' ? 'search-status' : 'search-status has-status'}
      aria-label="Search results" aria-live="polite" aria-atomic="true">
      {result.status === 'loading' && <p className="status-message">Checking nearby hail reports…</p>}
      {result.status === 'error' && (
        <p className="status-message">Weather reports are temporarily unavailable. Please try again later.</p>
      )}
      {complete && (
        <>
          <div className="result-heading">
            <span className="icon hail-icon" aria-hidden="true" />
            <div>
              <h2>{summary ? 'Hail was reported nearby.' : complete.ongoing
                ? 'Today’s reports are still coming in.' : 'No nearby hail reports were found.'}</h2>
              <p>Within {SEARCH_RADIUS_MILES} miles of {complete.location.name}, TX</p>
            </div>
          </div>
          {summary ? (
            <>
              <dl className="result-stats">
                <div><dt>Hail reports</dt><dd>{summary.count} {summary.count === 1 ? 'report' : 'reports'}</dd></div>
                <div><dt>Largest reported hail</dt><dd>{summary.largestInches === null ? 'Unavailable' : summary.largestInches + ' in'}</dd></div>
                <div><dt>Nearest report</dt><dd>{summary.nearestMiles.toFixed(1)} mi</dd></div>
              </dl>
              {complete.ongoing && <p className="result-note">More reports may arrive for today.</p>}
              <p className="result-note">Nearby hail reports do not confirm damage to your property.</p>
            </>
          ) : (
            <p className="result-note">{complete.ongoing ? 'Check again later for this date.'
              : 'This does not necessarily mean hail did not occur.'}</p>
          )}
        </>
      )}
    </section>
  )
}
