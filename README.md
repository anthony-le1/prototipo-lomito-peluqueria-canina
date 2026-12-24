# Lomito

Tema unisex del sistema para veterinarias con peluquería: **sitio público con reservas**, **tablero del día**, **carnet digital de la mascota** y **agente de WhatsApp**.

**Estado:** prototipo visual terminado · sistema en diseño, todavía sin construir · **Actualizado:** 2026-12-24

> **Lomito es un tema, no otro sistema.** Esta arquitectura es la misma de [Trufa](https://github.com/anthony-le1/prototipo-trufa-veterinaria), donde se construye el código. Si algo cambia allá, manda la versión de Trufa.

![Portada de Lomito](docs/portada.jpg)

**Stack:** Next.js (App Router) · TypeScript · Tailwind · shadcn/ui · Supabase (PostgreSQL, RLS, Auth, Storage, Realtime, Edge Functions) · Vercel

## Documentación

- [Base de datos](docs/BASE-DE-DATOS.md): tablas, reglas, permisos y funciones
- [Decisiones](docs/DECISIONES.md): qué se propone, por qué y qué falta preguntar
- [Prototipo](docs/PROTOTIPO.md): cómo abrirlo, manual de uso y créditos

## Qué resuelve

Las citas se anotan en papel, el dueño llama para saber si su mascota está lista y nadie recuerda qué vacuna toca.

**La regla que no se puede romper:** un peluquero o veterinario no atiende dos mascotas a la vez, y la duración depende del tamaño y del servicio.

## Pilares

1. **La duración es real.** Un baño de perro grande no ocupa lo mismo que uno pequeño.
2. **El dueño no tiene que llamar.** El tablero le avisa cuando su mascota está lista.
3. **Un solo sistema, dos diseños.** Lomito y [Trufa](https://github.com/anthony-le1/prototipo-trufa-veterinaria) comparten datos y funciones. El sistema se construye en el repositorio de Trufa y aquí vive el diseño de Lomito.
4. **Listo para más de un cliente.** Toda tabla de negocio lleva `negocio_id`. Aunque se empiece con una sola peluquería, queda listo para vender el mismo sistema a otra.
5. **Nada se borra.** Los registros se desactivan o se anulan con motivo. La excepción es el derecho de eliminación de datos personales, que se anonimizan.

## Arquitectura

```mermaid
flowchart LR
  subgraph Personas
    P0["Dueño de la mascota"]
    U0["Recepción"]
    U1["Peluquero"]
    U2["Veterinario"]
    U3["Gerencia"]
    W["Usuario de WhatsApp"]
  end
  subgraph Vercel["Vercel · Next.js"]
    SITIO["Sitio público<br/>Server Components"]
    PROXY["proxy.ts<br/>sesión y CSP"]
    PANEL["Panel privado<br/>TanStack Query"]
  end
  subgraph Supabase
    AUTH["Auth<br/>sesión y dos pasos"]
    DB[("PostgreSQL<br/>RLS, vistas web_*, funciones")]
    ST["Storage"]
    RTM["Realtime"]
    EFC["Edge Function<br/>solicitudes-web"]
    EFW["Edge Function<br/>whatsapp-webhook"]
    EFN["Edge Function<br/>enviar-avisos"]
    CRON["pg_cron"]
  end
  subgraph Terceros
    META["WhatsApp Cloud API"]
    RES["Resend"]
    TS["Turnstile"]
  end
  P0 --> SITIO
  U0 --> PROXY
  U1 --> PROXY
  U2 --> PROXY
  U3 --> PROXY
  W --> META --> EFW --> DB
  EFW --> META
  SITIO -->|solo vistas web_*| DB
  SITIO --> EFC --> DB
  EFC -->|verifica| TS
  PROXY --> PANEL
  PANEL --> AUTH
  PANEL -->|RLS y funciones| DB
  PANEL --> ST
  DB --> RTM --> PANEL
  CRON --> EFN
  DB --> EFN
  EFN --> META
  EFN --> RES
```

### Cómo se conecta cada pieza

| De | A | Por dónde | Protección |
|---|---|---|---|
| Sitio público | PostgreSQL | Vistas `web_*`, solo lectura | Sin costos ni datos personales |
| Sitio público | Edge Function `solicitudes-web` | Server Action: reservas, contactos y enlaces seguros | Turnstile, límite por IP y tokens que vencen |
| Panel | PostgreSQL | `supabase-js` con la sesión del usuario | RLS por negocio y por rol |
| Panel | Funciones SQL | `rpc()` | Validan rol, reglas y dejan auditoría |
| PostgreSQL | Panel | Realtime | Respeta las mismas políticas RLS |
| WhatsApp | Edge Function `whatsapp-webhook` | Webhook de Meta | Firma HMAC verificada |
| PostgreSQL | Edge Function `enviar-avisos` | Cola en tabla y `pg_cron` | Secreto en Vault; un aviso no se envía dos veces |
| GitHub | Vercel y Supabase | Integración continua | Migraciones versionadas; nada a mano en producción |

El tablero del día usa **Supabase Realtime** para que recepción vea avanzar cada mascota.

### Flujo principal

```mermaid
sequenceDiagram
  actor A as Recepción
  participant N as Next.js
  participant B as PostgreSQL
  participant E as enviar-avisos
  participant C as WhatsApp o correo
  A->>N: mueve la mascota a «lista»
  N->>N: valida los datos con Zod
  N->>B: avanzar_visita()
  B->>B: revisa permisos y reglas
  alt No cumple la regla
    B-->>N: error controlado
    N-->>A: explica qué pasó y ofrece otra opción
  else Todo correcto
    B-->>N: resultado
    Note over B: guarda y audita
    B->>E: aviso pendiente en la cola
    E->>C: envía una sola vez
  end
  Note over A,C: se encola un solo aviso · el dueño recibe «ya puedes recogerla»
```

## Tecnologías

| Necesidad | Herramienta | Por qué |
|---|---|---|
| Sitio y panel | Next.js + TypeScript | Un solo lenguaje, buen SEO y vista previa al compartir por WhatsApp |
| Estilos | Tailwind CSS + shadcn/ui | Los colores del prototipo pasan a variables del tema |
| Datos en el panel | supabase-js + TanStack Query | Caché, reintentos y estados de carga |
| Formularios | React Hook Form + Zod | La misma validación en el navegador y en el servidor |
| Base de datos | PostgreSQL en Supabase | Permisos por fila y restricciones que impiden cruces |
| Archivos | Supabase Storage | Buckets públicos y privados con enlaces temporales |
| Tareas | pg_cron + Edge Functions | Avisos y limpieza sin un servidor propio |
| Correo | Resend | Avisos y recuperación de contraseña |
| WhatsApp | WhatsApp Business Cloud API | Canal oficial; menú y palabras clave, sin IA al inicio |
| Pruebas | Node test, pgTAP y Playwright | Cálculos, permisos y flujos completos |

Se usan las mismas versiones mayores que GymOS para compartir código y no mantener dos formas de hacer lo mismo.

### Qué se reutiliza de GymOS

- Migración base: perfiles, permisos por rol, auditoría, consentimientos y límites de peticiones.
- `src/proxy.ts`: sesión, cabeceras y CSP con nonce.
- Acceso: bloqueo tras 3 intentos, dos pasos (TOTP) y recuperación de contraseña.
- Formulario de contacto con Turnstile y consentimiento.
- Agente de WhatsApp: `supabase/functions/_shared/agente.ts` y el webhook con firma verificada.
- Integración continua: lint, formato, tipos, build y auditoría de dependencias.

## Módulos

| Módulo | Qué hace | Fase |
|---|---|---|
| Reserva de baño, corte y consulta | Duración según tamaño, pelaje y extras | MVP |
| Mascotas y dueños | Ficha, alergias y notas de manejo | MVP |
| Tablero del día | Recibida, en baño, secado, corte y lista | MVP |
| Aviso «ya está lista» | WhatsApp o correo al terminar | MVP |
| Carnet digital | Vacunas, peso y visitas, con enlace | MVP |
| Consulta veterinaria | Motivo, tratamiento y receta | Fase 2 |
| Recordatorio de vacunas y baño | Aviso antes de la fecha | Fase 2 |
| Antes y después | Fotos de la visita, con permiso | Fase 2 |
| Venta de productos | Inventario y caja, reutilizados de GymOS | Futuro |

## Roles

| Rol | Alcance |
|---|---|
| **Dueño de la mascota** | Reserva sin cuenta y ve el carnet con un enlace seguro. |
| **Recepción** | Agenda, mascotas, avisos y cobro. |
| **Peluquero** | Sus turnos del día y las notas de manejo. |
| **Veterinario** | Consultas, vacunas, peso y recetas. |
| **Gerencia** | Servicios, precios, usuarios y reportes. |

## Modelo de datos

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

Las tablas comunes (perfiles, auditoría, consentimientos y conversaciones) y el detalle de campos están en [Base de datos](docs/BASE-DE-DATOS.md).

### Estados de `visitas`

```mermaid
stateDiagram-v2
  [*] --> recibida
  recibida --> bano
  bano --> secado
  secado --> corte
  secado --> lista : solo baño
  corte --> lista
  lista --> entregada : se avisa al dueño
  entregada --> [*]
```

## Seguridad y datos personales

**Acceso**
- Tres capas: `proxy.ts`, verificación en el servidor y RLS.
- Sin registro público: los usuarios entran por invitación. Bloqueo de 15 minutos tras 3 intentos y dos pasos para gerencia.
- Los secretos viven en Vercel y en Supabase, nunca en el repositorio ni en el navegador.

**Datos personales**
- Los datos de la mascota no son datos personales, pero los del dueño sí: el carnet compartido no muestra su celular ni su dirección.
- El enlace del carnet usa un token al azar, se puede revocar y en la base solo se guarda su hash.
- Las fotos del antes y después se publican solo con permiso del dueño.
- En emergencias, el agente deriva a una persona y **no da indicaciones médicas propias**: sus textos los debe aprobar un veterinario.
- Consentimiento separado por finalidad y sin marcar por defecto, según la Ley Orgánica de Protección de Datos Personales.

Esto es una guía técnica, no asesoría legal.

## Ambientes y costos

| Servicio | Al inicio | Con cliente |
|---|---|---|
| Vercel | Hobby, solo para demostraciones | Pro, porque Hobby no admite uso comercial |
| Supabase | Local con Docker; nube gratis para la demo | Pro, desde $25 al mes |
| Resend | Plan gratuito | Según volumen |
| WhatsApp | Número de prueba de Meta | Meta cobra por mensaje; lo paga la peluquería |
| Dominio | Subdominio de Vercel | A nombre de la peluquería |

- **Supabase gratis permite 2 proyectos activos por cuenta y pausa los que pasan una semana sin uso.** Por eso se desarrolla en local y solo se sube a la nube el que se va a mostrar o vender. [Precios](https://supabase.com/pricing)
- **Desde el 1 de octubre de 2026, Meta también cobra las respuestas dentro de la ventana de 24 horas.** El agente debe responder en pocos mensajes y hay que incluir ese costo en la propuesta. [Precios de WhatsApp](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)

Precios revisados el 2026-12-24; confírmalos antes de cotizar.

## Estructura prevista

```text
src/
  app/(sitio)/            Sitio público
  app/panel/(privado)/    Panel, una carpeta por módulo
  components/             Interfaz compartida
  lib/                    Validaciones, fechas, dinero y clientes de Supabase
  proxy.ts                Sesión y cabeceras
supabase/
  migrations/             Cambios de la base, versionados
  functions/              solicitudes-web · whatsapp-webhook · enviar-avisos
  tests/                  Pruebas de permisos y reglas
docs/                     Esta documentación
```

Hoy la raíz contiene el prototipo. En la S0 se mueve a `docs/prototipo/` y queda como guía visual, igual que en GymOS.

## Plan de construcción

| Fase | Entrega | Se da por terminada cuando |
|---|---|---|
| S0 · Cimientos | Next.js, Supabase local, migración base, CI y cabeceras de seguridad | El proyecto compila y las políticas RLS pasan sus pruebas |
| S1 · Acceso | Login, dos pasos, roles, invitación de usuarios y auditoría | Un rol sin permiso no entra ni por la API |
| S2 · Sitio y servicios | Servicios, precios por tamaño y horario | El precio de la web sale del panel |
| S3 · Agenda y mascotas | Duración calculada, reserva en línea | Dos reservas del mismo turno: solo entra una |
| S4 · Tablero del día | Etapas en vivo y aviso de lista | El aviso se envía una sola vez |
| S5 · Carnet y vacunas | Enlace seguro, peso y visitas | Un enlace revocado deja de abrir |
| S6 · WhatsApp y recordatorios | Agente, vacunas y emergencias | Una emergencia llega a una persona |
| S7 · Cierre | Pruebas completas, OWASP ZAP, accesibilidad, respaldo y manuales | Restaurar un respaldo funciona |

Las fechas se definen cuando un cliente confirme. Hasta entonces solo se usan datos ficticios.

**Fuera de la versión 1:** facturación electrónica, pagos en línea y aplicación móvil nativa.

## Ver el prototipo

```bash
python -m http.server 8000
```

Abre `http://localhost:8000`. El manual de uso está en [Prototipo](docs/PROTOTIPO.md).

---

Proyecto privado de Anthony L.
