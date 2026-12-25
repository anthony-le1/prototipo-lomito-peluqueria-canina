# Contrato de servicio y anexo de datos de Lomito

> **BORRADOR. No firmar.** Plantilla v0.1 del 2026-12-24, preparada para que un abogado ecuatoriano la revise y complete. No es asesoría legal.

Vuelve a [Cumplimiento](../CUMPLIMIENTO.md). Los campos `[ ]` se completan con cada cliente. La misma plantilla v0.1 sirve para los demás productos; cambian los anexos A y B.

**Entre** [razón social del proveedor], RUC [ ], en adelante **el Proveedor**, y [razón social del cliente], RUC [ ], en adelante **el Cliente**.

**Qué partes usar:** nivel 1, solo la Parte 1, cambiando el uso por suscripción por la entrega del sitio; nivel 2, la Parte 1 y, si hay acceso o alojamiento de datos, la Parte 2; nivel 3, completo. Los niveles están en [Cumplimiento](../CUMPLIMIENTO.md).

## Parte 1. Servicio

**1. Objeto.** El Proveedor permite al Cliente usar Lomito por internet, con los módulos y límites de la propuesta comercial [número y fecha]. El uso es temporal, no exclusivo e intransferible.

**2. Propiedad.** El software y su diseño son del Proveedor. Los datos, la marca y las fotos que cargue el Cliente son del Cliente.

**3. Lo que incluye.** Alojamiento, copias de seguridad, correcciones y soporte por [canal] en [horario]. El mantenimiento programado se avisa con [48] horas.

**4. Precio.** [Valor] más IVA, por [mes]. Los consumos de WhatsApp y de IA se cobran según [la propuesta], con un tope aceptado por el Cliente. Por falta de pago se avisa y se dan [15] días antes de suspender. **La suspensión no borra datos ni impide pedir una copia.**

**5. Obligaciones del Cliente.** Usar datos obtenidos legalmente, dar un usuario a cada persona, cuidar las contraseñas, retirar accesos de quien ya no trabaja y cumplir las políticas de Meta.

**6. Servicios de terceros.** El Proveedor no controla las caídas o bloqueos de Meta, internet u otros proveedores, pero sí avisa, da soporte y aplica las medidas que estén a su alcance.

**7. Responsabilidad.** Salvo lo dicho abajo, la responsabilidad total del Proveedor se limita a lo pagado por el Cliente en los últimos [3] meses, y no incluye lucro cesante.
Este límite **no se aplica** a dolo, culpa grave, derechos de las personas titulares de los datos, sanciones por incumplimientos propios ni a lo que la ley no permita limitar.

**8. Confidencialidad.** Cada parte protege la información de la otra durante el contrato y [3] años después. El secreto sobre datos personales no vence.

**9. Duración y salida.** Dura [12] meses, renovables por acuerdo. Cualquiera puede terminarlo con [30] días de aviso, o de inmediato por incumplimiento grave no corregido en [15] días.

**10. Ley y conflictos.** Ley ecuatoriana; [mediación, y luego jueces o arbitraje en Quito].

## Parte 2. Encargo del tratamiento de datos

**11. Papeles.** El Cliente es **responsable** y el Proveedor es **encargado**, según el artículo 34 de la LOPDP y el 41 de su reglamento.

**12. Instrucciones.** El Proveedor trata los datos solo para prestar el servicio y según instrucciones escritas del Cliente. Si una instrucción parece ilegal, lo avisa. No vende, cede ni usa los datos para fines propios, tampoco para entrenar modelos.

**13. Información y consentimiento.** El Cliente informa a las personas y obtiene los permisos necesarios. El Proveedor le da las herramientas para registrarlos y para atender las bajas.

**14. Seguridad.** El Proveedor aplica las medidas del anexo D y exige confidencialidad a su equipo.

**15. Subencargados.** El Cliente autoriza a los del anexo C. Un cambio se avisa con [15] días y el Cliente puede oponerse con motivo. El Proveedor les exige obligaciones equivalentes.

**16. Derechos.** Si una persona contacta al Proveedor, este lo pasa al Cliente en [1] día y ayuda a responder dentro del plazo legal.

**17. Incidentes.** El Proveedor avisa al Cliente en cuanto conoce una vulneración, **a más tardar en 2 días**, con lo ocurrido, los datos afectados y las medidas tomadas. El Cliente notifica a la autoridad y a las personas cuando corresponda.

**18. Revisión.** El Cliente puede pedir evidencias o una revisión [una] vez al año, sin acceder a datos de otros clientes.

**19. Al terminar.** El Cliente recibe una copia en CSV o JSON en un máximo de [15] días. Después de su confirmación, el Proveedor elimina los datos; las copias de seguridad se borran al vencer, en un máximo de 30 días. Entrega constancia escrita. Se conserva solo lo que la ley obligue.

## Parte 3. Inteligencia artificial

**20. Apagada por defecto.** Se activa solo con la autorización del anexo E, que indica proveedor, finalidad, datos, tope de gasto y evaluación de impacto.

**21. Límites.** La IA no toma decisiones que afecten derechos, se identifica como asistente automático y permite hablar con una persona. El Cliente puede apagarla cuando quiera.

## Anexos

**A. Propuesta comercial:** [módulos, usuarios, precio y tiempos].

**B. Datos tratados**

| Punto | Detalle |
|---|---|
| Finalidad | Prestar el servicio de Lomito |
| Personas | Dueños de mascotas y personal del negocio |
| Categorías | Identificación y contacto del dueño, datos de la mascota, citas, pagos y fotos |
| Operaciones | Registrar, consultar, avisar, respaldar, exportar y anonimizar |
| Duración | La del contrato, más la salida de la cláusula 19 |
| Gran escala | Puntaje: [ ] · Fecha: [ ] · Delegado: [ ] |

**C. Subencargados:** Supabase, Vercel, Meta (WhatsApp), Resend y Cloudflare. [Región y enlace al acuerdo de datos de cada uno].

**D. Medidas de seguridad:** las de `docs/SEGURIDAD.md`, versión [fecha].

**E. Autorización de IA:** [no aplica, o completar y firmar].

## Preguntas para el abogado

- [ ] ¿El tope de responsabilidad es válido y razonable? La condonación del dolo futuro no vale (artículo 1481 del Código Civil, [análisis](https://repositorio.usfq.edu.ec/bitstream/23000/13173/1/205627.pdf)) y en relaciones de consumo estas cláusulas pueden ser nulas ([artículo 43 de la Ley de Defensa del Consumidor](https://revistas.usfq.edu.ec/index.php/lawreview/article/download/2883/3377/23850)).
- [ ] ¿La empresa necesita delegado de protección de datos?
- [ ] ¿Quién firma mientras no exista la S.A.S.?
- [ ] ¿Conviene mediación y arbitraje, o jueces de Quito?
- [ ] ¿Qué seguro de responsabilidad profesional conviene?
