import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkHail } from '../src/services/weatherService'
import { dayBounds, isSearchDate } from '../src/utils/dateUtils'
import { parseHailReports, summarizeReports } from '../src/utils/hailReportParser'

const plano = { name: 'Plano', latitude: 33.0198, longitude: -96.6989 }
const bulletin = `
Preliminary Local Storm Report
National Weather Service Fort Worth TX
1230 AM CDT Mon Mar 9 2026

..TIME...   ...EVENT...      ...CITY LOCATION...     ...LAT.LON...
..DATE...   ....MAG....      ..COUNTY LOCATION..ST.. ...SOURCE....
            ..REMARKS..

1159 PM     Hail             1 N Plano              33.07N 96.70W
03/08/2026  E1.75 Inch       Collin            TX   Public

1159 PM     Hail             1 N Plano              33.07N 96.70W
03/08/2026  M1.75 in         Collin            TX   Public

1158 PM     Hail             2 N Plano              33.08N 96.71W
03/08/2026                   Collin            TX   Public

1200 AM     Hail             Plano                  33.02N 96.70W
03/09/2026  M3.00 in         Collin            TX   Public

1130 PM     Hail             Abilene                32.45N 99.73W
03/08/2026  M5.00 in         Taylor            TX   Public

$$
`

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Texas calendar dates', () => {
  it('uses the selected city’s time zone and handles daylight saving', () => {
    expect(dayBounds('2026-03-08')).toEqual({
      start: Date.parse('2026-03-08T06:00:00Z'),
      end: Date.parse('2026-03-09T05:00:00Z'),
    })
    const mountain = dayBounds('2026-11-01', 'America/Denver')
    expect(mountain.start).toBe(Date.parse('2026-11-01T06:00:00Z'))
    expect(mountain.end - mountain.start).toBe(25 * 3_600_000)
  })

  it('accepts seven dates and rejects future or invalid dates', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-09T05:30:00Z'))
    expect(isSearchDate('2026-03-03')).toBe(true)
    expect(isSearchDate('2026-03-02')).toBe(false)
    expect(isSearchDate('2026-03-09')).toBe(true)
    expect(isSearchDate('2026-03-09', 'America/Denver')).toBe(false)
    expect(isSearchDate('2026-02-30')).toBe(false)
  })
})

describe('hail reports', () => {
  it('summarizes unique nearby events on the selected local date', () => {
    const reports = parseHailReports(bulletin)
    expect(reports).toHaveLength(5)
    expect(reports[0].occurredAt).toBe(Date.parse('2026-03-09T04:59:00Z'))
    expect(reports[2].sizeInches).toBeNull()
    const result = summarizeReports(reports, plano, dayBounds('2026-03-08'))
    expect(result?.count).toBe(2)
    expect(result?.largestInches).toBe(1.75)
    expect(result?.nearestMiles).toBeCloseTo(3.47, 1)
  })

  it('applies standard time to an event issued after the DST switch', () => {
    const previousDay = bulletin.replaceAll('03/08/2026', '03/07/2026')
    expect(parseHailReports(previousDay)[0].occurredAt).toBe(Date.parse('2026-03-08T05:59:00Z'))
  })

  it('rejects incomplete bulletins', () => {
    expect(() => parseHailReports(bulletin.replace('33.07N 96.70W', ''))).toThrow()
    expect(() => parseHailReports(bulletin.replace('$$', ''))).toThrow()
  })
})

describe('NWS requests', () => {
  it('returns an empty result only after a successful complete query', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-09T16:00:00Z'))
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ '@graph': [] })))
    await expect(checkHail(plano, '2026-03-08')).resolves.toEqual({ summary: null, ongoing: false })
    await expect(checkHail(plano, '2026-03-09')).resolves.toEqual({ summary: null, ongoing: true })
  })

  it('rejects partial data when one bulletin fails', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-09T16:00:00Z'))
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ '@graph': [{ id: 'ok' }, { id: 'missing' }] }))
      .mockResolvedValueOnce(Response.json({ productText: bulletin }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetch)
    await expect(checkHail(plano, '2026-03-08')).rejects.toThrow('NWS response')
  })
})
