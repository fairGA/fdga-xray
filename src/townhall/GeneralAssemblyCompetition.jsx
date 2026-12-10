import React from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { fmtPct } from '../lib/data';
import { COMPETITIVE_MARGIN, isIncumbent, TEN_POINT_MARGIN, TH_YEAR } from '../lib/townhall';

const FROM_YEAR = 2018;
const CONTESTED = '#8b6fc4';
const COMPETITIVE = '#3d2a6b';

/**
 * Slide 32: Georgia General Assembly (House + Senate, 236 seats) — contested
 * races and competitive races every cycle since 2018, the 10-point alternative
 * count, and incumbent results where the source file tags incumbents.
 */
export default function GeneralAssemblyCompetition({ contests }) {
  const house = contests?.state_house || {};
  const senate = contests?.state_senate || {};
  const years = Object.keys(house)
    .filter((y) => senate[y] && Number(y) >= FROM_YEAR)
    .map(Number)
    .sort((a, b) => a - b);
  const rows = years.map((y) => {
    const list = [...(house[String(y)] || []), ...(senate[String(y)] || [])];
    const contested = list.filter((c) => !c.uncontested);
    const within = (m) => contested.filter((c) => c.marginShare != null && c.marginShare <= m).length;
    const tagged = list.some((c) => isIncumbent(c.winnerName));
    const incWon = tagged ? list.filter((c) => isIncumbent(c.winnerName)).length : null;
    return {
      year: y,
      total: list.length,
      contested: contested.length,
      competitive: within(COMPETITIVE_MARGIN),
      within10: within(TEN_POINT_MARGIN),
      uncontested: list.length - contested.length,
      incWon,
      newMembers: incWon == null ? null : list.length - incWon,
    };
  });
  if (!rows.length) return null;
  const cur = rows.find((r) => r.year === TH_YEAR) || rows[rows.length - 1];

  const W = 1160;
  const H = 460;
  const M = { top: 30, right: 20, bottom: 48, left: 92 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const max = Math.max(...rows.map((r) => r.total));
  const slot = pw / rows.length;
  const bw = Math.min(70, slot * 0.3);
  const y = (v) => M.top + ph - (v / max) * ph;

  return (
    <Section
      id="th-ga-competition"
      code="S32"
      kicker="Slide 32 · General Assembly competition"
      title={`Georgia General Assembly: contested and competitive races, ${rows[0].year}–${cur.year} (out of ${cur.total})`}
      lede={`${cur.year}: ${cur.contested} contested races, ${cur.competitive} competitive (margin ≤ 7 pts), ${cur.within10} within 10 pts, ${cur.uncontested} uncontested.${cur.incWon != null ? ` ${cur.incWon} of ${cur.total} seats (${fmtPct(cur.incWon / cur.total, 0)}) were won by an incumbent; ${cur.newMembers} winners were not incumbents.` : ''}`}
      footer={`House and Senate combined. Contested = at least two candidates in the November general election. Competitive = margin of victory ≤ 7 points (winner ≤ 53.5%). Incumbents are identified by the "(I)" tag on winners in the ${TH_YEAR} SOS file; earlier files carry no tag, and incumbents who lost or did not run cannot be counted from it. Source: FDGA analysis of SoS election data.`}
    >
      <figure className="chart">
        <FigureTools
          name={`ga-assembly-competition-${rows[0].year}-${cur.year}`}
          title="General Assembly contested vs competitive races"
          data={() =>
            rows.map((r) => ({
              year: r.year,
              seats: r.total,
              contested: r.contested,
              competitive_7pt: r.competitive,
              within_10pt: r.within10,
              uncontested: r.uncontested,
              incumbent_winners: r.incWon,
              non_incumbent_winners: r.newMembers,
            }))
          }
        />
        <svg className="slide-type" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Contested and competitive General Assembly races by cycle">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t * max)} y2={y(t * max)} className="gridline" />
              <text x={M.left - 8} y={y(t * max) + 4} textAnchor="end" className="axis-label">{Math.round(t * max)}</text>
            </g>
          ))}
          <text transform={`translate(24 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">Races</text>
          {rows.map((r, i) => {
            const cx = M.left + slot * i + slot / 2;
            const bars = [
              [r.contested, CONTESTED, 'contested', cx - bw - 4],
              [r.competitive, COMPETITIVE, 'competitive', cx + 4],
            ];
            return (
              <g key={r.year}>
                {bars.map(([v, c, k, x]) => (
                  <g key={k}>
                    <rect x={x} y={y(v)} width={bw} height={y(0) - y(v)} fill={c} rx="2" />
                    <text x={x + bw / 2} y={y(v) - 6} textAnchor="middle" className="bar-value">{v}</text>
                  </g>
                ))}
                <text x={cx} y={H - 14} textAnchor="middle" className="axis-label">{r.year}</text>
              </g>
            );
          })}
        </svg>
        <div className="legend">
          <span className="legend-item"><i style={{ background: CONTESTED }} /> Contested races</span>
          <span className="legend-item"><i style={{ background: COMPETITIVE }} /> Competitive (margin ≤ 7 pts)</span>
        </div>
      </figure>
      <div className="table-scroll">
        <table className="metric-table">
          <thead>
            <tr>
              <th scope="col">Cycle</th>
              <th scope="col" className="num">Contested</th>
              <th scope="col" className="num">Competitive (≤ 7 pts)</th>
              <th scope="col" className="num">Within 10 pts</th>
              <th scope="col" className="num">Uncontested</th>
              <th scope="col" className="num">Incumbent winners</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.year}>
                <th scope="row">{r.year}</th>
                <td className="num">{r.contested}</td>
                <td className="num">{r.competitive}</td>
                <td className="num">{r.within10}</td>
                <td className="num">{r.uncontested}</td>
                <td className="num">{r.incWon == null ? 'not tagged' : `${r.incWon} of ${r.total}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
