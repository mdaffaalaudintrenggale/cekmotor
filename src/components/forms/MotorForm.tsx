import { useEffect, useState } from 'react'
import { Bike, Save } from 'lucide-react'
import { MOTOR_TYPE_LABEL } from '../../lib/constants'
import { actions } from '../../lib/store'
import type { Motorcycle, MotorType } from '../../lib/types'
import { Sheet, Toggle, useToast } from '../ui'

const BRANDS = ['Honda', 'Yamaha', 'Suzuki', 'Kawasaki', 'Vespa', 'Royal Enfield']

export function MotorForm({
  open,
  onClose,
  initial,
}: {
  open: boolean
  onClose: () => void
  initial?: Motorcycle | null
}) {
  const toast = useToast()
  const [brand, setBrand] = useState('Honda')
  const [model, setModel] = useState('')
  const [type, setType] = useState<MotorType>('matic')
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [plate, setPlate] = useState('')
  const [color, setColor] = useState('')
  const [odometer, setOdometer] = useState('0')
  const [useDefaults, setUseDefaults] = useState(true)

  useEffect(() => {
    if (!open) return
    setBrand(initial?.brand ?? 'Honda')
    setModel(initial?.model ?? '')
    setType(initial?.type ?? 'matic')
    setYear(String(initial?.year ?? new Date().getFullYear()))
    setPlate(initial?.plate ?? '')
    setColor(initial?.color ?? '')
    setOdometer(String(initial?.odometer ?? 0))
    setUseDefaults(!initial)
  }, [open, initial])

  const isEdit = Boolean(initial)

  function handleSubmit() {
    if (!brand.trim() || !model.trim()) {
      toast('Merek dan model motor wajib diisi', 'error')
      return
    }
    const yearNumber = Number(year)
    const odoNumber = Number(odometer)
    if (!Number.isFinite(yearNumber) || yearNumber < 1980 || yearNumber > new Date().getFullYear() + 1) {
      toast('Tahun motor tidak valid', 'error')
      return
    }
    if (!Number.isFinite(odoNumber) || odoNumber < 0) {
      toast('Odometer tidak valid', 'error')
      return
    }

    if (initial) {
      actions.updateMotorcycle(initial.id, {
        brand: brand.trim(),
        model: model.trim(),
        type,
        year: yearNumber,
        plate: plate.trim().toUpperCase(),
        color: color.trim(),
        odometer: Math.round(odoNumber),
      })
      toast('Data motor diperbarui')
    } else {
      actions.addMotorcycle({
        brand,
        model,
        type,
        year: yearNumber,
        plate,
        color,
        odometer: odoNumber,
        useDefaultParts: useDefaults,
      })
      toast('Motor berhasil ditambahkan')
    }
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit motor' : 'Tambah motor'}
      subtitle={
        isEdit
          ? 'Perbarui identitas dan odometer motor kamu.'
          : 'Data motor dipakai untuk menghitung interval sparepart dan perjalanan GPS.'
      }
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" onClick={handleSubmit}>
            <Save size={15} />
            {isEdit ? 'Simpan' : 'Tambah motor'}
          </button>
        </>
      }
    >
      <div className="form">
        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="motor-brand">
              Merek
            </label>
            <input
              id="motor-brand"
              className="input"
              list="brand-options"
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              placeholder="Honda"
            />
            <datalist id="brand-options">
              {BRANDS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
          <div className="field">
            <label className="label" htmlFor="motor-model">
              Model
            </label>
            <input
              id="motor-model"
              className="input"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="Vario 160"
            />
          </div>
        </div>

        <div className="field">
          <span className="label">Tipe transmisi</span>
          <div className="segmented">
            {(Object.keys(MOTOR_TYPE_LABEL) as MotorType[]).map((item) => (
              <button
                key={item}
                type="button"
                className={`segment ${type === item ? 'active' : ''}`}
                onClick={() => setType(item)}
              >
                {MOTOR_TYPE_LABEL[item]}
              </button>
            ))}
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="motor-year">
              Tahun
            </label>
            <input
              id="motor-year"
              className="input"
              inputMode="numeric"
              value={year}
              onChange={(event) => setYear(event.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="motor-plate">
              Nomor polisi
            </label>
            <input
              id="motor-plate"
              className="input"
              value={plate}
              onChange={(event) => setPlate(event.target.value.toUpperCase())}
              placeholder="B 1234 XYZ"
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="motor-color">
              Warna
            </label>
            <input
              id="motor-color"
              className="input"
              value={color}
              onChange={(event) => setColor(event.target.value)}
              placeholder="Hitam Doff"
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="motor-odo">
              Odometer saat ini
            </label>
            <div className="input-suffix">
              <input
                id="motor-odo"
                className="input"
                inputMode="numeric"
                value={odometer}
                onChange={(event) => setOdometer(event.target.value.replace(/\D/g, ''))}
              />
              <span>km</span>
            </div>
          </div>
        </div>

        {!isEdit && (
          <div
            className="list-item"
            style={{ cursor: 'pointer' }}
            onClick={() => setUseDefaults((prev) => !prev)}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') setUseDefaults((prev) => !prev)
            }}
          >
            <span className="list-icon" style={{ background: 'var(--lime-soft)', color: 'var(--lime)' }}>
              <Bike size={17} />
            </span>
            <span className="list-main">
              <span className="list-title">Paket sparepart standar</span>
              <span className="list-sub">Isi otomatis sesuai tipe motor</span>
            </span>
            <Toggle checked={useDefaults} onChange={setUseDefaults} label="Paket sparepart standar" />
          </div>
        )}

        <p className="hint">
          Odometer dipakai sebagai dasar perhitungan sisa kilometer sparepart. Kamu tetap bisa
          memperbaruinya kapan saja dari Beranda.
        </p>
      </div>
    </Sheet>
  )
}
