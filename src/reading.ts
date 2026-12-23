import {
  renderReadingSection,
  withReadingNotes,
  type ReadingData,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';

/** Relevant sections were read before these notes were written. DOI metadata
 * was checked against Crossref on 12 December 2026. */
export const READING_DATA = {
  papers: {
    optimizedFss: {
      doi: '10.1145/2976749.2978429',
      cite: 'Elette Boyle, Niv Gilboa and Yuval Ishai, “Function Secret Sharing,” Proceedings of the 2016 ACM SIGSAC Conference on Computer and Communications Security, 2016, pp. 1292–1303',
      short: 'Boyle, Gilboa and Ishai (2016)',
      library: 'EP2018-0707',
      checkedUtc: '2026-12-12',
    },
    dpf: {
      doi: '10.1007/978-3-642-55220-5_35',
      cite: 'Niv Gilboa and Yuval Ishai, “Distributed Point Functions and Their Applications,” Lecture Notes in Computer Science, 2014, pp. 640–658',
      short: 'Gilboa and Ishai (2014)',
      library: 'CL16423',
      checkedUtc: '2026-12-12',
    },
    fss: {
      doi: '10.1007/978-3-662-46803-6_12',
      cite: 'Elette Boyle, Niv Gilboa and Yuval Ishai, “Function Secret Sharing,” Lecture Notes in Computer Science, 2015, pp. 337–367',
      short: 'Boyle, Gilboa and Ishai (2015)',
      library: 'CL16425',
      checkedUtc: '2026-12-12',
    },
    pir: {
      doi: '10.1109/SFCS.1995.492461',
      cite: 'B. Chor, O. Goldreich, E. Kushilevitz and M. Sudan, “Private information retrieval,” Proceedings of IEEE 36th Annual Foundations of Computer Science, 1995, pp. 41–50',
      short: 'Chor et al. (1995)',
      library: 'CL19763',
      checkedUtc: '2026-12-12',
    },
  },
  exhibits: {
    'tree-microscope': [
      { paper: 'optimizedFss', why: 'The optimized tree construction explains the seed correction, control bits and full-domain evaluation shown here.' },
      { paper: 'fss', why: 'Algorithms one and two give the earlier tree-construction lineage and the formal function-sharing syntax.' },
    ],
    'private-shelf': [
      { paper: 'dpf', why: 'The DPF definition and two-server PIR reduction explain why each server can fold its own share without receiving the target index.' },
      { paper: 'pir', why: 'The basic two-database protocol supplies the full-length random-subset XOR baseline used by this comparison.' },
    ],
    'query-scale': [
      { paper: 'optimizedFss', why: 'The optimized construction and full-domain evaluation distinction explain compact query keys alongside linear server work.' },
      { paper: 'pir', why: 'The basic protocol gives one query bit per database position for each server before later communication improvements.' },
    ],
    'trust-boundary': [
      { paper: 'optimizedFss', why: 'The verifiable-key discussion checks whether client keys encode an allowed function; it does not authenticate a server answer.' },
      { paper: 'dpf', why: 'The privacy definition is explicitly a one-key view, so giving one server both keys leaves that model.' },
    ],
    challenge: [
      { paper: 'optimizedFss', why: 'One key alone hides the point function, and the outputs of the two keys add up to it. The construction is built from a pseudorandom generator (here AES), so the hiding rests on AES.' },
      { paper: 'dpf', why: 'The first definition of a DPF and its use for two-server PIR: why one server’s key should not show the index.' },
      { paper: 'fss', why: 'Its security game: two functions are chosen, and the adversary must tell which one a key was made for. The first exercise plays this game with targets 3 and 12.' },
    ],
  },
  labels: {
    'tree-microscope': 'Exhibit 1 — Tree Microscope',
    'private-shelf': 'Exhibit 2 — Private Shelf',
    'query-scale': 'Exhibit 3 — Query Scale',
    'trust-boundary': 'Exhibit 4 — Trust Boundary',
    challenge: 'Challenge',
  },
} as const satisfies ReadingData;

export function withReading(id: string, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(READING_DATA, id, card);
}

export function readingSectionMarkup(): string {
  return renderReadingSection(READING_DATA);
}
