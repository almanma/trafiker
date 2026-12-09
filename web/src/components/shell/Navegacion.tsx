"use client";

import { BookOpen, LayoutGrid, Lightbulb, Rss, Settings, SlidersHorizontal, Target, TrendingUp } from "lucide-react";
import { IconoLupa, IconoMatriz, IconoRadar } from "../firma/Iconos";
import type { IdElemento, IdSeccion } from "./catalogo";

export const secciones = [
  { href: "/hoy", nombre: "Hoy", tecla: "H", Icono: IconoRadar, movil: true },
  { href: "/matriz", nombre: "Matriz", tecla: "M", Icono: IconoMatriz, movil: true },
  { href: "/tendencias", nombre: "Tendencias", tecla: "T", Icono: TrendingUp, movil: true },
  { href: "/verificacion", nombre: "Verificación", tecla: "V", Icono: IconoLupa, movil: true },
  { href: "/ideas", nombre: "Ideas", tecla: "I", Icono: Lightbulb, movil: true },
  { href: "/fuentes", nombre: "Medios", tecla: "F", Icono: Rss, movil: false },
] as const;
export type SeccionNav = (typeof secciones)[number];

/** Las secciones en el orden que eligió el administrador para el radar. */
export function seccionesEnOrden(orden: IdSeccion[]): SeccionNav[] {
  return orden.map((id) => secciones.find((s) => s.href === id)).filter((s): s is SeccionNav => !!s);
}

/** Solo en modo administrador: arriba del menú, Configurar radar primero. La vista de usuario no puede abrir ninguna (Shell, `rutasAdmin`). */
export const administracion = [
  { href: "/configurar", nombre: "Configurar campaña / radar", Icono: Settings },
  { href: "/admin", nombre: "Configurar vista", Icono: SlidersHorizontal },
  { href: "/calibrar", nombre: "Calibrar criterio", Icono: Target },
] as const;
/** Solo en modo administrador: herramientas, abajo del menú. */
export const herramientas = [
  { href: "/guia", nombre: "Guía de marca", Icono: BookOpen },
  { href: "/showcase", nombre: "Showcase", Icono: LayoutGrid },
] as const;
export const secundarias = [...administracion, ...herramientas];

/** `requiere`: el atajo solo existe si esa sección o función se ve en el radar. */
export const atajos: { teclas: string[]; que: string; requiere?: IdElemento }[] = [
  { teclas: ["⌘", "K"], que: "Abrir la paleta de comandos" },
  { teclas: ["/"], que: "Buscar (abre la paleta)" },
  { teclas: ["J"], que: "Siguiente noticia" },
  { teclas: ["K"], que: "Noticia anterior" },
  { teclas: ["Enter"], que: "Abrir el detalle" },
  { teclas: ["E"], que: "Convertir en idea", requiere: "ideas:convertir" },
  { teclas: ["V"], que: "Ver la verificación", requiere: "/verificacion" },
  { teclas: ["G", "H"], que: "Ir a Hoy" },
  { teclas: ["G", "M"], que: "Ir a la Matriz", requiere: "/matriz" },
  { teclas: ["G", "T"], que: "Ir a Tendencias", requiere: "/tendencias" },
  { teclas: ["G", "V"], que: "Ir a Verificación", requiere: "/verificacion" },
  { teclas: ["G", "I"], que: "Ir a Ideas", requiere: "/ideas" },
  { teclas: ["G", "F"], que: "Ir a Medios", requiere: "/fuentes" },
  { teclas: ["?"], que: "Ver esta ayuda" },
];
