# Revisión del PR 2

Fecha: 13 de diciembre de 2026.

## Correcciones

- `npm run dev` compila antes de servir, de modo que una instalación nueva no dependa de un dist anterior. `npm start` utiliza el mismo flujo. Las pruebas conservan su compilación separada en .test-dist.
- Las devoluciones con daños exigen una descripción y no cambian datos ni historial si falta. Se agregó la comprobación al test de devolución.
- Una reserva de días completos no se puede finalizar durante su último día. Solo al día siguiente, evitando liberar prematuramente el recurso. La interfaz y la regla coinciden; se agregó un test del límite y de la finalización válida.
- El servidor normaliza barras de Windows antes de comprobar el directorio permitido. Esto hace que el control de rutas y su prueba funcionen también en Linux, donde ejecuta GitHub Actions.
- El workflow verifica también las reglas SQL en PostgreSQL embebido y se ejecuta con cambios en develop.

## Verificación

Ejecutar `npm ci`, `npx playwright install chromium`, `npm run qa` y `npm run test:db`. Los resultados actualizados se generan en reports/index.html. La instalación del navegador es necesaria la primera vez para esta versión de Playwright.

## Límites y diferencia con develop

Este PR parte del commit inicial de main y contiene una implementación distinta de la base actual en develop. Incluye salas, aulas, eventos y parqueos, y cambia las reservas por horario a solicitudes por días completos con aprobación administrativa. Estas decisiones amplían el alcance del avance original.

La revisión corrige esta propuesta en su propia rama; no la integra en main ni reemplaza develop. Antes de integrarla hay que decidir qué versión conservar y conciliar los cambios con el flujo acordado develop → main.

El portal guarda cuentas y datos en el navegador; sus roles no son una barrera de seguridad de servidor. Los módulos Supabase incluidos no están conectados al portal. Las comprobaciones SQL usan auth simulado: no prueban tokens reales ni red. La concurrencia entre pestañas es diferente de la concurrencia entre conexiones PostgreSQL; esta última necesita una base de pruebas y no se ejecutó sin ella.

Cambios realizados con apoyo de IA; revisar y comprender antes de incorporar a la entrega académica.
