# revision-semanal Specification

## Purpose

Permite revisar cómo cambió la conversación sobre un radar de una semana a otra: cuántas notas hubo por tema y por nivel de incidencia, y cuáles pesaron más.

## Requirements

### Requirement: Comparación semana contra semana
La pestaña «Semana» de Tendencias SHALL mostrar una tabla con los temas del radar como filas y los cuatro niveles de incidencia (Directa, Cercana, De agenda, Contexto) como columnas. Cada celda MUST mostrar las notas de la semana actual en ese tema y nivel, y la diferencia frente a la semana anterior.

#### Scenario: Ver la diferencia
- **WHEN** en Movilidad hubo 4 notas «Directa» esta semana y 1 la semana anterior
- **THEN** la celda de Movilidad y Directa muestra 4 y «+3»

#### Scenario: Tema sin notas
- **WHEN** un tema del radar no tuvo notas en ninguna de las dos semanas
- **THEN** su fila aparece con ceros, no se oculta

### Requirement: Las cifras salen del criterio
Las cifras de la pestaña Semana SHALL calcularse pasando las notas de los 14 días por el mismo criterio de selección del radar activo, y MUST NOT escribirse a mano. Cuando la plataforma lee de la base, la pestaña usa las notas que el servidor seleccionó con ese criterio, que se recalcula al guardar el radar. Si se cambian las palabras clave, los actores o los temas del radar, las cifras cambian.

#### Scenario: Agregar una palabra clave cambia la tabla
- **WHEN** la usuaria agrega una palabra clave que aparece en notas de la semana y vuelve a la pestaña Semana
- **THEN** la tabla incluye esas notas

#### Scenario: Con la base, después de guardar
- **WHEN** la administradora agrega en «Configurar vista» una palabra clave que aparece en notas de la semana, pulsa «Guardar cambios» y abre la pestaña Semana
- **THEN** la tabla incluye esas notas, igual que con los datos de ejemplo

### Requirement: Notas de mayor incidencia de la semana
Bajo la tabla, la pestaña SHALL listar las 5 notas de la semana actual con mayor incidencia, en el orden del criterio. Cada una lleva su fecha, su nivel, su «Entró por…» (con las mismas reglas de privacidad de Hoy) y el enlace a su fuente.

#### Scenario: Abrir la fuente
- **WHEN** la usuaria toca el enlace de una de esas notas
- **THEN** se abre la fuente en otra pestaña

### Requirement: Datos de ejemplo marcados
Mientras no haya notas reales de varios días, la pestaña Semana SHALL usar 14 días de notas ficticias, sin personas reales y con enlaces de ejemplo, de los datos de ejemplo o cargadas en la base. Si alguna de las notas que muestra es de ejemplo, la pestaña MUST mostrar de forma visible la marca «Datos de ejemplo». Siempre MUST decir qué fechas cubre cada semana.

#### Scenario: Marca visible
- **WHEN** la usuaria abre la pestaña Semana
- **THEN** ve la marca «Datos de ejemplo» y las fechas de la semana actual y de la anterior

#### Scenario: Notas de ejemplo en la base
- **WHEN** la plataforma lee de la base, con los datos de ejemplo cargados, y la usuaria abre la pestaña Semana
- **THEN** ve la marca «Datos de ejemplo» y las mismas fechas que con los datos de ejemplo

### Requirement: Semana se puede apagar por radar
La pestaña Semana SHALL ser una función de Tendencias en el catálogo de cada radar, con las mismas reglas que las demás funciones.

#### Scenario: Apagada para el usuario
- **WHEN** el administrador apaga «Semana» en un radar y abre la vista de usuario de ese radar
- **THEN** Tendencias no muestra la pestaña «Semana»
