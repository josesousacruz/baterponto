'use client'

import { useEffect, useState, useTransition } from 'react'
import confetti from 'canvas-confetti'
import { Plus } from 'lucide-react'
import { addPunch, punchNow } from '@/lib/actions/punches'
import { fmtHM, parseHM } from '@/lib/calculo/format'
import { nextRole, roleLabel, type PunchRole } from '@/lib/calculo/roles'
import { APP_TZ, nowMinutesLocal } from '@/lib/calculo/tz'
import type { PunchView } from '@/lib/data'

const CONFETTI_COLORS = ['#f5b70f', '#4ade80', '#9a7118', '#a795c9', '#ffffff']

function celebrar() {
  const disparo = (particleRatio: number, opts: confetti.Options) =>
    confetti({
      origin: { y: 0.7 },
      colors: CONFETTI_COLORS,
      disableForReducedMotion: true,
      particleCount: Math.floor(160 * particleRatio),
      ...opts,
    })
  disparo(0.25, { spread: 26, startVelocity: 55 })
  disparo(0.2, { spread: 60 })
  disparo(0.35, { spread: 100, decay: 0.91, scalar: 0.9 })
  disparo(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 })
  disparo(0.1, { spread: 120, startVelocity: 45 })
}

// Chuva de emojis caindo do topo (usada quando não é caso de confete).
function chuvaEmojis(emojis: string[]) {
  const shapes = emojis.map((text) => confetti.shapeFromText({ text, scalar: 2.4 }))
  const fim = Date.now() + 1200
  const cair = () => {
    confetti({
      particleCount: 3,
      startVelocity: 0,
      gravity: 0.7,
      ticks: 260,
      spread: 60,
      scalar: 2.4,
      flat: true,
      shapes,
      disableForReducedMotion: true,
      origin: { x: Math.random(), y: -0.1 },
    })
    if (Date.now() < fim) requestAnimationFrame(cair)
  }
  cair()
}

function rnd<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

const ZOEIRA_ATRASO = [
  (min: number) => `${min} min atrasado. O RH já anotou aí, viu 📝`,
  (_min: number) => 'Bom dia? Boa TARDE, né campeão ⏰',
  (_min: number) => 'Trânsito de novo? Conta outra 🚗🙄',
  (min: number) => `${min} min... dava pra ter tomado café e MESMO ASSIM chegar atrasado 🐌`,
  (_min: number) => 'Chegou essa hora e ainda quer salário integral? 💸😏',
  (_min: number) => 'A cama ganhou de você. De novo. 🛏️🏆',
  (_min: number) => 'O chefe olhou o relógio. E depois olhou pra você 👀',
]

type Feedback = { emojis?: string[]; message: string }

/** Efeito + mensagem conforme o papel da batida e o horário. */
function feedbackBatida(opts: {
  role: PunchRole
  minutes: number
  timeLabel: string
  entryLimitMinutes: number | null
  scheduledEndMinutes: number | null
}): Feedback {
  const { role, minutes, timeLabel, entryLimitMinutes, scheduledEndMinutes } = opts

  if (role === 'entrada') {
    if (entryLimitMinutes !== null && minutes > entryLimitMinutes) {
      return { emojis: ['🐌', '⏰', '😬', '😅', '🥲'], message: rnd(ZOEIRA_ATRASO)(minutes - entryLimitMinutes) }
    }
    return {
      message: rnd([
        'No horário?! Anota no calendário 📅',
        'Pontual hoje. Tá passando bem? 🤨',
        'Bom dia, funcionário do mês (por enquanto) 🏆',
      ]),
    }
  }

  if (role === 'inicio_almoco') {
    return {
      emojis: ['🍽️', '🍔', '🍕', '🍟', '😋'],
      message: rnd([
        'Almoço? Mal esquentou a cadeira 🪑😏',
        'Sagrado horário de sumir por 1h 🕐',
        'Vai comer o quê, o prejuízo da empresa? 🍔',
        'Come rápido que o trabalho não anda sozinho 😅',
      ]),
    }
  }

  if (role === 'fim_almoco') {
    return {
      emojis: ['☕', '⚡', '💪', '🎯'],
      message: rnd([
        'Voltou? Achei que tinha pedido demissão no rango 🍽️',
        'De volta pra fingir que trabalha ☕😅',
        'Soninho pós-almoço garantido 😴',
        'Bora, que a tarde não passa sozinha 🎯',
      ]),
    }
  }

  if (role === 'saida') {
    if (scheduledEndMinutes !== null && minutes > scheduledEndMinutes) {
      return {
        message: rnd([
          'Hora extra? O salário que não aumenta agradece 💸😮‍💨',
          'Ficou até tarde. Herói sem capa (e sem adicional justo) 🦸',
          'Guerreiro! Ou só não tem o que fazer em casa? 🤔🔥',
        ]),
      }
    }
    return {
      emojis: ['🏃', '💨', '🎈', '🍻', '🚪'],
      message: rnd([
        'Saindo? Mal chegou! 🏃💨',
        'Foge enquanto o chefe não olha 👀🚪',
        'Bateu o ponto e sumiu — recorde de velocidade 🏎️',
        'Liberdade condicional até amanhã 🎈',
      ]),
    }
  }

  return { message: `Batida registrada às ${timeLabel}` }
}

export function PunchFab({
  date,
  isToday,
  punchCount,
  entryLimitMinutes,
  scheduledEndMinutes,
  onOptimistic,
  onToast,
}: {
  date: string
  isToday: boolean
  punchCount: number
  entryLimitMinutes: number | null
  scheduledEndMinutes: number | null
  onOptimistic: (punch: PunchView) => void
  onToast: (message: string, variant?: 'success' | 'error') => void
}) {
  const [open, setOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  const [time, setTime] = useState('') // HH:MM digitado pelo usuário
  const [nowClock, setNowClock] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const upcoming = nextRole(punchCount)
  const direction = punchCount % 2 === 0 ? 'entrada' : 'saida'

  // Relógio ao vivo: enquanto aberto em "hoje" e o usuário não editou, o campo segue o horário atual.
  useEffect(() => {
    if (!open || !isToday) return
    const tick = () => setNowClock(fmtHM(nowMinutesLocal(APP_TZ)))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [open, isToday])

  const shownTime = touched ? time : isToday ? nowClock : time

  function openSheet() {
    setTouched(false)
    setTime('')
    setError(null)
    setNowClock(isToday ? fmtHM(nowMinutesLocal(APP_TZ)) : '')
    setOpen(true)
  }

  function confirmar() {
    // Recalcula o "agora" no instante do confirmar para não registrar um horário defasado.
    const value = touched ? time : isToday ? fmtHM(nowMinutesLocal(APP_TZ)) : time
    const minutes = parseHM(value)
    if (minutes === null) {
      setError('Informe um horário válido')
      return
    }
    const useNow = isToday && !touched
    startTransition(async () => {
      onOptimistic({ id: `tmp-${minutes}`, minutes, direction, note: null, manual: !useNow })
      const result = useNow ? await punchNow(date) : await addPunch({ date, time: value, direction })
      if (result.ok) {
        const fb = feedbackBatida({
          role: upcoming,
          minutes,
          timeLabel: value,
          entryLimitMinutes,
          scheduledEndMinutes,
        })
        if (fb.emojis) chuvaEmojis(fb.emojis)
        else celebrar()
        onToast(fb.message)
        setOpen(false)
      } else {
        onToast(result.error ?? 'Erro ao registrar', 'error')
        setError(result.error ?? 'erro')
      }
    })
  }

  return (
    <>
      <div className="pointer-events-none fixed bottom-20 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2">
        <button
          onClick={openSheet}
          aria-label="Bater ponto"
          className="glow-gold pointer-events-auto absolute bottom-4 right-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gold text-black shadow-lg"
        >
          <Plus className="h-8 w-8" strokeWidth={3} />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60" onClick={() => setOpen(false)}>
          <div
            className="w-full max-w-[430px] rounded-t-3xl bg-surface-2 p-6 pb-10"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="mb-1 text-center text-lg font-bold">Registrar {roleLabel(upcoming).toLowerCase()}</h2>
            <p className="mb-4 text-center text-sm text-muted">
              {isToday ? 'Horário atual — ajuste se precisar' : 'Informe o horário da batida'}
            </p>
            {error && <p className="mb-3 rounded-lg bg-negative/20 px-3 py-2 text-sm text-negative">{error}</p>}

            <div className="mb-4 flex flex-col items-center gap-2">
              <input
                type="time"
                value={shownTime}
                onChange={(event) => {
                  setTouched(true)
                  setTime(event.target.value)
                }}
                required
                className="rounded-xl bg-surface px-6 py-4 text-center text-4xl font-bold tabular-nums tracking-wider"
              />
              {isToday && !touched && (
                <span className="animate-pulse text-xs text-muted">● ao vivo</span>
              )}
            </div>

            <button
              disabled={pending}
              onClick={confirmar}
              className="w-full rounded-xl bg-gold py-3 text-lg font-bold text-black"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-2 w-full py-2 text-sm text-muted"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </>
  )
}
