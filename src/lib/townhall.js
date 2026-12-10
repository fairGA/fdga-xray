/**
 * Calculations behind the Town Hall 2026 view. Every function is pure: it takes
 * slices of the story bundle and returns plain rows, so each slide's numbers can
 * be traced to one place.
 *
 * Conventions (party-neutral): shares are two-party unless named otherwise;
 * a "lean" or "result" value is the Democratic two-party share (0–1), and the
 * Republican share is always 1 − that value.
 */

/** Town Hall year and the cycle it is compared against. */
export const TH_YEAR = 2026;
export const TH_PREV = 2024;

/** First cycle on the current (2024 remedial) lines. */
export const CURRENT_LINES_FROM = 2024;

/** Competitive race: margin of victory ≤ 7 points (winner ≤ 53.5%, loser ≥ 46.5%). */
export const COMPETITIVE_MARGIN = 0.07;

/** Projected competitive: projected lean within 3.5 points of 50% (46.5–53.5%). */
export const PROJECTED_BAND = 0.035;

/** Alternative "within 10 points" threshold the speaker notes mention. */
export const TEN_POINT_MARGIN = 0.1;

/** Statewide offices averaged for the statewide vote share. */
export const STATEWIDE_OFFICES = ['president', 'governor', 'us_senate'];

/** Chamber keys in deck order, with labels and district prefixes. */
export const CHAMBERS = [
  { key: 'us_house', label: 'U.S. House (Georgia delegation)', short: 'Congress', prefix: 'GA' },
  { key: 'state_senate', label: 'Georgia State Senate', short: 'State Senate', prefix: 'SD' },
  { key: 'state_house', label: 'Georgia State House', short: 'State House', prefix: 'HD' },
];

/** Chamber metadata by key. */
export const chamberInfo = (key) => CHAMBERS.find((c) => c.key === key) || CHAMBERS[0];

/** Winner names in the 2026 SOS file carry "(I)" for incumbents. */
export const isIncumbent = (name) => /\(I\)/.test(name || '');

/** Candidate name without party/incumbent tags. */
export const cleanName = (name) => (name || '').replace(/\s*\((I|Rep|Dem|Lib|Ind|Grn)\)/g, '').trim();

/**
 * Two-party Democratic share from vote counts.
 * @param {number} d Democratic votes
 * @param {number} r Republican votes
 * @returns {number|null}
 */
export const twoPartyD = (d, r) => (d + r > 0 ? d / (d + r) : null);

/**
 * Signed difference in points, labelled with the party it favours: +0.063 → "6.3 pts toward D".
 * @param {number|null} v difference in Democratic two-party share (0–1 scale)
 * @returns {string}
 */
export function ptsToward(v) {
  if (v == null || Number.isNaN(v)) return '—';
  const p = Math.abs(v * 100);
  if (p < 0.05) return '0.0 pts';
  return `${p.toFixed(1)} pts toward ${v > 0 ? 'D' : 'R'}`;
}

/**
 * Two-party margin in points labelled with the leader: 0.536 → "D +7.2".
 * @param {number|null} dShare Democratic two-party share
 * @returns {string}
 */
export function marginLabel(dShare) {
  if (dShare == null || Number.isNaN(dShare)) return '—';
  const m = (dShare - 0.5) * 200;
  if (Math.abs(m) < 0.05) return 'tie';
  return `${m > 0 ? 'D' : 'R'} +${Math.abs(m).toFixed(1)}`;
}

/**
 * Statewide vote share by party for one cycle: the mean of that cycle's
 * President, Governor and US Senate races. A runoff, where one was held,
 * replaces the November result (applied when the bundle is exported), so 2020
 * averages the President and the two Senate runoffs.
 *
 * `pctD`/`pctR` follow the bundle (two-party once loaded); `pctDAll`/`pctRAll`
 * are shares of all votes cast, third parties included.
 *
 * @param {Array<object>} statewide bundle `statewide` rows
 * @param {number} year cycle year
 * @returns {{year:number, pctD:number, pctR:number, pctDAll:number, pctRAll:number, dTwoParty:number, races:Array<{office:string, runoff:boolean}>}|null}
 */
export function statewideAverage(statewide, year) {
  // The bundle already holds the runoff result wherever there was one; a
  // special-election seat (2020 Senate) counts only if a runoff decided it.
  const rows = (statewide || []).filter(
    (r) => r.year === year && STATEWIDE_OFFICES.includes(r.office) && r.total > 0 && (r.type === 'general' || r.runoff),
  );
  if (!rows.length) return null;
  const mean = (f) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
  return {
    year,
    pctD: mean((r) => r.pctD),
    pctR: mean((r) => r.pctR),
    pctDAll: mean((r) => r.d / r.total),
    pctRAll: mean((r) => r.r / r.total),
    dTwoParty: mean((r) => r.d / (r.d + r.r)),
    races: rows.map((r) => ({ office: r.office, runoff: Boolean(r.runoff) })),
  };
}

/**
 * Statewide averages for every cycle that has statewide races.
 * @param {Array<object>} statewide bundle `statewide` rows
 * @returns {Array<ReturnType<typeof statewideAverage>>}
 */
export function statewideSeries(statewide) {
  const years = Array.from(new Set((statewide || []).map((r) => r.year))).sort((a, b) => a - b);
  return years.map((y) => statewideAverage(statewide, y)).filter(Boolean);
}

/**
 * Per-county party shares of all votes cast for one office and year, plus the average of two
 * offices when `office` is an array.
 * @param {object} countyVotes bundle `county_votes`
 * @param {string|string[]} office office key, or two keys to average
 * @param {number} year cycle year
 * @returns {Map<string, {pctD:number, pctDAll:number, pctRAll:number, total:number}>} keyed by upper-case county name
 */
export function countyShares(countyVotes, office, year) {
  const offices = Array.isArray(office) ? office : [office];
  const out = new Map();
  const tables = offices.map((o) => countyVotes?.[o]?.[String(year)] || {});
  const names = new Set(tables.flatMap((t) => Object.keys(t)));
  for (const name of names) {
    const vals = tables
      .map((t) => t[name])
      .filter((v) => v && (v.d || 0) + (v.r || 0) > 0)
      .map((v) => {
        const all = v.total || (v.d || 0) + (v.r || 0);
        return { pctDAll: (v.d || 0) / all, pctRAll: (v.r || 0) / all, total: v.total || 0 };
      });
    if (vals.length !== tables.length) continue;
    const dAll = vals.reduce((s, v) => s + v.pctDAll, 0) / vals.length;
    const rAll = vals.reduce((s, v) => s + v.pctRAll, 0) / vals.length;
    out.set(name, {
      // 50% plus half the all-votes margin: the single value the maps colour by.
      pctD: 0.5 + (dAll - rAll) / 2,
      pctDAll: dAll,
      pctRAll: rAll,
      total: vals.reduce((s, v) => s + v.total, 0) / vals.length,
    });
  }
  return out;
}

/**
 * County shift between a base map and a comparison map, in two-party margin
 * points (margin = D share − R share of all votes cast).
 * @param {Map<string, {pctD:number,total:number}>} base earlier shares
 * @param {Map<string, {pctD:number,total:number}>} next later shares
 * @returns {{rows:Array<{name:string, shift:number, total:number}>, toD:number, toR:number, meanShift:number, weightedShift:number}}
 */
export function countyShiftSummary(base, next) {
  const rows = [];
  for (const [name, v] of next) {
    const b = base.get(name);
    if (!b) continue;
    rows.push({ name, shift: (v.pctD - b.pctD) * 2, total: v.total });
  }
  const totalVotes = rows.reduce((s, r) => s + r.total, 0) || 1;
  return {
    rows,
    toD: rows.filter((r) => r.shift > 0).length,
    toR: rows.filter((r) => r.shift < 0).length,
    meanShift: rows.length ? rows.reduce((s, r) => s + r.shift, 0) / rows.length : 0,
    weightedShift: rows.reduce((s, r) => s + r.shift * r.total, 0) / totalVotes,
  };
}

/**
 * Describe how a district changed in the 2023 redraw (2021-23 lines → 2024 lines).
 * @param {object|null} effect bundle `map_effect[chamber]`
 * @returns {Map<number, {changed:boolean, label:string, leanShift:number}>}
 */
export function changes2023(effect) {
  const out = new Map();
  if (!effect?.districts) return out;
  const becameBlack = new Set((effect.becameBvapMajority || []).map((d) => Number(d.district)));
  for (const d of effect.districts) {
    const shift = (d.currentPartisan ?? d.currentPct ?? 0) - (d.priorPartisan ?? d.priorPct ?? 0);
    const bvapMove = Math.abs((d.currentBvap ?? 0) - (d.priorBvap ?? 0));
    const changed = Math.abs(shift) >= 0.005 || bvapMove >= 0.01;
    let label = 'No';
    if (becameBlack.has(Number(d.district))) label = 'Yes – became Black-majority (court remedy)';
    else if (changed) label = `Yes – lean ${ptsToward(shift)}`;
    out.set(Number(d.district), { changed, label, leanShift: shift });
  }
  return out;
}

/**
 * Seats that changed party at a special election after the {@link TH_PREV}
 * general election, so "flipped" is judged against whoever held the seat going
 * into {@link TH_YEAR}. The platform loads general elections only.
 *
 * HD 121: Eric Gisler (D) won the 9 December 2025 special election.
 * https://www.atlantanewsfirst.com/2025/12/10/democrats-flip-gop-state-house-seat-special-election-by-197-votes/
 */
export const SPECIAL_FLIPS = {
  state_house: { 121: { party: 'D', note: 'D won this seat in a December 2025 special election' } },
};

/**
 * One row per district on the current lines for the Town Hall tables.
 * @param {object} args inputs
 * @param {object} args.plan current plan (`role === 'current'`)
 * @param {Array<object>} args.contests contests for the Town Hall year
 * @param {Array<object>} args.prevContests contests for the prior cycle on the same lines
 * @param {object|null} args.effect map-change bundle for the 2023 redraw
 * @param {string} [args.chamber] chamber key, to apply {@link SPECIAL_FLIPS}
 * @returns {Array<object>} rows sorted by district number
 */
export function districtRows({ plan, contests, prevContests, effect, chamber }) {
  if (!plan) return [];
  const by = new Map((contests || []).map((c) => [Number(c.district), c]));
  const prev = new Map((prevContests || []).map((c) => [Number(c.district), c]));
  const change = changes2023(effect);
  return plan.districts
    .map((d) => {
      const id = Number(d.district);
      const c = by.get(id);
      const p = prev.get(id);
      const lean = d.composite ?? null;
      const contested = Boolean(c && !c.uncontested);
      const result = c ? (contested ? twoPartyD(c.d || 0, c.r || 0) : c.winnerParty === 'D' ? 1 : 0) : null;
      const margin = contested ? c.marginShare : null;
      const projComp = lean != null && Math.abs(lean - 0.5) <= PROJECTED_BAND;
      const competitive = contested && margin != null && margin <= COMPETITIVE_MARGIN;
      const within10 = contested && margin != null && margin <= TEN_POINT_MARGIN;
      const special = SPECIAL_FLIPS[chamber]?.[id] || null;
      const holder = special?.party ?? p?.winnerParty ?? null;
      const flipped = Boolean(holder && c?.winnerParty && holder !== c.winnerParty);
      let status = 'No';
      if (flipped && competitive) status = `Flip ${holder}→${c.winnerParty}, competitive`;
      else if (flipped) status = `Flip ${holder}→${c.winnerParty}`;
      else if (competitive) status = 'Competitive';
      else if (within10) status = 'Within 10 pts';
      return {
        district: id,
        lean,
        leanParty: lean == null ? null : lean > 0.5 ? 'D' : 'R',
        result,
        contested,
        uncontested: Boolean(c?.uncontested),
        margin,
        diff: contested && lean != null ? result - lean : null,
        winnerParty: c?.winnerParty ?? null,
        winnerName: cleanName(c?.winnerName),
        incumbentWon: c ? isIncumbent(c.winnerName) : null,
        prevParty: holder,
        prevGeneralParty: p?.winnerParty ?? null,
        specialNote: special?.note ?? null,
        flipped,
        projComp,
        competitive,
        within10,
        status,
        change: change.get(id) || { changed: false, label: '—', leanShift: 0 },
        votesD: c?.d ?? null,
        votesR: c?.r ?? null,
        votesTotal: c?.total ?? null,
      };
    })
    .sort((a, b) => a.district - b.district);
}

/**
 * Seats won by each party under a uniform swing of every district's projected
 * lean, as a function of the average district's two-party share.
 * @param {number[]} leans Democratic two-party lean per district
 * @param {number} from lowest vote share on the axis (0–1)
 * @param {number} to highest vote share on the axis (0–1)
 * @param {number} [step=0.001] vote-share step
 * @returns {{base:number, n:number, pts:Array<{vote:number, seatsD:number, seatsR:number}>}}
 */
export function seatsVotes(leans, from = 0.3, to = 0.7, step = 0.001) {
  const n = leans.length;
  const base = n ? leans.reduce((s, v) => s + v, 0) / n : 0.5;
  const pts = [];
  for (let v = from; v <= to + 1e-9; v += step) {
    const shift = v - base;
    const seatsD = leans.filter((l) => l + shift > 0.5).length;
    pts.push({ vote: Math.round(v * 10000) / 10000, seatsD, seatsR: n - seatsD });
  }
  return { base, n, pts };
}

/**
 * Key points on a seats-votes curve, for both parties: seats at an even vote,
 * the vote share needed for half the seats and for a majority, and every vote
 * share where a seat changes hands.
 * @param {ReturnType<typeof seatsVotes>} curve full-range curve (0.3–0.7)
 * @returns {object}
 */
export function curveFacts(curve) {
  const { pts, n } = curve;
  const at = (v) => pts.reduce((b, p) => (Math.abs(p.vote - v) < Math.abs(b.vote - v) ? p : b), pts[0]);
  const even = at(0.5);
  const firstD = (k) => pts.find((p) => p.seatsD >= k) || null;
  const firstR = (k) => [...pts].reverse().find((p) => p.seatsR >= k) || null;
  const half = Math.ceil(n / 2);
  const maj = Math.floor(n / 2) + 1;
  const steps = [];
  for (let i = 1; i < pts.length; i += 1) {
    if (pts[i].seatsD !== pts[i - 1].seatsD) steps.push({ vote: pts[i].vote, seatsD: pts[i].seatsD, seatsR: pts[i].seatsR });
  }
  return {
    n,
    even,
    dHalf: firstD(half),
    dMajority: firstD(maj),
    rHalf: firstR(half),
    rMajority: firstR(maj),
    steps,
    half,
    maj,
  };
}

/**
 * Ensemble seat range (Democratic seats) at a given average-district vote share,
 * interpolated from the bundle's `swing_bench` points.
 * @param {object|null} bench bundle `swing_bench[chamber]`
 * @param {number} vote average-district Democratic two-party share
 * @returns {{p5:number, p50:number, p95:number}|null}
 */
export function benchAt(bench, vote) {
  const pts = bench?.points;
  if (!pts?.length) return null;
  const s = vote - bench.baseDemShare;
  if (s < pts[0].swing || s > pts[pts.length - 1].swing) return null;
  let j = 0;
  while (j < pts.length - 2 && pts[j + 1].swing < s) j += 1;
  const a = pts[j];
  const b = pts[j + 1];
  const t = b.swing === a.swing ? 0 : (s - a.swing) / (b.swing - a.swing);
  const mix = (k) => a[k] + (b[k] - a[k]) * t;
  return { p5: mix('p5'), p50: mix('p50'), p95: mix('p95') };
}

/**
 * Seats by party for a chamber and year, from contest winners.
 * @param {Array<object>} contests contests for one chamber and year
 * @returns {{d:number, r:number, other:number, n:number}}
 */
export function seatCount(contests) {
  const list = contests || [];
  const d = list.filter((c) => c.winnerParty === 'D').length;
  const r = list.filter((c) => c.winnerParty === 'R').length;
  return { d, r, other: list.length - d - r, n: list.length };
}
