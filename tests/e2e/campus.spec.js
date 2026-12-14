import { test, expect } from '@playwright/test';
const day = (n) => {
  const d = new Date(Date.now() - 6 * 3600000 + n * 86400000);
  return d.toISOString().slice(0, 10);
};
async function login(page, role = 'user') {
  await page.goto('/');
  await page
    .getByLabel('Número de carnet o correo')
    .fill(role === 'admin' ? 'UL-ADM-0001' : 'UL-2026-0001');
  await page
    .getByLabel('Contraseña', { exact: true })
    .fill(role === 'admin' ? 'Admin2026!' : 'Usuario2026!');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible();
}
async function nav(page, name) {
  if (await page.getByRole('button', { name: 'Abrir menú', exact: true }).isVisible())
    await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Navegación principal' })
    .getByRole('link', { name: new RegExp(`^${name}(?: \\d+)?$`) })
    .click();
}
async function logout(page) {
  if (await page.getByRole('button', { name: 'Abrir menú', exact: true }).isVisible())
    await page.getByRole('button', { name: 'Abrir menú', exact: true }).click();
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
}
test('acceso, recursos por fecha, solicitud y persistencia', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión', exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('login.png'), fullPage: true });
  await page.getByLabel('Número de carnet o correo').fill('UL-2026-0001');
  await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('incorrectos');
  await login(page);
  await page.screenshot({ path: test.info().outputPath('dashboard.png'), fullPage: true });
  await expect(
    page.locator('nav').getByRole('link', { name: 'Inventario', exact: true }),
  ).toHaveCount(0);
  await nav(page, 'Recursos y espacios');
  await page.getByRole('button', { name: 'Cargadores', exact: false }).click();
  await page.getByLabel('Fecha de inicio', { exact: true }).fill(day(7));
  await page.getByLabel('Fecha final', { exact: true }).fill(day(7));
  await page.getByRole('button', { name: 'Consultar', exact: true }).click();
  await page.screenshot({ path: test.info().outputPath('catalog.png'), fullPage: true });
  await page
    .locator('.campus-resource-card')
    .filter({ hasText: 'Cargador USB-C' })
    .getByRole('button', { name: 'Solicitar', exact: true })
    .click();
  await expect(page.locator('#modal input[type="time"]')).toHaveCount(0);
  await page
    .getByLabel('Motivo de la solicitud')
    .fill('Necesito cargar la computadora para mi proyecto.');
  await page.getByRole('button', { name: 'Enviar solicitud', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await nav(page, 'Mis solicitudes');
  await expect(
    page.getByRole('row').filter({ hasText: 'Cargador USB-C' }).filter({ hasText: 'Pendiente' }),
  ).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mis solicitudes', exact: true })).toBeVisible();
  await expect(
    page.getByRole('row').filter({ hasText: 'Cargador USB-C' }).filter({ hasText: 'Pendiente' }),
  ).toHaveCount(1);
  await nav(page, 'Mi carnet');
  await expect(page.locator('.digital-card-number')).toContainText('UL-2026-0001');
  await page.screenshot({ path: test.info().outputPath('carnet.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
test('administrador propone otra fecha y usuario la acepta', async ({ page }) => {
  await login(page, 'admin');
  await nav(page, 'Solicitudes');
  const row = page.getByRole('row').filter({ hasText: 'Sala de estudio colaborativo' });
  await row.getByRole('button', { name: 'Revisar', exact: true }).click();
  await page.getByLabel('Respuesta del administrador').selectOption('propose');
  await page.getByLabel('Nueva fecha de inicio').fill(day(9));
  await page.getByLabel('Nueva fecha final').fill(day(9));
  await page
    .getByLabel('Mensaje para el usuario')
    .fill('La sala está disponible en esta nueva fecha.');
  await page.getByRole('button', { name: 'Enviar respuesta' }).click();
  await expect(row).toContainText('Fecha alternativa');
  await page.screenshot({ path: test.info().outputPath('admin-requests.png'), fullPage: true });
  await logout(page);
  await login(page);
  await nav(page, 'Mis solicitudes');
  await page
    .getByRole('row')
    .filter({ hasText: 'Sala de estudio colaborativo' })
    .getByRole('button', { name: 'Ver propuesta' })
    .click();
  await page.getByRole('button', { name: 'Confirmar respuesta' }).click();
  await expect(
    page.getByRole('row').filter({ hasText: 'Sala de estudio colaborativo' }),
  ).toContainText('Aprobada');
});
test('cinco activas, cancelación, evento y parqueo de emergencia', async ({ page }) => {
  await login(page);
  await nav(page, 'Eventos');
  await page.getByRole('link', { name: '+ Programar evento' }).click();
  await page.getByRole('button', { name: 'Programar', exact: true }).click();
  await page.getByLabel('Nombre del evento').fill('Taller de programación');
  await page.getByRole('dialog').getByLabel('Fecha de inicio', { exact: true }).fill(day(10));
  await page.getByRole('dialog').getByLabel('Fecha final', { exact: true }).fill(day(10));
  await page.getByLabel('Cantidad de personas').fill('30');
  await page
    .getByLabel('Motivo de la solicitud')
    .fill('Taller académico para estudiantes de ingeniería.');
  await page.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('button', { name: 'Parqueos de emergencia', exact: false }).click();
  await page
    .locator('.campus-resource-card')
    .first()
    .getByRole('button', { name: 'Solicitar', exact: true })
    .click();
  await page.getByLabel('Placa del vehículo').fill('ABC123');
  await page.getByLabel('Motivo de la emergencia').fill('Emergencia familiar y traslado urgente.');
  await page.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(
    page
      .locator('.campus-resource-card')
      .first()
      .getByRole('button', { name: 'Solicitar', exact: true }),
  ).toBeDisabled();
  await nav(page, 'Mis solicitudes');
  await expect(page.locator('.request-cap')).toContainText('5 / 5');
  const row = page.getByRole('row').filter({ hasText: 'Taller de programación' });
  await row.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar solicitud', exact: true }).click();
  await expect(row).toContainText('Cancelada');
  await expect(page.locator('.request-cap')).toContainText('4 / 5');
});
test('administrador registra devolución, crea carnet y el nuevo usuario inicia sesión', async ({
  page,
}) => {
  await login(page, 'admin');
  await nav(page, 'Préstamos y devoluciones');
  await page
    .locator('.loan-card')
    .filter({ hasText: 'Audífonos Sony' })
    .getByRole('button', { name: 'Registrar devolución' })
    .click();
  await page.getByLabel('Condición del equipo').selectOption('damaged');
  await page.getByLabel('Observaciones').fill('Cable dañado');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await nav(page, 'Inventario');
  await expect(page.getByRole('row').filter({ hasText: 'Audífonos Sony' })).toContainText(
    'En mantenimiento',
  );
  await nav(page, 'Usuarios y carnets');
  await page.getByRole('button', { name: '+ Crear usuario' }).click();
  await page.getByLabel('Nombre completo').fill('Ana Mora');
  await page.getByLabel('Correo electrónico').fill('ana@example.test');
  await page.getByLabel('Contraseña inicial').fill('Password123!');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  const row = page.getByRole('row').filter({ hasText: 'Ana Mora' });
  await expect(row).toBeVisible();
  const carnet = await row.locator('.carnet-code').innerText();
  expect(carnet).not.toBe('UL-2026-0001');
  await logout(page);
  await page.getByLabel('Número de carnet o correo').fill(carnet);
  await page.getByLabel('Contraseña', { exact: true }).fill('Password123!');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible();
  await expect(page.locator('.campus-main')).toContainText('Hola, Ana');
  await nav(page, 'Mis solicitudes');
  await expect(page.getByRole('row')).toHaveCount(0);
});
