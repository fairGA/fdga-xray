import React, { useState } from 'react';
import { downloadBlob, exportFigurePng, exportFigureSvg } from '../lib/export';
import { copyText, resolveRows, toCsv, toTsv } from '../lib/tabular';

/** Turn a human label into a safe file-name fragment. */
function slug(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Small PNG / SVG download controls attached to one chart figure.
 *
 * The buttons locate their own <figure>, so charts need no refs or export
 * plumbing beyond dropping this component inside the figure.
 *
 * `data` (rows, or a function returning rows) adds the chart's numbers as a
 * CSV download and a "Copy for Sheets" button that puts tab-separated text on
 * the clipboard, ready to paste into Google Sheets or Excel.
 *
 * A figure that shows several charts gives each its own nested <figure> with
 * `inline` tools, so every chart downloads separately. `inline` puts the buttons
 * in the page flow (narrow columns have no room for a corner overlay) and
 * `label` names what a data-only button group covers.
 *
 * @param {object} props component props
 * @param {string} props.name file-name stem
 * @param {string} [props.title] caption drawn on the PNG
 * @param {string} [props.subtitle] second caption line on the PNG
 * @param {string} [props.background] image background colour
 * @param {Array<object>|(()=>Array<object>)} [props.data] rows for CSV / Sheets
 * @param {boolean} [props.image] offer PNG and SVG
 * @param {boolean} [props.inline] lay the buttons out in the page flow
 * @param {string} [props.label] visible text before the buttons
 */
export default function FigureTools({ name, title, subtitle, background = '#ffffff', data, image = true, inline = false, label }) {
  const [busy, setBusy] = useState(null);
  const [copied, setCopied] = useState(null);

  const downloadCsv = () => {
    const rows = resolveRows(data);
    if (!rows.length) return;
    downloadBlob(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`);
  };

  const copySheets = async () => {
    const rows = resolveRows(data);
    if (!rows.length) return;
    try {
      await copyText(toTsv(rows));
      setCopied(`Copied ${rows.length} rows. Paste into Google Sheets.`);
    } catch (err) {
      console.error('Copy failed', err);
      setCopied('Copy failed. Use CSV instead.');
    }
    setTimeout(() => setCopied(null), 3500);
  };

  const run = async (event, fn, kind, opts) => {
    const figure = event.currentTarget.closest('figure');
    if (!figure || busy) return;
    setBusy(kind);
    try {
      await fn(figure, opts);
    } catch (err) {
      console.error('Export failed', err);
    } finally {
      setBusy(null);
    }
  };

  const filename = `fdga-xray-${slug(name)}`;

  return (
    <div
      // Data-only groups sit above a table, outside any figure to anchor to.
      className={`figure-tools${inline || !image ? ' is-inline' : ''}`}
      role="group"
      aria-label={label || (title ? `Download: ${title}` : 'Download this chart')}
    >
      {label && <span className="figure-tools-label">{label}</span>}
      {image && (
      <>
      <button
        type="button"
        disabled={busy !== null}
        onClick={(e) =>
          run(e, exportFigurePng, 'png', {
            name: filename,
            title,
            subtitle,
            background,
          })
        }
        title="Download this chart as a PNG"
      >
        {busy === 'png' ? '…' : 'PNG'}
      </button>
      <button
        type="button"
        disabled={busy !== null}
        onClick={(e) => run(e, exportFigureSvg, 'svg', { name: filename, background })}
        title="Download this chart as an SVG"
      >
        SVG
      </button>
      </>
      )}
      {data && (
        <>
          <button type="button" onClick={downloadCsv} title="Download the numbers behind this chart as CSV">
            CSV
          </button>
          <button
            type="button"
            onClick={copySheets}
            title="Copy the numbers behind this chart, ready to paste into Google Sheets"
          >
            Copy for Sheets
          </button>
        </>
      )}
      {copied && (
        <span className="figure-tools-note" role="status">
          {copied}
        </span>
      )}
    </div>
  );
}
