import React from 'react';

/**
 * A data mark whose shape carries the party, so charts still read in grayscale
 * and with colour-vision deficiency: circle = Democratic, square = Republican.
 * The square has the same area as the circle, so neither looks heavier.
 *
 * @param {{party: string, x: number, y: number, r: number, children?: React.ReactNode}} props
 *   party "R" draws a square, anything else a circle; other props go to the SVG shape
 */
export default function PartyMark({ party, x, y, r, children, ...rest }) {
  if (party !== 'R') {
    return (
      <circle cx={x} cy={y} r={r} {...rest}>
        {children}
      </circle>
    );
  }
  const side = r * Math.sqrt(Math.PI);
  return (
    <rect x={x - side / 2} y={y - side / 2} width={side} height={side} {...rest}>
      {children}
    </rect>
  );
}
