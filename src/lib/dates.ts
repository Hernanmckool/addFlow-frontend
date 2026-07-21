// Small date helpers for date inputs. Uses local time (not UTC) so the "today"
// boundary matches what the user sees in their calendar.

function toYmd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Today as YYYY-MM-DD (local). */
export function todayYmd(): string {
  return toYmd(new Date())
}

/** Tomorrow as YYYY-MM-DD (local) — used as the minimum for "after today" fields. */
export function tomorrowYmd(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return toYmd(d)
}
