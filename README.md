# Lomito

Tema unisex del sistema para veterinarias con peluquería: **sitio público con reservas**, **tablero del día**, **carnet digital de la mascota** y **agente de WhatsApp**.

**Estado:** prototipo visual terminado · **S0 a S7 terminadas** · alcance: nivel 3, sistema con panel · **Actualizado:** 2026-12-25

> **Lomito es un tema, no otro sistema.** Esta arquitectura es la misma de [Trufa](https://github.com/anthony-le1/prototipo-trufa-veterinaria). El código se construye **en este repositorio** (decisión D-15); cómo se comparte con Trufa está por definir.

![Portada de Lomito](docs/portada.jpg)

**Stack:** Next.js (App Router) · TypeScript · Tailwind · shadcn/ui · Supabase (PostgreSQL, RLS, Auth, Storage, Realtime, Edge Functions) · Vercel

## Contenido

[Qué resuelve](#qué-resuelve) · [Pilares](#pilares) · [Diseño](#diseño) · [Arquitectura](#arquitectura) · [Tecnologías](#tecnologías) · [Módulos](#módulos) · [Roles](#roles) · [Modelo de datos](#modelo-de-datos) · [Seguridad](#seguridad-y-datos-personales) · [Costos](#ambientes-y-costos) · [Plan](#plan-de-construcción)

**En archivos aparte**

- [Base de datos](docs/BASE-DE-DATOS.md): tablas, reglas, permisos y funciones
- [Decisiones](docs/DECISIONES.md): qué se propone, por qué y qué falta preguntar
- [Seguridad](docs/SEGURIDAD.md): aislamiento, auditoría, respaldos e incidentes
- [Cumplimiento](docs/CUMPLIMIENTO.md): datos personales, obligaciones y lista previa a la primera venta
- [IA](docs/IA.md): qué puede hacer un modelo, qué no y qué exige activarlo
- [Contrato, borrador](docs/legal/CONTRATO-BORRADOR.md): para revisar con un abogado
- [CLAUDE.md](CLAUDE.md): reglas para trabajar en este repositorio
- [Prototipo](docs/PROTOTIPO.md): cómo abrirlo, manual de uso y créditos

**Alcance sin definir.** Puede venderse como página web, como web con agente de WhatsApp o como sistema con panel. Este README describe el alcance completo; los [niveles](docs/CUMPLIMIENTO.md) indican qué cambia.

## Qué resuelve

Las citas se anotan en papel, el dueño llama para saber si su mascota está lista y nadie recuerda qué vacuna toca.

**La regla que no se puede romper:** un peluquero o veterinario no atiende dos mascotas a la vez, y la duración depende del tamaño y del servicio.

## Pilares

1. **La duración es real.** Un baño de perro grande no ocupa lo mismo que uno pequeño.
2. **El dueño no tiene que llamar.** El tablero le avisa cuando su mascota está lista.
3. **Un solo sistema, dos diseños.** Lomito y [Trufa](https://github.com/anthony-le1/prototipo-trufa-veterinaria) comparten datos y funciones. El sistema se construye aquí; falta definir cómo lo reutiliza Trufa.
4. **Listo para más de un cliente.** Toda tabla de negocio lleva `negocio_id`. Aunque se empiece con una sola peluquería, queda listo para vender el mismo sistema a otra.
5. **Nada se borra.** Los registros se desactivan o se anulan con motivo. La excepción es el derecho de eliminación de datos personales, que se anonimizan.

## Diseño

> El prototipo es la referencia visual. Esta sección describe cómo es hoy y se actualiza cuando algo cambie. Si no coinciden, manda lo que diga el [registro de cambios](#registro-de-cambios-de-diseño); si el cambio no está anotado, manda el prototipo.

![Animación de la portada de Lomito](docs/pantallas/animacion.gif)

El GIF va a 5 cuadros por segundo para que pese poco; en el prototipo el movimiento es fluido.

**Estilo:** Bento cálido, unisex. El mismo sistema que Trufa con otra personalidad: celeste, durazno y lila, sin rosa. Tobi llega con lodo y se lo baña con el dedo.

**Frase de portada:** Que se ensucie tranquilo.

### Color

![Paleta de Lomito](docs/pantallas/paleta.svg)

| Nombre | Valor | Dónde se usa |
|---|---|---|
| `fondo` | `#F7F6F2` | Fondo general |
| `crema` | `#F4F2EC` | Fondo de la portada |
| `tinta` | `#22313F` | Azul tinta: texto, botones y bloque oscuro |
| `tinta-2` | `#34485B` | Azul medio para capas sobre el oscuro |
| `tinta-suave` | `#54626F` | Texto secundario |
| `celeste` | `#A9D3E6` | Forma grande de la portada |
| `lila` | `#DEDAF0` | Bloques claros y pestaña bajo el cursor |
| `gris` | `#E8E6E1` | Bloques neutros y columnas del tablero |
| `durazno` | `#F3B68F` | Entrada y detalles |
| `durazno-claro` | `#FAD4B8` | Forma pequeña de la portada |
| `azul-cursor` | `#2C6E8F` | Botón bajo el cursor |
| `blanco` | `#FFFFFF` | Tarjetas y texto sobre la tinta |
| `borde-control` | `#76858F` | Bordes de fichas y campos |

Contraste calculado con la fórmula de WCAG 2.2:

| Uso | Colores | Contraste | Resultado |
|---|---|---|---|
| Texto | `#22313F` sobre `#F7F6F2` | 12,2:1 | Cumple para texto |
| Texto secundario | `#54626F` sobre `#F7F6F2` | 5,7:1 | Cumple para texto |
| Botón principal | `#FFFFFF` sobre `#22313F` | 13,2:1 | Cumple para texto |
| Borde de control | `#76858F` sobre `#F7F6F2` | 3,5:1 | Cumple para controles |

### Tipografía

| Uso | Familia | Peso | Medida |
|---|---|---|---|
| Título de portada y logotipo | Gabarito | 900 | `clamp(3rem, 7vw, 7rem)`, interlineado 0.92, espaciado −0.035em |
| Títulos de bloque | Gabarito | 500 y 600 | Espaciado −0.03em, interlineado 1.02 |
| Texto | Figtree | 400 a 600 | `1rem`, interlineado 1.5 |

En el sistema se cargan con `next/font`, sin pedirlas a Google desde el navegador.

### Formas y espacios

| Elemento | Valor |
|---|---|
| Radio de bloques | 26 px; 22 px en celular |
| Botones | Píldora de 52 a 56 px de alto |
| Separación entre bloques | 12 px |
| Ancho máximo | 1440 px |
| Cabecera | 72 px, sobre la portada |
| Bordes | Casi no se usan: los bloques se separan por color |
| Cortes de pantalla | 1080, 860, 640 y 520 px |

### Portada

Al revés que Trufa: Tobi a la izquierda sobre un círculo celeste y texto a la derecha. Un botón invita a frotarlo. Borde de espuma abajo y burbujas alrededor.

### Pantallas

| | |
|---|---|
| ![Inicio de Lomito](docs/pantallas/02-inicio.jpg)<br/>**Inicio.** Reserva, estado en vivo, comparador y accesos | ![Peluquería de Lomito](docs/pantallas/03-pelu.jpg)<br/>**Peluquería.** Elige corte, tamaño, pelaje y extras; el precio se calcula |
| ![Carnet de Lomito](docs/pantallas/04-carnet.jpg)<br/>**Carnet.** Vacunas, peso y visitas | ![Equipo de Lomito](docs/pantallas/05-equipo.jpg)<br/>**Equipo.** Tablero del día y avisos por WhatsApp |

### Componentes

| Componente | Cómo es |
|---|---|
| **Pestañas** | Píldoras; la activa va rellena con la tinta de la marca |
| **Bloque** | Rectángulo redondeado con un solo tema; foto completa o color plano |
| **Opciones** | Fichas de servicio, tamaño y hora: borde fino, relleno al elegir |
| **Tarjeta de corte** | Foto alta con nombre y descripción sobre degradado; marca de selección arriba |
| **Comparador** | Antes y después con tirador central; se arrastra o se usa con el teclado |
| **Barra de avance** | Cinco tramos que muestran en qué etapa está la mascota |
| **Tablero** | Cinco columnas; cada tarjeta tiene un solo botón con el siguiente paso |

### Movimiento

| Qué se mueve | Cuándo | Cómo | Técnica |
|---|---|---|---|
| **Entrada** | Al abrir | 3,85 s: huellas de lodo y «¿Otra vez en el lodo?», que se limpian con espuma; se puede saltar | CSS · `js/app.js` |
| **Baño de Tobi** | Al frotar | El lodo sale por donde pasa el cursor o el dedo, con espuma; al limpiarse más de la mitad, se sacude y queda feliz | WebGL · `js/mascota-animada.js` |
| **Baño automático** | A los 9 s, si nadie lo toca | Se limpia solo; un botón lo ensucia otra vez | WebGL |
| **Tobi** | Siempre | Mueve cola y orejas, parpadea, saca la lengua y sigue el cursor | WebGL sobre una sola foto |
| **Burbujas y formas** | Siempre | Burbujas que revientan al tocarlas; formas en ciclos de 11, 13 y 17 s | CSS + JS |
| **Cambio de sección** | Al navegar | Sube 12 px y aparece en 0,55 s | CSS |

- **Curva:** `cubic-bezier(.22, 1, .36, 1)`: arranca rápido y frena suave.
- **Movimiento reducido:** sin entrada; Tobi queda en su foto y el botón lo limpia sin animación.
- **Rendimiento:** la animación de la portada se detiene cuando sale de la pantalla.

### Agente de WhatsApp

| | |
|---|---|
| ![Lomito en celular](docs/pantallas/celular-portada.jpg) | ![Agente de WhatsApp de Lomito en celular](docs/pantallas/celular-whatsapp.jpg) |

- **Posición:** abajo a la derecha. No oscurece ni tapa la página; el mismo botón abre y cierra.
- **Botón:** círculo de 54 px, verde `#25D366`.
- **Ventana:** 304 × 448 px como máximo, radio de 18 px; en celular, 276 px de ancho.
- **Verde de WhatsApp** `#008069` en la cabecera y en los mensajes de la persona, con texto blanco.
- **Colores de la marca** en el resto: fondo `#FFFFFF`, texto `#22313F`, mensajes del agente `#EAF1F5` y avisos urgentes `#B4532A`.
- **Contenido:** menú con opciones y chat con respuestas por palabras clave.

### Celular y accesibilidad

- Se usa completo en celular: las columnas se apilan y los botones conservan su tamaño.
- Todo se maneja con teclado, con foco visible.
- Ningún estado depende solo del color: lleva texto o glifo.
- Las animaciones decorativas no se anuncian a los lectores de pantalla.

### Cómo pasa el diseño al sistema

Estos son los valores del prototipo con los nombres que usa shadcn/ui. Van en `src/app/globals.css`:

```css
:root {
  --background: #F7F6F2;
  --foreground: #22313F;
  --card: #FFFFFF;
  --card-foreground: #22313F;
  --popover: #FFFFFF;
  --popover-foreground: #22313F;
  --primary: #22313F;
  --primary-foreground: #FFFFFF;
  --secondary: #DEDAF0;
  --secondary-foreground: #22313F;
  --muted: #E8E6E1;
  --muted-foreground: #54626F;
  --accent: #DEDAF0;
  --accent-foreground: #22313F;
  --border: rgba(34, 49, 63, 0.15);
  --input: #76858F;
  --ring: #22313F;
  --radius: 26px;

  /* propios de la marca */
  --marca-crema: #F4F2EC;
  --marca-tinta-2: #34485B;
  --marca-celeste: #A9D3E6;
  --marca-durazno: #F3B68F;
  --marca-durazno-claro: #FAD4B8;
  --marca-azul-cursor: #2C6E8F;
}
```

- Cada componente usa estas variables; ningún color se escribe suelto. Así, cambiar un tono es cambiar una línea.
- Las animaciones en Canvas o WebGL se reutilizan como componentes de cliente que cargan después del texto. No hace falta otra librería.
- El panel no lleva animaciones de portada: ahí importa trabajar rápido.

### Qué se mantiene y qué puede cambiar

**Se mantiene**
- Paleta unisex, sin rosa.
- Frotar a Tobi para bañarlo: es la firma de este diseño.
- **El antes y el después siempre son del mismo perro.**
- Composición invertida respecto a Trufa, para que no parezcan la misma página.

**Puede cambiar**
- Fotos, textos, precios y datos de ejemplo: hoy son ficticios.
- Nombre, logotipo y color de acento, cuando exista una marca real.
- Orden de las secciones y cantidad de módulos visibles, según lo que contrate el cliente.
- La posición de los bloques en Inicio, si las pruebas con usuarios lo piden.

### Registro de cambios de diseño

Cada cambio se anota aquí, con su captura actualizada en `docs/pantallas/`.

| Fecha | Cambio | Motivo |
|---|---|---|
| 2026-12-24 | Se documenta el diseño del prototipo | Punto de partida |
| 2026-12-24 | Portada en tableta: [dos columnas en horizontal](docs/pantallas/tableta.jpg) y Tobi más abajo en vertical | En tableta, los botones de la portada quedaban sobre el perro |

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
| Estilos | Tailwind CSS + shadcn/ui | Los valores del [diseño](#cómo-pasa-el-diseño-al-sistema) pasan a variables del tema |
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

**Inteligencia artificial:** apagada por defecto. Se activa por escrito, después de evaluar riesgos.

El detalle está en [Seguridad](docs/SEGURIDAD.md), [Cumplimiento](docs/CUMPLIMIENTO.md) e [IA](docs/IA.md). Es una guía técnica, no asesoría legal.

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

El prototipo está en `docs/prototipo/` y queda como guía visual, igual que en GymOS.

## Plan de construcción

| Fase | Entrega | Se da por terminada cuando |
|---|---|---|
| S0 · Cimientos · **terminada** | Next.js, Supabase local, migración base, CI y cabeceras de seguridad | El proyecto compila y las políticas RLS pasan sus pruebas |
| S1 · Acceso · **terminada** | Login, dos pasos, roles, invitación de usuarios y auditoría | Un rol sin permiso no entra ni por la API |
| S2 · Sitio y servicios · **terminada** | Servicios, precios por tamaño y horario | El precio de la web sale del panel |
| S3 · Agenda y mascotas · **terminada** | Duración calculada, reserva en línea | Dos reservas del mismo turno: solo entra una |
| S4 · Tablero del día · **terminada** | Etapas en vivo y aviso de lista | El aviso se envía una sola vez |
| S5 · Carnet y vacunas · **terminada** | Enlace seguro, peso y visitas | Un enlace revocado deja de abrir |
| S6 · WhatsApp y recordatorios · **terminada** | Agente, vacunas y emergencias | Una emergencia llega a una persona |
| S7 · Cierre · **terminada, con pendientes** | Pruebas completas, respaldo y manuales (hecho); OWASP ZAP y auditoría de accesibilidad con lector de pantalla (pendientes) | Restaurar un respaldo funciona (probado el 2026-12-25) |

**La S0 a la S7 terminaron el 2026-12-24 (el prototipo comercial está completo).** Lo que falta para producción está en [Operación](docs/OPERACION.md): Turnstile, SMTP propio, pantalla para reiniciar el segundo paso y revisión legal. Las decisiones D-17 a D-22 siguen como propuesta: revísalas en [Decisiones](docs/DECISIONES.md). Hasta que haya contrato, solo se usan datos ficticios.

**Fuera de la versión 1:** facturación electrónica, pagos en línea y aplicación móvil nativa.

## Desarrollo

Requiere Node 24 y Docker en marcha.

```bash
npm ci
npx supabase start -x imgproxy,logflare,vector,studio,edge-runtime,supavisor
cp .env.example .env.local   # completa la clave con `npx supabase status -o env`
npm run dev                  # http://localhost:3000
```

| Comando | Qué hace |
|---|---|
| `npm run check` | Lint, formato, tipos, pruebas y build, lo mismo que la integración continua |
| `npm run test:db` | Pruebas de permisos y reglas en PostgreSQL (pgTAP) |
| `npm run test:acceso` | Recorre login, segundo paso, invitación por correo y auditoría contra la base local |
| `npx supabase db reset` | Recrea la base local con las migraciones y el seed ficticio |

### Usuarios de prueba (solo local)

Tras `npx supabase db reset` existen `gerencia@lomito.test`, `recepcion@lomito.test` y `peluquero@lomito.test`, todos con la contraseña `Lomito-Demo-2026`. Gerencia configura su aplicación de códigos en el primer ingreso. Los correos de invitación llegan a Mailpit, en `http://127.0.0.1:54324`. Si invitas a alguien, el enlace del correo apunta a `http://localhost:3000`.

## Ver el prototipo

```bash
cd docs/prototipo
python -m http.server 8000
```

Abre `http://localhost:8000`. El manual de uso está en [Prototipo](docs/PROTOTIPO.md).

---

Proyecto privado de Anthony L.
