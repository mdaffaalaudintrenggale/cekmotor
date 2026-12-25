import { ArrowRight, Bike, CalendarClock, Gauge, MapPin, ShieldCheck, Wrench } from 'lucide-react'
import { APP_NAME } from '../lib/constants'

export function Onboarding({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="onboarding">
      <div className="ob-logo">
        <Bike size={32} />
      </div>
      <p className="eyebrow">{APP_NAME}</p>
      <h1 className="ob-title">
        Rawat motor,
        <br />
        <span>tanpa lupa.</span>
      </h1>
      <p className="ob-desc">
        Pantau sisa kilometer sparepart, catat servis dan BBM, ingat masa berlaku surat, dan rekam
        perjalanan GPS. Semua kebutuhan perawatan motor dalam satu aplikasi.
      </p>

      <div className="ob-features">
        <div className="ob-feature">
          <span className="obf-icon">
            <Gauge size={17} />
          </span>
          <span>Pengingat ganti sparepart berbasis kilometer</span>
        </div>
        <div className="ob-feature">
          <span className="obf-icon">
            <Wrench size={17} />
          </span>
          <span>Riwayat servis, BBM, dan biaya yang rapi</span>
        </div>
        <div className="ob-feature">
          <span className="obf-icon">
            <CalendarClock size={17} />
          </span>
          <span>Pengingat STNK, pajak, dan dokumen penting</span>
        </div>
        <div className="ob-feature">
          <span className="obf-icon">
            <MapPin size={17} />
          </span>
          <span>GPS tracking — jarak otomatis masuk odometer</span>
        </div>
        <div className="ob-feature">
          <span className="obf-icon">
            <ShieldCheck size={17} />
          </span>
          <span>Data tersimpan lokal, tanpa akun</span>
        </div>
      </div>

      <button className="btn btn-primary btn-block" onClick={onCreate} style={{ height: 50 }}>
        Tambahkan motor
        <ArrowRight size={16} />
      </button>
      <p className="ob-foot">Gratis · Bisa dipasang di layar utama HP</p>
    </div>
  )
}
