"""Única puerta al monolito de datos. El motor escribe aquí; la ventana y los clientes leen aquí."""
import json
import os
import sqlite3
import threading
import time
import uuid

from .esquema import CRUDO, LIMPIO, FINAL
from vivo.analizar.palabras import normalizar


class Repositorio:
    def __init__(self, raiz: str):
        self.raiz = raiz
        rutas = {c: os.path.join(raiz, c) for c in ("01_crudo", "02_limpio", "03_final")}
        for r in rutas.values():
            os.makedirs(r, exist_ok=True)
        self._lock = threading.Lock()
        self.con = sqlite3.connect(os.path.join(rutas["02_limpio"], "limpio.db"), check_same_thread=False)
        self.con.row_factory = sqlite3.Row
        self.con.execute("ATTACH DATABASE ? AS crudo", (os.path.join(rutas["01_crudo"], "crudo.db"),))
        self.con.execute("ATTACH DATABASE ? AS final", (os.path.join(rutas["03_final"], "final.db"),))
        for sql in (CRUDO, LIMPIO, FINAL):
            self.con.executescript(sql)
        self.con.commit()

    # ---------- escritura (solo el motor) ----------
    def abrir_sesion(self, fuente_tipo: str, url: str, titulo: str, proveedor: str) -> str:
        sid = time.strftime("%Y%m%d_%H%M%S_") + uuid.uuid4().hex[:6]
        with self._lock:
            self.con.execute("INSERT INTO main.sesiones(id,fuente_tipo,url,titulo,proveedor,abierta_en) VALUES (?,?,?,?,?,?)",
                             (sid, fuente_tipo, url, titulo, proveedor, time.time()))
            self.con.commit()
        return sid

    def cerrar_sesion(self, sesion_id: str, estado: str = "cerrada") -> None:
        with self._lock:
            self.con.execute("UPDATE main.sesiones SET cerrada_en=?, estado=? WHERE id=?", (time.time(), estado, sesion_id))
            self.con.commit()

    def registrar_crudo(self, sesion_id: str, proveedor: str, seg, carga: dict | None = None) -> int:
        """Capa 01: guarda el evento tal cual llegó (parcial o final)."""
        with self._lock:
            cur = self.con.execute(
                "INSERT INTO crudo.eventos(sesion_id,recibido_en,proveedor,inicio_s,fin_s,hablante,texto,final,carga) "
                "VALUES (?,?,?,?,?,?,?,?,?)",
                (sesion_id, time.time(), proveedor, seg.inicio_s, seg.fin_s, seg.hablante, seg.texto,
                 1 if seg.final else 0, json.dumps(carga, ensure_ascii=False) if carga else None))
            self.con.commit()
            return cur.lastrowid

    def promover_a_limpio(self, sesion_id: str, evento_id: int, seg) -> int | None:
        """Capa 02: solo versiones finales; si el tramo ya existe, no se duplica. Devuelve el id o None."""
        if not seg.final or not seg.texto.strip():
            return None
        with self._lock:
            cur = self.con.execute(
                "INSERT OR IGNORE INTO main.segmentos(sesion_id,inicio_s,fin_s,hablante,texto,texto_norm,evento_id) "
                "VALUES (?,?,?,?,?,?,?)",
                (sesion_id, seg.inicio_s, seg.fin_s, seg.hablante, seg.texto.strip(), normalizar(seg.texto), evento_id))
            self.con.commit()
            return cur.lastrowid if cur.rowcount else None

    def crear_vigilancia(self, cliente: str, sesion_id: str, palabras: list[str], brief: str = "") -> int:
        with self._lock:
            cur = self.con.execute("INSERT INTO final.vigilancias(cliente,sesion_id,palabras,brief,creada_en) VALUES (?,?,?,?,?)",
                                   (cliente, sesion_id, json.dumps(palabras, ensure_ascii=False), brief, time.time()))
            self.con.commit()
            return cur.lastrowid

    def guardar_coincidencia(self, vigilancia_id: int, segmento_id: int, c) -> bool:
        with self._lock:
            cur = self.con.execute(
                "INSERT OR IGNORE INTO final.coincidencias(vigilancia_id,segmento_id,palabra,inicio_s,fragmento) VALUES (?,?,?,?,?)",
                (vigilancia_id, segmento_id, c.palabra, c.inicio_s, c.fragmento))
            self.con.commit()
            return bool(cur.rowcount)

    def guardar_resumen(self, vigilancia_id: int, r, metodo: str) -> None:
        with self._lock:
            self.con.execute("INSERT INTO final.resumenes(vigilancia_id,hasta_s,resumen,temas,tareas,metodo) VALUES (?,?,?,?,?,?)",
                             (vigilancia_id, r.hasta_s, r.resumen, json.dumps(r.temas, ensure_ascii=False),
                              json.dumps(r.tareas, ensure_ascii=False), metodo))
            self.con.commit()

    def guardar_informe(self, vigilancia_id: int, markdown: str) -> None:
        with self._lock:
            self.con.execute("INSERT OR REPLACE INTO final.informes(vigilancia_id,markdown,creado_en) VALUES (?,?,?)",
                             (vigilancia_id, markdown, time.time()))
            self.con.commit()

    # ---------- lectura (ventana y clientes) ----------
    def _todas(self, sql: str, args=()) -> list[dict]:
        with self._lock:
            return [dict(f) for f in self.con.execute(sql, args).fetchall()]

    def sesion(self, sesion_id: str) -> dict | None:
        filas = self._todas("SELECT * FROM main.sesiones WHERE id=?", (sesion_id,))
        return filas[0] if filas else None

    def segmentos(self, sesion_id: str, desde_s: float = 0) -> list[dict]:
        return self._todas("SELECT * FROM main.segmentos WHERE sesion_id=? AND inicio_s>=? ORDER BY inicio_s", (sesion_id, desde_s))

    def vigilancias(self, sesion_id: str) -> list[dict]:
        filas = self._todas("SELECT * FROM final.vigilancias WHERE sesion_id=? ORDER BY id", (sesion_id,))
        for f in filas:
            f["palabras"] = json.loads(f["palabras"])
        return filas

    def coincidencias(self, vigilancia_id: int) -> list[dict]:
        """Solo las de ESA vigilancia: un cliente nunca ve las de otro."""
        return self._todas("SELECT * FROM final.coincidencias WHERE vigilancia_id=? ORDER BY inicio_s", (vigilancia_id,))

    def resumenes(self, vigilancia_id: int) -> list[dict]:
        return self._todas("SELECT * FROM final.resumenes WHERE vigilancia_id=? ORDER BY hasta_s", (vigilancia_id,))

    def conteo_capas(self, sesion_id: str) -> dict:
        def uno(sql):
            with self._lock:
                return self.con.execute(sql, (sesion_id,)).fetchone()[0]
        return {
            "crudo_eventos": uno("SELECT COUNT(*) FROM crudo.eventos WHERE sesion_id=?"),
            "crudo_parciales": uno("SELECT COUNT(*) FROM crudo.eventos WHERE sesion_id=? AND final=0"),
            "limpio_segmentos": uno("SELECT COUNT(*) FROM main.segmentos WHERE sesion_id=?"),
            "final_vigilancias": uno("SELECT COUNT(*) FROM final.vigilancias WHERE sesion_id=?"),
        }

    def cerrar(self) -> None:
        self.con.close()
