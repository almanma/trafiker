/**
 * Pruebas del criterio de selección. Cada bloque sigue un requisito de la spec
 * `openspec/specs/criterio-seleccion/spec.md`. Se corren con `npm test`.
 */
import { describe, expect, it } from "vitest";
import { contieneFrase, enTusMedios, evaluar, mediosDelRadar, normalizar, seleccionar, territorioDesdeTexto, textoEntrada, TERRITORIO_NACIONAL, type NotaComun, type RadarCriterio } from "./criterio";

/* ───────── Datos de prueba ───────── */

let n = 0;
/** Una nota mínima: sin nombres, actores ni palabras clave, salvo lo que se le pase. */
function nota(parcial: Partial<NotaComun> = {}): NotaComun {
  n += 1;
  return {
    id: `nota-${n}`,
    titular: "Titular sin coincidencias",
    resumen: "Resumen sin coincidencias",
    tema: "Educación",
    territorioId: "valle",
    actores: [],
    articulos: [{ medioId: "medio-a", titular: "Titular del medio", hora: "08:00", intensidad: 1, url: "https://ejemplo.co/a" }],
    fecha: "2026-12-09",
    ...parcial,
  };
}

/** Un medio que cubre la nota. */
const articulo = (medioId: string, intensidad = 1, hora = "08:00") => ({ medioId, titular: "Titular del medio", hora, intensidad, url: `https://ejemplo.co/${medioId}` });

/** Radar de Bogotá de ejemplo. */
function radar(parcial: Partial<RadarCriterio> = {}): RadarCriterio {
  return {
    protagonista: "Andrea Rojas",
    otrosNombres: ["Andrea"],
    actores: ["Concejo de Bogotá", "Registraduría"],
    relaciones: { "Concejo de Bogotá": "entidad" },
    temas: ["Salud", "Movilidad"],
    claves: ["peajes", "metro"],
    territorioIds: ["bogota"],
    ...parcial,
  };
}

/* ───────── Una nota entra si coincide con el radar ───────── */

describe("Una nota entra si coincide con el radar", () => {
  it("una nota de otro territorio sin coincidencias no entra", () => {
    const antioquia = radar({ protagonista: "Carlos Pérez", otrosNombres: [], actores: [], claves: [], temas: ["Seguridad"], territorioIds: ["antioquia"] });
    expect(evaluar(nota({ tema: "Movilidad", territorioId: "bogota" }), antioquia)).toBeNull();
  });

  it("una nota de otro territorio entra por palabra clave", () => {
    const e = evaluar(nota({ titular: "Suben los peajes en la vía al mar", territorioId: "antioquia" }), radar());
    expect(e).not.toBeNull();
    expect(e!.motivos).toContainEqual({ tipo: "clave", texto: "peajes" });
  });

  it("seleccionar deja fuera las notas que no coinciden", () => {
    const dentro = nota({ titular: "Andrea Rojas visita el hospital" });
    const fuera = nota();
    expect(seleccionar([dentro, fuera], radar()).map((x) => x.nota.id)).toEqual([dentro.id]);
  });
});

/* ───────── Cómo se buscan los nombres y las palabras clave ───────── */

describe("Cómo se buscan los nombres y las palabras clave", () => {
  it("ignora tildes y mayúsculas", () => {
    expect(evaluar(nota({ titular: "Caos en BOGOTÁ por lluvias" }), radar({ claves: ["bogota"] }))).not.toBeNull();
  });

  it("busca solo palabras completas", () => {
    expect(evaluar(nota({ titular: "La metrópoli crece" }), radar({ protagonista: "", otrosNombres: [], actores: [], temas: [], claves: ["metro"] }))).toBeNull();
  });

  it("busca también en el resumen y en el titular de cada medio", () => {
    const r = radar({ protagonista: "", otrosNombres: [], actores: [], temas: [], claves: ["peajes"] });
    expect(evaluar(nota({ resumen: "Hablan de peajes" }), r)).not.toBeNull();
    expect(evaluar(nota({ articulos: [{ ...articulo("medio-b"), titular: "Debate por peajes" }] }), r)).not.toBeNull();
  });

  it("un actor coincide si está en la lista de actores de la nota, aunque el texto no lo nombre", () => {
    const e = evaluar(nota({ actores: [{ nombre: "Registraduría" }] }), radar());
    expect(e?.motivos).toContainEqual({ tipo: "actor", texto: "Registraduría", relacion: "seguimiento" });
  });

  it("una palabra clave con símbolos no rompe la búsqueda", () => {
    expect(() => evaluar(nota(), radar({ claves: ["(*+?[", "\\"] }))).not.toThrow();
    expect(contieneFrase(normalizar("costo del c++ y más"), "c++")).toBe(true);
  });

  it("una palabra clave vacía no hace entrar todo", () => {
    expect(evaluar(nota(), radar({ protagonista: "", otrosNombres: [], actores: [], temas: [], claves: ["", "   "] }))).toBeNull();
  });
});

/* ───────── Las notas nacionales valen para todo territorio ───────── */

describe("Las notas nacionales valen para todo territorio", () => {
  it("una reforma nacional de salud entra con nivel De agenda en un radar de Bogotá", () => {
    const e = evaluar(nota({ tema: "Salud", territorioId: "nacional" }), radar());
    expect(e?.nivel).toBe("agenda");
    expect(e?.motivos).toContainEqual({ tipo: "tema", texto: "Salud", nacional: true });
  });

  it("un tema de otro territorio no entra por tema", () => {
    expect(evaluar(nota({ tema: "Salud", territorioId: "antioquia" }), radar())).toBeNull();
  });

  it("un radar sin territorio (sin dato) no entra por tema, ni con notas nacionales", () => {
    expect(evaluar(nota({ tema: "Salud", territorioId: "nacional" }), radar({ territorioIds: [] }))).toBeNull();
  });
});

/* ───────── Nivel de incidencia en el candidato ───────── */

describe("Nivel de incidencia en el candidato", () => {
  it("gana el nivel más alto: protagonista más tema da Directa", () => {
    expect(evaluar(nota({ titular: "Andrea Rojas habla de salud", tema: "Salud", territorioId: "bogota" }), radar())?.nivel).toBe("directa");
  });

  it("uno de los otros nombres también da Directa", () => {
    const e = evaluar(nota({ titular: "Andrea responde al Concejo" }), radar());
    expect(e?.nivel).toBe("directa");
    expect(e?.motivos[0]).toEqual({ tipo: "nombre", texto: "Andrea" });
  });

  it("un actor de solo seguimiento fuera del territorio da Contexto", () => {
    expect(evaluar(nota({ titular: "La Registraduría abre inscripciones", territorioId: "antioquia" }), radar())?.nivel).toBe("contexto");
  });

  it("un actor del entorno da al menos Cercana", () => {
    expect(evaluar(nota({ titular: "El Concejo de Bogotá aprueba el cupo" }), radar())?.nivel).toBe("cercana");
  });

  it("solo una palabra clave da Contexto", () => {
    expect(evaluar(nota({ titular: "Nuevos peajes" }), radar())?.nivel).toBe("contexto");
  });

  it("los motivos van del más fuerte al más débil", () => {
    const e = evaluar(nota({ titular: "Andrea, el Concejo de Bogotá y la Registraduría discuten el metro", tema: "Movilidad", territorioId: "bogota" }), radar());
    expect(e?.motivos.map((m) => m.tipo)).toEqual(["nombre", "actor", "actor", "tema", "clave"]);
    expect(e?.motivos.slice(1, 3)).toEqual([
      { tipo: "actor", texto: "Concejo de Bogotá", relacion: "entidad" },
      { tipo: "actor", texto: "Registraduría", relacion: "seguimiento" },
    ]);
  });
});

/* ───────── Orden de las notas ───────── */

describe("Orden de las notas", () => {
  it("una Directa con 2 medios va antes que una De agenda con 9", () => {
    const directa = nota({ titular: "Andrea Rojas en el barrio", articulos: [articulo("a"), articulo("b")] });
    const agenda = nota({ tema: "Salud", territorioId: "bogota", articulos: Array.from({ length: 9 }, (_, i) => articulo(`m${i}`)) });
    expect(seleccionar([agenda, directa], radar()).map((x) => x.nota.id)).toEqual([directa.id, agenda.id]);
  });

  it("en el mismo nivel, más medios distintos va primero", () => {
    const tres = nota({ titular: "El Concejo de Bogotá sesiona", articulos: ["a", "b", "c"].map((m) => articulo(m)) });
    const cinco = nota({ titular: "El Concejo de Bogotá vota", articulos: ["a", "b", "c", "d", "e"].map((m) => articulo(m)) });
    expect(seleccionar([tres, cinco], radar()).map((x) => x.nota.id)).toEqual([cinco.id, tres.id]);
  });

  it("con los mismos medios, más despliegue va primero; con el mismo despliegue, la más reciente", () => {
    const poco = nota({ titular: "Más peajes", articulos: [articulo("a", 1, "09:00")] });
    const mucho = nota({ titular: "Más peajes", articulos: [articulo("a", 3, "07:00")] });
    const tarde = nota({ titular: "Más peajes", articulos: [articulo("a", 1, "18:00")] });
    expect(seleccionar([poco, mucho, tarde], radar()).map((x) => x.nota.id)).toEqual([mucho.id, tarde.id, poco.id]);
  });

  it("prensa y redes no se mezclan en un mismo orden: en el mismo nivel, prensa primero", () => {
    const redes = nota({ titular: "Peajes en redes", canal: "redes", articulos: ["a", "b", "c", "d"].map((m) => articulo(m)) });
    const prensa = nota({ titular: "Peajes en prensa", canal: "prensa" });
    expect(seleccionar([redes, prensa], radar()).map((x) => x.nota.id)).toEqual([prensa.id, redes.id]);
  });
});

/* ───────── Prioridad de los medios del radar ───────── */

describe("Prioridad de los medios del radar", () => {
  const conElTiempo = radar({ lecturas: ["el-tiempo:prensa"] });

  it("en el mismo nivel, la que cubrió un medio del radar va antes, aunque tenga menos medios", () => {
    const cinco = nota({ titular: "El Concejo de Bogotá vota", articulos: ["a", "b", "c", "d", "e"].map((m) => articulo(m)) });
    const dos = nota({ titular: "El Concejo de Bogotá sesiona", articulos: [articulo("el-tiempo"), articulo("b")] });
    expect(seleccionar([cinco, dos], conElTiempo).map((x) => x.nota.id)).toEqual([dos.id, cinco.id]);
  });

  it("el nivel pesa más que los medios del radar", () => {
    const directa = nota({ titular: "Andrea Rojas en el barrio", articulos: [articulo("a")] });
    const agenda = nota({ tema: "Salud", territorioId: "bogota", articulos: [articulo("el-tiempo")] });
    expect(seleccionar([agenda, directa], conElTiempo).map((x) => x.nota.id)).toEqual([directa.id, agenda.id]);
  });

  it("los medios del radar no filtran: entran las mismas notas", () => {
    const notas = [
      nota({ titular: "Más peajes", articulos: [articulo("a")] }),
      nota({ titular: "El metro avanza", articulos: [articulo("el-tiempo")] }),
      nota({ titular: "Sin coincidencias" }),
    ];
    const sin = seleccionar(notas, radar()).map((x) => x.nota.id).sort();
    const con = seleccionar(notas, conElTiempo).map((x) => x.nota.id).sort();
    expect(con).toEqual(sin);
    expect(con).toHaveLength(2);
  });

  it("cuenta cualquier canal: seguir a Noticias Uno por YouTube también da prioridad", () => {
    const otra = nota({ titular: "Más peajes", articulos: ["a", "b", "c"].map((m) => articulo(m)) });
    const deNoticiasUno = nota({ titular: "Más peajes", articulos: [articulo("noticias-uno")] });
    const porYoutube = radar({ lecturas: ["noticias-uno:youtube"] });
    expect(seleccionar([otra, deNoticiasUno], porYoutube).map((x) => x.nota.id)).toEqual([deNoticiasUno.id, otra.id]);
  });

  it("sin medios en el radar, el orden es el de siempre", () => {
    const tres = nota({ titular: "El Concejo de Bogotá sesiona", articulos: ["a", "b", "c"].map((m) => articulo(m)) });
    const cinco = nota({ titular: "El Concejo de Bogotá vota", articulos: ["a", "b", "c", "d", "e"].map((m) => articulo(m)) });
    expect(seleccionar([tres, cinco], radar({ lecturas: [] })).map((x) => x.nota.id)).toEqual([cinco.id, tres.id]);
  });
});

/* ───────── Marca «En tus medios» ───────── */

describe("Marca «En tus medios»", () => {
  it("nombra los medios del radar que cubrieron la nota, sin repetir", () => {
    const n1 = nota({ articulos: [articulo("caracol"), articulo("el-tiempo"), articulo("el-tiempo", 2, "10:00")] });
    expect(enTusMedios(n1, mediosDelRadar(["el-tiempo:prensa", "la-silla-vacia:prensa"]))).toEqual(["el-tiempo"]);
  });

  it("un medio seguido por YouTube cuenta", () => {
    expect(enTusMedios(nota({ articulos: [articulo("noticias-uno")] }), mediosDelRadar(["noticias-uno:youtube"]))).toEqual(["noticias-uno"]);
  });

  it("sin medios del radar en la nota, no hay marca", () => {
    expect(enTusMedios(nota({ articulos: [articulo("caracol")] }), mediosDelRadar(["el-tiempo:prensa"]))).toEqual([]);
  });
});

/* ───────── «Entró por…» en cada nota ───────── */

describe("«Entró por…» en cada nota", () => {
  const conClave = () => evaluar(nota({ titular: "Obras del metro" }), radar())!;

  it("el administrador ve la palabra clave", () => {
    expect(textoEntrada(conClave().motivos, "admin")).toBe("Entró por: palabra clave «metro»");
  });

  it("el usuario no ve la palabra clave", () => {
    const t = textoEntrada(conClave().motivos, "usuario");
    expect(t).toBe("Coincide con una palabra clave del radar");
    expect(t).not.toContain("metro");
  });

  it("se ve qué otro nombre coincidió", () => {
    expect(textoEntrada(evaluar(nota({ titular: "Andrea en Kennedy" }), radar())!.motivos, "admin")).toContain("el nombre «Andrea»");
  });

  it("el usuario ve el actor sin su relación; el administrador, con ella", () => {
    const motivos = evaluar(nota({ titular: "El Concejo de Bogotá aprueba" }), radar())!.motivos;
    expect(textoEntrada(motivos, "admin")).toBe("Entró por: Concejo de Bogotá (entidad o cargo)");
    expect(textoEntrada(motivos, "usuario")).toBe("Entró por: Concejo de Bogotá");
  });

  it("con otros motivos y palabras clave, el usuario ve la mención sin el texto de ninguna", () => {
    const motivos = evaluar(nota({ titular: "Andrea y los peajes del metro" }), radar())!.motivos;
    const t = textoEntrada(motivos, "usuario");
    expect(t).toBe("Entró por: el nombre «Andrea» · coincide con una palabra clave del radar");
    expect(t).not.toMatch(/peajes|metro/);
  });

  it("la versión de usuario nunca contiene el texto de una palabra clave", () => {
    const claves = ["peajes", "metro", "valorización", "cupo de endeudamiento"];
    const r = radar({ claves });
    for (const clave of claves) {
      const e = evaluar(nota({ titular: `Andrea habla de ${clave}`, tema: "Salud", territorioId: "nacional" }), r)!;
      expect(normalizar(textoEntrada(e.motivos, "usuario"))).not.toContain(normalizar(clave));
    }
  });
});

/* ───────── Territorio de radares viejos ───────── */

describe("Territorio desde texto", () => {
  it("«Todo el territorio nacional» da todos los departamentos", () => {
    expect(territorioDesdeTexto(TERRITORIO_NACIONAL)).toContain("bogota");
    expect(territorioDesdeTexto(TERRITORIO_NACIONAL).length).toBeGreaterThan(30);
  });

  it("nombres separados por comas dan sus códigos, sin repetir", () => {
    expect(territorioDesdeTexto("Bogotá D. C., Antioquia, antioquia")).toEqual(["bogota", "antioquia"]);
  });

  it("si una parte no coincide, queda sin dato", () => {
    expect(territorioDesdeTexto("Bogotá D. C., Gotham")).toEqual([]);
  });
});

describe("calcularEntradas (lo que guarda el servidor)", () => {
  it("trae las mismas notas y niveles que seleccionar, con el texto de usuario ya escrito", async () => {
    const { calcularEntradas, seleccionar } = await import("./criterio");
    const { notasSemana } = await import("@/mocks/semana");
    const { radarEjemplo } = await import("@/mocks/radar");
    const entradas = calcularEntradas(notasSemana, radarEjemplo);
    expect(entradas.map((e) => [e.notaId, e.nivel])).toEqual(seleccionar(notasSemana, radarEjemplo).map((x) => [x.nota.id, x.evaluacion.nivel]));
    for (const e of entradas) for (const clave of radarEjemplo.claves.filter((c) => c === "comercio")) expect(e.entroPorUsuario).not.toContain(clave);
  });
});
