import { SettingsForm } from '@/components/settings-form'
import { signOut } from '@/lib/actions/auth'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import { bancoTotal, horaExtraTotal } from '@/lib/calculo/month'
import { loadAllDays, loadSettings, toDayTotals } from '@/lib/data'

export default async function MaisPage() {
  const settings = await loadSettings()
  const days = await loadAllDays(settings)
  const totals = toDayTotals(days)

  return (
    <main>
      <header className="rounded-b-3xl bg-header px-4 pb-6 pt-4">
        <h1 className="text-center text-2xl font-semibold">Mais</h1>
        <div className="mt-4 grid grid-cols-2 text-center">
          <div>
            <p className="text-sm text-muted">Banco de horas</p>
            <p className="text-xl font-bold text-positive">{fmtSigned(bancoTotal(totals))}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Hora extra acumulada</p>
            <p className="text-xl font-bold text-gold">{fmtHM(horaExtraTotal(totals))}</p>
          </div>
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4">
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
