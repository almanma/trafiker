"""Proveedores en la nube, en tiempo real por WebSocket: Deepgram y Soniox.

ESCRITO PERO SIN PROBAR: falta la clave de cada proveedor (va en .env, nunca en el chat).
Al tener la clave, verificar contra la documentación vigente: URL, nombre del modelo y forma de los mensajes.
  Deepgram: wss://api.deepgram.com/v1/listen (nova-3, español, parciales, hablantes, términos favorecidos)
  Soniox:   wss://stt-rt.soniox.com/transcribe-websocket (modelo configurable en SONIOX_MODELO)
"""
import json
import os
import queue
import threading
from urllib.parse import urlencode

from ..modelos import Segmento
from .base import Transcriptor

_FIN = object()


class TranscriptorNube(Transcriptor):
    def __init__(self, proveedor: str, idioma: str = "es", quien_habla: bool = True,
                 terminos_favorecidos: list[str] | None = None):
        if proveedor not in ("deepgram", "soniox"):
            raise ValueError(f"proveedor no soportado: {proveedor}")
        self.proveedor, self.idioma = proveedor, idioma
        self.quien_habla, self.terminos = quien_habla, terminos_favorecidos or []
        self.cola, self.salida, self.ws = queue.Queue(), queue.Queue(), None

    # ---- conexión ----
    def conectar(self) -> None:
        from websockets.sync.client import connect
        if self.proveedor == "deepgram":
            clave = os.environ["DEEPGRAM_API_KEY"]
            q = {"model": "nova-3", "language": self.idioma, "encoding": "linear16", "sample_rate": 16000,
                 "channels": 1, "interim_results": "true", "punctuate": "true", "smart_format": "true",
                 "diarize": "true" if self.quien_habla else "false"}
            url = "wss://api.deepgram.com/v1/listen?" + urlencode(q) + "".join("&keyterm=" + t for t in self.terminos)
            self.ws = connect(url, additional_headers={"Authorization": f"Token {clave}"})
        else:
            self.ws = connect("wss://stt-rt.soniox.com/transcribe-websocket")
            self.ws.send(json.dumps({
                "api_key": os.environ["SONIOX_API_KEY"], "model": os.environ.get("SONIOX_MODELO", "stt-rt-preview"),
                "audio_format": "pcm_s16le", "sample_rate": 16000, "num_channels": 1,
                "language_hints": [self.idioma], "enable_speaker_diarization": self.quien_habla,
                "context": " ".join(self.terminos)}))
        threading.Thread(target=self._enviar_bucle, daemon=True).start()
        threading.Thread(target=self._recibir_bucle, daemon=True).start()

    def enviar(self, trozo) -> None:
        self.cola.put(trozo)

    def terminar(self) -> None:
        self.cola.put(_FIN)

    def _enviar_bucle(self):
        while True:
            t = self.cola.get()
            if t is _FIN:
                self.ws.send(json.dumps({"type": "CloseStream"}) if self.proveedor == "deepgram" else "")
                return
            self.ws.send(t.pcm)

    def _recibir_bucle(self):
        try:
            for msg in self.ws:
                d = json.loads(msg)
                for seg in (self._deepgram(d) if self.proveedor == "deepgram" else self._soniox(d)):
                    self.salida.put(seg)
        finally:
            self.salida.put(_FIN)

    # ---- traducción de mensajes ----
    @staticmethod
    def _deepgram(d):
        if d.get("type") != "Results":
            return []
        alt = d["channel"]["alternatives"][0]
        if not alt.get("transcript"):
            return []
        palabras = alt.get("words") or []
        hablante = f"Hablante {palabras[0]['speaker'] + 1}" if palabras and "speaker" in palabras[0] else None
        ini = float(d.get("start", 0))
        seg = Segmento(ini, ini + float(d.get("duration", 0)), alt["transcript"], hablante, bool(d.get("is_final")))
        seg.carga = d
        return [seg]

    @staticmethod
    def _soniox(d):
        fichas = [f for f in d.get("tokens", []) if f.get("text")]
        if not fichas:
            return []
        final = all(f.get("is_final") for f in fichas)
        texto = "".join(f["text"] for f in fichas).strip()
        h = fichas[0].get("speaker")
        seg = Segmento(fichas[0].get("start_ms", 0) / 1000, fichas[-1].get("end_ms", 0) / 1000, texto,
                       f"Hablante {h}" if h else None, final)
        seg.carga = d
        return [seg]

    def segmentos(self):
        while True:
            s = self.salida.get()
            if s is _FIN:
                return
            yield s

    def cerrar(self) -> None:
        if self.ws:
            self.ws.close()
