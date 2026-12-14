> Documento histórico. El alcance vigente es la aplicación local sin Supabase descrita en [ENTREGA-LOCAL.md](ENTREGA-LOCAL.md). Las tareas de backend y las dos interfaces separadas ya no aplican.

# Activar acceso real y cuentas iniciales

> **Documentación del flujo anterior:** el portal actual en `src/campus/` usa cuentas y persistencia locales y amplía el proceso con carnets, recursos, aprobación y propuestas por días. Esta guía se conserva como referencia del trabajo previo de Supabase; completarla no conecta el portal nuevo. Consulte el README actual para abrirlo y probarlo sin configurar un backend.

El acceso normal solo permite correo y contraseña. Los únicos roles son **administrador** (`admin`) y **usuario** (`user`). El rol lo determina el perfil guardado en PostgreSQL: no se elige para obtener permisos al iniciar sesión.

## 1. Crear el proyecto

1. Ingrese a [Supabase Dashboard](https://supabase.com/dashboard) y cree o use su cuenta.
2. En su organización, seleccione **New project** y use el nombre `ulacit-gestion-equipos`. Elija el plan adecuado a su cuenta y una contraseña de base de datos propia. Guárdela en su administrador de contraseñas.
3. Espere a que termine la creación. No es necesario compartir contraseñas ni claves administrativas por el chat.
4. Abra **SQL Editor** y ejecute el contenido completo de `supabase/migrations/202611030001_initial.sql`, una sola vez.
5. Opcionalmente ejecute `supabase/seed.sql` para cargar el catálogo inicial.

## 2. Configurar el navegador

En la terminal de esta carpeta:

```powershell
Copy-Item config.example.js config.local.js
```

En `config.local.js`, complete `supabaseUrl` y `supabaseKey` usando la URL del proyecto y la clave pública **publishable** (o `anon`) desde la configuración de API del proyecto. Este archivo será visible para el navegador; no coloque claves secretas.

## 3. Crear administrador y usuario

```powershell
Copy-Item .env.example .env.setup
```

Abra `.env.setup` en VS Code y complete:

- `SUPABASE_URL`: URL del mismo proyecto.
- `SUPABASE_SERVICE_ROLE_KEY`: clave secreta de servidor de Supabase (secret o heredada `service_role`). Solo la usa el script local de instalación.
- `INITIAL_ADMIN_EMAIL` y `INITIAL_USER_EMAIL`: correos de las dos cuentas. Por defecto se utilizan `administrador@equipos.example` y `usuario@equipos.example`; son cuentas iniciales con dominios reservados para ejemplos, no buzones institucionales. Puede reemplazarlas por correos reales antes de ejecutar.

Ejecute:

```powershell
npm run setup:users
```

Se crean cuentas reales en Supabase Authentication con correo confirmado y una contraseña aleatoria diferente para cada una. El trigger de la migración crea los perfiles y el script asigna los roles. Las credenciales se guardan en `.setup/accounts-<proyecto>.json`, un archivo local excluido de Git y del build. No se imprimen en la terminal ni se incorporan al frontend. El archivo contiene contraseñas en texto: consérvelo de forma privada y elimínelo cuando ya las haya guardado en un administrador de contraseñas.

Si las cuentas ya existían antes del script, se conservan sus roles y contraseñas. Si una cuenta se creó con el script y falló la asignación de rol, conserve `.setup/` y repita el comando para completar la instalación. Si falla la conexión justo después de crear una cuenta, compruebe su estado en Authentication antes de reintentar: el script no reasigna una cuenta existente cuyo UUID no pudo registrar.

## 4. Iniciar

```powershell
npm run build
npm run dev
```

Abra **http://127.0.0.1:4173** e ingrese con el correo y la contraseña del archivo privado. Compruebe ambas cuentas: el administrador debe ver inventario y roles; el usuario solo sus registros y el catálogo. Recargue la página para comprobar la sesión y la persistencia, y pruebe cerrar sesión.

Sin un proyecto configurado el formulario queda deshabilitado y explica que el acceso está pendiente de activar. No existen accesos locales que sustituyan la autenticación.

La creación de usuarios se realiza fuera del navegador siguiendo la [API administrativa de Supabase](https://supabase.com/docs/reference/javascript/auth-admin-createuser).
