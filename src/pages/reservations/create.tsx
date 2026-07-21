import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ArrowRight, CalendarRange, CheckCircle2, ShieldCheck, XCircle } from 'lucide-react'
import { createReservation, fetchClients, type Reservation } from '@/lib/reservations'
import { fetchAssetOptions, checkAvailability, type AvailabilityResult } from '@/lib/availability'
import { PageHeader } from '@/design-system/components/PageHeader'
import { AppCard } from '@/design-system/components/AppCard'
import { SectionCard } from '@/design-system/components/SectionCard'
import { AppInput } from '@/design-system/components/AppInput'
import { AppSelect } from '@/design-system/components/AppSelect'
import { AppTextarea } from '@/design-system/components/AppTextarea'
import { AppButton } from '@/design-system/components/AppButton'
import { AppBadge } from '@/design-system/components/AppBadge'
import { LoadingState } from '@/design-system/components/LoadingState'
import { FormErrorSummary } from '@/design-system/components/FormErrorSummary'

const reservationSchema = z
  .object({
    asset_id: z.string().min(1, 'Selecciona un activo.'),
    client_id: z.string().min(1, 'Selecciona un cliente.'),
    starts_at: z.string().min(1, 'Selecciona la fecha de inicio.'),
    ends_at: z.string().min(1, 'Selecciona la fecha de fin.'),
    notes: z.string().max(1000).optional(),
  })
  .refine((data) => !data.starts_at || !data.ends_at || data.ends_at >= data.starts_at, {
    message: 'La fecha de fin debe ser posterior a la fecha de inicio.',
    path: ['ends_at'],
  })

type ReservationFormData = z.infer<typeof reservationSchema>

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatMoney(amount: string | number | null, currency: string | null): string {
  if (amount === null || amount === undefined) return '—'
  const n = Number(amount)
  if (Number.isNaN(n)) return '—'
  return `${currency ?? 'USD'} ${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

export function ReservationCreatePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null)
  const [created, setCreated] = useState<Reservation | null>(null)

  const { data: assets, isLoading: loadingAssets } = useQuery({
    queryKey: ['assets-options'],
    queryFn: fetchAssetOptions,
  })

  const { data: clients, isLoading: loadingClients } = useQuery({
    queryKey: ['clients-options'],
    queryFn: fetchClients,
  })

  const checkMutation = useMutation({
    mutationFn: (data: { assetId: string; startDate: string; endDate: string }) =>
      checkAvailability(data.assetId, data.startDate, data.endDate),
    onSuccess: (data) => setAvailability(data),
  })

  const createMutation = useMutation({
    mutationFn: createReservation,
    onSuccess: (data) => {
      setCreated(data)
      queryClient.invalidateQueries({ queryKey: ['reservations'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ReservationFormData>({
    resolver: zodResolver(reservationSchema),
  })

  const watchedAsset = watch('asset_id')
  const watchedStart = watch('starts_at')
  const watchedEnd = watch('ends_at')

  const handleCheckAvailability = () => {
    if (watchedAsset && watchedStart && watchedEnd && watchedEnd >= watchedStart) {
      setAvailability(null)
      checkMutation.mutate({ assetId: watchedAsset, startDate: watchedStart, endDate: watchedEnd })
    }
  }

  const onSubmit = (data: ReservationFormData) => {
    createMutation.mutate({
      asset_id: data.asset_id,
      client_id: data.client_id,
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      notes: data.notes,
    })
  }

  // Success screen
  if (created) {
    return (
      <div>
        <PageHeader
          title="Reserva creada"
          description="La reserva quedó confirmada."
          actions={
            <>
              <AppButton
                type="button"
                variant="ghost"
                onClick={() => {
                  setCreated(null)
                  setAvailability(null)
                }}
              >
                Nueva reserva
              </AppButton>
              <AppButton type="button" variant="primary" onClick={() => navigate({ to: '/reservas' })}>
                Ver reservas
              </AppButton>
            </>
          }
        />
        <div className="max-w-xl">
          <SectionCard title="Detalle de la reserva">
            <div className="mb-4">
              <AppBadge label="Confirmada" variant="success" />
            </div>
            <div>
              <InfoRow label="Activo">{created.asset.name}</InfoRow>
              <InfoRow label="Cliente">{created.client.name}</InfoRow>
              <InfoRow label="Desde">{formatDate(created.starts_at)}</InfoRow>
              <InfoRow label="Hasta">{formatDate(created.ends_at)}</InfoRow>
              <InfoRow label="Monto">{formatMoney(created.total_amount, created.currency)}</InfoRow>
            </div>
          </SectionCard>
        </div>
      </div>
    )
  }

  if (loadingAssets || loadingClients) return <LoadingState />

  const clientOptions = (clients ?? []).map((c) => ({ value: c.id, label: c.name }))
  const assetOptions = (assets ?? [])
    .filter((a) => a.status === 'active')
    .map((a) => ({ value: a.id, label: a.code ? `[${a.code}] ${a.name}` : a.name }))

  const canCheck = Boolean(watchedAsset && watchedStart && watchedEnd) && !checkMutation.isPending

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <PageHeader
        title="Nueva reserva"
        description="Reserva un activo publicitario para un cliente en un período determinado."
        actions={
          <>
            <AppButton type="button" variant="ghost" onClick={() => navigate({ to: '/reservas' })}>
              Cancelar
            </AppButton>
            <AppButton type="submit" variant="primary" loading={createMutation.isPending}>
              Confirmar reserva
            </AppButton>
          </>
        }
      />

      <FormErrorSummary show={Object.keys(errors).length > 0 || createMutation.isError} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column: form */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          <SectionCard title="Información de la reserva">
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AppSelect
                  label="Cliente"
                  placeholder="Seleccionar cliente"
                  options={clientOptions}
                  error={errors.client_id?.message}
                  {...register('client_id')}
                />
                <AppSelect
                  label="Activo"
                  placeholder="Seleccionar activo"
                  options={assetOptions}
                  error={errors.asset_id?.message}
                  {...register('asset_id')}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AppInput
                  label="Desde"
                  type="date"
                  error={errors.starts_at?.message}
                  {...register('starts_at')}
                />
                <AppInput
                  label="Hasta"
                  type="date"
                  min={watchedStart || undefined}
                  error={errors.ends_at?.message}
                  {...register('ends_at')}
                />
              </div>
              <AppTextarea
                label="Notas"
                rows={4}
                placeholder="Campaña, referencia, observaciones..."
                error={errors.notes?.message}
                {...register('notes')}
              />
            </div>
          </SectionCard>
        </div>

        {/* Right column: availability (sticky) */}
        <div className="flex flex-col gap-6">
          <div className="lg:sticky lg:top-6">
            <SectionCard title="Disponibilidad">
              <div className="space-y-4">
                <p className="text-[13px] text-[#64748B]">
                  Verifica que el activo esté libre en el período seleccionado antes de confirmar.
                </p>
                <AppButton
                  type="button"
                  variant="secondary"
                  onClick={handleCheckAvailability}
                  disabled={!canCheck}
                  loading={checkMutation.isPending}
                  className="w-full"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Verificar disponibilidad
                </AppButton>

                {availability && !checkMutation.isPending && (
                  <AppCard variant="default" className="p-4">
                    <div className="flex items-center gap-2">
                      {availability.available ? (
                        <>
                          <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
                          <AppBadge label="Disponible" variant="success" />
                        </>
                      ) : (
                        <>
                          <XCircle className="h-5 w-5 text-[#DC2626]" />
                          <AppBadge label="No disponible" variant="danger" />
                        </>
                      )}
                    </div>

                    {availability.reason && (
                      <p className="mt-3 text-[12px] text-[#64748B]">{availability.reason}</p>
                    )}

                    {availability.conflicts.length > 0 && (
                      <div className="mt-3 space-y-1 border-t border-[#F3F4F6] pt-3">
                        <p className="text-[12px] font-medium text-[#374151]">Conflictos:</p>
                        {availability.conflicts.map((c) => (
                          <div key={c.id} className="flex items-center gap-2 text-[12px] text-[#64748B]">
                            <CalendarRange className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                            <span>
                              {formatDate(c.starts_at)} → {formatDate(c.ends_at)} ({c.type})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </AppCard>
                )}

                {!availability && !checkMutation.isPending && (
                  <div className="flex items-start gap-2 rounded-[12px] bg-[#F8FAFC] px-4 py-3">
                    <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
                    <p className="text-[12px] text-[#64748B]">
                      Selecciona activo y fechas, luego verifica la disponibilidad.
                    </p>
                  </div>
                )}
              </div>
            </SectionCard>
          </div>
        </div>
      </div>
    </form>
  )
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#F3F4F6] py-2.5 last:border-0">
      <span className="text-[13px] text-[#64748B]">{label}</span>
      <span className="text-right text-[13px] font-medium text-[#0F172A]">{children}</span>
    </div>
  )
}
