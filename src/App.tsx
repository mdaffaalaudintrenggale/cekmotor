import { useEffect, useMemo, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import {
  ArrowRight,
  Bike,
  Check,
  ChevronRight,
  History as HistoryIcon,
  House,
  Navigation,
  Settings,
  Siren,
  Wrench,
} from 'lucide-react'
import { OdometerForm } from './components/forms/OdometerForm'
import { ServiceForm } from './components/forms/ServiceForm'
import { MotorForm } from './components/forms/MotorForm'
import { FuelForm } from './components/forms/FuelForm'
import { Sheet, ToastProvider, PageHeader, useToast } from './components/ui'
import type { Motorcycle } from './lib/types'
import type { Page } from './lib/nav'
import { actions, useActiveMotor, useAppData } from './lib/store'
import { formatNumber, getPartStats, motorTitle, partRemainingLabel, toISODate } from './lib/utils'
import { Dashboard } from './pages/Dashboard'
import { Parts } from './pages/Parts'
import { Ride } from './pages/Ride'
import { History } from './pages/History'
import { More } from './pages/More'
import { Onboarding } from './pages/Onboarding'
import { STATUS_META } from './lib/constants'

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 11) return 'Selamat pagi'
  if (hour < 15) return 'Selamat siang'
  if (hour < 18) return 'Selamat sore'
  return 'Selamat malam'
}

const PAGE_META: Record<Page, { eyebrow: string; title: string }> = {
  home: { eyebrow: 'MontorCheck', title: 'Halo, Rider 👋' },
  parts: { eyebrow: 'Perawatan berkala', title: 'Sparepart' },
  ride: { eyebrow: 'GPS tracking', title: 'Perjalanan' },
  history: { eyebrow: 'Catatan kamu', title: 'Riwayat' },
  more: { eyebrow: 'Pengaturan', title: 'Lainnya' },
}

export default function App() {
  return (
    <ToastProvider>
      <AppShell />
    </ToastProvider>
  )
}

function AppShell() {
  const data = useAppData()
  const motor = useActiveMotor()
  const toast = useToast()

  const [page, setPage] = useState<Page>('home')
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null)
  const [odoOpen, setOdoOpen] = useState(false)
  const [serviceOpen, setServiceOpen] = useState(false)
  const [fuelOpen, setFuelOpen] = useState(false)
  const [servicePreset, setServicePreset] = useState<string[]>([])
  const [motorFormOpen, setMotorFormOpen] = useState(false)
  const [motorFormTarget, setMotorFormTarget] = useState<Motorcycle | null>(null)
  const [motorsOpen, setMotorsOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)

  const stats = useMemo(() => {
    if (!motor) return []
    return data.parts
      .filter((part) => part.motorId === motor.id)
      .map((part) => getPartStats(part, motor))
  }, [data.parts, motor])

  const alerts = useMemo(
    () =>
      stats
        .filter((item) => item.status !== 'ok')
        .sort((a, b) => b.progress - a.progress),
    [stats],
  )
  const overdueCount = alerts.filter((item) => item.status === 'overdue').length
  const soonCount = alerts.filter((item) => item.status === 'soon').length

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
    if (Capacitor.getPlatform() === 'android') {
      StatusBar.setBackgroundColor({ color: '#070a0f' }).catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (!data.settings.notifications || alerts.length === 0) return
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    if (data.settings.lastNotified && toISODate(new Date(data.settings.lastNotified)) === toISODate()) {
      return
    }
    try {
      new Notification('MontorCheck — cek sparepart', {
        body: `${overdueCount} terlambat, ${soonCount} segera diganti. Buka aplikasi untuk detail.`,
        icon: '/icon.svg',
      })
      actions.markNotified()
    } catch {
      // browser menolak notifikasi, abaikan
    }
  }, [
    data.settings.notifications,
    data.settings.lastNotified,
    alerts.length,
    overdueCount,
    soonCount,
  ])

  function go(next: Page) {
    setPage(next)
    scrollEl?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openMotorForm(target: Motorcycle | null) {
    setMotorFormTarget(target)
    setMotorFormOpen(true)
  }

  function openService(partId?: string) {
    setServicePreset(partId ? [partId] : [])
    setServiceOpen(true)
  }

  function openAlerts() {
    setAlertsOpen(true)
    if (overdueCount + soonCount > 0) {
      // detail tersedia di sheet
    }
  }

  if (!motor) {
    return (
      <div className="app-shell">
        <div className="app-scroll" style={{ paddingBottom: 28 }}>
          <Onboarding onCreate={() => openMotorForm(null)} />
        </div>
        <MotorForm
          open={motorFormOpen}
          onClose={() => setMotorFormOpen(false)}
          initial={motorFormTarget}
        />
      </div>
    )
  }

  const meta = PAGE_META[page]

  return (
    <div className="app-shell">
      <div className="app-scroll" ref={setScrollEl}>
        <PageHeader
          eyebrow={page === 'home' ? greeting() : meta.eyebrow}
          title={meta.title}
          onBell={openAlerts}
          onAvatar={() => go('more')}
          hasAlerts={alerts.length > 0}
          avatarLabel={motor.brand.slice(0, 1).toUpperCase() + (motor.model.slice(0, 1).toUpperCase() || 'C')}
        />

        <div key={page} className="page-enter">
          {page === 'home' && (
            <Dashboard
              go={go}
              onEditOdometer={() => setOdoOpen(true)}
              onAddService={() => openService()}
              onAddFuel={() => setFuelOpen(true)}
              onOpenMotors={() => setMotorsOpen(true)}
              onEditMotor={() => openMotorForm(motor)}
            />
          )}
          {page === 'parts' && <Parts onOpenService={openService} go={go} />}
          {page === 'ride' && <Ride go={go} />}
          {page === 'history' && <History />}
          {page === 'more' && <More onAddMotor={() => openMotorForm(null)} onEditMotor={openMotorForm} />}
        </div>
      </div>

      <BottomNav page={page} onChange={go} />

      <OdometerForm open={odoOpen} onClose={() => setOdoOpen(false)} motor={motor} />
      <FuelForm open={fuelOpen} onClose={() => setFuelOpen(false)} motor={motor} />
      <ServiceForm
        open={serviceOpen}
        onClose={() => setServiceOpen(false)}
        motor={motor}
        preselected={servicePreset}
      />
      <MotorForm
        open={motorFormOpen}
        onClose={() => setMotorFormOpen(false)}
        initial={motorFormTarget}
      />

      <Sheet
        open={motorsOpen}
        onClose={() => setMotorsOpen(false)}
        title="Pilih motor"
        subtitle="Semua data mengikuti motor yang sedang aktif."
      >
        <div className="sheet-body">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.motorcycles.map((item) => {
              const active = item.id === motor.id
              const itemStats = data.parts
                .filter((part) => part.motorId === item.id)
                .map((part) => getPartStats(part, item))
              const due = itemStats.filter((stat) => stat.status !== 'ok').length
              return (
                <button
                  key={item.id}
                  className="list-item"
                  onClick={() => {
                    actions.setActiveMotor(item.id)
                    setMotorsOpen(false)
                    toast(`Motor aktif: ${motorTitle(item)}`, 'info')
                  }}
                  style={{
                    borderColor: active ? 'rgba(200,247,81,.35)' : undefined,
                    background: active ? 'rgba(200,247,81,.045)' : undefined,
                  }}
                >
                  <span
                    className="list-icon"
                    style={{
                      background: active ? 'var(--lime-soft)' : 'rgba(255,255,255,.05)',
                      color: active ? 'var(--lime)' : 'var(--muted)',
                    }}
                  >
                    <Bike size={17} />
                  </span>
                  <span className="list-main">
                    <span className="list-title">{motorTitle(item)}</span>
                    <span className="list-sub">
                      {formatNumber(item.odometer)} km · {due > 0 ? `${due} perlu perhatian` : 'semua aman'}
                    </span>
                  </span>
                  {active ? (
                    <span
                      className="status-pill"
                      style={{
                        color: 'var(--lime)',
                        background: 'var(--lime-soft)',
                        border: '1px solid rgba(200,247,81,.25)',
                      }}
                    >
                      <Check size={10} /> Aktif
                    </span>
                  ) : (
                    <ChevronRight size={15} className="chev" />
                  )}
                </button>
              )
            })}
          </div>
          <button
            className="btn btn-ghost btn-block"
            onClick={() => {
              setMotorsOpen(false)
              openMotorForm(null)
            }}
          >
            <Bike size={15} /> Tambah motor lain
          </button>
        </div>
      </Sheet>

      <Sheet
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        title="Pengingat perawatan"
        subtitle={
          alerts.length > 0
            ? `${overdueCount} terlambat · ${soonCount} segera · ${stats.length} sparepart dipantau`
            : `${stats.length} sparepart dipantau`
        }
        footer={
          <button
            className="btn btn-primary btn-block"
            onClick={() => {
              setAlertsOpen(false)
              go('parts')
            }}
          >
            Buka daftar sparepart
            <ArrowRight size={15} />
          </button>
        }
      >
        <div className="sheet-body">
          {alerts.length === 0 ? (
            <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span
                className="stat-icon"
                style={{ background: 'rgba(61,220,151,.12)', color: 'var(--green)' }}
              >
                <Check size={18} />
              </span>
              <div>
                <p style={{ fontSize: 12.5, fontWeight: 650 }}>Tidak ada pengingat</p>
                <p className="hint" style={{ marginTop: 2 }}>
                  Semua sparepart ada dalam interval aman. Terus perbarui odometer.
                </p>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {alerts.map((stat) => {
                const metaStatus = STATUS_META[stat.status]
                return (
                  <button
                    key={stat.part.id}
                    className="list-item"
                    onClick={() => {
                      setAlertsOpen(false)
                      go('parts')
                    }}
                  >
                    <span
                      className="list-icon"
                      style={{ background: metaStatus.bg, color: metaStatus.color }}
                    >
                      {stat.status === 'overdue' ? <Siren size={16} /> : <Wrench size={16} />}
                    </span>
                    <span className="list-main">
                      <span className="list-title">{stat.part.name}</span>
                      <span className="list-sub" style={{ color: metaStatus.color }}>
                        {partRemainingLabel(stat)}
                      </span>
                    </span>
                    <span className="list-meta">
                      <span className="lm-main" style={{ color: metaStatus.color }}>
                        {Math.min(999, Math.round(stat.progress * 100))}%
                      </span>
                      <span className="lm-sub">pemakaian</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
          {data.settings.notifications ? (
            <p className="hint" style={{ textAlign: 'center' }}>
              Notifikasi browser aktif. Pengingat dikirim maksimal sekali sehari.
            </p>
          ) : (
            <p className="hint" style={{ textAlign: 'center' }}>
              Aktifkan notifikasi di menu Lainnya agar pengingat muncul otomatis.
            </p>
          )}
        </div>
      </Sheet>
    </div>
  )
}

function BottomNav({ page, onChange }: { page: Page; onChange: (page: Page) => void }) {
  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      <button
        className={`nav-item ${page === 'home' ? 'active' : ''}`}
        onClick={() => onChange('home')}
      >
        <House size={19} />
        Beranda
      </button>
      <button
        className={`nav-item ${page === 'parts' ? 'active' : ''}`}
        onClick={() => onChange('parts')}
      >
        <Wrench size={19} />
        Sparepart
      </button>
      <button
        className={`nav-ride ${page === 'ride' ? 'active' : ''}`}
        onClick={() => onChange('ride')}
        aria-label="GPS Ride"
      >
        <span className="ride-fab">
          <Navigation size={21} />
        </span>
        Ride
      </button>
      <button
        className={`nav-item ${page === 'history' ? 'active' : ''}`}
        onClick={() => onChange('history')}
      >
        <HistoryIcon size={19} />
        Riwayat
      </button>
      <button
        className={`nav-item ${page === 'more' ? 'active' : ''}`}
        onClick={() => onChange('more')}
      >
        <Settings size={19} />
        Lainnya
      </button>
    </nav>
  )
}
