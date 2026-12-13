import { test, expect } from '@playwright/test';
async function login(page) {
  await page.goto('/');
  await page.getByLabel('Número de carnet o correo').fill('UL-2026-0001');
  await page.getByLabel('Contraseña', { exact: true }).fill('Usuario2026!');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible();
}
async function openRequest(page, name) {
  await page.goto('/#catalog');
  await expect(
    page.getByRole('heading', { name: 'Recursos y espacios', exact: true }),
  ).toBeVisible();
  await page
    .locator('.campus-resource-card')
    .filter({ hasText: name })
    .getByRole('button', { name: 'Solicitar', exact: true })
    .click();
  await page.getByLabel('Motivo de la solicitud').fill('Solicitud académica para prueba de cupo.');
}
test('dos pestañas no pueden superar el último cupo de cinco solicitudes', async ({
  page,
  context,
}) => {
  await login(page);
  await openRequest(page, 'Cargador USB-C');
  await page.getByRole('button', { name: 'Enviar solicitud', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  // Con cuatro activas, ambas pestañas abren un formulario antes de enviar.
  await openRequest(page, 'Laptop Lenovo');
  const other = await context.newPage();
  await login(other);
  await openRequest(other, 'Cargador USB-C');
  await Promise.all([
    page.getByRole('button', { name: 'Enviar solicitud', exact: true }).click(),
    other.getByRole('button', { name: 'Enviar solicitud', exact: true }).click(),
  ]);
  await expect
    .poll(async () => {
      const errors = await Promise.all([
        page.locator('#modal .form-error').textContent(),
        other.locator('#modal .form-error').textContent(),
      ]);
      return errors.join(' ');
    })
    .toContain('5 solicitudes activas');
  const count = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('ulacit-campus-v1')).requests.filter(
        (r) =>
          r.user_id === 'local-user' &&
          ['pending', 'approved', 'proposed', 'checked_out'].includes(r.status),
      ).length,
  );
  expect(count).toBe(5);
  const errors = await Promise.all([
    page.locator('#modal .form-error').textContent(),
    other.locator('#modal .form-error').textContent(),
  ]);
  expect(errors.join(' ')).toContain('5 solicitudes activas');
});
