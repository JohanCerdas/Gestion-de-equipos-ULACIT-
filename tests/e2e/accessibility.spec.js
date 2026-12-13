import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function audit(page, testInfo, name) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  await testInfo.attach(`accesibilidad-${name}`, {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });
  expect(
    results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
    })),
  ).toEqual([]);
}
async function login(page, role) {
  await page
    .getByLabel('Número de carnet o correo')
    .fill(role === 'admin' ? 'UL-ADM-0001' : 'UL-2026-0001');
  await page
    .getByLabel('Contraseña', { exact: true })
    .fill(role === 'admin' ? 'Admin2026!' : 'Usuario2026!');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Inicio', exact: true })).toBeVisible();
}
test('QA-A11Y-01 acceso, panel y formulario de solicitud sin violaciones WCAG detectadas', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión', exact: true })).toBeVisible();
  await audit(page, testInfo, 'acceso');
  await login(page, 'user');
  await audit(page, testInfo, 'panel-usuario');
  await page.getByRole('link', { name: '+ Nueva solicitud', exact: true }).click();
  await page
    .locator('.campus-resource-card')
    .filter({ hasText: 'Cargador USB-C' })
    .getByRole('button', { name: 'Solicitar', exact: true })
    .click();
  await audit(page, testInfo, 'formulario');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
test('QA-A11Y-02 administración y revisión sin violaciones WCAG detectadas', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await login(page, 'admin');
  await audit(page, testInfo, 'panel-admin');
  await page.goto('/#requests');
  await page
    .getByRole('row')
    .filter({ hasText: 'Sala de estudio colaborativo' })
    .getByRole('button', { name: 'Revisar', exact: true })
    .click();
  await audit(page, testInfo, 'revision');
});
