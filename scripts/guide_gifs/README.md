# Guide animations

Re-records the GIFs and still images on the guide page (`docs/guide/`) from a local copy of the site.

1. Serve the site from the repo root: `python3 -m http.server 8766 --directory docs`
2. Record, from this folder: `node record.mjs` (needs Google Chrome and Node 22; frames go to `frames/`)
3. Encode, from this folder: `uv run --with pillow python encode.py frames ../../docs/guide`

Pass scene names to `record.mjs` to redo only some, for example `node record.mjs 9-market-map`.
