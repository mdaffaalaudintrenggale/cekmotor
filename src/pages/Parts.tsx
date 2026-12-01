import { useMemo, useState } from 'react'
import { ChevronRight, Pencil, Plus, Search, Trash2, Wrench } from 'lucide-react'
import { actions, useActiveMotor, useAppData } from '../lib/store'
import type { Page } from '../lib/nav'
import type { Part, PartStatus } from '../lib/types'
import {
  formatDate,
  formatKm,
  formatNumber,
  getPartStats,
  partRemainingLabel,
  parseDate,
  toISODate,
} from '../lib/utils'
import { CATEGORY_META, STATUS_META } from '../lib/constants'
import { PartRow } from '../components/PartRow'
import { PartForm } from '../components/forms/PartForm'
import {
  ConfirmSheet,
  EmptyState,
  ProgressRing,
  Sheet,
  StatusPill,
  useToast,
  CategoryIcon,
} from '../components/ui'

const FILTERS: Array<{ key: 'all' | PartStatus; label: string }> = [
  { key: 'all', label: 'Semua' },
  { key: 'overdue', label: 'Terlambat' },
  { key: 'soon', label: 'Segera' },
  { key: 'ok', label: 'Aman' },
]

export function Parts({
  onOpenService,
  go,
}: {
  onOpenService: (partId: string) => void
  go: (page: Page) => void
}) {
  const data = useAppData()
  const motor = useActiveMotor()
  const toast = useToast()

  const [filter, setFilter] = useState<'all' | PartStatus>('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Part | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const stats = useMemo(() => {
    if (!motor) return []
    return data.parts
      .filter((part) => part.motorId === motor.id)
      .map((part) => getPartStats(part, motor))
      .sort((a, b) => {
        const rank = { overdue: 0, soon: 1, ok: 2 }
        if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status]
        return b.progress - a.progress
      })
  }, [data.parts, motor])

  const counts = useMemo(
    () => ({
      all: stats.length,
      overdue: stats.filter((item) => item.status === 'overdue').length,
      soon: stats.filter((item) => item.status === 'soon').length,
      ok: stats.filter((item) => item.status === 'ok').length,
    }),
    [stats],
  )

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return stats.filter((item) => {
      const matchFilter = filter === 'all' || item.status === filter
      const matchQuery =
        !keyword ||
        item.part.name.toLowerCase().includes(keyword) ||
        CATEGORY_META[item.part.category].label.toLowerCase().includes(keyword)
      return matchFilter && matchQuery
    })
  }, [stats, filter, query])

  const detailStat = stats.find((item) => item.part.id === detailId) ?? null

  if (!motor) {
    return (
      <EmptyState
        icon={<Wrench size={22} />}
        title="Belum ada motor"
        description="Tambahkan motor terlebih dahulu untuk mengelola sparepart."
        action={
          <button className="btn btn-primary" onClick={() => go('more')}>
            Tambah motor
          </button>
        }
      />
    )
  }

  function openAdd() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(part: Part) {
    setEditing(part)
    setFormOpen(true)
    setDetailId(null)
  }

  function handleDelete() {
    if (!detailStat) return
    actions.deletePart(detailStat.part.id)
    setDetailId(null)
    toast('Sparepart dihapus', 'info')
  }

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {(['overdue', 'soon', 'ok'] as PartStatus[]).map((status) => {
          const meta = STATUS_META[status]
          const active = filter === status
          return (
            <button
              key={status}
              type="button"
              className="card"
              onClick={() => setFilter(active ? 'all' : status)}
              style={{
                padding: '11px 12px',
                borderRadius: 15,
                textAlign: 'left',
                borderColor: active ? `${meta.color}66` : undefined,
                background: active ? meta.bg : undefined,
                transition: '0.16s ease',
              }}
            >
              <p style={{ fontSize: 20, fontWeight: 750, color: meta.color, letterSpacing: '-.03em' }}>
                {counts[status]}
              </p>
              <p className="hint" style={{ marginTop: 2, color: active ? meta.color : undefined }}>
                {meta.label}
              </p>
            </button>
          )
        })}
      </div>

      <div className="search-field" style={{ marginTop: 12 }}>
        <Search size={15} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari sparepart…"
          aria-label="Cari sparepart"
        />
      </div>

      <div className="chip-row" style={{ marginTop: 10 }}>
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`chip ${filter === item.key ? 'active' : ''}`}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
            <span className="chip-count">{counts[item.key]}</span>
          </button>
        ))}
      </div>

      <div className="part-list" style={{ marginTop: 6 }}>
        {visible.map((item) => (
          <PartRow key={item.part.id} stats={item} onClick={() => setDetailId(item.part.id)} />
        ))}
      </div>

      {visible.length === 0 && (
        <div style={{ marginTop: 10 }}>
          {stats.length === 0 ? (
            <EmptyState
              icon={<Wrench size={22} />}
              title="Belum ada sparepart"
              description="Tambahkan sparepart dan atur interval kilometer agar pengingat otomatis berjalan."
              action={
                <button className="btn btn-primary" onClick={openAdd}>
                  <Plus size={15} /> Tambah sparepart
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={<Search size={22} />}
              title="Tidak ditemukan"
              description="Coba ubah kata kunci atau filter status."
              action={
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setQuery('')
                    setFilter('all')
                  }}
                >
                  Reset filter
                </button>
              }
            />
          )}
        </div>
      )}

      <button className="fab" onClick={openAdd}>
        <Plus size={17} />
        Sparepart
      </button>

      <PartForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        motor={motor}
        initial={editing}
      />

      <PartDetailSheet
        stat={detailStat}
        onClose={() => setDetailId(null)}
        onEdit={openEdit}
        onService={(id) => {
          setDetailId(null)
          onOpenService(id)
        }}
        onDelete={() => setConfirmDelete(true)}
      />

      <ConfirmSheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Hapus sparepart?"
        message={
          detailStat
            ? `${detailStat.part.name} akan dihapus dari daftar perawatan motor ini.`
            : 'Sparepart akan dihapus.'
        }
      />
    </div>
  )
}

function PartDetailSheet({
  stat,
  onClose,
  onEdit,
  onService,
  onDelete,
}: {
  stat: ReturnType<typeof getPartStats> | null
  onClose: () => void
  onEdit: (part: Part) => void
  onService: (partId: string) => void
  onDelete: () => void
}) {
  const statusMeta = stat ? STATUS_META[stat.status] : null

  return (
    <Sheet
      open={Boolean(stat)}
      onClose={onClose}
      title="Detail sparepart"
      subtitle={stat ? CATEGORY_META[stat.part.category].label : undefined}
      footer={
        stat ? (
          <>
            <button className="btn btn-primary" onClick={() => onService(stat.part.id)}>
              <Wrench size={15} /> Ganti sekarang
            </button>
            <button className="btn btn-ghost" onClick={() => onEdit(stat.part)}>
              <Pencil size={15} /> Edit
            </button>
            <button className="btn btn-danger" onClick={onDelete} aria-label="Hapus sparepart">
              <Trash2 size={15} />
            </button>
          </>
        ) : undefined
      }
    >
      {stat && statusMeta && (
        <div className="sheet-body">
          <div className="detail-hero">
            <CategoryIcon category={stat.part.category} size="lg" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-.01em' }}>
                {stat.part.name}
              </p>
              <p className="hint" style={{ marginTop: 2 }}>
                Ganti tiap {formatKm(stat.part.intervalKm)}
                {stat.part.intervalMonths ? ` / ${stat.part.intervalMonths} bulan` : ''}
              </p>
            </div>
            <StatusPill status={stat.status} />
          </div>

          <div
            className="card"
            style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 14, borderRadius: 16 }}
          >
            <ProgressRing
              value={Math.min(stat.progress * 100, 100)}
              color={statusMeta.color}
              size={62}
              stroke={6}
            />
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 12.5, fontWeight: 650, color: statusMeta.color }}>
                {partRemainingLabel(stat)}
              </p>
              <p className="hint" style={{ marginTop: 3 }}>
                {stat.status === 'overdue'
                  ? 'Sudah melewati batas interval. Sebaiknya segera diganti.'
                  : stat.status === 'soon'
                    ? 'Mendekati batas interval. Siapkan penggantian.'
                    : 'Masih dalam interval pemakaian yang aman.'}
              </p>
            </div>
          </div>

          <div className="detail-grid">
            <div className="detail-box">
              <p className="db-label">Terakhir ganti</p>
              <p className="db-value">{formatNumber(stat.part.lastServiceKm)} km</p>
            </div>
            <div className="detail-box">
              <p className="db-label">Tanggal ganti</p>
              <p className="db-value">{formatDate(stat.part.lastServiceDate, 'long')}</p>
            </div>
            <div className="detail-box">
              <p className="db-label">Target km</p>
              <p className="db-value">
                {formatNumber(stat.part.lastServiceKm + stat.part.intervalKm)} km
              </p>
            </div>
            <div className="detail-box">
              <p className="db-label">Target waktu</p>
              <p className="db-value">
                {stat.part.intervalMonths
                  ? formatDate(
                      toISODate(
                        (() => {
                          const nextDate = parseDate(stat.part.lastServiceDate)
                          nextDate.setMonth(nextDate.getMonth() + (stat.part.intervalMonths ?? 0))
                          return nextDate
                        })(),
                      ),
                      'long',
                    )
                  : '—'}
              </p>
            </div>
          </div>

          <div className="detail-grid">
            <div className="detail-box">
              <p className="db-label">Sudah dipakai</p>
              <p className="db-value">
                {formatNumber(stat.usedKm)} km · {stat.monthsUsed} bln
              </p>
            </div>
            <div className="detail-box">
              <p className="db-label">Odometer motor</p>
              <p className="db-value">{formatNumber(stat.motor.odometer)} km</p>
            </div>
          </div>

          {stat.part.note && (
            <div className="info-banner">
              <Pencil size={15} />
              <span>{stat.part.note}</span>
            </div>
          )}

          <p className="hint" style={{ textAlign: 'center' }}>
            Catat penggantian lewat Ganti sekarang agar interval otomatis di-reset.{' '}
            <ChevronRight size={10} style={{ verticalAlign: -1 }} />
          </p>
        </div>
      )}
    </Sheet>
  )
}
