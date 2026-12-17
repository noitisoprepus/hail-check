export const CENTRAL_TIME = 'America/Chicago'

const isoDay = (date: Date) => date.toISOString().slice(0, 10)

export function localDay(timeZone = CENTRAL_TIME, instant = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(instant)
}

export function shiftDay(date: string, days: number): string {
  const instant = new Date(date + 'T00:00:00Z')
  instant.setUTCDate(instant.getUTCDate() + days)
  return isoDay(instant)
}

export function dayBounds(date: string, timeZone = CENTRAL_TIME) {
  const clock = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', hourCycle: 'h23' })
  const midnight = (day: string) => {
    const utcMidnight = Date.parse(day + 'T00:00:00Z')
    // UTC midnight precedes both Texas time zones' daylight-saving transitions.
    const offsetHours = 24 - Number(clock.format(utcMidnight))
    return utcMidnight + offsetHours * 3_600_000
  }
  return { start: midnight(date), end: midnight(shiftDay(date, 1)) }
}

export function isSearchDate(date: string, timeZone?: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < shiftDay(localDay(timeZone), -6) || date > localDay(timeZone)) {
    return false
  }
  const parsed = new Date(date + 'T00:00:00Z')
  return Number.isFinite(+parsed) && isoDay(parsed) === date
}
