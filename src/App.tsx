import { useState } from 'react'
import { InspectionCTA } from './components/InspectionCTA'
import { ResultsSummary } from './components/ResultsSummary'
import { SearchForm } from './components/SearchForm'
import { checkHail } from './services/weatherService'
import type { SearchResult, TexasLocation } from './types/hail'
import './App.css'

export default function App() {
  const [result, setResult] = useState<SearchResult>({ status: 'idle' })

  async function search(location: TexasLocation, date: string) {
    setResult({ status: 'loading' })
    try {
      setResult({ status: 'complete', location, ...await checkHail(location, date) })
    } catch {
      setResult({ status: 'error' })
    }
  }

  return (
    <div className="page">
      <header className="brand" aria-label="MayerRoof">
        <img src={import.meta.env.BASE_URL + 'images/mayer-logo-white.png'} width="199" height="48" alt="Mayer" />
      </header>
      <main>
        <div className="intro">
          <h1>Was hail reported <span>near your home?</span></h1>
          <p>Check public hail reports near your Texas location.</p>
        </div>
        <div className="search-card">
          <SearchForm loading={result.status === 'loading'} onSearch={search}
            onChange={() => setResult({ status: 'idle' })} />
          <ResultsSummary result={result} />
        </div>
        <InspectionCTA />
      </main>
      <footer>Weather data provided by the <a href="https://www.weather.gov/">National Weather Service</a>.</footer>
    </div>
  )
}
