import React, { useMemo } from 'react';
import Section from './Section';
import FigureTools from './FigureTools';
import { share } from '../lib/tabular';

/** One row per fairness test: enacted value against the neutral ensemble. */
function metricRows(metrics, chamberLabel, run) {
  return metrics.map((m) => ({
    chamber: chamberLabel,
    test: m.label,
    key: m.key,
    unit: m.unit,
    better_when: m.direction,
    enacted: m.enacted,
    percentile_rank: share(m.pctRank),
    grade: m.grade,
    neutral_p5: m.p5,
    neutral_p25: m.p25,
    neutral_median: m.p50,
    neutral_p75: m.p75,
    neutral_p95: m.p95,
    neutral_mean: m.mean,
    a_grade_low: m.aGradeLo,
    a_grade_high: m.aGradeHi,
    neutral_maps: run?.draws,
    ensemble_election: run?.election,
  }));
}
import { fmtInt } from '../lib/data';

/**
 * Letter-grade fills for FDGA's scorecard grades: one purple ramp,
 * darkest = strongest. The letters are the scorecard's own.
 */
const GRADE_FILL = {
  A: '#4c2b86',
  B: '#6440a4',
  C: '#8b6fc4',
  D: '#a05a7e',
  F: '#7d3169',
};

/** Human ordinal for a percentile rank, e.g. 0.234 -> "23rd". */
function ordinal(pctRank) {
  const n = Math.max(0, Math.min(100, Math.round((pctRank || 0) * 100)));
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  if (n % 10 === 1) return `${n}st`;
  if (n % 10 === 2) return `${n}nd`;
  if (n % 10 === 3) return `${n}rd`;
  return `${n}th`;
}

/** Format a metric value according to its unit (seats, share, points). */
function fmtValue(metric, v) {
  if (v == null) return '—';
  if (metric.unit === 'seats') return `${Math.round(v)} seat${Math.round(v) === 1 ? '' : 's'}`;
  if (metric.unit === 'share') return `${(v * 100).toFixed(1)}%`;
  return `${(v * 100).toFixed(1)} pt`;
}

/** A metric sits outside the neutral range when it clears the 5th/95th band. */
const isOutside = (m) =>
  m.enacted != null &&
  ((m.p5 != null && m.enacted < m.p5 - 1e-9) || (m.p95 != null && m.enacted > m.p95 + 1e-9));

/** Group boundaries, used to separate competition / symmetry / safe seats. */
const GROUP_LABEL = {
  competition: 'Competition',
  proportionality: 'Seat–vote proportionality',
  symmetry: 'Symmetry',
  safe: 'Safe seats',
};

/** Format a metric range endpoint for the table, honouring its unit. */
function fmtRange(metric, lo, hi) {
  if (lo == null) return '—';
  const one = (v) => {
    if (metric.unit === 'seats') return String(Math.round(v));
    if (metric.unit === 'points') return `${(v * 100).toFixed(1)} pt`;
    return `${(v * 100).toFixed(1)}%`;
  };
  if (hi == null) return `${one(lo)}+`;
  if (Math.abs(hi - lo) < 1e-9) return one(lo);
  return `${one(lo)} – ${one(hi)}`;
}

/**
 * One benchmark histogram: the neutral distribution of a single metric, with the
 * middle-90% band shaded, the median dashed, the enacted map marked, and the
 * scorecard's "A" band drawn under the axis.
 *
 * This is the app's version of the FDGA/PGP "range of Democratic seats" and
 * "range of competitive seats" slides: 98% range, "A" grade range, enacted map.
 */
function HistFigure({ metric, ensemble, chamberLabel, caption, note }) {
  const counts = metric?.hist?.counts || [];
  if (!metric || !counts.length) return null;

  const W = 1160;
  const H = 262;
  const M = { top: 40, right: 26, bottom: 58, left: 56 };
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const edges = metric.hist.edges || [];
  const h0 = edges[0] ?? 0;
  const h1 = edges[edges.length - 1] ?? 1;
  const hx = (v) => M.left + ((v - h0) / (h1 - h0 || 1)) * plotW;
  const peak = Math.max(0.0001, ...counts);
  const yMax = peak * 1.18;
  const base = M.top + plotH;
  const tickStep = h1 - h0 <= 9 ? 1 : 2;
  const ticks = [];
  for (let v = Math.ceil(h0); v <= Math.floor(h1); v += tickStep) ticks.push(v);
  const outside = isOutside(metric);
  const aLo = metric.aGradeLo;
  const aHi = metric.aGradeHi != null ? metric.aGradeHi : Math.max(metric.p95 ?? 0, metric.aGradeLo ?? 0);

  return (
    <figure className="chart">
      <FigureTools
        name={`benchmark-${metric.key}-${ensemble.chamber}`}
        title={`${chamberLabel}: ${metric.label} against the neutral range`}
        subtitle={`Distribution across ${fmtInt(ensemble.run.draws)} neutral maps, with the enacted map and the scorecard's "A" band`}
        data={() =>
          counts.map((c, i) => ({
            chamber: chamberLabel,
            test: metric.label,
            bin_low: edges[i],
            bin_high: edges[i + 1],
            share_of_neutral_maps: c,
            enacted_value: metric.enacted,
            enacted_in_bin: metric.enacted >= edges[i] && metric.enacted < edges[i + 1],
          }))
        }
      />
      <figcaption>{caption}</figcaption>
      <div className="chart-scroll">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Histogram of ${metric.label} across ${ensemble.run.draws} neutral maps, with the enacted ${chamberLabel} map marked and the A-grade band shown`}
        >
          <rect
            x={hx(metric.p5)}
            y={M.top - 10}
            width={Math.max(0, hx(metric.p95) - hx(metric.p5))}
            height={plotH + 10}
            fill="#6440a4"
            opacity="0.07"
          />

          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={base - plotH * t} y2={base - plotH * t} className="gridline" />
              <text x={M.left - 8} y={base - plotH * t + 3} textAnchor="end" className="axis-label">
                {Math.round(yMax * t * 100)}%
              </text>
            </g>
          ))}

          {counts.map((c, i) => {
            const x0 = hx(edges[i]);
            const x1 = hx(edges[i + 1]);
            const h = Math.max(0.8, (c / yMax) * plotH);
            return (
              <rect
                key={`bar-${i}`}
                x={x0 + 0.4}
                y={base - h}
                width={Math.max(0.8, x1 - x0 - 0.8)}
                height={h}
                fill={edges[i + 1] <= metric.p50 ? '#a996c6' : '#c8bcdd'}
              />
            );
          })}

          <line x1={hx(metric.p50)} x2={hx(metric.p50)} y1={M.top - 10} y2={base} stroke="#4c4863" strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1={hx(metric.enacted)} x2={hx(metric.enacted)} y1={M.top - 10} y2={base} stroke="#7d3169" strokeWidth="2" />
          <circle cx={hx(metric.enacted)} cy={M.top - 10} r="4" fill="#7d3169" />
          <text
            x={Math.min(W - M.right - 4, Math.max(M.left + 4, hx(metric.enacted)))}
            y={M.top - 16}
            textAnchor="middle"
            className="bench-value is-strong"
          >
            enacted {metric.unit === 'seats' ? Math.round(metric.enacted) : `${(metric.enacted * 100).toFixed(1)}%`}
          </text>

          {/* the scorecard's "A" band, under the axis */}
          {aLo != null && (
            <g>
              <rect x={hx(aLo)} y={base + 6} width={Math.max(2, hx(aHi) - hx(aLo))} height="7" rx="2.5" fill="#7d3169" opacity="0.55" />
              <text x={hx(aLo)} y={base + 26} className="axis-label">
                &ldquo;A&rdquo; grade {fmtRange(metric, aLo, metric.aGradeHi)}
              </text>
            </g>
          )}

          <line x1={M.left} x2={W - M.right} y1={base} y2={base} className="axis-line" />
          {ticks.map((v) => (
            <text key={`tick-${v}`} x={hx(v)} y={base + 15} textAnchor="middle" className="axis-label">
              {v}
            </text>
          ))}
          <text x={M.left} y={H - 6} className="axis-label">
            {metric.unit === 'seats' ? 'districts' : 'share'} · shaded band = middle 90% of neutral maps (
            {metric.unit === 'seats' ? `${Math.round(metric.p5)}–${Math.round(metric.p95)}` : `${(metric.p5 * 100).toFixed(1)}–${(metric.p95 * 100).toFixed(1)}%`}
            ), dashed line = their median
          </text>
        </svg>
      </div>
      <p className="micro-note">
        {note} The enacted map scores {fmtValue(metric, metric.enacted)}, at the {ordinal(metric.pctRank)} percentile
        of neutral maps{outside ? ' — outside the middle 90%.' : '.'}
      </p>
    </figure>
  );
}

/**
 * Section D02 — the neutral-ensemble benchmark.
 *
 * FDGA scored each enacted plan against tens of thousands of ReCom maps drawn
 * without party, race, or past-result data. Each percentile says where the
 * enacted plan sits within that neutral range. The section deliberately reports
 * both parties' safe-seat counts and frames every outlier as "outside what a
 * neutral process produces", never as evidence that one party was targeted.
 */
export default function Benchmark({ ensemble, chamberLabel }) {
  const metrics = useMemo(() => ensemble?.metrics || [], [ensemble]);
  const run = ensemble?.run;

  const comp = useMemo(
    () => metrics.find((m) => m.key === 'comp_seats_10pt') || null,
    [metrics],
  );
  const outside = useMemo(() => metrics.filter(isOutside), [metrics]);
  const demSeats = metrics.find((m) => m.key === 'dem_seats') || null;
  const demSafe = metrics.find((m) => m.key === 'dem_safe_seats');
  const repSafe = metrics.find((m) => m.key === 'rep_safe_seats');

  if (!ensemble || !metrics.length) {
    return (
      <Section id="benchmark" kicker="The benchmark" title="No benchmark data for this chamber">
        <p className="empty">The neutral-ensemble scorecard is only available for the House, Senate and Congress.</p>
      </Section>
    );
  }

  // ------------------------------------------------------------ percentile strip
  // Full card width; text sizes render ~1:1 at desktop widths.
  const W = 1160;
  const rowH = 32;
  const M = { top: 36, right: 64, bottom: 40, left: 176 };
  const plotW = W - M.left - M.right;
  const H = M.top + metrics.length * rowH + M.bottom;
  const x = (pct) => M.left + (Math.max(0, Math.min(100, pct)) / 100) * plotW;
  const baseline = H - M.bottom;

  const title = `${chamberLabel}: enacted map compared with ${fmtInt(run.draws)} ensemble maps`;

  const compOutside = comp ? isOutside(comp) : false;
  const gradeList = metrics.filter((m) => m.grade);

  return (
    <Section
      id="benchmark"
      kicker={`Ensemble benchmark · ${chamberLabel}`}
      title={title}
      lede={`The enacted map scored against ${fmtInt(run.draws)} alternative maps drawn by computer without party registration, past results or race data. The shaded band is the 5th–95th percentile of the ensemble; ${outside.length} of ${metrics.length} metrics fall outside it.`}
      aside={
        <>
          <div className="aside-block">
            <p className="aside-title">Benchmark setup</p>
            <dl className="index-list">
              <div>
                <dt>Neutral maps compared</dt>
                <dd>{fmtInt(run.draws)}</dd>
              </div>
              <div>
                <dt>Drawing method</dt>
                <dd>{run.algorithm || 'ReCom'}</dd>
              </div>
              <div>
                <dt>Election basis</dt>
                <dd>{run.election || '2018–2024 composite'}</dd>
              </div>
              <div>
                <dt>Metrics outside the band</dt>
                <dd>
                  {outside.length} of {metrics.length}
                </dd>
              </div>
            </dl>
          </div>

          <div className="aside-block">
            <p className="aside-title">Competition: scorecard summary</p>
            <blockquote className="bench-quote">
              “{(comp?.takeaway || '')
                .replace('district(s)', Number(comp?.enacted) === 1 ? 'district' : 'districts')
                .replace('fewer than 100% of neutral maps', 'fewer than any neutral map')}”
            </blockquote>
            {comp && (
              <p className="micro-note">
                {Math.round((1 - (comp.pctRank || 0)) * 100)}% of ensemble maps have more competitive
                seats than the enacted map.
              </p>
            )}
          </div>

          {ensemble.benchmarks?.muni_splits && (
            <div className="aside-block">
              <p className="aside-title">Municipal splits</p>
              <p className="micro-note">
                {ensemble.benchmarks.muni_splits.enacted} cities and towns are split across
                districts — the {ordinal(ensemble.benchmarks.muni_splits.pctRank)} percentile of
                neutral maps (fewer splits than{' '}
                {Math.max(
                  0,
                  Math.round((1 - (ensemble.benchmarks.muni_splits.pctRank || 0)) * 100),
                )}
                % of them). Keeping municipalities whole and the number of competitive districts can
                trade off against each other.
              </p>
            </div>
          )}

          <div className="aside-block">
            <p className="aside-title">Grades</p>
            <ul className="grade-list">
              {gradeList.map((m) => (
                <li key={m.key}>
                  <span>{m.label}</span>
                  <b
                    className="grade-chip"
                    style={{ background: GRADE_FILL[m.grade] || '#8b6fc4' }}
                    title={`Scorecard grade: ${m.grade}`}
                  >
                    {m.grade}
                  </b>
                </li>
              ))}
            </ul>
          </div>
        </>
      }
      footer={`Source: FDGA neutral-ensemble scorecards (${run.algorithm || 'ReCom'}, ${fmtInt(run.draws)} maps, ${run.districts} districts, ${run.date || '2026'}). Percentiles are the share of neutral maps scoring below the enacted map; the band spans the 5th to 95th percentile. Composite basis: ${run.election || '2018–2024'}.`}
    >
      <div className="kpi-row">
        <div className="kpi">
          <span className="kpi-label">Neutral maps compared</span>
          <strong>{fmtInt(run.draws)}</strong>
          <span className="kpi-sub">no party, race or result data</span>
        </div>
        <div className={`kpi${outside.length ? ' is-flag' : ''}`}>
          <span className="kpi-label">Outside the neutral range</span>
          <strong>
            {outside.length} <small>of {metrics.length}</small>
          </strong>
          <span className="kpi-sub">
            {outside.length
              ? 'above the 95th or below the 5th percentile'
              : 'every test is within the 5th–95th band'}
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Seats decided by under 10 pts</span>
          <strong>{comp ? Math.round(comp.enacted) : '—'}</strong>
          <span className="kpi-sub">
            neutral median {comp ? Math.round(comp.p50) : '—'} ·{' '}
            {comp ? ordinal(comp.pctRank) : '—'} percentile
          </span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Safe seats, both parties</span>
          <strong>
            {demSafe ? Math.round(demSafe.enacted) : '—'} D ·{' '}
            {repSafe ? Math.round(repSafe.enacted) : '—'} R
          </strong>
          <span className="kpi-sub">
            neutral median {demSafe ? Math.round(demSafe.p50) : '—'} D ·{' '}
            {repSafe ? Math.round(repSafe.p50) : '—'} R
          </span>
        </div>
      </div>

      <figure className="chart">
        <FigureTools
          name={`benchmark-percentiles-${ensemble.chamber}`}
          title={`${chamberLabel}: where the enacted map falls among neutral maps`}
          subtitle={`Percentile rank of the enacted ${chamberLabel} map on ${metrics.length} metrics, against ${fmtInt(run.draws)} neutral maps`}
          data={() => metricRows(metrics, chamberLabel, run)}
        />
        <figcaption>
          Where the enacted map sits among {fmtInt(run.draws)} maps drawn without partisan data
        </figcaption>
        <div className="chart-scroll">
          <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Percentile strip plot: the enacted ${chamberLabel} map against ${fmtInt(run.draws)} neutral maps on ${metrics.length} tests`}
        >
          {/* the middle 90% of neutral maps, drawn once behind every row */}
          <rect
            x={x(5)}
            y={M.top - 12}
            width={x(95) - x(5)}
            height={metrics.length * rowH + 6}
            rx="10"
            fill="#6440a4"
            opacity="0.08"
          />
          <text x={x(5)} y={M.top - 18} className="axis-label">
            5th
          </text>
          <text x={x(95)} y={M.top - 18} textAnchor="end" className="axis-label">
            95th
          </text>
          <text x={(x(5) + x(95)) / 2} y={M.top - 18} textAnchor="middle" className="axis-label">
            middle 90% of neutral maps
          </text>

          {/* percentile grid */}
          {[0, 25, 50, 75, 100].map((t) => (
            <g key={t}>
              <line
                x1={x(t)}
                x2={x(t)}
                y1={M.top - 12}
                y2={baseline}
                className={t === 50 ? 'zero-line' : 'gridline'}
              />
              <text x={x(t)} y={baseline + 16} textAnchor="middle" className="axis-label">
                {t}
              </text>
            </g>
          ))}

          {metrics.map((m, i) => {
            const yc = M.top + i * rowH + rowH / 2;
            const out = isOutside(m);
            const dotX = x((m.pctRank || 0) * 100);
            const fill = GRADE_FILL[m.grade] || '#8b6fc4';
            const newGroup = i > 0 && metrics[i - 1].group !== m.group;
            return (
              <g key={m.key}>
                {newGroup && (
                  <line
                    x1={0}
                    x2={W}
                    y1={yc - rowH / 2}
                    y2={yc - rowH / 2}
                    stroke="#e4e0ee"
                    strokeWidth="1"
                  />
                )}
                <line
                  x1={x(0)}
                  x2={x(100)}
                  y1={yc}
                  y2={yc}
                  stroke="#cdc7dd"
                  strokeWidth="1"
                />
                {out && (
                  <circle
                    cx={dotX}
                    cy={yc}
                    r="9"
                    fill="none"
                    stroke="#7d3169"
                    strokeWidth="1.4"
                    strokeDasharray="2 2"
                  />
                )}
                <circle cx={dotX} cy={yc} r="4.6" fill={fill} stroke="#ffffff" strokeWidth="1.4" />
                <text
                  x={M.left - 12}
                  y={yc - 1}
                  textAnchor="end"
                  className={`bench-label${out ? ' is-outside' : ''}`}
                >
                  {m.label}
                </text>
                <text x={M.left - 12} y={yc + 10} textAnchor="end" className="bench-value">
                  {fmtValue(m, m.enacted)} · {ordinal(m.pctRank)}
                </text>
                <g>
                  <rect
                    x={W - 40}
                    y={yc - 8}
                    width="20"
                    height="16"
                    rx="4"
                    fill={fill}
                  />
                  <text
                    x={W - 30}
                    y={yc + 4}
                    textAnchor="middle"
                    className="grade-chip-text"
                  >
                    {m.grade || '–'}
                  </text>
                </g>
              </g>
            );
          })}

          <line
            x1={M.left}
            x2={W - M.right}
            y1={baseline}
            y2={baseline}
            className="axis-line"
          />
          <text x={x(0)} y={baseline + 30} className="axis-label">
            0
          </text>
          <text x={x(100)} y={baseline + 30} textAnchor="end" className="axis-label">
            percentile
          </text>
        </svg>
        </div>
      </figure>

      <p className="micro-note">
        Each row is one metric; the dot is where the enacted map ranks. A dot left of the band ranks
        with the bottom 5% of ensemble maps, a dot right of it with the top 5%. Direction is not
        partisan in itself; each label states what the metric measures.
      </p>

      <HistFigure
        metric={comp}
        ensemble={ensemble}
        chamberLabel={chamberLabel}
        caption="Seats decided by under 10 points: the neutral range, the “A” band and the enacted map"
        note="Histogram of the ensemble; the marker is the enacted map."
      />

      <HistFigure
        metric={demSeats}
        ensemble={ensemble}
        chamberLabel={chamberLabel}
        caption="Seats leaning D (the remainder lean R): the neutral range, the “A” band and the enacted map"
        note="Histogram of the ensemble; the marker is the enacted map. The ensemble range is a reference, not a target."
      />

      {gradeList.length > 0 && (
        <div className="table-scroll">
          <table className="metric-table">
            <caption>All metrics — the enacted map against both benchmark ranges</caption>
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col" className="num">Enacted map</th>
                <th scope="col" className="num">Neutral range (5th–95th)</th>
                <th scope="col" className="num">“A” grade band</th>
                <th scope="col" className="num">Percentile</th>
                <th scope="col">Grade</th>
                <th scope="col">What it measures</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => (
                <tr key={m.key} className={isOutside(m) ? 'is-outside' : ''}>
                  <th scope="row">
                    {m.label}
                    <span className="metric-note">{GROUP_LABEL[m.group] || m.group}</span>
                  </th>
                  <td className="num">{fmtValue(m, m.enacted)}</td>
                  <td className="num">{fmtRange(m, m.p5, m.p95)}</td>
                  <td className="num">{fmtRange(m, m.aGradeLo, m.aGradeHi)}</td>
                  <td className="num">{ordinal(m.pctRank)}</td>
                  <td>
                    <b className="grade-chip" style={{ background: GRADE_FILL[m.grade] || '#8b6fc4' }}>
                      {m.grade || '–'}
                    </b>
                  </td>
                  <td>
                    {m.note}
                    {m.takeaway && <span className="metric-note">{m.takeaway}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="micro-note">
        Two benchmark ranges are shown for every metric, as in the 2022 FDGA / Princeton
        Gerrymandering Project evaluation: the range the ensemble produces
        (5th–95th percentile of {fmtInt(run.draws)} maps), and the narrower band a plan must land in
        to earn the scorecard&rsquo;s top grade.
      </p>

      <div className="law-note">
        <p>
          <strong>Scope.</strong> The benchmark compares this map with plans drawn at random from
          Georgia&rsquo;s geography. It shows whether an outcome is typical of the ensemble, not why any
          line was drawn. A map can fall outside the band for non-partisan reasons, such as protecting
          incumbents, keeping counties whole, or complying with the Voting Rights Act.
        </p>
        <p>
          <strong>Safe-seat counts for both parties.</strong> Both are shown so they can be compared
          with the ensemble median side by side. A large difference between the two parties&rsquo;
          deviations from the median indicates asymmetric conversion of votes into seats.
        </p>
        <p>
          <strong>A composite, not a single election.</strong> These scores use six elections from
          2018 to 2024. Other sections count one election at a time; where the two differ, both are shown.
        </p>
        <p>
          <strong>Legal context.</strong> Federal courts do not hear partisan-gerrymandering claims (
          <a
            href="https://www.supremecourt.gov/opinions/18pdf/18-422_9ol1.pdf"
            target="_blank"
            rel="noreferrer"
          >
            Rucho v. Common Cause
          </a>
          ). The benchmark measures how far the map sits from the ensemble range.
        </p>
      </div>
    </Section>
  );
}
