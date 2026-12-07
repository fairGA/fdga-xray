import React, { useMemo, useState } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { share, twoParty } from '../lib/tabular';
import {
  featureBounds,
  fmtInt,
  fmtLead,
  fmtPct,
  geometryToPath,
  leanColor,
  makeProjection,
  PARTY,
} from '../lib/data';

/**
 * Section A04 — the county map. Choropleth of the selected chamber's county-level
 * two-party share (or the multi-election composite when a chamber result is not
 * available), clickable to drill into precincts.
 */
export default function CountyMap({
  counties,
  countyVotes,
  chamberLabel,
  year,
  selectedCounty,
  onSelectCounty,
  onExplore,
}) {
  const [hover, setHover] = useState(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const feats = counties.features;

  // Aspect-fit the viewBox to the state's projected shape so the map fills the
  // frame instead of floating inside a fixed landscape box.
  const bounds = useMemo(() => featureBounds(feats), [feats]);
  const { W, H } = useMemo(() => {
    const [x0, y0, x1, y1] = bounds;
    const kx = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
    const aspect = (y1 - y0) / Math.max(1e-9, (x1 - x0) * kx); // projected height / width
    const w = 680;
    return { W: w, H: Math.round((w - 16) * aspect) + 16 };
  }, [bounds]);

  const project = useMemo(() => makeProjection(W - 16, H - 16, bounds), [W, H, bounds]);

  const shapes = useMemo(
    () =>
      feats.map((ft) => ({
        ft,
        d: geometryToPath(ft.geometry, (lon, lat) => {
          const [x, y] = project(lon, lat);
          return [x + 8, y + 8];
        }),
      })),
    [feats, project],
  );

  const rows = useMemo(() => {
    return feats
      .map((ft) => {
        const p = ft.properties;
        const vote = countyVotes ? countyVotes[p.name.toUpperCase()] : null;
        return {
          fips: p.fips,
          name: p.name,
          pctD: vote?.pctD ?? p.composite,
          votes: vote?.total ?? p.turnout,
          source: vote ? 'chamber' : 'composite',
          demVotes: vote?.d ?? p.demVotes,
        };
      })
      .filter((r) => r.pctD != null);
  }, [feats, countyVotes]);

  const byFips = useMemo(() => new Map(rows.map((r) => [r.fips, r])), [rows]);
  const ranked = useMemo(() => [...rows].sort((a, b) => b.pctD - a.pctD), [rows]);
  const usingChamber = rows.length > 0 && rows[0].source === 'chamber';
  const selected = selectedCounty ? byFips.get(selectedCounty) : null;

  return (
    <Section
      id="counties"
      kicker="County results"
      title={`Two-party vote share by county${usingChamber ? `, ${chamberLabel} ${year}` : ", 2018–2024 composite"}`}
      lede={
        usingChamber
          ? `County-level two-party vote share by party for ${chamberLabel} races in ${year}. A county's colour does not decide which party wins its seats — district lines do — so read this alongside the district sections.`
          : 'County lean from the 2018–2024 composite (no chamber county result for this year).'
      }
      footer="Source: fdga/facts.parquet aggregated by county; fallback lean is the VTD composite. Click a county to open its precincts."
      aside={
        <>
          <div className="aside-block">
            <h3 className="aside-title">Highest Democratic share</h3>
            <ul className="rank-list">
              {ranked.slice(0, 5).map((r) => (
                <li key={r.fips}>
                  <button type="button" onClick={() => onSelectCounty(r.fips)}>
                    <span className="rank-name">{r.name}</span>
                    <span className="rank-bar">
                      <i style={{ width: `${Math.round(r.pctD * 100)}%`, background: PARTY.D }} />
                    </span>
                    <span className="rank-val">{fmtPct(r.pctD)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="aside-block">
            <h3 className="aside-title">Highest Republican share</h3>
            <ul className="rank-list">
              {ranked.slice(-5).reverse().map((r) => (
                <li key={r.fips}>
                  <button type="button" onClick={() => onSelectCounty(r.fips)}>
                    <span className="rank-name">{r.name}</span>
                    <span className="rank-bar">
                      <i style={{ width: `${Math.round((1 - r.pctD) * 100)}%`, background: PARTY.R }} />
                    </span>
                    <span className="rank-val">{fmtPct(1 - r.pctD)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      }
    >
      <figure className="chart map-figure">
        <FigureTools
          name={`county-map-${chamberLabel}-${year}`}
          title={usingChamber ? `${chamberLabel} ${year}: county result` : 'County lean, 2018-2024 composite'}
          subtitle="Two-party vote share by party, by county"
          background="#f7f6fb"
          data={() =>
            ranked.map((r) => {
              const vote = countyVotes ? countyVotes[r.name.toUpperCase()] : null;
              return {
                county: r.name,
                fips: r.fips,
                measure: usingChamber ? `${chamberLabel} ${year}` : '2018-2024 composite lean',
                dem_share_shown: share(r.pctD),
                votes_d: vote?.d ?? null,
                votes_r: vote?.r ?? null,
                votes_other: vote?.other ?? null,
                votes_total: r.votes ?? null,
                rep_share_shown: share(r.pctD == null ? null : 1 - r.pctD),
                dem_two_party: vote ? twoParty(vote.d || 0, vote.r || 0) : null,
                rep_two_party: vote ? twoParty(vote.r || 0, vote.d || 0) : null,
              };
            })
          }
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="county-map"
          role="img"
          aria-label={`County choropleth of two-party vote share by party, ${usingChamber ? `${chamberLabel} ${year}` : '2018-2024 composite'}`}
        >
          {shapes.map(({ ft, d }) => {
            const row = byFips.get(ft.properties.fips);
            const isSel = selectedCounty === ft.properties.fips;
            return (
              <path
                key={ft.properties.fips}
                d={d}
                fill={leanColor(row?.pctD ?? null)}
                className={`county ${isSel ? 'is-selected' : ''}`}
                tabIndex={0}
                role="button"
                aria-label={`${ft.properties.name} County: ${row ? fmtLead(row.pctD) : 'no data'}`}
                onMouseMove={(e) => {
                  setHover(row || null);
                  const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
                  setPos({ x: e.clientX - box.left, y: e.clientY - box.top });
                }}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(row || null)}
                onBlur={() => setHover(null)}
                onClick={() => onSelectCounty(ft.properties.fips)}
              />
            );
          })}
        </svg>

        {hover && (
          <div className="map-tooltip" style={{ left: pos.x + 12, top: pos.y + 12 }} role="status">
            <strong>{hover.name} County</strong>
            <span>D {fmtPct(hover.pctD)} · R {fmtPct(1 - hover.pctD)}</span>
            <span>{fmtInt(hover.votes)} votes</span>
            <em>{hover.source === 'chamber' ? `${chamberLabel} ${year}` : 'composite lean'}</em>
          </div>
        )}

        <div className="map-legend" aria-hidden="true">
          <span>R 75%</span>
          <i className="legend-ramp" />
          <span>75% D</span>
        </div>

        {selected && (
          <div className="map-selected">
            <strong>{selected.name} County</strong>
            <span>
              D {fmtPct(selected.pctD)} · R {fmtPct(1 - selected.pctD)}
              {selected.source === 'chamber' && countyVotes?.[selected.name.toUpperCase()]
                ? ` · ${fmtInt(countyVotes[selected.name.toUpperCase()].d)} D / ${fmtInt(countyVotes[selected.name.toUpperCase()].r)} R votes`
                : ''}
            </span>
            <button type="button" className="primary-button" onClick={onExplore}>
              Open {selected.name} precincts →
            </button>
          </div>
        )}
      </figure>
    </Section>
  );
}
