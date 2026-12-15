/**
 * Calibración del criterio de selección: mide qué tan bien elige notas el
 * criterio de un radar, comparándolo con las marcas de una persona («importa» /
 * «no importa»), y sugiere ajustes con su efecto calculado.
 *
 * Es lógica pura, sin interfaz: recibe notas, radar y marcas, y nunca cambia
 * nada afuera. Por eso «Probar» es la misma medición sobre un radar modificado
 * en memoria. Las marcas son parte PRIVADA del radar, como sus palabras clave.
 */

import { niveles, normalizar, seleccionar, type Nivel, type NotaComun, type NotaEvaluada, type RadarCriterio, type Relacion } from "./criterio";

/* ───────── Marcas ───────── */

export type ValorMarca = "importa" | "no" | "saltar";
export const valoresMarca: { id: ValorMarca; nombre: string }[] = [
  { id: "importa", nombre: "Importa" },
  { id: "no", nombre: "No importa" },
  { id: "saltar", nombre: "Saltar" },
];
export const esValorMarca = (x: unknown): x is ValorMarca => valoresMarca.some((v) => v.id === x);

export interface Marca {
  marca: ValorMarca;
  /** Quién marcó. Mientras no haya usuarios: «administración». */
  por: string;
  /** Fecha y hora ISO. */
  fecha: string;
}
/** Marcas de UN radar, por id de nota. */
export type Marcas = Record<string, Marca>;

/**
 * Orden de las notas de la semana en «Calibrar criterio», el mismo con las dos
 * fuentes: de la más reciente a la más antigua y, el mismo día, por código.
 */
export function ordenarSemana<T extends NotaComun>(notas: T[]): T[] {
  return [...notas].sort((a, b) => (a.fecha === b.fecha ? (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : a.fecha < b.fecha ? 1 : -1));
}

/** Con los datos de ejemplo no hay cuentas: toda marca la hace «administración», que es la responsable. */
export const QUIEN_MARCA_EJEMPLO = "administración";

/** Menos marcas que esto: la cifra es débil. */
export const MIN_MARCAS_TOTAL = 20;
export const MIN_MARCAS_NIVEL = 5;
/** Una sugerencia necesita al menos esta cantidad de notas: una sola es una anécdota. */
const MIN_NOTAS_SUGERENCIA = 2;

/* ───────── Medir ───────── */

/** «si de total». total = 0 se muestra como «sin dato». */
export interface Cifra {
  si: number;
  total: number;
}
export const proporcion = (c: Cifra): number | null => (c.total ? c.si / c.total : null);

export interface Medicion<T extends NotaComun = NotaComun> {
  /** De las marcadas que entraron, cuántas importan. */
  precision: Cifra;
  /** De las marcadas «importa», cuántas entraron. */
  exhaustividad: Cifra;
  /** Precisión de cada nivel. */
  porNivel: Record<Nivel, Cifra>;
  /** Notas marcadas «importa» o «no importa» (las saltadas no cuentan). */
  marcadas: number;
  dentro: NotaEvaluada<T>[];
  fuera: T[];
  /** Entraron y están marcadas «no importa». */
  colaron: NotaEvaluada<T>[];
  /** Quedaron fuera y están marcadas «importa». */
  perdieron: T[];
}

const juicio = (marcas: Marcas, id: string): "importa" | "no" | null => {
  const m = marcas[id]?.marca;
  return m === "importa" || m === "no" ? m : null;
};

/**
 * Cifras de la calibración. Solo cuentan las notas de `notas` marcadas
 * «importa» o «no importa»: las saltadas, las sin marcar y las marcas de notas
 * que ya no existen se ignoran.
 */
export function medir<T extends NotaComun>(notas: T[], radar: RadarCriterio, marcas: Marcas): Medicion<T> {
  const dentro = seleccionar(notas, radar);
  const idsDentro = new Set(dentro.map((e) => e.nota.id));
  const fuera = notas.filter((n) => !idsDentro.has(n.id));

  const porNivel = Object.fromEntries(niveles.map((n) => [n.id, { si: 0, total: 0 }])) as Record<Nivel, Cifra>;
  const precision: Cifra = { si: 0, total: 0 };
  const exhaustividad: Cifra = { si: 0, total: 0 };
  const colaron: NotaEvaluada<T>[] = [];
  const perdieron: T[] = [];

  for (const e of dentro) {
    const j = juicio(marcas, e.nota.id);
    if (!j) continue;
    precision.total++;
    porNivel[e.evaluacion.nivel].total++;
    if (j === "importa") {
      precision.si++;
      porNivel[e.evaluacion.nivel].si++;
      exhaustividad.total++;
      exhaustividad.si++;
    } else colaron.push(e);
  }
  for (const n of fuera) {
    if (juicio(marcas, n.id) !== "importa") continue;
    exhaustividad.total++;
    perdieron.push(n);
  }
  const marcadas = notas.filter((n) => juicio(marcas, n.id)).length;
  return { precision, exhaustividad, porNivel, marcadas, dentro, fuera, colaron, perdieron };
}

/* ───────── Ajustes ───────── */

export type Ajuste =
  | { tipo: "quitarClave"; clave: string }
  | { tipo: "relacion"; actor: string; relacion: Relacion }
  | { tipo: "agregarActor"; actor: string };

/**
 * Devuelve un radar NUEVO con el ajuste; el de entrada no se toca. Sirve igual
 * para simular («Probar») y para guardar («Aplicar»).
 */
export function aplicarAjuste<R extends RadarCriterio>(radar: R, ajuste: Ajuste): R {
  switch (ajuste.tipo) {
    case "quitarClave":
      return { ...radar, claves: radar.claves.filter((c) => normalizar(c) !== normalizar(ajuste.clave)) };
    case "relacion": {
      const relaciones = { ...radar.relaciones };
      if (ajuste.relacion === "seguimiento") delete relaciones[ajuste.actor];
      else relaciones[ajuste.actor] = ajuste.relacion;
      return { ...radar, relaciones };
    }
    case "agregarActor":
      if (radar.actores.some((a) => normalizar(a) === normalizar(ajuste.actor))) return { ...radar };
      return { ...radar, actores: [...radar.actores, ajuste.actor] };
  }
}

export interface Simulacion<T extends NotaComun = NotaComun> {
  antes: Medicion<T>;
  despues: Medicion<T>;
  /** Notas que entrarían al radar con el ajuste. */
  entran: T[];
  /** Notas que saldrían del radar con el ajuste. */
  salen: T[];
  /** Notas que siguen dentro pero cambian de nivel. */
  cambianNivel: { nota: T; antes: Nivel; despues: Nivel }[];
}

/** Efecto de un ajuste con las mismas marcas, sin cambiar el radar. */
export function simular<T extends NotaComun>(notas: T[], radar: RadarCriterio, marcas: Marcas, ajuste: Ajuste, antes = medir(notas, radar, marcas)): Simulacion<T> {
  const despues = medir(notas, aplicarAjuste(radar, ajuste), marcas);
  const nivelAntes = new Map(antes.dentro.map((e) => [e.nota.id, e.evaluacion.nivel]));
  const nivelDespues = new Map(despues.dentro.map((e) => [e.nota.id, e.evaluacion.nivel]));
  return {
    antes,
    despues,
    entran: despues.dentro.filter((e) => !nivelAntes.has(e.nota.id)).map((e) => e.nota),
    salen: antes.dentro.filter((e) => !nivelDespues.has(e.nota.id)).map((e) => e.nota),
    cambianNivel: despues.dentro
      .filter((e) => nivelAntes.has(e.nota.id) && nivelAntes.get(e.nota.id) !== e.evaluacion.nivel)
      .map((e) => ({ nota: e.nota, antes: nivelAntes.get(e.nota.id)!, despues: e.evaluacion.nivel })),
  };
}

/* ───────── Sugerencias ───────── */

export type Sugerencia<T extends NotaComun = NotaComun> =
  | {
      tipo: "quitarClave";
      id: string;
      clave: string;
      /** Notas marcadas que saldrían, por juicio. */
      salenNo: number;
      salenImporta: number;
      ajuste: Ajuste;
      simulacion: Simulacion<T>;
    }
  | {
      tipo: "darRelacion";
      id: string;
      actor: string;
      /** Notas marcadas «importa» que subirían a «Cercana». */
      notas: T[];
      /** Para simular se usa una relación cualquiera del entorno: todas dan el mismo nivel. «Aplicar» pide cuál. */
      ajuste: Ajuste;
      simulacion: Simulacion<T>;
    }
  | {
      tipo: "agregarActor";
      id: string;
      actor: string;
      /** Notas perdidas que lo nombran. */
      notas: T[];
      ajuste: Ajuste;
      simulacion: Simulacion<T>;
    }
  | { tipo: "avisoTerritorio"; id: string; nota: T }
  | { tipo: "avisoNivel"; id: string; nivel: Nivel; cifra: Cifra };

export type SugerenciaAjuste<T extends NotaComun = NotaComun> = Extract<Sugerencia<T>, { ajuste: Ajuste }>;
export const esAjuste = <T extends NotaComun>(s: Sugerencia<T>): s is SugerenciaAjuste<T> => "ajuste" in s;

/** Cuánto mejoran precisión y exhaustividad juntas (en proporción). */
function mejora(s: Simulacion): number {
  const delta = (a: Cifra, b: Cifra) => (proporcion(b) ?? 0) - (proporcion(a) ?? 0);
  return delta(s.antes.precision, s.despues.precision) + delta(s.antes.exhaustividad, s.despues.exhaustividad);
}

/**
 * Sugerencias que se deducen de las marcas y de los datos de las notas. Nunca
 * propone palabras clave nuevas ni nombres que no estén en las notas.
 * Orden: primero los ajustes que más mejoran las cifras; al final, los avisos.
 */
export function sugerir<T extends NotaComun>(notas: T[], radar: RadarCriterio, marcas: Marcas): Sugerencia<T>[] {
  const antes = medir(notas, radar, marcas);
  const ajustes: SugerenciaAjuste<T>[] = [];

  /* Quitar una palabra clave que trae sobre todo notas que no importan. */
  for (const clave of radar.claves) {
    const ajuste: Ajuste = { tipo: "quitarClave", clave };
    const simulacion = simular(notas, radar, marcas, ajuste, antes);
    const salenNo = simulacion.salen.filter((n) => juicio(marcas, n.id) === "no").length;
    const salenImporta = simulacion.salen.filter((n) => juicio(marcas, n.id) === "importa").length;
    if (salenNo >= MIN_NOTAS_SUGERENCIA && salenNo > salenImporta) ajustes.push({ tipo: "quitarClave", id: `clave:${normalizar(clave)}`, clave, salenNo, salenImporta, ajuste, simulacion });
  }

  /* Darle relación a un actor «solo seguimiento» que es motivo de notas que importan y que subirían a Cercana. */
  for (const actor of radar.actores) {
    if ((radar.relaciones[actor] ?? "seguimiento") !== "seguimiento") continue;
    const suben = antes.dentro
      .filter((e) => juicio(marcas, e.nota.id) === "importa")
      .filter((e) => e.evaluacion.nivel === "agenda" || e.evaluacion.nivel === "contexto")
      .filter((e) => e.evaluacion.motivos.some((m) => m.tipo === "actor" && m.texto === actor))
      .map((e) => e.nota);
    if (suben.length < MIN_NOTAS_SUGERENCIA) continue;
    const ajuste: Ajuste = { tipo: "relacion", actor, relacion: "entidad" };
    ajustes.push({ tipo: "darRelacion", id: `relacion:${normalizar(actor)}`, actor, notas: suben, ajuste, simulacion: simular(notas, radar, marcas, ajuste, antes) });
  }

  /* Agregar un actor que nombran varias notas perdidas. El nombre sale tal cual de la nota. */
  const enRadar = new Set([...radar.actores, radar.protagonista ?? "", ...radar.otrosNombres].map(normalizar));
  const candidatos = new Map<string, { actor: string; notas: T[] }>();
  for (const nota of antes.perdieron) {
    for (const { nombre } of nota.actores) {
      const clave = normalizar(nombre);
      if (!clave || enRadar.has(clave)) continue;
      const c = candidatos.get(clave) ?? { actor: nombre, notas: [] };
      if (!c.notas.includes(nota)) c.notas.push(nota);
      candidatos.set(clave, c);
    }
  }
  for (const [clave, { actor, notas: suyas }] of candidatos) {
    if (suyas.length < MIN_NOTAS_SUGERENCIA) continue;
    const ajuste: Ajuste = { tipo: "agregarActor", actor };
    ajustes.push({ tipo: "agregarActor", id: `actor:${clave}`, actor, notas: suyas, ajuste, simulacion: simular(notas, radar, marcas, ajuste, antes) });
  }

  ajustes.sort((a, b) => mejora(b.simulacion) - mejora(a.simulacion));

  /* Avisos: informan, no se aplican. */
  const avisos: Sugerencia<T>[] = [];
  const temas = new Set(radar.temas.map(normalizar));
  for (const nota of antes.perdieron) {
    const deOtroTerritorio = nota.territorioId !== "nacional" && !radar.territorioIds.includes(nota.territorioId);
    if (temas.has(normalizar(nota.tema)) && deOtroTerritorio) avisos.push({ tipo: "avisoTerritorio", id: `territorio:${nota.id}`, nota });
  }
  for (const { id: nivel } of niveles) {
    const cifra = antes.porNivel[nivel];
    if (cifra.total >= MIN_MARCAS_NIVEL && cifra.si / cifra.total < 0.5) avisos.push({ tipo: "avisoNivel", id: `nivel:${nivel}`, nivel, cifra });
  }

  return [...ajustes, ...avisos];
}
