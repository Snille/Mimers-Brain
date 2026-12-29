import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

test("the sidebar and the list scroll apart, with a bar to resize them", () => {
  assert.match(html, /id="resizer"[^>]*role="separator"/);
  assert.match(html, /main > aside, main > section\.content \{ overflow: auto;/);
  assert.match(html, /grid-template-columns: var\(--aside-w, 250px\)/);
  assert.match(html, /"mimers-aside-width"/);
});

test("the search box stays at the top of the list", () => {
  assert.match(html, /\.content-head \{\s*position: sticky;/);
  assert.match(html, /<div class="content-head">\s*<div class="bar">/);
});

test("a memory's buttons are always shown, not only on hover", () => {
  assert.doesNotMatch(html, /\.card:hover \.actions/);
  assert.match(html, /<div class="memory-foot">\s*<div class="actions memory-actions">/);
});

test("values in the sortable sidebar lists can be pinned first", () => {
  assert.match(html, /"mimers-facet-pinned"/);
  assert.match(html, /Number\(isPinned\(key, b\[0\]\)\) - Number\(isPinned\(key, a\[0\]\)\)/);
});

test("the bottom strip shows date, lifecycle status and id after the buttons, in both languages", async () => {
  assert.match(html, /<div class="stamp"><span>\$\{fmt\(t\.created_at\)\}<\/span><span class="lifecycle-stamp">.*<code class="guid">/);
  for (const language of ["en", "sv"]) {
    const messages = JSON.parse(await readFile(new URL(`../public/lang/${language}.json`, import.meta.url), "utf8"));
    for (const key of ["thought.lifecycleStatus", "filters.pin", "filters.unpin", "layout.resize", "memoryPolicy.copy"])
      assert.ok(key.split(".").reduce((o, k) => o?.[k], messages), `${language}: ${key}`);
  }
});

// A memory written by hand used to skip the metadata model whenever the form
// sent its (blank) fields, so its summary was cut from the text itself.
test("blank fields from the web form are filled in by the metadata model", async () => {
  const lib = await readFile(new URL("../lib.mjs", import.meta.url), "utf8");
  const capture = lib.slice(lib.indexOf("export async function captureThought("));
  assert.match(capture, /\(!filled\.title \|\| !filled\.summary\) \? await extractMetadata\(content, \{ quiet: true \}\)/);
  assert.match(capture, /\.\.\.\(auto \|\| \{\}\), \.\.\.filled,/);
  assert.match(html, /<option value="" data-i18n="editor\.kindAuto">/);
});

test("Contexts sits between Memories and Review, with its texts in both languages", async () => {
  assert.match(html, /data-view="thoughts"[^\n]*\n\s*<button data-view="contexts"[^\n]*\n\s*<button data-view="review"/);
  const page = await readFile(new URL("../public/contexts-page.mjs", import.meta.url), "utf8");
  const used = [...page.matchAll(/"((?:contextPage|contexts)\.\w+)"/g)].map((m) => m[1]);
  for (const language of ["en", "sv"]) {
    const messages = JSON.parse(await readFile(new URL(`../public/lang/${language}.json`, import.meta.url), "utf8"));
    for (const key of ["nav.contexts", "header.newContext", "memoryPolicy.projectsLabel", "memoryPolicy.projectsWhy", "memoryPolicy.projectsDescription", ...used])
      assert.ok(key.split(".").reduce((o, k) => o?.[k], messages), `${language}: ${key}`);
  }
});

// An agent must never reach these: the flag belongs to the web form's routes.
test("only the web routes let a save choose its contexts and pin", async () => {
  const [index, mcp] = await Promise.all(["index", "mcp"].map((f) =>
    readFile(new URL(`../${f}.mjs`, import.meta.url), "utf8")));
  assert.equal(index.match(/readerPins: true/g).length, 2);
  assert.doesNotMatch(mcp, /readerPins/);
});
