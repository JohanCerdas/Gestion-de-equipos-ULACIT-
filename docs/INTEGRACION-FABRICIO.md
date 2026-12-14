> Documento histórico. El alcance vigente es la aplicación local sin Supabase descrita en [ENTREGA-LOCAL.md](ENTREGA-LOCAL.md). Las tareas de backend y las dos interfaces separadas ya no aplican.

# Integración en develop

Fecha: 13 de diciembre de 2026.

Se incorpora el historial del PR 2 mediante un merge a develop. La entrada principal, sus datos locales y los flujos originales se conservan. El menú Solicitudes del campus abre el portal de Fabricio y permite regresar al panel por horario.

## Ajustes

- Compilación Vite con dos páginas y recursos incluidos en dist.
- Dependencias y archivo de instalación unificados; corrección de incompatibilidad de esbuild y actualizaciones de dependencias indirectas. npm audit informa cero vulnerabilidades al validar esta entrega.
- Pruebas separadas por módulo, incluyendo navegación e inicio de sesión en el portal compilado con Vite.
- Validación única en GitHub para develop y PR hacia main, con pruebas SQL añadidas.
- Esquema inicial anterior archivado íntegramente para evitar crear las mismas tablas dos veces.
- Código recibido formateado con las reglas existentes y ajustes de lint sin cambiar sus reglas de negocio.

## Verificación local

- ESLint y formato: correctos.
- Compilación de producción: correcta.
- Jest: 75 pruebas correctas.
- Playwright: 29 pruebas correctas en la ejecución final, incluyendo escritorio y móvil. Una ejecución previa tuvo dos tiempos de espera; la repetición completa pasó sin ampliar los tiempos ni omitir casos.
- PostgreSQL embebido: 41 comprobaciones correctas, con Auth simulado.

## Alcance

El panel por horas y el portal por días mantienen almacenes locales independientes. No se convierten ni se borran datos anteriores. Las cuentas del portal son de demostración; no hay autenticación ni persistencia remotas conectadas. Falta conectar ambos módulos a un backend compartido y definir la equivalencia entre sus modelos.

La integración no publica una versión nueva en main ni aplica migraciones a un servicio externo. El equipo continúa trabajando en develop; la entrega a main se realiza después de la revisión de Johan.
