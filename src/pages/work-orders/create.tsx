import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { CalendarRange, Check } from 'lucide-react'
import { createWorkOrder } from '@/lib/work-orders'
import { fetchCampaigns, fetchCampaign } from '@/lib/campaigns'
import { PageHeader } from '@/design-system/components/PageHeader'
import { SectionCard } from '@/design-system/components/SectionCard'
import { AppInput } from '@/design-system/components/AppInput'
import { AppSelect } from '@/design-system/components/AppSelect'
import { AppTextarea } from '@/design-system/components/AppTextarea'
import { AppButton } from '@/design-system/components/AppButton'
import { AppBadge } from '@/design-system/components/AppBadge'
import { EmptyState } from '@/design-system/components/EmptyState'
import { FormErrorSummary } from '@/design-system/components/FormErrorSummary'

const workOrderSchema = z.object({
  campaign_id: z.string().min(1, 'Selecciona una campaña.'),
  type: z.string().min(1, 'Selecciona el tipo.'),
  scheduled_date: z.string().min(1, 'Selecciona la fecha programada.'),
  assigned_to: z.string().optional(),
  description: z.string().optional(),
  notes: z.string().optional(),
})

type WorkOrderFormData = z.infer<typeof workOrderSchema>

const TYPE_OPTIONS = [
  { value: 'instalacion', label: 'Instalación' },
  { value: 'retiro', label: 'Retiro' },
  { value: 'inspeccion', label: 'Inspección' },
]

const TYPE_LABELS: Record<string, string> = {
  instalacion: 'Instalación',
  retiro: 'Retiro',
  inspeccion: 'Inspección',
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function WorkOrderCreatePage() {
  const navigate = useNavigate()
  const [selectionError, setSelectionError] = useState(false)
  const [selectedAssets, setSelectedAssets] = useState<string[]>([])

  const { data: campaignsData } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => fetchCampaigns(),
  })

  const mutation = useMutation({
    mutationFn: createWorkOrder,
    onSuccess: (data) => {
      navigate({ to: '/ordenes/$workOrderId', params: { workOrderId: data.id } })
    },
  })

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<WorkOrderFormData>({
    resolver: zodResolver(workOrderSchema),
  })

  const watchedCampaignId = watch('campaign_id')
  const watchedType = watch('type')
  const watchedDate = watch('scheduled_date')

  const { data: campaignDetail } = useQuery({
    queryKey: ['campaign', watchedCampaignId],
    queryFn: () => fetchCampaign(watchedCampaignId),
    enabled: !!watchedCampaignId,
  })

  const activeCampaigns = (campaignsData?.data ?? []).filter(
    (c) => c.status === 'planning' || c.status === 'active'
  )
  const campaignOptions = activeCampaigns.map((c) => ({
    value: c.id,
    label: `${c.name} (${c.client.name})`,
  }))
  const selectedCampaign = campaignOptions.find((c) => c.value === watchedCampaignId)

  const campaignField = register('campaign_id')

  const toggleAsset = (id: string) => {
    setSelectedAssets((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]))
  }

  const onSubmit = (data: WorkOrderFormData) => {
    if (selectedAssets.length === 0) {
      setSelectionError(true)
      return
    }
    setSelectionError(false)
    mutation.mutate({
      campaign_id: data.campaign_id,
      type: data.type,
      scheduled_date: data.scheduled_date,
      assigned_to: data.assigned_to || undefined,
      description: data.description,
      notes: data.notes,
      campaign_asset_ids: selectedAssets,
    })
  }

  const campaignAssets = campaignDetail?.campaign_assets ?? []

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <PageHeader
        title="Nueva orden de trabajo"
        description="Coordina una instalación, retiro o inspección sobre los activos de una campaña."
        actions={
          <>
            <AppButton type="button" variant="ghost" onClick={() => navigate({ to: '/ordenes' })}>
              Cancelar
            </AppButton>
            <AppButton type="submit" variant="primary" loading={mutation.isPending}>
              Crear orden
            </AppButton>
          </>
        }
      />

      <FormErrorSummary show={Object.keys(errors).length > 0 || selectionError || mutation.isError} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          <SectionCard title="Datos de la orden">
            <div className="space-y-4">
              <AppSelect
                label="Campaña"
                placeholder="Seleccionar campaña"
                options={campaignOptions}
                error={errors.campaign_id?.message}
                {...campaignField}
                onChange={(e) => {
                  campaignField.onChange(e)
                  setSelectedAssets([])
                }}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AppSelect
                  label="Tipo"
                  placeholder="Seleccionar tipo"
                  options={TYPE_OPTIONS}
                  error={errors.type?.message}
                  {...register('type')}
                />
                <AppInput
                  label="Fecha programada"
                  type="date"
                  error={errors.scheduled_date?.message}
                  {...register('scheduled_date')}
                />
              </div>
              <AppTextarea
                label="Descripción"
                rows={3}
                placeholder="Instalar arte publicitario, retirar lona, revisar iluminación..."
                error={errors.description?.message}
                {...register('description')}
              />
              <AppTextarea
                label="Notas"
                rows={2}
                placeholder="Observaciones para el equipo de campo..."
                error={errors.notes?.message}
                {...register('notes')}
              />
            </div>
          </SectionCard>

          <SectionCard title="Activos de la campaña">
            <div className="space-y-3">
              {selectionError && selectedAssets.length === 0 && (
                <p className="text-[13px] text-[#DC2626]">Selecciona al menos un activo de la campaña.</p>
              )}

              {!watchedCampaignId ? (
                <EmptyState
                  title="Selecciona una campaña"
                  description="Elige una campaña activa para ver y seleccionar sus activos."
                />
              ) : campaignAssets.length === 0 ? (
                <EmptyState
                  title="Sin activos en la campaña"
                  description="Esta campaña no tiene activos asociados."
                />
              ) : (
                <div className="space-y-2">
                  {campaignAssets.map((ca) => {
                    const selected = selectedAssets.includes(ca.id)
                    return (
                      <label
                        key={ca.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-[12px] border px-4 py-3 transition-colors ${
                          selected ? 'border-[#2563EB] bg-[#EFF6FF]' : 'border-[#E5E7EB] hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border ${
                            selected ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-[#CBD5E1] bg-white'
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleAsset(ca.id)}
                          className="sr-only"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-[#0F172A]">
                            {ca.asset.name}
                            {ca.asset.code && (
                              <span className="ml-2 font-mono text-[11px] text-[#94A3B8]">{ca.asset.code}</span>
                            )}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[12px] text-[#64748B]">
                            <CalendarRange className="h-3.5 w-3.5 text-[#94A3B8]" />
                            {formatDate(ca.starts_at)} → {formatDate(ca.ends_at)}
                          </p>
                        </div>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          </SectionCard>
        </div>

        {/* Right column: summary (sticky) */}
        <div className="flex flex-col gap-6">
          <div className="lg:sticky lg:top-6">
            <SectionCard title="Resumen">
              <div>
                <SummaryRow label="Campaña">{selectedCampaign?.label ?? 'Sin seleccionar'}</SummaryRow>
                <SummaryRow label="Tipo">{watchedType ? TYPE_LABELS[watchedType] ?? watchedType : '—'}</SummaryRow>
                <SummaryRow label="Programada">{formatDate(watchedDate)}</SummaryRow>
                <SummaryRow label="Activos">{selectedAssets.length}</SummaryRow>
                <SummaryRow label="Estado">
                  <AppBadge label="Pendiente" variant="warning" />
                </SummaryRow>
              </div>
            </SectionCard>
          </div>
        </div>
      </div>
    </form>
  )
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#F3F4F6] py-2.5 last:border-0">
      <span className="text-[13px] text-[#64748B]">{label}</span>
      <span className="text-right text-[13px] font-medium text-[#0F172A]">{children}</span>
    </div>
  )
}
