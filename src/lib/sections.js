/**
 * The story's table of contents: themed groups (A, B, C...) and the sections in
 * each, in page order. Section codes (A01, A02...) are derived from position,
 * so adding or moving a section renumbers everything consistently.
 */
export const GROUPS = [
  {
    key: 'A',
    label: 'What happened',
    sections: [
      ['swing', 'The swing'],
      ['county-swing', 'County swings'],
      ['county-grid', 'County grid'],
      ['counties', 'County map'],
      ['seats', 'Votes vs seats'],
      ['competition', 'Competition'],
      ['results-vs-lean', 'Results vs lean'],
    ],
  },
  {
    key: 'B',
    label: 'Voter choice',
    sections: [
      ['voter-choice', 'Uncontested seats'],
      ['ballot-choice', 'General Assembly'],
    ],
  },
  {
    key: 'C',
    label: 'How the maps shape results',
    sections: [
      ['mapswap', 'The map swap'],
      ['partisan-river', 'Landscape'],
      ['plans', 'Plan comparison'],
      ['seat-mix', 'Seating charts'],
    ],
  },
  {
    key: 'D',
    label: 'Fair maps',
    sections: [
      ['wave-risk', 'The other way'],
      ['benchmark', 'The benchmark'],
      ['representation', 'Representation'],
      ['chambers', 'All chambers'],
    ],
  },
  {
    key: 'E',
    label: 'Explore & method',
    sections: [
      ['precincts', 'Precinct X-Ray'],
      ['notes', 'Method'],
    ],
  },
];

export const SECTIONS = GROUPS.flatMap((g) =>
  g.sections.map(([id, label], i) => ({ id, label, group: g.key, code: `${g.key}${String(i + 1).padStart(2, '0')}` })),
);

/** id → code, e.g. "wave-risk" → "D01". */
export const SECTION_CODE = Object.fromEntries(SECTIONS.map((s) => [s.id, s.code]));
