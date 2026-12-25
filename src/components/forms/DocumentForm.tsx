import { useEffect, useState } from 'react'
import { CalendarClock, Save } from 'lucide-react'
import {
  DOCUMENT_KIND_ORDER,
  DOCUMENT_META,
  DOC_STATUS_META,
} from '../../lib/constants'
import { actions } from '../../lib/store'
import type { DocumentKind, DocumentReminder, Motorcycle } from '../../lib/types'
import {
  documentRemainingLabel,
  formatDate,
  getDocumentStats,
  motorTitle,
  toISODate,
} from '../../lib/utils'
import { Sheet, useToast } from '../ui'

function defaultExpiry(): string {
  const date = new Date()
  date.setFullYear(date.getFullYear() + 1)
  return toISODate(date)
}

export function DocumentForm({
  open,
  onClose,
  motor,
  initial,
}: {
  open: boolean
  onClose: () => void
  motor: Motorcycle
  initial?: DocumentReminder | null
}) {
  const toast = useToast()
  const [kind, setKind] = useState<DocumentKind>('stnk')
  const [name, setName] = useState(DOCUMENT_META.stnk.label)
  const [number, setNumber] = useState('')
  const [expiryDate, setExpiryDate] = useState(defaultExpiry())
  const [note, setNote] = useState('')
  const [scope, setScope] = useState<'motor' | 'personal'>('motor')

  useEffect(() => {
    if (!open) return
    const initialKind = initial?.kind ?? 'stnk'
    setKind(initialKind)
    setName(initial?.name ?? DOCUMENT_META[initialKind].label)
    setNumber(initial?.number ?? '')
    setExpiryDate(initial?.expiryDate ?? defaultExpiry())
    setNote(initial?.note ?? '')
    setScope(initial ? (initial.motorId ? 'motor' : 'personal') : 'motor')
  }, [open, initial])

  function handleKindChange(next: DocumentKind) {
    const knownNames = DOCUMENT_KIND_ORDER.map((item) => DOCUMENT_META[item].label)
    const currentIsTemplate = !name.trim() || knownNames.includes(name)
    setKind(next)
    if (currentIsTemplate) {
      setName(next === 'lainnya' ? '' : DOCUMENT_META[next].label)
    }
    if (!initial) {
      setScope(DOCUMENT_META[next].personal ? 'personal' : 'motor')
    }
  }

  const preview = expiryDate
    ? getDocumentStats({
        id: 'preview',
        motorId: scope === 'motor' ? motor.id : null,
        kind,
        name: name.trim() || DOCUMENT_META[kind].label,
        expiryDate,
      })
    : null

  function handleSubmit() {
    if (!name.trim()) {
      toast('Nama dokumen wajib diisi', 'error')
      return
    }
    if (!expiryDate) {
      toast('Pilih tanggal berlaku dokumen', 'error')
      return
    }

    const payload = {
      motorId: scope === 'motor' ? motor.id : null,
      kind,
      name,
      number: number.trim() || undefined,
      expiryDate,
      note: note.trim() || undefined,
    }

    if (initial) {
      actions.updateDocument(initial.id, payload)
      toast('Dokumen diperbarui')
    } else {
      actions.addDocument(payload)
      toast('Dokumen ditambahkan')
    }
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial ? 'Edit dokumen' : 'Tambah dokumen'}
      subtitle="Catat masa berlaku STNK, pajak, ganti plat, asuransi, atau SIM."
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
            <label className="label" htmlFor="doc-kind">
              Jenis dokumen
            </label>
            <select
              id="doc-kind"
              className="select"
              value={kind}
              onChange={(event) => handleKindChange(event.target.value as DocumentKind)}
            >
              {DOCUMENT_KIND_ORDER.map((item) => (
                <option key={item} value={item}>
                  {DOCUMENT_META[item].label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="doc-expiry">
              Berlaku sampai
            </label>
            <input
              id="doc-expiry"
              type="date"
              className="input"
              value={expiryDate}
              onChange={(event) => setExpiryDate(event.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="doc-name">
            Nama dokumen
          </label>
          <input
            id="doc-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={kind === 'lainnya' ? 'Contoh: Izin parkir, garansi' : DOCUMENT_META[kind].label}
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="doc-number">
            Nomor dokumen <span style={{ color: 'var(--faint)' }}>(opsional)</span>
          </label>
          <input
            id="doc-number"
            className="input"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            placeholder={kind === 'asuransi' ? 'Nomor polis' : 'Nomor STNK, SIM, atau bukti pajak'}
          />
        </div>

        <div className="field">
          <span className="label">Berlaku untuk</span>
          <div className="segmented" role="group" aria-label="Berlaku untuk">
            <button
              type="button"
              className={`segment ${scope === 'motor' ? 'active' : ''}`}
              onClick={() => setScope('motor')}
            >
              Motor ini
            </button>
            <button
              type="button"
              className={`segment ${scope === 'personal' ? 'active' : ''}`}
              onClick={() => setScope('personal')}
            >
              Pribadi
            </button>
          </div>
          <p className="hint">
            {scope === 'motor'
              ? `Tersimpan untuk ${motorTitle(motor)}.`
              : 'Tampil di semua motor — cocok untuk SIM atau dokumen pribadi.'}
          </p>
        </div>

        <div className="field">
          <label className="label" htmlFor="doc-note">
            Catatan <span style={{ color: 'var(--faint)' }}>(opsional)</span>
          </label>
          <input
            id="doc-note"
            className="input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Tempat perpanjang, biaya, pengingat lain"
          />
        </div>

        {preview && (
          <div className="info-banner">
            <CalendarClock size={16} />
            <span>
              Berlaku sampai <strong>{formatDate(expiryDate, 'long')}</strong> ·{' '}
              <strong style={{ color: DOC_STATUS_META[preview.status].color }}>
                {documentRemainingLabel(preview)}
              </strong>
              .
            </span>
          </div>
        )}

        <p className="hint">
          Pengingat muncul di dashboard dan ikut notifikasi mulai 30 hari sebelum tanggal berlaku.
          Data tersimpan lokal di perangkat ini.
        </p>
      </div>
    </Sheet>
  )
}
