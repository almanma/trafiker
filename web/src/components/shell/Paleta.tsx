"use client";

import * as D from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { NotaIndice } from "@/datos/tipos";
import { leerIndice } from "@/servicios/acciones";
import { useApp } from "./Estado";
import { seccionesEnOrden, secundarias } from "./Navegacion";

/**
 * Paleta de comandos (⌘K). Vive en su propio archivo para que cmdk (~19 KB)
 * se descargue solo la primera vez que alguien la abre, no en cada página.
 */
export function Paleta() {
  const { paletaAbierta, setPaletaAbierta, abrirNoticia, alternarTema, setAyudaAbierta, puedeUsar, radarActivo, modo, notasDelDia, enBase } = useApp();
  /* Con la base, las notas del radar activo se piden cada vez que se abre (siempre al día). */
  const [deBase, setDeBase] = useState<{ radar: string; notas: NotaIndice[] } | null>(null);
  useEffect(() => {
    if (!enBase || !paletaAbierta) return;
    let vigente = true;
    leerIndice(radarActivo.id).then(
      (notas) => vigente && setDeBase({ radar: radarActivo.id, notas }),
      () => vigente && setDeBase({ radar: radarActivo.id, notas: [] }),
    );
    return () => {
      vigente = false;
    };
  }, [enBase, paletaAbierta, radarActivo.id]);
  const notas = enBase ? (deBase?.radar === radarActivo.id ? deBase.notas : []) : notasDelDia;
  /* Solo lo que se ve en el radar activo; las pantallas de administrador, solo para el admin. */
  const destinos = [...seccionesEnOrden(radarActivo.vista.orden).filter((s) => puedeUsar(s.href)), ...(modo === "admin" ? secundarias : [])];
  const router = useRouter();
  const ir = (href: string) => {
    setPaletaAbierta(false);
    router.push(href);
  };
  const itemCls = "flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-3 text-chico text-text data-[selected=true]:bg-surface-2 md:min-h-9";
  const grupoCls = "px-1 pb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-dato [&_[cmdk-group-heading]]:text-muted";
  return (
    <D.Root open={paletaAbierta} onOpenChange={setPaletaAbierta}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-text/25 backdrop-blur-[2px]" />
        <D.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[10vh] z-50 w-[calc(100vw-32px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-panel border border-border bg-surface shadow-e3"
        >
          <D.Title className="sr-only">Paleta de comandos</D.Title>
          <Command label="Paleta de comandos" loop>
            <div className="flex items-center gap-2 border-b border-border px-4">
              <Search size={16} strokeWidth={1.5} className="text-muted" aria-hidden />
              <Command.Input placeholder="Busca una noticia, sección o acción" className="h-12 w-full bg-transparent text-cuerpo text-text outline-none placeholder:text-muted" />
            </div>
            <Command.List className="max-h-[60vh] overflow-y-auto py-2">
              <Command.Empty className="px-4 py-6 text-chico text-muted">Nada con ese nombre. Prueba con un tema o un medio.</Command.Empty>
              <Command.Group heading="Ir a" className={grupoCls}>
                {destinos.map((s) => (
                  <Command.Item key={s.href} value={`ir ${s.nombre}`} onSelect={() => ir(s.href)} className={itemCls}>
                    <s.Icono size={16} strokeWidth={1.5} aria-hidden className="text-muted" />
                    {s.nombre}
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Noticias de hoy" className={grupoCls}>
                {/* Solo las notas que entraron al radar activo. */}
                {notas.map((n) => (
                  <Command.Item
                    key={n.id}
                    value={`${n.titular} ${n.tema}`}
                    onSelect={() => {
                      setPaletaAbierta(false);
                      abrirNoticia(n.id);
                    }}
                    className={itemCls}
                  >
                    <span className="truncate">{n.titular}</span>
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Acciones" className={grupoCls}>
                <Command.Item value="cambiar tema claro oscuro" onSelect={() => { alternarTema(); setPaletaAbierta(false); }} className={itemCls}>
                  Cambiar tema claro u oscuro
                </Command.Item>
                <Command.Item value="ayuda atajos teclado" onSelect={() => { setPaletaAbierta(false); setAyudaAbierta(true); }} className={itemCls}>
                  Ver atajos de teclado
                </Command.Item>
                <Command.Item value="cerrar sesion salir" onSelect={() => ir("/login")} className={itemCls}>
                  Cerrar sesión
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
