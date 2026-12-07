import React, { useMemo, useState } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { fmtCompact, fmtPct, fmtGap, leanTick, scaleLinear, PARTY } from '../lib/data';
import { share, twoParty } from '../lib/tabular';

const SERIES = [
  { office: 'president', label: 'President', color: '#6440a4' },
  { office: 'governor', label: 'Governor', color: '#1f4bae' },
  { office: 'us_senate', label: 'US Senate', color: '#7d3169' },
];

/**
 * Section A01 — the statewide swing line plus the headline numbers for the
 * selected chamber and year.
 */
export default function Statewide({ statewide, chamberRow, chamberLabel, year, onYear }) {
  const [hover, setHover] = useState(null);
  // Full card width; viewBox ≈ rendered size so fonts stay crisp (~1:1).
  const W = 1060;
  const H = 400;
  const M = { top: 24, right: 24, bottom: 32, left: 62 };

  const years = useMemo(
    () => Array.from(new Set(statewide.map((d) => d.year))).sort((a, b) => a - b),
    [statewide],
  );

  const x = scaleLinear([years[0], years[years.length - 1]], [M.left, W - M.right]);
  const y = scaleLinear([0.34, 0.62], [H - M.bottom, M.top]);

  const series = SERIES.map((s) => ({
    ...s,
    // The bundle's field is `type` ("general"), not `election_type` — the old
    // filter matched nothing and rendered an empty chart.
    points: statewide
      .filter((d) => d.office === s.office && d.type === 'general')
      .sort((a, b) => a.year - b.year),
  }));

  const selected = chamberRow;
  const gap = selected && selected.pctSeatsR != null ? selected.pctSeatsR - selected.pctVotesR : null;
  const favour = gap == null ? null : gap > 0 ? 'Republicans' : 'Democrats';

  // Both parties are always named; whichever polled more votes that year goes first.
  const parties = selected
    ? [
        { name: 'Republican', votes: selected.pctVotesR, seats: selected.pctSeatsR },
        { name: 'Democratic', votes: selected.pctVotesD, seats: selected.pctSeatsD },
      ].sort((a, b) => b.votes - a.votes)
    : [];
  const split = (key) => parties.map((p) => `${fmtPct(p[key])} ${p.name}`).join(' and ');

  // How often recent statewide races were close, counted from the data on file.
  const recent = statewide.filter((d) => d.type === 'general' && d.year >= 2018 && d.d + d.r > 0);
  const recentClose = recent.filter((d) => Math.abs(d.d - d.r) / (d.d + d.r) <= 0.05).length;
  const recentNote = recent.length
    ? ` Since 2018, ${recentClose} of ${recent.length} statewide general-election contests were decided by 5 points or less.`
    : '';

  return (
    <Section
      id="swing"
      kicker={`Statewide vote · ${year}`}
      title={`Georgia ${year}: statewide vote share and ${chamberLabel} seat share`}
      lede={selected ? `In ${year}, statewide two-party votes split ${split('votes')}; ${chamberLabel.toLowerCase()} seats split ${split('seats')}.${recentNote}` : 'Select a year to see results.'}
      footer={`Source: fdga/statewide.parquet (two-party vote share, general elections).${year === 2026 ? ' 2026 results as of 11/20/2026, from the Redistricting Data Hub.' : ''}`}
    >
      <p className="micro-note">
        <strong>About party framing:</strong> these are two-party shares, so each party&rsquo;s figure is 100%
        minus the other&rsquo;s. Charts read from a 50% line: one party leads on one side of it and the other
        party on the other side, and axes are labelled with the leading party&rsquo;s share on each side.
      </p>

      <div className="kpi-row">
        <div className="kpi">
          <span className="kpi-label">{year} Democratic votes</span>
          <strong>{selected ? fmtCompact(selected.votesD) : '—'}</strong>
          <span className="kpi-sub">{selected ? fmtPct(selected.pctVotesD) : '—'} of two-party</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{year} Republican votes</span>
          <strong>{selected ? fmtCompact(selected.votesR) : '—'}</strong>
          <span className="kpi-sub">{selected ? fmtPct(selected.pctVotesR) : '—'} of two-party</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">{chamberLabel} seats</span>
          <strong>
            {selected ? `${selected.seatsD ?? '—'} D · ${selected.seatsR ?? '—'} R` : '—'}
          </strong>
          <span className="kpi-sub">
            {selected
              ? `${fmtPct(selected.pctSeatsD)} / ${fmtPct(selected.pctSeatsR)} of seats`
              : '—'}
          </span>
        </div>
        <div className={`kpi ${gap != null && Math.abs(gap) >= 0.02 ? 'is-flag' : ''}`}>
          <span className="kpi-label">Seats-minus-votes gap</span>
          <strong>{fmtGap(gap)}</strong>
          <span className="kpi-sub">
            {gap == null
              ? '—'
              : Math.abs(gap) < 0.01
                ? 'Seats track votes'
                : `${favour} win a larger seat share than vote share`}
          </span>
        </div>
      </div>

      <figure className="chart">
        <FigureTools
          name={`statewide-swing-${year}`}
          title="Share of the statewide vote by party"
          subtitle={`Georgia general elections, ${years[0]}-${years[years.length - 1]}; two-party share, the highlighted year is selected above`}
          data={() =>
            series.flatMap((s) =>
              s.points.map((p) => ({
                year: p.year,
                office: s.label,
                winner: p.winnerName,
                winner_party: p.winnerParty,
                votes_total: p.total,
                votes_d: p.d,
                votes_r: p.r,
                votes_other: p.other,
                dem_share_of_total: share(p.total ? p.d / p.total : null),
                rep_share_of_total: share(p.total ? p.r / p.total : null),
                dem_two_party: twoParty(p.d, p.r),
                rep_two_party: twoParty(p.r, p.d),
              })),
            )
          }
        />
        <figcaption>Share of votes by party, statewide contests: above the 50% line the Democratic candidate led, below it the Republican</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Line chart of two-party vote share by party in Georgia statewide elections, ${years[0]} to ${years[years.length - 1]}`}>
          {[0.4, 0.45, 0.5, 0.55, 0.6].map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className="gridline" />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end" className="axis-label">
                {leanTick(t)}
              </text>
            </g>
          ))}

          <line x1={M.left} x2={W - M.right} y1={y(0.5)} y2={y(0.5)} className="zero-line" />

          {years.map((yr) => (
            <text key={yr} x={x(yr)} y={H - 8} textAnchor="middle" className="axis-label">
              {String(yr).slice(2)}
            </text>
          ))}

          <line x1={x(year)} x2={x(year)} y1={M.top} y2={H - M.bottom} className="year-rule" />
          <text x={x(year)} y={M.top - 5} textAnchor="middle" className="year-flag">
            {year}
          </text>

          {series.map((s) => (
            <g key={s.office}>
              <path
                d={s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.year)},${y(p.pctD)}`).join('')}
                fill="none"
                stroke={s.color}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {s.points.map((p) => (
                <circle
                  key={p.year}
                  cx={x(p.year)}
                  cy={y(p.pctD)}
                  r={p.year === year ? 5 : 3.2}
                  fill={p.year === year ? s.color : '#fff'}
                  stroke={s.color}
                  strokeWidth="1.8"
                  tabIndex={0}
                  role="button"
                  aria-label={`${s.label} ${p.year}: D ${fmtPct(p.pctD)}, R ${fmtPct(p.pctR)}`}
                  onMouseEnter={() => setHover({ ...p, label: s.label, color: s.color })}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover({ ...p, label: s.label, color: s.color })}
                  onBlur={() => setHover(null)}
                  onClick={() => onYear(p.year)}
                  className="dot"
                />
              ))}
            </g>
          ))}
        </svg>
        <div className="legend">
          {series.map((s) => (
            <span key={s.office} className="legend-item">
              <i style={{ background: s.color }} /> {s.label}
            </span>
          ))}
          <span className="legend-hint">Click a point to jump to that year</span>
        </div>
        {hover && (
          <div className="chart-tooltip" role="status">
            <strong>{hover.label}</strong> {hover.year}
            <span>D {fmtPct(hover.pctD)}</span>
            <span>R {fmtPct(hover.pctR)}</span>
          </div>
        )}
      </figure>

      {(() => {
        // Average of every statewide general-election race in each year (President, Governor, US Senate).
        const avg = years
          .map((yr) => {
            const rs = statewide.filter((d) => d.year === yr && d.type === 'general' && d.total > 0);
            if (!rs.length) return null;
            const pd = rs.reduce((s, d) => s + d.pctD, 0) / rs.length;
            const pr = rs.reduce((s, d) => s + d.pctR, 0) / rs.length;
            return { year: yr, pctD: pd, pctR: pr, margin: pd - pr, offices: rs.map((d) => d.office).join(' + ') };
          })
          .filter(Boolean);
        if (!avg.length) return null;
        const ay = scaleLinear([0.34, 0.66], [H - M.bottom, M.top]);
        const SWING = 0.05;
        // Follow the year picker; if the selected year had no statewide race, say so and show the latest.
        const picked = avg.find((a) => a.year === year);
        const last = picked || avg[avg.length - 1];
        const swingYears = avg.filter((a) => Math.abs(a.margin) <= SWING);
        return (
          <figure className="chart">
            <FigureTools
              name="statewide-average-r-vs-d"
              title="Average statewide vote share by party, by year"
              subtitle="Average of that year's statewide races (President, Governor, US Senate); shaded years were decided by 5 points or less"
              data={() =>
                avg.map((a) => ({
                  year: a.year,
                  races_averaged: a.offices,
                  dem_share: share(a.pctD),
                  rep_share: share(a.pctR),
                  margin_d_minus_r_pts: Math.round(a.margin * 1000) / 10,
                  swing_year: Math.abs(a.margin) <= SWING,
                }))
              }
            />
            <figcaption>
              {picked ? '' : `No statewide race in ${year}; showing ${last.year}. `}
              In {last.year} the statewide average margin was {Math.abs(last.margin * 100).toFixed(1)} points
              {Math.abs(last.margin) < 0.0005 ? '' : ` toward ${last.margin > 0 ? 'Democrats' : 'Republicans'}`}
              {Math.abs(last.margin) <= SWING ? ', within the 5-point swing range' : ', outside the 5-point swing range'}
              {` (${last.offices.replace(/_/g, ' ')}).`}
            </figcaption>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Average statewide vote share by party, by year">
              {swingYears.map((a) => (
                <rect key={a.year} x={x(a.year) - 16} width="32" y={M.top} height={H - M.bottom - M.top} fill="#6440a4" opacity="0.1" />
              ))}
              {[0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65].map((t) => (
                <g key={t}>
                  <line x1={M.left} x2={W - M.right} y1={ay(t)} y2={ay(t)} className={t === 0.5 ? 'zero-line' : 'gridline'} />
                  <text x={M.left - 8} y={ay(t) + 4} textAnchor="end" className="axis-label">{Math.round(t * 100)}%</text>
                </g>
              ))}
              {avg.map((a) => (
                <text key={a.year} x={x(a.year)} y={H - 8} textAnchor="middle" className="axis-label">{a.year}</text>
              ))}
              <line x1={x(last.year)} x2={x(last.year)} y1={M.top} y2={H - M.bottom} className="year-rule" />
              <text x={x(last.year)} y={M.top - 5} textAnchor="middle" className="year-flag">{last.year}</text>
              {[['pctR', PARTY.R], ['pctD', PARTY.D]].map(([k, c]) => (
                <g key={k}>
                  <path d={avg.map((a, i) => `${i ? 'L' : 'M'}${x(a.year)},${ay(a[k])}`).join('')} fill="none" stroke={c} strokeWidth="2.6" />
                  {avg.map((a) => (
                    <circle
                      key={a.year}
                      cx={x(a.year)}
                      cy={ay(a[k])}
                      r={a.year === last.year ? 5.5 : 3.6}
                      fill={c}
                      stroke={a.year === last.year ? '#1c1a2b' : 'none'}
                      strokeWidth="1.5"
                      className="dot"
                      onClick={() => onYear(a.year)}
                    >
                      <title>{`${a.year}: ${k === 'pctD' ? 'Democratic' : 'Republican'} ${fmtPct(a[k])} (${a.offices.replace(/_/g, ' ')}) — click to select`}</title>
                    </circle>
                  ))}
                </g>
              ))}
              <line x1={x(last.year) + 10} x2={x(last.year) + 10} y1={ay(last.pctD)} y2={ay(last.pctR)} stroke="#1c1a2b" />
              <text x={x(last.year) - 6} y={(ay(last.pctD) + ay(last.pctR)) / 2 + 4} textAnchor="end" className="bar-value">
                {Math.abs(last.margin * 100).toFixed(1)} pt margin
              </text>
            </svg>
            <div className="legend">
              <span className="legend-item"><i style={{ background: PARTY.R }} /> Republican statewide vote</span>
              <span className="legend-item"><i style={{ background: PARTY.D }} /> Democratic statewide vote</span>
              <span className="legend-hint">Shaded = swing year (margin 5 pts or less) · click a point to jump to that year</span>
            </div>
          </figure>
        );
      })()}
    </Section>
  );
}
