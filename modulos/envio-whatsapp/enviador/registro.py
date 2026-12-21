"""Filas de deliveries: una por brief y destinatario (unique). ESQUELETO."""


def crear_pendiente(brief_id: str, recipient_id: str) -> str | None:
    """Crea la fila «pendiente». Si ya existe (el ciclo corrió dos veces), devuelve None y no se envía."""
    raise NotImplementedError


def marcar(delivery_id: str, estado: str, mensaje_id: str | None = None, error: str | None = None) -> None:
    """estado: enviado | fallido | entregado | leido. Suma un intento; al tercero fallido queda «fallido»."""
    raise NotImplementedError
