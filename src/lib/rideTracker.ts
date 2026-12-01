import { Capacitor, registerPlugin } from '@capacitor/core'
import type { LatLng } from './types'

export interface TrackerStatus {
  active: boolean
  pending: boolean
  startedAt: number
  endedAt: number
  distanceKm: number
  durationSec: number
  speedKmh: number
  maxSpeedKmh: number
  motorName: string
  hasFix: boolean
  lastLat: number
  lastLng: number
  accuracy: number
  pointCount: number
  points: LatLng[]
}

interface RideTrackerPlugin {
  start(options: { motorName: string }): Promise<TrackerStatus>
  stop(): Promise<TrackerStatus>
  status(options?: { from?: number }): Promise<TrackerStatus>
  addDistance(options: { km: number }): Promise<TrackerStatus>
  clear(): Promise<void>
  requestNotificationPermission(): Promise<void>
  requestIgnoreBatteryOptimizations(): Promise<void>
  openAppSettings(): Promise<void>
}

export const RideTracker = registerPlugin<RideTrackerPlugin>('RideTracker')

/** Perekaman latar belakang hanya ada di aplikasi Android, bukan di browser. */
export function hasNativeTracker(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}
