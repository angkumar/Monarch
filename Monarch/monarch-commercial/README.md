# MONARCH — Product Launch Film

A cinematic 65-second commercial for **MONARCH**, built with Remotion from real captures of the live MONARCH application. The package also contains a 15-second vertical social cut, a thumbnail, the complete original score and sound design, and all source code.

> **Remotion Studio (this project):** [http://localhost:3000](http://localhost:3000) — started with `npm run studio` from `monarch-commercial/`.
> This is the project's own Studio. It is not the separate Studio that may be running on port 64814.

---

## Deliverables

| File | Specification |
| --- | --- |
| `out/monarch-commercial.mp4` | Main film · 1920×1080 · 60 fps · 65.0 s (3,900 frames) · H.264 High, CRF 16, yuv420p · AAC stereo 48 kHz |
| `out/monarch-social-15s.mp4` | Social cut · 1080×1920 vertical · 60 fps · 15.0 s (900 frames) · H.264, AAC stereo 48 kHz |
| `out/monarch-thumbnail.png` | Thumbnail / key art · 1920×1080 PNG |
| `public/audio/monarch-score.wav` | Original score & sound design · 48 kHz stereo 24-bit · −15.9 LUFS, −1.5 dBTP |
| `public/audio/monarch-social-score.wav` | Original social-cut score · 48 kHz stereo 24-bit · −14.3 LUFS, −1.1 dBTP |
| `docs/storyboard.md` | Scene-by-scene storyboard, copy and sound cues |
| `docs/qc-report.md` | Two QC iterations, fixes and verification results |
| `docs/asset-licensing.md` | Provenance and licensing of every asset |

---

## Compositions

| ID | Format | Length | Purpose |
| --- | --- | --- | --- |
| `MonarchFilm` | 1920×1080 @ 60 fps | 3,900 frames / 65.0 s | Main commercial |
| `MonarchSocial` | 1080×1920 @ 60 fps | 900 frames / 15.0 s | Vertical social cut |
| `MonarchThumbnail` | 1920×1080 still | 1 frame | Thumbnail / key art |

All animation is driven by frames (`useCurrentFrame`) so every render is deterministic. There is no CSS keyframe animation and no time-based randomness.

---

## Film Structure

| Time | Frames | Scene | What happens |
| --- | --- | --- | --- |
| 0:00–0:07 | 0–420 | **1 · Introduction** | Brass crown draws into the MONARCH wordmark. “Business moves fast.” → “Your finances should keep up.” A light seam opens the next scene. |
| 0:07–0:16 | 420–960 | **2 · The problem** | Six real document types (invoice, spreadsheet, receipt, purchase order, work record, payments) scatter in chaos, then collapse into a single brass beam. “Too many systems. / Too much manual work. / Too little visibility.” |
| 0:16–0:23 | 960–1380 | **3 · Meet MONARCH** | Crown and “Meet MONARCH.” → “Financial intelligence. Unified.” The genuine Overview screen takes centre stage and highlights the live cash-position statement. |
| 0:23–0:43 | 1380–2580 | **4 · Product showcase** | Eight live screens with camera moves and exact-coordinate highlights: Overview → Invoices → Reconciliation → evidence drawer → Expenses → duplicate-pattern view → Revenue → Finance assistant. |
| 0:43–0:54 | 2580–3240 | **5 · The bigger vision** | Three statements — “Less manual work.” / “More financial clarity.” / “Better business decisions.” — beside a connected-ledger diagram using six real workspace figures: 36 invoices, 8 open findings, $44,499 expenses, $101,800 collected, 5 inventory items, cited assistant answers. |
| 0:54–1:05 | 3240–3900 | **6 · Final brand reveal** | Crown, MONARCH wordmark and the tagline “Your business. Your finances. Under control.” Slow push, restrained sheen, fade to black. |

The 15-second vertical cut (`MonarchSocial`) compresses the same story into five beats — hook, brand, Overview, Reconciliation, the three-part promise, and the final lockup. See `docs/storyboard.md` for frame-accurate detail.

---

## Real Product Data in the Film

Every number on screen comes from the live MONARCH demo workspace, business **Northline Studio** (seeded demo data — not real finances):

- 36 invoices on record; 8 open findings totalling **$2,085** under review
- **$101,800** collected year to date; **$44,499** spend year to date; 5 inventory items ($1,554.50)
- Overview statement: **$866** net cash movement this month ($12,000 collected, $11,134 spent, $24,700 outstanding, $12,700 overdue across 4 invoices)
- Hero finding: **AF-2204 Atlas Freight** — 22 h billed vs 15 h approved, **+$595** variance ($1,275 expected, $1,870 billed), compared with purchase order **PO-ATL-115**
- Other real findings shown: duplicate invoice **MP-4482** ($1,240), arithmetic finding **FF-88** ($100), rate variance **BH-1026** (+$150)
- Finance assistant answer: **4 overdue customer invoices, $12,700 unpaid**, computed from records with citations

UI text and values are never retouched. All highlights (brass/rust outlines) are film overlays drawn in the app's own logical 1920×1080 coordinate space, on top of unmodified 3840×2160 (DPR 2) captures.

---

## Original Score & Sound Design

The score is 100% original and synthesized from raw oscillators and noise in plain Node.js — no samples, loops, libraries or third-party recordings.

- **Main film (65.0 s):** 90 BPM, D minor opening that resolves to D major for the finale. Sub drone, detuned additive pads, felt plucks, glass chimes, sub bass, soft kicks, ticks, impact booms and filtered-noise whooshes, all through a stereo comb/all-pass reverb.
- **Cue highlights:** logo impact 0.78 s; document collapse 15.1 s; reveal impact 16.0 s; product pulse starts 23.0 s; feature cut whooshes aligned with every section change; vision build 43.0 s; final riser 52.6 s → 54.0 s impact; fade 63.0–64.8 s.
- **Social cut (15.0 s):** faster restatement of the same motifs at 90 BPM with hits on the brand, Overview, Reconciliation and final lockup; mastered louder for mobile (−14.3 LUFS).
- **Mastering:** two-pass ffmpeg `loudnorm`, 48 kHz stereo 24-bit WAV.

Generate and master again with:

```bash
npm run audio
```

Sources: `scripts/generate_audio.mjs` (synthesis) and `scripts/master_audio.mjs` (loudness mastering). Objective audio QC: `node scripts/audio_qc.mjs` → `qc/audio_qc.log`, `qc/audio-main-wave.png`, `qc/audio-social-wave.png`.

---

## Project Layout

```
monarch-commercial/
├── public/
│   ├── captures/            40 genuine MONARCH screenshots (3840×2160) + manifest.json
│   ├── fonts/               IBM Plex Sans variable + IBM Plex Mono 500 (bundled, OFL)
│   ├── textures/            Procedural film-grain tiles (grain-0/1/2.png)
│   └── audio/               Synthesized + mastered WAV scores (raw + final)
├── src/
│   ├── film/                theme.ts, anim.ts, fonts.ts
│   ├── components/          Atmosphere, Brand, UiStage/FocusBox, PaperArtifacts
│   ├── scenes/              Intro, Problem, Reveal, Showcase, Vision, Finale
│   ├── social/SocialFilm.tsx
│   ├── thumbnail/Thumbnail.tsx
│   ├── Film.tsx             Main timeline: six Sequences + audio
│   ├── Root.tsx             Three registered compositions
│   └── index.ts             Remotion entry point
├── scripts/
│   ├── capture.mjs          Playwright capture of the live app (with cleanup)
│   ├── measure.mjs / measure2.mjs  DOM measurements for overlay alignment
│   ├── generate_audio.mjs   Original score synthesis
│   ├── master_audio.mjs     Two-pass loudness mastering
│   ├── audio_qc.mjs         Per-second RMS/peak/correlation + waveform images
│   ├── qc_frames.mjs        Batch stills from one bundle/browser
│   └── contact_sheet.mjs    Label-free 2×2 / 4×2 QC contact sheets
├── out/                     Final MP4s + thumbnail PNG
├── qc/                      Frames, contact sheets, logs, measurements, waveforms
├── docs/                    Storyboard, QC report, asset licensing
├── remotion.config.ts       JPEG q95, H.264 CRF 16, yuv420p, ANGLE, concurrency 4
└── package.json
```

---

## Commands

```bash
# 1. Start this project's Remotion Studio (http://localhost:3000)
npm run studio

# 2. Type check
npm run typecheck

# 3. Rebuild audio from scratch (synthesis + mastering)
npm run audio

# 4. Render deliverables
npm run render            # out/monarch-commercial.mp4
npm run render:social     # out/monarch-social-15s.mp4
npm run still:thumbnail   # out/monarch-thumbnail.png
```

On this machine the renders use the installed Google Chrome binary:

```bash
npx remotion render src/index.ts MonarchFilm out/monarch-commercial.mp4 \
  --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
```

If Remotion's own headless browser is available, the `--browser-executable` flag can be omitted.

---

## Capture Workflow

`scripts/capture.mjs` drives Chrome through `playwright-core` against the running MONARCH app (`http://127.0.0.1:5173`, API `http://127.0.0.1:8787`), signs in to the demo workspace, visits Overview, Invoices, Invoice AF-2204, Reconciliation + drawer, Expenses, Reports, Revenue and the Finance assistant, and writes 40 images at 3840×2160 (DPR 2) plus `manifest.json` with element bounding boxes in logical pixels. It also removes its own temporary assistant conversation after capture so the demo workspace is left unchanged. The MONARCH app itself was not modified.

---

## Notes

- **Demo data:** the film uses the seeded Northline Studio workspace. The app labels these records as demo samples; they are not real finances.
- **Rights:** all audio is original; fonts are SIL OFL 1.1; captures and brand marks belong to the MONARCH project. See `docs/asset-licensing.md`.
- **Remotion license:** Remotion is free for individuals and very small teams; check the current Remotion company-license terms before broadcasting or monetizing at company scale.
- **Third-party services:** none are needed to build, preview or render this project.
