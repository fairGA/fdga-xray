import React from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import {
  CHAMBERS,
  COMPETITIVE_MARGIN,
  PROJECTED_BAND,
  seatCount,
  TEN_POINT_MARGIN,
  TH_PREV,
  TH_YEAR,
} from '../lib/townhall';

/**
 * Slide 11 (Georgia seats won, 2026 vs 2024) and slide 14 (the definitions of
 * contested and competitive used on every other slide).
 */
export default function SeatResults({ contests }) {
  const rows = CHAMBERS.map((c) => {
    const now = seatCount(contests?.[c.key]?.[String(TH_YEAR)]);
    const prev = seatCount(contests?.[c.key]?.[String(TH_PREV)]);
    const maj = Math.floor(now.n / 2) + 1;
    const leader = now.d > now.r ? 'D' : now.r > now.d ? 'R' : null;
    const lead = leader ? Math.max(now.d, now.r) : null;
    return { ...c, now, prev, maj, leader, overMajority: lead == null ? null : lead - maj, netD: now.d - prev.d };
  });

  return (
    <Section
      id="th-seats"
      code="S11, S14"
      kicker="Slides 11 and 14 · Georgia results and definitions"
      title={`Georgia seats won by party, ${TH_YEAR} compared with ${TH_PREV}`}
      lede="Seat counts from the winners recorded in the platform data as of 11/20/2026. Races undecided or headed to a runoff after that date are not reflected."
      footer={`Source: fdga/contests.parquet (${TH_YEAR} results as of 11/20/2026, Redistricting Data Hub). Net change compares general elections, so it does not show seats that changed hands at a special election in between (HD 121). National results on slides 11–12 are outside the platform.`}
    >
      <FigureTools
        name={`ga-seats-${TH_YEAR}`}
        title={`Georgia seats by party, ${TH_YEAR} vs ${TH_PREV}`}
        image={false}
        data={() =>
          rows.map((r) => ({
            chamber: r.short,
            seats: r.now.n,
            [`r_seats_${TH_YEAR}`]: r.now.r,
            [`d_seats_${TH_YEAR}`]: r.now.d,
            [`r_seats_${TH_PREV}`]: r.prev.r,
            [`d_seats_${TH_PREV}`]: r.prev.d,
            net_change_d: r.netD,
            net_change_r: -r.netD,
            majority_threshold: r.maj,
          }))
        }
      />
      <div className="table-scroll">
        <table className="metric-table">
          <thead>
            <tr>
              <th scope="col">Chamber</th>
              <th scope="col" className="num">{TH_YEAR} seats</th>
              <th scope="col" className="num">{TH_PREV} seats</th>
              <th scope="col" className="num">Net change</th>
              <th scope="col">Majority</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.label}</th>
                <td className="num"><strong>{r.now.r}R – {r.now.d}D</strong>{r.now.other ? ` – ${r.now.other} other` : ''}</td>
                <td className="num">{r.prev.r}R – {r.prev.d}D</td>
                <td className="num">
                  {r.netD === 0 ? 'no change' : `${r.netD > 0 ? 'D' : 'R'} +${Math.abs(r.netD)}`}
                </td>
                <td>
                  {r.leader
                    ? `${r.leader === 'D' ? 'Democrats' : 'Republicans'} hold ${Math.max(r.now.d, r.now.r)} of ${r.now.n} (majority = ${r.maj}; ${r.overMajority === 0 ? 'exactly the majority' : `${r.overMajority} above it`})`
                    : 'tied'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="notes-grid">
        <article>
          <h3>Contested race</h3>
          <p>At least two candidates on the November general-election ballot.</p>
        </article>
        <article>
          <h3>Competitive race</h3>
          <p>
            Margin of victory {Math.round(COMPETITIVE_MARGIN * 100)} points or less: winner &le;{' '}
            {(50 + COMPETITIVE_MARGIN * 50).toFixed(1)}%, runner-up &ge; {(50 - COMPETITIVE_MARGIN * 50).toFixed(1)}% of the two-party
            vote. Where noted, a {Math.round(TEN_POINT_MARGIN * 100)}-point alternative is also counted.
          </p>
        </article>
        <article>
          <h3>Projected lean</h3>
          <p>
            A district&rsquo;s two-party share on the current lines, averaged over six statewide races 2018–2024. Projected competitive =
            lean between {(50 - PROJECTED_BAND * 100).toFixed(1)}% and {(50 + PROJECTED_BAND * 100).toFixed(1)}%.
          </p>
        </article>
      </div>
    </Section>
  );
}
