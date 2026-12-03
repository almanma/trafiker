"use client";

import { Check, Eye, Lock, Plus, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Boton, Chip } from "@/components/ui/Boton";
import { Entrada } from "@/components/ui/Campo";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { useApp, vistaUsuarioInicial, type BloqueHoy } from "@/components/shell/Estado";
import { Insignia } from "@/components/ui/Insignia";
import { secciones } from "@/components/shell/Navegacion";
import { cn } from "@/lib/cn";

const bloques: { id: BloqueHoy; nombre: string; ayuda: string }[] = [
  { id: "cifras", nombre: "Recuadros de cifras", ayuda: "Hechos clave, tendencias, ideas, fuentes, verificar" },
  { id: "resumen", nombre: "Resumen ejecutivo", ayuda: "Los 3 puntos generados por IA" },
  { id: "hechos", nombre: "Hechos clave", ayuda: "6 noticias, 2 por tema" },
  { id: "otros", nombre: "Otros hechos", ayuda: "Lista compacta del resto" },
  { id: "fuentes", nombre: "Fuentes", ayuda: "Estado de cada medio" },
];

/** Interruptor accesible (role=switch). */
function Interruptor({ on, onClick, etiqueta, ayuda, bloqueado }: { on: boolean; onClick?: () => void; etiqueta: string; ayuda?: string; bloqueado?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={bloqueado}
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left last:border-b-0 hover:bg-surface-2 disabled:cursor-not-allowed disabled:hover:bg-transparent"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-chico font-medium">
          {etiqueta}
          {bloqueado && <Lock size={12} strokeWidth={2} aria-label="Siempre visible" className="text-muted" />}
        </span>
        {ayuda && <span className="block text-dato text-muted">{ayuda}</span>}
      </span>
      <span className={cn("relative h-5 w-9 shrink-0 rounded-pildora transition-colors", on ? "bg-signal" : "bg-border-strong", bloqueado && "opacity-60")} aria-hidden>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-pildora bg-surface shadow-e1 transition-transform", on ? "translate-x-4" : "translate-x-0.5")} />
      </span>
    </button>
  );
}

export function VistaAdmin() {
  const { vistaUsuario: v, setVistaUsuario, setModo, radares, radarActivo, setRadarActivo, eliminarRadar } = useApp();
  /* Abre la vista de usuario del radar elegido. */
  const verRadar = (id: string) => {
    setRadarActivo(id);
    setModo("usuario");
    router.push("/hoy");
  };
  const router = useRouter();
  const alternarPestana = (href: string) =>
    setVistaUsuario({ ...v, pestanas: v.pestanas.includes(href) ? v.pestanas.filter((p) => p !== href) : [...v.pestanas, href] });
  const visibles = secciones.filter((s) => s.href === "/hoy" || v.pestanas.includes(s.href));

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-dato font-medium text-signal">Administrador</p>
          <h1 className="mt-1 text-hero">Vista de usuario</h1>
          <p className="mt-1 max-w-lectura text-cuerpo text-muted">Decide qué ve tu cliente. Los cambios se guardan solos en este navegador.</p>
        </div>
        <div className="flex gap-2">
          <Boton variante="fantasma" onClick={() => setVistaUsuario(vistaUsuarioInicial)}>
            <RotateCcw size={14} strokeWidth={2} aria-hidden /> Restablecer
          </Boton>
          <Boton
            variante="primario"
            onClick={() => {
              setModo("usuario");
              router.push("/hoy");
            }}
          >
            <Eye size={14} strokeWidth={2} aria-hidden /> Ver como usuario
          </Boton>
        </div>
      </header>

      {/* Radares: uno por cliente o campaña. El nombre abre su vista de usuario. */}
      <section id="radares" aria-labelledby="titulo-radares" className="mt-8 scroll-mt-24">
        <Tarjeta relleno={false}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div>
              <h2 id="titulo-radares" className="text-chico font-semibold">
                Radares <span className="font-normal text-muted tabular">({radares.length})</span>
              </h2>
              <p className="text-dato text-muted">Toca el nombre de un radar para abrir su vista de usuario.</p>
            </div>
            <Link href="/configurar" className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-chico font-medium shadow-e1 hover:bg-surface-2">
              <Plus size={14} strokeWidth={2} aria-hidden /> Nuevo radar
            </Link>
          </div>
          <ul>
            {radares.map((r) => {
              const activo = r.id === radarActivo.id;
              return (
                <li key={r.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-3 last:border-b-0", activo && "bg-signal-suave/50")}>
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => verRadar(r.id)} className="text-left text-cuerpo font-semibold text-signal underline-offset-2 hover:underline">
                      {r.nombre}
                    </button>
                    <p className="text-dato text-muted">
                      {r.protagonista ? `${r.protagonista} · ` : ""}{r.territorio} · {r.objetivo} · {r.tamano}
                    </p>
                    <p className="text-dato text-muted">
                      {r.temas.length} temas · {r.actores.length} actores · {r.briefs || "sin brief"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.ejemplo && <Insignia>Ejemplo</Insignia>}
                    {activo ? (
                      <Insignia tono="marca">Activo</Insignia>
                    ) : (
                      <Boton tamano="sm" variante="secundario" onClick={() => setRadarActivo(r.id)}>
                        Activar
                      </Boton>
                    )}
                    {!r.ejemplo && (
                      <Boton tamano="sm" variante="fantasma" onClick={() => eliminarRadar(r.id)} aria-label={`Eliminar ${r.nombre}`}>
                        <Trash2 size={14} strokeWidth={2} aria-hidden />
                      </Boton>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Tarjeta>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-6">
          <Tarjeta>
            <label htmlFor="cliente" className="text-chico font-semibold">
              Nombre del cliente
            </label>
            <p className="text-dato text-muted">Aparece en el saludo de Hoy.</p>
            <Entrada id="cliente" value={v.cliente} onChange={(e) => setVistaUsuario({ ...v, cliente: e.target.value })} className="mt-2 max-w-sm" />
          </Tarjeta>

          <Tarjeta relleno={false}>
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-chico font-semibold">Pestañas del menú</h2>
              <p className="text-dato text-muted">Las que apagues desaparecen del menú y de los recuadros de Hoy.</p>
            </div>
            {secciones.map((s) => (
              <Interruptor key={s.href} etiqueta={s.nombre} on={s.href === "/hoy" || v.pestanas.includes(s.href)} bloqueado={s.href === "/hoy"} onClick={() => alternarPestana(s.href)} />
            ))}
          </Tarjeta>

          <Tarjeta relleno={false}>
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-chico font-semibold">Bloques de Hoy</h2>
              <p className="text-dato text-muted">Lo que se muestra en la pestaña principal.</p>
            </div>
            {bloques.map((b) => (
              <Interruptor
                key={b.id}
                etiqueta={b.nombre}
                ayuda={b.ayuda}
                on={v.bloquesHoy[b.id]}
                onClick={() => setVistaUsuario({ ...v, bloquesHoy: { ...v.bloquesHoy, [b.id]: !v.bloquesHoy[b.id] } })}
              />
            ))}
          </Tarjeta>
        </div>

        {/* Resumen en vivo de lo que verá el usuario */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Tarjeta>
            <h2 className="text-chico font-semibold">Así lo verá {v.cliente || "el cliente"}</h2>
            <p className="mt-3 text-dato font-medium text-muted">Menú</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {visibles.map((s) => (
                <li key={s.href}>
                  <Chip activo>
                    <s.Icono size={14} strokeWidth={1.75} aria-hidden /> {s.nombre}
                  </Chip>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-dato font-medium text-muted">En Hoy</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {bloques.map((b) => (
                <li key={b.id} className={cn("flex items-center gap-2 text-chico", v.bloquesHoy[b.id] ? "text-text" : "text-muted line-through")}>
                  <Check size={14} strokeWidth={2} aria-hidden className={v.bloquesHoy[b.id] ? "text-signal" : "invisible"} />
                  {b.nombre}
                </li>
              ))}
            </ul>
          </Tarjeta>
        </aside>
      </div>
    </div>
  );
}
