"""Destinatarios de un radar (tabla brief_recipients, solo administradoras). ESQUELETO."""


def normalizar_telefono(texto: str, pais: str = "+57") -> str:
    """«300 123 4567» → «+573001234567» (E.164). Error si no es un número válido."""
    raise NotImplementedError


def autorizados(radar_id: str) -> list[dict]:
    """Destinatarios con autorización y sin baja_at."""
    raise NotImplementedError


def dar_de_baja(telefono: str) -> int:
    """Marca baja_at en todos los radares de ese número. Devuelve cuántos cambió."""
    raise NotImplementedError
