# CLAUDE.md — Lomito

Instrucciones para cualquier IA o persona que trabaje en este repositorio. Léelas antes de empezar.

## Estado

Prototipo visual con datos ficticios. **La construcción del sistema no empieza hasta que Anthony lo pida.** El alcance tampoco está definido: puede ser solo la web, la web con agente o el sistema con panel (ver `docs/CUMPLIMIENTO.md`). No asumas el panel. No cargues datos reales de personas en este repositorio.

## Qué leer

| Si la tarea toca… | Lee antes |
|---|---|
| Diseño, colores o animaciones | `README.md`, sección Diseño |
| Base de datos | `docs/BASE-DE-DATOS.md` y `docs/SEGURIDAD.md` |
| Datos de personas, formularios o avisos | `docs/CUMPLIMIENTO.md` |
| El agente de WhatsApp o un modelo de IA | `docs/IA.md` |
| Una decisión ya tomada | `docs/DECISIONES.md` |

## Reglas que no se rompen

1. **Cada negocio ve solo lo suyo.** `negocio_id` y RLS en toda tabla. El valor sale de la sesión con `mi_negocio()`, nunca de un dato enviado por el navegador, el chat o un modelo.
2. **Secretos fuera del código, del navegador y de las tablas.** Se guardan en los secretos del servidor o en Supabase Vault.
3. **Nada de datos personales en `console.log`,** errores, analítica ni mensajes de commit. Se registran identificadores.
4. **La auditoría no se edita ni se borra.**
5. **No se agrega un dato personal nuevo** sin anotarlo en `docs/CUMPLIMIENTO.md` con su motivo y su plazo.
6. **No se agrega un proveedor, SDK o modelo** sin anotarlo en la tabla de proveedores.
7. **La IA está apagada por defecto.** No decide, no escribe SQL y no elige de qué negocio son los datos.
8. **No se afirma que el sistema «cumple la ley»** en textos comerciales. Eso lo confirma un abogado.

## Al terminar

- Cambio visual: actualiza la captura y el registro de cambios de diseño del README.
- Decisión nueva: anótala en `docs/DECISIONES.md`.
- Tabla nueva: agrega su política RLS y su prueba en el mismo cambio.
