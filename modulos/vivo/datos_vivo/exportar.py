"""Salidas del monolito de datos hacia afuera.

- informe Markdown por vigilancia (hecho, lo escribe analizar.resumen).
- FUTURO (fase 4): sincronizar 02_limpio con la base común del radar general (Supabase) y
  03_final con el espacio de cada cliente, respetando la separación entre clientes.
"""


def sincronizar_base_comun(repo, sesion_id: str) -> None:
    raise NotImplementedError("fase 4: base común del radar general")
