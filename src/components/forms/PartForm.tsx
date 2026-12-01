import { useEffect, useMemo, useState } from 'react'
import { Save } from 'lucide-react'
import { CATEGORY_META, CATEGORY_ORDER, defaultPartsFor } from '../../lib/constants'
import { actions } from '../../lib/store'
import type { Motorcycle, Part, PartCategory } from '../../lib/types'
import { toISODate } from '../../lib/utils'
import { Sheet, useToast } from '../ui'

export function PartForm({
  open,
  onClose,
  motor,
  initial,
}: {
  open: boolean
  onClose: () => void
  motor: Motorcycle
  initial?: Part | null
}) {
  const toast = useToast()
  const templates = useMemo(() => defaultPartsFor(motor.type), [motor.type])

  const [name, setName] = useState('')
  const [category, setCategory] = useState<PartCategory>('mesin')
  const [intervalKm, setIntervalKm] = useState('3000')
  const [intervalMonths, setIntervalMonths] = useState('')
  const [lastServiceKm, setLastServiceKm] = useState(String(motor.odometer))
  const [lastServiceDate, setLastServiceDate] = useState(toISODate())
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    setName(initial?.name ?? '')
    setCategory(initial?.category ?? 'mesin')
    setIntervalKm(String(initial?.intervalKm ?? 3000))
    setIntervalMonths(initial?.intervalMonths ? String(initial.intervalMonths) : '')
    setLastServiceKm(String(initial?.lastServiceKm ?? motor.odometer))
    setLastServiceDate(initial?.lastServiceDate ?? toISODate())
    setNote(initial?.note ?? '')
  }, [open, initial, motor.odometer])

  function applyTemplate(value: string) {
    const tpl = templates.find((item) => item.name === value)
    if (!tpl) return
    setName(tpl.name)
    setCategory(tpl.category)
    setIntervalKm(String(tpl.intervalKm))
    setIntervalMonths(tpl.intervalMonths ? String(tpl.intervalMonths) : '')
  }

  function handleSubmit() {
    if (!name.trim()) {
      toast('Nama sparepart wajib diisi', 'error')
      return
    }
    const km = Number(intervalKm)
    const months = Number(intervalMonths)
    const odo = Number(lastServiceKm)

    if (!Number.isFinite(km) || km <= 0) {
      toast('Interval kilometer harus lebih dari 0', 'error')
      return
    }
    if (!Number.isFinite(odo) || odo < 0) {
      toast('Kilometer terakhir ganti tidak valid', 'error')
      return
    }

    const payload = {
      name,
      category,
      intervalKm: km,
      intervalMonths: Number.isFinite(months) && months > 0 ? months : null,
      lastServiceKm: odo,
      lastServiceDate,
      note: note.trim() || undefined,
    }

    if (initial) {
      actions.updatePart(initial.id, payload)
      toast('Sparepart diperbarui')
    } else {
      actions.addPart({ ...payload, motorId: motor.id })
      toast('Sparepart ditambahkan')
    }
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial ? 'Edit sparepart' : 'Tambah sparepart'}
      subtitle="Atur interval penggantian berdasarkan kilometer dan bulan."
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
        {!initial && (
          <div className="field">
            <label className="label" htmlFor="part-template">
              Template cepat
            </label>
            <select
              id="part-template"
              className="select"
              value=""
              onChange={(event) => applyTemplate(event.target.value)}
            >
              <option value="">Pilih sparepart standar…</option>
              {templates.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name} · {item.intervalKm.toLocaleString('id-ID')} km
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="part-name">
              Nama sparepart
            </label>
            <input
              id="part-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Oli Mesin"
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="part-category">
              Kategori
            </label>
            <select
              id="part-category"
              className="select"
              value={category}
              onChange={(event) => setCategory(event.target.value as PartCategory)}
            >
              {CATEGORY_ORDER.map((item) => (
                <option key={item} value={item}>
                  {CATEGORY_META[item].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="part-interval-km">
              Interval jarak
            </label>
            <div className="input-suffix">
              <input
                id="part-interval-km"
                className="input"
                inputMode="numeric"
                value={intervalKm}
                onChange={(event) => setIntervalKm(event.target.value.replace(/\D/g, ''))}
              />
              <span>km</span>
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="part-interval-month">
              Interval waktu
            </label>
            <div className="input-suffix">
              <input
                id="part-interval-month"
                className="input"
                inputMode="numeric"
                value={intervalMonths}
                onChange={(event) => setIntervalMonths(event.target.value.replace(/\D/g, ''))}
                placeholder="Opsional"
              />
              <span>bln</span>
            </div>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="part-last-km">
              Terakhir ganti (km)
            </label>
            <div className="input-suffix">
              <input
                id="part-last-km"
                className="input"
                inputMode="numeric"
                value={lastServiceKm}
                onChange={(event) => setLastServiceKm(event.target.value.replace(/\D/g, ''))}
              />
              <span>km</span>
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="part-last-date">
              Tanggal ganti
            </label>
            <input
              id="part-last-date"
              type="date"
              className="input"
              value={lastServiceDate}
              onChange={(event) => setLastServiceDate(event.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="part-note">
            Catatan (opsional)
          </label>
          <input
            id="part-note"
            className="input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Merek oli, ukuran, dsb."
          />
        </div>

        <p className="hint">
          Sisa kilometer dihitung dari odometer motor saat ini ({motor.odometer.toLocaleString('id-ID')} km)
          dikurangi kilometer terakhir ganti. Pengingat juga mempertimbangkan batas bulan.
        </p>
      </div>
    </Sheet>
  )
}
