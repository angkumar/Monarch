# Asset Provenance & Licensing

This film was assembled entirely from project-owned and openly licensed material. No stock footage, stock music, stock imagery, AI-generated imagery, or third-party recordings are used.

## 1. Product captures and brand marks

| Asset | Source | Rights / notes |
| --- | --- | --- |
| `public/captures/*.png` (40 images, 3840×2160, DPR 2) | Captured live from the MONARCH application running locally at `http://127.0.0.1:5173` with its API at `http://127.0.0.1:8787`, signed in as the demo user `demo@monarch.demo` in workspace **Northline Studio**. | Property of the MONARCH project. Values are seeded demo data (`server/db/seed.ts`), not real finances. Screenshots are not retouched; highlight boxes and labels are separate overlays in Remotion. |
| Crown mark (`CrownMark` SVG path) | The MONARCH application's own brand SVG path, reproduced in `src/components/Brand.tsx`. | Project-owned brand asset. |
| Paper artifacts (invoice, spreadsheet, receipt, purchase order, work record, payments cards) | Hand-built in code (`src/components/PaperArtifacts.tsx`) using the real demo facts for layout and typography. | Original to this project. |
| Capture session cleanup | `scripts/capture.mjs` deletes its temporary Finance-assistant conversation through the app's own API after capture. | The application's source and demo records are left unchanged (assistant conversation list returns to empty). |

## 2. Typography

| Font | Files in `public/fonts/` | Source | License |
| --- | --- | --- | --- |
| IBM Plex Sans (variable, weights 100–700) | `ibm-plex-sans-latin-wght-normal.woff2`, `ibm-plex-sans-latin-ext-wght-normal.woff2` | IBM Plex, via the Fontsource packages already used by the MONARCH app (`@fontsource-variable/ibm-plex-sans`). | SIL Open Font License 1.1 — free for commercial use, bundling and redistribution. |
| IBM Plex Mono (weight 500) | `ibm-plex-mono-latin-500-normal.woff2` | IBM Plex, via the app's `@fontsource/ibm-plex-mono`. | SIL Open Font License 1.1. |

Fonts are loaded locally through `@remotion/fonts` using `staticFile('fonts/…')`; no network font requests occur at render time. The OFL license text is available at https://openfontlicense.org and in the Fontsource package directories.

## 3. Audio

| Asset | Source | License |
| --- | --- | --- |
| `public/audio/monarch-score.wav` (65.0 s) and raw synthesis master | Composed and synthesized for this film by `scripts/generate_audio.mjs` using only pure Node.js oscillator/noise synthesis, additive pads, physical-ish pluck/chime models, sub bass, sub drone, soft percussion, filtered-noise whooshes, impact booms and a comb/all-pass reverb. Zero samples, loops or external audio. | Original work, project-owned. |
| `public/audio/monarch-social-score.wav` (15.0 s) and raw synthesis master | Same engine, arranged for the vertical cut. | Original work, project-owned. |
| Mastering | `scripts/master_audio.mjs` using the locally installed `ffmpeg` (two-pass `loudnorm`, 48 kHz stereo 24-bit WAV). | ffmpeg is a separate open-source tool (LGPL/GPL depending on build); not redistributed with this project. |

## 4. Procedural textures and effects

| Asset | Source | License |
| --- | --- | --- |
| `public/textures/grain-0.png`, `grain-1.png`, `grain-2.png` (512×512, 8-bit grayscale) | Procedural monochrome film-grain tiles generated for this project. | Original to this project. |
| Key lights, vignettes, rule grids, glows, film sheen, FocusBox highlights, ledger rings and beams | CSS, SVG and React code inside `src/components` and `src/scenes`. | Original to this project. |

## 5. Software dependencies

| Package / tool | Version | Purpose | License note |
| --- | --- | --- | --- |
| Remotion (`remotion`, `@remotion/cli`, `@remotion/fonts`, `@remotion/media-utils`, `@remotion/paths`) | 4.0.550 | Frame-based video rendering, Studio, font loading. | Remotion License (source-available). Free for individuals and companies up to 3 employees; larger companies need a Remotion company license. Confirm current terms before commercial broadcast or monetization at company scale. |
| React / React DOM | 19.2.x | UI runtime for compositions. | MIT |
| TypeScript | 5.9.x | Type checking and bundling. | Apache-2.0 |
| `playwright-core` | 1.56.1 | Screenshot capture script only (not shipped in video). | Apache-2.0 |
| Google Chrome | Installed locally (159) | Render browser via `--browser-executable`. | Proprietary browser, used locally; not redistributed. |
| ffmpeg | System install (9.0.2) | Audio mastering, waveform QC, frame extraction, previews. | LGPL/GPL depending on build; not redistributed. |

No paid stock, generated imagery (DALL·E/Midjourney/etc.), AI voice, or licensed music was used.

## 6. Demo-data disclosure

On-screen figures come from MONARCH's seeded demo workspace, **Northline Studio** (business ID `c4b7aa37-ca21-4034-b9fe-773cd8516b96`). They are realistic sample records, not real financial data. The film preserves the app's own "Demo workspace" banner in the UI captures, and the Vision scene footer states: "Figures from the Northline Studio demo workspace · Dec 16, 2026."

For broadcast or paid distribution, replace demo values with an approved customer dataset or retain the demo disclosure and add any required advertising disclaimer.
