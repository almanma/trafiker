"""Arma las variables de la plantilla «brief_radar» (E2). ESQUELETO.

El brief completo NUNCA va en el mensaje: solo el resumen de 30 segundos y el enlace con login.
"""
NOMBRE_EDICION = {"manana": "Brief mañana", "tarde": "Brief tarde", "noche": "Brief noche"}


def variables(brief: dict, radar: dict) -> list[str]:
    """[{{1}} radar, {{2}} «Brief mañana · 24 dic», {{3}} a {{5}} una línea cada una, sin saltos]. Sin postura ni palabras clave privadas."""
    raise NotImplementedError


def enlace(brief: dict) -> str:
    """Enlace a la página del brief en Trafiker (pide iniciar sesión)."""
    raise NotImplementedError
