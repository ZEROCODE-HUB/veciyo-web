import { tx } from "../lib/idioma";
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import MainLayout from '../layouts/MainLayout'
import Card from '../components/Card'
import Input from '../components/Input'
import Button from '../components/Button'
import { llegadaDelEnlace, supabase } from '../lib/supabase'
import { useParametros } from '../lib/useParametros'

/**
 * Poner una contraseña nueva, desde el enlace que llega por correo.
 *
 * Era una maqueta: el formulario tenía `onSubmit={(e) => e.preventDefault()}`
 * --no hacía nada-- y pedía «la contraseña actual recibida en el correo
 * electrónico», que es la idea que se descartó: aquí nadie manda contraseñas
 * por correo, llega un enlace.
 *
 * Y no estaba enrutada, así que ni siquiera se podía llegar a ella.
 *
 * Así funciona de verdad: Supabase manda un enlace de recuperación, al abrirlo
 * deja una sesión temporal en el navegador, y con ella se puede cambiar la
 * contraseña **una vez**. Sin esa sesión no hay nada que cambiar, y entonces
 * esta pantalla lo dice en vez de enseñar un formulario que va a fallar.
 *
 * Es la tercera de las tres cosas que faltaban para que recuperar la contraseña
 * funcione (REVISAR-A-OJO 58). Las otras dos --`site_url` y la lista de
 * redirecciones-- ya están puestas. Queda el servidor de correo.
 *
 * El largo mínimo es el parámetro `contrasena_largo_minimo` de la base desde
 * el 18/10/2026: antes era un 8 escrito aquí, mientras otros sitios aceptaban
 * 6. Mientras no llega, el formulario no se enseña.
 */
export default function PasswordReset() {
  const { parametros, error: errorParametros } = useParametros()
  const minimo = parametros ? parametros.numero('contrasena_largo_minimo') : null

  const [sesion, setSesion] = useState<'buscando' | 'si' | 'no'>('buscando')
  /** De quién es la contraseña que se va a cambiar: se dice antes de cambiarla. */
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [repetida, setRepetida] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setSesion('no')
      return
    }
    /*
      El enlace trae la sesión en el fragmento de la URL y el cliente la
      recoge al cargar. Se pregunta en vez de suponerlo: alguien puede llegar
      aquí escribiendo la dirección a mano.
    */
    /*
      Y solo si la sesión **viene de este enlace**. Una que ya estaba en el
      navegador --de otra cuenta-- no vale: con un enlace vencido se cambiaba
      la contraseña de esa otra cuenta (24/10/2026).
    */
    if (!llegadaDelEnlace.esRecuperacion || llegadaDelEnlace.error) {
      setSesion('no')
      return
    }
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setCorreo(data.session?.user.email ?? '')
        setSesion(data.session ? 'si' : 'no')
      })
      .catch(() => setSesion('no'))
  }, [])

  const guardar = async () => {
    setError('')

    if (minimo === null) return
    if (clave.length < minimo) {
      setError(tx`La contraseña tiene que tener al menos ${minimo} caracteres.`)
      return
    }
    if (clave !== repetida) {
      // Se comprueba antes de mandar nada: equivocarse al repetirla es lo más
      // común, y no hace falta un viaje al servidor para decirlo.
      setError(tx("Las dos contraseñas no coinciden."))
      return
    }

    setGuardando(true)
    const { error: fallo } = await supabase!.auth.updateUser({ password: clave })
    setGuardando(false)

    if (fallo) {
      setError(fallo.message)
      return
    }
    setListo(true)
  }

  return (
    <MainLayout header="default" bg="page" center>
      <div className="w-full px-4 py-10 sm:px-6 lg:px-8">
        <Card className="mx-auto max-w-[560px] px-6 py-10 sm:px-12 sm:py-12">
          <h1 className="text-2xl font-bold text-ink sm:text-[28px]">
            {tx("Nueva contraseña")}
          </h1>

          {sesion === 'buscando' && (
            <p className="mt-6 text-sm text-ink/60">{tx("Comprobando el enlace...")}</p>
          )}

          {sesion === 'no' && (
            <div className="mt-6 space-y-4">
              <p className="text-sm text-ink/60">
                {tx("Este enlace no es válido o ya venció. Los enlaces de recuperación duran poco a propósito.")}
              </p>
              <p className="text-sm text-ink/60">
                {tx("Pide uno nuevo desde la aplicación, en «Recuperar contraseña».")}
              </p>
              <Link to="/invitacion" className="text-sm font-semibold text-brand">
                {tx("Volver")}
              </Link>
            </div>
          )}

          {sesion === 'si' && !listo && minimo === null && (
            <p className="mt-6 text-sm text-ink/60">
              {errorParametros ?? tx("Comprobando el enlace...")}
            </p>
          )}

          {sesion === 'si' && !listo && minimo !== null && (
            <form
              className="mt-8 space-y-5"
              onSubmit={(e) => {
                e.preventDefault()
                void guardar()
              }}
            >
              {correo && (
                <p className="text-sm text-ink/60">
                  {tx("Cuenta:")}{" "}<span className="font-semibold text-ink">{correo}</span>
                </p>
              )}
              <Input
                label={tx("Contraseña nueva")}
                type="password"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                placeholder={tx`Al menos ${minimo} caracteres`}
              />
              <Input
                label={tx("Repítela")}
                type="password"
                value={repetida}
                onChange={(e) => setRepetida(e.target.value)}
                placeholder={tx("La misma, para no equivocarte")}
              />

              {error && <p className="text-sm text-danger">{error}</p>}

              <Button type="submit" className="w-full py-3.5" disabled={guardando}>
                {guardando ? tx("Guardando...") : tx("Guardar contraseña")}
              </Button>
            </form>
          )}

          {listo && (
            <div className="mt-6 space-y-4">
              <p className="text-sm text-ink/60">
                {tx`Listo. Ya puedes entrar en la aplicación con tu contraseña nueva${correo ? ` (${correo})` : ''}.`}
              </p>
              {/*
                Directo a la app, que abre en el inicio de sesión (Para Claude
                205, 03/11/2026): antes solo había «Volver», a la web.
              */}
              <a
                href="veciyo://"
                className="inline-block rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white"
              >
                {tx("Abrir Veciyo")}
              </a>
              <p className="text-xs text-ink/60">
                {tx("Si el botón no abre la app, ábrela tú desde el celular.")}
              </p>
            </div>
          )}
        </Card>
      </div>
    </MainLayout>
  )
}
