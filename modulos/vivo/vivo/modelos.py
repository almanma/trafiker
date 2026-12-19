"""Piezas de datos que viajan por el módulo (contrato.json → salidas)."""
from dataclasses import dataclass, field


@dataclass
class Trozo:
    """Pedazo de audio mono 16 kHz (≈15 s) que sale de una fuente."""
    inicio_s: float
    pcm: bytes
    llegada: float = 0.0        # time.monotonic() cuando el trozo salió de la fuente


@dataclass
class Segmento:
    """Frase transcrita, con su hora dentro de la emisión."""
    inicio_s: float
    fin_s: float
    texto: str
    hablante: str | None = None
    final: bool = True          # los proveedores en vivo mandan versiones parciales y luego la final
    carga: dict | None = None   # respuesta original del proveedor (va a la capa cruda)
    llegada: float | None = None  # time.monotonic() de llegada del audio (si el transcriptor lo conoce)


@dataclass
class Coincidencia:
    """Una palabra clave encontrada en un segmento."""
    palabra: str
    inicio_s: float
    fragmento: str


@dataclass
class Resumen:
    """Resumen acumulado hasta un momento de la emisión."""
    hasta_s: float
    resumen: str
    temas: list[str] = field(default_factory=list)
    tareas: list[str] = field(default_factory=list)
