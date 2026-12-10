/**
 * Client-side export helpers: PNG / SVG for a single figure and PNG / PDF for
 * the whole report. Everything runs in the browser — the published site has no
 * server, so no export may depend on one.
 *
 * Figures are rasterised from their inline SVG (fast, exact, no screenshot
 * library) with a caption band drawn on top. The full report is captured with
 * `html-to-image`, which is loaded lazily so the initial bundle stays small.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Inline stylesheet applied to a serialised SVG — external CSS is lost. */
const SVG_STYLE = `
  text { font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif; }
  .axis-label { font-size: 9.5px; fill: #726d89; }
  .axis-label.is-current { fill: #1c1a2b; font-weight: 700; }
  .bar-value { font-size: 10px; fill: #4c4863; font-weight: 700; }
  .gridline { stroke: #eeecf4; stroke-width: 1; }
  .zero-line { stroke: #bdb7cf; stroke-width: 1; stroke-dasharray: 3 3; }
  .scale-break { stroke: #bdb7cf; stroke-width: 1; stroke-dasharray: 4 4; }
  .axis-line { stroke: #d7d3e3; stroke-width: 1; }
  .year-rule { stroke: #6440a4; stroke-width: 1; stroke-dasharray: 2 4; opacity: 0.55; }
  .year-flag { font-size: 10px; font-weight: 700; fill: #6440a4; letter-spacing: 0.04em; }
  .bench-label { font-size: 10.5px; font-weight: 600; fill: #4c4863; }
  .bench-label.is-outside { fill: #7d3169; font-weight: 700; }
  .bench-value { font-size: 9.5px; fill: #726d89; }
  .bench-value.is-strong { fill: #7d3169; font-weight: 700; font-size: 10px; }
  .grade-chip-text { font-size: 9.5px; font-weight: 700; fill: #ffffff; }
  .county { stroke: #ffffff; stroke-width: 0.6; }
  .county.is-selected { stroke: #1c1a2b; stroke-width: 2; }
  .county-outline { fill: #f5f3fa; stroke: #e2dfeb; stroke-width: 0.7; }
  .county-outline.is-strong { fill: #efecf7; stroke: #4c4863; stroke-width: 1.2; }
  .precinct-dot { stroke: #ffffff; stroke-width: 0.5; }
  .precinct-dot.is-selected { stroke: #1c1a2b; stroke-width: 2.2; }
  .dot { fill-opacity: 1; }
  .slide-type .axis-label { font-size: 18px; }
  .slide-type .bar-value { font-size: 17px; }
  .slide-type .axis-title { font-size: 19px; font-weight: 700; fill: #1c1a2b; }
  .seat-mix-total { font-size: 28px; font-weight: 700; fill: #1c1a2b; }
`;

const FONT = "'Inter', 'Segoe UI', system-ui, -apple-system, Arial, sans-serif";

/** Trigger a browser download for a Blob. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a tick to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Load an image element from a URL, rejecting if it cannot decode. */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not rasterise the chart'));
    img.src = src;
  });
}

/** Greedy word wrap to a pixel width, using the context's current font. */
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Legend entries for a figure. The legends are HTML beside the SVG, so they
 * must be read from the page to appear in a downloaded image. A chart's own
 * list wins; otherwise the legend of the figure, or of the enclosing
 * `[data-export-scope]` shared by several charts.
 * @param {HTMLElement} figureEl the figure being exported
 * @returns {Array<{label:string, fill:string, stroke:string|null, opacity:string}>}
 */
function legendItems(figureEl) {
  let items = figureEl.querySelectorAll('.seat-mix-legend li');
  if (!items.length) {
    const scope = figureEl.closest('[data-export-scope]') || figureEl;
    items = scope.querySelectorAll('.legend .legend-item');
  }
  return Array.from(items, (item) => {
    const swatch = item.querySelector('i');
    if (!swatch) return null;
    const css = getComputedStyle(swatch);
    return {
      label: item.textContent.trim(),
      fill: css.backgroundColor,
      stroke: parseFloat(css.borderTopWidth) > 0 ? css.borderTopColor : null,
      opacity: css.opacity,
    };
  }).filter(Boolean);
}

/**
 * Draw colour blocks and labels under the chart, wrapping into rows.
 * @returns {number} height added below the chart, in SVG units
 */
function appendLegend(clone, items, width, top) {
  if (!items.length) return 0;
  const ctx = document.createElement('canvas').getContext('2d');
  // Wide charts are shrunk to fit a slide, so their legend type grows with them.
  const size = Math.round(Math.max(11, width / 68) * typeScale());
  ctx.font = `500 ${size}px ${FONT}`;
  const pad = 8;
  const block = size + 1;
  const row = size + 8;
  let x = pad;
  let y = top + 8;
  const add = (tag, attrs) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    clone.appendChild(node);
    return node;
  };
  for (const item of items) {
    const w = block + 5 + ctx.measureText(item.label).width + 16;
    if (x > pad && x + w > width - pad) {
      x = pad;
      y += row;
    }
    add('rect', {
      x, y, width: block, height: block, rx: 2, fill: item.fill, opacity: item.opacity,
      ...(item.stroke ? { stroke: item.stroke, 'stroke-width': 2 } : {}),
    });
    add('text', { x: x + block + 5, y: y + size - 1, style: `font-size:${size}px;fill:#4c4863` }).textContent = item.label;
    x += w;
  }
  return y + row - top;
}

/** The reader's text-size choice (see components/TextSize). */
function typeScale() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--type-scale')) || 1;
}

/**
 * Clone an SVG with explicit pixel size, background, inline styles and legend.
 * Text keeps the size it has on screen, written as a plain number so that tools
 * without CSS variables render the download the same way.
 */
function prepareSvg(svg, background, legend = []) {
  const clone = svg.cloneNode(true);
  const originals = svg.querySelectorAll('text');
  clone.querySelectorAll('text').forEach((node, i) => {
    node.style.fontSize = getComputedStyle(originals[i]).fontSize;
  });
  const vb = svg.viewBox && svg.viewBox.baseVal;
  const width = Math.round((vb && vb.width) || svg.clientWidth || 640);
  const height = Math.round((vb && vb.height) || svg.clientHeight || 360);

  clone.setAttribute('xmlns', SVG_NS);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const style = document.createElementNS(SVG_NS, 'style');
  style.textContent = SVG_STYLE;
  clone.insertBefore(style, clone.firstChild);

  const bg = document.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('x', '0');
  bg.setAttribute('y', '0');
  bg.setAttribute('width', String(width));
  bg.setAttribute('height', String(height));
  bg.setAttribute('fill', background);
  clone.insertBefore(bg, style.nextSibling);

  const total = height + appendLegend(clone, legend, width, height);
  if (total !== height) {
    clone.setAttribute('viewBox', `0 0 ${width} ${total}`);
    clone.setAttribute('height', String(total));
    bg.setAttribute('height', String(total));
  }

  return { clone, width, height: total };
}

/** Serialise an SVG node to a standalone string. */
function svgToString(svg, background, legend) {
  const { clone } = prepareSvg(svg, background, legend);
  return new XMLSerializer().serializeToString(clone);
}

/** Rasterise an inline SVG to a PNG Blob with a caption band on top. */
async function svgToPngBlob(svg, { title, subtitle, background = '#ffffff', legend }) {
  const xml = svgToString(svg, background, legend);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
  let img;
  try {
    img = await loadImage(url);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  const cssWidth = img.naturalWidth || 640;
  const cssHeight = img.naturalHeight || 360;
  // Small multiples are narrow; keep every PNG at least 1400 px wide.
  const scale = Math.max(2, 1400 / cssWidth);

  const pad = 18;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  // Caption type grows with the chart so it survives being shrunk onto a slide.
  const k = Math.max(1, cssWidth / 700) * typeScale();
  const titleFont = `800 ${13 * k}px ${FONT}`;
  const subFont = `500 ${10.5 * k}px ${FONT}`;
  const brandFont = `700 ${10 * k}px ${FONT}`;
  ctx.font = brandFont;
  const brandWidth = ctx.measureText('FDGA X-Ray').width + 10;
  ctx.font = titleFont;
  const titleLines = wrapText(ctx, title || '', cssWidth - pad * 2 - brandWidth);
  ctx.font = subFont;
  const subLines = wrapText(ctx, subtitle || '', cssWidth - pad * 2);
  const band = title || subtitle ? (18 + titleLines.length * 17 + subLines.length * 14) * k : 0;

  // Resizing the canvas resets the context, so size it before drawing.
  canvas.width = Math.round(cssWidth * scale);
  canvas.height = Math.round((cssHeight + band) * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cssWidth, cssHeight + band);
  ctx.drawImage(img, 0, band, cssWidth, cssHeight);

  if (band) {
    ctx.textBaseline = 'alphabetic';
    let y = 22 * k;
    ctx.fillStyle = '#1c1a2b';
    ctx.font = titleFont;
    for (const line of titleLines) {
      ctx.fillText(line, pad, y);
      y += 17 * k;
    }
    ctx.fillStyle = '#726d89';
    ctx.font = subFont;
    for (const line of subLines) {
      ctx.fillText(line, pad, y);
      y += 14 * k;
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#6440a4';
    ctx.font = brandFont;
    ctx.fillText('FDGA X-Ray', cssWidth - pad, 22 * k);
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG encoding failed');
  return blob;
}

/**
 * Export one figure as a high-resolution PNG, legend included.
 * @param {HTMLElement} figureEl the <figure> containing an <svg>
 * @param {{name:string,title:string,subtitle?:string,background?:string}} opts
 */
export async function exportFigurePng(figureEl, { name, title, subtitle, background = '#ffffff' }) {
  const svg = figureEl?.querySelector('svg');
  if (!svg) throw new Error('No chart found in this figure');
  const blob = await svgToPngBlob(svg, { title, subtitle, background, legend: legendItems(figureEl) });
  downloadBlob(blob, `${name}.png`);
}

/**
 * Export one figure as a standalone, self-styled SVG file, legend included.
 * @param {HTMLElement} figureEl the <figure> containing an <svg>
 * @param {{name:string,background?:string}} opts
 */
export function exportFigureSvg(figureEl, { name, background = '#ffffff' }) {
  const svg = figureEl?.querySelector('svg');
  if (!svg) throw new Error('No chart found in this figure');
  const xml = svgToString(svg, background, legendItems(figureEl));
  const doc = `<?xml version="1.0" encoding="UTF-8"?>\n${xml}`;
  downloadBlob(new Blob([doc], { type: 'image/svg+xml;charset=utf-8' }), `${name}.svg`);
}

/** Human-friendly timestamp for file names. */
function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

/**
 * Capture the whole story as one tall PNG: every section card is rendered,
 * then stitched vertically on a lavender canvas.
 * @param {{filename?:string, background?:string}} [opts]
 * @returns {Promise<number>} number of cards captured
 */
export async function exportReportPng({ filename, background = '#e8e6ef' } = {}) {
  const { toPng } = await import('html-to-image');
  const cards = Array.from(document.querySelectorAll('.story-card'));
  if (!cards.length) throw new Error('No story sections found');

  document.body.classList.add('is-exporting');
  try {
    const rects = cards.map((c) => c.getBoundingClientRect());
    const cssWidth = Math.max(...rects.map((r) => r.width));
    const cssHeight =
      rects.reduce((sum, r) => sum + r.height, 0) + 26 * (cards.length - 1);

    // Keep the stitched canvas inside browser limits (Chrome ~268 MP, but
    // stay well under to avoid multi-hundred-MB images on phones).
    const MAX_PIXELS = 36e6;
    let scale = 1.5;
    if (cssWidth * cssHeight * scale * scale > MAX_PIXELS) {
      scale = Math.max(0.75, Math.sqrt(MAX_PIXELS / (cssWidth * cssHeight)));
    }
    if (cssHeight * scale > 28000) scale = 28000 / cssHeight;

    const shots = [];
    for (const card of cards) {
      const dataUrl = await toPng(card, {
        pixelRatio: scale,
        backgroundColor: '#ffffff',
        cacheBust: true,
        filter: (node) =>
          !(
            node instanceof Element &&
            (node.classList?.contains('figure-tools') ||
              node.classList?.contains('chart-toggle') ||
              node.classList?.contains('card-actions') ||
              node.classList?.contains('map-tooltip') ||
              node.classList?.contains('chart-tooltip'))
          ),
      });
      shots.push(dataUrl);
    }

    const images = await Promise.all(shots.map(loadImage));
    const gap = Math.round(26 * scale);
    const width = Math.max(...images.map((i) => i.naturalWidth));
    const height =
      images.reduce((sum, i) => sum + i.naturalHeight, 0) + gap * (images.length - 1);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    let y = 0;
    for (const img of images) {
      ctx.drawImage(img, Math.round((width - img.naturalWidth) / 2), y);
      y += img.naturalHeight + gap;
    }

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG encoding failed');
    downloadBlob(blob, filename || `fdga-xray-report-${stamp()}.png`);
    return cards.length;
  } finally {
    document.body.classList.remove('is-exporting');
  }
}

/** Open the browser print dialog; the print stylesheet produces the PDF. */
export function printReport() {
  window.print();
}
