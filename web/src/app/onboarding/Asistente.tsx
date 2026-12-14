"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Briefcase, Check, Globe2, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { DatosEjemplo } from "@/components/firma/Basicos";
import { MapaColombia } from "@/components/firma/MapaColombia";
import { Wordmark } from "@/components/firma/Wordmark";
import { Boton, Chip } from "@/components/ui/Boton";
import { Campo, Entrada, Selector } from "@/components/ui/Campo";
import { Insignia } from "@/components/ui/Insignia";
import { useApp } from "@/components/shell/Estado";
import { EditorVista } from "@/components/shell/EditorVista";
import { catalogo, visibleParaUsuario, vistaInicial, type VistaRadar } from "@/components/shell/catalogo";
import { cn } from "@/lib/cn";
import { transPanel } from "@/lib/movimiento";
import { departamentos } from "@/dominio/territorios";
import { PasoAlcance, alcanceInicial, resumenAlcance, todosLosDepartamentos, type Alcance } from "./PasoAlcance";
import { MIN_ACTORES, PasoActores, nombreActor, type ActorPropio } from "./PasoActores";
import { PasoBrief, entregaLista, type Entrega } from "./PasoBrief";
import { EditorDiscurso } from "./EditorDiscurso";
import { EditorOtrosNombres } from "./EditorEntorno";
import type { Relacion } from "@/dominio/criterio";
import { PasoMedios, nombreLectura, type MedioPropio } from "./PasoMedios";
import { actividades, briefs, gruposTemas, MAX_POSTURA, MIN_TEMAS, objetivos, profesiones } from "./opciones";

/** 1.1, 1.2 y 2.1 son subpasos; el usuario ve «Paso X de 6». */
const pasos = [
  { num: "1", nombre: "Territorio" },
  { num: "1.1", nombre: "Tamaño" },
  { num: "1.2", nombre: "Rol" },
  { num: "2", nombre: "Medios" },
  { num: "2.1", nombre: "Actores" },
  { num: "3", nombre: "Temas" },
  { num: "4", nombre: "Discurso" },
  { num: "5", nombre: "Acceso y vista" },
  { num: "6", nombre: "Recepción" },
];
const TOTAL = 6;
const PASO_DISCURSO = 6;
const PASO_VISTA = 7;
const ULTIMO = pasos.length - 1;
/** Valor del selector de clientes para «Cliente nuevo». */
const NUEVO = "nuevo";

/** 1.2 admite varias profesiones o actividades a la vez. */
type Rol = { tipo: "natural" | "juridica"; valores: string[]; otro: string };

const alternar = (lista: string[], v: string) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

/** Grupo de chips de elección múltiple, con «Otro» que abre un campo de texto. */
function ElegirVarios({ opciones, valores, otro, onValores, onOtro, etiqueta }: { opciones: string[]; valores: string[]; otro: string; onValores: (v: string[]) => void; onOtro: (v: string) => void; etiqueta: string }) {
  return (
    <>
      <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label={etiqueta}>
        {[...opciones, "Otro"].map((o) => {
          const on = valores.includes(o);
          return (
            <Chip key={o} activo={on} onClick={() => onValores(alternar(valores, o))}>
              {on && <Check size={14} strokeWidth={2} aria-hidden />}
              {o}
            </Chip>
          );
        })}
      </div>
      {valores.includes("Otro") && <Entrada value={otro} onChange={(e) => onOtro(e.target.value)} placeholder="Escríbelo" aria-label={`${etiqueta}: otro`} className="mt-2 max-w-sm" />}
    </>
  );
}

/** Grupo de chips de una sola elección, con «Otro» que abre un campo de texto. */
function ElegirUno({ opciones, valor, otro, onValor, onOtro, etiqueta }: { opciones: string[]; valor: string; otro: string; onValor: (v: string) => void; onOtro: (v: string) => void; etiqueta: string }) {
  return (
    <>
      <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label={etiqueta}>
        {[...opciones, "Otro"].map((o) => (
          <Chip key={o} role="radio" aria-checked={valor === o} activo={valor === o} onClick={() => onValor(o)}>
            {valor === o && <Check size={14} strokeWidth={2} aria-hidden />}
            {o}
          </Chip>
        ))}
      </div>
      {valor === "Otro" && <Entrada value={otro} onChange={(e) => onOtro(e.target.value)} placeholder="Escríbelo" aria-label={`${etiqueta}: otro`} className="mt-2 max-w-sm" />}
    </>
  );
}

/**
 * Asistente para configurar campaña o radar. Con `incrustado` se muestra dentro
 * de la vista de administrador (con su menú); sin él, como pantalla completa.
 */
export function Asistente({ incrustado = false }: { incrustado?: boolean }) {
  const router = useRouter();
  const Principal = incrustado ? "div" : "main";
  const { guardarRadar, enBase, clientes } = useApp();
  /* Con la base, cada radar es de un cliente de la agencia: uno que ya existe o uno nuevo (design D5). */
  const [clienteId, setClienteId] = useState("");
  const [clienteNuevo, setClienteNuevo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [paso, setPaso] = useState(0);
  // 1
  const [nombreRadar, setNombreRadar] = useState("");
  const [protagonista, setProtagonista] = useState("");
  const [otrosNombres, setOtrosNombres] = useState<string[]>([]);
  const [territorio, setTerritorio] = useState<string[]>(["bogota"]);
  const [objetivo, setObjetivo] = useState("Campaña electoral");
  const [objetivoOtro, setObjetivoOtro] = useState("");
  // 1.1
  const [alcance, setAlcance] = useState<Alcance>(() => alcanceInicial(["bogota"]));
  const [territorioDelAlcance, setTerritorioDelAlcance] = useState("bogota");
  // 1.2
  const [rol, setRol] = useState<Rol>({ tipo: "natural", valores: [], otro: "" });
  // 2
  const [lecturas, setLecturas] = useState<string[]>(["el-tiempo:prensa", "la-silla-vacia:prensa", "noticias-uno:youtube"]);
  const [propios, setPropios] = useState<MedioPropio[]>([]);
  // 2.1
  const [actores, setActores] = useState<string[]>([]);
  const [actoresPropios, setActoresPropios] = useState<ActorPropio[]>([]);
  const [relaciones, setRelaciones] = useState<Record<string, Relacion>>({});
  // 3
  const [temas, setTemas] = useState<string[]>(["Seguridad", "Movilidad", "Salud"]);
  // 4
  const [discurso, setDiscurso] = useState({ tono: "Firme", claves: ["seguridad", "Bogotá", "comercio"], postura: "Gestión con resultados medibles; tono firme y sin ataques personales." });
  const { tono, claves, postura } = discurso;
  // 5
  const [vista, setVista] = useState<VistaRadar>(() => vistaInicial());
  // 6
  const [entrega, setEntrega] = useState<Entrega>({ briefs: ["manana"], correo: true, email: "", whatsapp: false, telefono: "", whatsappSolicitado: false });

  const nacional = territorio.length === departamentos.length;
  const nombreDep = (id: string) => departamentos.find((d) => d.id === id)?.nombre ?? id;
  /* Lista final de roles: «Otro» se reemplaza por lo que se escribió. */
  const roles = rol.valores.map((v) => (v === "Otro" ? rol.otro.trim() : v)).filter(Boolean);
  const valorRol = roles.join(", ");
  const valorObjetivo = objetivo === "Otro" ? objetivoOtro.trim() : objetivo;
  const nombresActores = [...actores.map(nombreActor), ...actoresPropios.map((a) => a.nombre)];

  /* Qué falta para seguir en cada paso (vacío = se puede seguir). */
  const nombreClienteAgencia = clienteId === NUEVO ? clienteNuevo.trim() : (clientes.find((c) => c.id === clienteId)?.nombre ?? "");
  const faltaCliente = enBase && !nombreClienteAgencia ? (clienteId === NUEVO ? "Escribe el nombre del cliente nuevo." : "Elige el cliente del radar o crea uno nuevo.") : "";
  const falta: Record<number, string> = {
    0: !nombreRadar.trim() ? "Ponle nombre al radar." : !protagonista.trim() ? "Escribe quién es el protagonista del radar." : !territorio.length ? "Elige al menos un territorio." : !valorObjetivo ? "Elige el objetivo del radar." : "",
    2: !roles.length ? "Elige al menos un rol o actividad." : rol.valores.includes("Otro") && !rol.otro.trim() ? "Escribe cuál es el otro rol." : "",
    3: !lecturas.length && !propios.length ? "Elige al menos un medio." : "",
    4: actores.length + actoresPropios.length < MIN_ACTORES ? `Ingresa al menos ${MIN_ACTORES} actores (llevas ${actores.length + actoresPropios.length}).` : "",
    5: temas.length < MIN_TEMAS ? `Elige al menos ${MIN_TEMAS} temas (llevas ${temas.length}).` : "",
    6: postura.length > MAX_POSTURA ? `La postura pasa de ${MAX_POSTURA} caracteres.` : "",
    [PASO_VISTA]: faltaCliente,
    [ULTIMO]: faltaCliente || (!entregaLista(entrega) ? "Elige un brief y completa los datos del canal." : ""),
  };
  const bloqueo = falta[paso] ?? "";

  /* Al pasar del 1 al 1.1, si cambió el territorio, se recalcula el tamaño sugerido. */
  const siguiente = async () => {
    if (bloqueo || guardando) return;
    if (paso === 0 && territorio.join() !== territorioDelAlcance) {
      setAlcance(alcanceInicial(territorio));
      setTerritorioDelAlcance(territorio.join());
    }
    /* Al llegar a «Acceso y vista», el nombre del cliente arranca igual al protagonista. */
    if (paso === PASO_DISCURSO && !vista.cliente.trim()) setVista({ ...vista, cliente: protagonista.trim() });
    if (paso === ULTIMO) {
      /* Se guarda como un radar más; queda activo y aparece en el selector de radares.
         Recomendación: cuando exista el radar general, esta configuración debe
         guardarse como un FILTRO sobre la base común, no disparar su propia recolección. */
      /* Todo lo que pidió el asistente, menos el correo y el teléfono de Recepción
         (datos personales: esperan al servidor). */
      setGuardando(true);
      const guardado = await guardarRadar({
        id: `r-${Date.now()}`,
        nombre: nombreRadar.trim(),
        protagonista: protagonista.trim(),
        otrosNombres,
        creado: new Date().toISOString().slice(0, 10),
        territorio: nacional ? "Todo el territorio nacional" : territorio.map(nombreDep).join(", "),
        territorioIds: [...territorio],
        objetivo: valorObjetivo,
        tamano: resumenAlcance(alcance, territorio),
        roles: valorRol,
        temas,
        actores: nombresActores,
        /* Solo de los actores que quedaron elegidos. */
        relaciones: Object.fromEntries(Object.entries(relaciones).filter(([a]) => nombresActores.includes(a))),
        lecturas,
        mediosPropios: propios,
        claves,
        tono,
        postura,
        briefs: briefs.filter((b) => entrega.briefs.includes(b.id)).map((b) => b.nombre).join(", "),
        vista: { ...vista, cliente: vista.cliente.trim() || protagonista.trim() },
      }, clienteId === NUEVO ? { nuevo: clienteNuevo.trim() } : { id: clienteId });
      setGuardando(false);
      /* Si no se guardó, el aviso ya salió y todo lo escrito sigue en el asistente. */
      if (!guardado) return;
      toast.success(`Radar «${nombreRadar.trim()}» guardado`, { description: enBase ? "Queda activo y todo el equipo lo ve." : "Queda activo. Guardado solo en este navegador; nada se envía." });
      router.push(incrustado ? "/admin" : "/hoy");
      return;
    }
    setPaso((p) => p + 1);
  };

  const progreso = (paso + 1) / pasos.length;

  const resumen: { et: string; val: ReactNode }[] = [
    { et: "Nombre del radar", val: nombreRadar.trim() },
    { et: "Protagonista", val: protagonista.trim() },
    { et: "Otros nombres", val: otrosNombres.join(", ") || "Ninguno" },
    { et: "Territorio", val: nacional ? "Todo el territorio nacional" : territorio.map(nombreDep).join(", ") },
    { et: "Objetivo", val: valorObjetivo },
    { et: "Tamaño", val: resumenAlcance(alcance, territorio) },
    { et: rol.tipo === "natural" ? (roles.length > 1 ? "Profesiones" : "Profesión") : roles.length > 1 ? "Actividades" : "Actividad", val: valorRol || "Sin elegir" },
    { et: "Medios", val: [...lecturas.map(nombreLectura), ...propios.map((p) => `${p.nombre} (${p.alcance})`)].join(", ") },
    { et: "Actores clave", val: nombresActores.join(", ") },
    { et: "Temas", val: temas.join(", ") },
    { et: "Tono y palabras clave", val: `${tono} · ${claves.join(", ") || "sin palabras clave"}` },
    ...(enBase ? [{ et: "Cliente de la agencia", val: nombreClienteAgencia || "Sin elegir" }] : []),
    { et: enBase ? "Nombre que ve el cliente" : "Cliente", val: vista.cliente.trim() || protagonista.trim() },
    {
      et: "Secciones que verá",
      val: vista.orden
        .filter((s) => visibleParaUsuario(vista, s))
        .map((s) => catalogo.find((c) => c.id === s)?.nombre)
        .join(", "),
    },
    { et: "Briefs", val: briefs.filter((b) => entrega.briefs.includes(b.id)).map((b) => b.nombre).join(", ") || "Ninguno" },
  ];

  return (
    <div className={cn("relative z-10 flex flex-col", !incrustado && "min-h-dvh")}>
      {incrustado && (
        <div className="mb-4">
          <p className="text-dato font-medium text-signal">Administrador</p>
          <h1 className="mt-1 text-hero">Configurar campaña / radar</h1>
        </div>
      )}
      <header className={cn("z-20 border-b border-border bg-bg/85 backdrop-blur-md", incrustado ? "rounded-t-control" : "sticky top-0")}>
        <div className={cn("mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4", incrustado && "hidden")}>
          <Link href="/hoy" aria-label="Trafiker, ir a Hoy" className="flex min-h-11 items-center">
            <Wordmark alto={24} />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-chico font-medium text-muted md:block">Configurar campaña / radar</span>
            <span className="hidden sm:block">
              <DatosEjemplo />
            </span>
            <Link href="/admin" className="inline-flex min-h-11 items-center rounded-control px-2 text-chico font-medium text-muted hover:bg-surface-2 hover:text-text md:min-h-9">
              Salir
            </Link>
          </div>
        </div>
        <div className="h-0.5 bg-border" aria-hidden>
          <motion.div className="h-full bg-signal" initial={false} animate={{ width: `${progreso * 100}%` }} transition={transPanel} />
        </div>
      </header>

      <div className={cn("mx-auto w-full max-w-4xl flex-1", incrustado ? "pt-5" : "px-4 pb-28 pt-8")}>
        <nav aria-label="Pasos">
          <ol className="grid grid-cols-9 gap-1.5">
            {pasos.map((p, i) => {
              const hecho = i < paso;
              const actual = i === paso;
              return (
                <li key={p.num} aria-current={actual ? "step" : undefined} className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={cn(
                      "grid h-7 min-w-7 shrink-0 place-items-center rounded-pildora border px-1 text-dato font-semibold tabular transition-colors duration-200",
                      hecho && "border-signal bg-signal text-sobre-senal",
                      actual && "border-signal bg-signal-suave text-signal",
                      !hecho && !actual && "border-border-strong bg-surface text-muted",
                    )}
                  >
                    {hecho ? <Check size={14} strokeWidth={2.5} aria-hidden /> : p.num}
                    <span className="sr-only">{hecho ? " (hecho)" : actual ? " (actual)" : ""}</span>
                  </span>
                  <span className={cn("hidden truncate text-dato font-medium lg:block", actual || hecho ? "text-text" : "text-muted")}>{p.nombre}</span>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Incrustado ya vive dentro del <main> de la app: aquí va un div. */}
        <Principal {...(incrustado ? {} : { id: "contenido" })} className="mt-6">
          <AnimatePresence mode="wait">
            <motion.section
              key={paso}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={transPanel}
              aria-live="polite"
              className="rounded-panel border border-border bg-surface p-5 shadow-e1 md:p-8"
            >
              <p className="text-dato font-medium text-signal">{`Paso ${pasos[paso].num} de ${TOTAL}`}</p>

              {paso === 0 && (
                <div className="mt-1 grid gap-8 md:grid-cols-2 md:items-start">
                  <div>
                    <label htmlFor="nombre-radar" className="text-chico font-medium">
                      Nombre del radar
                    </label>
                    <Entrada id="nombre-radar" value={nombreRadar} onChange={(e) => setNombreRadar(e.target.value)} placeholder="Ej.: Campaña Concejo / marca personal" className="mt-1.5" />
                    <label htmlFor="protagonista" className="mt-4 block text-chico font-medium">
                      Protagonista del radar
                    </label>
                    <p className="text-dato text-muted">La persona o marca de la que trata. Es el centro del mapa de actores.</p>
                    <Entrada id="protagonista" value={protagonista} onChange={(e) => setProtagonista(e.target.value)} placeholder="Ej.: nombre del candidato, la persona o la marca" className="mt-1.5" />
                    <div className="mt-4">
                      <EditorOtrosNombres valor={otrosNombres} onCambio={setOtrosNombres} />
                    </div>
                    <h1 className="mt-6 text-hero">¿Dónde se hará el radar?</h1>
                    <p className="mt-2 text-cuerpo text-muted">Elige territorio y objetivo del radar.</p>

                    <Chip className="mt-5" activo={nacional} onClick={() => setTerritorio(nacional ? [] : todosLosDepartamentos)}>
                      <Globe2 size={14} strokeWidth={2} aria-hidden /> Todo el territorio nacional
                    </Chip>
                    <div className="mt-4">
                      <p className="text-dato font-medium text-muted">Elegidos</p>
                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                        {nacional ? (
                          <li>
                            <Insignia tono="marca" tamano="md">
                              Colombia (33 territorios)
                            </Insignia>
                          </li>
                        ) : territorio.length ? (
                          territorio.map((t) => (
                            <li key={t}>
                              <Insignia tono="marca" tamano="md">
                                {nombreDep(t)}
                              </Insignia>
                            </li>
                          ))
                        ) : (
                          <li className="text-chico text-muted">Ninguno todavía. Toca un hexágono.</li>
                        )}
                      </ul>
                    </div>

                    <p className="mt-6 text-chico font-medium">Objetivo del radar</p>
                    <ElegirUno etiqueta="Objetivo del radar" opciones={objetivos} valor={objetivo} otro={objetivoOtro} onValor={setObjetivo} onOtro={setObjetivoOtro} />
                  </div>
                  <div>
                    <MapaColombia seleccion={territorio} onElegir={(id) => setTerritorio(alternar(territorio, id))} />
                    <p className="mt-2 text-center text-dato text-muted">Mapa estilizado: un hexágono por departamento.</p>
                  </div>
                </div>
              )}

              {paso === 1 && <PasoAlcance territorio={territorio} alcance={alcance} onCambio={setAlcance} />}

              {paso === 2 && (
                <div className="mt-1">
                  <h1 className="text-hero">¿Qué rol haces?</h1>
                  <p className="mt-2 max-w-lectura text-cuerpo text-muted">Así adecuamos el radar a quien lo usa: una persona o una empresa.</p>
                  <div className="mt-5 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de usuario">
                    {(
                      [
                        { id: "natural", nombre: "Persona natural", ayuda: "¿Qué profesión tienes?", Icono: User },
                        { id: "juridica", nombre: "Persona jurídica", ayuda: "Empresa u organización: ¿a qué se dedica?", Icono: Briefcase },
                      ] as const
                    ).map((o) => {
                      const on = rol.tipo === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => rol.tipo !== o.id && setRol({ tipo: o.id, valores: [], otro: "" })}
                          className={cn("flex items-start gap-3 rounded-control border p-3 text-left transition-colors", on ? "border-signal bg-signal-suave" : "border-border bg-surface hover:border-border-strong")}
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
                  <p className="mt-6 text-chico font-medium">
                    {rol.tipo === "natural" ? "¿Qué profesión tienes?" : "¿A qué se dedica? (actividad económica)"}
                    <span className="ml-2 text-dato font-normal text-muted">Puedes elegir varias</span>
                  </p>
                  <ElegirVarios
                    etiqueta={rol.tipo === "natural" ? "Profesiones" : "Actividades económicas"}
                    opciones={rol.tipo === "natural" ? profesiones : actividades}
                    valores={rol.valores}
                    otro={rol.otro}
                    onValores={(v) => setRol({ ...rol, valores: v })}
                    onOtro={(v) => setRol({ ...rol, otro: v })}
                  />
                </div>
              )}

              {paso === 3 && <PasoMedios lecturas={lecturas} onLecturas={setLecturas} propios={propios} onPropios={setPropios} />}

              {paso === 4 && <PasoActores elegidos={actores} onElegidos={setActores} propios={actoresPropios} onPropios={setActoresPropios} relaciones={relaciones} onRelaciones={setRelaciones} />}

              {paso === 5 && (
                <div className="mt-1">
                  <h1 className="text-hero">¿Cuáles son los temas de interés?</h1>
                  <p className="mt-2 max-w-lectura text-cuerpo text-muted">Elige mínimo {MIN_TEMAS}, para que la selección de hechos del día tenga sentido. Te avisaremos primero cuando uno suba.</p>
                  <p className="mt-2 max-w-lectura text-cuerpo text-muted">Puedes combinar las tres categorías: agenda pública, cultura general y entretenimiento, y academia. Los {MIN_TEMAS} pueden salir de una sola o de las tres.</p>
                  <div className="mt-6 flex flex-col gap-5">
                    {gruposTemas.map((g) => (
                      <fieldset key={g.grupo}>
                        <legend className="text-chico font-medium">{g.grupo}</legend>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {g.temas.map((t) => (
                            <Chip key={t} activo={temas.includes(t)} onClick={() => setTemas(alternar(temas, t))}>
                              {temas.includes(t) && <Check size={14} strokeWidth={2} aria-hidden />}
                              {t}
                            </Chip>
                          ))}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                  <p className={cn("mt-4 text-dato", temas.length < MIN_TEMAS ? "text-falso" : "text-muted")}>
                    <span className="font-medium tabular">{temas.length}</span> elegidos · mínimo {MIN_TEMAS}
                  </p>
                </div>
              )}

              {paso === PASO_DISCURSO && (
                <div className="mt-1">
                  <h1 className="text-hero">¿Cuál es el tono buscado?</h1>
                  <ul className="mt-3 flex max-w-lectura list-disc flex-col gap-1.5 pl-5 text-cuerpo text-muted marker:text-signal">
                    <li>Las ideas de contenido se ajustarán a las palabras clave y a la postura que se busca en el radar y en la información.</li>
                    <li>Se puede fijar una postura frente a ciertos temas, con un máximo de ¼ de página ({MAX_POSTURA} caracteres).</li>
                    <li>Las palabras clave se buscan tal cual: si pones «seguridad», «Bogotá» o «comercio», el radar rastrea esas palabras.</li>
                    <li>Esta configuración la manejan los administradores.</li>
                  </ul>
                  <div className="mt-6">
                    <EditorDiscurso valor={discurso} onCambio={setDiscurso} />
                  </div>
                </div>
              )}

              {paso === PASO_VISTA && (
                <div className="mt-1">
                  <h1 className="text-hero">¿Qué verá el cliente?</h1>
                  <p className="mt-2 max-w-lectura text-cuerpo text-muted">
                    Elige las secciones y funciones de este radar, su orden, y el nombre y logo del cliente. Ya viene una vista de partida; después la puedes cambiar en «Configurar vista».
                  </p>
                  {enBase && (
                    <div className="mt-6 grid max-w-lectura gap-3">
                      <Campo etiqueta="Cliente de la agencia" ayuda="Las cuentas de este cliente verán el radar; las de otros clientes, no.">
                        {(a) => (
                          <Selector
                            {...a}
                            value={clienteId}
                            onChange={(e) => {
                              const id = e.target.value;
                              setClienteId(id);
                              /* «Nombre del cliente» arranca igual al cliente elegido; se puede cambiar abajo. */
                              const elegido = clientes.find((c) => c.id === id);
                              if (elegido) setVista({ ...vista, cliente: elegido.nombre });
                            }}
                          >
                            <option value="">Elige un cliente</option>
                            {clientes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nombre}
                              </option>
                            ))}
                            <option value={NUEVO}>Cliente nuevo…</option>
                          </Selector>
                        )}
                      </Campo>
                      {clienteId === NUEVO && (
                        <Campo etiqueta="Nombre del cliente nuevo" ayuda="Se crea al terminar el asistente, todavía sin cuentas de acceso.">
                          {(a) => (
                            <Entrada
                              {...a}
                              value={clienteNuevo}
                              maxLength={120}
                              onChange={(e) => {
                                const antes = clienteNuevo.trim();
                                setClienteNuevo(e.target.value);
                                if (!vista.cliente.trim() || vista.cliente.trim() === antes || vista.cliente.trim() === protagonista.trim()) setVista({ ...vista, cliente: e.target.value });
                              }}
                            />
                          )}
                        </Campo>
                      )}
                    </div>
                  )}
                  <div className="mt-6">
                    <EditorVista vista={vista} onCambio={setVista} protagonista={protagonista.trim()} />
                  </div>
                </div>
              )}

              {paso === ULTIMO && (
                <PasoBrief
                  entrega={entrega}
                  onCambio={setEntrega}
                  resumen={
                    <dl className="mt-1.5 grid gap-3 rounded-control border border-border bg-surface-2 p-4 text-chico sm:grid-cols-2">
                      {resumen.map((r) => (
                        <div key={r.et}>
                          <dt className="text-dato text-muted">{r.et}</dt>
                          <dd className="font-medium">{r.val}</dd>
                        </div>
                      ))}
                    </dl>
                  }
                />
              )}
            </motion.section>
          </AnimatePresence>
        </Principal>
      </div>

      <footer className={cn("z-20 border-t border-border bg-surface/95 backdrop-blur-md", incrustado ? "sticky bottom-14 mt-4 rounded-b-control md:bottom-0" : "fixed inset-x-0 bottom-0")}>
        <div className={cn("mx-auto flex max-w-4xl items-center justify-between gap-4 py-3", incrustado ? "px-1" : "px-4")}>
          <Boton variante="secundario" onClick={() => setPaso((p) => Math.max(0, p - 1))} disabled={paso === 0}>
            Atrás
          </Boton>
          <span className={cn("text-center text-dato", bloqueo ? "text-falso" : "text-muted tabular")} aria-live="polite">
            {bloqueo || `Paso ${pasos[paso].num} de ${TOTAL}`}
          </span>
          <Boton variante="primario" onClick={siguiente} disabled={!!bloqueo || guardando}>
            {paso === ULTIMO ? (guardando ? "Guardando…" : "Guardar y terminar") : "Siguiente"}
          </Boton>
        </div>
      </footer>
    </div>
  );
}
