# Base de datos

La migración activa es `migrations/202611030001_initial.sql`, aportada por Fabricio. Incluye tablas, RLS y funciones transaccionales para equipos, reservas, préstamos, devoluciones e historial.

El esquema anterior se conserva íntegro en `archive/202611080001_initial_schema.sql` como referencia. No se ejecutan ambos porque crean tablas equivalentes con estructuras distintas. Esta organización sirve para una base nueva: una instalación que ya haya aplicado el esquema anterior requiere una migración de actualización específica, no volver a ejecutar el esquema inicial.

`npm run test:db` ejecuta 41 comprobaciones sobre PostgreSQL embebido (PGlite), simulando `auth.users` y `auth.uid()`. Verifica restricciones, aislamiento por usuario, permisos, transiciones y rollback. No sustituye pruebas de tokens, red ni concurrencia real en Supabase.

Las pantallas siguen utilizando almacenamiento local independiente. No se aplicó SQL ni se crearon usuarios en un servicio remoto. La conexión de los dos módulos al backend y la unificación de sus modelos son trabajo pendiente.
