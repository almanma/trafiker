"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Briefcase, Check, Globe2, User, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { DatosEjemplo } from "@/components/firma/Basicos";
import { MapaColombia } from "@/components/firma/MapaColombia";
import { Wordmark } from "@/components/firma/Wordmark";
import { Boton, Chip } from "@/components/ui/Boton";
import { Entrada, claseCampo } from "@/components/ui/Campo";
import { Insignia } from "@/components/ui/Insignia";
import { cn } from "@/lib/cn";
import { transPanel } from "@/lib/movimiento";
import { departamentos } from "@/mocks/campanas";
import { PasoAlcance, alcanceInicial, resumenAlcance, todosLosDepartamentos, type Alcance } from "./PasoAlcance";
import { PasoBrief, entregaLista, type Entrega } from "./PasoBrief";
import { PasoMedios, nombreLectura, type MedioPropio } from "./PasoMedios";
import { actividades, briefs, gruposTemas, MIN_TEMAS, objetivos, profesiones, tonos } from "./opciones";

/** 1.1 y 1.2 son subpasos del 1; el usuario ve «Paso X de 5». */
const pasos = [
  { num: "1", nombre: "Territorio" },
  { num: "1.1", nombre: "Tamaño" },
  { num: "1.2", nombre: "Rol" },
  { num: "2", nombre: "Medios" },
  { num: "3", nombre: "Temas" },
  { num: "4", nombre: "Discurso" },
  { num: "5", nombre: "Brief" },
];
const TOTAL = 5;
const ULTIMO = pasos.length - 1;

type Rol = { tipo: "natural" | "juridica"; valor: string; otro: string };

const alternar = (lista: string[], v: string) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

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

export function Asistente() {
  const router = useRouter();
  const [paso, setPaso] = useState(0);
  // 1
  const [territorio, setTerritorio] = useState<string[]>(["bogota"]);
  const [objetivo, setObjetivo] = useState("Campaña electoral");
  const [objetivoOtro, setObjetivoOtro] = useState("");
  // 1.1
  const [alcance, setAlcance] = useState<Alcance>(() => alcanceInicial(["bogota"]));
  const [territorioDelAlcance, setTerritorioDelAlcance] = useState("bogota");
  // 1.2
  const [rol, setRol] = useState<Rol>({ tipo: "natural", valor: "", otro: "" });
  // 2
  const [lecturas, setLecturas] = useState<string[]>(["el-tiempo:escrito", "la-silla-vacia:escrito", "noticias-uno:television"]);
  const [propios, setPropios] = useState<MedioPropio[]>([]);
  // 3
  const [temas, setTemas] = useState<string[]>(["Seguridad", "Movilidad", "Salud"]);
  // 4
  const [tono, setTono] = useState("Firme");
  const [claves, setClaves] = useState<string[]>(["seguridad", "Bogotá", "comercio"]);
  const [nuevaClave, setNuevaClave] = useState("");
  const [postura, setPostura] = useState("Gestión con resultados medibles; tono firme y sin ataques personales.");
  // 5
  const [entrega, setEntrega] = useState<Entrega>({ briefs: ["manana"], correo: true, email: "", whatsapp: false, telefono: "", whatsappSolicitado: false });

  const nacional = territorio.length === departamentos.length;
  const nombreDep = (id: string) => departamentos.find((d) => d.id === id)?.nombre ?? id;
  const valorRol = rol.valor === "Otro" ? rol.otro.trim() : rol.valor;
  const valorObjetivo = objetivo === "Otro" ? objetivoOtro.trim() : objetivo;

  const agregarClave = () => {
    const c = nuevaClave.trim();
    if (c && !claves.includes(c)) setClaves([...claves, c]);
    setNuevaClave("");
  };

  /* Qué falta para seguir en cada paso (vacío = se puede seguir). */
  const falta: Record<number, string> = {
    0: !territorio.length ? "Elige al menos un territorio." : !valorObjetivo ? "Elige el objetivo del radar." : "",
    2: !valorRol ? "Elige tu rol o actividad." : "",
    3: !lecturas.length && !propios.length ? "Elige al menos un medio." : "",
    4: temas.length < MIN_TEMAS ? `Elige al menos ${MIN_TEMAS} temas (llevas ${temas.length}).` : "",
    6: !entregaLista(entrega) ? "Elige un brief y completa los datos del canal." : "",
  };
  const bloqueo = falta[paso] ?? "";

  /* Al pasar del 1 al 1.1, si cambió el territorio, se recalcula el tamaño sugerido. */
  const siguiente = () => {
    if (bloqueo) return;
    if (paso === 0 && territorio.join() !== territorioDelAlcance) {
      setAlcance(alcanceInicial(territorio));
      setTerritorioDelAlcance(territorio.join());
    }
    if (paso === ULTIMO) {
      toast.success("Radar configurado", { description: "Guardado solo en esta sesión. Nada se envía." });
      router.push("/hoy");
      return;
    }
    setPaso((p) => p + 1);
  };

  const progreso = (paso + 1) / pasos.length;

  const resumen: { et: string; val: ReactNode }[] = [
    { et: "Territorio", val: nacional ? "Todo el territorio nacional" : territorio.map(nombreDep).join(", ") },
    { et: "Objetivo", val: valorObjetivo },
    { et: "Tamaño", val: resumenAlcance(alcance, territorio) },
    { et: rol.tipo === "natural" ? "Profesión" : "Actividad", val: valorRol || "Sin elegir" },
    { et: "Medios", val: [...lecturas.map(nombreLectura), ...propios.map((p) => `${p.nombre} (${p.alcance})`)].join(", ") },
    { et: "Temas", val: temas.join(", ") },
    { et: "Tono y palabras clave", val: `${tono} · ${claves.join(", ") || "sin palabras clave"}` },
    { et: "Briefs", val: briefs.filter((b) => entrega.briefs.includes(b.id)).map((b) => b.nombre).join(", ") || "Ninguno" },
  ];

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4">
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

      <div className="mx-auto w-full max-w-4xl flex-1 px-4 pb-28 pt-8">
        <nav aria-label="Pasos">
          <ol className="grid grid-cols-7 gap-1.5">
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

        <main id="contenido" className="mt-6">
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
                    <h1 className="text-hero">¿Dónde se hará el radar?</h1>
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
                          onClick={() => setRol({ tipo: o.id, valor: "", otro: "" })}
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
                  <p className="mt-6 text-chico font-medium">{rol.tipo === "natural" ? "¿Qué profesión tienes?" : "¿A qué se dedica? (actividad económica)"}</p>
                  <ElegirUno
                    etiqueta={rol.tipo === "natural" ? "Profesión" : "Actividad económica"}
                    opciones={rol.tipo === "natural" ? profesiones : actividades}
                    valor={rol.valor}
                    otro={rol.otro}
                    onValor={(v) => setRol({ ...rol, valor: v })}
                    onOtro={(v) => setRol({ ...rol, otro: v })}
                  />
                </div>
              )}

              {paso === 3 && <PasoMedios lecturas={lecturas} onLecturas={setLecturas} propios={propios} onPropios={setPropios} />}

              {paso === 4 && (
                <div className="mt-1">
                  <h1 className="text-hero">¿Cuáles son los temas de interés?</h1>
                  <p className="mt-2 max-w-lectura text-cuerpo text-muted">Elige mínimo {MIN_TEMAS}, para que la selección de hechos del día tenga sentido. Te avisaremos primero cuando uno suba.</p>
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

              {paso === 5 && (
                <div className="mt-1">
                  <h1 className="text-hero">¿Cuál es el tono buscado?</h1>
                  <ul className="mt-3 flex max-w-lectura list-disc flex-col gap-1.5 pl-5 text-cuerpo text-muted marker:text-signal">
                    <li>Las ideas de contenido se ajustarán a las palabras clave y a la postura que se busca en el radar y en la información.</li>
                    <li>Se puede fijar una postura frente a ciertos temas.</li>
                    <li>Las palabras clave se buscan tal cual: si pones «seguridad», «Bogotá» o «comercio», el radar rastrea esas palabras.</li>
                    <li>Esta configuración la manejan los administradores.</li>
                  </ul>
                  <div className="mt-6 flex flex-col gap-5">
                    <div>
                      <p className="text-chico font-medium">Tono</p>
                      <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Tono">
                        {tonos.map((t) => (
                          <Chip key={t} role="radio" aria-checked={tono === t} activo={tono === t} onClick={() => setTono(t)}>
                            {t}
                          </Chip>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="clave" className="text-chico font-medium">
                        Palabras clave
                      </label>
                      <div className="mt-1.5 flex gap-2">
                        <Entrada
                          id="clave"
                          value={nuevaClave}
                          onChange={(e) => setNuevaClave(e.target.value)}
                          onKeyDown={(e: KeyboardEvent) => e.key === "Enter" && (e.preventDefault(), agregarClave())}
                          placeholder="Escribe y pulsa Enter"
                        />
                        <Boton onClick={agregarClave} className="md:min-h-10">
                          Agregar
                        </Boton>
                      </div>
                      <ul className="mt-2.5 flex flex-wrap gap-2">
                        {claves.map((c) => (
                          <li key={c}>
                            <Chip activo onClick={() => setClaves(claves.filter((x) => x !== c))} aria-label={`Quitar ${c}`}>
                              {c}
                              <X size={14} strokeWidth={2} aria-hidden />
                            </Chip>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <label className="flex flex-col gap-1.5 text-chico font-medium">
                      Postura
                      <textarea value={postura} onChange={(e) => setPostura(e.target.value)} rows={3} className={cn(claseCampo, "h-auto py-2.5 font-normal")} />
                    </label>
                  </div>
                </div>
              )}

              {paso === 6 && (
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
        </main>
      </div>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <Boton variante="secundario" onClick={() => setPaso((p) => Math.max(0, p - 1))} disabled={paso === 0}>
            Atrás
          </Boton>
          <span className={cn("text-center text-dato", bloqueo ? "text-falso" : "text-muted tabular")} aria-live="polite">
            {bloqueo || `Paso ${pasos[paso].num} de ${TOTAL}`}
          </span>
          <Boton variante="primario" onClick={siguiente} disabled={!!bloqueo}>
            {paso === ULTIMO ? "Guardar y terminar" : "Siguiente"}
          </Boton>
        </div>
      </footer>
    </div>
  );
}
