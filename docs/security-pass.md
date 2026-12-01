# Security pass, v2

What I checked, what I found, and what I fixed, following the v2 handout's list.
Checked on 2026-11-30 against the code at the time of writing and the live Supabase
project. Updated on 2026-12-01 for **Add from photo**, the app's first model call, in
sections 1, 2, 4, 5 and 6.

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
| `POST /api/photo-read` (Add from photo) | the request's `Origin` must be the app's own host, else 403. Then `auth()`, else 401. Both come before the photo is read, counted or sent anywhere | `app/api/photo-read/route.ts` |
| `addItems` (Add from photo's save) | `signedIn()` first, else "Your session ended" | `app/inventory/actions.ts` |
| Signed-out visitors | `proxy.ts` sends them to sign-in. It's for a clean redirect, not the access check, so nothing depends on it | `proxy.ts` |

"Do I already have this?" and the suggestions run in the browser, over the stash that was
already loaded under row-level security, so they add no new way to fetch data.

`/api/photo-read` is the app's only API route.
- **Why it isn't a server action:** Next.js sends a tab's server actions one at a time,
  and a photo read can take tens of seconds.
- **The origin check:** a route handler doesn't get a server action's built-in origin
  check, so it compares `Origin` with the host itself (`sameOrigin` in `lib/photo.ts`).
  A request without an `Origin` header is refused too. Browsers always send one on a
  POST from a page.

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

**Add from photo's table** (`20261201100000_create_photo_reads.sql`): `photo_reads`
holds one row per photo read: `id`, `user_id` (from the token's `sub`) and `created_at`.
It's what the daily limit counts.
- **Policies:** "People can read their own photo reads" (select) and "People can record
  their own photo reads" (insert), both for `authenticated` on the same `sub` check.
- **No update or delete policy, and those grants are revoked,** so no one can remove a
  read to reset their count.
- **Grants:** `anon` gets nothing. `authenticated` loses TRUNCATE, REFERENCES and TRIGGER,
  as on the other tables, plus UPDATE and DELETE.

Nikita checked the policies in the live database on December 1:

```sql
select policyname, roles, cmd from pg_policies where tablename = 'photo_reads';
```

| policyname | roles | cmd |
|---|---|---|
| People can read their own photo reads | {authenticated} | SELECT |
| People can record their own photo reads | {authenticated} | INSERT |

Those are exactly the migration's two policies. There's no update or delete policy, so no
one can remove a read to reset their count.

The grants, from the same day:

```sql
select grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'photo_reads' order by 1,2;
```

- **`authenticated`:** INSERT and SELECT only.
- **`anon`:** no rows at all.
- **`postgres` and `service_role`:** everything, as on the other tables. They're Supabase's
  own owner and admin roles, and the app uses neither.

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

Until December 1 the app called no model. **Add from photo** sends each photo to Claude
(`claude-opus-5-5`) through Anthropic's Messages API, so it has these limits:

- **Rate limit:** 50 photo reads per person per rolling 24 hours.
  - The route records the read in `photo_reads` first, then counts the person's rows from
    the last 24 hours. Past 50 it refuses with "That's 50 photos today", before the model
    is called.
  - Recording first means reads sent at the same moment each see the others, so a burst of
    them can't all slip under the limit. The fresh review found that the first version
    counted before recording, which a script could race (section 6).
  - Failed and refused reads count too.
- **Token cap:**
  - The answer is capped at `max_tokens: 8000`, at effort `low`.
  - The input is bounded by the photo. The browser shrinks it to at most 2000 px on the
    long edge, and the route refuses one over 3 MB. Claude reads an image of that size
    as at most about 4,800 tokens.
  - At most 30 finds are kept.
- **Time:** the route stops waiting for the model after 45 seconds. Cancel in the
  browser aborts the request.
- **Spending limit:** the Anthropic account's monthly spending limit caps the total, as the
  handout asks. Nikita expects few people to use the feature.
- **Cost:** a typical read should cost about 4 to 8 cents (an estimate). The worst case,
  with the whole token cap used, is about 19 cents, so at most about $9.50 a person a day.
  The spending limit caps the total.
- **The key:**
  - `ANTHROPIC_API_KEY` is read only by the server (`app/api/photo-read/reader.ts`) and
    has no `NEXT_PUBLIC_` prefix, so it's never in the browser's code.
  - Nikita writes it into `.env.local` and Vercel themself.
  - Error logs record the API's status and the start of its error text, never the key.
- **The photo isn't kept.** It goes to Anthropic for that one request, and the app
  stores nothing of it.
- **Checked on the live site:** on December 1 at 11:16, a real photo of Nikita's desk,
  read as test user C, came back with 11 finds in 9.4 seconds (`e2e/photo-live.spec.ts`).
  - **The first two keys failed.** The first was a work gateway key, and the second a
    copy that Vercel stored wrongly. Both failed with "invalid x-api-key" before any
    model ran, so they cost nothing.
  - **A personal key fixed it.** The work key was removed from the project.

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

**Change look** (December 1) takes a place's drawing and colour.
- `changePlaceLook` checks the session.
- `checkPlaceLook` (`lib/places.ts`) accepts only the five drawings and six colours, and
  the database checks the same lists (`20261201160000_add_place_look.sql`).
- It updates only those two columns. Row-level security's existing update policy keeps
  each person to their own places.

**Add from photo** takes three new kinds of input:
- **The photo:** it must be a non-empty `image/` file of at most 3 MB, checked from the
  request's `Content-Length` and again after parsing.
- **The model's answer:**
  - It's treated like input from an attacker, since a photo could contain text written
    to steer the model.
  - Structured output limits it to the four types and to detail values from `DETAILS`.
    Then `cleanFinds` (`lib/photo.ts`) checks it again on the server: names with
    `checkItemName`, details with `detailsForKind`, How many outside 1 to 99 set to 1,
    and at most 30 finds.
  - The answer is only shown in a list to check. Nothing is saved until the person
    presses Add.
- **What the browser sends back to save:** `addItems` runs every row through
  `checkFindDrafts`, which uses the same `checkItemInput` as the add form. It refuses an
  empty list or more than 30 rows. The rows go in as one insert, with row-level security
  checking each place, so a tampered row saves nothing at all.

**The test-only switch:** `E2E_FAKE_PHOTO_READER=1` is set only in Playwright's
web-server environment, never on Vercel. It replaces the model with a fixed answer and
counts reads in memory. If it were ever set in production, no model would be called, so
there would be no cost. The origin and sign-in checks still run, and the fixed answer
goes through the same checks.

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

**Add from photo, December 1.** Another fresh agent reviewed the new code
(`dd17d42..55f8c3d`) the same way. It checked these threats deliberately:
- reaching the model while signed out, from another site, or without being counted
- saving into someone else's place, or saving data the server doesn't check
- the model's answer, or text in a photo, doing anything beyond a bad list of finds
- the key reaching the browser or the logs
- the test-only switch
- `photo_reads`' grants and policies
- how much one person could make it cost

**Result: one finding, fixed.**
- **The finding:** the daily limit could be raced. The first version counted a person's
  reads and then recorded the new one, in two steps. A script sending hundreds of requests
  at once, with that person's own session, could have every one count below 50 before any
  was recorded, and each would call the model.
- **The fix:** the route now records first, then counts, so each request sees the others
  (section 4).

The reviewer set aside these at low confidence:
- one person using many accounts: each gets 50, and the spending limit caps the total
- a request with no `Content-Length`: Vercel caps request bodies at 4.5 MB anyway
- text in a photo steering the model: it has no tools, the answer is checked twice, and
  only the uploader sees it
- a fallback model run after a refusal, which bills one extra run for that read
- snippets of a photo's description in error logs, which never include the key

A separate code review the same day found two bugs a person could hit, both fixed with a
test that failed first:
- Changing "Add to" undid what had been unticked and counted.
- A save whose request failed left the dialog stuck on "Adding…".

## Found and fixed during v2

- **Next.js 16.4.2 has a known vulnerability.** Next.js's own build check reported it.
  `npm audit` through IMC's mirror flagged nothing, but the mirror may not pass advisory
  data through. Patch releases up to 16.4.6 are available. **Not upgraded:** on
  December 1, Nikita decided to stay on 16.4.2 for the fair.
- **A save or delete of something already gone** used to say "Couldn't save. Try again."
  forever. It now says "This changed somewhere else. Reload to see the latest." This
  isn't a security fix, but the deletes now confirm what they removed.
