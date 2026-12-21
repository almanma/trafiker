/**
 * `npm run recolectar`: trae las notas reales de los medios del catálogo a la base LOCAL, las clasifica con IA
 * y recalcula los radares reales. Al final muestra un resumen.
 *
 * Lee web/.env.local (las llaves de Supabase y, si la pusiste, ANTHROPIC_API_KEY). No muestra ninguna llave.
 * Para revisarlo sin red ni IA:
 *   RECOLECTAR_FUENTES=prueba       notas inventadas en vez de leer los medios
 *   RECOLECTAR_CLASIFICADOR=prueba  clasificador sin IA, que no gasta tokens
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/db/database.types";
import type { Clasificador } from "../src/recoleccion/clasificador";
import { crearClasificadorClaude } from "../src/recoleccion/clasificador-claude";
import { crearClasificadorDePrueba } from "../src/recoleccion/clasificador-prueba";
import { COMO_CONECTAR, revisarIA } from "../src/recoleccion/credenciales";
import { crearLector } from "../src/recoleccion/fuentes";
import { crearLectorDePrueba } from "../src/recoleccion/fuentes/prueba";
import { correrRecoleccion, revisarBase, textoDelResumen } from "../src/servicios/recoleccion";

const aqui = dirname(fileURLToPath(import.meta.url));
const archivoEnv = join(aqui, "../.env.local");
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);
// Una ANTHROPIC_API_KEY vacía (copiada de .env.example) taparía la sesión de `ant auth login`.
if (process.env.ANTHROPIC_API_KEY === "") delete process.env.ANTHROPIC_API_KEY;

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !llave) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en web/.env.local (ver «La web con la base local» en el README).");
  const db = createClient<Database>(url, llave, { auth: { persistSession: false, autoRefreshToken: false } });

  // Primero la base: si no responde, se para aquí, sin leer medios ni gastar tokens.
  await revisarBase(db);

  let clasificador: Clasificador | null;
  let comoConectar: string | undefined;
  if (process.env.RECOLECTAR_CLASIFICADOR === "prueba") {
    clasificador = crearClasificadorDePrueba();
  } else {
    const estado = await revisarIA();
    if (estado.conectada) clasificador = crearClasificadorClaude();
    else {
      clasificador = null;
      comoConectar = `Las notas no se clasificaron porque ${estado.motivo}.\n${COMO_CONECTAR}`;
    }
  }

  const dePrueba = process.env.RECOLECTAR_FUENTES === "prueba";
  const lector = dePrueba ? crearLectorDePrueba() : crearLector();
  console.log(`Leyendo los medios del catálogo${dePrueba ? " (notas de prueba, sin red)" : ""}…`);
  const resumen = await correrRecoleccion(db, { lector, clasificador, retirarLineas: !dePrueba });
  console.log(`\n${textoDelResumen(resumen, { comoConectar })}`);
}

main().catch((e) => {
  console.error(`\n✗ ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
