import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  BatteryCharging,
  Bike,
  Crosshair,
  Gauge,
  Navigation,
  Play,
  Plus,
  Sparkles,
  Square,
  Timer,
  TrendingUp,
} from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { Geolocation } from '@capacitor/geolocation'
import { MapView, type LivePosition } from '../components/MapView'
import { ConfirmSheet, EmptyState, Sheet, useToast } from '../components/ui'
import type { Page } from '../lib/nav'
import { actions, useActiveMotor, useAppData } from '../lib/store'
import { RideTracker, hasNativeTracker, type TrackerStatus } from '../lib/rideTracker'
import type { LatLng } from '../lib/types'
import { APP_NAME } from '../lib/constants'
import {
  formatClock,
  formatDistance,
  formatDuration,
  formatNumber,
  haversine,
  motorTitle,
  supportGeolocation,
} from '../lib/utils'

interface RideSummary {
  startedAt: string
  endedAt: string
  distanceKm: number
  durationSec: number
  avgSpeed: number
  maxSpeed: number
  route: LatLng[]
  simulated: boolean
}

function geolocationMessage(code: number): string {
  if (code === 1) {
    return Capacitor.isNativePlatform()
      ? `Izin lokasi ditolak. Aktifkan izin lokasi ${APP_NAME} di pengaturan Android.`
      : 'Izin lokasi ditolak. Aktifkan akses lokasi untuk situs ini di pengaturan browser.'
  }
  if (code === 2) return 'Lokasi tidak tersedia. Pastikan GPS aktif dan kamu berada di area terbuka.'
  return 'Pencarian lokasi habis waktu. Coba lagi sebentar.'
}

async function ensureLocationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return supportGeolocation()
  try {
    const current = await Geolocation.checkPermissions()
    if (current.location === 'granted') return true
    const requested = await Geolocation.requestPermissions()
    return requested.location === 'granted'
  } catch {
    return false
  }
}

function buildSimulationRoute(base: LivePosition): LatLng[] {
  const offsets: Array<[number, number]> = [
    [0, 0],
    [0.00035, 0.00025],
    [0.0009, 0.00045],
    [0.0014, 0.00025],
    [0.0017, -0.00015],
    [0.0014, -0.00055],
    [0.0008, -0.00075],
    [0.0002, -0.00065],
    [-0.00025, -0.00035],
    [-0.0004, 0.00005],
    [-0.0002, 0.0004],
    [0, 0.0003],
    [0, 0],
  ]

  const waypoints = offsets.map(([dLat, dLng]) => [base.lat + dLat, base.lng + dLng] as LatLng)
  const dense: LatLng[] = []

  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const [aLat, aLng] = waypoints[i]
    const [bLat, bLng] = waypoints[i + 1]
    for (let step = 0; step < 8; step += 1) {
      const t = step / 8
      dense.push([aLat + (bLat - aLat) * t, aLng + (bLng - aLng) * t])
    }
  }
  dense.push(waypoints[waypoints.length - 1])
  return dense
}

export function Ride({ go }: { go: (page: Page) => void }) {
  const data = useAppData()
  const motor = useActiveMotor()
  const toast = useToast()
  const native = hasNativeTracker()

  const [pos, setPos] = useState<LivePosition | null>(null)
  const [posError, setPosError] = useState<string | null>(null)
  const [following, setFollowing] = useState(true)
  const [tracking, setTracking] = useState(false)
  const [simulating, setSimulating] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [distanceKm, setDistanceKm] = useState(0)
  const [liveSpeed, setLiveSpeed] = useState(0)
  const [maxSpeed, setMaxSpeed] = useState(0)
  const [points, setPoints] = useState<LatLng[]>([])
  const [summary, setSummary] = useState<RideSummary | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [kmOpen, setKmOpen] = useState(false)
  const [kmValue, setKmValue] = useState('1')

  const trackingRef = useRef(false)
  const startTsRef = useRef<number | null>(null)
  const startedAtRef = useRef<string | null>(null)
  const lastPointRef = useRef<{ lat: number; lng: number; ts: number } | null>(null)
  const lastTickRef = useRef(0)
  const pointsRef = useRef<LatLng[]>([])
  const distRef = useRef(0)
  const maxRef = useRef(0)
  const speedRef = useRef(0)
  const simTimerRef = useRef<number | null>(null)
  const posRef = useRef<LivePosition | null>(null)
  const simIndexRef = useRef(0)
  const syncedRef = useRef(0)
  const summaryRef = useRef<RideSummary | null>(null)

  posRef.current = pos

  const ingest = useCallback(
    (lat: number, lng: number, accuracy: number | null, rawSpeed: number | null, timestamp: number) => {
      const next: LivePosition = { lat, lng, accuracy }
      setPos(next)
      setPosError(null)
      lastTickRef.current = Date.now()

      if (!trackingRef.current) return

      const now = timestamp || Date.now()
      const prev = lastPointRef.current
      let segmentKm = 0

      if (prev) {
        const dt = Math.max(0.2, (now - prev.ts) / 1000)
        segmentKm = haversine([prev.lat, prev.lng], [lat, lng])
        const trusted = !accuracy || accuracy <= 80
        if (trusted && segmentKm >= 0.0025 && segmentKm <= 0.4) {
          distRef.current += segmentKm
          setDistanceKm(distRef.current)
        }
        const derived = (segmentKm / dt) * 3600
        const speedKmh = rawSpeed !== null && rawSpeed >= 0 ? rawSpeed * 3.6 : derived
        const safeSpeed = Math.min(140, Math.max(0, speedKmh))
        const smoothed = speedRef.current * 0.4 + safeSpeed * 0.6
        speedRef.current = smoothed
        setLiveSpeed(smoothed)
        if (smoothed > maxRef.current) {
          maxRef.current = smoothed
          setMaxSpeed(smoothed)
        }
      } else {
        lastPointRef.current = { lat, lng, ts: now }
      }

      lastPointRef.current = { lat, lng, ts: now }

      const lastRoutePoint = pointsRef.current[pointsRef.current.length - 1]
      if (!lastRoutePoint || haversine(lastRoutePoint, [lat, lng]) >= 0.01) {
        pointsRef.current = [...pointsRef.current, [lat, lng]]
        setPoints(pointsRef.current)
      }
    },
    [],
  )

  const applyMetrics = useCallback((status: TrackerStatus) => {
    distRef.current = status.distanceKm
    setDistanceKm(status.distanceKm)
    setElapsed(status.durationSec)
    setLiveSpeed(status.speedKmh)
    setMaxSpeed(status.maxSpeedKmh)
    maxRef.current = Math.max(maxRef.current, status.maxSpeedKmh)

    if (status.hasFix) {
      const next = {
        lat: status.lastLat,
        lng: status.lastLng,
        accuracy: status.accuracy || null,
      }
      posRef.current = next
      setPos(next)
      lastTickRef.current = Date.now()
    }

    if (status.startedAt > 0) {
      startTsRef.current = status.startedAt
      startedAtRef.current = new Date(status.startedAt).toISOString()
    }
  }, [])

  const applyStatus = useCallback(
    (status: TrackerStatus) => {
      const incoming = status.points ?? []
      if (incoming.length > 0) {
        pointsRef.current = [...pointsRef.current, ...incoming]
        setPoints(pointsRef.current)
      }
      syncedRef.current = status.pointCount
      applyMetrics(status)
    },
    [applyMetrics],
  )

  const replaceStatus = useCallback(
    (status: TrackerStatus) => {
      pointsRef.current = status.points ?? []
      setPoints(pointsRef.current)
      syncedRef.current = status.pointCount
      applyMetrics(status)
    },
    [applyMetrics],
  )

  const finalizeFromStatus = useCallback((status: TrackerStatus) => {
    if (summaryRef.current) return
    const endedAt = status.endedAt
      ? new Date(status.endedAt).toISOString()
      : new Date().toISOString()
    const durationSec = Math.max(1, status.durationSec)
    const next: RideSummary = {
      startedAt: status.startedAt
        ? new Date(status.startedAt).toISOString()
        : endedAt,
      endedAt,
      distanceKm: status.distanceKm,
      durationSec,
      avgSpeed: durationSec > 0 ? (status.distanceKm / durationSec) * 3600 : 0,
      maxSpeed: status.maxSpeedKmh,
      route: pointsRef.current,
      simulated: false,
    }
    summaryRef.current = next
    trackingRef.current = false
    setSummary(next)
    setTracking(false)
    setSimulating(false)
    setLiveSpeed(0)
    setFollowing(false)
  }, [])

  /* --------------------------------------------------------- pemulihan sesi */

  useEffect(() => {
    if (!native) return
    let cancelled = false

    async function restore() {
      try {
        const status = await RideTracker.status({ from: 0 })
        if (cancelled) return
        replaceStatus(status)

        if (status.active) {
          trackingRef.current = true
          setTracking(true)
          setSimulating(false)
          setFollowing(true)
          toast('Melanjutkan perekaman perjalanan', 'info')
        } else if (status.pending) {
          finalizeFromStatus(status)
        }
      } catch {
        // plugin tidak tersedia (mis. build web)
      }
    }

    void restore()
    return () => {
      cancelled = true
    }
  }, [native, replaceStatus, finalizeFromStatus, toast])

  /* ------------------------------------------------------------ posisi awal */

  useEffect(() => {
    if (native) {
      let cancelled = false
      void ensureLocationPermission().then((granted) => {
        if (cancelled) return
        if (!granted) {
          setPosError(geolocationMessage(1))
          return
        }
        Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 5000,
        })
          .then((position) => {
            if (cancelled) return
            setPos({
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              accuracy: position.coords.accuracy ?? null,
            })
          })
          .catch(() => {
            // biarkan peta di lokasi terakhir
          })
      })
      return () => {
        cancelled = true
      }
    }

    let webWatchId: number | null = null

    if (!supportGeolocation()) {
      setPosError('Perangkat ini tidak mendukung GPS. Kamu tetap bisa mencoba simulasi perjalanan.')
      return
    }

    webWatchId = navigator.geolocation.watchPosition(
      (position) => {
        ingest(
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy ?? null,
          position.coords.speed ?? null,
          position.timestamp || Date.now(),
        )
      },
      (error) => {
        setPosError(geolocationMessage(error.code))
      },
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 20000 },
    )

    return () => {
      if (webWatchId !== null) navigator.geolocation.clearWatch(webWatchId)
    }
  }, [native, ingest])

  /* ------------------------------------------------ sinkronisasi service asli */

  useEffect(() => {
    if (!native || simulating || !tracking) return
    let cancelled = false

    async function tick() {
      try {
        let status = await RideTracker.status({ from: syncedRef.current })
        if (cancelled) return
        if (status.pointCount < syncedRef.current) {
          status = await RideTracker.status({ from: 0 })
          pointsRef.current = []
          syncedRef.current = 0
          if (cancelled) return
        }
        applyStatus(status)
        if (!status.active && status.pending) {
          finalizeFromStatus(status)
        }
      } catch {
        // coba lagi di detak berikutnya
      }
    }

    void tick()
    const id = window.setInterval(tick, 1400)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [native, simulating, tracking, applyStatus, finalizeFromStatus])

  /* ------------------------------------------------------------------- timer */

  useEffect(() => {
    if (!tracking) return
    const timer = window.setInterval(() => {
      if (startTsRef.current) {
        setElapsed((Date.now() - startTsRef.current) / 1000)
      }
      if (!native && Date.now() - lastTickRef.current > 6000) {
        setLiveSpeed(0)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [tracking, native])

  useEffect(() => {
    return () => {
      if (simTimerRef.current) window.clearInterval(simTimerRef.current)
    }
  }, [])

  const recentTrips = useMemo(() => {
    if (!motor) return []
    return data.trips.filter((trip) => trip.motorId === motor.id).slice(0, 2)
  }, [data.trips, motor])

  function clearLiveState() {
    setDistanceKm(0)
    setElapsed(0)
    setLiveSpeed(0)
    setMaxSpeed(0)
    setPoints([])
    setSummary(null)
    summaryRef.current = null
    distRef.current = 0
    maxRef.current = 0
    speedRef.current = 0
    pointsRef.current = []
    syncedRef.current = 0
    lastPointRef.current = null
    lastTickRef.current = Date.now()
  }

  async function startTracking(mode: 'gps' | 'demo') {
    if (!motor || trackingRef.current) return

    if (mode === 'gps') {
      const granted = await ensureLocationPermission()
      if (!granted) {
        toast(
          Capacitor.isNativePlatform()
            ? `Izin lokasi dibutuhkan. Aktifkan izin lokasi untuk ${APP_NAME}.`
            : 'GPS tidak tersedia. Izinkan akses lokasi di browser ini.',
          'error',
        )
        return
      }
      if (trackingRef.current) return

      if (native) {
        try {
          await RideTracker.requestNotificationPermission()
          const status = await RideTracker.start({ motorName: motorTitle(motor) })
          clearLiveState()
          trackingRef.current = true
          setTracking(true)
          setSimulating(false)
          setFollowing(true)
          startTsRef.current = status.startedAt || Date.now()
          startedAtRef.current = new Date(startTsRef.current).toISOString()
          applyStatus(status)
          // Sebagian HP mematikan layanan latar belakang kalau aplikasi masih
          // ikut penghemat baterai. Minta pengecualian sekali saja.
          if (!localStorage.getItem('montorcheck.batteryAsked')) {
            localStorage.setItem('montorcheck.batteryAsked', '1')
            void RideTracker.requestIgnoreBatteryOptimizations().catch(() => {})
          }
          toast('Merekam. GPS tetap jalan saat layar mati.', 'info')
        } catch {
          toast('Gagal memulai GPS. Periksa izin lokasi dan notifikasi.', 'error')
        }
        return
      }
    }

    trackingRef.current = true
    setTracking(true)
    setFollowing(true)
    clearLiveState()
    startTsRef.current = Date.now()
    startedAtRef.current = new Date().toISOString()

    if (mode === 'gps') {
      setSimulating(false)
      if (posRef.current) {
        const start: LatLng = [posRef.current.lat, posRef.current.lng]
        pointsRef.current = [start]
        setPoints([start])
        lastPointRef.current = { lat: start[0], lng: start[1], ts: Date.now() }
      }
      toast('Mulai merekam perjalanan GPS', 'info')
      return
    }

    setSimulating(true)
    const base = posRef.current ?? { lat: -6.2615, lng: 106.8106 }
    const route = buildSimulationRoute(base)
    pointsRef.current = [route[0]]
    setPoints([route[0]])
    lastPointRef.current = { lat: route[0][0], lng: route[0][1], ts: Date.now() }
    simIndexRef.current = 1
    if (simTimerRef.current) window.clearInterval(simTimerRef.current)
    simTimerRef.current = window.setInterval(() => {
      const next = route[simIndexRef.current]
      if (!next) {
        void stopTracking()
        return
      }
      ingest(next[0], next[1], 4, null, Date.now())
      simIndexRef.current += 1
    }, 560)
    toast('Simulasi perjalanan dimulai', 'info')
  }

  async function stopTracking() {
    if (!trackingRef.current) return

    if (native && !simTimerRef.current) {
      try {
        const status = await RideTracker.stop()
        replaceStatus(status)
        finalizeFromStatus(status)
      } catch {
        trackingRef.current = false
        setTracking(false)
        toast('Gagal menghentikan perekaman', 'error')
      }
      return
    }

    trackingRef.current = false
    const wasSimulating = simTimerRef.current !== null
    if (simTimerRef.current) {
      window.clearInterval(simTimerRef.current)
      simTimerRef.current = null
    }

    const endedAt = new Date().toISOString()
    const durationSec = Math.max(1, (Date.now() - (startTsRef.current ?? Date.now())) / 1000)
    const distance = distRef.current
    const route = pointsRef.current.length > 0 ? pointsRef.current : []
    const next: RideSummary = {
      startedAt: startedAtRef.current ?? endedAt,
      endedAt,
      distanceKm: distance,
      durationSec,
      avgSpeed: durationSec > 0 ? (distance / durationSec) * 3600 : 0,
      maxSpeed: maxRef.current,
      route,
      simulated: wasSimulating,
    }
    summaryRef.current = next
    setTracking(false)
    setSimulating(false)
    setLiveSpeed(0)
    setElapsed(durationSec)
    setFollowing(false)
    setSummary(next)
  }

  function resetRide() {
    setSummary(null)
    setConfirmDiscard(false)
    summaryRef.current = null
    setPoints([])
    setDistanceKm(0)
    setElapsed(0)
    setLiveSpeed(0)
    setMaxSpeed(0)
    setFollowing(true)
    pointsRef.current = []
    syncedRef.current = 0
    distRef.current = 0
    maxRef.current = 0
    lastPointRef.current = null
    trackingRef.current = false
    if (native) {
      void RideTracker.clear().catch(() => {})
    }
  }

  function saveTrip() {
    if (!motor || !summary) return
    actions.addTrip({
      motorId: motor.id,
      startedAt: summary.startedAt,
      endedAt: summary.endedAt,
      distanceKm: summary.distanceKm,
      durationSec: summary.durationSec,
      avgSpeed: summary.avgSpeed,
      maxSpeed: summary.maxSpeed,
      route: summary.route,
    })
    toast(`Perjalanan tersimpan · +${formatDistance(summary.distanceKm)} ke odometer`)
    resetRide()
  }

  async function applyManualKm(amount: number) {
    if (!motor || !Number.isFinite(amount) || amount <= 0) return
    const rounded = Math.round(amount * 100) / 100

    if (summaryRef.current) {
      const next: RideSummary = {
        ...summaryRef.current,
        distanceKm: summaryRef.current.distanceKm + rounded,
        avgSpeed:
          summaryRef.current.durationSec > 0
            ? ((summaryRef.current.distanceKm + rounded) / summaryRef.current.durationSec) * 3600
            : 0,
      }
      summaryRef.current = next
      setSummary(next)
    } else if (trackingRef.current) {
      if (native) {
        try {
          const status = await RideTracker.addDistance({ km: rounded })
          applyMetrics(status)
        } catch {
          toast('Gagal menambah kilometer', 'error')
          return
        }
      } else {
        distRef.current += rounded
        setDistanceKm(distRef.current)
      }
    } else {
      actions.setOdometer(motor.id, Math.round((motor.odometer + rounded) * 100) / 100)
    }

    setKmOpen(false)
    setKmValue('1')
    toast(`+${formatNumber(rounded, 2)} km ditambahkan`)
  }

  if (!motor) {
    return (
      <EmptyState
        icon={<Bike size={22} />}
        title="Belum ada motor"
        description="Tambahkan motor dulu agar perjalanan GPS bisa tercatat ke odometer."
        action={
          <button className="btn btn-primary" onClick={() => go('more')}>
            Tambah motor
          </button>
        }
      />
    )
  }

  const gpsLabel = simulating
    ? 'Simulasi'
    : tracking
      ? 'Merekam · latar belakang'
      : pos
        ? 'GPS aktif'
        : 'Mencari GPS…'
  const pulseClass = simulating || tracking ? 'rec' : pos ? '' : 'off'

  return (
    <div className="ride-wrap">
      <div className="map-card">
        <MapView
          position={pos}
          route={points}
          recording={tracking}
          follow={tracking && following}
          showControls
          onUserMove={() => setFollowing(false)}
        />

        <div className="map-top">
          <span className="map-badge">
            <span className={`pulse ${pulseClass}`} />
            {gpsLabel}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            {pos?.accuracy ? (
              <span className="map-badge">± {Math.round(pos.accuracy)} m</span>
            ) : null}
          </div>
        </div>

        {tracking && (
          <div className="speed-hud">
            {simulating && <span className="rec-dot" />}
            <span className="sp-value">{Math.round(liveSpeed)}</span>
            <span className="sp-unit">km/jam</span>
          </div>
        )}

        <button
          type="button"
          className="map-hint"
          onClick={() => setFollowing(true)}
          style={{ border: '1px solid var(--border)' }}
        >
          {!following && pos
            ? 'Ketuk untuk mengikuti lokasi'
            : tracking
              ? simulating
                ? 'Mode simulasi rute'
                : 'Peta mengikuti perjalananmu'
              : 'Siap merekam perjalanan'}
        </button>
      </div>

      {posError && (
        <div className="gps-alert">
          <AlertTriangle size={16} />
          <span>{posError}</span>
        </div>
      )}

      <div className="ride-stats">
        <div className="ride-stat">
          <p className="rs-label">
            <Crosshair size={11} /> Jarak
          </p>
          <p className="rs-value">
            {formatNumber(distanceKm, 2)}
            <small>km</small>
          </p>
        </div>
        <div className="ride-stat">
          <p className="rs-label">
            <Timer size={11} /> Durasi
          </p>
          <p className="rs-value">{formatClock(elapsed)}</p>
        </div>
        <div className="ride-stat">
          <p className="rs-label">
            <TrendingUp size={11} /> Maks
          </p>
          <p className="rs-value">
            {Math.round(maxSpeed)}
            <small>km/j</small>
          </p>
        </div>
      </div>

      <button type="button" className="ride-km-btn" onClick={() => setKmOpen(true)}>
        <Plus size={15} />
        {tracking ? 'Tambah KM ke perjalanan ini' : 'Tambah kilometer manual'}
      </button>

      <div className="ride-controls">
        {tracking ? (
          <button className="ride-main-btn stop" onClick={() => void stopTracking()}>
            <Square size={17} fill="currentColor" />
            Selesai perjalanan
          </button>
        ) : (
          <button className="ride-main-btn start" onClick={() => void startTracking('gps')}>
            <Play size={17} fill="currentColor" />
            Mulai perjalanan
          </button>
        )}
        {!tracking && (
          <button
            className="sim-btn"
            onClick={() => void startTracking('demo')}
            aria-label="Simulasi perjalanan"
            title="Simulasi perjalanan"
          >
            <Sparkles size={18} />
          </button>
        )}
      </div>

      {native && (
        <p className="ride-note">
          <BatteryCharging size={13} />
          <span>
            GPS tetap merekam walau aplikasi ditutup, selama notifikasi merekam masih ada. Supaya
            tidak dimatikan penghemat baterai,{' '}
            <button
              type="button"
              className="inline-link"
              onClick={() => void RideTracker.requestIgnoreBatteryOptimizations().catch(() => {})}
            >
              izinkan tanpa batas baterai
            </button>
            .
          </span>
        </p>
      )}

      {!pos && !tracking && (
        <p className="hint" style={{ textAlign: 'center' }}>
          GPS butuh izin lokasi. Belum ada sinyal? Coba tombol simulasi untuk melihat cara kerja
          perekaman rute.
        </p>
      )}

      <section className="section" style={{ marginTop: 4 }}>
        <div className="section-head">
          <h2 className="section-title">Perjalanan terakhir</h2>
          <button className="link-btn" onClick={() => go('history')}>
            Lihat semua
          </button>
        </div>
        {recentTrips.length === 0 ? (
          <div className="card">
            <p style={{ fontSize: 12, fontWeight: 600 }}>Belum ada perjalanan tersimpan</p>
            <p className="hint" style={{ marginTop: 3 }}>
              Tekan Mulai perjalanan — jarak akan otomatis ditambahkan ke odometer saat disimpan.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recentTrips.map((trip) => (
              <button className="list-item" key={trip.id} onClick={() => go('history')}>
                <span
                  className="list-icon"
                  style={{ background: 'rgba(200,247,81,.12)', color: 'var(--lime)' }}
                >
                  <Navigation size={16} />
                </span>
                <span className="list-main">
                  <span className="list-title">
                    {new Date(trip.startedAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span className="list-sub">
                    {formatDuration(trip.durationSec)} · rata-rata {Math.round(trip.avgSpeed)} km/j
                  </span>
                </span>
                <span className="list-meta">
                  <span className="lm-main">{formatDistance(trip.distanceKm)}</span>
                  <span className="lm-sub">GPS</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <Sheet
        open={kmOpen}
        onClose={() => setKmOpen(false)}
        title="Tambah kilometer"
        subtitle={
          summary
            ? 'Menambah jarak ke perjalanan sebelum disimpan.'
            : tracking
              ? 'Menambah jarak ke perjalanan yang sedang direkam.'
              : 'Menambah kilometer langsung ke odometer motor.'
        }
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setKmOpen(false)}>
              Batal
            </button>
            <button
              className="btn btn-primary"
              onClick={() => void applyManualKm(Number(kmValue.replace(',', '.')))}
              disabled={!Number(kmValue.replace(',', '.')) || Number(kmValue.replace(',', '.')) <= 0}
            >
              Tambahkan
            </button>
          </>
        }
      >
        <div className="form">
          <div className="field">
            <label className="label" htmlFor="km-add-input">
              Jumlah kilometer
            </label>
            <div className="input-suffix">
              <input
                id="km-add-input"
                className="input"
                inputMode="decimal"
                autoFocus
                value={kmValue}
                onChange={(event) => {
                  const next = event.target.value.replace(/[^\d.,]/g, '')
                  setKmValue(next)
                }}
                placeholder="0"
                style={{ fontSize: 18, fontWeight: 650, height: 52 }}
              />
              <span>km</span>
            </div>
          </div>

          <div className="chip-row">
            {[0.5, 1, 5, 10].map((amount) => (
              <button
                key={amount}
                type="button"
                className="chip"
                onClick={() => setKmValue(String(amount))}
              >
                +{formatNumber(amount, amount % 1 === 0 ? 0 : 1)} km
              </button>
            ))}
          </div>

          <p className="hint">
            Dipakai kalau GPS sempat kehilangan sinyal atau odometer perlu dirapikan. Angka ini
            langsung masuk ke {tracking ? 'jarak perjalanan' : 'odometer'} dan ikut tersimpan.
          </p>
        </div>
      </Sheet>

      <Sheet
        open={Boolean(summary)}
        onClose={() => setConfirmDiscard(true)}
        title="Perjalanan selesai"
        subtitle="Simpan untuk menambahkan jarak ke odometer dan riwayat perjalanan."
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirmDiscard(true)}>
              Buang
            </button>
            <button
              className="btn btn-primary"
              onClick={saveTrip}
              disabled={!summary || summary.distanceKm < 0.01}
            >
              Simpan perjalanan
            </button>
          </>
        }
      >
        {summary && (
          <div className="sheet-body">
            {summary.route.length > 1 && (
              <div className="route-map">
                <MapView route={summary.route} fit />
              </div>
            )}

            <div className="card" style={{ textAlign: 'center', padding: 18 }}>
              <p className="hint">Jarak perjalanan</p>
              <p className="big-numbers" style={{ justifyContent: 'center', marginTop: 4 }}>
                <span className="bn-value">{formatNumber(summary.distanceKm, 2)}</span>
                <span className="bn-unit">km</span>
              </p>
              <p className="hint" style={{ marginTop: 4 }}>
                Odometer menjadi {formatNumber(motor.odometer + summary.distanceKm)} km
              </p>
              <div className="chip-row" style={{ justifyContent: 'center', marginTop: 10 }}>
                {[1, 5, 10].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    className="chip"
                    onClick={() => void applyManualKm(amount)}
                  >
                    +{amount} km
                  </button>
                ))}
              </div>
            </div>

            <div className="detail-grid">
              <div className="detail-box">
                <p className="db-label">
                  <Timer size={10} /> Durasi
                </p>
                <p className="db-value">{formatDuration(summary.durationSec)}</p>
              </div>
              <div className="detail-box">
                <p className="db-label">
                  <Gauge size={10} /> Rata-rata
                </p>
                <p className="db-value">{Math.round(summary.avgSpeed)} km/j</p>
              </div>
              <div className="detail-box">
                <p className="db-label">
                  <TrendingUp size={10} /> Kecepatan maks
                </p>
                <p className="db-value">{Math.round(summary.maxSpeed)} km/j</p>
              </div>
              <div className="detail-box">
                <p className="db-label">
                  <Sparkles size={10} /> Sumber
                </p>
                <p className="db-value">{summary.simulated ? 'Simulasi' : 'GPS'}</p>
              </div>
            </div>

            {summary.distanceKm < 0.01 && (
              <p className="hint" style={{ textAlign: 'center' }}>
                Jarak terlalu pendek untuk disimpan. Coba rekam perjalanan yang lebih jauh.
              </p>
            )}
          </div>
        )}
      </Sheet>

      <ConfirmSheet
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        onConfirm={() => {
          resetRide()
          toast('Perjalanan dibuang', 'info')
        }}
        title="Buang perjalanan?"
        message="Jarak perjalanan ini tidak akan ditambahkan ke odometer dan tidak masuk riwayat."
        confirmLabel="Buang"
      />
    </div>
  )
}
