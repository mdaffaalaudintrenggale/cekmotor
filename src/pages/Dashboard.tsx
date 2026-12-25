import { useMemo, useState } from 'react'
import {
  Bike,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  FileText,
  Fuel,
  Gauge,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Settings2,
  ShieldCheck,
  Siren,
  Wallet,
  Wrench,
} from 'lucide-react'
import { DOCUMENT_META, DOC_STATUS_META } from '../lib/constants'
import { useActiveMotor, useAppData } from '../lib/store'
import type { Page } from '../lib/nav'
import {
  documentRemainingLabel,
  formatDate,
  formatDistance,
  formatDuration,
  formatIDR,
  formatNumber,
  getDocumentStats,
  getFuelSummary,
  getMonthlySummary,
  getPartStats,
  getRecentMonthKeys,
  healthLabel,
  healthScore,
  partRemainingLabel,
  toISODate,
} from '../lib/utils'
import { PartRow } from '../components/PartRow'
import { EmptyState, ProgressRing, Sheet } from '../components/ui'

export function Dashboard({
  go,
  onEditOdometer,
  onAddService,
  onAddFuel,
  onAddDocument,
  onOpenMotors,
  onEditMotor,
}: {
  go: (page: Page) => void
  onEditOdometer: () => void
  onAddService: () => void
  onAddFuel: () => void
  onAddDocument: () => void
  onOpenMotors: () => void
  onEditMotor: () => void
}) {
  const data = useAppData()
  const motor = useActiveMotor()
  const [monthlyOpen, setMonthlyOpen] = useState(false)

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

    const docs = data.documents
      .filter((doc) => doc.motorId === motor.id || doc.motorId === null)
      .map((doc) => getDocumentStats(doc))
      .sort((a, b) => a.daysLeft - b.daysLeft)
    const docAttention = docs.filter((item) => item.status !== 'ok').length

    const months = getRecentMonthKeys(6).map((key) =>
      getMonthlySummary(data, motor.id, key),
    )
    const monthSummary = months[0]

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

    return {
      stats,
      trips,
      services,
      score,
      overdue,
      soon,
      ok,
      kmLast30,
      totalSpend,
      fuel,
      docs,
      docAttention,
      monthSummary,
      months,
      days,
      maxDayKm,
      activities,
    }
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

  const {
    stats,
    score,
    overdue,
    soon,
    ok,
    kmLast30,
    totalSpend,
    fuel,
    docs,
    docAttention,
    monthSummary,
    months,
    days,
    maxDayKm,
    activities,
  } = derivation
  const health = healthLabel(score)
  const attention = stats.filter((item) => item.status !== 'ok').slice(0, 3)
  const totalWeek = days.reduce((sum, day) => sum + day.km, 0)
  const serviceThisMonth = data.services.filter(
    (service) =>
      service.motorId === motor.id &&
      new Date(service.date).getMonth() === new Date().getMonth(),
  ).length

  return (
    <>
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
        <div className="section-head">
          <h2 className="section-title">
            Dokumen & surat
            {docs.length > 0 && <span className="count">{docs.length}</span>}
          </h2>
          <button className="link-btn" onClick={() => go('docs')}>
            Kelola <ChevronRight size={12} />
          </button>
        </div>

        {docs.length === 0 ? (
          <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span
              className="stat-icon"
              style={{ background: 'rgba(181,140,255,.12)', color: 'var(--violet)' }}
            >
              <FileText size={18} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 12.5, fontWeight: 650 }}>Belum ada masa berlaku dicatat</p>
              <p className="hint" style={{ marginTop: 2 }}>
                Simpan tanggal STNK, pajak, dan SIM agar diingatkan.
              </p>
            </div>
            <button className="btn btn-sm btn-ghost" onClick={onAddDocument}>
              <Plus size={13} /> Tambah
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {docs.slice(0, 3).map((stat) => {
              const meta = DOCUMENT_META[stat.doc.kind]
              const status = DOC_STATUS_META[stat.status]
              return (
                <button
                  key={stat.doc.id}
                  className="list-item"
                  onClick={() => go('docs')}
                >
                  <span
                    className="list-icon"
                    style={{ background: meta.bg, color: meta.color }}
                  >
                    <FileText size={16} />
                  </span>
                  <span className="list-main">
                    <span className="list-title">{stat.doc.name}</span>
                    <span className="list-sub">
                      {meta.short} · {stat.doc.motorId === null ? 'Pribadi' : 'Motor ini'}
                    </span>
                  </span>
                  <span className="list-meta">
                    <span className="lm-main" style={{ color: status.color }}>
                      {documentRemainingLabel(stat)}
                    </span>
                    <span className="lm-sub">s/d {formatDate(stat.doc.expiryDate, 'medium')}</span>
                  </span>
                </button>
              )
            })}
            {docs.length > 3 && (
              <p className="hint" style={{ padding: '0 4px' }}>
                +{docs.length - 3} dokumen lain tersimpan.
              </p>
            )}
            {docAttention > 0 && (
              <p className="hint" style={{ padding: '0 4px' }}>
                {docAttention} dokumen perlu perhatian. Buka Kelola untuk detail.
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
        <div className="section-head">
          <h2 className="section-title">Ringkasan {monthSummary.label}</h2>
          <button className="link-btn" onClick={() => setMonthlyOpen(true)}>
            Rincian <ChevronRight size={12} />
          </button>
        </div>
        <button className="month-card" onClick={() => setMonthlyOpen(true)}>
          <div className="month-card-top">
            <div>
              <p className="hint">Total pengeluaran bulan ini</p>
              <p className="month-total">{formatIDR(monthSummary.totalCost)}</p>
            </div>
            <span
              className="stat-icon"
              style={{ background: 'rgba(90,169,255,.12)', color: 'var(--blue)' }}
            >
              <CalendarClock size={17} />
            </span>
          </div>
          <div className="month-grid">
            <div>
              <p className="month-label">Jarak GPS</p>
              <p className="month-value">{formatDistance(monthSummary.distanceKm)}</p>
              <p className="month-sub">{monthSummary.trips} perjalanan</p>
            </div>
            <div>
              <p className="month-label">Servis</p>
              <p className="month-value">{formatIDR(monthSummary.serviceCost)}</p>
              <p className="month-sub">{monthSummary.services} catatan</p>
            </div>
            <div>
              <p className="month-label">BBM</p>
              <p className="month-value">{formatIDR(monthSummary.fuelCost)}</p>
              <p className="month-sub">
                {formatNumber(
                  monthSummary.fuelLiters,
                  monthSummary.fuelLiters % 1 === 0 ? 0 : 1,
                )}{' '}
                L
              </p>
            </div>
          </div>
          {monthSummary.costPerKm !== null ? (
            <p className="month-foot">
              Biaya operasional sekitar{' '}
              <strong>{formatIDR(Math.round(monthSummary.costPerKm))}/km</strong> bulan ini.
            </p>
          ) : (
            <p className="month-foot">Belum ada perjalanan GPS atau biaya tercatat bulan ini.</p>
          )}
        </button>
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

    <Sheet
      open={monthlyOpen}
      onClose={() => setMonthlyOpen(false)}
      title="Ringkasan bulanan"
      subtitle="Jarak dan biaya operasional 6 bulan terakhir."
      footer={
        <button className="btn btn-ghost btn-block" onClick={() => setMonthlyOpen(false)}>
          Tutup
        </button>
      }
    >
      <div className="sheet-body">
        {months.map((month, index) => (
          <div className="month-row" key={month.key}>
            <div className="month-row-head">
              <p style={{ fontSize: 12.5, fontWeight: 650 }}>
                {month.label}
                {index === 0 ? ' · bulan ini' : ''}
              </p>
              <p className="month-row-total">{formatIDR(month.totalCost)}</p>
            </div>
            <div className="month-row-meta">
              <span>
                {formatDistance(month.distanceKm)} · {month.trips} perjalanan
              </span>
              <span>
                Servis {formatIDR(month.serviceCost)} · BBM {formatIDR(month.fuelCost)}
              </span>
            </div>
            {month.costPerKm !== null && (
              <p className="hint" style={{ marginTop: 4 }}>
                Biaya operasional {formatIDR(Math.round(month.costPerKm))}/km
                {month.fuelCount > 0
                  ? ` · ${formatNumber(month.fuelLiters, month.fuelLiters % 1 === 0 ? 0 : 1)} L BBM`
                  : ''}
              </p>
            )}
          </div>
        ))}
      </div>
    </Sheet>
    </>
  )
}
