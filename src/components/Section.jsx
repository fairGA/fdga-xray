import React from 'react';
import { SECTION_CODE } from '../lib/sections';

/**
 * One panel of the continuous data story.
 * Each section is a self-contained card that reads the same global filters.
 * The step code (A01, B02...) comes from the table of contents in lib/sections,
 * so the page order and the numbering never drift apart. `code` overrides it
 * (the Town Hall view labels sections by slide number).
 */
export default function Section({ id, kicker, title, lede, children, footer, aside, code: codeOverride }) {
  const code = codeOverride ?? SECTION_CODE[id];
  return (
    <section className="story-card" id={id} aria-labelledby={`${id}-title`}>
      <div className="story-head">
        <span className="step">{code}</span>
        <div>
          <p className="kicker">{kicker}</p>
          <h2 id={`${id}-title`}>{title}</h2>
          {lede && <p className="lede">{lede}</p>}
        </div>
      </div>
      <div className={`story-body ${aside ? 'with-aside' : ''}`}>
        <div className="story-main">{children}</div>
        {aside && <aside className="story-aside">{aside}</aside>}
      </div>
      {footer && <p className="story-footer">{footer}</p>}
    </section>
  );
}
