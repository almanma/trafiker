import { describe, expect, it } from "vitest";
import type { PropuestaIA } from "@/recoleccion/clasificador";
import { agruparPorTitular } from "@/recoleccion/clasificador-prueba";
import { fechaColombia, recortarAlCupo, slugHecho, validarLote, type ContextoLote, type NotaDelLote } from "./clasificacion";

const nota = (id: string, medio: string, titular: string, extracto: string | null, publicado = "2026-12-16T13:00:00Z"): NotaDelLote => ({
  id,
  articulo: `00000000-0000-4000-8000-0000000000${id.slice(1).padStart(2, "0")}`,
  medio,
  url: `https://medio.example/${id}`,
  titular,
  extracto,
  publicado,
});

const notas = [
  nota("n1", "El Tiempo", "El Concejo aplaza el cupo de endeudamiento", "El cupo solicitado es de 2,3 billones de pesos, dijo Carlos Fernando Galán.", "2026-12-16T14:00:00Z"),
  nota("n2", "Caracol", "Otra vez se aplaza el cupo", "La votación en el Concejo de Bogotá quedó para el martes.", "2026-12-16T12:00:00Z"),
];

const ctx = (extra: Partial<ContextoLote> = {}): ContextoLote => ({
  notas,
  hechos: { h1: "11111111-1111-4111-8111-111111111111" },
  temas: { Movilidad: "tema-movilidad", Hacienda: "tema-hacienda" },
  territorios: { "Bogotá D. C.": "bogota", bogota: "bogota", Antioquia: "antioquia" },
  ...extra,
});

const unHecho = (h: Partial<PropuestaIA["hechos"][number]> = {}): PropuestaIA => ({
  hechos: [{ ref: "nuevo-1", tema: "Hacienda", territorio: "Bogotá D. C.", actores: [], datos: [], ...h }],
  notas: [
    { nota: "n1", hecho: "nuevo-1", tono: "neutral" },
    { nota: "n2", hecho: "nuevo-1", tono: "contra" },
  ],
});

describe("validarLote: tema y territorio solo de los catálogos", () => {
  it("un tema del catálogo se guarda con su id, sin importar tildes ni mayúsculas", () => {
    const lote = validarLote(unHecho({ tema: "hacienda", territorio: "bogota d. c." }), ctx());
    expect([lote.nuevos[0].topic_id, lote.nuevos[0].territory_id]).toEqual(["tema-hacienda", "bogota"]);
  });

  it("tema fuera del catálogo: el hecho queda sin tema", () => {
    const lote = validarLote(unHecho({ tema: "Movilidad urbana sostenible" }), ctx());
    expect(lote.nuevos[0].topic_id).toBeNull();
    expect(lote.descartes.temas).toBe(1);
  });

  it("territorio fuera del catálogo: el hecho queda sin territorio", () => {
    const lote = validarLote(unHecho({ territorio: "Sabana de Bogotá" }), ctx());
    expect(lote.nuevos[0].territory_id).toBeNull();
    expect(lote.descartes.territorios).toBe(1);
  });

  it("si la IA no está segura y no propone territorio, queda vacío sin contar como descarte", () => {
    const lote = validarLote(unHecho({ territorio: null }), ctx());
    expect(lote.nuevos[0].territory_id).toBeNull();
    expect(lote.descartes.territorios).toBe(0);
  });
});

describe("validarLote: actores y datos escritos en las notas", () => {
  it("un actor que no aparece en el titular ni en el extracto no se guarda", () => {
    const lote = validarLote(unHecho({ actores: ["Carlos Fernando Galán", "Ministro de Hacienda"] }), ctx());
    expect(lote.nuevos[0].actores).toEqual([{ nombre: "Carlos Fernando Galán", menciones: 1 }]);
    expect(lote.descartes.actores).toBe(1);
  });

  it("un actor se reconoce sin tildes ni mayúsculas, y cuenta en cuántas notas aparece", () => {
    const lote = validarLote(unHecho({ actores: ["concejo"] }), ctx());
    expect(lote.nuevos[0].actores).toEqual([{ nombre: "concejo", menciones: 2 }]);
  });

  it("un actor no se encuentra dentro de otra palabra", () => {
    const lote = validarLote(unHecho({ actores: ["Petro"] }), ctx({ notas: [nota("n1", "El Tiempo", "Debate sobre la empresa Petrolera", null)] }));
    expect(lote.nuevos[0].actores).toEqual([]);
  });

  it("un dato que aparece tal cual se guarda con el medio y el enlace de esa nota", () => {
    const lote = validarLote(unHecho({ datos: ["el cupo solicitado es de 2,3 billones de pesos"] }), ctx());
    expect(lote.nuevos[0].datos).toEqual([
      { dato: "el cupo solicitado es de 2,3 billones de pesos", fuente: "El Tiempo", url: "https://medio.example/n1" },
    ]);
  });

  it("un dato con una cifra que no está en las notas no se guarda", () => {
    const lote = validarLote(unHecho({ datos: ["el cupo solicitado es de 3,2 billones de pesos"] }), ctx());
    expect(lote.nuevos[0].datos).toEqual([]);
    expect(lote.descartes.datos).toBe(1);
  });
});

describe("validarLote: el texto del hecho sale de las notas, no de la IA", () => {
  it("el titular y el resumen de un hecho nuevo son los de su primera nota", () => {
    const lote = validarLote(unHecho(), ctx());
    expect(lote.nuevos[0].titular).toBe("Otra vez se aplaza el cupo");
    expect(lote.nuevos[0].resumen).toBe("La votación en el Concejo de Bogotá quedó para el martes.");
  });

  it("si la primera nota no trae extracto, el resumen es el de la siguiente que sí lo trae", () => {
    const sinExtracto = [nota("n1", "Semana", "Titular", null, "2026-12-16T10:00:00Z"), nota("n2", "Caracol", "Otro", "Extracto de Caracol.")];
    const lote = validarLote(unHecho(), ctx({ notas: sinExtracto }));
    expect(lote.nuevos[0].resumen).toBe("Extracto de Caracol.");
  });

  it("la fecha del hecho es la de Colombia de su primera nota", () => {
    const tarde = [nota("n1", "Semana", "Titular", null, "2026-12-17T03:30:00Z")];
    expect(validarLote({ hechos: [], notas: [{ nota: "n1", hecho: "nuevo-1", tono: null }] }, ctx({ notas: tarde })).nuevos[0].fecha).toBe("2026-12-16");
    expect(fechaColombia("2026-12-17T05:00:00Z")).toBe("2026-12-17");
  });

  it("cada nota lleva su tono, y uno que no existe queda vacío", () => {
    const propuesta = unHecho();
    propuesta.notas[1].tono = "furioso" as never;
    const tonos = Object.fromEntries(validarLote(propuesta, ctx()).notas.map((x) => [x.articulo, x.tono]));
    expect([tonos[notas[0].articulo], tonos[notas[1].articulo]]).toEqual(["neutral", null]);
  });
});

describe("validarLote: a qué hecho va cada nota", () => {
  it("una nota que se suma a un hecho enviado va con el id de ese hecho en la base", () => {
    const propuesta: PropuestaIA = {
      hechos: [{ ref: "h1", tema: null, territorio: null, actores: ["Concejo de Bogotá"], datos: [] }],
      notas: [{ nota: "n2", hecho: "h1", tono: "neutral" }],
    };
    const lote = validarLote(propuesta, ctx({ notas: [notas[1]] }));
    expect(lote.nuevos).toEqual([]);
    expect(lote.notas).toEqual([{ articulo: notas[1].articulo, hecho: "11111111-1111-4111-8111-111111111111", tono: "neutral" }]);
    expect(lote.existentes).toEqual([{ hecho: "11111111-1111-4111-8111-111111111111", actores: [{ nombre: "Concejo de Bogotá", menciones: 1 }], datos: [] }]);
  });

  it("un id de hecho que no se le envió a la IA se trata como un hecho nuevo", () => {
    const propuesta: PropuestaIA = { hechos: [], notas: [{ nota: "n1", hecho: "h9", tono: null }, { nota: "n2", hecho: "h9", tono: null }] };
    const lote = validarLote(propuesta, ctx());
    expect(lote.nuevos).toHaveLength(1);
    expect(lote.notas.every((x) => x.clave === "nuevo-1" && !x.hecho)).toBe(true);
  });

  it("una nota que la IA no ubicó queda como su propio hecho, y una nota repetida cuenta una vez", () => {
    const propuesta: PropuestaIA = { hechos: [], notas: [{ nota: "n1", hecho: "nuevo-1", tono: null }, { nota: "n1", hecho: "nuevo-2", tono: null }, { nota: "n7", hecho: "nuevo-1", tono: null }] };
    const lote = validarLote(propuesta, ctx());
    expect(lote.nuevos).toHaveLength(2);
    expect(lote.notas.map((x) => x.articulo).sort()).toEqual(notas.map((x) => x.articulo).sort());
  });

  it("el slug es legible y único por nota", () => {
    expect(slugHecho("¿El Concejo aplaza el cupo?", "abcd1234-0000-4000-8000-000000000000")).toBe("el-concejo-aplaza-el-cupo-abcd1234");
  });
});

describe("Tope diario: recortar al cupo", () => {
  it("deja solo los hechos nuevos que caben, y las notas de los otros quedan fuera", () => {
    const propuesta: PropuestaIA = { hechos: [], notas: [{ nota: "n1", hecho: "nuevo-1", tono: null }, { nota: "n2", hecho: "nuevo-2", tono: null }] };
    const { lote, fuera } = recortarAlCupo(validarLote(propuesta, ctx()), 1);
    expect(lote.nuevos).toHaveLength(1);
    expect(lote.notas).toHaveLength(1);
    expect(fuera).toHaveLength(1);
  });
});

describe("Clasificador de prueba", () => {
  it("junta las notas con el mismo comienzo de titular y las suma a un hecho enviado que empieza igual", () => {
    const propuesta = agruparPorTitular({
      notas: [
        { id: "n1", medio: "A", titular: "El Concejo aplaza el cupo hoy", extracto: null, fecha: "2026-12-16" },
        { id: "n2", medio: "B", titular: "El concejo aplaza el cupo otra vez", extracto: null, fecha: "2026-12-16" },
        { id: "n3", medio: "C", titular: "Paro camionero en la vía", extracto: null, fecha: "2026-12-16" },
      ],
      hechos: [{ id: "h1", titular: "Paro camionero en la vía al Llano", tema: null }],
      temas: [],
      territorios: [],
    });
    expect(propuesta.notas.map((x) => x.hecho)).toEqual(["nuevo-1", "nuevo-1", "h1"]);
  });
});
