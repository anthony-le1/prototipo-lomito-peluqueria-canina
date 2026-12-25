-- Lomito · agente de WhatsApp y recordatorios de vacunas (fase S6)
-- El agente es un menú de reglas (la IA sigue apagada). El negocio sale del número que
-- recibió el mensaje, nunca del texto. Un mensaje repetido no crea dos operaciones.

create table public.conversaciones (
  id                uuid primary key default gen_random_uuid(),
  negocio_id        uuid not null references public.negocios (id),
  contacto          text not null check (contacto ~ '^[0-9]{8,15}$'),
  estado            text not null default 'bot' check (estado in ('bot', 'humano')),
  motivo_humano     text check (motivo_humano in ('emergencia', 'pidio_persona', 'no_entendido')),
  ultimo_mensaje_en timestamptz not null default now(),
  unique (id, negocio_id),
  unique (negocio_id, contacto)
);
create index conversaciones_estado on public.conversaciones (negocio_id, estado, ultimo_mensaje_en desc);
alter table public.conversaciones enable row level security;

create table public.mensajes (
  id              uuid primary key default gen_random_uuid(),
  negocio_id      uuid not null references public.negocios (id),
  conversacion_id uuid not null,
  wa_message_id   text unique,
  direccion       text not null check (direccion in ('entrante', 'saliente')),
  contenido       text not null check (length(contenido) <= 1000),
  estado          text not null check (estado in ('recibido', 'por_enviar', 'enviado')),
  creado_en       timestamptz not null default now(),
  foreign key (conversacion_id, negocio_id) references public.conversaciones (id, negocio_id) on delete cascade
);
create index mensajes_conversacion on public.mensajes (negocio_id, conversacion_id, creado_en);
alter table public.mensajes enable row level security;

create policy conversaciones_lectura on public.conversaciones for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) in ('recepcion', 'gerencia'));
create policy mensajes_lectura on public.mensajes for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) in ('recepcion', 'gerencia'));
grant select on public.conversaciones, public.mensajes to authenticated;

-- ───────────── Funciones del servidor (solo service_role) ─────────────
create function public.registrar_mensaje_entrante(p_numero text, p_contacto text, p_wa_id text, p_texto text)
returns table (o_negocio uuid, o_conversacion uuid, o_estado text, o_nuevo boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_negocio uuid := public.negocio_de_numero(p_numero);
  v_contacto text := regexp_replace(coalesce(p_contacto, ''), '\D', '', 'g');
  v_conv uuid; v_estado text; v_nuevo boolean;
begin
  if v_negocio is null then return; end if;           -- número desconocido: se ignora
  if v_contacto !~ '^[0-9]{8,15}$' or p_wa_id is null then return; end if;

  insert into public.conversaciones as c (negocio_id, contacto) values (v_negocio, v_contacto)
  on conflict (negocio_id, contacto) do update set ultimo_mensaje_en = now()
  returning c.id, c.estado into v_conv, v_estado;

  insert into public.mensajes (negocio_id, conversacion_id, wa_message_id, direccion, contenido, estado)
  values (v_negocio, v_conv, p_wa_id, 'entrante', left(coalesce(p_texto, ''), 1000), 'recibido')
  on conflict (wa_message_id) do nothing;
  v_nuevo := found;
  return query select v_negocio, v_conv, v_estado, v_nuevo;
end $$;

create function public.registrar_respuesta(p_conversacion uuid, p_texto text, p_humano text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid; v_id uuid;
begin
  select negocio_id into v_negocio from public.conversaciones where id = p_conversacion;
  if v_negocio is null then raise exception 'Conversación no encontrada' using errcode = 'P0002'; end if;
  insert into public.mensajes (negocio_id, conversacion_id, direccion, contenido, estado)
  values (v_negocio, p_conversacion, 'saliente', left(p_texto, 1000), 'por_enviar') returning id into v_id;
  if p_humano is not null then
    update public.conversaciones set estado = 'humano', motivo_humano = p_humano where id = p_conversacion;
    perform public.auditar(v_negocio, null, 'conversacion_a_persona', 'conversaciones', p_conversacion,
                           jsonb_build_object('motivo', p_humano));
  end if;
  return v_id;
end $$;

create function public.marcar_mensaje_enviado(p_mensaje uuid) returns void
language sql security definer set search_path = '' as $$
  update public.mensajes set estado = 'enviado' where id = p_mensaje and direccion = 'saliente'
$$;

-- Datos que el agente necesita y que sí puede decir: nada más que el estado de su mascota hoy
create function public.estado_visita_contacto(p_negocio uuid, p_contacto text)
returns table (mascota text, estado text)
language sql stable security definer set search_path = '' as $$
  select m.nombre, v.estado
  from public.visitas v
  join public.mascotas m on m.id = v.mascota_id
  join public.duenos d on d.id = m.dueno_id
  where v.negocio_id = p_negocio and v.estado <> 'entregada'
    and v.creado_en > now() - interval '24 hours'
    and (regexp_replace(d.celular, '^0', '593') = regexp_replace(p_contacto, '\D', '', 'g')
         or d.celular = regexp_replace(p_contacto, '\D', '', 'g'))
$$;

revoke all on function public.registrar_mensaje_entrante(text, text, text, text) from public, anon, authenticated;
revoke all on function public.registrar_respuesta(uuid, text, text) from public, anon, authenticated;
revoke all on function public.marcar_mensaje_enviado(uuid) from public, anon, authenticated;
revoke all on function public.estado_visita_contacto(uuid, text) from public, anon, authenticated;
grant execute on function public.registrar_mensaje_entrante(text, text, text, text) to service_role;
grant execute on function public.registrar_respuesta(uuid, text, text) to service_role;
grant execute on function public.marcar_mensaje_enviado(uuid) to service_role;
grant execute on function public.estado_visita_contacto(uuid, text) to service_role;

-- ───────────── Panel: devolver la conversación al asistente ─────────────
create function public.devolver_a_asistente(p_conversacion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
begin
  update public.conversaciones set estado = 'bot', motivo_humano = null
   where id = p_conversacion and negocio_id = v_negocio and estado = 'humano';
  if not found then raise exception 'Conversación no encontrada' using errcode = 'P0002'; end if;
  perform public.registrar_auditoria('conversacion_devuelta', 'conversaciones', p_conversacion);
end $$;
revoke all on function public.devolver_a_asistente(uuid) from public, anon;
grant execute on function public.devolver_a_asistente(uuid) to authenticated;

-- ───────────── Recordatorios de vacunas (una vez por vacuna) ─────────────
create table public.recordatorios_vacuna (
  vacuna_id   uuid primary key references public.vacunas (id),
  negocio_id  uuid not null references public.negocios (id),
  enviado_en  timestamptz not null default now()
);
alter table public.recordatorios_vacuna enable row level security;
create policy recordatorios_lectura on public.recordatorios_vacuna for select to authenticated
  using (negocio_id = (select public.mi_negocio()) and (select public.mi_rol()) in ('recepcion', 'gerencia'));
grant select on public.recordatorios_vacuna to authenticated;

-- Refuerzos de los próximos 30 días (o ya vencidos hasta 30 días), solo de dueños que aceptaron avisos
create function public.vacunas_por_recordar() returns table (vacuna_id uuid, mascota text, vacuna text, proxima_en date, dueno text, celular text)
language plpgsql stable security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
begin
  return query
    select v.id, m.nombre, v.nombre, v.proxima_en, d.nombre, d.celular
    from public.vacunas v
    join public.mascotas m on m.id = v.mascota_id
    join public.duenos d on d.id = m.dueno_id
    where v.negocio_id = v_negocio and v.proxima_en between current_date - 30 and current_date + 30
      and not exists (select 1 from public.recordatorios_vacuna r where r.vacuna_id = v.id)
      -- si ya hay una vacuna posterior del mismo nombre, el refuerzo se cumplió
      and not exists (select 1 from public.vacunas w where w.mascota_id = v.mascota_id and w.nombre = v.nombre and w.aplicada_en > v.aplicada_en)
      and exists (select 1 from public.consentimientos k where k.negocio_id = v_negocio and k.titular_id = d.id
                  and k.finalidad = 'avisos' and k.retirado_en is null)
    order by v.proxima_en;
end $$;
revoke all on function public.vacunas_por_recordar() from public, anon;
grant execute on function public.vacunas_por_recordar() to authenticated;

create function public.marcar_recordatorio_enviado(p_vacuna uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.exigir_rol(array['recepcion', 'gerencia']);
begin
  if not exists (select 1 from public.vacunas where id = p_vacuna and negocio_id = v_negocio) then
    raise exception 'Vacuna no encontrada' using errcode = 'P0002'; end if;
  insert into public.recordatorios_vacuna (vacuna_id, negocio_id) values (p_vacuna, v_negocio) on conflict do nothing;
  perform public.registrar_auditoria('recordatorio_vacuna_enviado', 'vacunas', p_vacuna);
end $$;
revoke all on function public.marcar_recordatorio_enviado(uuid) from public, anon;
grant execute on function public.marcar_recordatorio_enviado(uuid) to authenticated;

-- ───────────── Retención: conversaciones, 12 meses ─────────────
create function public.limpiar_conversaciones() returns void
language sql security definer set search_path = '' as $$
  delete from public.conversaciones c
   where c.ultimo_mensaje_en < now() - interval '12 months'
$$;
revoke all on function public.limpiar_conversaciones() from public, anon, authenticated;
select cron.schedule('limpieza-conversaciones', '10 9 * * *', 'select public.limpiar_conversaciones()');
