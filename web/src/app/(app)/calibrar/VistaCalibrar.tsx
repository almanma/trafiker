"use client";

import { AlertTriangle, ArrowLeft, ArrowRight, FlaskConical, Undo2 } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { DatosEjemplo } from "@/components/firma/Basicos";
import { EnlaceFuente, EntroPor, InsigniaNivel } from "@/components/firma/Incidencia";
import { useApp, type Radar } from "@/components/shell/Estado";
import { Boton, Chip } from "@/components/ui/Boton";
import { Selector } from "@/components/ui/Campo";
import { PanelPestana, Pestanas } from "@/components/ui/Pestanas";
import { Tarjeta } from "@/components/ui/Tarjeta";
import {
  aplicarAjuste,
  esAjuste,
  MIN_MARCAS_NIVEL,
  MIN_MARCAS_TOTAL,
  medir,
  sugerir,
  valoresMarca,
  type Ajuste,
  type Cifra,
  type Sugerencia,
  type SugerenciaAjuste,
  type ValorMarca,
} from "@/dominio/calibracion";
import { cn } from "@/lib/cn";
import { niveles, nombreNivel, nombreRelacion, nombreTerritorio, relacionesActor, type Evaluacion, type NotaComun, type Relacion } from "@/dominio/criterio";
import { fechaLarga } from "@/lib/fecha";
import { notasSemana } from "@/mocks/semana";

/* ───────── Cifras ───────── */

/** «8 de 10 (80 %)» o «sin dato». */
const textoCifra = (c: Cifra) => (c.total ? `${c.si} de ${c.total} (${Math.round((c.si / c.total) * 100)} %)` : "sin dato");

function CifraGrande({ titulo, ayuda, cifra }: { titulo: string; ayuda: string; cifra: Cifra }) {
  return (
    <div className="min-w-0">
      <p className="text-chico font-medium">{titulo}</p>
      <p className={cn("mt-0.5 text-tarjeta tabular", !cifra.total && "text-muted")}>{textoCifra(cifra)}</p>
      <p className="text-dato text-muted">{ayuda}</p>
    </div>
  );
}

/* ───────── Una nota para marcar ───────── */

function LineaNota({ nota, evaluacion }: { nota: NotaComun; evaluacion?: Evaluacion }) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-1.5 text-dato text-muted">
        {evaluacion && <InsigniaNivel nivel={evaluacion.nivel} />}
        <span>
          {fechaLarga(nota.fecha)} · {nota.tema} · {nombreTerritorio(nota.territorioId)}
        </span>
      </p>
      <p className="mt-1 text-cuerpo font-medium">{nota.titular}</p>
      {evaluacion && <EntroPor evaluacion={evaluacion} className="mt-0.5" />}
      <EnlaceFuente nota={nota} className="mt-0.5" />
    </>
  );
}

function NotaParaMarcar({ nota, evaluacion, marca, onMarcar }: { nota: NotaComun; evaluacion?: Evaluacion; marca?: ValorMarca; onMarcar: (v: ValorMarca | null) => void }) {
  return (
    <li className="border-b border-border px-4 py-3 last:border-b-0 sm:px-5">
      <LineaNota nota={nota} evaluacion={evaluacion} />
      <div role="group" aria-label={`¿Importa «${nota.titular}»?`} className="mt-2 flex flex-wrap gap-1.5">
        {valoresMarca.map((v) => (
          /* Tocar la marca elegida otra vez la quita. */
          <Chip key={v.id} activo={marca === v.id} onClick={() => onMarcar(marca === v.id ? null : v.id)}>
            {v.nombre}
          </Chip>
        ))}
      </div>
    </li>
  );
}

/* ───────── Sugerencias ───────── */

function tituloSugerencia(s: Sugerencia): string {
  switch (s.tipo) {
    case "quitarClave":
      return `Quitar la palabra clave «${s.clave}»`;
    case "darRelacion":
      return `Darle una relación a ${s.actor}`;
    case "agregarActor":
      return `Agregar a ${s.actor} como actor`;
    case "avisoTerritorio":
      return "Revisar el territorio del radar";
    case "avisoNivel":
      return `Poca precisión en «${nombreNivel(s.nivel)}»`;
  }
}

function detalleSugerencia(s: Sugerencia): string {
  switch (s.tipo) {
    case "quitarClave":
      return `Quitarla saca del radar ${s.salenNo} notas que marcaste «No importa» y ${s.salenImporta} que marcaste «Importa».`;
    case "darRelacion":
      return `Aparece en ${s.notas.length} notas que marcaste «Importa» y que hoy están en «De agenda» o «Contexto». Con una relación de rival, aliado o entidad, suben a «Cercana».`;
    case "agregarActor":
      return `Lo nombran ${s.notas.length} notas que marcaste «Importa» y que quedaron fuera. Entraría como «solo seguimiento».`;
    case "avisoTerritorio":
      return `«${s.nota.titular}» es de ${s.nota.tema}, un tema del radar, pero de ${nombreTerritorio(s.nota.territorioId)}, que no está en el territorio del radar. Solo es un aviso: el territorio se cambia en «Configurar campaña / radar».`;
    case "avisoNivel":
      return `Solo ${textoCifra(s.cifra)} de las notas marcadas en este nivel importan. Solo es un aviso: revisa qué trae este nivel en «Se colaron».`;
  }
}

/** Lista corta de notas dentro de «Probar». */
function NotasCambian({ titulo, notas }: { titulo: string; notas: { id: string; texto: string }[] }) {
  if (!notas.length) return null;
  return (
    <div className="mt-2">
      <p className="text-dato font-medium">
        {titulo} ({notas.length})
      </p>
      <ul className="mt-0.5 list-disc pl-5 text-dato text-muted">
        {notas.map((n) => (
          <li key={n.id}>{n.texto}</li>
        ))}
      </ul>
    </div>
  );
}

function TarjetaSugerencia({ s, onAplicar }: { s: Sugerencia; onAplicar: (ajuste: Ajuste, texto: string) => void }) {
  const [probando, setProbando] = useState(false);
  const [relacion, setRelacion] = useState<Relacion | "">("");
  const idPanel = useId();
  const ajuste = esAjuste(s) ? s : null;
  const sim = ajuste?.simulacion;

  const aplicar = (a: SugerenciaAjuste) => {
    switch (a.tipo) {
      case "quitarClave":
        return onAplicar(a.ajuste, `Se quitó la palabra clave «${a.clave}»`);
      case "agregarActor":
        return onAplicar(a.ajuste, `Se agregó a ${a.actor} como actor`);
      case "darRelacion":
        if (relacion) onAplicar({ tipo: "relacion", actor: a.actor, relacion }, `${a.actor} quedó como «${nombreRelacion(relacion).toLowerCase()}»`);
    }
  };

  return (
    <li className="border-b border-border px-4 py-3 last:border-b-0 sm:px-5">
      <p className="flex items-start gap-1.5 text-chico font-semibold">
        {!ajuste && <AlertTriangle size={14} strokeWidth={2} className="mt-0.5 shrink-0 text-enganoso" aria-hidden />}
        {tituloSugerencia(s)}
      </p>
      <p className="mt-0.5 text-dato text-muted">{detalleSugerencia(s)}</p>

      {ajuste && sim && (
        <>
          {ajuste.tipo === "darRelacion" && (
            <div className="mt-2 w-full sm:w-56">
              <Selector compacto aria-label={`Relación de ${ajuste.actor} con el protagonista`} value={relacion} onChange={(e) => setRelacion(e.target.value as Relacion | "")}>
                <option value="">Elige la relación…</option>
                {relacionesActor
                  .filter((r) => r.id !== "seguimiento")
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nombre}
                    </option>
                  ))}
              </Selector>
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <Boton tamano="sm" variante="secundario" aria-expanded={probando} aria-controls={idPanel} onClick={() => setProbando((v) => !v)}>
              <FlaskConical size={14} strokeWidth={2} aria-hidden /> {probando ? "Ocultar prueba" : "Probar"}
            </Boton>
            <Boton tamano="sm" variante="primario" disabled={ajuste.tipo === "darRelacion" && !relacion} onClick={() => aplicar(ajuste)}>
              Aplicar
            </Boton>
          </div>
          {probando && (
            <div id={idPanel} className="mt-3 rounded-control border border-border bg-surface-2 px-3 py-2.5">
              <p className="text-dato text-muted">Con tus mismas marcas. El radar no cambia hasta que toques «Aplicar».</p>
              <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-dato">
                {(["precision", "exhaustividad"] as const).map((k) => (
                  <div key={k} className="contents">
                    <dt className="font-medium">{k === "precision" ? "Precisión" : "Exhaustividad"}</dt>
                    <dd className="flex flex-wrap items-center gap-1 tabular">
                      {textoCifra(sim.antes[k])} <ArrowRight size={12} strokeWidth={2} aria-label="pasa a" /> <span className="font-semibold">{textoCifra(sim.despues[k])}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <NotasCambian titulo="Saldrían del radar" notas={sim.salen.map((n) => ({ id: n.id, texto: n.titular }))} />
              <NotasCambian titulo="Entrarían al radar" notas={sim.entran.map((n) => ({ id: n.id, texto: n.titular }))} />
              <NotasCambian titulo="Cambian de nivel" notas={sim.cambianNivel.map((c) => ({ id: c.nota.id, texto: `${c.nota.titular}: ${nombreNivel(c.antes)} → ${nombreNivel(c.despues)}` }))} />
              {!sim.salen.length && !sim.entran.length && !sim.cambianNivel.length && <p className="mt-2 text-dato text-muted">Ninguna nota cambia.</p>}
            </div>
          )}
        </>
      )}
    </li>
  );
}

/* ───────── Pantalla ───────── */

type Previo = { radarId: string; texto: string; datos: Pick<Radar, "claves" | "actores" | "relaciones"> };

/**
 * «Calibrar criterio»: solo administradores (la vista de usuario la bloquea en
 * Shell). La administradora marca qué notas importan; con esas marcas se mide el
 * criterio del radar activo y se sugieren ajustes, que se prueban antes de
 * aplicarlos. Las marcas son de este radar y nunca se muestran en otro.
 */
export function VistaCalibrar() {
  const { radarActivo: r, marcas, marcar, actualizarRadar } = useApp();
  const [grupo, setGrupo] = useState("dentro");
  const [soloSinMarcar, setSoloSinMarcar] = useState(false);
  const [previo, setPrevio] = useState<Previo | null>(null);

  const medicion = useMemo(() => medir(notasSemana, r, marcas), [r, marcas]);
  const sugerencias = useMemo(() => sugerir(notasSemana, r, marcas), [r, marcas]);
  const { dentro, fuera } = medicion;

  const pendiente = (id: string) => !soloSinMarcar || !["importa", "no"].includes(marcas[id]?.marca ?? "");
  const deshacerVisible = previo?.radarId === r.id ? previo : null;

  /* Aplicar y Deshacer se guardan en el acto (sin «Guardar cambios»). Si no se guarda,
     el aviso sale desde el estado y aquí no cambia nada: Deshacer solo aparece si se aplicó. */
  const [ocupado, setOcupado] = useState(false);
  const aplicar = async (ajuste: Ajuste, texto: string) => {
    if (ocupado) return;
    const antes: Previo = { radarId: r.id, texto, datos: { claves: r.claves, actores: r.actores, relaciones: r.relaciones } };
    const nuevo = aplicarAjuste(r, ajuste);
    setOcupado(true);
    const res = await actualizarRadar(r.id, { claves: nuevo.claves, actores: nuevo.actores, relaciones: nuevo.relaciones });
    setOcupado(false);
    if (res.ok) setPrevio(antes);
  };
  const deshacer = async () => {
    if (!deshacerVisible || ocupado) return;
    setOcupado(true);
    /* Si otra persona guardó el radar después, avisa del conflicto y no deshace. */
    const res = await actualizarRadar(deshacerVisible.radarId, deshacerVisible.datos);
    setOcupado(false);
    if (res.ok || res.motivo === "conflicto") setPrevio(null);
  };

  const vacio = (texto: string) => <p className="px-4 py-4 text-chico text-muted sm:px-5">{texto}</p>;

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-dato font-medium text-signal">Administrador</p>
          <h1 className="mt-1 text-hero">Calibrar criterio</h1>
          <p className="mt-1 max-w-lectura text-cuerpo text-muted">
            Marca qué notas de la semana le importan a «{r.nombre}». Con tus marcas se mide qué tan bien elige el criterio y qué conviene ajustar. Las marcas son solo de este radar y se guardan en este navegador.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DatosEjemplo />
          <Link href="/admin" className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-chico font-medium text-muted hover:bg-surface-2 hover:text-text md:min-h-9">
            <ArrowLeft size={14} strokeWidth={2} aria-hidden /> Configurar vista
          </Link>
        </div>
      </header>

      {deshacerVisible && (
        <div role="status" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-control border border-signal bg-signal-suave px-4 py-2.5">
          <p className="text-chico font-medium text-signal">{deshacerVisible.texto}. Las cifras ya usan el criterio nuevo.</p>
          <Boton tamano="sm" variante="secundario" onClick={deshacer}>
            <Undo2 size={14} strokeWidth={2} aria-hidden /> Deshacer
          </Boton>
        </div>
      )}

      {/* En celular: cifras, notas y diagnóstico, en ese orden. En escritorio: notas a la izquierda; cifras y diagnóstico a la derecha. La segunda fila (1fr) absorbe el alto de la lista, para que no quede un hueco bajo las cifras. */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_1fr]">
        <section aria-labelledby="titulo-cifras" className="lg:col-start-2 lg:row-start-1">
          <Tarjeta>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="titulo-cifras" className="text-tarjeta">
                Qué tan bien elige
              </h2>
              <p className="text-dato text-muted tabular">
                {medicion.marcadas} de {notasSemana.length} notas marcadas
              </p>
            </div>
            {medicion.marcadas < MIN_MARCAS_TOTAL && (
              <p className="mt-2 flex items-start gap-1.5 text-dato text-enganoso">
                <AlertTriangle size={14} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden />
                Con menos de {MIN_MARCAS_TOTAL} notas marcadas, las cifras todavía son débiles.
              </p>
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <CifraGrande titulo="Precisión" ayuda="De las notas marcadas que entraron, cuántas importan." cifra={medicion.precision} />
              <CifraGrande titulo="Exhaustividad" ayuda="De las notas marcadas «Importa», cuántas entraron." cifra={medicion.exhaustividad} />
            </div>
            <h3 className="mt-5 text-chico font-medium">Precisión por nivel</h3>
            <ul className="mt-1.5 overflow-hidden rounded-control border border-border">
              {niveles.map((n) => {
                const c = medicion.porNivel[n.id];
                const debil = c.total > 0 && c.total < MIN_MARCAS_NIVEL;
                return (
                  <li key={n.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-b border-border px-3 py-2 last:border-b-0">
                    <InsigniaNivel nivel={n.id} />
                    <span className="text-dato tabular">
                      <span className={cn(!c.total && "text-muted")}>{textoCifra(c)}</span>
                      {debil && <span className="ml-1.5 text-enganoso">· pocas marcas</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Tarjeta>
        </section>

        <section aria-labelledby="titulo-notas" className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Tarjeta relleno={false}>
            <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
              <div>
                <h2 id="titulo-notas" className="text-tarjeta">
                  Notas de la semana
                </h2>
                <p className="text-dato text-muted">Para cada nota: ¿le importa a este radar? Toca otra vez tu marca para quitarla.</p>
              </div>
              <Chip activo={soloSinMarcar} onClick={() => setSoloSinMarcar((v) => !v)}>
                Solo sin marcar
              </Chip>
            </div>
            <Pestanas
              valor={grupo}
              onCambio={setGrupo}
              etiqueta="Grupo de notas"
              className="mt-2"
              opciones={[
                { id: "dentro", nombre: `Entraron (${dentro.length})` },
                { id: "fuera", nombre: `Quedaron fuera (${fuera.length})` },
              ]}
            >
              <PanelPestana value="dentro" className="outline-none">
                {dentro.filter((e) => pendiente(e.nota.id)).length ? (
                  <ul aria-label="Notas que entraron">
                    {dentro
                      .filter((e) => pendiente(e.nota.id))
                      .map((e) => (
                        <NotaParaMarcar key={e.nota.id} nota={e.nota} evaluacion={e.evaluacion} marca={marcas[e.nota.id]?.marca} onMarcar={(v) => marcar(e.nota.id, v)} />
                      ))}
                  </ul>
                ) : (
                  vacio(dentro.length ? "No quedan notas sin marcar en este grupo." : "Ninguna nota de la semana entró a este radar.")
                )}
              </PanelPestana>
              <PanelPestana value="fuera" className="outline-none">
                {fuera.filter((n) => pendiente(n.id)).length ? (
                  <ul aria-label="Notas que quedaron fuera">
                    {fuera
                      .filter((n) => pendiente(n.id))
                      .map((n) => (
                        <NotaParaMarcar key={n.id} nota={n} marca={marcas[n.id]?.marca} onMarcar={(v) => marcar(n.id, v)} />
                      ))}
                  </ul>
                ) : (
                  vacio(fuera.length ? "No quedan notas sin marcar en este grupo." : "Todas las notas de la semana entraron a este radar.")
                )}
              </PanelPestana>
            </Pestanas>
          </Tarjeta>
        </section>

        <div className="flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-start-2">
          <section aria-labelledby="titulo-sugerencias">
            <Tarjeta relleno={false}>
              <div className="border-b border-border px-4 py-3 sm:px-5">
                <h2 id="titulo-sugerencias" className="text-tarjeta">
                  Sugerencias
                </h2>
                <p className="text-dato text-muted">Salen de tus marcas. Nada cambia hasta que toques «Aplicar».</p>
              </div>
              {sugerencias.length ? (
                <ul aria-labelledby="titulo-sugerencias">
                  {sugerencias.map((s) => (
                    <TarjetaSugerencia key={`${r.id}:${s.id}`} s={s} onAplicar={aplicar} />
                  ))}
                </ul>
              ) : (
                vacio("Todavía no hay sugerencias. Aparecen cuando al menos 2 notas marcadas apuntan al mismo ajuste.")
              )}
            </Tarjeta>
          </section>

          <section aria-labelledby="titulo-colaron">
            <Tarjeta relleno={false}>
              <div className="border-b border-border px-4 py-3 sm:px-5">
                <h2 id="titulo-colaron" className="text-tarjeta">
                  Se colaron <span className="font-normal text-muted tabular">({medicion.colaron.length})</span>
                </h2>
                <p className="text-dato text-muted">Entraron, pero las marcaste «No importa».</p>
              </div>
              {medicion.colaron.length ? (
                <ul aria-labelledby="titulo-colaron">
                  {medicion.colaron.map((e) => (
                    <li key={e.nota.id} className="border-b border-border px-4 py-3 last:border-b-0 sm:px-5">
                      <LineaNota nota={e.nota} evaluacion={e.evaluacion} />
                    </li>
                  ))}
                </ul>
              ) : (
                vacio("Ninguna por ahora.")
              )}
            </Tarjeta>
          </section>

          <section aria-labelledby="titulo-perdieron">
            <Tarjeta relleno={false}>
              <div className="border-b border-border px-4 py-3 sm:px-5">
                <h2 id="titulo-perdieron" className="text-tarjeta">
                  Se perdieron <span className="font-normal text-muted tabular">({medicion.perdieron.length})</span>
                </h2>
                <p className="text-dato text-muted">Las marcaste «Importa», pero quedaron fuera.</p>
              </div>
              {medicion.perdieron.length ? (
                <ul aria-labelledby="titulo-perdieron">
                  {medicion.perdieron.map((n) => (
                    <li key={n.id} className="border-b border-border px-4 py-3 last:border-b-0 sm:px-5">
                      <LineaNota nota={n} />
                    </li>
                  ))}
                </ul>
              ) : (
                vacio("Ninguna por ahora.")
              )}
            </Tarjeta>
          </section>
        </div>
      </div>
    </div>
  );
}
