# Competitive interface research

**Scope:** 82 B2B products across financial operations, banking, accounting, productivity, data/AI and FP&A.
**Method:** first-party documentation, help centres, product tours, changelogs, published design systems and brand pages. No logged-in sessions and no pixel-level capture. Where a source described structure but not colour, the palette is marked *unverified* rather than guessed. Two products (Pilot, Height) had no usable interface evidence, and are recorded as such.
**Purpose:** decide what MONARCH should learn, and what it should refuse to copy.

---

## 1. What the field looks like

Five things recur across all 82 products, and they are the reason most of these interfaces are competent but interchangeable.

1. **The same dashboard card.** Rounded 12px surface, 1px border, a 10–11px letterspaced label, a 24–32px number, an arrow and a percentage. Used by BILL, Ramp, ChartMogul, Mosaic, Abacum, Rippling and most FP&A tools.
2. **A near-black canvas with one accent used everywhere.** Puzzle (dark-first), Vic.ai, Linear, Raycast, Vercel. Gold, lime, orange or violet applied to buttons, links, icons, charts and badges at once, which removes its ability to signal anything.
3. **Money in monospace at every size.** Vic.ai, Rho, Tipalti, Trovata. It reads technical, and at 11px it is harder to scan than tabular sans.
4. **Table-plus-sidebar, filters above.** Ramp, Brex, BILL, Navan, Tipalti, Center. The pattern is correct and nearly universal; the difference between good and bad is what the sidebar contains and whether the table can be saved.
5. **Multiple "pending" states with no shared vocabulary.** Tipalti (review, approval, payee approval, AP action, payment), Melio (bill approval vs payment approval), SAP Concur. This is the single most repeated usability failure in the category.

The products that feel a generation ahead — Mercury, Ramp, Linear, Stripe — are not doing more. They have **one accent, one strong hierarchy, and a state model you can learn once.**

---

## 2. Product-by-product notes

Confidence reflects interface evidence, not brand research. "Unverified" means the source did not publish the value.

### Payments, spend and AP

| Product | What the interface shows | Strongest decision | Weakest decision | Lesson for MONARCH | Confidence |
| --- | --- | --- | --- | --- | --- |
| **Stripe Dashboard** | Dense tables, resource tabs, filters, export, global search and a `?` shortcut sheet | Activity breakdown drills from a summary total to individual transactions for reconciliation | 2024 navigation reshuffle broke learned paths | Let any summary number drill into the rows behind it | High |
| **Ramp** | Status-tabbed Bill Pay (Drafts, For approval, Payment required, In-flight, History); global approval Inbox; saved column views | Columns configurable and saved as named views; layered date filters appear as removable chips | Approval work is split between Inbox and tables; Inbox omits incomplete items | Name queues by the next action, and save table views | High |
| **Brex** | Table plus right detail sidebar; Expenses has All / Not compliant / Pending my review | Assistant suggestions appear inside pickers and can become a rule; receipts, comments and log live in the detail rail | Screens and filters vary by plan and role | Put the evidence beside the field, not in a new page | High (layout) |
| **BILL** | Overview cards above list pages; deep links into prefiltered bills | Cards are deep links; approvals age by approver in 0–5 / 6–10 day buckets | Fixed insights charts, export only, no daily range | Make every dashboard card open a filtered list | High |
| **Expensify** | Chat-like Inbox plus spreadsheet reports; two coexisting products | Report preview card in chat with thumbnails and role-aware action | New and Classic navigation diverge | Do not run two vocabularies for one object | High |
| **Navan** | Six-tab accounting review; spend summary charts | "Ready to approve only" hides transactions missing receipts | Managers cannot partially reject | Completeness filter turns full review into exception review | High |
| **Coupa** | Supplier portal: Orders and Invoices tabs; upload-and-extract modal with persistent status | Extraction status survives navigation | PO-centric, icon-driven, buyer approvals elsewhere | Keep long-running work's state visible after navigation | Medium |
| **Tipalti** | Bills queue tabs; resizable document viewer beside the fields | Queue position ("3 of 12"), previous/next, copy reference | Five near-identical pending states | One queue, one status vocabulary, document beside fields | High |
| **SAP Concur** | Approvals → Invoices table; approval flow in a Details modal | Approval flow is editable in place, then offers the next invoice | Workflow buried in a submenu; three separate products | After a decision, move to the next item | Medium |
| **Melio** | Left sidebar Pay/Get Paid; sticky selection bar | Selecting bills raises a live count-and-total bar, then Review and pay | Bill and payment approvals are separate | Show the consequence of a selection immediately, with the total | High |
| **Stampli** | Vendor portal status columns; AP screen unverified | Conversation threads attach to the invoice | First-party AP screenshots scarce | Attach conversation to the record | Low |

### Accounting, close and AP automation

| Product | What the interface shows | Strongest decision | Weakest decision | Lesson for MONARCH | Confidence |
| --- | --- | --- | --- | --- | --- |
| **QuickBooks Online** | Avenir Next; off-white "tofu", deep-navy "fig"; light rail with +Create, Home, Feed, Reports | Reconcile view pairs statement and book rows, shows Cleared balance and Difference, per-row status until $0 | "Finish and accept the difference" can post an adjusting entry | Centre the one number that must reach zero | High |
| **Xero** | National 2 + Inter for figures; Xero Blue `#13B5EA`; customisable home | Statement line with suggested match, "other possible matches", and Find & Match as a fallback | Book transactions without a bank line need a separate screen | Show the matched pair and the alternatives | High workflow |
| **FreshBooks** | FreshBooks Blue `#0075DD`; airy widget dashboard | "Likely matches" modal with checkboxes, Confirm and continue | Manual entries do not appear in bank rec | Pairing checkboxes beat automatic matching for trust | High workflow |
| **Pilot** | **No interface evidence**: marketing and a gated demo only | — | Cannot be assessed | Record the gap; do not copy marketing imagery | None |
| **Puzzle** | Dark-first, chart-led; sidebar Inbox, Dashboard, Reports, Reconciliation | Reconciliation table puts the difference first, with an auto-validation check and "reconciled through" | Periods must be closed in order; later months stay locked | Ordering by the size of the gap is the right default | High |
| **Digits** | Monochrome with vivid green; Stabil Grotesk per case study; month timeline | Status tiles filter the account list; month-by-month icon timeline | Icon vocabulary overloaded, needs a legend | A month timeline is a better status than a badge | High workflow |
| **Vic.ai** | Dense invoice grid, orange approval accent | Selecting rows replaces column headers with actions; side drawer holds approval history | Gesture-only mobile approval | Row selection should reveal actions in place | High workflow |
| **HighRadius** | Module suite; exceptions-first routing | Auto-approve clean invoices, route exceptions, support in-email approval | Public UI evidence is gated | Exception routing is the product, not a feature | Low |
| **Zoho Books** | Zoho Puvi; blue accent; light/dark panes | Closing balance vs cleared amount with difference to zero and "reconcile later" | Only matched/categorised rows appear; undo forces reversal | Let a person pause reconciliation without losing work | High |
| **Oracle NetSuite** | Dense form-and-list UI; two-page bank matching and reconciliation | Account summary shows bank vs GL balance, unmatched count, matches to review; counts click through | Two-page flow; editing an amount unreconciles | Make every count a link | High workflow |
| **Sage Intacct** | Cash Management → Reconciliation → Account | "Amount to reconcile" is the single truth meter; zero enables the action | Cleared items sit "in transit"; three reconciliation methods | One meter, one enabling condition | High workflow |
| **Center** | Card-based expense hub; consolidated approval list | Audit engine flags exceptions, bulk-approve the rest, dynamic routing | Approval is list-centric; no receipt-versus-policy comparison in public docs | Bulk actions must show what was skipped | Medium |

### Banking and treasury

| Product | What the interface shows | Strongest decision | Weakest decision | Lesson for MONARCH | Confidence |
| --- | --- | --- | --- | --- | --- |
| **Mercury** | Summary-first home, balance card with graph/table toggle, dense transactions | Available, current and pending balances are defined separately, in place | The number of balance definitions needs a help article | Name the balance: spendable vs recorded | Medium |
| **Rho** | Summary boxes, dense table, right drawer | Available, current and pending-out shown together with status history | One-letter status codes need a legend | Status must be a word | Medium |
| **Wise Business** | Grouped balances by currency, jars and groups; one activity feed | One main account separates everyday currencies from set-aside money | "Main account" naming varies by region | Grouping is a form of explanation | Medium |
| **Airwallex** | Organisation switcher, favourited accounts, tabbed tables | Organisation overview surfaces action-needed items; one activity trail across entities | Repeated IA rename churn | Do not rename primary navigation after launch | Medium |
| **Plaid** | Developer-observability logs inside product-by-product navigation | 14-day request/response/webhook history, item debugger, audit logs | Developer-centric; no business-cash clarity | A system trail is a trust feature | Medium |
| **Modern Treasury** | Widget dashboard, side navigation, ⌘K quickswitch | Near-real-time balances and payment alerts drill into filtered records; reconciliation shown side by side | Object model mirrors the API | Side-by-side evidence is the reconciliation pattern | Medium |
| **Unit** | Utilitarian developer console; no public screenshots | Role-scoped transaction access plus export | No public interface evidence for its own dashboard | Scope by role at the data level | Low |
| **Increase** | Filterable tables; tabbed console | Available balance subtracts negative pending items, exposing holds | Dashboard hierarchy undocumented | Make holds and unsettled items visible | Medium |
| **Trovata** | Report-grade eight-column tables; four analysis tabs | Every row labels Pending vs Posted and shows native plus reporting currency | Power-user-heavy query language | Label the state and keep both amounts | Medium |
| **Settle** | Dashboard leads with a to-do list, three totals, two charts | Payments tab separates invoice amount, remaining balance, vendor received, due to vendor | AP-centric, not multi-bank | A to-do list is a stronger home than a chart | High |

### Productivity and SaaS

| Product | What the interface shows | Strongest decision | Weakest decision | Lesson for MONARCH | Confidence |
| --- | --- | --- | --- | --- | --- |
| **Linear** | Neutral high-contrast themes, dimmer sidebar, compact tabs; ⌘K and G-then-key | Right-click exposes actions and teaches the shortcut | Refresh reduced tabs to icons, hurting discoverability | Command menu as a second navigation layer | High |
| **Notion** | Configurable tabbed sidebar, fixed inbox, ⌘K | Hovering the page's right edge reveals a floating contents list | 25-item caps; deep trees scale badly | Contextual navigation beats more chrome | High |
| **Vercel** | Geist Sans/Mono; materials presets for radius/fill/shadow | Same tabs at team and project level; projects act as filters; ⌘K | Settings split across two levels | Level indicators matter more than more menus | High |
| **Retool** | Three-pane builder with inspector; theme tokens | `Mod+E` toggles selection mode | Two builder generations coexist | One mental model per object | High |
| **Airtable** | View bar with filter/group/sort on the right; row height as density control | `Space` expands the active record, `Esc` returns | 2025 reshuffle moved long-standing entries | Density is a user control | High |
| **Slack** | Aubergine default; Activity detailed or dense | Hover a channel to see which external organisations can access it | Notification load; they replaced red badges | State who can see a record | High |
| **Asana** | Three panes; sidebar grouped into Work, Agents, Strategy, Knowledge | Shortcut hints inside existing tooltips; usage quadrupled | One ever-growing sidebar made tools hard to find | Teach shortcuts in place | High |
| **Monday.com** | Grouped boards with coloured status columns | `Space` opens column view; arrows and Tab behave like a grid | Up to 100 views per board; collapsing header hides them | Cap the view model | High |
| **ClickUp** | Vertical rail plus multiple contextual sidebars | Hovering a rail icon previews its sidebar | Sidebar-on-sidebar, hierarchy churn | One rail, one sidebar | High |
| **Attio** | Sidebar sections plus record table; commands and search deliberately separate | A shortcut library lives in-app | Six sidebar sections plus two search entries | Two search entries is one too many | Medium |
| **Intercom** | Conversation list, thread, details; Chat vs Table layouts | ⌘K covers reply, note, macro, snooze, assign and navigation | Table still cannot filter by ticket state | Commands should include verbs, not only places | High |
| **Figma** | UI3: floating bottom toolbar, left nav, right properties | With UI minimised, the panel returns on selection and hides on deselect | Their own post-mortem: floating panels cramped small screens | Know when to return to fixed panels | High |
| **Raycast** | Keyboard launcher; action panel with groups and shortcuts | Typing in the action panel flattens groups into one fuzzy list | Frecency can bury commands | Show the shortcut beside the command | Medium |
| **Superhuman** | Minimal inbox, coloured dots, purple selection | Hovering a dot explains its meaning | Shortcuts cannot be customised | Explain symbols on hover | High |
| **Coda** | Page list plus canvas; breadcrumbs | Hovering the left edge reveals the hidden page list | Long page lists erode navigability | Hidden rails need an edge affordance | High |
| **Height** | **No interface evidence**: product discontinued September 2025 | — | — | — | None |

### Data, analytics and AI

| Product | What the interface shows | Strongest decision | Weakest decision | Lesson for MONARCH | Confidence |
| --- | --- | --- | --- | --- | --- |
| **Datadog** | Noto Sans UI, Roboto Mono; DRUIDS tokens; widget grid | Semantic "Consistent" palette pins a tag to one colour across charts | Consistent palette duplicates adjacent colours and lacks accessibility support | Stable series-to-colour mapping | High |
| **Metabase** | Card-grid dashboard with purple filter blocks | Clicking a mark cross-filters every connected card | Filter scope is easy to misread | State a filter's scope explicitly | High layout |
| **Mixpanel** | Purple `#7856FF`, ink `#1F2023`; report builder | Global vs inline filters make scope explicit per metric | Board filters do not apply to session replay | Scope labels prevent wrong conclusions | High |
| **Amplitude** | Blue `#0052F2`; Gellix display, IBM Plex Sans body | Each series carries its own measurement and filters | Only compatible visualisations are offered | Per-series definitions are honest | High |
| **Tableau** | Neutral base plus one bright highlight; tiled dashboards | "Use as filter" turns selected marks into controls | Only 30% of interactive links sit beside the chart they affect | Put the control beside the result | High |
| **Power BI** | Canvas of pinned tiles; Q&A box | Focus mode reveals every filter affecting a visual | Dashboards cannot be sliced | Show every filter that affects a number | High |
| **Supabase** | Green accent; scale of Studio surfaces; light/dark | Eight fixed categorical series, assigned in order, never cycled | A ninth series folds into "Other" | Cap categories honestly | High |
| **Snowflake** | Snowsight worksheet and results grid | Context selector shows the active role and warehouse at the point of query | One chart type per query | Show the context of a number | High layout |
| **Palantir Foundry** | Blueprint blue `#2D72D2`, 4px spacing, Source Sans Pro | Metric cards combine sparklines, conditional formatting and click-to-action | Builder-heavy; advanced formatting escapes to Vega | A metric card can be an action | High |
| **Perplexity** | Reading-first answer column with numbered citations | Domain source labels with hover explanation | Labels rate the domain, not the page | Label evidence, and say what the label means | High |
| **ChatGPT** | Conversational reading column; inline tables and charts | Tables get copy, expand and open controls; analysis is code-backed | No per-claim citation panel | Verification should be one click from the claim | High |
| **Claude** | Conversation plus artifact panel with version selector | Citations return the exact supporting passage per claim | Citation depth is an API capability, not always surfaced | Cite the passage, not the document | High |
| **Granola** | Document-first notes, transcript panel, ask bar | A magnifier beside a generated line jumps to the matching transcript quote | Web shares omit full transcripts | Every summary line should point to its source | High |
| **Harvey** | Thread with sources panel; answer and reasoning separate | Cite Check marks each citation verified / needs review / issue found | Sources redesign was visual only | Mark verification state per citation | High |
| **Hex** | Notebook beside app builder | Selecting chart points returns a filtered dataframe for downstream cells | Notebook/app duality doubles governance | Selection should produce an artefact | High |
| **Mode** | SQL editor, chart canvas, filters right | Report filters apply to all charts; visualisation filters stay private | Two similar filter types behave differently | Distinguish global from local controls | High |
| **PostHog** | Orange in light, yellow in dark; 4px spacing | "Weekend data excluded" badge confirms an active filter | Inline filters support AND only | A filter badge should say what it does | High |

### Go-to-market and FP&A

| Product | What the interface shows | Strongest decision | Weakest decision | Lesson for MONARCH | Confidence |
| --- | --- | --- | --- | --- | --- |
| **HubSpot** | Orange accent; Canvas components; top bar with +Create | Dashboard library offers prescribed reports with checkboxes | "More" overflow and tool-scoped settings | Recommend a starting dashboard | High layout |
| **Salesforce** | SLDS 2/Cosmos; app launcher plus horizontal nav; three-column records | Dashboards assemble report widgets; folders gate what can appear | Setup depends on admin-managed folders | Permissions should be visible where they apply | High |
| **Gusto** | Warm coral/teal, warm neutrals; Workbench system | Linear onboarding Q&A with recommendations; new-hire checklist | Settings split across three places | One settings home | High |
| **Rippling** | Plum/orange; dense enterprise UI | Dashboards recalculate by viewer visibility, showing an error where permission is missing | Permission complexity produces broken tiles | Handle permission gaps explicitly | High layout |
| **Deel** | Blue/purple/yellow; Bagoss brand; card-based | Onboarding card shows progress, next task and Continue | Settings moved into a tracker; duplicate paths | Persistent checklists beat one-time wizards | High |
| **Carta** | Black `#1A1A1A`, coral `#FF7D55`, warm white `#FBF8F7`; Inter in charts | Cap table reviewed from its own page with role defaults | Entity and permission complexity | A record should show who can see it | High |
| **Mosaic** | No public palette; grid-inspired system | Widget-first dashboard reuse | Management hides behind three-dot menus | Reuse is a feature of the data model | High layout |
| **Pigment** | Red/yellow/blue; DM Sans and Crimson Pro marketing | Page selectors at the board top update every widget live | Builder vs viewer permissions and public/private views | Selectors change the whole canvas | High layout |
| **Abacum** | Purple anchor, orange CTA, `#FAFAFA` surfaces | One shared layout across spaces, models and datasets, with a context drawer | Wholesale relayout forces relearning | Consistency of shell beats novelty | High layout |
| **Cube** | Spreadsheet workbooks; publish to dashboard | Published dashboards expose filters while hiding work in progress | Two dashboard vocabularies | One published-vs-draft model | High layout |
| **Datarails** | Widget-dense finance UI; products plus FinanceOS nav | Global reference date in the dashboard toolbar | Duplicate dashboard entry points | One global date, stated everywhere | High IA |
| **Jirav** | Orange accent, charcoal text; horizontal nav | Onboarding checklist deep-links to each setting | Checklist entry hidden below Settings | Put setup where it will be found | High layout |
| **ChartMogul** | Light surfaces, bright accents; report layout with graph, summary metrics, data table | Summary metrics show 30/60/180/365-day change above movement detail | Dashboard customisation behind a gear icon | Always show the comparison window | High layout |
| **Baremetrics** | Periwinkle accent; dense metric pages | Custom-metric editor with live preview and inline validation | Hover-only dashboard creation | Do not hide creation behind hover | High layout |
| **Zapier** | Orange `#FF4F00`; Degular display, Inter body; flow editor | Anchored setup tab preserves whole-flow context | Three workflow editing models | Keep one builder | High |
| **Framer** | Black/white plus blue `#0099FF`; five top-level views | Settings is a first-class view, not a modal | Breakpoint-scoped properties are easy to miss | Settings deserves the same rigour as content | High layout |

---

## 3. Comparison matrix

Ten dimensions, the products that lead on each, and what MONARCH took.

| Dimension | Leaders | What made them work | MONARCH decision |
| --- | --- | --- | --- |
| Navigation | Linear, Vercel, clickup (negative example) | One rail, one contextual sidebar, ⌘K as the second layer | One 236px rail with four groups, ⌘K command bar with shortcuts |
| Dashboard composition | Mercury, ChartMogul, Settle | A statement figure, then the facts behind it, then a queue | One hero figure with period and comparison, facts in a divided strip, action queue beside the chart |
| Financial tables | Stripe, Ramp, Trovata | Tabular figures, saved views, removable filter chips, stable columns | Right-aligned tabular figures, sentence-case headers, filter chips, density control on invoices |
| Typography | Stripe, Xero, Linear | One family for UI, one for display, figures aligned | Instrument Serif at ≥22px only, Instrument Sans tabular for money, JetBrains Mono for references only |
| Colour | Xero, Mercury, PostHog (negative) | A neutral base and one accent with a defined job | Pine brand, brass reserved for intelligence, green/red/amber/blue for money and risk only |
| Data visualisation | Amplitude, Datadog, Metabase | Stable series colours, stated scope, one highlighted series | One highlighted series, grey support series, no animation, every chart titled with its question |
| Records and evidence | Tipalti, Brex, Stampli, Harvey | Document beside fields; citations to exact passages | Evidence rail on findings, numbered sources in the operator, diff-pair on the invoice |
| Approval | Ramp, Navan, Center | Completeness filter, bulk only clean rows, show what was skipped | One finding queue, status filters, note required, findings never auto-applied |
| Search | Linear, Raycast, Superhuman | One entry point that covers places and verbs, shortcuts shown | ⌘K covers pages and actions, arrow keys, shortcut hints |
| Empty and error states | Linear, Coda | Name the next action; no decorative illustration | Every empty state names the creating action and why the data is absent |

### 3b. Company × dimension matrix

Twelve products that shaped the direction, compared on the dimensions that decide how an operational finance tool feels. Cells describe the interface, not the brand.

| Product | Density | Navigation | Money type | Surface treatment | Accent use | Table pattern | Approval model | AI presentation |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Stripe** | High | Left rail, resource tabs, global search | Tabular sans | Flat, hairline rules | Indigo for actions and links | Saved filters, summary drills to rows | Review queues | Assistant in context |
| **Ramp** | High | Rail plus status tabs, global Inbox | Tabular sans | Flat cards | Lime for primary action | Configurable columns, saved views | Inbox plus status tabs | Suggestions inside pickers |
| **Brex** | High | Rail plus right detail sidebar | Tabular sans | Flat | Near-monochrome | Table plus side panel | Review views by exception | Suggested by Assistant |
| **Mercury** | Medium | Rail plus account list | Tabular sans | Soft, low contrast | Violet/blue | Balance summary then transactions | — | — |
| **BILL** | Medium | Rail plus overview cards | Tabular sans | Cards | Blue | Deep-linked cards into filtered lists | Approver aging buckets | — |
| **QuickBooks** | Medium-high | Top bar plus left rail | Avenir Next, tabular | Rounded cards | Green reserved for logo | Statement/book pairing to zero | — | — |
| **Xero** | Medium | Top navigation plus widgets | Inter, tabular | Flat | Cyan for brand | Suggested match plus alternatives | — | — |
| **Puzzle** | Medium | Rail | Tabular (unverified) | Dark-first, flat | Minimal | Difference-first reconciliation | — | — |
| **Linear** | Compact | Rail plus ⌘K, G-shortcuts | Sans | Flat, dimmed sidebar | One accent, sparse | Dense lists | — | — |
| **Vercel** | Compact | Rail plus ⌘K, level tabs | Geist Sans/Mono | Material presets | Monochrome | Dense tables | — | — |
| **Datadog** | Very high | Rail plus widget grid | Mono for code, sans for UI | Dense, flat | Semantic series palette | Widget grid, tag colours | — | — |
| **Harvey** | Medium | Thread plus sources panel | Not published | Flat | Muted | Sources list per claim | Review and verification workflow | Answer, reasoning, Cite Check |

What the matrix shows: the products that feel premium are not the densest or the most colourful. They are the ones where **one dimension is clearly owned** — Ramp owns saved views, Harvey owns citation verification, Mercury owns balance semantics — and the rest stay quiet.

---

## 4. Pattern analysis

### Sidebar
Two levels is the maximum that stays learnable. ClickUp's rail-plus-multiple-sidebars and Attio's six sections show the failure mode: navigation becomes archaeology. Linear and Vercel succeed with a dimmed rail, strong active state and one contextual layer. The active state must be unmistakable — a tinted row, an ink label and a 2px brand bar — because the whole app is read against it.

### Dashboard
The universal KPI-card grid is the most templated pattern in the field. ChartMogul's contribution is the comparison window (30/60/180/365) printed next to the metric. Settle's contribution is leading with a to-do list. Mercury's is separating available from current. Combined: **one statement figure, its comparison, the facts behind it, and a queue of decisions.** Charts are support, not the headline.

### Financial tables
Stripe and Ramp prove that table configuration is a feature, not a preference. Needed: stable column order, right-aligned tabular figures, removable filter chips, one primary date control, a completeness filter, and row height as a user control. The failure mode is a table that looks dense but cannot be saved or filtered by state (SAP Concur, Power BI).

### Typography
The field splits into "neutral grotesque everywhere" (Linear, Vercel, Brex) and "branded display plus neutral UI" (Deel, Zapier, Amplitude). Mono for money (Vic.ai, Rho) trades warmth for technicality and hurts scanning at small sizes. The under-used move is a serif for the few places where a figure is a statement, and tabular sans everywhere it is a row.

### Colour
PostHog, Supabase and Datadog all hit the same wall: an accent used for both identity and data loses meaning. Datadog's "consistent" palette duplicates colours and lacks accessibility support. The lesson is subtractive: neutral canvas, one brand colour for actions, semantic colours for money, and a single separate accent for the intelligence layer.

### Data visualisation
The best charts answer one question and say so in the title. Amplitude's per-series definitions, Metabase's cross-filtering, Tableau's "use as filter" and Power BI's focus mode all serve comprehension. The common failure is a chart that shows everything and explains nothing. Animation adds nothing to a financial chart and delays the answer.

### Cards, buttons and forms
Cards became the default container, which destroyed hierarchy. Ruled sections with a heading and a line do the same job with less chrome and better density. Buttons should be 32–40px with one primary action per view. Form failures are consistent too: labels that vanish into placeholders, validation in a toast, and destructive actions without a typed confirmation.

### Modals and side panels
Tipalti, Brex and Stampli all prefer a persistent side panel for record detail. The modal is right for a short decision, the side panel for a record you read while keeping the list. Figma's UI3 post-mortem is the caution: floating panels that overlap content on small screens.

### Search and commands
One entry point that covers navigation and verbs, with shortcuts printed beside each command (Raycast, Linear, Superhuman). Two search entries (Attio) is one too many.

### AI interfaces
The strongest pattern in the entire study is Harvey's Cite Check and Granola's transcript jump: **a claim and its exact source, one click apart.** Perplexity labels evidence sources but only at domain level; ChatGPT tells users to verify but gives no per-claim panel. The design rules that follow: answer first, evidence beneath it, confidence stated in words, reasoning separable, and never auto-apply a high-stakes change.

### Notifications, empty states, responsive
Slack replaced red badges because they became noise; Asana teaches shortcuts in tooltips; Airtable and Element-style density controls prove that users want one interface at two densities. Empty states should be instructions, not illustrations. Responsive behaviour should preserve the record, not the chrome: on a phone, the sidebar leaves, the table scrolls, and the primary action stays.

---

## 5. What MONARCH adopted

1. **One reconciling number.** The difference on a finding pairs approved and billed, then states the variance with direction. The reconciliation desk leads with the value under review.
2. **Evidence beside the claim.** The finding rail shows the comparison table, the explanation, the recommendation, the records compared, and the decision, in one panel.
3. **Next-action queues.** Findings are ordered by severity and amount. Status vocabulary is closed and shared.
4. **Saved context, visible scope.** Period control on every financial view; a filter chip states when one invoice is in scope; permission notes sit where they apply.
5. **Tabular money, sentence-case labels.** No letterspaced caps, no mono amounts.
6. **One accent with a job.** Brass only appears for the intelligence layer (the operator, findings, suggested steps).
7. **⌘K that includes verbs.** Pages plus switch theme and sign out, with shortcut hints.
8. **A written standard, not a vibe.** `DESIGN.md` holds the tokens and component rules; contrast is checked.

## 6. What MONARCH deliberately did not copy

- Dark-first by default. The paper canvas is more readable for hours of numbers and differentiates from the dark-accent field.
- The rounded-card dashboard grid. Ruled sections and divided strips carry hierarchy better.
- Monospace money. Tabular sans reads faster in tables and does not signal "developer tool".
- Decorative gradients, glass and glow. None of them answer a question.
- An AI chat as the home screen. The home is a position; the operator is a room you enter.
- Automatic actions on findings. Every resolution requires a person and a note.
- Icon-only status codes (Rho, Digits). Every state is a word.

---

## 7. Implementation summary

| Area | Before | After |
| --- | --- | --- |
| Theme | Dark only, gold accent, background `#0a0b0c` | Light-first "paper and ink" with a full dark theme, persisted toggle |
| Type | Instrument Sans + mono money | Instrument Serif for statements and page titles, Instrument Sans tabular for money, mono for references |
| Surfaces | 12px rounded panels, gradients on primary buttons, blurred modals | 3–6px radii, hairline rules, no panel shadow, one overlay shadow |
| Colour | Gold used for brand, links, icons, charts | Pine brand for actions, brass for intelligence, four semantic tones, every value contrast-checked |
| Navigation | Three groups, no command surface | Four groups, open-finding count, ⌘K command bar, `/` shortcut |
| Overview | Five KPI cards above a chart | Statement figure, divided fact strip, cash chart, decision queue, activity, obligations |
| Reconciliation | Modal detail, uppercase labels | Difference-first desk with a statement strip, severity-ordered queue, filter chips, evidence sheet |
| Invoices | Table | Table with direction filter, status, density control, reconciliation signal, and a detail page with a facts rail |
| Reports | Tabbed cards | Document index plus statement layout with subtotal rules and per-report export |
| Operator | Chat panel | Conversation list plus 68ch transcript with ruled, linked sources |
| Settings | Tabs | Index plus ruled label/control rows, permissions stated in place |
| Charts | Gradient fills, animated | Flat, unanimated, theme-aware, stable series colours, titled with their question |

Files added: `DESIGN.md`, `RESEARCH.md`, `src/lib/theme.tsx`.
Files rebuilt: `src/index.css`, `src/components/ui.tsx`, `src/components/AppShell.tsx`, `src/components/charts.tsx`, `src/components/PeriodPicker.tsx`, `src/components/audit/FindingDrawer.tsx`, all pages, all form components.

---

## 8. Remaining weaknesses and recommended next steps

**Product and UX**

1. **No saved views on tables.** Ramp and Stripe prove the value. Add named views (filter + columns + density) to invoices and findings, stored per user.
2. **Keyboard coverage is partial.** ⌘K and `/` exist; row navigation, `j/k`, and `Enter` to open a finding do not. Add a documented shortcut layer and a `?` sheet.
3. **No inline evidence preview.** The finding rail shows evidence labels but cannot render the invoice PDF beside the comparison. A split view (document | fields) is the next big step in trust.
4. **Bulk actions are absent.** Approving clean findings one at a time will not scale past a few hundred bills. Add selection with an explicit "n skipped" summary.
5. **The operator cannot propose changes.** It answers and cites, but cannot draft a credit note or a reminder for approval. The next version should show a proposed action with a diff and a single approval gate.
6. **No export from the finding queue.** Reports export; findings do not. Auditors will ask.
7. **Session and stale business ids.** A page can request with an old business id before the session corrects it, producing a momentary "not found". Gate data queries on a resolved session.
8. **No period lock.** Accounting products lock closed periods; MONARCH can still edit history. Add a lock with an explicit, reasoned reopen.

**Craft**

9. **Empty and error states are better but not measured.** Add a view that lists every empty state and its copy so they are reviewed as a set.
10. **Chart accessibility.** Each chart has an `aria-label` and a summary, but no data table fallback. Add a disclosure with the same rows.
11. **Mobile tables.** They scroll horizontally. Convert the invoice and finding lists to stacked rows under 640px instead of relying on scroll.
12. **No print stylesheet for statements.** Reports are meant to be read; a print layout is a small, high-value addition.
13. **Density has two settings, not a preference.** Persist per user, and extend it to findings.
14. **Bundle size.** One 1.6MB JS chunk. Route-level code splitting would cut first load, which matters for the operator page.
15. **Design-system page.** The tokens exist in CSS and the doc, but there is no rendered specimen page for engineers to check against.
16. **Cache invalidation is blunt.** Every mutation invalidates the whole `['app']` tree, so resolving one finding refetches invoices, expenses, inventory and the operator. A key factory with targeted invalidation is the next engineering seam.
17. **Page files are large.** Settings (867 lines), Audit (729), InvoiceDetail (636) and Reports (635) each mix queries, state, layout and copy. Splitting each into a container plus section components would make the next change cheaper and safer.
18. **The summary strip is duplicated.** Invoices, Revenue, Expenses and Reports each re-implement the same divided totals block with slightly different label and note structure. One `SummaryStrip` primitive should own it.
