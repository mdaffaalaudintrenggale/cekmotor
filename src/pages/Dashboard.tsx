import { useMemo } from 'react'
import {
  Bike,
  ChevronDown,
  ChevronRight,
  Fuel,
  Gauge,
  MapPin,
  Navigation,
  Pencil,
  Settings2,
  ShieldCheck,
  Siren,
  Wallet,
  Wrench,
} from 'lucide-react'
import { useActiveMotor, useAppData } from '../lib/store'
import type { Page } from '../lib/nav'
import {
  formatDate,
  formatDistance,
  formatDuration,
  formatIDR,
  formatNumber,
  getFuelSummary,
  getPartStats,
  healthLabel,
  healthScore,
  partRemainingLabel,
  toISODate,
} from '../lib/utils'
import { PartRow } from '../components/PartRow'
import { EmptyState, ProgressRing } from '../components/ui'

export function Dashboard({
  go,
  onEditOdometer,
  onAddService,
  onAddFuel,
  onOpenMotors,
  onEditMotor,
}: {
  go: (page: Page) => void
  onEditOdometer: () => void
  onAddService: () => void
  onAddFuel: () => void
  onOpenMotors: () => void
  onEditMotor: () => void
}) {
  const data = useAppData()
  const motor = useActiveMotor()

  const derivation = useMemo(() => {
    if (!motor) return null
    const stats = data.parts
      .filter((part) => part.motorId === motor.id)
      .map((part) => getPartStats(part, motor))
      .sort((a, b) => {
        const rank = { overdue: 0, soon: 1, ok: 2 }
        if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status]
        return b.progress - a.progress
      })

    const trips = data.trips.filter((trip) => trip.motorId === motor.id)
    const services = data.services.filter((service) => service.motorId === motor.id)
    const score = healthScore(stats)
    const overdue = stats.filter((item) => item.status === 'overdue').length
    const soon = stats.filter((item) => item.status === 'soon').length
    const ok = stats.filter((item) => item.status === 'ok').length

    const monthAgo = Date.now() - 1000 * 60 * 60 * 24 * 30
    const kmLast30 = trips
      .filter((trip) => new Date(trip.startedAt).getTime() >= monthAgo)
      .reduce((sum, trip) => sum + trip.distanceKm, 0)

    const totalSpend = services.reduce((sum, service) => sum + service.cost, 0)
    const fuel = getFuelSummary(data.fuelLogs.filter((log) => log.motorId === motor.id))

    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setDate(date.getDate() - (6 - index))
      const key = toISODate(date)
      const km = trips
        .filter((trip) => toISODate(new Date(trip.startedAt)) === key)
        .reduce((sum, trip) => sum + trip.distanceKm, 0)
      return {
        label: date.toLocaleDateString('id-ID', { weekday: 'short' }).slice(0, 3),
        km,
      }
    })
    const maxDayKm = Math.max(...days.map((day) => day.km), 1)

    const activities = [
      ...services.map((service) => ({
        id: service.id,
        kind: 'service' as const,
        timestamp: new Date(service.date).getTime(),
        date: service.date,
        title: service.place || 'Servis motor',
        subtitle: `${service.items.length} item · ${formatNumber(service.odometer)} km`,
        meta: formatIDR(service.cost),
      })),
      ...trips.map((trip) => ({
        id: trip.id,
        kind: 'trip' as const,
        timestamp: new Date(trip.startedAt).getTime(),
        date: trip.startedAt,
        title: 'Perjalanan GPS',
        subtitle: `${formatDistance(trip.distanceKm)} · ${formatDuration(trip.durationSec)}`,
        meta: `${formatDistance(trip.distanceKm)}`,
      })),
    ]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 3)

    return { stats, trips, services, score, overdue, soon, ok, kmLast30, totalSpend, fuel, days, maxDayKm, activities }
  }, [data, motor])

  if (!motor || !derivation) {
    return (
      <EmptyState
        icon={<Bike size={22} />}
        title="Belum ada motor"
        description="Tambahkan motor pertamamu untuk mulai memantau sparepart dan perjalanan."
        action={
          <button className="btn btn-primary" onClick={onEditMotor}>
            Tambah motor
          </button>
        }
      />
    )
  }

  const { stats, score, overdue, soon, ok, kmLast30, totalSpend, fuel, days, maxDayKm, activities } =
    derivation
  const health = healthLabel(score)
  const attention = stats.filter((item) => item.status !== 'ok').slice(0, 3)
  const totalWeek = days.reduce((sum, day) => sum + day.km, 0)
  const serviceThisMonth = data.services.filter(
    (service) =>
      service.motorId === motor.id &&
      new Date(service.date).getMonth() === new Date().getMonth(),
  ).length

  return (
    <div>
      <section className="hero-card">
        <div className="hero-top">
          <button type="button" className="motor-chip" onClick={onOpenMotors}>
            <span className="mc-icon">
              <Bike size={16} />
            </span>
            <span className="mc-text">
              <span className="mc-name">
                {motor.brand} {motor.model}
              </span>
              <span className="mc-sub">
                {motor.plate || 'Tanpa plat'} · {motor.year}
              </span>
            </span>
            <ChevronDown size={13} className="chev" />
          </button>
          <button className="icon-btn" onClick={onEditMotor} aria-label="Edit data motor">
            <Settings2 size={16} />
          </button>
        </div>

        <p className="hero-label">
          <Gauge size={12} />
          Odometer
        </p>
        <div className="odo-row">
          <span className="odo-value">{formatNumber(motor.odometer)}</span>
          <span className="odo-unit">km</span>
          <button className="odo-edit" onClick={onEditOdometer} aria-label="Perbarui odometer">
            <Pencil size={12} />
          </button>
        </div>

        <div className="hero-bottom">
          <div className="health">
            <ProgressRing value={score} color={health.color} />
            <span className="health-text">
              <span className="h-label" style={{ color: health.color }}>
                {health.label}
              </span>
              <span className="h-sub">
                {ok}/{stats.length || 0} sparepart aman
              </span>
            </span>
          </div>
          <button className="btn btn-sm btn-primary" onClick={onAddService}>
            <Wrench size={13} />
            Catat servis
          </button>
        </div>

        <div className="hero-badges">
          {overdue > 0 && (
            <span className="mini-badge danger">
              <Siren size={11} />
              {overdue} terlambat
            </span>
          )}
          {soon > 0 && (
            <span className="mini-badge warn">
              <Wrench size={11} />
              {soon} segera
            </span>
          )}
          {overdue === 0 && soon === 0 && (
            <span className="mini-badge ok">
              <ShieldCheck size={11} />
              Semua terjadwal
            </span>
          )}
          <span className="mini-badge">
            <Wrench size={11} />
            {serviceThisMonth} servis bulan ini
          </span>
          {fuel.avgKmPerLiter !== null && (
            <span className="mini-badge">
              <Fuel size={11} />
              {formatNumber(fuel.avgKmPerLiter, 1)} km/L
            </span>
          )}
        </div>
      </section>

      <div className="quick-grid" style={{ marginTop: 12 }}>
        <button className="quick-action" onClick={onEditOdometer}>
          <span className="qa-icon">
            <Gauge size={16} />
          </span>
          <span>
            <span className="qa-title">Catat KM</span>
            <span className="qa-sub">Update odometer</span>
          </span>
        </button>
        <button className="quick-action" onClick={onAddFuel}>
          <span className="qa-icon">
            <Fuel size={16} />
          </span>
          <span>
            <span className="qa-title">Isi BBM</span>
            <span className="qa-sub">Konsumsi & biaya</span>
          </span>
        </button>
        <button className="quick-action" onClick={onAddService}>
          <span className="qa-icon">
            <Wrench size={16} />
          </span>
          <span>
            <span className="qa-title">Servis</span>
            <span className="qa-sub">Riwayat & biaya</span>
          </span>
        </button>
        <button className="quick-action" onClick={() => go('ride')}>
          <span className="qa-icon">
            <Navigation size={16} />
          </span>
          <span>
            <span className="qa-title">GPS Ride</span>
            <span className="qa-sub">Rekam rute</span>
          </span>
        </button>
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">
            Perlu perhatian
            {attention.length > 0 && <span className="count">{overdue + soon}</span>}
          </h2>
          <button className="link-btn" onClick={() => go('parts')}>
            Semua <ChevronRight size={12} />
          </button>
        </div>

        {attention.length === 0 ? (
          <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span
              className="stat-icon"
              style={{ background: 'rgba(61,220,151,.12)', color: 'var(--green)' }}
            >
              <ShieldCheck size={18} />
            </span>
            <div>
              <p style={{ fontSize: 12.5, fontWeight: 650 }}>Semua sparepart dalam kondisi aman</p>
              <p className="hint" style={{ marginTop: 2 }}>
                Terus catat kilometer agar pengingat tetap akurat.
              </p>
            </div>
          </div>
        ) : (
          <div className="part-list">
            {attention.map((item) => (
              <PartRow key={item.part.id} stats={item} onClick={() => go('parts')} />
            ))}
            {attention[0] && (
              <p className="hint" style={{ padding: '2px 4px' }}>
                {attention[0].part.name}: {partRemainingLabel(attention[0])}. Jadwalkan penggantian
                sebelum perjalanan jauh.
              </p>
            )}
          </div>
        )}
      </section>

      <section className="section">
        <div className="grid-2">
          <div className="stat-card">
            <span className="stat-icon" style={{ background: 'rgba(200,247,81,.12)', color: 'var(--lime)' }}>
              <MapPin size={17} />
            </span>
            <div>
              <p className="stat-value">{formatDistance(kmLast30)}</p>
              <p className="stat-label">Jarak 30 hari</p>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-icon" style={{ background: 'rgba(90,169,255,.12)', color: 'var(--blue)' }}>
              <Wallet size={17} />
            </span>
            <div>
              <p className="stat-value">{formatIDR(totalSpend + fuel.totalCost)}</p>
              <p className="stat-label">Biaya servis + BBM</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="chart-card">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <h2 className="section-title">Aktivitas 7 hari</h2>
            <span className="hint">{formatDistance(totalWeek)}</span>
          </div>
          <div className="bar-row">
            {days.map((day, index) => (
              <div className="bar-col" key={`${day.label}-${index}`}>
                <span
                  className={`bar${day.km === 0 ? ' dim' : ''}`}
                  style={{ height: `${Math.max(4, (day.km / maxDayKm) * 100)}%` }}
                  title={`${day.label}: ${formatDistance(day.km)}`}
                />
                <span className="bar-day">{day.label}</span>
              </div>
            ))}
          </div>
          {totalWeek === 0 && (
            <p className="hint" style={{ marginTop: 8, textAlign: 'center' }}>
              Belum ada perjalanan GPS minggu ini.
            </p>
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Aktivitas terakhir</h2>
          <button className="link-btn" onClick={() => go('history')}>
            Riwayat <ChevronRight size={12} />
          </button>
        </div>
        {activities.length === 0 ? (
          <EmptyState
            icon={<Wrench size={20} />}
            title="Belum ada aktivitas"
            description="Catat servis atau rekam perjalanan GPS pertamamu."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activities.map((activity) => (
              <button
                key={activity.id}
                className="list-item"
                onClick={() => go('history')}
                style={{ width: '100%' }}
              >
                <span
                  className="list-icon"
                  style={
                    activity.kind === 'trip'
                      ? { background: 'rgba(200,247,81,.12)', color: 'var(--lime)' }
                      : { background: 'rgba(90,169,255,.12)', color: 'var(--blue)' }
                  }
                >
                  {activity.kind === 'trip' ? <Navigation size={16} /> : <Wrench size={16} />}
                </span>
                <span className="list-main">
                  <span className="list-title">{activity.title}</span>
                  <span className="list-sub">
                    {activity.subtitle} · {formatDate(activity.date)}
                  </span>
                </span>
                <span className="list-meta">
                  <span className="lm-main">{activity.meta}</span>
                  <span className="lm-sub">{activity.kind === 'trip' ? 'GPS' : 'Servis'}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
