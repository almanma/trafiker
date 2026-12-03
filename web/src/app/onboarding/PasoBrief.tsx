"use client";

import { Check, Mail, MessageCircle } from "lucide-react";
import { Boton, Chip } from "@/components/ui/Boton";
import { Campo, Entrada } from "@/components/ui/Campo";
import { cn } from "@/lib/cn";
import { briefs, type IdBrief } from "./opciones";

export type Entrega = {
  briefs: IdBrief[];
  correo: boolean;
  email: string;
  whatsapp: boolean;
  telefono: string;
  /** Prototipo: aún no hay conexión real con WhatsApp. */
  whatsappSolicitado: boolean;
};

export const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
export const telefonoValido = (t: string) => t.replace(/\D/g, "").length >= 10;

/** ¿Se puede terminar? Al menos un brief, un canal y sus datos completos. */
export function entregaLista(e: Entrega) {
  if (!e.briefs.length || (!e.correo && !e.whatsapp)) return false;
  if (e.correo && !emailValido(e.email)) return false;
  if (e.whatsapp && !telefonoValido(e.telefono)) return false;
  return true;
}

export function PasoBrief({ entrega: e, onCambio, resumen }: { entrega: Entrega; onCambio: (e: Entrega) => void; resumen: React.ReactNode }) {
  const completo = e.briefs.length === briefs.length;
  const alternar = (id: IdBrief) => onCambio({ ...e, briefs: e.briefs.includes(id) ? e.briefs.filter((b) => b !== id) : [...e.briefs, id] });

  return (
    <div className="mt-1">
      <h1 className="text-hero">¿Cómo recibes el radar?</h1>
      <p className="mt-2 max-w-lectura text-cuerpo text-muted">Elige cuándo (uno, dos o el brief completo de tres secciones) y por dónde. En esta fase solo se genera el archivo; nada se envía.</p>

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-chico font-medium">Briefs del día</p>
        <Chip activo={completo} onClick={() => onCambio({ ...e, briefs: completo ? [] : briefs.map((b) => b.id) })}>
          {completo && <Check size={14} strokeWidth={2} aria-hidden />}
          Brief completo (3)
        </Chip>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {briefs.map((b) => {
          const on = e.briefs.includes(b.id);
          return (
            <button
              key={b.id}
              type="button"
              aria-pressed={on}
              onClick={() => alternar(b.id)}
              className={cn("rounded-control border p-3 text-left transition-colors", on ? "border-signal bg-signal-suave" : "border-border bg-surface hover:border-border-strong")}
            >
              <span className={cn("flex items-center justify-between text-chico font-semibold", on && "text-signal")}>
                {b.nombre}
                <Check size={14} strokeWidth={2.5} aria-hidden className={on ? "" : "invisible"} />
              </span>
              <span className="mt-0.5 block text-dato tabular text-muted">{b.horario}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-6 text-chico font-medium">Canal</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <Chip activo={e.correo} onClick={() => onCambio({ ...e, correo: !e.correo })}>
          <Mail size={14} strokeWidth={2} aria-hidden /> Correo
        </Chip>
        <Chip activo={e.whatsapp} onClick={() => onCambio({ ...e, whatsapp: !e.whatsapp })}>
          <MessageCircle size={14} strokeWidth={2} aria-hidden /> WhatsApp
        </Chip>
      </div>

      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {e.correo && (
          <Campo etiqueta="Correo para el brief" error={e.email && !emailValido(e.email) ? "Revisa el correo." : undefined}>
            {(a) => <Entrada {...a} type="email" autoComplete="email" value={e.email} onChange={(x) => onCambio({ ...e, email: x.target.value })} placeholder="nombre@dominio.com" />}
          </Campo>
        )}
        {e.whatsapp && (
          <div className="flex flex-col gap-1.5">
            <Campo etiqueta="Número de WhatsApp" error={e.telefono && !telefonoValido(e.telefono) ? "Incluye el indicativo, p. ej. +57." : undefined}>
              {(a) => <Entrada {...a} type="tel" autoComplete="tel" value={e.telefono} onChange={(x) => onCambio({ ...e, telefono: x.target.value, whatsappSolicitado: false })} placeholder="+57 300 000 0000" />}
            </Campo>
            <Boton variante={e.whatsappSolicitado ? "secundario" : "primario"} disabled={!telefonoValido(e.telefono)} onClick={() => onCambio({ ...e, whatsappSolicitado: true })} className="self-start">
              <MessageCircle size={14} strokeWidth={2} aria-hidden /> {e.whatsappSolicitado ? "Conexión pendiente" : "Conectar WhatsApp"}
            </Boton>
            {e.whatsappSolicitado && <p className="text-dato text-muted">Prototipo: la conexión real llegará con la API oficial de WhatsApp Business. Por ahora no se envía nada.</p>}
          </div>
        )}
      </div>

      <div className="mt-8">
        <p className="text-chico font-medium">Resumen</p>
        {resumen}
      </div>
    </div>
  );
}
