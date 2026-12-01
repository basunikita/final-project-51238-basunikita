# Add from photo: design

Draft for Nikita's approval, December 1, 2026.

## Why

This is Isha's second note from testing v1, as Nikita wrote it in [v2-plan.md](../../v2-plan.md):

> it would also be nice to add a feature where we take pictures of products and then can
> recognize what products are in the picture and put them all in an environment

v2 left it out. Nikita now wants it in today's fair demo. The demo story: photograph some
stationery, check what the app found, and it all lands in a place in one go.

## Decided by Nikita

- **It's for today's demo** (December 1; v2 is due at 5:30 PM).
- **It uses Anthropic's API with Nikita's own key and credit.**
- **The list of found items is mockup A, "a checklist":** nothing is saved until you press Add.
  Mockup C (saved straight into the list) was rejected, because accuracy isn't known.
- **Accuracy isn't measured first.** A works whatever the accuracy turns out to be.

## Goals

- A new **Add from photo** button in a place's tab, next to **Add item**.
- You take or pick a photo and see what the app found. You untick wrong guesses, set How many and
  choose the place. Then **Add N to {place}** saves them all at once.
- The new dialog has loading, empty and error states, and works at 390 and 1440 px. Design is the
  project's focus.
- The handout's rules for an app that calls a model are met: a rate limit, a token cap, and a
  spending limit set before the link is shared.

## Non-goals

- Measuring accuracy, or evals.
- Changing an item's type or details in the list. You fix those afterwards with Edit, as now.
  (Names became editable in the list later on December 1, at Nikita's request.)
- Numbered dots on the photo (mockup B).
- Saving without a check (mockup C).
- Keeping photos.
- Several photos at once.

## Anti-goals

These would make it a failure even if it works:

- A photo problem breaks the rest of v2 during the demo.
- People at the fair spend Nikita's credit without limit.
- Something gets saved that the person didn't confirm.
- The model's answer reaches the database without the server's checks.

## Constraints

- **Deadline: live and working on the live site by 2 PM today** (Nikita's decision). That leaves
  the afternoon to practise before v2 is due at 5:30 PM.
  - If it isn't working by 2 PM, it stays out of the demo, and v2 is shown as it is now. Nothing
    half-built is left switched on.
  - If time runs short, cut in this order:
    1. the place picker, so items always go into the current tab
    2. Like one here
    3. the full design pass, keeping screenshots of the main state at 390 and 1440 px
  - Never cut: the server's checks on the model's answer, the daily limit, the token cap, or the
    security pass update.
- **The key:**
  - Nikita writes `ANTHROPIC_API_KEY` into `.env.local` and into Vercel's environment variables.
  - It's server-only, so it has no `NEXT_PUBLIC_` prefix.
  - Vercel needs a redeploy after the key is added.
- **The spending limit:** Nikita sets a monthly limit in Anthropic's console before the link is
  shared.
- **Upload size:** a phone photo is several MB, so the browser shrinks it before sending. The
  route handler refuses anything larger than the shrunk photo could be. The builder checks
  Vercel's limit on a request body.
- **Next.js stays at 16.4.2** (Nikita's decision this morning).
- **The rules in AGENTS.md all hold:**
  - Row-level security does the per-person filtering; there's no `user_id` filter in code.
  - Read the Next.js docs before writing routing, actions or caching.
  - Install npm packages only through IMC's mirror, then point the lockfile back at npmjs.org.
  - Commit and push only when Nikita says so.

## Approaches

1. **A route handler reads the photo, and a server action saves (chosen; my call).**
   - The browser shrinks the photo and posts it to a route handler.
   - The handler checks who's signed in with Clerk, and that the request comes from the app's own
     origin. It also checks the body's size and the daily count.
   - It then sends the image to Claude's Messages API, with a JSON schema built from `DETAILS`.
   - Every item that comes back goes through the same checks as a typed item.
   - Saving is a server action, run when the person presses Add.
   - Cancel aborts the request in the browser. The handler also stops waiting for the model after
     a fixed time.
2. **A server action for the read as well.** Rejected. Next.js sends a tab's server actions one at
   a time (`node_modules/next/dist/docs/01-app/02-guides/server-actions.md`, "Sequential dispatch
   on the client"). A read that takes tens of seconds would hold up every other save in that tab,
   and Cancel couldn't stop it. A route handler doesn't get the action's origin check for free, so
   it does its own.
3. **The browser calls the model directly.** Rejected, because it would hand the key to every
   visitor.

## The design

### The flow

1. **Add from photo** sits next to **Add item** in the place's list.
   - It opens a file picker for images, with no forced camera.
   - A phone offers the camera or the photo library. A laptop offers its files.
2. **The browser shrinks the photo** to fit the upload limit, keeping enough detail to read labels.
   Opus 5.5 reads up to 2576 px on the long edge.
3. **A dialog opens.** It's a native `<dialog>` like "Do I have this?", filling a phone screen and
   centred on a laptop. It has these states:
   - **Reading:** the photo as a thumbnail, "Reading your photo…" and Cancel.
   - **Found N things:** the list, as in mockup A.
   - **Nothing found:** "Couldn't find any stationery in that photo.", with **Try another photo**.
   - **Couldn't read it:** for a model error, a timeout or a missing key. It says "Couldn't read
     that photo. Try again.", with **Try again**.
   - **Limit reached:** "That's 50 photos today. You can add more tomorrow."
   - **Signed out:** the existing "Sign in again" problem.
4. **Each row has:**
   - a tick
   - the item's icon, in its ink or highlighter colour
   - the name
   - the type with a summary of its details
   - a How many stepper, 1 to 99

   Rows are ticked by default.
5. **Unsure rows** carry a **Not sure which** badge and start unticked. The model marks a find
   unsure when it can't tell the product. My call: an unsure guess is only added if you tick it.
6. **Rows that look like an item already in the chosen place** say **Like one here: {its name}**,
   and start unticked. A photo of your bookshelf mostly shows things you've already logged.
   - "Looks like" means the same type, with either name's words all starting words of the other.
     So "Pilot G2" matches "Pilot G2 0.7 Black" both ways. The item can be in any state except
     used up.
   - The match is loose on purpose. The model's name rarely matches what you typed exactly, and
     the pen on the desk may be In use.
   - Ticking one saves it as a separate item. It doesn't raise the other one's count.
   - My call. It keeps Add a single insert that saves all or nothing, with no new database
     function. The cost: someone with a second of the same thing gets two rows instead of one
     marked ×2.
7. **The footer:**
   - **Add to {place picker}**, which starts on the current tab. Changing the place rechecks
     Like one here.
   - **Add N to {place}**, disabled at 0 ticked.
8. **Add saves every ticked row in one insert,** so if any row fails, none are saved. The server
   checks every row again; it doesn't trust what the browser sends back. On success the dialog
   closes and the place's tab shows the new items with their NEW badges.
9. **Retake** picks another photo. Each photo counts towards the daily limit.

### Asking the model

- **Model:**
  - `claude-opus-5-5`, at `low` effort to keep it quick and cheap. Its thinking can't be turned
    off. The builder may raise effort to `medium` if the answers are poor.
  - With the server-side fallback for refusals.
- **Prompt:**
  - the four types, each type's detail options, and the 50 starter product names
  - Use a starter name when the item is clearly that product. Otherwise use a short plain name
    ("Blue pen").
  - Fill in only details you can see. Count identical items as one row with How many.
  - Mark a find unsure when you can't tell the product. Ignore anything that isn't stationery.
- **Answer:** structured output (`output_config.format`) with
  `items: [{kind, name, details, quantity, sure}]`.
  - `kind` is one of the four types.
  - `details` keys and values come only from `DETAILS`.
  - `quantity` is 1 to 99.
  - There are at most 30 items.
- **Token cap:** a fixed `max_tokens` on the answer. The image size bounds the input to about
  4,800 tokens.
- **Server checks:**
  - The answer is treated like input from an attacker.
  - Each item goes through the existing checks in `lib/inventory.ts`.
  - Unknown detail keys and values are dropped, and items with a bad name or type are dropped.
  - Names are rendered as text by React, as everywhere else.

### Limits and cost

- **Signed-in people only,** checked in the route handler, as every action does.
- **50 photo reads per person per rolling 24 hours,** with no exceptions.
  - My call. Nikita demos from their own account, so their live test, their practice and every demo at
    the fair share one count. 20 could run out mid-fair; 50 shouldn't.
  - They're counted in a new table, `photo_reads` (`id`, `user_id` defaulting to the token's
    `sub`, `created_at`).
  - Row-level security lets people insert and select only their own rows, with grants like the
    other tables.
  - Nikita runs the migration in Supabase's SQL editor.
  - A read is recorded before the model is called, so failed reads count too.
  - Two reads at the same moment could both get through at 49. That's acceptable, because the
    spending limit is the backstop.
- **Cost:** about 4 to 8 cents for a typical photo, by my estimate. The worst case, with the
  whole token cap used, is about 19 cents, or about $9.50 a person a day.
- **The photo isn't kept.** It goes to Anthropic for that one request, and the app stores nothing.

### Keeping the demo safe

- **Any failure stays inside the dialog** as "Couldn't read that photo". This covers a missing
  key, a model error and a timeout. Nothing else in v2 changes behaviour.
- **The model can take tens of seconds.** The builder checks Vercel's function time limit for
  the route handler, and raises it for this one if needed.
- **Demo path:** take the photo on Nikita's phone at the fair, or bring a photo already saved on
  the laptop. A laptop's file picker doesn't open the webcam.

### Testing

- **Unit tests (`node --test`):**
  - building the schema from `DETAILS`
  - cleaning the model's answer: unknown types, bad details, How many out of range, too many
    items, long names
  - Like one here matching, both ways, across states
- **End-to-end:**
  - In Playwright runs only, the model is swapped for a fixed answer by a test-only server
    environment variable. It's set only in Playwright's web-server environment, never on Vercel.
    Even if it were set, it would only return the fixed answer through the same checks, and
    no model would be called.
  - In that mode, reads are counted in the server's memory instead of `photo_reads`, with a low
    limit, so the limit test is quick. My call: people can't delete their own `photo_reads` rows,
    so real counting would use up the test users' reads for a day. The real table is checked by
    Nikita's SQL and by the live read below.
  - The tests cover:
    - finding items, unticking one, changing How many, and adding them
    - Like one here
    - nothing found
    - couldn't read it
    - the limit
    - phone layout
- **One real read on the live site** with a real photo, costing a few cents.
- **Design pass:** screenshots of every new state at 390 and 1440 px.

### Docs to update

- **`docs/security-pass.md`:**
  - The app now calls a model. Record the rate limit, the token cap, the spending limit, the key
    and the test-only switch.
  - Add `photo_reads`' grants and policies, which Nikita checks with the same SQL as before.
  - Add a fresh review of the new code.
- **`docs/what-changed.md`:**
  - Add a section on Add from photo, added on the day of the fair.
  - Change "Not in v2" for photos.
- **README and AGENTS.md:** what the app does, and where the new logic lives.

## Left to the builder

- The photo's size and quality, and the upload limit if it has to rise.
- The prompt's wording, and whether effort needs to go up from `low`.
- File names. The suggestion is the schema and answer checks in `lib/photo.ts`, the actions next
  to the others, and the dialog in its own component.
- The reading animation, in the style of the loading screen.
- Exact wording for each state, in the app's voice.
