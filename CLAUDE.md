Antes de cualquier trabajo en este repo, carga y sigue la skill `trafiker-flujo-git`.

# Trafiker — reglas del proyecto

Radar diario de noticias y tendencias políticas en Colombia. La usuaria está aprendiendo: explicar en español y en pocas palabras cada decisión y cada concepto (agente, skill, memoria, MCP) cuando aparezca.

## Privacidad
- El proyecto es privado: nada se publica ni se envía a nadie.
- Única excepción autorizada: el código va al repo **privado** de GitHub `trafiker`. Los reportes y datos (`data/`, `reportes/`) no se suben.
- Los RSS de El Tiempo y de Google News son solo para uso personal no comercial: únicamente en este piloto interno.
- Nada de scraping de X/Twitter. X queda para una fase posterior con su API oficial.

## Veracidad
- No inventar datos, cifras ni citas.
- Todo hallazgo lleva el enlace de su fuente.
- No asignar línea editorial por cuenta propia: dejar `a validar` hasta que la usuaria la ponga.

## Secretos
- Nunca pedir ni pegar claves o tokens en el chat.
- Las claves van en `.env` (ignorado en git). `.env.example` solo lleva nombres de variables, sin valores.

## Forma de trabajo
- Paso a paso. Pedir OK antes de instalar cosas, crear archivos grandes o hacer cambios en GitHub.
- Ramas `feat/`, `fix/`, `docs/`; commits con Conventional Commits; `main` siempre estable (ver `CONTRIBUTING.md`).
- GDELT: máximo 1 petición cada 5 s.

## Especificaciones con OpenSpec
- Todo cambio de lógica o de funcionalidad empieza con una propuesta de OpenSpec, antes de escribir código: `/openspec-explore` para pensarlo, `/openspec-propose` para escribir la propuesta, revisión de la usuaria, `/openspec-apply-change` para programarlo y `/openspec-archive-change` para cerrarlo.
- No pasar a `/openspec-apply-change` sin el OK de la usuaria sobre la propuesta.
- Se puede saltar OpenSpec en arreglos pequeños sin cambio de comportamiento: erratas, estilos o dependencias.
- `openspec/specs/` es la descripción oficial de cómo funciona Trafiker. `openspec/changes/` guarda los cambios en curso.
- El contexto y las reglas para la IA están en `openspec/config.yaml`.
- Telemetría de OpenSpec apagada: `openspec config set telemetry.enabled false`.

## Arquitectura objetivo: radar general (pendiente)
- Hoy cada cliente tiene su radar (prototipo en el navegador). La meta es **una sola recolección y muchas vistas**: un **radar general** que recoge y clasifica cada nota **una vez** (medios, actores, temas y territorios de todos los radares juntos), y cada radar de cliente es un **filtro** sobre esa base común, más su propio brief.
- Por qué: evita bajar el mismo medio N veces, respeta el límite de GDELT y el costo de IA (tokens) se paga una sola vez por nota. Las gigas no son el problema: un día de 12 medios pesa ~840 KB.
- Antes de construirlo: servidor con base de datos, usuarios y permisos; separación estricta entre clientes (la postura y las palabras clave de uno nunca se ven en otro); el radar general muestra tendencias agregadas, nunca la estrategia de un cliente; fuentes con licencia comercial.
- Al tocar recolección, radares o datos: recomendar diseñar hacia esta base común.
