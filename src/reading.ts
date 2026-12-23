import {
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). Relevant sections
 * were read before its notes were written. DOI metadata was checked against Crossref on
 * 12 December 2026. */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string;
  readonly catalogId: string;
  readonly checkedUtc: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** The Challenge card also points at three sources from inside its own panel: the Further reading
 * entries with these DOIs, under the short names the card's links show. */
const OPTIMIZED_FSS = '10.1145/2976749.2978429';
const DPF = '10.1007/978-3-642-55220-5_35';
const FSS = '10.1007/978-3-662-46803-6_12';
const SHORT_NAMES: Readonly<Record<string, string>> = {
  [OPTIMIZED_FSS]: 'Boyle, Gilboa and Ishai (2016)',
  [DPF]: 'Gilboa and Ishai (2014)',
  [FSS]: 'Boyle, Gilboa and Ishai (2015)',
};

function paperFromList(doi: string): ReadingPaper {
  const record = READING_LIST.find((entry) => entry.doi === doi);
  if (!record) throw new Error(`The Challenge cites ${doi}, which is not in src/reading.json.`);
  return {
    doi: record.doi,
    cite: record.citation.replace(/\.$/, ''),
    short: SHORT_NAMES[doi]!,
    library: record.catalogId,
    checkedUtc: record.checkedUtc,
  };
}

/** The Further reading entries the Challenge card cites, with the card's own sentence. The same
 * sentences close those entries' notes in src/reading.json. */
export const EXHIBIT_NOTES = {
  challenge: [
    { paper: OPTIMIZED_FSS, why: 'One key alone hides the point function, and the outputs of the two keys add up to it. The construction is built from a pseudorandom generator (here AES), so the hiding rests on AES.' },
    { paper: DPF, why: 'The first definition of a DPF and its use for two-server PIR: why one server’s key should not show the index.' },
    { paper: FSS, why: 'Its security game: two functions are chosen, and the adversary must tell which one a key was made for. The first exercise plays this game with targets 3 and 12.' },
  ],
} as const;

const CARD_READING: ReadingData = {
  papers: Object.fromEntries(Object.keys(SHORT_NAMES).map((doi) => [doi, paperFromList(doi)])),
  exhibits: EXHIBIT_NOTES,
  labels: {},
};

export function withReading(id: keyof typeof EXHIBIT_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(CARD_READING, id, card);
}
