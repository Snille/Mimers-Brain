import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cpuPercent } from "../resources.mjs";

test("CPU percent is a share of the cores the container may use", () => {
  assert.equal(cpuPercent(300_000, 300, 1), 100);
  assert.equal(cpuPercent(150_000, 300, 2), 25);
  assert.equal(cpuPercent(null, 300, 2), null);
  assert.equal(cpuPercent(1000, 0, 2), null);
});

test("the resources section sits between the brain and memory health", async () => {
  const source = await readFile(new URL("../public/stats.mjs", import.meta.url), "utf8");
  const brain = source.indexOf("sections.brain.title");
  const resources = source.indexOf("sections.resources.title");
  const health = source.indexOf("sections.health.title");
  assert.ok(brain < resources && resources < health);
  assert.match(source, /\/api\/resources/);
  const server = await readFile(new URL("../index.mjs", import.meta.url), "utf8");
  assert.match(server, /path === "\/api\/resources"/);
});

test("both languages name every resources text", async () => {
  const [sv, en] = await Promise.all(["sv", "en"].map(async (language) =>
    JSON.parse(await readFile(new URL(`../public/lang/${language}.json`, import.meta.url), "utf8"))));
  assert.ok(sv.stats.sections.resources.title && en.stats.sections.resources.title);
  assert.deepEqual(Object.keys(sv.stats.resources).sort(), Object.keys(en.stats.resources).sort());
  const source = await readFile(new URL("../public/stats.mjs", import.meta.url), "utf8");
  for (const [, name] of source.matchAll(/stats\.resources\.(\w+)/g))
    assert.ok(sv.stats.resources[name], `missing stats.resources.${name}`);
});
