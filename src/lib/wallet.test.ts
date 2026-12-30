import { describe, expect, it } from 'vitest'
import { llaveDelEnlace, walletsParaEsteNavegador } from './wallet'

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1'
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36'
const LOS_DOS = { google: true, apple: true }

describe('Wallet en la página del QR (30/12/2026)', () => {
  it('la llave sale del enlace del correo; sin ella, o rara, no hay Wallet', () => {
    const llave = 'a'.repeat(60)
    expect(llaveDelEnlace(`?pase=${llave}`)).toBe(llave)
    expect(llaveDelEnlace('')).toBeNull()
    expect(llaveDelEnlace('?pase=corta')).toBeNull()
    expect(llaveDelEnlace(`?pase=${'a'.repeat(50)}<script>`)).toBeNull()
  })

  it('el botón del teléfono que se tiene en la mano', () => {
    expect(walletsParaEsteNavegador(IPHONE, LOS_DOS)).toEqual(['apple'])
    expect(walletsParaEsteNavegador(ANDROID, LOS_DOS)).toEqual(['google'])
    expect(walletsParaEsteNavegador(PC, LOS_DOS)).toEqual(['google', 'apple'])
  })

  it('solo los que tienen credenciales', () => {
    expect(walletsParaEsteNavegador(IPHONE, { google: true, apple: false })).toEqual([])
    expect(walletsParaEsteNavegador(PC, { google: false, apple: true })).toEqual(['apple'])
    expect(walletsParaEsteNavegador(ANDROID, { google: false, apple: false })).toEqual([])
  })
})
