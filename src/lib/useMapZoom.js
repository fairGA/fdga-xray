import { useEffect, useRef, useState } from 'react';
import { clamp } from './data';

const MAX_ZOOM = 12;

/**
 * Zoom and drag-to-pan for an SVG map, expressed as a viewBox.
 *
 * @param {number} width full-map viewBox width
 * @param {number} height full-map viewBox height
 * @param {*} resetKey the view resets whenever this value changes
 * @returns {{zoom: number, viewBox: string, zoomBy: function(number): void,
 *   focusOn: function(number, number, number): void, reset: function(): void,
 *   panHandlers: object}} current view, controls and pointer handlers for the svg
 */
export default function useMapZoom(width, height, resetKey) {
  const [view, setView] = useState(null);
  const drag = useRef(null);
  const moved = useRef(false);
  useEffect(() => setView(null), [resetKey]);

  const { zoom, cx, cy } = view || { zoom: 1, cx: width / 2, cy: height / 2 };

  /** Centre on (x, y) at zoom k, never letting the window leave the map. */
  const focusOn = (x, y, k) => {
    const z = clamp(k, 1, MAX_ZOOM);
    const hw = width / (2 * z);
    const hh = height / (2 * z);
    setView(z === 1 ? null : { zoom: z, cx: clamp(x, hw, width - hw), cy: clamp(y, hh, height - hh) });
  };

  const panHandlers = {
    onPointerDown: (e) => {
      moved.current = false;
      if (zoom > 1) drag.current = { x: e.clientX, y: e.clientY, cx, cy };
    },
    onPointerMove: (e) => {
      const start = drag.current;
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!moved.current && Math.hypot(dx, dy) < 4) return;
      // Capture only once it is clearly a drag, so plain clicks still reach the marks.
      if (!moved.current) e.currentTarget.setPointerCapture(e.pointerId);
      moved.current = true;
      const unit = width / zoom / e.currentTarget.getBoundingClientRect().width;
      focusOn(start.cx - dx * unit, start.cy - dy * unit, zoom);
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onPointerCancel: () => {
      drag.current = null;
    },
    onClickCapture: (e) => {
      if (moved.current) e.stopPropagation();
    },
  };

  return {
    zoom,
    viewBox: `${cx - width / (2 * zoom)} ${cy - height / (2 * zoom)} ${width / zoom} ${height / zoom}`,
    zoomBy: (factor) => focusOn(cx, cy, zoom * factor),
    focusOn,
    reset: () => setView(null),
    panHandlers,
  };
}
