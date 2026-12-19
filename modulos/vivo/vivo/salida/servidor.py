"""Ventana propia en http://127.0.0.1:3020 (NO el :3000 de Trafiker). Solo biblioteca estándar.

  GET  /          → ventana/index.html
  GET  /eventos   → SSE con el historial de la sesión y luego lo nuevo
                    ?vigilancia=N → VISTA DE CLIENTE: solo sus palabras, coincidencias y resúmenes
                    (sin parámetro: vista de administrador, todos los clientes)
  GET  /historial → JSON con todos los eventos de la sesión (modo foto: /?foto=1)
  GET  /estado    → JSON con la sesión actual
  POST /iniciar   → arranca una sesión con la configuración cargada (cuerpo JSON opcional: vigilancias)
  POST /detener   → detiene la sesión en curso
"""
import argparse
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from ..bus import Bus

HOST, PUERTO = "127.0.0.1", 3020
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def filtrar(tipo: str, dato: dict, vigilancia: int | None):
    """Vista de cliente: devuelve el evento tal cual, recortado, o None si no le corresponde."""
    if vigilancia is None:
        return dato
    if tipo in ("coincidencia", "resumen"):
        return dato if dato.get("vigilancia") == vigilancia else None
    if tipo == "estado" and "vigilancias" in dato:
        return {**dato, "vigilancias": [v for v in dato["vigilancias"] if v["id"] == vigilancia]}
    return dato          # la transcripción es de la emisión pública: la ven todos


class Aplicacion:
    def __init__(self, cfg: dict, repo):
        self.cfg, self.repo = cfg, repo
        self.bus, self.detener, self.hilo, self.resultado = Bus(), threading.Event(), None, None

    def iniciar(self, extra: dict | None = None) -> bool:
        if self.hilo and self.hilo.is_alive():
            return False
        from ..principal import sesion
        cfg = json.loads(json.dumps(self.cfg))
        if extra and extra.get("vigilancias"):
            cfg["vigilancias"] = extra["vigilancias"]
        if extra and extra.get("fuente"):
            cfg["fuente"] = {**cfg["fuente"], **extra["fuente"]}
        self.bus.reiniciar()                 # mismo bus: las ventanas ya abiertas siguen recibiendo
        self.detener = threading.Event()
        self.hilo = threading.Thread(target=lambda: setattr(self, "resultado", sesion(cfg, self.repo, self.bus, self.detener)), daemon=True)
        self.hilo.start()
        return True


def crear_servidor(app: Aplicacion, host: str = HOST, puerto: int = PUERTO) -> ThreadingHTTPServer:
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _json(self, obj, code=200):
            b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)

        def do_GET(self):
            u = urlparse(self.path)
            ruta = u.path
            v = parse_qs(u.query).get("vigilancia", [None])[0]
            vig = int(v) if v and v.isdigit() else None
            if ruta in ("/", "/index.html"):
                b = open(os.path.join(RAIZ, "ventana", "index.html"), "rb").read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)
            elif ruta == "/historial":
                lista = [(t, filtrar(t, d, vig)) for t, d in list(app.bus.historial)]
                self._json([{"tipo": t, "dato": d} for t, d in lista if d is not None])
            elif ruta == "/estado":
                vivo = bool(app.hilo and app.hilo.is_alive())
                self._json({"en_vivo": vivo, "eventos": len(app.bus.historial)})
            elif ruta == "/eventos":
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                q, hist = app.bus.suscribir()
                try:
                    for tipo, dato in hist:
                        dato = filtrar(tipo, dato, vig)
                        if dato is not None:
                            self._sse(tipo, dato)
                    while True:
                        try:
                            tipo, dato = q.get(timeout=15)
                            dato = filtrar(tipo, dato, vig)
                            if dato is not None:
                                self._sse(tipo, dato)
                        except Exception:
                            self.wfile.write(b": latido\n\n")
                            self.wfile.flush()
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass
                finally:
                    app.bus.soltar(q)
            else:
                self._json({"error": "no existe"}, 404)

        def _sse(self, tipo, dato):
            self.wfile.write(f"event: {tipo}\ndata: {json.dumps(dato, ensure_ascii=False)}\n\n".encode("utf-8"))
            self.wfile.flush()

        def do_POST(self):
            n = int(self.headers.get("Content-Length") or 0)
            cuerpo = json.loads(self.rfile.read(n) or b"{}") if n else {}
            if self.path == "/iniciar":
                self._json({"iniciada": app.iniciar(cuerpo)})
            elif self.path == "/detener":
                app.detener.set()
                self._json({"detenida": True})
            else:
                self._json({"error": "no existe"}, 404)

    return ThreadingHTTPServer((host, puerto), H)


if __name__ == "__main__":
    import sys
    sys.path.insert(0, RAIZ)
    from datos_vivo import Repositorio
    from ..principal import cargar_config
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True)
    ap.add_argument("--datos", default=os.path.join(RAIZ, "datos"))
    a = ap.parse_args()
    srv = crear_servidor(Aplicacion(cargar_config(a.config), Repositorio(a.datos)))
    print(f"Trafiker Vivo en http://{HOST}:{PUERTO}  (Ctrl+C para cerrar)")
    srv.serve_forever()
