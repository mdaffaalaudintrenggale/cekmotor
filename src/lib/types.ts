export type PartCategory =
  | 'mesin'
  | 'cvt'
  | 'rem'
  | 'ban'
  | 'listrik'
  | 'kaki'
  | 'lainnya'

export type MotorType = 'matic' | 'bebek' | 'sport' | 'lainnya'

export type PartStatus = 'ok' | 'soon' | 'overdue'

export interface Motorcycle {
  id: string
  brand: string
  model: string
  type: MotorType
  year: number
  plate: string
  color: string
  odometer: number
  createdAt: string
}

export interface Part {
  id: string
  motorId: string
  name: string
  category: PartCategory
  intervalKm: number
  intervalMonths: number | null
  lastServiceKm: number
  lastServiceDate: string
  note?: string
}

export interface ServiceItem {
  name: string
  partId?: string
}

export interface ServiceRecord {
  id: string
  motorId: string
  date: string
  odometer: number
  place: string
  cost: number
  items: ServiceItem[]
  note?: string
}

export interface FuelLog {
  id: string
  motorId: string
  date: string
  odometer: number
  liters: number
  cost: number
  note?: string
}

export type LatLng = [number, number]

export type DocumentKind = 'stnk' | 'pajak' | 'plat' | 'asuransi' | 'sim' | 'lainnya'

export interface DocumentReminder {
  id: string
  /** null berarti berlaku untuk semua motor / pribadi (mis. SIM). */
  motorId: string | null
  kind: DocumentKind
  name: string
  number?: string
  expiryDate: string
  note?: string
}

export type DocumentStatus = 'ok' | 'soon' | 'expired'

export interface DocumentStats {
  doc: DocumentReminder
  daysLeft: number
  status: DocumentStatus
}

export interface Trip {
  id: string
  motorId: string
  startedAt: string
  endedAt: string
  distanceKm: number
  durationSec: number
  avgSpeed: number
  maxSpeed: number
  route: LatLng[]
}

export interface Settings {
  notifications: boolean
  lastNotified: string | null
}

export interface AppData {
  version: number
  motorcycles: Motorcycle[]
  activeMotorId: string | null
  parts: Part[]
  services: ServiceRecord[]
  fuelLogs: FuelLog[]
  documents: DocumentReminder[]
  trips: Trip[]
  settings: Settings
}

export interface PartStats {
  part: Part
  motor: Motorcycle
  usedKm: number
  remainingKm: number
  progress: number
  kmProgress: number
  monthProgress: number
  monthsUsed: number
  status: PartStatus
  dueReason: 'km' | 'bulan' | null
}
