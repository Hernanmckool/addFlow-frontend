import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  LayoutGrid,
  List,
  Search,
  User,
  Wrench,
} from 'lucide-react'
import { fetchWorkOrders, type WorkOrder } from '@/lib/work-orders'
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
  pending: { label: 'Pendiente', badge: 'warning' },
  assigned: { label: 'Asignada', badge: 'info' },
  in_progress: { label: 'En progreso', badge: 'purple' },
  completed: { label: 'Completada', badge: 'success' },
  cancelled: { label: 'Cancelada', badge: 'danger' },
}

const TYPE_LABELS: Record<string, string> = {
  instalacion: 'Instalación',
  retiro: 'Retiro',
  inspeccion: 'Inspección',
}

const STATUS_FILTER_OPTIONS = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'assigned', label: 'Asignada' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'completed', label: 'Completada' },
  { value: 'cancelled', label: 'Cancelada' },
]

const TYPE_FILTER_OPTIONS = [
  { value: 'instalacion', label: 'Instalación' },
  { value: 'retiro', label: 'Retiro' },
  { value: 'inspeccion', label: 'Inspección' },
]

function getStatusMeta(status: string): { label: string; badge: BadgeVariant } {
  return STATUS_META[status] ?? { label: status, badge: 'neutral' }
}

function getTypeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type
}

function assetsCount(wo: WorkOrder): number {
  return wo.work_order_assets_count ?? wo.work_order_assets?.length ?? 0
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

type ViewMode = 'cards' | 'table'

export function WorkOrdersPage() {
  const navigate = useNavigate()
  const [view, setView] = useState<ViewMode>('cards')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['work-orders'],
    queryFn: () => fetchWorkOrders(),
  })

  const workOrders: WorkOrder[] = data?.data ?? []

  const kpis = useMemo(() => {
    let pending = 0
    let inProgress = 0
    let completed = 0
    for (const wo of workOrders) {
      if (wo.status === 'pending' || wo.status === 'assigned') pending++
      else if (wo.status === 'in_progress') inProgress++
      else if (wo.status === 'completed') completed++
    }
    return { total: workOrders.length, pending, inProgress, completed }
  }, [workOrders])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return workOrders.filter((wo) => {
      if (statusFilter && wo.status !== statusFilter) return false
      if (typeFilter && wo.type !== typeFilter) return false
      if (q) {
        const hay = [wo.campaign?.name, wo.assigned_to?.name, getTypeLabel(wo.type)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [workOrders, search, statusFilter, typeFilter])

  const filtersActive = Boolean(search || statusFilter || typeFilter)
  const clearFilters = () => {
    setSearch('')
    setStatusFilter('')
    setTypeFilter('')
  }

  return (
    <div>
      <PageHeader
        title="Órdenes de trabajo"
        description="Instalaciones, retiros e inspecciones en campo."
        action={{ label: 'Nueva OT', to: '/ordenes/crear' }}
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)
        ) : (
          <>
            <AppMetricCard icon={ClipboardList} label="Total OT" value={String(kpis.total)} />
            <AppMetricCard icon={Clock} label="Pendientes" value={String(kpis.pending)} />
            <AppMetricCard icon={Wrench} label="En progreso" value={String(kpis.inProgress)} />
            <AppMetricCard icon={CheckCircle2} label="Completadas" value={String(kpis.completed)} />
          </>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center mb-5">
        <div className="lg:flex-1">
          <AppInput
            icon={Search}
            placeholder="Buscar por campaña, responsable o tipo..."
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
          <div className="w-full sm:w-40">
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
      {!isLoading && workOrders.length > 0 && (
        <div className="flex items-center justify-between mb-4">
          <p className="text-[13px] text-[#64748B]">
            {filtered.length === workOrders.length
              ? `${workOrders.length} órdenes`
              : `${filtered.length} de ${workOrders.length} órdenes`}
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
      ) : workOrders.length === 0 ? (
        <EmptyState
          title="Aún no tienes órdenes de trabajo"
          description="Crea una OT desde una campaña activa para coordinar instalaciones, retiros e inspecciones."
          actionLabel="Nueva OT"
          actionTo="/ordenes/crear"
        />
      ) : filtered.length === 0 ? (
        <NoResults onClear={clearFilters} />
      ) : view === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((wo) => (
            <WorkOrderCard key={wo.id} workOrder={wo} />
          ))}
        </div>
      ) : (
        <WorkOrdersTable
          workOrders={filtered}
          onRowClick={(wo) => navigate({ to: '/ordenes/$workOrderId', params: { workOrderId: wo.id } })}
        />
      )}
    </div>
  )
}

function WorkOrderCard({ workOrder }: { workOrder: WorkOrder }) {
  const status = getStatusMeta(workOrder.status)
  const count = assetsCount(workOrder)

  return (
    <AppCard variant="default" className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#F3F4F6]">
            <ClipboardList className="h-5 w-5 text-[#64748B]" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold text-[#0F172A]">
              {getTypeLabel(workOrder.type)}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#64748B]">{workOrder.campaign.name}</p>
          </div>
        </div>
        <AppBadge label={status.label} variant={status.badge} />
      </div>

      <div className="mt-4 space-y-2 border-t border-[#F3F4F6] pt-4">
        <div className="flex items-center gap-2 text-[13px] text-[#64748B]">
          <CalendarClock className="h-4 w-4 shrink-0 text-[#94A3B8]" />
          <span>Programada: {formatDate(workOrder.scheduled_date)}</span>
        </div>
        <div className="flex items-center gap-2 text-[13px] text-[#64748B]">
          <User className="h-4 w-4 shrink-0 text-[#94A3B8]" />
          <span className="truncate">{workOrder.assigned_to?.name ?? 'Sin asignar'}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F3F4F6] pt-4">
        <div>
          <p className="text-[17px] font-bold leading-none text-[#0F172A]">{count}</p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">{count === 1 ? 'activo' : 'activos'}</p>
        </div>
        <Link
          to="/ordenes/$workOrderId"
          params={{ workOrderId: workOrder.id }}
          className="text-[12px] font-semibold text-[#2563EB] hover:underline"
        >
          Ver detalle
        </Link>
      </div>
    </AppCard>
  )
}

function WorkOrdersTable({
  workOrders,
  onRowClick,
}: {
  workOrders: WorkOrder[]
  onRowClick: (wo: WorkOrder) => void
}) {
  return (
    <AppTable<WorkOrder>
      data={workOrders}
      keyExtractor={(wo) => wo.id}
      onRowClick={onRowClick}
      columns={[
        {
          key: 'type',
          header: 'Tipo',
          render: (wo) => (
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#F3F4F6]">
                <ClipboardList className="h-4 w-4 text-[#64748B]" />
              </div>
              <span className="font-medium text-[#0F172A]">{getTypeLabel(wo.type)}</span>
            </div>
          ),
        },
        {
          key: 'campaign',
          header: 'Campaña',
          render: (wo) => <span className="text-[#374151]">{wo.campaign?.name ?? '—'}</span>,
        },
        {
          key: 'scheduled',
          header: 'Programada',
          render: (wo) => <span className="text-[#64748B]">{formatDate(wo.scheduled_date)}</span>,
        },
        {
          key: 'assignee',
          header: 'Responsable',
          render: (wo) => <span className="text-[#64748B]">{wo.assigned_to?.name ?? '—'}</span>,
        },
        {
          key: 'status',
          header: 'Estado',
          render: (wo) => {
            const s = getStatusMeta(wo.status)
            return <AppBadge label={s.label} variant={s.badge} />
          },
        },
        {
          key: 'actions',
          header: 'Acciones',
          align: 'right',
          render: (wo) => (
            <div onClick={(e) => e.stopPropagation()}>
              <Link
                to="/ordenes/$workOrderId"
                params={{ workOrderId: wo.id }}
                className="text-[12px] font-semibold text-[#2563EB] hover:underline"
              >
                Ver detalle
              </Link>
            </div>
          ),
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
      <p className="text-[14px] font-medium text-[#374151]">No encontramos órdenes con esos filtros</p>
      <p className="mt-1 text-[13px] text-[#9CA3AF]">Prueba ajustar la búsqueda o quitar algunos filtros.</p>
      <div className="mt-5 flex justify-center">
        <AppButton variant="secondary" onClick={onClear}>
          Limpiar filtros
        </AppButton>
      </div>
    </div>
  )
}
