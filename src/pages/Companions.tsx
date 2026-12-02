import { tx } from "../lib/idioma";
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, Navigate } from 'react-router-dom'
import MainLayout from '../layouts/MainLayout'
import Card from '../components/Card'
import Input from '../components/Input'
import Select from '../components/Select'
import Button from '../components/Button'
import Loading from '../components/Loading'
import Interruptor from '../components/Interruptor'
import VehiculosDeLaEstancia from '../components/VehiculosDeLaEstancia'
import MascotasDeLaEstancia from '../components/MascotasDeLaEstancia'
import DeclararIncapacidad from '../components/DeclararIncapacidad'
import FileUploader from '../components/FileUploader'
import TarjetaAcompanante from '../components/TarjetaAcompanante'
import LinksIndividuales from '../components/LinksIndividuales'
import BloqueTutela from '../components/BloqueTutela'
import { porQueFallo } from '../lib/motivo'
import { useDocumentos } from '../lib/useDocumentos'
import { esMayorDeEdadAlLlegar, hoyEnIso } from '../lib/edad'
import {
  soloNombre,
  errorDeCorreo,
  errorDeFechaExpedicion,
  errorDeDocumento,
  pideFechaExpedicion,
} from '../lib/ficha'
import {
  cerrarPrecheckin,
  confirmarCuantosVienen,
  incapacidadesDelPrecheckin,
  retirarIncapacidad,
  consultarPrecheckin,
  fichaDelPrecheckin,
  tieneDosCaras,
  topeDePersonas,
  guardarAcompanante,
  guardarFechaExpedicion,
  abrirEnlaceAcompanante,
  listarAcompanantes,
  quitarAcompanante,

  tokenActual,
  TIPOS_DOCUMENTO,
  adultosDeLaEstancia,
  necesitaPermiso,
  subirAutorizacionMenor,
  subirLoElegido,
  avisoDeLoQueNoSubio,
  subirDocumentoPrecheckin,
  type Acompanante,
  type AdultoDeLaEstancia,
  type FichaGuardada,
  type Parentesco,
  type TipoDocumento,
} from '../lib/precheckin'
import { useListaDeLaBase } from '../lib/listas'
import { useAceptaArchivos } from '../lib/formatosDeArchivo'

/**
 * Qué puede ser el responsable de un menor.
 *
 * Padre y madre no necesitan papel —su vínculo no se acredita con un permiso de
 * viaje— y los otros dos sí. Lo pidió el cliente el 02/10/2026: «Menores sin
 * padre o madre siempre pedir documentación del responsable pues!».
 */
/**
 * Con quién viene el huésped, y el cierre del preregistro.
 *
 * Esta pantalla estaba entera sobre datos inventados: dos acompañantes fijos
 * en `MOCK_RESERVATION_COMPANIONS`, «María González» y «Luis González» con sus
 * documentos en `MOCK_EXTRACTED`, y un «Finalizar» que escribía
 * `localStorage.setItem('veciyo_registration_completed', 'true')` y no
 * guardaba a nadie en ninguna parte.
 *
 * Es lo que el cliente encontró por el otro lado: reservando la piscina como
 * huésped podía apuntar a personas que nunca habían pasado por portería,
 * porque la única lista que existía era la de las membresías de la vivienda.
 * Ahora los acompañantes son personas de esta estancia, con su documento, y
 * pasan por lo mismo que el titular.
 *
 * Los vehículos se quedan fuera por ahora, y queda dicho: la tabla ya tiene
 * placa, marca y color, pero conectar el formulario entero no cabía en este
 * paso y prefiero no dejar otro formulario que finge guardar.
 */
export default function Companions() {
  const aceptaDocumento = useAceptaArchivos('documento_huesped')
  const aceptaAutorizacion = useAceptaArchivos('autorizacion_menor')
  const parentescos = useListaDeLaBase('responsables_de_menor')
  const navigate = useNavigate()
  const token = tokenActual()
  // Los documentos del país del edificio y sus reglas (25/10/2026).
  const { documentos } = useDocumentos(token)

  const [lista, setLista] = useState<Acompanante[]>([])
  /*
    Por quién declaró ya el titular —«esta persona no puede registrarse
    sola»—, con su motivo. Va aparte de la lista porque la lista la comparten
    otras pantallas y esto solo lo ve y lo hace el titular.
  */
  const [incapacidades, setIncapacidades] = useState<Record<string, string>>({})
  const [declarandoPor, setDeclarandoPor] = useState<Acompanante | null>(null)
  const nombreDelTitular =
    (useLocation().state as { nombre?: string } | null)?.nombre ?? ''
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cerrando, setCerrando] = useState(false)

  const [nombre, setNombre] = useState('')
  const [apellidos, setApellidos] = useState('')
  const [tipoDoc, setTipoDoc] = useState<TipoDocumento | ''>('')
  const [documento, setDocumento] = useState('')
  // Solo con cédula de extranjería o PPT: Tus Datos no los consulta sin ella.
  const [fechaExpedicion, setFechaExpedicion] = useState('')
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const [fechaNacimiento, setFechaNacimiento] = useState('')
  const [responsableId, setResponsableId] = useState('')
  const [parentesco, setParentesco] = useState<Parentesco | ''>('')
  /*
    Quién puede hacerse cargo. Lista aparte de la de acompañantes porque el
    **titular** también puede serlo —es el caso normal, una madre que viaja con
    su hijo— y aquella devuelve a propósito a todos menos a él.
  */
  const [adultos, setAdultos] = useState<AdultoDeLaEstancia[]>([])
  const [subiendo, setSubiendo] = useState<string | null>(null)
  /*
    La foto del documento y la autorización, elegidas en el mismo formulario
    (15/10/2026). Se suben apenas la persona existe. `altaN` vuelve a montar
    los selectores al limpiar, para que no se queden con el archivo anterior.
  */
  const [fotoDocumento, setFotoDocumento] = useState<File | null>(null)
  const [fotoReverso, setFotoReverso] = useState<File | null>(null)
  const [autorizacion, setAutorizacion] = useState<File | null>(null)
  // «Documento adicional N» de la tutela, como en la maqueta (15/10/2026).
  const [adicionales, setAdicionales] = useState<File[]>([])
  const [altaN, setAltaN] = useState(0)
  /*
    Las dos casillas de la maqueta en la tarjeta del acompañante nuevo:
    «completará su documentación por sí mismo» (al añadirlo se le genera su
    enlace) y «no está en capacidad de aceptar» (al añadirlo se abre la
    declaración por esa persona).
  */
  /*
    Por defecto el acompañante pone sus datos él mismo y solo se pide su
    correo (QA 23/10/2026): es lo normal, y deja a cada uno aceptar sus
    términos.
  */
  const [porSiMismo, setPorSiMismo] = useState(true)
  /** Lo marca el titular: un menor no recibe enlace y sus datos van aquí. */
  const [marcadoMenor, setMarcadoMenor] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [noPuedeAceptar, setNoPuedeAceptar] = useState(false)
  // El huésped principal, para su tarjeta de arriba.
  const [titular, setTitular] = useState<FichaGuardada | null>(null)
  /*
    El enlace de un acompañante vuelve **una sola vez**: en la base vive solo su
    sha256. Se guarda aqui para poder enseñarlo y copiarlo; si se cierra sin
    copiarlo, hay que emitir otro y el anterior deja de valer.
  */
  const [enlaces, setEnlaces] = useState<Record<string, string>>({})
  /*
    Cuantas personas caben y de donde sale ese numero.

    Hasta el 09/10/2026 esta pantalla no lo sabia: dejaba añadir sin limite
    hasta que la base decia que no, y la base solo miraba el aforo del
    alojamiento --cuatro en la 102-- porque **lo que el anfitrion reservo no
    se guardaba en ninguna parte**. Asi que en una reserva para una persona se
    podian meter tres mas. Lo vio el cliente abriendo su propio enlace.

    `consultar_precheckin` devuelve ahora el tope y cuantas hay. No se cuentan
    aqui a mano: si la pantalla suma por su cuenta, el limite vive en dos
    sitios y uno de los dos se queda viejo.
  */
  const [cupo, setCupo] = useState<{
    tope: number | null
    esDeLaReserva: boolean
  }>({ tope: null, esDeLaReserva: false })
  const [menoresEsperados, setMenoresEsperados] = useState(0)
  const [confirmandoCuantos, setConfirmandoCuantos] = useState(false)
  /*
    El día de llegada: es contra él, y no contra hoy, contra el que la base
    decide si alguien es menor. Quien cumple años entre la reserva y el
    check-in llega siendo adulto.
  */
  const [llegada, setLlegada] = useState<string | null>(null)
  /*
    La tarjeta del acompañante nuevo no sale sola: la abre «Agregar
    acompañante» y se cierra con «Quitar» o al guardarlo (Para Claude 168 y
    173, 30/10/2026). Antes estaba siempre puesta encima de «Enviar
    información» y confundía.
  */
  const [altaAbierta, setAltaAbierta] = useState(false)

  useEffect(() => {
    if (!token) return
    Promise.all([
      listarAcompanantes(token),
      adultosDeLaEstancia(token),
      consultarPrecheckin(token),
    ])
      .then(([acompanantes, mayores, estancia]) => {
        setLista(acompanantes)
        setAdultos(mayores)
        setCupo(topeDePersonas(estancia))
        setMenoresEsperados(estancia?.menores_previstos ?? 0)
        setLlegada(estancia?.fecha_desde ?? null)
      })
      .catch(() => setError(tx("No pudimos cargar la lista")))
      .finally(() => setCargando(false))
    // Aparte: si esto falla, la lista se sigue pudiendo usar.
    incapacidadesDelPrecheckin(token)
      .then(setIncapacidades)
      .catch(() => {})
    fichaDelPrecheckin(token)
      .then(setTitular)
      .catch(() => {})
  }, [token])

  /*
    Lo que un acompañante completa desde su enlace aparece aquí sin recargar
    (Para Claude 172, 30/10/2026): se vuelve a pedir la lista cada pocos
    segundos mientras la pantalla está abierta y a la vista.
  */
  useEffect(() => {
    if (!token) return
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      Promise.all([listarAcompanantes(token), incapacidadesDelPrecheckin(token)])
        .then(([acompanantes, declaradas]) => {
          setLista(acompanantes)
          setIncapacidades(declaradas)
        })
        .catch(() => {})
    }, 5000)
    return () => window.clearInterval(id)
  }, [token])

  if (!token) return <Navigate to="/invitacion" replace />

  const limpiar = () => {
    setNombre('')
    setApellidos('')
    setTipoDoc('')
    setDocumento('')
    setFechaExpedicion('')
    setTelefono('')
    setCorreo('')
    setFechaNacimiento('')
    setResponsableId('')
    setParentesco('')
    setFotoDocumento(null)
    setFotoReverso(null)
    setAutorizacion(null)
    setAdicionales([])
    setPorSiMismo(true)
    setMarcadoMenor(false)
    setNoPuedeAceptar(false)
    setAltaN((n) => n + 1)
  }

  /*
    Las mismas reglas que aplica la base, aquí solo para poder decir qué falta
    antes de ir por red: un adulto lleva documento; un menor lleva quién
    responde por él y qué es suyo.
  */
  /*
    El titular cuenta: el tope es de personas, no de acompañantes. `lista` son
    los acompañantes, asi que las personas de la reserva son una mas.
  */
  const personas = lista.length + 1
  const quedanPlazas = cupo.tope === null || personas < cupo.tope

  const confirmarMenos = async () => {
    setError(null)
    setConfirmandoCuantos(true)
    try {
      const nuevo = await confirmarCuantosVienen(token, personas)
      setCupo((antes) => ({ ...antes, tope: nuevo }))
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos actualizar cuántos vienen")))
    } finally {
      setConfirmandoCuantos(false)
    }
  }
  /*
    Cuantos menores dijo el anfitrion y cuantos van puestos. El titular no
    cuenta: tiene que ser mayor de edad para cerrar la reserva.
  */
  const menoresPuestos = lista.filter((p) => p.es_menor).length

  /*
    Si quien se está añadiendo es menor **lo dice su fecha**, igual que en la
    base. Sin fecha todavía no se sabe, y entonces se le trata como adulto:
    es lo prudente --se le pide el documento-- y es lo que hace la base, que
    sin fecha se queda con lo que le manden.
  */
  const menorPorFecha = fechaNacimiento
    ? esMayorDeEdadAlLlegar(fechaNacimiento, llegada) === false
    : false
  const esMenor = marcadoMenor || menorPorFecha
  /** Marcado como menor pero su fecha dice que llega siendo mayor. */
  const fechaDeAdulto =
    marcadoMenor && fechaNacimiento !== '' && !menorPorFecha
  /** Solo con su correo: él pone el resto desde su enlace. */
  const soloCorreo = porSiMismo && !esMenor

  /*
    Un adulto se puede añadir **sin nada**: sin nombre y sin documento.

    Para mandarle su enlace hay que crearlo antes, y hasta el 09/10/2026 para
    crearlo hacían falta su nombre y su documento —que es justo lo que ese
    enlace sirve para conseguir—. El cliente se quedó sin nada que compartir:
    «no había cómo compartir a alguien más para que llene los suyos».

    El documento se le sigue exigiendo, pero donde importa: al cerrar. Sin él
    `cerrar_precheckin` responde «Falta el documento de: X».

    Un menor sí necesita quién responde por él antes de existir: es lo que lo
    distingue de un adulto sin fecha, y sin eso un niño entra sin que nadie
    diga quién lo trae.
  */
  const puedeAnadir =
    quedanPlazas &&
    !guardando &&
    (soloCorreo
      ? correo.trim() !== '' && errorDeCorreo(correo) === ''
      : esMenor
        ? fechaNacimiento !== '' && !fechaDeAdulto && responsableId !== '' && parentesco !== ''
        : true)

  const anadir = async () => {
    if (!puedeAnadir) return
    setError(null)
    // Sin esto un segundo toque guardaba a la misma persona dos veces.
    setGuardando(true)
    try {
      const id = await guardarAcompanante(token, {
        // Vacío vale: la base lo nombra «Acompañante N» hasta que él lo diga.
        nombre: nombre.trim(),
        apellidos: apellidos.trim() || undefined,
        tipoDocumento: tipoDoc || undefined,
        documento: documento.trim() || undefined,
        correo: correo.trim() || undefined,
        telefono: telefono.trim() || undefined,
        esMenor,
        fechaNacimiento: fechaNacimiento || undefined,
        responsableId: esMenor ? responsableId : undefined,
        parentesco: esMenor ? (parentesco as Parentesco) : undefined,
      })
      if (!esMenor && pideFechaExpedicion(documentos?.regla(tipoDoc)) && fechaExpedicion) {
        await guardarFechaExpedicion(token, fechaExpedicion, id)
      }
      const conPermiso = esMenor && necesitaPermiso(parentesco || null)
      const fallos = await subirLoElegido(token, id, {
        documento: fotoDocumento,
        reverso: fotoReverso,
        autorizacion: conPermiso ? autorizacion : null,
        adicionales: conPermiso ? adicionales : [],
      })
      // Lo que se marcó en la tarjeta: su enlace, o declarar por esa persona.
      const quiereEnlace = !esMenor && porSiMismo
      const quiereDeclarar = !esMenor && !porSiMismo && noPuedeAceptar
      const [acompanantes, mayores] = await Promise.all([
        listarAcompanantes(token),
        // Quien acaba de entrar como adulto pasa a poder hacerse cargo de un
        // niño, así que la lista se vuelve a pedir y no se parchea a mano.
        adultosDeLaEstancia(token),
      ])
      setLista(acompanantes)
      setAdultos(mayores)
      limpiar()
      setAltaAbierta(false)
      setError(avisoDeLoQueNoSubio(fallos))
      const nueva = acompanantes.find((a) => a.id === id)
      if (nueva && quiereEnlace) void mandarEnlace(nueva)
      if (nueva && quiereDeclarar) setDeclarandoPor(nueva)
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos añadirlo")))
    } finally {
      setGuardando(false)
    }
  }

  /**
   * Emite el enlace propio de un acompañante.
   *
   * Es lo que le deja llenar sus datos y, sobre todo, **aceptar sus propios
   * terminos**: el titular puede teclearle la ficha, pero no puede aceptar por
   * el. El enlace vuelve una sola vez.
   */
  const mandarEnlace = async (persona: Acompanante) => {
    if (!token) return
    setError(null)
    try {
      const suToken = await abrirEnlaceAcompanante(token, persona.id)
      setEnlaces((antes) => ({
        ...antes,
        [persona.id]: `${window.location.origin}/access/acompanante/${suToken}`,
      }))
      setLista(await listarAcompanantes(token))
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos generar su enlace")))
    }
  }

  /** El permiso firmado de quien no es su padre ni su madre. */
  const subirPermiso = async (persona: Acompanante, archivo: File) => {
    setError(null)
    setSubiendo(persona.id)
    try {
      await subirAutorizacionMenor(token, persona.id, archivo)
      setLista(await listarAcompanantes(token))
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos guardar la autorización")))
    } finally {
      setSubiendo(null)
    }
  }

  /** Un documento más de la tutela, después del principal. */
  const subirAdicional = async (persona: Acompanante, archivo: File) => {
    setError(null)
    setSubiendo(persona.id)
    try {
      await subirAutorizacionMenor(token, persona.id, archivo, true)
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos guardar el documento")))
    } finally {
      setSubiendo(null)
    }
  }

  /**
   * La foto del documento de un menor.
   *
   * La sube el titular, no el menor: un menor **no tiene enlace propio**
   * --no puede aceptar terminos, asi que no se le emite-- y hasta el
   * 09/10/2026 no habia ningun camino para subirla. La funcion de servidor
   * comprueba que esa persona sea de la misma estancia que el token.
   *
   * Solo el frente: el reverso se pide en el documento del titular porque ahi
   * hay una validacion de identidad detras; aqui lo que hace falta es que la
   * porteria pueda comparar en la puerta.
   */
  const subirDocumentoDeMenor = async (persona: Acompanante, archivo: File) => {
    setError(null)
    setSubiendo(persona.id)
    try {
      await subirDocumentoPrecheckin(token, archivo, 'frente', persona.id)
      setLista(await listarAcompanantes(token))
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos guardar el documento")))
    } finally {
      setSubiendo(null)
    }
  }

  const refrescar = async () => {
    const [acompanantes, declaradas] = await Promise.all([
      listarAcompanantes(token),
      incapacidadesDelPrecheckin(token),
    ])
    setLista(acompanantes)
    setIncapacidades(declaradas)
  }

  const retirarDeclaracion = async (persona: Acompanante) => {
    setError(null)
    try {
      await retirarIncapacidad(token, persona.id)
      await refrescar()
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos retirar la declaración")))
    }
  }

  const quitar = async (id: string) => {
    setError(null)
    try {
      await quitarAcompanante(token, id)
      setLista(await listarAcompanantes(token))
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos quitarlo")))
    }
  }

  const finalizar = async () => {
    setCerrando(true)
    setError(null)
    try {
      /*
        Lo que hay ahora, no lo que se cargó al entrar: un acompañante puede
        haber terminado lo suyo desde su enlace mientras esta pantalla estaba
        abierta, y la validación decía que le faltaban los documentos
        (16/10/2026).
      */
      const actual = await listarAcompanantes(token).catch(() => lista)
      const acceso = await cerrarPrecheckin(token)
      // Como en la maqueta: después de enviar, el detalle de validación.
      const huespedes = [
        {
          nombre:
            `${titular?.nombre ?? nombreDelTitular} ${titular?.apellidos ?? ''}`.trim() || tx("Tú"),
          identificacion: titular?.documento ?? '',
          principal: true,
          documentoSubido: Boolean(titular?.tieneDocumento),
          terminosAceptados: Boolean(titular?.terminosAceptados),
        },
        ...actual.map((p) => ({
          nombre: `${p.nombre} ${p.apellidos ?? ''}`.trim(),
          identificacion: p.documento_numero ?? '',
          esMenor: p.es_menor,
          documentoSubido: p.tiene_documento,
          terminosAceptados: p.terminos_aceptados,
          exento: Boolean(incapacidades[p.id]),
        })),
      ]
      navigate('/validation', { state: { acceso, huespedes } })
    } catch (e) {
      setError(porQueFallo(e, tx("No pudimos cerrar el registro")))
      setCerrando(false)
    }
  }

  /*
    Los adultos a los que todavía les falta algo de su parte --documento o
    términos-- y que no tienen declaración: son los que necesitan su enlace.
  */
  const sinTerminar = lista.filter(
    (p) => !p.es_menor && !incapacidades[p.id] && (!p.terminos_aceptados || !p.tiene_documento),
  )
  /*
    «Enviar información» espera a que no quede nada a medias: ni la tarjeta
    de uno nuevo abierta ni un acompañante con sus datos pendientes.
  */
  const pendienteDeEnviar = altaAbierta || sinTerminar.length > 0
  const etiquetaDocTitular =
    documentos?.regla(titular?.tipoDocumento)?.etiqueta ??
    TIPOS_DOCUMENTO.find((t) => t.value === titular?.tipoDocumento)?.label ??
    ''
  const reglaDelAlta = documentos?.regla(tipoDoc) ?? null

  /*
    El aspecto es el de la maqueta original del preregistro (15/10/2026, a
    pedido del cliente: «la interfaz debe ser esa, tal cual»): título a la
    izquierda, tarjeta del huésped principal, vehículos, una tarjeta por
    acompañante con su estado de validación, los enlaces individuales y
    «Enviar información». Lo que se construyó encima --menores con quien
    responde, carta de potestad, declarar por quien no puede, cupo de la
    reserva, enlace propio de cada adulto, cierre de verdad-- va dentro de ese
    diseño, no al lado.
  */
  return (
    <MainLayout header="default" bg="soft">
      <div className="mx-auto max-w-[820px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-brand">{tx("Paso 3 de 3")}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand/20">
            <div className="h-full w-full rounded-full bg-brand" />
          </div>
        </div>

        <h1 className="mt-4 font-display text-3xl font-extrabold text-ink sm:text-[34px]">
          {tx("Registro de acompañantes")}
        </h1>
        <p className="mt-2 text-base text-ink/60">
          {tx("Los términos y condiciones de este pre registro de seguridad deben ser aceptados por cada miembro de la reservación. Al incluir sus correos, recibirán el instructivo para completar su registro.")}
        </p>

        {/*
          Cuantas caben, siempre a la vista. Un formulario que deja escribir y
          despues dice que no hay sitio hace teclear para nada.
        */}
        {cupo.tope !== null && (
          <p className="mt-2 text-sm text-ink/60">
            {tx`${personas} de ${cupo.tope} personas${cupo.esDeLaReserva ? ` ${tx("que reservó el anfitrión")}` : ` ${tx("que admite el alojamiento")}`}`}
          </p>
        )}
        {/*
          Lo que el anfitrión dijo sobre los menores: un aviso, no una regla.
          Quién es menor lo decide su fecha de nacimiento.
        */}
        {menoresEsperados > 0 && menoresEsperados !== menoresPuestos && (
          <p className="mt-1 text-xs text-ink/50">
            {tx`El anfitrión indicó que ${menoresEsperados === 1
              ? tx("una de ellas es menor de edad")
              : tx`${menoresEsperados} son menores de edad`}${menoresPuestos > 0 ? tx` (llevas ${menoresPuestos})` : ''}.`}
          </p>
        )}

        {cargando ? (
          <div className="flex justify-center py-10">
            <Loading />
          </div>
        ) : (
          <>
            {/* Huésped principal */}
            <Card className="mt-6 px-6 py-7 sm:px-10 sm:py-8">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/60">
                {tx("Huésped principal")}
              </p>
              <h3 className="mt-1.5 text-lg font-bold text-ink">
                {`${titular?.nombre ?? nombreDelTitular} ${titular?.apellidos ?? ''}`.trim() || tx("Tú")}
              </h3>
              {etiquetaDocTitular && (
                <p className="mt-1 text-sm font-semibold text-ink/70">
                  {tx("Tipo de documento:")}{" "}<span className="text-ink">{etiquetaDocTitular}</span>
                </p>
              )}
              {titular?.documento && (
                <p className="mt-1 text-sm font-semibold text-ink/70">
                  {tx("Identificación:")}{" "}<span className="text-ink">{titular.documento}</span>
                </p>
              )}
            </Card>

            {/* Vehículos */}
            <VehiculosDeLaEstancia token={token} adultos={adultos} />
            <MascotasDeLaEstancia token={token} />

            {/* Una tarjeta por acompañante */}
            {lista.length > 0 && (
              <div className="mt-6 space-y-6">
                {lista.map((persona, i) => (
                  <TarjetaAcompanante
                    key={persona.id}
                    persona={persona}
                    numero={i + 1}
                    adultos={adultos}
                    incapacidad={incapacidades[persona.id]}
                    declarando={declarandoPor?.id === persona.id}
                    subiendo={subiendo === persona.id}
                    onSubirDocumento={(f) => void subirDocumentoDeMenor(persona, f)}
                    onSubirCarta={(f) => void subirPermiso(persona, f)}
                    onSubirAdicional={(f) => void subirAdicional(persona, f)}
                    onNoPuedeAceptar={(activar) => setDeclarandoPor(activar ? persona : null)}
                    onRetirarDeclaracion={() => void retirarDeclaracion(persona)}
                    onQuitar={() => void quitar(persona.id)}
                  >
                    <DeclararIncapacidad
                      token={token}
                      persona={persona}
                      nombreTitular={nombreDelTitular || titular?.nombre || ''}
                      onCancelar={() => setDeclarandoPor(null)}
                      onHecho={() => {
                        setDeclarandoPor(null)
                        void refrescar().catch(() => {})
                      }}
                    />
                  </TarjetaAcompanante>
                ))}
              </div>
            )}

            {/* Links individuales para acompañantes */}
            <LinksIndividuales
              personas={sinTerminar}
              enlaces={enlaces}
              onGenerar={(persona) => void mandarEnlace(persona)}
            />

            {/* La tarjeta del acompañante nuevo */}
            {quedanPlazas && !altaAbierta ? (
              <div className="mt-6 flex justify-center">
                <Button type="button" variant="ghost" onClick={() => setAltaAbierta(true)}>
                  {tx("+ Agregar acompañante")}
                </Button>
              </div>
            ) : quedanPlazas ? (
              <Card className="mt-6 px-6 py-7 sm:px-10 sm:py-8">
                {/* El titular es la persona 1: el primer acompañante es el 2. */}
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-ink">{tx`Acompañante ${lista.length + 2}`}</h3>
                  <button
                    type="button"
                    className="text-sm font-semibold text-danger"
                    disabled={guardando}
                    onClick={() => {
                      limpiar()
                      setAltaAbierta(false)
                    }}
                  >
                    {tx("Quitar")}
                  </button>
                </div>

                <div className="mt-5 space-y-4 rounded-xl border border-line px-5 py-4">
                  <Interruptor
                    label={tx("Es menor de edad")}
                    checked={marcadoMenor}
                    onChange={(v) => {
                      setMarcadoMenor(v)
                      if (v) setPorSiMismo(false)
                    }}
                  />
                  {!esMenor && (
                    <Interruptor
                      label={tx("Completará sus datos y aceptará sus términos por sí mismo")}
                      checked={porSiMismo}
                      onChange={setPorSiMismo}
                    />
                  )}
                </div>

                <div className="mt-5 space-y-4">
                  {soloCorreo && (
                    <div className="rounded-xl bg-brand/5 px-5 py-4">
                      <p className="text-sm leading-relaxed text-ink/80">
                        {tx("Le enviamos un correo con su enlace para que ponga sus datos, suba su documento y acepte sus propios términos. Solo necesitamos su correo.")}
                      </p>
                    </div>
                  )}

                  {soloCorreo ? null : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        label={tx("Nombres")}
                        autoCapitalize="words"
                        tone="soft"
                        placeholder={tx("Como figura en el documento")}
                        value={nombre}
                        onChange={(e) => setNombre(soloNombre(e.target.value))}
                      />
                      <Input
                        label={tx("Apellidos")}
                        autoCapitalize="words"
                        tone="soft"
                        placeholder={tx("Como figuran en el documento")}
                        value={apellidos}
                        onChange={(e) => setApellidos(soloNombre(e.target.value))}
                      />
                    </div>
                  )}

                  {soloCorreo ? (
                    <Input
                      label={tx("Correo electrónico del acompañante")}
                      type="email"
                      tone="soft"
                      placeholder={tx("correo@ejemplo.com")}
                      value={correo}
                      error={errorDeCorreo(correo)}
                      onChange={(e) => setCorreo(e.target.value)}
                    />
                  ) : (
                    <>
                      {/* Si es menor lo dice su fecha, como en la base. */}
                      <Input
                        label={esMenor ? tx("Fecha de nacimiento *") : tx("Fecha de nacimiento")}
                        type="date"
                        tone="soft"
                        max={hoyEnIso()}
                        value={fechaNacimiento}
                        onChange={(e) => setFechaNacimiento(e.target.value)}
                      />

                      {fechaDeAdulto && (
                        <p className="text-xs font-semibold text-danger">
                          {tx("Con esa fecha llega siendo mayor de edad. Revisa la fecha, o apaga «Es menor de edad».")}
                        </p>
                      )}
                      {esMenor && (
                        <BloqueTutela>
                          <p className="text-xs text-ink/70">
                            {tx("Es")}{" "}<strong>{tx("menor de edad")}</strong>{" "}{tx("el día de llegada. Di quién responde por el menor; si no es su padre ni su madre, sube la carta de potestad o tutela.")}
                          </p>
                          <Select
                            label={tx("Adulto responsable por el menor *")}
                            tone="soft"
                            placeholder={tx("Elige a un adulto de esta reserva")}
                            options={adultos.map((a) => ({
                              value: a.id,
                              label:
                                `${a.nombre} ${a.apellidos ?? ''}`.trim() +
                                (a.es_titular ? ` ${tx("(tú)")}` : ''),
                            }))}
                            value={responsableId}
                            onChange={(e) => setResponsableId(e.target.value)}
                          />
                          <Select
                            label={tx("Parentesco *")}
                            tone="soft"
                            placeholder={tx("Elige")}
                            options={parentescos.opciones}
                            value={parentesco}
                            onChange={(e) => setParentesco(e.target.value as Parentesco | '')}
                          />
                          {necesitaPermiso(parentesco || null) && (
                            <>
                              <FileUploader
                                key={`autorizacion-${altaN}`}
                                tone="soft"
                                title={tx("Carta de potestad / tutela notarial")}
                                hint={tx("Foto o PDF.")}
                                accept={aceptaAutorizacion}
                                onFileSelected={setAutorizacion}
                              />
                              {autorizacion &&
                                adicionales.map((_, di) => (
                                  <p key={di} className="text-xs font-semibold text-success">
                                    {tx`Documento adicional ${di + 1} listo para subir`}
                                  </p>
                                ))}
                              {autorizacion && (
                                <FileUploader
                                  key={`adicional-${altaN}-${adicionales.length}`}
                                  tone="soft"
                                  compact
                                  title={tx`Documento adicional ${adicionales.length + 1}`}
                                  hint={tx("Si la tutela viene en varias hojas. Foto o PDF.")}
                                  accept={aceptaAutorizacion}
                                  onFileSelected={(f) => setAdicionales((antes) => [...antes, f])}
                                />
                              )}
                            </>
                          )}
                        </BloqueTutela>
                      )}

                      {/* El documento se pide a todos, también a un menor. */}
                      <Select
                        label={esMenor ? tx("Tipo de documento *") : tx("Tipo de documento")}
                        tone="soft"
                        placeholder={tx("Elige")}
                        // A un menor, los de un menor en este país.
                        options={documentos?.ofrecidos(esMenor ? 'menores' : 'adultos') ?? []}
                        value={tipoDoc}
                        onChange={(e) => setTipoDoc(e.target.value as TipoDocumento | '')}
                      />
                      {tipoDoc && (
                        <div className="space-y-3">
                          <FileUploader
                            revisar
                            conCamara
                            key={`frente-${altaN}`}
                            tone="soft"
                            title={tieneDosCaras(reglaDelAlta) ? tx("Foto del frente") : tx("Foto del documento")}
                            accept={aceptaDocumento}
                            onFileSelected={setFotoDocumento}
                          />
                          {tieneDosCaras(reglaDelAlta) && (
                            <FileUploader
                              revisar
                              conCamara
                              key={`reverso-${altaN}`}
                              tone="soft"
                              title={tx("Foto del reverso")}
                              accept={aceptaDocumento}
                              onFileSelected={setFotoReverso}
                            />
                          )}
                        </div>
                      )}
                      <Input
                        label={esMenor ? tx("Número de identificación *") : tx("Número de identificación")}
                        tone="soft"
                        placeholder={tx("Tal como aparece en el documento")}
                        value={documento}
                        error={errorDeDocumento(reglaDelAlta, documento)}
                        onChange={(e) => setDocumento(e.target.value)}
                      />
                      {!esMenor && pideFechaExpedicion(reglaDelAlta) ? (
                        <Input
                          label={tx("Fecha de expedición del documento")}
                          type="date"
                          tone="soft"
                          max={hoyEnIso()}
                          value={fechaExpedicion}
                          error={errorDeFechaExpedicion(fechaExpedicion, fechaNacimiento, hoyEnIso())}
                          onChange={(e) => setFechaExpedicion(e.target.value)}
                        />
                      ) : null}

                      {!esMenor && (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <Input
                            label={tx("Teléfono")}
                            type="tel"
                            tone="soft"
                            placeholder={tx("Escribe el teléfono")}
                            value={telefono}
                            onChange={(e) => setTelefono(e.target.value)}
                          />
                          <Input
                            label={noPuedeAceptar ? tx("Correo electrónico (opcional)") : tx("Correo electrónico")}
                            type="email"
                            tone="soft"
                            placeholder={tx("correo@ejemplo.com")}
                            value={correo}
                            error={errorDeCorreo(correo)}
                            onChange={(e) => setCorreo(e.target.value)}
                          />
                        </div>
                      )}

                      {!esMenor && (
                        <div className="border-t border-line pt-4">
                          <Interruptor
                            label={tx("No está en capacidad de aceptar por su cuenta los Términos y Condiciones")}
                            checked={noPuedeAceptar}
                            onChange={setNoPuedeAceptar}
                          />
                          {noPuedeAceptar && (
                            <p className="mt-2 text-xs text-ink/60">
                              {tx("Al completar el registro te pedimos el motivo y tu firma: aceptas los términos en su nombre y asumes la responsabilidad.")}
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  <div className="flex justify-end pt-2">
                    <Button type="button" disabled={!puedeAnadir} onClick={anadir}>
                      {guardando
                        ? tx("Guardando…")
                        : soloCorreo
                          ? tx("Enviar correo electrónico")
                          : tx("Guardar acompañante")}
                    </Button>
                  </div>
                  {!esMenor && !porSiMismo && documento.trim() === '' && (
                    <p className="text-right text-xs text-ink/60">
                      {tx("Sin su documento también se puede añadir: se lo vas a pedir con su enlace. Hace falta antes de terminar.")}
                    </p>
                  )}
                  {esMenor && !puedeAnadir && !guardando && (
                    <p className="text-right text-xs text-ink/60">
                      {tx("Falta su fecha de nacimiento, quién responde por el menor y su parentesco.")}
                    </p>
                  )}
                </div>
              </Card>
            ) : (
              /*
                Lleno. Se dice a quién pedirle más sitio: lo que reservó el
                anfitrión lo cambia él; el aforo del piso es otra conversación.
              */
              <div className="mt-6 rounded-2xl border border-line bg-surface-soft p-5 text-center">
                <p className="text-sm font-semibold text-ink">
                  {tx("Ya están todas las personas de la reserva")}
                </p>
                <p className="mt-1 text-xs text-ink/60">
                  {cupo.esDeLaReserva
                    ? tx("Si viene alguien más, pídeselo al anfitrión: es quien amplía la reserva.")
                    : tx("El alojamiento no admite más personas.")}
                </p>
              </div>
            )}

            {error && (
              <p className="mt-6 rounded-xl bg-danger/5 px-4 py-3 text-center text-sm font-semibold text-danger">
                {error}
              </p>
            )}

            {/*
              Reservaron para más de los que hay: se puede confirmar que al
              final vienen menos, en vez de quedarse atascado (QA 23/10/2026).
            */}
            {cupo.esDeLaReserva && cupo.tope !== null && personas < cupo.tope && (
              <div className="mt-8 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4">
                <p className="text-sm font-semibold text-ink">
                  {tx`¿Al final vienen ${personas} y no ${cupo.tope}?`}
                </p>
                <p className="mt-1 text-xs text-ink/70">
                  {tx("Confírmalo y actualizamos la reserva. Tu anfitrión recibe un aviso.")}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  className="mt-3"
                  disabled={confirmandoCuantos}
                  onClick={confirmarMenos}
                >
                  {confirmandoCuantos
                    ? tx("Confirmando…")
                    : tx`Confirmar que solo ${personas === 1 ? tx("vengo yo") : `somos ${personas}`}`}
                </Button>
              </div>
            )}

            <div className="mt-10 flex flex-col items-center border-t border-line pt-8">
              <Button
                type="button"
                className="w-full max-w-md py-3.5 text-base"
                disabled={cerrando || pendienteDeEnviar}
                onClick={finalizar}
              >
                {cerrando ? tx("Enviando…") : tx("Enviar información")}
              </Button>
              {pendienteDeEnviar && !cerrando && (
                <p className="mt-3 text-center text-xs font-semibold text-ink/70">
                  {altaAbierta
                    ? tx("Guarda o quita el acompañante que estás agregando para poder enviar.")
                    : tx("Falta que tus acompañantes completen sus datos y acepten sus términos.")}
                </p>
              )}
              {/* Cerrado el preregistro, la lista deja de tocarse desde aquí. */}
              <p className="mt-3 text-center text-xs text-ink/60">
                {tx("Al enviar ya no vas a poder cambiar esta lista desde aquí.")}
              </p>
            </div>
          </>
        )}
      </div>
    </MainLayout>
  )
}
