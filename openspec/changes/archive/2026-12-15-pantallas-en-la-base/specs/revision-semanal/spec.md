# Spec Delta

## MODIFIED Requirements

### Requirement: Las cifras salen del criterio
Las cifras de la pestaña Semana SHALL calcularse pasando las notas de los 14 días por el mismo criterio de selección del radar activo, y MUST NOT escribirse a mano. Cuando la plataforma lee de la base, la pestaña usa las notas que el servidor seleccionó con ese criterio, que se recalcula al guardar el radar. Si se cambian las palabras clave, los actores o los temas del radar, las cifras cambian.

#### Scenario: Agregar una palabra clave cambia la tabla
- **WHEN** la usuaria agrega una palabra clave que aparece en notas de la semana y vuelve a la pestaña Semana
- **THEN** la tabla incluye esas notas

#### Scenario: Con la base, después de guardar
- **WHEN** la administradora agrega en «Configurar vista» una palabra clave que aparece en notas de la semana, pulsa «Guardar cambios» y abre la pestaña Semana
- **THEN** la tabla incluye esas notas, igual que con los datos de ejemplo

### Requirement: Datos de ejemplo marcados
Mientras no haya notas reales de varios días, la pestaña Semana SHALL usar 14 días de notas ficticias, sin personas reales y con enlaces de ejemplo, de los datos de ejemplo o cargadas en la base. Si alguna de las notas que muestra es de ejemplo, la pestaña MUST mostrar de forma visible la marca «Datos de ejemplo». Siempre MUST decir qué fechas cubre cada semana.

#### Scenario: Marca visible
- **WHEN** la usuaria abre la pestaña Semana
- **THEN** ve la marca «Datos de ejemplo» y las fechas de la semana actual y de la anterior

#### Scenario: Notas de ejemplo en la base
- **WHEN** la plataforma lee de la base, con los datos de ejemplo cargados, y la usuaria abre la pestaña Semana
- **THEN** ve la marca «Datos de ejemplo» y las mismas fechas que con los datos de ejemplo
