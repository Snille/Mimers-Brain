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
  assert.match(html, /class="actions memory-actions"/);
});

test("values in the sortable sidebar lists can be pinned first", () => {
  assert.match(html, /"mimers-facet-pinned"/);
  assert.match(html, /Number\(isPinned\(key, b\[0\]\)\) - Number\(isPinned\(key, a\[0\]\)\)/);
});

test("each card shows its lifecycle status under the id, in both languages", async () => {
  assert.match(html, /<code class="guid">.*lifecycle-stamp/);
  for (const language of ["en", "sv"]) {
    const messages = JSON.parse(await readFile(new URL(`../public/lang/${language}.json`, import.meta.url), "utf8"));
    for (const key of ["thought.lifecycleStatus", "filters.pin", "filters.unpin", "layout.resize", "memoryPolicy.copy"])
      assert.ok(key.split(".").reduce((o, k) => o?.[k], messages), `${language}: ${key}`);
  }
});
