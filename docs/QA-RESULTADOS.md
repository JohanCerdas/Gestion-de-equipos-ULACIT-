> Documento histórico. El alcance vigente es la aplicación local sin Supabase descrita en [ENTREGA-LOCAL.md](ENTREGA-LOCAL.md). Las tareas de backend y las dos interfaces separadas ya no aplican.

# Resultado de cierre · Portal local ULACIT

**Ejecución:** 8 de diciembre de 2026, 19:44, Costa Rica (UTC−6).

**Entorno:** Windows x64, Node.js v24.14.1, Jest 30.5.2, Playwright 1.64.1, axe 4.14.1.

**Base Git:** `376790b`, rama `feat/gestion-equipos`, con las mejoras de cierre locales. No se realizó push, merge ni despliegue.

## Resultados observados

| Comprobación               | Resultado                                                                                                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run qa`               | Código de salida 0; build y verificaciones correctos.                                                                                                                        |
| Jest                       | **60 correctas**, 0 fallidas, 0 pendientes, 5 suites.                                                                                                                        |
| Playwright                 | **24 correctas**, 0 fallidas, 0 omitidas, 0 inestables.                                                                                                                      |
| Proyectos de navegador     | 12 escenarios en Chromium de escritorio y los mismos 12 con viewport/touch de iPhone 13.                                                                                     |
| Accesibilidad automatizada | Sin violaciones detectadas de las reglas WCAG seleccionadas en acceso, panel de usuario, formulario, panel administrativo y revisión, para ambos proyectos.                  |
| Teclado                    | Saltar al contenido conserva la pantalla, Escape cierra el modal y restaura foco, errores reciben foco.                                                                      |
| Concurrencia local         | Dos pestañas compiten por el quinto cupo; el resultado es cinco activas y un rechazo con explicación.                                                                        |
| Funcionamiento local       | Sin solicitudes de red a servicios externos; logo con MIME `image/webp`, configuración privada no servida y rutas fuera del directorio público rechazadas.                   |
| Adaptabilidad              | Comprobación automatizada de ancho 320 px y revisión de capturas de escritorio/móvil.                                                                                        |
| Dependencias               | `npm audit --json`: **0 vulnerabilidades conocidas reportadas** tras actualizar dependencias transitivas. Es una consulta al registro, no una auditoría completa del código. |

## Cobertura del núcleo de negocio

Medida con V8 sobre `src/campus/rules.js`, `store.js`, `storage.js` y `routes.js`:

| Métrica    | Valor observado         | Umbral mínimo |
| ---------- | ----------------------- | ------------- |
| Líneas     | 243 / 243 · **100 %**   | 90 %          |
| Sentencias | 243 / 243 · **100 %**   | 90 %          |
| Funciones  | 42 / 44 · **95,45 %**   | 90 %          |
| Ramas      | 277 / 298 · **92,95 %** | 80 %          |

La cobertura no incluye todo `portal.js`, todos los estilos ni todo el repositorio. Los escenarios de navegador complementan el núcleo. No se afirma una cobertura del 100 % de la aplicación ni ausencia de defectos.

## Correcciones realizadas

| ID     | Problema / disparador                                                                                     | Corrección y comprobación                                                                                                                                          |
| ------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| DEF-01 | Recargar o usar atrás/adelante desde una categoría podía perder la selección.                             | Resolución única de rutas, sin añadir entradas al historial al restaurarlo. `QA-NAV-01/02`.                                                                        |
| DEF-02 | Administración podía aprobar o entregar para un carnet deshabilitado.                                     | Verifica solicitante activo al aprobar, proponer y entregar. Permite registrar devoluciones y denegar para resolver operaciones pendientes. `QA-US-01/02`.         |
| DEF-03 | Se podía reducir capacidad de un espacio por debajo de solicitudes activas.                               | Bloquea esa reducción y verifica aforo nuevamente al aprobar o aceptar una propuesta. `QA-AF-03/04`.                                                               |
| DEF-04 | La validación de datos persistidos era parcial y los fallos de almacenamiento mostraban errores técnicos. | Comprueba estructura, referencias e identificadores; conserva datos dañados; explica lectura/guardado bloqueados y evita escrituras parciales. `QA-DAT-01` a `06`. |
| DEF-05 | Aprobar repetidamente generaba movimientos duplicados.                                                    | Rechaza una aprobación ya confirmada sin agregar historial. `QA-ES-01`.                                                                                            |
| DEF-06 | axe detectó contraste insuficiente; varios textos habituales eran demasiado pequeños.                     | Aumentó tipografía y contraste de estados, cabeceras y formularios, conservando el diseño morado. `QA-A11Y-01/02`, capturas revisadas.                             |
| DEF-07 | Al cerrar un modal después de reconstruir la pantalla podía perderse el foco.                             | Restaura el foco al botón original o al contenido; dirige errores de formulario a un mensaje enfocable. `QA-TEC-01`.                                               |
| DEF-08 | El servidor no declaraba MIME WebP; el build copiaba configuración que el portal local no usa.            | MIME correcto; no se copia ni sirve configuración privada del flujo anterior. `QA-LOCAL-01`.                                                                       |
| DEF-09 | El alta de usuario no generaba su propio movimiento de historial.                                         | Registra el evento de creación con actor y carnet, sin contraseña. Pruebas de creación y persistencia.                                                             |

Se añadieron pruebas negativas de fechas, valores límite de aforo, errores de inventario/cuentas, operaciones fuera del rol y HTML malicioso presentado como texto. También se simplificó la ejecución mediante `npm start` y se preparó `npm run qa` para repetir el cierre completo.

## Evidencia y reproducción

Fuente primaria de los conteos: `reports/qa-summary.json`, generado por el comando de cierre. El informe navegable está en `reports/index.html`; el detalle de cada prueba y adjuntos axe está en `reports/playwright/`. Las capturas funcionales están en `test-results/`. Estos archivos se generan localmente y no se incluyen en Git.

```powershell
npm ci
npx playwright install chromium
npm run qa
npx playwright show-report reports/playwright
```

Los valores de este documento corresponden a esta ejecución. Al cambiar el código, regenerar la evidencia antes de afirmar que los mismos resultados siguen vigentes. `npm audit` requiere Internet; no forma parte de `npm run qa`, que se ejecuta localmente una vez instalado el entorno.

## Límites reales de la entrega

- La aplicación conserva datos por navegador. No es una autenticación segura frente a quien manipule localStorage ni un sistema multiusuario compartido entre computadoras.
- Las cuentas y carnets son ejemplos académicos. No se procesó información institucional ni se configuró Supabase.
- No se probó Safari real, un iPhone físico, lector de pantalla humano ni un volumen de carga de servidor. No se presenta el análisis automático como certificación WCAG.
- Los módulos y SQL anteriores de Supabase se conservaron, pero no forman parte de este cierre funcional local.
- GitHub requiere permiso de escritura para el push. La revisión no cambió accesos ni publicó el repositorio.

La lista complementaria para la exposición está en [QA.md](QA.md). Dentro del alcance local automatizado, no quedaron pruebas fallidas ni defectos bloqueantes observados en esta ejecución.
