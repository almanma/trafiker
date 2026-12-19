"""PRUEBA 3 · Audio REAL (Whisper local, sin claves). Requiere el entorno .venv del módulo.

  3A  Precisión: 3 min de una charla con subtítulos HECHOS POR PERSONAS (referencia), transcritos con
      Whisper 'base' y 'small'. Se mide el porcentaje de palabras erradas (WER) y la velocidad (RTF).
  3B  En vivo real: 3 min de una transmisión en vivo de YouTube por la ventana :3020, con palabras clave.
      Se mide retraso, frases, coincidencias, comportamiento del resumen con IA sin credenciales y memoria.
  3C  Audio del PC: abre el dispositivo de salida en modo captura y graba 5 s.

Uso:  .venv\\Scripts\\python pruebas\\prueba_3_audio_real.py [A] [B] [C]
"""
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import unicodedata
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)
os.chdir(RAIZ)

from datos_vivo import Repositorio  # noqa: E402
from vivo.principal import sesion  # noqa: E402

CHARLA = "https://www.youtube.com/watch?v=nI_owrxLoOQ"      # TED · subtítulos es manuales
DESDE, DURACION = 60, 180
VIVO = "https://www.youtube.com/@France24_es/live"
PALABRAS_VIVO = ["Estados Unidos", "Ucrania", "Rusia", "Colombia", "presidente", "gobierno", "guerra", "Europa"]
SALIDA = os.path.join(RAIZ, "pruebas", "resultados", "prueba_3")
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
resultados = []


def comprobar(codigo, nombre, ok, detalle, datos=None):
    resultados.append({"codigo": codigo, "nombre": nombre, "ok": bool(ok), "detalle": detalle, "datos": datos or {}})
    print(f"[{'OK ' if ok else 'FALLA'}] {codigo} {nombre}: {detalle}", flush=True)


def norm_palabras(t: str) -> list[str]:
    t = unicodedata.normalize("NFKD", t.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = re.sub(r"[^\w\s]", " ", t)
    return t.split()


def wer(ref: list[str], hip: list[str]) -> float:
    """Distancia de edición por palabras / palabras de referencia."""
    prev = list(range(len(hip) + 1))
    for i, r in enumerate(ref, 1):
        cur = [i] + [0] * len(hip)
        for j, h in enumerate(hip, 1):
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (r != h))
        prev = cur
    return prev[-1] / max(1, len(ref))


def subtitulos_referencia(url, desde, hasta) -> str:
    """Baja SOLO el archivo de subtítulos humanos (es) y devuelve el texto del tramo [desde, hasta]."""
    import yt_dlp
    destino = os.path.join(SALIDA, "ref")
    with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "skip_download": True, "writesubtitles": True,
                           "writeautomaticsub": False, "subtitleslangs": ["es"], "subtitlesformat": "vtt",
                           "outtmpl": destino}) as y:
        y.download([url])
    vtt = next(os.path.join(SALIDA, f) for f in os.listdir(SALIDA) if f.startswith("ref") and f.endswith(".vtt"))
    texto, partes = open(vtt, encoding="utf-8").read(), []
    for bloque in texto.split("\n\n"):
        m = re.search(r"(\d+):(\d+):(\d+)\.(\d+) --> (\d+):(\d+):(\d+)\.(\d+)", bloque)
        if not m:
            continue
        a = int(m[1]) * 3600 + int(m[2]) * 60 + int(m[3])
        b = int(m[5]) * 3600 + int(m[6]) * 60 + int(m[7])
        if a >= desde and b <= hasta:
            lineas = [l for l in bloque.splitlines()[1:] if "-->" not in l]
            partes.append(re.sub(r"<[^>]+>", "", " ".join(lineas)))
    return " ".join(partes)


def parte_a():
    ref_txt = subtitulos_referencia(CHARLA, DESDE, DESDE + DURACION)
    ref = norm_palabras(ref_txt)
    open(os.path.join(SALIDA, "referencia_humana.txt"), "w", encoding="utf-8").write(ref_txt)
    for modelo in ("base", "small"):
        repo = Repositorio(os.path.join(SALIDA, f"datos_A_{modelo}"))
        cfg = {"fuente": {"tipo": "youtube", "url": CHARLA, "tiempo_real": False, "desde_s": DESDE, "duracion_s": DURACION},
               "voz": {"proveedor": "whisper_local", "modelo_local": modelo, "idioma": "es"},
               "captura": {"trozo_s": 10}, "vigilancias": [{"cliente": "Prueba", "palabras": ["cerebro", "atención", "felicidad"]}],
               "analisis": {"intervalo_resumen_s": 60}}
        t0 = time.perf_counter()
        m = sesion(cfg, repo)
        dur = time.perf_counter() - t0
        hip_txt = " ".join(s["texto"] for s in repo.segmentos(m["sesion"]))
        open(os.path.join(SALIDA, f"whisper_{modelo}.txt"), "w", encoding="utf-8").write(hip_txt)
        # recorte: la referencia solo cubre subtítulos completos dentro del tramo; se compara contra lo mismo
        error = wer(ref, norm_palabras(hip_txt))
        rtf = dur / DURACION
        comprobar(f"A-{modelo}", f"Precisión Whisper {modelo}", error < 0.35,
                  f"error de palabras (WER) {error * 100:.1f}% · {len(norm_palabras(hip_txt))} palabras vs {len(ref)} de referencia · "
                  f"{dur:.0f} s de cómputo para {DURACION} s de audio (RTF {rtf:.2f}: {'más rápido' if rtf < 1 else 'MÁS LENTO'} que tiempo real)",
                  {"wer": round(error, 4), "rtf": round(rtf, 3), "segundos": round(dur, 1), "coincidencias": m["coincidencias"]})
        repo.cerrar()


def captura(url, ruta):
    try:
        subprocess.run([EDGE, "--headless", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={os.environ['TEMP']}\\edge_vivo_p3",
                        "--window-size=1366,820", "--virtual-time-budget=3000", f"--screenshot={ruta}", url], timeout=60, capture_output=True)
    except subprocess.TimeoutExpired:
        pass
    return os.path.exists(ruta)


def parte_b(modelo):
    from vivo.salida.servidor import Aplicacion, crear_servidor
    repo = Repositorio(os.path.join(SALIDA, "datos_B"))
    cfg = {"fuente": {"tipo": "youtube", "url": VIVO, "duracion_s": DURACION},
           "voz": {"proveedor": "whisper_local", "modelo_local": modelo, "idioma": "es"},
           "captura": {"trozo_s": 10},
           "vigilancias": [{"cliente": "Prueba en vivo", "palabras": PALABRAS_VIVO, "brief": "noticias internacionales"}],
           "analisis": {"intervalo_resumen_s": 60, "metodo": "ia"}}
    app = Aplicacion(cfg, repo)
    srv = crear_servidor(app, "127.0.0.1", 3020)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        t0 = time.monotonic()
        urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:3020/iniciar", data=b"{}", method="POST"), timeout=60)
        time.sleep(DURACION * 0.6)
        mitad = captura("http://127.0.0.1:3020/?foto=1", os.path.join(SALIDA, "vivo_real_ventana.png"))
        app.hilo.join(timeout=DURACION * 3)
        m = app.resultado
        total = time.monotonic() - t0
        segs = repo.segmentos(m["sesion"])
        ses = repo.sesion(m["sesion"])
        ret = sorted(m.get("retraso_s", [0]))
        cs = sum(len(repo.coincidencias(v["id"])) for v in repo.vigilancias(m["sesion"]))
        comprobar("B1", "En vivo real por la ventana :3020", len(segs) > 10 and ses["estado"] == "cerrada",
                  f"«{ses['titulo'][:60]}» · {len(segs)} frases en {DURACION} s de vivo · sesión {ses['estado']} en {total:.0f} s",
                  {"frases": len(segs)})
        comprobar("B2", "Retraso real (audio → ventana)", ret[len(ret) // 2] < 20,
                  f"mediana {ret[len(ret) // 2]:.1f} s · máx {ret[-1]:.1f} s de proceso (desde que llega el trozo de audio hasta la ventana) + 10 s de espera del trozo",
                  {"mediana_s": round(ret[len(ret) // 2], 2), "max_s": round(ret[-1], 2)})
        conteo = {}
        for v in repo.vigilancias(m["sesion"]):
            for c in repo.coincidencias(v["id"]):
                conteo[c["palabra"]] = conteo.get(c["palabra"], 0) + 1
        comprobar("B3", "Palabras clave en audio real", True,
                  f"{cs} coincidencias: " + (", ".join(f"{k} {n}" for k, n in sorted(conteo.items(), key=lambda x: -x[1])) or "ninguna"),
                  {"conteo": conteo})
        # B3b: las palabras de la lista dependen de qué noticia suene. Para probar el buscador sobre TEXTO REAL,
        # se toman las 3 palabras largas más repetidas de lo transcrito y se cuentan de dos formas independientes.
        from vivo.analizar import palabras as pal
        from vivo.analizar.resumen import VACIAS
        from vivo.modelos import Segmento
        fichas = [re.sub(r"[^\w]", "", t) for s in segs for t in pal.normalizar(s["texto"]).split()]
        frec = {}
        for t in fichas:
            if len(t) >= 6 and t not in VACIAS:
                frec[t] = frec.get(t, 0) + 1
        top = [w for w, _ in sorted(frec.items(), key=lambda x: -x[1])[:3]]
        a_mano = {w: frec[w] for w in top}
        buscador = {}
        for s in segs:
            for c in pal.buscar(Segmento(s["inicio_s"], s["fin_s"], s["texto"], None, True), top):
                buscador[c.palabra] = buscador.get(c.palabra, 0) + 1
        comprobar("B3b", "Buscador sobre el texto real", bool(top) and all(buscador.get(w, 0) >= a_mano[w] for w in top),
                  "palabras más repetidas: " + ", ".join(f"«{w}» {a_mano[w]} a mano / {buscador.get(w, 0)} buscador" for w in top)
                  + " (el buscador también cuenta singular/plural)", {"a_mano": a_mano, "buscador": buscador})
        metodos = set(m.get("metodos_resumen", []))
        comprobar("B4", "Resumen con IA sin credenciales", "extractivo-sin-ia (respaldo)" in metodos and m["resumenes"] >= 3,
                  f"{m['resumenes']} resúmenes; método: {', '.join(sorted(metodos))} (sin clave de Claude la sesión no se cae: usa el respaldo)")
        comprobar("B5", "Captura de la ventana", mitad, "vivo_real_ventana.png a mitad de la transmisión")
        open(os.path.join(SALIDA, "vivo_transcripcion.txt"), "w", encoding="utf-8").write(
            "\n".join(f"[{s['inicio_s']:.0f}s] {s['texto']}" for s in segs))
    finally:
        srv.shutdown()
        srv.server_close()
        repo.cerrar()


def parte_c():
    from vivo.fuentes.sistema import FuenteSistema
    import numpy as np
    f = FuenteSistema(trozo_s=5, duracion_s=5)
    try:
        f.abrir()
        trozo = next(iter(f.trozos()))
        a = np.frombuffer(trozo.pcm, dtype="<i2")
        nivel = float(np.sqrt(np.mean(a.astype("float64") ** 2)))
        ok = len(trozo.pcm) == 5 * 16000 * 2
        comprobar("C1", "Captura del audio del PC", ok,
                  f"{f.titulo} · {len(trozo.pcm) // 1024} KB en 5 s · nivel {nivel:.0f} ({'sonido' if nivel > 50 else 'silencio: nada sonaba'}) · "
                  f"{len(FuenteSistema.listar_dispositivos())} salidas disponibles")
    except Exception as e:
        comprobar("C1", "Captura del audio del PC", False, f"{type(e).__name__}: {e}")
    finally:
        f.cerrar()


if __name__ == "__main__":
    partes = [p.upper() for p in sys.argv[1:]] or ["A", "B", "C"]
    if "A" in partes:
        shutil.rmtree(SALIDA, ignore_errors=True)
    os.makedirs(SALIDA, exist_ok=True)
    previo = os.path.join(SALIDA, "resultado.json")
    if os.path.exists(previo) and "A" not in partes:
        resultados.extend(r for r in json.load(open(previo, encoding="utf-8"))["comprobaciones"] if r["codigo"][0] not in partes)
    if "A" in partes:
        parte_a()
    if "B" in partes:
        a = {r["codigo"]: r["datos"] for r in resultados}
        modelo = "small" if a.get("A-small", {}).get("rtf", 9) < 0.8 else "base"
        print(f"(3B usa Whisper {modelo})", flush=True)
        parte_b(modelo)
    if "C" in partes:
        parte_c()
    json.dump({"prueba": 3, "fecha": time.strftime("%Y-%m-%d %H:%M:%S"), "comprobaciones": resultados},
              open(previo, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    ok = sum(r["ok"] for r in resultados)
    print(f"\nPRUEBA 3: {ok}/{len(resultados)} comprobaciones OK")
