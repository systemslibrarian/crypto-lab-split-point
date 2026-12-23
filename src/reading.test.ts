import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXHIBIT_NOTES, READING_LIST, withReading } from './reading';

const expected = [
  '10.1145/2976749.2978429',
  '10.1007/978-3-642-55220-5_35',
  '10.1007/978-3-662-46803-6_12',
  '10.1109/SFCS.1995.492461',
  '10.1109/sp.2007.23',
  '10.4230/lipics.itc.2025.8',
  '10.1109/jproc.2026.3716615',
] as const;

/** The exhibits the labels and notes name, with the element id of each on the page. */
const EXHIBIT_IDS: Readonly<Record<string, string>> = {
  'Exhibit 1 — Tree Microscope': 'tree-microscope',
  'Exhibit 2 — Private Shelf': 'private-shelf',
  'Exhibit 3 — Query Scale': 'query-scale',
  'Exhibit 4 — Trust Boundary': 'trust-boundary',
  Challenge: 'challenge',
};

const html = readFileSync('index.html', 'utf8');

describe('Further reading data', () => {
  it('pins the seven selected catalog sources and their check dates', () => {
    expect(READING_LIST.map((record) => record.doi)).toEqual(expected);
    expect(READING_LIST.map((record) => record.catalogId)).toEqual([
      'EP2018-0707', 'CL16423', 'CL16425', 'CL19763', 'CL18199', 'CL3845', 'CL046',
    ]);
    expect(READING_LIST.map((record) => record.checkedUtc)).toEqual([
      '2026-12-12', '2026-12-12', '2026-12-12', '2026-12-12', '2026-12-23', '2026-12-23', '2026-12-23',
    ]);
    const markup = html.slice(
      html.indexOf('<!-- BEGIN GENERATED FURTHER READING -->'),
      html.indexOf('<!-- END GENERATED FURTHER READING -->'),
    );
    for (const doi of expected) {
      expect(markup).toContain(`href="https://doi.org/${doi}"`);
      expect(markup).toContain(`>doi:${doi}</a>`);
    }
  });

  it('names only real exhibit ids and keeps Challenge card notes free of decimal fractions', () => {
    for (const id of ['tree-microscope', 'private-shelf', 'query-scale', 'trust-boundary']) {
      expect(html).toContain(`id="${id}"`);
    }
    expect(readFileSync('src/student-challenge.ts', 'utf8')).toContain("section.id = 'challenge'");
    const named = new Set<string>();
    for (const record of READING_LIST) {
      for (const label of record.label.split(', ')) {
        named.add(label);
        expect(record.note).toContain(`${label}: `);
      }
    }
    expect([...named].sort()).toEqual(Object.keys(EXHIBIT_IDS).sort());
    // The exhibit strip links the same five places, in page order.
    expect([...html.matchAll(/class="exhibit-strip-item" href="#([^"]+)"/g)].map((match) => match[1]))
      .toEqual(Object.values(EXHIBIT_IDS));
    const card = withReading('challenge', { construction: 'c', game: 'g', budget: 'b', predict: 'p' });
    expect(card.notes?.join(' ')).not.toMatch(/\b\d+\.\d+\b/);
    // The card's sentence is the one that closes that source's Further reading note.
    for (const entry of EXHIBIT_NOTES.challenge) {
      expect(READING_LIST.find((record) => record.doi === entry.paper)?.note.endsWith(entry.why)).toBe(true);
    }
  });

  it('keeps README source links synchronized', () => {
    const readme = readFileSync('README.md', 'utf8');
    for (const doi of expected) expect(readme).toContain(`doi:${doi}`);
  });
});
