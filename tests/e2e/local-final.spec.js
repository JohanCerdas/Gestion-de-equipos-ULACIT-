import { test, expect } from '@playwright/test';

test('una sola aplicación, sesión compartida entre entradas y exportación filtrada', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Número de carnet o correo').fill('UL-ADM-0001');
  await page.getByLabel('Contraseña', { exact: true }).fill('Admin2026!');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('administracion.png'), fullPage: true });
  await page.goto('/campus.html#history');
  await expect(page.getByRole('heading', { name: 'Historial general' })).toBeVisible();
  await page.getByRole('searchbox').fill('SIN-COINCIDENCIAS');
  await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('historial-ulacit.csv');
  const stream = await file.createReadStream();
  let content = '';
  for await (const chunk of stream) content += chunk.toString();
  expect(content.trim().split('\r\n')).toHaveLength(1);
  await page.evaluate(() => sessionStorage.setItem('ulacit-campus-session-expires', '1'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Iniciar sesión', exact: true })).toBeVisible();
});
