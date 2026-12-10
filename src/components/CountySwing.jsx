import React, { useMemo } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import PartyMark from './PartyMark';
import { countyShifts, fmtLead, resolveCountyComparison } from '../lib/data';
import { countyShiftRows } from '../lib/tabular';

/** Smallest "nice" axis bound that covers the data: 0.25, 0.5, 1, 2 or 5. */
function niceMax(v) {
  for (const c of [0.25, 0.5, 1, 2, 5, 10]) {
    if (v <= c) return c;
  }
  return Math.ceil(v);
}

const BLUE = '#1f4bae';
const RED = '#db1623';
/** Colour for a county that did not move, so zero belongs to neither party. */
const FLAT = '#726d89';

/**
 * A shift as an unsigned size plus the party it moved toward, e.g. "2.3 D".
 * Neither direction is written as a negative number.
 *
 * @param {number} shift change in the Democratic two-party share (shares)
 * @returns {string} label for the row
 */
function shiftLabel(shift) {
  const pts = Math.abs(shift * 100).toFixed(1);
  if (pts === '0.0') return pts;
  return `${pts} ${shift > 0 ? 'D' : 'R'}`;
}

/**
 * Section A02 — county-level vote swing, as a three-column lollipop chart.
 *
 * Every county gets one row: the dot sits on a signed axis centred at zero,
 * blue toward Democrats, red toward Republicans; the county's shift in points
 * is printed at the row end. Counties are sorted by |shift| and dealt into
 * three columns (largest shifts first) so all 159 counties fit in a figure
 * roughly as tall as it is wide instead of a 2,600px single column.
 */
export default function CountySwing({ countyGeoJSON, countyVotes, electionKey, year, chamberLabel }) {
  const comparison = useMemo(() => resolveCountyComparison(electionKey, year), [electionKey, year]);

  const arrows = useMemo(
    () => countyShifts(countyVotes, electionKey, comparison),
    [countyVotes, electionKey, comparison],
  );

  // ------------------------------------------------------------- layout
  const W = 1160;
  const COLS = 3;
  const rowH = 17;
  const M = { top: 62, right: 16, bottom: 52, left: 16 };
  const colGap = 30;
  const colW = (W - M.left - M.right - colGap * (COLS - 1)) / COLS;
  const labelW = 92; // county names, right-aligned
  const valueW = 46; // signed shift value, left-aligned
  const barPad = 10;
  const barW = colW - labelW - valueW - barPad * 2; // lollipop zone
  const rowsPerCol = Math.ceil(arrows.length / COLS);
  const H = arrows.length ? M.top + rowsPerCol * rowH + M.bottom : 200;

  const maxShift = useMemo(
    () => (arrows.length ? Math.max(...arrows.map((a) => Math.abs(a.shift))) : 0.01),
    [arrows],
  );
  const domain = niceMax(Math.max(maxShift, 0.05));
  const xScale = (shift) => (shift / domain) * (barW / 2); // px from column zero

  if (!comparison) {
    return (
      <Section id="county-swing" kicker="County swings" title="No prior election for comparison">
        <p className="empty">
          Choose an election year with a previous cycle available to see county-level vote shifts.
        </p>
      </Section>
    );
  }

  if (arrows.length === 0) {
    return (
      <Section id="county-swing" kicker="County swings" title="Data not available for this comparison">
        <p className="empty">
          Swing data unavailable for {comparison.prev} → {comparison.curr}.
        </p>
      </Section>
    );
  }

  const ticks = [-domain, -domain / 2, 0, domain / 2, domain];

  return (
    <Section
      id="county-swing"
      kicker="County swings"
      title={`County-level vote shifts: ${comparison.prev} → ${comparison.curr}`}
      lede={`Each row is one county: the mark shows how far its two-party vote moved between ${comparison.prev} and ${comparison.curr} — left with a square toward Republicans, right with a circle toward Democrats. Counties are sorted by the size of the shift, largest first (left column), and every one of the ${arrows.length} counties is shown.`}
    >
      <figure className="chart">
        <FigureTools
          name={`county-swing-${electionKey}-${comparison.prev}-${comparison.curr}`}
          title="County vote shifts"
          subtitle={`Change in two-party vote share by county, ${comparison.prev} → ${comparison.curr}`}
          data={() => countyShiftRows(arrows, electionKey, comparison)}
        />
        <figcaption>Vote shift from {comparison.prev} to {comparison.curr}, sorted by magnitude</figcaption>
        <div className="chart-scroll">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Lollipop chart of county vote shifts from ${comparison.prev} to ${comparison.curr}, sorted by magnitude`}
          >
            {/* legend */}
            <g transform={`translate(${M.left}, 20)`}>
              <PartyMark party="R" x={5} y={-3} r={4} fill={RED} />
              <text x="15" y="0" className="axis-label" style={{ fontSize: 'calc(11px * var(--type-scale, 1))' }}>
                shift toward Republicans (left)
              </text>
              <PartyMark party="D" x={205} y={-3} r={4} fill={BLUE} />
              <text x="215" y="0" className="axis-label" style={{ fontSize: 'calc(11px * var(--type-scale, 1))' }}>
                shift toward Democrats (right)
              </text>
              <text x="420" y="0" className="axis-label" style={{ fontSize: 'calc(11px * var(--type-scale, 1))' }} fill="#726d89">
                axis: size of the change in two-party share, percentage points
              </text>
            </g>

            {Array.from({ length: COLS }, (_, col) => {
              const rows = arrows.slice(col * rowsPerCol, (col + 1) * rowsPerCol);
              if (!rows.length) return null;
              const x0 = M.left + col * (colW + colGap);
              const barX0 = x0 + labelW + barPad;
              const zeroX = barX0 + barW / 2;
              const topRank = col * rowsPerCol + 1;
              const bottomRank = col * rowsPerCol + rows.length;
              return (
                <g key={col}>
                  {/* column header */}
                  <text x={x0} y={M.top - 16} className="axis-label" style={{ fontSize: 'calc(10.5px * var(--type-scale, 1))' }} fontWeight="700" fill="#726d89">
                    {col === 0
                      ? `Largest shifts · ranks ${topRank}–${bottomRank}`
                      : `Ranks ${topRank}–${bottomRank}`}
                  </text>

                  {/* zero line + gridlines */}
                  {ticks.map((t) => (
                    <line
                      key={t}
                      x1={zeroX + xScale(t)}
                      x2={zeroX + xScale(t)}
                      y1={M.top - 6}
                      y2={M.top + rows.length * rowH + 4}
                      className={t === 0 ? 'zero-line' : 'gridline'}
                    />
                  ))}

                  {/* rows */}
                  {rows.map((a, i) => {
                    const yc = M.top + i * rowH + rowH / 2 + 1;
                    const dx = xScale(a.shift);
                    const flat = shiftLabel(a.shift) === '0.0';
                    const color = flat ? FLAT : a.shift > 0 ? BLUE : RED;
                    const tipX = zeroX + dx;
                    return (
                      <g key={a.county}>
                        <title>
                          {`${a.county} County: ${shiftLabel(a.shift)} pts ` +
                            `(${comparison.prev}: ${fmtLead(a.prevPct)} → ` +
                            `${comparison.curr}: ${fmtLead(a.currPct)})`}
                        </title>
                        <line x1={zeroX} x2={tipX} y1={yc} y2={yc} stroke={color} strokeWidth="1.4" opacity="0.75" />
                        <PartyMark party={a.shift >= 0 ? 'D' : 'R'} x={tipX} y={yc} r={3.1} fill={color} />
                        <text
                          x={x0 + labelW}
                          y={yc + 3.5}
                          textAnchor="end"
                          className="county-label"
                          style={{ fontSize: 'calc(10.5px * var(--type-scale, 1))' }}
                          fill="#4c4863"
                        >
                          {a.county}
                        </text>
                        <text
                          x={x0 + colW - valueW + 6}
                          y={yc + 3.5}
                          textAnchor="start"
                          className="shift-value"
                          style={{ fontSize: 'calc(10px * var(--type-scale, 1))' }}
                          fontWeight="600"
                          fill={color}
                        >
                          {shiftLabel(a.shift)}
                        </text>
                      </g>
                    );
                  })}

                  {/* column axis ticks */}
                  {ticks.map((t) => (
                    <text
                      key={t}
                      x={zeroX + xScale(t)}
                      y={M.top + rows.length * rowH + 18}
                      textAnchor="middle"
                      className="axis-label"
                    >
                      {Math.abs(t * 100)}
                    </text>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      </figure>

      <div className="story-footer">
        <strong>Measure:</strong> two-party vote share, the same measure as section A01. Shift = change in
        two-party share from {comparison.prev} to {comparison.curr}, in percentage points, labelled with the party
        whose share rose (D or R); all {arrows.length} counties shown, largest shifts first.
      </div>
    </Section>
  );
}
