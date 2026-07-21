import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Building2,
  CalendarCheck,
  CalendarRange,
  CheckCircle2,
  DollarSign,
  LayoutGrid,
  List,
  Search,
  XCircle,
} from 'lucide-react'
import { fetchReservations, type Reservation } from '@/lib/reservations'
import { PageHeader } from '@/design-system/components/PageHeader'
import { AppMetricCard } from '@/design-system/components/AppMetricCard'
import { AppCard } from '@/design-system/components/AppCard'
import { AppBadge } from '@/design-system/components/AppBadge'
import { AppButton } from '@/design-system/components/AppButton'
import { AppInput } from '@/design-system/components/AppInput'
import { AppSelect } from '@/design-system/components/AppSelect'
import { AppTable } from '@/design-system/components/AppTable'
import { EmptyState } from '@/design-system/components/EmptyState'
import { LoadingState } from '@/design-system/components/LoadingState'

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple'

const STATUS_META: Record<string, { label: string; badge: BadgeVariant }> = {
  confirmed: { label: 'Confirmada', badge: 'success' },
  cancelled: { label: 'Cancelada', badge: 'danger' },
}

const TYPE_META: Record<string, { label: string; badge: BadgeVariant }> = {
  reserved: { label: 'Reservado', badge: 'info' },
  occupied: { label: 'Ocupado', badge: 'purple' },
  maintenance: { label: 'Mantenimiento', badge: 'warning' },
  blocked: { label: 'Bloqueado', badge: 'neutral' },
}

const STATUS_FILTER_OPTIONS = [
  { value: 'confirmed', label: 'Confirmada' },
  { value: 'cancelled', label: 'Cancelada' },
]

const TYPE_FILTER_OPTIONS = [
  { value: 'reserved', label: 'Reservado' },
  { value: 'occupied', label: 'Ocupado' },
  { value: 'maintenance', label: 'Mantenimiento' },
  { value: 'blocked', label: 'Bloqueado' },
]

function getStatusMeta(status: string): { label: string; badge: BadgeVariant } {
  return STATUS_META[status] ?? { label: status, badge: 'neutral' }
}

function getTypeMeta(type: string): { label: string; badge: BadgeVariant } {
  return TYPE_META[type] ?? { label: type, badge: 'neutral' }
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatMoney(amount: string | number | null, currency: string | null): string {
  if (amount === null || amount === undefined) return '—'
  const n = Number(amount)
  if (Number.isNaN(n)) return '—'
  return `${currency ?? 'USD'} ${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

type ViewMode = 'cards' | 'table'

export function ReservationsPage() {
  const [view, setView] = useState<ViewMode>('cards')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['reservations'],
    queryFn: () => fetchReservations(),
  })

  const reservations: Reservation[] = data?.data ?? []
  const hasConfirmed = reservations.some((r) => r.status === 'confirmed')

  const kpis = useMemo(() => {
    let confirmed = 0
    let cancelled = 0
    let amount = 0
    let currency = 'USD'
    for (const r of reservations) {
      if (r.status === 'confirmed') {
        confirmed++
        amount += Number(r.total_amount) || 0
        if (r.currency) currency = r.currency
      } else if (r.status === 'cancelled') {
        cancelled++
      }
    }
    return { total: reservations.length, confirmed, cancelled, amount, currency }
  }, [reservations])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return reservations.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false
      if (typeFilter && r.type !== typeFilter) return false
      if (q) {
        const hay = [r.asset?.name, r.asset?.code, r.client?.name]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [reservations, search, statusFilter, typeFilter])

  const filtersActive = Boolean(search || statusFilter || typeFilter)
  const clearFilters = () => {
    setSearch('')
    setStatusFilter('')
    setTypeFilter('')
  }

  return (
    <div>
      <PageHeader
        title="Reservas"
        description="Reservas confirmadas de activos publicitarios."
        action={{ label: 'Nueva reserva', to: '/reservas/crear' }}
        secondaryAction={hasConfirmed ? { label: 'Crear campaña', to: '/campanas/crear' } : undefined}
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)
        ) : (
          <>
            <AppMetricCard icon={CalendarCheck} label="Total reservas" value={String(kpis.total)} />
            <AppMetricCard icon={CheckCircle2} label="Confirmadas" value={String(kpis.confirmed)} />
            <AppMetricCard icon={XCircle} label="Canceladas" value={String(kpis.cancelled)} />
            <AppMetricCard
              icon={DollarSign}
              label="Monto reservado"
              value={formatMoney(kpis.amount, kpis.currency)}
            />
          </>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center mb-5">
        <div className="lg:flex-1">
          <AppInput
            icon={Search}
            placeholder="Buscar por activo o cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-44">
            <AppSelect
              placeholder="Todos los estados"
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-44">
            <AppSelect
              placeholder="Todos los tipos"
              options={TYPE_FILTER_OPTIONS}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            />
          </div>
          <ViewToggle view={view} onChange={setView} />
        </div>
      </div>

      {/* Results bar */}
      {!isLoading && reservations.length > 0 && (
        <div className="flex items-center justify-between mb-4">
          <p className="text-[13px] text-[#64748B]">
            {filtered.length === reservations.length
              ? `${reservations.length} reservas`
              : `${filtered.length} de ${reservations.length} reservas`}
          </p>
          {filtersActive && (
            <button
              onClick={clearFilters}
              className="text-[13px] font-medium text-[#64748B] hover:text-[#0F172A] transition-colors"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {/* Content */}
      {isLoading ? (
        <LoadingState />
      ) : reservations.length === 0 ? (
        <EmptyState
          title="Aún no tienes reservas"
          description="Crea una reserva directamente o convierte una cotización aceptada en reservas."
          actionLabel="Nueva reserva"
          actionTo="/reservas/crear"
        />
      ) : filtered.length === 0 ? (
        <NoResults onClear={clearFilters} />
      ) : view === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((r) => (
            <ReservationCard key={r.id} reservation={r} />
          ))}
        </div>
      ) : (
        <ReservationsTable reservations={filtered} />
      )}
    </div>
  )
}

function ReservationCard({ reservation }: { reservation: Reservation }) {
  const status = getStatusMeta(reservation.status)
  const type = getTypeMeta(reservation.type)

  return (
    <AppCard variant="default" className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#F3F4F6]">
            <Building2 className="h-5 w-5 text-[#64748B]" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold text-[#0F172A]">{reservation.asset.name}</h3>
            {reservation.asset.code && (
              <p className="mt-0.5 font-mono text-[12px] text-[#94A3B8]">{reservation.asset.code}</p>
            )}
          </div>
        </div>
        <AppBadge label={status.label} variant={status.badge} />
      </div>

      <div className="mt-4 space-y-2 border-t border-[#F3F4F6] pt-4">
        <p className="truncate text-[13px] font-medium text-[#374151]">{reservation.client.name}</p>
        <div className="flex items-center gap-2 text-[12px] text-[#64748B]">
          <CalendarRange className="h-4 w-4 shrink-0 text-[#94A3B8]" />
          <span>
            {formatDate(reservation.starts_at)} → {formatDate(reservation.ends_at)}
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-2 border-t border-[#F3F4F6] pt-4">
        <div>
          <p className="text-[17px] font-bold leading-none text-[#0F172A]">
            {formatMoney(reservation.total_amount, reservation.currency)}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">Monto</p>
        </div>
        <AppBadge label={type.label} variant={type.badge} />
      </div>
    </AppCard>
  )
}

function ReservationsTable({ reservations }: { reservations: Reservation[] }) {
  return (
    <AppTable<Reservation>
      data={reservations}
      keyExtractor={(r) => r.id}
      columns={[
        {
          key: 'asset',
          header: 'Activo',
          render: (r) => (
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#F3F4F6]">
                <Building2 className="h-4 w-4 text-[#64748B]" />
              </div>
              <div>
                <span className="font-medium text-[#0F172A]">{r.asset.name}</span>
                {r.asset.code && (
                  <span className="ml-2 font-mono text-[11px] text-[#94A3B8]">{r.asset.code}</span>
                )}
              </div>
            </div>
          ),
        },
        {
          key: 'client',
          header: 'Cliente',
          render: (r) => <span className="text-[#374151]">{r.client?.name ?? '—'}</span>,
        },
        {
          key: 'type',
          header: 'Tipo',
          render: (r) => {
            const t = getTypeMeta(r.type)
            return <AppBadge label={t.label} variant={t.badge} />
          },
        },
        {
          key: 'period',
          header: 'Período',
          render: (r) => (
            <span className="text-[#64748B]">
              {formatDate(r.starts_at)} → {formatDate(r.ends_at)}
            </span>
          ),
        },
        {
          key: 'amount',
          header: 'Monto',
          render: (r) => (
            <span className="text-[#374151]">{formatMoney(r.total_amount, r.currency)}</span>
          ),
        },
        {
          key: 'status',
          header: 'Estado',
          align: 'right',
          render: (r) => {
            const s = getStatusMeta(r.status)
            return <AppBadge label={s.label} variant={s.badge} />
          },
        },
      ]}
    />
  )
}

function ViewToggle({ view, onChange }: { view: ViewMode; onChange: (v: ViewMode) => void }) {
  const base =
    'inline-flex h-full items-center gap-1.5 rounded-[9px] px-3 text-[13px] font-medium transition-colors'
  return (
    <div className="inline-flex h-[52px] items-center rounded-[12px] border border-[#E5E7EB] bg-white p-1">
      <button
        type="button"
        onClick={() => onChange('cards')}
        aria-pressed={view === 'cards'}
        className={`${base} ${view === 'cards' ? 'bg-[#111827] text-white' : 'text-[#64748B] hover:text-[#0F172A]'}`}
      >
        <LayoutGrid className="h-4 w-4" />
        Cards
      </button>
      <button
        type="button"
        onClick={() => onChange('table')}
        aria-pressed={view === 'table'}
        className={`${base} ${view === 'table' ? 'bg-[#111827] text-white' : 'text-[#64748B] hover:text-[#0F172A]'}`}
      >
        <List className="h-4 w-4" />
        Tabla
      </button>
    </div>
  )
}

function KpiSkeleton() {
  return (
    <div className="rounded-[16px] border border-[#E5E7EB]/80 bg-white p-5">
      <div className="h-4 w-24 animate-pulse rounded bg-[#F1F5F9]" />
      <div className="mt-3 h-7 w-16 animate-pulse rounded bg-[#F1F5F9]" />
    </div>
  )
}

function NoResults({ onClear }: { onClear: () => void }) {
  return (
    <div className="rounded-[16px] border border-dashed border-[#E5E7EB] bg-white py-16 px-8 text-center">
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#F3F4F6]">
        <Search className="h-5 w-5 text-[#9CA3AF]" />
      </div>
      <p className="text-[14px] font-medium text-[#374151]">No encontramos reservas con esos filtros</p>
      <p className="mt-1 text-[13px] text-[#9CA3AF]">Prueba ajustar la búsqueda o quitar algunos filtros.</p>
      <div className="mt-5 flex justify-center">
        <AppButton variant="secondary" onClick={onClear}>
          Limpiar filtros
        </AppButton>
      </div>
    </div>
  )
}
