import { AuthForm } from '@/components/auth-form'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>
}) {
  const { erro } = await searchParams
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-6 px-8">
      <h1 className="text-center text-3xl font-bold">BaterPonto</h1>
      <AuthForm erro={erro} />
    </main>
  )
}
