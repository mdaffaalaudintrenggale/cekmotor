import { APP_NAME, APP_VERSION } from './constants'
import type { Motorcycle, Trip } from './types'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function isoOrNull(value: string): string | null {
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

function fileSlug(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'trip'
}

export function tripGpxFilename(trip: Trip): string {
  const date = new Date(trip.startedAt)
  const stamp = Number.isNaN(date.getTime())
    ? trip.id.slice(0, 8)
    : date.toLocaleDateString('en-CA')
  return `ceksepedah-trip-${stamp}-${fileSlug(trip.id).slice(0, 8)}.gpx`
}

/** Membuat trek GPX 1.1 dari titik rute perjalanan. Waktu titik diinterpolasi merata. */
export function buildTripGpx(trip: Trip, motor?: Motorcycle | null): string {
  const startMs = new Date(trip.startedAt).getTime()
  const endMs = new Date(trip.endedAt).getTime()
  const hasRange = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs
  const durationMs = hasRange ? endMs - startMs : 0
  const count = trip.route.length
  const motorName = motor ? `${motor.brand} ${motor.model}`.trim() : ''
  const title = motorName
    ? `Perjalanan ${motorName}`
    : `Perjalanan ${APP_NAME}`

  const points = trip.route
    .map(([lat, lng], index) => {
      const ratio = count > 1 ? index / (count - 1) : 0
      const time = hasRange ? new Date(startMs + durationMs * ratio).toISOString() : null
      const timeTag = time ? `\n        <time>${time}</time>` : ''
      return `      <trkpt lat="${lat.toFixed(6)}" lon="${lng.toFixed(6)}">${timeTag}\n      </trkpt>`
    })
    .join('\n')

  const metadataTime = isoOrNull(trip.startedAt)
  const metadataTimeTag = metadataTime ? `\n    <time>${metadataTime}</time>` : ''
  const desc = `${trip.distanceKm.toFixed(2)} km · ${Math.round(trip.durationSec)} detik${motorName ? ` · ${motorName}` : ''}`

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="${escapeXml(`${APP_NAME} ${APP_VERSION}`)}" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
  <metadata>
    <name>${escapeXml(title)}</name>
    <desc>${escapeXml(desc)}</desc>${metadataTimeTag}
  </metadata>
  <trk>
    <name>${escapeXml(title)}</name>
    <type>motorcycle</type>
    <trkseg>
${points}
    </trkseg>
  </trk>
</gpx>
`
}
