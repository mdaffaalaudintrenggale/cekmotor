import { useEffect, useMemo, useState } from 'react'
import { Fuel, Save } from 'lucide-react'
import { actions, useAppData } from '../../lib/store'
import type { Motorcycle } from '../../lib/types'
import { formatIDR, formatNumber, getFuelSummary, toISODate } from '../../lib/utils'
import { Sheet, useToast } from '../ui'

function parseDecimal(value: string): number {
  return Number(value.replace(',', '.').replace(/[^\d.]/g, '')) || 0
}

export function FuelForm({
  open,
  onClose,
  motor,
}: {
  open: boolean
  onClose: () => void
  motor: Motorcycle
}) {
  const data = useAppData()
  const toast = useToast()
  const [date, setDate] = useState(toISODate())
  const [odometer, setOdometer] = useState(String(motor.odometer))
  const [liters, setLiters] = useState('')
  const [cost, setCost] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open) return
    setDate(toISODate())
    setOdometer(String(motor.odometer))
    setLiters('')
    setCost('')
    setNote('')
  }, [open, motor.id, motor.odometer])

  const logs = useMemo(
    () => data.fuelLogs.filter((log) => log.motorId === motor.id),
    [data.fuelLogs, motor.id],
  )
  const summary = useMemo(() => getFuelSummary(logs), [logs])

  const litersNumber = parseDecimal(liters)
  const costNumber = Number(cost.replace(/\D/g, '') || 0)
  const odometerNumber = Number(odometer.replace(/\D/g, '') || 0)
  const previousOdometer = logs.reduce(
    (highest, log) => Math.max(highest, log.odometer),
    0,
  )
  const pricePerLiter = litersNumber > 0 ? costNumber / litersNumber : 0
  const estimatedKmL =
    litersNumber > 0 && odometerNumber > previousOdometer
      ? (odometerNumber - previousOdometer) / litersNumber
      : null

  function handleSubmit() {
    if (!Number.isFinite(odometerNumber) || odometerNumber < 0) {
      toast('Odometer tidak valid', 'error')
      return
    }
    if (litersNumber <= 0) {
      toast('Isi jumlah liter BBM', 'error')
      return
    }
    if (litersNumber > 200) {
      toast('Jumlah liter terlalu besar untuk satu pengisian', 'error')
      return
    }

    actions.addFuelLog({
      motorId: motor.id,
      date,
      odometer: odometerNumber,
      liters: litersNumber,
      cost: costNumber,
      note,
    })
    toast(`Isi BBM tercatat · ${formatNumber(litersNumber, litersNumber % 1 === 0 ? 0 : 1)} L`)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Catat isi BBM"
      subtitle={`Odometer motor: ${formatNumber(motor.odometer)} km`}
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
        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="fuel-date">
              Tanggal isi
            </label>
            <input
              id="fuel-date"
              type="date"
              className="input"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="fuel-odo">
              Odometer
            </label>
            <div className="input-suffix">
              <input
                id="fuel-odo"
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
            <label className="label" htmlFor="fuel-liters">
              Jumlah BBM
            </label>
            <div className="input-suffix">
              <input
                id="fuel-liters"
                className="input"
                inputMode="decimal"
                value={liters}
                onChange={(event) =>
                  setLiters(event.target.value.replace(/[^\d.,]/g, '').slice(0, 7))
                }
                placeholder="0,0"
              />
              <span>liter</span>
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="fuel-cost">
              Total bayar
            </label>
            <div className="input-suffix">
              <input
                id="fuel-cost"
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

        {pricePerLiter > 0 && (
          <p className="hint">
            Harga per liter sekitar <strong>{formatIDR(Math.round(pricePerLiter))}</strong>.
          </p>
        )}

        {estimatedKmL !== null && (
          <div className="info-banner">
            <Fuel size={16} />
            <span>
              Perkiraan konsumsi sejak isi terakhir: <strong>{formatNumber(estimatedKmL, 1)} km/L</strong>.
            </span>
          </div>
        )}

        <div className="field">
          <label className="label" htmlFor="fuel-note">
            Catatan <span style={{ color: 'var(--faint)' }}>(opsional)</span>
          </label>
          <input
            id="fuel-note"
            className="input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Pertalite, SPBU jalan raya"
          />
        </div>

        <p className="hint">
          Untuk konsumsi yang akurat, isi sampai penuh. Kilometer sejak pengisian sebelumnya dibagi
          liter pengisian kali ini. {summary.count > 0 ? `${summary.count} pengisian sudah tercatat.` : ''}
        </p>
      </div>
    </Sheet>
  )
}
