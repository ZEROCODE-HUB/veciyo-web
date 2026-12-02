/**
 * Los idiomas de la web: qué falta por traducir y qué sobra (01/12/2026).
 *
 *   npm run idiomas                 cuenta lo que falta en cada idioma (marca: 0)
 *   npm run idiomas -- faltan en    imprime lo que falta, en JSON, para traducirlo
 *
 * Los textos salen del código: lo que va en `tx(...)` o tx`...`. Los valores
 * (`en.valores.json`) son los que se pintan con `trValor`. `en.servidor.json`
 * es copia del de la app: si la app está al lado, se comprueba que coincidan.
 *
 * Es la versión pequeña de `veci-yo/scripts/idiomas/revisar.mjs`.
 */
import ts from "typescript";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const RAIZ = resolve(import.meta.dirname, "..");
const CATALOGOS = join(RAIZ, "src/lib/idioma/catalogos");
const APP = resolve(RAIZ, "../veci-yo/src/shared/idioma/catalogos");
const leer = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf-8")) : {});

function clavesDelCodigo() {
  const claves = { app: new Set(), valores: new Set() };
  (function andar(d) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { andar(p); continue; }
      if (!/\.tsx?$/.test(f) || /\.test\./.test(f)) continue;
      const src = readFileSync(p, "utf-8");
      if (!/\b(tx|trValor)\b/.test(src)) continue;
      const sf = ts.createSourceFile(p, src, 99, true);
      (function ver(n) {
        if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) {
          if (n.expression.text === "tx") claves.app.add(n.arguments[0].text);
        }
        if (ts.isTaggedTemplateExpression(n) && n.tag.getText() === "tx") {
          const t = n.template;
          claves.app.add(ts.isNoSubstitutionTemplateLiteral(t) ? t.text : t.head.text + t.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join(""));
        }
        ts.forEachChild(n, ver);
      })(sf);
    }
  })(join(RAIZ, "src"));
  return claves;
}

const huecos = (s) => [...s.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort().join();
const idiomas = readdirSync(CATALOGOS).filter((f) => /^[a-z]{2}\.app\.json$/.test(f)).map((f) => f.slice(0, 2));
const { app } = clavesDelCodigo();
const [orden, idioma] = process.argv.slice(2);
let fallo = false;

for (const i of idiomas) {
  if (idioma && i !== idioma) continue;
  const cat = leer(join(CATALOGOS, `${i}.app.json`));
  const faltan = [...app].filter((k) => !cat[k]);
  const sobran = Object.keys(cat).filter((k) => !app.has(k));
  const mal = Object.entries(cat).filter(([k, v]) => app.has(k) && huecos(k) !== huecos(v)).map(([k]) => k);
  if (orden === "faltan") {
    console.log(JSON.stringify(faltan, null, 1));
    continue;
  }
  console.log(`${i}: faltan ${faltan.length}, con datos que no cuadran ${mal.length}, sobran ${sobran.length}`);
  for (const k of faltan.slice(0, 20)) console.log(`  falta: ${k}`);
  for (const k of mal) console.log(`  datos que no cuadran: ${k}`);
  for (const k of sobran.slice(0, 20)) console.log(`  sobra: ${k}`);
  if (faltan.length || mal.length || sobran.length) fallo = true;

  // Los textos de la base, los mismos que en la app.
  const enLaApp = join(APP, `${i}.servidor.json`);
  if (existsSync(enLaApp) && readFileSync(enLaApp, "utf-8").replace(/\r/g, "") !== readFileSync(join(CATALOGOS, `${i}.servidor.json`), "utf-8").replace(/\r/g, "")) {
    console.log(`  ${i}.servidor.json no es igual al de la app: cópialo de veci-yo/src/shared/idioma/catalogos/`);
    fallo = true;
  }
}
if (fallo && orden !== "faltan") process.exit(1);
