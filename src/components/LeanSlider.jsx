import React, { useMemo, useState } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { PARTY } from '../lib/data';
import { districtPrefix, share } from '../lib/tabular';
import { LEANS, SWING_LIMIT } from '../lib/lean';

const WIDTH = 1160;
const COLS = 7;
const TILE_H = 84;
const GAP = 6;

/** Tile colours by the party a district leans to; text stays dark on all three. */
const TILE_FILL = { D: '#dbe4f7', R: '#fbdcde', Even: '#e8e6ef' };

/** Party a margin leans to; anything that would print as 0.0 is even. */
const partyOf = (margin) => (Math.abs(margin) < 0.05 ? 'Even' : margin > 0 ? 'D' : 'R');

/** Margin in points as a party-first label: 5 → "D+5.0", -0.2 → "R+0.2". */
const fmtMargin = (margin) =>
  partyOf(margin) === 'Even' ? 'Even' : `${partyOf(margin)}+${Math.abs(margin).toFixed(1)}`;

/**
 * Seat counts for one chamber at a slider position, and the nearest district on
 * each side that would change next.
 *
 * @param {Array<{district:number, base:number}>} districts margins in points, D positive
 * @param {number} swing slider position in margin points, D positive
 * @returns {{rows:Array<object>, seatsD:number, seatsR:number, even:number, netD:number, netR:number, nextD:object|null, nextR:object|null}}
 */
function score(districts, swing) {
  const rows = districts.map((d) => {
    const margin = d.base + swing;
    const party = partyOf(margin);
    return { ...d, margin, party, baseParty: partyOf(d.base), changed: party !== partyOf(d.base) };
  });
  const count = (list, party, key) => list.filter((r) => r[key] === party).length;
  const towardD = rows.filter((r) => r.party !== 'D').sort((a, b) => b.base - a.base)[0] || null;
  const towardR = rows.filter((r) => r.party !== 'R').sort((a, b) => a.base - b.base)[0] || null;
  return {
    rows,
    seatsD: count(rows, 'D', 'party'),
    seatsR: count(rows, 'R', 'party'),
    even: count(rows, 'Even', 'party'),
    netD: count(rows, 'D', 'party') - count(rows, 'D', 'baseParty'),
    netR: count(rows, 'R', 'party') - count(rows, 'R', 'baseParty'),
    nextD: towardD,
    nextR: towardR,
  };
}

/** Signed seat change, e.g. 3 → "+3", 0 → "0". */
const fmtChange = (n) => (n > 0 ? `+${n}` : `${n}`);

/**
 * Section A08: one slider that moves every district in all three chambers by the
 * same number of margin points, each from its own lean, so the same step can
 * flip seats in one chamber and none in another.
 *
 * @param {object} props component props
 * @param {object} props.plans plan lists keyed by chamber
 * @param {Array<{key:string, label:string}>} props.chambers chambers in display order
 */
export default function LeanSlider({ plans, chambers }) {
  const [leanKey, setLeanKey] = useState('composite');
  const [swing, setSwing] = useState(0);
  const [query, setQuery] = useState('');
  const lean = LEANS.find((l) => l.key === leanKey) || LEANS[0];

  const boards = useMemo(
    () =>
      (chambers || []).map((c) => {
        const current = (plans?.[c.key] || []).find((p) => p.role === 'current');
        const districts = (current?.districts || [])
          .filter((d) => d[leanKey] != null)
          // Margin = D share minus R share, in points, of the two-party vote.
          .map((d) => ({ district: Number(d.district), lean: d[leanKey], base: (d[leanKey] - 0.5) * 200 }))
          .sort((a, b) => a.base - b.base || a.district - b.district);
        return { ...c, prefix: districtPrefix(c.label), districts };
      }),
    [plans, chambers, leanKey],
  );

  const scored = boards.map((b) => ({ ...b, ...score(b.districts, swing) }));
  const position = swing === 0 ? 'no shift' : `shifted ${fmtMargin(swing).replace('.0', '')}`;
  const needle = query.toLowerCase().replace(/[^a-z0-9]/g, '');

  /** Whether a district matches the search box: its number, or prefix + number. */
  const matches = (board, r) =>
    !needle || String(r.district) === needle || `${board.prefix}${r.district}`.toLowerCase() === needle;

  const summaryRows = () =>
    scored.map((b) => ({
      chamber: b.label,
      lean_measure: lean.label,
      margin_shift_pts_toward_d: swing,
      seats_total: b.rows.length,
      dem_leaning_seats: b.seatsD,
      rep_leaning_seats: b.seatsR,
      even_seats: b.even,
      dem_seat_change: b.netD,
      rep_seat_change: b.netR,
      next_toward_d_district: b.nextD ? `${b.prefix} ${b.nextD.district}` : null,
      next_toward_d_at: b.nextD ? fmtMargin(-b.nextD.base) : null,
      next_toward_r_district: b.nextR ? `${b.prefix} ${b.nextR.district}` : null,
      next_toward_r_at: b.nextR ? fmtMargin(-b.nextR.base) : null,
    }));

  const districtRows = (b) => () =>
    b.rows.map((r) => ({
      chamber: b.label,
      district: `${b.prefix} ${r.district}`,
      lean_measure: lean.label,
      dem_lean_share: share(r.lean),
      lean_margin: fmtMargin(r.base),
      margin_shift_pts_toward_d: swing,
      shifted_margin: fmtMargin(r.margin),
      shifted_party: r.party,
      changed_party: r.changed,
    }));

  /** "SD 48 at D+7.4": the next district to change in one direction, and where. */
  const nextText = (b, r) => (r ? `${b.prefix} ${r.district} at ${fmtMargin(-r.base)}` : '—');

  return (
    <Section
      id="lean-slider"
      kicker="Lean slider · all chambers"
      title="Move every district by the same margin and see which seats change"
      lede={`Each district starts at its own lean. D+1 on the slider moves every district's margin 1 point toward Democrats; R+1 moves it 1 point toward Republicans. R+5 means the Republican share exceeds the Democratic share by 5 points.`}
      footer={`A uniform what-if on past results, not a forecast. Lean is the current plan's districts scored on the ${lean.long}; margin = D share minus R share of the two-party vote. "Next" is the slider position at which the closest remaining district would change.`}
    >
      <div className="chart-toggle" role="group" aria-label="Which past results define district lean">
        <span>District lean:</span>
        {LEANS.map((l) => (
          <button
            key={l.key}
            type="button"
            className={leanKey === l.key ? 'is-active' : ''}
            aria-pressed={leanKey === l.key}
            onClick={() => setLeanKey(l.key)}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div className="chart-toggle swing-control">
        <label htmlFor="lean-slider-range">
          Shift every district: <strong>{swing === 0 ? 'none' : fmtMargin(swing).replace('.0', '')}</strong>
        </label>
        <span>R+{SWING_LIMIT}</span>
        <input
          id="lean-slider-range"
          type="range"
          min={-SWING_LIMIT}
          max={SWING_LIMIT}
          step="1"
          value={swing}
          onChange={(e) => setSwing(Number(e.target.value))}
        />
        <span>D+{SWING_LIMIT}</span>
        <button type="button" disabled={swing <= -SWING_LIMIT} onClick={() => setSwing(swing - 1)}>R +1</button>
        <button type="button" disabled={swing >= SWING_LIMIT} onClick={() => setSwing(swing + 1)}>D +1</button>
        <button type="button" disabled={swing === 0} onClick={() => setSwing(0)}>Reset</button>
      </div>

      <figure className="chart">
        <FigureTools name={`lean-slider-summary-${leanKey}`} title="Seats by chamber" data={summaryRows} image={false} />
        <figcaption>Seats leaning each way, {position}</figcaption>
        <div className="table-scroll">
          <table className="metric-table th-story-table">
            <thead>
              <tr>
                <th scope="col">Chamber</th>
                <th scope="col" className="num">R seats</th>
                <th scope="col" className="num">D seats</th>
                <th scope="col" className="num">Change</th>
                <th scope="col">Next toward R</th>
                <th scope="col">Next toward D</th>
              </tr>
            </thead>
            <tbody>
              {scored.map((b) => (
                <tr key={b.key}>
                  <th scope="row">{b.label}</th>
                  <td className="num">{b.seatsR} of {b.rows.length}</td>
                  <td className="num">{b.seatsD} of {b.rows.length}</td>
                  <td className="num">
                    R {fmtChange(b.netR)} · D {fmtChange(b.netD)}
                    {b.even ? ` · ${b.even} even` : ''}
                  </td>
                  <td>{nextText(b, b.nextR)}</td>
                  <td>{nextText(b, b.nextD)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </figure>

      <div className="chart-toggle">
        <label htmlFor="lean-slider-find">Find a district:</label>
        <input
          id="lean-slider-find"
          type="search"
          value={query}
          placeholder="e.g. HD 105 or 48"
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {scored.map((b) => {
        const cell = WIDTH / COLS;
        const height = Math.ceil(b.rows.length / COLS) * (TILE_H + GAP);
        return (
          <figure className="chart" key={b.key}>
            <FigureTools
              name={`lean-slider-${b.key}-${leanKey}`}
              title={`${b.label}: every district, ${position}`}
              subtitle={`${b.seatsR} R · ${b.seatsD} D leaning seats (${lean.label}); ordered from most Republican to most Democratic lean`}
              data={districtRows(b)}
              inline
            />
            <figcaption>
              {b.label}: {b.seatsR} R · {b.seatsD} D, ordered from most Republican to most Democratic lean
            </figcaption>
            <div className="chart-scroll">
              <svg
                className="slide-type"
                viewBox={`0 0 ${WIDTH} ${height}`}
                role="img"
                aria-label={`${b.rows.length} ${b.label} districts and their lean, ${position}`}
              >
                {b.rows.map((r, i) => {
                  const x = (i % COLS) * cell;
                  const y = Math.floor(i / COLS) * (TILE_H + GAP);
                  const mid = x + cell / 2;
                  return (
                    <g key={r.district} opacity={matches(b, r) ? 1 : 0.2}>
                      <title>{`${b.prefix} ${r.district}: lean ${fmtMargin(r.base)}, shifted ${fmtMargin(r.margin)}`}</title>
                      <rect
                        x={x + GAP / 2}
                        y={y + 2}
                        width={cell - GAP}
                        height={TILE_H}
                        rx="5"
                        fill={TILE_FILL[r.party]}
                        stroke={r.changed ? '#1c1a2b' : r.party === 'Even' ? '#8b87a3' : PARTY[r.party]}
                        strokeWidth={r.changed ? 3.5 : 1}
                      />
                      <text x={mid} y={y + 27} textAnchor="middle" className="bar-value">
                        {b.prefix} {r.district}
                      </text>
                      <text x={mid} y={y + 52} textAnchor="middle" className="axis-label">
                        {fmtMargin(r.margin)}
                      </text>
                      {swing !== 0 && (
                        <text x={mid} y={y + 76} textAnchor="middle" className="axis-label">
                          was {fmtMargin(r.base)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
            <div className="legend is-blocks">
              <span className="legend-item"><i style={{ background: TILE_FILL.R, border: `1px solid ${PARTY.R}` }} /> Leans Republican</span>
              <span className="legend-item"><i style={{ background: TILE_FILL.D, border: `1px solid ${PARTY.D}` }} /> Leans Democratic</span>
              <span className="legend-item"><i style={{ background: '#ffffff', border: '3px solid #1c1a2b' }} /> Changed from its starting lean</span>
            </div>
          </figure>
        );
      })}
    </Section>
  );
}
