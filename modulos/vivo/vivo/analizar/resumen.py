"""Resumen en curso.

Dos métodos con la misma salida (Resumen):
- ResumidorExtractivo: SIN IA. Elige las frases más importantes y los temas más repetidos.
  Sirve para pruebas y como respaldo gratis. Lo usan las pruebas de 2026-12-18.
- ResumidorIA: con Claude (resumen incremental, salida JSON). Requiere credenciales; sin ellas cae al extractivo.

Regla: no inventar; cada frase lleva su hora; las tareas solo salen si alguien las dijo.
"""
import json
import re
from collections import Counter

from ..modelos import Segmento, Resumen
from .palabras import normalizar, _token

VACIAS = set("""a al algo algun alguna algunas alguno algunos ante antes aqui asi aun bien cada casi como con
contra cual cuales cuando de del desde donde dos el ella ellas ello ellos en entre era es esa esas ese eso esos
esta estaba estamos estan estar este esto estos fue fueron ha hace hacer han hasta hay la las le les lo los mas
me mi mientras mucho muy nada ni no nos nosotros o otra otras otro otros para pero poco por porque primero puede
pues que quien se sea ser si sido sin sobre solo son su sus tambien tan tanto te tenemos tener tiene todo todos
tres un una uno unos y ya yo vamos va van decir dice dijo gracias entonces ahora hoy creo bueno tambien parte
queremos quiero vez cosa cosas sea esto ademas sido estan muchas muchos mismo misma tenia tienen manera usted
ustedes senor senora buenas buenos dias tardes pregunta respuesta hablar decimos""".split())

TAREA = re.compile(r"\b(nos comprometemos|me comprometo|queda como tarea|queda pendiente|vamos a enviar|"
                   r"vamos a presentar|vamos a publicar|se compromete|quedamos en|tarea para)\b", re.I)


def _hora(s: float) -> str:
    s = int(s)
    return f"{s // 3600:02d}:{s % 3600 // 60:02d}:{s % 60:02d}"


class ResumidorExtractivo:
    """Mantiene el estado entre llamadas: el costo de cada actualización depende solo de lo nuevo."""

    def __init__(self, palabras: list[str], max_frases: int = 5, max_temas: int = 6):
        self.palabras = [normalizar(p) for p in palabras]
        self.max_frases, self.max_temas = max_frases, max_temas
        self.frecuencia = Counter()
        self.forma = {}                                         # forma normalizada → cómo se escribió (con tildes)
        self.candidatas: list[tuple[float, float, str]] = []   # (puntaje, inicio_s, texto)
        self.tareas: list[str] = []

    def _puntaje(self, texto: str) -> float:
        n = normalizar(texto)
        clave = sum(n.count(p) for p in self.palabras)
        tokens = [t for t in (_token(x) for x in texto.split()) if t and t not in VACIAS and len(t) > 3]
        peso = sum(self.frecuencia[t] for t in tokens) / (len(tokens) or 1)
        return 3 * clave + peso

    def actualizar(self, nuevos: list[Segmento]) -> Resumen:
        for s in nuevos:
            for x in s.texto.split():
                t = _token(x)
                if t and t not in VACIAS and len(t) > 3:
                    self.frecuencia[t] += 1
                    self.forma.setdefault(t, re.sub(r"[^\w]", "", x).lower())
            if TAREA.search(s.texto):
                quien = f"{s.hablante}: " if s.hablante else ""
                self.tareas.append(f"[{_hora(s.inicio_s)}] {quien}{s.texto.strip()}")
            self.candidatas.append((0.0, s.inicio_s, s.texto.strip()))
        # se re-puntúan todas con la frecuencia acumulada y se dejan las mejores
        puntuadas = sorted(((self._puntaje(t), i, t) for _, i, t in self.candidatas), reverse=True)
        self.candidatas = puntuadas[: self.max_frases * 4]
        elegidas = sorted(puntuadas[: self.max_frases], key=lambda x: x[1])
        texto = " ".join(f"[{_hora(i)}] {t}" for _, i, t in elegidas)
        temas = [self.forma.get(t, t) for t, _ in self.frecuencia.most_common(self.max_temas)]
        hasta = max((s.fin_s for s in nuevos), default=0.0)
        return Resumen(hasta_s=hasta, resumen=texto, temas=temas, tareas=list(self.tareas))


class ResumidorIA:
    """Resumen incremental con Claude. Misma interfaz que ResumidorExtractivo: actualizar(nuevos) -> Resumen.

    Cada llamada envía SOLO: el resumen anterior + las frases nuevas (con su hora y hablante),
    así el costo por hora no crece con la duración. Salida JSON validada por esquema.
    Si Claude no responde, se niega o no hay credenciales, ese tramo se resume con el método
    extractivo (sin IA) y se marca así: la sesión nunca se cae por la IA.
    Credenciales: ANTHROPIC_API_KEY o `ant auth login` (las resuelve el SDK solo).
    """

    SISTEMA = (
        "Eres el analista de Trafiker Vivo. Recibes el resumen acumulado de una emisión en vivo y las frases "
        "nuevas transcritas, cada una con su hora [hh:mm:ss] y su hablante. Devuelve el resumen ACTUALIZADO "
        "de toda la emisión hasta ahora.\n"
        "Reglas: (1) no inventes nada que no esté en el texto; (2) cita la hora [hh:mm:ss] de lo importante; "
        "(3) 'tareas' solo incluye compromisos o pendientes que alguien dijo, con su hora y quién lo dijo; "
        "(4) da prioridad a lo relacionado con las palabras clave y el brief del cliente; "
        "(5) español claro, máximo 120 palabras en 'resumen'; 'temas' con 3 a 6 temas cortos."
    )
    ESQUEMA = {
        "type": "object",
        "properties": {
            "resumen": {"type": "string"},
            "temas": {"type": "array", "items": {"type": "string"}},
            "tareas": {"type": "array", "items": {"type": "string"}},
        },
        "required": ["resumen", "temas", "tareas"],
        "additionalProperties": False,
    }

    def __init__(self, palabras: list[str], brief: str = "", modelo: str = "claude-opus-5-5",
                 esfuerzo: str = "low", cliente=None):
        self.palabras, self.brief, self.modelo, self.esfuerzo = palabras, brief, modelo, esfuerzo
        self.anterior: Resumen | None = None
        self.respaldo = ResumidorExtractivo(palabras)
        self.metodo = f"claude-{modelo}"
        self.ultimo_error = None
        self._cliente = cliente

    def _cliente_api(self):
        if self._cliente is None:
            import anthropic
            self._cliente = anthropic.Anthropic()
        return self._cliente

    def actualizar(self, nuevos: list[Segmento]) -> Resumen:
        de_respaldo = self.respaldo.actualizar(nuevos)        # se mantiene siempre al día
        hasta = max((s.fin_s for s in nuevos), default=self.anterior.hasta_s if self.anterior else 0.0)
        lineas = "\n".join(f"[{_hora(s.inicio_s)}] {s.hablante or 'Hablante'}: {s.texto}" for s in nuevos)
        previo = self.anterior.resumen if self.anterior else "(todavía no hay resumen)"
        tareas_previas = "\n".join(self.anterior.tareas) if self.anterior and self.anterior.tareas else "(ninguna)"
        pedido = (f"Palabras clave del cliente: {', '.join(self.palabras)}\nBrief: {self.brief or '(sin brief)'}\n\n"
                  f"RESUMEN ANTERIOR:\n{previo}\n\nTAREAS YA DETECTADAS:\n{tareas_previas}\n\n"
                  f"FRASES NUEVAS:\n{lineas or '(ninguna)'}")
        try:
            import anthropic
            r = self._cliente_api().beta.messages.create(
                model=self.modelo, max_tokens=4000,
                betas=["server-side-fallback-2026-07-01"], fallbacks="default",
                output_config={"effort": self.esfuerzo, "format": {"type": "json_schema", "schema": self.ESQUEMA}},
                system=self.SISTEMA,
                messages=[{"role": "user", "content": pedido}],
            )
            if r.stop_reason == "refusal":
                raise RuntimeError("Claude declinó este tramo (refusal)")
            texto = next(b.text for b in r.content if b.type == "text")
            d = json.loads(texto)
            self.anterior = Resumen(hasta_s=hasta, resumen=d["resumen"], temas=d["temas"], tareas=d["tareas"])
            self.metodo, self.ultimo_error = f"claude-{self.modelo}", None
            self.uso = getattr(r, "usage", None)
            return self.anterior
        except Exception as e:  # noqa: BLE001  (anthropic.APIError, sin credenciales, JSON inválido, refusal)
            self.ultimo_error = f"{type(e).__name__}: {e}"
            self.metodo = "extractivo-sin-ia (respaldo)"
            self.anterior = de_respaldo
            return de_respaldo


def informe_final(sesion: dict, vigilancia: dict, segmentos: list[dict], coincidencias: list[dict],
                  resumen: Resumen | None) -> str:
    """Markdown: resumen, temas, coincidencias por palabra con hora, tareas, enlace de la fuente."""
    L = [f"# Informe en vivo · {sesion.get('titulo') or sesion['id']}", "",
         f"- Fuente: {sesion['fuente_tipo']} · {sesion.get('url') or 'sin enlace'}",
         f"- Cliente: {vigilancia['cliente']} · palabras: {', '.join(vigilancia['palabras'])}",
         f"- Segmentos transcritos: {len(segmentos)} · duración: {_hora(segmentos[-1]['fin_s']) if segmentos else '00:00:00'}", ""]
    if resumen:
        L += ["## Resumen", resumen.resumen or "(sin frases)", "", "## Temas", ", ".join(resumen.temas) or "-", ""]
    L.append("## Coincidencias")
    por = {}
    for c in coincidencias:
        por.setdefault(c["palabra"], []).append(c)
    for p in vigilancia["palabras"]:
        lista = por.get(p, [])
        L.append(f"### {p} ({len(lista)})")
        L += [f"- [{_hora(c['inicio_s'])}] {c['fragmento']}" for c in lista] or ["- sin menciones"]
    L += ["", "## Tareas y compromisos"]
    L += [f"- {t}" for t in (resumen.tareas if resumen else [])] or ["- ninguna dicha"]
    return "\n".join(L) + "\n"
