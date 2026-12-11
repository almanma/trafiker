"use client";

import { Building2, Check, Globe2, Map } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Chip } from "@/components/ui/Boton";
import { Entrada } from "@/components/ui/Campo";
import { cn } from "@/lib/cn";
import { grandesCiudades } from "@/geo/ciudades";
import { departamentos } from "@/dominio/territorios";

export type Tamano = "nacional" | "regional" | "local";

export type Alcance = {
  tamano: Tamano;
  /** Local: gran ciudad elegida, u "otro" para un municipio cualquiera. */
  ciudad: string;
  /** Localidades o comunas; vacío = toda la ciudad. */
  zonas: string[];
  /** Municipios elegidos por departamento. */
  municipios: Record<string, string[]>;
};

export const todosLosDepartamentos = departamentos.map((d) => d.id);
const esNacional = (t: string[]) => t.length === departamentos.length;

/** Alcance sugerido según el territorio del paso 1. */
export function alcanceInicial(territorio: string[]): Alcance {
  const ciudad = grandesCiudades.find((c) => territorio.includes(c.departamento));
  const tamano: Tamano = esNacional(territorio) ? "nacional" : ciudad ? "local" : "regional";
  return { tamano, ciudad: ciudad?.id ?? grandesCiudades[0].id, zonas: [], municipios: {} };
}

const nombreDep = (id: string) => departamentos.find((x) => x.id === id)?.nombre ?? id;

/** Resumen corto para la revisión final. */
export function resumenAlcance(a: Alcance, territorio: string[]) {
  if (a.tamano === "nacional") return "Nacional: todo el país";
  if (a.tamano === "regional") return `Regional: ${territorio.map(nombreDep).join(", ") || "sin departamento"}`;
  if (a.ciudad !== "otro") {
    const c = grandesCiudades.find((x) => x.id === a.ciudad)!;
    return `Local: ${c.nombre}${a.zonas.length ? ` (${a.zonas.join(", ")})` : ", toda la ciudad"}`;
  }
  const muni = Object.values(a.municipios).flat();
  return `Local: ${muni.length ? muni.join(", ") : "municipio por elegir"}`;
}

const alternar = (lista: string[], v: string) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

/** Paso 1.1: tamaño del radar. Nacional, regional (departamentos) o local (ciudad o municipio). */
export function PasoAlcance({ territorio, alcance, onCambio }: { territorio: string[]; alcance: Alcance; onCambio: (a: Alcance) => void }) {
  const opciones: { id: Tamano; nombre: string; ayuda: string; Icono: typeof Globe2 }[] = [
    { id: "nacional", nombre: "Nacional", ayuda: "Todo el país", Icono: Globe2 },
    { id: "regional", nombre: "Regional", ayuda: "Uno o varios departamentos", Icono: Map },
    { id: "local", nombre: "Local", ayuda: "Una ciudad, sus localidades o un municipio", Icono: Building2 },
  ];

  return (
    <div className="mt-1">
      <h1 className="text-hero">¿Cuál es el tamaño del radar?</h1>
      <p className="mt-2 max-w-lectura text-cuerpo text-muted">Elige si quieres sectorización nacional, regional o local.</p>

      <div className="mt-5 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Tamaño del radar">
        {opciones.map((o) => {
          const on = alcance.tamano === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onCambio({ ...alcance, tamano: o.id })}
              className={cn(
                "flex items-start gap-3 rounded-control border p-3 text-left transition-colors",
                on ? "border-signal bg-signal-suave" : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <o.Icono size={18} strokeWidth={1.75} aria-hidden className={cn("mt-0.5 shrink-0", on ? "text-signal" : "text-muted")} />
              <span>
                <span className={cn("block text-chico font-semibold", on && "text-signal")}>{o.nombre}</span>
                <span className="block text-dato text-muted">{o.ayuda}</span>
              </span>
            </button>
          );
        })}
      </div>

      {alcance.tamano === "nacional" && <p className="mt-5 text-chico text-muted">El radar cubrirá los 32 departamentos y Bogotá.</p>}

      {alcance.tamano === "regional" && (
        <div className="mt-6">
          <p className="text-chico font-medium">Departamentos elegidos en el paso 1</p>
          {territorio.length ? (
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {territorio.map((d) => (
                <li key={d} className="rounded-pildora border border-signal bg-signal-suave px-3 py-1 text-chico font-medium text-signal">
                  {nombreDep(d)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-chico text-muted">Vuelve al paso 1 y elige al menos un departamento en el mapa.</p>
          )}
        </div>
      )}

      {alcance.tamano === "local" && <Local territorio={territorio} alcance={alcance} onCambio={onCambio} />}
    </div>
  );
}

function Local({ territorio, alcance, onCambio }: { territorio: string[]; alcance: Alcance; onCambio: (a: Alcance) => void }) {
  const ciudad = grandesCiudades.find((c) => c.id === alcance.ciudad);
  return (
    <div className="mt-6">
      <p className="text-chico font-medium">Ciudad</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {grandesCiudades.map((c) => (
          <Chip key={c.id} activo={c.id === alcance.ciudad} onClick={() => onCambio({ ...alcance, ciudad: c.id, zonas: [] })}>
            {c.nombre}
          </Chip>
        ))}
        <Chip activo={alcance.ciudad === "otro"} onClick={() => onCambio({ ...alcance, ciudad: "otro", zonas: [] })}>
          Otro municipio
        </Chip>
      </div>

      {ciudad ? (
        <>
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
          <p className="mt-2 text-dato text-muted">
            {alcance.zonas.length ? `${alcance.zonas.length} de ${ciudad.zonas.length} ${alcance.zonas.length === 1 ? "elegida" : "elegidas"}` : `Toda la ciudad (${ciudad.zonas.length} ${ciudad.unidad})`}
          </p>
        </>
      ) : (
        <Municipios territorio={territorio} alcance={alcance} onCambio={onCambio} />
      )}
    </div>
  );
}

/** Buscador de municipios (DIVIPOLA). Los 1.121 se cargan solo al abrirlo. */
function Municipios({ territorio, alcance, onCambio }: { territorio: string[]; alcance: Alcance; onCambio: (a: Alcance) => void }) {
  const deps = territorio.filter((t) => t !== "bogota");
  const [depActivo, setDepActivo] = useState(deps[0] ?? "");
  const [filtro, setFiltro] = useState("");
  const [municipios, setMunicipios] = useState<Record<string, string[]> | null>(null);
  useEffect(() => {
    import("@/geo/municipios.json").then((m) => setMunicipios(m.default));
  }, []);

  const lista = useMemo(() => {
    const todos = municipios?.[depActivo] ?? [];
    const f = filtro.trim().toLocaleLowerCase("es");
    return f ? todos.filter((m) => m.toLocaleLowerCase("es").includes(f)) : todos;
  }, [municipios, depActivo, filtro]);
  const elegidos = alcance.municipios[depActivo] ?? [];

  if (!deps.length) return <p className="mt-5 text-chico text-muted">Vuelve al paso 1 y elige el departamento del municipio.</p>;

  return (
    <div className="mt-5">
      <p className="text-chico font-medium">Departamento</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {deps.map((d) => (
          <Chip key={d} activo={d === depActivo} onClick={() => (setDepActivo(d), setFiltro(""))}>
            {nombreDep(d)}
            {(alcance.municipios[d]?.length ?? 0) > 0 && <span className="tabular">· {alcance.municipios[d].length}</span>}
          </Chip>
        ))}
      </div>
      <p className="mt-5 text-chico font-medium">Municipios</p>
      <Entrada value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar municipio" aria-label="Buscar municipio" className="mt-1.5" />
      <ul className={cn("mt-2 flex max-h-64 flex-wrap content-start gap-1.5 overflow-y-auto pr-1", !municipios && "animate-pulse")}>
        {!municipios && <li className="text-chico text-muted">Cargando municipios…</li>}
        {lista.map((m) => {
          const on = elegidos.includes(m);
          return (
            <li key={m}>
              <Chip activo={on} onClick={() => onCambio({ ...alcance, municipios: { ...alcance.municipios, [depActivo]: alternar(elegidos, m) } })}>
                {on && <Check size={14} strokeWidth={2} aria-hidden />}
                {m}
              </Chip>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-dato text-muted">
        {elegidos.length} {elegidos.length === 1 ? "elegido" : "elegidos"} · Fuente: DIVIPOLA (DANE)
      </p>
    </div>
  );
}
