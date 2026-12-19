"""PRUEBA 2 · El módulo corriendo en SU PROPIA VENTANA (127.0.0.1:3020), aparte de Trafiker (:3000).

Levanta el servidor del módulo, inicia la sesión FICTICIA a velocidad x6 (8,6 min → ~1,5 min) y comprueba:
  V1  el servidor arranca en :3020 y sirve la ventana; no usa ni necesita el :3000
  V2  la ventana recibe los eventos en vivo por SSE (parciales, segmentos, coincidencias, resúmenes, estado)
  V3  retraso: cuánto tarda cada frase en llegar a la ventana respecto del momento en que se "dijo"
  V4  una ventana que se abre tarde recibe todo el historial
  V5  los datos que vio la ventana son los mismos que quedaron en el monolito de datos
  V6  captura de la ventana en vivo (Edge sin interfaz)
  V7  el botón Detener corta una sesión a la mitad y queda registrada como 'detenida'
  V8  peso: memoria del proceso y tamaño en disco
  V10 vista por cliente: /eventos?vigilancia=N solo entrega lo de ese cliente
Al final apaga el servidor (lo inició esta prueba; nada queda corriendo).
Uso:  python pruebas/prueba_2_ventana_vivo.py
"""
import json
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)
os.chdir(RAIZ)

from datos_vivo import Repositorio  # noqa: E402
from vivo.principal import cargar_config  # noqa: E402
from vivo.salida.servidor import Aplicacion, crear_servidor  # noqa: E402

HOST, PUERTO, VELOCIDAD = "127.0.0.1", 3020, 6.0
URL = f"http://{HOST}:{PUERTO}"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
resultados, fallas = [], 0


def comprobar(codigo, nombre, ok, detalle):
    global fallas
    fallas += 0 if ok else 1
    resultados.append({"codigo": codigo, "nombre": nombre, "ok": bool(ok), "detalle": detalle})
    print(f"[{'OK ' if ok else 'FALLA'}] {codigo} {nombre}: {detalle}", flush=True)


def escuchando(puerto):
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex((HOST, puerto)) == 0


def post(ruta, cuerpo=None):
    datos = json.dumps(cuerpo or {}).encode()
    req = urllib.request.Request(URL + ruta, data=datos, headers={"Content-Type": "application/json"}, method="POST")
    return json.load(urllib.request.urlopen(req, timeout=5))


class ClienteSSE(threading.Thread):
    """Hace de ventana: lee /eventos y anota cada evento con su hora de llegada."""

    def __init__(self, consulta: str = ""):
        super().__init__(daemon=True)
        self.eventos, self.listo, self.consulta = [], threading.Event(), consulta

    def run(self):
        r = urllib.request.urlopen(URL + "/eventos" + self.consulta, timeout=300)
        self.listo.set()
        tipo = None
        for linea in r:
            linea = linea.decode("utf-8").rstrip("\n")
            if linea.startswith("event: "):
                tipo = linea[7:]
            elif linea.startswith("data: "):
                d = json.loads(linea[6:])
                self.eventos.append((time.monotonic(), tipo, d))
                if tipo == "estado" and d.get("estado") == "cerrada":
                    return


def captura(nombre, consulta="?foto=1"):
    ruta = os.path.join(SALIDA, nombre)
    perfil = os.path.join(os.environ.get("TEMP", SALIDA), "edge_vivo_prueba")
    try:
        subprocess.run([EDGE, "--headless", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={perfil}",
                        "--window-size=1366,820", "--virtual-time-budget=3000", f"--screenshot={ruta}", URL + "/" + consulta],
                       timeout=60, capture_output=True)
    except subprocess.TimeoutExpired:
        return None
    return ruta if os.path.exists(ruta) else None


def memoria_mb():
    try:
        salida = subprocess.run(["powershell", "-NoProfile", "-Command", f"(Get-Process -Id {os.getpid()}).WorkingSet64"],
                                capture_output=True, text=True, timeout=20).stdout.strip()
        return round(int(salida) / 1024 / 1024, 1)
    except Exception:
        return None


def main():
    global SALIDA
    SALIDA = os.path.join(RAIZ, "pruebas", "resultados", "prueba_2")
    shutil.rmtree(SALIDA, ignore_errors=True)
    os.makedirs(SALIDA)
    trafiker_antes = escuchando(3000)

    cfg = cargar_config("config/vivo.prueba.json")
    cfg["fuente"]["velocidad"] = VELOCIDAD
    repo = Repositorio(os.path.join(SALIDA, "datos"))
    app = Aplicacion(cfg, repo)
    srv = crear_servidor(app, HOST, PUERTO)
    hilo_srv = threading.Thread(target=srv.serve_forever, daemon=True)
    hilo_srv.start()
    t_arranque = time.monotonic()
    try:
        html = urllib.request.urlopen(URL + "/", timeout=5).read().decode("utf-8")
        comprobar("V1", "Ventana propia en :3020", escuchando(PUERTO) and "Trafiker Vivo" in html and escuchando(3000) == trafiker_antes,
                  f"sirve la ventana ({len(html) // 1024} KB); el :3000 de Trafiker estaba {'encendido' if trafiker_antes else 'apagado'} y siguió igual")

        # V2/V3: una ventana conectada desde el inicio
        cli = ClienteSSE()
        cli.start()
        cli.listo.wait(5)
        t0 = time.monotonic()
        post("/iniciar")
        # V6: captura a mitad de la sesión
        time.sleep(45)
        img_mitad = captura("ventana_en_vivo.png")
        cli.join(timeout=240)
        tipos = {}
        for _, t, _d in cli.eventos:
            tipos[t] = tipos.get(t, 0) + 1
        sesion_id = next(d["sesion"] for _, t, d in cli.eventos if t == "estado")
        comprobar("V2", "Eventos en vivo por SSE", tipos.get("segmento") == 32 and tipos.get("parcial") == 32 and tipos.get("coincidencia") == 43
                  and tipos.get("resumen") == 6, ", ".join(f"{k} {v}" for k, v in sorted(tipos.items())))

        retrasos = [(llegada - t0) - d["inicio_s"] / VELOCIDAD for llegada, t, d in cli.eventos if t == "segmento"]
        retrasos.sort()
        p95 = retrasos[int(len(retrasos) * 0.95) - 1]
        comprobar("V3", "Retraso hasta la ventana", p95 < 1.0,
                  f"mediana {retrasos[len(retrasos) // 2] * 1000:.0f} ms · p95 {p95 * 1000:.0f} ms · máx {retrasos[-1] * 1000:.0f} ms (sin contar el retraso del proveedor de voz)")

        # V4: ventana que llega tarde
        tarde = ClienteSSE()
        tarde.start()
        tarde.join(timeout=20)
        comprobar("V4", "Ventana tardía recibe el historial", len(tarde.eventos) == len(cli.eventos),
                  f"{len(tarde.eventos)} de {len(cli.eventos)} eventos al conectarse después de terminar")

        # V5: coherencia con el monolito de datos
        segs = repo.segmentos(sesion_id)
        vistos = [d["texto"] for _, t, d in cli.eventos if t == "segmento"]
        coinc = sum(len(repo.coincidencias(v["id"])) for v in repo.vigilancias(sesion_id))
        comprobar("V5", "Ventana = datos guardados", vistos == [s["texto"] for s in segs] and coinc == tipos.get("coincidencia"),
                  f"{len(segs)} segmentos y {coinc} coincidencias idénticos en ventana y en 02_limpio/03_final")

        img_final = captura("ventana_final.png")

        # V10: vista de un cliente
        est = next(d for _, t, d in cli.eventos if t == "estado" and d.get("vigilancias"))
        va = next(v["id"] for v in est["vigilancias"] if v["cliente"].startswith("Cliente A"))
        solo = ClienteSSE(f"?vigilancia={va}")
        solo.start()
        solo.join(timeout=20)
        cs = [d for _, t, d in solo.eventos if t == "coincidencia"]
        rs = [d for _, t, d in solo.eventos if t == "resumen"]
        vs = [d for _, t, d in solo.eventos if t == "estado" and d.get("vigilancias")]
        ajenas = [d for d in cs + rs if d["vigilancia"] != va]
        img_cliente = captura("ventana_cliente_A.png", f"?foto=1&vigilancia={va}")
        comprobar("V10", "Vista por cliente", len(cs) == 23 and len(rs) == 3 and not ajenas and all(len(d["vigilancias"]) == 1 for d in vs) and bool(img_cliente),
                  f"con ?vigilancia={va}: {len(cs)} coincidencias y {len(rs)} resúmenes, todos de A; 0 del cliente B; captura {os.path.basename(img_cliente or '-')}")
        comprobar("V6", "Captura de la ventana", bool(img_mitad and img_final),
                  f"{os.path.basename(img_mitad or '-')} (a los 45 s) y {os.path.basename(img_final or '-')} (al cerrar)")

        # V7: detener a la mitad
        post("/iniciar")
        time.sleep(8)
        post("/detener")
        app.hilo.join(timeout=30)
        sid2 = app.resultado["sesion"] if app.resultado else None
        s2 = repo.sesion(sid2) if sid2 else None
        n2 = len(repo.segmentos(sid2)) if sid2 else 0
        comprobar("V7", "Detener a la mitad", bool(s2 and s2["estado"] == "detenida" and 0 < n2 < 32),
                  f"sesión {s2['estado'] if s2 else '?'} con {n2} de 32 segmentos; informe parcial guardado")

        mem = memoria_mb()
        disco = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(os.path.join(SALIDA, "datos")) for f in fs)
        codigo = sum(os.path.getsize(os.path.join(d, f)) for base in ("vivo", "datos_vivo", "ventana")
                     for d, _, fs in os.walk(os.path.join(RAIZ, base)) for f in fs if not f.endswith(".pyc"))
        comprobar("V8", "Peso", mem is not None and mem < 150,
                  f"memoria del proceso {mem} MB · código del módulo {codigo // 1024} KB · datos de 2 sesiones {disco // 1024} KB")
    finally:
        srv.shutdown()
        srv.server_close()
        repo.cerrar()
    apagado = not escuchando(PUERTO)
    comprobar("V9", "Se apaga limpio", apagado, f"el :3020 quedó libre tras {time.monotonic() - t_arranque:.0f} s de prueba")

    json.dump({"prueba": 2, "fecha": time.strftime("%Y-%m-%d %H:%M:%S"), "fallas": fallas, "total": len(resultados),
               "comprobaciones": resultados}, open(os.path.join(SALIDA, "resultado.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"\nPRUEBA 2: {len(resultados) - fallas}/{len(resultados)} comprobaciones OK")
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main())
