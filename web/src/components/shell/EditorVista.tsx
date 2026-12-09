"use client";

import { ChevronDown, ChevronUp, ImagePlus, Lock, ShieldAlert, Trash2 } from "lucide-react";
import { useId, useState, type ChangeEvent } from "react";
import { cn } from "@/lib/cn";
import { Boton } from "../ui/Boton";
import { Entrada } from "../ui/Campo";
import { Tarjeta } from "../ui/Tarjeta";
import { catalogo, type BloqueHoy, type IdElemento, type IdSeccion, type VistaRadar } from "./catalogo";

/** Interruptor accesible (role=switch). */
export function Interruptor({
  on,
  onClick,
  etiqueta,
  ayuda,
  bloqueado,
  inactivo,
  className,
}: {
  on: boolean;
  onClick?: () => void;
  etiqueta: string;
  ayuda?: string;
  /** Siempre encendido (Hoy). */
  bloqueado?: boolean;
  /** Su sección está apagada: se ve atenuado y no se puede tocar. */
  inactivo?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on && !inactivo}
      disabled={bloqueado || inactivo}
      onClick={onClick}
      className={cn("flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2 text-left disabled:cursor-not-allowed", className)}
    >
      <span className="min-w-0 flex-1">
        <span className={cn("flex items-center gap-1.5 text-chico font-medium", inactivo && "text-muted")}>
          {etiqueta}
          {bloqueado && <Lock size={12} strokeWidth={2} aria-label="Siempre visible" className="text-muted" />}
        </span>
        {ayuda && <span className="block text-dato text-muted">{ayuda}</span>}
      </span>
      <span className={cn("relative h-5 w-9 shrink-0 rounded-pildora transition-colors", on && !inactivo ? "bg-signal" : "bg-border-strong", (bloqueado || inactivo) && "opacity-60")} aria-hidden>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-pildora bg-surface shadow-e1 transition-transform", on && !inactivo ? "translate-x-4" : "translate-x-0.5")} />
      </span>
    </button>
  );
}

/** Botones «subir» y «bajar»: ordenar con teclado y en el celular, sin arrastrar. */
function Mover({ nombre, onSubir, onBajar }: { nombre: string; onSubir?: () => void; onBajar?: () => void }) {
  return (
    <span className="flex shrink-0 gap-0.5">
      <Boton tamano="sm" variante="fantasma" onClick={onSubir} disabled={!onSubir} aria-label={`Subir ${nombre}`} className="w-9 px-0 disabled:opacity-30">
        <ChevronUp size={16} strokeWidth={2} aria-hidden />
      </Boton>
      <Boton tamano="sm" variante="fantasma" onClick={onBajar} disabled={!onBajar} aria-label={`Bajar ${nombre}`} className="w-9 px-0 disabled:opacity-30">
        <ChevronDown size={16} strokeWidth={2} aria-hidden />
      </Boton>
    </span>
  );
}

function mover<T>(lista: T[], i: number, paso: -1 | 1): T[] {
  const j = i + paso;
  if (j < 0 || j >= lista.length) return lista;
  const nueva = [...lista];
  [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
  return nueva;
}

export const LOGO_MAX_KB = 150;
const LOGO_TIPOS = ["image/png", "image/jpeg", "image/webp"];

/** Lee el logo como imagen incrustada. Devuelve el motivo si no se puede usar. */
function leerLogo(archivo: File): Promise<{ logo?: string; error?: string }> {
  if (!LOGO_TIPOS.includes(archivo.type)) return Promise.resolve({ error: `«${archivo.name}» no es PNG, JPG ni WebP. Solo se aceptan esos tres formatos.` });
  if (archivo.size > LOGO_MAX_KB * 1024)
    return Promise.resolve({ error: `«${archivo.name}» pesa ${Math.ceil(archivo.size / 1024)} KB. El límite es ${LOGO_MAX_KB} KB: prueba con una versión más liviana.` });
  return new Promise((ok) => {
    const lector = new FileReader();
    lector.onload = () => ok({ logo: String(lector.result) });
    lector.onerror = () => ok({ error: "No se pudo leer el archivo." });
    lector.readAsDataURL(archivo);
  });
}

/**
 * Lo que ve el usuario de UN radar: nombre y logo del cliente, secciones,
 * funciones y orden. Lo usan el paso «Acceso y vista» del asistente y
 * «Configurar vista».
 */
export function EditorVista({ vista, onCambio, protagonista = "" }: { vista: VistaRadar; onCambio: (v: VistaRadar) => void; protagonista?: string }) {
  const id = useId();
  const [errorLogo, setErrorLogo] = useState("");
  const apagado = (x: IdElemento) => vista.apagadas.includes(x);
  const alternar = (x: IdElemento) => onCambio({ ...vista, apagadas: apagado(x) ? vista.apagadas.filter((a) => a !== x) : [...vista.apagadas, x] });

  /* Hoy va siempre primera: solo se ordena lo de debajo. */
  const resto: IdSeccion[] = vista.orden.filter((s) => s !== "/hoy");
  const moverSeccion = (s: IdSeccion, paso: -1 | 1) => onCambio({ ...vista, orden: ["/hoy", ...mover(resto, resto.indexOf(s), paso)] });
  const moverBloque = (b: BloqueHoy, paso: -1 | 1) => onCambio({ ...vista, ordenHoy: mover(vista.ordenHoy, vista.ordenHoy.indexOf(b), paso) });

  async function elegirLogo(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    const { logo, error } = await leerLogo(archivo);
    setErrorLogo(error ?? "");
    if (logo) onCambio({ ...vista, logo });
  }

  return (
    <div className="flex flex-col gap-6">
      <Tarjeta>
        <h2 className="text-chico font-semibold">Identidad del cliente</h2>
        <p className="text-dato text-muted">Aparece en el saludo de Hoy y en el encabezado.</p>
        <label htmlFor={`${id}-cliente`} className="mt-4 block text-chico font-medium">
          Nombre del cliente
        </label>
        <Entrada
          id={`${id}-cliente`}
          value={vista.cliente}
          onChange={(e) => onCambio({ ...vista, cliente: e.target.value })}
          placeholder={protagonista || "Ej.: Equipo de campaña"}
          className="mt-1.5 max-w-sm"
        />
        <p className="mt-4 text-chico font-medium">Logo</p>
        <p className="text-dato text-muted">
          PNG, JPG o WebP de hasta {LOGO_MAX_KB} KB. Sin logo, se muestra solo el nombre.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {vista.logo && (
            // eslint-disable-next-line @next/next/no-img-element -- imagen incrustada (data URL) que sube el admin.
            <img src={vista.logo} alt={vista.cliente || protagonista || "Logo del cliente"} className="h-10 max-w-32 rounded-control border border-border bg-surface object-contain p-1" />
          )}
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3.5 text-chico font-medium shadow-e1 focus-within:ring-2 focus-within:ring-signal hover:bg-surface-2 md:min-h-9">
            <ImagePlus size={14} strokeWidth={2} aria-hidden />
            {vista.logo ? "Cambiar logo" : "Subir logo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={elegirLogo} className="sr-only" />
          </label>
          {vista.logo && (
            <Boton variante="fantasma" onClick={() => onCambio({ ...vista, logo: undefined })}>
              <Trash2 size={14} strokeWidth={2} aria-hidden /> Quitar logo
            </Boton>
          )}
        </div>
        {errorLogo && (
          <p role="alert" className="mt-2 text-dato text-falso">
            {errorLogo}
          </p>
        )}
      </Tarjeta>

      <Tarjeta relleno={false}>
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-chico font-semibold">Secciones y funciones</h2>
          <p className="text-dato text-muted">Lo que apagues desaparece del menú, de la paleta (⌘K), de los atajos y de los enlaces. Ordénalas con las flechas.</p>
        </div>
        <ul>
          {vista.orden.map((sid) => {
            const s = catalogo.find((c) => c.id === sid)!;
            const esHoy = sid === "/hoy";
            const i = resto.indexOf(sid);
            const seccionOn = esHoy || !apagado(sid);
            /* En Hoy, los bloques van en el orden de ordenHoy y también se mueven. */
            const funciones = esHoy ? vista.ordenHoy.map((b) => ({ ...s.funciones.find((f) => f.id === `hoy:${b}`)!, bloque: b })) : s.funciones.map((f) => ({ ...f, bloque: undefined }));
            return (
              <li key={sid} className="border-b border-border px-4 last:border-b-0">
                <div className="flex items-center gap-2">
                  <Interruptor etiqueta={s.nombre} on={seccionOn} bloqueado={esHoy} onClick={() => alternar(sid)} />
                  {esHoy ? (
                    <span className="w-[4.625rem] shrink-0 text-center text-dato text-muted">Primera</span>
                  ) : (
                    <Mover nombre={s.nombre} onSubir={i > 0 ? () => moverSeccion(sid, -1) : undefined} onBajar={i < resto.length - 1 ? () => moverSeccion(sid, 1) : undefined} />
                  )}
                </div>
                {funciones.length > 0 && (
                  <ul className="mb-2 ml-3 border-l border-border pl-3" aria-label={`Funciones de ${s.nombre}`}>
                    {funciones.map((f, j) => (
                      <li key={f.id} className="flex items-center gap-2">
                        <Interruptor etiqueta={f.nombre} ayuda={f.ayuda} on={!apagado(f.id)} inactivo={!seccionOn} onClick={() => alternar(f.id)} />
                        {f.bloque && (
                          <Mover
                            nombre={f.nombre}
                            onSubir={j > 0 ? () => moverBloque(f.bloque!, -1) : undefined}
                            onBajar={j < funciones.length - 1 ? () => moverBloque(f.bloque!, 1) : undefined}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        <p className="flex items-start gap-2 border-t border-border px-4 py-3 text-dato text-muted">
          <ShieldAlert size={14} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0" />
          Ocultar no es proteger: mientras no haya usuarios reales, cualquiera con acceso a este navegador puede pasar a modo administrador.
        </p>
      </Tarjeta>
    </div>
  );
}
