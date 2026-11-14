# Validación local de Mubarak

Última prueba de API: 2026-11-14T04:51:40.554Z.

- Node 22.23.5 con nvm; backend Vendure 3.8.2, PostgreSQL propio en loopback 55432.
- Build TypeScript del backend y build del panel Vite completados.
- 20 comprobaciones de integración: catálogo, escritura y pedidos entre vendedores; permisos y cambio de token de canal; publicación cruzada rechazada; metadatos de activos; directorio; compra conjunta; entregas; totales PEN; división de pedidos; estado agregado de envíos; reembolso parcial simulado.
- Compra sintética comprobada: S/ 188.00, dos vendedores, dos subpedidos.
- Frontend: 23 pruebas de arquitectura/actualización/traducciones, lint, tipos y build optimizado completados.
- Chromium headless: compra completa con dos vendedores, galería móvil sin desbordamiento y acceso del vendedor al panel/catálogo. Tres pruebas pasan contra los builds compilados.
- Impeccable: detector sobre directorio, selector de entregas y navegación; cero hallazgos. Capturas de escritorio/móvil revisadas. No es una certificación completa de accesibilidad.
- HTTP 200: tienda, directorio, panel, mailbox. Salud backend: ok.
- Respaldo PostgreSQL creado y catálogo del archivo validado con pg_restore --list.

Datos y capturas de ejecución viven en `var/` y `test-results/`, fuera de Git. Los pedidos son sintéticos y los pagos/reembolsos simulados. No se probó Culqi ni ningún movimiento de dinero real. La aplicación bloquea el arranque fuera de local; no está publicada ni certificada para producción.
