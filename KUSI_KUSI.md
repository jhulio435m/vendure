# Kusi Kusi y atención de ecommerce

Mubarak se conecta al Kusi Kusi existente en `/home/blink/kusi-kusi`; no hay otro producto ni un fork de Kusi por negocio.

Se crearon dos cuentas de integración de lectura, una por vendedor, con roles limitados a su canal. Las credenciales quedan en `apps/mubarak/var/kusi-accounts.json`, fuera de Git. Se verificó que no pueden crear productos. Para aprovisionar sin reemplazar cuentas: `npm run setup:kusi`, dentro de `apps/mubarak`.

Las dos fuentes se registraron en el runtime existente de Kusi mediante su adaptador genérico GraphQL. Se conserva su modelo, identidad, canales y conexión anterior. El motor descubre recursos/campos y compone lecturas/análisis: no se añadieron comandos ni preguntas por comercio. Documentación detallada: `/home/blink/kusi-kusi/docs/MUBARAK_ADAPTIVE.md`.

Validado: descubrimiento con cuentas reales locales, aislamiento de canal, rechazo de escrituras, y motor real con planes fixture a través de webhooks locales firmados de WhatsApp/Telegram. No se enviaron mensajes reales ni se llamó al proveedor de IA existente. La prueba de lenguaje natural con Ollama agotó el plazo y no se presenta como aprobada. Cambios de stock/precio y otras mutaciones siguen fuera del alcance del motor actual.

## Opciones para atender a compradores

Revisión de documentación oficial, 14 de noviembre de 2026:

| Opción | Uso | Límite para Mubarak |
| --- | --- | --- |
| [Chatwoot](https://www.chatwoot.com/features) | Bandeja de WhatsApp, Telegram y chat web; atención humana y automatización | Hay que conectar Vendure y respetar los permisos de cada conversación |
| [Chatwoot AgentBot](https://www.chatwoot.com/hc/user-guide/articles/1677497472-how-to-use-agent-bots) | Permite integrar un bot propio, como Kusi Kusi, por eventos y API | No incorpora automáticamente el conocimiento ni los permisos de Mubarak |
| [Botpress](https://botpress.com/docs/integrations/) | Constructor de bots con integraciones oficiales WhatsApp y Telegram | Añade otra plataforma y necesita su conexión autorizada a Vendure |
| [Vendure MCP](https://docs.vendure.io/current/framework/mcp-server/quick-start) | Descubrimiento de herramientas de tienda/administración para agentes | Es un protocolo de herramientas, no una bandeja de atención ni un chatbot completo |

Recomendación: Kusi Kusi como motor adaptable y Chatwoot como bandeja de atención y derivación humana si se necesita ese panel. No duplicar reglas de negocio en otro bot. Captain AI es una opción comercial distinta y no debe asumirse incluida en la edición gratuita de Chatwoot: [planes self-hosted](https://www.chatwoot.com/pricing/self-hosted-plans).

Para compradores, las consultas públicas de catálogo y las consultas privadas de pedidos requieren ámbitos distintos. Conocer un código de pedido o un teléfono no autentica al cliente. Los datos privados necesitan su sesión/vinculación verificada; la atención humana debe recibir la misma restricción.

Ninguna de estas plataformas se instaló ni se conectó a canales reales durante esta entrega local.
