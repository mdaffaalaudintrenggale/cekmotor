import type { DocumentKind, PartCategory, MotorType } from './types'

export const STORAGE_KEY = 'montorcheck.data.v1'
export const APP_NAME = 'CekSepedah'
export const APP_VERSION = '1.2.0'
export const APP_TAGLINE = 'Rawat motor, tanpa lupa.'

export const CATEGORY_META: Record<
  PartCategory,
  { label: string; color: string; bg: string }
> = {
  mesin: { label: 'Mesin', color: '#FFB84D', bg: 'rgba(255,184,77,.13)' },
  cvt: { label: 'CVT', color: '#5AA9FF', bg: 'rgba(90,169,255,.13)' },
  rem: { label: 'Rem', color: '#FF7A7A', bg: 'rgba(255,122,122,.13)' },
  ban: { label: 'Ban', color: '#B58CFF', bg: 'rgba(181,140,255,.13)' },
  listrik: { label: 'Kelistrikan', color: '#3DDC97', bg: 'rgba(61,220,151,.13)' },
  kaki: { label: 'Kaki-kaki', color: '#4ED6D0', bg: 'rgba(78,214,208,.13)' },
  lainnya: { label: 'Lainnya', color: '#9AA7BA', bg: 'rgba(154,167,186,.12)' },
}

export const CATEGORY_ORDER: PartCategory[] = [
  'mesin',
  'cvt',
  'rem',
  'ban',
  'listrik',
  'kaki',
  'lainnya',
]

export const MOTOR_TYPE_LABEL: Record<MotorType, string> = {
  matic: 'Matic',
  bebek: 'Bebek',
  sport: 'Sport',
  lainnya: 'Lainnya',
}

export interface PartTemplate {
  name: string
  category: PartCategory
  intervalKm: number
  intervalMonths: number | null
}

const COMMON: PartTemplate[] = [
  { name: 'Oli Mesin', category: 'mesin', intervalKm: 3000, intervalMonths: 3 },
  { name: 'Filter Udara', category: 'mesin', intervalKm: 12000, intervalMonths: 12 },
  { name: 'Busi', category: 'mesin', intervalKm: 10000, intervalMonths: 12 },
  { name: 'Kampas Rem Depan', category: 'rem', intervalKm: 18000, intervalMonths: 18 },
  { name: 'Kampas Rem Belakang', category: 'rem', intervalKm: 14000, intervalMonths: 15 },
  { name: 'Ban Depan', category: 'ban', intervalKm: 24000, intervalMonths: 36 },
  { name: 'Ban Belakang', category: 'ban', intervalKm: 18000, intervalMonths: 30 },
  { name: 'Aki', category: 'listrik', intervalKm: 30000, intervalMonths: 24 },
]

const MATIC: PartTemplate[] = [
  ...COMMON,
  { name: 'Oli Gardan', category: 'mesin', intervalKm: 8000, intervalMonths: 6 },
  { name: 'V-Belt CVT', category: 'cvt', intervalKm: 24000, intervalMonths: 24 },
  { name: 'Roller CVT', category: 'cvt', intervalKm: 20000, intervalMonths: 20 },
]

const BEBEK: PartTemplate[] = [
  ...COMMON,
  { name: 'Rantai & Gir', category: 'kaki', intervalKm: 20000, intervalMonths: 24 },
  { name: 'Kampas Kopling', category: 'mesin', intervalKm: 24000, intervalMonths: 24 },
]

const SPORT: PartTemplate[] = [
  ...BEBEK,
  { name: 'Filter Oli', category: 'mesin', intervalKm: 6000, intervalMonths: 6 },
  { name: 'Air Radiator', category: 'mesin', intervalKm: 24000, intervalMonths: 24 },
]

export function defaultPartsFor(type: MotorType): PartTemplate[] {
  if (type === 'matic') return MATIC
  if (type === 'bebek') return BEBEK
  if (type === 'sport') return SPORT
  return COMMON
}

export const STATUS_META = {
  ok: { label: 'Aman', color: '#3DDC97', bg: 'rgba(61,220,151,.12)' },
  soon: { label: 'Segera', color: '#FFB84D', bg: 'rgba(255,184,77,.12)' },
  overdue: { label: 'Terlambat', color: '#FF6B6B', bg: 'rgba(255,107,107,.12)' },
} as const

export const DOCUMENT_META: Record<
  DocumentKind,
  { label: string; short: string; hint: string; color: string; bg: string; personal?: boolean }
> = {
  stnk: {
    label: 'STNK',
    short: 'STNK',
    hint: 'Surat Tanda Nomor Kendaraan',
    color: '#c8f751',
    bg: 'rgba(200,247,81,.12)',
  },
  pajak: {
    label: 'Pajak Kendaraan',
    short: 'Pajak',
    hint: 'Pajak tahunan kendaraan',
    color: '#ffb84d',
    bg: 'rgba(255,184,77,.13)',
  },
  plat: {
    label: 'Ganti Plat',
    short: 'Plat',
    hint: 'Perpanjangan nomor polisi 5 tahun',
    color: '#b58cff',
    bg: 'rgba(181,140,255,.13)',
  },
  asuransi: {
    label: 'Asuransi',
    short: 'Asuransi',
    hint: 'Polis asuransi kendaraan',
    color: '#5aa9ff',
    bg: 'rgba(90,169,255,.13)',
  },
  sim: {
    label: 'SIM',
    short: 'SIM',
    hint: 'Surat Izin Mengemudi',
    color: '#3ddc97',
    bg: 'rgba(61,220,151,.13)',
    personal: true,
  },
  lainnya: {
    label: 'Lainnya',
    short: 'Lainnya',
    hint: 'Dokumen lain yang perlu diingat',
    color: '#9aa7ba',
    bg: 'rgba(154,167,186,.12)',
    personal: true,
  },
}

export const DOCUMENT_KIND_ORDER: DocumentKind[] = [
  'stnk',
  'pajak',
  'plat',
  'asuransi',
  'sim',
  'lainnya',
]

export const DOCUMENT_SOON_DAYS = 30

export const DOC_STATUS_META = {
  ok: { label: 'Berlaku', color: '#3DDC97', bg: 'rgba(61,220,151,.12)' },
  soon: { label: 'Segera', color: '#FFB84D', bg: 'rgba(255,184,77,.12)' },
  expired: { label: 'Kedaluwarsa', color: '#FF6B6B', bg: 'rgba(255,107,107,.12)' },
} as const
