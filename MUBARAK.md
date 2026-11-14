# Mubarak — entorno local

Esta rama mantiene el código upstream de Vendure y añade la aplicación en `apps/mubarak`. El frontend está en el fork separado `jhulio435m/nextjs-starter-vendure`, rama `mubarak`, checkout hermano `../mubarak-storefront`.

## Alcance

Un marketplace, galerías que agrupan negocios, un Seller/Channel por vendedor, catálogo público común y carrito único. Los pedidos se dividen por vendedor. Los roles de vendedores se limitan a su canal; solo SuperAdmin incorpora negocios y publica sus productos en el canal común. Galerías se agrupan por `gallerySlug`; `storeSlug` es la dirección pública. No son canales adicionales.

**Solo local:** PostgreSQL, APIs, panel, correo de prueba y tienda escuchan en loopback. No hay pasarela real, cobros, transferencias ni dominio público. La aplicación rechaza arrancar fuera de `APP_ENV=local`. Culqi es una candidata aún no integrada. Las comisiones están en cero; no se ha decidido un modelo comercial.

## Arranque

Requisitos: nvm, Node indicado en `.nvmrc`, PostgreSQL (`initdb`, `pg_ctl`, `pg_dump`) y Chromium para las pruebas de navegador del frontend.

```bash
nvm install
nvm use
cd apps/mubarak
npm ci --workspaces=false
npm run init:local
npm run seed          # una sola vez, sobre la base nueva
npm run build
npm run build:dashboard
npm run dev
```

En otra terminal, en `apps/mubarak`:

```bash
nvm use
npm run worker
```

Una sola vez, con el servidor encendido:

```bash
npm run setup:demo
```

`seed` y `setup:demo` se niegan a sobrescribir datos. `init:local` preserva `.env` y PostgreSQL existentes. No conectan con bases ni servicios de otros proyectos.

- Tienda: http://localhost:3101/es
- Galerías: http://localhost:3101/es/galerias
- Panel: http://localhost:3100/dashboard/
- Correos locales: http://localhost:3100/mailbox/
- Salud backend: http://localhost:3100/health
- PostgreSQL propio: `127.0.0.1:55432`, base/rol `mubarak`.

Credenciales de administrador: `.env`. Credenciales de los dos negocios sintéticos: `var/demo-accounts.json`. Ambos están excluidos de Git. No hay credenciales públicas predeterminadas. La verificación de correo está deshabilitada solo para facilitar las pruebas locales.

Para incorporar un negocio, usa `registerNewSeller` en la Admin API con sesión SuperAdmin, `shopName`, `storeSlug`, `gallerySlug` y los datos de su administrador. La operación crea vendedor, canal, rol, usuario, almacén y método de entrega. El vendedor crea productos en su canal; un SuperAdmin los publica con `assignProductsToChannel` al canal común. No asignes un producto a dos vendedores: la estrategia de compra rechaza propiedad ambigua.

## Comprobaciones

```bash
npm run build
npm run test:e2e
npm run backup
```

Las pruebas crean pedidos sintéticos y consumen una unidad por vendedor; requieren datos de demo y stock disponible. Cubren acceso cruzado a productos, escritura y pedidos; incorporación restringida; directorio; carrito mixto; entregas; pago simulado; división y totales PEN; preparación de pedidos y reembolso parcial de prueba. Reporte actual: `var/e2e-report.json`.

Los pagos de pedidos de vendedor representan apuntes de prueba y **no acreditan transferencias**. Un reembolso de prueba en el pedido general tampoco implica conciliación automática con el vendedor: esa conciliación debe diseñarse junto con la pasarela real. La aplicación no está habilitada para ventas reales.

Los respaldos `pg_dump -Fc` quedan en `var/backups/` con permisos privados. Respalda también `.env` y `var/assets/` antes de cambiar de máquina. Para detener únicamente esta base: `npm run db:stop`.

## Antes de publicar

Integrar y probar una pasarela real (incluyendo webhooks autenticados, idempotencia, devoluciones y conciliación por vendedor); decidir quién cobra y cómo se liquida; configurar dominio/HTTPS, correo real, almacenamiento y monitoreo; usar migraciones y desactivar `synchronize`; verificar aislamiento completo de activos, clientes, inventario y promociones. Las pruebas locales actuales no certifican esos escenarios de producción.

El plugin se deriva del ejemplo multivendedor incluido en este mismo repositorio; las modificaciones están aisladas en `apps/mubarak/src/plugins/marketplace`. No se ha modificado el core de Vendure.
