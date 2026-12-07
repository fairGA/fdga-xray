/**
 * Chart data as tables: every figure can hand its rows to FigureTools, which
 * offers them as a CSV download or copies them as tab-separated text that
 * pastes straight into Google Sheets or Excel.
 *
 * Rows are plain objects. Column order follows the first row's keys, plus any
 * keys that only appear in later rows. Numbers are written unformatted (shares
 * stay 0-1 fractions) so the sheet can do its own maths.
 */

function columnsOf(rows) {
  const cols = [];
  const seen = new Set();
  for (const row of rows) {
    for (const key of Object.keys(row || {})) {
      if (!seen.has(key)) {
        seen.add(key);
        cols.push(key);
      }
    }
  }
  return cols;
}

function cellValue(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(+v.toFixed(6)) : '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (Array.isArray(v)) return v.join('; ');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function csvCell(v) {
  const s = cellValue(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function tsvCell(v) {
  return cellValue(v).replace(/[\t\r\n]+/g, ' ');
}

/** Column names that hold a 0–1 two-party share (not a count) for the `dem_` side. */
const SHARE_KEY = /^dem_(?!seats$|seats_lost|votes)(.*(share|two_party|lean|pres|composite).*)$/;

/**
 * Party-neutral exports: after every `dem_…` share column, insert the matching
 * `rep_…` column (1 − value) unless the row already carries one, so no table
 * presents only one party's share. Count columns (seats, votes) are untouched.
 * @param {Record<string, unknown>} row one export row
 * @returns {Record<string, unknown>} the row with paired party columns
 */
function pairPartyShares(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = v;
    const m = SHARE_KEY.exec(k);
    const repKey = m ? `rep_${m[1]}` : null;
    if (repKey && !(repKey in row) && (v == null || (typeof v === 'number' && v >= 0 && v <= 1))) {
      out[repKey] = v == null ? null : share(1 - v);
    }
  }
  return out;
}

/** Resolve the `data` prop: an array of rows or a function returning one. */
export function resolveRows(data) {
  const rows = typeof data === 'function' ? data() : data;
  return Array.isArray(rows) ? rows.filter((r) => r && typeof r === 'object').map(pairPartyShares) : [];
}

export function toCsv(rows) {
  const cols = columnsOf(rows);
  const lines = [cols.map(csvCell).join(',')];
  for (const row of rows) lines.push(cols.map((c) => csvCell(row[c])).join(','));
  // BOM so Excel opens UTF-8 names (e.g. accented candidates) correctly.
  return `﻿${lines.join('\r\n')}\r\n`;
}

export function toTsv(rows) {
  const cols = columnsOf(rows);
  const lines = [cols.map(tsvCell).join('\t')];
  for (const row of rows) lines.push(cols.map((c) => tsvCell(row[c])).join('\t'));
  return lines.join('\n');
}

/** Copy text to the clipboard, with a fallback for non-secure contexts. */
export async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('Copy failed');
}

/** Round a 0-1 share to 4 decimals for tables; null stays null. */
export const share = (v) => (v == null || Number.isNaN(v) ? null : Math.round(v * 10000) / 10000);

/** Two-party Democratic share from d / r counts. */
export const twoParty = (d, r) => (d + r > 0 ? share(d / (d + r)) : null);

/** County shift rows (lib/data countyShifts) as a table. */
export function countyShiftRows(rows, office, comparison) {
  return rows.map((r) => ({
    county: r.name || r.county,
    office,
    from_year: comparison?.prev,
    to_year: comparison?.curr,
    dem_two_party_from: share(r.prevPct),
    rep_two_party_from: share(r.prevPct == null ? null : 1 - r.prevPct),
    dem_two_party_to: share(r.currPct),
    rep_two_party_to: share(r.currPct == null ? null : 1 - r.currPct),
    shift_pts: r.shift == null ? null : Math.round(Math.abs(r.shift) * 10000) / 100,
    shift_toward: r.shift == null ? null : r.shift > 0 ? 'D' : r.shift < 0 ? 'R' : 'none',
    majority_flipped: r.flipped,
    votes_from: r.prevVotes,
    votes_to: r.currVotes,
  }));
}

/** District contest rows (story.json contests) as a table. */
export function districtPrefix(chamberLabel = '') {
  const l = chamberLabel.toLowerCase();
  if (l.includes('congress') || l.includes('u.s.') || l.includes('us house')) return 'CD';
  if (l.includes('senate')) return 'SD';
  if (l.includes('house')) return 'HD';
  return 'District';
}

export function contestRows(contests, chamberLabel, year, prefix = districtPrefix(chamberLabel)) {
  return (contests || []).map((c) => ({
    year,
    chamber: chamberLabel,
    district: `${prefix} ${Number(c.district) || c.district}`,
    winner: c.winnerName,
    winner_party: c.winnerParty,
    winner_share: share(c.winnerShare),
    runner_up_party: c.runnerUpParty || null,
    margin_votes: c.margin,
    margin_share: c.uncontested ? null : share(c.marginShare),
    votes_total: c.total,
    votes_d: c.d,
    votes_r: c.r,
    votes_other: c.other,
    dem_two_party: twoParty(c.d, c.r),
    uncontested: c.uncontested,
    within_7_pts: !c.uncontested && c.marginShare != null && c.marginShare <= 0.07,
    within_10_pts: !c.uncontested && c.marginShare != null && c.marginShare <= 0.1,
  }));
}
