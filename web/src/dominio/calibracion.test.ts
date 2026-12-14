/**
 * Pruebas de la calibración del criterio. Siguen los escenarios de la spec
 * `openspec/specs/calibracion-criterio/spec.md`. Se corren con `npm test`.
 */
import { describe, expect, it } from "vitest";
import { aplicarAjuste, esAjuste, medir, MIN_MARCAS_TOTAL, proporcion, simular, sugerir, type Marcas, type ValorMarca } from "./calibracion";
import { textoEntrada, type NotaComun, type RadarCriterio } from "./criterio";

/* ───────── Datos de prueba ───────── */

let n = 0;
function nota(parcial: Partial<NotaComun> = {}): NotaComun {
  n += 1;
  return {
    id: `nota-${n}`,
    titular: `Nota ${n} sin coincidencias`,
    resumen: "",
    tema: "Educación",
    territorioId: "valle",
    actores: [],
    articulos: [{ medioId: "medio-a", titular: "Titular del medio", hora: "08:00", intensidad: 1, url: `https://ejemplo.co/${n}` }],
    fecha: "2026-12-09",
    ...parcial,
  };
}

function radar(parcial: Partial<RadarCriterio> = {}): RadarCriterio {
  return {
    protagonista: "Andrea Rojas",
    otrosNombres: [],
    actores: ["Registraduría"],
    relaciones: {},
    temas: ["Movilidad"],
    claves: ["peajes", "comercio"],
    territorioIds: ["bogota"],
    ...parcial,
  };
}

/** Marcas a partir de pares [nota, valor]. */
const marcar = (...pares: [NotaComun, ValorMarca][]): Marcas => Object.fromEntries(pares.map(([x, marca]) => [x.id, { marca, por: "prueba", fecha: "2026-12-09T10:00:00Z" }]));

/** Varias notas que entran por la palabra clave «peajes». */
const conPeajes = (k: number) => Array.from({ length: k }, () => nota({ titular: `Debate por peajes ${++n}` }));

/* ───────── Precisión y exhaustividad ───────── */

describe("Precisión y exhaustividad", () => {
  it("8 de 10 y 8 de 10: 10 marcadas dentro (8 importan) y 2 «importa» fuera", () => {
    const dentro = conPeajes(10);
    const fuera = [nota(), nota()];
    const marcas = marcar(...dentro.map((x, i): [NotaComun, ValorMarca] => [x, i < 8 ? "importa" : "no"]), ...fuera.map((x): [NotaComun, ValorMarca] => [x, "importa"]));
    const m = medir([...dentro, ...fuera], radar(), marcas);
    expect(m.precision).toEqual({ si: 8, total: 10 });
    expect(m.exhaustividad).toEqual({ si: 8, total: 10 });
    expect(proporcion(m.precision)).toBeCloseTo(0.8);
  });

  it("sin marcas, las cifras quedan «sin dato»", () => {
    const m = medir(conPeajes(3), radar(), {});
    expect(m.precision.total).toBe(0);
    expect(m.exhaustividad.total).toBe(0);
    expect(proporcion(m.precision)).toBeNull();
    expect(m.marcadas).toBe(0);
  });

  it("las saltadas y las marcas de notas que ya no existen no cuentan", () => {
    const [a, b] = conPeajes(2);
    const fantasma = nota();
    const m = medir([a, b], radar(), marcar([a, "saltar"], [b, "importa"], [fantasma, "importa"]));
    expect(m.precision).toEqual({ si: 1, total: 1 });
    expect(m.exhaustividad).toEqual({ si: 1, total: 1 });
    expect(m.marcadas).toBe(1);
  });

  it("las cifras siguen al criterio: quitar una palabra clave recalcula con las mismas marcas", () => {
    const [a, b] = conPeajes(2);
    const marcas = marcar([a, "importa"], [b, "no"]);
    const antes = medir([a, b], radar(), marcas);
    const despues = medir([a, b], aplicarAjuste(radar(), { tipo: "quitarClave", clave: "peajes" }), marcas);
    expect(antes.precision).toEqual({ si: 1, total: 2 });
    expect(despues.precision).toEqual({ si: 0, total: 0 });
    expect(despues.exhaustividad).toEqual({ si: 0, total: 1 });
  });
});

/* ───────── Precisión por nivel y aviso de pocas marcas ───────── */

describe("Precisión por nivel", () => {
  it("6 marcadas de nivel Contexto, 2 importan: «2 de 6»", () => {
    const contexto = conPeajes(6);
    const m = medir(contexto, radar(), marcar(...contexto.map((x, i): [NotaComun, ValorMarca] => [x, i < 2 ? "importa" : "no"])));
    expect(m.porNivel.contexto).toEqual({ si: 2, total: 6 });
    expect(m.porNivel.directa).toEqual({ si: 0, total: 0 });
  });

  it("8 marcas está por debajo del mínimo para una cifra fuerte", () => {
    const notas = conPeajes(8);
    const m = medir(notas, radar(), marcar(...notas.map((x): [NotaComun, ValorMarca] => [x, "importa"])));
    expect(m.marcadas).toBe(8);
    expect(m.marcadas).toBeLessThan(MIN_MARCAS_TOTAL);
  });
});

/* ───────── Se colaron y se perdieron ───────── */

describe("Notas que se colaron y notas que se perdieron", () => {
  it("una nota que entró solo por «comercio» y no importa se coló, con su «Entró por…»", () => {
    const colada = nota({ titular: "Feria de comercio en Cali" });
    const m = medir([colada], radar(), marcar([colada, "no"]));
    expect(m.colaron.map((e) => e.nota.id)).toEqual([colada.id]);
    expect(textoEntrada(m.colaron[0].evaluacion.motivos, "admin")).toBe("Entró por: palabra clave «comercio»");
  });

  it("una nota fuera marcada «importa» se perdió", () => {
    const perdida = nota();
    expect(medir([perdida], radar(), marcar([perdida, "importa"])).perdieron).toEqual([perdida]);
  });
});

/* ───────── Ajustes ───────── */

describe("Aplicar un ajuste", () => {
  it("no modifica el radar original y el nuevo trae el cambio", () => {
    const original = radar({ relaciones: { Registraduría: "entidad" } });
    const copia = structuredClone(original);
    const sinClave = aplicarAjuste(original, { tipo: "quitarClave", clave: "Comercio" });
    const conRelacion = aplicarAjuste(original, { tipo: "relacion", actor: "Registraduría", relacion: "seguimiento" });
    const conActor = aplicarAjuste(original, { tipo: "agregarActor", actor: "Metro de Bogotá" });
    expect(original).toEqual(copia);
    expect(sinClave.claves).toEqual(["peajes"]);
    expect(conRelacion.relaciones).toEqual({});
    expect(conActor.actores).toEqual(["Registraduría", "Metro de Bogotá"]);
  });

  it("agregar un actor que ya está no lo repite", () => {
    expect(aplicarAjuste(radar(), { tipo: "agregarActor", actor: "registraduria" }).actores).toEqual(["Registraduría"]);
  });

  it("«Probar» muestra antes, después y las notas que salen, sin cambiar el radar", () => {
    const coladas = [nota({ titular: "Comercio uno" }), nota({ titular: "Comercio dos" })];
    const r = radar();
    const s = simular(coladas, r, marcar(...coladas.map((x): [NotaComun, ValorMarca] => [x, "no"])), { tipo: "quitarClave", clave: "comercio" });
    expect(s.antes.precision).toEqual({ si: 0, total: 2 });
    expect(s.despues.precision).toEqual({ si: 0, total: 0 });
    expect(s.salen.map((x) => x.id)).toEqual(coladas.map((x) => x.id));
    expect(r.claves).toContain("comercio");
  });
});

/* ───────── Sugerencias ───────── */

describe("Sugerencias de ajuste", () => {
  it("sugiere quitar «comercio» si sacaría 3 «no importa» y ninguna «importa»", () => {
    const coladas = [1, 2, 3].map((i) => nota({ titular: `Comercio ${i}` }));
    const buena = nota({ titular: "Peajes de la calle 80" });
    const s = sugerir([...coladas, buena], radar(), marcar(...coladas.map((x): [NotaComun, ValorMarca] => [x, "no"]), [buena, "importa"]));
    const quitar = s.find((x) => x.tipo === "quitarClave");
    expect(quitar).toMatchObject({ tipo: "quitarClave", clave: "comercio", salenNo: 3, salenImporta: 0 });
    expect(s.some((x) => x.tipo === "quitarClave" && x.clave === "peajes")).toBe(false);
  });

  it("no sugiere quitar una palabra clave por una sola nota", () => {
    const colada = nota({ titular: "Comercio" });
    expect(sugerir([colada], radar(), marcar([colada, "no"])).some((x) => x.tipo === "quitarClave")).toBe(false);
  });

  it("sugiere darle relación a un actor de solo seguimiento que está en 2 notas que importan", () => {
    const notas = [nota({ titular: "La Registraduría habla" }), nota({ titular: "La Registraduría responde" })];
    const s = sugerir(notas, radar(), marcar(...notas.map((x): [NotaComun, ValorMarca] => [x, "importa"])));
    const dar = s.find((x) => x.tipo === "darRelacion");
    expect(dar).toMatchObject({ tipo: "darRelacion", actor: "Registraduría" });
    expect(dar && esAjuste(dar) ? dar.simulacion.cambianNivel.map((c) => c.despues) : []).toEqual(["cercana", "cercana"]);
  });

  it("sugiere agregar un actor que nombran 2 notas perdidas que importan, con el nombre tal cual", () => {
    const perdidas = [nota({ actores: [{ nombre: "Metro de Bogotá" }] }), nota({ actores: [{ nombre: "Metro de Bogotá" }] })];
    const s = sugerir(perdidas, radar(), marcar(...perdidas.map((x): [NotaComun, ValorMarca] => [x, "importa"])));
    expect(s.find((x) => x.tipo === "agregarActor")).toMatchObject({ actor: "Metro de Bogotá" });
  });

  it("nunca sugiere palabras clave nuevas", () => {
    const perdidas = [nota({ titular: "Tarifas de transporte" }), nota({ titular: "Tarifas de transporte" })];
    const s = sugerir(perdidas, radar(), marcar(...perdidas.map((x): [NotaComun, ValorMarca] => [x, "importa"])));
    /* Las notas no nombran actores ni palabras del radar: no hay de dónde sacar un ajuste, y no se inventa uno. */
    expect(s.filter(esAjuste)).toEqual([]);
  });
});

describe("Avisos que no se aplican", () => {
  it("una nota perdida de Movilidad en Antioquia, en un radar de Bogotá, da un aviso de territorio sin ajuste", () => {
    const perdida = nota({ tema: "Movilidad", territorioId: "antioquia" });
    const s = sugerir([perdida], radar(), marcar([perdida, "importa"]));
    const aviso = s.find((x) => x.tipo === "avisoTerritorio");
    expect(aviso).toBeDefined();
    expect(esAjuste(aviso!)).toBe(false);
  });

  it("los avisos van después de los ajustes", () => {
    const coladas = [1, 2].map((i) => nota({ titular: `Comercio ${i}` }));
    const perdida = nota({ tema: "Movilidad", territorioId: "antioquia" });
    const s = sugerir([...coladas, perdida], radar(), marcar(...coladas.map((x): [NotaComun, ValorMarca] => [x, "no"]), [perdida, "importa"]));
    expect(s.map((x) => x.tipo)).toEqual(["quitarClave", "avisoTerritorio"]);
  });
});
