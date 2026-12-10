import React from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { Hemicycle } from '../components/SeatMix';
import { PARTY } from '../lib/data';
import { chamberInfo, COMPETITIVE_MARGIN, PROJECTED_BAND, TH_YEAR } from '../lib/townhall';

const COLORS = { safeD: PARTY.D, compD: '#8fb3e8', comp: '#c9c2dc', compR: '#eea3a3', safeR: PARTY.R };

/**
 * Seat categories for one chamber: map design (projected lean), the 2026
 * result, and the neutral-ensemble median profile.
 * @param {object} args inputs
 * @returns {{design:object, result:object|null, neutral:object|null}}
 */
function profiles({ plan, contests, ensemble }) {
  const leans = (plan?.districts || []).map((d) => d.composite).filter((v) => v != null);
  const design = {
    safeR: leans.filter((v) => v < 0.5 - PROJECTED_BAND).length,
    compR: leans.filter((v) => v >= 0.5 - PROJECTED_BAND && v <= 0.5).length,
    compD: leans.filter((v) => v > 0.5 && v <= 0.5 + PROJECTED_BAND).length,
    safeD: leans.filter((v) => v > 0.5 + PROJECTED_BAND).length,
  };
  const list = contests || [];
  const close = (c) => !c.uncontested && c.marginShare != null && c.marginShare <= COMPETITIVE_MARGIN;
  const count = (p, isClose) => list.filter((c) => c.winnerParty === p && close(c) === isClose).length;
  const result = list.length
    ? { safeR: count('R', false), compR: count('R', true), compD: count('D', true), safeD: count('D', false) }
    : null;
  const m = (k) => ensemble?.metrics?.find((x) => x.key === k);
  const d = m('dem_safe_seats');
  const r = m('rep_safe_seats');
  const neutral = d && r
    ? { safeR: Math.round(r.p50), comp: Math.max(0, leans.length - Math.round(r.p50) - Math.round(d.p50)), safeD: Math.round(d.p50) }
    : null;
  return { design, result, neutral, n: leans.length };
}

/**
 * Slides 24, 28 and 29: seating charts for the State Senate and State House,
 * in place of the pie charts: how the current map is drawn (projected lean),
 * the 2026 result, and the most typical profile of the neutral ensemble.
 */
export default function SeatingCharts({ plans, contests, ensembles }) {
  const chambers = [
    { key: 'state_senate', slide: 24 },
    { key: 'state_house', slide: 28 },
  ].map((c) => ({
    ...c,
    info: chamberInfo(c.key),
    ...profiles({
      plan: (plans?.[c.key] || []).find((p) => p.role === 'current'),
      contests: contests?.[c.key]?.[String(TH_YEAR)],
      ensemble: ensembles?.[c.key],
    }),
    draws: ensembles?.[c.key]?.run?.draws,
  }));

  return (
    <Section
      id="th-seating"
      code="S24, S28–29"
      kicker="Slides 24, 28 and 29 · Seating charts"
      title={`State Senate and State House: map design, ${TH_YEAR} result and neutral-ensemble profile`}
      lede="Each dot is one seat. Map design classifies each district by its projected lean (2018-24 composite): safe = lean outside 46.5–53.5%, competitive = inside it, split by the side of 50% it falls on. The result classifies each seat by its winner and whether the margin was 7 points or less. The ensemble profile is the median safe-seat count of each party across the neutral maps; the rest are competitive."
      footer={`Neutral ensemble: ReCom maps drawn without partisan or racial data, scored on the same 2018-24 composite (FDGA ensemble; the 2021 Princeton Gerrymandering Project 1M-map profile differs). Close result = contested race with margin ≤ 7 pts.`}
    >
      <FigureTools
        name={`seating-charts-${TH_YEAR}`}
        title={`Seating charts: design, ${TH_YEAR} result, ensemble`}
        image={false}
        inline
        label="Data for all charts:"
        data={() =>
          chambers.flatMap((c) => [
            { chamber: c.info.short, view: 'Map design (projected lean)', safe_r: c.design.safeR, competitive_r: c.design.compR, competitive: null, competitive_d: c.design.compD, safe_d: c.design.safeD },
            c.result && { chamber: c.info.short, view: `${TH_YEAR} result`, safe_r: c.result.safeR, competitive_r: c.result.compR, competitive: null, competitive_d: c.result.compD, safe_d: c.result.safeD },
            c.neutral && { chamber: c.info.short, view: 'Neutral-ensemble median', safe_r: c.neutral.safeR, competitive_r: null, competitive: c.neutral.comp, competitive_d: null, safe_d: c.neutral.safeD },
          ].filter(Boolean))
        }
      />
      {chambers.map((c) => (
        <div key={c.key} className="chart">
          <figcaption>
            Slide {c.slide}: {c.info.label} ({c.n} seats)
          </figcaption>
          <div className="seat-mix-row">
            <Hemicycle
              title="Map design (projected lean)"
              fileName={`seating-${c.key}-${TH_YEAR}-design`}
              caption={c.info.label}
              groups={[
                { label: 'safe R', count: c.design.safeR, color: COLORS.safeR },
                { label: 'competitive, R side', count: c.design.compR, color: COLORS.compR },
                { label: 'competitive, D side', count: c.design.compD, color: COLORS.compD },
                { label: 'safe D', count: c.design.safeD, color: COLORS.safeD },
              ]}
            />
            {c.result && (
              <Hemicycle
                title={`${TH_YEAR} result`}
                fileName={`seating-${c.key}-${TH_YEAR}-result`}
                caption={c.info.label}
                groups={[
                  { label: 'R, won by more than 7', count: c.result.safeR, color: COLORS.safeR },
                  { label: 'R, won by 7 or less', count: c.result.compR, color: COLORS.compR },
                  { label: 'D, won by 7 or less', count: c.result.compD, color: COLORS.compD },
                  { label: 'D, won by more than 7', count: c.result.safeD, color: COLORS.safeD },
                ]}
              />
            )}
            {c.neutral && (
              <Hemicycle
                title="Neutral-ensemble median (slide 29)"
                fileName={`seating-${c.key}-${TH_YEAR}-neutral`}
                caption={c.info.label}
                groups={[
                  { label: 'safe R', count: c.neutral.safeR, color: COLORS.safeR },
                  { label: 'competitive', count: c.neutral.comp, color: COLORS.comp },
                  { label: 'safe D', count: c.neutral.safeD, color: COLORS.safeD },
                ]}
                sub={c.draws ? `${c.draws.toLocaleString()} maps` : undefined}
              />
            )}
          </div>
        </div>
      ))}
    </Section>
  );
}
