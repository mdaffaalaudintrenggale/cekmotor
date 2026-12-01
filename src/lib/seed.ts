import type { AppData, MotorType, Part, PartCategory, ServiceRecord, Trip } from './types'
import { toISODate } from './utils'

function daysAgo(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return toISODate(d)
}

function monthsAgo(months: number): string {
  const d = new Date()
  d.setMonth(d.getMonth() - months)
  return toISODate(d)
}

function buildPart(
  motorId: string,
  name: string,
  category: PartCategory,
  intervalKm: number,
  intervalMonths: number | null,
  lastServiceKm: number,
  lastServiceDate: string,
): Part {
  return {
    id: `seed-part-${motorId}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    motorId,
    name,
    category,
    intervalKm,
    intervalMonths,
    lastServiceKm,
    lastServiceDate,
  }
}

export function createSeedData(): AppData {
  const varioId = 'seed-motor-vario'
  const beatId = 'seed-motor-beat'

  const varioParts: Part[] = [
    buildPart(varioId, 'Oli Mesin', 'mesin', 3000, 3, 15600, monthsAgo(2)),
    buildPart(varioId, 'Oli Gardan', 'mesin', 8000, 6, 11000, monthsAgo(5)),
    buildPart(varioId, 'Filter Udara', 'mesin', 12000, 12, 9000, monthsAgo(9)),
    buildPart(varioId, 'Busi', 'mesin', 10000, 12, 10000, monthsAgo(11)),
    buildPart(varioId, 'Kampas Rem Depan', 'rem', 18000, 18, 6000, monthsAgo(14)),
    buildPart(varioId, 'Kampas Rem Belakang', 'rem', 14000, 15, 7000, monthsAgo(13)),
    buildPart(varioId, 'V-Belt CVT', 'cvt', 24000, 24, 0, monthsAgo(20)),
    buildPart(varioId, 'Roller CVT', 'cvt', 20000, 20, 4000, monthsAgo(20)),
    buildPart(varioId, 'Ban Depan', 'ban', 24000, 36, 12000, monthsAgo(30)),
    buildPart(varioId, 'Ban Belakang', 'ban', 18000, 30, 0, monthsAgo(30)),
    buildPart(varioId, 'Aki', 'listrik', 30000, 24, 0, monthsAgo(22)),
  ]

  const beatParts: Part[] = [
    buildPart(beatId, 'Oli Mesin', 'mesin', 3000, 3, 31000, monthsAgo(4)),
    buildPart(beatId, 'Filter Udara', 'mesin', 12000, 12, 24000, monthsAgo(6)),
    buildPart(beatId, 'Busi', 'mesin', 10000, 12, 25000, monthsAgo(10)),
    buildPart(beatId, 'Kampas Rem Depan', 'rem', 18000, 18, 16000, monthsAgo(15)),
    buildPart(beatId, 'Rantai & Gir', 'kaki', 20000, 24, 12000, monthsAgo(22)),
    buildPart(beatId, 'Ban Belakang', 'ban', 18000, 30, 18000, monthsAgo(24)),
    buildPart(beatId, 'Aki', 'listrik', 30000, 24, 0, monthsAgo(23)),
  ]

  const services: ServiceRecord[] = [
    {
      id: 'seed-service-1',
      motorId: varioId,
      date: daysAgo(62),
      odometer: 16000,
      place: 'AHASS Cibubur',
      cost: 185000,
      items: [{ name: 'Oli Mesin' }, { name: 'Jasa servis' }],
      note: 'Servis rutin 16.000 km, motor terasa lebih halus.',
    },
    {
      id: 'seed-service-2',
      motorId: varioId,
      date: daysAgo(122),
      odometer: 14800,
      place: 'Bengkel Jaya Motor',
      cost: 95000,
      items: [{ name: 'Oli Mesin' }],
    },
    {
      id: 'seed-service-3',
      motorId: varioId,
      date: daysAgo(214),
      odometer: 13200,
      place: 'AHASS Cibubur',
      cost: 275000,
      items: [{ name: 'Servis CVT' }, { name: 'Bersih karburator' }],
      note: 'Pembersihan CVT dan pengecekan rem.',
    },
    {
      id: 'seed-service-4',
      motorId: beatId,
      date: daysAgo(41),
      odometer: 33500,
      place: 'Bengkel Pak Slamet',
      cost: 120000,
      items: [{ name: 'Oli Mesin' }, { name: 'Kampas Rem Depan' }],
    },
  ]

  const trips: Trip[] = [
    {
      id: 'seed-trip-1',
      motorId: varioId,
      startedAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
      endedAt: new Date(Date.now() - 1000 * 60 * 60 * 25.4).toISOString(),
      distanceKm: 12.4,
      durationSec: 2140,
      avgSpeed: 20.9,
      maxSpeed: 54,
      route: [
        [-6.2925, 106.8799],
        [-6.2861, 106.8683],
        [-6.2798, 106.8567],
        [-6.2723, 106.8441],
        [-6.2655, 106.8322],
        [-6.2587, 106.8211],
        [-6.2514, 106.8103],
        [-6.2451, 106.8024],
      ],
    },
    {
      id: 'seed-trip-2',
      motorId: varioId,
      startedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
      endedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5 + 1000 * 60 * 23).toISOString(),
      distanceKm: 7.8,
      durationSec: 1380,
      avgSpeed: 20.3,
      maxSpeed: 46,
      route: [
        [-6.2612, 106.8132],
        [-6.2689, 106.8208],
        [-6.2762, 106.8281],
        [-6.2824, 106.8364],
        [-6.2877, 106.8449],
      ],
    },
  ]

  return {
    version: 1,
    motorcycles: [
      {
        id: varioId,
        brand: 'Honda',
        model: 'Vario 160 CBS',
        type: 'matic',
        year: 2023,
        plate: 'B 1234 VRO',
        color: 'Hitam Doff',
        odometer: 18420,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 420).toISOString(),
      },
      {
        id: beatId,
        brand: 'Honda',
        model: 'Beat Street',
        type: 'matic',
        year: 2021,
        plate: 'D 5678 ABC',
        color: 'Putih',
        odometer: 34210,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 900).toISOString(),
      },
    ],
    activeMotorId: varioId,
    parts: [...varioParts, ...beatParts],
    services,
    trips,
    settings: { notifications: false, lastNotified: null },
  }
}

export function createEmptyData(): AppData {
  return {
    version: 1,
    motorcycles: [],
    activeMotorId: null,
    parts: [],
    services: [],
    trips: [],
    settings: { notifications: false, lastNotified: null },
  }
}

export const MOTOR_TYPES_FOR_SEED: MotorType[] = ['matic', 'bebek', 'sport', 'lainnya']
