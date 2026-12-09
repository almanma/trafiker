# Spec Delta

## MODIFIED Requirements

### Requirement: Editar los datos de un radar
El administrador SHALL poder editar las palabras clave, el tono, la postura, los otros nombres del protagonista y la relación de cada actor de un radar ya creado, sin crearlo de nuevo, desde «Configurar vista» o aplicando una sugerencia de «Calibrar criterio». Aplicar una sugerencia también puede agregar un actor nuevo, que entra como «solo seguimiento». Los límites del asistente siguen valiendo: la postura MUST tener como máximo 500 caracteres.

#### Scenario: Agregar una palabra clave después
- **WHEN** la usuaria abre un radar en «Configurar vista» y agrega la palabra clave «metro»
- **THEN** el radar guarda «metro» junto con las palabras clave que ya tenía

#### Scenario: Cambiar la relación de un actor
- **WHEN** la usuaria cambia en «Configurar vista» la relación del Concejo de Bogotá de «solo seguimiento» a «entidad o cargo»
- **THEN** el radar guarda la nueva relación y las notas que lo nombran suben a nivel «Cercana»

#### Scenario: Agregar un actor desde la calibración
- **WHEN** la usuaria aplica en «Calibrar criterio» la sugerencia de agregar un actor
- **THEN** el radar guarda ese actor como «solo seguimiento» y aparece en «Configurar vista»

## ADDED Requirements

### Requirement: Eliminar un radar borra sus marcas de calibración
Al eliminar un radar, el sistema SHALL borrar también todas sus marcas de «Calibrar criterio». Las marcas de los demás radares MUST quedar intactas.

#### Scenario: Eliminar un radar con marcas
- **WHEN** la usuaria elimina un radar que tenía notas marcadas, y otro radar también tiene marcas
- **THEN** las marcas del radar eliminado ya no existen y las del otro radar siguen iguales
