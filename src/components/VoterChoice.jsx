import React, { useMemo } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { fmtPct } from '../lib/data';
import { share } from '../lib/tabular';

/** Contested races decided by this margin or less count as close. */
const CLOSE_MARGIN = 0.07;

const SEGMENTS = [
  { key: 'uncontested', label: 'No opponent on the ballot', color: '#b9b3cc' },
  { key: 'safe', label: 'Contested, decided by more than 7 pts', color: '#8b6fc4' },
  { key: 'close', label: 'Contested, within 7 pts', color: '#3d1f73' },
];

/**
 * Section B01: voter choice over time. For every cycle, how many seats had no
 * opponent, how many were contested but not close, and how many were close.
 */
export default function VoterChoice({ contestsByYear, chamber, chamberLabel, year }) {
  const cycles = useMemo(() => {
    return Object.keys(contestsByYear || {})
      .map(Number)
      .sort((a, b) => a - b)
      .map((y) => {
        const list = contestsByYear[String(y)] || [];
        const uncontested = list.filter((c) => c.uncontested).length;
        const contested = list.filter((c) => !c.uncontested);
        const close = contested.filter((c) => c.marginShare != null && c.marginShare <= CLOSE_MARGIN).length;
        return {
          year: y,
          total: list.length,
          uncontested,
          safe: contested.length - close,
          close,
        };
      })
      .filter((c) => c.total > 0);
  }, [contestsByYear]);

  if (!cycles.length) {
    return (
      <Section id="voter-choice" kicker="Voter choice" title="No contest data for this chamber">
        <p className="empty">Pick another chamber.</p>
      </Section>
    );
  }

  const sel = cycles.find((c) => c.year === year) || cycles[cycles.length - 1];
  const first = cycles[0];
  const avgUnc = cycles.reduce((s, c) => s + c.uncontested / c.total, 0) / cycles.length;

  const W = 1160;
  const H = 380;
  const M = { top: 28, right: 20, bottom: 46, left: 56 };
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const slot = plotW / cycles.length;
  const barW = Math.min(46, slot * 0.66);
  const y = (v) => M.top + plotH - v * plotH;

  return (
    <Section
      id="voter-choice"
      kicker={`Voter choice · ${chamberLabel}`}
      title={`${chamberLabel}: uncontested, contested and close races, ${sel.year}`}
      lede={`In ${sel.year}, ${sel.uncontested} of ${sel.total} ${chamberLabel} seats had one candidate on the ballot. Across ${cycles.length} cycles since ${first.year}, an average of ${fmtPct(avgUnc, 0)} of ${chamberLabel} seats went uncontested. In ${sel.year}, ${sel.close} races were decided within ${Math.round(CLOSE_MARGIN * 100)} points and ${sel.safe} were contested but not close.`}
      footer="Source: fdga/contests. Uncontested = one candidate on the ballot, write-ins aside. Close = winner's margin over the runner-up of 7 points or less, measured on all votes cast. 2002 House used multi-member districts, so its race count is lower."
    >
      <figure className="chart">
        <FigureTools
          name={`voter-choice-${chamber}`}
          title={`${chamberLabel}: uncontested, contested and close races, every cycle`}
          subtitle="Share of seats with no opponent, contested but not close, and close (within 7 points)"
          data={() =>
            cycles.map((c) => ({
              year: c.year,
              chamber: chamberLabel,
              races: c.total,
              uncontested: c.uncontested,
              contested_not_close: c.safe,
              close_within_7_pts: c.close,
              uncontested_share: share(c.uncontested / c.total),
              close_share: share(c.close / c.total),
            }))
          }
        />
        <figcaption>Every cycle: seats with no opponent, contested seats, and close seats</figcaption>
        <div className="chart-scroll">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Stacked bar chart of ${chamberLabel} races by cycle: uncontested, contested but not close, and close`}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className="gridline" />
                <text x={M.left - 8} y={y(t) + 4} textAnchor="end" className="axis-label">
                  {Math.round(t * 100)}%
                </text>
              </g>
            ))}
            {cycles.map((c, i) => {
              const x = M.left + slot * i + (slot - barW) / 2;
              let acc = 0;
              return (
                <g key={c.year} opacity={c.year === sel.year ? 1 : 0.72}>
                  <title>
                    {`${c.year}: ${c.uncontested} uncontested, ${c.safe} contested but not close, ${c.close} close, of ${c.total}`}
                  </title>
                  {SEGMENTS.map((s) => {
                    const v = c[s.key] / c.total;
                    const top = y(acc + v);
                    const h = y(acc) - top;
                    acc += v;
                    return <rect key={s.key} x={x} y={top} width={barW} height={Math.max(0, h)} fill={s.color} />;
                  })}
                  <text
                    x={x + barW / 2}
                    y={y(c.uncontested / c.total) + 14}
                    textAnchor="middle"
                    className="bar-value"
                    fill="#1c1a2b"
                  >
                    {Math.round((c.uncontested / c.total) * 100)}%
                  </text>
                  <text
                    x={x + barW / 2}
                    y={H - 22}
                    textAnchor="middle"
                    className={`axis-label ${c.year === sel.year ? 'is-current' : ''}`}
                  >
                    {c.year}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="legend">
          {SEGMENTS.map((s) => (
            <span key={s.key} className="legend-item">
              <i style={{ background: s.color }} /> {s.label}
            </span>
          ))}
          <span className="legend-hint">Label on each bar = share of seats with no opponent</span>
        </div>
      </figure>
    </Section>
  );
}
