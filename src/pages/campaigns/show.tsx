import { type ReactNode, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate } from '@tanstack/react-router'
import { AxiosError } from 'axios'
import { CalendarRange, ClipboardList, Layers, Megaphone } from 'lucide-react'
import { fetchCampaign, transitionCampaign, type CampaignAssetItem } from '@/lib/campaigns'
import { PageHeader } from '@/design-system/components/PageHeader'
import { SectionCard } from '@/design-system/components/SectionCard'
import { AppMetricCard } from '@/design-system/components/AppMetricCard'
import { AppBadge } from '@/design-system/components/AppBadge'
import { AppButton } from '@/design-system/components/AppButton'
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

// Same targets/flow as before — only styling is refined.
const TRANSITIONS: Record<string, { target: string }[]> = {
  planning: [{ target: 'active' }, { target: 'cancelled' }],
  active: [{ target: 'finished' }, { target: 'cancelled' }],
}

const ACTION_META: Record<string, { label: string; variant: 'primary' | 'secondary' }> = {
  active: { label: 'Activar campaña', variant: 'primary' },
  finished: { label: 'Finalizar', variant: 'primary' },
  cancelled: { label: 'Cancelar campaña', variant: 'secondary' },
}

function getStatusMeta(status: string): { label: string; badge: BadgeVariant } {
  return STATUS_META[status] ?? { label: status, badge: 'neutral' }
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function CampaignShowPage() {
  const { campaignId } = useParams({ strict: false }) as { campaignId: string }
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)

  const { data: campaign, isLoading } = useQuery({
    queryKey: ['campaign', campaignId],
    queryFn: () => fetchCampaign(campaignId),
  })

  const transitionMutation = useMutation({
    mutationFn: (status: string) => transitionCampaign(campaignId, status),
    onSuccess: () => {
      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] })
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
    onError: (error) => {
      if (error instanceof AxiosError && error.response) {
        const data = error.response.data as Record<string, unknown>
        setActionError(String(data.message ?? 'No se pudo cambiar el estado.'))
      } else {
        setActionError('No se pudo cambiar el estado.')
      }
    },
  })

  if (isLoading) return <LoadingState />

  if (!campaign) {
    return (
      <div>
        <PageHeader title="Campaña no encontrada" secondaryAction={{ label: '← Campañas', to: '/campanas' }} />
        <EmptyState
          title="No encontramos esta campaña"
          description="Es posible que haya sido eliminada o que el enlace sea incorrecto."
          actionLabel="Volver al listado"
          actionTo="/campanas"
        />
      </div>
    )
  }

  const status = getStatusMeta(campaign.status)
  const availableTransitions = TRANSITIONS[campaign.status] ?? []
  const canCreateWorkOrder = campaign.status === 'planning' || campaign.status === 'active'
  const assets = campaign.campaign_assets ?? []

  return (
    <div>
      <PageHeader
        title={campaign.name}
        description={`${campaign.client.name} · ${status.label}`}
        actions={
          <>
            <AppButton type="button" variant="secondary" onClick={() => navigate({ to: '/campanas' })}>
              Volver a campañas
            </AppButton>
            {availableTransitions.map((t) => {
              const meta = ACTION_META[t.target] ?? { label: t.target, variant: 'secondary' as const }
              return (
                <AppButton
                  key={t.target}
                  type="button"
                  variant={meta.variant}
                  disabled={transitionMutation.isPending}
                  onClick={() => {
                    setActionError(null)
                    transitionMutation.mutate(t.target)
                  }}
                >
                  {meta.label}
                </AppButton>
              )
            })}
          </>
        }
      />

      {actionError && (
        <div className="mb-4 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#DC2626]">
          {actionError}
        </div>
      )}

      {/* Resumen */}
      <div className="mb-8 grid grid-cols-2 md:grid-cols-4 gap-4">
        <AppMetricCard icon={Layers} label="Activos" value={String(assets.length)} />
        <AppMetricCard icon={CalendarRange} label="Inicio" value={formatDate(campaign.starts_at)} />
        <AppMetricCard icon={CalendarRange} label="Fin" value={formatDate(campaign.ends_at)} />
        <div className="rounded-[16px] border border-[#E5E7EB]/80 bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#F3F4F6]">
              <Megaphone className="h-4 w-4 text-[#64748B]" />
            </div>
            <span className="text-[12px] font-medium uppercase tracking-wide text-[#64748B]">Estado</span>
          </div>
          <AppBadge label={status.label} variant={status.badge} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Información */}
        <div className="lg:col-span-1">
          <SectionCard title="Información">
            <div>
              <InfoRow label="Cliente">{campaign.client.name}</InfoRow>
              <InfoRow label="Estado">
                <AppBadge label={status.label} variant={status.badge} />
              </InfoRow>
              <InfoRow label="Inicio">{formatDate(campaign.starts_at)}</InfoRow>
              <InfoRow label="Fin">{formatDate(campaign.ends_at)}</InfoRow>
              <InfoRow label="Activos">{assets.length}</InfoRow>
            </div>
          </SectionCard>

          {campaign.notes && (
            <div className="mt-6">
              <SectionCard title="Notas">
                <p className="text-[13px] leading-relaxed text-[#64748B]">{campaign.notes}</p>
              </SectionCard>
            </div>
          )}
        </div>

        {/* Activos de la campaña */}
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold text-[#0F172A]">Activos de la campaña</h2>
            {canCreateWorkOrder && (
              <AppButton
                type="button"
                variant="secondary"
                onClick={() => navigate({ to: '/ordenes/crear' })}
              >
                <ClipboardList className="h-4 w-4" />
                Crear orden de trabajo
              </AppButton>
            )}
          </div>

          {assets.length === 0 ? (
            <EmptyState
              title="Sin activos en la campaña"
              description="Esta campaña todavía no tiene activos asociados."
            />
          ) : (
            <AppTable<CampaignAssetItem>
              data={assets}
              keyExtractor={(ca) => ca.id}
              columns={[
                {
                  key: 'asset',
                  header: 'Activo',
                  render: (ca) => <span className="font-medium text-[#0F172A]">{ca.asset.name}</span>,
                },
                {
                  key: 'code',
                  header: 'Código',
                  render: (ca) => (
                    <span className="font-mono text-[12px] text-[#64748B]">{ca.asset.code ?? '—'}</span>
                  ),
                },
                {
                  key: 'from',
                  header: 'Desde',
                  render: (ca) => <span className="text-[#64748B]">{formatDate(ca.starts_at)}</span>,
                },
                {
                  key: 'to',
                  header: 'Hasta',
                  render: (ca) => <span className="text-[#64748B]">{formatDate(ca.ends_at)}</span>,
                },
              ]}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#F3F4F6] py-2.5 last:border-0">
      <span className="text-[13px] text-[#64748B]">{label}</span>
      <span className="text-right text-[13px] font-medium text-[#0F172A]">{children}</span>
    </div>
  )
}
