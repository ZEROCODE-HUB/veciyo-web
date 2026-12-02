import { IDIOMA_BASE } from ".";
import { catalogoDe } from "./catalogos";

/**
 * Qué idioma toca: el guardado en este navegador, si hay textos para él; si
 * no, español. El idioma del navegador **no cuenta** (decisión del cliente,
 * 01/12/2026) y no hay selector: solo quien revisa el inglés lo guarda a mano.
 */
export function elegirIdioma(guardado: string | null): string {
  const codigo = guardado?.slice(0, 2).toLowerCase() ?? "";
  return codigo && catalogoDe(codigo) ? codigo : IDIOMA_BASE;
}
