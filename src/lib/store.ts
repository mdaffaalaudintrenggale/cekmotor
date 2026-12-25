import { useSyncExternalStore } from 'react'
import { STORAGE_KEY, defaultPartsFor } from './constants'
import { createEmptyData } from './seed'
import type {
  AppData,
  DocumentKind,
  DocumentReminder,
  FuelLog,
  Motorcycle,
  MotorType,
  Part,
  PartCategory,
  ServiceItem,
  ServiceRecord,
  Trip,
} from './types'
import { toISODate, uid } from './utils'

let state: AppData = loadInitialState()
const listeners = new Set<() => void>()

function isAppData(value: unknown): value is AppData {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<AppData>
  return (
    Array.isArray(v.motorcycles) &&
    Array.isArray(v.parts) &&
    Array.isArray(v.services) &&
    Array.isArray(v.trips)
  )
}

function loadInitialState(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (isAppData(parsed)) {
        return {
          ...parsed,
          fuelLogs: Array.isArray((parsed as Partial<AppData>).fuelLogs)
            ? ((parsed as Partial<AppData>).fuelLogs as FuelLog[])
            : [],
          documents: Array.isArray((parsed as Partial<AppData>).documents)
            ? ((parsed as Partial<AppData>).documents as DocumentReminder[])
            : [],
          activeMotorId:
            parsed.activeMotorId ??
            (parsed.motorcycles.length > 0 ? parsed.motorcycles[0].id : null),
          settings: parsed.settings ?? { notifications: false, lastNotified: null },
        }
      }
    }
  } catch {
    // penyimpanan rusak: mulai dari kosong
  }
  return createEmptyData()
}

function persist(next: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // storage full / private mode, keep in-memory state only
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setState(updater: (prev: AppData) => AppData): void {
  state = updater(state)
  persist(state)
  listeners.forEach((listener) => listener())
}

export function useAppData(): AppData {
  return useSyncExternalStore(subscribe, () => state)
}

export function useActiveMotor(): Motorcycle | null {
  const data = useAppData()
  return data.motorcycles.find((m) => m.id === data.activeMotorId) ?? null
}

function touchMotorOdometer(motor: Motorcycle, odometer: number): Motorcycle {
  return { ...motor, odometer: Math.max(motor.odometer, Math.round(odometer)) }
}

export const actions = {
  addMotorcycle(input: {
    brand: string
    model: string
    type: MotorType
    year: number
    plate: string
    color: string
    odometer: number
    useDefaultParts: boolean
  }): string {
    const motorId = uid()
    const motor: Motorcycle = {
      id: motorId,
      brand: input.brand.trim(),
      model: input.model.trim(),
      type: input.type,
      year: input.year,
      plate: input.plate.trim().toUpperCase(),
      color: input.color.trim(),
      odometer: Math.max(0, Math.round(input.odometer)),
      createdAt: new Date().toISOString(),
    }

    const parts: Part[] = input.useDefaultParts
      ? defaultPartsFor(input.type).map((tpl) => ({
          id: uid(),
          motorId,
          name: tpl.name,
          category: tpl.category,
          intervalKm: tpl.intervalKm,
          intervalMonths: tpl.intervalMonths,
          lastServiceKm: motor.odometer,
          lastServiceDate: toISODate(),
        }))
      : []

    setState((prev) => ({
      ...prev,
      motorcycles: [...prev.motorcycles, motor],
      activeMotorId: motorId,
      parts: [...prev.parts, ...parts],
    }))
    return motorId
  },

  updateMotorcycle(id: string, patch: Partial<Motorcycle>): void {
    setState((prev) => ({
      ...prev,
      motorcycles: prev.motorcycles.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }))
  },

  deleteMotorcycle(id: string): void {
    setState((prev) => {
      const motorcycles = prev.motorcycles.filter((m) => m.id !== id)
      return {
        ...prev,
        motorcycles,
        parts: prev.parts.filter((p) => p.motorId !== id),
        services: prev.services.filter((s) => s.motorId !== id),
        fuelLogs: prev.fuelLogs.filter((log) => log.motorId !== id),
        documents: prev.documents.filter((doc) => doc.motorId !== id),
        trips: prev.trips.filter((t) => t.motorId !== id),
        activeMotorId:
          prev.activeMotorId === id ? (motorcycles[0]?.id ?? null) : prev.activeMotorId,
      }
    })
  },

  setActiveMotor(id: string): void {
    setState((prev) => ({ ...prev, activeMotorId: id }))
  },

  setOdometer(motorId: string, odometer: number): void {
    setState((prev) => ({
      ...prev,
      motorcycles: prev.motorcycles.map((m) =>
        m.id === motorId ? { ...m, odometer: Math.max(0, Math.round(odometer)) } : m,
      ),
    }))
  },

  addOdometer(motorId: string, deltaKm: number): void {
    setState((prev) => ({
      ...prev,
      motorcycles: prev.motorcycles.map((m) =>
        m.id === motorId
          ? { ...m, odometer: Math.max(0, Math.round(m.odometer + deltaKm)) }
          : m,
      ),
    }))
  },

  addPart(input: {
    motorId: string
    name: string
    category: PartCategory
    intervalKm: number
    intervalMonths: number | null
    lastServiceKm: number
    lastServiceDate: string
    note?: string
  }): void {
    const part: Part = {
      id: uid(),
      motorId: input.motorId,
      name: input.name.trim(),
      category: input.category,
      intervalKm: Math.max(1, Math.round(input.intervalKm)),
      intervalMonths: input.intervalMonths && input.intervalMonths > 0 ? input.intervalMonths : null,
      lastServiceKm: Math.max(0, Math.round(input.lastServiceKm)),
      lastServiceDate: input.lastServiceDate,
      note: input.note,
    }
    setState((prev) => ({ ...prev, parts: [...prev.parts, part] }))
  },

  updatePart(id: string, patch: Partial<Part>): void {
    setState((prev) => ({
      ...prev,
      parts: prev.parts.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }))
  },

  deletePart(id: string): void {
    setState((prev) => ({ ...prev, parts: prev.parts.filter((p) => p.id !== id) }))
  },

  addService(input: {
    motorId: string
    date: string
    odometer: number
    place: string
    cost: number
    items: ServiceItem[]
    note?: string
  }): void {
    const record: ServiceRecord = {
      id: uid(),
      motorId: input.motorId,
      date: input.date,
      odometer: Math.max(0, Math.round(input.odometer)),
      place: input.place.trim(),
      cost: Math.max(0, Math.round(input.cost)),
      items: input.items,
      note: input.note?.trim() || undefined,
    }

    setState((prev) => ({
      ...prev,
      services: [record, ...prev.services],
      parts: prev.parts.map((part) => {
        if (part.motorId !== input.motorId) return part
        const replaced = input.items.some(
          (item) => item.partId === part.id || item.name.toLowerCase() === part.name.toLowerCase(),
        )
        if (!replaced) return part
        return {
          ...part,
          lastServiceKm: record.odometer,
          lastServiceDate: record.date,
        }
      }),
      motorcycles: prev.motorcycles.map((m) =>
        m.id === input.motorId && record.odometer > m.odometer
          ? touchMotorOdometer(m, record.odometer)
          : m,
      ),
    }))
  },

  deleteService(id: string): void {
    setState((prev) => ({ ...prev, services: prev.services.filter((s) => s.id !== id) }))
  },

  addFuelLog(input: {
    motorId: string
    date: string
    odometer: number
    liters: number
    cost: number
    note?: string
  }): void {
    const log: FuelLog = {
      id: uid(),
      motorId: input.motorId,
      date: input.date,
      odometer: Math.max(0, Math.round(input.odometer)),
      liters: Math.max(0, Math.round(input.liters * 100) / 100),
      cost: Math.max(0, Math.round(input.cost)),
      note: input.note?.trim() || undefined,
    }

    setState((prev) => ({
      ...prev,
      fuelLogs: [log, ...prev.fuelLogs],
      motorcycles: prev.motorcycles.map((motor) =>
        motor.id === input.motorId ? touchMotorOdometer(motor, log.odometer) : motor,
      ),
    }))
  },

  deleteFuelLog(id: string): void {
    setState((prev) => ({ ...prev, fuelLogs: prev.fuelLogs.filter((log) => log.id !== id) }))
  },

  addDocument(input: {
    motorId: string | null
    kind: DocumentKind
    name: string
    number?: string
    expiryDate: string
    note?: string
  }): void {
    const doc: DocumentReminder = {
      id: uid(),
      motorId: input.motorId,
      kind: input.kind,
      name: input.name.trim(),
      number: input.number?.trim() || undefined,
      expiryDate: input.expiryDate,
      note: input.note?.trim() || undefined,
    }
    setState((prev) => ({ ...prev, documents: [...prev.documents, doc] }))
  },

  updateDocument(id: string, patch: Partial<DocumentReminder>): void {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((doc) =>
        doc.id === id
          ? {
              ...doc,
              ...patch,
              name: patch.name !== undefined ? patch.name.trim() : doc.name,
              number:
                patch.number !== undefined ? patch.number.trim() || undefined : doc.number,
              note: patch.note !== undefined ? patch.note.trim() || undefined : doc.note,
            }
          : doc,
      ),
    }))
  },

  deleteDocument(id: string): void {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((doc) => doc.id !== id),
    }))
  },

  addTrip(input: {
    motorId: string
    startedAt: string
    endedAt: string
    distanceKm: number
    durationSec: number
    avgSpeed: number
    maxSpeed: number
    route: [number, number][]
  }): void {
    const distanceKm = Math.max(0, Math.round(input.distanceKm * 100) / 100)
    const trip: Trip = {
      id: uid(),
      motorId: input.motorId,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      distanceKm,
      durationSec: Math.round(input.durationSec),
      avgSpeed: Math.round(input.avgSpeed * 10) / 10,
      maxSpeed: Math.round(input.maxSpeed * 10) / 10,
      route: input.route,
    }

    setState((prev) => ({
      ...prev,
      trips: [trip, ...prev.trips],
      motorcycles: prev.motorcycles.map((m) =>
        m.id === input.motorId ? { ...m, odometer: Math.round(m.odometer + distanceKm) } : m,
      ),
    }))
  },

  deleteTrip(id: string): void {
    setState((prev) => ({ ...prev, trips: prev.trips.filter((t) => t.id !== id) }))
  },

  setNotifications(enabled: boolean): void {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, notifications: enabled },
    }))
  },

  markNotified(): void {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastNotified: new Date().toISOString() },
    }))
  },

  importData(data: unknown): boolean {
    if (!isAppData(data)) return false
    const incoming = data as AppData
    setState(() => ({
      ...createEmptyData(),
      ...incoming,
      fuelLogs: Array.isArray(incoming.fuelLogs) ? incoming.fuelLogs : [],
      documents: Array.isArray(incoming.documents)
        ? incoming.documents.map((doc) => ({
            ...doc,
            motorId: doc.motorId ?? null,
          }))
        : [],
      version: 1,
      activeMotorId:
        incoming.activeMotorId ?? (incoming.motorcycles[0]?.id ?? null),
      settings: incoming.settings ?? { notifications: false, lastNotified: null },
    }))
    return true
  },

  clearAll(): void {
    setState(() => createEmptyData())
  },
}
