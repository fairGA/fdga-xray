import React, { useMemo } from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { fmtLead, leanTick, PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import { chamberInfo, districtRows, ptsToward, TH_PREV, TH_YEAR } from '../lib/townhall';

/**
 * The middle of the projected-lean ordering at slide size, with every district
 * named along the axis; flipped and competitive districts are in bold.
 *
 * @param {object} props component props
 * @param {Array<object>} props.rows contiguous district rows, ordered by lean
 * @param {string} props.chamber chamber key
 */
function CloseUp({ rows, chamber }) {
  const info = chamberInfo(chamber);
  const n = rows.length;
  const W = 1160;
  const H = 620;
  const M = { top: 20, right: 24, bottom: 110, left: 112 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const lo = Math.min(0.45, ...rows.map((r) => Math.min(r.lean, r.result))) - 0.02;
  const hi = Math.max(0.55, ...rows.map((r) => Math.max(r.lean, r.result))) + 0.02;
  const x = (i) => M.left + ((i + 0.5) / n) * pw;
  const y = (v) => M.top + ph - ((v - lo) / (hi - lo)) * ph;
  const step = hi - lo > 0.3 ? 0.1 : 0.05;
  const ticks = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);
  const nameSize = Math.max(11, Math.min(18, Math.floor((pw / n) * 0.8)));

  return (
    <figure className="chart">
      <figcaption>Close-up: the middle of the range, with the flipped and competitive districts named</figcaption>
      <FigureTools
        name={`projected-vs-actual-${chamber}-${TH_YEAR}-close-up`}
        title={`${info.label}: flipped and competitive districts, projected lean vs ${TH_YEAR} result`}
        subtitle="Grey = projected lean; coloured = actual result; ring = flipped; bold name = flipped or competitive"
        inline
        data={() =>
          rows.map((r) => ({
            district: `${info.prefix}${r.district}`,
            projected_dem_lean: share(r.lean),
            [`dem_two_party_${TH_YEAR}`]: share(r.result),
            winner_party: r.winnerParty,
            flipped: r.flipped,
            competitive_7pt: r.competitive,
          }))
        }
      />
      <div className="chart-scroll">
        <svg className="slide-type" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Close-up of ${n} ${info.label} districts: projected lean and actual result`}>
          <rect x={M.left} width={pw} y={y(0.535)} height={y(0.465) - y(0.535)} fill="#8e5bb5" opacity="0.1" />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={M.left + pw} y1={y(t)} y2={y(t)} className={Math.abs(t - 0.5) < 1e-9 ? 'zero-line' : 'gridline'} />
              <text x={M.left - 8} y={y(t) + 6} textAnchor="end" className="axis-label">{leanTick(t)}</text>
            </g>
          ))}
          <text transform={`translate(22 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">Two-party vote share</text>
          {rows.map((r, i) => {
            const named = r.flipped || r.competitive;
            return (
              <g key={r.district}>
                <line x1={x(i)} x2={x(i)} y1={y(r.lean)} y2={y(r.result)} stroke={PARTY[r.winnerParty] || '#8b87a3'} strokeWidth="2" opacity="0.55" />
                <circle cx={x(i)} cy={y(r.lean)} r="4.5" fill="#8b87a3" />
                <circle cx={x(i)} cy={y(r.result)} r={named ? 8 : 5} fill={PARTY[r.winnerParty] || '#8b87a3'} stroke={r.flipped ? '#1c1a2b' : 'none'} strokeWidth="3">
                  <title>{`${info.prefix}${r.district}: projected ${fmtLead(r.lean)} → result ${fmtLead(r.result)}`}</title>
                </circle>
                <text
                  transform={`translate(${x(i) + nameSize * 0.35} ${M.top + ph + 12}) rotate(-90)`}
                  textAnchor="end"
                  style={{ fontSize: `calc(${nameSize}px * var(--type-scale, 1))` }}
                  fontWeight={named ? 800 : 400}
                  fill={named ? '#1c1a2b' : '#8b87a3'}
                >
                  {info.prefix}{r.district}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="legend is-blocks">
        <span className="legend-item"><i style={{ background: '#8b87a3' }} /> Projected lean (2018–24)</span>
        <span className="legend-item"><i style={{ background: PARTY.D }} /> {TH_YEAR} result, D winner</span>
        <span className="legend-item"><i style={{ background: PARTY.R }} /> {TH_YEAR} result, R winner</span>
        <span className="legend-item"><i style={{ background: '#fff', border: '2px solid #1c1a2b' }} /> Flipped</span>
      </div>
    </figure>
  );
}

/**
 * Slides 21 and 30: for every contested district, the projected lean (grey
 * dot, joined into one line) and the actual 2026 result (party-coloured dot
 * above or below it). Flipped districts are ringed; competitive results sit in
 * the shaded band.
 */
export default function ProjectedVsActual({ chamber, plans, contests, effect, slide }) {
  const info = chamberInfo(chamber);
  const plan = (plans || []).find((p) => p.role === 'current') || null;
  const rows = useMemo(
    () =>
      districtRows({
        plan,
        contests: contests?.[chamber]?.[String(TH_YEAR)],
        prevContests: contests?.[chamber]?.[String(TH_PREV)],
        effect,
        chamber,
      })
        .filter((r) => r.contested && r.lean != null)
        .sort((a, b) => a.lean - b.lean),
    [plan, contests, chamber, effect],
  );
  if (!rows.length) return null;

  const n = rows.length;
  const W = 1160;
  const H = 540;
  const M = { top: 26, right: 24, bottom: 56, left: 112 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const lo = Math.min(0.2, ...rows.map((r) => Math.min(r.lean, r.result))) - 0.02;
  const hi = Math.max(0.8, ...rows.map((r) => Math.max(r.lean, r.result))) + 0.02;
  const x = (i) => M.left + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
  const y = (v) => M.top + ph - ((v - lo) / (hi - lo)) * ph;
  const ticks = [];
  for (let t = Math.ceil(lo * 10) / 10; t <= hi + 1e-9; t += 0.1) ticks.push(Math.round(t * 10) / 10);
  const toD = rows.filter((r) => r.diff > 0).length;
  const mean = rows.reduce((s, r) => s + r.diff, 0) / n;
  const flipped = rows.filter((r) => r.flipped);
  const competitive = rows.filter((r) => r.competitive);
  const labelled = rows.filter((r) => r.flipped || r.competitive);
  // The close-up is the unbroken stretch of the ordering that holds every named district.
  const first = rows.findIndex((r) => r.flipped || r.competitive);
  const last = rows.length - 1 - [...rows].reverse().findIndex((r) => r.flipped || r.competitive);
  const middle = first < 0 ? [] : rows.slice(first, last + 1);

  return (
    <Section
      id={`th-projected-${chamber}`}
      code={`S${slide}`}
      kicker={`Slide ${slide} · ${info.short}: projected lean vs ${TH_YEAR} result`}
      title={`${info.label}: projected lean and ${TH_YEAR} result in each contested district`}
      lede={`${n} contested districts, ordered by projected lean. In ${toD} the ${TH_YEAR} result was to the D side of the projection and in ${n - toD} to the R side; average difference ${ptsToward(mean)}. ${flipped.length} flipped (${flipped.map((r) => `${info.prefix}${r.district} ${r.prevParty}→${r.winnerParty}`).join(', ') || 'none'}); ${competitive.length} finished within 7 points.`}
      footer={`Projected lean = two-party share on the current lines, averaged over six statewide races 2018–2024. Result = ${TH_YEAR} two-party share. Uncontested districts are not plotted. Flipped = winner differs from the party holding the seat going into ${TH_YEAR}.`}
    >
      <figure className="chart">
        <FigureTools
          name={`projected-vs-actual-${chamber}-${TH_YEAR}`}
          title={`${info.label}: projected lean vs ${TH_YEAR} result`}
          subtitle="Grey = projected lean; coloured = actual result; ring = flipped"
          data={() =>
            rows.map((r) => ({
              district: `${info.prefix}${r.district}`,
              projected_dem_lean: share(r.lean),
              [`dem_two_party_${TH_YEAR}`]: share(r.result),
              difference_pts_toward_dem: Math.round(r.diff * 1000) / 10,
              winner_party: r.winnerParty,
              flipped: r.flipped,
              competitive_7pt: r.competitive,
            }))
          }
        />
        <svg className="slide-type" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Projected lean and actual result for ${n} contested ${info.label} districts`}>
          <rect x={M.left} width={pw} y={y(0.535)} height={y(0.465) - y(0.535)} fill="#8e5bb5" opacity="0.1" />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={M.left + pw} y1={y(t)} y2={y(t)} className={Math.abs(t - 0.5) < 1e-9 ? 'zero-line' : 'gridline'} />
              <text x={M.left - 8} y={y(t) + 6} textAnchor="end" className="axis-label">{leanTick(t)}</text>
            </g>
          ))}
          <text x={M.left + pw - 4} y={y(0.535) - 5} textAnchor="end" className="axis-label">competitive band 46.5–53.5%</text>
          <path d={rows.map((r, i) => `${i ? 'L' : 'M'}${x(i)},${y(r.lean)}`).join('')} fill="none" stroke="#bdb7cf" strokeWidth="1.5" />
          {rows.map((r, i) => (
            <g key={r.district}>
              <line x1={x(i)} x2={x(i)} y1={y(r.lean)} y2={y(r.result)} stroke={PARTY[r.winnerParty] || '#8b87a3'} strokeWidth="1.2" opacity="0.6" />
              <circle cx={x(i)} cy={y(r.lean)} r={n > 60 ? 2.6 : 3.6} fill="#8b87a3" />
              <circle
                cx={x(i)}
                cy={y(r.result)}
                r={n > 60 ? 3.6 : 5}
                fill={PARTY[r.winnerParty] || '#8b87a3'}
                stroke={r.flipped ? '#1c1a2b' : 'none'}
                strokeWidth="2.2"
              >
                <title>{`${info.prefix}${r.district}: projected ${fmtLead(r.lean)} → result ${fmtLead(r.result)} (${ptsToward(r.diff)})${r.flipped ? ` · flipped ${r.prevParty}→${r.winnerParty}` : ''}`}</title>
              </circle>
            </g>
          ))}
          {labelled.map((r) => {
            const i = rows.indexOf(r);
            const above = r.result >= r.lean;
            return (
              <text key={`l${r.district}`} x={x(i)} y={y(r.result) + (above ? -10 : 18)} textAnchor="middle" style={{ fontSize: 'calc(11px * var(--type-scale, 1))' }} fontWeight="700" fill="#4c4863">
                {info.prefix}{r.district}
              </text>
            );
          })}
          <text transform={`translate(22 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">Two-party vote share</text>
          <text x={M.left} y={H - 16} className="axis-label">← most R-leaning projection</text>
          <text x={M.left + pw} y={H - 16} textAnchor="end" className="axis-label">most D-leaning projection →</text>
        </svg>
        <div className="legend">
          <span className="legend-item"><i style={{ background: '#8b87a3' }} /> Projected lean (2018–24)</span>
          <span className="legend-item"><i style={{ background: PARTY.D }} /> {TH_YEAR} result, D winner</span>
          <span className="legend-item"><i style={{ background: PARTY.R }} /> {TH_YEAR} result, R winner</span>
          <span className="legend-item"><i style={{ background: '#fff', border: '2px solid #1c1a2b' }} /> Flipped</span>
          <span className="legend-hint">Labels mark flipped and competitive districts</span>
        </div>
      </figure>
      {middle.length > 0 && <CloseUp rows={middle} chamber={chamber} />}
      <p className="micro-note">
        Largest moves from projection:{' '}
        {[...rows]
          .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
          .slice(0, 5)
          .map((r) => `${info.prefix}${r.district} ${ptsToward(r.diff)} (${fmtLead(r.lean)} → ${fmtLead(r.result)})`)
          .join(' · ')}
      </p>
    </Section>
  );
}
