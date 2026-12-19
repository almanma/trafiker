"""YouTube y TikTok (en vivo o grabado reproducido a velocidad real).

yt-dlp resuelve la dirección del audio sin descargar el video; ffmpeg (el que trae imageio-ffmpeg,
sin instalar nada en Windows) la lee y la convierte a PCM mono 16 kHz, en trozos de N segundos.
- En vivo: se lee a medida que transmite.
- Grabado: con tiempo_real=True ffmpeg lo lee a velocidad normal (-re), como si fuera en vivo.
Riesgo: las condiciones de YouTube/TikTok no permiten descargar; uso interno de piloto.
TikTok cambia seguido su entrega y el extractor de yt-dlp se rompe: plan B, fuentes.sistema.
"""
import subprocess

from ..modelos import Trozo
from .base import Fuente

FRECUENCIA, BYTES_MUESTRA = 16000, 2


def ffmpeg_exe() -> str:
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


class FuenteYouTube(Fuente):
    def __init__(self, url: str, trozo_s: int = 10, tiempo_real: bool = True, desde_s: float = 0,
                 duracion_s: float | None = None):
        self.url, self.trozo_s, self.tiempo_real = url, trozo_s, tiempo_real
        self.desde_s, self.duracion_s = desde_s, duracion_s
        self.proc, self.info, self.titulo, self.en_vivo = None, None, "", False

    def preparar(self) -> None:
        """Consulta el enlace (título, si está en vivo, dirección del audio). No descarga nada."""
        import yt_dlp
        opciones = {"quiet": True, "no_warnings": True, "format": "bestaudio/best", "noplaylist": True}
        with yt_dlp.YoutubeDL(opciones) as y:
            self.info = y.extract_info(self.url, download=False)
        self.titulo = self.info.get("title") or self.url
        self.en_vivo = bool(self.info.get("is_live"))
        self.direccion = self.info.get("url") or self.info["formats"][-1]["url"]
        self.cabeceras = self.info.get("http_headers") or {}

    def abrir(self) -> None:
        if self.info is None:
            self.preparar()
        cmd = [ffmpeg_exe(), "-hide_banner", "-loglevel", "error"]
        if self.tiempo_real and not self.en_vivo:
            cmd.append("-re")
        if self.desde_s and not self.en_vivo:
            cmd += ["-ss", str(self.desde_s)]
        if self.cabeceras:
            cmd += ["-headers", "".join(f"{k}: {v}\r\n" for k, v in self.cabeceras.items())]
        cmd += ["-i", self.direccion]
        if self.duracion_s:
            cmd += ["-t", str(self.duracion_s)]
        cmd += ["-vn", "-ac", "1", "-ar", str(FRECUENCIA), "-f", "s16le", "-"]
        self.proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)

    def trozos(self):
        tam = self.trozo_s * FRECUENCIA * BYTES_MUESTRA
        inicio = 0.0
        while True:
            datos = self.proc.stdout.read(tam)
            if not datos:
                return
            yield Trozo(inicio, datos)
            inicio += len(datos) / (FRECUENCIA * BYTES_MUESTRA)

    def cerrar(self) -> None:
        if self.proc and self.proc.poll() is None:
            self.proc.kill()
        self.proc = None


class FuenteTikTok(FuenteYouTube):
    """Igual que YouTube; yt-dlp entiende enlaces de TikTok Live. Frágil: ver docstring del módulo."""
