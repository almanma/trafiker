"""Cliente de la API de WhatsApp de Meta (Cloud API), E1. ESQUELETO.

Credenciales solo desde .env: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_PLANTILLA.
Cambiar de proveedor (Twilio, 360dialog) toca solo este archivo.
"""


class ErrorEnvio(Exception):
    """El proveedor rechazó el mensaje; .reintentable dice si vale la pena otro intento."""

    def __init__(self, motivo: str, reintentable: bool):
        super().__init__(motivo)
        self.reintentable = reintentable


def enviar_plantilla(telefono: str, variables: list[str], enlace: str) -> str:
    """Envía la plantilla aprobada. Devuelve el id del mensaje (mensaje_id) o lanza ErrorEnvio."""
    raise NotImplementedError
