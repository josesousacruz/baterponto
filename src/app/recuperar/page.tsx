import { updatePassword } from '@/lib/actions/auth'

export default async function RecuperarPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>
}) {
  const { erro } = await searchParams
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-6 px-8">
      <h1 className="text-center text-2xl font-bold">Definir nova senha</h1>
      {erro && (
        <p className="rounded-lg bg-negative/20 px-4 py-3 text-sm text-negative">{erro}</p>
      )}
      <form className="flex flex-col gap-3">
        <input
          name="password"
          type="password"
          required
          placeholder="Nova senha (mín. 6 caracteres)"
          className="rounded-xl bg-surface px-4 py-3 outline-none placeholder:text-muted"
        />
        <button formAction={updatePassword} className="rounded-xl bg-gold py-3 font-bold text-black">
          Salvar nova senha
        </button>
      </form>
    </main>
  )
}
