import { describe, expect, it } from "vitest";
import type { MedioIdentidad } from "@/datos/tipos";
import { buscadorDeMedios, mediosPorLinea } from "./medios";

const semana: MedioIdentidad = { id: "semana", nombre: "Semana", inicial: "SE", tipo: "RSS", region: "Nacional", alcance: "nacional", linea: "derecha", lineaEjemplo: true };

describe("medios", () => {
  it("el buscador devuelve el medio de la lista", () => {
    expect(buscadorDeMedios([semana])("semana")).toBe(semana);
  });

  it("un medio que no está muestra su código y la línea «a validar», nunca un vacío", () => {
    const m = buscadorDeMedios([semana])("medio-nuevo");
    expect(m.nombre).toBe("medio-nuevo");
    expect(m.linea).toBe("a-validar");
    expect(m.lineaEjemplo).toBe(false);
  });

  it("agrupa por línea en el orden de siempre", () => {
    expect(mediosPorLinea([semana]).map((g) => [g.id, g.medios.length])).toEqual([["izquierda", 0], ["centro", 0], ["derecha", 1], ["a-validar", 0]]);
  });
});
