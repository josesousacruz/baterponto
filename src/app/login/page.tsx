import { resetPassword, signIn, signUp } from '@/lib/actions/auth'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>
}) {
  const { erro } = await searchParams
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-6 px-8">
      <h1 className="text-center text-3xl font-bold">BaterPonto</h1>
      {erro && (
        <p className="rounded-lg bg-negative/20 px-4 py-3 text-sm text-negative">{erro}</p>
      )}
      <form className="flex flex-col gap-3">
        <input
          name="email"
          type="email"
          required
          placeholder="E-mail"
          className="rounded-xl bg-surface px-4 py-3 outline-none placeholder:text-muted"
        />
        <input
          name="password"
          type="password"
          required
          placeholder="Senha"
          className="rounded-xl bg-surface px-4 py-3 outline-none placeholder:text-muted"
        />
        <button formAction={signIn} className="rounded-xl bg-gold py-3 font-bold text-black">
          Entrar
        </button>
        <button formAction={signUp} className="rounded-xl bg-surface-2 py-3 font-semibold">
          Cadastrar
        </button>
        <button formAction={resetPassword} className="py-2 text-sm text-muted underline">
          Esqueci a senha
        </button>
      </form>
    </main>
  )
}
