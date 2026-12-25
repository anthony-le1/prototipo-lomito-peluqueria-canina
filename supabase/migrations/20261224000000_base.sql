-- Lomito · migración base (fase S0)
-- Tablas comunes de docs/BASE-DE-DATOS.md y docs/SEGURIDAD.md.
-- Regla de esta migración: toda tabla nace con RLS activado, sin permisos
-- directos para anon y con permisos mínimos para authenticated.
-- Las escrituras de los usuarios se hacen solo mediante funciones (S1 en adelante).

-- ───────────────────────── Permisos por defecto ─────────────────────────
-- Lo que se cree en `public` no queda expuesto a la API sin un GRANT explícito.
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

-- ───────────────────────────── negocios ─────────────────────────────
create table public.negocios (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null check (length(btrim(nombre)) between 1 and 120),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  logo_url      text,
  colores       jsonb not null default '{}',
  direccion     text,
  whatsapp      text check (whatsapp is null or whatsapp ~ '^[0-9]{8,15}$'),
  correo        text,
  razon_social  text,
  ruc           text check (ruc is null or ruc ~ '^[0-9]{13}$'),
  zona_horaria  text not null default 'America/Guayaquil',
  activo        boolean not null default true,
  creado_en     timestamptz not null default now()
);
alter table public.negocios enable row level security;

-- ───────────────────────────── perfiles ─────────────────────────────
-- Nunca se borra: se desactiva (`activo`). `on delete restrict` impide borrar
-- el usuario de Auth mientras exista su perfil.
create table public.perfiles (
  id          uuid primary key references auth.users (id) on delete restrict,
  negocio_id  uuid not null references public.negocios (id),
  nombre      text not null check (length(btrim(nombre)) between 1 and 120),
  rol         text not null check (rol in ('recepcion', 'peluquero', 'veterinario', 'gerencia')),
  activo      boolean not null default true,
  creado_en   timestamptz not null default now(),
  unique (id, negocio_id)
);
create index perfiles_negocio_idx on public.perfiles (negocio_id);
alter table public.perfiles enable row level security;

-- ───────────────────── Sesión: negocio y rol del usuario ─────────────────────
-- El negocio SIEMPRE sale de aquí; nunca de un dato enviado por el cliente.
-- Gerencia exige dos pasos: sin aal2 las funciones devuelven null y RLS niega todo.
create function public.mi_negocio() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.negocio_id
  from public.perfiles p
  where p.id = (select auth.uid())
    and p.activo
    and (p.rol <> 'gerencia' or (select auth.jwt() ->> 'aal') = 'aal2')
$$;

create function public.mi_rol() returns text
language sql stable security definer set search_path = '' as $$
  select p.rol
  from public.perfiles p
  where p.id = (select auth.uid())
    and p.activo
    and (p.rol <> 'gerencia' or (select auth.jwt() ->> 'aal') = 'aal2')
$$;

revoke all on function public.mi_negocio() from public, anon;
revoke all on function public.mi_rol()     from public, anon;
grant execute on function public.mi_negocio() to authenticated, service_role;
grant execute on function public.mi_rol()     to authenticated, service_role;

-- ───────────────────────────── auditoría ─────────────────────────────
-- Solo admite registros nuevos. El único cambio permitido es borrar la IP
-- cuando vence su plazo (90 días). `detalle` guarda qué campo cambió, no el dato personal.
create table public.auditoria (
  id          bigint generated always as identity primary key,
  negocio_id  uuid not null references public.negocios (id),
  usuario_id  uuid,
  accion      text not null,
  tabla       text,
  registro_id uuid,
  detalle     jsonb not null default '{}',
  ip          inet,
  creado_en   timestamptz not null default now()
);
create index auditoria_negocio_idx on public.auditoria (negocio_id, creado_en desc);
alter table public.auditoria enable row level security;

create function public.auditoria_intocable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    -- Único cambio permitido: borrar la IP cuando vence su plazo
    if new.ip is null and (to_jsonb(new) - 'ip') = (to_jsonb(old) - 'ip') then
      return new;
    end if;
  end if;
  raise exception 'La auditoría no se modifica ni se borra';
end $$;

create trigger auditoria_sin_cambios before update or delete on public.auditoria
  for each row execute function public.auditoria_intocable();
create trigger auditoria_sin_vaciar before truncate on public.auditoria
  for each statement execute function public.auditoria_intocable();

-- IP de la petición, si la API la entrega y es válida; si no, null.
create function public.ip_de_peticion() returns inet
language plpgsql stable set search_path = '' as $$
declare v text;
begin
  v := nullif(btrim(split_part(
         coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-forwarded-for', ''),
         ',', 1)), '');
  return v::inet;
exception when others then
  return null;
end $$;

-- Única forma de escribir en la auditoría. El negocio y el usuario salen de la sesión.
-- No es invocable desde el navegador: la llaman otras funciones del sistema.
create function public.registrar_auditoria(
  p_accion      text,
  p_tabla       text default null,
  p_registro_id uuid default null,
  p_detalle     jsonb default '{}'
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.mi_negocio();
begin
  if v_negocio is null then
    raise exception 'Sin sesión de negocio válida' using errcode = '42501';
  end if;
  insert into public.auditoria (negocio_id, usuario_id, accion, tabla, registro_id, detalle, ip)
  values (v_negocio, (select auth.uid()), p_accion, p_tabla, p_registro_id,
          coalesce(p_detalle, '{}'::jsonb), public.ip_de_peticion());
end $$;

revoke all on function public.registrar_auditoria(text, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.ip_de_peticion() from public, anon, authenticated;

-- ─────────────────────────── consentimientos ───────────────────────────
-- Un consentimiento por finalidad, sin marcar por defecto. Se guarda fecha,
-- finalidad, versión del texto y canal. `titular_id` apuntará a `duenos` (S3).
create table public.consentimientos (
  id               uuid primary key default gen_random_uuid(),
  negocio_id       uuid not null references public.negocios (id),
  titular_id       uuid not null,
  finalidad        text not null check (finalidad in ('reserva', 'avisos', 'promociones', 'fotos')),
  version_politica text not null,
  canal            text not null check (canal in ('web', 'whatsapp', 'mostrador', 'panel')),
  aceptado_en      timestamptz not null default now(),
  retirado_en      timestamptz,
  check (retirado_en is null or retirado_en >= aceptado_en),
  unique (id, negocio_id)
);
create index consentimientos_titular_idx on public.consentimientos (negocio_id, titular_id);
alter table public.consentimientos enable row level security;

-- ─────────────────── Límites de uso y bloqueo de acceso ───────────────────
-- Tablas técnicas, sin negocio (se consultan antes de iniciar sesión).
-- Solo las usa el servidor. Guardan hashes, nunca el correo ni textos.
create table public.intentos_login (
  id         bigint generated always as identity primary key,
  clave_hash text not null,
  ip         inet,
  exitoso    boolean not null,
  creado_en  timestamptz not null default now()
);
create index intentos_login_clave_idx on public.intentos_login (clave_hash, creado_en desc);
alter table public.intentos_login enable row level security;

create table public.limites_peticiones (
  clave_hash text not null,
  ventana    timestamptz not null,
  contador   integer not null default 1 check (contador > 0),
  primary key (clave_hash, ventana)
);
alter table public.limites_peticiones enable row level security;

-- ───────────────────────────── WhatsApp ─────────────────────────────
-- Cada phone_number_id pertenece a una sola peluquería. Solo lo usa el servidor.
create table public.whatsapp_numeros (
  phone_number_id text primary key,
  negocio_id      uuid not null unique references public.negocios (id),
  activo          boolean not null default true
);
alter table public.whatsapp_numeros enable row level security;

create function public.negocio_de_numero(p_numero text) returns uuid
language sql stable security definer set search_path = '' as $$
  select negocio_id from public.whatsapp_numeros
  where phone_number_id = p_numero and activo
$$;
revoke all on function public.negocio_de_numero(text) from public, anon, authenticated;
grant execute on function public.negocio_de_numero(text) to service_role;

-- ───────────────────────────── IA (apagada) ─────────────────────────────
-- La base no deja activarla sin evaluación aprobada y autorización firmada.
create table public.ia_configuracion (
  negocio_id              uuid primary key references public.negocios (id),
  activa                  boolean not null default false,
  proveedor               text,
  modelo                  text,
  tope_mensual_usd        numeric(10, 2) not null default 0,
  evaluacion_aprobada_en  date,
  autorizacion_firmada_en date,
  check (not activa or (proveedor is not null and modelo is not null
    and tope_mensual_usd > 0 and evaluacion_aprobada_en is not null
    and autorizacion_firmada_en is not null))
);
alter table public.ia_configuracion enable row level security;

-- Todo negocio nuevo nace con la IA apagada.
create function public.crear_ia_apagada() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ia_configuracion (negocio_id) values (new.id);
  return new;
end $$;
revoke all on function public.crear_ia_apagada() from public, anon, authenticated;

create trigger negocios_ia_apagada after insert on public.negocios
  for each row execute function public.crear_ia_apagada();

-- ───────────────────────── Políticas RLS (solo lectura) ─────────────────────────
-- Sin políticas de insert, update ni delete: solo cambian mediante funciones.
-- intentos_login, limites_peticiones y whatsapp_numeros no tienen políticas:
-- solo las usa el servidor con service_role.

create policy negocios_lectura on public.negocios for select to authenticated
  using (id = (select public.mi_negocio()));

create policy perfiles_lectura on public.perfiles for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (id = (select auth.uid()) or (select public.mi_rol()) = 'gerencia'));

create policy auditoria_lectura on public.auditoria for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) = 'gerencia');

create policy consentimientos_lectura on public.consentimientos for select to authenticated
  using (negocio_id = (select public.mi_negocio())
         and (select public.mi_rol()) in ('recepcion', 'gerencia'));

create policy ia_configuracion_lectura on public.ia_configuracion for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) = 'gerencia');

-- ───────────────────────── Permisos de tabla ─────────────────────────
grant select on public.negocios, public.perfiles, public.auditoria,
                public.consentimientos, public.ia_configuracion to authenticated;

-- ───────────────────────── Limpieza de plazos ─────────────────────────
-- IP para limitar abusos: 7 días. IP en la auditoría: 90 días (docs/CUMPLIMIENTO.md §6).
create function public.limpiar_datos_vencidos() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.intentos_login    where creado_en < now() - interval '7 days';
  delete from public.limites_peticiones where ventana  < now() - interval '7 days';
  update public.auditoria set ip = null
   where ip is not null and creado_en < now() - interval '90 days';
end $$;
revoke all on function public.limpiar_datos_vencidos() from public, anon, authenticated;
grant execute on function public.limpiar_datos_vencidos() to service_role;

-- Todos los días a las 04:00 de Ecuador (UTC-5, sin horario de verano) = 09:00 UTC.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('limpieza-diaria', '0 9 * * *', 'select public.limpiar_datos_vencidos()');
  end if;
end $$;
