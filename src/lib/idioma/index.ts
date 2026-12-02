/**
 * Los idiomas de la web del preregistro (01/12/2026). Es el mismo mecanismo
 * que la app (`veci-yo/src/shared/idioma`).
 *
 * El español es el idioma en que se escribe el código, y cada texto es su
 * propia clave: `tx("Guardar")`, o tx`Faltan ${n} días` cuando lleva datos (su
 * clave es «Faltan {0} días»). Un texto sin traducir sale en español.
 *
 * Decisión del cliente (01/12/2026): de momento todo en español, sin mirar el
 * idioma del navegador y sin selector. El inglés está terminado por dentro y
 * apagado: `IDIOMAS` solo tiene el español. Para revisarlo:
 * `localStorage["veciyo.idioma"] = "en"` y recargar.
 *
 * `npm run idiomas` cuenta lo que falta por traducir (también en `build`).
 */
import { compilarPatrones, traducirConPatrones, type Patron } from "./patrones";

export interface Idioma {
  codigo: string;
  /** Cómo se llama en su propio idioma. */
  nombre: string;
}

export const IDIOMAS: readonly Idioma[] = [
  { codigo: "es", nombre: "Español" },
  // Apagado a pedido del cliente (01/12/2026).
  // { codigo: "en", nombre: "English" },
];

/** El idioma en que está escrito el código. */
export const IDIOMA_BASE = "es";

/** Los textos de un idioma: español → traducción. */
export interface Catalogo {
  /** Los textos de la web, los que van en `tx`. */
  app: Record<string, string>;
  /** Los que llegan de la base (motivos de rechazo, avisos), con `{0}` por dato. */
  servidor: Record<string, string>;
  /** Valores que el código compara en español y se traducen al pintarlos. */
  valores: Record<string, string>;
}

let codigoActual = IDIOMA_BASE;
let catalogo: Catalogo | null = null;
let patrones: Patron[] | null = null;

export function idiomaActual(): string {
  return codigoActual;
}

/** Fija el idioma. Lo llama `arranque.ts` una vez; las pruebas, cuando lo necesitan. */
export function ponerIdioma(codigo: string, textos: Catalogo | null): void {
  codigoActual = textos ? codigo : IDIOMA_BASE;
  catalogo = textos;
  patrones = null;
}

const buscar = (grupo: Record<string, string>, clave: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(grupo, clave) ? grupo[clave] || undefined : undefined;

function valorPintado(valor: unknown): string {
  const texto = String(valor);
  return catalogo && typeof valor === "string" ? (buscar(catalogo.valores, texto) ?? texto) : texto;
}

/** La clave de un texto con datos: «Faltan {0} días». */
export function claveDe(partes: readonly string[]): string {
  return partes.reduce((clave, parte, i) => (i === 0 ? parte : `${clave}{${i - 1}}${parte}`), "");
}

/** Un texto de la web en el idioma elegido. */
export function tx(textos: TemplateStringsArray | string, ...datos: unknown[]): string {
  if (typeof textos === "string") {
    return (catalogo && buscar(catalogo.app, textos)) || textos;
  }
  if (!catalogo) {
    return textos.reduce((frase, parte, i) => (i === 0 ? parte : `${frase}${String(datos[i - 1])}${parte}`), "");
  }
  const clave = claveDe(textos);
  const plantilla = buscar(catalogo.app, clave) ?? clave;
  return plantilla.replace(/\{(\d+)\}/g, (_, i: string) => valorPintado(datos[Number(i)]));
}

/**
 * Un texto que no está escrito en el código: un motivo de rechazo de la base,
 * el nombre de una opción de una lista. Lo que escribió una persona sale igual.
 */
export function tr<T extends string | null | undefined>(texto: T): T {
  if (!catalogo || !texto) return texto;
  const exacto =
    buscar(catalogo.servidor, texto) ?? buscar(catalogo.valores, texto) ?? buscar(catalogo.app, texto);
  if (exacto !== undefined) return exacto as T;
  patrones ??= compilarPatrones({ ...catalogo.app, ...catalogo.servidor });
  return traducirConPatrones(texto, patrones, (dato) => valorPintado(dato)) as T;
}

/** Un valor del dominio al pintarlo. Solo los conocidos: lo demás no se toca. */
export function trValor(texto: string): string {
  return catalogo ? (buscar(catalogo.valores, texto) ?? texto) : texto;
}
