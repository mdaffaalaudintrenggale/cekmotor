import { useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  Bell,
  Bike,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react'
import { ConfirmSheet, Toggle, useToast } from '../components/ui'
import { actions, useAppData } from '../lib/store'
import { RideTracker } from '../lib/rideTracker'
import type { Motorcycle } from '../lib/types'
import { APP_NAME, APP_VERSION } from '../lib/constants'
import {
  downloadFile,
  formatNumber,
  getDocumentStats,
  motorTitle,
  toISODate,
} from '../lib/utils'

type DataAction =
  | { kind: 'clear' }
  | { kind: 'import'; data: unknown }
  | { kind: 'deleteMotor'; motor: Motorcycle }
  | null

export function More({
  onAddMotor,
  onEditMotor,
  onOpenDocuments,
}: {
  onAddMotor: () => void
  onEditMotor: (motor: Motorcycle) => void
  onOpenDocuments: () => void
}) {
  const data = useAppData()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [dataAction, setDataAction] = useState<DataAction>(null)

  const activeMotor = data.motorcycles.find((motor) => motor.id === data.activeMotorId) ?? null
  const partCount = activeMotor
    ? data.parts.filter((part) => part.motorId === activeMotor.id).length
    : 0
  const docCount = activeMotor
    ? data.documents.filter((doc) => doc.motorId === activeMotor.id || doc.motorId === null).length
    : 0
  const docAttention = activeMotor
    ? data.documents
        .filter((doc) => doc.motorId === activeMotor.id || doc.motorId === null)
        .map((doc) => getDocumentStats(doc))
        .filter((stat) => stat.status !== 'ok').length
    : 0

  async function toggleNotifications(next: boolean) {
    if (!next) {
      actions.setNotifications(false)
      toast('Notifikasi dimatikan', 'info')
      return
    }
    if (Capacitor.isNativePlatform()) {
      await RideTracker.requestNotificationPermission().catch(() => {})
      actions.setNotifications(true)
      toast('Notifikasi aktif')
      return
    }
    if (typeof Notification === 'undefined') {
      toast('Browser ini belum mendukung notifikasi. Pengingat tetap tampil di aplikasi.', 'error')
      return
    }
    let permission = Notification.permission
    if (permission === 'default') {
      permission = await Notification.requestPermission()
    }
    if (permission !== 'granted') {
      toast('Izin notifikasi ditolak. Aktifkan dari pengaturan browser.', 'error')
      return
    }
    actions.setNotifications(true)
    toast('Pengingat aktif — kami kabari saat sparepart atau dokumen mendekati batas')
    new Notification(`${APP_NAME} aktif`, {
      body: 'Pengingat perawatan motor dan dokumen sudah dinyalakan.',
      icon: '/icon.svg',
    })
  }

  function handleExport() {
    downloadFile(`ceksepedah-${toISODate()}.json`, JSON.stringify(data, null, 2))
    toast('Data berhasil diekspor')
  }

  function handleExportCsv() {
    const motorName = (id: string) => {
      const found = data.motorcycles.find((motor) => motor.id === id)
      return found ? motorTitle(found) : ''
    }
    const header = [
      'Motor',
      'Jenis',
      'Tanggal',
      'Odometer (km)',
      'Liter',
      'Biaya (Rp)',
      'Keterangan',
    ]
    const rows: Array<Array<string | number>> = [
      ...data.services.map((service) => [
        motorName(service.motorId),
        'Servis',
        service.date,
        service.odometer,
        '',
        service.cost,
        [service.place, service.items.map((item) => item.name).join(', '), service.note]
          .filter(Boolean)
          .join(' - '),
      ]),
      ...data.fuelLogs.map((log) => [
        motorName(log.motorId),
        'BBM',
        log.date,
        log.odometer,
        log.liters,
        log.cost,
        log.note ?? '',
      ]),
    ].sort((a, b) => String(b[2]).localeCompare(String(a[2])))

    const cell = (value: string | number) => {
      const text = String(value)
      return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
    }
    const csv =
      '\uFEFF' +
      [header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')

    downloadFile(`ceksepedah-${toISODate()}.csv`, csv, 'text/csv;charset=utf-8')
    toast('CSV diekspor · bisa dibuka di Excel atau Google Sheets')
  }

  async function handleImportFile(file: File | null) {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as unknown
      setDataAction({ kind: 'import', data: parsed })
    } catch {
      toast(`File tidak valid. Gunakan file ekspor ${APP_NAME}.`, 'error')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  function handleConfirm() {
    if (!dataAction) return
    if (dataAction.kind === 'clear') {
      actions.clearAll()
      toast('Semua data dihapus', 'info')
    } else if (dataAction.kind === 'import') {
      const ok = actions.importData(dataAction.data)
      toast(
        ok ? 'Data berhasil diimpor' : `Format file tidak cocok dengan ${APP_NAME}`,
        ok ? 'success' : 'error',
      )
    } else if (dataAction.kind === 'deleteMotor') {
      actions.deleteMotorcycle(dataAction.motor.id)
      toast(`${motorTitle(dataAction.motor)} dihapus`, 'info')
    }
    setDataAction(null)
  }

  const confirmContent = (() => {
    if (!dataAction) return { title: '', message: '' }
    if (dataAction.kind === 'clear') {
      return {
        title: 'Hapus semua data?',
        message: 'Seluruh motor, sparepart, riwayat servis, perjalanan, dan dokumen akan dihapus permanen.',
      }
    }
    if (dataAction.kind === 'import') {
      return {
        title: 'Impor data?',
        message: 'Data saat ini akan diganti dengan isi file yang kamu pilih.',
      }
    }
    return {
      title: 'Hapus motor?',
      message: `${motorTitle(dataAction.motor)} beserta sparepart, servis, perjalanan, dan dokumen khusus motor ini akan dihapus. Dokumen pribadi tetap tersimpan.`,
    }
  })()

  return (
    <div>
      <div className="profile-card">
        <span className="motor-avatar">
          <Bike size={23} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: '-.01em' }}>
            {activeMotor ? motorTitle(activeMotor) : 'Belum ada motor'}
          </p>
          <p className="hint" style={{ marginTop: 3 }}>
            {activeMotor
              ? `${activeMotor.plate || 'Tanpa plat'} · ${formatNumber(activeMotor.odometer)} km · ${partCount} sparepart`
              : 'Tambahkan motor untuk memulai'}
          </p>
        </div>
        {activeMotor && (
          <button className="icon-btn" onClick={() => onEditMotor(activeMotor)} aria-label="Edit motor">
            <Wrench size={16} />
          </button>
        )}
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Motor saya</h2>
          <button className="link-btn" onClick={onAddMotor}>
            <Plus size={12} /> Tambah
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {data.motorcycles.map((motor) => {
            const active = motor.id === data.activeMotorId
            return (
              <div key={motor.id} style={{ display: 'flex', gap: 6 }}>
                <button
                  className="list-item"
                  style={{
                    flex: 1,
                    borderColor: active ? 'rgba(200,247,81,.35)' : undefined,
                    background: active ? 'rgba(200,247,81,.045)' : undefined,
                  }}
                  onClick={() => {
                    actions.setActiveMotor(motor.id)
                    toast(`Motor aktif: ${motorTitle(motor)}`, 'info')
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
                    <span className="list-title">{motorTitle(motor)}</span>
                    <span className="list-sub">
                      {motor.plate || 'Tanpa plat'} · {motor.year}
                    </span>
                  </span>
                  <span className="list-meta">
                    <span className="lm-main">{formatNumber(motor.odometer)}</span>
                    <span className="lm-sub">km</span>
                  </span>
                  {active && (
                    <span
                      className="status-pill"
                      style={{
                        color: 'var(--lime)',
                        background: 'var(--lime-soft)',
                        border: '1px solid rgba(200,247,81,.25)',
                      }}
                    >
                      Aktif
                    </span>
                  )}
                </button>
                <button
                  className="icon-btn"
                  onClick={() => setDataAction({ kind: 'deleteMotor', motor })}
                  aria-label={`Hapus ${motorTitle(motor)}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            )
          })}
          {data.motorcycles.length === 0 && (
            <button className="list-item" onClick={onAddMotor}>
              <span className="list-icon" style={{ background: 'var(--lime-soft)', color: 'var(--lime)' }}>
                <Plus size={17} />
              </span>
              <span className="list-main">
                <span className="list-title">Tambah motor pertama</span>
                <span className="list-sub">Data tersimpan otomatis di perangkat ini</span>
              </span>
              <ChevronRight size={15} className="chev" />
            </button>
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Pengingat</h2>
        </div>
        <div className="menu-group">
          <button className="menu-item" onClick={onOpenDocuments}>
            <span className="mi-icon">
              <FileText size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Dokumen & surat</span>
              <span className="mi-sub">
                {docCount === 0
                  ? 'STNK, pajak, ganti plat, asuransi, SIM'
                  : docAttention > 0
                    ? `${docCount} dokumen · ${docAttention} perlu perhatian`
                    : `${docCount} dokumen · semua masih berlaku`}
              </span>
            </span>
            {docAttention > 0 && (
              <span
                className="status-pill"
                style={{ color: 'var(--amber)', background: 'rgba(255,184,77,.12)' }}
              >
                {docAttention}
              </span>
            )}
            <ChevronRight size={15} className="chev" />
          </button>
          <div className="menu-item">
            <span className="mi-icon">
              <Bell size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Notifikasi perawatan</span>
              <span className="mi-sub">
                Pengingat sparepart dan dokumen, plus info jarak dan kecepatan saat merekam
                perjalanan.
              </span>
            </span>
            <Toggle
              checked={data.settings.notifications}
              onChange={toggleNotifications}
              label="Notifikasi perawatan"
            />
          </div>
          <div className="menu-item" style={{ cursor: 'default' }}>
            <span className="mi-icon">
              <ShieldCheck size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Pengingat di aplikasi</span>
              <span className="mi-sub">
                Status sparepart dihitung ulang tiap odometer berubah; masa berlaku dokumen dicek
                tiap hari.
              </span>
            </span>
            <span className="status-pill" style={{ color: 'var(--green)', background: 'rgba(61,220,151,.1)' }}>
              Aktif
            </span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Data saya</h2>
        </div>
        <div className="menu-group">
          <button className="menu-item" onClick={handleExport}>
            <span className="mi-icon">
              <Download size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Ekspor data</span>
              <span className="mi-sub">Simpan cadangan ke file JSON</span>
            </span>
            <ChevronRight size={15} className="chev" />
          </button>
          <button className="menu-item" onClick={() => fileRef.current?.click()}>
            <span className="mi-icon">
              <Upload size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Impor data</span>
              <span className="mi-sub">Pulihkan dari file cadangan</span>
            </span>
            <ChevronRight size={15} className="chev" />
          </button>
          <button className="menu-item" onClick={handleExportCsv}>
            <span className="mi-icon">
              <FileSpreadsheet size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Ekspor CSV</span>
              <span className="mi-sub">Servis dan BBM untuk spreadsheet</span>
            </span>
            <ChevronRight size={15} className="chev" />
          </button>
          <button className="menu-item danger" onClick={() => setDataAction({ kind: 'clear' })}>
            <span className="mi-icon">
              <Trash2 size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Hapus semua data</span>
              <span className="mi-sub">Mulai dari awal tanpa data</span>
            </span>
            <ChevronRight size={15} className="chev" />
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(event) => handleImportFile(event.target.files?.[0] ?? null)}
        />
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Cara kerja</h2>
        </div>
        <div className="menu-group">
          <div className="menu-item" style={{ cursor: 'default' }}>
            <span className="mi-icon" style={{ color: 'var(--green)' }}>
              <ShieldCheck size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Aman</span>
              <span className="mi-sub">Pemakaian masih di bawah 80% interval kilometer.</span>
            </span>
          </div>
          <div className="menu-item" style={{ cursor: 'default' }}>
            <span className="mi-icon" style={{ color: 'var(--amber)' }}>
              <Wrench size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Segera</span>
              <span className="mi-sub">Sudah 80–100% interval. Siapkan penggantian.</span>
            </span>
          </div>
          <div className="menu-item" style={{ cursor: 'default' }}>
            <span className="mi-icon" style={{ color: 'var(--red)' }}>
              <Bell size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">Terlambat</span>
              <span className="mi-sub">Melewati batas kilometer atau bulan. Ganti segera.</span>
            </span>
          </div>
        </div>
        <div className="info-banner" style={{ marginTop: 10 }}>
          <Info size={15} />
          <span>
            Sisa kilometer dihitung dari <strong>odometer motor − kilometer terakhir ganti</strong>.
            Interval bulan juga dicek, lalu dipakai yang paling mendesak. Simpan catatan servis agar
            kedua angka ikut diperbarui.
          </span>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">{Capacitor.isNativePlatform() ? 'Aplikasi Android' : 'Pasang di HP'}</h2>
        </div>
        <div className="menu-group">
          <div className="menu-item" style={{ cursor: 'default' }}>
            <span className="mi-icon" style={{ color: 'var(--lime)' }}>
              <Smartphone size={16} />
            </span>
            <span className="mi-main">
              <span className="mi-title">
                {Capacitor.isNativePlatform() ? 'Versi Android aktif' : 'Jadikan aplikasi layar utama'}
              </span>
              <span className="mi-sub">
                {Capacitor.isNativePlatform()
                  ? 'GPS memakai sensor HP langsung. Data tetap tersimpan di perangkat, tanpa akun.'
                  : 'Android/iOS: buka menu browser → “Tambahkan ke layar utama”. GPS bisa dipakai seperti aplikasi biasa.'}
              </span>
            </span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="card" style={{ textAlign: 'center', padding: 20 }}>
          <span
            className="empty-icon"
            style={{ margin: '0 auto 10px', color: 'var(--lime)', background: 'var(--lime-soft)' }}
          >
            <Sparkles size={20} />
          </span>
          <p style={{ fontSize: 13, fontWeight: 700 }}>
            {APP_NAME} v{APP_VERSION}
          </p>
          <p className="hint" style={{ marginTop: 3 }}>
            Cek sparepart, pantau kilometer, catat BBM, ingat dokumen, rekam rute GPS.
          </p>
          <p className="hint" style={{ marginTop: 8, fontSize: 9.5 }}>
            Data disimpan lokal di perangkat kamu. Ekspor berkala untuk cadangan.
          </p>
        </div>
      </section>

      <ConfirmSheet
        open={dataAction !== null}
        onClose={() => setDataAction(null)}
        onConfirm={handleConfirm}
        title={confirmContent.title}
        message={confirmContent.message}
        confirmLabel={dataAction?.kind === 'clear' || dataAction?.kind === 'deleteMotor' ? 'Hapus' : 'Lanjutkan'}
      />
    </div>
  )
}
