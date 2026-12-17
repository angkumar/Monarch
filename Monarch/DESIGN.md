# MONARCH design system

**Direction: Institutional ledger.** MONARCH is serious financial software for small businesses. It should feel like a calm, well-engineered working paper: warm paper, graphite ink, deep forest-green actions, muted sage support, and brass reserved for intelligence. Every screen is built for reading numbers accurately and making a decision.

This document is the contract for every screen. Tokens live in `src/index.css`. Shared components live in `src/components/ui.tsx`.

---

## 1. Principles

1. **Readable over decorative.** Typography is substantial and confident. No thin display faces, no tiny gray labels, no low-contrast text.
2. **One record, one truth.** Figures are computed from recorded transactions. Nothing is filled with placeholder numbers.
3. **Evidence beside the claim.** Bills, approved work, variance and the decision sit in the same flow.
4. **Density with air.** Tables and statements are compact, aligned and scannable, with clear section separation.
5. **Restrained color.** Forest green marks action and brand. Red, amber, blue and green mark money direction and state. Brass marks intelligence, the crown and demo context. Color never decorates empty space.
6. **Bordered, not floated.** Panels use a 1px hairline and a 6px radius. Overlays are the only shadows.
7. **Engineered, not trend-driven.** No purple/blue gradients, glowing buttons, glass panels, pill buttons, bento grids, floating cards, fake charts, stock photography or invented trust claims.

Light is the default. Dark is a true second theme for long evening sessions; both are first class.

---

## 2. Typography

MONARCH uses **IBM Plex Sans Variable** for all interface and display text. **IBM Plex Mono** is used only for identifiers, invite codes, shortcuts and raw technical text. There is no serif typeface in the product.

| Role | Size / line | Weight | Notes |
| --- | --- | --- | --- |
| Landing hero H1 | `clamp(44px, 5vw, 60px)` / 1.08 | 600 | `-0.025em` tracking, max ~13ch per line |
| Section display H2 | `clamp(28px, 2.6vw, 36px)` / 1.16 | 600 | `-0.02em` tracking |
| Page title | `clamp(28px, 2.2vw, 32px)` / 1.15 | 600 | `-0.02em` tracking |
| Section / panel title | 16px / 1.4 | 600 | `-0.01em` |
| Modal / sheet title | 19px / 1.35 | 600 | |
| Body and descriptions | 14px / 1.55 | 500 | App prose: 14px; landing/auth prose: 15–16.5px |
| Navigation item | 14px / 20px | 500; active 600 | 36px item height |
| Button label | 14px / 20px | 600 | Small 13px; large 14.5px |
| Field label | 13px / 18px | 600 | Hints 12.5px / 500 |
| Table header | 12px / 16px | 600 | Sentence case, no all-caps or tracking |
| Table cell | 13.5px / 20px | 500 | 13px in compact density |
| Financial table value | 14px / 20px | 600 | Right aligned, tabular |
| Primary figure | 40px / 1.05 | 600 | `-0.025em`, tabular |
| Secondary KPI | 18–22px / 1.2 | 600 | Tabular |
| Metadata / captions | 12.5px / 18px | 500 | Minimum 12px for dense labels |
| Eyebrow / kicker | 13px / 18px | 600 | Sentence case, no all-caps |
| Mono reference / ID | 12.5px / 18px | 500 | IDs, invite codes, shortcuts only; never amounts |
| Wordmark | 14.5px / 20px | 700 | Uppercase, `0.13em` tracking |

**Rules**

- Never use font weight 400 or lower for interface text. Weight 500 is the default; labels, headings and actions use 600–700.
- Never use essential text below 12px. Primary labels and table content use 13–14px.
- No condensed widths, no thin display fonts, no all-caps labels, no letterspaced micro-labels.
- Every amount, quantity, date, percentage and count uses tabular lining numerals (`font-variant-numeric: tabular-nums lining-nums`).
- Money stays in IBM Plex Sans. Monospace is for identifiers and technical data only.
- Headlines use balanced wrapping (`text-wrap: balance`). Line length for prose is capped near 70 characters.

---

## 3. Color

All values are live CSS variables. Light is `:root`; dark is `[data-theme='dark']`.

### Light — "Warm paper"

| Token | Hex | Use |
| --- | --- | --- |
| `--bg` | `#F4F1EA` | App canvas, landing ground |
| `--sidebar-bg` | `#EEECE5` | Navigation rail |
| `--surface` | `#FFFDF9` | Panels, tables, popovers, top bar |
| `--surface-2` | `#F8F6F0` | Table headers, inset rows, quiet bands |
| `--surface-3` | `#EEEAE1` | Hover, pressed, skeletons |
| `--ink` | `#191C1A` | Graphite headings and key figures |
| `--body` | `#343A36` | Default body and table text |
| `--muted` | `#4F5752` | Secondary text, labels, metadata |
| `--dim` | `#636A64` | Placeholders and least important meta; still AA |
| `--line` | `#DFDBD1` | Hairlines, table rules, panel borders |
| `--line-strong` | `#858B84` | Control borders and strong rules |
| `--brand` | `#123D32` | Deep forest primary, active nav, brand text |
| `--brand-hover` | `#1A4F41` | Primary hover |
| `--brand-soft` | `#E6ECE5` | Selected navigation, quiet brand surfaces |
| `--sage` | `#D8E1D8` | Supporting chart and selection tone |
| `--brass` | `#846229` | Crown, demo, intelligence surfaces only |
| `--brass-soft` | `#F4ECD9` | Demo banner, extracted-data notices |
| `--good` | `#1E6B48` | Money in, paid, resolved |
| `--warn` | `#86560B` | Review needed, potential issue |
| `--bad` | `#A23A2E` | Overdue, confirmed variance, loss |
| `--info` | `#2C5773` | Missing documentation, neutral system state |
| `--focus` | `#2C735F` | 2px focus ring, 2px offset |

### Dark — "Night ledger"

| Token | Hex |
| --- | --- |
| `--bg` | `#121412` |
| `--sidebar-bg` | `#161916` |
| `--surface` | `#1A1D1A` |
| `--surface-2` | `#202420` |
| `--surface-3` | `#282D28` |
| `--ink` | `#F2F1EB` |
| `--body` | `#D5D7D0` |
| `--muted` | `#A9AEA6` |
| `--dim` | `#90978F` |
| `--line` | `rgba(242,241,235,0.11)` |
| `--line-strong` | `#6B736B` |
| `--brand` | `#9AC9B5` |
| `--brand-fill` | `#9AC9B5` (graphite text `#0F1714`) |
| `--brass` | `#D2AE70` |
| `--good` | `#79C39B` |
| `--bad` | `#E89784` |
| `--warn` | `#DDB56C` |
| `--info` | `#91B7D8` |
| `--focus` | `#9AC9B5` |

**Rules**

- Primary actions are forest green (sage fill in dark mode), never brass.
- Brass is limited to the crown, demo labels/banner, the assistant, extracted-data notices and the insight rule.
- Chart series use brand, brass, info, good, bad, sage and neutral grays. No purple or unrelated hues.
- Status is always carried by text as well as color.
- Body and muted text meet 4.5:1 on paper and white. Control borders meet 3:1.

---

## 4. Space, shape, elevation

- Base unit: **4px**. Scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64, 80.
- Page margin: 32px desktop, 24px tablet, 16px mobile. App max width 1440px; landing max width 1240px.
- Sidebar 240px (off-canvas below 1024px). Top bar 56px, solid `--surface`, no blur.
- Page root gap 24px. Grid gap 16–20px. Section gap 32px.
- Panel padding 16–20px. Table cell padding 12px 16px (compact 8px 16px).
- Radius: **3px** badges and counts, **4px** buttons/inputs/chips, **6px** panels, **8px** command panel, **10px** modals and sheets, **999px** only for status dots, switches and avatars.
- Shadows: **none** on panels. Overlays use `--shadow-overlay` only.

---

## 5. Components

### Button

Default height **36px**, small **32px** (toolbars/table rows only), large **44px** (landing, auth, primary conversion actions). Padding 0 14 (small 0 11, large 0 18), radius 4, font 14/600 (small 13, large 14.5), icon 16, gap 8. One primary action per view. Variants: `primary` (forest fill), `secondary` (surface fill, strong border), `ghost`, `danger` (outlined red). No pills, gradients, glows or lift shadows. Links styled as buttons use `.btn` directly on `<Link>`; never nest a button inside an anchor.

### Inputs

Height **40px**, padding 0 12, radius 4, 14px/500, `--surface` fill, `--line-strong` border. Labels 13/600 above, 7px gap; hints and errors 12.5/500. Focus uses `--focus` border + soft ring. Textarea min 84–104px. Selects use a custom 10px chevron. Checkbox 16px. Switch 38×22px.

### Panels and cards

One level of card. Radius 6px, 1px `--line`, no shadow. Section header: 16px/600 title, 13px muted description, 16px padding. Use internal dividers and stat strips instead of nested cards. A stat strip is one panel with hairline-separated cells.

### Tables

Header 12px/600 muted on `--surface-2`, 10px vertical padding, sentence case, sticky. Rows 44px (compact 36px). Identity cells 13.5/600 ink; secondary text 13/500 muted. Numeric cells 14/600 ink, right aligned, tabular. Row actions are always visible and 36px; never hover-only. Clickable rows are keyboard-focusable and open on Enter or Space. Pagination/filter counts are 13/500.

### Badges and status

Badge 24px high, 12/600, 3px radius, 8px horizontal padding, 1px tone border at ~26% and 8% tone fill. Status is text with a 7px dot, 13/500. Closed vocabularies: Draft, Open, Partly paid, Overdue, Paid, Void; Open, Investigating, Resolved, Dismissed.

### Navigation

Sidebar 240px, `--sidebar-bg`, 1px right rule. Header 64px with wordmark. Workspace switcher 40px. Section labels 12/600 muted. Items 36px high, 14/500, 17px icons at 1.8 stroke, 10px gap, active weight 600 + `--brand-soft` + 2px forest left rule. Counts 12/600 right aligned. User block at bottom with 36px avatar, 13.5/600 name and 12.5 muted business. Top bar 56px solid with search trigger 36px, 16px icon, ⌘K hint; compact on mobile.

### Tabs and filters

Underline tabs 14/500–600, 22px gap, 2px brand underline on active; counts 12/600 in a 3px-radius token. Segmented control 38px tall with 30px options at 13/500–600. Filter chips 32px, radius 4, 13/500–600, no pill shapes. Density toggles use chips, not segmented pills.

### Modals and sheets

Modal max 580 (wide 780, xl 980), radius 10, 1px `--line-strong`, overlay `rgba(18,22,20,0.46)`, no glass blur. Header 20px, body 18px 22px, footer 14px 22px with top rule and `--surface-2` fill. Sheet: right side 480 (wide 680), header 20px 22px 16px, body 22px, footer 14px 22px. Titles 19/600, descriptions 13.5/500.

### Command bar

580px wide, top 16vh, radius 8, 1px strong border, solid overlay, no blur. Input 46px/15px, rows 38px/14px, group labels 12/600 muted, footer hints 12/500.

### Charts

IBM Plex Sans 12px/500 ticks, `--muted` color. 1px dashed grid lines, horizontal only. No axis lines. Tooltip: surface, 1px strong border, 6px radius, 12.5–13px text, tabular values. Max two highlighted series plus neutrals. Flat area fill at 10% max; no flashy gradients. Every chart answers the question in its title and includes an `aria-label` summary. Legend 12.5/500 with 4px line keys.

### Landing and auth

- Landing header 64px, wordmark, three plain navigation anchors, sign-in and primary account actions.
- Hero: outside-left copy column with 13px forest kicker, 44–60px/600 sans H1, 16.5px/1.65 prose, 44px buttons, three verifiable trust statements.
- Worked example panel: real-product density, 16px finding title, 26px variance figure, 13.5px table lines, 12.5px evidence metadata, no fake interactive buttons. Illustrative label is explicit.
- Sections: one consistent 28–32px/600 heading tier for all four content sections (How a finding is made, One record of what happened, Ask a question, What MONARCH does not do), 14.5–15.5px body copy, strong top rules, plain lists. Reserve the larger display step for the closing call to action. No invented customer logos, counts, certifications or testimonials.
- Auth: split layout with form column (max 420px) and a holdings/example aside on desktop. Inputs 40px, submits 44px, title 32px, supporting copy 13.5–15px.

### Empty and error states

Title 15/600 + one sentence naming the next action (13.5/500 muted) + button. No illustrations, no icon-in-a-circle. Error states state what happened and offer retry.

### Motion

120–190ms ease-out for state changes only: overlay/panel entry, toast, spinner, skeleton pulse. No page-load entrance animations. `prefers-reduced-motion` removes all animation.

---

## 6. Data rules

- Every figure names its period and comparison, or is marked as a spot value.
- Amounts are right aligned, tabular, two decimals in tables; KPI tiles may show whole units; `—` when absent; never `0` for unknown.
- Deltas show sign, value and reference: `+4.2% vs prior period`, never a bare arrow.
- A finding compares approved vs billed, then states variance and direction ("billed above approved").
- Evidence strength is stated in words (Strong, Moderate, Limited) from the recorded match score. It measures how directly the records support a finding, not a likelihood of fraud; the interface must say so where the score appears.
- Locked/void records stay visible and read-only with the reason.
- Demo data is marked in the top bar and by a banner; sample figures in the landing example are labelled illustrative.

---

## 7. Accessibility

- Every interactive element is reachable by keyboard with a visible 2px focus ring at 2px offset.
- `⌘K` and `/` open search; Esc closes overlays; arrow keys move through tabs, menus and command results.
- Landmarks: `header`, `nav`, `main`, `aside`, plus `aria-live` for toasts.
- Tables use `<th scope="col">`; numeric columns are marked in the header.
- Icon-only buttons have `aria-label` and `title`.
- Charts include a text `aria-label` summary of their data.
- Clickable rows expose keyboard focus and accept Enter and Space.
- Row actions are always visible so touch and keyboard users do not need hover.
- Minimum hit area: 36px desktop controls, 44px primary actions; touch-critical rows and inputs are 40–44px.
- Color is never the sole carrier of state.
