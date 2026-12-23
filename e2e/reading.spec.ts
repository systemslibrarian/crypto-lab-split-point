import { expect, test } from '@playwright/test';
import { boot } from './gate';

const expected = [
  ['doi:10.1145/2976749.2978429', 'https://doi.org/10.1145/2976749.2978429'],
  ['doi:10.1007/978-3-642-55220-5_35', 'https://doi.org/10.1007/978-3-642-55220-5_35'],
  ['doi:10.1007/978-3-662-46803-6_12', 'https://doi.org/10.1007/978-3-662-46803-6_12'],
  ['doi:10.1109/SFCS.1995.492461', 'https://doi.org/10.1109/SFCS.1995.492461'],
  ['doi:10.1109/sp.2007.23', 'https://doi.org/10.1109/sp.2007.23'],
  ['doi:10.4230/lipics.itc.2025.8', 'https://doi.org/10.4230/lipics.itc.2025.8'],
  ['doi:10.1109/jproc.2026.3716615', 'https://doi.org/10.1109/jproc.2026.3716615'],
] as const;

test('Further reading is visible on initial load outside main in pinned order', async ({ page }) => {
  await boot(page);
  const section = page.locator('#further-reading');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible();
  await expect(page.locator('main #further-reading')).toHaveCount(0);
  const links = section.locator('a');
  await expect(links).toHaveCount(expected.length);
  for (let index = 0; index < expected.length; index += 1) {
    await expect(links.nth(index)).toHaveText(expected[index]![0]);
    await expect(links.nth(index)).toHaveAttribute('href', expected[index]![1]);
  }
});
