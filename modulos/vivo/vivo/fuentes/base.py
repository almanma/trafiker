"""Contrato común de toda fuente."""
from typing import Iterator
from ..modelos import Trozo


class Fuente:
    """Una fuente abre la emisión, entrega trozos de audio y se cierra."""

    def abrir(self) -> None:
        raise NotImplementedError("esqueleto: Trafiker Vivo aún no se corre")

    def trozos(self) -> Iterator[Trozo]:
        raise NotImplementedError("esqueleto: Trafiker Vivo aún no se corre")

    def cerrar(self) -> None:
        raise NotImplementedError("esqueleto: Trafiker Vivo aún no se corre")
