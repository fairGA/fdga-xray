import React, { useMemo, useState } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { Hemicycle } from './SeatMix';
import { fmtLead, fmtPct, leanTick, PARTY } from '../lib/data';
import { districtPrefix, share, twoParty } from '../lib/tabular';

const CURRENT_LINES_FROM = 2024;
const COMPOSITE_YEARS = [2018, 2024];
const cleanName = (name) => (name || '').replace(/\s*\((I|Rep|Dem|Lib|Ind|Grn)\)/g, '').trim();
const partyName = (p) => (p === 'D' ? 'Democrats' : p === 'R' ? 'Republicans' : 'neither party');
const pts = (v) => `${(Math.abs(v) * 100).toFixed(1)} pts`;

/** Mean Democratic two-party share of the statewide general races in a span of years. */
function statewideMean(statewide, from, to) {
  const rows = (statewide || []).filter((r) => r.type === 'general' && r.year >= from && r.year <= to && r.d + r.r > 0);
  if (!rows.length) return null;
  return rows.reduce((s, r) => s + r.d / (r.d + r.r), 0) / rows.length;
}

/* ---------------------------------------------------------------- district grid
 * Same visual language as the county grid (A03): one square per district, the
 * label and a signed value printed in party colour, the tint deepening with the
 * margin, and a dark outline on every seat that changes hands. */
const PAPER = [247, 245, 251];
const DEM = [31, 75, 174];
const REP = [219, 22, 35];
const tint = (target, k) => {
  const c = PAPER.map((p, i) => Math.round(p + (target[i] - p) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};
const marginFill = (dShare) => {
  const m = dShare - 0.5;
  const t = Math.min(1, Math.abs(m) / 0.25);
  return tint(m > 0 ? DEM : REP, 0.1 + 0.45 * t);
};
const marginText = (dShare) => {
  const m = (dShare - 0.5) * 2 * 100; // margin in points
  return m >= 0 ? `D+${m.toFixed(0)}` : `R+${Math.abs(m).toFixed(0)}`;
};

function DistrictGrid({ rows, dc, year, chamber, chamberLabel }) {
  const [view, setView] = useState('mirror');
  const [sort, setSort] = useState('district');
  const [hover, setHover] = useState(null);
  const value = (r) => (view === 'mirror' ? r.mirror : r.est);
  const party = (r) => (view === 'mirror' ? r.mirrorParty : r.winnerParty);
  const cells = useMemo(() => {
    const list = [...rows];
    if (sort === 'margin') list.sort((a, b) => a.est - b.est);
    return list;
  }, [rows, sort]);
  const n = rows.length;
  const COLS = n > 100 ? 15 : n > 30 ? 8 : 7;
  const W = 1160;
  const GAP = 5;
  const cw = (W - 28 - GAP * (COLS - 1)) / COLS;
  const CH = n > 100 ? 44 : 56;
  const nRows = Math.ceil(n / COLS);
  const H = 14 + nRows * (CH + GAP) + 10;
  const flips = rows.filter((r) => r.winnerParty !== r.mirrorParty).length;
  const seatsD = rows.filter((r) => party(r) === 'D').length;

  return (
    <figure className="chart">
      <FigureTools
        name={`district-grid-${view}-${chamber}-${year}`}
        title={`${chamberLabel}: every district, ${view === 'mirror' ? 'swing reversed' : `${year} result`}`}
        subtitle="One square per district; tint = margin; dark outline = seat changes party when the swing is reversed"
        data={() =>
          cells.map((r) => ({
            district: `${dc} ${r.district}`,
            winner: r.winnerName,
            winner_party: r.winnerParty,
            uncontested: r.uncontested,
            dem_two_party_result_or_estimate: share(r.est),
            mirror_dem_two_party: share(r.mirror),
            mirror_winner_party: r.mirrorParty,
            changes_hands: r.winnerParty !== r.mirrorParty,
          }))
        }
      />
      <figcaption>
        {view === 'mirror'
          ? `Swing reversed: ${seatsD} D · ${n - seatsD} R. Outlined: ${flips === 1 ? 'the 1 seat that changes' : `the ${flips} seats that change`} party.`
          : `${year} actual: ${seatsD} D · ${n - seatsD} R. Outlined: ${flips === 1 ? 'the 1 seat' : `the ${flips} seats`} a reversed swing would flip.`}
      </figcaption>
      <div className="chart-toggle" role="group" aria-label="Grid view">
        <span>Show:</span>
        {[['actual', `${year} result`], ['mirror', 'Swing reversed']].map(([k, l]) => (
          <button key={k} type="button" className={view === k ? 'is-active' : ''} aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>
        ))}
        <span>Order:</span>
        {[['district', 'District number'], ['margin', `By ${year} margin`]].map(([k, l]) => (
          <button key={k} type="button" className={sort === k ? 'is-active' : ''} aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>
        ))}
      </div>
      <div className="chart-scroll">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Grid of ${n} ${chamberLabel} districts`}>
          {cells.map((r, i) => {
            const x = 14 + (i % COLS) * (cw + GAP);
            const y = 14 + Math.floor(i / COLS) * (CH + GAP);
            const v = value(r);
            const flip = r.winnerParty !== r.mirrorParty;
            const ink = party(r) === 'D' ? '#1f4bae' : '#b3121d';
            return (
              <g key={r.district} onMouseEnter={() => setHover(r)} onMouseLeave={() => setHover(null)}>
                <title>{`${dc} ${r.district} · ${r.winnerName} (${r.winnerParty})\n${year}: ${r.uncontested ? 'unopposed (est.) ' : ''}${fmtPct(r.est)} D\nSwing reversed: ${fmtPct(r.mirror)} D → ${r.mirrorParty}${flip ? ' (changes hands)' : ''}`}</title>
                <rect x={x} y={y} width={cw} height={CH} rx="6" fill={marginFill(v)} stroke={flip ? '#1c1a2b' : 'none'} strokeWidth={flip ? 2.4 : 0} />
                <text x={x + cw / 2} y={y + CH / 2 - 3} textAnchor="middle" style={{ fontSize: 'calc(10px * var(--type-scale, 1))' }} fontWeight="600" fill="#1c1a2b">{dc} {r.district}</text>
                <text x={x + cw / 2} y={y + CH / 2 + 11} textAnchor="middle" style={{ fontSize: 'calc(10px * var(--type-scale, 1))' }} fontWeight="700" fill={ink}>{marginText(v)}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="legend">
        <span className="legend-item"><i style={{ background: marginFill(0.7) }} /> Democratic seat</span>
        <span className="legend-item"><i style={{ background: marginFill(0.3) }} /> Republican seat (deeper = wider margin, both parties)</span>
        <span className="legend-item"><i style={{ background: '#fff', border: '2px solid #1c1a2b' }} /> Changes party when the swing is reversed</span>
        {hover && <span className="legend-hint">{dc} {hover.district}: {fmtLead(hover.est)} in {year} → {fmtLead(hover.mirror)} reversed</span>}
      </div>
    </figure>
  );
}

/**
 * Section D01: "it could have gone the other way". The same lines, the same
 * voters, the year's swing reversed. Written for any majority: whichever party
 * won the year, it shows how the map would treat them in the opposite wave, and
 * how a neutral map would treat both sides under the same swings.
 */
export default function WaveRisk({ plans, contestsByYear, statewide, swingBench, chamber, chamberLabel, year }) {
  const dc = districtPrefix(chamberLabel);
  const current = (plans || []).find((p) => p.role === 'current') || null;
  const contests = contestsByYear?.[String(year)] || [];
  const usable = Boolean(current) && year >= CURRENT_LINES_FROM && contests.length > 0;

  const model = useMemo(() => {
    if (!usable) return null;
    const base = statewideMean(statewide, COMPOSITE_YEARS[0], COMPOSITE_YEARS[1]);
    const now = statewideMean(statewide, year, year);
    if (base == null || now == null) return null;
    const swing = now - base; // + = toward Democrats
    const by = new Map(contests.map((c) => [Number(c.district), c]));
    const rows = current.districts
      .map((d) => {
        const c = by.get(Number(d.district));
        const lean = d.composite;
        if (lean == null || !c) return null;
        const actual = c.uncontested ? null : twoParty(c.d || 0, c.r || 0);
        const est = actual != null ? actual : lean + swing;
        const mirror = actual != null ? 2 * lean - actual : lean - swing;
        return {
          district: Number(d.district),
          lean,
          actual,
          est,
          mirror,
          uncontested: Boolean(c.uncontested),
          winnerParty: c.winnerParty,
          winnerName: cleanName(c.winnerName),
          mirrorParty: mirror > 0.5 ? 'D' : 'R',
          cushion: Math.abs(est - 0.5),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.district - b.district);
    const n = rows.length;
    const seatsD = rows.filter((r) => r.winnerParty === 'D').length;
    const mirrorD = rows.filter((r) => r.mirrorParty === 'D').length;
    const majority = seatsD * 2 > n ? 'D' : (n - seatsD) * 2 > n ? 'R' : null;
    const lostUnderMirror = rows.filter((r) => r.winnerParty && r.winnerParty !== r.mirrorParty);

    // Fragility: uniform swing from this year's (estimated) district results.
    const frag = [];
    for (let i = -80; i <= 80; i += 1) {
      const s = i * 0.0025;
      frag.push({ swing: Math.round(s * 10000) / 10000, seatsD: rows.filter((r) => r.est + s > 0.5).length });
    }
    // Smallest adverse swing that costs the current majority control.
    let flipAt = null;
    if (majority) {
      const dir = majority === 'D' ? -1 : 1;
      for (let i = 0; i <= 80; i += 1) {
        const s = dir * i * 0.0025;
        const d = rows.filter((r) => r.est + s > 0.5).length;
        const keeps = majority === 'D' ? d * 2 > n : (n - d) * 2 > n;
        if (!keeps) { flipAt = s; break; }
      }
    }

    // Seats each side would lose as a wave against it grows.
    const wave = [];
    for (let k = 0; k <= 60; k += 1) {
      const s = k * 0.0025;
      wave.push({
        swing: s,
        dLost: rows.filter((r) => r.winnerParty === 'D' && r.est - s <= 0.5).length,
        rLost: rows.filter((r) => r.winnerParty === 'R' && r.est + s > 0.5).length,
      });
    }

    const planMean = rows.reduce((s, r) => s + r.lean, 0) / n;
    return { base, now, swing, rows, n, seatsD, mirrorD, majority, lostUnderMirror, frag, flipAt, wave, planMean };
  }, [usable, statewide, year, contests, current]);

  // Enacted vs neutral vs "tilted the other way", on a common axis: the average
  // district's Democratic share (each map's own composite, shifted uniformly).
  const insurance = useMemo(() => {
    if (!model || !swingBench?.points?.length) return null;
    const leans = model.rows.map((r) => r.lean);
    const n = model.n;
    const enacted = (x) => leans.filter((l) => l + (x - model.planMean) > 0.5).length;
    const xs = [];
    for (let i = 0; i <= 120; i += 1) xs.push(0.35 + i * 0.0025);
    const bench = (x) => {
      const s = x - swingBench.baseDemShare;
      const pts2 = swingBench.points;
      if (s < pts2[0].swing || s > pts2[pts2.length - 1].swing) return null;
      const j = Math.min(pts2.length - 2, Math.max(0, Math.floor((s - pts2[0].swing) / 0.005)));
      const a = pts2[j];
      const b = pts2[j + 1];
      const t = (s - a.swing) / (b.swing - a.swing);
      const mix = (k) => a[k] + (b[k] - a[k]) * t;
      return { p5: mix('p5'), p50: mix('p50'), p95: mix('p95'), pDem: mix('pDemMajority'), pRep: mix('pRepMajority') };
    };
    const line = xs.map((x) => ({ x, enacted: enacted(x), tilted: n - enacted(1 - x), bench: bench(x) }));
    const xNow = model.planMean + model.swing;
    const xMirror = model.planMean - model.swing;
    const at = (x) => ({ enacted: enacted(x), tilted: n - enacted(1 - x), bench: bench(x) });
    return { line, xNow, xMirror, now: at(xNow), mirror: at(xMirror), even: at(0.5), draws: swingBench.draws };
  }, [model, swingBench]);

  if (!usable || !model) {
    return (
      <Section
        id="wave-risk"
        kicker={`Swing scenarios · ${chamberLabel}`}
        title={`Select ${CURRENT_LINES_FROM} or later to see swing scenarios on the current lines`}
      />
    );
  }

  const m = model;
  const winner = m.majority;
  const loser = winner === 'D' ? 'R' : 'D';
  const mirrorWinnerSeats = winner === 'D' ? m.mirrorD : m.n - m.mirrorD;
  const swingDir = m.swing > 0 ? 'toward Democrats' : 'toward Republicans';
  const title = `${chamberLabel} ${year}: seats under the actual result and under swing scenarios`;

  // ----- shared helpers for line charts
  const W = 1160;
  const H = 420;
  const M = { top: 26, right: 30, bottom: 56, left: 64 };
  const pw = W - M.left - M.right;
  const ph = H - M.top - M.bottom;

  // Fragility chart axes: swing -20..+20 pts, seats 0..n
  const fx = (s) => M.left + ((s + 0.2) / 0.4) * pw;
  const fy = (v) => M.top + ph - (v / m.n) * ph;
  // Insurance chart axes: x 0.35..0.65
  const ix = (x) => M.left + ((x - 0.35) / 0.3) * pw;
  // Wave chart axes: 0..15 pts
  const wx = (s) => M.left + (s / 0.15) * pw;
  const waveMax = Math.max(1, ...m.wave.map((w) => Math.max(w.dLost, w.rLost)));
  const wy = (v) => M.top + ph - (v / waveMax) * ph;

  const step = (arr, X, Y, key) => arr.map((p, i) => `${i ? 'L' : 'M'}${X(p.swing ?? p.x)},${Y(p[key])}`).join('');
  const half = m.n / 2;
  /** Both parties' seats as "D–R" from a Democratic seat count. */
  const split = (d) => (d == null ? '—' : `${Math.round(d)}–${m.n - Math.round(d)}`);

  const tableRows = () =>
    m.rows.map((r) => ({
      year,
      chamber: chamberLabel,
      district: `${dc} ${r.district}`,
      winner: r.winnerName,
      winner_party: r.winnerParty,
      uncontested: r.uncontested,
      lean_2018_24: share(r.lean),
      dem_two_party_result: r.actual == null ? null : share(r.actual),
      dem_two_party_estimated: share(r.est),
      margin_above_50_pts: Math.round(r.cushion * 1000) / 10,
      mirror_dem_two_party: share(r.mirror),
      mirror_winner_party: r.mirrorParty,
      flips_under_mirror: r.winnerParty !== r.mirrorParty,
    }));

  return (
    <Section
      id="wave-risk"
      kicker={`Swing scenarios · ${chamberLabel} · ${year}`}
      title={title}
      lede={`Statewide, ${year} ${Math.abs(m.swing) < 0.001 ? 'did not move' : `moved ${pts(m.swing)} ${swingDir}`} compared with the 2018-24 average (two-party: D ${fmtPct(m.base)} → ${fmtPct(m.now)}, R ${fmtPct(1 - m.base)} → ${fmtPct(1 - m.now)}). Actual ${year} seats: ${m.seatsD} D · ${m.n - m.seatsD} R. With each district's swing reversed on the same lines: ${m.mirrorD} D · ${m.n - m.mirrorD} R (${m.lostUnderMirror.length} seats change party${winner ? `; ${partyName(winner)} ${mirrorWinnerSeats * 2 > m.n ? 'retain' : 'do not retain'} the majority` : ''}).`}
      footer={`Mirror swing: a contested district's ${year} result moved by its own swing from its 2018-24 lean, in the opposite direction (mirror = 2 × lean − result). Uncontested districts, which have no ${year} result, use the statewide swing. Statewide swing = average two-party share of ${year}'s statewide races minus the 2018-24 average. Neutral maps: ${insurance?.draws?.toLocaleString() || 'the'} ReCom draws scored on the same composite and shifted uniformly; both maps are aligned on the average district's two-party share. Estimates, not forecasts: candidates, turnout and incumbency would also change.`}
    >
      <div className="chart">
        <FigureTools
          name={`mirror-swing-${chamber}-${year}`}
          title={`${chamberLabel}: the ${year} result and the same swing reversed`}
          subtitle="Each dot is a seat; left = actual result, right = each district's swing reversed, same lines"
          data={tableRows}
          image={false}
          inline
          label="Data for both charts:"
        />
        <div className="seat-mix-row">
          <Hemicycle
            title={`${year}: actual result`}
            fileName={`mirror-swing-${chamber}-${year}-actual`}
            caption={`${chamberLabel} ${year}`}
            groups={[
              { label: 'D', count: m.seatsD, color: PARTY.D },
              { label: 'R', count: m.n - m.seatsD, color: PARTY.R },
            ]}
          />
          <Hemicycle
            title="Swing reversed"
            fileName={`mirror-swing-${chamber}-${year}-reversed`}
            caption={`${chamberLabel} ${year}`}
            groups={[
              { label: 'D', count: m.mirrorD, color: PARTY.D },
              { label: 'R', count: m.n - m.mirrorD, color: PARTY.R },
            ]}
            sub={`${m.lostUnderMirror.length} seats change party`}
          />
        </div>
        {m.lostUnderMirror.length > 0 && (
          <details className="wave-list">
            <summary>Seats that change party when reversed ({m.lostUnderMirror.length})</summary>
            <ul className="rank-list">
              {m.lostUnderMirror.map((r) => (
                <li key={r.district}>
                  <span>
                    {dc} {r.district} · {r.winnerName} ({r.winnerParty}) · {r.actual == null ? 'unopposed' : `${fmtPct(r.actual)} D`} → {fmtPct(r.mirror)} D
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <DistrictGrid rows={m.rows} dc={dc} year={year} chamber={chamber} chamberLabel={chamberLabel} />

      <figure className="chart">
        <FigureTools
          name={`fragility-${chamber}-${year}`}
          title={`${chamberLabel}: seats under a uniform statewide swing from the ${year} result`}
          subtitle="Uniform statewide swing applied to every district's result"
          data={() => m.frag.map((p) => ({ chamber: chamberLabel, year, swing_pts_toward_d: Math.round(p.swing * 1000) / 10, dem_seats: p.seatsD, rep_seats: m.n - p.seatsD }))}
        />
        <figcaption>
          {m.flipAt != null
            ? `A ${pts(m.flipAt)} swing ${m.flipAt < 0 ? 'toward Republicans' : 'toward Democrats'} from the ${year} result changes majority control of the ${chamberLabel}.`
            : `Majority control does not change within a 20-point swing either way.`}
        </figcaption>
        <div className="chart-scroll">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Seats by party in the ${chamberLabel} against a uniform swing from the ${year} result`}>
            <rect x={M.left} y={M.top} width={fx(0) - M.left} height={ph} fill={PARTY.R} opacity="0.04" />
            <rect x={fx(0)} y={M.top} width={M.left + pw - fx(0)} height={ph} fill={PARTY.D} opacity="0.04" />
            {[-0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2].map((t) => (
              <g key={t}>
                <line x1={fx(t)} x2={fx(t)} y1={M.top} y2={M.top + ph} className={t === 0 ? 'zero-line' : 'gridline'} />
                <text x={fx(t)} y={M.top + ph + 18} textAnchor="middle" className="axis-label">{t === 0 ? year : `${t > 0 ? '+' : '−'}${Math.round(Math.abs(t) * 100)}`}</text>
              </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={`y${t}`}>
                <line x1={M.left} x2={M.left + pw} y1={fy(t * m.n)} y2={fy(t * m.n)} className="gridline" />
                <text x={M.left - 8} y={fy(t * m.n) + 4} textAnchor="end" className="axis-label">{split(t * m.n)}</text>
              </g>
            ))}
            <line x1={M.left} x2={M.left + pw} y1={fy(half)} y2={fy(half)} stroke="#1c1a2b" strokeDasharray="5 4" />
            <text x={M.left + 6} y={fy(half) - 6} className="axis-label">majority line ({Math.floor(half) + 1} seats)</text>
            <path d={step(m.frag, fx, fy, 'seatsD')} fill="none" stroke="#6440a4" strokeWidth="2.8" />
            <circle cx={fx(0)} cy={fy(m.seatsD)} r="6" fill="#1c1a2b" />
            <text x={fx(0) + 10} y={fy(m.seatsD) - 8} className="bar-value">{year}: {m.seatsD} D · {m.n - m.seatsD} R</text>
            {Math.abs(m.swing) <= 0.2 && (
              <g>
                <line x1={fx(-2 * m.swing)} x2={fx(-2 * m.swing)} y1={M.top} y2={M.top + ph} stroke="#7d3169" strokeDasharray="3 3" />
                <text x={fx(-2 * m.swing) + 6} y={M.top + 14} className="axis-label">mirror-image year</text>
              </g>
            )}
            {Math.abs(m.swing) <= 0.2 && (
              <g>
                <line x1={fx(-m.swing)} x2={fx(-m.swing)} y1={M.top} y2={M.top + ph} stroke="#8b87a3" strokeDasharray="2 4" />
                <text x={fx(-m.swing) + 6} y={M.top + 30} className="axis-label">2018-24 average electorate</text>
              </g>
            )}
            {m.flipAt != null && (
              <g>
                <circle cx={fx(m.flipAt)} cy={fy(m.frag.find((p) => Math.abs(p.swing - m.flipAt) < 1e-6)?.seatsD ?? half)} r="6" fill="#ffffff" stroke="#1c1a2b" strokeWidth="2" />
                <text x={fx(m.flipAt) + (m.flipAt < 0 ? -10 : 10)} y={fy(half) + 20} textAnchor={m.flipAt < 0 ? 'end' : 'start'} className="bar-value">control flips at {pts(m.flipAt)}</text>
              </g>
            )}
            <text x={M.left + pw / 2} y={H - 10} textAnchor="middle" className="axis-label">← swing toward Republicans (pts) · swing toward Democrats →</text>
            <text transform={`translate(18 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-label">Seats, D–R</text>
          </svg>
        </div>
      </figure>

      <figure className="chart">
        <FigureTools
          name={`your-seat-in-a-wave-${chamber}-${year}`}
          title={`${chamberLabel}: seats each party would lose under a uniform swing against it`}
          subtitle={`Each ${year} winner's margin above 50%; a swing of k points against a party removes its seats with a smaller margin`}
          data={() => m.wave.map((w) => ({ chamber: chamberLabel, year, wave_pts: Math.round(w.swing * 1000) / 10, dem_seats_lost_to_swing_toward_rep: w.dLost, rep_seats_lost_to_swing_toward_dem: w.rLost }))}
        />
        <figcaption>Seats lost by each party as a uniform swing against it increases</figcaption>
        <div className="chart-scroll">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Seats lost by each party as a uniform swing against it increases">
            {[0, 0.025, 0.05, 0.075, 0.1, 0.125, 0.15].map((t) => (
              <g key={t}>
                <line x1={wx(t)} x2={wx(t)} y1={M.top} y2={M.top + ph} className="gridline" />
                <text x={wx(t)} y={M.top + ph + 18} textAnchor="middle" className="axis-label">{(t * 100).toFixed(1).replace('.0', '')}</text>
              </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={`y${t}`}>
                <line x1={M.left} x2={M.left + pw} y1={wy(t * waveMax)} y2={wy(t * waveMax)} className="gridline" />
                <text x={M.left - 8} y={wy(t * waveMax) + 4} textAnchor="end" className="axis-label">{Math.round(t * waveMax)}</text>
              </g>
            ))}
            <path d={step(m.wave, wx, wy, 'dLost')} fill="none" stroke={PARTY.D} strokeWidth="2.8" />
            <path d={step(m.wave, wx, wy, 'rLost')} fill="none" stroke={PARTY.R} strokeWidth="2.8" />
            {Math.abs(m.swing) <= 0.15 && (
              <g>
                <line x1={wx(Math.abs(m.swing))} x2={wx(Math.abs(m.swing))} y1={M.top} y2={M.top + ph} stroke="#1c1a2b" strokeDasharray="4 4" />
                <text x={wx(Math.abs(m.swing)) + 6} y={M.top + 14} className="axis-label">swing of {year}&rsquo;s size ({pts(m.swing)})</text>
              </g>
            )}
            <text x={M.left + pw / 2} y={H - 10} textAnchor="middle" className="axis-label">Size of swing against the party (pts) →</text>
            <text transform={`translate(18 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-label">Seats lost</text>
          </svg>
        </div>
        <div className="legend">
          <span className="legend-item"><i style={{ background: PARTY.D }} /> Democratic seats lost to a swing toward Republicans</span>
          <span className="legend-item"><i style={{ background: PARTY.R }} /> Republican seats lost to a swing toward Democrats</span>
        </div>
      </figure>

      {insurance && (
        <figure className="chart">
          <FigureTools
            name={`neutral-insurance-${chamber}`}
            title={`${chamberLabel}: seats at every statewide vote share, current map vs neutral maps`}
            subtitle="Purple = current map; band = middle 90% of neutral maps; dashed = current map with parties swapped (symmetry reference)"
            data={() =>
              insurance.line.map((p) => ({
                chamber: chamberLabel,
                avg_district_dem_share: share(p.x),
                current_map_dem_seats: p.enacted,
                parties_swapped_dem_seats: p.tilted,
                neutral_p5: p.bench?.p5 ?? null,
                neutral_median: p.bench?.p50 ?? null,
                neutral_p95: p.bench?.p95 ?? null,
                neutral_share_dem_majority: p.bench ? share(p.bench.pDem) : null,
                neutral_share_rep_majority: p.bench ? share(p.bench.pRep) : null,
              }))
            }
          />
          <figcaption>
            {`Seats as D–R, current map vs neutral-map median. At ${year}'s vote: ${split(insurance.now.enacted)} vs ${split(insurance.now.bench?.p50)}; at the mirror-image vote: ${split(insurance.mirror.enacted)} vs ${split(insurance.mirror.bench?.p50)}; at 50-50: ${split(insurance.even.enacted)} vs ${split(insurance.even.bench?.p50)}.`}
          </figcaption>
          <div className="chart-scroll">
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Seats by party at each statewide vote share under the current ${chamberLabel} map and neutral maps`}>
              {[0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65].map((t) => (
                <g key={t}>
                  <line x1={ix(t)} x2={ix(t)} y1={M.top} y2={M.top + ph} className={t === 0.5 ? 'zero-line' : 'gridline'} />
                  <text x={ix(t)} y={M.top + ph + 18} textAnchor="middle" className="axis-label">{leanTick(t)}</text>
                </g>
              ))}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <g key={`y${t}`}>
                  <line x1={M.left} x2={M.left + pw} y1={fy(t * m.n)} y2={fy(t * m.n)} className="gridline" />
                  <text x={M.left - 8} y={fy(t * m.n) + 4} textAnchor="end" className="axis-label">{split(t * m.n)}</text>
                </g>
              ))}
              <line x1={M.left} x2={M.left + pw} y1={fy(half)} y2={fy(half)} stroke="#1c1a2b" strokeDasharray="5 4" />
              {(() => {
                const pts3 = insurance.line.filter((p) => p.bench);
                if (!pts3.length) return null;
                const top = pts3.map((p, i) => `${i ? 'L' : 'M'}${ix(p.x)},${fy(p.bench.p95)}`).join('');
                const bot = pts3.slice().reverse().map((p) => `L${ix(p.x)},${fy(p.bench.p5)}`).join('');
                return (
                  <g>
                    <path d={`${top}${bot}Z`} fill="#5c9a3a" opacity="0.18" />
                    <path d={pts3.map((p, i) => `${i ? 'L' : 'M'}${ix(p.x)},${fy(p.bench.p50)}`).join('')} fill="none" stroke="#5c9a3a" strokeWidth="2.4" />
                  </g>
                );
              })()}
              <path d={insurance.line.map((p, i) => `${i ? 'L' : 'M'}${ix(p.x)},${fy(p.tilted)}`).join('')} fill="none" stroke="#8b87a3" strokeWidth="2" strokeDasharray="6 4" />
              <path d={insurance.line.map((p, i) => `${i ? 'L' : 'M'}${ix(p.x)},${fy(p.enacted)}`).join('')} fill="none" stroke="#6440a4" strokeWidth="2.8" />
              {[[insurance.xNow, `${year} vote`], [insurance.xMirror, 'mirror-image vote']].map(([x, label]) =>
                x >= 0.35 && x <= 0.65 ? (
                  <g key={label}>
                    <line x1={ix(x)} x2={ix(x)} y1={M.top} y2={M.top + ph} stroke="#1c1a2b" strokeDasharray="3 3" />
                    <text x={ix(x) + 6} y={M.top + 14} className="axis-label">{label}</text>
                  </g>
                ) : null,
              )}
              <text x={M.left + pw / 2} y={H - 10} textAnchor="middle" className="axis-label">Two-party vote share in the average district (R ← → D)</text>
              <text transform={`translate(18 ${M.top + ph / 2}) rotate(-90)`} textAnchor="middle" className="axis-label">Seats, D–R</text>
            </svg>
          </div>
          <div className="legend">
            <span className="legend-item"><i style={{ background: '#6440a4' }} /> Current map</span>
            <span className="legend-item"><i style={{ background: '#5c9a3a' }} /> Neutral maps (median, 5th-95th percentile band)</span>
            <span className="legend-item"><i style={{ background: '#8b87a3' }} /> Current map, parties swapped (symmetry reference)</span>
            <span className="legend-hint">Dashed horizontal = majority line</span>
          </div>
        </figure>
      )}
    </Section>
  );
}
