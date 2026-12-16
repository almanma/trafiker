"use server";

import { revalidatePath } from "next/cache";
import { obtenerCuenta } from "@/lib/cuenta";
import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteServidor } from "@/lib/supabase/servidor";
import type { Radar } from "@/components/shell/Estado";
import { crearRepositorioSupabase } from "@/datos/supabase";
import type { Administradora, NotaHoy, NotaIndice } from "@/datos/tipos";
import type { ValorMarca } from "@/dominio/calibracion";
import { marcarNotaEnBase, type ResultadoMarca } from "./calibracion";
import { convertirEnIdeaEnBase, moverIdeaEnBase, type ResultadoIdea } from "./ideas";
import { agregarMedioEnBase, validarLineaEnBase, type MedioNuevo, type ResultadoLinea, type ResultadoMedio } from "./medios";
import type { Linea } from "@/mocks/tipos";
import type { ColumnaIdea } from "@/mocks/tipos";
import { recalcularRadar } from "./criterio";
import { archivarRadarEnBase, crearClienteEnBase, guardarRadarEnBase } from "./radares";

/**
 * Recalcula qué notas entran a un radar. Se llama después de guardar cualquier
 * cambio del radar (actores, temas, palabras clave, territorio, otros nombres),
 * para que Hoy refleje el radar nuevo.
 *
 * Solo una administradora con acceso a ese radar puede pedirlo; el cálculo y la
 * escritura los hace el servidor con su propia llave.
 */
export async function recalcularCriterio(radarId: string): Promise<{ entradas: number }> {
  const cuenta = await obtenerCuenta();
  if (cuenta?.rol !== "admin") throw new Error("Solo una administradora puede recalcular el criterio.");
  /* Con la sesión de la persona: si las reglas no le dejan ver el radar, no existe para ella. */
  const { data } = await (await clienteServidor()).from("radars").select("id").eq("id", radarId).maybeSingle();
  if (!data) throw new Error("Ese radar no existe.");
  const entradas = await recalcularRadar(clienteAdmin(), radarId);
  revalidatePath("/hoy");
  return { entradas: entradas.length };
}

/* ─── Guardar radares (cambio guardar-radares) ─────────────────────────── */

const soloAdmin = { ok: false as const, motivo: "sin-permiso" as const, mensaje: "Solo una administradora de la agencia puede hacer esto." };

/**
 * Guarda el radar completo en la base. `version` es la que se leyó al abrir el
 * radar; si otra persona guardó después, responde `conflicto` y no cambia nada.
 */
export async function guardarRadar(radar: Radar, opciones: { version?: string; clienteId?: string }) {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdmin;
  const r = await guardarRadarEnBase(await clienteServidor(), clienteAdmin(), radar, opciones);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/** Archiva un radar: deja de verse, pero conserva todo, también las marcas de calibración. */
export async function archivarRadar(radarId: string) {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdmin;
  const r = await archivarRadarEnBase(await clienteServidor(), radarId, true);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/** Devuelve un radar archivado a la lista. */
export async function restaurarRadar(radarId: string) {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdmin;
  const r = await archivarRadarEnBase(await clienteServidor(), radarId, false);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/** Crea un cliente nuevo en la agencia de la administradora. */
export async function crearCliente(nombre: string) {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdmin;
  const r = await crearClienteEnBase(await clienteServidor(), nombre);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/* ─── Leer (cambio pantallas-en-la-base) ───────────────────────────────── */

/**
 * Las notas del día del radar activo para la paleta (⌘K), con la base: las mismas
 * que la cuenta ve en Hoy. Se piden al abrir la paleta.
 */
export async function leerIndice(radarId: string): Promise<NotaIndice[]> {
  const cuenta = await obtenerCuenta();
  if (!cuenta) return [];
  const indice = await crearRepositorioSupabase(await clienteServidor()).indice({ radarId, rol: cuenta.rol });
  return indice.listo ? indice.notas : [];
}

/**
 * La nota que abre el panel lateral, con la base. `radarId` es el radar activo
 * del navegador; la base igual revisa que la cuenta lo pueda ver y que la nota
 * haya entrado a él. Si no, responde null, como si la nota no existiera.
 */
export async function leerNoticia(id: string, radarId: string): Promise<NotaHoy | null> {
  const cuenta = await obtenerCuenta();
  if (!cuenta) return null;
  return crearRepositorioSupabase(await clienteServidor()).noticia(id, { radarId, rol: cuenta.rol });
}

/* ─── Escribir (cambio escrituras-en-la-base) ──────────────────────────── */

/** Administradoras de la agencia del radar, para elegir la responsable de calibrar. A un cliente, ninguna. */
export async function leerAdministradoras(radarId: string): Promise<Administradora[]> {
  if ((await obtenerCuenta())?.rol !== "admin") return [];
  return crearRepositorioSupabase(await clienteServidor()).administradoras(radarId);
}

/**
 * Guarda, cambia o quita (`valor` null) la marca de una nota en «Calibrar
 * criterio». Solo la responsable de calibrar el radar puede; la base lo revisa.
 */
export async function marcarNota(radarId: string, notaId: string, valor: ValorMarca | null): Promise<ResultadoMarca> {
  if ((await obtenerCuenta())?.rol !== "admin") return { ok: false, motivo: "sin-permiso", mensaje: "Solo la responsable de calibrar este radar puede marcar." };
  return marcarNotaEnBase(await clienteServidor(), radarId, notaId, valor);
}

const sinSesion: ResultadoIdea = { ok: false, motivo: "sin-permiso", mensaje: "Tu sesión terminó. Vuelve a entrar." };

/** Mueve una idea de columna en Ideas. La base revisa quién puede (D7). */
export async function moverIdea(id: string, columna: ColumnaIdea): Promise<ResultadoIdea> {
  if (!(await obtenerCuenta())) return sinSesion;
  return moverIdeaEnBase(await clienteServidor(), id, columna);
}

/** «Convertir en idea» desde una noticia del radar: la base arma la idea con los datos de la noticia (D3). */
export async function convertirEnIdea(radarId: string, notaId: string): Promise<ResultadoIdea> {
  if (!(await obtenerCuenta())) return sinSesion;
  return convertirEnIdeaEnBase(await clienteServidor(), radarId, notaId);
}

const soloAdminMedios = { ok: false as const, motivo: "sin-permiso" as const, mensaje: "Solo una administradora puede cambiar el catálogo de medios." };

/** Agrega un medio al catálogo común desde Medios. Después, el layout se vuelve a pedir: el medio aparece también en el asistente. */
export async function agregarMedio(medio: MedioNuevo): Promise<ResultadoMedio> {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdminMedios;
  return agregarMedioEnBase(await clienteServidor(), medio);
}

/** Valida la línea editorial de un medio: la base guarda quién y cuándo. */
export async function validarLinea(medioId: string, linea: Linea): Promise<ResultadoLinea> {
  if ((await obtenerCuenta())?.rol !== "admin") return soloAdminMedios;
  return validarLineaEnBase(await clienteServidor(), medioId, linea);
}
