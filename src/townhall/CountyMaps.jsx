import React, { useMemo, useState } from 'react';
import Section from '../components/Section';
import FigureTools from '../components/FigureTools';
import { featureBounds, fmtInt, fmtPct, geometryToPath, makeProjection } from '../lib/data';
import { share } from '../lib/tabular';
import { countyShares, countyShiftSummary, marginLabel, TH_PREV, TH_YEAR } from '../lib/townhall';

/**
 * Explorer-style result palette: purple for competitive counties (either party
 * within 46.5–53.5%), then three shades per party as the lead widens.
 */
const RESULT_BINS = [
  { min: 0.7, color: '#1f4bae', label: 'D 70%+' },
  { min: 0.6, color: '#5b7fd0', label: 'D 60–70%' },
  { min: 0.535, color: '#a9bde9', label: 'D 53.5–60%' },
  { min: 0.465, color: '#8e5bb5', label: 'Competitive (46.5–53.5%)' },
  { min: 0.4, color: '#f0a7ab', label: 'R 53.5–60%' },
  { min: 0.3, color: '#e2575f', label: 'R 60–70%' },
  { min: -1, color: '#b3121d', label: 'R 70%+' },
];

/** Shift palette, in two-party margin points: blue toward D, red toward R. */
const SHIFT_BINS = [
  { min: 20, color: '#1f4bae', label: '20+ toward D' },
  { min: 10, color: '#5b7fd0', label: '10–20 toward D' },
  { min: 5, color: '#a9bde9', label: '5–10 toward D' },
  { min: 0.0001, color: '#dfe6f6', label: '0–5 toward D' },
  { min: -5, color: '#f7dcdd', label: '0–5 toward R' },
  { min: -10, color: '#f0a7ab', label: '5–10 toward R' },
  { min: -20, color: '#e2575f', label: '10–20 toward R' },
  { min: -1000, color: '#b3121d', label: '20+ toward R' },
];

const binOf = (bins, v) => (v == null ? null : bins.find((b) => v >= b.min) || bins[bins.length - 1]);

/** The three maps the slide asks for. */
const RACES = [
  { key: 'senate', office: 'us_senate', label: `U.S. Senate ${TH_YEAR}` },
  { key: 'governor', office: 'governor', label: `Governor ${TH_YEAR}` },
  { key: 'average', office: ['us_senate', 'governor'], label: `Average of U.S. Senate and Governor ${TH_YEAR}` },
];

/**
 * One small county choropleth.
 * @param {object} props
 * @param {Array<object>} props.features county GeoJSON features
 * @param {(name:string)=>number|null} props.valueOf value for a county (upper-case name)
 * @param {(v:number|null)=>string} props.colorOf fill for a value
 * @param {(name:string, v:number|null)=>string} props.tip hover text
 * @param {string} props.label accessible label
 */
function MiniMap({ features, valueOf, colorOf, tip, label }) {
  const [hover, setHover] = useState(null);
  const bounds = useMemo(() => featureBounds(features), [features]);
  const W = 360;
  const H = useMemo(() => {
    const [x0, y0, x1, y1] = bounds;
    const kx = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    return Math.round((W - 8) * ((y1 - y0) / Math.max(1e-9, (x1 - x0) * kx))) + 8;
  }, [bounds]);
  const project = useMemo(() => makeProjection(W - 8, H - 8, bounds), [H, bounds]);
  const shapes = useMemo(
    () =>
      features.map((ft) => ({
        name: ft.properties.name,
        d: geometryToPath(ft.geometry, (lon, lat) => {
          const [x, y] = project(lon, lat);
          return [x + 4, y + 4];
        }),
      })),
    [features, project],
  );
  return (
    <div className="th-map">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {shapes.map((s) => {
          const v = valueOf(s.name.toUpperCase());
          return (
            <path
              key={s.name}
              d={s.d}
              fill={colorOf(v)}
              stroke="#ffffff"
              strokeWidth="0.5"
              onMouseEnter={() => setHover(tip(s.name, v))}
              onMouseLeave={() => setHover(null)}
            >
              <title>{tip(s.name, v)}</title>
            </path>
          );
        })}
      </svg>
      <p className="micro-note th-map-tip">{hover || 'Hover a county for its value'}</p>
    </div>
  );
}

/**
 * Legend for a binned palette.
 * @param {{bins:Array<{color:string,label:string}>}} props
 */
function BinLegend({ bins }) {
  return (
    <div className="legend is-blocks">
      {bins.map((b) => (
        <span key={b.label} className="legend-item">
          <i style={{ background: b.color }} /> {b.label}
        </span>
      ))}
    </div>
  );
}

/**
 * Slides 8–9: county results for the 2026 U.S. Senate race, the Governor's race
 * and the average of the two, in the Explorer colour scheme (purple =
 * competitive), plus each county's shift from the 2024 presidential vote.
 */
export default function CountyMaps({ counties, countyVotes }) {
  const features = counties.features;
  const base = useMemo(() => countyShares(countyVotes, 'president', TH_PREV), [countyVotes]);
  const races = useMemo(
    () =>
      RACES.map((r) => {
        const shares = countyShares(countyVotes, r.office, TH_YEAR);
        const shift = countyShiftSummary(base, shares);
        const vals = [...shares.values()];
        return {
          ...r,
          shares,
          shift,
          shiftBy: new Map(shift.rows.map((x) => [x.name, x.shift])),
          competitive: vals.filter((v) => Math.abs(v.pctD - 0.5) <= 0.035).length,
          leadD: vals.filter((v) => v.pctD > 0.535).length,
          leadR: vals.filter((v) => v.pctD < 0.465).length,
        };
      }),
    [countyVotes, base],
  );

  const exportRows = () =>
    features.map((ft) => {
      const name = ft.properties.name.toUpperCase();
      const row = { county: ft.properties.name };
      const pres = base.get(name);
      row[`pres_${TH_PREV}_dem_share_of_votes`] = share(pres?.pctDAll ?? null);
      row[`pres_${TH_PREV}_rep_share_of_votes`] = share(pres?.pctRAll ?? null);
      for (const r of races) {
        const v = r.shares.get(name);
        row[`${r.key}_${TH_YEAR}_dem_share_of_votes`] = share(v?.pctDAll ?? null);
        row[`${r.key}_${TH_YEAR}_rep_share_of_votes`] = share(v?.pctRAll ?? null);
        row[`${r.key}_${TH_YEAR}_margin_shift_pts_vs_pres_${TH_PREV}`] =
          r.shiftBy.has(name) ? Math.round(r.shiftBy.get(name) * 1000) / 10 : null;
      }
      return row;
    });

  /** Rows behind one result map. */
  const resultRows = (r) => () =>
    features.map((ft) => ({
      county: ft.properties.name,
      race: r.label,
      dem_share_of_votes: share(r.shares.get(ft.properties.name.toUpperCase())?.pctDAll ?? null),
      rep_share_of_votes: share(r.shares.get(ft.properties.name.toUpperCase())?.pctRAll ?? null),
    }));

  /** Rows behind one shift map. */
  const shiftRows = (r) => () =>
    features.map((ft) => {
      const name = ft.properties.name.toUpperCase();
      const shift = r.shiftBy.get(name);
      return {
        county: ft.properties.name,
        race: r.label,
        [`pres_${TH_PREV}_dem_share_of_votes`]: share(base.get(name)?.pctDAll ?? null),
        [`pres_${TH_PREV}_rep_share_of_votes`]: share(base.get(name)?.pctRAll ?? null),
        dem_share_of_votes: share(r.shares.get(name)?.pctDAll ?? null),
        rep_share_of_votes: share(r.shares.get(name)?.pctRAll ?? null),
        [`margin_shift_pts_vs_pres_${TH_PREV}_positive_is_toward_d`]: shift == null ? null : Math.round(shift * 1000) / 10,
      };
    });

  return (
    <Section
      id="th-county-maps"
      code="S8–9"
      kicker={`Slides 8–9 · County results ${TH_YEAR}`}
      title={`County results: U.S. Senate, Governor and their average, ${TH_YEAR}`}
      lede={`Share of all votes cast by county. Purple marks competitive counties (neither party above 53.5%). The second row shows each county's change in margin from the ${TH_PREV} presidential vote.`}
      footer={`Source: fdga/facts.parquet county totals (${TH_YEAR} results as of 11/20/2026, Redistricting Data Hub). Margin = D share − R share of all votes cast (third-party votes count in the total); shift = ${TH_YEAR} margin − ${TH_PREV} presidential margin, in points. Average map = mean of the two races' county shares.`}
    >
      <div className="chart" data-export-scope>
        <FigureTools
          name={`county-results-${TH_YEAR}`}
          title={`County results ${TH_YEAR}: U.S. Senate, Governor, average`}
          image={false}
          inline
          label="Data for all three maps:"
          data={exportRows}
        />
        <div className="th-grid-3">
          {races.map((r) => (
            <figure className="chart" key={r.key}>
              <h4 className="th-map-title">{r.label}</h4>
              <FigureTools
                name={`county-results-${TH_YEAR}-${r.key}`}
                title={`County results: ${r.label}`}
                subtitle="Share of all votes cast by county; purple = competitive (46.5–53.5%)"
                data={resultRows(r)}
                inline
              />
              <MiniMap
                features={features}
                valueOf={(name) => r.shares.get(name)?.pctD ?? null}
                colorOf={(v) => binOf(RESULT_BINS, v)?.color || '#e4e1ec'}
                tip={(name, v) => {
                  const c = r.shares.get(name.toUpperCase());
                  return `${name} County · ${r.label}: ${c ? `D ${fmtPct(c.pctDAll)} · R ${fmtPct(c.pctRAll)} (${marginLabel(v)})` : 'no data'}`;
                }}
                label={`County map of ${r.label}, share of all votes cast`}
              />
              <p className="micro-note">
                {r.leadD} counties D above 53.5% · {r.competitive} competitive · {r.leadR} counties R above 53.5%
              </p>
            </figure>
          ))}
        </div>
        <BinLegend bins={RESULT_BINS} />
      </div>

      <div className="chart" data-export-scope>
        <FigureTools
          name={`county-shift-${TH_PREV}-${TH_YEAR}`}
          title={`County shift from the ${TH_PREV} presidential vote`}
          image={false}
          inline
          label="Data for all three maps:"
          data={exportRows}
        />
        <div className="th-grid-3">
          {races.map((r) => (
            <figure className="chart" key={r.key}>
              <h4 className="th-map-title">{TH_PREV} President → {r.label}</h4>
              <FigureTools
                name={`county-shift-${TH_PREV}-${TH_YEAR}-${r.key}`}
                title={`County shift: ${TH_PREV} President to ${r.label}`}
                subtitle="Change in margin, points; blue = toward D, red = toward R"
                data={shiftRows(r)}
                inline
              />
              <MiniMap
                features={features}
                valueOf={(name) => (r.shiftBy.has(name) ? r.shiftBy.get(name) * 100 : null)}
                colorOf={(v) => binOf(SHIFT_BINS, v)?.color || '#e4e1ec'}
                tip={(name, v) =>
                  `${name} County: ${v == null ? 'no data' : `${Math.abs(v).toFixed(1)} margin pts toward ${v >= 0 ? 'D' : 'R'}`}`
                }
                label={`County map of the margin shift from ${TH_PREV} President to ${r.label}`}
              />
              <p className="micro-note">
                {r.shift.toD} counties shifted toward D, {r.shift.toR} toward R. Average shift (unweighted):{' '}
                <strong>{Math.abs(r.shift.meanShift * 100).toFixed(1)} margin pts toward {r.shift.meanShift >= 0 ? 'D' : 'R'}</strong>;
                vote-weighted: {Math.abs(r.shift.weightedShift * 100).toFixed(1)} pts toward {r.shift.weightedShift >= 0 ? 'D' : 'R'}.
              </p>
            </figure>
          ))}
        </div>
        <BinLegend bins={SHIFT_BINS} />
      </div>
      <p className="micro-note">
        Counties with results: {fmtInt(races[0].shares.size)}. The {TH_YEAR} county totals carry no third-party votes, so the two parties'
        shares add to 100% for {TH_YEAR}.
      </p>
    </Section>
  );
}
