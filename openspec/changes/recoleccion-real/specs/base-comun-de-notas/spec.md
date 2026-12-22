# Spec Delta

## ADDED Requirements

### Requirement: Las líneas de ejemplo se retiran con la primera recolección real
Cuando termina bien la primera recolección real, toda línea editorial que siga siendo «de ejemplo» SHALL volver a «a validar», para que ninguna nota real se muestre con una línea que nadie validó. Una línea que una administradora ya validó MUST quedarse como está, con quién la validó y cuándo.

#### Scenario: Primera recolección real
- **WHEN** termina bien la primera recolección real y Semana, El Colombiano, La Silla Vacía y Noticias Uno tienen todavía su línea de ejemplo
- **THEN** las cuatro quedan «a validar» y dejan de mostrarse como «de ejemplo»

#### Scenario: Una línea ya validada no se toca
- **WHEN** antes de la primera recolección real la administradora validó «derecha» para Semana
- **THEN** después de la recolección Semana sigue con «derecha», con quién la validó y cuándo

#### Scenario: Una recolección que falla entera
- **WHEN** la primera corrida no logra leer ningún medio
- **THEN** las líneas de ejemplo siguen como estaban
