# Envío del brief por WhatsApp · ESQUELETO

**Solo esqueleto.** Funciones vacías: nada aquí se importa, se instala ni se corre.
Propuesta: `openspec/changes/envio-whatsapp/`. Al aplicar el cambio, cada pieza se mueve a su lugar final y esta carpeta se borra (decisión E7).

```
brief «listo» (tabla briefs)
  └─► enviador/principal.py ── ¿ya es la hora de su edición? (mañana 5:00 · tarde 11:31 · noche 4:31, hora de Colombia)
        ├─► destinatarios.py ── autorizados del radar y no dados de baja (brief_recipients)
        ├─► registro.py ─────── fila «pendiente» en deliveries (unique: nunca dos veces)
        ├─► plantilla.py ────── radar · edición y fecha · 3 líneas · enlace con login
        └─► proveedor_meta.py ─ API de WhatsApp de Meta ─► «enviado» o «fallido» (máx. 3 reintentos)
WhatsApp ─► webhook/route.ts ─► «entregado» / «leido» · «BAJA» ─► baja_at
```

| Pieza del esqueleto | Lugar final al aplicar |
|---|---|
| `borrador_migracion.sql` | `supabase/migrations/<fecha>_envio_whatsapp.sql` |
| `enviador/` | `scripts/enviar_briefs.py` (y lo que necesite) |
| `webhook/route.ts` | `web/src/app/api/whatsapp/route.ts` |
| `.env.example` | se suma a `.env.example` de la raíz |
