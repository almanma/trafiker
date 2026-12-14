"use client";

import { motion, type Variants } from "framer-motion";
import { ArrowDown, ArrowRight, Newspaper, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { Boton } from "@/components/ui/Boton";
import { DatosEjemplo } from "@/components/firma/Basicos";
import { Contador } from "@/components/firma/Contador";
import { PulsoRadar } from "@/components/firma/PulsoRadar";
import { IconoRadar } from "@/components/firma/Iconos";
import { RadarRetro } from "@/components/firma/RadarRetro";
import { SelloVeredicto } from "@/components/firma/SelloVeredicto";
import { TarjetaNoticia, veredictoDe } from "@/components/firma/TarjetaNoticia";
import { useApp, type BloqueHoy } from "@/components/shell/Estado";
import { MarcaOculto } from "@/components/shell/MarcaOculto";
import { nombreCliente } from "@/components/shell/Shell";
import { useNavegacionNoticias } from "@/components/shell/useNavegacionNoticias";
import { Insignia } from "@/components/ui/Insignia";
import { Tarjeta } from "@/components/ui/Tarjeta";
import { cn } from "@/lib/cn";
import { useEsPrimeraCarga } from "@/lib/movimiento";
import { fechaLarga } from "@/lib/fecha";
import { seleccionar, type Evaluacion } from "@/dominio/criterio";
import { hechosClave, MAX_CLAVE, MAX_POR_TEMA } from "@/dominio/hoy";
import type { BriefDelDia, DatosHoy } from "@/datos/tipos";
import { EntroPor, InsigniaNivel } from "@/components/firma/Incidencia";
import { Sparkline } from "@/components/firma/Sparkline";
import { movimiento } from "@/styles/tokens";

/* El brief entra escalonado (cada bloque 30 ms después del anterior) al llegar
   desde otra sección. En la carga directa llega visible: el splash ya cubre
   ese momento y así el contenido no espera al JavaScript para verse. */
const cascada: Variants = { oculto: {}, visible: { transition: { staggerChildren: movimiento.cascada.stagger } } };
const pieza: Variants = {
  oculto: { opacity: 0, y: movimiento.cascada.y },
  visible: { opacity: 1, y: 0, transition: { duration: movimiento.panel.duracion, ease: movimiento.base.curva } },
};


/** Lleva a una sección de esta misma pestaña, con desplazamiento suave salvo movimiento reducido. */
function irA(id: string) {
  const destino = document.getElementById(id);
  if (!destino) return;
  const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  destino.scrollIntoView({ behavior: reducir ? "auto" : "smooth", block: "start" });
  destino.focus({ preventScroll: true });
}

/**
 * Recuadro de cifra. Con `destino` baja a esa sección dentro de Hoy (flecha ↓);
 * con `href` abre otra pestaña (flecha →). `principal` lo hace más grande;
 * `extra` va a la derecha (chips, minigráfica).
 */
function Cifra({
  etiqueta,
  valor,
  detalle,
  destino,
  href,
  principal = false,
  extra,
  className,
}: {
  etiqueta: string;
  valor: ReactNode;
  detalle: ReactNode;
  destino?: string;
  href?: string;
  principal?: boolean;
  extra?: ReactNode;
  className?: string;
}) {
  const clases = cn(
    "group flex items-center justify-between gap-4 rounded-panel border border-border bg-surface shadow-e1 transition-[box-shadow,border-color] duration-200 hover:border-border-strong hover:shadow-e2",
    principal ? "px-4 py-3 md:px-5 md:py-4" : "px-4 py-3",
    className,
  );
  const Flecha = href ? ArrowRight : ArrowDown;
  const cuerpo = (
    <>
      <div className="min-w-0 flex-1">
        <p className={cn("flex items-center gap-2 font-medium text-muted", principal ? "text-chico" : "text-dato")}>
          {etiqueta}
          <Flecha size={14} strokeWidth={2} aria-hidden className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
        </p>
        <p className={cn("mt-1 font-semibold", principal ? "text-secundario md:text-hero" : "text-tarjeta md:text-secundario")}>{valor}</p>
        <div className={cn("mt-1 text-muted", principal ? "text-chico" : "text-dato")}>{detalle}</div>
      </div>
      {extra && <div className="shrink-0">{extra}</div>}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={clases}>
        {cuerpo}
      </Link>
    );
  }
  return (
    <a
      href={`#${destino}`}
      onClick={(e) => {
        e.preventDefault();
        if (destino) irA(destino);
      }}
      className={clases}
    >
      {cuerpo}
    </a>
  );
}


/** Clases de cada sección destino: deja aire bajo la barra superior y acepta foco. */
const destinoSeccion = "scroll-mt-24 outline-none";

function EncabezadoSeccion({ id, titulo, ayuda, accion }: { id: string; titulo: string; ayuda?: string; accion?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div>
        <h2 id={id} className="text-tarjeta">
          {titulo}
        </h2>
        {ayuda && <p className="text-dato text-muted">{ayuda}</p>}
      </div>
      {accion}
    </div>
  );
}

/** Fila superior de Hoy: Actualizar · Actualizado (fecha y hora) · qué brief es y su horario. */
function BarraBrief({
  brief,
  hora,
  fecha,
  actualizando,
  onActualizar,
  radar,
  enlaceRadar,
}: {
  brief: BriefDelDia;
  hora: string;
  fecha: string;
  actualizando: boolean;
  onActualizar: () => void;
  /** Nombre del radar activo; en admin, enlace a la lista de radares. */
  radar: string;
  enlaceRadar?: string;
}) {
  const separador = "sm:border-l sm:border-border sm:pl-4";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:gap-x-4">
      <Boton tamano="sm" onClick={onActualizar} disabled={actualizando} aria-live="polite" aria-label={actualizando ? "Actualizando" : "Actualizar"} className="max-sm:min-h-9 max-sm:px-2">
        <RefreshCw size={14} strokeWidth={2} aria-hidden className={cn(actualizando && "motion-safe:animate-spin")} />
        <span className="hidden sm:inline">{actualizando ? "Actualizando…" : "Actualizar"}</span>
      </Boton>
      <PulsoRadar hora={hora} fecha={fecha} className={separador} />
      <span className={cn("inline-flex items-center gap-1.5 text-chico text-muted", separador)}>
        <Newspaper size={14} strokeWidth={1.75} aria-hidden />
        <span className="font-medium text-text">{brief.edicion}</span>
        <span className="tabular">{brief.horario}</span>
      </span>
      <span className={cn("inline-flex items-center gap-1.5 text-chico text-muted", separador)}>
        <IconoRadar size={14} strokeWidth={1.75} aria-hidden className="text-signal" />
        {enlaceRadar ? (
          <Link href={enlaceRadar} className="font-medium text-signal underline-offset-2 hover:underline">
            {radar}
          </Link>
        ) : (
          <span className="font-medium text-text">{radar}</span>
        )}
      </span>
    </div>
  );
}

const enlaceSeccion ="inline-flex min-h-11 items-center gap-1 text-chico font-medium text-signal hover:text-signal-hover md:min-h-0";

export function VistaHoy({ datos }: { datos: DatosHoy }) {
  const { brief, notas, medios, verificaciones, temas: temasTendencia } = datos;
  const { abrirNoticia, ideas, modo, puedeUsar, radarActivo } = useApp();
  /* El admin ve todo; el usuario, solo los bloques que el admin dejó encendidos en este radar. */
  const ver = (b: BloqueHoy) => puedeUsar(`hoy:${b}`);
  /* Bloques en el orden que eligió el admin para este radar. */
  const orden = radarActivo.vista.ordenHoy.filter(ver);
  const conFuentes = orden.includes("fuentes");
  const principales = orden.filter((b) => b !== "fuentes");
  /* Si las cifras van primero, ocupan todo el ancho, como siempre; la columna de medios empieza debajo. */
  const cifrasArriba = conFuentes && principales[0] === "cifras";
  const filaMedios = { "--fila": `${cifrasArriba ? 2 : 1} / span ${Math.max(1, principales.length - (cifrasArriba ? 1 : 0))}` } as CSSProperties;
  const primera = useEsPrimeraCarga();
  /* Solo las notas que entran al radar activo, en el orden del criterio (nivel, cobertura, hora). */
  /* Con la base, el servidor ya calculó qué entra, en qué orden y con qué texto; con mocks se calcula aquí. */
  const seleccion = useMemo(() => {
    if (!datos.entradas) return seleccionar(notas, radarActivo);
    const porId = new Map(notas.map((n) => [n.id, n]));
    return datos.entradas.flatMap((e) => {
      const nota = porId.get(e.notaId);
      const evaluacion: Evaluacion = { nivel: e.nivel, motivos: e.motivos ?? [], textoUsuario: e.entroPor };
      return nota ? [{ nota, evaluacion }] : [];
    });
  }, [datos.entradas, notas, radarActivo]);
  /* El sello de verificación es dato de Verificación: si la sección está apagada, no se muestra. */
  const veredictoHoy = (id: string) => (puedeUsar("/verificacion") ? veredictoDe(id, verificaciones) : null);
  const evaluacionDe = useMemo(() => Object.fromEntries(seleccion.map((e) => [e.nota.id, e.evaluacion])), [seleccion]);
  const { clave, resto } = useMemo(() => hechosClave(seleccion.map((e) => e.nota)), [seleccion]);
  /* J/K recorren las noticias en el mismo orden en que se ven. */
  const ids = useMemo(() => [...clave, ...resto].map((n) => n.id), [clave, resto]);
  const { seleccionada } = useNavegacionNoticias(ids);

  const porVerificar = verificaciones.filter((v) => v.veredicto !== "verificado");
  const falsos = verificaciones.filter((v) => v.veredicto === "falso").length;
  const sugeridas = ideas.filter((i) => i.columna === "sugerida");
  const responden = medios.filter((m) => m.salud === "ok").length;
  /* Primero los que no respondieron; luego por cantidad de notas. */
  const mediosOrdenados = [...medios].sort((a, b) => (a.salud === b.salud ? b.notasHoy - a.notasHoy : a.salud === "error" ? -1 : 1));
  const temasClave = [...new Set(clave.map((n) => n.tema))];
  /* Tendencias: temas en alza y el de mayor alza, del mock de tendencias. */
  const temasEnAlza = temasTendencia.filter((t) => t.tendencia === "sube");
  const mayorAlza = [...temasTendencia].sort((a, b) => b.delta - a.delta)[0];
  const fecha = fechaLarga(brief.fecha);

  /* Actualizar: hoy no hay datos en vivo, así que solo marca la hora de la
     consulta y avisa con honestidad que son datos de ejemplo. */
  const [hora, setHora] = useState(brief.actualizado);
  const [actualizando, setActualizando] = useState(false);
  /* En celular, Otros hechos y la lista de Fuentes arrancan plegados. */
  const [verOtros, setVerOtros] = useState(false);
  const [verFuentes, setVerFuentes] = useState(false);
  function actualizar() {
    if (actualizando) return;
    setActualizando(true);
    setTimeout(() => {
      const ahora = new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Bogota" });
      setHora(ahora);
      setActualizando(false);
      toast("Brief al día", { description: "Sin novedades: por ahora son datos de ejemplo." });
    }, 900);
  }

  return (
    <motion.div initial={primera ? false : "oculto"} animate="visible" variants={cascada}>
      {/* Encabezado: fecha, territorio y hora de actualización */}
      <motion.header variants={pieza} className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <BarraBrief
            brief={brief}
            hora={hora}
            fecha={brief.fecha}
            actualizando={actualizando}
            onActualizar={actualizar}
            radar={radarActivo.nombre}
            enlaceRadar={modo === "admin" ? "/admin#radares" : undefined}
          />
          <div className="mt-3 flex items-center gap-4 md:gap-6">
            <h1 className="text-hero md:text-portada">{fecha.charAt(0).toUpperCase() + fecha.slice(1)}</h1>
            <RadarRetro className="h-14 w-14 md:h-20 md:w-20" />
          </div>
          <p className="mt-1 text-cuerpo text-muted">
            ¡<span className="font-medium text-text">{nombreCliente(radarActivo)}</span>, aquí está tu radar!
          </p>
        </div>
        {datos.esEjemplo && <DatosEjemplo className="lg:hidden" />}
      </motion.header>

      {/* Los bloques van en el orden del radar. En escritorio, Medios es una columna a la derecha. */}
      <div className={cn("mt-6 grid gap-8", conFuentes && "lg:grid-cols-[minmax(0,1fr)_320px]")}>
      {orden.map((b) => (
        <div
          key={b}
          className={cn("min-w-0", b === "fuentes" ? "lg:col-start-2 lg:self-start lg:[grid-row:var(--fila)]" : "lg:col-start-1", b === "cifras" && cifrasArriba && "lg:col-span-2")}
          style={b === "fuentes" ? filaMedios : undefined}
        >
          <MarcaOculto id={`hoy:${b}`} className="mb-2" />
          {/* Solo se arma el bloque que toca en esta vuelta. */}
          {
            {
              cifras: () => (
      /* Cifras del día: todas se cuentan de los datos, ninguna es inventada.
         Hechos clave arriba y grande; debajo, en 2×2: Tendencias · Ideas / Fuentes · Por verificar */
      <motion.div
        variants={pieza}
        /* Si queda un recuadro pequeño solo en su fila, ocupa todo el ancho. */
        className={cn("grid grid-cols-2 gap-2 md:gap-3", ver("hechos") ? "[&>:last-child:nth-child(even)]:col-span-2" : "[&>:last-child:nth-child(odd)]:col-span-2")}
      >
        {ver("hechos") && <Cifra
          principal
          className="col-span-2"
          etiqueta="Hechos clave"
          valor={<><Contador valor={clave.length} /><span className="text-tarjeta font-medium text-muted"> de {seleccion.length}</span></>}
          detalle={seleccion.length ? `Notas de este radar, en ${temasClave.length} ${temasClave.length === 1 ? "tema" : "temas"}, por incidencia` : "Ninguna nota de hoy coincide con este radar"}
          destino="seccion-hechos"
          extra={
            <ul className="hidden max-w-xs flex-wrap justify-end gap-1.5 sm:flex">
              {temasClave.map((t) => (
                <li key={t} className="rounded-pildora border border-border bg-surface-2 px-2.5 py-0.5 text-dato font-medium text-text">
                  {t}
                </li>
              ))}
            </ul>
          }
        />}
        {puedeUsar("/tendencias") && <Cifra
          etiqueta="Tendencias"
          valor={<><Contador valor={temasEnAlza.length} /><span className="text-lectura font-medium text-muted"> de {temasTendencia.length}</span></>}
          detalle={<>Temas en alza · <span className="whitespace-nowrap"><span className="font-medium text-text">{mayorAlza.tema}</span> <span className="tabular text-signal">+{mayorAlza.delta}&nbsp;%</span></span></>}
          href="/tendencias"
          extra={<Sparkline datos={mayorAlza.d7} ancho={72} alto={32} acento etiqueta={`${mayorAlza.tema}, últimos 7 días`} className="hidden sm:block" />}
        />}
        {puedeUsar("/ideas") && <Cifra etiqueta="Ideas de contenido" valor={<Contador valor={sugeridas.length} />} detalle="Listas para revisar" href="/ideas" />}
        {ver("fuentes") && <Cifra etiqueta="Medios" valor={<><Contador valor={responden} /><span className="text-lectura font-medium text-muted"> de {medios.length}</span></>} detalle={`${medios.length - responden} sin responder`} destino="seccion-medios" />}
        {puedeUsar("/verificacion") && <Cifra etiqueta="Por verificar" valor={<Contador valor={porVerificar.length} />} detalle={`${falsos} marcados como falsos`} href="/verificacion" />}
      </motion.div>
              ),
              resumen: () => (
          <motion.section variants={pieza} aria-labelledby="resumen">
            <Tarjeta className="md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="resumen" className="text-tarjeta">
                  Resumen ejecutivo
                </h2>
                <Insignia tono="marca">
                  <Sparkles size={12} strokeWidth={2} aria-hidden />
                  Generado por IA, revisa las fuentes
                </Insignia>
              </div>
              <ol className="mt-4 flex flex-col gap-3">
                {brief.enTreintaSegundos.map((f, i) => (
                  <li key={f} className="flex gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-pildora bg-signal-suave text-dato font-semibold text-signal tabular" aria-hidden>
                      {i + 1}
                    </span>
                    <p className="max-w-lectura text-lectura">{f}</p>
                  </li>
                ))}
              </ol>
            </Tarjeta>
          </motion.section>
              ),
              hechos: () => (
          /* Hechos clave del radar, en el orden del criterio */
          <section id="seccion-hechos" tabIndex={-1} className={destinoSeccion} aria-labelledby="hechos">
            <motion.div variants={pieza}>
              <EncabezadoSeccion
                id="hechos"
                titulo="Hechos clave"
                ayuda={`Solo notas de este radar. Hasta ${MAX_POR_TEMA} por tema y ${MAX_CLAVE} en total, por incidencia en el candidato.`}
                accion={
                  puedeUsar("/matriz") && (
                    <Link href="/matriz" className={enlaceSeccion}>
                      Ver en la matriz <ArrowRight size={14} strokeWidth={2} aria-hidden />
                    </Link>
                  )
                }
              />
            </motion.div>
            {!clave.length && (
              <Tarjeta>
                <p className="text-cuerpo font-medium">Ninguna nota de hoy coincide con este radar.</p>
                {modo === "admin" && (
                  <p className="mt-1 text-chico text-muted">
                    Revisa sus palabras clave, actores y temas en{" "}
                    <Link href="/admin" className="font-medium text-signal underline-offset-2 hover:underline">
                      Configurar vista
                    </Link>
                    .
                  </p>
                )}
              </Tarjeta>
            )}
            {/* Una sola cuadrícula, en el orden del criterio: cada tarjeta muestra su nivel y su tema. */}
            <div className="grid gap-4 md:grid-cols-2">
              {clave.map((n, i) => (
                <motion.div key={n.id} variants={pieza}>
                  <TarjetaNoticia
                    noticia={n}
                    rango={i + 1}
                    evaluacion={evaluacionDe[n.id]}
                    veredicto={veredictoHoy(n.id)}
                    compacta
                    onAbrir={abrirNoticia}
                    seleccionada={seleccionada === n.id}
                    className="h-full"
                  />
                </motion.div>
              ))}
            </div>
          </section>
              ),
              otros: () => (
          /* El resto, en lista compacta */
          <motion.section variants={pieza} aria-labelledby="otros">
            <EncabezadoSeccion
              id="otros"
              titulo="Otros hechos"
              accion={
                <button type="button" onClick={() => setVerOtros(!verOtros)} aria-expanded={verOtros} aria-controls="lista-otros" className={cn(enlaceSeccion, "md:hidden")}>
                  {verOtros ? "Ocultar" : `Ver ${resto.length}`}
                </button>
              }
            />
            {/* En celular arranca plegado para ahorrar espacio; en escritorio siempre visible. */}
            <Tarjeta relleno={false} id="lista-otros" className={cn(!verOtros && "max-md:hidden")}>
              {!resto.length && <p className="px-4 py-3 text-chico text-muted">No hay más notas de este radar hoy.</p>}
              <ol>
                {resto.map((n, i) => {
                  const cubren = new Set(n.articulos.map((a) => a.medioId)).size;
                  return (
                    <li key={n.id} className={cn("group relative flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 hover:bg-surface-2", seleccionada === n.id && "bg-surface-2")}>
                      <span className="w-6 shrink-0 text-dato font-semibold text-muted tabular">#{clave.length + i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          data-noticia={n.id}
                          onClick={() => abrirNoticia(n.id)}
                          className="text-left text-cuerpo font-medium after:absolute after:inset-0 group-hover:text-signal"
                        >
                          {n.titular}
                        </button>
                        <p className="flex flex-wrap items-center gap-1.5 text-dato text-muted">
                          <InsigniaNivel nivel={evaluacionDe[n.id].nivel} />
                          {n.tema} · {n.territorio}
                        </p>
                        <EntroPor evaluacion={evaluacionDe[n.id]} className="mt-0.5" />
                      </div>
                      <span className="hidden shrink-0 text-dato text-muted sm:inline">
                        <span className="font-medium text-text tabular">{cubren}</span> medios
                      </span>
                      {veredictoHoy(n.id) && <SelloVeredicto veredicto={veredictoHoy(n.id)!} className="relative" />}
                    </li>
                  );
                })}
              </ol>
            </Tarjeta>
          </motion.section>
              ),
              fuentes: () => (
        /* Fuentes del día. Verificar e ideas viven en sus pestañas. */
        <aside className="flex flex-col gap-6 lg:self-start" aria-label="Medios del día">
          <motion.section variants={pieza} id="seccion-medios" tabIndex={-1} className={destinoSeccion} aria-labelledby="medios-hoy">
            <Tarjeta relleno={false}>
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 id="medios-hoy" className="text-chico font-semibold">
                  Medios
                </h2>
                {puedeUsar("/fuentes") && (
                  <Link href="/fuentes" className={enlaceSeccion}>
                    Ver todo
                  </Link>
                )}
              </div>
              <button type="button" onClick={() => setVerFuentes(!verFuentes)} aria-expanded={verFuentes} className="flex w-full items-center justify-between px-4 py-2.5 text-dato text-muted md:hidden">
                <span>
                  <span className="font-medium text-text tabular">{responden}</span> de {medios.length} respondieron
                  {medios.length - responden > 0 && <span className="text-falso"> · {medios.length - responden} sin responder</span>}
                </span>
                <span className="font-medium text-signal">{verFuentes ? "Ocultar" : "Ver medios"}</span>
              </button>
              <ul className={cn("flex flex-wrap gap-1.5 px-4 py-3", !verFuentes && "max-md:hidden")}>
                {mediosOrdenados.map((m) => (
                  <li
                    key={m.id}
                    title={m.salud === "ok" ? `Leído a las ${m.ultimaLectura}` : `Sin responder desde las ${m.ultimaLectura}`}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-pildora border px-2 py-0.5 text-dato",
                      m.salud === "ok" ? "border-border text-text" : "border-falso-borde bg-falso-suave text-falso",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-punto", m.salud === "ok" ? "bg-verificado" : "bg-falso")} aria-hidden />
                    {m.nombre}
                    <span className="tabular text-muted">{m.salud === "ok" ? m.notasHoy : "sin responder"}</span>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          </motion.section>

          <motion.p variants={pieza} className="hidden px-1 text-dato text-muted lg:block">
            <kbd className="rounded-[4px] border border-border bg-surface px-1">J</kbd> <kbd className="rounded-[4px] border border-border bg-surface px-1">K</kbd> para moverte,{" "}
            <kbd className="rounded-[4px] border border-border bg-surface px-1">Enter</kbd> abre, <kbd className="rounded-[4px] border border-border bg-surface px-1">E</kbd> crea idea,{" "}
            <kbd className="rounded-[4px] border border-border bg-surface px-1">?</kbd> todos los atajos.
          </motion.p>
        </aside>
              ),
            }[b]()
          }
        </div>
      ))}
      </div>
    </motion.div>
  );
}
