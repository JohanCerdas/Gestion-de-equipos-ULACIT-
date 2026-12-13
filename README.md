# ULACIT · Gestión de equipos

Base del proyecto académico de reservas, préstamos y devoluciones. Interfaz en español con panel principal, catálogo filtrable, reservas, préstamos, historial y configuración.

## Ejecutar en VS Code

Requisito: Node.js 24 LTS y npm.

```bash
npm ci
npm run dev
```

Abrir la dirección local que muestra Vite. En VS Code también se puede ejecutar la tarea **Iniciar aplicación**.

## Estado de esta entrega

El panel original permanece en `/index.html`: catálogo, reservas por hora, préstamos, devoluciones, historial y exportación CSV.

El menú **Solicitudes del campus** abre `/campus.html`, con el aporte de Fabricio: acceso con carnet, solicitudes por día, revisión administrativa, fechas alternativas, espacios, eventos, parqueo de emergencia y administración de recursos. El enlace superior permite regresar al panel original.

Ambas pantallas se ejecutan con `npm run dev` y se publican juntas con `npm run build`. Sus datos locales se guardan por separado para conservar las reglas por hora y por día: una operación de un módulo no modifica el otro.

Cuentas ficticias del portal del campus:

- Administrador: `UL-ADM-0001` / `Admin2026!`.
- Usuario: `UL-2026-0001` / `Usuario2026!`.

**Pendiente:** conectar las pantallas a Supabase y a autenticación real. Las cuentas y datos actuales son locales al navegador. Se incorporaron las RPC y pruebas SQL de Fabricio, pero no se ha desplegado una base remota.

## Validación

```bash
npm run format:check
npm run check
npx playwright install chromium
npm run test:e2e
npm run test:db
```

## Flujo de trabajo: solo develop y main

- Todos trabajan directamente en `develop`. Antes de empezar: `git switch develop` y `git pull --rebase origin develop`.
- Después de probar sus cambios: `git add .`, `git commit -m "feat: describir cambio"` y `git push origin develop`.
- Si otro compañero publicó cambios, ejecutar `git pull --rebase origin develop`, resolver conflictos y volver a probar antes de subir.
- No se crean ramas individuales ni se requieren PR hacia develop.
- Para entregar una versión se abre un PR de `develop` hacia `main`. Johan revisa los cambios y puede integrarlos sin aprobación ajena.
- Las pruebas automáticas informan los resultados; no son un bloqueo obligatorio configurado en GitHub.
- La publicación corresponde a main. El equipo debe revisar y probar antes de integrar.
- Al integrar develop en main, usar **Create a merge commit** para conservar el historial compartido entre las dos ramas.

## Documentación

- [Arquitectura y límites de la demo](docs/arquitectura.md)
- [Plan del equipo y criterios de entrega](docs/plan-equipo.md)
- [Puesta en marcha y configuración remota](docs/puesta-en-marcha.md)
- [Base de datos y pruebas SQL](supabase/README.md)

## Integridad académica

Esta base fue elaborada con apoyo de IA. Cada integrante debe revisar, comprender y probar el código que incorpore; documentar ese apoyo en los PR. No introducir claves privadas ni datos personales reales en el repositorio.
