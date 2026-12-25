import { useMemo, useState } from 'react'
import {
  Calendar,
  ChevronRight,
  Clock,
  Download,
  Fuel,
  Gauge,
  MapPin,
  Navigation,
  Route,
  Store,
  Timer,
  Trash2,
  TrendingUp,
  Wallet,
  Wrench,
} from 'lucide-react'
import { MapView } from '../components/MapView'
import { ConfirmSheet, EmptyState, Sheet, useToast } from '../components/ui'
import { buildTripGpx, tripGpxFilename } from '../lib/gpx'
import { actions, useActiveMotor, useAppData } from '../lib/store'
import type { FuelLog, ServiceRecord, Trip } from '../lib/types'
import type { FuelEntryStats } from '../lib/utils'
import {
  downloadFile,
  formatDateTime,
  formatDistance,
  formatDuration,
  formatIDR,
  formatNumber,
  getFuelSummary,
  getPartStats,
} from '../lib/utils'

type Tab = 'trips' | 'services' | 'fuel'
type DeleteTarget = { kind: 'trip' | 'service' | 'fuel'; id: string } | null

export function History() {
  const data = useAppData()
  const motor = useActiveMotor()
  const toast = useToast()

  const [tab, setTab] = useState<Tab>('trips')
  const [tripDetailId, setTripDetailId] = useState<string | null>(null)
  const [serviceDetailId, setServiceDetailId] = useState<string | null>(null)
  const [fuelDetailId, setFuelDetailId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null)

  const trips = useMemo(() => {
    if (!motor) return []
    return data.trips
      .filter((trip) => trip.motorId === motor.id)
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
  }, [data.trips, motor])

  const services = useMemo(() => {
    if (!motor) return []
    return data.services
      .filter((service) => service.motorId === motor.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [data.services, motor])

  const totalDistance = trips.reduce((sum, trip) => sum + trip.distanceKm, 0)
  const totalSpend = services.reduce((sum, service) => sum + service.cost, 0)

  const fuelLogs = useMemo(() => {
    if (!motor) return []
    return data.fuelLogs
      .filter((log) => log.motorId === motor.id)
      .sort(
        (a, b) =>
          new Date(b.date).getTime() - new Date(a.date).getTime() || b.odometer - a.odometer,
      )
  }, [data.fuelLogs, motor])

  const fuelSummary = useMemo(() => getFuelSummary(fuelLogs), [fuelLogs])

  const tripDetail = trips.find((trip) => trip.id === tripDetailId) ?? null
  const serviceDetail = services.find((service) => service.id === serviceDetailId) ?? null
  const fuelDetail = fuelLogs.find((log) => log.id === fuelDetailId) ?? null
  const fuelDetailStats = fuelDetail ? fuelSummary.byId[fuelDetail.id] ?? null : null

  if (!motor) {
    return (
      <EmptyState
        icon={<Route size={22} />}
        title="Belum ada riwayat"
        description="Tambahkan motor dan mulai rekam perjalanan atau catat servis."
      />
    )
  }

  function handleDelete() {
    if (!deleteTarget) return
    if (deleteTarget.kind === 'trip') {
      actions.deleteTrip(deleteTarget.id)
      setTripDetailId(null)
      toast('Perjalanan dihapus', 'info')
    } else if (deleteTarget.kind === 'fuel') {
      actions.deleteFuelLog(deleteTarget.id)
      setFuelDetailId(null)
      toast('Catatan BBM dihapus', 'info')
    } else {
      actions.deleteService(deleteTarget.id)
      setServiceDetailId(null)
      toast('Catatan servis dihapus', 'info')
    }
    setDeleteTarget(null)
  }

  return (
    <div>
      <div className="grid-2">
        <div className="stat-card">
          <span
            className="stat-icon"
            style={{ background: 'rgba(200,247,81,.12)', color: 'var(--lime)' }}
          >
            <Navigation size={17} />
          </span>
          <div>
            <p className="stat-value">{formatDistance(totalDistance)}</p>
            <p className="stat-label">{trips.length} perjalanan GPS</p>
          </div>
        </div>
        <div className="stat-card">
          <span
            className="stat-icon"
            style={{ background: 'rgba(90,169,255,.12)', color: 'var(--blue)' }}
          >
            <Wallet size={17} />
          </span>
          <div>
            <p className="stat-value">{formatIDR(totalSpend + fuelSummary.totalCost)}</p>
            <p className="stat-label">
              {services.length} servis · {fuelLogs.length} isi BBM
            </p>
          </div>
        </div>
      </div>

      <div className="tabs" style={{ marginTop: 14 }}>
        <button className={`tab ${tab === 'trips' ? 'active' : ''}`} onClick={() => setTab('trips')}>
          Perjalanan ({trips.length})
        </button>
        <button
          className={`tab ${tab === 'services' ? 'active' : ''}`}
          onClick={() => setTab('services')}
        >
          Servis ({services.length})
        </button>
        <button
          className={`tab ${tab === 'fuel' ? 'active' : ''}`}
          onClick={() => setTab('fuel')}
        >
          BBM ({fuelLogs.length})
        </button>
      </div>

      <div style={{ marginTop: 14 }}>
        {tab === 'trips' && (
          <div className="timeline">
            {trips.map((trip, index) => (
              <button
                key={trip.id}
                className="timeline-item"
                onClick={() => setTripDetailId(trip.id)}
              >
                <span className="timeline-rail">
                  <span className="timeline-dot trip" />
                  {index < trips.length - 1 && <span className="timeline-line" />}
                </span>
                <span className="timeline-card">
                  <span className="tc-top">
                    <span className="tc-title">
                      <Navigation size={12} style={{ color: 'var(--lime)' }} />
                      Perjalanan
                    </span>
                    <span className="tc-date">{formatDateTime(trip.startedAt)}</span>
                  </span>
                  <span className="tc-sub">
                    <span>
                      <Timer size={10} style={{ verticalAlign: -1 }} />{' '}
                      {formatDuration(trip.durationSec)}
                    </span>
                    <span>
                      <Gauge size={10} style={{ verticalAlign: -1 }} /> rata-rata{' '}
                      {Math.round(trip.avgSpeed)} km/j
                    </span>
                  </span>
                  <span className="tc-foot">
                    <span>{formatNumber(trip.route.length)} titik rute</span>
                    <span className="tc-cost">{formatDistance(trip.distanceKm)}</span>
                  </span>
                </span>
              </button>
            ))}
            {trips.length === 0 && (
              <EmptyState
                icon={<Navigation size={22} />}
                title="Belum ada perjalanan"
                description="Rekam perjalanan dari tab GPS agar jarak otomatis masuk ke odometer."
              />
            )}
          </div>
        )}

        {tab === 'services' && (
          <div className="timeline">
            {services.map((service, index) => (
              <button
                key={service.id}
                className="timeline-item"
                onClick={() => setServiceDetailId(service.id)}
              >
                <span className="timeline-rail">
                  <span className="timeline-dot service" />
                  {index < services.length - 1 && <span className="timeline-line" />}
                </span>
                <span className="timeline-card">
                  <span className="tc-top">
                    <span className="tc-title">
                      <Wrench size={12} style={{ color: 'var(--blue)' }} />
                      {service.place || 'Servis'}
                    </span>
                    <span className="tc-date">{formatDateTime(service.date)}</span>
                  </span>
                  <span className="tc-sub">
                    <span>{service.items.map((item) => item.name).join(', ')}</span>
                  </span>
                  <span className="tc-foot">
                    <span>{formatNumber(service.odometer)} km</span>
                    <span className="tc-cost">{formatIDR(service.cost)}</span>
                  </span>
                </span>
              </button>
            ))}
            {services.length === 0 && (
              <EmptyState
                icon={<Wrench size={22} />}
                title="Belum ada catatan servis"
                description="Catat penggantian sparepart agar interval perawatan otomatis diperbarui."
              />
            )}
          </div>
        )}
        {tab === 'fuel' && (
          <>
            {fuelSummary.count > 1 && (
              <div
                className="card"
                style={{
                  marginBottom: 8,
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <p className="db-label">Rata-rata konsumsi</p>
                  <p className="db-value">
                    {fuelSummary.avgKmPerLiter !== null
                      ? `${formatNumber(fuelSummary.avgKmPerLiter, 1)} km/L`
                      : '—'}
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p className="db-label">Biaya per km</p>
                  <p className="db-value">
                    {fuelSummary.costPerKm !== null
                      ? formatIDR(Math.round(fuelSummary.costPerKm))
                      : '—'}
                  </p>
                </div>
              </div>
            )}
            <div className="timeline">
              {fuelLogs.map((log, index) => {
                const entry = fuelSummary.byId[log.id]
                return (
                  <button
                    key={log.id}
                    className="timeline-item"
                    onClick={() => setFuelDetailId(log.id)}
                  >
                    <span className="timeline-rail">
                      <span className="timeline-dot trip" />
                      {index < fuelLogs.length - 1 && <span className="timeline-line" />}
                    </span>
                    <span className="timeline-card">
                      <span className="tc-top">
                        <span className="tc-title">
                          <Fuel size={12} style={{ color: 'var(--lime)' }} />
                          Isi BBM
                        </span>
                        <span className="tc-date">{formatDateTime(log.date)}</span>
                      </span>
                      <span className="tc-sub">
                        <span>{formatNumber(log.liters, log.liters % 1 === 0 ? 0 : 1)} L</span>
                        <span>
                          {entry?.kmPerLiter
                            ? `${formatNumber(entry.kmPerLiter, 1)} km/L`
                            : 'konsumsi belum terukur'}
                        </span>
                      </span>
                      <span className="tc-foot">
                        <span>{formatNumber(log.odometer)} km</span>
                        <span className="tc-cost">{formatIDR(log.cost)}</span>
                      </span>
                    </span>
                  </button>
                )
              })}
              {fuelLogs.length === 0 && (
                <EmptyState
                  icon={<Fuel size={22} />}
                  title="Belum ada catatan BBM"
                  description="Catat pengisian dari dashboard untuk melihat konsumsi km/L dan biaya per kilometer."
                />
              )}
            </div>
          </>
        )}
      </div>

      <Sheet
        open={Boolean(tripDetail)}
        onClose={() => setTripDetailId(null)}
        title="Detail perjalanan"
        subtitle={tripDetail ? formatDateTime(tripDetail.startedAt) : undefined}
        footer={
          tripDetail ? (
            <>
              <button className="btn btn-ghost" onClick={() => setTripDetailId(null)}>
                Tutup
              </button>
              <button
                className="btn btn-danger"
                onClick={() => setDeleteTarget({ kind: 'trip', id: tripDetail.id })}
              >
                <Trash2 size={15} /> Hapus
              </button>
            </>
          ) : undefined
        }
      >
        {tripDetail && <TripDetail trip={tripDetail} />}
      </Sheet>

      <Sheet
        open={Boolean(serviceDetail)}
        onClose={() => setServiceDetailId(null)}
        title="Detail servis"
        subtitle={serviceDetail ? formatDateTime(serviceDetail.date) : undefined}
        footer={
          serviceDetail ? (
            <>
              <button className="btn btn-ghost" onClick={() => setServiceDetailId(null)}>
                Tutup
              </button>
              <button
                className="btn btn-danger"
                onClick={() => setDeleteTarget({ kind: 'service', id: serviceDetail.id })}
              >
                <Trash2 size={15} /> Hapus
              </button>
            </>
          ) : undefined
        }
      >
        {serviceDetail && <ServiceDetail service={serviceDetail} />}
      </Sheet>

      <Sheet
        open={Boolean(fuelDetail)}
        onClose={() => setFuelDetailId(null)}
        title="Detail isi BBM"
        subtitle={fuelDetail ? formatDateTime(fuelDetail.date) : undefined}
        footer={
          fuelDetail ? (
            <>
              <button className="btn btn-ghost" onClick={() => setFuelDetailId(null)}>
                Tutup
              </button>
              <button
                className="btn btn-danger"
                onClick={() => setDeleteTarget({ kind: 'fuel', id: fuelDetail.id })}
              >
                <Trash2 size={15} /> Hapus
              </button>
            </>
          ) : undefined
        }
      >
        {fuelDetail && <FuelDetail log={fuelDetail} stats={fuelDetailStats} />}
      </Sheet>

      <ConfirmSheet
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={
          deleteTarget?.kind === 'trip'
            ? 'Hapus perjalanan?'
            : deleteTarget?.kind === 'fuel'
              ? 'Hapus catatan BBM?'
              : 'Hapus catatan servis?'
        }
        message={
          deleteTarget?.kind === 'trip'
            ? 'Perjalanan akan dihapus dari riwayat. Odometer tidak dikurangi.'
            : deleteTarget?.kind === 'fuel'
              ? 'Catatan BBM akan dihapus. Odometer dan catatan servis tidak berubah.'
              : 'Catatan servis akan dihapus. Interval sparepart yang sudah di-reset tidak berubah.'
        }
      />
    </div>
  )
}

function TripDetail({ trip }: { trip: Trip }) {
  const motor = useActiveMotor()
  const toast = useToast()
  const start = trip.route[0] ?? null
  const end = trip.route[trip.route.length - 1] ?? null

  function handleExportGpx() {
    downloadFile(tripGpxFilename(trip), buildTripGpx(trip, motor), 'application/gpx+xml')
    toast('Rute GPX diekspor · bisa dibuka di aplikasi peta atau Strava')
  }

  return (
    <div className="sheet-body">
      {trip.route.length > 1 && (
        <div className="route-map">
          <MapView route={trip.route} start={start} end={end} fit />
        </div>
      )}

      <div className="card" style={{ textAlign: 'center', padding: 18 }}>
        <p className="hint">Jarak tempuh</p>
        <p className="big-numbers" style={{ justifyContent: 'center', marginTop: 4 }}>
          <span className="bn-value">{formatNumber(trip.distanceKm, 2)}</span>
          <span className="bn-unit">km</span>
        </p>
      </div>

      <div className="detail-grid">
        <div className="detail-box">
          <p className="db-label">
            <Timer size={10} /> Durasi
          </p>
          <p className="db-value">{formatDuration(trip.durationSec)}</p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <Gauge size={10} /> Rata-rata
          </p>
          <p className="db-value">{Math.round(trip.avgSpeed)} km/j</p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <TrendingUp size={10} /> Maksimum
          </p>
          <p className="db-value">{Math.round(trip.maxSpeed)} km/j</p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <Route size={10} /> Titik rute
          </p>
          <p className="db-value">{formatNumber(trip.route.length)}</p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <Clock size={10} /> Mulai
          </p>
          <p className="db-value" style={{ fontSize: 12 }}>
            {new Date(trip.startedAt).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <Clock size={10} /> Selesai
          </p>
          <p className="db-value" style={{ fontSize: 12 }}>
            {new Date(trip.endedAt).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
      </div>

      <div className="info-banner">
        <Navigation size={15} />
        <span>
          Perjalanan ini menambahkan {formatDistance(trip.distanceKm)} ke odometer{' '}
          {motor ? `${motor.brand} ${motor.model}` : 'motor'} saat disimpan.
        </span>
      </div>

      {trip.route.length > 0 && (
        <>
          <button className="btn btn-ghost btn-block" onClick={handleExportGpx}>
            <Download size={15} /> Ekspor rute GPX
          </button>
          <p className="hint" style={{ textAlign: 'center' }}>
            File .gpx berisi {formatNumber(trip.route.length)} titik rute dan waktu tempuh. Bisa
            dibuka di OsmAnd, Google Earth, Strava, atau aplikasi peta lain.
          </p>
        </>
      )}
    </div>
  )
}

function ServiceDetail({ service }: { service: ServiceRecord }) {
  const motor = useActiveMotor()
  const data = useAppData()

  return (
    <div className="sheet-body">
      <div className="detail-hero">
        <span
          className="part-icon"
          style={{ color: 'var(--blue)', background: 'rgba(90,169,255,.13)', width: 44, height: 44 }}
        >
          <Wrench size={19} />
        </span>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 14, fontWeight: 700 }}>{service.place || 'Servis motor'}</p>
          <p className="hint" style={{ marginTop: 3 }}>
            {formatDateTime(service.date)} · {formatNumber(service.odometer)} km
          </p>
        </div>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <p className="db-label">
          <Store size={11} /> Total biaya
        </p>
        <p className="big-numbers" style={{ marginTop: 3 }}>
          <span className="bn-value" style={{ fontSize: 26 }}>
            {formatIDR(service.cost)}
          </span>
        </p>
      </div>

      <div>
        <p className="db-label" style={{ marginBottom: 7 }}>
          Item yang dikerjakan
        </p>
        <div className="item-chips">
          {service.items.map((item, index) => {
            const part = item.partId
              ? data.parts.find((candidate) => candidate.id === item.partId)
              : data.parts.find(
                  (candidate) =>
                    candidate.motorId === service.motorId &&
                    candidate.name.toLowerCase() === item.name.toLowerCase(),
                )
            return (
              <span className="item-chip" key={`${item.name}-${index}`}>
                {item.name}
                {part && motor ? (
                  <span style={{ color: 'var(--faint)' }}>
                    · {formatNumber(getPartStats(part, motor).remainingKm)} km sisa
                  </span>
                ) : null}
              </span>
            )
          })}
        </div>
      </div>

      {service.note && (
        <div className="info-banner">
          <Calendar size={15} />
          <span>{service.note}</span>
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-box">
          <p className="db-label">
            <MapPin size={10} /> Bengkel
          </p>
          <p className="db-value" style={{ fontSize: 12 }}>
            {service.place || '—'}
          </p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <ChevronRight size={10} /> Jumlah item
          </p>
          <p className="db-value">{service.items.length} item</p>
        </div>
      </div>
    </div>
  )
}

function FuelDetail({ log, stats }: { log: FuelLog; stats: FuelEntryStats | null }) {
  const pricePerLiter = log.liters > 0 ? log.cost / log.liters : null

  return (
    <div className="sheet-body">
      <div className="detail-hero">
        <span
          className="part-icon"
          style={{ color: 'var(--lime)', background: 'var(--lime-soft)', width: 44, height: 44 }}
        >
          <Fuel size={19} />
        </span>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 14, fontWeight: 700 }}>Isi BBM</p>
          <p className="hint" style={{ marginTop: 3 }}>
            {formatDateTime(log.date)} · {formatNumber(log.odometer)} km
          </p>
        </div>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <p className="db-label">
          <Wallet size={11} /> Total bayar
        </p>
        <p className="big-numbers" style={{ marginTop: 3 }}>
          <span className="bn-value" style={{ fontSize: 26 }}>
            {formatIDR(log.cost)}
          </span>
        </p>
      </div>

      <div className="detail-grid">
        <div className="detail-box">
          <p className="db-label">
            <Fuel size={10} /> Volume
          </p>
          <p className="db-value">
            {formatNumber(log.liters, log.liters % 1 === 0 ? 0 : 1)} L
          </p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <Wallet size={10} /> Harga per liter
          </p>
          <p className="db-value">
            {pricePerLiter !== null ? formatIDR(Math.round(pricePerLiter)) : '—'}
          </p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <Gauge size={10} /> Konsumsi
          </p>
          <p className="db-value">
            {stats?.kmPerLiter ? `${formatNumber(stats.kmPerLiter, 1)} km/L` : '—'}
          </p>
        </div>
        <div className="detail-box">
          <p className="db-label">
            <TrendingUp size={10} /> Biaya per km
          </p>
          <p className="db-value">
            {stats?.costPerKm !== null && stats?.costPerKm !== undefined
              ? formatIDR(Math.round(stats.costPerKm))
              : '—'}
          </p>
        </div>
      </div>

      {stats?.segmentKm !== null && stats?.segmentKm !== undefined && (
        <div className="info-banner">
          <Navigation size={15} />
          <span>Menempuh {formatDistance(stats.segmentKm)} sejak pengisian sebelumnya.</span>
        </div>
      )}

      {log.note && (
        <div className="info-banner">
          <Calendar size={15} />
          <span>{log.note}</span>
        </div>
      )}
    </div>
  )
}
