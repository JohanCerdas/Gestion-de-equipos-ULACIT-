> Documento histórico. El alcance vigente es la aplicación local sin Supabase descrita en [ENTREGA-LOCAL.md](ENTREGA-LOCAL.md). Las tareas de backend y las dos interfaces separadas ya no aplican.

# Plan de pruebas · Entrega local ULACIT

## Objetivo y alcance

Validar el portal académico local de solicitudes de equipos y espacios. La unidad de entrega es el código del repositorio, ejecutado en localhost, con datos de ejemplo persistentes por navegador. La evaluación incluye reglas de negocio, transiciones de estado, separación de los datos por usuario en el adaptador local, persistencia, navegación, errores, concurrencia entre pestañas, presentación adaptable y accesibilidad automática.

No se evalúan servicios de Supabase, autenticación institucional, usuarios compartidos entre computadoras, carga de servidor, correo, despliegue público ni resistencia frente a manipulación de localStorage desde herramientas del navegador. Estos elementos no forman parte del alcance local acordado. Los archivos SQL y módulos de Supabase conservados pertenecen al flujo anterior.

## Preparación reproducible

Requisitos: Node.js 22 o posterior, npm y Chromium de Playwright.

```powershell
npm ci
npx playwright install chromium
npm run qa
```

La instalación inicial requiere Internet; las pruebas de la app no consultan servicios externos. Playwright crea contextos aislados con un almacenamiento independiente del navegador personal. No borrar localStorage del navegador del estudiante para preparar pruebas.

El servidor de pruebas usa `127.0.0.1:4174` y `.test-dist/`. El servidor normal usa `127.0.0.1:4173` y `dist/`. No se reutiliza el servidor personal para probar. Si el puerto de pruebas está ocupado, cerrar únicamente la instancia de prueba conocida antes de repetir.

Las fechas de los fixtures se calculan respecto al día de Costa Rica, de modo que las pruebas no dependen del día de noviembre en que se inició el proyecto. La validación de límites usa también fechas fijas y años bisiestos.

## Estrategia y técnicas

| Técnica                   | Aplicación                                                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Prueba de humo            | Build, acceso, carga de recursos y navegación por ambos roles.                                                                               |
| Partición de equivalencia | Credenciales correctas/incorrectas, carnet activo/inactivo, fechas válidas/incorrectas, recurso disponible/en mantenimiento.                 |
| Valores límite            | Aforo 0, 1, capacidad máxima y máximo + 1; solicitudes 4, 5 y sexta rechazada; fecha de hoy, anterior, final igual/invertido y año bisiesto. |
| Transiciones de estado    | Pendiente, aprobada, propuesta, denegada, cancelada, entregada y finalizada. Acciones permitidas y repetidas.                                |
| Pruebas negativas         | Usuario intentando administrar, solicitud ajena, motivo vacío, HTML no ejecutable, almacenamiento bloqueado, JSON dañado.                    |
| Integración local         | Estado + historial en una sola escritura; fallo de guardado sin cambios parciales; creación de carnet e inicio con la nueva cuenta.          |
| Concurrencia              | Dos pestañas del mismo origen compiten por el quinto cupo; solo una operación ocupa el cupo restante.                                        |
| Regresión                 | Fallos corregidos de ruta/categoría, carnet deshabilitado, aforo modificado y conservación de datos.                                         |
| Accesibilidad             | axe con reglas WCAG 2 A/AA y 2.1 A/AA; teclado para saltar al contenido, Escape y recuperación de foco.                                      |
| Compatibilidad adaptable  | Chromium de escritorio e iPhone 13 emulado; comprobación adicional de ancho 320 px.                                                          |

## Matriz de trazabilidad

| Requisito                               | Casos automatizados / evidencia                             | Resultado esperado                                                                                                          |
| --------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Acceso por carnet o correo y contraseña | `campus.test.js`, `campus.spec.js`                          | Datos incorrectos no abren el portal; los correctos abren el rol de la cuenta.                                              |
| Carnet único y vigencia                 | `QA-US-01`, `QA-US-02`, creación en `campus.spec.js`        | Carnets distintos; deshabilitación impide entrar, aprobar o entregar; devolución y denegación siguen permitidas.            |
| Datos personales propios                | `campus.test.js`, `QA-PER-01`, rutas en `QA-NAV-02`         | El adaptador local del usuario no devuelve registros ajenos ni permite acciones administrativas.                            |
| Hasta cinco activas                     | `campus.test.js`, `campus.spec.js`, `concurrency.spec.js`   | Cuatro permite la quinta; sexta rechazada; cancelación libera cupo; dos pestañas no superan cinco.                          |
| Fechas sin horas                        | `QA-FE-01`, `QA-FE-02`, `campus.spec.js`                    | Días completos inclusivos; hoy permitido; pasado, inversión y fechas inexistentes rechazados.                               |
| Aforo, evento y emergencia              | `QA-AF-01` a `QA-AF-04`, `campus.test.js`, `campus.spec.js` | Valida capacidad, nombre del evento, placa y motivo de emergencia.                                                          |
| Aprobación y conflictos                 | `campus.test.js`, `QA-ES-01`                                | No se confirman dos solicitudes del mismo recurso con días superpuestos; no se duplica aprobación.                          |
| Fecha alternativa                       | `campus.test.js`, `QA-ES-02`, `campus.spec.js`              | Requiere aceptación del usuario; comprueba disponibilidad nuevamente; no aceptación vuelve a pendiente.                     |
| Entrega y devolución                    | `QA-ES-03`, `QA-ES-04`, `campus.spec.js`                    | Solo préstamos aprobados y dentro de fechas; sin entregas/devoluciones repetidas; daños activan mantenimiento.              |
| Inventario                              | `QA-VAL-01`, `QA-AF-03`                                     | Código único, categoría/estado/capacidad válidos; no reduce aforo por debajo de solicitudes activas.                        |
| Persistencia y errores                  | `QA-DAT-01` a `QA-DAT-06`, `campus.spec.js`                 | Recargar conserva datos; datos dañados no se reemplazan; fallo de escritura conserva estado e historial anteriores.         |
| Navegación y categoría                  | `QA-NAV-01`, `QA-NAV-02`                                    | Recargar, atrás y adelante conservan categoría; rutas fuera del rol abren Inicio.                                           |
| Contenido de usuario                    | `QA-XSS-01`                                                 | HTML introducido como motivo se presenta como texto y no se ejecuta.                                                        |
| Funcionamiento local                    | `QA-LOCAL-01`                                               | Recursos sin peticiones externas; MIME correcto; configuración privada no servida; no permite salir del directorio público. |
| Accesibilidad y teclado                 | `QA-A11Y-01`, `QA-A11Y-02`, `QA-TEC-01`                     | Sin violaciones detectadas en las pantallas analizadas; Escape devuelve foco; error de formulario recibe foco.              |

Los identificadores que se ejecutan con varios valores son pruebas parametrizadas. Los casos de navegador se ejecutan en dos proyectos, por lo que un escenario aparece una vez en escritorio y otra en móvil.

## Evidencias generadas

| Archivo / carpeta                 | Contenido                                                                 |
| --------------------------------- | ------------------------------------------------------------------------- |
| `reports/index.html`              | Resumen de la ejecución y enlaces a evidencia.                            |
| `reports/qa-summary.json`         | Fecha de Costa Rica, entorno, códigos de salida, conteos y cobertura.     |
| `reports/unit-results.json`       | Resultados Jest por caso.                                                 |
| `reports/coverage/index.html`     | Cobertura de `rules.js`, `store.js`, `storage.js` y `routes.js`.          |
| `reports/playwright/index.html`   | Informe de navegador con proyectos, duración, capturas y adjuntos de axe. |
| `reports/playwright-results.json` | Resultado de navegador para procesamiento.                                |
| `test-results/`                   | Capturas del portal y, si falla un caso, captura del fallo y trace.       |

Abrir el informe de Playwright con:

```powershell
npx playwright show-report reports/playwright
```

Los artefactos se regeneran y están excluidos de Git. Para entregarlos al profesor se puede adjuntar una copia de la carpeta `reports/` de una ejecución concreta. No subir credenciales reales ni respaldos personales. El informe generado no debe editarse para cambiar resultados.

## Criterios de salida automatizados

- El build devuelve código 0.
- Jest no tiene fallos y supera los umbrales del núcleo: 90 % de líneas, 90 % de sentencias, 90 % de funciones y 80 % de ramas.
- Playwright no presenta fallos, pruebas omitidas ni resultados inestables en la ejecución de cierre.
- axe no detecta violaciones de las reglas seleccionadas en acceso, panel de usuario, panel administrativo, formulario y revisión.
- Los datos de prueba no contaminan los datos del navegador personal.

`npm run qa` termina con error si falla un comando o un umbral de cobertura. El conteo de omitidas y resultados inestables está en el JSON para comprobar el criterio de entrega.

La cobertura corresponde exclusivamente al núcleo indicado: **no es cobertura del 100 % de la aplicación ni demuestra ausencia de bugs**. axe no sustituye una revisión humana completa de WCAG. Chromium móvil emulado no equivale a un iPhone físico ni a Safari.

## Revisión manual complementaria para la exposición

La revisión visual por capturas de escritorio/móvil se realizó durante el cierre. La siguiente lista es una guía para el estudiante; no representa sesiones humanas completas ya ejecutadas:

- [ ] Recorrer el sitio con lector de pantalla y verificar orden/lectura de tablas y mensajes.
- [ ] Revisar un celular físico y, si la clase lo requiere, Firefox y Safari reales.
- [ ] Usar zoom 200 % y tamaño de texto del sistema aumentado con ambas cuentas.
- [ ] Probar la aplicación junto al compañero en su computadora, siguiendo solo el README.
- [ ] Repetir la demostración: solicitud, propuesta administrativa, aceptación y consulta del historial.

## Compartir el código

Antes de crear el commit, revisar `git status` y ejecutar `npm run qa`. No incluir `node_modules`, `dist`, `.test-dist`, `reports`, `test-results`, `.env.setup`, `config.local.js` ni `.setup/`; `.gitignore` ya los excluye.

El compañero necesita clonar la rama que se publique, ejecutar `npm ci`, instalar Chromium si va a probar y usar `npm start` o `npm run qa`. No requiere claves de Supabase para este alcance. Los datos de localStorage no se transfieren por Git; cada navegador inicia sus propios ejemplos.

Se mantiene la restricción de no integrar a `main` ni hacer push automáticamente. El error 403 de GitHub, si persiste, corresponde a permisos del repositorio y no a la aplicación.
