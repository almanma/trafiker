/**
 * Del radar de la pantalla a lo que guarda la base (`public.guardar_radar`), y
 * su revisión antes de enviarlo. Es el camino contrario de `leerRadares`
 * (web/src/datos/supabase.ts): guardar un radar y volver a leerlo devuelve el
 * mismo radar.
 */
import { z } from "zod";
import { briefs, gruposTemas, MAX_POSTURA } from "@/app/onboarding/opciones";
import type { Radar } from "@/components/shell/Estado";
import { catalogo, vistaInicial, type IdElemento } from "@/components/shell/catalogo";
import { TERRITORIO_NACIONAL } from "./criterio";
import { departamentos } from "./territorios";

const CANALES = ["prensa", "radio", "youtube", "telegram", "whatsapp", "redes"] as const;
const ALCANCES = ["local", "regional", "nacional", "internacional"] as const;
const RELACIONES = ["rival", "aliado", "entidad"] as const;
const EDICIONES = ["manana", "tarde", "noche"] as const;

const temasDelCatalogo = new Set(gruposTemas.flatMap((g) => g.temas));
const idsDepartamentos = new Set(departamentos.map((d) => d.id));
/** Secciones, funciones y bloques de Hoy, con el id que usa la base («hoy:cifras»…). */
const elementos = new Set<string>(catalogo.flatMap((s) => [s.id, ...s.funciones.map((f) => f.id)]));
const esUuid = (x: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);

const lista = z.array(z.string().trim().min(1)).max(200);

/** Lo que recibe `guardar_radar` (ver la migración `…_guardar_radar.sql`). */
export const esquemaRadarGuardado = z.object({
  id: z.string().uuid().optional(),
  client_id: z.string().uuid().optional(),
  nombre: z.string().trim().min(1, "El radar necesita un nombre.").max(120),
  protagonista: z.string().max(200),
  objetivo: z.string().max(500),
  tamano: z.string().max(500),
  roles: z.string().max(500),
  ediciones: z.array(z.enum(EDICIONES)),
  nombre_cliente: z.string().max(120),
  otros_nombres: lista,
  claves: lista,
  tono: z.string().max(100),
  postura: z.string().max(MAX_POSTURA, `La postura puede tener como máximo ${MAX_POSTURA} caracteres.`),
  actores: z.array(z.object({ nombre: z.string().trim().min(1), relacion: z.enum(RELACIONES).nullable() })).max(200),
  temas: z.array(z.string().refine((t) => temasDelCatalogo.has(t), { error: (i) => `El tema «${String(i.input)}» no está en el catálogo.` })),
  territorios: z.array(z.string().refine((t) => idsDepartamentos.has(t), { error: (i) => `El territorio «${String(i.input)}» no existe.` })),
  medios: z.array(z.object({ slug: z.string().min(1), canal: z.enum(CANALES) })),
  medios_propios: z.array(z.object({ nombre: z.string().trim().min(1), url: z.string().regex(/^https?:\/\/\S+$/i, "El enlace de un medio propio debe empezar por http:// o https://."), canal: z.enum(CANALES), alcance: z.enum(ALCANCES) })),
  secciones: z.array(z.object({ elemento: z.string().refine((e) => elementos.has(e), { error: (i) => `La vista trae un elemento desconocido: «${String(i.input)}».` }), visible: z.boolean(), orden: z.number().int().min(1) })),
  logo_path: z.string().nullable().optional(),
  /** Quién calibra el radar. Si falta, la base no la toca (al crear, es quien crea el radar). */
  responsable_calibracion: z.string().uuid().nullable().optional(),
});
export type RadarGuardado = z.infer<typeof esquemaRadarGuardado>;

/** La vista como filas de `radar_sections`: cada sección, función y bloque de Hoy, prendido o apagado, con su orden. */
function secciones(r: Radar): RadarGuardado["secciones"] {
  const v = r.vista ?? vistaInicial();
  const apagado = (id: string) => v.apagadas.includes(id as IdElemento);
  return [
    ...v.orden.map((id, i) => ({ elemento: id, visible: !apagado(id), orden: i + 1 })),
    ...catalogo.filter((s) => s.id !== "/hoy").flatMap((s) => s.funciones.map((f, i) => ({ elemento: f.id, visible: !apagado(f.id), orden: i + 1 }))),
    ...v.ordenHoy.map((b, i) => ({ elemento: `hoy:${b}`, visible: !apagado(`hoy:${b}`), orden: i + 1 })),
  ];
}

/**
 * Convierte el radar de la pantalla. `clienteId` solo hace falta al crear.
 * Un id que no es de la base (los radares nuevos traen «r-…») cuenta como radar nuevo.
 */
export function radarParaGuardar(r: Radar, clienteId?: string): RadarGuardado {
  const nombresBrief = r.briefs.split(",").map((b) => b.trim()).filter(Boolean);
  return {
    ...(esUuid(r.id) ? { id: r.id } : {}),
    ...(clienteId ? { client_id: clienteId } : {}),
    nombre: r.nombre.trim(),
    protagonista: (r.protagonista ?? "").trim(),
    objetivo: r.objetivo,
    tamano: r.tamano,
    roles: r.roles,
    ediciones: nombresBrief.flatMap((n) => briefs.filter((b) => b.nombre === n).map((b) => b.id)),
    nombre_cliente: (r.vista?.cliente ?? "").trim(),
    otros_nombres: r.otrosNombres,
    claves: r.claves,
    tono: r.tono,
    postura: r.postura,
    actores: r.actores.map((nombre) => {
      const rel = r.relaciones[nombre];
      return { nombre, relacion: rel && rel !== "seguimiento" ? rel : null };
    }),
    temas: r.temas,
    territorios: r.territorio === TERRITORIO_NACIONAL ? departamentos.map((d) => d.id) : r.territorioIds,
    medios: r.lecturas.map((l) => {
      const [slug, canal] = l.split(":");
      return { slug, canal: canal as RadarGuardado["medios"][number]["canal"] };
    }),
    medios_propios: r.mediosPropios.map((m) => ({ nombre: m.nombre, url: m.url, canal: m.formato, alcance: m.alcance })),
    secciones: secciones(r),
    ...(r.responsableCalibracion !== undefined ? { responsable_calibracion: r.responsableCalibracion } : {}),
  };
}

/** Revisa el radar antes de enviarlo. Los mensajes están listos para mostrar. */
export function validarRadar(datos: unknown): { ok: true; radar: RadarGuardado } | { ok: false; errores: string[] } {
  const r = esquemaRadarGuardado.safeParse(datos);
  if (r.success) return { ok: true, radar: r.data };
  return { ok: false, errores: [...new Set(r.error.issues.map((i) => i.message))] };
}
