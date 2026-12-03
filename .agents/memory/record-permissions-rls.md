---
name: Record permissions and RLS
description: Supabase row-level security requirements for delegated record edit and delete grants.
---

When a user receives per-module edit or delete permission, the corresponding RLS policies must let them select the rows they are allowed to manage. A mutation policy alone is insufficient when the table's SELECT policy hides those rows. The UI should also identify the affected employee and provide the appropriate filters.

**Why:** a delegated action can appear enabled in the interface while RLS silently makes another employee's rows invisible, leaving the manager unable to select or identify what they may manage.

**How to apply:** whenever adding record-level edit/delete grants, align the `SELECT`, `UPDATE`, and `DELETE` policies around the same permission helper, and make the record owner visible in the management view.
