"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { DatosEjemplo } from "@/components/firma/Basicos";
import { MuestraLinea } from "@/components/firma/BarraDeSesgo";
import { Boton } from "@/components/ui/Boton";
import { Campo, Entrada, Selector } from "@/components/ui/Campo";
import { Insignia } from "@/components/ui/Insignia";
import { Fila, Tabla, Td, Th } from "@/components/ui/Tabla";
import { Contador } from "@/components/firma/Contador";
import { Dialogo } from "@/components/ui/Dialogo";
import { useApp } from "@/components/shell/Estado";
import { cn } from "@/lib/cn";
import { diaEnColombia, fechaCorta } from "@/lib/fecha";
import { agregarMedio, validarLinea } from "@/servicios/acciones";
import { lineas } from "@/dominio/medios";
import type { Linea, Medio } from "@/mocks/tipos";

function Salud({ m }: { m: Medio }) {
  const ok = m.salud === "ok";
  return (
    <Insignia tono={ok ? "verificado" : "falso"}>
      <span className={cn("h-1.5 w-1.5 rounded-punto", ok ? "bg-verificado" : "bg-falso")} aria-hidden />
      {ok ? "Responde" : "Error"}
    </Insignia>
  );
}

/**
 * `medios`: la lista con su estado de lectura, del servidor. Con la base, agregar
 * un medio y validar su línea se guardan para todo el equipo; con mocks, solo en
 * esta sesión. Solo una administradora ve los controles para cambiarlos.
 */
export function VistaFuentes({ medios }: { medios: Medio[] }) {
  const { enBase, modo } = useApp();
  const router = useRouter();
  const puedeEditar = modo === "admin";
  const [lista, setLista] = useState<Medio[]>(medios);
  const [dialogo, setDialogo] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cambiarLinea = (id: string, linea: Linea) => {
    const antes = lista.find((m) => m.id === id);
    if (!antes) return;
    setLista((l) => l.map((m) => (m.id === id ? { ...m, linea, lineaEjemplo: false } : m)));
    if (!enBase) return void toast.success("Línea editorial actualizada", { description: "Solo en esta sesión." });
    /* Con la base: cambia en el acto y guarda; si falla, vuelve a la línea de antes. */
    const volver = (mensaje: string) => {
      setLista((l) => l.map((m) => (m.id === id ? antes : m)));
      toast.error("No se pudo guardar la línea editorial", { description: mensaje });
    };
    void validarLinea(id, linea).then(
      (r) => {
        if (!r.ok) return volver(r.mensaje);
        setLista((l) => l.map((m) => (m.id === id ? { ...m, linea: r.linea, lineaEjemplo: false, lineaValidada: r.validada } : m)));
        toast.success("Línea editorial validada", { description: `${antes.nombre}: queda a tu nombre para todo el equipo.` });
      },
      () => volver("Revisa la conexión y vuelve a intentarlo."),
    );
  };

  const agregar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (enBase) {
      /* Espera la respuesta antes de cerrar: puede ser un repetido. */
      setGuardando(true);
      const nuevo = { nombre: String(f.get("nombre") ?? "").trim(), tipo: f.get("tipo") as Medio["tipo"], feed: String(f.get("feed") ?? ""), region: String(f.get("region") ?? "") };
      const r = await agregarMedio(nuevo).catch(() => ({ ok: false as const, mensaje: "Revisa la conexión y vuelve a intentarlo." }));
      setGuardando(false);
      if (!r.ok) return void toast.error("No se pudo agregar el medio", { description: r.mensaje });
      setLista((l) => [...l, r.medio]);
      setDialogo(false);
      toast.success("Medio agregado", { description: `${r.medio.nombre} queda en el catálogo con su línea a validar.` });
      /* El layout vuelve a pedir los medios: el nuevo aparece también en el asistente. */
      router.refresh();
      return;
    }
    const nombre = String(f.get("nombre") || "Nuevo medio");
    setLista((l) => [
      ...l,
      {
        id: `nueva-${Date.now()}`,
        nombre,
        inicial: nombre.slice(0, 2).toUpperCase(),
        tipo: f.get("tipo") as Medio["tipo"],
        region: String(f.get("region") || "Nacional"),
        alcance: "regional",
        linea: "a-validar",
        lineaEjemplo: false,
        feed: String(f.get("feed") || ""),
        salud: "ok",
        ultimaLectura: "—",
        notasHoy: 0,
      },
    ]);
    setDialogo(false);
    toast.success("Medio agregado", { description: `${nombre} se leerá en la próxima corrida. Línea: a validar.` });
  };

  const sanas = lista.filter((m) => m.salud === "ok").length;

  const notas = lista.reduce((t, m) => t + m.notasHoy, 0);

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <h1 className="text-hero">Medios</h1>
          <p className="mt-2 max-w-lectura text-cuerpo text-muted">
            Medios que lee el radar cada madrugada. La línea editorial la defines tú: mientras no la valides, queda como «a validar».
          </p>
        </div>
        <div className="flex items-center gap-3">
          <DatosEjemplo className="lg:hidden" />
          {puedeEditar && (
            <Boton variante="primario" onClick={() => setDialogo(true)}>
              <Plus size={16} strokeWidth={2} aria-hidden />
              Agregar medio
            </Boton>
          )}
        </div>
      </header>

      <div className="mb-5 grid grid-cols-3 gap-3">
        {[
          ["Responden", <><Contador valor={sanas} /> <span className="text-chico font-medium text-muted">de {lista.length}</span></>],
          ["Notas leídas hoy", <Contador key="n" valor={notas} />],
          ["Última corrida", <span key="h" className="tabular">04:49</span>],
        ].map(([etiqueta, valor]) => (
          <div key={String(etiqueta)} className="rounded-panel border border-border bg-surface px-4 py-3 shadow-e1">
            <p className="text-dato font-medium text-muted">{etiqueta}</p>
            <p className="mt-0.5 text-secundario font-semibold">{valor}</p>
          </div>
        ))}
      </div>

      <Tabla>
        <caption className="sr-only">Medios del radar con su tipo, región, línea editorial y estado</caption>
        <thead>
          <tr>
            <Th>Medio</Th>
            <Th className="hidden md:table-cell">Tipo</Th>
            <Th className="hidden lg:table-cell">Región</Th>
            <Th>Línea editorial</Th>
            <Th className="hidden sm:table-cell">Salud</Th>
            <Th numerica className="hidden md:table-cell">
              Notas hoy
            </Th>
            <Th numerica className="hidden sm:table-cell">
              Última lectura
            </Th>
          </tr>
        </thead>
        <tbody>
          {lista.map((m) => (
            <Fila key={m.id}>
              <Td>
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-border bg-surface-2 text-dato font-semibold text-muted" aria-hidden>
                    {m.inicial}
                  </span>
                  <div className="min-w-0">
                    <p className="text-chico font-medium">{m.nombre}</p>
                    <p className="max-w-[16rem] truncate font-mono text-dato text-muted" title={m.feed}>
                      {m.feed.replace(/^https?:\/\//, "")}
                    </p>
                    <span className="mt-1 inline-block sm:hidden">
                      <Salud m={m} />
                    </span>
                  </div>
                </div>
              </Td>
              <Td className="hidden text-muted md:table-cell">{m.tipo}</Td>
              <Td className="hidden text-muted lg:table-cell">{m.region}</Td>
              <Td>
                <div className="flex items-center gap-2">
                  <MuestraLinea linea={m.linea} />
                  {puedeEditar ? (
                    <label className="w-32">
                      <span className="sr-only">Línea editorial de {m.nombre}</span>
                      <Selector value={m.linea} onChange={(e) => cambiarLinea(m.id, e.target.value as Linea)} compacto>
                        {lineas.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.nombre}
                          </option>
                        ))}
                      </Selector>
                    </label>
                  ) : (
                    <span className="text-chico">{lineas.find((l) => l.id === m.linea)?.nombre ?? m.linea}</span>
                  )}
                  {m.lineaEjemplo && <Insignia tono="enganoso">ejemplo</Insignia>}
                </div>
                {puedeEditar && m.lineaValidada && (
                  <p className="mt-1 text-dato text-muted">
                    Validó {m.lineaValidada.por} · {fechaCorta(diaEnColombia(m.lineaValidada.fecha))}
                  </p>
                )}
              </Td>
              <Td className="hidden sm:table-cell">
                <Salud m={m} />
              </Td>
              <Td numerica className="hidden font-medium md:table-cell">
                {m.notasHoy}
              </Td>
              <Td numerica className={cn("hidden sm:table-cell", m.salud === "error" ? "font-medium text-falso" : "text-muted")}>
                {m.ultimaLectura}
              </Td>
            </Fila>
          ))}
        </tbody>
      </Tabla>

      <Dialogo
        abierto={dialogo}
        onCambio={setDialogo}
        titulo="Agregar medio"
        descripcion={enBase ? "Entra al catálogo común de medios, para todo el equipo. La línea editorial queda «a validar»." : "Se guarda solo en esta sesión. La línea editorial queda «a validar»."}
      >
        <form onSubmit={agregar} className="flex flex-col gap-4">
          <Campo etiqueta="Nombre del medio">{(a) => <Entrada name="nombre" required placeholder="Ej. Vanguardia" {...a} />}</Campo>
          <Campo etiqueta="Tipo">
            {(a) => (
              <Selector name="tipo" defaultValue="RSS" {...a}>
                <option>RSS</option>
                <option>Google News</option>
                <option>GDELT</option>
              </Selector>
            )}
          </Campo>
          <Campo etiqueta="URL del feed o consulta" ayuda="Un feed RSS o una consulta de Google News, como site:dominio.com when:1d.">
            {(a) => <Entrada name="feed" className="font-mono text-chico" placeholder="https://… o site:dominio.com when:1d" {...a} />}
          </Campo>
          <Campo etiqueta="Región">{(a) => <Entrada name="region" placeholder="Ej. Santander" {...a} />}</Campo>
          <div className="flex justify-end gap-2 pt-2">
            <Boton variante="fantasma" onClick={() => setDialogo(false)}>
              Cancelar
            </Boton>
            <Boton variante="primario" type="submit" disabled={guardando}>
              {guardando ? "Guardando…" : "Agregar medio"}
            </Boton>
          </div>
        </form>
      </Dialogo>
    </div>
  );
}
