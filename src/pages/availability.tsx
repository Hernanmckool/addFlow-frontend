import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation } from '@tanstack/react-query'
import { CalendarRange, CheckCircle2, Search, XCircle } from 'lucide-react'
import { checkAvailability, fetchAssetOptions, type AvailabilityResult } from '@/lib/availability'
import { PageHeader } from '@/design-system/components/PageHeader'
import { AppCard } from '@/design-system/components/AppCard'
import { SectionCard } from '@/design-system/components/SectionCard'
import { AppInput } from '@/design-system/components/AppInput'
import { AppSelect } from '@/design-system/components/AppSelect'
import { AppButton } from '@/design-system/components/AppButton'
import { AppBadge } from '@/design-system/components/AppBadge'
import { FormErrorSummary } from '@/design-system/components/FormErrorSummary'

const availabilitySchema = z
  .object({
    asset_id: z.string().min(1, 'Selecciona un activo.'),
    start_date: z.string().min(1, 'Selecciona la fecha de inicio.'),
    end_date: z.string().min(1, 'Selecciona la fecha de fin.'),
  })
  .refine((data) => !data.start_date || !data.end_date || data.end_date >= data.start_date, {
    message: 'La fecha de fin debe ser posterior a la fecha de inicio.',
    path: ['end_date'],
  })

type AvailabilityFormData = z.infer<typeof availabilitySchema>

const TYPE_LABELS: Record<string, string> = {
  reserved: 'Reservado',
  occupied: 'Ocupado',
  maintenance: 'Mantenimiento',
  blocked: 'Bloqueado',
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  active: 'Activo',
  occupied: 'Ocupado',
  maintenance: 'Mantenimiento',
  out_of_service: 'Fuera de servicio',
  decommissioned: 'Dado de baja',
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function AvailabilityPage() {
  const [result, setResult] = useState<AvailabilityResult | null>(null)

  const { data: assets, isLoading: loadingAssets } = useQuery({
    queryKey: ['assets-options'],
    queryFn: fetchAssetOptions,
  })

  const mutation = useMutation({
    mutationFn: (data: AvailabilityFormData) =>
      checkAvailability(data.asset_id, data.start_date, data.end_date),
    onSuccess: (data) => setResult(data),
    onError: () => setResult(null),
  })

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<AvailabilityFormData>({
    resolver: zodResolver(availabilitySchema),
  })

  const watchedStart = watch('start_date')

  const onSubmit = (data: AvailabilityFormData) => {
    setResult(null)
    mutation.mutate(data)
  }

  const assetOptions = (assets ?? []).map((a) => ({
    value: a.id,
    label: a.code ? `[${a.code}] ${a.name}` : a.name,
  }))

  return (
    <div>
      <PageHeader
        title="Consultar disponibilidad"
        description="Verifica si un activo está libre en un período determinado."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Consulta */}
        <SectionCard title="Consulta">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormErrorSummary show={Object.keys(errors).length > 0} className="mb-0" />
            <AppSelect
              label="Activo"
              placeholder={loadingAssets ? 'Cargando activos...' : 'Seleccionar activo'}
              options={assetOptions}
              error={errors.asset_id?.message}
              {...register('asset_id')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AppInput
                label="Fecha de inicio"
                type="date"
                error={errors.start_date?.message}
                {...register('start_date')}
              />
              <AppInput
                label="Fecha de fin"
                type="date"
                min={watchedStart || undefined}
                error={errors.end_date?.message}
                {...register('end_date')}
              />
            </div>
            <AppButton type="submit" variant="primary" loading={mutation.isPending} className="w-full">
              <Search className="h-4 w-4" />
              Consultar disponibilidad
            </AppButton>
          </form>
        </SectionCard>

        {/* Resultado */}
        <SectionCard title="Resultado">
          {mutation.isPending ? (
            <p className="py-8 text-center text-[13px] text-[#64748B]">Consultando disponibilidad...</p>
          ) : mutation.isError ? (
            <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#DC2626]">
              No se pudo consultar la disponibilidad. Revisa los datos e inténtalo de nuevo.
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                {result.available ? (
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

              <div>
                <InfoRow label="Estado del activo">
                  {STATUS_LABELS[result.asset_status] ?? result.asset_status}
                </InfoRow>
                <InfoRow label="Rango consultado">
                  {formatDate(result.checked_range.start_date)} → {formatDate(result.checked_range.end_date)}
                </InfoRow>
                {result.reason && <InfoRow label="Razón">{result.reason}</InfoRow>}
              </div>

              {result.conflicts.length > 0 && (
                <div className="space-y-2 border-t border-[#F3F4F6] pt-4">
                  <p className="text-[12px] font-medium text-[#374151]">
                    Conflictos ({result.conflicts.length})
                  </p>
                  {result.conflicts.map((conflict) => (
                    <AppCard key={conflict.id} variant="default" className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-[#0F172A]">
                          {TYPE_LABELS[conflict.type] ?? conflict.type}
                        </span>
                        <span className="flex items-center gap-1 text-[12px] text-[#64748B]">
                          <CalendarRange className="h-3.5 w-3.5 text-[#94A3B8]" />
                          {formatDate(conflict.starts_at)} → {formatDate(conflict.ends_at)}
                        </span>
                      </div>
                      {conflict.notes && (
                        <p className="mt-1 text-[12px] text-[#64748B]">{conflict.notes}</p>
                      )}
                    </AppCard>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center py-10 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F3F4F6]">
                <Search className="h-5 w-5 text-[#9CA3AF]" />
              </div>
              <p className="text-[13px] text-[#64748B]">
                Selecciona un activo y un rango de fechas para consultar.
              </p>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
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
