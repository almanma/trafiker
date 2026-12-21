"""Ciclo de envío: corre cada pocos minutos (E5). ESQUELETO.

Uso futuro:  python scripts/enviar_briefs.py [--simular]
"""
from datetime import datetime

# Inicio de cada edición, hora de Colombia (web/src/app/onboarding/opciones.ts).
INICIO_EDICION = {"manana": "05:00", "tarde": "11:31", "noche": "16:31"}
MAX_INTENTOS = 3


def briefs_por_enviar(ahora: datetime) -> list[dict]:
    """Briefs en estado «listo» cuya hora de edición ya llegó. Nunca uno en «borrador»."""
    raise NotImplementedError


def enviar_brief(brief: dict, simular: bool = False) -> dict:
    """Para cada destinatario autorizado y sin baja: crea la fila «pendiente», arma la plantilla,
    envía y anota «enviado» o «fallido». Devuelve el conteo {enviados, fallidos, omitidos}."""
    raise NotImplementedError


def ciclo(simular: bool = False) -> None:
    """Sin credenciales o sin briefs listos: termina sin enviar y deja dicho por qué."""
    raise NotImplementedError


if __name__ == "__main__":
    raise SystemExit("Esqueleto: todavía no se corre (ver openspec/changes/envio-whatsapp).")
