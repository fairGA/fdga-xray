import React from 'react';
import Section from './Section';

/**
 * Section E02 — method, sources and caveats. Kept in the story so the analysis
 * is auditable rather than a black box.
 */
export default function Notes({ meta }) {
  return (
    <Section
      id="notes"
      kicker="Method"
      title="Method, definitions and limits"
      lede="Every number is computed from the FDP common data model, exported once to a static JSON bundle. No live database is required to read the report."
      footer={`Bundle generated ${new Date(meta.generated).toLocaleString('en-US')} · ${meta.source}.`}
    >
      <div className="notes-grid">
        <article>
          <h3>Votes vs seats</h3>
          <p>
            Vote share is the two-party share of votes cast in the chamber&rsquo;s races that year,
            including uncontested races. Seat share counts winners. The gap is a party&rsquo;s seat
            share minus its vote share, shown with the letter of the party whose seat share is higher.
          </p>
        </article>
        <article>
          <h3>County map</h3>
          <p>
            Counties are shaded by two-party vote share by party, aggregated from county-level
            results for the selected chamber and year. Where a chamber result is unavailable,
            the map falls back to the 2018–2024 composite lean and says so.
          </p>
        </article>
        <article>
          <h3>Precinct lean</h3>
          <p>
            Precinct values are 2020 Census VTDs. The default signal is a six-election
            composite (2018 Governor, 2020 President, 2021 Senate runoff, 2022 Governor, 2022
            Senate, 2024 President); you can switch to any single election in the header.
            Precinct lean is district-independent, so it is a political baseline, not a
            district result.
          </p>
        </article>
        <article>
          <h3>Party-neutral presentation</h3>
          <p>
            Two-party shares are complementary: each party&rsquo;s share is 100% minus the other&rsquo;s.
            Axes are labelled with the leading party&rsquo;s share on each side of 50%, tooltips name
            the leading party or show both shares, and exported tables carry both parties&rsquo;
            columns. Text reports values and does not draw conclusions.
          </p>
        </article>
        <article>
          <h3>Known limits</h3>
          <p>
            Uncontested seats distort vote share. Runoffs and primaries are excluded from the
            composite. Small VTDs can be filled with a county average where block-level
            coverage is thin. 2026 results are as of 11/20/2026, from the{' '}
            <a href="https://redistrictingdatahub.org/state/georgia/#statewide" target="_blank" rel="noreferrer">
              Redistricting Data Hub
            </a>
            .
          </p>
        </article>
      </div>
    </Section>
  );
}
