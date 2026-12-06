# Data pipeline

`public/data/story.json` is committed, so the published site needs no server or
database. It is **not** built in CI.

## Requirements

The `fgdp` workspace, with this repo beside `fdp/`. Python runs through `uv`.

## Rebuild

From the `fgdp` root:

```bash
# 2026 only: reshape the RDH precinct zip (fdp/data/raw/rdh/2026/) to county rows
uv run --project fdp python scripts/convert_2026_to_openelections_csv.py
# canonical tables -> fdp/data/repos/main/fdga/
uv run --project fdp python fdp/scripts/build_fdga_cdm.py
# bundle -> public/data/story.json (fgdp root)
uv run --project fdp python scripts/export_story_data.py
# publish to the app
cp public/data/story.json fair-districts-xray/public/data/story.json
```
