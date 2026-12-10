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
  TH_PREV,
  TH_YEAR,
} from '../lib/townhall';

/**
 * Slide 17: every district's projected lean (2018-24 benchmark) shifted by the
 * same number of points in one direction (default: 13 points toward
 * Republicans), with the resulting winner, margin and status. The actual 2026
 * result is listed for reference only and does not enter the calculation.
 *
 * @param {object} props component props
 * @param {object} props.plans bundle `plans`
 * @param {object} props.contests bundle `contests`
 * @param {object} props.effects bundle `map_effect`
 */
export default function UniformShift({ plans, contests, effects }) {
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
        chamber,
      }),
    [plan, contests, chamber, effects],
  );

  const shift = (dir === 'R' ? -1 : 1) * (pts / 100);
  const shifted = rows.map((r) => {
    const v = r.lean == null ? null : Math.max(0, Math.min(1, r.lean + shift));
    const party = v == null ? null : v > 0.5 ? 'D' : 'R';
    const margin = v == null ? null : Math.abs(2 * v - 1);
    return {
      ...r,
      shiftedD: v,
      shiftedParty: party,
      shiftedMargin: margin,
      flips: Boolean(party && r.leanParty && party !== r.leanParty),
      shiftedCompetitive: margin != null && margin <= COMPETITIVE_MARGIN,
    };
  });
  const count = (key, p) => shifted.filter((r) => r[key] === p).length;
  const base = { d: count('leanParty', 'D'), r: count('leanParty', 'R') };
  const after = { d: count('shiftedParty', 'D'), r: count('shiftedParty', 'R') };

  return (
    <Section
      id="th-uniform-shift"
      code="S17"
      kicker="Slide 17 · Uniform shift scenario"
      title={`${info.label}: projected lean shifted ${pts} points toward ${dir === 'R' ? 'Republicans' : 'Democrats'}`}
      lede={`Projected lean benchmark: ${base.r}R – ${base.d}D. With a uniform ${pts}-point shift toward ${dir}: ${after.r}R – ${after.d}D; districts changing party from the benchmark: ${shifted.filter((r) => r.flips).length}; districts within 7 points: ${shifted.filter((r) => r.shiftedCompetitive).length}.`}
      footer={`The shift is added to each district's projected lean: its two-party share on the current lines, averaged over six statewide races 2018–2024. Flips are counted against that benchmark, not the ${TH_YEAR} result. A uniform shift is a scenario, not a forecast.`}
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
            projected_winner_party: r.leanParty,
            shift_pts: pts,
            shift_toward: dir,
            shifted_dem_two_party: share(r.shiftedD),
            shifted_winner_party: r.shiftedParty,
            shifted_margin_pts: r.shiftedMargin == null ? null : Math.round(r.shiftedMargin * 1000) / 10,
            changes_party_vs_projected_lean: r.flips,
            shifted_competitive_7pt: r.shiftedCompetitive,
            [`actual_dem_two_party_${TH_YEAR}`]: r.contested ? share(r.result) : null,
            [`actual_winner_party_${TH_YEAR}`]: r.winnerParty,
          }))
        }
      />
      <div className="table-scroll">
        <table className="metric-table th-story-table">
          <thead>
            <tr>
              <th scope="col">District</th>
              <th scope="col">Changed in 2023?</th>
              <th scope="col" className="num">Projected lean (&rsquo;18–&rsquo;24)</th>
              <th scope="col" className="num">% Rep vote (shifted)</th>
              <th scope="col" className="num">% Dem vote (shifted)</th>
              <th scope="col">Flips from lean or competitive?</th>
              <th scope="col" className="num">Actual {TH_YEAR} (reference)</th>
            </tr>
          </thead>
          <tbody>
            {shifted.map((r) => (
              <tr key={r.district} className={r.flips || r.shiftedCompetitive ? 'is-outside' : ''}>
                <th scope="row">{info.prefix}{r.district}</th>
                <td>{r.change.label}</td>
                <td className="num">{fmtLead(r.lean)}</td>
                <td className="num">{r.shiftedD == null ? '—' : fmtPct(1 - r.shiftedD)}</td>
                <td className="num">{r.shiftedD == null ? '—' : fmtPct(r.shiftedD)}</td>
                <td>
                  {r.flips ? (
                    <strong style={{ color: PARTY[r.shiftedParty] }}>Flip {r.leanParty}→{r.shiftedParty}{r.shiftedCompetitive ? ', competitive' : ''}</strong>
                  ) : r.shiftedCompetitive ? (
                    'Competitive'
                  ) : (
                    'No'
                  )}
                </td>
                <td className="num">{r.result == null ? '—' : r.contested ? fmtLead(r.result) : `${r.winnerParty} unopposed`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
