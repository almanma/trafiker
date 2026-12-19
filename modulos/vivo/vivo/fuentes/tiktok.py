"""TikTok Live (fase 2, frágil).

Igual que YouTube (yt-dlp o streamlink → ffmpeg), pero TikTok cambia su entrega a menudo
y el extractor se rompe. Si falla, usar fuentes.sistema (audio del PC) como plan B.
"""
from .base import Fuente


class FuenteTikTok(Fuente):
    def __init__(self, url: str, trozo_s: int = 15):
        self.url, self.trozo_s = url, trozo_s

    def direccion_audio(self) -> str:
        raise NotImplementedError("esqueleto: Trafiker Vivo aún no se corre")
