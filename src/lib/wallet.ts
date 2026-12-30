import { tx } from './idioma'
import { supabase } from './supabase'

/**
 * El QR de ingreso en Google Wallet y Apple Wallet (30/12/2026).
 *
 * Lo arma la función `pase-wallet` de la app. El enlace del correo de ingreso
 * aprobado trae `?pase=…`: una llave cifrada con el código y el nombre, que es
 * lo que la función comprueba. Un enlace viejo, sin llave, no ofrece Wallet.
 */
export type TipoDeWallet = 'google' | 'apple'

export interface WalletsDisponibles {
  google: boolean
  apple: boolean
}

/** La llave del enlace, si parece una de verdad. */
export function llaveDelEnlace(busqueda: string): string | null {
  const llave = new URLSearchParams(busqueda).get('pase')
  return llave && /^[A-Za-z0-9_-]{40,600}$/.test(llave) ? llave : null
}

/**
 * El botón del teléfono que se tiene en la mano: en el iPhone, Apple; en
 * Android, Google; en una computadora, los dos. Solo los que estén puestos.
 */
export function walletsParaEsteNavegador(navegador: string, d: WalletsDisponibles): TipoDeWallet[] {
  const candidatos: TipoDeWallet[] = /iPhone|iPad|iPod/i.test(navegador)
    ? ['apple']
    : /Android/i.test(navegador)
      ? ['google']
      : ['google', 'apple']
  return candidatos.filter((t) => d[t])
}

export async function walletsDisponibles(): Promise<WalletsDisponibles> {
  if (!supabase) return { google: false, apple: false }
  const { data, error } = await supabase.functions.invoke('pase-wallet', {
    body: { accion: 'disponibles' },
  })
  if (error || !data) return { google: false, apple: false }
  const d = data as Partial<WalletsDisponibles>
  return { google: d.google === true, apple: d.apple === true }
}

export async function enlaceDelPase(tipo: TipoDeWallet, llave: string): Promise<string> {
  if (!supabase) throw new Error(tx('No se pudo preparar el pase'))
  const { data, error } = await supabase.functions.invoke('pase-wallet', {
    body: { accion: 'enlace', tipo, llave },
  })
  if (error) {
    const cuerpo = await (error as { context?: Response }).context?.json?.().catch(() => null)
    throw new Error((cuerpo as { error?: string } | null)?.error ?? tx('No se pudo preparar el pase'))
  }
  const url = (data as { url?: unknown } | null)?.url
  if (typeof url !== 'string' || !url.startsWith('https://')) throw new Error(tx('No se pudo preparar el pase'))
  return url
}
