# Spec Delta

## MODIFIED Requirements

### Requirement: Catálogo de secciones y funciones
El administrador SHALL poder encender o apagar, radar por radar, estas secciones y funciones:
- Hoy, siempre encendida, con sus bloques cifras, resumen, hechos, otros y fuentes;
- Matriz, con «Mismo hecho, tres miradas» y «Matriz»;
- Tendencias, con «Señal de medios», «Google Trends», «Semana» y «Mapa de actores»;
- Verificación;
- Ideas, con «Convertir en idea»;
- Medios.

#### Scenario: Hoy no se puede apagar
- **WHEN** la usuaria intenta apagar «Hoy» en la configuración de un radar
- **THEN** el interruptor de «Hoy» aparece bloqueado y encendido

#### Scenario: Apagar una función dentro de una sección
- **WHEN** la usuaria deja encendida «Tendencias» pero apaga «Google Trends» en un radar
- **THEN** en la vista de usuario de ese radar, «Tendencias» se abre sin la pestaña «Google Trends»

#### Scenario: Semana encendida en radares nuevos y ya creados
- **WHEN** la usuaria abre un radar creado antes de este cambio, o crea uno nuevo con Tendencias encendida
- **THEN** la pestaña «Semana» está encendida, salvo que el administrador la apague
