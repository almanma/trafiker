import { describe, expect, it } from "vitest";
import { notasDeHoy } from "@/mocks/noticias";
import { radarEjemplo } from "@/mocks/radar";
import { seleccionar } from "./criterio";
import { notasDelRadar } from "./seleccion";

describe("notasDelRadar", () => {
  it("con mocks (sin entradas) aplica el criterio del radar activo", () => {
    const r = notasDelRadar(notasDeHoy, null, radarEjemplo);
    expect(r).toEqual(seleccionar(notasDeHoy, radarEjemplo));
    expect(r.length).toBeGreaterThan(0);
    expect(r.length).toBeLessThan(notasDeHoy.length);
  });

  it("con la base usa las entradas: su orden, su nivel y su «Entró por…», sin recalcular", () => {
    const [a, b, c] = notasDeHoy;
    const r = notasDelRadar([a, b, c], [
      { notaId: c.id, nivel: "directa", entroPor: "Menciona a tu protagonista" },
      { notaId: a.id, nivel: "contexto", entroPor: "Tema que sigues", motivos: [{ tipo: "tema", texto: "Movilidad", nacional: false }] },
    ], radarEjemplo);
    expect(r.map((x) => x.nota.id)).toEqual([c.id, a.id]);
    expect(r[0].evaluacion).toEqual({ nivel: "directa", motivos: [], textoUsuario: "Menciona a tu protagonista" });
    expect(r[1].evaluacion.motivos).toEqual([{ tipo: "tema", texto: "Movilidad", nacional: false }]);
  });

  it("con la base, una nota sin entrada no se muestra, y una entrada sin nota tampoco", () => {
    const [a, b] = notasDeHoy;
    const r = notasDelRadar([a, b], [{ notaId: "no-llego", nivel: "directa", entroPor: "x" }, { notaId: b.id, nivel: "agenda", entroPor: "y" }], radarEjemplo);
    expect(r.map((x) => x.nota.id)).toEqual([b.id]);
  });

  it("con la base y sin entradas, no muestra nada (no cae en el criterio)", () => {
    expect(notasDelRadar(notasDeHoy, [], radarEjemplo)).toEqual([]);
  });
});
