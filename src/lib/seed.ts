import type { AppData } from './types'

/** Keadaan awal: kosong, tanpa motor atau sparepart contoh. */
export function createEmptyData(): AppData {
  return {
    version: 1,
    motorcycles: [],
    activeMotorId: null,
    parts: [],
    services: [],
    fuelLogs: [],
    documents: [],
    trips: [],
    settings: { notifications: false, lastNotified: null },
  }
}
