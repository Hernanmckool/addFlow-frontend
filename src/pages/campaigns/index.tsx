import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  Activity,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  LayoutGrid,
  List,
  Megaphone,
  Search,
} from 'lucide-react'
import { fetchCampaigns, type Campaign } from '@/lib/campaigns'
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
  planning: { label: 'Planificación', badge: 'warning' },
  active: { label: 'Activa', badge: 'success' },
  finished: { label: 'Finalizada', badge: 'neutral' },
  cancelled: { label: 'Cancelada', badge: 'danger' },
}

const STATUS_FILTER_OPTIONS = [
  { value: 'planning', label: 'Planificación' },
  { value: 'active', label: 'Activa' },
  { value: 'finished', label: 'Finalizada' },
  { value: 'cancelled', label: 'Cancelada' },
]

function getStatusMeta(status: string): { label: string; badge: BadgeVariant } {
  return STATUS_META[status] ?? { label: status, badge: 'neutral' }
}

function assetsCount(c: Campaign): number {
  return c.campaign_assets_count ?? c.campaign_assets?.length ?? 0
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

type ViewMode = 'cards' | 'table'

export function CampaignsPage() {
  const navigate = useNavigate()
  const [view, setView] = useState<ViewMode>('cards')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [clientFilter, setClientFilter] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => fetchCampaigns(),
  })

  const campaigns: Campaign[] = data?.data ?? []

  const kpis = useMemo(() => {
    let planning = 0
    let active = 0
    let finished = 0
    for (const c of campaigns) {
      if (c.status === 'planning') planning++
      else if (c.status === 'active') active++
      else if (c.status === 'finished') finished++
    }
    return { total: campaigns.length, planning, active, finished }
  }, [campaigns])

  const clientOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of campaigns) if (c.client) map.set(c.client.id, c.client.name)
    return Array.from(map, ([value, label]) => ({ value, label }))
  }, [campaigns])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return campaigns.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false
      if (clientFilter && c.client_id !== clientFilter) return false
      if (q) {
        const hay = [c.name, c.client?.name].filter(Boolean).join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [campaigns, search, statusFilter, clientFilter])

  const filtersActive = Boolean(search || statusFilter || clientFilter)
  const clearFilters = () => {
    setSearch('')
    setStatusFilter('')
    setClientFilter('')
  }

  return (
    <div>
      <PageHeader
        title="Campañas"
        description="Campañas publicitarias activas y planificadas."
        action={{ label: 'Nueva campaña', to: '/campanas/crear' }}
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)
        ) : (
          <>
            <AppMetricCard icon={Megaphone} label="Total campañas" value={String(kpis.total)} />
            <AppMetricCard icon={CalendarClock} label="Planificación" value={String(kpis.planning)} />
            <AppMetricCard icon={Activity} label="Activas" value={String(kpis.active)} />
            <AppMetricCard icon={CheckCircle2} label="Finalizadas" value={String(kpis.finished)} />
          </>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center mb-5">
        <div className="lg:flex-1">
          <AppInput
            icon={Search}
            placeholder="Buscar por nombre o cliente..."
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
          {clientOptions.length > 0 && (
            <div className="w-full sm:w-48">
              <AppSelect
                placeholder="Todos los clientes"
                options={clientOptions}
                value={clientFilter}
                onChange={(e) => setClientFilter(e.target.value)}
              />
            </div>
          )}
          <ViewToggle view={view} onChange={setView} />
        </div>
      </div>

      {/* Results bar */}
      {!isLoading && campaigns.length > 0 && (
        <div className="flex items-center justify-between mb-4">
          <p className="text-[13px] text-[#64748B]">
            {filtered.length === campaigns.length
              ? `${campaigns.length} campañas`
              : `${filtered.length} de ${campaigns.length} campañas`}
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
      ) : campaigns.length === 0 ? (
        <EmptyState
          title="Aún no tienes campañas"
          description="Crea una campaña a partir de reservas confirmadas para organizar la comercialización."
          actionLabel="Nueva campaña"
          actionTo="/campanas/crear"
        />
      ) : filtered.length === 0 ? (
        <NoResults onClear={clearFilters} />
      ) : view === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <CampaignCard key={c.id} campaign={c} />
          ))}
        </div>
      ) : (
        <CampaignsTable campaigns={filtered} onRowClick={(c) => navigate({ to: '/campanas/$campaignId', params: { campaignId: c.id } })} />
      )}
    </div>
  )
}

function CampaignCard({ campaign }: { campaign: Campaign }) {
  const status = getStatusMeta(campaign.status)
  const count = assetsCount(campaign)

  return (
    <AppCard variant="default" className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#F3F4F6]">
            <Megaphone className="h-5 w-5 text-[#64748B]" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold text-[#0F172A]">{campaign.name}</h3>
            <p className="mt-0.5 truncate text-[12px] text-[#64748B]">{campaign.client.name}</p>
          </div>
        </div>
        <AppBadge label={status.label} variant={status.badge} />
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-[#F3F4F6] pt-4 text-[12px] text-[#64748B]">
        <CalendarRange className="h-4 w-4 shrink-0 text-[#94A3B8]" />
        <span>
          {formatDate(campaign.starts_at)} → {formatDate(campaign.ends_at)}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F3F4F6] pt-4">
        <div>
          <p className="text-[17px] font-bold leading-none text-[#0F172A]">{count}</p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">{count === 1 ? 'activo' : 'activos'}</p>
        </div>
        <Link
          to="/campanas/$campaignId"
          params={{ campaignId: campaign.id }}
          className="text-[12px] font-semibold text-[#2563EB] hover:underline"
        >
          Ver detalle
        </Link>
      </div>
    </AppCard>
  )
}

function CampaignsTable({
  campaigns,
  onRowClick,
}: {
  campaigns: Campaign[]
  onRowClick: (c: Campaign) => void
}) {
  return (
    <AppTable<Campaign>
      data={campaigns}
      keyExtractor={(c) => c.id}
      onRowClick={onRowClick}
      columns={[
        {
          key: 'name',
          header: 'Nombre',
          render: (c) => (
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#F3F4F6]">
                <Megaphone className="h-4 w-4 text-[#64748B]" />
              </div>
              <span className="font-medium text-[#0F172A]">{c.name}</span>
            </div>
          ),
        },
        {
          key: 'client',
          header: 'Cliente',
          render: (c) => <span className="text-[#374151]">{c.client?.name ?? '—'}</span>,
        },
        {
          key: 'period',
          header: 'Período',
          render: (c) => (
            <span className="text-[#64748B]">
              {formatDate(c.starts_at)} → {formatDate(c.ends_at)}
            </span>
          ),
        },
        {
          key: 'assets',
          header: 'Activos',
          render: (c) => <span className="text-[#64748B]">{assetsCount(c)}</span>,
        },
        {
          key: 'status',
          header: 'Estado',
          render: (c) => {
            const s = getStatusMeta(c.status)
            return <AppBadge label={s.label} variant={s.badge} />
          },
        },
        {
          key: 'actions',
          header: 'Acciones',
          align: 'right',
          render: (c) => (
            <div onClick={(e) => e.stopPropagation()}>
              <Link
                to="/campanas/$campaignId"
                params={{ campaignId: c.id }}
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
      <p className="text-[14px] font-medium text-[#374151]">No encontramos campañas con esos filtros</p>
      <p className="mt-1 text-[13px] text-[#9CA3AF]">Prueba ajustar la búsqueda o quitar algunos filtros.</p>
      <div className="mt-5 flex justify-center">
        <AppButton variant="secondary" onClick={onClear}>
          Limpiar filtros
        </AppButton>
      </div>
    </div>
  )
}
