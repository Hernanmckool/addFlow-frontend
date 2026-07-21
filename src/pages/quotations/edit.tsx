import { useState } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from '@tanstack/react-router'
import { AxiosError } from 'axios'
import { Plus, Trash2 } from 'lucide-react'
import { fetchQuotation, updateQuotation } from '@/lib/quotations'
import { fetchAssetOptions } from '@/lib/availability'
import { fetchClients } from '@/lib/reservations'
import { PageHeader } from '@/design-system/components/PageHeader'
import { AppCard } from '@/design-system/components/AppCard'
import { SectionCard } from '@/design-system/components/SectionCard'
import { AppInput } from '@/design-system/components/AppInput'
import { AppSelect } from '@/design-system/components/AppSelect'
import { AppTextarea } from '@/design-system/components/AppTextarea'
import { AppButton } from '@/design-system/components/AppButton'
import { AppBadge } from '@/design-system/components/AppBadge'
import { EmptyState } from '@/design-system/components/EmptyState'
import { LoadingState } from '@/design-system/components/LoadingState'
import { FormErrorSummary } from '@/design-system/components/FormErrorSummary'
import { todayYmd, tomorrowYmd } from '@/lib/dates'

const itemSchema = z
  .object({
    asset_id: z.string().min(1, 'Selecciona un activo.'),
    starts_at: z.string().min(1, 'Selecciona la fecha de inicio.'),
    ends_at: z.string().min(1, 'Selecciona la fecha de fin.'),
    notes: z.string().optional(),
  })
  .refine((d) => !d.starts_at || !d.ends_at || d.ends_at >= d.starts_at, {
    message: 'La fecha de fin debe ser posterior a la fecha de inicio.',
    path: ['ends_at'],
  })

const quotationSchema = z.object({
  client_id: z.string().min(1, 'Selecciona un cliente.'),
  valid_until: z
    .string()
    .optional()
    .refine((v) => !v || v > todayYmd(), {
      message: 'Selecciona una fecha posterior a hoy.',
    }),
  discount_percent: z.coerce
    .number()
    .min(0, 'Ingresa un descuento válido.')
    .max(100, 'Ingresa un descuento válido.')
    .optional(),
  notes: z.string().optional(),
  items: z.array(itemSchema).min(1, 'Selecciona al menos un activo.'),
})

type QuotationFormData = z.infer<typeof quotationSchema>

const CURRENCY = 'USD'

function toDateInput(value?: string | null): string {
  if (!value) return ''
  return String(value).slice(0, 10)
}

export function QuotationEditPage() {
  const { quotationId } = useParams({ from: '/cotizaciones/$quotationId/edit' })
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const { data: quotation, isLoading: loadingQuotation } = useQuery({
    queryKey: ['quotation', quotationId],
    queryFn: () => fetchQuotation(quotationId),
  })

  const { data: assets, isLoading: loadingAssets } = useQuery({
    queryKey: ['assets-options'],
    queryFn: fetchAssetOptions,
  })

  const { data: clients, isLoading: loadingClients } = useQuery({
    queryKey: ['clients-options'],
    queryFn: fetchClients,
  })

  const mutation = useMutation({
    mutationFn: (payload: QuotationFormData) =>
      updateQuotation(quotationId, {
        client_id: payload.client_id,
        valid_until: payload.valid_until || undefined,
        discount_percent: payload.discount_percent,
        notes: payload.notes,
        items: payload.items.map((item) => ({
          asset_id: item.asset_id,
          starts_at: item.starts_at,
          ends_at: item.ends_at,
          notes: item.notes,
        })),
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['quotations'] })
      queryClient.invalidateQueries({ queryKey: ['quotation', quotationId] })
      navigate({ to: '/cotizaciones/$quotationId', params: { quotationId: data.id } })
    },
    onError: (error) => {
      if (error instanceof AxiosError && error.response) {
        const data = error.response.data as Record<string, unknown>
        setServerError(String(data.message ?? 'Error al actualizar la cotización.'))
      } else {
        setServerError('Error al actualizar la cotización.')
      }
    },
  })

  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<QuotationFormData>({
    resolver: zodResolver(quotationSchema),
    values:
      quotation && quotation.status === 'draft'
        ? {
            client_id: quotation.client_id,
            valid_until: toDateInput(quotation.valid_until),
            discount_percent: Number(quotation.discount_percent) || 0,
            notes: quotation.notes ?? '',
            items: (quotation.items ?? []).map((item) => ({
              asset_id: item.asset_id,
              starts_at: toDateInput(item.starts_at),
              ends_at: toDateInput(item.ends_at),
              notes: item.notes ?? '',
            })),
          }
        : undefined,
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'items' })

  const onSubmit = (data: QuotationFormData) => {
    setServerError(null)
    mutation.mutate(data)
  }

  if (loadingQuotation || loadingClients || loadingAssets) return <LoadingState />

  if (!quotation) {
    return (
      <div>
        <PageHeader title="Cotización no encontrada" secondaryAction={{ label: '← Cotizaciones', to: '/cotizaciones' }} />
        <EmptyState
          title="No encontramos esta cotización"
          description="Es posible que haya sido eliminada o que el enlace sea incorrecto."
          actionLabel="Volver al listado"
          actionTo="/cotizaciones"
        />
      </div>
    )
  }

  // Only draft quotations can be edited (mirrors the backend rule).
  if (quotation.status !== 'draft') {
    return (
      <div>
        <PageHeader
          title={`Cotización ${quotation.number}`}
          description="Esta cotización ya no se puede editar."
          actions={
            <AppButton
              type="button"
              variant="secondary"
              onClick={() => navigate({ to: '/cotizaciones/$quotationId', params: { quotationId } })}
            >
              Ver detalle
            </AppButton>
          }
        />
        <EmptyState
          title="Solo se pueden editar borradores"
          description="Una cotización solo es editable mientras está en estado borrador. Esta ya fue enviada o procesada."
          actionLabel="Volver al detalle"
          actionTo="/cotizaciones"
        />
      </div>
    )
  }

  const activeAssets = assets?.filter((a) => a.status === 'active') ?? []
  const clientOptions = (clients ?? []).map((c) => ({ value: c.id, label: c.name }))

  // Include assets already in the quotation even if they are no longer "active",
  // so existing selections are preserved.
  const assetOptionMap = new Map<string, string>()
  for (const a of activeAssets) {
    assetOptionMap.set(a.id, a.code ? `[${a.code}] ${a.name}` : a.name)
  }
  for (const item of quotation.items ?? []) {
    if (!assetOptionMap.has(item.asset_id)) {
      assetOptionMap.set(item.asset_id, item.asset.code ? `[${item.asset.code}] ${item.asset.name}` : item.asset.name)
    }
  }
  const assetOptions = Array.from(assetOptionMap, ([value, label]) => ({ value, label }))

  const watched = watch()
  const selectedClient = clientOptions.find((c) => c.value === watched.client_id)
  const itemsCount = watched.items?.filter((i) => i.asset_id).length ?? 0
  const discountPercent = Number(watched.discount_percent) || 0
  const status = { label: 'Borrador', badge: 'neutral' as const }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <PageHeader
        title="Editar cotización"
        description="Actualiza la propuesta comercial antes de enviarla."
        actions={
          <>
            <AppButton
              type="button"
              variant="ghost"
              onClick={() => navigate({ to: '/cotizaciones/$quotationId', params: { quotationId } })}
            >
              Cancelar
            </AppButton>
            <AppButton type="submit" variant="primary" loading={mutation.isPending}>
              Guardar cambios
            </AppButton>
          </>
        }
      />

      <FormErrorSummary show={Object.keys(errors).length > 0 || !!serverError} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* CARD 1 — Información comercial */}
          <SectionCard title="Información comercial">
            <div className="space-y-4">
              <AppSelect
                label="Cliente"
                placeholder="Seleccionar cliente"
                options={clientOptions}
                error={errors.client_id?.message}
                {...register('client_id')}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AppInput
                  label="Válida hasta"
                  type="date"
                  min={tomorrowYmd()}
                  error={errors.valid_until?.message}
                  {...register('valid_until')}
                />
                <AppInput
                  label="Descuento (%)"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  placeholder="0"
                  error={errors.discount_percent?.message}
                  {...register('discount_percent')}
                />
              </div>
              <AppTextarea
                label="Notas"
                rows={4}
                placeholder="Observaciones generales de la cotización..."
                error={errors.notes?.message}
                {...register('notes')}
              />
            </div>
          </SectionCard>

          {/* CARD 2 — Activos cotizados */}
          <SectionCard title="Activos cotizados">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-[13px] text-[#64748B]">
                  Agrega los activos que forman parte de la propuesta.
                </p>
                <AppButton
                  type="button"
                  variant="secondary"
                  onClick={() => append({ asset_id: '', starts_at: '', ends_at: '', notes: '' })}
                >
                  <Plus className="h-4 w-4" />
                  Agregar activo
                </AppButton>
              </div>

              {errors.items && !Array.isArray(errors.items) && (
                <p className="text-[12px] text-[#DC2626]">{errors.items.message}</p>
              )}

              <div className="space-y-4">
                {fields.map((field, index) => (
                  <AppCard key={field.id} variant="default" className="p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[#64748B]">Activo {index + 1}</span>
                      {fields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#94A3B8] transition-colors hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Quitar
                        </button>
                      )}
                    </div>
                    <div className="space-y-3">
                      <AppSelect
                        label="Activo"
                        placeholder="Seleccionar activo"
                        options={assetOptions}
                        error={errors.items?.[index]?.asset_id?.message}
                        {...register(`items.${index}.asset_id`)}
                      />
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <AppInput
                          label="Desde"
                          type="date"
                          error={errors.items?.[index]?.starts_at?.message}
                          {...register(`items.${index}.starts_at`)}
                        />
                        <AppInput
                          label="Hasta"
                          type="date"
                          min={watched.items?.[index]?.starts_at || undefined}
                          error={errors.items?.[index]?.ends_at?.message}
                          {...register(`items.${index}.ends_at`)}
                        />
                      </div>
                    </div>
                  </AppCard>
                ))}
              </div>
            </div>
          </SectionCard>
        </div>

        {/* Right column: summary + preview (sticky) */}
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-6 lg:sticky lg:top-6">
            {/* CARD 3 — Resumen */}
            <SectionCard title="Resumen">
              <div>
                <SummaryRow label="Cliente">{selectedClient?.label ?? 'Sin seleccionar'}</SummaryRow>
                <SummaryRow label="Activos">{itemsCount}</SummaryRow>
                <SummaryRow label="Subtotal">
                  <span className="text-[#94A3B8]">Se recalcula al guardar</span>
                </SummaryRow>
                <SummaryRow label="Descuento">{discountPercent}%</SummaryRow>
                <SummaryRow label="Total">
                  <span className="text-[#94A3B8]">Se recalcula al guardar</span>
                </SummaryRow>
                <SummaryRow label="Estado">
                  <AppBadge label={status.label} variant={status.badge} />
                </SummaryRow>
                <SummaryRow label="Moneda">{quotation.currency || CURRENCY}</SummaryRow>
              </div>
            </SectionCard>

            {/* CARD 4 — Vista previa */}
            <SectionCard title="Vista previa">
              <AppCard variant="default" className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[12px] text-[#94A3B8]">{quotation.number}</p>
                    <h3 className="mt-0.5 truncate text-[15px] font-semibold text-[#0F172A]">
                      {selectedClient?.label ?? 'Cliente sin seleccionar'}
                    </h3>
                  </div>
                  <AppBadge label={status.label} variant={status.badge} />
                </div>
                <div className="mt-4 flex items-end justify-between gap-2 border-t border-[#F3F4F6] pt-4">
                  <div>
                    <p className="text-[18px] font-bold leading-none text-[#0F172A]">
                      {quotation.currency || CURRENCY} <span className="text-[#94A3B8]">—</span>
                    </p>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">Total al guardar</p>
                  </div>
                  <p className="text-[12px] text-[#64748B]">
                    {itemsCount} {itemsCount === 1 ? 'activo' : 'activos'}
                  </p>
                </div>
              </AppCard>
              <p className="mt-3 text-[12px] text-[#94A3B8]">
                Los montos finales se recalculan al guardar la cotización.
              </p>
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
