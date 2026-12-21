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

## Los nueve controles

| # | Control | Pieza |
|---|---|---|
| 1 | Cantidad de pedidos y su límite | `servidor/limites.ts` |
| 2 | Llaves en el servidor | `servidor/llaves.ts` |
| 3 | Reglas de acceso por usuario y admin | `servidor/acceso.ts` |
| 4 | Archivos `.env` | `servidor/llaves.ts` y la revisión automática de cada PR |
| 5 | Validar lo que escribe el usuario | `servidor/entradas.ts` y `enlaces.ts` |
| 6 | Tablas cerradas al público | `verificar_tablas.sql` |
| 7 | Protección de rutas | `servidor/acceso.ts` |
| 8 | Administración y depuración | `servidor/acceso.ts` (no existen en producción) |
| 9 | Registro para detectar ataques | `servidor/registro.ts` y `consulta.ts` |

| Pieza | Lugar final al aplicar |
|---|---|
| `servidor/*.ts` | `web/src/servicios/defensa/` |
| `borrador_migracion.sql` | `supabase/migrations/<fecha>_defensa.sql` |
| `verificar_tablas.sql` | `supabase/tests/tablas_cerradas.test.sql` |
| `.env.example` | se suma a `web/.env.example` |
