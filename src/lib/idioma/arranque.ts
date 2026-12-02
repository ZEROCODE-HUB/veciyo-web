/**
 * Pone el idioma antes de que se cargue nada más. Es el primer `import` de
 * `main.tsx`: hay textos en constantes de módulo, que se leen una sola vez.
 */
import { ponerIdioma } from ".";
import { catalogoDe } from "./catalogos";
import { elegirIdioma } from "./elegir";

function guardado(): string | null {
  try {
    return globalThis.localStorage?.getItem("veciyo.idioma") ?? null;
  } catch {
    return null;
  }
}

const codigo = elegirIdioma(guardado());
ponerIdioma(codigo, catalogoDe(codigo));
if (typeof document !== "undefined") document.documentElement.lang = codigo;
