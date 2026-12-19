"""Monolito de datos de Trafiker Vivo.

Es independiente del motor (vivo/): el motor solo escribe a través de Repositorio y la
ventana solo lee a través de él. Tres capas (arquitectura medallón de la bóveda):

  datos/01_crudo/crudo.db    lo que llega del transcriptor, tal cual. Solo se agrega: no se edita ni se borra.
  datos/02_limpio/limpio.db  sesiones y segmentos finales, sin parciales ni duplicados. COMPARTIDO.
  datos/03_final/final.db    vigilancias por cliente, coincidencias, resúmenes e informes. SEPARADO POR CLIENTE.

Regla del radar general: una emisión se transcribe y se limpia UNA vez (01 y 02); cada cliente
la filtra con sus palabras en su propia vigilancia (03). Ninguna consulta de un cliente toca la de otro.
"""
from .repositorio import Repositorio  # noqa: F401
