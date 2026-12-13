import { test, expect } from '@playwright/test';
test('navegación entre el panel existente y el portal integrado', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Resumen general' })).toBeVisible();
  await page.getByRole('link', { name: 'Solicitudes del campus' }).click();
  await expect(page).toHaveURL(/campus.html/);
  await expect(page.locator('#app')).not.toContainText('Cargando portal');
  await expect(page.locator('input').first()).toBeVisible();
  await page.getByLabel('Número de carnet o correo').fill('UL-2026-0001');
  await page.getByLabel('Contraseña', { exact: true }).fill('Usuario2026!');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible();
  expect(
    await page
      .locator('img')
      .evaluateAll((images) => images.every((img) => img.complete && img.naturalWidth > 0)),
  ).toBe(true);
  await page.getByRole('link', { name: 'Volver a gestión de equipos por horario' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen general' })).toBeVisible();
  expect(errors).toEqual([]);
});
