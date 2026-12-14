"use client";

import * as Popover from "@radix-ui/react-popover";
import { CalendarDays, Check, ChevronDown, CircleCheck, CircleX, Eye, EyeOff, Info, Lock, LogOut, Menu, Moon, Plus, Search, ShieldCheck, Sun } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { salir } from "@/app/login/acciones";
import { cn } from "@/lib/cn";
import { esRutaAdmin } from "@/lib/rutas";
import { fechaCorta } from "@/lib/fecha";
import { IconoRadar } from "../firma/Iconos";
import { noticiaPorId } from "@/mocks/noticias";
import type { Noticia } from "@/mocks/tipos";
import { leerNoticia } from "@/servicios/acciones";
import { DatosEjemplo } from "../firma/Basicos";
import { DetalleNoticia } from "../firma/DetalleNoticia";
import { SkeletonDetalle } from "../firma/Skeletons";
import { Wordmark } from "../firma/Wordmark";
import { Dialogo, Drawer } from "../ui/Dialogo";
import { Tooltip } from "../ui/Tooltip";
import { seccionDeRuta, type IdElemento } from "./catalogo";
import { useApp } from "./Estado";
import { MarcaOculto } from "./MarcaOculto";
import { administracion, atajos, herramientas, secciones, seccionesEnOrden, secundarias } from "./Navegacion";

function activa(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

/* ───────────── Barra lateral (tablet y escritorio) ─────────────
   Tablet: riel de 76 px con icono y etiqueta debajo.
   Escritorio: 240 px con icono, nombre y atajo. La sección activa lleva una
   pastilla que se desliza entre ítems (layoutId).                          */
function MarcaK({ className }: { className?: string }) {
  return (
    <svg width="28" height="28" viewBox="0 0 36 36" aria-hidden className={cn("text-text", className)}>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 6 V30" strokeWidth="3.2" />
        <path d="M11.5 21 H15 L17.4 15 L20.2 24 L22.8 10" strokeWidth="2.2" />
        <path d="M14.5 20 L24 30" strokeWidth="3" />
      </g>
      <circle cx="23.6" cy="9" r="2.4" className="fill-signal" />
    </svg>
  );
}

function ItemRiel({ href, nombre, Icono, tecla, secundario = false, marca }: { href: string; nombre: string; Icono: (typeof secciones)[number]["Icono"] | (typeof secundarias)[number]["Icono"]; tecla?: string; secundario?: boolean; marca?: IdElemento }) {
  const pathname = usePathname();
  const on = activa(pathname, href);
  return (
    <li>
      <Link
        href={href}
        aria-current={on ? "page" : undefined}
        title={nombre}
        className={cn(
          "group relative flex flex-col items-center gap-1 rounded-control px-1 py-2 text-dato font-medium transition-colors duration-150 ease-[var(--ease-base)]",
          "lg:h-9 lg:flex-row lg:gap-2.5 lg:px-2.5 lg:py-0 lg:text-chico",
          on ? "text-text" : "text-muted hover:bg-surface-2 hover:text-text",
        )}
      >
        {on && (
          <motion.span
            layoutId="riel-activo"
            transition={{ type: "spring", stiffness: 520, damping: 42 }}
            className="absolute inset-0 rounded-control border border-border bg-surface shadow-e1"
            aria-hidden
          />
        )}
        <Icono size={secundario ? 16 : 18} strokeWidth={1.75} aria-hidden className={cn("relative shrink-0", on && "text-signal")} />
        <span className={cn("relative max-w-full truncate text-center lg:text-left", secundario && "lg:text-chico")}>
          <span className="lg:hidden">{nombre.split(" ")[0]}</span>
          <span className="hidden lg:inline">{nombre}</span>
        </span>
        {marca && <MarcaOculto id={marca} compacta className="relative max-lg:absolute max-lg:right-1 max-lg:top-1" />}
        {tecla && (
          <kbd className="relative ml-auto hidden font-sans text-dato text-muted opacity-0 transition-opacity group-hover:opacity-100 lg:inline" aria-hidden>
            G {tecla}
          </kbd>
        )}
      </Link>
    </li>
  );
}

/** Cambia al modo usuario y lleva a Hoy. */
function useVerComoUsuario() {
  const { setModo } = useApp();
  const router = useRouter();
  return () => {
    setModo("usuario");
    router.push("/hoy");
  };
}

function Riel() {
  const { modo, puedeUsar, radarActivo } = useApp();
  const verComoUsuario = useVerComoUsuario();
  return (
    <nav
      aria-label="Secciones"
      className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-border bg-surface-2/60 px-2 py-4 md:flex lg:w-60 lg:px-3"
    >
      <Link href="/hoy" className="mb-6 flex h-11 items-center justify-center rounded-control lg:justify-start lg:px-2" aria-label="Trafiker, ir a Hoy">
        <MarcaK className="lg:hidden" />
        <Wordmark alto={24} className="hidden lg:block" />
      </Link>
      {modo === "admin" && (
        <ul className="mb-4 flex flex-col gap-0.5 border-b border-border pb-3">
          <li className="mb-1 hidden px-2.5 text-dato font-medium text-muted lg:block">Administrador</li>
          {administracion.map((s) => (
            <ItemRiel key={s.href} href={s.href} nombre={s.nombre} Icono={s.Icono} />
          ))}
        </ul>
      )}
      <p className="mb-1 hidden px-2.5 text-dato font-medium text-muted lg:block">Radar</p>
      <ul className="flex flex-col gap-0.5">
        {seccionesEnOrden(radarActivo.vista.orden)
          .filter((s) => puedeUsar(s.href))
          .map((s) => (
            <ItemRiel key={s.href} href={s.href} nombre={s.nombre} Icono={s.Icono} tecla={s.tecla} marca={s.href} />
          ))}
      </ul>
      {modo === "admin" && (
        <ul className="mt-auto flex flex-col gap-0.5 border-t border-border pt-3">
          {herramientas.map((s) => (
            <ItemRiel key={s.href} href={s.href} nombre={s.nombre} Icono={s.Icono} secundario />
          ))}
          <li>
            <button
              type="button"
              onClick={verComoUsuario}
              title="Ver como usuario"
              className="flex w-full flex-col items-center gap-1 rounded-control bg-signal-suave px-1 py-2 text-dato font-medium text-signal transition-colors hover:bg-signal hover:text-sobre-senal lg:h-9 lg:flex-row lg:gap-2.5 lg:px-2.5 lg:py-0 lg:text-chico"
            >
              <Eye size={16} strokeWidth={1.75} aria-hidden className="shrink-0" />
              <span className="lg:hidden">Usuario</span>
              <span className="hidden lg:inline">Ver como usuario</span>
            </button>
          </li>
        </ul>
      )}
    </nav>
  );
}

/* ───────────── Barra inferior (móvil) ───────────── */
function BarraInferior() {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const { modo, puedeUsar, radarActivo } = useApp();
  const verComoUsuario = useVerComoUsuario();
  const visibles = seccionesEnOrden(radarActivo.vista.orden).filter((s) => puedeUsar(s.href));
  return (
    <>
      <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        <ul className="grid grid-cols-6">
          {visibles
            .filter((s) => s.movil)
            .map((s) => {
              const on = activa(pathname, s.href);
              return (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    aria-current={on ? "page" : undefined}
                    className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-dato font-medium tracking-tight", on ? "text-signal" : "text-muted")}
                  >
                    <span className="relative grid h-7 w-12 place-items-center">
                      {on && (
                        <motion.span
                          layoutId="inferior-activo"
                          transition={{ type: "spring", stiffness: 520, damping: 42 }}
                          className="absolute inset-0 rounded-pildora bg-signal-suave"
                          aria-hidden
                        />
                      )}
                      <s.Icono size={20} strokeWidth={1.75} aria-hidden className="relative" />
                      <MarcaOculto id={s.href} compacta className="absolute -right-1 -top-1" />
                    </span>
                    <span className="max-w-full truncate text-[0.6875rem] tracking-tighter min-[400px]:text-dato min-[400px]:tracking-tight">{s.nombre === "Verificación" ? "Verificar" : s.nombre}</span>
                  </Link>
                </li>
              );
            })}
          <li>
            <button type="button" onClick={() => setMenu(true)} className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-dato font-medium text-muted" aria-haspopup="dialog">
              <span className="grid h-7 w-12 place-items-center">
                <Menu size={20} strokeWidth={1.75} aria-hidden />
              </span>
              <span>Menú</span>
            </button>
          </li>
        </ul>
      </nav>
      <Dialogo abierto={menu} onCambio={setMenu} titulo="Menú">
        <ul className="flex flex-col">
          {[...visibles.filter((s) => !s.movil), ...(modo === "admin" ? secundarias : [])].map((s) => (
            <li key={s.href}>
              <Link href={s.href} onClick={() => setMenu(false)} className="flex min-h-12 items-center gap-3 border-b border-border text-cuerpo last:border-b-0">
                <s.Icono size={18} strokeWidth={1.75} aria-hidden className="text-muted" />
                {s.nombre}
                {"tecla" in s && <MarcaOculto id={s.href} className="ml-auto" />}
              </Link>
            </li>
          ))}
          {modo === "admin" && (
            <li>
              <button type="button" onClick={() => (setMenu(false), verComoUsuario())} className="flex min-h-12 w-full items-center gap-3 text-cuerpo font-medium text-signal">
                <Eye size={18} strokeWidth={1.75} aria-hidden />
                Ver como usuario
              </button>
            </li>
          )}
        </ul>
      </Dialogo>
    </>
  );
}

/* ───────────── Barra superior ───────────── */
function Selector({ icono, valor, children, etiqueta }: { icono?: ReactNode; valor: string; children: (cerrar: () => void) => ReactNode; etiqueta: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Popover.Root open={abierto} onOpenChange={setAbierto}>
      <Popover.Trigger
        aria-label={etiqueta}
        className="inline-flex min-h-11 min-w-0 max-w-[11rem] items-center gap-1.5 rounded-control px-2.5 text-chico font-medium text-text transition-colors hover:bg-surface-2 data-[state=open]:bg-surface-2 md:min-h-9 md:max-w-none"
      >
        {icono}
        <span className="truncate">{valor}</span>
        <ChevronDown size={14} strokeWidth={1.5} className="shrink-0 text-muted" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={16} className="z-50 min-w-56 rounded-panel border border-border bg-surface p-1.5 shadow-e3">
          {children(() => setAbierto(false))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Opcion({ activa, children, onClick }: { activa: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-11 w-full items-center justify-between gap-4 rounded-control px-2.5 text-left text-chico hover:bg-surface-2 md:min-h-9">
      {children}
      {activa && <Check size={14} strokeWidth={1.5} className="text-signal" aria-hidden />}
    </button>
  );
}

const fechas = ["2026-11-24", "2026-11-23", "2026-11-22", "2026-11-21"];

/** true cuando la página bajó más de 4 px: la barra superior gana sombra. */
function useConScroll() {
  const [con, setCon] = useState(false);
  useEffect(() => {
    const f = () => setCon(window.scrollY > 4);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  return con;
}

function BarraSuperior() {
  const { tema, alternarTema, setPaletaAbierta, radares, radarActivo, setRadarActivo, modo, cuenta } = useApp();
  const [fecha, setFecha] = useState(fechas[0]);
  const conScroll = useConScroll();
  return (
    <header
      className={cn(
        "sticky top-0 z-20 border-b bg-bg/85 backdrop-blur-md transition-[box-shadow,border-color] duration-200 ease-[var(--ease-base)]",
        conScroll ? "border-transparent shadow-e2" : "border-border",
      )}
    >
      <div className="mx-auto flex h-14 max-w-contenido items-center gap-1 px-2 md:gap-2 md:px-8">
        <Link href="/hoy" className="mr-1 flex min-h-11 items-center rounded-control px-1 md:hidden" aria-label="Trafiker, ir a Hoy">
          <Wordmark alto={22} />
        </Link>
        {/* Selector de radares: uno por cliente o campaña */}
        <Selector etiqueta="Radar" icono={<IconoRadar size={14} strokeWidth={1.75} className="text-signal" aria-hidden />} valor={radarActivo.nombre}>
          {(cerrar) => (
            <>
              <p className="px-2.5 pb-1 pt-1.5 text-dato font-medium text-muted">
                {radares.length} {radares.length === 1 ? "radar" : "radares"}
              </p>
              {radares.map((r) => (
                <Opcion
                  key={r.id}
                  activa={r.id === radarActivo.id}
                  onClick={() => {
                    setRadarActivo(r.id);
                    cerrar();
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{r.nombre}</span>
                    <span className="block truncate text-dato text-muted">
                      {r.territorio} · {r.objetivo}
                    </span>
                  </span>
                </Opcion>
              ))}
              {modo === "admin" && (
                <Link href="/configurar" onClick={cerrar} className="mt-1 flex min-h-10 items-center gap-2 border-t border-border px-2.5 pt-1 text-chico font-medium text-signal hover:text-signal-hover">
                  <Plus size={14} strokeWidth={2} aria-hidden /> Nuevo radar
                </Link>
              )}
            </>
          )}
        </Selector>
        <IdentidadCliente />
        <div className="hidden sm:block">
          <Selector etiqueta="Fecha del brief" icono={<CalendarDays size={14} strokeWidth={1.5} className="text-muted" aria-hidden />} valor={fechaCorta(fecha)}>
            {(cerrar) =>
              fechas.map((f) => (
                <Opcion
                  key={f}
                  activa={f === fecha}
                  onClick={() => {
                    setFecha(f);
                    cerrar();
                  }}
                >
                  <span className="tabular">{fechaCorta(f)}</span>
                </Opcion>
              ))
            }
          </Selector>
        </div>
        <span className="ml-auto hidden lg:block">
          <DatosEjemplo />
        </span>
        <button
          type="button"
          onClick={() => setPaletaAbierta(true)}
          className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-control border border-border bg-surface px-2.5 text-chico text-muted shadow-e1 transition-colors hover:border-border-strong hover:text-text md:min-h-9 lg:ml-3 lg:w-64"
          aria-label="Abrir la paleta de comandos"
        >
          <Search size={14} strokeWidth={1.75} aria-hidden />
          <span className="hidden md:inline">Buscar o ir a…</span>
          <kbd className="ml-auto hidden rounded-[4px] border border-border bg-surface-2 px-1.5 font-sans text-dato md:inline">⌘K</kbd>
        </button>
        <Tooltip texto={tema === "dark" ? "Modo claro" : "Modo oscuro"} lado="abajo" alinear="fin">
          <button
            type="button"
            onClick={alternarTema}
            className="grid h-11 w-11 place-items-center overflow-hidden rounded-control text-muted transition-colors hover:bg-surface-2 hover:text-text md:h-9 md:w-9"
            aria-label={tema === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={tema}
                initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 90, opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
                className="grid place-items-center"
              >
                {tema === "dark" ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
              </motion.span>
            </AnimatePresence>
          </button>
        </Tooltip>
        {cuenta && (
          <Tooltip texto={`Salir · ${cuenta.correo}`} lado="abajo" alinear="fin">
            <button
              type="button"
              onClick={async () => {
                await salir();
                /* Carga completa y sin dejar /hoy en el historial: «Atrás» vuelve a pasar por el servidor. */
                window.location.replace("/login");
              }}
              className="grid h-11 w-11 place-items-center rounded-control text-muted transition-colors hover:bg-surface-2 hover:text-text md:h-9 md:w-9"
              aria-label="Salir"
            >
              <LogOut size={16} strokeWidth={1.75} aria-hidden />
            </button>
          </Tooltip>
        )}
      </div>
    </header>
  );
}

/* ───────────── Paleta de comandos ───────────── */
/* La paleta se descarga y monta la primera vez que se abre; luego queda montada. */
const PaletaCarga = dynamic(() => import("./Paleta").then((m) => m.Paleta), { ssr: false });
function PaletaDiferida() {
  const { paletaAbierta } = useApp();
  const [montada, setMontada] = useState(false);
  if (paletaAbierta && !montada) setMontada(true);
  return montada ? <PaletaCarga /> : null;
}

/* ───────────── Atajos globales ───────────── */
function esCampoDeTexto(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

function AtajosGlobales() {
  const { setPaletaAbierta, setAyudaAbierta, puedeUsar } = useApp();
  const router = useRouter();
  const g = useRef<number>(0);
  useEffect(() => {
    /* Solo las secciones que se ven en el radar activo (el admin las ve todas). */
    const rutas = Object.fromEntries(secciones.filter((s) => puedeUsar(s.href)).map((s) => [s.tecla.toLowerCase(), s.href])) as Record<string, string>;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletaAbierta(true);
        return;
      }
      if (esCampoDeTexto(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        setPaletaAbierta(true);
        return;
      }
      if (e.key === "?") {
        setAyudaAbierta(true);
        return;
      }
      const k = e.key.toLowerCase();
      if (Date.now() - g.current < 1200 && rutas[k]) {
        g.current = 0;
        e.preventDefault();
        e.stopImmediatePropagation();
        router.push(rutas[k]);
        return;
      }
      if (k === "g") g.current = Date.now();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [router, setPaletaAbierta, setAyudaAbierta, puedeUsar]);
  return null;
}

function Ayuda() {
  const { ayudaAbierta, setAyudaAbierta, puedeUsar } = useApp();
  return (
    <Dialogo abierto={ayudaAbierta} onCambio={setAyudaAbierta} titulo="Atajos de teclado" descripcion="Trafiker se maneja sin soltar el teclado.">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6">
        {atajos.filter((a) => !a.requiere || puedeUsar(a.requiere)).map((a) => (
          <div key={a.que} className="contents">
            <dt className="flex gap-1 border-b border-border py-2">
              {a.teclas.map((t) => (
                <kbd key={t} className="min-w-6 rounded-[4px] border border-border-strong bg-surface-2 px-1.5 text-center text-dato font-medium">
                  {t}
                </kbd>
              ))}
            </dt>
            <dd className="border-b border-border py-2 text-chico text-muted">{a.que}</dd>
          </div>
        ))}
      </dl>
    </Dialogo>
  );
}

/**
 * Panel lateral de una noticia. Con mocks, la busca en los datos de ejemplo. Con
 * la base, la pide al servidor con la sesión de la persona y el radar activo;
 * mientras llega, muestra su esqueleto.
 */
function DrawerGlobal() {
  const { noticiaAbierta, abrirNoticia, enBase, radarActivo } = useApp();
  const [leida, setLeida] = useState<{ id: string; radar: string; nota: Noticia | null } | null>(null);
  useEffect(() => {
    if (!enBase || !noticiaAbierta) return;
    let vigente = true;
    const guardar = (nota: Noticia | null) => vigente && setLeida({ id: noticiaAbierta, radar: radarActivo.id, nota });
    leerNoticia(noticiaAbierta, radarActivo.id).then(guardar, () => guardar(null));
    return () => {
      vigente = false;
    };
  }, [enBase, noticiaAbierta, radarActivo.id]);
  /* undefined = todavía llegando; null = no existe para esta cuenta en este radar. */
  const n: Noticia | null | undefined = !noticiaAbierta
    ? null
    : !enBase
      ? (noticiaPorId[noticiaAbierta] ?? null)
      : leida?.id === noticiaAbierta && leida.radar === radarActivo.id
        ? leida.nota
        : undefined;
  return (
    <Drawer abierto={enBase ? !!noticiaAbierta : !!n} onCambio={(v) => !v && abrirNoticia(null)} titulo={n?.titular ?? "Detalle"}>
      {n === undefined ? <SkeletonDetalle /> : n ? <DetalleNoticia noticia={n} enDrawer /> : <p className="text-cuerpo text-muted">Esta nota no existe o no entró a este radar.</p>}
    </Drawer>
  );
}

/** Franja fija en modo usuario: deja claro qué se ve y cómo volver. */
function FranjaUsuario() {
  const { modo, setModo, radarActivo, cuenta } = useApp();
  const router = useRouter();
  /* Una cuenta de cliente no tiene modo administrador al que volver. */
  if (modo !== "usuario" || cuenta?.rol === "cliente") return null;
  return (
    <div className="sticky top-0 z-40 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-text px-4 py-2 text-chico text-bg">
      <Eye size={14} strokeWidth={2} aria-hidden />
      <span>
        Vista de usuario: así lo ve <span className="font-semibold">{nombreCliente(radarActivo)}</span> · radar <span className="font-semibold">{radarActivo.nombre}</span>
      </span>
      <button
        type="button"
        onClick={() => {
          setModo("admin");
          router.push("/admin");
        }}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-pildora border border-bg/30 px-3 font-medium hover:bg-bg/10"
      >
        <ShieldCheck size={14} strokeWidth={2} aria-hidden />
        Volver a administrador
      </button>
    </div>
  );
}

/** Nombre del cliente del radar: el que puso el admin o, si no, el protagonista. */
export function nombreCliente(r: { vista: { cliente: string }; protagonista?: string; nombre: string }) {
  return r.vista.cliente.trim() || r.protagonista?.trim() || r.nombre;
}

/** Logo y nombre del cliente del radar activo, en el encabezado. Sin logo, solo el nombre. */
function IdentidadCliente() {
  const { radarActivo } = useApp();
  const cliente = nombreCliente(radarActivo);
  const { logo } = radarActivo.vista;
  return (
    /* En el celular, sin logo no se muestra nada: el nombre ya está en el saludo de Hoy. */
    <span className={cn("min-w-0 shrink-0 items-center gap-2 border-l border-border pl-2 md:pl-3", logo ? "flex" : "hidden sm:flex")}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagen incrustada (data URL) que sube el admin; no pasa por el optimizador.
        <img src={logo} alt={cliente} className="h-6 max-w-12 object-contain sm:h-7 sm:max-w-24" />
      ) : (
        <span className="hidden max-w-40 truncate text-chico font-medium text-text sm:inline">{cliente}</span>
      )}
    </span>
  );
}


/**
 * Aviso en lugar de la pantalla cuando se entra por la dirección a algo que el
 * usuario de este radar no tiene habilitado (o a una pantalla de administrador).
 */
function Contenido({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { modo, puedeUsar } = useApp();
  const seccion = seccionDeRuta(pathname);
  const deAdmin = modo === "usuario" && esRutaAdmin(pathname);
  if (!deAdmin && (!seccion || puedeUsar(seccion))) return <>{children}</>;
  return (
    <div role="status" className="mx-auto flex max-w-lectura flex-col items-center gap-3 py-16 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-pildora bg-surface-2 text-muted">
        {deAdmin ? <Lock size={20} strokeWidth={1.75} aria-hidden /> : <EyeOff size={20} strokeWidth={1.75} aria-hidden />}
      </span>
      <h1 className="text-tarjeta">{deAdmin ? "Esta pantalla es solo para administradores" : "Esta sección no está habilitada para este radar"}</h1>
      <p className="text-cuerpo text-muted">{deAdmin ? "Vuelve al modo administrador desde la franja de arriba." : "El administrador decide qué secciones ve cada radar."}</p>
      <Link href="/hoy" className="inline-flex min-h-11 items-center rounded-control px-3 text-chico font-medium text-signal hover:bg-surface-2 md:min-h-9">
        Ir a Hoy
      </Link>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 flex min-h-dvh">
      <Riel />
      <div className="min-w-0 flex-1">
        <FranjaUsuario />
        <BarraSuperior />
        <main id="contenido" className="mx-auto max-w-contenido px-4 pb-28 pt-6 md:px-8 md:pb-16 md:pt-8">
          <Contenido>{children}</Contenido>
          {/* Pie común a la vista de administrador y a la de usuario */}
          <footer className="mt-12 border-t border-border pt-4 text-center text-dato text-muted">
            © 2026 Trafiker · Todos los derechos están reservados sobre este producto.
          </footer>
        </main>
      </div>
      <BarraInferior />
      <PaletaDiferida />
      <Ayuda />
      <DrawerGlobal />
      <AtajosGlobales />
      <Toaster
        position="bottom-right"
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: "flex w-[calc(100vw-32px)] max-w-sm items-start gap-3 rounded-panel border border-border bg-surface px-4 py-3 text-chico text-text shadow-e3 md:w-96",
            icon: "mt-0.5 shrink-0",
            content: "flex min-w-0 flex-1 flex-col gap-0.5",
            actionButton: "ml-auto shrink-0 self-center rounded-control border border-border bg-surface px-2 py-1 text-dato font-medium text-text hover:bg-surface-2",
            title: "text-chico font-medium",
            description: "text-dato text-muted",
          },
        }}
        offset={{ bottom: 88, right: 16 }}
        icons={{
          success: <CircleCheck size={16} strokeWidth={2} className="text-verificado" />,
          info: <Info size={16} strokeWidth={2} className="text-signal" />,
          error: <CircleX size={16} strokeWidth={2} className="text-falso" />,
        }}
      />
    </div>
  );
}
