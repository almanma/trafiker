# Defensa ante ataques · ESQUELETO

**Solo esqueleto. Defensa contra ciberataques, en el servidor; los eventos los ve solo la administradora, nunca el cliente.** Funciones vacías: nada se importa, se instala ni se corre. **Todavía no protege nada.**
Propuesta: `openspec/changes/defensa-ataques/`.

```
pedido ─► principal.ts ─► huella.ts (origen y cuenta, sin datos en claro)
              ├─► registro.ts ─► anota y cuenta en la base (security_events)
              ├─► reglas.ts ───► ¿pasó el límite?
              └─► modo: apagado · observar (solo anota) · frenar (security_blocks, temporal)
security_events ─► consulta.ts ─► página «Seguridad» (solo administradoras, solo lectura)
webhook ─► firmas.ts ─► sin firma válida, se rechaza
enlace ──► enlaces.ts ─► dirección interna, se rechaza
página ──► cabeceras.ts ─► no se puede mostrar dentro de otro sitio
```

| Pieza | Lugar final al aplicar |
|---|---|
| `servidor/*.ts` | `web/src/servicios/defensa/` |
| `borrador_migracion.sql` | `supabase/migrations/<fecha>_defensa.sql` |
| `.env.example` | se suma a `web/.env.example` |
