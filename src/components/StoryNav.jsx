import React, { useEffect, useState } from 'react';
import { GROUPS, SECTIONS } from '../lib/sections';

/**
 * Left-hand table of contents. Sections are grouped by theme (A What happened,
 * B Voter choice...), the one in view is highlighted, and a click jumps to it.
 * Arrow keys / j-k move to the previous or next section. Collapses to a
 * horizontal strip on narrow screens (see .story-nav in styles.css).
 */
export default function StoryNav({ watch }) {
  const [active, setActive] = useState(SECTIONS[0].id);
  const [collapsed, setCollapsed] = useState(false);
  const [top, setTop] = useState(0);

  // Sit just below the sticky masthead, whatever its height on this screen.
  useEffect(() => {
    const measure = () => {
      const h = document.querySelector('.masthead')?.offsetHeight || 0;
      setTop(h);
      // Jumps land below the sticky masthead instead of under it.
      document.documentElement.style.setProperty('--masthead-h', `${h}px`);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean);
    if (!els.length || typeof IntersectionObserver === 'undefined') return undefined;
    const visible = new Map();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
        // The first section (in page order) that is meaningfully on screen.
        const first = SECTIONS.find((s) => (visible.get(s.id) || 0) > 0.05);
        if (first) setActive(first.id);
      },
      { threshold: [0, 0.05, 0.25, 0.5], rootMargin: '-80px 0px -45% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [watch]);

  const go = (id) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'center' });
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
      if (!e.altKey) return;
      const i = SECTIONS.findIndex((s) => s.id === active);
      if (e.key === 'ArrowDown' && i < SECTIONS.length - 1) { e.preventDefault(); go(SECTIONS[i + 1].id); }
      if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); go(SECTIONS[i - 1].id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  return (
    <nav
      className={`story-nav ${collapsed ? 'is-collapsed' : ''}`}
      aria-label="Story sections"
      style={{ '--nav-top': `${top + 12}px` }}
    >
      <button
        type="button"
        className="story-nav-toggle"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        title={collapsed ? 'Show sections' : 'Hide sections'}
      >
        {collapsed ? '☰' : '‹ Sections'}
      </button>
      {!collapsed &&
        GROUPS.map((g) => (
          <div key={g.key} className="story-nav-group">
            <p className="story-nav-heading">
              <span>{g.key}</span> {g.label}
            </p>
            {SECTIONS.filter((s) => s.group === g.key).map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={active === s.id ? 'is-active' : ''}
                aria-current={active === s.id ? 'location' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(s.id);
                }}
              >
                <span>{s.code}</span> {s.label}
              </a>
            ))}
          </div>
        ))}
      {!collapsed && <p className="story-nav-hint">Alt + ↑/↓ to step through</p>}
    </nav>
  );
}
