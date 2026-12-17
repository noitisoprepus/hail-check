export interface Coordinates {
  latitude: number
  longitude: number
}

export interface TexasLocation extends Coordinates {
  name: string
  timeZone?: string
}

export interface HailReport extends Coordinates {
  occurredAt: number
  sizeInches: number | null
}

export interface HailSummary {
  count: number
  largestInches: number | null
  nearestMiles: number
}

export type SearchResult =
  | { status: 'idle' | 'loading' | 'error' }
  | { status: 'complete'; location: TexasLocation; summary: HailSummary | null; ongoing: boolean }
