"""Fuente SIMULADA para pruebas: reproduce una transcripción guardada (JSON) como si fuera en vivo.

No produce audio: va de la mano con transcribir.simulado.TranscriptorSimulado, que entrega
primero una versión parcial de cada frase y luego la final, igual que los proveedores reales.
"""
import json

from .base import Fuente


class FuenteSimulada(Fuente):
    def __init__(self, ruta_json: str, velocidad: float = 1.0):
        self.ruta, self.velocidad = ruta_json, velocidad
        self.datos = None

    def abrir(self) -> None:
        with open(self.ruta, encoding="utf-8") as f:
            self.datos = json.load(f)

    def trozos(self):
        return iter(())   # sin audio: el texto lo entrega el transcriptor simulado

    def cerrar(self) -> None:
        self.datos = None
