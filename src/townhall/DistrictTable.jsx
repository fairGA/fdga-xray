import React, { useMemo, useState } from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { fmtLead, fmtPct, PARTY } from '../lib/data';
import { share } from '../lib/tabular';
import {
  chamberInfo,
  districtRows,
  ptsToward,
  TH_PREV,
  TH_YEAR,
} from '../lib/townhall';

/**
 * Table body shared by the result and 2023-change tables.
 * @param {object} props
 * @param {Array<object>} props.rows district rows from `districtRows`
 * @param {string} props.prefix district prefix (GA, SD, HD)
 * @param {boolean} props.showChange include the 2023-change column
 */
function Rows({ rows, prefix, showChange }) {
  return rows.map((r) => (
    <tr key={r.district} className={r.flipped || r.competitive ? 'is-outside' : ''}>
      <th scope="row">
        {prefix}
        {r.district}
        {r.specialNote ? ' †' : ''}
      </th>
      {showChange && <td>{r.change.label}</td>}
      <td>{r.incumbentWon == null ? '—' : r.incumbentWon ? `Yes (${r.winnerParty})` : 'No'}</td>
      <td className="num">{fmtLead(r.lean)}</td>
      <td className="num">{r.result == null ? '—' : r.uncontested ? (r.winnerParty === 'R' ? '100% (unc.)' : '0%') : fmtPct(r.votesR / r.votesTotal)}</td>
      <td className="num">{r.result == null ? '—' : r.uncontested ? (r.winnerParty === 'D' ? '100% (unc.)' : '0%') : fmtPct(r.votesD / r.votesTotal)}</td>
      <td className="num">
        <span style={{ color: PARTY[r.winnerParty] || 'inherit' }}>{r.winnerParty || '—'}</span>{' '}
        {r.margin == null ? (r.uncontested ? 'unopposed' : '—') : `+${(r.margin * 100).toFixed(1)}`}
      </td>
      <td className="num">{r.uncontested ? 'n/a' : ptsToward(r.diff)}</td>
      <td>{r.status}</td>
    </tr>
  ));
}

/**
 * Column headers for the district tables.
 * @param {{showChange:boolean}} props
 */
function Head({ showChange }) {
  return (
    <thead>
      <tr>
        <th scope="col">District</th>
        {showChange && <th scope="col">Changed in 2023?</th>}
        <th scope="col">Incumbent won?</th>
        <th scope="col" className="num">Projected lean (&rsquo;18–&rsquo;24)</th>
        <th scope="col" className="num">% Rep vote</th>
        <th scope="col" className="num">% Dem vote</th>
        <th scope="col" className="num">Winning margin (pts)</th>
        <th scope="col" className="num">Difference from projected lean</th>
        <th scope="col">Flipped or competitive?</th>
      </tr>
    </thead>
  );
}

/**
 * Slides 15, 20 and 26 (2026 result tables) and slides 23 and 27 (districts
 * changed in 2023). Congress lists every district; the General Assembly tables
 * are grouped as the slides ask: (A) projected competitive, (B) not projected
 * competitive but competitive or flipped in 2026.
 */
export default function DistrictTable({ chamber, plans, contests, effect, slides }) {
  const info = chamberInfo(chamber);
  const plan = (plans || []).find((p) => p.role === 'current') || null;
  const [showAll, setShowAll] = useState(chamber === 'us_house');
  const rows = useMemo(
    () =>
      districtRows({
        plan,
        contests: contests?.[chamber]?.[String(TH_YEAR)],
        prevContests: contests?.[chamber]?.[String(TH_PREV)],
        effect,
        chamber,
      }),
    [plan, contests, chamber, effect],
  );
  if (!rows.length) return null;

  const groupA = rows.filter((r) => r.projComp);
  const groupB = rows.filter((r) => !r.projComp && (r.competitive || r.flipped));
  const changed = rows.filter((r) => r.change.changed);
  const showChange = chamber === 'us_house';
  const contested = rows.filter((r) => r.contested);
  const meanDiff = contested.length ? contested.reduce((s, r) => s + r.diff, 0) / contested.length : null;
  const id = `th-table-${chamber}`;

  const exportRows = () =>
    rows.map((r) => ({
      district: `${info.prefix}${r.district}`,
      changed_in_2023: r.change.label,
      incumbent_won: r.incumbentWon,
      winner: r.winnerName,
      winner_party: r.winnerParty,
      [`winner_party_${TH_PREV}`]: r.prevGeneralParty,
      [`holder_party_before_${TH_YEAR}`]: r.prevParty,
      note: r.specialNote,
      projected_dem_lean_18_24: share(r.lean),
      projected_competitive: r.projComp,
      uncontested: r.uncontested,
      rep_share_of_votes: r.uncontested ? (r.winnerParty === 'R' ? 1 : 0) : share(r.votesTotal ? r.votesR / r.votesTotal : null),
      dem_share_of_votes: r.uncontested ? (r.winnerParty === 'D' ? 1 : 0) : share(r.votesTotal ? r.votesD / r.votesTotal : null),
      votes_r: r.votesR,
      votes_d: r.votesD,
      votes_total: r.votesTotal,
      winning_margin_pts: r.margin == null ? null : Math.round(r.margin * 1000) / 10,
      difference_from_lean_pts_toward_dem: r.diff == null ? null : Math.round(r.diff * 1000) / 10,
      flipped: r.flipped,
      competitive_7pt: r.competitive,
      within_10pt: r.within10,
      status: r.status,
    }));

  return (
    <>
      <Section
        id={id}
        code={slides.result}
        kicker={`Slide ${slides.result} · ${info.short} ${TH_YEAR}`}
        title={`${info.label}: ${TH_YEAR} result by district, compared with projected lean`}
        lede={`${contested.length} of ${rows.length} districts were contested. Across contested districts, the ${TH_YEAR} result differed from the projected lean by an average of ${ptsToward(meanDiff)}. ${rows.filter((r) => r.flipped).length} districts flipped, ${rows.filter((r) => r.competitive).length} were competitive (margin ≤ 7 pts) and ${rows.filter((r) => r.within10 && !r.competitive).length} more were within 10 pts.`}
        footer={`Projected lean = the district's two-party share on the current lines, averaged over six statewide races 2018–2024, shown as the leading party's share. % vote = share of all votes cast, so the two parties need not add to 100%. Difference = ${TH_YEAR} two-party result − projected lean (the benchmark is two-party). Flipped = winner differs from the party holding the seat going into ${TH_YEAR} (the ${TH_PREV} winner, unless a special election changed it). Incumbent won = winner carries the "(I)" tag in the ${TH_YEAR} SOS file; incumbents who lost cannot be identified from that file. Source: fdga/contests.parquet and the FDP plan catalogue.`}
      >
        <FigureTools name={`${info.short.toLowerCase().replace(/ /g, '-')}-${TH_YEAR}-district-table`} title={`${info.label}: ${TH_YEAR} district results`} image={false} data={exportRows} />
        {chamber !== 'us_house' && (
          <div className="chart-toggle" role="group" aria-label="Rows shown">
            <span>Show:</span>
            <button type="button" className={!showAll ? 'is-active' : ''} aria-pressed={!showAll} onClick={() => setShowAll(false)}>
              Grouped as on the slide
            </button>
            <button type="button" className={showAll ? 'is-active' : ''} aria-pressed={showAll} onClick={() => setShowAll(true)}>
              All {rows.length} districts
            </button>
          </div>
        )}
        <div className="table-scroll">
          <table className="metric-table th-story-table">
            <Head showChange={showChange} />
            <tbody>
              {showAll ? (
                <Rows rows={rows} prefix={info.prefix} showChange={showChange} />
              ) : (
                <>
                  <tr className="th-group-row">
                    <th colSpan={9} scope="rowgroup">A. Originally projected as competitive ({groupA.length})</th>
                  </tr>
                  <Rows rows={groupA} prefix={info.prefix} showChange={showChange} />
                  <tr className="th-group-row">
                    <th colSpan={9} scope="rowgroup">
                      B. Not projected as competitive, but competitive or flipped in {TH_YEAR} ({groupB.length})
                    </th>
                  </tr>
                  <Rows rows={groupB} prefix={info.prefix} showChange={showChange} />
                </>
              )}
            </tbody>
          </table>
        </div>
        {rows.some((r) => r.specialNote) && (
          <p className="micro-note">{rows.filter((r) => r.specialNote).map((r) => `† ${info.prefix}${r.district}: ${r.specialNote}.`).join(' ')}</p>
        )}
      </Section>

      {slides.changed && changed.length > 0 && (
        <Section
          id={`th-changed-${chamber}`}
          code={slides.changed}
          kicker={`Slide ${slides.changed} · ${info.short} districts changed in 2023`}
          title={`${info.label}: districts redrawn in 2023 and their ${TH_YEAR} results`}
          lede={`${changed.length} districts changed between the 2021-23 lines and the 2024 lines (projected lean moved by at least 0.5 points or Black voting-age share by at least 1 point).`}
          footer="Change = 2021-23 lines vs 2024 remedial lines, both scored on the 2018-24 composite. Source: FDP plan catalogue and fdga/contests.parquet."
        >
          <FigureTools
            name={`${info.short.toLowerCase().replace(/ /g, '-')}-2023-changes-${TH_YEAR}`}
            title={`${info.label}: districts changed in 2023`}
            image={false}
            data={() => exportRows().filter((r) => r.changed_in_2023 !== 'No')}
          />
          <div className="table-scroll">
            <table className="metric-table th-story-table">
              <Head showChange />
              <tbody>
                <Rows rows={changed} prefix={info.prefix} showChange />
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </>
  );
}
