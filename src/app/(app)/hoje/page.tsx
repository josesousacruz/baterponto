import { HojeClient } from '@/components/hoje-client'
import { APP_TZ, todayLocal } from '@/lib/calculo/tz'
import { loadAllDays, loadSettings, toDayTotals, type DayComputed } from '@/lib/data'

export default async function HojePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const params = await searchParams
  const today = todayLocal(APP_TZ)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date! : today

  const settings = await loadSettings()
  const daysMap = await loadAllDays(settings)
  const days: Record<string, DayComputed> = Object.fromEntries(daysMap)
  const dayTotals = toDayTotals(daysMap)

  return (
    <HojeClient days={days} dayTotals={dayTotals} settings={settings} today={today} initialDate={date} />
  )
}
