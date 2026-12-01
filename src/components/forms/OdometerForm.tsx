import { useEffect, useState } from 'react'
import { Gauge, Save } from 'lucide-react'
import { actions } from '../../lib/store'
import type { Motorcycle } from '../../lib/types'
import { formatNumber } from '../../lib/utils'
import { Sheet, useToast } from '../ui'

export function OdometerForm({
  open,
  onClose,
  motor,
}: {
  open: boolean
  onClose: () => void
  motor: Motorcycle
}) {
  const toast = useToast()
  const [mode, setMode] = useState<'set' | 'add'>('set')
  const [value, setValue] = useState(String(motor.odometer))

  useEffect(() => {
    if (!open) return
    setMode('set')
    setValue(String(motor.odometer))
  }, [open, motor.odometer])

  function handleSubmit() {
    const number = Number(value)
    if (!Number.isFinite(number) || number < 0) {
      toast('Masukkan angka yang valid', 'error')
      return
    }
    if (mode === 'add' && number > 5000) {
      toast('Tambahan jarak maksimal 5.000 km', 'error')
      return
    }

    if (mode === 'set') {
      actions.setOdometer(motor.id, number)
      toast('Odometer diperbarui')
    } else {
      actions.addOdometer(motor.id, number)
      toast(`${formatNumber(number)} km ditambahkan ke odometer`)
    }
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Perbarui odometer"
      subtitle={`Odometer tercatat: ${formatNumber(motor.odometer)} km`}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" onClick={handleSubmit}>
            <Save size={15} />
            Simpan
          </button>
        </>
      }
    >
      <div className="form">
        <div className="segmented">
          <button
            type="button"
            className={`segment ${mode === 'set' ? 'active' : ''}`}
            onClick={() => setMode('set')}
          >
            Set total
          </button>
          <button
            type="button"
            className={`segment ${mode === 'add' ? 'active' : ''}`}
            onClick={() => setMode('add')}
          >
            Tambah jarak
          </button>
        </div>

        <div className="field">
          <label className="label" htmlFor="odo-input">
            {mode === 'set' ? 'Odometer baru' : 'Jarak yang ditempuh'}
          </label>
          <div className="input-suffix">
            <input
              id="odo-input"
              className="input"
              inputMode="numeric"
              autoFocus
              value={value}
              onChange={(event) => setValue(event.target.value.replace(/\D/g, ''))}
              placeholder="0"
              style={{ fontSize: 18, fontWeight: 650, height: 52 }}
            />
            <span>km</span>
          </div>
        </div>

        {mode === 'add' && (
          <>
            <div className="chip-row">
              {[10, 25, 50, 100].map((amount) => (
                <button key={amount} className="chip" onClick={() => setValue(String(amount))}>
                  +{amount} km
                </button>
              ))}
            </div>
            <div className="info-banner">
              <Gauge size={16} />
              <span>
                Hasil akhir: <strong>{formatNumber(motor.odometer + (Number(value) || 0))} km</strong>.
                Gunakan GPS Ride untuk mencatat jarak perjalanan secara otomatis.
              </span>
            </div>
          </>
        )}

        {mode === 'set' && (
          <p className="hint">
            Isi dengan angka pada speedometer. Data ini memengaruhi perhitungan sisa kilometer semua
            sparepart. Angka tidak bisa lebih kecil dari nol.
          </p>
        )}
      </div>
    </Sheet>
  )
}
