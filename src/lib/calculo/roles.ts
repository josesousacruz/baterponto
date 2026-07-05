export type PunchRole = 'entrada' | 'inicio_almoco' | 'fim_almoco' | 'saida' | 'extra'

const NAMED: PunchRole[] = ['entrada', 'inicio_almoco', 'fim_almoco', 'saida']

const LABELS: Record<PunchRole, string> = {
  entrada: 'Entrada',
  inicio_almoco: 'Início do almoço',
  fim_almoco: 'Fim do almoço',
  saida: 'Saída',
  extra: 'Batida',
}

/** Papéis das batidas do dia pela ordem: as 4 primeiras são nomeadas, o resto é extra. */
export function punchRoles(count: number): PunchRole[] {
  return Array.from({ length: count }, (_, i) => (i < 4 ? NAMED[i] : 'extra'))
}

/** Papel da próxima batida a registrar, dado quantas já existem. */
export function nextRole(count: number): PunchRole {
  return count < 4 ? NAMED[count] : 'extra'
}

export function roleLabel(role: PunchRole): string {
  return LABELS[role]
}

export function roleActionLabel(role: PunchRole): string {
  return `Registrar ${roleLabel(role).toLowerCase()}`
}
