import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { READING_DATA, readingSectionMarkup, withReading } from './reading';

const expected = [
  '10.1145/2976749.2978429',
  '10.1007/978-3-642-55220-5_35',
  '10.1007/978-3-662-46803-6_12',
  '10.1109/SFCS.1995.492461',
] as const;

describe('Further reading data', () => {
  it('pins the four selected catalog sources and Crossref check date', () => {
    expect(Object.values(READING_DATA.papers).map((paper) => paper.doi)).toEqual(expected);
    expect(Object.values(READING_DATA.papers).map((paper) => paper.library)).toEqual([
      'EP2018-0707', 'CL16423', 'CL16425', 'CL19763',
    ]);
    expect(Object.values(READING_DATA.papers).every((paper) => paper.checkedUtc === '2026-12-12')).toBe(true);
    const markup = readingSectionMarkup();
    for (const doi of expected) {
      expect(markup).toContain(`href="https://doi.org/${doi}"`);
      expect(markup).toContain(`>doi:${doi}</a>`);
    }
  });

  it('names only real exhibit ids and keeps Challenge card notes free of decimal fractions', () => {
    const html = readFileSync('index.html', 'utf8');
    for (const id of ['tree-microscope', 'private-shelf', 'query-scale', 'trust-boundary']) {
      expect(html).toContain(`id="${id}"`);
    }
    expect(readFileSync('src/student-challenge.ts', 'utf8')).toContain("section.id = 'challenge'");
    const card = withReading('challenge', { construction: 'c', game: 'g', budget: 'b', predict: 'p' });
    expect(card.notes?.join(' ')).not.toMatch(/\b\d+\.\d+\b/);
  });

  it('keeps README source links synchronized', () => {
    const readme = readFileSync('README.md', 'utf8');
    for (const doi of expected) expect(readme).toContain(`doi:${doi}`);
  });
});
