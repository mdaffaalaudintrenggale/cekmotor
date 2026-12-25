import { useMemo, useState } from 'react'
import {
  CalendarClock,
  FileText,
  Pencil,
  Plus,
  ShieldCheck,
  Siren,
  Trash2,
} from 'lucide-react'
import { ConfirmSheet, EmptyState, useToast } from '../components/ui'
import { DOCUMENT_META, DOC_STATUS_META } from '../lib/constants'
import { actions, useActiveMotor, useAppData } from '../lib/store'
import type { DocumentReminder } from '../lib/types'
import {
  documentRemainingLabel,
  formatDate,
  getDocumentStats,
  motorTitle,
} from '../lib/utils'

export function Documents({
  onAdd,
  onEdit,
}: {
  onAdd: () => void
  onEdit: (doc: DocumentReminder) => void
}) {
  const data = useAppData()
  const motor = useActiveMotor()
  const toast = useToast()
  const [deleteTarget, setDeleteTarget] = useState<DocumentReminder | null>(null)

  const stats = useMemo(() => {
    if (!motor) return []
    return data.documents
      .filter((doc) => doc.motorId === motor.id || doc.motorId === null)
      .map((doc) => getDocumentStats(doc))
      .sort((a, b) => a.daysLeft - b.daysLeft)
  }, [data.documents, motor])

  if (!motor) {
    return (
      <EmptyState
        icon={<FileText size={22} />}
        title="Belum ada dokumen"
        description="Tambahkan motor terlebih dahulu untuk mulai mencatat masa berlaku surat kendaraan."
      />
    )
  }

  const expired = stats.filter((item) => item.status === 'expired').length
  const soon = stats.filter((item) => item.status === 'soon').length
  const ok = stats.filter((item) => item.status === 'ok').length

  function scopeLabel(doc: DocumentReminder) {
    if (doc.motorId === null) return 'Pribadi · semua motor'
    const found = data.motorcycles.find((item) => item.id === doc.motorId)
    return found ? motorTitle(found) : 'Motor ini'
  }

  function handleDelete() {
    if (!deleteTarget) return
    actions.deleteDocument(deleteTarget.id)
    toast('Dokumen dihapus', 'info')
    setDeleteTarget(null)
  }

  return (
    <div>
      <div className="grid-2">
        <div className="stat-card">
          <span
            className="stat-icon"
            style={{ background: 'var(--lime-soft)', color: 'var(--lime)' }}
          >
            <FileText size={17} />
          </span>
          <div>
            <p className="stat-value">{stats.length}</p>
            <p className="stat-label">Dokumen dipantau</p>
          </div>
        </div>
        <div className="stat-card">
          <span
            className="stat-icon"
            style={{
              background:
                expired > 0 ? 'rgba(255,107,107,.12)' : 'rgba(255,184,77,.12)',
              color: expired > 0 ? 'var(--red)' : 'var(--amber)',
            }}
          >
            {expired > 0 ? <Siren size={17} /> : <ShieldCheck size={17} />}
          </span>
          <div>
            <p
              className="stat-value"
              style={{ color: expired > 0 ? 'var(--red)' : undefined }}
            >
              {expired + soon}
            </p>
            <p className="stat-label">
              {expired > 0
                ? `${expired} kedaluwarsa · ${soon} segera`
                : `${soon} segera · ${ok} berlaku`}
            </p>
          </div>
        </div>
      </div>

      <button
        className="btn btn-primary btn-block"
        style={{ marginTop: 14 }}
        onClick={onAdd}
      >
        <Plus size={15} />
        Tambah dokumen
      </button>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">
            Dokumen & surat
            {stats.length > 0 && <span className="count">{stats.length}</span>}
          </h2>
        </div>

        {stats.length === 0 ? (
          <EmptyState
            icon={<FileText size={22} />}
            title="Belum ada pengingat dokumen"
            description="Catat STNK, pajak, ganti plat, asuransi, atau SIM supaya masa berlakunya tidak terlewat."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {stats.map((stat) => {
              const { doc } = stat
              const kind = DOCUMENT_META[doc.kind]
              const status = DOC_STATUS_META[stat.status]
              return (
                <div key={doc.id} style={{ display: 'flex', gap: 6 }}>
                  <button
                    className={`doc-card ${stat.status === 'expired' ? 'is-expired' : ''}`}
                    onClick={() => onEdit(doc)}
                  >
                    <span
                      className="part-icon"
                      style={{ color: kind.color, background: kind.bg }}
                    >
                      <FileText size={17} />
                    </span>
                    <span className="part-main">
                      <span className="part-top">
                        <span className="part-name">{doc.name}</span>
                        <span
                          className="status-pill"
                          style={{
                            color: status.color,
                            background: status.bg,
                            border: `1px solid ${status.color}2e`,
                          }}
                        >
                          <span className="status-dot" />
                          {status.label}
                        </span>
                      </span>
                      <span className="part-sub">
                        <span>
                          {kind.short} · {scopeLabel(doc)}
                          {doc.number ? ` · ${doc.number}` : ''}
                        </span>
                      </span>
                      <span className="part-foot">
                        <span>
                          <CalendarClock
                            size={10}
                            style={{ verticalAlign: -1, marginRight: 3 }}
                          />
                          s/d {formatDate(doc.expiryDate, 'long')}
                        </span>
                        <span style={{ color: status.color, fontWeight: 650 }}>
                          {documentRemainingLabel(stat)}
                        </span>
                      </span>
                      {doc.note && (
                        <span className="hint" style={{ display: 'block', marginTop: 6 }}>
                          {doc.note}
                        </span>
                      )}
                    </span>
                    <Pencil size={13} className="chev" style={{ marginTop: 3 }} />
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => setDeleteTarget(doc)}
                    aria-label={`Hapus ${doc.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <div className="info-banner" style={{ marginTop: 14 }}>
        <CalendarClock size={15} />
        <span>
          Status <strong>Segera</strong> muncul saat masa berlaku tersisa 30 hari atau kurang, dan{' '}
          <strong>Kedaluwarsa</strong> setelah tanggalnya lewat. Pengingat ikut tampil di lonceng
          notifikasi dan notifikasi harian.
        </span>
      </div>

      <ConfirmSheet
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus dokumen?"
        message={
          deleteTarget
            ? `${deleteTarget.name} akan dihapus dari pengingat. Data motor dan catatan lain tidak berubah.`
            : ''
        }
      />
    </div>
  )
}
