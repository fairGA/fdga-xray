import React, { useMemo } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { fmtCompact, fmtInt, fmtPct } from '../lib/data';
import { share } from '../lib/tabular';

/** Competitive = margin of 7 points or less (winner at or under 53.5%). */
const CLOSE_MARGIN = 0.07;
const isIncumbent = (name) => /\(I\)/.test(name || '');

const KINDS = [
  { key: 'uncontested', label: 'Uncontested (one candidate)', color: '#b9b3cc' },
  { key: 'safe', label: 'Contested (margin over 7 pts)', color: '#8b6fc4' },
  { key: 'close', label: 'Close / competitive (margin 7 pts or less)', color: '#3d1f73' },
];

function bucket(c) {
  if (c.uncontested) return 'uncontested';
  return c.marginShare != null && c.marginShare <= CLOSE_MARGIN ? 'close' : 'safe';
}

/**
 * Section B02: chamber-independent view of voter choice. The General Assembly
 * as a whole (House + Senate) over time, and, for one year, how many votes were
 * cast in races where the outcome was never in doubt.
 */
export default function BallotChoice({ contests, statewide, year, code }) {
  const assembly = useMemo(() => {
    const house = contests?.state_house || {};
    const senate = contests?.state_senate || {};
    const years = Object.keys(house).filter((y) => senate[y]).map(Number).sort((a, b) => a - b);
    return years.map((y) => {
      const list = [...(house[String(y)] || []), ...(senate[String(y)] || [])];
      const contested = list.filter((c) => !c.uncontested).length;
      const close = list.filter((c) => bucket(c) === 'close').length;
      const tagged = list.some((c) => isIncumbent(c.winnerName));
      const incWon = tagged ? list.filter((c) => isIncumbent(c.winnerName)).length : null;
      return { year: y, total: list.length, contested, close, uncontested: list.length - contested, incWon, newMembers: tagged ? list.length - incWon : null };
    });
  }, [contests]);

  const votes = useMemo(() => {
    const out = [];
    const sw = (statewide || []).filter((r) => r.year === year && r.type === 'general');
    for (const off of ['governor', 'us_senate', 'president']) {
      const r = sw.find((x) => x.office === off);
      if (!r) continue;
      const label = { governor: 'Governor', us_senate: 'US Senate', president: 'President' }[off];
      const close = Math.abs((r.pctD || 0) - (r.pctR || 0)) <= CLOSE_MARGIN;
      out.push({ race: label, statewide: true, total: r.total, uncontested: 0, safe: close ? 0 : r.total, close: close ? r.total : 0 });
    }
    for (const [key, label] of [['us_house', 'US House'], ['state_senate', 'State Senate'], ['state_house', 'State House']]) {
      const list = contests?.[key]?.[String(year)] || [];
      if (!list.length) continue;
      const row = { race: label, statewide: false, total: 0, uncontested: 0, safe: 0, close: 0, races: list.length, racesUncontested: 0 };
      for (const c of list) {
        const v = c.total || 0;
        row.total += v;
        row[bucket(c)] += v;
        if (c.uncontested) row.racesUncontested += 1;
      }
      out.push(row);
    }
    return out;
  }, [contests, statewide, year]);

  const sel = assembly.find((a) => a.year === year) || assembly[assembly.length - 1];
  const top = votes.find((v) => v.race === 'Governor') || votes.find((v) => v.statewide) || null;
  const sh = votes.find((v) => v.race === 'State House');
  const dropoff = top && sh ? top.total - sh.total : null;
  const legis = votes.filter((v) => v.race === 'State Senate' || v.race === 'State House');
  const legisTotal = legis.reduce((s, v) => s + v.total, 0);
  const legisShare = (k) => (legisTotal ? legis.reduce((s, v) => s + v[k], 0) / legisTotal : null);

  if (!sel) return null;

  // ---- assembly chart layout
  const W = 1160;
  const H = 510;
  const M = { top: 32, right: 20, bottom: 82, left: 92 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const slot = pw / assembly.length;
  const bw = Math.min(56, slot * 0.7);
  const maxV = Math.max(...assembly.map((a) => a.total));
  const ay = (v) => M.top + ph - (v / maxV) * ph;

  // ---- votes chart layout
  const VW = 1160;
  const VH = 480;
  const VM = { top: 32, right: 20, bottom: 52, left: 110 };
  const vpw = VW - VM.left - VM.right;
  const vph = VH - VM.top - VM.bottom;
  const vmax = Math.max(1, ...votes.map((v) => v.total));
  const vy = (v) => VM.top + vph - (v / vmax) * vph;
  const vslot = vpw / Math.max(1, votes.length);
  const vbw = Math.min(90, vslot * 0.6);

  return (
    <Section
      id="ballot-choice"
      code={code}
      kicker={`General Assembly · ${sel.year}`}
      title={`General Assembly ${sel.year}: uncontested, contested and close races`}
      lede={`${sel.uncontested} of ${sel.total} General Assembly seats were uncontested in ${sel.year}, ${sel.contested - sel.close} contested and ${sel.close} close (competitive). ${legisTotal ? `${fmtPct(legisShare('uncontested'), 0)} of the votes cast for the legislature in ${year} went to races with one candidate, and ${fmtPct(legisShare('close'), 0)} to close races. ` : ''}${dropoff != null && dropoff > 0 ? `${fmtCompact(dropoff)} fewer votes were cast for State House than for ${top.race} (${fmtPct(dropoff / top.total, 0)}).` : ''}${sel.incWon != null ? ` Incumbents won ${sel.incWon} seats; ${sel.newMembers} winners were not incumbents.` : ''}`}
      footer="House and Senate combined; 2002 House used multi-member districts. Three race types: uncontested (one candidate), contested (two or more candidates, margin over 7 points) and close or competitive (margin of 7 points or less). Incumbent counts come from the '(I)' tag on winners in the 2026 SOS file, which earlier years do not carry, and cannot count incumbents who lost. Statewide races are classed by their statewide margin."
    >
      <figure className="chart">
        <FigureTools
          name="general-assembly-contested-competitive"
          title="Georgia General Assembly: uncontested, contested and close races, every cycle"
          subtitle="House + Senate seats; close (competitive) = margin 7 points or less"
          data={() =>
            assembly.map((a) => ({
              year: a.year,
              seats: a.total,
              uncontested: a.uncontested,
              contested_not_close: a.contested - a.close,
              close_competitive: a.close,
              uncontested_share: share(a.uncontested / a.total),
              contested_not_close_share: share((a.contested - a.close) / a.total),
              close_competitive_share: share(a.close / a.total),
              incumbents_won: a.incWon,
              non_incumbent_winners: a.newMembers,
            }))
          }
        />
        <figcaption>Every House and Senate seat, by race type</figcaption>
        <div className="chart-scroll">
          <svg className="slide-type" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="General Assembly contested and competitive race counts by cycle">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <line x1={M.left} x2={W - M.right} y1={ay(t * maxV)} y2={ay(t * maxV)} className="gridline" />
                <text x={M.left - 8} y={ay(t * maxV) + 4} textAnchor="end" className="axis-label">{Math.round(t * maxV)}</text>
              </g>
            ))}
            <text transform={`translate(24 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">Seats</text>
            <text x={M.left - 8} y={H - 16} textAnchor="end" className="axis-label">close</text>
            {assembly.map((a, i) => {
              const x = M.left + slot * i + slot / 2;
              return (
                <g key={a.year} opacity={a.year === sel.year ? 1 : 0.8}>
                  <title>{`${a.year}: ${a.uncontested} uncontested, ${a.contested - a.close} contested, ${a.close} close, of ${a.total}`}</title>
                  {(() => {
                    const counts = { uncontested: a.uncontested, safe: a.contested - a.close, close: a.close };
                    let acc = 0;
                    return [...KINDS].reverse().map((k) => {
                      const v = counts[k.key];
                      const y0 = ay(acc);
                      acc += v;
                      const h = y0 - ay(acc);
                      return (
                        <g key={k.key}>
                          <rect x={x - bw / 2} y={ay(acc)} width={bw} height={h} fill={k.color} />
                          {k.key !== 'close' && h >= 24 && (
                            <text x={x} y={ay(acc) + h / 2 + 6} textAnchor="middle" className="bar-value" style={{ fill: k.key === 'uncontested' ? '#1c1a2b' : '#ffffff' }}>{v}</text>
                          )}
                        </g>
                      );
                    });
                  })()}
                  <text x={x} y={H - 48} textAnchor="middle" className={`axis-label ${a.year === sel.year ? 'is-current' : ''}`}>{a.year}</text>
                  <text x={x} y={H - 16} textAnchor="middle" className="bar-value" style={{ fill: KINDS[2].color }}>{a.close}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="legend is-blocks">
          {KINDS.map((k) => (
            <span key={k.key} className="legend-item"><i style={{ background: k.color }} /> {k.label}</span>
          ))}
        </div>
      </figure>

      {votes.length > 0 && (
        <figure className="chart">
          <FigureTools
            name={`votes-by-race-type-${year}`}
            title={`Votes cast in ${year}, by office and race type`}
            subtitle="Total votes cast; legislative and congressional votes split by race type"
            data={() =>
              votes.map((v) => ({
                year,
                race: v.race,
                votes_total: v.total,
                votes_uncontested: v.uncontested,
                votes_not_competitive: v.safe,
                votes_competitive: v.close,
                races: v.races ?? 1,
                races_uncontested: v.racesUncontested ?? 0,
                dropoff_vs_top_of_ticket: top ? top.total - v.total : null,
              }))
            }
          />
          <figcaption>Each bar is one office; the shading shows how many of its votes went to uncontested, contested and close races</figcaption>
          <div className="chart-scroll">
            <svg className="slide-type" viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={`Votes cast by office in ${year}, split by race competitiveness`}>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <g key={t}>
                  <line x1={VM.left} x2={VW - VM.right} y1={vy(t * vmax)} y2={vy(t * vmax)} className="gridline" />
                  <text x={VM.left - 8} y={vy(t * vmax) + 4} textAnchor="end" className="axis-label">{fmtCompact(t * vmax)}</text>
                </g>
              ))}
              <text transform={`translate(24 ${VM.top + vph / 2}) rotate(-90)`} textAnchor="middle" className="axis-title">Votes cast</text>
              {votes.map((v, i) => {
                const x = VM.left + vslot * i + (vslot - vbw) / 2;
                let acc = 0;
                return (
                  <g key={v.race}>
                    <title>{`${v.race}: ${fmtInt(v.total)} votes · ${fmtInt(v.uncontested)} uncontested · ${fmtInt(v.safe)} contested · ${fmtInt(v.close)} close`}</title>
                    {KINDS.map((k) => {
                      const val = v[k.key];
                      const y0 = vy(acc);
                      acc += val;
                      return <rect key={k.key} x={x} y={vy(acc)} width={vbw} height={Math.max(0, y0 - vy(acc))} fill={k.color} />;
                    })}
                    <text x={x + vbw / 2} y={vy(v.total) - 6} textAnchor="middle" className="bar-value">{fmtCompact(v.total)}</text>
                    <text x={x + vbw / 2} y={VH - 22} textAnchor="middle" className="axis-label">{v.race}</text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="legend is-blocks">
            {KINDS.map((k) => (
              <span key={k.key} className="legend-item"><i style={{ background: k.color }} /> {k.label}</span>
            ))}
          </div>
        </figure>
      )}
    </Section>
  );
}
