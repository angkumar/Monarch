# MONARCH — Storyboard

Frame-accurate shot list for **MonarchFilm** (1920×1080, 60 fps, 3,900 frames / 65.0 s) and **MonarchSocial** (1080×1920, 60 fps, 900 frames / 15.0 s).

Design language: warm-paper MONARCH interface on a deep charcoal / forest stage, with ivory type, brass accents and restrained sage details. Typography is IBM Plex Sans (variable) with IBM Plex Mono 500 for technical labels. Every UI shot is a genuine, unmodified capture; highlights and labels are drawn above the image in the app's own logical 1920×1080 coordinate space.

---

## Main Film — MonarchFilm

### Scene 1 · Introduction
**0:00.00 – 0:07.00 · frames 0 – 420**

| Time / frames | Picture | On-screen copy | Sound |
| --- | --- | --- | --- |
| 0.00–2.50 s / 0–150 | Black stage fades in. Brass crown strokes draw on; the MONARCH wordmark rises letter by letter, tracked wide, with a soft specular pass. | Crown → **MONARCH** | Sub drone (D1/A1/D2) fades in with air texture; logo impact at 0.78 s; chime at 0.95 s. |
| 2.50–4.95 s / 150–297 | Wordmark lifts and recedes. First line rises into place inside a mask. | **Business** / **moves fast.** | Felt pluck D4 at 2.62 s; tick/riser bed. |
| 4.95–6.50 s / 297–390 | Second line enters; brass highlight on “keep up.” Soft D-minor pad warms the stage. | **Your finances** / **should keep up.** | Pad opens at 4.5 s; plucks 5.04 / 5.36 s; chimes. |
| 6.50–7.00 s / 390–420 | A fine brass seam opens along the centre line and the image dissolves through the light seam. | — | Filtered-noise whoosh 6.26–6.92 s; drone carries over. |

### Scene 2 · The Problem
**0:07.00 – 0:16.00 · frames 420 – 960**

| Time / frames | Picture | On-screen copy | Sound |
| --- | --- | --- | --- |
| 7.00–8.27 s | Six “paper” document cards fall/scatter across the stage, connected by tangled brass/sage lines; small labels sit above each card. | — | Drone continues; clock ticks begin at 90 BPM (tick/tock panned); soft heartbeat kicks. |
| 8.27–11.40 s | Chaos builds. Three problem statements enter sequentially in the lower-left corner while the cards drift and overlap. | **01** Too many systems. **02** Too much manual work. **03** Too little visibility. | Accents at 8.27 / 9.83 / 11.40 s; ticks and heartbeat continue. |
| 11.40–14.83 s | Connecting lines are pulled toward a single vanishing point at centre; cards gather; the tangle resolves into one brass beam. | (statements hold, then fade) | Low pad enters 10.8 s; gather whoosh 14.2–15.0 s; rising sweep tone. |
| 14.83–16.00 s | Collapse point flares and streams toward the centre seam; the stage fades to dark. | — | Sub accent at 15.12 s; second riser 15.42–15.99 s into the reveal impact. |

### Scene 3 · Meet MONARCH
**0:16.00 – 0:23.00 · frames 960 – 1380**

| Time / frames | Picture | On-screen copy | Sound |
| --- | --- | --- | --- |
| 16.00–18.50 s / 0–150 | Brass light seam opens from the previous collapse point. Crown draws between two short rules; “Meet MONARCH.” rises in two masked halves. | **Meet MONARCH.** | Reveal boom 16.0 s; Dm9 pad, bass D2; chimes 16.12 / 16.24 s. |
| 18.80–20.00 s / 168–240 | “Meet MONARCH.” exits fully (by local frame 142). The section lock-up and headline enter; the genuine Overview screen rises into a 1728×930 stage window (x 96, y 306) at full 1920×1080 framing. | Crown + **MONARCH** / FINANCIAL INTELLIGENCE / **Financial intelligence.** **Unified.** | Chord change to B♭maj7 at 18.7 s; platform impact 18.82 s; chimes + plucks. |
| 20.00–23.00 s / 240–420 | Slow vertical drift on the full-width app. Brass FocusBox highlights the live cash-position statement (logical x 392, y 239, w 1376, h 223): $866 net cash movement, $12,000 collected, $11,134 spent, $24,700 outstanding, $12,700 overdue. | (headline holds) | Fmaj9 pad at 20.9 s; soft kicks 19.1 / 20.4 / 21.7 s; whoosh 22.28–22.96 s. |

The camera stays at zoom 1.0 so the sidebar, top bar and all five statement cells remain inside the app frame; no blank paper gutter is shown.

### Scene 4 · Product Showcase
**0:23.00 – 0:43.00 · frames 1380 – 2580**

Each feature has its own header (number, name, headline, right-aligned supporting line) above a 1728×908 stage window at (96, 154). Segments click in and out through the dark stage with a 7-frame fade each side (10 on first/last) so headlines never double-expose. Camera moves are eased frame functions.

| # | Time / frames (global) | Header copy | Real screen & camera | Highlight (logical app coordinates) | Sound |
| --- | --- | --- | --- | --- | --- |
| 01 | 23.00–26.80 s / 1380–1608 | **01 Overview** — *Every figure, in one view.* “Collected, spent, outstanding and overdue — computed from recorded transactions.” | `overview-top.png`: starts close on the cash statement, pulls back to the full dashboard. | Brass box around statement x 392 y 239 w 1376 h 223. | Showcase boom 23.0 s; Dm9→B♭→F→C pads (90 BPM); bass, kick, ticks, felt-pluck motif; cut whoosh 26.72 s. |
| 02 | 26.80–30.20 s / 1608–1812 | **02 Invoices** — *Every invoice. Every balance.* “Customer invoices and vendor bills, with payments, due dates and open findings attached.” | `invoices-top.png`: wide table view, pushes toward row 5. | Brass box around CS-7719 row x 397 y 809 w 1366 h 63 (1 open finding link). | Cut whoosh 30.12 s; bass F→C; accents. |
| 03 | 30.20–32.10 s / 1812–1926 | **03 Reconciliation** — *Every vendor bill, checked against the evidence.* “Purchase orders, contracts and approved work records, compared line by line.” | `audit-top.png`: camera holds the review card, tabs and findings list. Top framed cleanly below the description, right edge inside frame. | Brass box around AF-2204 row x 398 y 772 w 1364 h 100. | Cut whoosh 32.02 s; accent 32.08 s. |
| 04 | 32.10–35.40 s / 1926–2124 | **03 Reconciliation** (same chapter) | `audit-finding-af2204.png`: evidence drawer slides/fades in and camera pushes toward the difference table, then drifts down through compared lines and next step. | Rust box around the variance cell x 1688 y 163 w 207 h 101: **+$595.00** (expected $1,275.00, billed $1,870.00). | Soft accent + slide whoosh 32.26 s; plucks; bass B♭/C. |
| 05 | 35.40–37.07 s / 2124–2224 | **04 Expenses** — *Spending, checked against its own history.* “Categories, recurring charges and unusual amounts, surfaced from the ledger.” | `expenses-top.png`: pushes from the month view into the top KPI strip. | Brass box around the “Unusual charges” cell x 1549 y 241 w 217 h 141. | Cut whoosh 35.32 s; accent 35.42 s; Dm9. |
| 06 | 37.07–38.60 s / 2224–2316 | **04 Expenses** (chapter continues) | `expenses-mid.png` (scrolled ledger): camera eases across duplicate ledger rows and the patterns panel. | Two boxes: duplicate rows x 395 y 708 w 828 h 118 (rust) and first “Patterns to review” card x 1240 y 806 w 528 h 114 (brass). | Cut whoosh 37.02 s; accent 37.1 s; chimes 33.72 / 34.06 s fall earlier in the bed; B♭. |
| 07 | 38.60–41.00 s / 2316–2460 | **05 Revenue** — *Cash collected, clearly in view.* “Collected against billed, with overdue accounts and next follow-ups in one view.” | `revenue-top.png`: camera moves down from the header to the collected/outstanding strip and ledger. | Brass box around revenue statement x 392 y 239 w 1376 h 144. | Cut whoosh 38.52 s; accent 38.6 s; F→C; plucks. |
| 08 | 41.00–43.00 s / 2460–2580 | **06 Finance assistant** — *Ask your own numbers. Get cited answers.* “Answers computed from your records, with the source behind every amount.” | `assistant-answer.png`: camera settles on the computed answer and its source panel. | Brass box around cited answer x 722 y 420 w 652 h 218: “4 overdue customer invoices, $12,700 unpaid.” | Cut whoosh 40.92 s; plucks 41.0 / 41.33 s; 42.30–42.98 s riser into the vision chapter. |

The last segment fades fully out over its final 10 frames before Scene 5 begins.

### Scene 5 · The Bigger Vision
**0:43.00 – 0:54.00 · frames 2580 – 3240**

| Time / frames (local) | Picture | On-screen copy | Sound |
| --- | --- | --- | --- |
| 0.00–0.73 s / 0–44 | Dark stage returns; vertical divider reveals; chapter eyebrow at left; the connected-ledger diagram draws its rings and beams at right with the crown at centre. | **The connected ledger** | Vision impact 43.0 s; B♭maj9 pad; bass; ticks begin. |
| 0.37–3.40 s / 22–204 | Statement 01 enters: two masked lines plus supporting sentence. The **Reconciliation** node and its beam light brass. | **01 / 03** **Less manual** / **work.** “Every vendor bill is compared with the purchase order, contract and approved work behind it.” | Chime + accent 43.38 s; 16th-note glass arpeggio begins; B♭→F pads at 45.8 s. |
| 3.17–6.40 s / 190–384 | Statement 02 enters; nodes for **Invoices**, **Expenses** and **Revenue** light brass together. | **02 / 03** **More financial** / **clarity.** “Invoices, expenses, revenue, inventory and findings share one operating view.” | Chime + accent 46.18 s; Cadd9 pad at 48.6 s; pulses. |
| 6.40–10.10 s / 384–606 | Statement 03 enters; all six nodes light. The brass arc completes its pass around the ledger; motes travel along the beams into the crown. | **03 / 03** **Better business** / **decisions.** “One intelligent operating environment for the whole business.” | Chime + accent 49.42 s; Dm9 pad 51.4 s; build from 52.62 s: riser + two sweep tones. |
| 9.00–11.00 s / 540–660 | “One operating picture” and the footer metric line hold, then the scene fades out to black. | Footer: “Figures from the Northline Studio demo workspace · Dec 16, 2026” | Bar raises from 52.9 s into the finale impact at 54.0 s. |

Diagram nodes use real workspace data: Invoices **36 on record**; Reconciliation **8 open findings**; Expenses **$44,499 recorded**; Revenue **$101,800 collected**; Finance assistant **Answers with sources**; Inventory **5 active items**.

### Scene 6 · Final Brand Reveal
**0:54.00 – 1:05.00 · frames 3240 – 3900**

| Time / frames (local) | Picture | On-screen copy | Sound |
| --- | --- | --- | --- |
| 54.0–55.0 s / 0–60 | Finale stage warms with forest light. Brass crown draws on above centre; horizon rule fades in. | — | Finale impact 54.0 s; D major add9 pad + high pad; bass D2; chimes 54.16 / 54.28 / 54.42 s. |
| 54.67–56.00 s / 40–120 | MONARCH wordmark reveals letter by letter at 152 px, tracking 0.185 em. | **MONARCH** | Plucks D4–A4–F♯4–D5 from 54.07 s; gentle pulse under the tagline. |
| 56.17–58.00 s / 130–240 | Brass rule draws. Tagline enters in three parts, “Under control.” highlighted. | **Your business.** **Your finances.** **Under control.** | Plucks + chimes continue (F♯5, A5, D6). |
| 57.40–63.00 s / 204–540 | Small lock-up completes; slow push-in (scale 1 → 1.026) and a restrained specular pass across the wordmark. | FINANCIAL INTELLIGENCE. UNIFIED. | Pads sustain; high pad from 56.3 s; bass refresh at 60.2 s. |
| 63.43–64.53 s / 566–632 | Deliberate fade to black. | — | Score fades 63.0–64.82 s; last frames silent black to 65.0 s. |

---

## Social Cut — MonarchSocial

1080×1920 vertical, 60 fps, 900 frames / 15.0 s. Safe margins: 64 px sides, brand lock-up at top (y 78), bottom ~250 px kept free of critical text for platform interface.

| Time / frames | Beat | Picture | Copy | Sound |
| --- | --- | --- | --- | --- |
| 0.00–1.43 s / 0–86 | **Hook A** | Dark stage, brass crown at y 148, two-line headline rising in masks, brass rule. | **Business** / **moves fast.** | Opening boom 0.12 s, chimes, Dm pad + drone, heartbeat kicks begin 0.55 s. |
| 1.40–3.03 s / 84–182 | **Hook B** | Same lock-up; second line in brass. | **Your finances** / **should keep up.** | Accent at 1.4 s; whoosh 1.3–1.74 s. |
| 2.97–3.73 s / 178–224 | **Brand** | Crown + centred “Meet MONARCH.” with brass rule. | **Meet MONARCH.** | Impact 2.96 s; B♭ pad from 2.65 s. |
| 3.70–7.03 s / 222–422 | **01 Overview** | Section header “01 — Overview”; headline; supporting line; product window showing the full Overview content column (x 392–1768 logical) with a brass outline on the $866 statement; three real stats below. | **Every figure,** / **in one view.** “Collected, spent, outstanding and overdue — computed from recorded transactions.” Stats: **36** invoices on record · **$101,800** collected, year to date · **8** open findings | Cut accent 3.72 s; Fmaj9 pad; 8th-note felt-pluck motif; ticks; whoosh 3.52 s. |
| 7.00–10.33 s / 420–620 | **02 Reconciliation** | Section header “02 — Reconciliation”; headline; support. Phase A: full content column of the Reconciliation screen with AF-2204 row boxed. Phase B: cut into the evidence drawer; camera keeps the whole 680 px drawer inside the frame, zooming 1.72→1.85 with a downward drift; +$595 variance boxed in rust. Three evidence counts below. | **Every bill.** / **Checked.** “Purchase orders, contracts and approved work — compared line by line.” Stats: **2** purchase orders · **3** contracts · **3** approved work records | Impact 7.0 s; whoosh 6.8 s; slide whoosh 7.66 s; Cadd9 pad 8.0 s; ticks build. |
| 10.30–12.93 s / 618–776 | **03 Promise** | Section header “The connected ledger.” Three numbered statement blocks enter one after another; below, the crown sits in a slowly turning brass/sage ledger ring with a single line beneath. | **01** Less manual work. **02** More financial clarity. **03** Better business decisions. / “One intelligent operating environment.” | Whoosh 10.06 s; impact 10.3 s; Dm9→Cadd9 pads; accents 10.72 / 11.22 / 11.72 s; 16th ticks. |
| 12.93–15.00 s / 774–900 | **Finale** | Crown draws, MONARCH wordmark reveals, brass rule draws, two-line tagline and small category lock-up enter. Fade to black 14.6–14.9 s. | **MONARCH** / **Your business. Your finances.** / **Under control.** / FINANCIAL INTELLIGENCE. UNIFIED. | Riser 12.14–12.96 s → final impact 12.9 s; D major pads; chimes at 13.02 / 13.14 / 13.48 / 13.82 / 14.16 s; fade 14.32–14.88 s. |

---

## Typography & Palette Reference

| Token | Value | Use |
| --- | --- | --- |
| Stage black | `#040706` | Base background |
| Charcoal / forest | `#0B100E`, `#123D32`, `#1A5544` | Stage gradients, halo, finale |
| Brass | `#D2AE70` (deep `#A9854F`) | Accents, highlights, key words |
| Ivory / paper | `#F4F1EA` / `#FFFDF9` | Headlines and UI captures |
| Sage | `#9AC9B5` | Ledger beams and secondary accents |
| Rust (variance) | `#A23A2E` | Real variance highlight on +$595 |
| Headline faces | IBM Plex Sans 600, tracking −0.034 to −0.052 em | All display copy |
| Technical labels | IBM Plex Mono 500, tracking 0.04–0.1 em | Counters, eyebrow numerals |
