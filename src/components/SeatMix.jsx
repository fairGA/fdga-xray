import React, { useMemo } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { PARTY } from '../lib/data';

/** Lean within this of 50% counts as competitive by design (46.5-53.5%). */
const BAND = 0.035;
/** Contested race won by this margin or less counts as close. */
const CLOSE_MARGIN = 0.07;
const CURRENT_LINES_FROM = 2024;

const COLORS = {
  safeD: PARTY.D,
  compD: '#8fb3e8',
  comp: '#c9c2dc',
  compR: '#eea3a3',
  safeR: PARTY.R,
};

/** Seat positions for a half-circle chamber, ordered left to right. */
function hemicycle(n) {
  const rows = Math.max(2, Math.round(Math.sqrt(n / 3.2)));
  const radii = Array.from({ length: rows }, (_, i) => 0.42 + (0.58 * i) / Math.max(1, rows - 1));
  const sumR = radii.reduce((s, r) => s + r, 0);
  let counts = radii.map((r) => Math.max(1, Math.round((n * r) / sumR)));
  let diff = n - counts.reduce((s, c) => s + c, 0);
  for (let i = rows - 1; diff !== 0; i = (i - 1 + rows) % rows) {
    counts[i] += diff > 0 ? 1 : -1;
    diff += diff > 0 ? -1 : 1;
  }
  const seats = [];
  radii.forEach((r, i) => {
    const k = counts[i];
    for (let j = 0; j < k; j += 1) {
      const a = k === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (k - 1);
      seats.push({ x: r * Math.cos(a), y: r * Math.sin(a), a });
    }
  });
  seats.sort((p, q) => q.a - p.a || p.x - q.x);
  const dot = (0.58 / Math.max(1, rows - 1)) * 0.42 * (rows <= 3 ? 0.9 : 1);
  return { seats, dot: Math.min(dot, 0.09) };
}

/**
 * One seating chart, downloadable on its own.
 * @param {object} props component props
 * @param {string} props.title heading above the chart
 * @param {Array<{label:string, count:number, color:string}>} props.groups seat groups, left to right
 * @param {string} [props.sub] note under the legend
 * @param {string} props.fileName file-name stem for downloads
 * @param {string} props.caption caption on the PNG and chamber/year column context
 */
export function Hemicycle({ title, groups, sub, fileName, caption }) {
  const n = groups.reduce((s, g) => s + g.count, 0);
  const { seats, dot } = useMemo(() => hemicycle(n), [n]);
  const colors = groups.flatMap((g) => Array.from({ length: g.count }, () => g.color));
  const W = 360;
  const H = 210;
  const s = 160;
  const cx = W / 2;
  const cy = 186;
  return (
    <figure className="chart seat-mix-panel">
      <h4>{title}</h4>
      <FigureTools
        name={fileName}
        title={`${caption}: ${title}`}
        inline
        data={() => groups.map((g) => ({ chart: `${caption}: ${title}`, group: g.label, seats: g.count }))}
      />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: ${groups.map((g) => `${g.count} ${g.label}`).join(', ')}`}>
        {seats.map((p, i) => (
          <circle key={i} cx={cx + p.x * s} cy={cy - p.y * s} r={dot * s} fill={colors[i] || '#eee'} />
        ))}
        <text x={cx} y={cy - 4} textAnchor="middle" className="seat-mix-total">{n}</text>
      </svg>
      <ul className="seat-mix-legend">
        {groups.filter((g) => g.count > 0).map((g) => (
          <li key={g.label}><i style={{ background: g.color }} /> {g.count} {g.label}</li>
        ))}
      </ul>
      {sub && <p className="micro-note">{sub}</p>}
    </figure>
  );
}

/**
 * Section C04: three seating charts side by side. What the map was drawn to
 * produce (lean), what voters produced (result), and what a typical neutral map
 * would produce (ensemble median).
 */
export default function SeatMix({ plans, contestsByYear, ensemble, chamber, chamberLabel, year }) {
  const current = (plans || []).find((p) => p.role === 'current') || null;
  const contests = contestsByYear?.[String(year)] || [];
  const usable = current && year >= CURRENT_LINES_FROM && contests.length > 0;

  const design = useMemo(() => {
    if (!current) return null;
    const n = current.districts.length;
    // Prefer the ensemble's own scoring of the enacted map, so the left and
    // right charts are measured the same way.
    const m = (k) => ensemble?.metrics?.find((x) => x.key === k);
    const ed = m('dem_safe_seats');
    const er = m('rep_safe_seats');
    if (ed?.enacted != null && er?.enacted != null) {
      const safeD = Math.round(ed.enacted);
      const safeR = Math.round(er.enacted);
      return { safeD, comp: Math.max(0, n - safeD - safeR), safeR, n, source: 'ensemble' };
    }
    const leans = current.districts.map((d) => d.composite).filter((v) => v != null);
    const safeD = leans.filter((v) => v > 0.5 + BAND).length;
    const safeR = leans.filter((v) => v < 0.5 - BAND).length;
    return { safeD, comp: leans.length - safeD - safeR, safeR, n: leans.length, source: 'lean' };
  }, [current, ensemble]);

  const result = useMemo(() => {
    if (!usable) return null;
    const close = (c) => !c.uncontested && c.marginShare != null && c.marginShare <= CLOSE_MARGIN;
    const count = (p, isClose) => contests.filter((c) => c.winnerParty === p && close(c) === isClose).length;
    return { safeD: count('D', false), compD: count('D', true), compR: count('R', true), safeR: count('R', false), n: contests.length };
  }, [usable, contests]);

  const neutral = useMemo(() => {
    const m = (k) => ensemble?.metrics?.find((x) => x.key === k);
    const d = m('dem_safe_seats');
    const r = m('rep_safe_seats');
    if (!d || !r || !design) return null;
    const safeD = Math.round(d.p50);
    const safeR = Math.round(r.p50);
    return { safeD, comp: Math.max(0, design.n - safeD - safeR), safeR, runs: ensemble?.run?.n || ensemble?.run?.steps };
  }, [ensemble, design]);

  if (!design) {
    return (
      <Section id="seat-mix" kicker="Seating charts" title="No current plan on file for this chamber" />
    );
  }

  const rows = [
    { view: design.source === 'ensemble' ? 'Map design (enacted map, ensemble scoring)' : 'Map design (2018-24 lean)', safe_d: design.safeD, competitive_d: null, competitive: design.comp, competitive_r: null, safe_r: design.safeR },
    result && { view: `${year} election result`, safe_d: result.safeD, competitive_d: result.compD, competitive: null, competitive_r: result.compR, safe_r: result.safeR },
    neutral && { view: 'Typical neutral map (ensemble median)', safe_d: neutral.safeD, competitive_d: null, competitive: neutral.comp, competitive_r: null, safe_r: neutral.safeR },
  ].filter(Boolean).map((r) => ({ chamber: chamberLabel, ...r }));

  const title = `${chamberLabel}: safe and competitive seats — current map${usable ? `, ${year} result` : ''}${neutral ? ', ensemble median' : ''}`;
  const counts = `Current map: ${design.safeD} safe D · ${design.comp} competitive · ${design.safeR} safe R.${
    neutral ? ` Ensemble median: ${neutral.safeD} safe D · ${neutral.comp} competitive · ${neutral.safeR} safe R.` : ''
  }`;

  return (
    <Section
      id="seat-mix"
      kicker={`Seating charts · ${chamberLabel}${usable ? ` · ${year}` : ''}`}
      title={title}
      lede={`${counts} Each dot is one seat. Left: how the current lines lean on 2018-24 statewide results. ${usable ? `Middle: the winning party in ${year}, with races decided by 7 points or less in lighter shades. ` : ''}Right: the median of ensemble maps drawn by computer without partisan data.`}
      footer="Map design and typical neutral map both use the ensemble's scoring (safe = outside the 46.5-53.5% competitive band on its partisan baseline), so the two are scored the same way; section A07's lean counts use the plan file's 2018-24 composite and can differ by a seat or two. Close result = contested race with a margin of 7 points or less. Neutral profile = median safe-D and safe-R seat counts from the ReCom ensemble; the remainder are competitive, so the three medians are rounded to sum to the chamber size."
    >
      <div className="chart">
        <FigureTools
          name={`seat-mix-${chamber}-${year}`}
          title={`${chamberLabel}: seats by map design, ${year} result and a typical neutral map`}
          image={false}
          inline
          label="Data for all charts:"
          data={() => rows}
        />
        <div className="seat-mix-row">
          <Hemicycle
            title="Map design"
            fileName={`seat-mix-${chamber}-${year}-design`}
            caption={`${chamberLabel} ${year}`}
            groups={[
              { label: 'safe D', count: design.safeD, color: COLORS.safeD },
              { label: 'competitive', count: design.comp, color: COLORS.comp },
              { label: 'safe R', count: design.safeR, color: COLORS.safeR },
            ]}
          />
          {result && (
            <Hemicycle
              title={`${year} result`}
              fileName={`seat-mix-${chamber}-${year}-result`}
              caption={`${chamberLabel} ${year}`}
              groups={[
                { label: 'D, won by more than 7', count: result.safeD, color: COLORS.safeD },
                { label: 'D, close', count: result.compD, color: COLORS.compD },
                { label: 'R, close', count: result.compR, color: COLORS.compR },
                { label: 'R, won by more than 7', count: result.safeR, color: COLORS.safeR },
              ]}
            />
          )}
          {neutral && (
            <Hemicycle
              title="Typical neutral map"
              fileName={`seat-mix-${chamber}-${year}-neutral`}
              caption={`${chamberLabel} ${year}`}
              groups={[
                { label: 'safe D', count: neutral.safeD, color: COLORS.safeD },
                { label: 'competitive', count: neutral.comp, color: COLORS.comp },
                { label: 'safe R', count: neutral.safeR, color: COLORS.safeR },
              ]}
            />
          )}
        </div>
      </div>
    </Section>
  );
}
