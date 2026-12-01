import { STATUS_META } from '../lib/constants'
import type { PartStats } from '../lib/types'
import { partRemainingLabel, formatNumber, formatKm } from '../lib/utils'
import { CategoryIcon, StatusPill } from './ui'

export function PartRow({ stats, onClick }: { stats: PartStats; onClick: () => void }) {
  const { part, motor, progress, status } = stats
  const meta = STATUS_META[status]
  const percent = Math.min(100, Math.round(progress * 100))

  return (
    <button
      type="button"
      className={`part-card${status === 'overdue' ? ' is-overdue' : ''}`}
      onClick={onClick}
    >
      <CategoryIcon category={part.category} />
      <span className="part-main">
        <span className="part-top">
          <span className="part-name">{part.name}</span>
          <StatusPill status={status} />
        </span>
        <span className="part-sub">
          Interval <strong>{formatKm(part.intervalKm)}</strong>
          {part.intervalMonths ? ` · ${part.intervalMonths} bulan` : ''}
        </span>
        <span className="progress">
          <span
            className="progress-fill"
            style={{ width: `${percent}%`, background: meta.color }}
          />
        </span>
        <span className="part-foot">
          <span style={{ color: status === 'overdue' ? meta.color : undefined }}>
            {partRemainingLabel(stats)}
          </span>
          <span>
            {percent}% · {formatNumber(motor.odometer)} km
          </span>
        </span>
      </span>
    </button>
  )
}
