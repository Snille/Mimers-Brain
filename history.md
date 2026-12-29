# History

*[Svenska](history.sv.md)*

What was built, why, and what went wrong along the way. Newest first.

---

## 2026-12-29 — 0.38.0: locked policy texts and a colour for the Save buttons

Under Settings → Memory policy the full and the short policy are now locked. Each
has its own Edit button, which turns into Save and Cancel, so a text cannot be
changed by mistake. Saving one keeps what is typed in the other. The longest memory
and the projects choice have a Save button of their own.

Settings → Appearance can give every Save button its own colour, next to the
accent. People had asked for it: the Save button followed the accent and did not
stand out. The default is still the accent. Every Save button has the class
`save`, and a test checks that a new one gets it too.

On the Contexts page the button at the top right is now "+ New context" and
replaces "Add context". Collapse all and expand all are one button. Nobody
"stands on" a context any more: a new memory in a context is made with that
context's own button, and a click on its name folds it.

## 2026-12-29 — 0.37.0: several projects per memory, if you want them

Settings → Memory policy has a new choice, off by default: allow several projects
per memory. It is off because a memory used to be able to belong to several, and a
search then returned too many memories; the card says so. When it is off, a new
memory gets the project marked first in the sidebar. When it is on, it gets all the
marked ones, and the editor lets you choose several.

A memory keeps `project`, the first one, as before, so older clients see no
difference. `projects` lists them all and is stored only when there are several.
The queries read the setting themselves, so filters, counts, contexts and the
start pack always agree. Turning it off hides the extra projects without removing
them. The metadata model still proposes at most one.

The Contexts card has left Settings. Contexts are now added, changed, deleted and,
when a model proposed them, confirmed on the Contexts page, on port 8790 only.

---

## 2026-12-29 — 0.36.0: a page for contexts, and new memories that take your filters

A new page, Contexts, sits between Memories and Review. It shows every confirmed
context with its current memories under it. All are unfolded at first; each folds
away, and the browser remembers which. A click on a context stands on it, and a
new memory then goes into that context. At most the 200 newest memories are shown
per context, and the page says so when there are more.

On Memories, a new memory starts with the filters chosen in the sidebar: kind,
task status, project, topics, people, systems, context and the start pack. The
dialog has fields for all of them, so they can be changed before saving. A memory
has one kind, one task status and one project, so the first one chosen counts.
Lifecycle and review are not carried over: they say what has happened to a memory.

The server used to drop `contexts` and `pinned` from every new memory, so that no
agent could pin its own words. The web form's two save routes now pass
`readerPins`, which keeps what the reader chose. The MCP tools do not have it.

---

## 2026-12-08 — 0.35.0: what the brain costs to run

The Statistics page has a new section, Resources, between the 3D brain and
Memory health. It shows CPU now, RAM, the database size, free disk and how long
the server has run. Three cards below it break that down: memory for the
container, the server process, the JavaScript heap and the host; CPU for the
process and the container, the load, the disk and the host's uptime; and the
five largest tables, the connection pool and the PostgreSQL version.

The numbers come from `/api/resources` and refresh every ten seconds while the
page is open. CPU is a rate, so it is measured over 0.3 seconds inside the
request. Inside a container `os.totalmem()` still reports the host, so the
container's own memory and CPU limit come from cgroup v2; outside Linux those
rows are left out. The database runs in its own container, so its size comes
from `pg_database_size` and not from the file system. A meter turns amber at
75 % and red at 90 %. The table and heap meters only compare rows with each
other and never warn: a V8 heap close to full is normal, because it grows when
it needs to.

---

## 2026-12-01 — 0.34.1: the order list sits above the project chips

The list that orders the projects stood in the form's grid as a cell of its
own, as tall as the row, beside the project field. It is now on its own line at
the top of the chip row, at its usual small size, in the memory editor, the
new-memory dialog and a context.

---

## 2026-12-01 — 0.34.0: a counter, sorted projects and a memory limit you set

The text box of a new or edited memory has a line under it: how many
characters it has and how many are left. A new memory over the limit says it
will be split into several; an edited one turns red, because it is refused.

Every project picker (the memory editor, the new-memory dialog, which now has
the chips too, and a context) has a small list above the chips: most first,
fewest first, A–Z or Z–A. The browser remembers the choice.

The memory limit is a setting: Settings → Memory policy → Longest memory, from
800 to 2,000 characters, 1,200 by default. Every write path, the policy text,
the tool descriptions and the quality warnings use the value in force. Memories
already longer than a lowered limit stay as they are until their text is next
edited.

Two faults came out on the way. The splitter asked the model for atoms "below
1800 characters" while a memory had to stay below 1,200, and `apply_ingest`
accepted atoms up to 3,600; the preview now cuts a long atom to the limit, and
apply refuses one that is too long instead of saving it. And the web page never
got the limit from the server: `/api/config` did not send it, so the editors
always counted against 1,200. It does now.

---

## 2026-12-01 — 0.33.3: project chips you click to choose

Under a project field, every project now shows as a chip across the whole
width, and the chosen ones are marked like a chosen filter on the Memories
page. A click chooses or drops a project. The text field only adds a project
that does not exist yet (type it and press Enter). A context can have several
projects; a memory has one, so choosing another replaces it. Before, the chips
filled in the text field, only twelve showed, and in the memory editor they
made a narrow column. That made it look as if every chip shown belonged to the
memory.

---

## 2026-12-01 — 0.33.2: the kit copy is 0.4.3

The WebUI Kit copy in `server/public/kit/` is updated from 0.4.0 to 0.4.3. Only
the icon sprite changes: the kit has more Lucide icons for other apps. Nothing
on the page looks different.

---

## 2026-11-30 — 0.33.1: the kit's brain favicon, and a vault tag like the others

The tab icon is now the WebUI Kit's favicon for Mimers Brain: the Lucide brain
on the green accent plate, as `favicon.svg`, `favicon.ico` and
`apple-touch-icon.png`, made by the kit's `tools/build_favicons.py`. The old
`icon-32.png` and `icon-512.png` are gone; `icon-180.png` stays as the logo in
the header. The vault tag was bold and looked bigger than the tags beside it;
it now has the same weight. The kit copy is 0.4.0 with two fixes: an element
marked `hidden` is always hidden, also a button, and checkbox labels stay on
one line. `webui-kit.test.mjs` also checks the favicon links.

---

## 2026-11-30 — 0.33.0: the web interface uses Snille's WebUI Kit

The web interface now takes its colours, sizes, buttons and fields from Snille's
WebUI Kit, the shared look for all of Erik's web apps. A copy of the kit lives in
`server/public/kit/` (its version in `kit/VERSION`), so the brain needs no
internet for it. The kit's dark greys carry a trace of green, buttons and fields
are smaller, fields light up on hover, and an open select list shows the chosen
item in the accent colour.

The emoji icons are gone. Tags, sidebar headings, the pin button, media and
contexts use Lucide icons from the kit's sprite (`kit/icons.js`); emoji looked
different on every device and did not take the accent colour. `public/icons.mjs`
names the icon for each kind of tag in one place. The kit knows dark and light
only, so the theme "system" now asks the device which one and follows it when the
device switches. A new test, `webui-kit.test.mjs`, checks that every icon the
page uses is in the kit; a missing one draws nothing and raises no error.

---

## 2026-11-29 — 0.32.0: the model fills in what a hand-written memory leaves blank

A memory written under **+ New memory** never reached the metadata model. The
form always sends its fields, also the blank ones, and the server took any
metadata as the writer's own. A blank summary was then cut from the text itself:
the second paragraph, or the first, at most 500 characters.

Now a blank field is no choice. When the title or the summary is blank, the
server asks the metadata model, and every field the writer filled in still wins.
Kind has a new first choice, "automatic", so the model can pick it too. The cost
is one call to the metadata model per such memory. When no model is set up, or
the call fails, the old fallback from the text stands. A new database test,
`manual-metadata-db.test.mjs`, covers it.

---

## 2026-11-29 — 0.31.2: one strip at the bottom of each memory

Date, lifecycle status and GUID moved from the top right of a memory to the
strip at its bottom. They sit in a row on the right, as "date | lifecycle status
| GUID". The buttons moved to the left end of the same strip.

---

## 2026-11-29 — 0.31.1: no gap above the search box

When the list scrolled, a strip of the cards showed above the fixed search box.
The list section had top padding, and a sticky box stops inside that padding.
The section now has no top padding, and the search box sits flush under the
header.

---

## 2026-11-29 — 0.31.0: a steadier memory list

The header, the menus and the search box now stay at the top. The sidebar and
the list of memories scroll apart, and the bar between them can be dragged to
make the sidebar wider or narrower. Each browser keeps the width. A double click
on the bar brings back the default.

The arrows that fold the sidebar lists are bigger, so it is easy to see which
way they point. A value in a sortable list (kind, lifecycle, tasks, projects,
topics, people, systems) can be pinned with 📌. It then stays first in its list
and is never hidden behind "Show more". Each browser keeps its pins.

A memory's buttons (Edit, Changes, Copy reference, Copy GUID, Delete) were only
shown on hover. They are now always shown, in a strip at the bottom right of the
card. Under the GUID, each card now shows its lifecycle status.

The memory policy is no longer on Connect. It is shown only under Settings →
Memory policy, where it can be changed, and a new button there copies the full
text for a client that ignores server instructions.

---

## 2026-11-26 — 0.30.3: patched dependencies, tool annotations and an MIT licence

M8ven, a directory that checks MCP servers, gave Mimers Brain grade D. It found
four high-severity CVEs in `@modelcontextprotocol/sdk` 1.30.0, tools with no
annotations, and no licence file. The SDK is now 1.32.2. `npm audit fix` also
updated the transitive packages that had known holes (zod, proxy-addr, body-parser
and others), so `npm audit` reports none.

Each of the 19 tools in `server/mcp.mjs` now declares `readOnlyHint`,
`destructiveHint`, `idempotentHint` and `openWorldHint`. The read tools are
read-only. `delete_thought`, `supersede_thought` and `resolve_duplicate` are
marked destructive. No tool reaches the open web. Some clients, such as OpenAI's
directory, refuse tools without these hints. The repo is now MIT-licensed, and
the README carries the M8ven badge.

---

## 2026-11-24 — 0.30.2: livelier icons for Topics and Systems

The label icon for Topics was dull, so Topics now has a light bulb (💡).
Systems had the text gear (⚙), drawn as a thin outline; it now has the emoji
gear (⚙️), which is filled. Both change in the sidebar and on the tags.

---

## 2026-11-24 — 0.30.1: each group has its icon, and "awaiting confirmation" tells the truth

The tags on a memory card had small icons, but the sidebar groups did not, so
one could not see which group a tag belonged to. Each group now has an icon,
and the tags for kind, lifecycle, tasks, review and topics carry the same one.
The heading's icon is CSS, so the "Filtered by" line still shows plain names.

A pinned memory in the Skattjakt context showed "digest: awaiting
confirmation", but the Review filter counted 0. The filter was right: the
memory was confirmed. The tag checked only the contexts one picks by hand, not
the context a memory is in through its project, and took that for a missing
confirmation. The tag now shows only when the memory is not confirmed and no
context holds it; a context's own tag says the rest.

---

## 2026-11-24 — 0.30.0: several choices in one group

One wants to see every memory about both Home Assistant and ESPHome. Each
sidebar group held one choice; a new click replaced the old one.

Several chips can now be on in one group. Topics, People and Systems take
memories with all of them: a memory can name many systems, so two systems mean
both. Lifecycle, Kind, Tasks and Projects take memories with any of them: a
memory has one project, so "both" can only mean "either". Contexts, Start pack
and Review still hold one choice. The "Filtered by" line shows "and" or "or"
between two choices of one group.

The rule lives in one place, `facetSql()` in `lib.mjs`, which the list, text
search and semantic search now share. `/api/thoughts` and `/api/stats` take a
filter more than once (`?system=A&system=B`), and `/api/search` takes lists. A
single value works as before, so the MCP tools are unchanged.

Also: People and Systems now match in any letter case, as the sidebar counts
them, and semantic search now applies Topics, People and Systems, which it did
not before.

---

## 2026-11-24 — 0.29.8: the filters in use show, and the counts match the list

A click on `spectrogon` under Projects gave an empty list. A choice was still
made in another sidebar group: two choices narrow the list together, and
nothing showed that the first one was still on.

Every choice now stands in a line over the list, "Filtered by: Projects:
spectrogon ✕", with ✕ to take one away and "Remove all" when there is more than
one. A group with a choice gets a dot by its heading, seen also when it is
folded.

The count after a name took every lifecycle, so Spectrogon showed 28 over a list
of 18: ten memories were superseded. `/api/stats` now takes `lifecycle`, and the
page asks for the lifecycle its list shows (current when none is chosen). The
Lifecycle group still counts all of them. Without `lifecycle`, `thought_stats`
counts as before.

0.26.0 made the sidebar list every value, so every value can be filtered on.
Systems then grew to hundreds of chips. Projects, Topics, People and Systems
now show the first 20 in the chosen order and a button, "Show N more", for the
rest. A chosen value always shows.

---

## 2026-11-24 — 0.29.7: pick a project from the ones that exist

A new memory about every treasure hunt got the project `skattjakt-2026`, a
hunt that is already over, because that was the only treasure-hunt project
the metadata model knew. Fixing it by hand meant remembering each project's
exact spelling in two places: the memory editor and a context's project list.

Both fields now list the existing projects under them as chips, most used
first, narrowed as you type. In the memory editor a click sets the project; in
a context's list it adds one, replacing a half-typed name, and leaves out the
projects already listed. A new name can still be typed. The list comes from
the same `/api/stats` counts as the Projects group in the sidebar
(`public/projects.mjs`).

---

## 2026-11-24 — 0.29.6: a context's count leaves out replaced memories

Right after 0.29.5 went live, Spectrogon showed `2 / 3` over a list of two. The
third was an old Hogia preference that a newer decision had superseded. The
list opens on current memories only, but the context count still took every
lifecycle. The count now takes current memories only, so the chip and the list
it opens agree.

---

## 2026-11-24 — 0.29.5: contexts in their own group, and which memories make the pack

0.29.0 put the contexts inside the start pack group in the sidebar. That read
as if every memory of a context went into the start pack. It does not: a
context's pack is sent only when a model asks for that context, and even then
only memories that are confirmed and current, and only the first 10 memories
or 6,000 characters. A memory in a context could be left out without any sign.

The contexts now have a sidebar group of their own. Each chip shows
`in pack / in context`, for example `Spectrogon 10 / 12`, and a note names a
context whose pack is full. The 🧭 tag on each memory says `📌` when it is in
the pack, *does not fit* when the pack is full, and *not used* when it is not
confirmed or not current. The numbers come from `stats().contextPacks`, which
runs the same `memoryDigest` the models get, so the page cannot say one thing
while the models get another. The cards are now drawn after the statistics
arrive, so each tag knows its state.

---

## 2026-11-24 — 0.29.4: a page that explains the parts and the fields

A friend trying to understand the brain kept asking what a project is next to a
topic, what a system is, and what each field in the editor changes. The answers
were spread over the code and the language files. `docs/concepts.md` (and
`docs/concepts.sv.md`) now explains it in one place, with Mermaid diagrams: the
parts and how they connect, what happens on a write and on a search, how the
start pack and contexts are chosen, every editor field with who fills it and
what it affects, how memories link to each other, and a glossary. One fact
stands out: only the title, summary and text go into the vector, so project,
topics, people and systems are filters and never change a search by meaning.

The other documents had drifted. HowToUse gave the tool counts as 10, 17 and 7
(they are 11, 19 and 8) and its editing section left out contexts, media and
*Copy GUID*. The README's Settings row left out the memory policy, contexts and
media sources, and the port table in how-it-works.md left out `propose_context`
and `get_media`. All fixed.

---

## 2026-11-24 — 0.29.3: one line under the whole start pack

The line that tied Contexts to the start pack ran beside the context chips only,
in the border colour, and was hard to see on the dark theme. A clearer line now
runs under the whole start pack group, from "every session" down through
Contexts, so both read as parts of the start pack.

---

## 2026-11-24 — 0.29.2: Contexts folds away like the other groups

Contexts inside the start pack group had no fold arrow, unlike every other
group in the sidebar. It is now a nested group of its own: it folds away, and
each browser remembers the choice, like the others.

---

## 2026-11-24 — 0.29.1: new summaries for memories in the wrong language

After 0.29.0 the audit listed 189 of 1445 memories whose title or summary was
in another language than the memory. `renormalise.mjs` would have replaced
them with the opening of the text cut short, so `server/scripts/resummarise.mjs`
asks the metadata model for a new title or summary instead. The dry run is the
only step that calls the model and writes its proposals to a file; `--apply`
writes exactly those, skips a memory edited in between, and embeds the row
again. All 189 were rewritten (49 titles too), and the audit reports zero
changes.

---

## 2026-11-24 — 0.29.0: summaries in the memory's language, contexts inside the start pack

A title and summary are now always in the same language as the memory. The
metadata model had written an English memory's summary in German, and a rewrite
then gave it a Swedish one. The server used to accept a summary in the other
language on purpose, as a faithful translation; it now refuses one. The model is
told the language by name ("The text is written in English"), is asked once more
if it answers in another, and a title or summary that is still in another
language is replaced by one derived from the text. Language detection knows
Swedish, English and German.

On the Memories page the contexts are no longer a group of their own in the
sidebar. A context is a start pack for one kind of work, so they sit inside the
start pack group, under the base pack, which is now labelled "every session".

---

## 2026-11-22 — 0.28.1: contexts in the sidebar

The Memories page lists the contexts in the sidebar, like projects and
topics: one chip per confirmed context with its count, sortable and foldable.
A chip filters the list by the same rule as the 🧭 tag on a card.

---

## 2026-11-22 — 0.28.0: a start pack per kind of work

The session digest was one list for everything. A rule for Erik's own apps (a
green accent) sat next to one for work (Spectrogon's red), and every model had
to guess which one won.

A **context** is now a start pack for one kind of work, set up under Settings:
a name, a line that says when it applies, an instruction, and projects. A
memory belongs to a context when it is ticked in the editor, or when it is a
standing memory of one of the context's projects. It then leaves the base start
pack. The base lists the contexts, and a model whose task fits one asks for it
with `memory_digest(context=...)`. That context's memories win where they
differ from the base.

The model chooses, because that works in every client. Choosing by folder in a
Claude Code hook would be automatic, but only there; it can come later.

A model can propose a context with `propose_context`. The proposal waits for the
reader on the Settings page: its instruction would otherwise be an agent's words
read as the user's by every later session. For the same reason an agent cannot
put its own memory in a context, as it cannot pin one.

---

## 2026-11-22 — 0.27.0: media from Immich

A memory can now point at media: a person, an album or one photo or video in
Immich, or a plain web link. A profile memory can show the person's face; a
how-to can open the album of steps. The memory stores only the pointer, with a
title so that a search result says what it is without a call.

**Settings → Media sources** holds each server: an address, an optional address
for links, and a read-only API key sealed with `SETTINGS_KEY`. Keys could have
stayed in `.env`, but then a server could not be added from the web, which is
the same reason model provider keys are allowed on the Models card. The rule
that no other secret is stored still holds.

The editor gets a Media section with a picker (people, albums, pictures, with
thumbnails) and a field for plain links. The card shows small pictures that
open the item on its own server.

`get_media` gives a model the links and up to eight pictures as images, so a
client can show them or look at them. The brain fetches with the source's key;
the client never sees it.

The tier rule needed one new idea. A thumbnail is fetched by the item's id, and
an id says nothing about which memory linked it. On the open listener a
thumbnail is served only when an open memory links that exact item, so a
picture linked from the vault cannot be read from outside, and no id can be
guessed into a picture nobody linked.

---

## 2026-11-22 — 0.26.0: memories everywhere, free tags and a tidier sidebar

The web UI called the same thing a memory in one place and a thought in the
next. Every button, heading and message now says memory; the tool names
(`capture_thought` and the rest) stay, since clients depend on them.

Each card shows its GUID under the date, in the edit view too, with a
*Copy GUID* button beside *Copy reference*. The search box finds a memory by
its GUID, whole or in part. A full GUID finds it whatever its lifecycle, since
an old id is exactly what someone pastes to look at history; in semantic mode a
GUID is looked up as text, because it means nothing to an embedding. The search
mode itself is remembered across reloads.

Facets take any text. A project kept only lower case and dashes, and a topic
outside the 26-word vocabulary was moved to `legacy_topics`, out of every
filter. Now only the comma separates values. Known topics and their aliases
still land on one spelling, and the metadata model is told to reuse a topic
that exists whenever one fits, from a list of the settled vocabulary and the
topics in use; a new topic is the exception. Existing memories do not change.

The sidebar listed only the most common values of each facet, so a rare tag
could not be filtered on. It lists them all now. Each list can be sorted by
count or by name, either way, and folded away under its heading; both choices
are remembered in the browser. Kind, lifecycle, task status and tier explain
each choice: a tooltip on the chips and options, and a line under each
drop-down that follows the value chosen.

All 140 tests pass with a disposable pgvector database, and the whole UI was
checked in a throwaway Docker Desktop instance.

## 2026-11-22 — 0.25.0: one length limit, and labelled edit boxes

Since 0.9.18 the documentation said the 1200-character limit applied everywhere,
but only the MCP and OpenAPI tools enforced it. The web UI's own endpoints had no
check on the server: a new thought was stopped only by the browser, and a
replacement, an edit of an existing memory and a merged duplicate were not
stopped at all. One function, `refuseLong`, now guards all of them, so a long
text gets the same 400 wherever it is written. Long text still goes through
`preview_ingest`. An existing memory over the limit keeps its text; only a
changed text is checked, so its title and tags can still be edited.

In the editor, the title, summary and content boxes now have headings. The
placeholder that named them disappeared as soon as a box held text. An edit
that is too long is refused in the browser, with the length and the limit,
before anything is sent.

All 138 tests pass with a disposable pgvector database.

## 2026-11-20 — 0.24.0: each instance writes its own memory policy

The usage policy was fixed text in the code, and it named one owner: every
installation told its agents to search before answering "about Erik". The
policy now has general defaults that speak of "the user", and each instance
edits its own under Settings → Memory policy on the full listener. Both texts
are editable: the full policy from memory_digest, the OpenAPI spec and the
Connect page, and the short one every MCP client receives on connecting. An
empty text, or one equal to the default, brings the default back, so a better
default in a later version still reaches instances that never changed theirs.

The short policy is capped at 1600 characters. Claude Code cuts server
instructions at 2048, and the connection scope line comes after the policy; an
earlier, longer policy lost its last rules there. The placeholder
`{smart_ingest_threshold}` keeps the preview_ingest limit right in an edited
text. Tool descriptions no longer name an owner either.

Tests check that nothing shipped names a person, that oversized text is refused,
and that a stored policy survives a restart and reaches new MCP connections.
All 137 tests pass with a disposable pgvector database.

## 2026-11-17 — 0.23.0: a more precise memory audit

The audit now distinguishes numbered procedures, cross-project references and
credential terminology from actual quality problems. Encryption cutoff dates
remain part of the restore contract. A read-only comparison across 1,403 stored
records (513 current) removes all 25 previous false alarms and finds one dated
model-test report that the old checks missed.

Completion reports are detected even when filed as facts. New checks flag
malformed SECRET_REF pointers and raw credentials in content or metadata,
including historical records. The audit examines stored metadata before
normalisation so proposed corrections cannot hide a problem. Significant
underscores and directory boundaries are preserved when checking summary paths.
Warnings ask for review rather than unconditional rewriting.

Regression tests cover both false alarms and real violations. A database test
checks the actual audit command for correct findings, read-only operation and
reports containing ids and codes without memory text or credential values.
All 133 tests pass with a disposable pgvector database.

## 2026-11-03 — 0.22.1: the project check stops crying wolf

With the quality warnings now shown on every write, `project-differs-from-workspace-path`
fired on 85 current memories, nearly all of them right. Three things caused
it. `_secrets_` was compared before it was turned into a slug, so every
SECRET_REF pointer counted as another project. A path at the end of a sentence
took the rest of the line into the folder name. And a related folder, such as
Storagesystem-base for storagesystem or ComfyUI - Sync for comfyui-lora-manager,
counted as a different project.

The check now compares slugs, knows a generic folder by its start, and accepts a
folder whose name starts the project's or the other way round, or that shares its
first word. A warning nobody trusts is a warning nobody reads.

## 2026-11-03 — 0.22.0: a memory is checked when it is written

A review of all 420 memories found the same drift over and over: dates of
when something was verified, found or decided, "since 0.15.2", SECRET_REF
pointers on the open tier, and a project the metadata model guessed wrong
every time a memory was rewritten. The quality audit in `memory-quality.mjs`
already existed, but it ran only in `renormalise.mjs --all --dry-run`, which
nobody read, so the writer never heard about it.

Now the check runs where the memory is written:

- `capture_thought` and `supersede_thought` answer with the quality warnings
  and what to do about each, so the agent corrects the text while it still
  knows what it meant. The OpenAPI tools return them as `quality_warnings`.
- New rules: `dated-history` (a date after verified, found, decided, added and
  similar words), `version-history` ("since <version or date>") and
  `secret-ref-in-open-tier`. A deadline without such a word is not flagged.
- A SECRET_REF pointer on the open tier is refused, on capture and on a move
  out of the vault. The template the rules quote is not a pointer.
- A rewrite keeps the project its old memories agree on, none included, the way
  it already keeps its place in the digest. A project chosen in the edit form
  still stands.
- Rule 5 of the policy says to write in the present tense and date only what
  must be dated.

## 2026-11-03 — 0.21.1: a rewrite keeps its place in the digest

After a review of every memory the digest had grown from 9 standing memories
to 20. Two things in `linkSupersession()` caused it. The metadata model guesses
the kind again from the replacement's text, so seven procedures, lessons, ideas,
decisions and facts came back as preferences and joined every session on their
own. And only `pinned: true` was carried over, so two preferences Erik had
taken out of the digest with `pinned: false` came back.

A replacement written now (supersede_thought, the edit form without a chosen
kind, and Merge) keeps the old memory's place: when the guessed kind would move
it into or out of the digest, the replacement gets the pin that keeps it where
it was. An explicit pin on the replacement still wins, and a memory kept from a
duplicate pair keeps its own. `digest-db.test.mjs` covers each case. The nine
memories were put back by hand: five got their old kind, four `pinned: false`.

## 2026-11-03 — 0.21.0: a settled pair stays settled until its text changes

During a review of every memory, Erik had marked two Ollama memories as
related. Moving one of them to the vault brought the pair back to the
duplicate list, with the same two ids. A decision was kept only while
`resolved_at` was newer than both memories' `updated_at`, and `updated_at`
moves for any change to the metadata or the tier. A new project, a new title,
a review on the Review page or a move to the vault reopened pairs that said
exactly what they said when Erik decided them. Contradiction verdicts had the
same rule, so a dismissed contradiction came back too, and a pair the model had
already judged was paid for again.

A decision is now about the two texts. `duplicate_resolutions` and
`contradiction_checks` store an md5 of both texts when the decision is made,
and the pair reopens only when one of them differs. Rows from before keep the
old time check. The tool descriptions say "until the text of either memory
changes". `contradictions-db.test.mjs` checks that a new tier, project and
review status leave a pair settled and that a changed text reopens it.

## 2026-11-03 — 0.20.1: the cleanup script embeds with the right model

Moving one memory to another project with `renormalise.mjs --apply` failed
with "expected 1024 dimensions, not 1536". The script runs outside the
server, so it never loaded the models chosen on the Models card. It embedded
with the model in `.env`, OpenRouter's text-embedding-3-small, whose vectors
do not fit the bge-m3 column. The database refused the write, so nothing was
damaged, but every `--apply` failed, and each one made a paid call for
nothing.

The script now calls `loadModelSettings()` before it writes, as
`eval-recall.mjs` already did. A new test, `scripts.test.mjs`, checks that
every script that embeds does the same.

## 2026-10-26 — 0.20.0: tidier editing, and the tier can change

Three Tokentracker memories were split from a vault memory and stayed in the
vault, though nothing in them is sensitive. Moving them out meant a PATCH
call by hand: the edit form had no tier field, and `supersede_thought`
refuses on purpose to replace a vault memory with an open one.

The edit form now has a *Tier* field, but only on port 8790, where both tiers
can be read; the open listener would refuse the move anyway. Moving a memory
out of the vault asks first, since it becomes readable from outside the LAN.
The move is in the change log and can be undone like any edit.

The form itself was tidied. Title and summary are edited at the top of the
card, where they are read, instead of as a second copy among the fields. The
other fields fill a grid from the left, and every box has the same style as
the memory text: the inputs had no `type`, so the shared input style never
reached them.

## 2026-10-26 — 0.19.0: new memories are reviewed on Thoughts

The Review page showed a new agent memory as a title and a summary only. To
judge it, Erik first read the whole memory on Thoughts, then switched to Review
to click a verdict.

A memory that awaits review now carries the four review buttons on its own card
on Thoughts, below the whole text, and a green edge. The buttons are always
visible, not only on hover. A new facet, *awaiting review*, lists only these
memories. The Review page keeps everything else; for new memories it shows the
count and a button that opens Thoughts with the facet on.

The rule for "awaits review" (pending, stale, or evidence only that nobody has
reviewed) now lives in one place, `AWAITING_REVIEW_SQL` in `lib.mjs`. The
queue, the facet, the text search and the counter all use it, and a test checks
that they still do. The page has a copy of the rule for semantic search, which
has no filter of its own.

## 2026-10-25 — the README says what the brain is

No code change. The README listed tiers, search and the web UI, and left a
model reading the repo to guess the rest. It now says up front that the brain
is PostgreSQL with pgvector and semantic search, built like OB1, and how a
write and a search work. It lists what the brain does today, the stack, and
which file holds what. The check also found drift: HowToUse said 13 tools on
port 8790 where there are 17, `docs/how-it-works.md` still gave the search and
hook floors as fixed values for text-embedding-3-small, and `.env.example`
placed the Models card on the Connect page.

## 2026-10-25 — 0.18.0: tools for the duplicate list

Contradictions had MCP tools; duplicates had none. An agent asked to check the
duplicates had to find the query in the code, read the database over SSH and
call the web API from inside the container. That is also how the Related bug
in 0.17.3 was found.

`list_duplicates` and `resolve_duplicate` now sit beside the contradiction
tools on port 8790, in MCP and OpenAPI. The resolve tool offers keep both,
related and supersede. Merge is left out on purpose: the page saves a merged
text as confirmed by the user, and an agent's text must not get that trust.
An agent merges with `supersede_thought` and both ids instead.

Supersede now requires `canonical_id`. Before, a missing id kept the left
memory, and which side survives is the whole decision.

## 2026-10-25 — 0.17.3: Related now links the pair

A check of the duplicate list found one pair: two label-service memories, a
decision and a reference that share a sentence. Marking them Related on the
review page took the pair off the list, but no link was made. The page sends
no `canonical_id` for Related, the server then linked the left memory to
itself, and the database drops a self-link without an error. Only the
resolution was saved.

The server now links the left memory to the right one when no side is chosen.
A test in `contradictions-db.test.mjs` covers it and fails on the old code. No
older Related choice was affected: the label-service pair was the first, and it
was linked by hand.

## 2026-10-25 — 0.17.2: a model picker that shows every model

Metadata and contradictions moved from OpenRouter to `cx/gpt-6-luna` through
OmniRoute, which uses the ChatGPT team plan at no cost per token. The model
was in the list, but the picker would not show it. The Model field opens with
the saved model in it, and a browser only suggests entries that match what
the field holds. With `openrouter/openai/gpt-6-luna` there, no other of the
1,773 OmniRoute models could appear.

The field now empties when it gets focus, so the whole list shows. The saved
model stays as grey placeholder text and comes back if nothing is chosen.

## 2026-10-23 — 0.17.1: Mark stale that seemed to do nothing

A memory under Rarely useful, marked stale, moved up to Trust review. That is
by design: a stale memory waits in the queue until it is rewritten. But its
card still offered Mark stale, and clicking it set the status it already had,
so the card stayed and the button looked broken.

A stale card now has no Mark stale button. A note on the card says how to
clear it: update it, confirm it, choose Evidence only or reject it. Each of
the four review buttons also has a tooltip that says what it does to the
memory, because the labels alone did not: Confirm means "still true", Reject
means "no longer true", and neither one answers "is it old?".

## 2026-10-22 — embeddings move to the GPU on Ollama01

No code change. The Ollama provider under Settings → Models now points at
Ollama01 (`http://10.0.0.47:11434`, CT 141 on TowerCube), a shared Ollama
on the RTX 4000 Ada that Storage System will use too. The model name stays
`bge-m3:cpu4`, so nothing was re-embedded. Before the switch, a read-only run
inside `valv-app` measured both endpoints on the same 51 questions: identical
hit rates and hook results, the same 467 pairs over the contradiction floor
and the same 5 over the duplicate floor, and a lowest cosine of 0.99977
between stored and new vectors. Embedding all 334 memories took 790 s on the
CPU and 7 s on the GPU. The GPU first answered every new input length in 2–4
seconds; that was the CUDA driver JIT-compiling kernels, fixed on the server
with a larger JIT cache and a one-time sweep of all lengths. The CPU Ollama
on CT 109 keeps running as the fallback: point the provider back at
`http://ollama:11434` and clear its key.

## 2026-10-21 — 0.17.0: a local embedding model, and Settings of its own

The brain now embeds locally. `bge-m3` runs in Ollama beside it on the same
LXC, and against 51 real questions it beat `text-embedding-3-small`: the right
memory first 89 % of the time against 80 %, and the recall hook off target 2 %
against 9 %. Getting there cost two traps, both now in install.md, section 8.
The Ollama image and model take about 10 GB and filled the 16 GB LXC to 100 %
on the first try; the stack was removed at once and the disk grown. And inside
an LXC Ollama sees every core of the host: it started 16 threads on 4 cores,
and one short text took 20 seconds. `/v1/embeddings` takes no options, so the
thread count lives in a model variant, `bge-m3:cpu4`, which answers in 0.2–0.45
seconds. OpenRouter stays the default for anyone without the disk or the CPU.

The switch showed that two more floors belonged to the old model. At 0.6 the
contradiction check let 1226 pairs through with bge-m3 where it had let about
260 through before; at 0.86 the Review page's duplicate list was empty. Both
floors are now settings next to the search thresholds, stored per embedding
model and carried through a switch. To choose them, the backup taken before the
switch was restored into a throwaway container with no network and the same
pairs were compared under both models: 0.65 for contradictions keeps the number
of pairs about where it was, and 0.82 for duplicates keeps every pair that had
been merged by hand.

**Settings** is a page of its own on port 8790. Connect had grown a Models card
under every client's setup; it now holds the client setup only. Settings holds
the theme and accent, providers and models, the re-embedding, all four
similarity floors, and two measurements.

The second measurement is new: **Contradiction test**. The contradiction model
was chosen once, on 16 pairs. Put to 57 pairs from the live brain, Qwen3-235B
found every planted conflict but raised five false alarms on six pairs Erik had
already dismissed; gpt-6-luna raised one and missed one planted conflict. The
brain moved to luna. The test puts the nightly check's own prompt to one or two
models over a case set with known answers - memory ids, or planted text against
a real memory - kept in the database like the recall questions. The first
version listed all 56 cases by id and left the reader to look memories up and
edit a file. It now shows only the cases that need a person, opens both
memories, and takes the answer with a button; the scores update without asking
the models again.

A model can now go through the Review page's possible contradictions with Erik:
`list_contradictions` gives each pair with both texts and the checker's reason,
and `dismiss_contradiction` does what the page's "Not a contradiction" does. A
wrong memory is fixed with `supersede_thought`, which takes the pair off the
list. Both are on port 8790 only, on MCP and OpenAPI. The first run settled all
three open pairs: two memories corrected, one pair dismissed.

**Appearance**: the interface was blue because it was built before Erik's
preferences were in the brain. Theme (dark, light, or follow the system) and
accent colour are one setting for the whole brain, served with `/api/config`;
the default is dark with Erik's green, `#95c200`. Text on the accent turns black
or white by its luminance, and the greys are neutral so any accent sits well.

Also: `install.sv.md`, the installation guide in Swedish.

## 2026-10-20 — 0.16.0: thresholds belong to their embedding model

0.11.0 made a new embedding model a matter of a few clicks, but the two
similarity floors stayed behind: search 0.3 and the recall hook 0.5, both
measured with text-embedding-3-small. A score means something only for the
model that produced it, so after a switch the floors were guesses until someone
ran `scripts/eval-recall.mjs` over SSH, edited `.env` and restarted.

The Models card now has a **Search thresholds** section. Both floors are stored
in the database, a stored value wins over `RECALL_HINT_FLOOR` in `.env`, and a
change takes effect without a restart. The card says which embedding model the
floors were set for and warns when it is not the one in use.

The measurement runs from the card in the background. The question set is
uploaded there as the same JSON the script reads; it is kept in the database
beside the memories it is about, never in git or the image, and only on the full
listener. A result names questions by id and memories by UUID. It proposes
floors: search is the lowest score any right answer reached, less 0.1 (how 0.3
came about); the hint floor is the one that shows the right memory most often
minus how often it shows something for a question with no answer, a tie going
to the higher floor. During a re-embedding the new model can be measured on its
own vectors, and floors saved for it take effect in the same step as the
switch. A cancelled run takes them with it.

The script and the card share one measurement, `evaluate()` in
`recall-settings.mjs`. The duplicate (0.86) and contradiction (0.6) thresholds
are still fixed.

Also in this release: the metadata model's default is `openai/gpt-6-luna`.
OpenRouter retires gpt-4o-mini on 2027-01-14. In a side-by-side test Qwen3-235B
split a long Swedish note into 30 memories with copies and two invented facts,
and wrote Swedish metadata for English text; gpt-6-luna gave nine clean
memories and kept each text's language. And the Models card's buttons were
hidden until the pointer was over the card, because `.card .actions` won over
the card's own rule; they are now always shown.

The documentation was checked against the code and rewritten shorter. README is
now an overview with a per-port tool table; the design details moved to
`docs/how-it-works.md` and the MQTT sensors to `docs/home-assistant.md`; install
and connection steps each live in one place. The check found real drift:
`MQTT_UNREPORTED_FAULT` was documented but never passed to the container, so it
had no effect; `CORS_ORIGINS` and `OLLAMA_API_KEY` were missing from
`.env.example`; HowToUse expected six tools where there are ten, said editing
tags does not re-embed (it does), and the import guide still spoke of
credentials in vault rows, which the server has refused since 0.9.26.

## 2026-10-18 — 0.15.0: the brain can be switched off, and old pending is history

The **Trust and review state** card showed 45 memories as pending while the
review queue said 0. Both were right: the card counts every record, and those
45 were superseded or archived before anyone reviewed them. Since 0.9.4 only a
current memory can need a review, but the card still read as work waiting for
Erik. Pending is now two bars, **pending, new** and **pending, historical**,
and the new one is shown even at zero, because zero is the answer.

Drawing the 3D brain keeps a CPU core busy. A **3D brain** chip above it now
switches it off. Off means nothing is drawn and the graph query is not run; the
choice is kept per browser in `localStorage`. A click while the graph is still
loading starts a newer run, and the older one no longer mounts over it.

---

## 2026-10-14 — 0.14.1: a memory can be pointed at

To have a model correct one memory, Erik had to screenshot the card or
describe it and hope the search found the same row. The only id on the card
was the 8-character one on the **History** button, and that is the id of the
predecessor, not of the memory shown. Each card now has **Copy reference**,
which copies the full id and the title as one line ready to paste into a chat
with any connected model, followed by what should change. The clipboard helper
moved out of the Connect page into `clipboard.mjs` so both pages share it.

---

## 2026-10-14 — 0.14.0: the digest says what it leaves out

The digest already had a ceiling, 15 memories or 9,000 characters, but what
fell past it vanished without a word: the model never learned it existed, and
the sidebar's count of digest memories included rows no model would read.
ai-memory holds its cross-project profile to a fixed size for the reason that
matters here — every model reads it every session, and past a point each new
standing rule makes the others weigh less — and it counts what does not fit.

Now `memory_digest` ends with the memories that did not fit, by title and id,
and says they still apply and are found by search. The response carries
`omitted` and `omitted_items` for OpenAPI clients, and the Thoughts sidebar warns
under **Session digest** when any are left out. The pin hint states the test for
what belongs there: would a model get it wrong without it, across many
different tasks? The live digest held 11 memories, so nothing is left out today.

---

## 2026-10-14 — 0.13.1: meaning counts for more than title words

The first change made by the measurement. A variant with more weight on
meaning (0.80 instead of 0.65) and less on shared title words (0.15 instead of
0.30) was ahead on the seed questions, 83% against 75% right memory first. That
alone proved little: the seed set was written by looking at the memories. So a
first `/review-sessions` pass took eight questions Erik had actually asked in
the past week, each paired with the memory its session's receipt marked as
used, plus one that nothing should answer. On those eight the variant put the
right memory first five times; the old weights three.

| 44 answerable questions | hit@1 | hit@5 | MRR |
| --- | --- | --- | --- |
| 0.65 meaning, 0.30 title | 68% | 98% | 0.808 |
| 0.80 meaning, 0.15 title | 80% | 98% | 0.868 |

The hook's floor stays at 0.5. At 0.45 it shows the right memory a little more
often (91% against 86%) and still nothing for the seven questions without an
answer, but at 0.40 noise starts, and seven is too few to place the edge.

---

## 2026-10-14 — 0.13.0: recall is measured, not guessed

Every number in the ranking was set by hand against a handful of probes: 0.65
for meaning, 0.30 for title words, the receipt nudge, the hook's floor of 0.5.
Nothing said whether the next change would help or quietly make things worse.
The idea comes from [ai-memory](https://github.com/akitaonrails/ai-memory), which
lets no ranking change on by default until its retrieval benchmark says so.

`scripts/eval-recall.mjs` reads a question set on stdin — real questions, each
with the memories that answer it, plus questions nothing should answer — and
reports hit@1, hit@5 and reciprocal rank, and for the recall hook, at floors
from 0.40 to 0.60, how often it shows the right memory, only wrong ones, or
noise. The weights became `RANK_WEIGHTS` in `lib.mjs`, and `searchThoughts`
accepts overrides and a precomputed vector, so variants are compared in one run
on the same embeddings. The default ranking is unchanged.

The question set stays out of git (`eval/*.local.json`) and out of the image: it
names real systems. A seed set of 36 answerable and 6 unanswerable questions was
written from the live memories; questions from real sessions should replace it
over time.

---

## 2026-10-14 — 0.12.1: confirming a memory no longer blanks its title

A memory confirmed on the Review page could come back titled "Untitled memory"
with an empty summary. `applyReview()` normalised the metadata without the
memory's text, and `describesContent()` rejects a title or summary that names an
identifier, a path or a version the text does not contain — and an empty text
contains none of them. Every title naming `SETTINGS_KEY`, a file or a model id
failed that test and was replaced by the title derived from nothing.

The change log from 0.10.0 is what made it visible: it showed a memory created
with its title at 14:17 and blanked by `web-ui` at 14:33, the minute it was
confirmed. A review of about thirty memories that morning had done the same to
23 of them, before the change log existed. `applyReview()` now takes the text and
normalises against it, and leaves the metadata alone when it has none.

The 19 that the 00:10 dump still held intact got their title and summary back
from it, filling only the blanked fields; the other four were superseded
history reviewed in September, and their summaries were derived again from the
text.

---

## 2026-10-14 — 0.12.0: provider keys from the web UI

0.11.0 let the Models card choose models but kept every provider key in `.env`,
on the grounds that a key typed into the page would be stored in `app_settings`
and copied into every nightly `pg_dump`. True, and still the reason for how this
release does it: the card now takes addresses and keys for OpenRouter, OpenAI,
Ollama and the custom server, and seals each key with AES-256-GCM under
`SETTINGS_KEY` before it is stored. The dump holds ciphertext that is useless
without the `.env`, and the `.env` is kept with the other secrets.

The key field is write-only. The card is told whether a key exists and where it
came from (`.env` or set here) and never the key, not even its last characters;
an empty field on save keeps what is there, and *Remove values set here* falls
back to `.env`. Nothing is stored until a real call with the new values has
listed the provider's models, so a mistyped key or address is refused at once,
and a provider that never answers is given up after ten seconds instead of
hanging the page. Error text from a provider is scrubbed of anything shaped like
a key before it is shown, since OpenAI quotes the key it was given. A changed
`SETTINGS_KEY` leaves stored keys unreadable; the card says so and asks for them
again rather than guessing.

---

## 2026-10-14 — 0.11.0: models chosen from the web UI

Which provider and model each job used lived in `.env`, and the one model that
had changed in practice — the contradiction judge — changed by an edit, a commit
and a deploy. The Connect page now has a **Models** card on the LAN listener:
the embedding, metadata and contradiction models, each with a provider, a model
picked from the provider's own list (with prices where OpenRouter publishes
them), and a *Test* button that makes a real call before anything is saved.

Providers come from the environment: OpenRouter, OpenAI (`OPENAI_API_KEY`),
Ollama (`OLLAMA_URL`) and one custom OpenAI-compatible server (`CUSTOM_AI_URL`).
Keys never pass through the browser: a key typed into the UI would be stored in
`app_settings` and copied into every nightly `pg_dump`, which is precisely where
the secret store rule says it may not go. A provider without its key is listed
and cannot be chosen. An old `.env` with `EMBED_URL` or `META_URL` keeps working;
those become providers of their own.

The two chat models change at once. The embedding model cannot: every stored
vector belongs to the model that made it, and bge-m3, for one, answers in 1024
dimensions where text-embedding-3-small has 1536. So a new embedding model is
filled into a second column, `embedding_next`, in batches in the background,
while search keeps using the old column. An edit during the run clears the row's
new vector so it is done again. When every row is done the card offers a
comparison — one question, the top five from each model — and *Switch*, which
drops the old column, renames the new one and rebuilds the HNSW index in one
transaction (above 2000 dimensions, where HNSW stops, the column goes
unindexed). *Cancel* removes the new column and changes nothing. A run
interrupted by a restart resumes on boot. The nightly pass now also gives a
vector to any current memory that has none.

A new vector is not a new version of a memory. Until now every UPDATE moved
`updated_at`, and duplicate decisions and contradiction verdicts are only valid
while `updated_at` stands still — a re-embed would have voided every one of
them. `update_updated_at()` now moves only when content, metadata or tier
changes.

On a test brain the switch to bge-m3 took seconds and every memory came back
searchable, but the comparison also showed why the card warns about thresholds:
bge-m3 scores an unrelated memory around 0.40 where text-embedding-3-small gives
0.30, so the search, hook, duplicate and contradiction floors — all measured on
text-embedding-3-small — would need measuring again after a switch.

---

## 2026-10-14 — 0.10.1: a judge that does not cry wolf

The contradiction check in 0.10.0 asked the metadata model, gpt-4o-mini, and
on the live brain it called 14 of its first 20 pairs contradictions. Nearly all
were wrong: `cc/` routes to Claude and `cx/` to Codex was "a conflict", and so
were two machines with two different paths. A list like that teaches the reader
to ignore it.

The pairs it flagged became the test set, with three planted contradictions
beside them (a port, a preference, a retention period). A stricter prompt — same
item, same property, two values; different items, missing information and
special cases are always consistent; when in doubt, consistent — still left
gpt-4o-mini at nine false alarms. Qwen3-235B and DeepSeek V3.2, both open
weights, raised none and caught all three plants. Qwen is the cheaper of the
two, about a hundredth of a cent per pair, and is now the default as
`CONTRADICTION_MODEL`; another endpoint than OpenRouter falls back to
`META_MODEL`.

Verdicts remember the model that gave them. One from an earlier model is neither
shown nor kept: the nightly run judges the pair again, so the 0.10.0 verdicts
are replaced without touching the database by hand. A reader's *Not a
contradiction* is filed under the model `user` and survives a change of model.

---

## 2026-10-14 — 0.10.0: three ideas from OB1

Mimers Brain started from [OB1](https://github.com/NateBJones-Projects/OB1), and
OB1 has kept growing. Most of what it added since is already here in another
shape — fingerprint dedup, hybrid search, typed relations, provenance, a quality
audit. Three things were not, and this release takes them.

**Memories come to the prompt.** The standing rule says to search before acting,
and models follow it unevenly: on 2026-08-06 an ESPHome build was re-diagnosed
for ninety minutes while the answer sat in the brain. OB1's *live retrieval*
recipe answers that from the other side, and so does
`tools/hooks/mimer-recall.py` — a Claude Code `UserPromptSubmit` hook that
searches every prompt once and adds up to three memories to the model's context.
The server side is `POST /api/recall-hint`. It uses a semantic floor of 0.5
instead of search's 0.3, measured on the live brain: the ESPHome rule scored
0.54 against a real build prompt, while unrelated prompts topped out at 0.49. It
creates no recall receipt, since the model never asked, stores no prompt, and
refuses to embed a prompt that the secret gate would refuse to save.

**Every change is logged, and a delete can be undone.** OB1's *thought audit*
schema, done as a trigger so that it also sees what never passes through the
server: a psql session, a script, the loop with the wrong filter that emptied the
database on 2026-08-04. `thought_changes` records create, update and delete with
the writer's name and the fields as they were before. The writer reaches the
trigger as a transaction-local setting: each request runs under its client's
name, and a write without one is logged as `sql:<role>`. An edit in the web UI
used to overwrite the old text for good; each card now has a **Changes** list
with *Restore this version*. A deleted memory keeps its text, relations
included, for 30 days (`CHANGE_LOG_DELETED_DAYS`) and can be restored from the
Review page under its own id, or forgotten at once with *Forget now*.

**Contradictions are looked for.** The audit checks each memory on its own and
the duplicate list finds two that say the same thing; nothing noticed two that
say different things about one subject. OB1's *lint sweep* does. Here, every
pair of current memories with a similarity of 0.6 or more is read by the
metadata model, closest first, and it says whether both can be true now. The
first draft stopped at 0.86, where the duplicate list begins; a test brain
showed why that was wrong — the clearest contradiction, one server on port 8790
in one memory and on 8795 in the other, scored 0.87. Twenty pairs a night, or on
demand from the Review page; a verdict holds until either memory changes, so no
pair is paid for twice. Conflicts are shown with the same choices as duplicates, plus *Not a
contradiction*. Nothing is changed automatically.

Two smaller changes came with it. The database tests now build a database of
their own from `db/init.sql`, so they can run side by side and again without
cleaning up (`server/testing/db.mjs` says how). `test-isolation.ps1` checks that
the open listener sees no vault row through the change log or the recall hint,
and cleans its canaries out of the change log afterwards.

---

## 2026-10-14 — 0.9.32: a new memory may name itself

`capture_thought` takes the same optional `title` as `supersede_thought` got in
0.9.31: at most 100 characters, replacing only the extracted title and still
held to `describesContent()`. The reply names the saved title.

---

## 2026-10-14 — 0.9.31: a replacement may keep its title

Correcting one detail of a memory with `supersede_thought` also renamed it: the
tool took only the text, and the metadata model wrote a new title from scratch.
A memory titled "OmniRoute-LXC:n (10.0.0.42): CLI:t och tjänsten måste dela
samma .env" came back as "Felsökning av omniroute-CLI och systemd-tjänst" —
vaguer, and no longer the name a reader had learned to look for.

Nothing required that. Agents send only text so that trust is decided by the
server, never by the caller, but a title is not a trust field — and the web
API's own `POST /api/thoughts/supersede` already accepts whole metadata. The
MCP and OpenAPI tools simply never exposed it.

`supersede_thought` now takes an optional `title` of at most 100 characters.
It replaces only the extracted title and is still held to `describesContent()`,
so a title that belongs to another memory falls back to a derived one. The
reply names the title that was saved, so the caller sees when that happened.

---

## 2026-10-14 — 0.9.30: four review choices, not five

The Review page offered Restrict next to Evidence only, and nobody could say
what set them apart. Restrict wrote `can_use_as_evidence=false`, but search
never read that flag, so a restricted memory was found, ranked and labelled
exactly like an evidence-only one. Making it hide the memory from search would
not have helped either: Reject already does that, and archives rather than
deletes, so Restrict would have become Reject by another name.

Restrict is removed from the Review page, from `review_memory` and from the
HTTP API. The four choices left each do something the others do not:

- **Confirm** — the memory becomes a rule the agent may follow as Erik's own.
- **Evidence only** — a lead to check, never an instruction.
- **Mark stale** — evidence only, and back in the review queue to be updated.
- **Reject** — archived and gone from search.

Memories restricted before keep their flags, still behave as evidence only and
are still counted as restricted on the statistics page. A test now fails if the
button comes back.

## 2026-10-13 — 0.9.29: titles that describe, summaries that finish

An audit of all 287 current memories found 69 with a title or summary that was
cut off mid-word, copied from the opening of the text, or missing, and 151
Swedish memories with an English summary. Four causes, all fixed:

- The metadata model was never told which language to write in, so Swedish text
  got English titles and summaries. The prompt now says "the same language as
  the text", asks for a short descriptive title of at most 100 characters and a
  summary of one to three complete sentences, and forbids copying or cutting the
  text — "at most 180/500 characters" had invited exactly that.
- When the model's metadata was rejected, the fallback took the first 180 or 500
  characters as they came. `shorten()` now stops at a sentence end or a whole
  word and adds an ellipsis.
- The grounding check read punctuation straight after a path as part of the
  path ("...\README.md." was not found in the content), so correct summaries
  were silently thrown away and replaced by that fallback. Trailing `.`, `:` and
  `-` are now trimmed from path anchors.
- 33 memories imported from the old system had never had a title or summary.

`npm run audit` now reports `title-looks-cut` and `summary-looks-cut`. The 69
broken memories and the 151 (plus one the audit missed) English summaries were
rewritten by hand in the text's own language and checked against the grounding
rule before saving; the audit now finds none. One trap remains by design: a
title loses everything from the word "ersätter" or "kompletterar" onward, a rule
for legacy replacement prose — reword rather than fight it.

---

## 2026-10-13 — 0.9.28: a policy that arrives whole

Rule 15 told every model to call `memory_digest` at the start of a session, and
Claude Code never saw it: it cuts MCP server instructions at 2048 characters,
and the policy plus the connection scope was 3423. Everything after the middle
of rule 10 was gone — the digest rule, the secret rule, supersession and the
receipt rules. Found by reading what this very session had been given, which
ended in `… [truncated]`.

Clients now receive a short form on connecting (about 800 characters on every
listener, tested to stay under 2048) whose first line says to call
`memory_digest`; the digest opens with the full policy and the connection
scope before the standing memories, and the OpenAPI version returns `policy`
and `scope` beside the items. The full policy itself went from fourteen rules
and 3193 characters to ten and 2250: nothing was dropped, rules that said the
same thing twice were merged. The Connect page still offers the full text for
clients that ignore server instructions.

---

## 2026-10-13 — 0.9.27: what is in the digest

The session digest had no view of its own: the only way to see what every model
was handed was to open memories one at a time. The Thoughts sidebar now starts
with a **Session digest** filter and its count. The filter, the count, the 📌
tag and `memory_digest` itself share one SQL condition (`DIGEST_SQL`), so they
cannot disagree. Writing that view turned up a gap: a memory pinned but not yet
confirmed carried the tag although the digest left it out. It now says
**digest: awaiting confirmation** instead.

---

## 2026-10-13 — 0.9.26: the brain, and four ideas from Synapse

**The brain.** The Statistics page now opens with a 3D picture of the whole
memory: every current memory a glowing node inside a wireframe brain. Two
memories are connected when they share a kind, a task status, a project, a
topic, a person or a system, or when they mean nearly the same thing (cosine
0.60 or more — measured: 0.50 joined everything to everything, 0.70 left most
memories alone). Each kind of connection has its own line colour and a switch.
The most connected memory is the largest and sits deepest; where a memory sits
follows its meaning, from the three main axes of the embeddings
(`server/semantic.mjs`), so related memories share a region, named after the
topic, system or project most typical of it. Drag empty space to turn it,
scroll or pinch to zoom, grab a memory to stretch its lines out; it springs
back on release. Its neighbours lean only a little — an early version let them
follow, and with every kind of connection on, a held memory touches most of
the brain, so the whole thing moved as one block. Hover highlights fade in over
three quarters of a second; at first they lit instantly and the brain flashed
as the cursor crossed a crowded patch. No library: a 2D canvas fed by
`/api/graph`.

Then four ideas taken from [Synapse](https://github.com/Danialsamadi/synapse)
(ideas only; its code is GPL-3.0):

- **A secret gate.** "Never store raw secrets" lived only in tool descriptions,
  so it held exactly as well as the model reading them; the pattern check in
  `memory-quality.mjs` ran only in the audit script. Every write path now refuses
  text shaped like a private key, API key, token, JWT, URL password or
  `password: ...` before it reaches the metadata model, the embedder or the
  database, with a 422 naming only the kind. Placeholders, environment-variable
  names and SECRET_REF pointers pass. Run against all 579 rows first: no hits.
- **Receipts that count.** Used/ignored receipts were collected but never read
  back. They now nudge ranking by a few hundredths, centred on the average use
  rate (about one in four results is used, because a search returns five), and
  memories returned eight times or more but never used are listed on the Review
  page. Confirming one resets its count.
- **Age notes.** A result not verified for 180 days says so (`AGE: Verified 8
  months ago ...`). Not for incidents or history.
- **The session digest.** Only Claude Code reads a `CLAUDE.md`; DeepSeek, an
  OmniRoute model or a phone app started knowing nothing until they happened
  to search for the right thing. `memory_digest`, on every listener, returns
  the confirmed preferences and profile memories plus anything pinned on the
  Thoughts page, and policy rule 15 tells every client to call it once. Only
  the reader can pin — agents cannot set the field — and only confirmed
  memories are shown.

---

## 2026-10-06 — 0.9.25: when a memory was written

The **Thoughts** list showed only the date a memory was created, and the
**Review** page showed no date at all, so a pending memory or a duplicate pair
gave no hint of how old it was. Both now show the creation time as
`2026-10-06 - 20:54` in local time, the same in every language. The duplicate
query did not return `created_at` for either side of a pair; it now returns
`left_created_at` and `right_created_at`.

---

## 2026-09-18 — 0.9.24: a missing receipt is not a fault

Two days after 0.9.23 the TokenTracker said `CHECK` again. This time the
counters were right: one Claude Code session had searched the memory the
evening before and closed without filing its usage receipt. That is ordinary
— a harness that exits early cannot report — and nothing anyone needs to walk
over and check. A single unreported trace still shows in
`sensor.mimers_brain_recall_unreported`, but the status now stays `ok` until
the count reaches a threshold, because many missing receipts in one day mean a
client that never reports at all, which is worth a look.

The threshold is a slider in Home Assistant, `number.mimers_brain_unreported_fault`
(1–50), published through MQTT discovery like the sensors. A change takes effect
on the next publish, and the chosen value is kept as a retained message on the
broker so a restart of the brain does not forget it. `MQTT_UNREPORTED_FAULT` in
`.env` only supplies the starting value (5) the first time the brain connects.

## 2026-09-16 — 0.9.23: a status that can recover

The TokenTracker status page had shown `CHECK` for Mimers Brain for weeks while
the memory itself was perfectly healthy. Two MQTT counters were at fault, not
the brain. `memories_unembedded` counted every row without an embedding,
including archived ingest sources that are deliberately never embedded, so
every long-text import raised a permanent fault. It now counts only current,
non-rejected memories — the same definition the Statistics page already used.
`recall_unreported` counted every unreported trace since the beginning of time,
and since a crashed harness never files its receipt, that number could only
grow: one dead session in August would have kept the display amber until the
two-year retention pruned it. The counter now looks at a rolling 24 hours,
long enough to act on a missing receipt and short enough that the status heals
on its own. The Statistics page still shows the full history.

## 2026-09-02 — 0.9.22: one person, one useful title

The people facet showed `Louise` and `Louise Sjogren` as separate humans even
though the current metadata policy already names Erik's daughter simply
`Louise`. Both the full Swedish spelling and its ASCII form now resolve to the
canonical name on every write. The normalisation audit can therefore repair the
two historical rows that predate the rule without changing their lifecycle or
review history.

Three otherwise useful current memories still carried the extractor fallback
`Untitled memory`. That fallback is now treated as missing metadata, so the
normaliser derives a real title from the content. This is a standing write-time
guard as well as a cleanup for existing rows.

## 2026-08-29 — 0.9.21: one system, one spelling

The isolation suite could not run against the live memory at all: `/api/stats`
came back with `Docker` and `docker` as separate keys, and a client whose object
model is case-insensitive — PowerShell's among them — cannot parse that into an
object. Eight systems had drifted into two spellings each: `Docker`/`docker`,
`ESPHome`/`ESPhome`, `Node-RED`/`node-red`, `Tokentracker`/`TokenTracker`,
`DeepSeek Harness`/`Deepseek Harness`, `Node`/`node`, `bash`/`Bash` and
`python-collector`/`Python-collector`.

The audit pass reported nothing, and it was right to: systems are deduplicated
within a memory but nothing settled the spelling between memories. They are free
text on purpose — a system can be any machine, service or script — so a closed
vocabulary like the one topics have would be wrong. `canonicalSystem` fixes only
the spelling, keyed by lower case, for names the memory already uses. An unknown
system passes through exactly as written.

The statistics query is the durable half of the fix. People and systems now
group by lower case, and the most common spelling names the group, so a new
free-text name that arrives in two cases is counted once and displayed once
rather than splitting its own total. Topics and projects need none of this: a
topic comes from a closed lower-case vocabulary, and a project is one string.

## 2026-08-29 — 0.9.20: a port that can only read

Less capable models rarely look after a memory. They save what the repository
already records, write down their own reasoning, and never supersede the entry
they have just contradicted. Asking them to behave does not work, so a third
listener answers on port 8792 and simply never registers a tool that writes:
no `capture_thought`, `preview_ingest`, `apply_ingest`, `review_memory`,
`supersede_thought` or `delete_thought`, over MCP or OpenAPI. What remains is
search, list, fetch and statistics, plus `report_memory_usage`, which writes a
recall receipt rather than a memory and is asked for by every search. The
connection scope tells the model in plain words that it cannot remember
anything, so it asks the user to save instead of promising to.

This is the same reasoning the tier split already rests on: writing is a
capability of the listener, not a property of the request, so there is nothing
to talk the server into. The port serves `/mcp`, `/openapi.json` and `/tools/*`
and nothing else — no web UI and no dashboard REST, since both of those write.

`MCP_READ_KEY` is a third key on purpose. Handing a read-only client the open
key would let it write on 8791 with the same string, which is the whole thing
being prevented. Left empty, the port falls back to `MCP_ACCESS_KEY`, which
works but cannot be rotated on its own. The Connect page fills in the address
and the key like any other client.

The isolation suite grew from 48 checks to 78. The new ones assert an absence:
neither surface offers a write tool, `capture_thought`, `supersede_thought` and
`delete_thought` are refused even when the vault key is presented, nothing those
attempts sent reaches the memory, the port still answers a search, and the read
key opens 8792 and neither of the other two. The canary rows are listed rather
than searched, since a row saved without an embedding would be invisible to a
semantic search and the check would pass for the wrong reason.

Every `Invoke-WebRequest` in that suite now passes `-UseBasicParsing`. Without
it, Windows PowerShell 5.1 hands the body to the Internet Explorer engine and
throws a bare "Object reference not set to an instance of an object" on a
machine where IE was never set up — a failure that says nothing about the
server it was testing.

## 2026-08-24 — 0.9.19: punctuation is not an identifier

The live 0.9.18 dry-run caught a false positive before any metadata was written:
ordinary punctuation such as `Home Assistant:s`, `API:er` and `pickup/drop`
could be treated as a foreign technical identifier. The grounding guard now
limits that hard rejection to stronger signals: underscore-based identifiers,
numeric or multi-dot versions, and paths with multiple segments. A regression
test keeps natural Swedish and English punctuation out of the identifier path.

## 2026-08-24 — 0.9.18: memory is not project history

The central policy and the persistent Desktop Commander instructions now give
small models a narrow save gate: one current, verified piece of knowledge that can change a
future answer. Status reports, completed work, tests, releases, versions,
commits and session summaries belong in README and history/changelog files. If
a project lacks either file, the model proposes creating it instead of falling
back to Mimers Brain. `task` is reserved for explicitly unfinished work with a
concrete next step, while `user_confirmed` means the user confirmed the exact
memory text — approving work, wrapping up or saying continue is not enough.

The atomic-ingest limit is now 1200 characters and applies equally to capture
and `supersede_thought`, including MCP, OpenAPI and the web editor. Metadata
extraction defines every kind and treats `project` as the owning repository or
service rather than the client or harness. A deterministic metadata guard also
rejects translated titles or summaries that introduce a technical identifier
absent from the content.

`npm run audit` remains read-only and now reports UUID-only quality warnings for
oversized or multi-purpose current rows, completed tasks, session-history
language, possible secret fragments, ungrounded metadata and project/path
disagreement. It never prints memory content or secret values.

## 2026-08-20 — 0.9.17: the vocabulary has to still be there at the end

0.9.13 named `other` a last resort instead of the twenty-sixth equal option, and
that held - on short memories. Two Swedish memories about Mimers Brain itself,
about 4500 characters each, were saved on 2026-08-20 with topics `["other"]`
while `project` read `mimers-brain` correctly. The subject was never in doubt.
The closed list had simply scrolled thousands of characters out of reach by the
time the answer was written.

`supersede_thought` is the one write path with no length guard. Capture refuses
anything from 1500 characters upwards and sends it through `preview_ingest`,
which yields short atoms, so supersede is the only way a body that size reaches
the extraction whole. That is why the fix looked fine everywhere it was tested.

The text now sits inside a delimited block, so long prose cannot read as
instructions, and the closed list and the last-resort sentence are repeated
after it, next to the decision. One new line closes the gap those two rows fell
through: when `project` names a subject that is on the list, that subject
belongs in `topics`.

Measured against the two real rows on the live server, sixteen runs per prompt:
the old shape put `mimers-brain` in the topics four times and returned a bare
`["other"]` five times, with `node-red` and `powershell` among the misses. The
new shape got it right sixteen times out of sixteen and never reached for
`other`.

## 2026-08-20 — 0.9.16: say what it costs before it costs it

A dropdown that silently deletes rows is a trap, however well the label reads.
Shortening retention prunes immediately — that was the point — but the page said
nothing about what was about to disappear, and telemetry is not in the backup
path the way memories are.

Changing the retention now asks the server what the change would cost, then
states it: how many usage events and recall receipts are older than the new
window, that they go permanently, and that the statistics for that period go
with them. Cancelling puts the dropdown back. A shorter window that removes
nothing asks nothing. A standing line under the picker says what is in scope at
all — the usage log and the receipts, never a memory.

The endpoint carries the same split: `POST /api/usage/retention` without
`apply: true` only counts, and never writes.

## 2026-08-20 — 0.9.15: the receipt log is read, not audited

The retention dropdown in 0.9.14 answered a question nobody had asked. What was
wanted was to make the receipt table on the Review page shorter to read, not to
delete rows from the database. Two different things, and only one of them is
reversible.

The receipt list now has its own `Show` picker — 10, 25, 50, 100 or 200 rows,
remembered per browser in `localStorage` and sent to `/api/review` as a query
parameter. The default drops from 50 to 25. Nothing is deleted; the log is read
newest-first, and how far back it reaches is a reading choice.

The retention dropdown from 0.9.14 stays where it is. It answers the other
question — how long the rows live — and that one belongs on the Statistics page
next to the sentence that already explained it.

## 2026-08-20 — 0.9.14: who wrote it, and how long the receipts stay

Three small things a brain with several writers needs.

The Thoughts page did not reload when you came back to it. Review and Statistics
re-render on every visit; Thoughts only toggled a CSS class, so a memory you had
just confirmed still wore its `pending` tag until the page was reloaded by hand.
It calls `refresh()` now, which reruns the current query — the search text and
the filters survive the trip.

A memory said `origin: agent` and nothing more. That is enough when one agent
writes to the brain, and useless when Claude Code, Codex and a third harness all
write to the same one. `captured_by` now records the client from the MCP
handshake, and the review queue shows it. It is taken from the authenticated
handshake and stripped from caller-supplied metadata for the same reason the
trust fields are: an agent must not be able to name itself something else. The
handshake knows the *application*, never the model, which is the honest limit
here — `claude-code`, not `opus-5`. Only new memories carry it.

Retention was an env variable and a restart. It is a dropdown on the Statistics
page now, stored in `app_settings`, with `USAGE_RETENTION_DAYS` demoted to the
value a brain starts with. Shortening the window prunes immediately rather than
waiting for tomorrow's daily pass, and `Keep everything` turns pruning off
altogether. Only the full listener may set it: the open listener cannot see the
rows the policy governs.

One question this session raised and deliberately did not fix: a harness that
crashes mid-answer leaves its recall receipt unreported forever. That is the
right outcome. The trace is a log of what influenced an answer, and a report
reconstructed afterwards from a lost trace id would be a guess written down as a
fact. An unreported receipt costs nothing and now ages out with the rest.

## 2026-08-19 — 0.9.13: the extraction can only reuse what it can see

Filtering by project missed memories that were plainly about the project. Ten
Glance Clock memories sat under three spellings besides `glance-clock`, and the
same drift had produced `token-tracker`, `photo-frame`, `server-inventarium` and
four `snille/`-prefixed names. Eighteen rows, and every project filter was
quietly incomplete.

`topics` never drifts that way, because it has a closed vocabulary and a bad
value cannot reach the database. `project` is free-form on purpose: a genuinely
new project has to be able to name itself. But the model was naming projects
without being shown the ones already in use, so a new name was the default
outcome rather than a decision. `extractMetadata` now lists the existing project
names, ordered by how common they are, and says a new name is for when none of
them owns the text. The lookup is cached for five minutes because it sits on the
save path, and a failed lookup falls back to the plain instruction so a save is
never blocked by it.

The proof arrived before the fix did. A memory written during the cleanup landed
under the project `docker` — a topic word, not a project. That is the rule the
prompt now states outright.

`other` had the opposite problem: a closed vocabulary that offered it as one of
twenty-six equal options, so the model reached for it whenever it hesitated. It
had spread to 158 of 290 memories, and 98 of those carried nothing else, which
puts a memory beyond the reach of any topic filter. Sixty more carried `other`
beside a topic that already fit. The list now offers the twenty-five real
subjects, and a separate sentence names `other` as the fallback — never beside a
value that applies.

The database was reconciled to match: 148 rows relabelled, 18 renamed, five
filed under the wrong project. `npm run audit` reports zero. Ten memories keep
`other` on purpose — favourite colour, family, hometown, employer — because the
vocabulary has no personal subject and forcing one would make search worse.

A closed vocabulary stops bad values. It does not stop a lazy one, and it says
nothing at all about the facet next to it.

## 2026-08-17 — 0.9.7: a translation is not a foreign title

The 0.9.5 sanity check measured plain word overlap, and the first honest audit
showed what that costs: 32 rows flagged, of which the sampled one was a correct
English summary of a Swedish memory. A faithful translation shares almost no
words with its source, and this database is deliberately bilingual, so the check
would have replaced good summaries with mechanical ones across 28 rows.

The check now compares anchors instead — product names, identifiers, paths,
numbers and words of eight characters or more, which is what survives
translation. `ESPHome`, `WSL2` and `Docker` appear in both languages; `Wi-Fi`
and `mesh` appear in neither the Swedish nor the English wording of a memory
about the people facet. A candidate carrying anchors but none of the memory's
own is about something else. A candidate with no anchors at all is left alone,
because there is nothing to judge it by.

The lesson is worth keeping: a guard added to catch one observed failure was
calibrated on that single case, and the first full run over real data was what
exposed its blind spot. Run the audit before trusting the guard.

## 2026-08-17 — 0.9.12: Erik has one name

The people facet listed `Erik` and `Erik Pettersson` as different humans, and
`Snille` as a third thing entirely. They are all Erik, which made filtering by
person useless. The three now resolve to `Erik`, along with the YouTube handle
`MrSnille`. The full name and the handles remain in the memory text, so nothing
is lost by indexing them under one name.

`Snille` needed a distinction rather than a rule: it is a handle, a GitHub
account, and part of repository paths like `Snille/glance_clock_ha`. The facet
decides. In `people` it means the human and resolves to Erik; in `systems` it
means the account and is left alone. It was previously moved from people to
systems, which hid the fact that it is him.

## 2026-08-17 — 0.9.11: a replacement inherits the trust it replaces

`supersede_thought` passed `userConfirmed: true` unconditionally, on both the
MCP and the OpenAPI surface. Rewriting a memory that was pending and
evidence-only therefore promoted it to a user-confirmed instruction that the
user had never read, and removed it from the review queue in the same write.
Erik noticed the queue was empty and asked why.

Trust is now inherited: a replacement is confirmed only when every memory it
replaces was confirmed and instructable. One weak source keeps the replacement
pending. Both surfaces gained an explicit `user_confirmed` flag for the case
where the user really did approve this exact text, and both now report the
resulting review status so the caller cannot assume it.

The memories written before this change keep their confirmed status by Erik's
decision, since he approved that cleanup step by step. The rule applies forward.

Same shape as the audit fault in 0.9.6: a write path that quietly grants
instruction rights. Worth checking any other place that sets trust without being
told to.

## 2026-08-17 — 0.9.10: one unmatched anchor is not evidence

A short title carries too little text to detect its language, so
`Erik's server inventory at 10.0.0.x` on a Swedish memory was judged on the
single anchor `inventory` and rejected — in favour of a derived title that was
plainly worse. Rejection now requires at least two anchors, none of which
appear in the memory. The original failure still fails, because
`Mäta och optimera Wi-Fi-nätverket hemma` carries `optimera` and `nätverket`.

## 2026-08-17 — 0.9.9: decide the language before judging the subject

Anchors carry a translation across languages only when the memory happens to
name a product or a path. An accurate English summary of a Swedish memory that
names neither still looked foreign, which is what the remaining audit findings
turned out to be. The check now determines the language of the candidate and of
the content from function words and Swedish diacritics, and stands down when
they differ. Same language, same subject: a Swedish summary about Wi-Fi coverage
on a Swedish memory about the people facet is still rejected.

This is the third correction to one guard in one day, and every one of them was
found by running the audit over real data rather than by reasoning about the
code. That is the argument for having an audit that reports zero when it should.

## 2026-08-17 — 0.9.8: hyphens split on one side only

The anchor check kept hyphenated compounds whole while the content side was
tokenised on hyphens, so `ESPHome-setup` could never match a memory that says
`ESPHome-miljö`. Eleven titles were flagged for that reason alone. Compounds are
still judged whole when deciding what counts as an anchor — `ESPHome-setup` is
one name — but they are matched in parts, and parts shorter than three
characters are dropped so that `Wi-Fi` cannot match on `wi`. The substring
fallback is gone with them; an anchor now matches a whole content token or not
at all.

## 2026-08-17 — 0.9.6: the audit tells the truth again

`npm run audit` ran the completed v2 migration in dry-run mode. It was meant to
report zero and did so after 0.7.1, but it had drifted to 185 of 255 rows and
was no longer safe to act on. Three reasons, all inherent: it infers
`verified_at` from any date next to a keyword and `valid_for_version` from any
version string, so new memories always produce new proposals; it carries
hardcoded title, summary and kind overrides for thirteen ids, several of which
are now superseded history; and it re-normalises legacy rows without an origin,
which stamps them `legacy` and thereby grants `can_use_as_instruction`. An
audit must not quietly promote 86 memories to instruction-capable.

The migration is finished and remains in the git history, so the file is gone.
`npm run audit` is now `renormalise.mjs --all --dry-run`, which answers the one
question worth asking — which rows were written before the current guards — and
is idempotent by construction, because it only re-runs the four display facets
and infers nothing from the passage of time.

Worth recording: the deleted script already knew that Claude, Luba, Mimer and
Snille are not people. That knowledge sat in a one-shot migration instead of in
`memory-model.mjs`, where every write passes. A rule in the wrong place is the
same as no rule.

## 2026-08-17 — 0.9.5: the server decides who is a person, and titles must match

Two extraction faults surfaced during a cleanup pass over the whole memory.

The `people` facet had collected `Claude Code`, `Mimers Brain`, the GitHub
account `Snille`, the relationship labels `Eriks dotter` and `Erik's brother`,
and `Erik Bildmak` — a name the model built out of the Swedish phrase "Eriks
bildsmak". The prompt already asked for humans only; the model ignored it. The
real cause was asymmetry: `topics` is validated against a controlled vocabulary
server-side, while `people` was only deduplicated and trusted raw, with a single
hardcoded exception for `Luba`. That exception is now `resolvePeople()`, which
maps relationship labels to real names, moves known technical names to
`systems`, drops anything already indexed as a system in the same memory, and
discards any remaining name that is neither a known person nor written verbatim
in the memory text. A colleague named in the text still survives.

The extraction model also returned a title and summary belonging to a
completely different text: the memory defining the people facet was stored as
"Mäta och optimera Wi-Fi-nätverket hemma", with matching topic and project. The
content was intact, but a memory is selected from its title and summary, so it
had become unfindable. `describesContent()` now rejects a proposed title or
summary that shares less than 20% of its significant words with the memory, and
falls back to the existing deterministic `deriveTitle()` and `deriveSummary()`.
The check stands down for short memories, where there is too little signal.

## 2026-08-09 — 0.9.4: historical memories leave the review queue

An agent memory from 0.9.1 remained in pending review even though 0.9.2 and
0.9.3 had already superseded it. The queue, the Statistics pending KPI and MQTT
counters excluded only `archived`, so they incorrectly included `superseded`.
They now share one definition: only `lifecycle: current` can require review.
Historical records retain their original review status for traceability but no
longer appear as something the user must act on.

## 2026-08-09 — 0.9.3: fetch shows freshness before long memory text

Claude fetched a superseded server inventory with damaged text and concluded
that no intact copy existed. The history did contain the complete wording, but
`fetch` placed the long text before lifecycle and relations; a truncated tool
view could therefore hide both `lifecycle: superseded` and `superseded_by`.
`fetch` and `fetch_thought` now place `lifecycle`, `is_current`,
`superseded_by`, a freshness instruction and relations before content. A
historical id explicitly tells the client to fetch its replacement before using
the record as current knowledge.

## 2026-08-09 — 0.9.2: every search requires its own receipt

A Claude Code test exposed another edge case: the model ran two searches but
reported only the last one. The memory policy and both tool surfaces now state
explicitly that every non-empty search must be reported exactly once before the
final answer, multiple searches need separate reports, and fully ignored results
still need a receipt. JSON responses also include `receipt_required` and a
concrete `receipt_instruction`; MCP repeats the requirement immediately after
each `trace_id`.

## 2026-08-09 — 0.9.1: search and receipts use the same ID

OpenAPI search now returns `trace_id`, the exact field name accepted by
`report_memory_usage`. The previous `request_id` remains as a backwards-compatible
alias with the same value. MCP search also labels the value explicitly as
`trace_id`, while the shared memory policy and usage guides describe the complete
receipt flow. Clients therefore no longer leave searches "awaiting report" merely
because the search and reporting tools used different names for the same UUID.

## 2026-08-09 — 0.9.0: statistics measure memory health, not just traffic

The Statistics page now leads with what can safely be used: active memories,
the review queue, missing embeddings and metadata, recall receipt coverage and
overdue client reports. Raw rows remain visible as records including history,
so an archived ingest source, rejected memory or superseded predecessor no
longer inflates a KPI labelled as usable memory. Creation charts split records
by whether they are still active or are now inactive for the same reason.

Privacy-safe recall traces now have their own daily charts and per-client table.
Receipt coverage is reports divided by searches; usefulness is used ids divided
only by returned ids on traces that were actually reported, so an unknown result
is not silently called unused. The page explicitly starts this history with the
first 0.8.0 receipt and never treats older calls as missing reports. Queries,
answers and memory content remain absent from both the database telemetry and
the UI.

The existing activity, client, tool and MQTT views remain, grouped below memory
health and recall quality. Tool statistics add errors and p95 latency. MQTT's
overdue-receipt health now covers all retained open traces rather than forgetting
a missing receipt at midnight. The layout was rendered in a real browser and the
SQL exercised against an isolated pgvector database, including proof that the
open listener cannot aggregate vault records or full-listener receipts. A load
fixture with 20,000 memories, 150,000 usage events and 10,000 recall traces
returned the complete Statistics v2 payload in about 235 ms on the development
machine. All 24 Node tests and all 55 write-enabled container smoke checks pass.

---

## 2026-08-09 — 0.8.0: agent memory becomes governed memory

Memories now record where they came from, how certain they are and what a model
may do with them. Agent-authored inferences start as pending evidence rather than
silently becoming user instructions. A trusted review can confirm, restrict,
mark stale, keep as evidence, or reject them, and source and artifact references
remain attached to the record.

Long source text no longer has to become one transcript-shaped blob. Smart
ingest first proposes standalone atomic memories, saves nothing before approval,
then archives the verbatim source and links every accepted memory with
`derived_from`. The new Review page also presents semantic near-duplicates with
explicit keep, relate, supersede and merge actions; nothing is merged or removed
automatically.

Search now returns a privacy-preserving recall trace. Clients can report which
returned UUIDs materially influenced their answer, without storing the query,
answer or memory content. The central MCP/OpenAPI policy tells every model how
to apply these trust and reporting rules.

Home Assistant discovery now carries the review queue and aggregate recall
receipt coverage as counters only. A receipt left open for more than ten minutes
degrades service status, making clients that search but never report visible;
the companion TokenTracker 1.8.0 displays pending reviews and today's receipt
ratio without exposing queries or memory text.

The smoke test is read-only by default, emits clean JSON on request and requires
`-Write` for its 48 canary checks. Canary rows are cleaned in a `finally` block.
Together with 21 Node tests, the new flows were exercised against a real
temporary pgvector database before release.

---

## 2026-08-09 — 0.7.0: memories become records instead of incident-shaped blobs

The first 84 memories proved that good content is not enough. Free-form topic
tags had produced 171 spellings, completed work was labelled as tasks, and a
question about current SSH access could rank the canonical answer below shorter
side notes. Metadata v2 adds a title, summary, kind, lifecycle, task status,
project, systems, verification date and a controlled topic vocabulary while
keeping the old `type` field readable for existing clients.

Search is now hybrid: semantic similarity remains the base, but title and
summary word matches can lift the canonical answer. Superseded memories are
hidden by default but no longer have to be destroyed. `supersede_thought`
creates a replacement, preserves every predecessor and records full UUID
relations that the UI can follow in either direction.

The vault wording was corrected everywhere at the same time. It is for
sensitive context and exact `SECRET_REF` pointers, never raw passwords, tokens,
API keys or private keys. A migration command defaults to `--dry-run`, refuses
to apply unless the expected row count matches, prints no memory content, and
preserves non-canonical old tags under `legacy_topics`.

The UI exposes the new filters and history, semantic results return compact
title/summary cards, and the test suite now combines Node unit tests with 36
live-container isolation and history checks.

---

## 2026-08-09 — 0.6.0: a second door, for clients that never learned MCP

Open WebUI can call external tools, but it reads an OpenAPI document and calls
plain REST; it has no idea what JSON-RPC over `/mcp` is, and no setting makes it
learn. The usual answer is a proxy in front — Open WebUI ships one — but that is
a second service to run, update and forget about, wrapping a server that already
knows perfectly well what its own tools are. So the brain describes itself
instead: `GET /openapi.json` and one `POST /tools/<name>` per tool, on both
listeners, behind the same key.

The tier rule did not need restating so much as re-proving. Nothing about the new
surface can reach further than the listener it runs on: the open listener's
document does not mention `delete_thought`, offers no `vault` value for
`capture_thought`, and refuses to fetch a vault row by id. `test-isolation.ps1`
now checks all three, along with the fact that `MCP_OPEN_KEY` still stops at
`/mcp` — a URL key exists for dialogs with nowhere to put a header, and an
OpenAPI tool server has a perfectly good field for one.

`/openapi.json` is served without a key on purpose. It is tool names and argument
schemas, every word of it already published in this repo, and a client that
cannot read the document before it has been given a key cannot be configured at
all.

The one genuinely new exposure is CORS, since the browser fetches that document
from the page's own origin. `CORS_ORIGINS` lists the origins allowed to ask, and
is empty by default; an origin that is not on the list receives no CORS headers
and the browser refuses the answer. Nginx must not add a second set of headers on
top — a duplicated `Access-Control-Allow-Origin` is rejected outright, which
looks exactly like the server having no CORS at all.

What this costs: two descriptions of the same six tools, one in `mcp.mjs` for a
model to read and one in `openapi.mjs` for a program to parse. Merging them was
tried on paper and abandoned — the shapes are genuinely different, and the price
of unifying them was a rewrite of the file every existing client depends on.
Adding a tool now means adding it in both places; both files say so.

---

## 2026-08-08 — 0.5.1: a memory count is a gauge, not a meter

The four windowed memory counters — today, week, month, year — were published to
Home Assistant with `state_class: total_increasing`, which promises the value
only ever climbs and that any fall is a counter reset. Deleting memories breaks
that promise, and Home Assistant said so out loud: *"has state class
total_increasing, but its state is not strictly increasing"*, after a
housekeeping pass removed three superseded memories and the yearly count dropped.
Every such fall was being recorded as the start of a new cycle, quietly
corrupting the long-term statistics behind those sensors. They are now
`measurement`, which is what a count that can move in both directions actually
is. The call counters keep `total_increasing` deliberately: a call already made
cannot be un-made, so those only ever rise within their window.

---

## 2026-08-07 — one installation, three kinds of host

The short Compose snippet grew into a complete installation guide for Proxmox
LXC, Docker Desktop and an existing Ubuntu Server. It includes the failure modes
that only showed up in real operation: AppArmor errors disguised as failed build
steps, Docker ports bypassing simple firewall assumptions, the pinned Compose
name that protects the data volume, and the difference between stopping a stack
and deleting it with `-v`. The backup script also accepts host-side overrides
for its directory, retention and database identity, so a non-`mimer` service
account no longer needs to keep a locally edited script.

---

## 2026-08-06 — 0.5.0: the interface learns languages

The documentation had always existed in English and Swedish, but the live web
interface was Swedish-only. It now loads every visible label, message and guide
from JSON catalogs, chooses the browser language on first visit and remembers a
manual choice. English is the complete fallback. Adding another language means
copying one catalog and adding one entry to the manifest — no view code changes.

---

## 2026-08-06 — Three things the memory could not say about itself

The brain had answered faithfully for months without being able to say anything
about its own existence. Three questions had no answer: *how do I connect this
model?* (the answer lived in a document full of placeholder addresses), *is it
being used?*, and *is it alive?*

**The connection guide** became a third view in the web interface. The same
content as HowToUse, but filled in by the instance itself — addresses, keys, tool
list — with copy buttons. The document stays for what a page cannot explain: why
a setting is what it is, and how to rebuild the server.

The question that took longest to answer was which keys the page may show.
Everything is on a private network and the interface always sits behind Authelia,
so "someone signed out could see it" does not hold. But that is the wrong
question. The right one is *where the key travels*: showing `MCP_ACCESS_KEY` on
the proxied listener sends the vault key outside the trusted network through the
proxy,
across the internet and into a browser cache every time the page opens — and it
is the only credential that unlocks the vault on the LAN. So the rule became that
the vault key is served by the LAN listener alone. `MCP_OPEN_KEY` appears on
both; it is designed to travel in URLs and can never reach more than open tier.
Two new checks in `test-isolation.ps1` guard that.

**The statistics** demand honesty about what can be known. MCP hands over
`clientInfo` in the initialize handshake and never again — and the server is
stateless, a fresh transport per HTTP request, so by the time a `tools/call`
arrives the name is gone. The answer was a small cache: remember what initialize
said, keyed by source address plus user agent. That also meant reading the body
in the server rather than letting the transport do it, which it fortunately
accommodates by accepting an already-parsed body for exactly this case.

What the cache yields, though, is the **client application** — Claude Code,
Codex, a ChatGPT connector — never the model answering inside it. A model name is
simply not on the wire. The interface says so plainly instead of letting a column
promise something it cannot deliver.

The usage log deliberately stores **no content**: not the search query, not the
memory, not the result. A traffic log that quoted vault searches back would undo
the whole tier split it sits behind — and the statistics are readable from the
open listener. For the same reason that view counts only traffic that arrived on
the open listener, so it cannot even reveal that vault traffic exists.

Two traps along the way. The day boundary has to be cut in local time: left as
UTC, "today" would roll over at one or two in the morning and an evening memory
would land on tomorrow — which looks like a bug in the chart long before anyone
suspects the timezone. And the API returns only buckets that had activity, which
is right on the wire and wrong in a chart: two bars a month apart would sit side
by side, and a single quiet day stretched one bar across the whole card. The
series is made dense in the browser instead, so a quiet day is a gap you can see.

**MQTT to Home Assistant** publishes the counters as HA discovery under the
device Mimers Brain. The point of the availability topic is its *last will*: if
the process dies, the broker publishes `offline` on its behalf. Without one, a
dead brain looks exactly like a healthy one with nothing new to say — precisely
the confusion the Tokentracker sensors were once built to kill. Verified against
a throwaway broker in Docker, on both a planned stop and a hard kill.

The broker password lives in `.env`, not in a settings table in the interface.
The database is dumped nightly, and a credential that changes with one
`docker compose up -d` does not need to be in the backups too.

One detail that cost a restart: the variables have to be listed in
`docker-compose.yml` under `environment:`. A line in `.env` only reaches
Compose's own interpolation — it never lands in the container by itself.

**0.4.2 — the sidebar, not the list.** Erik asked whether the interface would get
slow once there were thousands of memories. Measuring beat guessing: a local
instance loaded with 20 000 memories and 150 000 usage rows put `/api/thoughts`
at **7 ms** — it is capped at 100 rows, so pagination would have solved nothing —
and `/api/stats` at **550 ms** for an 819-byte answer. That one is worse than it
looks, because the interface refreshes it on every search keystroke.

The interesting part was *where* the time went, because it was not where either
of us assumed. Postgres was innocent: fetching every row's metadata takes 43 ms,
and aggregating the same thing in SQL takes 53 ms — no win in the database at
all. The remaining ~540 ms was the driver decoding 20 000 JSONB values into JS
objects and the loop over them. So `stats()` now counts in SQL, and the win is
not that SQL counts faster: it is that the answer is one row instead of twenty
thousand. Measured after: **60 ms**, and the tier isolation suite still passes
all 22 checks.

Two details worth keeping. The `jsonb_typeof` guards are the old
`Array.isArray()` checks — metadata is free-form, and one hand-edited row whose
`topics` is a string must not fail the whole call; that case is now covered by a
test row. And `first`/`last` were quietly wrong before: the old code sorted Date
objects with the default comparator, which compares them as strings and
therefore ordered by weekday name. Nothing reads those fields yet, which is why
nobody noticed.

A trap walked straight into on the way out, and caught only because the same one
had been documented before: the `problem` text ends up on an ESPHome display
whose fonts carry a fixed glyph list, and `|` is not in it. A character outside
that list draws as *nothing* — it does not fall back to a box, it silently eats
part of the sentence. The separator is a slash now, and the whole string is run
through the same glyph vocabulary before publishing, so a database error full of
punctuation degrades to dots rather than to a message with holes in it.

The connection guide first had a `LAN_URL` to fill in by hand, and Erik objected
straight away to typing in an IP that can go stale. He was right. The obvious fix
does not work, though: `os.networkInterfaces()` inside the container returns
Docker's bridge address, and `socket.localAddress` returns the same, since the
port is NAT'd — auto-detection would have printed an address that works for
nobody, which is worse than an empty field. But there is a source that cannot be
wrong in the way that matters: the `Host` header on the LAN listener is by
definition an address a browser just reached us on. So the server learns its own
address from real visits and keeps it in a small `app_settings` table so it
survives a restart. `localhost` and `127.*` are filtered out — true, but useless
to hand to another machine. `LAN_URL` remains as a pure override.

---

## 2026-08-04 — A key that fits in a URL

Two clients had been registered in Claude Code for a while, and the memory
answered there every day. Then an attempt to add the same server on the chat side
of the desktop app came back with *"Couldn't register with Mimers Brain's
sign-in service"*.

The first thing that had to be untangled was that Claude Code and Claude Desktop
are **two different clients that happen to share a window**. Code reads
`~/.claude.json`; chat reads its own connector list. Neither sees the other's, so
a working memory in one says nothing about the other, and the empty Connectors
list was never a fault. That distinction is now written down in HowToUse — it is
the sort of thing that costs an hour exactly once per person.

The error itself was the connector dialog having no field for a header. Only
OAuth Client ID and Secret. Given a URL it cannot authenticate to, the client
falls back to the OAuth flow, tries to register dynamically, and fails — the
server has no OAuth at all.

### What was considered

Doing it properly means becoming an OAuth resource server: RFC 9728 metadata, a
`WWW-Authenticate` header pointing at it, JWT validation against a provider's
JWKS, and a provider to issue the tokens. The existing authenticator could have
been that provider — but its OIDC side turned out not to be enabled at all, so
that work would have started from zero.

It was a lot of machinery for one client's dialog, and it was shelved rather than
discarded: the whole design is in
[docs/oidc-connector-plan.md](docs/oidc-connector-plan.md), ready for the day a
shared key stops being good enough.

### What was built instead

`MCP_OPEN_KEY`, accepted as `/mcp?key=…` — but only on the open listener, only on
`/mcp`, and only when the variable is set. Empty, and the server is byte-for-byte
what it was.

The important part is that it is a **second** key. A credential in a URL is
stored in the client's config and written to every proxy access log, and the main
key — the one that opens the vault on 8790 — must never be put in that position.
The open listener cannot reach vault rows no matter what it is shown, so the
worst this key can leak is open tier. `/mcp` also had `access_log off` added so
the value is not written to disk on every call, and the server warns at boot if
the two keys are ever set to the same value.

`test-isolation.ps1` grew four checks around it, the one that matters being that
the **full listener refuses the URL key**. A convenience that quietly worked on
8790 too would have undone the whole tier split.

## 2026-08-04 — Mimers Brain built and deployed

The whole system came together in a day. It inherits its name from its
predecessor: a cloud-hosted [OB1](https://github.com/NateBJones-Projects/OB1)
install on Supabase, also called Mimers Brain. During the build the new one was
called "Mimers Valv" after its protected tier, but the vault is only one tier
inside the brain — not the whole system — so the name went back. Traces of
`valv` remain in container names, the volume and the SSH alias, deliberately left
alone: they are internal identifiers, and renaming them would have risked the
database for nothing.

### Why the move

The cloud version worked, but two things argued against putting secrets there:
every saved memory is sent to OpenRouter for embedding and metadata extraction,
and the MCP endpoint is a public URL behind a single key. The permission filter
in Claude Code said the same thing in practice — three of the first entries with
credential-shaped content were refused outright.

The conclusion was a self-hosted database on Proxmox, with a tier
that never leaves the local network.

### The architectural decision that matters most

The tier split lives in the **listener**, not the request. Port 8790 serves open
plus vault, port 8791 serves open only, and the MCP server on 8791 is built
entirely without the ability to reach vault rows. The alternative — reading
`X-Forwarded-For` and deciding whether the call came from inside — was rejected:
that header is caller-controlled, so one line would have lifted the whole vault.

`test-isolation.ps1` guards the boundary with eleven checks. All green, both
locally and against the deployed server.

### What was built

- Postgres 17 with pgvector, OB1's `thoughts` schema plus a `tier` column
- MCP server in Node, two listeners in one process, no deps beyond the SDK and `pg`
- Web UI with text and semantic search, filters, inline editing
- `backup.sh` + cron: nightly `pg_dump`, ten days of history
- Migration of 23 memories from the old brain, project notes and system docs

### Five traps that cost time

**OB1's schema was half-installed.** Reading and searching worked, but
`capture_thought` failed because `upsert_thought` was missing — the whole of step
2.6 in the setup guide had never been run. Fixed with an idempotent migration
before the move even started.

**`ssh-keygen -N '""'` in PowerShell** sets the passphrase to two literal quote
characters. The symptom was `ssh -v` reporting *"Server accepts key"* and then
denying anyway — which means the public key **is** installed correctly and the
fault is local. Two tool timeouts were burned before `-o BatchMode=yes` was used,
which would have failed immediately with the reason.

**AppArmor in an unprivileged LXC.** Surfaced as `npm install ... exit code 1`
mid-build, i.e. as a network problem. The real error was higher up the log:
`runc run failed: unable to apply apparmor profile`. Running was fixed with
`security_opt`; building needed one line on the Proxmox host.

**`Invoke-RestMethod` encodes the body as ISO-8859-1** when the charset is
missing from the `-ContentType` parameter. All sixteen imported memories got
U+FFFD where Swedish characters should have been, with embeddings computed from
the corrupted text. It looked like odd characters in the console, was dismissed
as a rendering artifact, and **the user was the one who spotted that the data was
actually destroyed**. Lesson: check the receiving end, not the console —
`select count(*) filter (where content like '%'||chr(65533)||'%')` must be zero.

**A false alarm about a leak.** The first proxy test reported that the vault was
visible from outside. It was not — the search patterns matched *open* memories
that happened to contain the words. Re-checked with six strings that exist only
in vault rows.

### Adjustments after measurement

The semantic search threshold was lowered from OB1's 0.5 to **0.3**. Measured
against Swedish paraphrases: identical sentence 1.00, shared keywords 0.79, a
rewording with no words in common 0.43. At 0.5 that last case was silently
dropped — which is exactly the kind of recall the memory exists for.

The web interface also needed real authentication. It called `/api/*` with only a
bearer key accepted, and a browser sends no such thing — the page had never
worked for a human. The key is now traded for an HttpOnly cookie, and from
outside the authenticator handles it.

### Surrounding setup

- LXC on `192.0.2.41`, Ubuntu 26.04, Docker 29.7.1, passwordless sudo
- Public hostname through the reverse proxy to 8791, with `/mcp` outside forward auth
- Registered in Claude Code as `mimers-brain` (LAN, full) and `mimers-brain-remote`
- Icon from a sticker PNG: background removed by flood fill from the corners, three sizes
- The Supabase project disconnected but left dormant as a fallback

### Version control

Until now the server had received its files piecemeal over `scp`, in four rounds,
and had drifted from the laptop: ten files missing and a duplicate sitting in the
wrong directory. Nobody could say what was actually running.

The repo now lives on GitHub, and the server is a real clone. Updating is one
command:

```bash
ssh <server> 'cd ~/mimers-brain && git pull && docker compose up -d --build'
```

The rename surfaced a trap that could have cost the whole database: Compose
derives the project name from the directory name, and the volume is called
`mimers-valv_valv-data`. A renamed directory would have silently created a fresh,
empty database. Solved by pinning `name: mimers-valv` in the compose file — hence
containers, volume and SSH alias still carrying the old name.

Eight memories also pointed at the old path, which no longer exists. They were
rewritten and re-embedded. **A memory that points somewhere wrong is worse than
no memory** — the next session would have followed the path straight into a wall.

### Topic casing

Verifying the translation turned up a real defect. The metadata extractor had
produced both `Home Automation` and `home automation` for the same idea, so they
filtered as two separate facets in the UI — and the stats object ended up with
keys differing only by case, which PowerShell's `ConvertFrom-Json` refuses,
silently returning the raw string instead of an object. That is why the isolation
suite suddenly reported an empty total.

Topics are now trimmed, lowercased and deduped on write; people keep their
capitalisation, being proper nouns. Twenty-five existing rows were normalised in
place. Embeddings are computed from content, not metadata, so nothing needed
re-embedding.

The suite also grew a twelfth check: it now verifies that it cleaned up its own
test rows. An earlier aborted run had left two behind.

### Commit identity

The initial commits were authored under an unintended Git identity. Before public
release the history was rewritten to use the maintainer's chosen public identity.
The identity is now pinned in the repo and the rule recorded: let Git resolve the
author itself instead of inheriting an account from the surrounding session.

### Editable tags

Topics and people could only be set at creation. Correcting a typo or merging two
spellings meant an API call by hand, so the edit form now carries type, topics and
people alongside the content.

Building it exposed a real gap: normalisation lived inside `captureThought`, so
anything written through `PATCH` bypassed it entirely and could reintroduce the
case-collision described above. It now lives in `normaliseMeta()` and runs on
every write. The form also leaves `content` out of the request when it has not
changed — the server re-embeds whenever it sees that field, and that is a paid
call.

The same defect had already split the person facet: the extractor produced both
`Erik` and `Erik Pettersson` for one person, so filtering on either missed rows.
Merged in place; embeddings come from content, so nothing needed recomputing.

### Documentation language

The docs were written in Swedish throughout, against the project's own rule that
code, comments and documentation are in English precisely so a repo can be
published. English is now the default, with the Swedish text kept alongside as
`*.sv.md`.
