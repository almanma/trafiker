"""PRUEBA 1 · Tubería completa y monolito de datos (sin audio, sin IA, sin instalar nada).

Reproduce la transcripción FICTICIA a alta velocidad y comprueba, contra valores contados A MANO
antes de correr (ver ESPERADO), que:
  C1  las tres capas reciben lo que deben (01 crudo con parciales, 02 limpio solo finales)
  C2  la capa cruda no se puede editar ni borrar
  C3  un mismo tramo no entra dos veces a la capa limpia
  C4  cada palabra clave aparece exactamente las veces esperadas (tildes, mayúsculas, plural)
  C5  separación de clientes: un cliente nunca ve palabras ni coincidencias del otro
  C6  se transcribe UNA vez aunque haya dos clientes
  C7  resúmenes incrementales cada 180 s simulados (más el de cierre)
  C8  tareas y compromisos detectados
  C9  informe final por cliente, con horas
  C10 rendimiento por segmento
Uso:  python pruebas/prueba_1_tuberia_datos.py
"""
import json
import os
import shutil
import sqlite3
import statistics
import sys
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)
os.chdir(RAIZ)

from datos_vivo import Repositorio  # noqa: E402
from vivo.modelos import Segmento  # noqa: E402
from vivo.principal import cargar_config, sesion  # noqa: E402

# Contado a mano sobre pruebas/transcripcion_ficticia.json ANTES de correr (número de segmentos con la palabra).
ESPERADO = {
    "Cliente A (ficticio)": {"movilidad": 7, "ciclorruta": 4, "presupuesto": 10, "transporte escolar": 2},
    "Cliente B (ficticio)": {"educación": 5, "colegio": 8, "docentes": 7},
}
ESPERADO_TAREAS = 3            # "Nos comprometemos" (12), "Me comprometo" (22), "Queda como tarea" (27)
SEGMENTOS = 32

resultados, fallas = [], 0


def comprobar(codigo, nombre, ok, detalle):
    global fallas
    fallas += 0 if ok else 1
    resultados.append({"codigo": codigo, "nombre": nombre, "ok": bool(ok), "detalle": detalle})
    print(f"[{'OK ' if ok else 'FALLA'}] {codigo} {nombre}: {detalle}")


def main():
    salida = os.path.join(RAIZ, "pruebas", "resultados", "prueba_1")
    shutil.rmtree(salida, ignore_errors=True)
    os.makedirs(salida)
    repo = Repositorio(os.path.join(salida, "datos"))
    cfg = cargar_config("config/vivo.prueba.json")
    cfg["fuente"]["velocidad"] = 2000.0          # 8,6 min simulados en ~0,3 s

    t0 = time.perf_counter()
    m = sesion(cfg, repo)
    dur = time.perf_counter() - t0
    sid = m["sesion"]
    capas = repo.conteo_capas(sid)

    # C1 capas
    comprobar("C1", "Capas 01→02→03", capas["crudo_eventos"] == 2 * SEGMENTOS and capas["crudo_parciales"] == SEGMENTOS
              and capas["limpio_segmentos"] == SEGMENTOS and capas["final_vigilancias"] == 2,
              f"crudo {capas['crudo_eventos']} eventos ({capas['crudo_parciales']} parciales) · limpio {capas['limpio_segmentos']} · vigilancias {capas['final_vigilancias']}")

    # C2 crudo inmutable
    bloqueos = []
    for sql in ("UPDATE crudo.eventos SET texto='x' WHERE sesion_id=?", "DELETE FROM crudo.eventos WHERE sesion_id=?"):
        try:
            repo.con.execute(sql, (sid,))
            bloqueos.append(False)
        except sqlite3.DatabaseError as e:
            bloqueos.append(str(e))
    repo.con.rollback()
    comprobar("C2", "Capa cruda inmutable", all(bloqueos), " · ".join(str(b) for b in bloqueos))

    # C3 sin duplicados
    primero = repo.segmentos(sid)[0]
    rep = repo.promover_a_limpio(sid, primero["evento_id"], Segmento(primero["inicio_s"], primero["fin_s"], primero["texto"], primero["hablante"], True))
    comprobar("C3", "Sin duplicados en limpio", rep is None and repo.conteo_capas(sid)["limpio_segmentos"] == SEGMENTOS,
              "reenviar un tramo ya guardado no crea fila nueva")

    # C4 / C5 coincidencias y separación
    vigs = {v["cliente"]: v for v in repo.vigilancias(sid)}
    detalle4, ok4 = [], True
    for cliente, esperado in ESPERADO.items():
        cs = repo.coincidencias(vigs[cliente]["id"])
        obtenido = {p: sum(1 for c in cs if c["palabra"] == p) for p in esperado}
        ok4 &= obtenido == esperado
        detalle4.append(f"{cliente}: " + ", ".join(f"{p} {obtenido[p]}/{esperado[p]}" for p in esperado))
    comprobar("C4", "Palabras clave exactas", ok4, " | ".join(detalle4))
    a, b = (repo.coincidencias(vigs[c]["id"]) for c in ESPERADO)
    cruce = {c["palabra"] for c in a} & set(ESPERADO["Cliente B (ficticio)"]) or {c["palabra"] for c in b} & set(ESPERADO["Cliente A (ficticio)"])
    comprobar("C5", "Separación de clientes", not cruce, f"A ve {len(a)} coincidencias solo suyas; B ve {len(b)} solo suyas")

    # C6 una sola transcripción
    tablas = [r[0] for r in repo.con.execute("SELECT name FROM main.sqlite_master WHERE type='table'")]
    comprobar("C6", "Se transcribe una vez", capas["limpio_segmentos"] == SEGMENTOS and tablas.count("segmentos") == 1,
              f"{SEGMENTOS} segmentos compartidos por 2 clientes (no {2 * SEGMENTOS})")

    # C7 resúmenes
    det7, ok7 = [], True
    for cliente in ESPERADO:
        rs = repo.resumenes(vigs[cliente]["id"])
        hs = [r["hasta_s"] for r in rs]
        ok7 &= len(rs) == 3 and hs == sorted(hs)
        det7.append(f"{cliente}: {len(rs)} resúmenes hasta " + ", ".join(f"{h:.0f}s" for h in hs))
    comprobar("C7", "Resúmenes incrementales", ok7, " | ".join(det7))

    # C8 tareas
    ultimo = repo.resumenes(vigs["Cliente A (ficticio)"]["id"])[-1]
    tareas = json.loads(ultimo["tareas"])
    comprobar("C8", "Tareas detectadas", len(tareas) == ESPERADO_TAREAS, f"{len(tareas)}/{ESPERADO_TAREAS}: " + " / ".join(t[:60] for t in tareas))

    # C9 informes
    ok9 = True
    for v in m["vigilancias"]:
        md = v["informe"]
        ok9 &= all(f"### {p}" in md for p in ESPERADO[v["cliente"]]) and "[00:0" in md
        nombre = "informe_" + ("A" if "A (" in v["cliente"] else "B") + ".md"
        open(os.path.join(salida, nombre), "w", encoding="utf-8").write(md)
    comprobar("C9", "Informe final por cliente", ok9, "informe_A.md e informe_B.md con cada palabra y su hora")

    # C10 rendimiento
    ms = m["ms_por_segmento"]
    p95 = sorted(ms)[int(len(ms) * 0.95) - 1]
    comprobar("C10", "Rendimiento", p95 < 100, f"por segmento: mediana {statistics.median(ms):.1f} ms · p95 {p95:.1f} ms · máx {max(ms):.1f} ms · sesión completa {dur:.2f} s")

    repo.cerrar()
    tam = {c: os.path.getsize(os.path.join(salida, "datos", c, f)) for c, f in
           (("01_crudo", "crudo.db"), ("02_limpio", "limpio.db"), ("03_final", "final.db"))}
    json.dump({"prueba": 1, "fecha": time.strftime("%Y-%m-%d %H:%M:%S"), "fallas": fallas, "total": len(resultados),
               "metricas": {"sesion_s": round(dur, 3), "eventos": m["eventos"], "segmentos": m["segmentos"],
                            "coincidencias": m["coincidencias"], "resumenes": m["resumenes"], "bytes_por_capa": tam},
               "comprobaciones": resultados}, open(os.path.join(salida, "resultado.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"\nPRUEBA 1: {len(resultados) - fallas}/{len(resultados)} comprobaciones OK")
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main())
