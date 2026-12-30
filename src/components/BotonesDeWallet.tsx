import { useEffect, useState } from 'react'
import { tx } from '../lib/idioma'
import { porQueFallo } from '../lib/motivo'
import {
  enlaceDelPase,
  type TipoDeWallet,
  walletsDisponibles,
  walletsParaEsteNavegador,
} from '../lib/wallet'
import Button from './Button'

/**
 * «Agregar a Google Wallet» / «Agregar a Apple Wallet» en la página del QR
 * (30/12/2026). Sin credenciales en el servidor no se enseña nada.
 *
 * Se navega en la misma pestaña: Safari bloquea una ventana nueva que se abre
 * después de esperar a la función, y es Safari quien reconoce el pase.
 */
export default function BotonesDeWallet({ llave }: { llave: string }) {
  const [tipos, setTipos] = useState<TipoDeWallet[]>([])
  const [preparando, setPreparando] = useState<TipoDeWallet | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    walletsDisponibles().then((d) => {
      if (vivo) setTipos(walletsParaEsteNavegador(navigator.userAgent, d))
    })
    return () => {
      vivo = false
    }
  }, [])

  if (!tipos.length) return null

  const guardar = async (tipo: TipoDeWallet) => {
    setPreparando(tipo)
    setError(null)
    try {
      window.location.assign(await enlaceDelPase(tipo, llave))
    } catch (e) {
      setError(porQueFallo(e, tx('No se pudo preparar el pase')))
    } finally {
      setPreparando(null)
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-2">
      {tipos.map((tipo) => (
        <Button key={tipo} fullWidth disabled={preparando !== null} onClick={() => guardar(tipo)}>
          {preparando === tipo
            ? tx('Preparando tu pase…')
            : tipo === 'google'
              ? tx('Agregar a Google Wallet')
              : tx('Agregar a Apple Wallet')}
        </Button>
      ))}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  )
}
