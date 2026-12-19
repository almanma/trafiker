"""Orquestador del MOTOR: fuente → transcriptor → datos (01→02→03) → análisis → bus → ventana.

El motor no guarda nada por su cuenta: todo pasa por datos_vivo.Repositorio (el monolito de datos).

Uso:
    python -m vivo.principal --config config/vivo.prueba.json           (sesión sin ventana)
    python -m vivo.salida.servidor --config config/vivo.prueba.json     (ventana :3020)
"""
import argparse
import json
import os
import threading
import time

from .analizar import palabras as P
from .analizar.resumen import ResumidorExtractivo, ResumidorIA, informe_final
from .bus import Bus
from .modelos import Segmento


def cargar_config(ruta: str) -> dict:
    if ruta.endswith(".json"):
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    import yaml  # requiere pyyaml (no instalado todavía)
    with open(ruta, encoding="utf-8") as f:
        return yaml.safe_load(f)


def armar_fuente_y_transcriptor(cfg: dict, detener):
    tipo = cfg["fuente"]["tipo"]
    if tipo == "simulada":
        from .fuentes.simulada import FuenteSimulada
        from .transcribir.simulado import TranscriptorSimulado
        v = cfg["fuente"].get("velocidad", 1.0)
        f = FuenteSimulada(cfg["fuente"]["archivo"], v)
        f.abrir()
        return f, TranscriptorSimulado(f, v, detener)
    cap = cfg.get("captura", {})
    trozo = cap.get("trozo_s", 10)
    if tipo in ("youtube", "tiktok"):
        from .fuentes.youtube import FuenteYouTube, FuenteTikTok
        clase = FuenteYouTube if tipo == "youtube" else FuenteTikTok
        f = clase(cfg["fuente"]["url"], trozo, tiempo_real=cfg["fuente"].get("tiempo_real", True),
                  desde_s=cfg["fuente"].get("desde_s", 0), duracion_s=cfg["fuente"].get("duracion_s"))
        f.preparar()
    elif tipo == "sistema":
        from .fuentes.sistema import FuenteSistema
        f = FuenteSistema(cfg["fuente"].get("dispositivo"), trozo, duracion_s=cfg["fuente"].get("duracion_s"))
    else:
        raise NotImplementedError(f"fuente '{tipo}': fase 3 (bot de reuniones)")
    voz = cfg.get("voz", {})
    prov = voz.get("proveedor", "whisper_local")
    if prov == "whisper_local":
        from .transcribir.local import TranscriptorLocal
        t = TranscriptorLocal(voz.get("modelo_local", "small"), voz.get("idioma", "es"))
    else:
        from .transcribir.nube import TranscriptorNube
        t = TranscriptorNube(prov, voz.get("idioma", "es"), voz.get("quien_habla", True), voz.get("terminos_favorecidos"))
    return f, t


def _alimentar(fuente, tr, detener):
    """Hilo: lleva los trozos de audio de la fuente al transcriptor hasta que la fuente termine o se detenga."""
    try:
        fuente.abrir()
        for trozo in fuente.trozos():
            if detener.is_set():
                break
            trozo.llegada = time.monotonic()
            tr.enviar(trozo)
    finally:
        fuente.cerrar()
        tr.terminar()


def _resumidor(cfg: dict, v: dict):
    a = cfg.get("analisis", {})
    if a.get("metodo", "extractivo") == "ia":
        return ResumidorIA(v["palabras"], v.get("brief", ""), a.get("modelo_resumen", "claude-opus-5-5"), a.get("esfuerzo", "low"))
    return ResumidorExtractivo(v["palabras"])


def sesion(cfg: dict, repo, bus: Bus | None = None, detener: threading.Event | None = None) -> dict:
    """Corre una sesión completa. Devuelve métricas. Cada cliente de cfg['vigilancias'] filtra la MISMA transcripción."""
    bus = bus or Bus()
    detener = detener or threading.Event()
    fuente, tr = armar_fuente_y_transcriptor(cfg, detener)
    tr.conectar()                    # carga del modelo / conexión ANTES de abrir la sesión (no cuenta como retraso)
    titulo = getattr(fuente, "titulo", "") or ((getattr(fuente, "datos", None) or {}).get("titulo", ""))
    sid = repo.abrir_sesion(cfg["fuente"]["tipo"], cfg["fuente"].get("url", ""), titulo, getattr(tr, "proveedor", "?"))
    vig = []
    for v in cfg["vigilancias"]:
        vid = repo.crear_vigilancia(v["cliente"], sid, v["palabras"], v.get("brief", ""))
        vig.append({"id": vid, "cliente": v["cliente"], "palabras": v["palabras"],
                    "resumidor": _resumidor(cfg, v), "pendientes": [], "ultimo": None})
    intervalo = cfg.get("analisis", {}).get("intervalo_resumen_s", 180)
    bus.emitir("estado", {"sesion": sid, "estado": "en_vivo", "titulo": titulo,
                          "vigilancias": [{"id": v["id"], "cliente": v["cliente"], "palabras": v["palabras"]} for v in vig]})
    m = {"sesion": sid, "eventos": 0, "segmentos": 0, "coincidencias": 0, "resumenes": 0, "ms_por_segmento": []}
    proximo = intervalo
    if cfg["fuente"]["tipo"] != "simulada":
        threading.Thread(target=_alimentar, args=(fuente, tr, detener), daemon=True).start()
    t_inicio = time.monotonic()
    for seg in tr.segmentos():
        t = time.perf_counter()
        ev = repo.registrar_crudo(sid, tr.proveedor, seg, getattr(seg, "carga", None) or {"fuente": cfg["fuente"]["tipo"]})
        m["eventos"] += 1
        bus.emitir("parcial" if not seg.final else "segmento_crudo", {"inicio_s": seg.inicio_s, "texto": seg.texto})
        seg_id = repo.promover_a_limpio(sid, ev, seg)
        if seg_id is None:
            continue
        m["segmentos"] += 1
        bus.emitir("segmento", {"id": seg_id, "inicio_s": seg.inicio_s, "fin_s": seg.fin_s, "hablante": seg.hablante, "texto": seg.texto})
        for v in vig:
            v["pendientes"].append(seg)
            for c in P.buscar(seg, v["palabras"]):
                if repo.guardar_coincidencia(v["id"], seg_id, c):
                    m["coincidencias"] += 1
                    bus.emitir("coincidencia", {"vigilancia": v["id"], "cliente": v["cliente"], "palabra": c.palabra,
                                                "inicio_s": c.inicio_s, "fragmento": c.fragmento})
        if seg.fin_s >= proximo:
            for v in vig:
                _resumir(repo, bus, v, m)
            proximo += intervalo
        m["ms_por_segmento"].append((time.perf_counter() - t) * 1000)
        if seg.llegada:   # retraso de proceso: desde que llegó el audio hasta que la frase está guardada y en la ventana
            m.setdefault("retraso_s", []).append(time.monotonic() - seg.llegada)
    for v in vig:
        if v["pendientes"] or v["ultimo"] is None:
            _resumir(repo, bus, v, m)
        md = informe_final(repo.sesion(sid), {"cliente": v["cliente"], "palabras": v["palabras"]},
                           repo.segmentos(sid), repo.coincidencias(v["id"]), v["ultimo"])
        repo.guardar_informe(v["id"], md)
        v["informe"] = md
    repo.cerrar_sesion(sid, "detenida" if detener.is_set() else "cerrada")
    bus.emitir("estado", {"sesion": sid, "estado": "cerrada"})
    m["vigilancias"] = [{"id": v["id"], "cliente": v["cliente"], "informe": v["informe"]} for v in vig]
    return m


def _resumir(repo, bus, v, m):
    if not v["pendientes"] and v["ultimo"]:
        return
    r = v["resumidor"].actualizar(v["pendientes"])
    v["pendientes"], v["ultimo"] = [], r
    metodo = getattr(v["resumidor"], "metodo", "extractivo-sin-ia")
    repo.guardar_resumen(v["id"], r, metodo)
    m.setdefault("metodos_resumen", []).append(metodo)
    m["resumenes"] += 1
    bus.emitir("resumen", {"vigilancia": v["id"], "cliente": v["cliente"], "hasta_s": r.hasta_s, "metodo": metodo,
                           "resumen": r.resumen, "temas": r.temas, "tareas": r.tareas})


if __name__ == "__main__":
    from datos_vivo import Repositorio
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True)
    ap.add_argument("--datos", default=os.path.join(os.path.dirname(os.path.dirname(__file__)), "datos"))
    a = ap.parse_args()
    res = sesion(cargar_config(a.config), Repositorio(a.datos))
    print(json.dumps({k: v for k, v in res.items() if k not in ("ms_por_segmento", "vigilancias")}, ensure_ascii=False))
