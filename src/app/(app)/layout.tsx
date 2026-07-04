import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/bottom-nav'
import { ToastProvider } from '@/components/toast'
import { createClient } from '@/lib/supabase/server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Guard defensivo além do middleware: protege as rotas mesmo se o matcher mudar.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return (
    <ToastProvider>
      <div className="pb-24">
        {children}
        <BottomNav />
      </div>
    </ToastProvider>
  )
}
