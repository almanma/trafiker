"use client";

import { Check, Link2, Plus, X } from "lucide-react";
import { useState } from "react";
import { EtiquetaLinea } from "@/components/firma/Basicos";
import { Boton, Chip } from "@/components/ui/Boton";
import { Campo, Entrada, Selector } from "@/components/ui/Campo";
import { useApp } from "@/components/shell/Estado";
import { cn } from "@/lib/cn";
import { medios } from "@/mocks/medios";
import { formatosDe, nombreAlcance, nombreFormato, type Alcance, type Formato } from "./opciones";

/** Una lectura = un medio por un canal: «Noticias Uno (YouTube)». Clave: "id:formato". */
export const claveLectura = (id: string, f: Formato) => `${id}:${f}`;
export type MedioPropio = { nombre: string; url: string; formato: Formato; alcance: Alcance };

/** Etiqueta legible de una lectura, p. ej. «Semana (Prensa)». */
export function nombreLectura(clave: string) {
  const [id, f] = clave.split(":") as [string, Formato];
  const m = medios.find((x) => x.id === id);
  return `${m?.nombre ?? id} (${nombreFormato[f]})`;
}

function urlValida(u: string) {
  try {
    const x = new URL(u);
    return x.protocol === "https:" || x.protocol === "http:";
  } catch {
    return false;
  }
}

export function PasoMedios({
  lecturas,
  onLecturas,
  propios,
  onPropios,
}: {
  lecturas: string[];
  onLecturas: (v: string[]) => void;
  propios: MedioPropio[];
  onPropios: (v: MedioPropio[]) => void;
}) {
  /* Con la base, sus medios; con mocks, los de ejemplo. Así no se ofrece un medio que la base no conoce. */
  const { mediosAsistente: medios } = useApp();
  const alternar = (k: string) => onLecturas(lecturas.includes(k) ? lecturas.filter((x) => x !== k) : [...lecturas, k]);
  const [nuevo, setNuevo] = useState<MedioPropio>({ nombre: "", url: "", formato: "redes", alcance: "nacional" });
  const [intento, setIntento] = useState(false);
  const errorNombre = intento && !nuevo.nombre.trim() ? "Escribe el nombre del medio o la cuenta." : undefined;
  const errorUrl = intento && !urlValida(nuevo.url.trim()) ? "Pega una URL completa, que empiece por https://" : undefined;

  const agregar = () => {
    setIntento(true);
    if (!nuevo.nombre.trim() || !urlValida(nuevo.url.trim())) return;
    onPropios([...propios, { ...nuevo, nombre: nuevo.nombre.trim(), url: nuevo.url.trim() }]);
    setNuevo({ nombre: "", url: "", formato: "redes", alcance: "nacional" });
    setIntento(false);
  };

  return (
    <div className="mt-1">
      <h1 className="text-hero">¿Cómo te informas?</h1>
      <p className="mt-2 max-w-lectura text-cuerpo text-muted">
        Marca los medios que consideras importantes y por dónde los sigues: prensa, radio, YouTube, Telegram, WhatsApp o redes sociales. La línea editorial queda a tu consideración hasta que confirmes cómo se va a determinar.
      </p>

      <ul className="mt-6 overflow-hidden rounded-control border border-border">
        {medios.map((m) => (
          <li key={m.id} className="flex flex-col gap-2 border-b border-border px-3 py-2.5 last:border-b-0">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="flex-1 text-chico font-medium">{m.nombre}</span>
              <span className="hidden text-dato text-muted sm:inline">{m.region}</span>
              <EtiquetaLinea linea={m.linea} ejemplo={m.lineaEjemplo} />
            </span>
            <span className="flex flex-wrap gap-1.5" role="group" aria-label={`Formatos de ${m.nombre}`}>
              {formatosDe(m.id).map((f) => {
                const k = claveLectura(m.id, f);
                const on = lecturas.includes(k);
                return (
                  <Chip key={k} activo={on} onClick={() => alternar(k)} aria-label={`${m.nombre} (${nombreFormato[f]})`}>
                    {on && <Check size={14} strokeWidth={2} aria-hidden />}
                    {nombreFormato[f]}
                  </Chip>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-dato text-muted">
        <span className="font-medium text-text tabular">{lecturas.length}</span> {lecturas.length === 1 ? "lectura elegida" : "lecturas elegidas"}. Si sigues un medio por dos canales, márcalos ambos.
      </p>

      {/* Otros medios: también internacionales, siempre con URL */}
      <div className="mt-8 rounded-control border border-border bg-surface-2 p-4">
        <h2 className="text-tarjeta">¿Qué otros medios o cuentas te parecen importantes?</h2>
        <p className="mt-1 max-w-lectura text-chico text-muted">
          Pueden ser locales, regionales, nacionales o internacionales, siempre con su URL. Por ejemplo: si sigues a un personaje de la política que informa por X (antes Twitter), tiene contenido en TikTok o publica en otras redes sociales, pega aquí el enlace de su perfil.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Nombre del medio o cuenta" error={errorNombre}>
            {(a) => <Entrada {...a} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ej.: BBC Mundo o @cuenta en X" />}
          </Campo>
          <Campo etiqueta="URL" error={errorUrl}>
            {(a) => <Entrada {...a} type="url" inputMode="url" value={nuevo.url} onChange={(e) => setNuevo({ ...nuevo, url: e.target.value })} placeholder="https://x.com/cuenta" />}
          </Campo>
          <Campo etiqueta="Canal">
            {(a) => (
              <Selector {...a} value={nuevo.formato} onChange={(e) => setNuevo({ ...nuevo, formato: e.target.value as Formato })}>
                {(Object.keys(nombreFormato) as Formato[]).map((f) => (
                  <option key={f} value={f}>
                    {nombreFormato[f]}
                  </option>
                ))}
              </Selector>
            )}
          </Campo>
          <Campo etiqueta="Alcance">
            {(a) => (
              <Selector {...a} value={nuevo.alcance} onChange={(e) => setNuevo({ ...nuevo, alcance: e.target.value as Alcance })}>
                {(Object.keys(nombreAlcance) as Alcance[]).map((x) => (
                  <option key={x} value={x}>
                    {nombreAlcance[x]}
                  </option>
                ))}
              </Selector>
            )}
          </Campo>
        </div>
        {/* Llamado a la acción */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Boton variante="primario" onClick={agregar}>
            <Plus size={14} strokeWidth={2} aria-hidden /> Agregar fuente
          </Boton>
          <span className="text-dato text-muted">Agrega todas las que quieras: el radar las suma a la lectura del día.</span>
        </div>

        {propios.length > 0 && (
          <ul className="mt-4 flex flex-col gap-1.5">
            {propios.map((p, i) => (
              <li key={p.url + i} className="flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-chico">
                <Link2 size={14} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
                <span className="font-medium">
                  {p.nombre} ({nombreFormato[p.formato]})
                </span>
                <span className={cn("rounded-pildora bg-surface-2 px-2 text-dato text-muted")}>{nombreAlcance[p.alcance]}</span>
                <span className="min-w-0 flex-1 truncate text-dato text-muted">{p.url}</span>
                <button type="button" onClick={() => onPropios(propios.filter((_, j) => j !== i))} aria-label={`Quitar ${p.nombre}`} className="grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-text">
                  <X size={14} strokeWidth={2} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
