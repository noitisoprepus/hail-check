import type { HailReport, HailSummary, TexasLocation } from '../types/hail'
import { distanceMiles, SEARCH_RADIUS_MILES } from './geoUtils'

const offsets: Record<string, number> = { CDT: 5, CST: 6, MDT: 6, MST: 7 }

export function parseHailReports(bulletin: string): HailReport[] {
  const lines = bulletin.split(/\r?\n/)
  const zone = lines.find((line) => /^\s*\d{1,4}\s+[AP]M\s+[A-Z]{3}\s+\w{3}\s+/i.test(line))
    ?.trim().split(/\s+/)[2].toUpperCase()
  const offset = zone && offsets[zone]
  const heading = lines.findIndex((line) => line.includes('..REMARKS..'))
  if (!offset || heading < 0 || !lines.some((line) => line.trim() === '$$')) {
    throw new Error('Unrecognized or incomplete storm bulletin')
  }
  const timeZone = zone.startsWith('C') ? 'America/Chicago' : 'America/Denver'
  const officeClock = new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  })
  // Use the bulletin's offset to break ties during the repeated fall-back hour.
  const possibleOffsets = zone.endsWith('DT') ? [offset, offset + 1] : [offset, offset - 1]

  const reports: HailReport[] = []
  let hasEvent = false
  for (let index = heading + 1; index < lines.length; index++) {
    const line = lines[index]
    if (line.trim() === '&&' || line.trim() === '$$') break
    const time = /^\s*(\d{3,4})\s+([AP]M)\s+(.+)/i.exec(line)
    if (!time) continue
    hasEvent = true
    const [, digits, meridiem, event] = time
    if (!/^(?:marine )?hail\s{2,}/i.test(event)) continue

    const coordinates = /(\d{1,2}(?:\.\d+)?)\s*([NS])\s+(\d{1,3}(?:\.\d+)?)\s*([EW])\s*$/i.exec(line)
    const date = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(.*)/.exec(lines[index + 1] ?? '')
    if (!coordinates || !date) throw new Error('Incomplete hail report')

    const [, lat, ns, lon, ew] = coordinates
    const [, month, day, year, details] = date
    const hour = Number(digits.slice(0, -2))
    const minute = Number(digits.slice(-2))
    const latitude = Number(lat) * (ns.toUpperCase() === 'S' ? -1 : 1)
    const longitude = Number(lon) * (ew.toUpperCase() === 'W' ? -1 : 1)
    const calendarDay = new Date(Date.UTC(+year, +month - 1, +day))
    if (calendarDay.getUTCDate() !== +day || calendarDay.getUTCMonth() !== +month - 1 ||
        hour < 1 || hour > 12 || minute > 59 || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      throw new Error('Invalid hail report')
    }

    const localHour = hour % 12 + (meridiem.toUpperCase() === 'PM' ? 12 : 0)
    const wallTime = +calendarDay + (localHour * 60 + minute) * 60_000
    const expectedTime = [localHour, minute].map((unit) => String(unit).padStart(2, '0')).join(':')
    const occurredAt = possibleOffsets.map((hours) => wallTime + hours * 3_600_000)
      .find((instant) => officeClock.format(instant) === expectedTime)
    if (occurredAt === undefined) throw new Error('Invalid local event time')
    const magnitude = /^[MEU]?\s*(\d+(?:\.\d+)?|\.\d+)\s*(?:inches\b|inch\b|in\b|")/i.exec(details)
    const size = Number(magnitude?.[1])
    reports.push({ latitude, longitude, occurredAt, sizeInches: size > 0 ? size : null })
  }

  if (!hasEvent) throw new Error('Storm bulletin contains no recognizable event rows')
  return reports
}

export function summarizeReports(
  reports: HailReport[],
  location: TexasLocation,
  { start, end }: { start: number; end: number },
): HailSummary | null {
  const events = new Set<string>()
  let largestInches: number | null = null
  let nearestMiles = Infinity

  for (const report of reports) {
    if (report.occurredAt < start || report.occurredAt >= end) continue
    const distance = distanceMiles(location, report)
    if (distance > SEARCH_RADIUS_MILES) continue

    events.add([report.occurredAt, report.latitude, report.longitude].join(','))
    nearestMiles = Math.min(nearestMiles, distance)
    if (report.sizeInches !== null) largestInches = Math.max(largestInches ?? 0, report.sizeInches)
  }

  return events.size ? { count: events.size, largestInches, nearestMiles } : null
}
