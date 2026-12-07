import type { FuelLog, LatLng, Motorcycle, Part, PartStats, PartStatus } from './types'

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatKm(value: number): string {
  if (value >= 1000) {
    const rounded = Math.round(value / 100) / 10
    return `${formatNumber(rounded, rounded % 1 === 0 ? 0 : 1)} rb km`
  }
  return `${formatNumber(value, value % 1 === 0 ? 0 : 1)} km`
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${formatNumber(km, km < 10 ? 1 : 0)} km`
}

export function formatIDR(value: number): string {
  return `Rp ${formatNumber(value)}`
}

export function toISODate(date: Date = new Date()): string {
  const tz = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return tz.toISOString().slice(0, 10)
}

export function parseDate(value: string): Date {
  const d = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(d.getTime()) ? new Date(value) : d
}

export function formatDate(value: string, opts: 'short' | 'long' = 'short'): string {
  const date = parseDate(value)
  if (opts === 'short') {
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
  }
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function formatDateTime(value: string): string {
  const date = new Date(value)
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function relativeTime(value: string): string {
  const then = new Date(value).getTime()
  const diff = Date.now() - then
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Baru saja'
  if (mins < 60) return `${mins} menit lalu`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} jam lalu`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Kemarin'
  if (days < 30) return `${days} hari lalu`
  return formatDate(value)
}

export function monthsBetween(from: string | Date, to: Date = new Date()): number {
  const start = typeof from === 'string' ? parseDate(from) : from
  const months =
    (to.getFullYear() - start.getFullYear()) * 12 + (to.getMonth() - start.getMonth())
  const dayAdj = to.getDate() >= start.getDate() ? 0 : -1
  return Math.max(0, months + dayAdj)
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}j ${m}m`
  return `${m}m ${String(sec).padStart(2, '0')}s`
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

export function haversine(a: LatLng, b: LatLng): number {
  const R = 6371
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b[0] - a[0])
  const dLon = toRad(b[1] - a[1])
  const lat1 = toRad(a[0])
  const lat2 = toRad(b[0])
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function getPartStats(part: Part, motor: Motorcycle): PartStats {
  const usedKm = Math.max(0, motor.odometer - part.lastServiceKm)
  const kmProgress = part.intervalKm > 0 ? usedKm / part.intervalKm : 0
  const monthsUsed = monthsBetween(part.lastServiceDate)
  const monthProgress =
    part.intervalMonths && part.intervalMonths > 0 ? monthsUsed / part.intervalMonths : 0
  const progress = Math.max(kmProgress, monthProgress)
  const remainingKm = part.intervalKm - usedKm

  let status: PartStatus = 'ok'
  if (kmProgress >= 1 || monthProgress >= 1) status = 'overdue'
  else if (kmProgress >= 0.8 || monthProgress >= 0.85) status = 'soon'

  const dueReason: PartStats['dueReason'] =
    monthProgress >= kmProgress && monthProgress > 0 ? 'bulan' : kmProgress > 0 ? 'km' : null

  return {
    part,
    motor,
    usedKm,
    remainingKm,
    progress,
    kmProgress,
    monthProgress,
    monthsUsed,
    status,
    dueReason,
  }
}

export function partRemainingLabel(stats: PartStats): string {
  const { part, remainingKm, monthsUsed } = stats
  const monthLeft = part.intervalMonths ? part.intervalMonths - monthsUsed : null

  if (stats.status === 'overdue') {
    if (stats.dueReason === 'bulan' && monthLeft !== null && monthLeft <= 0) {
      if (monthLeft === 0) return 'Jadwal ganti tiba'
      return `Lewat ${Math.abs(monthLeft)} bulan`
    }
    return `Lewat ${formatNumber(Math.abs(Math.min(0, remainingKm)))} km`
  }

  if (stats.dueReason === 'bulan' && monthLeft !== null) {
    return monthLeft <= 1 ? 'Ganti bulan ini' : `Sisa ${monthLeft} bulan`
  }

  if (remainingKm <= 0) {
    return `Lewat ${formatNumber(Math.abs(remainingKm))} km`
  }

  return `Sisa ${formatNumber(remainingKm)} km`
}

export function healthScore(stats: PartStats[]): number {
  if (stats.length === 0) return 100
  let penalty = 0
  for (const s of stats) {
    if (s.status === 'overdue') penalty += 12
    else if (s.status === 'soon') penalty += 4
    else if (s.progress >= 0.6) penalty += 1
  }
  return clamp(Math.round(100 - penalty / Math.max(1, stats.length / 9)), 12, 100)
}

export function healthLabel(score: number): { label: string; color: string } {
  if (score >= 88) return { label: 'Prima', color: '#3DDC97' }
  if (score >= 70) return { label: 'Sehat', color: '#C8F751' }
  if (score >= 45) return { label: 'Perlu Perhatian', color: '#FFB84D' }
  return { label: 'Kritis', color: '#FF6B6B' }
}

export function motorTitle(motor: Motorcycle): string {
  return `${motor.brand} ${motor.model}`.trim()
}

export function downloadFile(
  filename: string,
  content: string,
  mime = 'application/json',
): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export interface FuelEntryStats {
  log: FuelLog
  segmentKm: number | null
  kmPerLiter: number | null
  costPerKm: number | null
}

export interface FuelSummary {
  entries: FuelEntryStats[]
  byId: Record<string, FuelEntryStats>
  count: number
  totalLiters: number
  totalCost: number
  distanceKm: number
  avgKmPerLiter: number | null
  costPerKm: number | null
}

/** Konsumsi dihitung dari jarak sejak pengisian sebelumnya dibagi liter pengisian ini. */
export function getFuelSummary(logs: FuelLog[]): FuelSummary {
  const sorted = [...logs].sort(
    (a, b) =>
      a.odometer - b.odometer ||
      new Date(a.date).getTime() - new Date(b.date).getTime(),
  )

  const entries: FuelEntryStats[] = []
  let totalLiters = 0
  let totalCost = 0

  sorted.forEach((log, index) => {
    const previous = index > 0 ? sorted[index - 1] : null
    const segmentKm = previous ? Math.max(0, log.odometer - previous.odometer) : null
    const kmPerLiter =
      segmentKm !== null && segmentKm > 0 && log.liters > 0
        ? segmentKm / log.liters
        : null
    const costPerKm =
      segmentKm !== null && segmentKm > 0 ? log.cost / segmentKm : null

    totalLiters += log.liters
    totalCost += log.cost
    entries.push({ log, segmentKm, kmPerLiter, costPerKm })
  })

  const distanceKm =
    sorted.length > 1
      ? Math.max(0, sorted[sorted.length - 1].odometer - sorted[0].odometer)
      : 0
  const measuredLiters = entries
    .slice(1)
    .reduce((sum, entry) => sum + entry.log.liters, 0)

  return {
    entries,
    byId: Object.fromEntries(entries.map((entry) => [entry.log.id, entry])),
    count: sorted.length,
    totalLiters,
    totalCost,
    distanceKm,
    avgKmPerLiter:
      distanceKm > 0 && measuredLiters > 0 ? distanceKm / measuredLiters : null,
    costPerKm: distanceKm > 0 ? totalCost / distanceKm : null,
  }
}

export function supportGeolocation(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator
}
