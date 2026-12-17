import { useState, type FormEvent } from 'react'
import texasLocations from '../data/texasLocations.json'
import type { TexasLocation } from '../types/hail'
import { isSearchDate, localDay, shiftDay } from '../utils/dateUtils'

interface SearchFormProps {
  loading: boolean
  onSearch: (location: TexasLocation, date: string) => void
  onChange: () => void
}

export function SearchForm({ loading, onSearch, onChange }: SearchFormProps) {
  const [city, setCity] = useState('Plano')
  const [date, setDate] = useState(() => shiftDay(localDay(), -1))
  const location = texasLocations.find(({ name }) => name === city)
  const today = localDay(location?.timeZone)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (location && !loading && isSearchDate(date, location.timeZone)) onSearch(location, date)
  }

  return (
    <form onSubmit={submit}>
      <fieldset disabled={loading}>
        <label htmlFor="location">Location</label>
        <div className="field">
          <span className="icon location-icon" aria-hidden="true" />
          <select
            id="location"
            name="location"
            value={city}
            required
            onChange={(event) => {
              setCity(event.currentTarget.value)
              onChange()
            }}
          >
            {texasLocations.map(({ name }) => <option key={name} value={name}>{name}, Texas</option>)}
          </select>
        </div>

        <label htmlFor="date">Date</label>
        <div className="field">
          <input
            id="date"
            name="date"
            type="date"
            value={date}
            min={shiftDay(today, -6)}
            max={today}
            aria-describedby="date-coverage"
            required
            onChange={(event) => {
              setDate(event.currentTarget.value)
              onChange()
            }}
          />
        </div>
        <p className="sr-only" id="date-coverage">Choose today or one of the previous six days.</p>
        <button className="check-button" type="submit">Hail Check</button>
      </fieldset>
    </form>
  )
}
