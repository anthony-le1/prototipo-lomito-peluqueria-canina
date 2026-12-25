-- Lomito · acceso y usuarios (fase S1)
-- Bloqueo tras 3 intentos, perfil de sesión, invitaciones, cambio de rol y desactivación.
-- Todo cambio de usuarios pasa por estas funciones: validan rol, negocio y dejan auditoría.

-- ───────────── Bloqueo de acceso (solo servidor) ─────────────
-- `clave_hash` es un hash del correo; nunca se guarda el correo. 3 fallos seguidos
-- en 15 minutos bloquean; un acceso correcto reinicia la cuenta.
create function public.acceso_bloqueado(p_clave_hash text) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 3
  from public.intentos_login i
  where i.clave_hash = p_clave_hash
    and not i.exitoso
    and i.creado_en > now() - interval '15 minutes'
    and i.creado_en > coalesce(
      (select max(o.creado_en) from public.intentos_login o
       where o.clave_hash = p_clave_hash and o.exitoso),
      '-infinity'::timestamptz)
$$;

create function public.registrar_intento_acceso(p_clave_hash text, p_ip inet, p_exitoso boolean)
returns void
language sql security definer set search_path = '' as $$
  insert into public.intentos_login (clave_hash, ip, exitoso)
  values (p_clave_hash, p_ip, p_exitoso)
$$;

revoke all on function public.acceso_bloqueado(text) from public, anon, authenticated;
revoke all on function public.registrar_intento_acceso(text, inet, boolean) from public, anon, authenticated;
grant execute on function public.acceso_bloqueado(text) to service_role;
grant execute on function public.registrar_intento_acceso(text, inet, boolean) to service_role;

-- ───────────── Perfil de la sesión ─────────────
-- Responde aunque gerencia aún no haya completado el segundo paso, para poder
-- decidir a dónde enviarla. Solo devuelve datos de la propia persona.
create function public.mi_perfil() returns table (nombre text, rol text, activo boolean)
language sql stable security definer set search_path = '' as $$
  select p.nombre, p.rol, p.activo
  from public.perfiles p
  where p.id = (select auth.uid())
$$;
revoke all on function public.mi_perfil() from public, anon;
grant execute on function public.mi_perfil() to authenticated;

-- Eventos de sesión que el propio usuario puede dejar en la auditoría.
create function public.registrar_evento_sesion(p_accion text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_accion not in ('login', 'logout', 'mfa_verificado') then
    raise exception 'Evento de sesión no permitido' using errcode = '22023';
  end if;
  perform public.registrar_auditoria(p_accion, 'perfiles', (select auth.uid()));
end $$;
revoke all on function public.registrar_evento_sesion(text) from public, anon;
grant execute on function public.registrar_evento_sesion(text) to authenticated;

-- ───────────── Usuarios (solo gerencia con dos pasos) ─────────────
-- Se llama después de que el servidor invitó a la persona con la API de administración.
-- El negocio sale de la sesión de quien invita, nunca de un dato enviado.
create function public.crear_perfil_invitado(p_usuario uuid, p_nombre text, p_rol text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.mi_negocio();
begin
  if v_negocio is null or public.mi_rol() <> 'gerencia' then
    raise exception 'Solo gerencia puede invitar usuarios' using errcode = '42501';
  end if;
  if p_rol not in ('recepcion', 'peluquero', 'veterinario', 'gerencia') then
    raise exception 'Rol no válido' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_nombre, ''))) not between 1 and 120 then
    raise exception 'Nombre no válido' using errcode = '22023';
  end if;
  -- Solo personas recién invitadas y sin perfil: evita apropiarse de otras cuentas
  if not exists (select 1 from auth.users u
                 where u.id = p_usuario and u.invited_at is not null
                   and u.invited_at > now() - interval '10 minutes')
     or exists (select 1 from public.perfiles where id = p_usuario) then
    raise exception 'Usuario no invitado o ya registrado' using errcode = '22023';
  end if;

  insert into public.perfiles (id, negocio_id, nombre, rol) values (p_usuario, v_negocio, btrim(p_nombre), p_rol);
  perform public.registrar_auditoria('usuario_invitado', 'perfiles', p_usuario, jsonb_build_object('rol', p_rol));
end $$;

create function public.cambiar_rol_usuario(p_usuario uuid, p_rol text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.mi_negocio();
begin
  if v_negocio is null or public.mi_rol() <> 'gerencia' then
    raise exception 'Solo gerencia puede cambiar roles' using errcode = '42501';
  end if;
  if p_usuario = (select auth.uid()) then
    raise exception 'No puedes cambiar tu propio rol' using errcode = '42501';
  end if;
  if p_rol not in ('recepcion', 'peluquero', 'veterinario', 'gerencia') then
    raise exception 'Rol no válido' using errcode = '22023';
  end if;
  update public.perfiles set rol = p_rol where id = p_usuario and negocio_id = v_negocio;
  if not found then
    raise exception 'Usuario no encontrado' using errcode = 'P0002';
  end if;
  perform public.registrar_auditoria('rol_cambiado', 'perfiles', p_usuario, jsonb_build_object('rol', p_rol));
end $$;

create function public.cambiar_estado_usuario(p_usuario uuid, p_activo boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_negocio uuid := public.mi_negocio();
begin
  if v_negocio is null or public.mi_rol() <> 'gerencia' then
    raise exception 'Solo gerencia puede activar o desactivar usuarios' using errcode = '42501';
  end if;
  if p_usuario = (select auth.uid()) then
    raise exception 'No puedes desactivarte a ti mismo' using errcode = '42501';
  end if;
  update public.perfiles set activo = p_activo where id = p_usuario and negocio_id = v_negocio;
  if not found then
    raise exception 'Usuario no encontrado' using errcode = 'P0002';
  end if;
  perform public.registrar_auditoria(
    case when p_activo then 'usuario_activado' else 'usuario_desactivado' end,
    'perfiles', p_usuario);
end $$;

revoke all on function public.crear_perfil_invitado(uuid, text, text) from public, anon;
revoke all on function public.cambiar_rol_usuario(uuid, text) from public, anon;
revoke all on function public.cambiar_estado_usuario(uuid, boolean) from public, anon;
grant execute on function public.crear_perfil_invitado(uuid, text, text) to authenticated;
grant execute on function public.cambiar_rol_usuario(uuid, text) to authenticated;
grant execute on function public.cambiar_estado_usuario(uuid, boolean) to authenticated;
