"""Reuniones con bot (fase 3): un servicio (p. ej. Recall.ai) entra a Meet/Zoom/Teams
como participante y entrega el audio o el texto. No necesita el PC encendido.
Obligatorio: el bot se presenta y avisa que hay una IA tomando notas.
"""
from .base import Fuente


class FuenteReunion(Fuente):
    def __init__(self, url_reunion: str, nombre_bot: str = "Trafiker (toma notas)"):
        self.url_reunion, self.nombre_bot = url_reunion, nombre_bot

    def enviar_bot(self) -> str:
        """Pide al servicio que el bot entre; devuelve el id del bot."""
        raise NotImplementedError("esqueleto: Trafiker Vivo aún no se corre")
