# Security pass, v2

What I checked, what I found, and what I fixed, following the v2 handout's list.
Checked on 2026-11-30 against the code at the time of writing and the live Supabase
project.

## How the app keeps data private

Accounts are Clerk's. Every row in `places` and `items` has a `user_id` that the
database fills in from the Clerk session token's `sub`. The app never sends it.
Row-level security lets a signed-in person read and change only their own rows, and it
only lets an item go into one of their own places. The app's code never filters by
`user_id`, so the database's rules are the only thing deciding whose data you see. The
privacy test checks exactly that.

## 1. Every data path checks that you're signed in

| Path | Check | Where |
|---|---|---|
| Loading the stash | `auth.protect()` on the page, then `loadInventory` checks `auth()` itself | `app/inventory/page.tsx`, `lib/inventory-server.ts:19` |
| `addPlace`, `renamePlace`, `deletePlace` | `signedIn()` first, else "Your session ended" | `app/inventory/actions.ts` |
| `addItem`, `updateItem`, `deleteItem` | the same | `app/inventory/actions.ts` |
| `addToItem` (new in v2) | the same | `app/inventory/actions.ts` |
| Signed-out visitors | `proxy.ts` sends them to sign-in. It's for a clean redirect, not the access check, so nothing depends on it | `proxy.ts` |

v2 added no API routes. "Do I already have this?" and the suggestions run in the
browser, over the stash that was already loaded under row-level security, so they add
no new way to fetch data.

## 2. Grants and row-level security on both tables

Nikita ran these in the Supabase SQL editor on 2026-11-30:

```sql
select grantee, table_name, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('places','items') order by 1,2,3;

select tablename, policyname, roles, cmd from pg_policies where schemaname = 'public';
```

**Grants.** For `authenticated` (signed-in people) on both `places` and `items`, the
grants are DELETE, INSERT, SELECT and UPDATE. There are no rows at all for `anon`
(signed-out visitors).

- `anon` has nothing, as `20261117110100_restrict_inventory_grants.sql` intended.
- `authenticated` has only the four row operations. TRUNCATE, REFERENCES and TRIGGER,
  which row-level security doesn't cover, stay revoked.
- `postgres` (the owner) and `service_role` keep everything. These are Supabase's own
  admin roles. `service_role` skips row-level security, and its key is used nowhere: no
  code reads it, it isn't in the repo, and the README's setup puts only the app's four
  keys in Vercel. The app uses only the publishable key plus the person's Clerk token
  (`lib/supabase-server.ts`).

**Policies.** There are eight, all for `authenticated`, with one per operation per table:

| Table | Policy | Operation |
|---|---|---|
| items | People can read their own items | SELECT |
| items | People can add items to their own places | INSERT |
| items | People can change their own items within their own places | UPDATE |
| items | People can delete their own items | DELETE |
| places | People can read their own places | SELECT |
| places | People can add their own places | INSERT |
| places | People can rename their own places | UPDATE |
| places | People can delete their own places | DELETE |

Each checks `(select auth.jwt() ->> 'sub') = user_id`. Adding and changing an item also
require its place to be one of the person's own places
(`supabase/migrations/20261117110000_create_places_items.sql`).

**v2's migration** (`20261130120000_add_details_quantity.sql`) only adds two columns
with checks: `details` must be a JSON object of at most 2 KB, and `quantity` must be 1
to 99. It changes no grants or policies. The existing update policy covers the new
columns, because policies apply to whole rows.

**Tested:** `e2e/privacy.spec.ts` signs in two test users in separate browsers and
checks that neither sees the other's places or items, even with the other's IDs in the
URL. It passes against the live site with the rest of the e2e tests.

## 3. Keys and the deny rule

- Keys live only in `.env.local` on Nikita's laptop and in Vercel's environment
  settings. `.gitignore` excludes `.env*`, and `git ls-files | grep -i env` lists
  nothing.
- `.claude/settings.json` stops coding agents from reading the key files:
  `{ "permissions": { "deny": ["Read(./.env)", "Read(./.env.*)"] } }`. AGENTS.md also
  says no agent reads, prints or searches them by any means.
- `git grep -nE 'sk_(live|test)_|sb_secret_|service_role|SUPABASE_SECRET'` finds only
  the search patterns written in two planning docs, no keys. I ran the same scan before
  each v2 commit.
- The browser gets only the two publishable keys (Clerk's and Supabase's), which are
  meant to be public. The Clerk secret key is read only on the server.

## 4. Rate limits and token caps

The app calls no AI model or other paid API, so there's nothing to rate-limit or cap.
Photo recognition was the one idea that would have called a model, and it was left for
after v2.

## 5. What v2 added that takes input, and how it's checked

Anything a server action receives is treated as written by an attacker. The form's own
checks are only there to help the person.

- **Details:** `checkDetails` (`lib/inventory.ts`) refuses anything that isn't a plain
  object, any key that isn't one of that type's details, and any value that isn't on
  that detail's list. So `__proto__`, `user_id`, nested objects and another type's
  details are all refused. Only the cleaned object is saved, and the database adds its
  own object and size check.
- **How many:** `checkQuantity` accepts only a whole number from 1 to 99, and the
  database checks the same range.
- **Add N to that one:** `addToItem` checks the session and that its numbers are
  positive whole numbers that add up to at most 99. It updates only `quantity`, and only
  if the count is still what the form saw. Another person's item ID matches no row
  (row-level security), so it returns "changed somewhere else" and saves nothing.
- **Fixed columns:** `toRow` builds each insert and update from a fixed list of columns,
  so `id` and `user_id` can't be slipped in.
- **No raw HTML:** item names, place names and suggestions are shown through React,
  which escapes them. Nothing uses `dangerouslySetInnerHTML`.

## 6. Fresh-session review

A fresh agent that hadn't seen the build reviewed every v2 change (`11b0683..HEAD` plus
work not yet committed) for security problems that could actually be exploited. It used
the `/security-review` method: find likely issues, then keep only those it was at least
80% confident were real.

**Result: no high-confidence vulnerabilities.** It checked:
- `addToItem`
- crafted details objects
- slipping columns like `user_id` into inserts and updates
- tricks with How many
- the new "changed somewhere else" handling of error 42501
- deletes that now return the deleted IDs
- the check dialog and the portal that puts its button in the header
- autocomplete and the starter list
- icon colours taken from details
- the sign-in link and Reload button
- the migration
- what gets logged (error codes and messages, never tokens)

It found no path where one person could read or change another's data, and no new way
to inject script.

## Found and fixed during v2

- **Next.js 16.4.2 has a known vulnerability.** Next.js's own build check reported it.
  `npm audit` through IMC's mirror flagged nothing, but the mirror may not pass advisory
  data through. Patch releases up to 16.4.6 are available. **Not upgraded yet:** a
  framework upgrade the day before the fair is Nikita's decision, so it waits for their
  go-ahead.
- **A save or delete of something already gone** used to say "Couldn't save. Try again."
  forever. It now says "This changed somewhere else. Reload to see the latest." This
  isn't a security fix, but the deletes now confirm what they removed.
