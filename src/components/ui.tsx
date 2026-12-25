import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  CircleDot,
  Cog,
  Disc3,
  Info,
  Link2,
  Package,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import type { PartCategory, PartStatus } from '../lib/types'
import { CATEGORY_META, STATUS_META } from '../lib/constants'
import { clamp } from '../lib/utils'

/* ------------------------------------------------------------------- toast */

type ToastKind = 'success' | 'error' | 'info'
interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const counter = useRef(0)

  const push = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = ++counter.current
    setItems((prev) => [...prev, { id, message, kind }])
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id))
    }, 3400)
  }, [])

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {items.map((item) => (
          <div className={`toast ${item.kind}`} key={item.id}>
            <span className="toast-icon">
              {item.kind === 'success' ? (
                <CheckCircle2 size={14} />
              ) : item.kind === 'error' ? (
                <AlertCircle size={14} />
              ) : (
                <Info size={14} />
              )}
            </span>
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}

/* ------------------------------------------------------------------- sheet */

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className="sheet-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">{title}</h2>
            {subtitle && <p className="sheet-sub">{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={17} />
          </button>
        </div>
        {children}
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Hapus',
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmLabel?: string
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle={message}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            <Trash2 size={15} />
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="info-banner">
        <Info size={16} />
        <span>Tindakan ini tidak bisa dibatalkan. Data yang sudah dihapus tidak dapat dikembalikan.</span>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------- misc */

export function ProgressRing({
  value,
  size = 54,
  stroke = 5,
  color = '#c8f751',
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
}) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamp(value, 0, 100) / 100) * circumference

  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,.09)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset .5s ease' }}
        />
      </svg>
      <span className="ring-value">{Math.round(value)}</span>
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  onBell,
  onAvatar,
  onBack,
  hasAlerts = false,
  avatarLabel = 'CS',
}: {
  eyebrow: string
  title: string
  onBell: () => void
  onAvatar: () => void
  onBack?: () => void
  hasAlerts?: boolean
  avatarLabel?: string
}) {
  return (
    <header className="page-head">
      <div className="head-main">
        {onBack && (
          <button className="icon-btn" onClick={onBack} aria-label="Kembali">
            <ArrowLeft size={18} />
          </button>
        )}
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="page-title">{title}</h1>
        </div>
      </div>
      <div className="head-actions">
        <button className="icon-btn" onClick={onBell} aria-label="Notifikasi">
          <Bell size={18} />
          {hasAlerts && <span className="badge-dot" />}
        </button>
        <button className="avatar" onClick={onAvatar} aria-label="Buka pengaturan">
          {avatarLabel}
        </button>
      </div>
    </header>
  )
}

export function StatusPill({ status }: { status: PartStatus }) {
  const meta = STATUS_META[status]
  return (
    <span
      className="status-pill"
      style={{ color: meta.color, background: meta.bg, border: `1px solid ${meta.color}2e` }}
    >
      <span className="status-dot" />
      {meta.label}
    </span>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`switch ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    />
  )
}

const CATEGORY_GLYPHS = (category: PartCategory, px: number): ReactNode => {
  switch (category) {
    case 'mesin':
      return <Wrench size={px} />
    case 'cvt':
      return <Cog size={px} />
    case 'rem':
      return <Disc3 size={px} />
    case 'ban':
      return <CircleDot size={px} />
    case 'listrik':
      return <Zap size={px} />
    case 'kaki':
      return <Link2 size={px} />
    default:
      return <Package size={px} />
  }
}

export function CategoryIcon({
  category,
  size = 'md',
}: {
  category: PartCategory
  size?: 'sm' | 'md' | 'lg'
}) {
  const meta = CATEGORY_META[category]
  const dimension = size === 'sm' ? 32 : size === 'lg' ? 44 : 38
  return (
    <span
      className="part-icon"
      style={{
        color: meta.color,
        background: meta.bg,
        width: dimension,
        height: dimension,
        borderRadius: size === 'sm' ? 10 : size === 'lg' ? 14 : 12,
      }}
    >
      {CATEGORY_GLYPHS(category, size === 'lg' ? 20 : 17)}
    </span>
  )
}

export function CheckBadge({ visible }: { visible: boolean }) {
  return (
    <span
      style={{
        display: 'grid',
        placeItems: 'center',
        width: 20,
        height: 20,
        borderRadius: 7,
        flexShrink: 0,
        background: visible ? 'var(--lime)' : 'rgba(255,255,255,.04)',
        border: visible ? '1px solid var(--lime)' : '1px solid var(--border-strong)',
        color: visible ? '#11180a' : 'transparent',
      }}
    >
      <Check size={13} strokeWidth={3} />
    </span>
  )
}
