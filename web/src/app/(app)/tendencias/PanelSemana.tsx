"use client";

import { ExternalLink } from "lucide-react";
import { useMemo } from "react";
import { DatosEjemplo } from "@/components/firma/Basicos";
import { EntroPor, InsigniaNivel } from "@/components/firma/Incidencia";
import { useApp } from "@/components/shell/Estado";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { cn } from "@/lib/cn";
import { niveles, normalizar, seleccionar, type Nivel } from "@/lib/criterio";
import { fechaLarga } from "@/lib/fecha";
import { departamentos } from "@/mocks/campanas";
import { medioPorId } from "@/mocks/medios";
import { notasSemana, semanas } from "@/mocks/semana";

const TOP = 5;
const enSemana = (fecha: string, s: { desde: string; hasta: string }) => fecha >= s.desde && fecha <= s.hasta;
const rango = (s: { desde: string; hasta: string }) => `${fechaLarga(s.desde)} al ${fechaLarga(s.hasta)}`;
const territorioDe = (id: string) => (id === "nacional" ? "Nacional" : (departamentos.find((d) => d.id === id)?.nombre ?? id));

/** Diferencia frente a la semana anterior: «+3», «−1» o «=». */
function Diferencia({ valor }: { valor: number }) {
  const texto = valor > 0 ? `+${valor}` : valor < 0 ? `−${-valor}` : "=";
  return (
    <span className={cn("text-dato tabular", valor > 0 ? "font-medium text-signal" : "text-muted")} aria-label={valor === 0 ? "sin cambio" : `${texto} frente a la semana anterior`}>
      {texto}
    </span>
  );
}

/**
 * Pestaña Semana: la semana actual contra la anterior, por tema y por nivel de
 * incidencia, y las notas de mayor incidencia. Todas las cifras salen de pasar
 * las notas de los 14 días por el criterio del radar activo: nada se escribe a mano.
 */
export function PanelSemana() {
  const { radarActivo } = useApp();
  const seleccion = useMemo(() => seleccionar(notasSemana, radarActivo), [radarActivo]);
  const actual = seleccion.filter((e) => enSemana(e.nota.fecha, semanas.actual));
  const anterior = seleccion.filter((e) => enSemana(e.nota.fecha, semanas.anterior));

  /* Filas: los temas del radar, aunque no tengan notas. Las notas que entraron por
     otra vía (palabra clave o actor) con un tema ajeno al radar van en «Otros temas». */
  const temaDe = (tema: string) => radarActivo.temas.find((t) => normalizar(t) === normalizar(tema)) ?? "Otros temas";
  const contar = (lista: typeof seleccion, tema: string, nivel: Nivel) => lista.filter((e) => temaDe(e.nota.tema) === tema && e.evaluacion.nivel === nivel).length;
  const hayOtros = [...actual, ...anterior].some((e) => temaDe(e.nota.tema) === "Otros temas");
  const filas = [...radarActivo.temas, ...(hayOtros ? ["Otros temas"] : [])];
  const top = actual.slice(0, TOP);

  return (
    <div className="flex flex-col gap-6">
      <Tarjeta relleno={false}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id="titulo-semana" className="text-tarjeta">
              Esta semana contra la anterior
            </h2>
            <p className="max-w-lectura text-dato text-muted">
              Notas de este radar por tema y por nivel de incidencia en el candidato. Semana actual: {rango(semanas.actual)}. Semana anterior: {rango(semanas.anterior)}.
            </p>
          </div>
          <DatosEjemplo />
        </div>
        {filas.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-dato sm:text-chico" aria-labelledby="titulo-semana">
              <thead>
                <tr className="border-b border-border text-left text-dato text-muted">
                  <th scope="col" className="py-2.5 pl-3 pr-1 font-medium sm:pl-5">
                    Tema
                  </th>
                  {niveles.map((n) => (
                    <th key={n.id} scope="col" className="px-1 py-2.5 text-right align-bottom font-medium sm:px-3">
                      {n.nombre}
                    </th>
                  ))}
                  <th scope="col" className="py-2.5 pl-1 pr-3 text-right align-bottom font-medium sm:pl-3 sm:pr-5">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((tema) => {
                  const total = (l: typeof seleccion) => niveles.reduce((s, n) => s + contar(l, tema, n.id), 0);
                  return (
                    <tr key={tema} className="border-b border-border last:border-b-0">
                      <th scope="row" className={cn("py-2.5 pl-3 pr-1 text-left font-medium sm:pl-5", tema === "Otros temas" && "text-muted")}>
                        {tema}
                      </th>
                      {niveles.map((n) => {
                        const ahora = contar(actual, tema, n.id);
                        return (
                          <td key={n.id} className="px-1 py-2.5 text-right sm:px-3">
                            <span className="inline-flex flex-col items-end sm:flex-row sm:items-baseline sm:gap-1">
                              <span className={cn("tabular", ahora ? "font-semibold text-text" : "text-muted")}>{ahora}</span>
                              <Diferencia valor={ahora - contar(anterior, tema, n.id)} />
                            </span>
                          </td>
                        );
                      })}
                      <td className="py-2.5 pl-1 pr-3 text-right sm:pl-3 sm:pr-5">
                        <span className="inline-flex flex-col items-end sm:flex-row sm:items-baseline sm:gap-1">
                          <span className="font-semibold tabular">{total(actual)}</span>
                          <Diferencia valor={total(actual) - total(anterior)} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-4 text-chico text-muted">Este radar no tiene temas todavía.</p>
        )}
      </Tarjeta>

      <Tarjeta relleno={false}>
        <div className="border-b border-border px-5 py-4">
          <h2 id="titulo-top-semana" className="text-tarjeta">
            Notas de mayor incidencia esta semana
          </h2>
          <p className="text-dato text-muted">Las {TOP} primeras de la semana actual, en el orden del criterio: nivel, medios que la cubren y hora.</p>
        </div>
        {top.length ? (
          <ol aria-labelledby="titulo-top-semana">
            {top.map(({ nota, evaluacion }, i) => {
              const fuente = [...nota.articulos].sort((x, y) => y.intensidad - x.intensidad)[0];
              return (
                <li key={nota.id} className="flex gap-3 border-b border-border px-5 py-3 last:border-b-0">
                  <span className="w-5 shrink-0 text-dato font-semibold text-muted tabular">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-dato text-muted">
                      <InsigniaNivel nivel={evaluacion.nivel} />
                      <span>
                        {fechaLarga(nota.fecha)} · {nota.tema} · {territorioDe(nota.territorioId)}
                      </span>
                    </p>
                    <p className="mt-1 text-cuerpo font-medium">{nota.titular}</p>
                    <EntroPor evaluacion={evaluacion} className="mt-0.5" />
                    {fuente && (
                      <a href={fuente.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1 text-dato font-medium text-signal underline-offset-2 hover:underline md:min-h-0">
                        Fuente: {medioPorId[fuente.medioId]?.nombre ?? fuente.medioId}
                        {new Set(nota.articulos.map((x) => x.medioId)).size > 1 && ` y ${new Set(nota.articulos.map((x) => x.medioId)).size - 1} más`}
                        <ExternalLink size={12} strokeWidth={2} aria-hidden />
                        <span className="sr-only">(se abre en otra pestaña)</span>
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="px-5 py-4 text-chico text-muted">Ninguna nota de esta semana coincide con este radar.</p>
        )}
      </Tarjeta>
    </div>
  );
}
