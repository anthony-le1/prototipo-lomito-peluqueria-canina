# Base de datos de Lomito

Diseño para PostgreSQL en Supabase. La migración `supabase/migrations/20261224000000_base.sql` (S0) crea `negocios`, `perfiles`, `auditoria`, `consentimientos`, `intentos_login`, `limites_peticiones`, `whatsapp_numeros` e `ia_configuracion`, con su RLS y sus pruebas en `supabase/tests/database/`. Las demás tablas llegan con la fase que las usa. Vuelve al [README](../README.md).

## Convenciones

- Llave primaria `uuid default gen_random_uuid()`.
- `negocio_id uuid not null` en toda tabla de negocio. En las tablas de abajo no se repite.
- Dinero en `numeric(10,2)`; momentos en `timestamptz`; días en `date`. Zona horaria del negocio: `America/Guayaquil`.
- Nombres en español y `snake_case`.
- Los catálogos usan `activo`; los movimientos usan `anulado`, `motivo_anulacion`, `anulado_por` y `anulado_en`.
- El precio se copia al registrar la operación, para que un cambio de tarifa no altere el historial.

## Tablas comunes

| Tabla | Contenido |
|---|---|
| **whatsapp_numeros / ia_configuracion** | Un número por negocio e IA apagada; definición en Seguridad §2 e IA |
| **negocios** | nombre, slug, logo_url, colores, direccion, whatsapp, correo, razon_social, ruc, zona_horaria, activo |
| **modulos / negocio_modulos** | Módulos contratados por cada negocio |
| **perfiles** | id (= auth.users.id), negocio_id, nombre, rol, activo |
| **horario_atencion / excepciones_horario** | Horario semanal, feriados y cierres |
| **contactos** | nombre, celular, interes, mensaje, consentimiento_id, estado |
| **consentimientos** | titular, finalidad, version_politica, aceptado_en, retirado_en |
| **auditoria** | usuario_id, accion, tabla, registro_id, detalle jsonb, creado_en — **solo insert, desde funciones**; definición en Seguridad §4 |
| **intentos_login / limites_peticiones** | Bloqueo de acceso y límites de uso |
| **avisos** | tipo, canal, destinatario, datos, clave_unica, estado, intentos, enviado_en |
| **conversaciones / mensajes** | Historial del agente y estado `bot` o `humano`; `wa_message_id` único |

## Tablas propias

| Tabla | Campos principales |
|---|---|
| **duenos** | nombre, celular, correo, consentimiento_id |
| **mascotas** | dueno_id, nombre, especie, raza, tamano (`pequeno` / `mediano` / `grande`), nacimiento, alergias, notas_manejo, foto_url, activo |
| **profesionales** | perfil_id, nombre, tipo (`peluquero` / `veterinario`), activo |
| **servicios** | nombre, tipo, precio_base, duracion_min, visible_en_web |
| **servicio_tamanos** | servicio_id, tamano, recargo, minutos_extra |
| **extras** | nombre, precio, minutos |
| **citas** | mascota_id, profesional_id, servicio_id, periodo tstzrange, total, estado (`pendiente` / `confirmada` / `cancelada` / `no_asistio` / `atendida`) |
| **cita_extras** | cita_id, extra_id, precio |
| **visitas** | cita_id, etapa (`recibida` / `bano` / `secado` / `corte` / `lista` / `entregada`), entregada_a |
| **visita_eventos** | visita_id, etapa, creado_por, creado_en — **solo insert** |
| **visita_fotos** | visita_id, momento (`antes` / `despues`), url, permiso_publicar |
| **vacunas** | mascota_id, nombre, aplicada_en, proxima_en, lote, veterinario_id |
| **pesos** | mascota_id, kg, registrado_en |
| **consultas** | cita_id, motivo, hallazgos, tratamiento, veterinario_id |
| **enlaces_carnet** | mascota_id, token_hash, vence_en, revocado |

## Relaciones

```mermaid
erDiagram
  negocios ||--o{ duenos : atiende
  duenos ||--|{ mascotas : tiene
  mascotas ||--o{ citas : agenda
  profesionales ||--o{ citas : atiende
  servicios ||--o{ citas : define
  servicios ||--|{ servicio_tamanos : ajusta
  citas ||--o{ cita_extras : suma
  extras ||--o{ cita_extras : incluye
  citas ||--o| visitas : inicia
  visitas ||--o{ visita_eventos : registra
  visitas ||--o{ visita_fotos : muestra
  mascotas ||--o{ vacunas : recibe
  mascotas ||--o{ pesos : controla
  citas ||--o| consultas : documenta
  mascotas ||--o{ enlaces_carnet : comparte
```

## La regla principal, en la base

> Un peluquero o veterinario no atiende dos mascotas a la vez, y la duración depende del tamaño y del servicio.

Las restricciones de abajo necesitan la extensión `btree_gist`:

```sql
create extension if not exists btree_gist;

create table citas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocios(id),
  mascota_id uuid not null,
  profesional_id uuid not null,
  periodo tstzrange not null check (not isempty(periodo)),
  estado text not null default 'pendiente'
    check (estado in ('pendiente','confirmada','cancelada','no_asistio','atendida')),
  constraint profesional_sin_cruce exclude using gist
    (profesional_id with =, periodo with &&) where (estado <> 'cancelada'),
  constraint mascota_sin_cruce exclude using gist
    (mascota_id with =, periodo with &&) where (estado <> 'cancelada')
);
```

El periodo se calcula en el servidor sumando servicio, tamaño y extras. Dos reservas a la vez por el mismo turno: solo entra una.

## Funciones

El dinero, el stock y los cupos solo cambian mediante funciones. Cada una valida el rol, aplica la regla y escribe en `auditoria`.

| Función | Qué hace |
|---|---|
| `turnos_disponibles(servicio, tamano, extras, fecha)` | Espacios donde cabe la duración completa |
| `reservar_turno(datos)` | Calcula precio y duración, y registra la cita |
| `avanzar_visita(visita, etapa)` | Mueve el tablero; al llegar a `lista` encola el aviso |
| `registrar_vacuna(mascota, datos)` | Guarda la dosis y programa la siguiente |
| `ver_carnet(token)` | Única lectura pública: devuelve solo el carnet |
| `mi_perfil()` | Nombre, rol y estado de la sesión, aunque gerencia no haya completado el segundo paso (S1) |
| `crear_perfil_invitado(usuario, nombre, rol)` | Gerencia con dos pasos; solo cuentas invitadas hace menos de 10 minutos (S1) |
| `cambiar_rol_usuario` · `cambiar_estado_usuario` | Gerencia; no sobre sí misma ni sobre otro negocio (S1) |
| `guardar_servicio` · `guardar_extra` · `guardar_horario` | Solo gerencia; los cambios de precio quedan en la auditoría con el valor anterior (S2) |
| `reservar_turno_web` · `turnos_disponibles_web` | Solo el servidor (`service_role`); resuelven el negocio por su slug. Calculan duración y precio en SQL y copian el precio a la cita (S3) |
| `reservar_turno` · `turnos_disponibles` · `cambiar_estado_cita` | Recepción y gerencia; el negocio sale de la sesión. Los cruces los impide la restricción `profesional_sin_cruce` y `mascota_sin_cruce` (S3) |
| `guardar_notas_mascota` | Recepción, veterinario y gerencia; alergias, notas de manejo y tamaño (S3) |
| `iniciar_visita` · `avanzar_visita` · `marcar_aviso_enviado` · `avisos_pendientes` | Tablero (S4). La visita solo avanza un paso; peluqueros y veterinarios mueven solo lo suyo y no entregan; el aviso «lista» sale una vez y solo con consentimiento vigente. `visita_eventos` no se edita |
| `registrar_vacuna` · `registrar_peso` · `crear_enlace_carnet` · `revocar_enlace_carnet` | Carnet (S5). Vacunas: veterinario y gerencia. El token del enlace se devuelve una vez y solo se guarda su hash SHA-256 |
| `ver_carnet` | Solo servidor; devuelve la mascota, vacunas y pesos, nunca datos del dueño. Un enlace inexistente, vencido o revocado responde igual: nada |
| `registrar_mensaje_entrante` · `registrar_respuesta` · `marcar_mensaje_enviado` · `estado_visita_contacto` | Solo servidor (webhook de WhatsApp, S6). El negocio sale del número que recibió el mensaje; `wa_message_id` único evita duplicados |
| `devolver_a_asistente` · `vacunas_por_recordar` · `marcar_recordatorio_enviado` | Recepción y gerencia (S6). El recordatorio de refuerzo sale una vez y solo con consentimiento de avisos vigente |
| `limitar_peticion` | Solo servidor; límite de peticiones por huella de IP (S3) |
| `registrar_evento_sesion(accion)` | `login`, `logout` o `mfa_verificado` en la auditoría (S1) |
| `acceso_bloqueado` · `registrar_intento_acceso` | Bloqueo de 15 minutos tras 3 fallos; solo las usa el servidor (S1) |

## Permisos (RLS)

RLS va activado en todas las tablas desde su creación. Ejemplo del patrón:

```sql
create function mi_negocio() returns uuid
language sql stable security definer set search_path = '' as $$
  select negocio_id from public.perfiles
  where id = (select auth.uid()) and activo
$$;

create function mi_rol() returns text
language sql stable security definer set search_path = '' as $$
  select rol from public.perfiles
  where id = (select auth.uid()) and activo
$$;

alter table citas enable row level security;

create policy citas_lectura on citas for select
  using (negocio_id = (select mi_negocio())
         and (select mi_rol()) in ('recepcion','peluquero','veterinario','gerencia'));

-- Sin políticas de insert, update ni delete: solo cambian mediante funciones
```

Como en GymOS, para los roles con dos pasos estas funciones deben devolver `null` si la sesión no completó el segundo factor (`aal2`).

- Las vistas públicas `web_*` exponen solo columnas elegidas, sin costos ni datos personales.
- El usuario `anon` no lee ninguna tabla directamente.
- Toda función `security definer` fija su `search_path` y revoca `execute` a `public`.

## Tareas programadas

| Cuándo | Qué hace |
|---|---|
| Cada minuto | `enviar-avisos` toma los avisos pendientes; `clave_unica` evita duplicados |
| Cada día, 03:00 | Respaldo cifrado con `pg_dump` fuera de Supabase |
| Cada día, 04:00 | Limpieza: vencimientos, direcciones IP y datos que ya cumplieron su plazo |

## Pruebas mínimas

- Dos operaciones simultáneas no rompen la regla principal.
- Un usuario de otro negocio no lee ni modifica nada.
- Cada rol accede solo a lo que indica la tabla de roles del README.
- Una función pública con token vencido o usado no devuelve datos.
