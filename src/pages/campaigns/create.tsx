import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { CalendarRange, Check } from 'lucide-react'
import { createCampaign } from '@/lib/campaigns'
import { fetchClients, fetchReservations, type Reservation } from '@/lib/reservations'
import { PageHeader } from '@/design-system/components/PageHeader'
import { SectionCard } from '@/design-system/components/SectionCard'
import { AppInput } from '@/design-system/components/AppInput'
import { AppSelect } from '@/design-system/components/AppSelect'
import { AppTextarea } from '@/design-system/components/AppTextarea'
import { AppButton } from '@/design-system/components/AppButton'
import { AppBadge } from '@/design-system/components/AppBadge'
import { EmptyState } from '@/design-system/components/EmptyState'
import { LoadingState } from '@/design-system/components/LoadingState'
import { FormErrorSummary } from '@/design-system/components/FormErrorSummary'

const campaignSchema = z.object({
  name: z.string().min(1, 'Ingresa un nombre.'),
  client_id: z.string().min(1, 'Selecciona un cliente.'),
  starts_at: z.string().min(1, 'Selecciona la fecha de inicio.'),
  ends_at: z.string().min(1, 'Selecciona la fecha de fin.'),
  notes: z.string().optional(),
})

type CampaignFormData = z.infer<typeof campaignSchema>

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

export function CampaignCreatePage() {
  const navigate = useNavigate()
  const [selectionError, setSelectionError] = useState(false)
  const [selectedReservations, setSelectedReservations] = useState<string[]>([])

  const { data: clients, isLoading: loadingClients } = useQuery({
    queryKey: ['clients-options'],
    queryFn: fetchClients,
  })

  const { data: reservationsData, isLoading: loadingReservations } = useQuery({
    queryKey: ['reservations'],
    queryFn: () => fetchReservations(),
  })

  const mutation = useMutation({
    mutationFn: createCampaign,
    onSuccess: (data) => {
      navigate({ to: '/campanas/$campaignId', params: { campaignId: data.id } })
    },
  })

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CampaignFormData>({
    resolver: zodResolver(campaignSchema),
  })

  const watchedName = watch('name')
  const watchedClient = watch('client_id')
  const watchedStart = watch('starts_at')
  const watchedEnd = watch('ends_at')

  const clientReservations: Reservation[] = (reservationsData?.data ?? []).filter(
    (r) => r.status === 'confirmed' && r.client_id === watchedClient
  )

  const toggleReservation = (id: string) => {
    setSelectedReservations((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    )
  }

  const onSubmit = (data: CampaignFormData) => {
    if (selectedReservations.length === 0) {
      setSelectionError(true)
      return
    }
    setSelectionError(false)
    mutation.mutate({
      name: data.name,
      client_id: data.client_id,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      notes: data.notes,
      reservation_ids: selectedReservations,
    })
  }

  if (loadingClients) return <LoadingState />

  const clientOptions = (clients ?? []).map((c) => ({ value: c.id, label: c.name }))
  const selectedClient = clientOptions.find((c) => c.value === watchedClient)

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <PageHeader
        title="Nueva campaña"
        description="Agrupa reservas confirmadas de un cliente en una campaña publicitaria."
        actions={
          <>
            <AppButton type="button" variant="ghost" onClick={() => navigate({ to: '/campanas' })}>
              Cancelar
            </AppButton>
            <AppButton type="submit" variant="primary" loading={mutation.isPending}>
              Crear campaña
            </AppButton>
          </>
        }
      />

      <FormErrorSummary show={Object.keys(errors).length > 0 || selectionError || mutation.isError} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          <SectionCard title="Información de la campaña">
            <div className="space-y-4">
              <AppInput
                label="Nombre"
                placeholder="Ej. Campaña Navidad 2026"
                error={errors.name?.message}
                {...register('name')}
              />
              <AppSelect
                label="Cliente"
                placeholder="Seleccionar cliente"
                options={clientOptions}
                error={errors.client_id?.message}
                {...register('client_id')}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AppInput
                  label="Fecha de inicio"
                  type="date"
                  error={errors.starts_at?.message}
                  {...register('starts_at')}
                />
                <AppInput
                  label="Fecha de fin"
                  type="date"
                  min={watchedStart || undefined}
                  error={errors.ends_at?.message}
                  {...register('ends_at')}
                />
              </div>
              <AppTextarea
                label="Notas"
                rows={3}
                placeholder="Observaciones de la campaña..."
                error={errors.notes?.message}
                {...register('notes')}
              />
            </div>
          </SectionCard>

          <SectionCard title="Reservas confirmadas">
            <div className="space-y-3">
              {selectionError && selectedReservations.length === 0 && (
                <p className="text-[13px] text-[#DC2626]">Selecciona al menos una reserva confirmada.</p>
              )}

              {loadingReservations ? (
                <p className="text-[13px] text-[#64748B]">Cargando reservas...</p>
              ) : !watchedClient ? (
                <EmptyState
                  title="Selecciona un cliente"
                  description="Elige un cliente para ver sus reservas confirmadas disponibles."
                />
              ) : clientReservations.length === 0 ? (
                <EmptyState
                  title="Sin reservas confirmadas"
                  description="Este cliente no tiene reservas confirmadas para agrupar en una campaña."
                />
              ) : (
                <div className="space-y-2">
                  {clientReservations.map((res) => {
                    const selected = selectedReservations.includes(res.id)
                    return (
                      <label
                        key={res.id}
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
                          onChange={() => toggleReservation(res.id)}
                          className="sr-only"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-[#0F172A]">
                            {res.asset.name}
                            {res.asset.code && (
                              <span className="ml-2 font-mono text-[11px] text-[#94A3B8]">{res.asset.code}</span>
                            )}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[12px] text-[#64748B]">
                            <CalendarRange className="h-3.5 w-3.5 text-[#94A3B8]" />
                            {formatDate(res.starts_at)} → {formatDate(res.ends_at)}
                          </p>
                        </div>
                        {res.total_amount && (
                          <span className="shrink-0 text-[12px] font-medium text-[#374151]">
                            {formatMoney(res.total_amount, res.currency)}
                          </span>
                        )}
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
                <SummaryRow label="Nombre">{watchedName?.trim() || 'Sin nombre'}</SummaryRow>
                <SummaryRow label="Cliente">{selectedClient?.label ?? 'Sin seleccionar'}</SummaryRow>
                <SummaryRow label="Período">
                  {watchedStart || watchedEnd ? `${formatDate(watchedStart)} → ${formatDate(watchedEnd)}` : '—'}
                </SummaryRow>
                <SummaryRow label="Reservas">{selectedReservations.length}</SummaryRow>
                <SummaryRow label="Estado">
                  <AppBadge label="Planificación" variant="warning" />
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
