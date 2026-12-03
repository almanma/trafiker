"use client";

import { Building2, Check, Map } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Chip } from "@/components/ui/Boton";
import { Entrada } from "@/components/ui/Campo";
import { cn } from "@/lib/cn";
import { grandesCiudades } from "@/geo/ciudades";
import { departamentos } from "@/mocks/campanas";

export type Alcance = {
  tipo: "ciudad" | "departamento";
  ciudad: string;
  /** Localidades o comunas elegidas; vacío = toda la ciudad. */
  zonas: string[];
  /** Municipios elegidos por departamento; vacío = todo el departamento. */
  municipios: Record<string, string[]>;
};

/** Alcance inicial según los territorios del paso 1. */
export function alcanceInicial(territorio: string[]): Alcance {
  const ciudad = grandesCiudades.find((c) => territorio.includes(c.departamento));
  return { tipo: ciudad ? "ciudad" : "departamento", ciudad: ciudad?.id ?? grandesCiudades[0].id, zonas: [], municipios: {} };
}

/** Resumen corto para la revisión final. */
export function resumenAlcance(a: Alcance, territorio: string[]) {
  if (a.tipo === "ciudad") {
    const c = grandesCiudades.find((x) => x.id === a.ciudad)!;
    return a.zonas.length ? `${c.nombre}: ${a.zonas.join(", ")}` : `${c.nombre}: toda la ciudad`;
  }
  const deps = territorio.filter((t) => t !== "bogota");
  if (!deps.length) return "Sin departamento elegido";
  return deps
    .map((d) => {
      const n = a.municipios[d]?.length ?? 0;
      return `${departamentos.find((x) => x.id === d)?.nombre}: ${n ? `${n} ${n === 1 ? "municipio" : "municipios"}` : "todo el departamento"}`;
    })
    .join(" · ");
}

const alternar = (lista: string[], v: string) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

/** Paso 1.1: gran ciudad (localidades/comunas) o departamento (municipios). */
export function PasoAlcance({ territorio, alcance, onCambio }: { territorio: string[]; alcance: Alcance; onCambio: (a: Alcance) => void }) {
  const ciudad = grandesCiudades.find((c) => c.id === alcance.ciudad)!;
  const deps = territorio.filter((t) => t !== "bogota");
  const [depActivo, setDepActivo] = useState(deps[0] ?? "");
  const [filtro, setFiltro] = useState("");

  /* Los 1.121 municipios (DIVIPOLA) se cargan solo al entrar a este paso. */
  const [municipios, setMunicipios] = useState<Record<string, string[]> | null>(null);
  useEffect(() => {
    if (alcance.tipo === "departamento" && !municipios) import("@/geo/municipios.json").then((m) => setMunicipios(m.default));
  }, [alcance.tipo, municipios]);

  const lista = useMemo(() => {
    const todos = municipios?.[depActivo] ?? [];
    const f = filtro.trim().toLocaleLowerCase("es");
    return f ? todos.filter((m) => m.toLocaleLowerCase("es").includes(f)) : todos;
  }, [municipios, depActivo, filtro]);
  const elegidosDep = alcance.municipios[depActivo] ?? [];

  return (
    <div className="mt-1">
      <h1 className="text-hero">¿La campaña es en una gran ciudad?</h1>
      <p className="mt-2 max-w-lectura text-cuerpo text-muted">Así afinamos el radar a nivel de localidad, comuna o municipio.</p>

      <div className="mt-5 flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo de territorio">
        <Chip role="radio" aria-checked={alcance.tipo === "ciudad"} activo={alcance.tipo === "ciudad"} onClick={() => onCambio({ ...alcance, tipo: "ciudad" })}>
          <Building2 size={14} strokeWidth={2} aria-hidden /> Sí, en una gran ciudad
        </Chip>
        <Chip role="radio" aria-checked={alcance.tipo === "departamento"} activo={alcance.tipo === "departamento"} onClick={() => onCambio({ ...alcance, tipo: "departamento" })}>
          <Map size={14} strokeWidth={2} aria-hidden /> No, en departamento y municipios
        </Chip>
      </div>

      {alcance.tipo === "ciudad" && (
        <div className="mt-6">
          <p className="text-chico font-medium">Ciudad</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {grandesCiudades.map((c) => (
              <Chip key={c.id} activo={c.id === alcance.ciudad} onClick={() => onCambio({ ...alcance, ciudad: c.id, zonas: [] })}>
                {c.nombre}
              </Chip>
            ))}
          </div>

          <div className="mt-5 flex items-baseline justify-between gap-3">
            <p className="text-chico font-medium">
              {ciudad.unidad.charAt(0).toUpperCase() + ciudad.unidad.slice(1)} de {ciudad.nombre}
            </p>
            <button type="button" onClick={() => onCambio({ ...alcance, zonas: [] })} className="text-dato font-medium text-signal hover:text-signal-hover">
              Toda la ciudad
            </button>
          </div>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {ciudad.zonas.map((z) => {
              const on = alcance.zonas.includes(z);
              return (
                <li key={z}>
                  <Chip activo={on} onClick={() => onCambio({ ...alcance, zonas: alternar(alcance.zonas, z) })}>
                    {on && <Check size={14} strokeWidth={2} aria-hidden />}
                    {z}
                  </Chip>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-dato text-muted">{alcance.zonas.length ? `${alcance.zonas.length} de ${ciudad.zonas.length} ${alcance.zonas.length === 1 ? "elegida" : "elegidas"}`: `Toda la ciudad (${ciudad.zonas.length} ${ciudad.unidad})`}</p>
        </div>
      )}

      {alcance.tipo === "departamento" && (
        <div className="mt-6">
          {!deps.length ? (
            <p className="text-chico text-muted">Vuelve al paso 1 y elige al menos un departamento en el mapa.</p>
          ) : (
            <>
              <p className="text-chico font-medium">Departamento</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {deps.map((d) => (
                  <Chip key={d} activo={d === depActivo} onClick={() => (setDepActivo(d), setFiltro(""))}>
                    {departamentos.find((x) => x.id === d)?.nombre}
                    {(alcance.municipios[d]?.length ?? 0) > 0 && <span className="tabular">· {alcance.municipios[d].length}</span>}
                  </Chip>
                ))}
              </div>

              <div className="mt-5 flex items-baseline justify-between gap-3">
                <p className="text-chico font-medium">Municipios</p>
                <button
                  type="button"
                  onClick={() => onCambio({ ...alcance, municipios: { ...alcance.municipios, [depActivo]: [] } })}
                  className="text-dato font-medium text-signal hover:text-signal-hover"
                >
                  Todo el departamento
                </button>
              </div>
              <Entrada value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar municipio" aria-label="Buscar municipio" className="mt-1.5" />
              <ul className={cn("mt-2 flex max-h-64 flex-wrap content-start gap-1.5 overflow-y-auto pr-1", !municipios && "animate-pulse")}>
                {!municipios && <li className="text-chico text-muted">Cargando municipios…</li>}
                {lista.map((m) => {
                  const on = elegidosDep.includes(m);
                  return (
                    <li key={m}>
                      <Chip activo={on} onClick={() => onCambio({ ...alcance, municipios: { ...alcance.municipios, [depActivo]: alternar(elegidosDep, m) } })}>
                        {on && <Check size={14} strokeWidth={2} aria-hidden />}
                        {m}
                      </Chip>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-dato text-muted">
                {elegidosDep.length ? `${elegidosDep.length} de ${municipios?.[depActivo]?.length ?? "…"} ${elegidosDep.length === 1 ? "elegido" : "elegidos"}`: "Todo el departamento"} · Fuente: DIVIPOLA (DANE)
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
