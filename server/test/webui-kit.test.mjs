import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const pub = new URL("../public/", import.meta.url);
const read = (name) => readFile(new URL(name, pub), "utf8");
const html = await read("index.html");
const sprite = await read("kit/icons.js");
const scripts = await Promise.all((await readdir(pub)).filter((f) => f.endsWith(".mjs")).map(read));
const { TAG_ICONS } = await import(new URL("icons.mjs", pub));

test("the page loads Snille's WebUI Kit and its icon sprite", async () => {
  assert.match(html, /<link rel="stylesheet" href="\/kit\/snille\.css" \/>/);
  assert.match(html, /<script src="\/kit\/icons\.js"><\/script>/);
  assert.match(await read("kit/VERSION"), /^\d+\.\d+\.\d+\s*$/);
});

test("the favicons are the kit's brain on the accent plate", async () => {
  assert.match(html, /<link rel="icon" href="\/favicon\.ico" sizes="48x48" \/>/);
  assert.match(html, /<link rel="icon" href="\/favicon\.svg" type="image\/svg\+xml" \/>/);
  assert.match(html, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png" \/>/);
  assert.match(await read("favicon.svg"), /<svg [^>]*viewBox="0 0 32 32"/);
  for (const file of ["favicon.ico", "apple-touch-icon.png"]) assert.ok((await readFile(new URL(file, pub))).length > 100, file);
});

// The Save buttons can have a colour of their own, so a new one needs the class.
test("every Save button has the save class", () => {
  let found = 0;
  for (const text of [html, ...scripts])
    for (const m of text.matchAll(/<button[^>]*>\$\{esc\(t\("[\w.]+\.save"\)\)\}|<button[^>]*data-i18n="editor\.save"[^>]*>/g)) {
      found += 1;
      assert.match(m[0], /class="[^"]*\bsave\b/, m[0]);
    }
  assert.ok(found >= 7, String(found));
  assert.match(html, /button\.save \{ background: var\(--save, var\(--accent-fill\)\)/);
});

// A missing icon draws nothing and raises no error, so check every name used.
test("every icon the page uses is in the kit's sprite", () => {
  const used = new Set(Object.values(TAG_ICONS));
  for (const text of [html, ...scripts]) {
    for (const m of text.matchAll(/icon\("([a-z0-9-]+)"\)/g)) used.add(m[1]);
    for (const m of text.matchAll(/#lucide-([a-z0-9-]+)/g)) used.add(m[1]);
  }
  for (const m of (scripts.join("\n").match(/const ICON = \{[^}]*\}/) || [""])[0].matchAll(/"([a-z0-9-]+)"/g)) used.add(m[1]);
  const missing = [...used].filter((name) => !sprite.includes(`id=\\"lucide-${name}\\"`));
  assert.deepEqual(missing, []);
});

test("tags and sidebar headings use icons, not emoji", () => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const text of [html, ...scripts]) assert.doesNotMatch(text, emoji);
});
