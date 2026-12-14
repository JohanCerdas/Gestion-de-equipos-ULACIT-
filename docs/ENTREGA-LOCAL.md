# Entrega académica local

## Alcance acordado

Aplicación local sin Supabase. Una interfaz para dos roles y un almacén compartido dentro del navegador. Reservas por días completos, hasta cinco solicitudes activas por usuario y revisión administrativa. Se conserva el almacenamiento local como comodidad, sin exigir persistencia remota.

## Matriz de funcionalidad y evidencia

| Funcionalidad                                                 | Prueba automatizada                                   |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| Acceso, cierre, usuario inactivo y límites por rol            | campus.test.js, qa-regression.test.js                 |
| Sesión vencida y ambas entradas con los mismos datos          | local-final.spec.js                                   |
| Catálogo, filtros y solicitudes persistentes locales          | campus.spec.js                                        |
| Modificar, cancelar, aprobar, denegar y proponer fechas       | campus.test.js, qa-regression.test.js, campus.spec.js |
| Edición de aprobada vuelve a pendiente; fallo conserva estado | QA-ES-01 en qa-regression.test.js                     |
| Entrega válida, devolución con daños y mantenimiento          | campus.test.js, qa-regression.test.js, campus.spec.js |
| Inventario, validaciones y administración de carnets          | qa-regression.test.js, campus.spec.js                 |
| Historial por usuario, filtros y exportación del resultado    | local-final.spec.js, campus.test.js                   |
| Dos pestañas compitiendo por el último cupo                   | concurrency.spec.js                                   |
| Teclado, contraste y formularios en escritorio y móvil        | accessibility.spec.js, qa-regression.spec.js          |
| Datos dañados y errores sin borrado silencioso                | qa-regression.test.js, qa-regression.spec.js          |

Los archivos `.test.js` están en `tests/unit`; los `.spec.js`, en `tests/e2e`. Las pruebas del panel anterior se conservan en `tests/archive`, fuera de la suite activa de interfaz. La reducción de casos E2E respecto a la integración anterior corresponde al retiro de esa interfaz duplicada.

## Demostración de clase

1. Iniciar como usuario, consultar un recurso y enviar una solicitud.
2. Modificar la solicitud y comprobar fechas y motivo.
3. Cerrar sesión, entrar como administrador y aprobar o proponer otra fecha.
4. Como usuario, aceptar la propuesta; como administrador, entregar durante el período aprobado.
5. Registrar una devolución con daño y descripción; comprobar mantenimiento e historial.
6. Filtrar el historial y descargar CSV.
7. Mostrar una fecha inválida y un recurso ocupado; comprobar que no alteran registros.

## Responsabilidad para la exposición

- Johan: aplicación unificada, reglas compartidas, pruebas y entrega de develop a main.
- Liam: explicar acceso local, roles, carnets, catálogo y mantenimiento.
- Fabricio: explicar solicitudes por días, aprobación, cambios y fechas alternativas.
- Jhon: explicar entrega, devoluciones, daños, historial y exportación.

Cada integrante debe ejecutar y comprender sus casos antes de exponer. No se exige desplegar Supabase ni implementar autenticación institucional. La aceptación de la rúbrica y la revisión humana de la entrega corresponden al equipo y al profesor; las pruebas automáticas no sustituyen esa evaluación.
