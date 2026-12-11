import React, { useMemo } from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import GapChart from './GapChart';
import { fmtPct, PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import { benchAt, chamberInfo, curveFacts, seatCount, seatsVotes, statewideAverage, TH_YEAR } from '../lib/townhall';

const LO = 0.4;
const HI = 0.6;
const PARTIES = [
  { key: 'D', name: 'Democrats' },
  { key: 'R', name: 'Republicans' },
];
const TABLE_SHARES = [0.45, 0.48, 0.5, 0.52, 0.55];

/**
 * Slides 18, 22 and 31: how many seats each party would win at the same share
 * of the statewide vote, drawn as one line per party on shared axes. A gap
 * between the lines is the map's tilt. The neutral-ensemble median is given in
 * the table, as the reference for how much of a gap an unbiased process makes.
 *
 * @param {object} props component props
 * @param {string} props.chamber chamber key
 * @param {Array<object>} props.plans plans for the chamber
 * @param {object} props.contests bundle `contests`
 * @param {Array<object>} props.statewide bundle `statewide` rows
 * @param {object|null} props.bench bundle `swing_bench[chamber]`
 * @param {number} props.slide slide number
 * @param {boolean} [props.showGap] also draw the shaded-gap chart
 */
export default function SeatsVotesCurve({ chamber, plans, contests, statewide, bench, slide, showGap = false }) {
  const info = chamberInfo(chamber);
  const plan = (plans || []).find((p) => p.role === 'current') || null;
  const curve = useMemo(() => {
    const leans = (plan?.districts || []).map((d) => d.composite).filter((v) => v != null);
    return leans.length ? seatsVotes(leans, 0.3, 0.7, 0.001) : null;
  }, [plan]);
  if (!curve) return null;

  const n = curve.n;
  const facts = curveFacts(curve);
  const seats = seatCount(contests?.[chamber]?.[String(TH_YEAR)]);
  const sw = statewideAverage(statewide, TH_YEAR);

  /** The point where `party` receives `v` of the two-party vote. */
  const at = (party, v) => {
    const dVote = party === 'D' ? v : 1 - v;
    const p = curve.pts.reduce((b, q) => (Math.abs(q.vote - dVote) < Math.abs(b.vote - dVote) ? q : b), curve.pts[0]);
    const b = benchAt(bench, dVote);
    return {
      seats: party === 'D' ? p.seatsD : p.seatsR,
      neutral: b ? Math.round(party === 'D' ? b.p50 : n - b.p50) : null,
    };
  };
  const majorityVote = (party) => {
    const m = party === 'D' ? facts.dMajority : facts.rMajority;
    return m ? (party === 'D' ? m.vote : 1 - m.vote) : null;
  };

  const even = { D: at('D', 0.5), R: at('R', 0.5) };
  const gap = Math.abs(even.D.seats - even.R.seats);
  const ahead = even.D.seats > even.R.seats ? 'Democrats' : 'Republicans';
  const evenText = gap === 0
    ? `With the vote split 50-50, each party wins ${even.D.seats} of ${n} seats.`
    : `With the vote split 50-50, Democrats win ${even.D.seats} and Republicans ${even.R.seats} of ${n} seats: ${ahead} get ${gap} more for the same vote.`;
  // Compare with the neutral maps at the same even split, and say whether the
  // current map is inside the range that 90% of them produce.
  const evenBench = benchAt(bench, 0.5);
  let neutralText = null;
  if (even.D.neutral != null) {
    const extra = even.D.seats - even.D.neutral;
    const inRange = even.D.seats >= Math.round(evenBench.p5) && even.D.seats <= Math.round(evenBench.p95);
    const compared = extra === 0
      ? 'The current map matches that, so its tilt at 50-50 is what maps drawn without partisan data typically produce here.'
      : `The current map gives ${extra > 0 ? 'Democrats' : 'Republicans'} ${Math.abs(extra)} more ${Math.abs(extra) === 1 ? 'seat' : 'seats'} than that, ${inRange ? 'which is within' : 'which is outside'} the range of 90% of neutral maps.`;
    neutralText = `Democrats ${even.D.neutral}, Republicans ${even.R.neutral}. ${compared}`;
  }
  const needs = PARTIES.map((p) => {
    const v = majorityVote(p.key);
    return `${p.name} ${v == null ? 'more than 70%' : fmtPct(v)}`;
  }).join(', ');

  const W = 1160;
  const H = 620;
  const M = { top: 24, right: 28, bottom: 72, left: 100 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const x = (v) => M.left + ((v - LO) / (HI - LO)) * pw;
  const visible = curve.pts.filter((p) => p.vote >= LO - 1e-9 && p.vote <= HI + 1e-9);
  const all = visible.flatMap((p) => [p.seatsD, p.seatsR]);
  const pad = Math.max(1, Math.round(n * 0.04));
  const yLo = Math.max(0, Math.min(...all) - pad);
  const yHi = Math.min(n, Math.max(...all) + pad);
  const y = (s) => M.top + ph - ((s - yLo) / (yHi - yLo)) * ph;
  const tickStep = [1, 2, 5, 10, 20, 25].find((s) => (yHi - yLo) / s <= 7) || 25;
  const seatTicks = [];
  for (let s = Math.ceil(yLo / tickStep) * tickStep; s <= yHi; s += tickStep) seatTicks.push(s);
  const path = (party) => {
    const pts = visible
      .map((p) => ({ v: party === 'D' ? p.vote : 1 - p.vote, s: party === 'D' ? p.seatsD : p.seatsR }))
      .sort((a, b) => a.v - b.v);
    return pts.map((p, i) => `${i ? `L${x(p.v)},${y(pts[i - 1].s)}L` : 'M'}${x(p.v)},${y(p.s)}`).join('');
  };
  const actual = sw ? { D: { v: sw.dTwoParty, s: seats.d }, R: { v: 1 - sw.dTwoParty, s: seats.r } } : null;

  const exportRows = () => {
    const out = [];
    for (let i = 0; i <= 40; i += 1) {
      const v = LO + i * 0.005;
      const d = at('D', v);
      const r = at('R', v);
      out.push({
        party_vote_share: share(v),
        dem_seats_at_this_share: d.seats,
        rep_seats_at_this_share: r.seats,
        neutral_median_dem_seats: d.neutral,
        neutral_median_rep_seats: r.neutral,
      });
    }
    return out;
  };

  return (
    <Section
      id={`th-curve-${chamber}`}
      code={`S${slide}`}
      kicker={`Slide ${slide} · ${info.short}: is the map tilted?`}
      title={`${info.label}: seats each party would win for the same share of the vote`}
      lede={evenText}
      footer={`Current map. Each district's projected lean (2018-24 composite) moves by the same amount until a party reaches the vote share shown. Neutral maps = median of ${bench?.draws?.toLocaleString() || 'the'} maps drawn by computer without partisan data, under the same swings. Dots = actual ${TH_YEAR} seats at the ${TH_YEAR} statewide two-party vote (mean of U.S. Senate and Governor).`}
    >
      <ul className="th-facts">
        <li><strong>How to read it:</strong> pick a vote share along the bottom, then compare the two lines above it. If the map treated both parties alike, the lines would sit on top of each other.</li>
        <li><strong>To win a majority ({facts.maj} seats)</strong> a party needs this share of the vote: {needs}.</li>
        {neutralText && (
          <li><strong>Neutral maps at 50-50 (median):</strong> {neutralText}</li>
        )}
      </ul>
      {showGap && <GapChart curve={curve} bench={bench} maj={facts.maj} chamber={chamber} label={info.label} />}
      <figure className="chart">
        <FigureTools
          name={`seats-votes-${chamber}-current`}
          title={`${info.label}: seats each party would win for the same share of the vote`}
          subtitle={evenText}
          data={exportRows}
          inline
        />
        <div className="chart-scroll">
          <svg className="slide-type" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Seats won by each party in the ${info.label} at each share of the statewide vote`}>
            {[0.4, 0.45, 0.5, 0.55, 0.6].map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={M.top} y2={M.top + ph} className={t === 0.5 ? 'zero-line' : 'gridline'} />
                <text x={x(t)} y={M.top + ph + 26} textAnchor="middle" className="axis-label">{Math.round(t * 100)}%</text>
              </g>
            ))}
            {seatTicks.map((s) => (
              <g key={s}>
                <line x1={M.left} x2={M.left + pw} y1={y(s)} y2={y(s)} className="gridline" />
                <text x={M.left - 8} y={y(s) + 6} textAnchor="end" className="axis-label">{s}</text>
              </g>
            ))}
            {facts.maj >= yLo && facts.maj <= yHi && (
              <g>
                <line x1={M.left} x2={M.left + pw} y1={y(facts.maj)} y2={y(facts.maj)} stroke="#1c1a2b" strokeWidth="1.5" strokeDasharray="7 5" />
                <text x={M.left + 8} y={y(facts.maj) - 8} className="axis-label">majority = {facts.maj}</text>
              </g>
            )}
            {PARTIES.map((p) => (
              <path key={p.key} d={path(p.key)} fill="none" stroke={PARTY[p.key]} strokeWidth="4" />
            ))}
            {actual && PARTIES.map((p) => {
              const a = actual[p.key];
              if (a.v < LO || a.v > HI || a.s < yLo || a.s > yHi) return null;
              return (
                <g key={p.key}>
                  <circle cx={x(a.v)} cy={y(a.s)} r="9" fill={PARTY[p.key]} stroke="#1c1a2b" strokeWidth="3" />
                  <text x={x(a.v) + (a.v > 0.5 ? -14 : 14)} y={y(a.s) + (a.v > 0.5 ? -16 : 24)} textAnchor={a.v > 0.5 ? 'end' : 'start'} className="bar-value" stroke="#fff" strokeWidth="5" paintOrder="stroke">
                    {TH_YEAR}: {a.s} seats at {fmtPct(a.v)}
                  </text>
                </g>
              );
            })}
            <text x={M.left + pw / 2} y={H - 12} textAnchor="middle" className="axis-title">The party’s share of the statewide two-party vote</text>
            <text transform={`translate(26 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">Seats that party wins (of {n})</text>
          </svg>
        </div>
        <div className="legend is-blocks">
          {PARTIES.map((p) => (
            <span key={p.key} className="legend-item"><i style={{ background: PARTY[p.key] }} /> {p.name}</span>
          ))}
          <span className="legend-item"><i style={{ background: '#fff', border: '2px solid #1c1a2b' }} /> Outlined dot = actual {TH_YEAR}</span>
        </div>
      </figure>
      <div className="table-scroll">
        <table className="metric-table">
          <caption>Seats won at the same vote share: current map and neutral maps</caption>
          <thead>
            <tr>
              <th scope="col">If a party gets</th>
              <th scope="col" className="num">Democrats would win</th>
              <th scope="col" className="num">Republicans would win</th>
              <th scope="col" className="num">Neutral maps: D</th>
              <th scope="col" className="num">Neutral maps: R</th>
            </tr>
          </thead>
          <tbody>
            {TABLE_SHARES.map((v) => {
              const d = at('D', v);
              const r = at('R', v);
              return (
                <tr key={v} className={v === 0.5 ? 'is-outside' : ''}>
                  <th scope="row">{Math.round(v * 100)}% of the vote</th>
                  <td className="num">{d.seats}</td>
                  <td className="num">{r.seats}</td>
                  <td className="num">{d.neutral ?? '—'}</td>
                  <td className="num">{r.neutral ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
