import React from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { fmtPct, PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import { statewideSeries, TH_YEAR } from '../lib/townhall';

const OFFICE_LABEL = { president: 'President', governor: 'Governor', us_senate: 'U.S. Senate' };

/**
 * Slides 7 and 10: statewide vote share by party, 2000–2026, as the mean of
 * each cycle's President, Governor and U.S. Senate share of all votes cast —
 * the deck chart rebuilt from the platform without overlays — plus the margin
 * change from each cycle to the next.
 */
export default function StatewideShare({ statewide }) {
  const series = statewideSeries(statewide);
  if (!series.length) return null;
  const withShift = series.map((s, i) => {
    const prev = series[i - 1];
    const margin = s.pctD - s.pctR;
    return { ...s, margin, shift: prev ? margin - (prev.pctD - prev.pctR) : null };
  });

  const W = 1160;
  const H = 420;
  const M = { top: 34, right: 20, bottom: 70, left: 56 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const slot = pw / series.length;
  const bw = Math.min(26, slot * 0.36);
  const lo = 0.3;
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
  const m = (x) => (x ? x.d - x.r : null);
  const mk = (label, x, vs, vsLabel) =>
    x ? { label, d: x.d, r: x.r, vsLabel, change: vs ? m(x) - m(vs) : null } : null;
  const avg26 = sen26 && gov26 ? { d: (sen26.pctD + gov26.pctD) / 2, r: (sen26.pctR + gov26.pctR) / 2 } : null;
  const p24 = pres24 ? { d: pres24.pctD, r: pres24.pctR } : null;
  const p20 = pres20 ? { d: pres20.pctD, r: pres20.pctR } : null;
  const slide7 = [
    mk('2024 President', p24, p20, '2020 President'),
    mk(`${TH_YEAR} U.S. Senate`, sen26 && { d: sen26.pctD, r: sen26.pctR }, p24, '2024 President'),
    mk(`${TH_YEAR} Governor`, gov26 && { d: gov26.pctD, r: gov26.pctR }, p24, '2024 President'),
    mk(`${TH_YEAR} Senate + Governor average`, avg26, p24, '2024 President'),
  ].filter(Boolean);

  return (
    <Section
      id="th-statewide"
      code="S7, S10"
      kicker="Slides 7 and 10 · Statewide vote share"
      title={`Georgia statewide vote share by party, ${series[0].year}–${last.year}`}
      lede={`Mean of each cycle's President, Governor and U.S. Senate general-election results, as a share of all votes cast. ${last.year}: R ${fmtPct(last.pctR)} · D ${fmtPct(last.pctD)}, a margin of ${Math.abs(last.margin * 100).toFixed(1)} points (${last.margin > 0 ? 'D' : 'R'}).`}
      footer="Source: FDGA analysis of SoS election data (fdga/statewide.parquet). Runoff results are not yet loaded in the platform: 2008, 2020-21 and 2022 use Election Day results, so those cycles differ from a runoff-based series."
    >
      <figure className="chart">
        <FigureTools
          name="statewide-vote-share-by-party"
          title="Statewide vote share by party"
          subtitle="Mean of President, Governor and U.S. Senate; share of all votes cast"
          data={() =>
            withShift.map((s) => ({
              year: s.year,
              races_averaged: s.offices.map((o) => OFFICE_LABEL[o]).join(' + '),
              rep_share_of_votes: share(s.pctR),
              dem_share_of_votes: share(s.pctD),
              margin_pts: Math.round(s.margin * 1000) / 10,
              margin_leader: s.margin > 0 ? 'D' : 'R',
              margin_change_vs_prior_cycle_pts: s.shift == null ? null : Math.round(s.shift * 1000) / 10,
            }))
          }
        />
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Paired columns of Republican and Democratic statewide vote share by cycle">
          {[0.3, 0.4, 0.5, 0.6].map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={t === 0.5 ? 'zero-line' : 'gridline'} />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end" className="axis-label">{Math.round(t * 100)}%</text>
            </g>
          ))}
          {withShift.map((s, i) => {
            const cx = M.left + slot * i + slot / 2;
            const bars = [
              ['R', s.pctR, cx - bw - 1],
              ['D', s.pctD, cx + 1],
            ];
            return (
              <g key={s.year}>
                {bars.map(([p, v, x]) => (
                  <g key={p}>
                    <rect x={x} y={y(v)} width={bw} height={y(lo) - y(v)} fill={PARTY[p]} rx="2">
                      <title>{`${s.year} ${p === 'R' ? 'Republican' : 'Democratic'}: ${fmtPct(v)}`}</title>
                    </rect>
                    <text x={x + bw / 2} y={y(v) - 5} textAnchor="middle" className="bar-value" fontSize="10">
                      {(v * 100).toFixed(1)}
                    </text>
                  </g>
                ))}
                <text x={cx} y={H - M.bottom + 18} textAnchor="middle" className="axis-label">{s.year}</text>
                <text x={cx} y={H - M.bottom + 36} textAnchor="middle" className="axis-label" fontSize="10">
                  {s.margin > 0 ? 'D' : 'R'}+{Math.abs(s.margin * 100).toFixed(1)}
                </text>
                {s.shift != null && (
                  <text x={cx} y={H - M.bottom + 52} textAnchor="middle" className="axis-label" fontSize="10" fill={s.shift > 0 ? PARTY.D : PARTY.R}>
                    {Math.abs(s.shift * 100).toFixed(1)} {s.shift > 0 ? 'D' : 'R'}
                  </text>
                )}
              </g>
            );
          })}
          <text x={M.left - 8} y={H - M.bottom + 36} textAnchor="end" className="axis-label" fontSize="10">margin</text>
          <text x={M.left - 8} y={H - M.bottom + 52} textAnchor="end" className="axis-label" fontSize="10">change</text>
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
