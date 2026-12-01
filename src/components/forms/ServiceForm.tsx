import { useEffect, useMemo, useState } from 'react'
import { Plus, Save, Store, Wrench, X } from 'lucide-react'
import { CATEGORY_META } from '../../lib/constants'
import { actions, useAppData } from '../../lib/store'
import type { Motorcycle } from '../../lib/types'
import { toISODate } from '../../lib/utils'
import { CheckBadge, Sheet, useToast } from '../ui'

export function ServiceForm({
  open,
  onClose,
  motor,
  preselected,
}: {
  open: boolean
  onClose: () => void
  motor: Motorcycle
  preselected?: string[]
}) {
  const data = useAppData()
  const toast = useToast()
  const parts = useMemo(
    () => data.parts.filter((part) => part.motorId === motor.id),
    [data.parts, motor.id],
  )
  const presetKey = (preselected ?? []).join(',')

  const [date, setDate] = useState(toISODate())
  const [odometer, setOdometer] = useState(String(motor.odometer))
  const [place, setPlace] = useState('')
  const [cost, setCost] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [customItems, setCustomItems] = useState<string[]>([])
  const [customInput, setCustomInput] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    setDate(toISODate())
    setOdometer(String(motor.odometer))
    setPlace('')
    setCost('')
    setSelected(preselected ?? [])
    setCustomItems([])
    setCustomInput('')
    setNote('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetKey])

  function togglePart(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  function addCustomItem() {
    const value = customInput.trim()
    if (!value) return
    if (customItems.includes(value)) {
      setCustomInput('')
      return
    }
    setCustomItems((prev) => [...prev, value])
    setCustomInput('')
  }

  function handleSubmit() {
    const odo = Number(odometer)
    const costNumber = Number(cost.replace(/\D/g, '') || 0)

    if (!Number.isFinite(odo) || odo < 0) {
      toast('Odometer tidak valid', 'error')
      return
    }
    if (selected.length === 0 && customItems.length === 0) {
      toast('Pilih minimal satu sparepart atau jasa', 'error')
      return
    }

    const items = [
      ...selected
        .map((id) => parts.find((part) => part.id === id))
        .filter((part): part is NonNullable<typeof part> => Boolean(part))
        .map((part) => ({ name: part.name, partId: part.id })),
      ...customItems.map((name) => ({ name })),
    ]

    actions.addService({
      motorId: motor.id,
      date,
      odometer: odo,
      place,
      cost: costNumber,
      items,
      note,
    })

    const resetCount = selected.length
    toast(
      resetCount > 0
        ? `Servis tercatat · ${resetCount} sparepart di-reset`
        : 'Catatan servis tersimpan',
    )
    onClose()
  }

  const estimated = Number(cost.replace(/\D/g, '') || 0)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Catat servis"
      subtitle={
        selected.length > 0
          ? `${selected.length} sparepart terpilih — intervalnya akan otomatis di-reset.`
          : 'Pilih sparepart yang diganti atau tambahkan jasa servis.'
      }
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" onClick={handleSubmit}>
            <Save size={15} />
            Simpan catatan
          </button>
        </>
      }
    >
      <div className="form">
        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="service-date">
              Tanggal servis
            </label>
            <input
              id="service-date"
              type="date"
              className="input"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="service-odo">
              Odometer
            </label>
            <div className="input-suffix">
              <input
                id="service-odo"
                className="input"
                inputMode="numeric"
                value={odometer}
                onChange={(event) => setOdometer(event.target.value.replace(/\D/g, ''))}
              />
              <span>km</span>
            </div>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="service-place">
              Bengkel / tempat
            </label>
            <input
              id="service-place"
              className="input"
              value={place}
              onChange={(event) => setPlace(event.target.value)}
              placeholder="AHASS Cibubur"
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="service-cost">
              Biaya
            </label>
            <div className="input-suffix">
              <input
                id="service-cost"
                className="input"
                inputMode="numeric"
                value={cost ? Number(cost).toLocaleString('id-ID') : ''}
                onChange={(event) => setCost(event.target.value.replace(/\D/g, ''))}
                placeholder="0"
              />
              <span>Rp</span>
            </div>
          </div>
        </div>

        <div className="field">
          <span className="label">
            Sparepart diganti <span style={{ color: 'var(--faint)' }}>({selected.length} dipilih)</span>
          </span>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              maxHeight: 236,
              overflowY: 'auto',
              paddingRight: 2,
            }}
          >
            {parts.length === 0 && <p className="hint">Belum ada daftar sparepart. Tambahkan dulu di tab Sparepart.</p>}
            {parts.map((part) => {
              const active = selected.includes(part.id)
              const meta = CATEGORY_META[part.category]
              return (
                <button
                  key={part.id}
                  type="button"
                  className="list-item"
                  style={{
                    padding: '9px 11px',
                    borderColor: active ? 'rgba(200,247,81,.35)' : undefined,
                    background: active ? 'rgba(200,247,81,.05)' : undefined,
                  }}
                  onClick={() => togglePart(part.id)}
                >
                  <span
                    className="part-icon"
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      color: meta.color,
                      background: meta.bg,
                    }}
                  >
                    <Wrench size={14} />
                  </span>
                  <span className="list-main">
                    <span className="list-title">{part.name}</span>
                    <span className="list-sub">
                      interval {part.intervalKm.toLocaleString('id-ID')} km
                    </span>
                  </span>
                  <CheckBadge visible={active} />
                </button>
              )
            })}
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="service-extra">
            Jasa / item lain
          </label>
          <div style={{ display: 'flex', gap: 7 }}>
            <input
              id="service-extra"
              className="input"
              value={customInput}
              onChange={(event) => setCustomInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addCustomItem()
                }
              }}
              placeholder="Servis CVT, cuci motor…"
            />
            <button type="button" className="btn btn-ghost" onClick={addCustomItem} aria-label="Tambah item">
              <Plus size={16} />
            </button>
          </div>
          {customItems.length > 0 && (
            <div className="item-chips" style={{ marginTop: 2 }}>
              {customItems.map((item) => (
                <span className="item-chip" key={item}>
                  {item}
                  <button
                    type="button"
                    aria-label={`Hapus ${item}`}
                    onClick={() => setCustomItems((prev) => prev.filter((value) => value !== item))}
                    style={{ display: 'inline-flex', color: 'var(--faint)' }}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label className="label" htmlFor="service-note">
            Catatan (opsional)
          </label>
          <textarea
            id="service-note"
            className="textarea"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Kondisi motor, keluhan, atau hal lain yang perlu diingat…"
          />
        </div>

        {estimated > 0 && (
          <div className="info-banner">
            <Store size={15} />
            <span>
              Biaya servis <strong>Rp {estimated.toLocaleString('id-ID')}</strong> akan tersimpan di
              riwayat pengeluaran motor ini.
            </span>
          </div>
        )}
      </div>
    </Sheet>
  )
}
