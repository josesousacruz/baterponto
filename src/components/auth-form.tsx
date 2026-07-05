'use client'

import { useState } from 'react'
import { resetPassword, signIn, signUp } from '@/lib/actions/auth'

export function AuthForm({ erro }: { erro?: string }) {
  const [mode, setMode] = useState<'entrar' | 'cadastrar'>('entrar')
  const cadastro = mode === 'cadastrar'

  return (
    <div className="flex flex-col gap-6">
      <div className="flex rounded-xl bg-surface p-1">
        <button
          type="button"
          aria-pressed={!cadastro}
          onClick={() => setMode('entrar')}
          className={`flex-1 rounded-lg py-2 text-sm font-semibold ${!cadastro ? 'bg-gold text-black' : 'text-muted'}`}
        >
          Entrar
        </button>
        <button
          type="button"
          aria-pressed={cadastro}
          onClick={() => setMode('cadastrar')}
          className={`flex-1 rounded-lg py-2 text-sm font-semibold ${cadastro ? 'bg-gold text-black' : 'text-muted'}`}
        >
          Criar conta
        </button>
      </div>

      {erro && <p className="rounded-lg bg-negative/20 px-4 py-3 text-sm text-negative">{erro}</p>}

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
          minLength={6}
          placeholder={cadastro ? 'Crie uma senha (mín. 6 caracteres)' : 'Senha'}
          className="rounded-xl bg-surface px-4 py-3 outline-none placeholder:text-muted"
        />

        {cadastro ? (
          <button formAction={signUp} className="rounded-xl bg-gold py-3 font-bold text-black">
            Criar conta
          </button>
        ) : (
          <>
            <button formAction={signIn} className="rounded-xl bg-gold py-3 font-bold text-black">
              Entrar
            </button>
            <button formAction={resetPassword} className="py-2 text-sm text-muted underline">
              Esqueci a senha
            </button>
          </>
        )}
      </form>

      <p className="text-center text-sm text-muted">
        {cadastro ? (
          <>
            Já tem conta?{' '}
            <button type="button" onClick={() => setMode('entrar')} className="font-semibold text-gold underline">
              Entrar
            </button>
          </>
        ) : (
          <>
            Não tem conta?{' '}
            <button type="button" onClick={() => setMode('cadastrar')} className="font-semibold text-gold underline">
              Criar conta
            </button>
          </>
        )}
      </p>
    </div>
  )
}
