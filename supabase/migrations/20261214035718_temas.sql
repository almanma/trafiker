-- Catálogo de temas: los mismos del asistente «Configurar campaña / radar»
-- (web/src/app/onboarding/opciones.ts, `gruposTemas`), con su grupo. Antes los
-- creaba solo el seed de ejemplo; ahora son parte del esquema, así que también
-- existen en una base sin datos de ejemplo. Una prueba de Vitest
-- (web/src/dominio/catalogos.test.ts) compara las dos listas.
-- El slug es el nombre sin tildes ni mayúsculas, con guiones (`slugTema`).
insert into public.topics (slug, nombre, grupo) values
  ('seguridad', 'Seguridad', 'Agenda pública'),
  ('movilidad', 'Movilidad', 'Agenda pública'),
  ('salud', 'Salud', 'Agenda pública'),
  ('educacion', 'Educación', 'Agenda pública'),
  ('economia', 'Economía', 'Agenda pública'),
  ('empleo', 'Empleo', 'Agenda pública'),
  ('impuestos', 'Impuestos', 'Agenda pública'),
  ('corrupcion', 'Corrupción', 'Agenda pública'),
  ('servicios-publicos', 'Servicios públicos', 'Agenda pública'),
  ('medio-ambiente', 'Medio ambiente', 'Agenda pública'),
  ('vivienda', 'Vivienda', 'Agenda pública'),
  ('justicia', 'Justicia', 'Agenda pública'),
  ('elecciones', 'Elecciones', 'Agenda pública'),
  ('congreso', 'Congreso', 'Agenda pública'),
  ('paz-y-conflicto', 'Paz y conflicto', 'Agenda pública'),
  ('infraestructura', 'Infraestructura', 'Agenda pública'),
  ('comercio-exterior', 'Comercio exterior', 'Agenda pública'),
  ('tecnologia', 'Tecnología', 'Agenda pública'),
  ('cultura', 'Cultura', 'Cultura general y entretenimiento'),
  ('pop', 'Pop', 'Cultura general y entretenimiento'),
  ('farandula', 'Farándula', 'Cultura general y entretenimiento'),
  ('chismes', 'Chismes', 'Cultura general y entretenimiento'),
  ('deportes', 'Deportes', 'Cultura general y entretenimiento'),
  ('musica', 'Música', 'Cultura general y entretenimiento'),
  ('cine-y-series', 'Cine y series', 'Cultura general y entretenimiento'),
  ('virales-en-redes', 'Virales en redes', 'Cultura general y entretenimiento'),
  ('academia', 'Academia', 'Academia'),
  ('ciencia', 'Ciencia', 'Academia'),
  ('universidades', 'Universidades', 'Academia'),
  ('investigacion', 'Investigación', 'Academia')
on conflict (slug) do update set grupo = excluded.grupo;
