export type Direction = 'entrada' | 'saida'

/** Batida normalizada para o dia local: minutos desde a meia-noite. */
export interface CalcPunch {
  id: string
  minutes: number
  direction: Direction
}

export interface Pair {
  start: CalcPunch
  end: CalcPunch | null
}

export interface PairingResult {
  pairs: Pair[]
  /** true quando a sequência não alterna entrada→saída corretamente */
  broken: boolean
}
