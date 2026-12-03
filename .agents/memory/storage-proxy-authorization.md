---
name: Storage proxy authorization
description: Authorization rules for server-side storage operations that bypass Supabase Storage RLS.
---

Authenticate the Supabase user, then confirm the exact file path is referenced by a record that the user can access under RLS before using the service-role client to read it. For uploads, prefer the user's RLS-scoped client; use service-role access only for a narrowly scoped operation after checking the corresponding permission and restricting the bucket path, file type, and size.

**Why:** The service-role key bypasses Storage RLS. A valid user token proves identity, but does not by itself prove permission to read or write an object.

**How to apply:** When Storage RLS cannot serve a permitted file, verify access using the same user's token against the owning domain record, then use the service-role client only for that confirmed object. Preserve the existing user-scoped RLS path for all other operations.
