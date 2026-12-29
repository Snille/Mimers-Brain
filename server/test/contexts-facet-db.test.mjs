// The Contexts list in the sidebar of the Memories page: one chip per
// confirmed context, its count, and a filter that agrees with the tag.

import test from "node:test";
import assert from "node:assert/strict";
import { freshDatabase, skipWithoutDatabase } from "../testing/db.mjs";

test("the sidebar lists each context with a count and filters on it", {
  skip: skipWithoutDatabase,
}, async () => {
  process.env.DATABASE_URL = await freshDatabase("test_context_facet");
  const db = await import("../lib.mjs");
  const contexts = await import("../contexts.mjs");
  const insert = async (title, meta = {}) => (await db.pool.query(
    `INSERT INTO thoughts (content, metadata, tier) VALUES ($1, $2::jsonb, 'open') RETURNING id`,
    [`${title}.`, JSON.stringify({ title, kind: "fact", ...meta })])).rows[0].id;
  try {
    await db.ensureSchema();
    await contexts.saveContext({ name: "Spectrogon", projects: ["spectrogon"] });
    await contexts.saveContext({ name: "Semester" });
    await contexts.saveContext({ name: "Draft" }, { proposed: true });
    const named = await insert("Named fact", { contexts: ["semester"], review_status: "pending" });
    const standing = await insert("Work preference", { kind: "preference", project: "spectrogon" });
    await insert("Work fact", { project: "spectrogon" });
    await insert("Draft fact", { contexts: ["draft"] });
    // Replaced by a newer memory: not in the list the chip opens, so not counted.
    await insert("Old work preference", { kind: "preference", project: "spectrogon", lifecycle: "superseded" });

    // A proposal is not listed; a fact of the project is not standing, so it
    // is not counted; a memory waiting for review still is.
    const stats = await db.stats(db.ALL);
    assert.deepEqual(stats.contexts, { semester: 1, spectrogon: 1 });
    // What a model gets with each context: the memory waiting for review is
    // counted in the context but is not in its start pack.
    assert.deepEqual(stats.contextPacks, {
      semester: { fits: [], omitted: 0 },
      spectrogon: { fits: [standing], omitted: 0 },
    });
    // The project list counts every lifecycle unless asked for one; the web
    // page asks for the lifecycle its list shows, so the chip and the list agree.
    assert.equal(stats.projects.spectrogon, 3);
    const current = await db.stats(db.ALL, { lifecycle: "current" });
    assert.equal(current.projects.spectrogon, 2);
    assert.equal(current.kinds.preference, 1);
    assert.equal(current.lifecycles.superseded, 1);
    assert.equal(current.total, stats.total);
    assert.equal((await db.stats(db.ALL, { lifecycle: "all" })).projects.spectrogon, 3);
    const ids = (rows) => rows.map((r) => r.id);
    assert.deepEqual(ids(await db.listThoughts(db.ALL, { context: "semester" })), [named]);
    assert.deepEqual(ids(await db.listThoughts(db.ALL, { context: "spectrogon" })), [standing]);
    assert.deepEqual(ids(await db.listThoughts(db.ALL, { context: "draft" })), []);
    assert.deepEqual(ids(await db.textSearch(db.ALL, "Work", { context: "spectrogon" })), [standing]);

    // Several chips in one group: two projects
    // mean either; it can name many systems, so two systems mean both. People
    // and systems match in any letter case, as the sidebar counts them.
    const both = await insert("Both systems", { project: "home", systems: ["Home Assistant", "ESPHome"] });
    const ha = await insert("One system", { project: "home", systems: ["home assistant"] });
    // Several projects on a memory: with the setting off only the first counts,
    // everywhere; with it on it is found under, and counted in, each of them, and
    // is in the context of any of them.
    const policy = await import("../memory-policy.mjs");
    const shared = await insert("Shared", { kind: "preference", project: "alpha", projects: ["alpha", "spectrogon"] });
    const seen = async () => {
      const s = await db.stats(db.ALL, { lifecycle: "current" });
      return {
        alpha: ids(await db.listThoughts(db.ALL, { project: "alpha" })).includes(shared),
        spectrogon: ids(await db.listThoughts(db.ALL, { project: "spectrogon" })).includes(shared),
        context: ids(await db.listThoughts(db.ALL, { context: "spectrogon" })).includes(shared),
        base: (await db.pool.query(`SELECT id FROM thoughts WHERE ${contexts.BASE_DIGEST_SQL}`)).rows.some((r) => r.id === shared),
        counts: [s.projects.alpha, s.projects.spectrogon, s.contexts.spectrogon, s.contextPacks.spectrogon.fits.length],
        graph: (await db.memoryGraph(db.ALL)).nodes.find((n) => n.id === shared).projects,
      };
    };
    assert.deepEqual(await seen(), { alpha: true, spectrogon: false, context: false, base: true, counts: [1, 2, 1, 1], graph: ["alpha"] });
    assert.equal((await policy.saveMemoryPolicy({ multipleProjects: true })).multipleProjects, true);
    assert.deepEqual(await seen(), { alpha: true, spectrogon: true, context: true, base: false, counts: [1, 3, 2, 2], graph: ["alpha", "spectrogon"] });
    // A replacement inherits them, and a save keeps what the writer chose.
    const heir = await insert("Shared, rewritten", { project: "guess" });
    await db.linkSupersession(db.ALL, heir, [shared], { fresh: true });
    const inherited = (await db.getThought(db.ALL, heir)).metadata;
    assert.deepEqual([inherited.project, inherited.projects], ["alpha", ["alpha", "spectrogon"]]);
    const capture = async (text) => (await db.captureThought(db.ALL, text, { metadata: { title: text, summary: text, project: "one", projects: ["one", "two"] } }));
    const several = await capture("Several projects allowed");
    assert.deepEqual(several.metadata.projects, ["one", "two"]);
    await policy.saveMemoryPolicy({ multipleProjects: false });
    const single = await capture("Only one project allowed");
    assert.deepEqual([single.metadata.project, single.metadata.projects], ["one", undefined]);
    await assert.rejects(policy.saveMemoryPolicy({ multipleProjects: "yes" }), (err) => err.status === 400);
    for (const id of [heir, shared, several.id, single.id]) await db.deleteThought(db.ALL, id);
    const sorted = async (filters) => ids(await db.listThoughts(db.ALL, filters)).sort();
    assert.deepEqual(await sorted({ system: ["Home Assistant", "ESPHome"] }), [both]);
    assert.deepEqual(await sorted({ system: "Home Assistant" }), [both, ha].sort());
    assert.equal((await db.listThoughts(db.ALL, { project: ["home", "spectrogon"] })).length, 4);
    assert.equal((await db.listThoughts(db.ALL, { project: "spectrogon", lifecycle: ["current", "superseded"] })).length, 3);
    assert.equal((await db.stats(db.ALL, { lifecycle: ["current", "superseded"] })).projects.spectrogon, 3);
    assert.deepEqual(ids(await db.textSearch(db.ALL, "system", { system: ["ESPHome", "home assistant"] })), [both]);
  } finally {
    await db.pool.end();
  }
});
