import React, { useMemo } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { fmtCompact, fmtInt, fmtPct } from '../lib/data';
import { share } from '../lib/tabular';

/** Competitive = margin of 7 points or less (winner at or under 53.5%). */
const CLOSE_MARGIN = 0.07;
const isIncumbent = (name) => /\(I\)/.test(name || '');

const KINDS = [
  { key: 'uncontested', label: 'Uncontested races', color: '#b9b3cc' },
  { key: 'safe', label: 'Contested, not competitive', color: '#8b6fc4' },
  { key: 'close', label: 'Competitive (margin 7 pts or less)', color: '#3d1f73' },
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
  const H = 360;
  const M = { top: 28, right: 20, bottom: 46, left: 56 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;
  const slot = pw / assembly.length;
  const bw = Math.min(22, slot * 0.34);
  const maxV = Math.max(...assembly.map((a) => a.total));
  const ay = (v) => M.top + ph - (v / maxV) * ph;

  // ---- votes chart layout
  const VW = 1160;
  const VH = 380;
  const VM = { top: 28, right: 20, bottom: 46, left: 70 };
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
      title={`General Assembly ${sel.year}: uncontested, contested and competitive races`}
      lede={`${sel.uncontested} of ${sel.total} General Assembly seats were uncontested in ${sel.year}; ${sel.close} were competitive. ${legisTotal ? `${fmtPct(legisShare('uncontested'), 0)} of the votes cast for the legislature in ${year} went to races with one candidate, and ${fmtPct(legisShare('close'), 0)} to competitive races. ` : ''}${dropoff != null && dropoff > 0 ? `${fmtCompact(dropoff)} fewer votes were cast for State House than for ${top.race} (${fmtPct(dropoff / top.total, 0)}).` : ''}${sel.incWon != null ? ` Incumbents won ${sel.incWon} seats; ${sel.newMembers} winners were not incumbents.` : ''}`}
      footer="House and Senate combined; 2002 House used multi-member districts. Competitive = margin of 7 points or less. Incumbent counts come from the '(I)' tag on winners in the 2026 SOS file, which earlier years do not carry, and cannot count incumbents who lost. Statewide races are classed by their statewide margin."
    >
      <figure className="chart">
        <FigureTools
          name="general-assembly-contested-competitive"
          title="Georgia General Assembly: contested and competitive races, every cycle"
          subtitle="House + Senate seats; competitive = margin 7 points or less"
          data={() =>
            assembly.map((a) => ({
              year: a.year,
              seats: a.total,
              contested: a.contested,
              competitive: a.close,
              uncontested: a.uncontested,
              contested_share: share(a.contested / a.total),
              competitive_share: share(a.close / a.total),
              incumbents_won: a.incWon,
              non_incumbent_winners: a.newMembers,
            }))
          }
        />
        <figcaption>Contested races (light) and competitive races (dark) out of all House and Senate seats</figcaption>
        <div className="chart-scroll">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="General Assembly contested and competitive race counts by cycle">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <line x1={M.left} x2={W - M.right} y1={ay(t * maxV)} y2={ay(t * maxV)} className="gridline" />
                <text x={M.left - 8} y={ay(t * maxV) + 4} textAnchor="end" className="axis-label">{Math.round(t * maxV)}</text>
              </g>
            ))}
            {assembly.map((a, i) => {
              const x = M.left + slot * i + slot / 2;
              return (
                <g key={a.year} opacity={a.year === sel.year ? 1 : 0.75}>
                  <title>{`${a.year}: ${a.contested} contested, ${a.close} competitive, of ${a.total}`}</title>
                  <rect x={x - bw - 1} y={ay(a.contested)} width={bw} height={ay(0) - ay(a.contested)} fill="#e2b33c" />
                  <rect x={x + 1} y={ay(a.close)} width={bw} height={ay(0) - ay(a.close)} fill="#5c9a3a" />
                  <text x={x - bw / 2 - 1} y={ay(a.contested) - 4} textAnchor="middle" className="bar-value">{a.contested}</text>
                  <text x={x + bw / 2 + 1} y={ay(a.close) - 4} textAnchor="middle" className="bar-value">{a.close}</text>
                  <text x={x} y={H - 22} textAnchor="middle" className={`axis-label ${a.year === sel.year ? 'is-current' : ''}`}>{a.year}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="legend">
          <span className="legend-item"><i style={{ background: '#e2b33c' }} /> Contested (2+ candidates in November)</span>
          <span className="legend-item"><i style={{ background: '#5c9a3a' }} /> Competitive (margin 7 pts or less)</span>
        </div>
      </figure>

      {votes.length > 0 && (
        <figure className="chart">
          <FigureTools
            name={`votes-by-race-type-${year}`}
            title={`Votes cast in ${year}, by office and how competitive the race was`}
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
          <figcaption>Each bar is one office; the shading shows how many of its votes went to uncontested, non-competitive and competitive races</figcaption>
          <div className="chart-scroll">
            <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={`Votes cast by office in ${year}, split by race competitiveness`}>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <g key={t}>
                  <line x1={VM.left} x2={VW - VM.right} y1={vy(t * vmax)} y2={vy(t * vmax)} className="gridline" />
                  <text x={VM.left - 8} y={vy(t * vmax) + 4} textAnchor="end" className="axis-label">{fmtCompact(t * vmax)}</text>
                </g>
              ))}
              {votes.map((v, i) => {
                const x = VM.left + vslot * i + (vslot - vbw) / 2;
                let acc = 0;
                return (
                  <g key={v.race}>
                    <title>{`${v.race}: ${fmtInt(v.total)} votes · ${fmtInt(v.uncontested)} uncontested · ${fmtInt(v.safe)} not competitive · ${fmtInt(v.close)} competitive`}</title>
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
          <div className="legend">
            {KINDS.map((k) => (
              <span key={k.key} className="legend-item"><i style={{ background: k.color }} /> {k.label}</span>
            ))}
          </div>
        </figure>
      )}
    </Section>
  );
}
