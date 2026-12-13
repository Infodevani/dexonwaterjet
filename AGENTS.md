<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Waterjet migration
- Use TanStack file routes and the authenticated layout for production pages; preserve draft entry rows in the layout across report navigation.
- Keep production calculations and Excel/PDF helpers in src/lib and business screens in src/components/waterjet; imported Vite bootstrap files are not used.
- Use protected public.user_roles for staff permissions and RLS for production access; never place roles on profiles or client storage.
- Preserve the original Gateway photo model and register-reading prompt through the typed SDK, with server-side caller checks.
- Replace synthetic name/PIN identities with verified email accounts; preserve original user mappings only after a supplied export can be matched unambiguously.
- Require explicit date confirmation in the entry screen and normalize TP out of quality on manual entry, correction, saving and reporting; this keeps imports and edits consistent.
- Change the date search param from the authenticated layout with an unscoped navigate and `to: '.'`; the layout's own navigate resolves to `/` and bounces through sign-in, wiping the entry draft.
- Saved-lot deletion must use the selected row ID and verify returned deleted IDs before reporting success; this avoids silent RLS no-ops being shown as successful deletions.
- Keep TP meters in the single Grey Mtr column of main summaries and Register totals; shared report tables keep screen and exports consistent.
