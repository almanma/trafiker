"use client";

import { Check, ExternalLink, Link2, Plus, X } from "lucide-react";
import { useState } from "react";
import { Boton, Chip } from "@/components/ui/Boton";
import { Campo, Entrada, Selector } from "@/components/ui/Campo";
import { cn } from "@/lib/cn";
import type { Relacion } from "@/dominio/criterio";
import { EditorRelaciones } from "./EditorEntorno";

/** Mínimo de actores para el mapeo de actores en Tendencias. */
export const MIN_ACTORES = 5;

export type TipoActor = "natural" | "juridica";
export type ActorPropio = { nombre: string; tipo: TipoActor; ambito: string; url: string };
export const ambitos = ["Política", "Gobierno", "Control y justicia", "Empresa o gremio", "Sociedad civil", "Medios y opinión", "Academia"];

/**
 * Baraja de actores sugeridos con su página oficial. Cada URL se comprobó
 * (responde el servidor) antes de incluirla; no hay nombres de personas.
 */
export const barajaActores: { grupo: string; actores: { id: string; nombre: string; url: string }[] }[] = [
  {
    grupo: "Gobierno",
    actores: [
      { id: "presidencia", nombre: "Presidencia de la República", url: "https://www.presidencia.gov.co" },
      { id: "minhacienda", nombre: "Ministerio de Hacienda", url: "https://www.minhacienda.gov.co" },
      { id: "alcaldia-bogota", nombre: "Alcaldía de Bogotá", url: "https://bogota.gov.co" },
      { id: "banrep", nombre: "Banco de la República", url: "https://www.banrep.gov.co" },
    ],
  },
  {
    grupo: "Congreso y elecciones",
    actores: [
      { id: "camara", nombre: "Cámara de Representantes", url: "https://www.camara.gov.co" },
      { id: "registraduria", nombre: "Registraduría Nacional", url: "https://www.registraduria.gov.co" },
      { id: "cne", nombre: "Consejo Nacional Electoral", url: "https://www.cne.gov.co" },
    ],
  },
  {
    grupo: "Control y justicia",
    actores: [
      { id: "procuraduria", nombre: "Procuraduría", url: "https://www.procuraduria.gov.co" },
      { id: "contraloria", nombre: "Contraloría", url: "https://www.contraloria.gov.co" },
      { id: "fiscalia", nombre: "Fiscalía", url: "https://www.fiscalia.gov.co" },
      { id: "defensoria", nombre: "Defensoría del Pueblo", url: "https://www.defensoria.gov.co" },
      { id: "corte-constitucional", nombre: "Corte Constitucional", url: "https://www.corteconstitucional.gov.co" },
    ],
  },
  {
    grupo: "Gremios y empresas",
    actores: [
      { id: "andi", nombre: "ANDI", url: "https://www.andi.com.co" },
      { id: "fenalco", nombre: "Fenalco", url: "https://www.fenalco.com.co" },
      { id: "asobancaria", nombre: "Asobancaria", url: "https://www.asobancaria.com" },
      { id: "ccb", nombre: "Cámara de Comercio de Bogotá", url: "https://www.ccb.org.co" },
    ],
  },
  {
    grupo: "Sociedad civil y sindicatos",
    actores: [
      { id: "cut", nombre: "CUT (Central Unitaria de Trabajadores)", url: "https://cut.org.co" },
      { id: "fecode", nombre: "Fecode", url: "https://fecode.edu.co" },
    ],
  },
];
export const nombreActor = (id: string) => barajaActores.flatMap((g) => g.actores).find((a) => a.id === id)?.nombre ?? id;

function urlValida(u: string) {
  try {
    const x = new URL(u);
    return x.protocol === "https:" || x.protocol === "http:";
  } catch {
    return false;
  }
}

export function PasoActores({
  elegidos,
  onElegidos,
  propios,
  onPropios,
  relaciones,
  onRelaciones,
}: {
  elegidos: string[];
  onElegidos: (v: string[]) => void;
  propios: ActorPropio[];
  onPropios: (v: ActorPropio[]) => void;
  relaciones: Record<string, Relacion>;
  onRelaciones: (r: Record<string, Relacion>) => void;
}) {
  const total = elegidos.length + propios.length;
  const alternar = (id: string) => onElegidos(elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id]);
  const vacio: ActorPropio = { nombre: "", tipo: "natural", ambito: ambitos[0], url: "" };
  const [nuevo, setNuevo] = useState<ActorPropio>(vacio);
  const [intento, setIntento] = useState(false);
  const errorNombre = intento && !nuevo.nombre.trim() ? "Escribe el nombre del actor." : undefined;
  const errorUrl = intento && !urlValida(nuevo.url.trim()) ? "Pega la URL completa, que empiece por https://" : undefined;

  const agregar = () => {
    setIntento(true);
    if (!nuevo.nombre.trim() || !urlValida(nuevo.url.trim())) return;
    onPropios([...propios, { ...nuevo, nombre: nuevo.nombre.trim(), url: nuevo.url.trim() }]);
    setNuevo({ ...vacio, tipo: nuevo.tipo, ambito: nuevo.ambito });
    setIntento(false);
  };

  return (
    <div className="mt-1">
      <h1 className="text-hero">¿Qué actores te parecen clave?</h1>
      <ul className="mt-3 flex max-w-lectura list-disc flex-col gap-1.5 pl-5 text-cuerpo text-muted marker:text-signal">
        <li>
          Ingresa <span className="font-semibold text-text">mínimo {MIN_ACTORES} actores</span>: con ellos hacemos el mapeo de actores en Tendencias, el análisis de redes y el cruce de variables con el radar.
        </li>
        <li>Si es una persona, pega la URL de su red social más importante. Si es una entidad o empresa, la de su página oficial.</li>
      </ul>

      <div className="mt-6 flex flex-col gap-5">
        {barajaActores.map((g) => (
          <fieldset key={g.grupo}>
            <legend className="text-chico font-medium">{g.grupo}</legend>
            <ul className="mt-1.5 overflow-hidden rounded-control border border-border">
              {g.actores.map((a) => {
                const on = elegidos.includes(a.id);
                return (
                  <li key={a.id} className={cn("flex items-center gap-3 border-b border-border px-3 py-2 last:border-b-0", on && "bg-signal-suave/60")}>
                    <span className="flex-1 text-chico font-medium">{a.nombre}</span>
                    <a href={a.url} target="_blank" rel="noreferrer" className="hidden items-center gap-1 text-dato text-muted hover:text-signal sm:inline-flex">
                      {a.url.replace(/^https?:\/\/(www\.)?/, "")} <ExternalLink size={12} strokeWidth={2} aria-hidden />
                    </a>
                    <Chip activo={on} onClick={() => alternar(a.id)} aria-label={`${on ? "Quitar" : "Agregar"} ${a.nombre}`}>
                      {on ? <Check size={14} strokeWidth={2} aria-hidden /> : <Plus size={14} strokeWidth={2} aria-hidden />}
                      {on ? "Clave" : "Agregar"}
                    </Chip>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}
      </div>

      <div className="mt-8 rounded-control border border-border bg-surface-2 p-4">
        <h2 className="text-tarjeta">Agrega otros actores</h2>
        <p className="mt-1 max-w-lectura text-chico text-muted">
          Un nombre en especial, un partido, una empresa o un gremio. Por ejemplo: una persona con la URL de su perfil en X, Instagram o TikTok; una empresa con la URL de su página oficial.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Nombre del actor" error={errorNombre}>
            {(a) => <Entrada {...a} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ej.: un concejal, un partido o un gremio" />}
          </Campo>
          <Campo etiqueta="URL de su red principal o página oficial" error={errorUrl}>
            {(a) => <Entrada {...a} type="url" inputMode="url" value={nuevo.url} onChange={(e) => setNuevo({ ...nuevo, url: e.target.value })} placeholder="https://x.com/cuenta" />}
          </Campo>
          <Campo etiqueta="Tipo">
            {(a) => (
              <Selector {...a} value={nuevo.tipo} onChange={(e) => setNuevo({ ...nuevo, tipo: e.target.value as TipoActor })}>
                <option value="natural">Persona natural</option>
                <option value="juridica">Persona jurídica (empresa u organización)</option>
              </Selector>
            )}
          </Campo>
          <Campo etiqueta="Ámbito">
            {(a) => (
              <Selector {...a} value={nuevo.ambito} onChange={(e) => setNuevo({ ...nuevo, ambito: e.target.value })}>
                {ambitos.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Selector>
            )}
          </Campo>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Boton variante="primario" onClick={agregar}>
            <Plus size={14} strokeWidth={2} aria-hidden /> Agregar actor
          </Boton>
        </div>
        {propios.length > 0 && (
          <ul className="mt-4 flex flex-col gap-1.5">
            {propios.map((p, i) => (
              <li key={p.url + i} className="flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-chico">
                <Link2 size={14} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
                <span className="font-medium">{p.nombre}</span>
                <span className="rounded-pildora bg-surface-2 px-2 text-dato text-muted">{p.tipo === "natural" ? "Persona" : "Organización"} · {p.ambito}</span>
                <span className="min-w-0 flex-1 truncate text-dato text-muted">{p.url}</span>
                <button type="button" onClick={() => onPropios(propios.filter((_, j) => j !== i))} aria-label={`Quitar ${p.nombre}`} className="grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-text">
                  <X size={14} strokeWidth={2} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className={cn("mt-4 text-dato", total < MIN_ACTORES ? "text-falso" : "text-muted")}>
        <span className="font-medium tabular">{total}</span> {total === 1 ? "actor elegido" : "actores elegidos"} · mínimo {MIN_ACTORES}
      </p>

      {total > 0 && (
        <section className="mt-8" aria-labelledby="relaciones-titulo">
          <h2 id="relaciones-titulo" className="text-tarjeta">
            Relación con el protagonista
          </h2>
          <p className="mt-1 max-w-lectura text-chico text-muted">
            Define qué tan cerca está cada nota del candidato: una nota que nombra a un rival, un aliado o una entidad sube a nivel «Cercana». Solo la ven los administradores.
          </p>
          <div className="mt-3">
            <EditorRelaciones actores={[...elegidos.map(nombreActor), ...propios.map((p) => p.nombre)]} relaciones={relaciones} onCambio={onRelaciones} />
          </div>
        </section>
      )}
    </div>
  );
}
