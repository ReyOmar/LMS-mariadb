import { COURSE } from './fixtures/data';
import { errorToasts, expect, loaded, test } from './support/session';

const UNAVAILABLE = {
  status: 503,
  json: { statusCode: 503, message: 'El servicio no está disponible en este momento.' },
};

test('una carga que falla se recupera sola, sin avisos', async ({ page, signIn }) => {
  await signIn('student');
  let failing = true;
  await page.route('**/api/students/metrics', (route) => (failing ? route.fulfill(UNAVAILABLE) : route.continue()));
  await page.goto('/dashboard');
  await expect(page.getByText('No se pudo cargar')).toBeVisible();

  failing = false;
  // Se reintenta sola cada 10 s mientras se ve, sin pulsar nada.
  await expect(page.getByText(COURSE.title).first()).toBeVisible({ timeout: 15_000 });
  await expect(errorToasts(page)).toHaveCount(0);
});

test('si el historial legal no carga, lo dice en vez de mostrarlo vacío', async ({ page, signIn }) => {
  await signIn('admin');
  let failing = true;
  await page.route('**/api/settings/legal-versions', (route) =>
    failing ? route.fulfill(UNAVAILABLE) : route.continue(),
  );
  await page.goto('/dashboard/admin/landing-settings');
  await page.getByRole('tab', { name: 'Textos legales' }).click();

  // Sin la lista no se sabe si hay versiones: decir que no hay ninguna sería falso.
  await expect(page.getByText('No se pudo cargar')).toBeVisible();
  await expect(page.getByText(/Todavía no hay versiones registradas/)).toHaveCount(0);
  await expect(errorToasts(page)).toHaveCount(0);

  failing = false;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText('No se pudo cargar')).toHaveCount(0);
  await expect(page.getByText(/Todavía no hay versiones registradas|Vigente/).first()).toBeVisible();
});

test('un refresco en segundo plano que falla no avisa ni borra lo que se ve', async ({ page, signIn }) => {
  await signIn('admin');
  await page.goto('/dashboard');
  await loaded(page);
  const figures = page.getByText('Matrículas por curso');
  await expect(figures).toBeVisible();

  // El servidor dice que se perdieron avisos, como tras reiniciarse, y la recarga de las cifras falla.
  let reset = true;
  await page.route('**/api/realtime/events**', async (route) => {
    if (!reset) return route.continue();
    reset = false;
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), reset: true } });
  });
  let fail = true;
  await page.route('**/api/dashboards/admin', (route) =>
    fail ? ((fail = false), route.fulfill(UNAVAILABLE)) : route.continue(),
  );
  await page.waitForResponse(
    (response) => response.url().endsWith('/api/dashboards/admin') && response.status() === 503,
  );

  // Un aviso saldría en el acto, al fallar: se da un segundo de margen y se comprueba que no hay.
  await page.waitForTimeout(1_000);
  await expect(errorToasts(page)).toHaveCount(0);
  await expect(figures).toBeVisible();
});

test('con una versión nueva publicada, la página se recarga sola', async ({ page, signIn }) => {
  await signIn('student');
  // El código del apartado es de la versión anterior: la primera vez ya no está en el servidor.
  let missing = true;
  await page.route(/\/_next\/static\/chunks\/app\/dashboard\/student\/certificates\/.*\.js$/, (route) =>
    missing ? ((missing = false), route.fulfill({ status: 404, body: 'Not found' })) : route.continue(),
  );
  await page.goto('/dashboard/student/courses');
  await loaded(page);

  const reload = page.waitForEvent('load');
  await page.getByRole('link', { name: 'Certificados' }).first().click();
  await reload;
  await expect(page.getByRole('heading', { level: 1, name: 'Mis certificados' })).toBeVisible();
  expect(missing).toBe(false);
});
