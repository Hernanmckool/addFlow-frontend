import { AlertCircle } from 'lucide-react'

interface FormErrorSummaryProps {
  /** Whether to render the summary (e.g. there are field errors or a failed submit). */
  show: boolean
  /** Optional override message. Defaults to the standard guidance text. */
  message?: string
  className?: string
}

/**
 * Compact, friendly top-of-form notice. Never surfaces backend text or internal
 * field names — it only points the user to the highlighted fields below.
 */
export function FormErrorSummary({
  show,
  message = 'Revisa los campos marcados para continuar.',
  className = '',
}: FormErrorSummaryProps) {
  if (!show) return null
  return (
    <div
      role="alert"
      className={`mb-6 flex items-center gap-2 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 ${className}`}
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
      <span className="text-[13px] text-[#DC2626]">{message}</span>
    </div>
  )
}
