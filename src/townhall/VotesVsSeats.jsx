import React, { useState } from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { fmtPct, PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import { CHAMBERS, chamberInfo, statewideAverage } from '../lib/townhall';

const FROM_YEAR = 2010;

/**
 * Slide 16: statewide vote share by party (mean of President, Governor and
 * U.S. Senate) against seats won by each party, every cycle since 2010.
 * Defaults to Congress, as on the slide; the other chambers are one click away.
 */
export default function VotesVsSeats({ chamberYear, statewide }) {
  const [chamber, setChamber] = useState('us_house');
  const info = chamberInfo(chamber);
  const rows = (chamberYear || [])
    .filter((r) => r.chamber === chamber && r.year >= FROM_YEAR && r.seatsD != null && r.seatsR != null)
    .map((r) => ({ ...r, sw: statewideAverage(statewide, r.year) }))
    .filter((r) => r.sw)
    .sort((a, b) => a.year - b.year);
  if (!rows.length) return null;
  const n = Math.max(...rows.map((r) => r.seatsD + r.seatsR));

  const W = 1160;
  const H = 540;
  const M = { top: 24, right: 116, bottom: 48, left: 88 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const slot = pw / rows.length;
  const bw = Math.min(56, slot * 0.5);
  const ys = (v) => M.top + ph - (v / n) * ph;
  const yp = (v) => M.top + ph - ((v - 0.35) / 0.3) * ph;
  const xc = (i) => M.left + slot * i + slot / 2;
  const line = (k) => rows.map((r, i) => `${i ? 'L' : 'M'}${xc(i)},${yp(r.sw[k])}`).join('');
  const first = rows[0];
  const last = rows[rows.length - 1];

  return (
    <Section
      id="th-votes-seats"
      code="S16"
      kicker="Slide 16 · Statewide vote share and seats"
      title={`${info.label}: seats won by party and statewide vote share by party, ${first.year}–${last.year}`}
      lede={`${first.year}: ${first.seatsR}R – ${first.seatsD}D seats with a statewide vote of R ${fmtPct(first.sw.pctRAll)} · D ${fmtPct(first.sw.pctDAll)}. ${last.year}: ${last.seatsR}R – ${last.seatsD}D seats with R ${fmtPct(last.sw.pctRAll)} · D ${fmtPct(last.sw.pctDAll)}.`}
      footer="Statewide vote share = mean of that cycle's President, Governor and U.S. Senate results, share of all votes cast; runoff results replace November results where a runoff was held. Seats = winners by party. Source: FDGA analysis of SoS election data."
    >
      <div className="chart-toggle" role="group" aria-label="Chamber">
        <span>Chamber:</span>
        {CHAMBERS.map((c) => (
          <button key={c.key} type="button" className={chamber === c.key ? 'is-active' : ''} aria-pressed={chamber === c.key} onClick={() => setChamber(c.key)}>
            {c.short}
          </button>
        ))}
      </div>
      <figure className="chart">
        <FigureTools
          name={`votes-vs-seats-${chamber}`}
          title={`${info.label}: seats by party vs statewide vote share by party`}
          subtitle="Bars = seats won (R bottom, D top); lines = statewide vote share"
          data={() =>
            rows.map((r) => ({
              year: r.year,
              chamber: info.short,
              r_seats: r.seatsR,
              d_seats: r.seatsD,
              r_seat_share: share(r.seatsR / (r.seatsR + r.seatsD)),
              d_seat_share: share(r.seatsD / (r.seatsR + r.seatsD)),
              r_statewide_vote_share: share(r.sw.pctRAll),
              d_statewide_vote_share: share(r.sw.pctDAll),
            }))
          }
        />
        <svg className="slide-type" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Stacked seat bars and statewide vote-share lines for the ${info.label}`}>
          {[0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65].map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={yp(t)} y2={yp(t)} className={t === 0.5 ? 'zero-line' : 'gridline'} />
              <text x={W - M.right + 8} y={yp(t) + 6} className="axis-label">{Math.round(t * 100)}%</text>
            </g>
          ))}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <text key={t} x={M.left - 8} y={ys(t * n) + 6} textAnchor="end" className="axis-label">{Math.round(t * n)}</text>
          ))}
          <text transform={`translate(24 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">Seats won (bars)</text>
          <text transform={`translate(${W - 30} ${M.top + ph / 2}) rotate(90)`} textAnchor="middle" className="axis-title">Statewide vote share (lines)</text>
          {rows.map((r, i) => (
            <g key={r.year}>
              <rect x={xc(i) - bw / 2} y={ys(r.seatsR)} width={bw} height={ys(0) - ys(r.seatsR)} fill={PARTY.R} opacity="0.55" />
              <rect x={xc(i) - bw / 2} y={ys(r.seatsR + r.seatsD)} width={bw} height={ys(0) - ys(r.seatsD)} fill={PARTY.D} opacity="0.55" />
              <text x={xc(i)} y={ys(0) - 12} textAnchor="middle" className="bar-value" fill="#fff">{r.seatsR}R</text>
              <text x={xc(i)} y={ys(r.seatsR + r.seatsD) + 22} textAnchor="middle" className="bar-value" fill="#fff">{r.seatsD}D</text>
              <text x={xc(i)} y={H - 18} textAnchor="middle" className="axis-label">{r.year}</text>
            </g>
          ))}
          {[['pctRAll', PARTY.R], ['pctDAll', PARTY.D]].map(([k, c]) => (
            <g key={k}>
              <path d={line(k)} fill="none" stroke={c} strokeWidth="3" />
              {rows.map((r, i) => (
                <g key={r.year}>
                  <circle cx={xc(i)} cy={yp(r.sw[k])} r="5" fill="#fff" stroke={c} strokeWidth="2.5" />
                  <text x={xc(i)} textAnchor="middle" y={yp(r.sw[k]) + (r.sw[k] >= Math.max(r.sw.pctDAll, r.sw.pctRAll) ? -12 : 26)} className="bar-value" fill={c} stroke="#fff" strokeWidth="4" paintOrder="stroke">
                    {(r.sw[k] * 100).toFixed(1)}%
                  </text>
                </g>
              ))}
            </g>
          ))}
        </svg>
        <div className="legend">
          <span className="legend-item"><i style={{ background: PARTY.R, opacity: 0.55 }} /> Republican seats</span>
          <span className="legend-item"><i style={{ background: PARTY.D, opacity: 0.55 }} /> Democratic seats</span>
          <span className="legend-item"><i style={{ background: PARTY.R }} /> Republican statewide vote share (line)</span>
          <span className="legend-item"><i style={{ background: PARTY.D }} /> Democratic statewide vote share (line)</span>
        </div>
      </figure>
    </Section>
  );
}
