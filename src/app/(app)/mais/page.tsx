import { SettingsForm } from '@/components/settings-form'
import { PushToggle } from '@/components/push-toggle'
import { signOut } from '@/lib/actions/auth'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import { bancoTotal, horaExtraTotal } from '@/lib/calculo/month'
import { overtimeValueCents, fmtBRL } from '@/lib/calculo/dinheiro'
import { loadAllDays, loadSettings, toDayTotals } from '@/lib/data'

export default async function MaisPage() {
  const settings = await loadSettings()
  const days = await loadAllDays(settings)
  const totals = toDayTotals(days)
  const overtimeMinutes = horaExtraTotal(totals)
  const overtimeCents = settings.monthly_salary_cents
    ? overtimeValueCents(overtimeMinutes, settings.monthly_salary_cents, settings.overtime_percent)
    : null

  return (
    <main>
      <header className="grad-header rounded-b-3xl px-4 pb-6 pt-4">
        <h1 className="text-center text-2xl font-semibold">Mais</h1>
        <div className="mt-4 grid grid-cols-2 text-center">
          <div>
            <p className="text-sm text-muted">Banco de horas</p>
            <p className="text-xl font-bold text-positive">{fmtSigned(bancoTotal(totals))}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Hora extra acumulada</p>
            <p className="text-xl font-bold text-gold">{fmtHM(overtimeMinutes)}</p>
            {overtimeCents !== null && <p className="text-sm text-gold">{fmtBRL(overtimeCents)} a receber</p>}
          </div>
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4">
        <PushToggle />
        <SettingsForm settings={settings} />
        <form action={signOut}>
          <button className="w-full rounded-xl bg-surface py-3 font-semibold text-negative">
            Sair da conta
          </button>
        </form>
      </div>
    </main>
  )
}
