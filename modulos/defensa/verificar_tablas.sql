-- BORRADOR de prueba pgTAP, SIN CORRER. Al aplicar va a supabase/tests/tablas_cerradas.test.sql.
-- Falla si alguien crea una tabla abierta (S13).
begin;
select plan(3);

select is_empty($$
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
$$, 'todas las tablas tienen RLS encendido');

select is_empty($$
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
    and has_table_privilege('anon', c.oid, 'select, insert, update, delete')
$$, 'sin sesión no se puede leer ni escribir ninguna tabla ni vista');

-- Abiertas a cualquier sesión: solo los catálogos aprobados.
select set_eq($$
  select tablename::text from pg_policies where schemaname = 'public' and qual = 'true'
$$, array['territories', 'view_elements', 'topics', 'media', 'trend_points'], 'solo los catálogos están abiertos a toda sesión');

select * from finish();
rollback;
