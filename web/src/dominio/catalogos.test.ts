/**
 * Los catálogos fijos viven en dos lugares: en el código (web/src) y en las
 * migraciones de la base (supabase/migrations). Esta prueba falla si se
 * separan: por ejemplo, si `catalogo.ts` suma una función y nadie agrega su
 * fila a `view_elements` con una migración nueva.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogo } from "@/components/shell/catalogo";
import { gruposTemas } from "@/app/onboarding/opciones";
import { slugTema } from "./temas";
import { departamentos } from "./territorios";

type Valor = string | number | boolean | null;
const MIGRACIONES = join(__dirname, "../../../supabase/migrations");

/** Lee un valor de SQL: 'texto' (con '' como comilla), null, true, false o un número. */
function leerValor(s: string, i: number): [Valor, number] {
  if (s[i] === "'") {
    let texto = "";
    let j = i + 1;
    while (j < s.length) {
      if (s[j] === "'" && s[j + 1] === "'") {
        texto += "'";
        j += 2;
      } else if (s[j] === "'") return [texto, j + 1];
      else texto += s[j++];
    }
    throw new Error("Texto sin cerrar en una migración");
  }
  const m = /^[^,)\s]+/.exec(s.slice(i))!;
  const crudo = m[0];
  const valor = crudo === "null" ? null : crudo === "true" ? true : crudo === "false" ? false : Number(crudo);
  return [valor, i + crudo.length];
}

/** Todas las filas de los `insert into public.<tabla> (...) values (...), (...);` de todas las migraciones. */
function filas(tabla: string): Record<string, Valor>[] {
  const resultado: Record<string, Valor>[] = [];
  for (const archivo of readdirSync(MIGRACIONES).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(join(MIGRACIONES, archivo), "utf8");
    const patron = new RegExp(`insert into public\\.${tabla} \\(([^)]*)\\) values`, "g");
    for (let m = patron.exec(sql); m; m = patron.exec(sql)) {
      const columnas = m[1].split(",").map((c) => c.trim());
      let i = m.index + m[0].length;
      for (;;) {
        while (/\s/.test(sql[i])) i++;
        if (sql[i] !== "(") break;
        i++;
        const fila: Record<string, Valor> = {};
        for (const columna of columnas) {
          while (/[\s,]/.test(sql[i])) i++;
          [fila[columna], i] = leerValor(sql, i);
        }
        while (sql[i] !== ")") i++;
        resultado.push(fila);
        i++;
        while (/\s/.test(sql[i])) i++;
        if (sql[i] === ",") i++;
        else break;
      }
    }
  }
  return resultado;
}

describe("Catálogos de la base iguales a los del código", () => {
  it("territories tiene los mismos departamentos que dominio/territorios.ts, más «nacional»", () => {
    const enBase = filas("territories");
    const esperado = [
      ...departamentos.map((d) => ({ id: d.id, nombre: d.nombre, abreviatura: d.abr, tipo: "departamento" })),
      { id: "nacional", nombre: "Nacional", abreviatura: null, tipo: "nacional" },
    ];
    expect(enBase).toEqual(esperado);
  });

  it("view_elements tiene las mismas secciones, funciones y bloques que catalogo.ts", () => {
    const enBase = filas("view_elements");
    const esperado = catalogo.flatMap((s, i) => [
      { id: s.id, tipo: "seccion", seccion_id: null, nombre: s.nombre, ayuda: null, es_vista: true, orden: i + 1 },
      ...s.funciones.map((f, j) => ({ id: f.id, tipo: s.id === "/hoy" ? "bloque_hoy" : "funcion", seccion_id: s.id, nombre: f.nombre, ayuda: f.ayuda ?? null, es_vista: f.vista, orden: j + 1 })),
    ]);
    expect(enBase).toEqual(esperado);
  });

  it("topics tiene los mismos temas que el asistente (gruposTemas), con su grupo", () => {
    const enBase = filas("topics");
    const esperado = gruposTemas.flatMap((g) => g.temas.map((t) => ({ slug: slugTema(t), nombre: t, grupo: g.grupo })));
    expect(enBase).toEqual(esperado);
    expect(new Set(enBase.map((t) => t.slug)).size).toBe(enBase.length);
  });
});
