import React, { useMemo, useState } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { fmtInt, fmtPct, PARTY } from '../lib/data';
import { districtPrefix, share, twoParty } from '../lib/tabular';

/** First cycle fought on the lines the "current" plan describes. */
const CURRENT_LINES_FROM = 2024;

/** District lean measures carried on every plan district. */
const LEANS = [
  { key: 'composite', label: '2018-24 composite', long: 'average of six statewide races, 2018-2024' },
  { key: 'deck1821', label: '2018-21 index', long: '2018 Governor, 2020 President, 2021 Senate runoff' },
  { key: 'p24', label: '2024 President', long: '2024 presidential vote' },
];

/** A race inside this many points of the winner's margin counts as close. */
const CLOSE_MARGIN = 0.07;

/** Seats-votes curve by uniform swing: shift every district by the same amount. */
function seatsVotesCurve(leans, base) {
  const n = leans.length;
  const pts = [];
  for (let v = 0.3; v <= 0.7001; v += 0.0025) {
    const shift = v - base;
    const seats = leans.filter((l) => l + shift > 0.5).length;
    pts.push({ vote: Math.round(v * 10000) / 10000, seats, seatShare: n ? seats / n : 0 });
  }
  return pts;
}

/** Statewide Democratic two-party share for a cycle: mean of its statewide races. */
function statewideTwoParty(statewide, year) {
  const rows = (statewide || []).filter(
    (r) => r.year === year && r.type === 'general' && r.d + r.r > 0,
  );
  if (!rows.length) return null;
  return {
    value: rows.reduce((s, r) => s + r.d / (r.d + r.r), 0) / rows.length,
    offices: rows.map((r) => r.office.replace('us_senate', 'US Senate').replace(/^./, (c) => c.toUpperCase())),
  };
}

/**
 * Section 06a: what voters did in each district against what the district's
 * lean predicted, and how the map turns statewide votes into seats.
 *
 * Lean comes from the current plan's districts scored on past statewide races
 * (no 2026 precinct results exist yet), so for 2024 and 2026 the comparison is
 * "same lines, new votes".
 */
export default function ResultsVsLean({ plans, contestsByYear, statewide, ensemble, chamber, chamberLabel, year }) {
  const [leanKey, setLeanKey] = useState('composite');
  const lean = LEANS.find((l) => l.key === leanKey) || LEANS[0];
  const dc = districtPrefix(chamberLabel);

  const current = useMemo(() => (plans || []).find((p) => p.role === 'current') || null, [plans]);
  const enacted21 = useMemo(() => (plans || []).find((p) => p.role === 'enacted21') || null, [plans]);
  const contests = contestsByYear?.[String(year)] || [];
  const usable = Boolean(current) && year >= CURRENT_LINES_FROM && contests.length > 0;

  const rows = useMemo(() => {
    if (!usable) return [];
    const byDistrict = new Map(contests.map((c) => [Number(c.district), c]));
    return current.districts
      .map((d) => {
        const c = byDistrict.get(Number(d.district));
        const leanD = d[leanKey];
        const result = c && !c.uncontested ? twoParty(c.d || 0, c.r || 0) : null;
        return {
          district: Number(d.district),
          lean: leanD,
          result,
          winnerParty: c?.winnerParty ?? null,
          winnerName: c?.winnerName ?? null,
          uncontested: Boolean(c?.uncontested),
          marginShare: c?.marginShare ?? null,
          total: c?.total ?? null,
          d: c?.d ?? null,
          r: c?.r ?? null,
          diff: result != null && leanD != null ? result - leanD : null,
          leanParty: leanD == null ? null : leanD > 0.5 ? 'D' : 'R',
        };
      })
      .sort((a, b) => a.district - b.district);
  }, [usable, contests, current, leanKey]);

  const stats = useMemo(() => {
    const won = (p) => rows.filter((r) => r.winnerParty === p).length;
    const leanD = rows.filter((r) => r.leanParty === 'D').length;
    const against = rows.filter((r) => r.winnerParty && r.leanParty && r.winnerParty !== r.leanParty);
    const contested = rows.filter((r) => r.result != null);
    const close = contested.filter((r) => r.marginShare != null && r.marginShare <= CLOSE_MARGIN).length;
    const meanDiff = contested.length
      ? contested.reduce((s, r) => s + (r.diff || 0), 0) / contested.length
      : null;
    return {
      seatsD: won('D'),
      seatsR: won('R'),
      leanD,
      leanR: rows.length - leanD,
      against,
      close,
      uncontested: rows.filter((r) => r.uncontested).length,
      contested: contested.length,
      meanDiff,
    };
  }, [rows]);

  // ------------------------------------------------------------ seats-votes
  const sw = useMemo(() => statewideTwoParty(statewide, year), [statewide, year]);
  const curves = useMemo(() => {
    const out = [];
    const build = (plan, label, color, dash) => {
      const leans = (plan?.districts || []).map((d) => d[leanKey]).filter((v) => v != null);
      if (!leans.length) return;
      const base = leans.reduce((s, v) => s + v, 0) / leans.length;
      out.push({ id: plan.id, label, color, dash, base, n: leans.length, pts: seatsVotesCurve(leans, base) });
    };
    if (current) build(current, `${current.label.replace(/^GA (House|Senate|Congress) — /, '')} (in use ${CURRENT_LINES_FROM}-)`, '#6440a4', null);
    if (enacted21) build(enacted21, `${enacted21.label.replace(/^GA (House|Senate|Congress) — /, '')} (2022 lines)`, '#8b87a3', '6 4');
    return out;
  }, [current, enacted21, leanKey]);

  if (!current) {
    return (
      <Section id="results-vs-lean" step="06a" kicker="Results vs lean" title="No current plan on file for this chamber">
        <p className="empty">The plan catalogue has no current map for this chamber.</p>
      </Section>
    );
  }

  const curve = curves[0];
  const at50 = curve?.pts.reduce((best, p) => (Math.abs(p.vote - 0.5) < Math.abs(best.vote - 0.5) ? p : best), curve.pts[0]);
  const actualSeatShare = rows.length ? stats.seatsD / rows.length : null;
  const neutral = ensemble?.metrics?.find((m) => m.key === 'dem_seats') || null;

  // ------------------------------------------------------------ scatter layout
  const W = 1160;
  const H = 560;
  const M = { top: 28, right: 30, bottom: 58, left: 66 };
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const sx = (v) => M.left + Math.max(0, Math.min(1, v)) * plotW;
  const sy = (v) => M.top + plotH - Math.max(0, Math.min(1, v)) * plotH;
  const ticks = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

  // ------------------------------------------------------------ curve layout
  const CW = 1160;
  const CH = 460;
  const CM = { top: 28, right: 30, bottom: 58, left: 66 };
  const cPlotW = CW - CM.left - CM.right;
  const cPlotH = CH - CM.top - CM.bottom;
  const cx = (v) => CM.left + ((Math.max(0.3, Math.min(0.7, v)) - 0.3) / 0.4) * cPlotW;
  const cy = (v) => CM.top + cPlotH - Math.max(0, Math.min(1, v)) * cPlotH;

  const leanToggle = (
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
  );

  const tableRows = () =>
    rows.map((r) => ({
      year,
      chamber: chamberLabel,
      district: `${dc} ${r.district}`,
      lean_measure: lean.label,
      dem_lean: share(r.lean),
      lean_party: r.leanParty,
      dem_two_party_result: r.result,
      result_minus_lean_pts: r.diff == null ? null : Math.round(r.diff * 1000) / 10,
      winner: r.winnerName,
      winner_party: r.winnerParty,
      winner_matches_lean: r.winnerParty && r.leanParty ? r.winnerParty === r.leanParty : null,
      uncontested: r.uncontested,
      margin_share: r.uncontested ? null : share(r.marginShare),
      within_7_pts: !r.uncontested && r.marginShare != null && r.marginShare <= CLOSE_MARGIN,
      votes_d: r.d,
      votes_r: r.r,
      votes_total: r.total,
    }));

  if (!usable) {
    return (
      <Section
        id="results-vs-lean"
        step="06a"
        kicker={`Results vs lean · ${chamberLabel}`}
        title={`Pick ${CURRENT_LINES_FROM} or later to compare results with district lean`}
        lede={`This section compares each district's result with its lean on the lines in use since ${CURRENT_LINES_FROM}. Earlier cycles ran on different lines; section 03b compares those maps.`}
      />
    );
  }

  return (
    <Section
      id="results-vs-lean"
      step="06a"
      kicker={`Results vs lean · ${chamberLabel} · ${year}`}
      title={
        stats.against.length === 0
          ? `Every ${chamberLabel} seat went the way its lines lean`
          : `${stats.against.length} of ${rows.length} ${chamberLabel} seats went against their lean`
      }
      lede={`Democrats won ${stats.seatsD} and Republicans ${stats.seatsR} of ${rows.length} seats in ${year}. On the ${lean.label} measure, ${stats.leanD} districts lean Democratic and ${stats.leanR} lean Republican. ${stats.uncontested} seats had no opponent on the ballot, and ${stats.close} of the ${stats.contested} contested races finished within ${Math.round(CLOSE_MARGIN * 100)} points.`}
      footer={`Sources: ${year} results from fdga/contests (county-level returns aggregated to districts); district lean from the current plan file scored on ${lean.long}. Two-party share = D ÷ (D + R). Seats-votes curves use uniform swing: every district moves by the same amount as the statewide vote.`}
      aside={
        <>
          <div className="aside-block">
            <h3>Seats that broke with their lean</h3>
            {stats.against.length ? (
              <ul className="rank-list">
                {stats.against.map((r) => (
                  <li key={r.district}>
                    <span>
                      {dc} {r.district}: {r.winnerParty} won a seat leaning {r.leanParty} ({fmtPct(r.lean)} D lean,{' '}
                      {r.result == null ? 'unopposed' : `${fmtPct(r.result)} D result`})
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="micro-note">None. Every winner matched the district&rsquo;s lean.</p>
            )}
          </div>
          <div className="aside-block">
            <h3>Reading the curve</h3>
            <p className="micro-note">
              A map where seats track votes crosses 50% of seats at 50% of the vote. {at50
                ? `At an even 50-50 statewide vote, the current lines give Democrats ${at50.seats} of ${curve.n} seats (${fmtPct(at50.seatShare)}).`
                : ''}{' '}
              {neutral && neutral.p50 != null
                ? `Neutral maps drawn without partisan data give a median of ${fmtInt(neutral.p50)} Democratic-leaning seats on the 2018-24 composite; the enacted map gives ${fmtInt(neutral.enacted)}.`
                : ''}
            </p>
          </div>
        </>
      }
    >
      <div className="kpi-row">
        <div className="kpi">
          <span className="kpi-label">{year} seats won</span>
          <strong>
            {stats.seatsD} D · {stats.seatsR} R
          </strong>
          <span className="kpi-sub">of {rows.length} districts</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Seats leaning each way</span>
          <strong>
            {stats.leanD} D · {stats.leanR} R
          </strong>
          <span className="kpi-sub">{lean.label}</span>
        </div>
        <div className={`kpi ${stats.uncontested / Math.max(1, rows.length) >= 0.25 ? 'is-flag' : ''}`}>
          <span className="kpi-label">No opponent on the ballot</span>
          <strong>{stats.uncontested}</strong>
          <span className="kpi-sub">{fmtPct(stats.uncontested / Math.max(1, rows.length), 0)} of seats</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Close races</span>
          <strong>{stats.close}</strong>
          <span className="kpi-sub">contested, within {Math.round(CLOSE_MARGIN * 100)} pts</span>
        </div>
      </div>

      {leanToggle}

      <figure className="chart">
        <FigureTools
          name={`results-vs-lean-${chamber}-${year}-${leanKey}`}
          title={`${chamberLabel} ${year}: each district's result against its lean`}
          subtitle={`x = district lean (${lean.label}), y = ${year} Democratic two-party result; hollow marks at the edges = no opponent`}
          data={tableRows}
        />
        <figcaption>Every district: how it leans (across) and how it voted in {year} (up)</figcaption>
        <div className="chart-scroll">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Scatter plot of ${rows.length} ${chamberLabel} districts: district lean against the ${year} Democratic two-party result`}
          >
            <rect x={sx(0.5)} y={M.top} width={sx(1) - sx(0.5)} height={sy(0.5) - M.top} fill={PARTY.D} opacity="0.04" />
            <rect x={M.left} y={sy(0.5)} width={sx(0.5) - M.left} height={M.top + plotH - sy(0.5)} fill={PARTY.R} opacity="0.04" />
            {ticks.map((t) => (
              <g key={t}>
                <line x1={sx(t)} x2={sx(t)} y1={M.top} y2={M.top + plotH} className={t === 0.5 ? 'zero-line' : 'gridline'} />
                <line x1={M.left} x2={M.left + plotW} y1={sy(t)} y2={sy(t)} className={t === 0.5 ? 'zero-line' : 'gridline'} />
                <text x={sx(t)} y={M.top + plotH + 18} textAnchor="middle" className="axis-label">
                  {Math.round(t * 100)}%
                </text>
                <text x={M.left - 8} y={sy(t) + 4} textAnchor="end" className="axis-label">
                  {Math.round(t * 100)}%
                </text>
              </g>
            ))}
            <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} stroke="#bdb7cf" strokeWidth="1" />
            <text x={sx(0.93)} y={sy(0.93) - 8} textAnchor="end" className="axis-label">
              result = lean
            </text>
            <text x={M.left + plotW / 2} y={H - 12} textAnchor="middle" className="axis-label">
              District lean: Democratic two-party share, {lean.label} →
            </text>
            <text
              transform={`translate(18 ${M.top + plotH / 2}) rotate(-90)`}
              textAnchor="middle"
              className="axis-label"
            >
              {year} result: Democratic two-party share →
            </text>
            <text x={sx(0.98)} y={M.top + 14} textAnchor="end" className="axis-label">
              leans D, won by D
            </text>
            <text x={sx(0.02)} y={M.top + plotH - 8} className="axis-label">
              leans R, won by R
            </text>
            {rows.map((r) => {
              if (r.lean == null) return null;
              const y = r.result != null ? r.result : r.winnerParty === 'D' ? 1 : 0;
              const color = r.winnerParty === 'D' ? PARTY.D : r.winnerParty === 'R' ? PARTY.R : PARTY.other;
              const off = r.winnerParty && r.leanParty && r.winnerParty !== r.leanParty;
              return (
                <g key={r.district}>
                  <title>
                    {`${dc} ${r.district}: lean ${fmtPct(r.lean)} D · ${
                      r.result == null ? `unopposed (${r.winnerParty || '?'})` : `result ${fmtPct(r.result)} D`
                    } · ${r.winnerName || ''}`}
                  </title>
                  <circle
                    cx={sx(r.lean)}
                    cy={sy(y)}
                    r={off ? 6 : 4.2}
                    fill={r.result == null ? '#ffffff' : color}
                    fillOpacity={r.result == null ? 1 : 0.8}
                    stroke={off ? '#1c1a2b' : color}
                    strokeWidth={off ? 2 : 1.4}
                  />
                </g>
              );
            })}
          </svg>
        </div>
        <div className="legend">
          <span className="legend-item">
            <i style={{ background: PARTY.D }} /> Democratic winner
          </span>
          <span className="legend-item">
            <i style={{ background: PARTY.R }} /> Republican winner
          </span>
          <span className="legend-item">
            <i style={{ background: '#ffffff', border: '1.6px solid #8b87a3' }} /> No opponent (drawn at 0% or 100%)
          </span>
          <span className="legend-hint">Dark ring = winner differs from the district&rsquo;s lean</span>
        </div>
      </figure>

      <figure className="chart">
        <FigureTools
          name={`seats-votes-curve-${chamber}-${leanKey}`}
          title={`${chamberLabel}: seats-votes curve for each map`}
          subtitle={`Share of seats Democrats would win at each statewide vote share (uniform swing on ${lean.label} lean); dot = ${year} actual`}
          data={() =>
            curves.flatMap((c) =>
              c.pts.map((p) => ({
                chamber: chamberLabel,
                map: c.label,
                lean_measure: lean.label,
                statewide_dem_two_party: p.vote,
                dem_seats: p.seats,
                dem_seat_share: share(p.seatShare),
                seats_total: c.n,
              })),
            )
          }
        />
        <figcaption>If the statewide vote moved, how many seats would change hands?</figcaption>
        <div className="chart-scroll">
          <svg
            viewBox={`0 0 ${CW} ${CH}`}
            role="img"
            aria-label={`Seats-votes curves for the ${chamberLabel} maps: Democratic seat share against statewide Democratic vote share`}
          >
            {[0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7].map((t) => (
              <g key={`x-${t}`}>
                <line x1={cx(t)} x2={cx(t)} y1={CM.top} y2={CM.top + cPlotH} className={t === 0.5 ? 'zero-line' : 'gridline'} />
                <text x={cx(t)} y={CM.top + cPlotH + 18} textAnchor="middle" className="axis-label">
                  {Math.round(t * 100)}%
                </text>
              </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={`y-${t}`}>
                <line x1={CM.left} x2={CM.left + cPlotW} y1={cy(t)} y2={cy(t)} className={t === 0.5 ? 'zero-line' : 'gridline'} />
                <text x={CM.left - 8} y={cy(t) + 4} textAnchor="end" className="axis-label">
                  {Math.round(t * 100)}%
                </text>
              </g>
            ))}
            <line x1={cx(0.3)} y1={cy(0.3)} x2={cx(0.7)} y2={cy(0.7)} stroke="#d7d3e3" strokeWidth="1" strokeDasharray="2 4" />
            <text x={cx(0.69)} y={cy(0.69) + 16} textAnchor="end" className="axis-label">
              seats = votes
            </text>
            {curves
              .slice()
              .reverse()
              .map((c) => (
                <path
                  key={c.id}
                  d={c.pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${cx(p.vote)},${cy(p.seatShare)}`).join('')}
                  fill="none"
                  stroke={c.color}
                  strokeWidth={c.dash ? 2 : 2.8}
                  strokeDasharray={c.dash || undefined}
                />
              ))}
            {sw && actualSeatShare != null && (
              <g>
                <title>{`${year}: Democrats won ${fmtPct(sw.value)} of the statewide two-party vote (${sw.offices.join(', ')}) and ${stats.seatsD} of ${rows.length} seats (${fmtPct(actualSeatShare)})`}</title>
                <circle cx={cx(sw.value)} cy={cy(actualSeatShare)} r="7" fill="#1c1a2b" />
                <text x={cx(sw.value) + 11} y={cy(actualSeatShare) + 4} className="bar-value">
                  {year} actual: {fmtPct(sw.value)} of the vote, {stats.seatsD} of {rows.length} seats
                </text>
              </g>
            )}
            {at50 && (
              <g>
                <circle cx={cx(0.5)} cy={cy(at50.seatShare)} r="5" fill="#ffffff" stroke="#6440a4" strokeWidth="2" />
                <text x={cx(0.5) - 10} y={cy(at50.seatShare) - 10} textAnchor="end" className="bar-value">
                  50-50 vote → {at50.seats} D seats
                </text>
              </g>
            )}
            <text x={CM.left + cPlotW / 2} y={CH - 12} textAnchor="middle" className="axis-label">
              Statewide Democratic two-party vote share →
            </text>
            <text
              transform={`translate(18 ${CM.top + cPlotH / 2}) rotate(-90)`}
              textAnchor="middle"
              className="axis-label"
            >
              Democratic share of seats →
            </text>
          </svg>
        </div>
        <div className="legend">
          {curves.map((c) => (
            <span key={c.id} className="legend-item">
              <i style={{ background: c.color }} /> {c.label}
            </span>
          ))}
          {sw && (
            <span className="legend-hint">
              {year} statewide vote = average two-party share of {sw.offices.join(' and ')}
            </span>
          )}
        </div>
      </figure>

      <figure className="chart">
        <FigureTools
          name={`district-table-${chamber}-${year}-${leanKey}`}
          title={`${chamberLabel} ${year}: every district`}
          data={tableRows}
          image={false}
        />
        <figcaption>Every district, its lean and its {year} result</figcaption>
      <div className="table-scroll district-table-scroll">
        <table className="metric-table">
          <caption>
            Every {chamberLabel} district in {year}: lean, result and winner
          </caption>
          <thead>
            <tr>
              <th scope="col">District</th>
              <th scope="col" className="num">Lean (D)</th>
              <th scope="col" className="num">{year} result (D)</th>
              <th scope="col" className="num">Result − lean</th>
              <th scope="col">Winner</th>
              <th scope="col" className="num">Margin</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.district} className={r.winnerParty && r.leanParty && r.winnerParty !== r.leanParty ? 'is-outside' : ''}>
                <th scope="row">
                  {dc} {r.district}
                </th>
                <td className="num">{fmtPct(r.lean)}</td>
                <td className="num">{r.uncontested ? 'unopposed' : fmtPct(r.result)}</td>
                <td className="num">{r.diff == null ? '—' : `${r.diff > 0 ? '+' : ''}${(r.diff * 100).toFixed(1)}`}</td>
                <td>
                  {r.winnerParty ? `${r.winnerParty} · ` : ''}
                  {r.winnerName || '—'}
                </td>
                <td className="num">{r.uncontested || r.marginShare == null ? '—' : fmtPct(r.marginShare)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </figure>
    </Section>
  );
}
