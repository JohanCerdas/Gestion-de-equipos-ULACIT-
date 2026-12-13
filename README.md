# ULACIT · Recursos del campus

Portal visual y funcional en HTML5, CSS3 y JavaScript modular. Incluye portales de usuario y administrador, diseño adaptable y logo oficial. Propuesto en el PR #2; todavía no integrado a `main` ni a `develop`.

## Abrir

Requiere Node.js 22 o posterior. Desde esta carpeta:

```powershell
npm ci
npm run dev
```

Abra **http://127.0.0.1:4173**. Si ya tiene el servidor abierto, ejecute `npm run build` y recargue. Después de modificar código, vuelva a compilar. No abra con `file://`.

Tanto **`npm run dev`** como **`npm start`** compilan antes de iniciar el servidor. El servidor permanece activo hasta detenerlo con Ctrl+C. No hay recompilación automática durante la sesión: después de editar, ejecute `npm run build` y recargue.

## Entrega de QA de la clase

El plan, la matriz de pruebas, los defectos corregidos y los límites están en [docs/QA.md](docs/QA.md). El resultado de cierre está en [docs/QA-RESULTADOS.md](docs/QA-RESULTADOS.md).

Para repetir la verificación completa del portal local:

```powershell
npx playwright install chromium
npm run qa
```

Se genera **`reports/index.html`**, con resumen, cobertura del núcleo e informe de Playwright. `reports/` y `test-results/` son artefactos locales excluidos de Git. Para explorar las pruebas y adjuntos:

```powershell
npx playwright show-report reports/playwright
```

QA no cambia los datos de su navegador habitual ni necesita Supabase o red una vez instaladas las dependencias y Chromium. La instalación inicial sí descarga paquetes. Accesibilidad automática y cobertura no garantizan ausencia de defectos.

## Cuentas locales

| Rol | Carnet | Contraseña |
| --- | --- | --- |
| Administrador | `UL-ADM-0001` | `Admin2026!` |
| Usuario (Fabricio Sánchez) | `UL-2026-0001` | `Usuario2026!` |

También puede ingresar con `administrador@equipos.example` o `usuario@equipos.example`. Son credenciales de ejemplo para esta versión local, no cuentas institucionales. El acceso incluye un desplegable para consultarlas.

Los datos se guardan en **localStorage del navegador** y se conservan al recargar y cambiar de cuenta. Cierre sesión e ingrese como administrador en el mismo navegador y dirección para revisar las solicitudes del usuario. La sesión usa sessionStorage por pestaña. Las cuentas nuevas y sus carnets también persisten. Las contraseñas se almacenan como hashes PBKDF2 con salt individual; el navegador no constituye un límite de seguridad de servidor.

Los datos no se sincronizan entre computadoras, perfiles de navegador, puertos u orígenes. Borrar los datos del sitio elimina la información local. No utilice datos sensibles ni estas contraseñas de ejemplo en producción.

## Usuario

- Panel con próximas solicitudes, préstamos, fechas alternativas y cupo utilizado.
- Catálogo con búsqueda y categorías: computadoras, audífonos, cargadores, salas, aulas, auditorio para eventos y parqueos de emergencia.
- Consulta de disponibilidad y solicitudes por fechas, sin campos de hora.
- Reserva o préstamo de equipos; reservas de espacios con cantidad de personas; eventos con nombre y aforo; parqueos con placa y motivo de emergencia.
- Modificación de solicitudes pendientes o propuestas, cancelación y aceptación de fechas alternativas.
- Préstamos con fecha prevista de devolución, historial personal y carnet digital único.

## Administrador

- Indicadores calculados y solicitudes con búsqueda por nombre, carnet o recurso.
- Aprobación, denegación con motivo o propuesta de otro periodo para aceptación del usuario.
- Entregas de préstamos aprobados y devoluciones con condición y observaciones; daños activan mantenimiento.
- Finalización de reservas que alcanzaron su fecha final.
- Registro y edición de inventario, mantenimiento y capacidades.
- Creación de usuarios con carnet único automático y control de vigencia. El formulario crea únicamente usuarios, no administradores.
- Historial general con búsqueda y filtros de fechas.

## Reglas

1. Máximo **5 solicitudes activas** por usuario: pendientes, aprobadas, con propuesta y préstamos entregados. Canceladas, denegadas y finalizadas no consumen cupo. Una activa antigua sigue contando hasta gestionarla; no se borra automáticamente.
2. Reservas por **días completos, incluyendo el último día**. Inicio y final pueden coincidir. Se rechazan fechas pasadas, inexistentes o invertidas. El horario de referencia es Costa Rica.
3. Solicitar no confirma disponibilidad: puede haber solicitudes pendientes del mismo recurso. Al aprobar se comprueba de nuevo que no se superponga con otra aprobada. Dos reservas aprobadas no pueden compartir un día; la siguiente puede comenzar el día posterior al final de la anterior.
4. Una fecha propuesta no aparta el recurso. Se revalida disponibilidad al aceptarla. No aceptarla devuelve la solicitud a pendiente, conservando fechas originales y seguimiento.
5. Un préstamo entregado bloquea nuevas solicitudes de ese equipo hasta su devolución, incluso después de vencer. No se permiten entregas activas duplicadas ni devoluciones repetidas.
6. Mantenimiento bloquea nuevas solicitudes y entregas. Un equipo prestado debe devolverse antes de entrar en mantenimiento. Las solicitudes anteriores se conservan para gestión.
7. Cada carnet es único y requiere contraseña para acceder. Carnets deshabilitados no pueden ingresar ni crear solicitudes. El usuario solo recibe sus datos personales.
8. Los cambios y su historial se guardan juntos mediante una escritura del estado local. Web Locks coordina pestañas del mismo origen en navegadores compatibles. Estas comprobaciones locales no sustituyen permisos ni restricciones de un servidor.

## Recorrido de prueba

1. Ingrese como usuario: comienza con tres solicitudes activas de ejemplo y una finalizada.
2. Solicite un equipo o espacio en una fecha futura.
3. Cambie al administrador y revise la solicitud. Apruebe, deniegue o proponga otra fecha.
4. Regrese al usuario y abra **Ver propuesta** para aceptar el periodo alternativo.
5. Para probar entrega/devolución, cree un préstamo para hoy y apruébelo desde administración.
6. Cree un usuario en **Usuarios y carnets**, anote el carnet e ingrese con la contraseña elegida: no tendrá solicitudes previas y su historial registrará el alta de la cuenta.

## Código y pruebas

El portal actual está en `src/campus/`: `portal.js` (pantallas), `store.js` (datos y operaciones), `rules.js` (reglas), `seed.js` (datos iniciales), `icons.js` (SVG). Los estilos están en `src/campus.css`, con componentes compartidos en `src/lib/ui.js`. El logo y su fuente están en `assets/`.

```powershell
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

Playwright usa `.test-dist/` y el puerto 4174, sin modificar el build normal ni los datos de su navegador. Comprueba acceso, persistencia, solicitudes por fecha, propuesta/aceptación, cinco activas, cancelación, eventos, parqueos, devolución con daños y creación de carnet. La prueba móvil usa Chromium con viewport/touch de iPhone 13, no Safari nativo.

## Estado de Supabase

**El portal actual funciona localmente y no se conecta a Supabase.** Se priorizó la experiencia visual y el nuevo flujo solicitado. Se conservaron los módulos, scripts y SQL anteriores, pero su esquema todavía no incluye carnets, propuestas, límite de cinco y reservas por días del modelo nuevo. `config.local.js` por sí solo no conecta este portal.

Para uso compartido, la siguiente etapa necesita migraciones nuevas y un adaptador Supabase para Auth, carnet único, RLS y operaciones atómicas con las nuevas reglas. `test:db` y `test:concurrency` comprueban el esquema anterior, no este flujo local contra un backend. No se ha publicado el sitio.
