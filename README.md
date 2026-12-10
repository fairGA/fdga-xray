# FairDistricts-XRAY

A non-partisan, single-page data story of Georgia election results and district
maps for Fair Districts Georgia. React + Vite, fully static. Part of the `fgdp`
workspace (separate repo).

## Data

The app reads one bundle, `public/data/story.json`, built from the FDP common
data model (`../fdp`). Coverage: general elections 2000–2026.

Where a statewide race went to a runoff, the runoff result replaces the November
one. The export script does this on every run from the VTD and OpenElections
runoff files, so a newly added file is picked up without code changes. Special
elections that changed a seat's party are listed by hand in `SPECIAL_FLIPS`
(`src/lib/townhall.js`).

2026 results are as of 11/20/2026, from the
[Redistricting Data Hub](https://redistrictingdatahub.org/state/georgia/#statewide).

To rebuild the bundle, see [`scripts/README.md`](scripts/README.md).

## Development

```bash
npm install
npm run dev      # local server
npm run build    # static site in dist/
npm run preview  # serve the build
```

## Principle

No message or visual may favor one party, in wording, color, order or emphasis.
