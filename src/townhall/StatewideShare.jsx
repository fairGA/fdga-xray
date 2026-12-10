import React from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { fmtPct, PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import { statewideSeries, TH_YEAR } from '../lib/townhall';

const OFFICE_LABEL = { president: 'President', governor: 'Governor', us_senate: 'U.S. Senate' };

/**
 * Slides 7 and 10: statewide vote share by party, 2000–2026, drawn as one line
 * per party. Each point is the mean of that cycle's President, Governor and
 * U.S. Senate shares of all votes cast; third-party votes stay in the total but
 * are not plotted. Margin and margin change are listed under each cycle.
 *
 * @param {object} props component props
 * @param {Array<object>} props.statewide bundle `statewide` rows
 */
export default function StatewideShare({ statewide }) {
  const series = statewideSeries(statewide);
  if (!series.length) return null;
  const withShift = series.map((s, i) => {
    const prev = series[i - 1];
    const margin = s.pctDAll - s.pctRAll;
    return { ...s, margin, shift: prev ? margin - (prev.pctDAll - prev.pctRAll) : null };
  });

  const W = 1160;
  const H = 540;
  const M = { top: 34, right: 20, bottom: 98, left: 108 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const slot = pw / series.length;
  const x = (i) => M.left + slot * i + slot / 2;
  const lo = 0.35;
  const hi = 0.65;
  const y = (v) => M.top + ph - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * ph;
  const last = withShift[withShift.length - 1];

  // Slide 7 compares like with like: President with President, and the 2026
  // Senate + Governor average with the 2024 presidential result.
  const race = (yr, office) => (statewide || []).find((r) => r.year === yr && r.type === 'general' && r.office === office);
  const pres20 = race(2020, 'president');
  const pres24 = race(2024, 'president');
  const sen26 = race(TH_YEAR, 'us_senate');
  const gov26 = race(TH_YEAR, 'governor');
  const allVotes = (r) => (r ? { d: r.d / r.total, r: r.r / r.total } : null);
  const m = (x) => (x ? x.d - x.r : null);
  const mk = (label, x, vs, vsLabel) =>
    x ? { label, d: x.d, r: x.r, vsLabel, change: vs ? m(x) - m(vs) : null } : null;
  const s26 = allVotes(sen26);
  const g26 = allVotes(gov26);
  const avg26 = s26 && g26 ? { d: (s26.d + g26.d) / 2, r: (s26.r + g26.r) / 2 } : null;
  const p24 = allVotes(pres24);
  const p20 = allVotes(pres20);
  const slide7 = [
    mk('2024 President', p24, p20, '2020 President'),
    mk(`${TH_YEAR} U.S. Senate`, s26, p24, '2024 President'),
    mk(`${TH_YEAR} Governor`, g26, p24, '2024 President'),
    mk(`${TH_YEAR} Senate + Governor average`, avg26, p24, '2024 President'),
  ].filter(Boolean);

  return (
    <Section
      id="th-statewide"
      code="S7, S10"
      kicker="Slides 7 and 10 · Statewide vote share"
      title={`Georgia statewide vote share by party, ${series[0].year}–${last.year}`}
      lede={`Mean of each cycle's President, Governor and U.S. Senate results, as a share of all votes cast (third-party votes count in the total but are not shown). Where a race went to a runoff, the runoff result is used; 2020 averages the President and both U.S. Senate runoffs. ${last.year}: R ${fmtPct(last.pctRAll)} · D ${fmtPct(last.pctDAll)}, a margin of ${Math.abs(last.margin * 100).toFixed(1)} points (${last.margin > 0 ? 'D' : 'R'}).`}
      footer="Source: FDGA analysis of SoS election data (fdga/statewide.parquet). Runoff results replace November results for the U.S. Senate in 2008, 2020 (both seats) and 2022."
    >
      <figure className="chart">
        <FigureTools
          name="statewide-vote-share-by-party"
          title="Statewide vote share by party"
          subtitle="Mean of President, Governor and U.S. Senate (runoffs replace November results); share of all votes cast"
          data={() =>
            withShift.map((s) => ({
              year: s.year,
              races_averaged: s.races.map((c) => `${OFFICE_LABEL[c.office]}${c.runoff ? ' runoff' : ''}`).join(' + '),
              rep_share_of_votes: share(s.pctRAll),
              dem_share_of_votes: share(s.pctDAll),
              margin_pts: Math.round(s.margin * 1000) / 10,
              margin_leader: s.margin > 0 ? 'D' : 'R',
              margin_change_vs_prior_cycle_pts: s.shift == null ? null : Math.round(s.shift * 1000) / 10,
            }))
          }
        />
        <svg className="slide-type" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Line graph of Republican and Democratic statewide vote share by cycle">
          {[0.4, 0.5, 0.6].map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={t === 0.5 ? 'zero-line' : 'gridline'} />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end" className="axis-label">{Math.round(t * 100)}%</text>
            </g>
          ))}
          {[['R', 'pctRAll'], ['D', 'pctDAll']].map(([p, key]) => (
            <polyline
              key={p}
              points={withShift.map((s, i) => `${x(i)},${y(s[key])}`).join(' ')}
              fill="none"
              stroke={PARTY[p]}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          ))}
          {withShift.map((s, i) => {
            const cx = x(i);
            const points = [
              ['R', s.pctRAll, s.pctRAll >= s.pctDAll],
              ['D', s.pctDAll, s.pctDAll > s.pctRAll],
            ];
            return (
              <g key={s.year}>
                {points.map(([p, v, above]) => (
                  <g key={p}>
                    <circle cx={cx} cy={y(v)} r="4.5" fill={PARTY[p]}>
                      <title>{`${s.year} ${p === 'R' ? 'Republican' : 'Democratic'}: ${fmtPct(v)}`}</title>
                    </circle>
                    <text x={cx} y={y(v) + (above ? -12 : 26)} textAnchor="middle" className="bar-value">
                      {(v * 100).toFixed(1)}
                    </text>
                  </g>
                ))}
                <text x={cx} y={H - M.bottom + 24} textAnchor="middle" className="axis-label">{s.year}</text>
                <text x={cx} y={H - M.bottom + 52} textAnchor="middle" style={{ fontSize: 'calc(13.5px * var(--type-scale, 1))' }} fill="#4c4863">
                  {s.margin > 0 ? 'D' : 'R'}+{Math.abs(s.margin * 100).toFixed(1)}
                </text>
                {s.shift != null && (
                  <text x={cx} y={H - M.bottom + 80} textAnchor="middle" style={{ fontSize: 'calc(13.5px * var(--type-scale, 1))' }} fill={s.shift > 0 ? PARTY.D : PARTY.R}>
                    {Math.abs(s.shift * 100).toFixed(1)} {s.shift > 0 ? 'D' : 'R'}
                  </text>
                )}
              </g>
            );
          })}
          <text x={M.left - 8} y={H - M.bottom + 52} textAnchor="end" className="axis-label">margin</text>
          <text x={M.left - 8} y={H - M.bottom + 80} textAnchor="end" className="axis-label">change</text>
        </svg>
        <div className="legend">
          <span className="legend-item"><i style={{ background: PARTY.R }} /> Republican statewide vote</span>
          <span className="legend-item"><i style={{ background: PARTY.D }} /> Democratic statewide vote</span>
          <span className="legend-hint">margin = leading party +points · change = margin change from the prior cycle, toward the party shown</span>
        </div>
      </figure>

      <div className="table-scroll">
        <table className="metric-table">
          <caption>Slide 7: margin change between comparable statewide results</caption>
          <thead>
            <tr>
              <th scope="col">Result</th>
              <th scope="col" className="num">R share</th>
              <th scope="col" className="num">D share</th>
              <th scope="col" className="num">Margin</th>
              <th scope="col">Compared with</th>
              <th scope="col" className="num">Margin change</th>
            </tr>
          </thead>
          <tbody>
            {slide7.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td className="num">{fmtPct(row.r)}</td>
                <td className="num">{fmtPct(row.d)}</td>
                <td className="num">{row.d > row.r ? 'D' : 'R'} +{Math.abs((row.d - row.r) * 100).toFixed(1)}</td>
                <td>{row.vsLabel}</td>
                <td className="num">
                  {row.change == null ? '—' : `${Math.abs(row.change * 100).toFixed(1)} pts toward ${row.change > 0 ? 'D' : 'R'}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
