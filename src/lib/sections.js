/**
 * The story's table of contents: themed groups (A, B, C...) and the sections in
 * each, in page order. Section codes (A01, A02...) are derived from position,
 * so adding or moving a section renumbers everything consistently.
 */
export const GROUPS = [
  {
    key: 'A',
    label: 'Results',
    sections: [
      ['swing', 'Statewide vote'],
      ['county-swing', 'County swings'],
      ['county-grid', 'County grid'],
      ['counties', 'County map'],
      ['seats', 'Votes and seats'],
      ['competition', 'Race margins'],
      ['results-vs-lean', 'Results vs lean'],
      ['lean-slider', 'Lean slider'],
    ],
  },
  {
    key: 'B',
    label: 'Contested races',
    sections: [
      ['voter-choice', 'Uncontested seats'],
      ['ballot-choice', 'General Assembly'],
    ],
  },
  {
    key: 'C',
    label: 'Maps compared',
    sections: [
      ['mapswap', 'Map change'],
      ['partisan-river', 'District shares'],
      ['plans', 'Plan comparison'],
      ['seat-mix', 'Seating charts'],
    ],
  },
  {
    key: 'D',
    label: 'Benchmarks',
    sections: [
      ['wave-risk', 'Swing scenarios'],
      ['benchmark', 'Ensemble benchmark'],
      ['representation', 'Representation'],
      ['chambers', 'All chambers'],
    ],
  },
  {
    key: 'E',
    label: 'Precincts & method',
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
