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
