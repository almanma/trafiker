"""Contrato común de todo transcriptor (cambiar de proveedor = cambiar una línea de config).

Flujo: conectar() → enviar(trozo) desde el hilo de la fuente → segmentos() en el hilo del motor
→ terminar() cuando la fuente se acaba (segmentos() entrega lo pendiente y termina) → cerrar().
"""
from typing import Iterator

from ..modelos import Trozo, Segmento


class Transcriptor:
    proveedor = "?"

    def conectar(self) -> None:
        pass

    def enviar(self, trozo: Trozo) -> None:
        raise NotImplementedError

    def segmentos(self) -> Iterator[Segmento]:
        raise NotImplementedError

    def terminar(self) -> None:
        pass

    def cerrar(self) -> None:
        pass
