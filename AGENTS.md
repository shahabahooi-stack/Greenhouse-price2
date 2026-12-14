> [!IMPORTANT]
> Avoid rewriting published git history — force pushing, or rebasing/amending/squashing
> commits that are already pushed — so the project history stays intact. Keep the
> branch in a working state.

- The portal stores everything in the site's own Freebuff storage: records live in the D1 binding `DB` (JSON documents in `records`) and uploaded files live in the R2 binding `FILES`. Browser code calls `/api/db`, `/api/files`, `/api/session`, `/api/rpc` and `/api/chat/presence`; no external backend or third-party storage host is involved.
- Never trust client-supplied identities: the storage API derives the user from the `kk_session` cookie, enforces table policies server-side, and keeps password hashes and sessions in D1.
- Normalize partial personnel permission updates to explicit booleans within role limits before persistence; omitted sections must not produce invalid database writes.
- Apply personnel schema changes to the hosted database and provision private avatar buckets through Storage tools; synced source files alone do not create the schema required by sign-in.

- Scope calculation visual tokens and motion beneath its active-screen class; animate presentation-only numbers with reduced-motion support so other tabs and engineering values remain unchanged.

- Keep official proforma calculations in a pure shared module, and convert calculator/admin toman values to rial at the document boundary to prevent unit mismatches.
- Dynamically import the browser-only R3F parametric drawing behind ClientOnly; reuse input dimensions and gutter runs, keep visual framing separate from engineering BOM and clearly mark unfinished execution detail.
- Keep stored prices and formula inputs in toman; use the shared price-presentation boundary for thousand-toman UI and review snapshots, excluding percentages and weight factors, so existing saved prices retain their value.
- Classify price fields in a shared catalogue module using source keys and structure subcategories; render one deduplicated grouped price form so category changes never alter rates or material links.
- Derive visible price inputs from the current quote's material keys and selected metal dependencies; catalogue labels are presentation-only, and filtering must never delete stored prices.
- Store per-rate freshness metadata separately from numeric prices in the existing browser storage; legacy dates remain unknown, and age warnings never alter quote amounts or block issuance.
- Render company proformas as fixed A4 pages reused by print and browser-only dynamically imported PDF export, preserving Persian fonts and uploaded stationery.
- Derive per-square-metre proforma rates from selected BOM groups and the existing admin pricing state, rather than separate manual invoice rates, so metrage and issuance cannot diverge.
- Evaluate the owner's archived workbook relationships in a pure shared HyperFormula module; retain fractional quantities and source-cell provenance to make formula audits reproducible. HyperFormula is used under GPL-v3.
- Keep original workbook gaps and mismatched catalogue links visible and prevent final issuance for unresolved rules or missing prices, rather than inventing engineering relationships.
- Separate fans and roll-up into selectable quote groups without duplicate charges; apply profit once per group in toman and convert only at the official rial document boundary.
- Prebundle first-screen Radix controls and workbook dependencies alongside React in Vite to avoid mixed optimized React graphs during dependency discovery.
- Normalize steel pipe/profile quantities to linear metres before factory/plated conversion; keep separate mode-specific admin rate keys and require a known or admin-entered kg-per-metre factor for plated rates. Never apply this conversion to PVC, plastic, hardware or construction materials.
- Filter the price catalogue through the shared metal-mode selector and use mode-specific keys for legacy metal price fields too, so displayed units and quote rates stay aligned.
- Route explicitly identified plated pipe/profile thicknesses through the shared rate-key resolver in both pricing fields and metrage; never infer unknown thickness or overwrite other thickness rates.
- Share corridor geometry across drawings, BOM and proforma; aggregate two identical main halves and a perpendicular single-span corridor's selected skeleton/cover workbook groups with distinct provenance, preserving unresolved workbook relationships rather than fabricating quantities.
- Emit only explicitly identified corridor roof-window workbook rows in the independent corridor quote group until owner replacement rules arrive; exclude full skeleton/cover and mixed rows, keep main groups doubled, and block issuance while corridor rules are incomplete.
- Keep editable numeric drafts separate from valid dimension state and normalize Persian/Arabic digits so intermediate keystrokes do not clamp or corrupt lengths.
- Validate dimensions through the shared Zod schema before quote evaluation; preserve invalid drafts with field errors and suspend quoting, AI review and issuance rather than displaying stale prices.
- Derive drawing slope endpoints from shared gutter runs, and use one reusable dimension-arrow primitive for rotated site plans and orthographic elevations to keep corridor edges and lengths consistent.
- AI metrage review is advisory and explicitly user-triggered: authenticate each streaming request server-side, validate bounded snapshots, keep secrets/prompts server-only, preserve all prices and formulas, and persist gateway denial state without storing user snapshots.
- Keep owner sheet blanks and exact connector identity matching in one pure catalogue; expand existing BOM counts into thickness-specific raw weights before group profit, and keep pipe/bolt components separate to prevent duplicate charges and guessed mappings.
- Derive procurement in a pure module from selected BOM goods without services or profit; aggregate identical product specifications and units across uses and corridor (never shared rates or guessed diameters), retain detailed uses and separate quote groups, pool connector sheets by thickness, and carry unresolved-rule warnings into every export to avoid implying purchase readiness.
- Workdesk reads every section from its real database tables with no empty-result fallbacks; apply each pushed workdesk migration through the migration tool so missing tables surface as errors instead of silently hiding data.
