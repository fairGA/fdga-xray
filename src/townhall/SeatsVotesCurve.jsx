import React, { useMemo, useState } from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { fmtPct, PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import { benchAt, chamberInfo, curveFacts, seatCount, seatsVotes, statewideAverage, TH_YEAR } from '../lib/townhall';

const ENSEMBLE = '#5c9a3a';

/**
 * One party's seats-votes panel.
 * @param {object} props
 * @param {'D'|'R'} props.party whose perspective the panel takes
 * @param {object} props.curve full curve from `seatsVotes`
 * @param {object|null} props.bench bundle `swing_bench[chamber]`
 * @param {[number, number]} props.range x-axis range as that party's vote share
 * @param {{vote:number, seats:number}|null} props.actual this year's point, party perspective
 * @param {object} props.facts output of `curveFacts`
 */
function Panel({ party, curve, bench, range, actual, facts }) {
  const n = curve.n;
  const W = 560;
  const H = 400;
  const M = { top: 22, right: 16, bottom: 48, left: 48 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const [lo, hi] = range;
  const x = (v) => M.left + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * pw;
  const y = (s) => M.top + ph - (s / n) * ph;
  // Party perspective: R vote share = 1 − D share; R seats = n − D seats.
  const own = (p) => ({ vote: party === 'D' ? p.vote : 1 - p.vote, seats: party === 'D' ? p.seatsD : p.seatsR });
  const pts = curve.pts.map(own).filter((p) => p.vote >= lo - 1e-9 && p.vote <= hi + 1e-9).sort((a, b) => a.vote - b.vote);
  const step = pts.map((p, i) => `${i ? `L${x(p.vote)},${y(pts[i - 1].seats)}L` : 'M'}${x(p.vote)},${y(p.seats)}`).join('');
  const band = [];
  for (let v = lo; v <= hi + 1e-9; v += 0.0025) {
    const b = benchAt(bench, party === 'D' ? v : 1 - v);
    if (b) band.push({ v, p5: party === 'D' ? b.p5 : n - b.p95, p50: party === 'D' ? b.p50 : n - b.p50, p95: party === 'D' ? b.p95 : n - b.p5 });
  }
  const bandPath = band.length
    ? `${band.map((b, i) => `${i ? 'L' : 'M'}${x(b.v)},${y(b.p95)}`).join('')}${[...band].reverse().map((b) => `L${x(b.v)},${y(b.p5)}`).join('')}Z`
    : '';
  const median = band.map((b, i) => `${i ? 'L' : 'M'}${x(b.v)},${y(b.p50)}`).join('');
  const color = PARTY[party];
  const ticks = [];
  const tickStep = hi - lo <= 0.21 ? 0.02 : 0.05;
  for (let t = Math.ceil(lo / tickStep) * tickStep; t <= hi + 1e-9; t += tickStep) ticks.push(Math.round(t * 100) / 100);
  const seatTicks = Array.from(new Set([0, Math.round(n / 4), Math.round(n / 2), Math.round((3 * n) / 4), n]));
  const half = party === 'D' ? facts.dHalf : facts.rHalf;
  const maj = party === 'D' ? facts.dMajority : facts.rMajority;
  const halfVote = half ? (party === 'D' ? half.vote : 1 - half.vote) : null;
  const majVote = maj ? (party === 'D' ? maj.vote : 1 - maj.vote) : null;
  const evenSeats = party === 'D' ? facts.even.seatsD : facts.even.seatsR;
  const name = party === 'D' ? 'Democratic' : 'Republican';

  return (
    <div>
      <h4 className="th-map-title">{name} perspective</h4>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name} seats against ${name} statewide vote share`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={M.top} y2={M.top + ph} className={Math.abs(t - 0.5) < 1e-9 ? 'zero-line' : 'gridline'} />
            <text x={x(t)} y={M.top + ph + 16} textAnchor="middle" className="axis-label">{Math.round(t * 100)}%</text>
          </g>
        ))}
        {seatTicks.map((s) => (
          <g key={s}>
            <line x1={M.left} x2={M.left + pw} y1={y(s)} y2={y(s)} className={s * 2 === n ? 'zero-line' : 'gridline'} />
            <text x={M.left - 6} y={y(s) + 4} textAnchor="end" className="axis-label">{s}</text>
          </g>
        ))}
        {bandPath && <path d={bandPath} fill={ENSEMBLE} opacity="0.14" />}
        {median && <path d={median} fill="none" stroke={ENSEMBLE} strokeWidth="2" strokeDasharray="5 4" />}
        <path d={step} fill="none" stroke={color} strokeWidth="2.6" />
        {halfVote != null && halfVote >= lo && halfVote <= hi && (
          <g>
            <circle cx={x(halfVote)} cy={y(facts.half)} r="5" fill="#fff" stroke={color} strokeWidth="2" />
            <text x={x(halfVote) + 8} y={y(facts.half) + 16} className="bar-value" fontSize="11">
              {facts.half} seats at {fmtPct(halfVote)}
            </text>
          </g>
        )}
        {actual && actual.vote >= lo && actual.vote <= hi && (
          <g>
            <circle cx={x(actual.vote)} cy={y(actual.seats)} r="6" fill="#1c1a2b" />
            <text x={x(actual.vote) + 9} y={y(actual.seats) - 8} className="bar-value" fontSize="11">
              {TH_YEAR}: {fmtPct(actual.vote)} → {actual.seats}
            </text>
          </g>
        )}
        <text x={M.left + pw / 2} y={H - 8} textAnchor="middle" className="axis-label">{name} statewide two-party vote share →</text>
        <text transform={`translate(12 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-label">{name} seats</text>
      </svg>
      <ul className="th-facts">
        <li>At a 50% vote: <strong>{evenSeats} of {n}</strong> seats</li>
        <li>Half the seats ({facts.half}) at <strong>{halfVote == null ? 'beyond 70%' : fmtPct(halfVote)}</strong> of the vote</li>
        <li>Majority ({facts.maj}) at <strong>{majVote == null ? 'beyond 70%' : fmtPct(majVote)}</strong> of the vote</li>
      </ul>
    </div>
  );
}

/**
 * Slides 18, 22 and 31: the seats-votes curve for the current map only, drawn
 * once from each party's perspective, with the neutral-ensemble range under
 * the same uniform swings as the benchmark-aware reference.
 */
export default function SeatsVotesCurve({ chamber, plans, contests, statewide, bench, slide }) {
  const info = chamberInfo(chamber);
  const plan = (plans || []).find((p) => p.role === 'current') || null;
  const [zoom, setZoom] = useState(true);
  const curve = useMemo(() => {
    const leans = (plan?.districts || []).map((d) => d.composite).filter((v) => v != null);
    return leans.length ? seatsVotes(leans, 0.3, 0.7, 0.001) : null;
  }, [plan]);
  if (!curve) return null;
  const facts = curveFacts(curve);
  const seats = seatCount(contests?.[chamber]?.[String(TH_YEAR)]);
  const sw = statewideAverage(statewide, TH_YEAR);
  const range = zoom ? [0.4, 0.6] : [0.3, 0.7];
  const ensEven = benchAt(bench, 0.5);

  const table = [];
  for (let v = 0.4; v <= 0.6001; v += 0.01) {
    const p = curve.pts.reduce((b, q) => (Math.abs(q.vote - v) < Math.abs(b.vote - v) ? q : b), curve.pts[0]);
    const b = benchAt(bench, v);
    table.push({ vote: Math.round(v * 100) / 100, seatsD: p.seatsD, seatsR: p.seatsR, benchD: b ? Math.round(b.p50) : null });
  }

  return (
    <Section
      id={`th-curve-${chamber}`}
      code={`S${slide}`}
      kicker={`Slide ${slide} · ${info.short} seats-votes curve`}
      title={`${info.label}: seats each party wins at each statewide vote share, current map`}
      lede={`At an even 50% statewide vote the current map gives ${facts.even.seatsR}R – ${facts.even.seatsD}D. Republicans reach half the seats at ${facts.rHalf ? fmtPct(1 - facts.rHalf.vote) : '—'} of the vote and Democrats at ${facts.dHalf ? fmtPct(facts.dHalf.vote) : '—'}. The neutral-ensemble median at 50% is ${ensEven ? `${curve.n - Math.round(ensEven.p50)}R – ${Math.round(ensEven.p50)}D` : 'not available'}.`}
      footer={`Uniform swing: every district's projected lean (2018-24 composite) moves by the same amount; the x-axis is the average district's two-party share. Green band = 5th–95th percentile of ${bench?.draws?.toLocaleString() || 'the'} neutral-ensemble maps under the same swings; dashed green = ensemble median, the benchmark-based reference in place of a 50-50 line. Black dot = actual ${TH_YEAR} seats at the ${TH_YEAR} statewide two-party vote (mean of U.S. Senate and Governor).`}
    >
      <div className="chart-toggle" role="group" aria-label="Vote range">
        <span>Vote range:</span>
        <button type="button" className={zoom ? 'is-active' : ''} aria-pressed={zoom} onClick={() => setZoom(true)}>40–60%</button>
        <button type="button" className={!zoom ? 'is-active' : ''} aria-pressed={!zoom} onClick={() => setZoom(false)}>30–70%</button>
      </div>
      <figure className="chart">
        <FigureTools
          name={`seats-votes-${chamber}-current`}
          title={`${info.label}: seats-votes curve, current map`}
          subtitle="Each party's seats against its statewide two-party vote share; green = neutral-ensemble range"
          data={() =>
            curve.pts
              .filter((_, i) => i % 5 === 0)
              .map((p) => {
                const b = benchAt(bench, p.vote);
                return {
                  dem_vote_share: share(p.vote),
                  rep_vote_share: share(1 - p.vote),
                  dem_seats: p.seatsD,
                  rep_seats: p.seatsR,
                  ensemble_dem_seats_p50: b ? Math.round(b.p50 * 10) / 10 : null,
                  ensemble_rep_seats_p50: b ? Math.round((curve.n - b.p50) * 10) / 10 : null,
                };
              })
          }
        />
        <div className="th-grid-2">
          <Panel party="D" curve={curve} bench={bench} range={range} facts={facts} actual={sw ? { vote: sw.dTwoParty, seats: seats.d } : null} />
          <Panel party="R" curve={curve} bench={bench} range={range} facts={facts} actual={sw ? { vote: 1 - sw.dTwoParty, seats: seats.r } : null} />
        </div>
        <div className="legend">
          <span className="legend-item"><i style={{ background: PARTY.D }} /> Current map, D seats</span>
          <span className="legend-item"><i style={{ background: PARTY.R }} /> Current map, R seats</span>
          <span className="legend-item"><i style={{ background: ENSEMBLE }} /> Neutral ensemble: median (dashed) and 5–95% band</span>
          <span className="legend-item"><i style={{ background: '#1c1a2b' }} /> Actual {TH_YEAR}</span>
        </div>
      </figure>
      <div className="table-scroll">
        <table className="metric-table">
          <caption>Seats at each statewide vote share, 40–60% (current map vs ensemble median)</caption>
          <thead>
            <tr>
              <th scope="col">R vote · D vote</th>
              <th scope="col" className="num">Current map R – D</th>
              <th scope="col" className="num">Ensemble median R – D</th>
            </tr>
          </thead>
          <tbody>
            {table.map((t) => (
              <tr key={t.vote} className={Math.abs(t.vote - 0.5) < 1e-9 ? 'is-outside' : ''}>
                <th scope="row">{Math.round((1 - t.vote) * 100)}% · {Math.round(t.vote * 100)}%</th>
                <td className="num">{t.seatsR} – {t.seatsD}</td>
                <td className="num">{t.benchD == null ? '—' : `${curve.n - t.benchD} – ${t.benchD}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="micro-note">
        Vote shares where a seat changes party (current map):{' '}
        {facts.steps
          .filter((s) => s.vote >= 0.4 && s.vote <= 0.6)
          .map((s) => `${fmtPct(s.vote)} D / ${fmtPct(1 - s.vote)} R → ${s.seatsR}R–${s.seatsD}D`)
          .join(' · ') || 'none between 40% and 60%'}
      </p>
    </Section>
  );
}
