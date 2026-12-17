import type { TexasLocation } from '../types/hail'
import { dayBounds, isSearchDate } from '../utils/dateUtils'
import { parseHailReports, summarizeReports } from '../utils/hailReportParser'

const API = 'https://api.weather.gov/products'
const OFFICES = 'KAMA,KBRO,KCRP,KEPZ,KEWX,KFWD,KHGX,KLCH,KLUB,KMAF,KOUN,KSHV,KSJT'
const LIMIT = 500

async function readProduct(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok || response.status === 206) throw new Error('Incomplete NWS response')
  return response.json()
}

async function listProducts(start: number, end: number, signal: AbortSignal): Promise<string[]> {
  const params = new URLSearchParams({
    type: 'LSR',
    office: OFFICES,
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
    limit: String(LIMIT),
  })
  const response = await readProduct(API + '?' + params, signal)
  const products = response?.['@graph']
  if (!Array.isArray(products)) throw new Error('Invalid NWS product index')

  if (products.length >= LIMIT) {
    if (end - start <= 60_000) throw new Error('Truncated NWS product index')
    const middle = Math.floor((start + end) / 2)
    return [...await listProducts(start, middle, signal), ...await listProducts(middle, end, signal)]
  }
  return products.map((product) => {
    if (typeof product?.id !== 'string' || !/^[\w-]+$/.test(product.id)) {
      throw new Error('Invalid NWS product identifier')
    }
    return product.id
  })
}

export async function checkHail(location: TexasLocation, date: string) {
  if (!isSearchDate(date, location.timeZone)) throw new Error('Unsupported search date')
  const now = Date.now()
  const bounds = dayBounds(date, location.timeZone)
  const signal = AbortSignal.timeout(30_000)
  // Later bulletins may contain delayed reports for the selected event date.
  const products = [...new Set(await listProducts(bounds.start, now, signal))]
  const reports = []
  for (let index = 0; index < products.length; index += 6) {
    const batch = await Promise.all(products.slice(index, index + 6).map(async (id) => {
      const product = await readProduct(API + '/' + id, signal)
      if (typeof product?.productText !== 'string') throw new Error('Missing NWS bulletin')
      return parseHailReports(product.productText)
    }))
    reports.push(...batch.flat())
  }

  return {
    summary: summarizeReports(reports, location, bounds),
    ongoing: now < bounds.end,
  }
}
