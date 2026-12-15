-- ════════════════════════════════════════════════════════════════════
-- Datos de prueba de la base LOCAL. Se cargan con `supabase db reset`.
-- Después se carga seeds/ejemplo.sql (generado desde los mocks de la web).
--
-- Cuentas de prueba: solo existen en la base local de cada quien. No sirven
-- en el proyecto remoto y nunca se suben allá. Para entrar a la app local:
--
--   administradora   admin@trafiker.test      RhbWNAMxSItwi0YL32UC
--   administradora 2 admin-2@trafiker.test    16O7Rz0AnZnv0LrTeGRG
--   cliente A         cliente-a@trafiker.test  epReOMPORtTztX1j-AOr
--   cliente B         cliente-b@trafiker.test  tFPe4N64g3Mr-q6MThT6
--
-- El correo de prueba usa el dominio .test, que no existe en internet.
-- ════════════════════════════════════════════════════════════════════

-- La agencia y sus dos clientes (ficticios).
insert into public.organizations (id, nombre, slug) values
  ('00000000-0000-4000-8000-00000000a001', 'Agencia de ejemplo', 'agencia-ejemplo');
insert into public.clients (id, organization_id, nombre, tipo) values
  ('00000000-0000-4000-8000-00000000c00a', '00000000-0000-4000-8000-00000000a001', 'Andrea (ejemplo)', 'candidato'),
  ('00000000-0000-4000-8000-00000000c00b', '00000000-0000-4000-8000-00000000a001', 'Candidatura de ejemplo · Antioquia', 'candidato');

-- Cuentas. El perfil se crea solo (trigger private.crear_perfil).
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', c.id, 'authenticated', 'authenticated', c.email,
  extensions.crypt(c.clave, extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('nombre', c.nombre), now(), now(),
  '', '', '', ''
from (values
  ('00000000-0000-4000-8000-0000000ad001'::uuid, 'admin@trafiker.test', 'RhbWNAMxSItwi0YL32UC', 'Administradora de prueba'),
  ('00000000-0000-4000-8000-0000000ad002'::uuid, 'admin-2@trafiker.test', '16O7Rz0AnZnv0LrTeGRG', 'Administradora 2 de prueba'),
  ('00000000-0000-4000-8000-0000000c1a01'::uuid, 'cliente-a@trafiker.test', 'epReOMPORtTztX1j-AOr', 'Cliente A de prueba'),
  ('00000000-0000-4000-8000-0000000c1b01'::uuid, 'cliente-b@trafiker.test', 'tFPe4N64g3Mr-q6MThT6', 'Cliente B de prueba')
) as c (id, email, clave, nombre);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u
where u.email like '%@trafiker.test';

-- Quién entra a qué.
insert into public.memberships (user_id, organization_id, client_id, rol) values
  ('00000000-0000-4000-8000-0000000ad001', '00000000-0000-4000-8000-00000000a001', null, 'admin'),
  ('00000000-0000-4000-8000-0000000ad002', '00000000-0000-4000-8000-00000000a001', null, 'admin'),
  ('00000000-0000-4000-8000-0000000c1a01', null, '00000000-0000-4000-8000-00000000c00a', 'cliente'),
  ('00000000-0000-4000-8000-0000000c1b01', null, '00000000-0000-4000-8000-00000000c00b', 'cliente');
