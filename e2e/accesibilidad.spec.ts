import type { AccountName } from './fixtures/data';
import { accessibilityViolations } from './support/accessibility';
import { expect, loaded, test } from './support/session';

/** Una pantalla de cada tipo por rol: tableros, listas con filtros, gráficas y tablas. */
const SCREENS: [AccountName, string][] = [
  ['student', '/dashboard'],
  ['student', '/dashboard/student/courses'],
  ['student', '/dashboard/student/certificates'],
  ['examiner', '/dashboard'],
  ['examiner', '/dashboard/examiner/grading'],
  ['admin', '/dashboard'],
  ['admin', '/dashboard/admin/users'],
];

for (const [account, path] of SCREENS) {
  test(`${path} (${account}) cumple WCAG 2.1 AA`, async ({ page, signIn }) => {
    await signIn(account);
    await page.goto(path);
    await loaded(page);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}
