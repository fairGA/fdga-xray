import React from 'react';
import FigureTools from '../components/FigureTools';
import { PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import { benchAt } from '../lib/townhall';

const LO = 0.37;
const HI = 0.63;
const W = 1160;
const H = 660;
const M = { top: 24, right: 150, bottom: 72, left: 100 };

/**
 * Seats each party would win at the same vote share, with the area between the
 * two lines shaded. Dashed lines give the neutral-ensemble median for each
 * party, so a gap that neutral maps also produce is not read as the map's own.
 *
 * @param {object} props component props
 * @param {{n:number, pts:Array<{vote:number, seatsD:number, seatsR:number}>}} props.curve seats-votes curve
 * @param {object|null} props.bench bundle `swing_bench[chamber]`
 * @param {number} props.maj seats needed for a majority
 * @param {string} props.chamber chamber key
 * @param {string} props.label chamber name
 */
export default function GapChart({ curve, bench, maj, chamber, label }) {
  const { n } = curve;
  const pts = curve.pts.filter((p) => p.vote >= LO - 1e-9 && p.vote <= HI + 1e-9);
  // The range is symmetric about 50%, so a party at share v is the curve at v (D) or 1 - v (R).
  const dem = pts.map((p) => ({ v: p.vote, s: p.seatsD }));
  const rep = pts.map((p) => ({ v: 1 - p.vote, s: p.seatsR })).reverse();
  const median = (party) => dem
    .map(({ v }) => {
      const b = benchAt(bench, party === 'D' ? v : 1 - v);
      return b ? { v, s: party === 'D' ? b.p50 : n - b.p50 } : null;
    })
    .filter(Boolean);
  const neutral = { D: median('D'), R: median('R') };

  const seats = [...dem, ...rep, ...neutral.D, ...neutral.R].map((p) => p.s).concat(LO * n, HI * n);
  const yLo = Math.max(0, Math.floor(Math.min(...seats) / 10) * 10);
  const yHi = Math.min(n, Math.ceil(Math.max(...seats) / 10) * 10);
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const x = (v) => M.left + ((v - LO) / (HI - LO)) * pw;
  const y = (s) => M.top + ph - ((s - yLo) / (yHi - yLo)) * ph;
  const tickStep = [1, 2, 5, 10, 20, 25].find((s) => (yHi - yLo) / s <= 7) || 25;
  const ticks = [];
  for (let s = Math.ceil(yLo / tickStep) * tickStep; s <= yHi; s += tickStep) ticks.push(s);

  const line = (series) => series.map((p, i) => `${i ? 'L' : 'M'}${x(p.v)},${y(p.s)}`).join('');
  const gapArea = `${line(rep)}${[...dem].reverse().map((p) => `L${x(p.v)},${y(p.s)}`).join('')}Z`;
  const even = {
    D: dem.reduce((b, p) => (Math.abs(p.v - 0.5) < Math.abs(b.v - 0.5) ? p : b)).s,
    R: rep.reduce((b, p) => (Math.abs(p.v - 0.5) < Math.abs(b.v - 0.5) ? p : b)).s,
  };
  const neutralEven = benchAt(bench, 0.5);
  const title = `${label}: the gap between the parties at the same share of the vote`;
  const subtitle = `At 50% each: Democrats ${even.D}, Republicans ${even.R}${neutralEven ? `. Neutral maps (median): Democrats ${Math.round(neutralEven.p50)}, Republicans ${Math.round(n - neutralEven.p50)}` : ''}.`;
  const halo = { stroke: '#fff', strokeWidth: 5, paintOrder: 'stroke' };

  const exportRows = () => Array.from({ length: 53 }, (_, i) => {
    const v = LO + i * 0.005;
    const at = (series) => series.reduce((b, p) => (Math.abs(p.v - v) < Math.abs(b.v - v) ? p : b), series[0]);
    return {
      party_vote_share: share(v),
      dem_seats_at_this_share: at(dem).s,
      rep_seats_at_this_share: at(rep).s,
      neutral_median_dem_seats: neutral.D.length ? Math.round(at(neutral.D).s) : null,
      neutral_median_rep_seats: neutral.R.length ? Math.round(at(neutral.R).s) : null,
    };
  });

  return (
    <figure className="chart">
      <FigureTools name={`seat-gap-${chamber}-current`} title={title} subtitle={subtitle} data={exportRows} inline />
      <p><strong>{subtitle}</strong></p>
      <div className="chart-scroll">
        <svg className="slide-type" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${subtitle}`}>
          {[0.4, 0.45, 0.5, 0.55, 0.6].map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={M.top} y2={M.top + ph} className={t === 0.5 ? 'zero-line' : 'gridline'} />
              <text x={x(t)} y={M.top + ph + 26} textAnchor="middle" className="axis-label">{Math.round(t * 100)}%</text>
            </g>
          ))}
          {ticks.map((s) => (
            <g key={s}>
              <line x1={M.left} x2={M.left + pw} y1={y(s)} y2={y(s)} className="gridline" />
              <text x={M.left - 8} y={y(s) + 6} textAnchor="end" className="axis-label">{s}</text>
            </g>
          ))}
          <path d={gapArea} fill="#d9b44a" opacity="0.35" />
          <line x1={M.left} x2={M.left + pw} y1={y(maj)} y2={y(maj)} stroke="#1c1a2b" strokeWidth="1.5" strokeDasharray="2 4" />
          <text x={M.left + 8} y={y(maj) - 8} className="axis-label">majority = {maj}</text>
          <line x1={x(LO)} x2={x(HI)} y1={y(LO * n)} y2={y(HI * n)} stroke="#6b6b73" strokeWidth="1.5" />
          <text x={x(HI) + 8} y={y(HI * n) + 6} className="axis-label">proportional</text>
          {['D', 'R'].map((k) => (
            <path key={k} d={line(neutral[k])} fill="none" stroke={PARTY[k]} strokeWidth="2" strokeDasharray="8 6" />
          ))}
          <path d={line(rep)} fill="none" stroke={PARTY.R} strokeWidth="4" />
          <path d={line(dem)} fill="none" stroke={PARTY.D} strokeWidth="4" />
          <text x={x(HI) + 8} y={y(rep[rep.length - 1].s)} className="bar-value" fill={PARTY.R}>Republicans</text>
          <text x={x(HI) + 8} y={y(dem[dem.length - 1].s) + 18} className="bar-value" fill={PARTY.D}>Democrats</text>
          <circle cx={x(0.5)} cy={y(even.R)} r="8" fill={PARTY.R} stroke="#fff" strokeWidth="2" />
          <circle cx={x(0.5)} cy={y(even.D)} r="8" fill={PARTY.D} stroke="#fff" strokeWidth="2" />
          <text x={x(0.5) - 12} y={y(even.R) - 16} textAnchor="end" className="bar-value" {...halo}>{even.R} seats</text>
          <text x={x(0.5) + 14} y={y(even.D) + 30} className="bar-value" {...halo}>{even.D} seats</text>
          <text x={M.left + pw / 2} y={H - 12} textAnchor="middle" className="axis-title">The party’s share of the statewide two-party vote</text>
          <text transform={`translate(26 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">Seats that party wins (of {n})</text>
        </svg>
      </div>
      <p>Shaded: the difference in seats between the parties at the same share of the vote. Solid: current map. Dashed: median neutral map. Where solid and dashed lines are close, neutral maps produce a similar result.</p>
    </figure>
  );
}
