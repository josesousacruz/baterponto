import { describe, expect, it } from 'vitest'
import { punchRoles, roleLabel, roleActionLabel, nextRole } from './roles'

describe('roles', () => {
  it('atribui os 4 papéis nomeados às primeiras batidas', () => {
    expect(punchRoles(4)).toEqual(['entrada', 'inicio_almoco', 'fim_almoco', 'saida'])
  })

  it('dia incompleto nomeia só o que existe', () => {
    expect(punchRoles(2)).toEqual(['entrada', 'inicio_almoco'])
  })

  it('batidas além da 4ª viram extra', () => {
    expect(punchRoles(6)).toEqual(['entrada', 'inicio_almoco', 'fim_almoco', 'saida', 'extra', 'extra'])
  })

  it('roleLabel dá rótulo pt-BR', () => {
    expect(roleLabel('inicio_almoco')).toBe('Início do almoço')
    expect(roleLabel('extra')).toBe('Batida')
  })

  it('nextRole é o papel da próxima batida a registrar', () => {
    expect(nextRole(0)).toBe('entrada')
    expect(nextRole(2)).toBe('fim_almoco')
    expect(nextRole(4)).toBe('extra')
  })

  it('roleActionLabel dá o texto do botão bater agora', () => {
    expect(roleActionLabel('inicio_almoco')).toBe('Registrar início do almoço')
    expect(roleActionLabel('entrada')).toBe('Registrar entrada')
  })
})
