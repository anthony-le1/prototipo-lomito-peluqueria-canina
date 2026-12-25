# Decisiones de Lomito

Anthony aprobó D-01 a D-14 el 2026-12-24. Una decisión nueva entra como «Propuesta» hasta que la confirme; entonces pasa a «Aprobada» con su fecha. Vuelve al [README](../README.md).

| # | Decisión | Motivo | Estado |
|---|---|---|---|
| D-01 | Next.js + TypeScript para el sitio y el panel | Es el stack de GymOS: SEO, vista previa al compartir y un solo lenguaje | Aprobada · 2026-12-24 |
| D-02 | Supabase sin backend propio | Autenticación, permisos, archivos y funciones en un mismo servicio | Aprobada · 2026-12-24 |
| D-03 | `negocio_id` en todas las tablas desde el inicio | Añadirlo después obliga a migrar todo | Aprobada · 2026-12-24 |
| D-04 | Las reglas críticas viven en PostgreSQL | Una validación solo en pantalla se puede saltar | Aprobada · 2026-12-24 |
| D-05 | Agente de WhatsApp con menú y palabras clave | Predecible y de bajo costo; la IA se evalúa después | Aprobada · 2026-12-24 |
| D-06 | Desarrollo en local; nube solo al mostrar o vender | El plan gratuito de Supabase permite 2 proyectos activos | Aprobada · 2026-12-24 |
| D-07 | Lomito y Trufa comparten un solo código | Son el mismo negocio con otro diseño; mantener dos sistemas duplicaría cada arreglo | Aprobada · 2026-12-24 · falta definir cómo se comparte (ver D-15) |
| D-08 | ~~El sistema se construye en el repositorio de Trufa~~ | Reemplazada por D-15 | Reemplazada · 2026-12-24 |
| D-09 | La IA queda apagada; se activa por escrito y con evaluación de impacto | Lo exige la norma ecuatoriana de IA de 2026 | Aprobada · 2026-12-24 |
| D-10 | El modelo propone y el servidor ejecuta | Un mensaje malicioso no puede cambiar permisos ni datos | Aprobada · 2026-12-24 |
| D-11 | Respaldo cifrado de 30 días fuera de Supabase | Las copias de Supabase no incluyen los archivos | Aprobada · 2026-12-24 |
| D-12 | La gran escala se calcula antes de aceptar datos reales | Puede obligar a tener delegado y auditoría | Aprobada · 2026-12-24 |
| D-13 | Si hay panel, el negocio es responsable y la empresa de Anthony, encargada | Cada parte sabe qué debe cumplir | Aprobada · 2026-12-24 |
| D-14 | Vender por niveles: web, web con agente o sistema con panel | No todos los clientes necesitan el panel; el contrato y las obligaciones cambian con cada nivel | Aprobada · 2026-12-24 |
| D-15 | El sistema se construye en este repositorio y el prototipo pasa a `docs/prototipo/` | Anthony lo pidió el 2026-12-24 al empezar la S0. Cómo se comparte código con Trufa queda por definir | Aprobada · 2026-12-24 |
| D-16 | Se construye el nivel 3 (sistema con panel), empezando por la S0 | Es el alcance que describe el plan S0 a S7; los niveles 1 y 2 se pueden recortar de él | Aprobada · 2026-12-24 |
| D-17 | El sitio se genera en cada visita (sin caché de páginas) mientras el CSP use nonce | El nonce debe cambiar en cada petición; `cacheComponents` queda apagado. Se puede revisar si el rendimiento lo pide | Propuesta |
| D-18 | Ninguna tabla es accesible por la API sin un GRANT explícito (`auto_expose_new_tables: false`) | Refuerza que `anon` no lea tablas y que RLS no sea la única barrera | Propuesta |

## Preguntas para el primer cliente

Las respuestas pueden cambiar tablas o fases, así que conviene tenerlas antes de la S2.

- [ ] ¿Cuántos peluqueros y veterinarios atienden a la vez?
- [ ] ¿Qué duración real tiene cada servicio según tamaño y pelaje?
- [ ] ¿Atienden urgencias 24 horas? El prototipo lo anuncia y hay que confirmarlo.
- [ ] ¿Atienden gatos u otras especies?
- [ ] ¿Quién aprueba los textos de emergencia del agente?

### D-19 · Las reservas web pasan por el servidor, no por el navegador

**Propuesta.** El navegador nunca llama a la base para reservar: una Server Action valida, limita por IP (5 reservas cada 10 minutos) y llama a `reservar_turno_web` con la clave de servidor. La base decide el precio, la duración y el profesional. Si dos personas piden el mismo turno, la restricción de exclusión deja entrar solo a una. Falta el control anti-bots (Turnstile), que se agrega al contratar al proveedor.

### D-20 · Tablero con actualización cada 15 segundos y avisos manuales

**Propuesta.** El tablero se refresca solo (consulta cada 15 s con la sesión de la persona, así RLS siempre aplica) en lugar de Realtime; basta para un local pequeño y evita otra pieza. Los avisos «lista» quedan en una cola y recepción los envía con un enlace de WhatsApp y los marca; no hay proveedor de mensajería hasta la S6. Cambiar a Realtime o a envío automático no altera las tablas.

### D-21 · Carnet por enlace secreto con hash, vencimiento y revocación

**Propuesta.** El dueño abre el carnet con un enlace sin cuenta. El token (24 bytes aleatorios) se muestra una sola vez al crearlo; la base guarda su hash, una fecha de vencimiento (1 a 90 días, 30 por defecto) y puede revocarse. La página no se indexa ni envía Referer, limita 20 intentos por minuto y por IP, y no muestra nombre ni celular del dueño. Las alergias de la mascota sí aparecen: confirmar con la peluquería.

### D-22 · El agente de WhatsApp es un menú de reglas y no da consejos médicos

**Propuesta.** El agente de la S6 no usa IA (sigue apagada, regla 7): reconoce palabras clave y contesta con precios, horario y estado de la visita sacados de la base. Una emergencia, un reclamo, un pedido de persona o algo que no entiende pasa la conversación a una persona y el asistente deja de responder hasta que recepción la devuelva. **Cambia el prototipo:** sus respuestas de emergencia daban indicaciones médicas (no provocar el vómito, presionar la herida); el sistema real no las da. El webhook exige la firma HMAC de Meta; sin `WHATSAPP_TOKEN` las respuestas quedan «por enviar» y recepción puede contestar desde WhatsApp.

## Pendientes generales

- [ ] Confirmar o reemplazar las fotos del prototipo sin licencia comprobada.
- [ ] Definir el nombre comercial y revisar que no esté registrado.
- [ ] Contrato y anticipo antes de cargar datos reales.
