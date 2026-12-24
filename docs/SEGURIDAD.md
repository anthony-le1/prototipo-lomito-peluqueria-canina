# Seguridad de Lomito

> **Guía técnica, no asesoría legal.** Un abogado ecuatoriano especializado en datos personales debe revisarla antes de usar datos reales o firmar un contrato.

Vuelve al [README](../README.md). Referencias: OWASP Top 10 y ASVS nivel 2, igual que GymOS.

## 1. Aislamiento entre negocios

- **RLS es obligatorio en todas las tablas**, no «cuando sea posible».
- `negocio_id` se obtiene de la sesión con `mi_negocio()`. Si llega en la URL, el formulario o el chat, se ignora.
- El filtro cubre leer, **crear**, modificar y desactivar. Crear también puede cruzar datos.
- Una función con permisos elevados revisa por sí misma el negocio y el rol, porque se salta RLS.
- La clave `service_role` solo vive en el servidor.
- Las relaciones entre tablas incluyen `negocio_id`, para que una cita no apunte a un cliente ajeno.

Ejemplo de relación que no permite cruces:

```sql
create table ejemplo_clientes (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocios(id),
  unique (id, negocio_id)
);
create table ejemplo_turnos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocios(id),
  cliente_id uuid not null,
  foreign key (cliente_id, negocio_id) references ejemplo_clientes (id, negocio_id)
);
alter table ejemplo_clientes enable row level security;
alter table ejemplo_turnos enable row level security;
```

Revisión automática: esta consulta debe devolver **cero filas** antes de cada entrega.

```sql
select c.relname as tabla_sin_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
```

## 2. WhatsApp

- Cada `phone_number_id` de Meta pertenece a una sola peluquería. Si el número no está registrado, el mensaje se descarta sin procesarlo.
- Se verifica la firma HMAC de Meta antes de leer el contenido.
- `wa_message_id` es único: un mensaje repetido no crea dos operaciones.
- Hay un límite de mensajes por número y por minuto.

```sql
create table whatsapp_numeros (
  phone_number_id text primary key,
  negocio_id uuid not null references negocios(id),
  activo boolean not null default true
);
alter table whatsapp_numeros enable row level security;
-- Sin políticas: solo la usa el servidor

create function negocio_de_numero(p_numero text) returns uuid
language sql stable security definer set search_path = '' as $$
  select negocio_id from public.whatsapp_numeros
  where phone_number_id = p_numero and activo
$$;
revoke all on function negocio_de_numero(text) from public;
```

## 3. Secretos y cifrado

- Todo viaja por HTTPS y las cookies de sesión son `HttpOnly`, `Secure` y `SameSite`.
- Los tokens de Meta y de los modelos van en los secretos del servidor. Si cada negocio tiene el suyo, van en **Supabase Vault**, que los guarda cifrados.  No se programa un cifrado propio.
- Un token que se expone se cambia ese mismo día.

## 4. Auditoría

Se registran exportaciones, anulaciones, cambios de permisos y de precios. La tabla solo admite registros nuevos; la IP, que es dato personal, se borra a los 90 días.

```sql
create table auditoria (
  id bigint generated always as identity primary key,
  negocio_id uuid not null references negocios(id),
  usuario_id uuid,
  accion text not null,
  tabla text,
  registro_id uuid,
  detalle jsonb not null default '{}',
  ip inet,
  creado_en timestamptz not null default now()
);
alter table auditoria enable row level security;

create function auditoria_intocable() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Único cambio permitido: borrar la IP cuando vence su plazo
  if tg_op = 'UPDATE' and new.ip is null
     and to_jsonb(new) - 'ip' = to_jsonb(old) - 'ip' then
    return new;
  end if;
  raise exception 'La auditoría no se modifica ni se borra';
end $$;

create trigger auditoria_sin_cambios before update or delete on auditoria
  for each row execute function auditoria_intocable();
create trigger auditoria_sin_vaciar before truncate on auditoria
  for each statement execute function auditoria_intocable();
```

- `detalle` guarda qué campo cambió, no el dato personal.
- Quien administra el servidor aún podría quitar estas reglas. Por eso el respaldo se guarda aparte.

## 5. Respaldos

- Copia diaria cifrada con `pg_dump`, guardada **fuera** de Supabase, con 30 días de retención.
- Supabase Pro conserva 7 días de copias; el plan gratuito no las incluye, y **los archivos de Storage no entran** en ninguna. Se respaldan aparte. [Fuente](https://supabase.com/docs/guides/platform/backups)
- Una vez al mes se restaura una copia en un ambiente de prueba. Un respaldo que no se ha restaurado no cuenta.

## 6. Acceso y aplicación

- Bloqueo de 15 minutos tras 3 intentos; dos pasos para roles con acceso amplio.
- Cada persona usa su propio usuario. Al salir alguien del equipo, se desactiva ese día.
- Validación con Zod en el servidor; CSP con nonce; sin `dangerouslySetInnerHTML`; sin SVG subidos por usuarios.
- Archivos privados con enlaces que vencen.
- Los registros técnicos llevan identificadores, nunca nombres, teléfonos ni mensajes.

## 7. Si ocurre un incidente

1. **Contener:** cerrar sesiones, cambiar claves y desactivar la función afectada. No borrar evidencia.
2. **Avisar.** Meta interna: avisar a la peluquería en menos de 24 horas.
3. **Documentar** en `docs/incidentes/AAAA-MM-DD.md`: qué pasó, qué datos, cuántas personas y qué se hizo.
4. **Corregir** y probar que no se repite.

| Quién avisa | A quién | Plazo máximo |
|---|---|---|
| Anthony, como encargado | La peluquería | 2 días |
| La peluquería, como responsable | Superintendencia de Protección de Datos y ARCOTEL | 5 días |
| La peluquería, como responsable | Personas afectadas, si hay riesgo para ellas | 3 días |

Son los plazos de los artículos 43 y 46 de la [LOPDP](https://procuraduria.utpl.edu.ec/sitios/documentos/NormativasPublicas/Ley%20de%20Org%C3%A1nica%20de%20Protecci%C3%B3n%20de%20Datos.pdf). Desde septiembre de 2026 la notificación se hace por el sistema de la Superintendencia y exige un protocolo de incidentes ([resumen](https://tempolegal.com/resoluciones-spdp-2026-que-hacer-empresa/)).

## 8. Pruebas antes de cada entrega

- [ ] Una persona de otro negocio no lee, crea ni modifica datos ajenos.
- [ ] Ninguna tabla sin RLS.
- [ ] Un mensaje de WhatsApp con firma falsa o número desconocido se rechaza.
- [ ] La auditoría rechaza cambios y borrados.
- [ ] No aparecen datos personales en los registros del servidor.
- [ ] Restauración de respaldo probada.
- [ ] OWASP ZAP y `npm audit` sin hallazgos altos.
- [ ] Si la IA está activa, pasan las pruebas de [IA](IA.md).
