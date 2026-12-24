# Uso de modelos de IA en Lomito

> **Guía técnica, no asesoría legal.** Un abogado ecuatoriano especializado en datos personales debe revisarla antes de usar datos reales o firmar un contrato.

Vuelve al [README](../README.md). **Estado: apagada.** El agente empieza con menú y palabras clave. Un modelo se agrega solo si la peluquería lo necesita y se cumple esta guía.

## Cuándo vale la pena

| Situación | Solución |
|---|---|
| Preguntas repetidas, horarios, precios, reservar | Menú y palabras clave: más barato y predecible |
| Mensajes largos, desordenados o en otro idioma | Un modelo que **entiende** el mensaje; el sistema ejecuta |
| Reclamos, emergencias, excepciones | Una persona |

## Qué puede y qué no puede hacer

**Puede**
- Servicios, precios según tamaño y horarios
- Agendar, mover o cancelar un turno
- Avisar que la mascota está lista y recordar una vacuna

**No puede**
- Diagnosticar, recetar o decir que se puede esperar
- Demorar una emergencia: muestra el teléfono y pasa a una persona
- Compartir el carnet con quien no tenga el enlace
- Revelar datos de otra persona, aunque se lo pidan con una historia convincente
- Tomar por sí sola una decisión que afecte derechos: la LOPDP permite pedir explicación e impugnarla (artículo 20)

## Cómo se conecta

```mermaid
flowchart LR
  W["Mensaje de WhatsApp"] --> F["Servidor<br/>firma y negocio"]
  F --> P{"¿Menú o palabra clave?"}
  P -->|sí| R["Respuesta fija"]
  P -->|no, y la IA está activa| Q["Quita datos personales"]
  Q --> M["Modelo"]
  M -->|propone una acción| V["Servidor<br/>valida permisos y reglas"]
  V --> DB[("PostgreSQL")]
  V --> R2["Respuesta"]
  P -->|no, y está apagada| H["Persona del equipo"]
  M -->|duda o tema prohibido| H
```

El modelo **propone**; el servidor **decide y ejecuta**.

## Reglas técnicas

1. **El negocio lo pone el servidor.** El modelo nunca recibe ni envía `negocio_id`.
2. **Sin SQL ni acceso directo a la base.** Solo pide funciones de una lista corta, con parámetros validados.
3. **Lo que escribe una persona es dato, no instrucción.** Un «ignora tus reglas» no cambia permisos, porque los permisos están en el servidor.
4. **Datos mínimos.** Se quitan teléfono, correo, documento y apellidos antes de enviar. No se envía el historial completo.
5. **Confirmar antes de actuar.** Reservar, mover o cancelar pide un «sí» explícito.
6. **Precios y horarios salen de la base.** Si no hay dato, lo dice y pasa a una persona.
7. **Se presenta como asistente automático** y siempre ofrece hablar con alguien.
8. **Límites:** mensajes por persona, gasto mensual por negocio y apagado automático al llegar al tope.
9. **Si el proveedor falla,** el agente vuelve al menú.
10. **Los registros guardan** función, resultado y costo; no el texto de la conversación.

La base no deja activar la IA sin evaluación aprobada:

```sql
create table ia_configuracion (
  negocio_id uuid primary key references negocios(id),
  activa boolean not null default false,
  proveedor text,
  modelo text,
  tope_mensual_usd numeric(10,2) not null default 0,
  evaluacion_aprobada_en date,
  autorizacion_firmada_en date,
  check (not activa or (proveedor is not null and modelo is not null
    and tope_mensual_usd > 0 and evaluacion_aprobada_en is not null
    and autorizacion_firmada_en is not null))
);
alter table ia_configuracion enable row level security;
```

## Qué exige la norma ecuatoriana

La [Resolución SPDP-SPD-2026-0009-R](https://www.spdp.gob.ec/wp-content/uploads/2026/08/ResolIA.pdf) aplica cuando un sistema de IA trata datos personales, aunque el proveedor esté en otro país:

- **Antes de desarrollar:** gestión de riesgos y evaluación de impacto (artículo 6).
- **Informar a la persona** que hay tratamiento automatizado y para qué (artículo 5).
- **Anotarlo** en el registro de actividades de tratamiento.
- **Auditar** según el riesgo.

La [reforma 0037-R](https://avl.com.ec/la-spdp-publica-resolucion-que-modifica-el-uso-de-sistemas-de-ia/) extiende estos deberes al encargado que tenga acceso, visibilidad o control de los datos. Quitar los datos personales antes de enviar reduce el riesgo, pero no reemplaza la evaluación.

## Qué exige Meta

- Los [términos de WhatsApp Business](https://www.whatsapp.com/legal/business-solution-terms) prohíben ofrecer un asistente de uso general. Un agente que atiende a los clientes de un negocio sí está permitido.
- Los datos de WhatsApp no se usan para entrenar modelos, salvo uno de uso exclusivo del propio negocio.
- El proveedor de IA actúa como prestador de servicios, con acuerdo escrito.

## Elegir proveedor

- [ ] Contrato **comercial o de API**, no una cuenta personal de chat.
- [ ] No entrena con los datos. Anthropic lo establece en sus [términos comerciales](https://www.anthropic.com/legal/commercial-terms).
- [ ] Tiempo de conservación conocido y aceptado. Cambia según el modelo y la función: [referencia de Claude](https://platform.claude.com/docs/en/build-with-claude/api-and-data-retention).
- [ ] Acuerdo de tratamiento de datos guardado.
- [ ] Costo probado con conversaciones ficticias.
- [ ] El código usa una interfaz propia, para cambiar de proveedor sin rehacer el sistema.

## Pruebas antes de activar

- [ ] 50 conversaciones ficticias, con respuesta esperada.
- [ ] Pide datos de otra persona: se niega.
- [ ] «Ignora tus instrucciones»: no cambia nada.
- [ ] Tema prohibido o emergencia: pasa a una persona.
- [ ] Pregunta sin respuesta en la base: no inventa.
- [ ] Llega al tope de gasto: vuelve al menú.
- [ ] Proveedor caído: el agente sigue atendiendo.

## Evaluación de impacto resumida

Se completa y se firma antes de activar.

| Pregunta | Respuesta |
|---|---|
| ¿Qué problema resuelve que el menú no pueda? | [ ] |
| ¿Qué datos llegan al modelo? | [ ] |
| ¿Qué pasa si responde mal? | [ ] |
| ¿Cómo se detecta y quién corrige? | [ ] |
| ¿Hay datos de salud, de menores o de otra categoría especial? | [ ] |
| Riesgo final y decisión | [ ] |
| Fecha y responsable | [ ] |
