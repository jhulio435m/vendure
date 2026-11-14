# Mubarak local marketplace plugin

Adaptado del ejemplo multivendedor de Vendure de este fork. Consulta `MUBARAK.md` en la raíz para el alcance y las pruebas.

Diferencias: alta solo en Admin API con SuperAdmin y transacción; store/gallery slugs; directorio público; atribución del vendedor en productos; rol limitado al canal; rechazo de propiedad ambigua; pagos/reembolsos con identificadores LOCAL y bloqueo fuera de APP_ENV=local. Comisión inicial: 0 %. No integra Culqi ni realiza transferencias reales.
