"use client";

import { Check, Eye, Plus, RotateCcw, Target, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorDiscurso } from "@/app/onboarding/EditorDiscurso";
import { EditorOtrosNombres, EditorRelaciones } from "@/app/onboarding/EditorEntorno";
import { nombreLectura } from "@/app/onboarding/PasoMedios";
import { Boton, Chip, clasesBoton } from "@/components/ui/Boton";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { useApp } from "@/components/shell/Estado";
import { EditorVista } from "@/components/shell/EditorVista";
import { bloquesHoy, visibleParaUsuario, vistaInicial } from "@/components/shell/catalogo";
import { seccionesEnOrden } from "@/components/shell/Navegacion";
import { nombreCliente } from "@/components/shell/Shell";
import { Insignia } from "@/components/ui/Insignia";
import { cn } from "@/lib/cn";

const esEnlace = (u: string) => /^https?:\/\//i.test(u);

export function VistaAdmin() {
  const { setModo, radares, radarActivo: r, setRadarActivo, actualizarRadar, eliminarRadar } = useApp();
  const router = useRouter();
  /* Abre la vista de usuario del radar elegido. */
  const verRadar = (id: string) => {
    setRadarActivo(id);
    setModo("usuario");
    router.push("/hoy");
  };
  const v = r.vista;
  const visibles = seccionesEnOrden(v.orden).filter((s) => visibleParaUsuario(v, s.href));
  const bloquesVisibles = v.ordenHoy.filter((b) => visibleParaUsuario(v, `hoy:${b}`));
  const medios = [...r.lecturas.map((l) => ({ nombre: nombreLectura(l), url: "" })), ...r.mediosPropios.map((m) => ({ nombre: `${m.nombre} (propio)`, url: m.url }))];

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-dato font-medium text-signal">Administrador</p>
          <h1 className="mt-1 text-hero">Vista de usuario</h1>
          <p className="mt-1 max-w-lectura text-cuerpo text-muted">Decide qué ve cada cliente, radar por radar. Los cambios se guardan solos en este navegador.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton variante="fantasma" onClick={() => actualizarRadar(r.id, { vista: vistaInicial(r.protagonista ?? "") })}>
            <RotateCcw size={14} strokeWidth={2} aria-hidden /> Restablecer este radar
          </Boton>
          <Boton variante="primario" onClick={() => verRadar(r.id)}>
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
              <p className="text-dato text-muted">Toca el nombre de un radar para abrir su vista de usuario. «Activar» lo deja listo para configurarlo aquí abajo.</p>
            </div>
            <Link href="/configurar" className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-chico font-medium shadow-e1 hover:bg-surface-2">
              <Plus size={14} strokeWidth={2} aria-hidden /> Nuevo radar
            </Link>
          </div>
          <ul>
            {radares.map((x) => {
              const activo = x.id === r.id;
              return (
                <li key={x.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-3 last:border-b-0", activo && "bg-signal-suave/50")}>
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => verRadar(x.id)} className="text-left text-cuerpo font-semibold text-signal underline-offset-2 hover:underline">
                      {x.nombre}
                    </button>
                    <p className="text-dato text-muted">
                      {x.protagonista ? `${x.protagonista} · ` : ""}
                      {x.territorio} · {x.objetivo} · {x.tamano}
                    </p>
                    <p className="text-dato text-muted">
                      {x.temas.length} temas · {x.actores.length} actores · {x.lecturas.length + x.mediosPropios.length} medios · {x.briefs || "sin brief"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {x.ejemplo && <Insignia>Ejemplo</Insignia>}
                    {activo ? (
                      <Insignia tono="marca">Activo</Insignia>
                    ) : (
                      <Boton tamano="sm" variante="secundario" onClick={() => setRadarActivo(x.id)}>
                        Activar
                      </Boton>
                    )}
                    {!x.ejemplo && (
                      <Boton tamano="sm" variante="fantasma" onClick={() => eliminarRadar(x.id)} aria-label={`Eliminar ${x.nombre}`}>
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

      <section aria-labelledby="titulo-config" className="mt-8">
        <h2 id="titulo-config" className="text-tarjeta">
          Configuración de «{r.nombre}»
        </h2>
        <p className="mt-1 text-dato text-muted">Solo afecta a este radar. Para configurar otro, actívalo en la lista de arriba.</p>

        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-6">
            <EditorVista vista={v} protagonista={r.protagonista} onCambio={(vista) => actualizarRadar(r.id, { vista })} />

            {/* Lo que usa el criterio de selección para decidir qué notas entran. Solo administradores. */}
            <Tarjeta>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-chico font-semibold">Criterio de selección</h2>
                  <p className="text-dato text-muted">Decide qué notas entran a este radar y con qué nivel. Solo administradores: el cliente no ve las relaciones.</p>
                </div>
                <Link href="/calibrar" className={clasesBoton("secundario", "shrink-0", "sm")}>
                  <Target size={14} strokeWidth={2} aria-hidden /> Calibrar criterio
                </Link>
              </div>
              <p className="mt-4 text-chico font-medium">Territorio</p>
              {r.territorioIds.length ? (
                <p className="text-chico">{r.territorio}</p>
              ) : (
                <p className="text-dato text-muted">
                  Sin dato{r.territorio ? ` («${r.territorio}» no coincide con ningún departamento)` : ""}. Las notas solo entran por nombres, actores o palabras clave.
                </p>
              )}
              <div className="mt-4">
                <EditorOtrosNombres sinDato valor={r.otrosNombres} onCambio={(otrosNombres) => actualizarRadar(r.id, { otrosNombres })} />
              </div>
              <p className="mt-5 text-chico font-medium">Relación de cada actor con el protagonista</p>
              <p className="mb-1.5 text-dato text-muted">Rival, aliado o partido, y entidad o cargo suben sus notas a nivel «Cercana».</p>
              <EditorRelaciones actores={r.actores} relaciones={r.relaciones} onCambio={(relaciones) => actualizarRadar(r.id, { relaciones })} />
            </Tarjeta>

            {/* Datos del radar que el usuario nunca ve */}
            <Tarjeta>
              <h2 className="text-chico font-semibold">Discurso y medios</h2>
              <p className="text-dato text-muted">Solo administradores: el cliente no ve estos datos. Lo vacío aparece como «sin dato».</p>
              <div className="mt-4">
                <EditorDiscurso sinDato valor={{ tono: r.tono, claves: r.claves, postura: r.postura }} onCambio={(d) => actualizarRadar(r.id, d)} />
              </div>
              <p className="mt-5 text-chico font-medium">Medios</p>
              {medios.length ? (
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {medios.map((m) => (
                    <li key={m.nombre} className="rounded-pildora border border-border px-2.5 py-0.5 text-dato">
                      {m.url && esEnlace(m.url) ? (
                        <a href={m.url} target="_blank" rel="noreferrer" className="text-signal underline-offset-2 hover:underline">
                          {m.nombre}
                        </a>
                      ) : (
                        m.nombre
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-dato text-muted">Sin dato.</p>
              )}
            </Tarjeta>
          </div>

          {/* Resumen en vivo de lo que verá el usuario */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <Tarjeta>
              <h2 className="text-chico font-semibold">Así lo verá {nombreCliente(r)}</h2>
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
              <p className="mt-4 text-dato font-medium text-muted">En Hoy, en este orden</p>
              <ul className="mt-1.5 flex flex-col gap-1">
                {v.ordenHoy.map((b) => {
                  const on = bloquesVisibles.includes(b);
                  return (
                    <li key={b} className={cn("flex items-center gap-2 text-chico", on ? "text-text" : "text-muted line-through")}>
                      <Check size={14} strokeWidth={2} aria-hidden className={on ? "text-signal" : "invisible"} />
                      {bloquesHoy.find((x) => x.id === b)?.nombre}
                      <span className="sr-only">{on ? "(visible)" : "(oculto)"}</span>
                    </li>
                  );
                })}
              </ul>
            </Tarjeta>
          </aside>
        </div>
      </section>
    </div>
  );
}
