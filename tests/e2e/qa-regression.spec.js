import { test, expect } from '@playwright/test';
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
test('QA-NAV-02 categoría al recargar, atrás/adelante y rutas fuera del rol', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: '+ Nueva solicitud', exact: true }).click();
  await page.getByRole('button', { name: 'Audífonos', exact: false }).click();
  await expect(page).toHaveURL(/#catalog\/headphones$/);
  await page.getByRole('button', { name: 'Cargadores', exact: false }).click();
  await page.goBack();
  await expect(page.locator('.catalog-categories .selected')).toContainText('Audífonos');
  await page.goForward();
  await expect(page.locator('.catalog-categories .selected')).toContainText('Cargadores');
  await page.reload();
  await expect(page.locator('.catalog-categories .selected')).toContainText('Cargadores');
  await page.goto('/#inventory');
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible();
  await expect(page.locator('#add-equipment')).toHaveCount(0);
});
test('QA-XSS-01 contenido HTML se representa como texto y no se ejecuta', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: '+ Nueva solicitud', exact: true }).click();
  await page
    .locator('.campus-resource-card')
    .filter({ hasText: 'Cargador USB-C' })
    .getByRole('button', { name: 'Solicitar', exact: true })
    .click();
  const payload = '<img src=x onerror="window.qaExecuted=true">';
  await page.getByLabel('Motivo de la solicitud').fill(payload);
  await page.getByRole('button', { name: 'Enviar solicitud', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.goto('/#requests');
  const row = page
    .getByRole('row')
    .filter({ hasText: 'Cargador USB-C' })
    .filter({ hasText: 'Pendiente' });
  await row.getByRole('button', { name: 'Ver solicitud', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText(payload);
  await expect(page.locator('#modal img')).toHaveCount(0);
  expect(await page.evaluate(() => window.qaExecuted)).toBeUndefined();
});
test('QA-DAT-06 datos dañados muestran error sin borrar ni reemplazar', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión', exact: true })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('ulacit-campus-v1', '{datos-corruptos'));
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'No se pudo abrir el portal local' }),
  ).toBeVisible();
  await expect(page.locator('#main')).toContainText('conservaron sin cambios');
  expect(await page.evaluate(() => localStorage.getItem('ulacit-campus-v1'))).toBe(
    '{datos-corruptos',
  );
});
test('QA-LOCAL-01 recursos locales, tipos HTTP, aislamiento del build y pantalla pequeña', async ({
  page,
}) => {
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await login(page);
  await page.getByRole('link', { name: '+ Nueva solicitud', exact: true }).click();
  const logo = await page.request.get('/assets/ulacit-oficial-blanco.webp');
  expect(logo.status()).toBe(200);
  expect(logo.headers()['content-type']).toBe('image/webp');
  expect((await page.request.get('/config.local.js')).status()).toBe(404);
  expect((await page.request.get('/..%5cpackage.json')).status()).toBe(403);
  expect(
    requests.filter((url) => !['127.0.0.1', 'localhost'].includes(new URL(url).hostname)),
  ).toEqual([]);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('QA-TEC-01 teclado: saltar contenido, cerrar modal y recuperar foco', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: '+ Nueva solicitud', exact: true }).click();
  await page.getByRole('link', { name: 'Saltar al contenido', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: 'Recursos y espacios', exact: true }),
  ).toBeVisible();
  await expect(page.locator('#main')).toBeFocused();
  const opener = page
    .locator('.campus-resource-card')
    .filter({ hasText: 'Cargador USB-C' })
    .getByRole('button', { name: 'Solicitar', exact: true });
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(opener).toBeFocused();
  await opener.click();
  await page.getByLabel('Motivo de la solicitud').fill(' ');
  await page.getByRole('button', { name: 'Enviar solicitud', exact: true }).click();
  await expect(page.locator('#modal .form-error')).toContainText('Motivo');
  await expect(page.locator('#modal .form-error')).toBeFocused();
});
