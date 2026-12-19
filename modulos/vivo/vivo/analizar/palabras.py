"""Coincidencias de palabras clave SIN IA: instantáneo y gratis.

- Ignora tildes y mayúsculas: "Educación" = "educacion" = "EDUCACIÓN".
- Acepta frases: "paz total".
- Singular y plural cuentan igual: "colegio" = "colegios", "docentes" = "docente", "ciudad" = "ciudades".
- Devuelve el fragmento alrededor con la hora exacta del segmento.
"""
import re
import unicodedata
from collections import Counter

from ..modelos import Segmento, Coincidencia

_NO_LETRA = re.compile(r"[^\w]+", re.UNICODE)


def normalizar(texto: str) -> str:
    t = unicodedata.normalize("NFKD", texto or "")
    t = "".join(c for c in t if not unicodedata.combining(c))
    return " ".join(t.lower().split())


def _token(t: str) -> str:
    return _NO_LETRA.sub("", normalizar(t))


def _sin_s(t: str) -> str:
    return t[:-1] if len(t) > 4 and t.endswith("s") else t


def _igual(token: str, buscado: str) -> bool:
    if token == buscado or _sin_s(token) == _sin_s(buscado):
        return True
    return (token.endswith("es") and token[:-2] == buscado) or (buscado.endswith("es") and buscado[:-2] == token)


def buscar(segmento: Segmento, palabras: list[str], contexto: int = 12) -> list[Coincidencia]:
    originales = segmento.texto.split()
    tokens = [_token(t) for t in originales]
    salida = []
    for palabra in palabras:
        partes = [_token(p) for p in palabra.split() if _token(p)]
        if not partes:
            continue
        n = len(partes)
        for i in range(len(tokens) - n + 1):
            if all(_igual(tokens[i + k], partes[k]) for k in range(n)):
                a, b = max(0, i - contexto), min(len(originales), i + n + contexto)
                hallado = " ".join(originales[i:i + n])
                cola = re.search(r"[^\w]*$", hallado).group(0)          # puntuación final fuera de las comillas
                hallado = hallado[: len(hallado) - len(cola)] if cola else hallado
                frag = " ".join(originales[a:i] + ["«" + hallado + "»" + cola] + originales[i + n:b])
                salida.append(Coincidencia(palabra=palabra, inicio_s=segmento.inicio_s, fragmento=frag))
                break  # una coincidencia por palabra y segmento
    return salida


def conteo(coincidencias: list[Coincidencia]) -> dict[str, int]:
    return dict(Counter(c.palabra for c in coincidencias))
