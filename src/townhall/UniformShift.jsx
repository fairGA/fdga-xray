import React, { useMemo, useState } from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { fmtLead, fmtPct, PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import {
  CHAMBERS,
  chamberInfo,
  COMPETITIVE_MARGIN,
  districtRows,
  ptsToward,
  statewideAverage,
  TH_PREV,
  TH_YEAR,
} from '../lib/townhall';

/**
 * Slide 17: every district's 2026 result shifted by the same number of points
 * in one direction (default: 13 points toward Republicans), with the resulting
 * winner, margin and status. Uncontested districts use their projected lean
 * moved by the 2026 statewide swing, then the same shift.
 */
export default function UniformShift({ plans, contests, statewide, effects }) {
  const [chamber, setChamber] = useState('us_house');
  const [pts, setPts] = useState(13);
  const [dir, setDir] = useState('R');
  const info = chamberInfo(chamber);
  const plan = (plans?.[chamber] || []).find((p) => p.role === 'current') || null;

  const rows = useMemo(
    () =>
      districtRows({
        plan,
        contests: contests?.[chamber]?.[String(TH_YEAR)],
        prevContests: contests?.[chamber]?.[String(TH_PREV)],
        effect: effects?.[chamber],
      }),
    [plan, contests, chamber, effects],
  );

  // 2026 statewide swing from the 2018-24 composite baseline, for uncontested seats.
  const swing = useMemo(() => {
    const base = [2018, 2020, 2022, 2024].map((y) => statewideAverage(statewide, y)).filter(Boolean);
    const now = statewideAverage(statewide, TH_YEAR);
    if (!base.length || !now) return 0;
    return now.dTwoParty - base.reduce((s, b) => s + b.dTwoParty, 0) / base.length;
  }, [statewide]);

  const shift = (dir === 'R' ? -1 : 1) * (pts / 100);
  const shifted = rows.map((r) => {
    const start = r.contested ? r.result : r.lean == null ? null : r.lean + swing;
    const v = start == null ? null : Math.max(0, Math.min(1, start + shift));
    const party = v == null ? null : v > 0.5 ? 'D' : 'R';
    const margin = v == null ? null : Math.abs(2 * v - 1);
    const flips = Boolean(party && r.winnerParty && party !== r.winnerParty);
    return {
      ...r,
      start,
      shiftedD: v,
      shiftedParty: party,
      shiftedMargin: margin,
      flips,
      shiftedCompetitive: margin != null && margin <= COMPETITIVE_MARGIN,
      vsLean: v != null && r.lean != null ? v - r.lean : null,
    };
  });
  const seatsNow = { d: rows.filter((r) => r.winnerParty === 'D').length, r: rows.filter((r) => r.winnerParty === 'R').length };
  const seatsShift = { d: shifted.filter((r) => r.shiftedParty === 'D').length, r: shifted.filter((r) => r.shiftedParty === 'R').length };

  return (
    <Section
      id="th-uniform-shift"
      code="S17"
      kicker="Slide 17 · Uniform shift scenario"
      title={`${info.label}: ${TH_YEAR} results with every district shifted ${pts} points toward ${dir === 'R' ? 'Republicans' : 'Democrats'}`}
      lede={`Actual ${TH_YEAR}: ${seatsNow.r}R – ${seatsNow.d}D. With a uniform ${pts}-point shift toward ${dir}: ${seatsShift.r}R – ${seatsShift.d}D; ${shifted.filter((r) => r.flips).length} districts change party and ${shifted.filter((r) => r.shiftedCompetitive).length} are within 7 points.`}
      footer={`Shift applied to each district's ${TH_YEAR} two-party result. Uncontested districts start from projected lean + the ${TH_YEAR} statewide swing from the 2018-24 average (${ptsToward(swing)}). A uniform shift is a scenario, not a forecast.`}
    >
      <div className="chart-toggle" role="group" aria-label="Scenario controls">
        <span>Chamber:</span>
        {CHAMBERS.map((c) => (
          <button key={c.key} type="button" className={chamber === c.key ? 'is-active' : ''} aria-pressed={chamber === c.key} onClick={() => setChamber(c.key)}>
            {c.short}
          </button>
        ))}
        <span>Shift toward:</span>
        {['R', 'D'].map((p) => (
          <button key={p} type="button" className={dir === p ? 'is-active' : ''} aria-pressed={dir === p} onClick={() => setDir(p)}>
            {p === 'R' ? 'Republicans' : 'Democrats'}
          </button>
        ))}
        <label className="th-range">
          <span>{pts} pts</span>
          <input type="range" min="0" max="20" step="0.5" value={pts} onChange={(e) => setPts(Number(e.target.value))} aria-label="Shift size in points" />
        </label>
      </div>
      <FigureTools
        name={`uniform-shift-${chamber}-${dir}${pts}`}
        title={`${info.label}: ${pts}-pt uniform shift toward ${dir}`}
        image={false}
        data={() =>
          shifted.map((r) => ({
            district: `${info.prefix}${r.district}`,
            projected_dem_lean_18_24: share(r.lean),
            [`dem_two_party_${TH_YEAR}`]: share(r.start),
            [`winner_party_${TH_YEAR}`]: r.winnerParty,
            shift_pts: pts,
            shift_toward: dir,
            shifted_dem_two_party: share(r.shiftedD),
            shifted_winner_party: r.shiftedParty,
            shifted_margin_pts: r.shiftedMargin == null ? null : Math.round(r.shiftedMargin * 1000) / 10,
            shifted_minus_lean_pts_toward_dem: r.vsLean == null ? null : Math.round(r.vsLean * 1000) / 10,
            changes_party: r.flips,
            shifted_competitive_7pt: r.shiftedCompetitive,
          }))
        }
      />
      <div className="table-scroll">
        <table className="metric-table">
          <thead>
            <tr>
              <th scope="col">District</th>
              <th scope="col">Changed in 2023?</th>
              <th scope="col" className="num">Projected lean (&rsquo;18–&rsquo;24)</th>
              <th scope="col" className="num">{TH_YEAR} result</th>
              <th scope="col" className="num">% Rep vote (shifted)</th>
              <th scope="col" className="num">% Dem vote (shifted)</th>
              <th scope="col" className="num">Difference from projected lean</th>
              <th scope="col">Flipped or competitive?</th>
            </tr>
          </thead>
          <tbody>
            {shifted.map((r) => (
              <tr key={r.district} className={r.flips || r.shiftedCompetitive ? 'is-outside' : ''}>
                <th scope="row">{info.prefix}{r.district}</th>
                <td>{r.change.label}</td>
                <td className="num">{fmtLead(r.lean)}</td>
                <td className="num">{r.start == null ? '—' : `${fmtLead(r.start)}${r.contested ? '' : ' (est.)'}`}</td>
                <td className="num">{r.shiftedD == null ? '—' : fmtPct(1 - r.shiftedD)}</td>
                <td className="num">{r.shiftedD == null ? '—' : fmtPct(r.shiftedD)}</td>
                <td className="num">{ptsToward(r.vsLean)}</td>
                <td>
                  {r.flips ? (
                    <strong style={{ color: PARTY[r.shiftedParty] }}>Flip {r.winnerParty}→{r.shiftedParty}{r.shiftedCompetitive ? ', competitive' : ''}</strong>
                  ) : r.shiftedCompetitive ? (
                    'Competitive'
                  ) : (
                    'No'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
