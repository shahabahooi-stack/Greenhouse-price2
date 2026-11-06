<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep official proforma calculations in a pure shared module, and convert calculator/admin toman values to rial at the document boundary to prevent unit mismatches.
- Render company proformas as fixed A4 pages reused by print and browser-only dynamically imported PDF export, preserving Persian fonts and uploaded stationery.
- Per-square-metre proforma rates reuse the existing admin pricing state; do not introduce a separate source of prices.
