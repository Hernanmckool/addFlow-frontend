import { type ReactNode, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate } from '@tanstack/react-router'
import { AxiosError } from 'axios'
import { CalendarClock, CheckCircle2, ClipboardList, Layers } from 'lucide-react'
import { fetchWorkOrder, transitionWorkOrder, type WorkOrderAssetItem } from '@/lib/work-orders'
import { EvidenceGallery } from '@/components/evidences/evidence-gallery'
import { EvidenceUpload } from '@/components/evidences/evidence-upload'
import { PageHeader } from '@/design-system/components/PageHeader'
import { SectionCard } from '@/design-system/components/SectionCard'
import { AppMetricCard } from '@/design-system/components/AppMetricCard'
import { AppBadge } from '@/design-system/components/AppBadge'
import { AppButton } from '@/design-system/components/AppButton'
import { AppTable } from '@/design-system/components/AppTable'
import { EmptyState } from '@/design-system/components/EmptyState'
import { LoadingState } from '@/design-system/components/LoadingState'

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple'

const TYPE_LABELS: Record<string, string> = {
  instalacion: 'Instalación',
  retiro: 'Retiro',
  inspeccion: 'Inspección',
}

const STATUS_META: Record<string, { label: string; badge: BadgeVariant }> = {
  pending: { label: 'Pendiente', badge: 'warning' },
  assigned: { label: 'Asignada', badge: 'info' },
  in_progress: { label: 'En progreso', badge: 'purple' },
  completed: { label: 'Completada', badge: 'success' },
  cancelled: { label: 'Cancelada', badge: 'danger' },
}

// Same targets/flow as before — only styling is refined.
const TRANSITIONS: Record<string, { target: string }[]> = {
  pending: [{ target: 'assigned' }, { target: 'cancelled' }],
  assigned: [{ target: 'in_progress' }, { target: 'cancelled' }],
  in_progress: [{ target: 'completed' }, { target: 'cancelled' }],
}

const ACTION_META: Record<string, { label: string; variant: 'primary' | 'secondary' }> = {
  assigned: { label: 'Marcar asignada', variant: 'primary' },
  in_progress: { label: 'Iniciar', variant: 'primary' },
  completed: { label: 'Completar', variant: 'primary' },
  cancelled: { label: 'Cancelar', variant: 'secondary' },
}

function getStatusMeta(status: string): { label: string; badge: BadgeVariant } {
  return STATUS_META[status] ?? { label: status, badge: 'neutral' }
}

function getTypeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function WorkOrderShowPage() {
  const { workOrderId } = useParams({ strict: false }) as { workOrderId: string }
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)

  const { data: workOrder, isLoading } = useQuery({
    queryKey: ['work-order', workOrderId],
    queryFn: () => fetchWorkOrder(workOrderId),
  })

  const transitionMutation = useMutation({
    mutationFn: (status: string) => transitionWorkOrder(workOrderId, status),
    onSuccess: () => {
      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ['work-order', workOrderId] })
      queryClient.invalidateQueries({ queryKey: ['work-orders'] })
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

  if (!workOrder) {
    return (
      <div>
        <PageHeader title="Orden no encontrada" secondaryAction={{ label: '← Órdenes', to: '/ordenes' }} />
        <EmptyState
          title="No encontramos esta orden de trabajo"
          description="Es posible que haya sido eliminada o que el enlace sea incorrecto."
          actionLabel="Volver al listado"
          actionTo="/ordenes"
        />
      </div>
    )
  }

  const status = getStatusMeta(workOrder.status)
  const availableTransitions = TRANSITIONS[workOrder.status] ?? []
  const assets = workOrder.work_order_assets ?? []
  const showEvidences = workOrder.status === 'in_progress' || workOrder.status === 'completed'

  return (
    <div>
      <PageHeader
        title={getTypeLabel(workOrder.type)}
        description={`${workOrder.campaign.name} · ${status.label}`}
        actions={
          <>
            <AppButton type="button" variant="secondary" onClick={() => navigate({ to: '/ordenes' })}>
              Volver a órdenes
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
        <AppMetricCard icon={CalendarClock} label="Programada" value={formatDate(workOrder.scheduled_date)} />
        <AppMetricCard icon={CheckCircle2} label="Completada" value={formatDate(workOrder.completed_date)} />
        <div className="rounded-[16px] border border-[#E5E7EB]/80 bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#F3F4F6]">
              <ClipboardList className="h-4 w-4 text-[#64748B]" />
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
              <InfoRow label="Campaña">{workOrder.campaign.name}</InfoRow>
              <InfoRow label="Tipo">{getTypeLabel(workOrder.type)}</InfoRow>
              <InfoRow label="Estado">
                <AppBadge label={status.label} variant={status.badge} />
              </InfoRow>
              <InfoRow label="Programada">{formatDate(workOrder.scheduled_date)}</InfoRow>
              <InfoRow label="Completada">{formatDate(workOrder.completed_date)}</InfoRow>
              <InfoRow label="Asignado a">{workOrder.assigned_to?.name ?? 'Sin asignar'}</InfoRow>
            </div>
          </SectionCard>

          {workOrder.description && (
            <div className="mt-6">
              <SectionCard title="Descripción">
                <p className="text-[13px] leading-relaxed text-[#64748B]">{workOrder.description}</p>
              </SectionCard>
            </div>
          )}

          {workOrder.notes && (
            <div className="mt-6">
              <SectionCard title="Notas">
                <p className="text-[13px] leading-relaxed text-[#64748B]">{workOrder.notes}</p>
              </SectionCard>
            </div>
          )}
        </div>

        {/* Activos */}
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-[#0F172A]">Activos</h2>
            <span className="text-[12px] text-[#64748B]">
              {assets.length} {assets.length === 1 ? 'activo' : 'activos'}
            </span>
          </div>

          {assets.length === 0 ? (
            <EmptyState title="Sin activos" description="Esta orden no tiene activos asociados." />
          ) : (
            <AppTable<WorkOrderAssetItem>
              data={assets}
              keyExtractor={(woa) => woa.id}
              columns={[
                {
                  key: 'asset',
                  header: 'Activo',
                  render: (woa) => (
                    <span className="font-medium text-[#0F172A]">{woa.campaign_asset.asset.name}</span>
                  ),
                },
                {
                  key: 'code',
                  header: 'Código',
                  render: (woa) => (
                    <span className="font-mono text-[12px] text-[#64748B]">
                      {woa.campaign_asset.asset.code ?? '—'}
                    </span>
                  ),
                },
                {
                  key: 'from',
                  header: 'Desde',
                  render: (woa) => (
                    <span className="text-[#64748B]">{formatDate(woa.campaign_asset.starts_at)}</span>
                  ),
                },
                {
                  key: 'to',
                  header: 'Hasta',
                  render: (woa) => (
                    <span className="text-[#64748B]">{formatDate(woa.campaign_asset.ends_at)}</span>
                  ),
                },
              ]}
            />
          )}
        </div>
      </div>

      {/* Evidencias */}
      {showEvidences && (
        <div className="mt-6">
          <SectionCard title="Evidencias">
            <EvidenceUpload
              workOrderId={workOrder.id}
              campaignAssets={workOrder.work_order_assets.map((woa) => ({
                id: woa.campaign_asset.id,
                asset: woa.campaign_asset.asset,
              }))}
            />
            <div className="mt-4">
              <EvidenceGallery workOrderId={workOrder.id} />
            </div>
          </SectionCard>
        </div>
      )}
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
