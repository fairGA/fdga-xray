import React, { useMemo } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import PartyMark from './PartyMark';
import { fmtInt, fmtPct, fmtGap, PARTY } from '../lib/data';
import { share } from '../lib/tabular';

/** One row per cycle: the numbers behind both charts in this section. */
function trendRows(trend, chamberLabel) {
  return trend.map((r) => ({
    year: r.year,
    chamber: chamberLabel,
    seats: r.seats,
    seats_d: r.seatsD,
    seats_r: r.seatsR,
    votes_d: r.votesD,
    votes_r: r.votesR,
    dem_vote_share: share(r.pctVotesD),
    rep_vote_share: share(r.pctVotesR),
    dem_seat_share: share(r.pctSeatsD),
    rep_seat_share: share(r.pctSeatsR),
    rep_seat_bonus: share(r.gapR),
    races_total: r.racesTotal,
    races_contested: r.racesContested,
    races_uncontested: r.racesUncontested,
    races_winner_at_or_below_55pct: r.racesCompetitive,
  }));
}

/**
 * Section A05 — votes versus seats for the selected chamber and year, with the
 * gap tracked across every cycle.
 */
export default function SeatsVsVotes({ rows, year, chamberLabel }) {
  const current = rows.find((r) => r.year === year) || rows[rows.length - 1];

  const trend = useMemo(
    () => [...rows].sort((a, b) => a.year - b.year),
    [rows],
  );

  // Full card width; viewBox ≈ rendered size so fonts stay crisp (~1:1).
  const W = 1060;
  const H = 210;
  const M = { top: 18, right: 12, bottom: 28, left: 12 };
  const barH = 26;
  const zero = H / 2 + 4;
  const maxGap = Math.max(0.12, ...trend.map((r) => Math.abs(r.gapR || 0)));
  const slot = (W - M.left - M.right) / trend.length;

  if (!current) return null;

  const gap = current.pctSeatsR == null ? null : current.pctSeatsR - current.pctVotesR;
  // Cycles with no derivable seat count (2002 State House) are left out of seat series.
  const seated = trend.filter((r) => r.pctSeatsR != null);
  const dVotes = current.pctVotesD ?? 0;
  const rVotes = current.pctVotesR ?? 0;
  const dSeats = current.pctSeatsD ?? 0;
  const rSeats = current.pctSeatsR ?? 0;

  const declared = current.racesContested;
  const uncontested = current.racesUncontested;

  // ------------------------------------------- vote share vs seat share, by cycle
  // The deck's "partisan gap narrowing since 2010" chart: one line for the
  // Republican share of the two-party vote, one for the Republican share of
  // seats, with the gap between them shaded.
  const W2 = 1060;
  const H2 = 330;
  const M2 = { top: 30, right: 26, bottom: 42, left: 54 };
  const plotW2 = W2 - M2.left - M2.right;
  const plotH2 = H2 - M2.top - M2.bottom;
  const first = seated[0] || trend[0];
  const last = seated[seated.length - 1] || trend[trend.length - 1];
  const startYear = trend[0].year;
  const endYear = trend[trend.length - 1].year;
  const x2 = (yr) =>
    M2.left + ((yr - startYear) / (endYear - startYear || 1)) * plotW2;
  const y2 = (v) => M2.top + plotH2 - Math.max(0, Math.min(1, v ?? 0)) * plotH2;
  const gapFirst = first.gapR ?? 0;
  const gapLast = last.gapR ?? 0;
  const missing = trend.filter((r) => r.pctSeatsR == null).map((r) => r.year);
  /** Which party's seat share exceeds its vote share, in words. */
  const favoured = (g) =>
    `${g > 0 ? 'Republicans' : 'Democrats'} by ${Math.abs(g * 100).toFixed(1)} points`;
  const SERIES = [
    { party: 'D', name: 'Democratic', color: PARTY.D, seats: 'pctSeatsD', votes: 'pctVotesD' },
    { party: 'R', name: 'Republican', color: PARTY.R, seats: 'pctSeatsR', votes: 'pctVotesR' },
  ];
  const path = (rows, key) => rows.map((r, i) => `${i === 0 ? 'M' : 'L'}${x2(r.year)},${y2(r[key])}`).join('');

  return (
    <Section
      id="seats"
      kicker={`${chamberLabel} · ${year}`}
      title={`${chamberLabel} ${year}: seat share and vote share by party`}
      lede={`${fmtInt(current.votesD)} Democratic and ${fmtInt(current.votesR)} Republican votes were cast across ${fmtInt(current.racesTotal)} seats; ${current.seatsD ?? '—'} Democratic and ${current.seatsR ?? '—'} Republican candidates won. ${
        gap == null
          ? 'Seat counts are not available for this cycle.'
          : Math.abs(gap) < 0.01
            ? 'Seat share and vote share differ by less than 1 point for each party.'
            : `${gap > 0 ? 'Republican' : 'Democratic'} seat share exceeds that party's two-party vote share by ${Math.abs(gap * 100).toFixed(1)} points.`
      }`}
      footer={`Source: fdga/chamber_year.parquet. Gap = a party’s seat share minus its two-party vote share (the plotted vote shares are of all votes cast); the letter shows which party’s seat share is higher. ${uncontested} of ${current.racesTotal} seats were uncontested.`}
    >
      <div className="split-bars">
        <div className="split-row">
          <span className="split-label">Votes</span>
          <div className="split-track" role="img" aria-label={`Votes: ${fmtPct(dVotes)} Democratic, ${fmtPct(rVotes)} Republican`}>
            <div className="split-part" style={{ width: `${dVotes * 100}%`, background: PARTY.D }}>
              {dVotes > 0.08 ? fmtPct(dVotes) : ''}
            </div>
            <div className="split-part" style={{ width: `${rVotes * 100}%`, background: PARTY.R }}>
              {rVotes > 0.08 ? fmtPct(rVotes) : ''}
            </div>
          </div>
        </div>
        <div className="split-row">
          <span className="split-label">Seats</span>
          <div className="split-track" role="img" aria-label={`Seats: ${fmtPct(dSeats)} Democratic, ${fmtPct(rSeats)} Republican`}>
            <div className="split-part" style={{ width: `${dSeats * 100}%`, background: PARTY.D }}>
              {dSeats > 0.08 ? fmtPct(dSeats) : ''}
            </div>
            <div className="split-part" style={{ width: `${rSeats * 100}%`, background: PARTY.R }}>
              {rSeats > 0.08 ? fmtPct(rSeats) : ''}
            </div>
          </div>
        </div>
        <p className={`gap-callout ${Math.abs(gap ?? 0) >= 0.02 ? 'is-flag' : ''}`}>
          Seat share above vote share: <strong>{fmtGap(gap)}</strong>
          <span>
            {uncontested} uncontested seats · {current.racesCompetitive} races won with 55% or less
          </span>
        </p>
      </div>

      <figure className="chart">
        <FigureTools
          name={`seats-vs-votes-${chamberLabel}-${year}`}
          title="Seat share minus vote share, by cycle"
          subtitle={`${chamberLabel}, ${year}: seat share against share of all votes cast, every cycle`}
          data={() => trendRows(trend, chamberLabel)}
        />
        <figcaption>Gap between seat share and vote share, every cycle: above the line Republican, below Democratic</figcaption>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bar chart of the seat-minus-votes gap by election year">
          <line x1={M.left} x2={W - M.right} y1={zero} y2={zero} className="zero-line" />
          {trend.map((r, i) => {
            const g = r.gapR || 0;
            const known = r.gapR != null;
            // Keep headroom below the bars so the selected year's value label
            // never collides with the year tick row.
            const h = (Math.abs(g) / maxGap) * (H / 2 - 46);
            const cx = M.left + slot * i + slot / 2;
            return (
              <g key={r.year}>
                {known && (
                <rect
                  x={cx - Math.min(16, slot * 0.32)}
                  y={g >= 0 ? zero - h : zero}
                  width={Math.min(32, slot * 0.64)}
                  height={Math.max(1, h)}
                  rx="2"
                  fill={g >= 0 ? PARTY.R : PARTY.D}
                  opacity={r.year === year ? 1 : 0.45}
                />
                )}
                <text x={cx} y={H - 8} textAnchor="middle" className={`axis-label ${r.year === year ? 'is-current' : ''}`}>
                  {String(r.year).slice(2)}
                </text>
                {known && r.year === year && (
                  <text
                    x={cx}
                    y={g >= 0 ? zero - h - 6 : zero + h + 14}
                    textAnchor="middle"
                    className="bar-value"
                  >
                    {fmtGap(g)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </figure>

      <figure className="chart">
        <FigureTools
          name={`vote-seat-gap-${chamberLabel}`}
          title={`${chamberLabel}: vote share and seat share for both parties, every cycle`}
          subtitle={`Solid lines are seat shares, dashed lines vote shares; ${startYear} to ${endYear}`}
          data={() => trendRows(trend, chamberLabel)}
        />
        <figcaption>
          Vote share vs seat share for both parties, {startYear}–{endYear}
        </figcaption>
        <svg
          viewBox={`0 0 ${W2} ${H2}`}
          role="img"
          aria-label={`Line chart of each party's vote share and ${chamberLabel} seat share from ${startYear} to ${endYear}`}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={`g-${t}`}>
              <line x1={M2.left} x2={W2 - M2.right} y1={y2(t)} y2={y2(t)} className={t === 0.5 ? 'zero-line' : 'gridline'} />
              <text x={M2.left - 8} y={y2(t) + 4} textAnchor="end" className={`axis-label${t === 0.5 ? ' is-current' : ''}`}>
                {Math.round(t * 100)}%
              </text>
            </g>
          ))}

          <line x1={x2(year)} x2={x2(year)} y1={M2.top} y2={M2.top + plotH2} className="year-rule" />

          {SERIES.map((p) => (
            <g key={p.party}>
              <path d={path(trend, p.votes)} fill="none" stroke={p.color} strokeWidth="2" strokeDasharray="6 4" />
              <path d={path(seated, p.seats)} fill="none" stroke={p.color} strokeWidth="2.4" />
              {seated.map((r) => (
                <PartyMark key={r.year} party={p.party} x={x2(r.year)} y={y2(r[p.seats])} r={r.year === year ? 4.6 : 3.2} fill={p.color}>
                  <title>
                    {`${r.year}: ${p.name} ${fmtPct(r[p.votes])} of all votes, ${fmtPct(r[p.seats])} of seats`}
                  </title>
                </PartyMark>
              ))}
            </g>
          ))}

          {trend.map((r) => (
            <text key={`t-${r.year}`} x={x2(r.year)} y={H2 - 18} textAnchor="middle" className={`axis-label${r.year === year ? ' is-current' : ''}`}>
              {String(r.year).slice(2)}
            </text>
          ))}
          <line x1={M2.left} x2={W2 - M2.right} y1={M2.top + plotH2} y2={M2.top + plotH2} className="axis-line" />
          <text x={W2 - M2.right} y={M2.top - 12} textAnchor="end" className="axis-label">
            solid = share of seats · dashed = share of all votes cast
          </text>
          <text x={M2.left} y={H2 - 2} className="axis-label" style={{ fontSize: 'calc(11px * var(--type-scale, 1))' }}>
            {last.year}: {last.seatsD ?? '—'} D · {last.seatsR ?? '—'} R seats
          </text>
        </svg>
        <div className="legend">
          <span className="legend-item">
            <i style={{ background: PARTY.D, borderRadius: '50%', height: 9, width: 9 }} /> Democratic (circles)
          </span>
          <span className="legend-item">
            <i style={{ background: PARTY.R, borderRadius: 0, height: 9, width: 9 }} /> Republican (squares)
          </span>
          <span className="legend-hint">
            50% line = an even split of both votes and seats
            {missing.length ? ` · no seat count for ${missing.join(', ')}` : ''}
          </span>
        </div>
      </figure>

      <p className="micro-note">
        In {first.year}, seat share exceeded vote share for {favoured(first.pctSeatsR - first.pctVotesR)}. In{' '}
        {last.year}, it did for {favoured(last.pctSeatsR - last.pctVotesR)}.
      </p>
    </Section>
  );
}
