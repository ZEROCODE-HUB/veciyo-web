import { afterEach, describe, expect, it } from 'vitest'
import { IDIOMAS, IDIOMA_BASE, ponerIdioma, tx } from '.'
import { catalogoDe } from './catalogos'
import { elegirIdioma } from './elegir'
import { porQueFallo } from '../motivo'

/**
 * La web del preregistro en español por defecto, sin selector, y el inglés
 * terminado por dentro y apagado (decisión del cliente, 01/12/2026).
 */
afterEach(() => ponerIdioma(IDIOMA_BASE, null))

describe('qué idioma toca', () => {
  it('sin nada guardado, español; el del navegador no cuenta', () => {
    expect(elegirIdioma(null)).toBe('es')
  })

  it('no ofrece otro idioma que el español', () => {
    expect(IDIOMAS.map((i) => i.codigo)).toEqual(['es'])
  })

  it('uno guardado a mano con textos sí se usa (así se revisa el inglés)', () => {
    expect(elegirIdioma('en')).toBe('en')
    expect(elegirIdioma('xx')).toBe('es')
  })
})

describe('en español todo sale como está escrito', () => {
  it('tx y los motivos de la base', () => {
    expect(tx('Antes de empezar')).toBe('Antes de empezar')
    expect(porQueFallo({ message: 'Ese código ya se usó todas las veces que permitía.' }, 'x')).toBe(
      'Ese código ya se usó todas las veces que permitía.',
    )
  })
})

describe('en inglés, por dentro', () => {
  it('traduce los textos de la web', () => {
    ponerIdioma('en', catalogoDe('en'))
    expect(tx('Antes de empezar')).not.toBe('Antes de empezar')
    const n = 2
    expect(tx`${n} estacionamientos`).toBe('2 parking spaces')
  })

  it('traduce el motivo que manda la base, y deja igual lo que no conoce', () => {
    ponerIdioma('en', catalogoDe('en'))
    expect(porQueFallo({ message: 'Ese código venció el 01/12/2026.' }, 'x')).toBe('That code expired on 01/12/2026.')
    expect(porQueFallo({ message: 'algo que nadie tradujo' }, 'x')).toBe('algo que nadie tradujo')
  })
})
