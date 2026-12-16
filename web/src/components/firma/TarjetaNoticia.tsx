"use client";

import { Newspaper } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Evaluacion } from "@/dominio/criterio";
import type { Noticia, Veredicto } from "@/mocks/tipos";
import { useMedios } from "../shell/Estado";
import { ChipFuente } from "../ui/ChipFuente";
import { Insignia } from "../ui/Insignia";
import { BarraDeSesgo, contarPorLinea } from "./BarraDeSesgo";
import { DeltaTendencia } from "./Basicos";
import { EnTusMedios, EntroPor, InsigniaNivel } from "./Incidencia";
import { SelloVeredicto } from "./SelloVeredicto";

/** Veredicto más grave entre las verificaciones ligadas a la noticia (o «sin verificar»). */
export function veredictoDe(noticiaId: string, lista: { noticiaId: string; veredicto: Veredicto }[]): Veredicto {
  const orden: Veredicto[] = ["falso", "enganoso", "sin-evidencia", "verificado"];
  const propios = lista.filter((v) => v.noticiaId === noticiaId).map((v) => v.veredicto);
  return orden.find((o) => propios.includes(o)) ?? "sin-verificar";
}

/**
 * Tarjeta de noticia: tema y territorio, titular, resumen, fuentes,
 * estado de verificación y cuántos medios la cubren. Todo el titular es el
 * botón que abre el detalle.
 */
export function TarjetaNoticia({
  noticia,
  onAbrir,
  seleccionada,
  maxFuentes = 3,
  conResumen = true,
  destacada = false,
  compacta = false,
  rango,
  evaluacion,
  veredicto,
  className,
}: {
  noticia: Noticia;
  onAbrir?: (id: string) => void;
  seleccionada?: boolean;
  maxFuentes?: number;
  conResumen?: boolean;
  /** La primera del brief: titular grande, resumen más largo y leyenda de cobertura. */
  destacada?: boolean;
  /**
   * Para portadas como Hoy: solo tema, titular, sesgo, medios y sello.
   * Sin resumen ni chips de fuentes (están en el detalle). ~40 % menos de alto.
   */
  compacta?: boolean;
  /** Posición en la lista (1 = la primera). */
  rango?: number;
  /** Nivel y motivos con que la nota entró al radar activo (criterio de selección). */
  evaluacion?: Evaluacion;
  /** Veredicto a mostrar, de las verificaciones que trae la pantalla. Sin dar o null: sin sello (p. ej. Verificación apagada). */
  veredicto?: Veredicto | null;
  className?: string;
}) {
  const sello = veredicto ?? null;
  const { medio } = useMedios();
  const medios = Array.from(new Set(noticia.articulos.map((a) => a.medioId)));
  const resto = medios.length - maxFuentes;

  if (compacta) {
    return (
      <article
        aria-labelledby={`tn-${noticia.id}`}
        className={cn(
          "group relative flex flex-col gap-2 rounded-panel border bg-surface px-4 py-3 shadow-e1 transition-[box-shadow,border-color] duration-200 ease-[var(--ease-base)] has-[button:focus-visible]:border-signal has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-signal [&_button:focus-visible]:outline-none",
          "hover:border-border-strong hover:shadow-e2",
          seleccionada ? "border-signal" : "border-border",
          className,
        )}
      >
        <div className="flex items-center gap-2">
          {rango !== undefined && (
            <span className="text-dato font-semibold text-muted tabular" aria-label={`Posición ${rango}`}>
              #{rango}
            </span>
          )}
          {evaluacion && <InsigniaNivel nivel={evaluacion.nivel} />}
          <Insignia>{noticia.tema}</Insignia>
          <span className="truncate text-dato text-muted">{noticia.territorio}</span>
          <DeltaTendencia tendencia={noticia.tendencia} delta={noticia.delta} className="ml-auto shrink-0" />
        </div>
        <h3 id={`tn-${noticia.id}`} className="text-cuerpo font-semibold">
          <button
            type="button"
            data-noticia={noticia.id}
            onClick={() => onAbrir?.(noticia.id)}
            title={noticia.resumen}
            className="line-clamp-3 text-left transition-colors duration-150 after:absolute after:inset-0 after:rounded-panel group-hover:text-signal"
          >
            {noticia.titular}
          </button>
        </h3>
        {evaluacion && <EntroPor evaluacion={evaluacion} className="line-clamp-2" />}
        <EnTusMedios nota={noticia} className="line-clamp-1" />
        <div className="mt-auto flex items-center gap-3">
          <BarraDeSesgo conteo={contarPorLinea(noticia.articulos, medio)} compacta className="min-w-0 flex-1" />
          <span className="inline-flex shrink-0 items-center gap-1 text-dato text-muted">
            <Newspaper size={12} strokeWidth={1.75} aria-hidden />
            <span className="tabular text-text">{medios.length}</span>
          </span>
          {sello && <SelloVeredicto veredicto={sello} className="relative shrink-0" />}
        </div>
      </article>
    );
  }

  return (
    <article
      aria-labelledby={`tn-${noticia.id}`}
      className={cn(
        "group relative flex flex-col gap-3 rounded-panel border bg-surface p-4 has-[button:focus-visible]:border-signal has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-signal has-[button:focus-visible]:shadow-e2 [&_button:focus-visible]:outline-none shadow-e1 transition-[box-shadow,border-color] duration-200 ease-[var(--ease-base)] md:p-5",
        "hover:border-border-strong hover:shadow-e2",
        seleccionada ? "border-signal" : "border-border",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        {rango !== undefined && (
          <span className="text-dato font-semibold text-muted tabular" aria-label={`Posición ${rango}`}>
            #{rango}
          </span>
        )}
        {evaluacion && <InsigniaNivel nivel={evaluacion.nivel} />}
        <Insignia>{noticia.tema}</Insignia>
        <span className="text-dato text-muted">{noticia.territorio}</span>
        <DeltaTendencia tendencia={noticia.tendencia} delta={noticia.delta} className="ml-auto" />
      </div>
      <h3 id={`tn-${noticia.id}`} className={destacada ? "text-secundario" : "text-tarjeta"}>
        <button
          type="button"
          data-noticia={noticia.id}
          onClick={() => onAbrir?.(noticia.id)}
          className="text-left transition-colors duration-150 after:absolute after:inset-0 after:rounded-panel group-hover:text-signal"
        >
          {noticia.titular}
        </button>
      </h3>
      {evaluacion && <EntroPor evaluacion={evaluacion} />}
      <EnTusMedios nota={noticia} />
      {conResumen && <p className={destacada ? "line-clamp-3 max-w-lectura text-cuerpo text-muted" : "line-clamp-2 text-chico text-muted"}>{noticia.resumen}</p>}
      <BarraDeSesgo conteo={contarPorLinea(noticia.articulos, medio)} compacta={!destacada} className={destacada ? "relative mt-1 max-w-md" : undefined} />
      <div className="relative flex flex-wrap items-center gap-1.5">
        {medios.slice(0, maxFuentes).map((m) => (
          <ChipFuente key={m} medioId={m} />
        ))}
        {resto > 0 && <span className="text-dato text-muted">+{resto}</span>}
        <span className="ml-auto inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-dato text-muted">
            <Newspaper size={12} strokeWidth={1.75} aria-hidden />
            <span className="tabular text-text">{medios.length}</span> medios
          </span>
          {sello && <SelloVeredicto veredicto={sello} />}
        </span>
      </div>
    </article>
  );
}
