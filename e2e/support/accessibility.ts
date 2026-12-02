import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** Lo que incumple WCAG 2.1 AA en la página tal y como se ve ahora; vacío si cumple. */
export async function accessibilityViolations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  return violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html}`);
}
