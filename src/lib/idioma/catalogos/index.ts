import type { Catalogo } from "..";
import enApp from "./en.app.json";
import enServidor from "./en.servidor.json";
import enValores from "./en.valores.json";

/**
 * Los textos de cada idioma. La web es pequeña: se cargan todos.
 * `en.servidor.json` es copia del de la app (`npm run idiomas` lo compara).
 */
const CATALOGOS: Record<string, Catalogo> = {
  en: { app: enApp, servidor: enServidor, valores: enValores },
};

export function catalogoDe(codigo: string): Catalogo | null {
  return CATALOGOS[codigo] ?? null;
}
