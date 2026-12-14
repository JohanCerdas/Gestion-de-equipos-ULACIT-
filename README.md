# ULACIT · Gestión de equipos

Base del proyecto académico de reservas, préstamos y devoluciones. Interfaz en español con panel principal, catálogo filtrable, reservas, préstamos, historial y configuración.

## Ejecutar en VS Code

Requisito: Node.js 24 LTS y npm.

```bash
npm ci
npm run dev
```

Abrir la dirección local que muestra Vite. En VS Code también se puede ejecutar la tarea **Iniciar aplicación**.

## Aplicación académica local

No requiere Supabase, cuentas externas ni variables de entorno. `index.html` y `campus.html` abren la misma aplicación, con el mismo inventario, solicitudes, usuarios e historial. La regla común es reservar por días completos con aprobación administrativa.

- Usuario: `UL-2026-0001` / `Usuario2026!`.
- Administrador: `UL-ADM-0001` / `Admin2026!`.

Incluye creación y edición de recursos, mantenimiento, cuentas locales, solicitudes, modificación, cancelación, revisión, fechas alternativas, entrega, devolución con daños, historial filtrable y exportación CSV. Una solicitud aprobada que se modifica vuelve a pendiente; una edición inválida conserva la solicitud anterior.

Las cuentas sirven para representar roles en la clase. La sesión dura cuatro horas y se puede cerrar desde el menú. Los datos se conservan en el navegador para facilitar las demostraciones; no se sincronizan entre computadoras. Los permisos locales no son seguridad de servidor.

El panel anterior se conserva como referencia en `legacy.html` y `src/main.js`, fuera de la aplicación publicada. Sus datos anteriores no se eliminan ni se mezclan automáticamente con solicitudes por días. El código SQL y los adaptadores antiguos son referencias históricas, no requisitos pendientes.

## Verificación

```bash
npm run format:check
npm run check
npx playwright install chromium
npm run test:e2e
```

Las pruebas de navegador se ejecutan sobre la compilación final de Vite, en escritorio y móvil. Ver [matriz de pruebas](docs/ENTREGA-LOCAL.md).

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
- [SQL histórico, fuera del alcance](supabase/README.md)

## Integridad académica

Esta base fue elaborada con apoyo de IA. Cada integrante debe revisar, comprender y probar el código que incorpore; documentar ese apoyo en los PR. No introducir claves privadas ni datos personales reales en el repositorio.
