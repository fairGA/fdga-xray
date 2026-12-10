import React, { useEffect, useState } from 'react';

const STORAGE_KEY = 'fdga-xray-type-scale';
const DEFAULT_SCALE = 1.15;
const SIZES = [
  { scale: 1, label: 'A', name: 'Standard text' },
  { scale: DEFAULT_SCALE, label: 'A+', name: 'Large text' },
  { scale: 1.35, label: 'A++', name: 'Largest text' },
];

/** The saved choice, or the default when storage is empty or unavailable. */
function savedScale() {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY));
    return SIZES.some((s) => s.scale === value) ? value : DEFAULT_SCALE;
  } catch {
    return DEFAULT_SCALE;
  }
}

/**
 * Text size control. Sets `--type-scale` on the root element, which every font
 * size in the stylesheet and the charts multiplies, so the choice applies on
 * screen, in print and in downloaded images.
 */
export default function TextSize() {
  const [scale, setScale] = useState(savedScale);

  useEffect(() => {
    document.documentElement.style.setProperty('--type-scale', String(scale));
    try {
      window.localStorage.setItem(STORAGE_KEY, String(scale));
    } catch {
      // Private browsing: the choice simply lasts for this visit.
    }
  }, [scale]);

  return (
    <div className="chart-toggle text-size" role="group" aria-label="Text size">
      <span>Text size:</span>
      {SIZES.map((s) => (
        <button
          key={s.scale}
          type="button"
          className={scale === s.scale ? 'is-active' : ''}
          aria-pressed={scale === s.scale}
          title={s.name}
          onClick={() => setScale(s.scale)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
