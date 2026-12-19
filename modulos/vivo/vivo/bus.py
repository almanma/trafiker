"""Bus de eventos en memoria: el motor publica, la ventana (SSE) se suscribe.
Guarda el historial de la sesión para que una ventana que se abre tarde vea todo desde el inicio."""
import queue
import threading


class Bus:
    def __init__(self):
        self._lock = threading.Lock()
        self._subs: list[queue.Queue] = []
        self.historial: list[tuple[str, dict]] = []

    def emitir(self, tipo: str, dato: dict) -> None:
        with self._lock:
            self.historial.append((tipo, dato))
            for q in self._subs:
                q.put((tipo, dato))

    def reiniciar(self) -> None:
        """Nueva sesión: se borra el historial pero se conservan las ventanas conectadas."""
        with self._lock:
            self.historial.clear()

    def suscribir(self) -> tuple[queue.Queue, list]:
        q = queue.Queue()
        with self._lock:
            self._subs.append(q)
            return q, list(self.historial)

    def soltar(self, q) -> None:
        with self._lock:
            if q in self._subs:
                self._subs.remove(q)
