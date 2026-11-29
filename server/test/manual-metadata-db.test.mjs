import test from "node:test";
import assert from "node:assert/strict";
import { freshDatabase, skipWithoutDatabase, vectorAt } from "../testing/db.mjs";

// The web form sends every field, also the blank ones. A blank field is no
// choice: the metadata model fills it in, and what the person wrote is kept.
test("a memory written by hand gets the model's title and summary where it left them blank", {
  skip: skipWithoutDatabase,
}, async () => {
  process.env.DATABASE_URL = await freshDatabase("test_manual_metadata");
  process.env.OPENROUTER_API_KEY = "test-key";
  const realFetch = globalThis.fetch;
  let chats = 0;
  globalThis.fetch = async (url) => {
    if (!String(url).endsWith("/chat/completions"))
      return new Response(JSON.stringify({ data: [{ embedding: vectorAt(0) }] }));
    chats++;
    const proposal = {
      title: "Nightly NAS backup",
      summary: "The NAS backup job runs nightly at 02:00 on the Synology box.",
      kind: "procedure",
      topics: ["backup"],
    };
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(proposal) } }] }));
  };
  const db = await import(new URL(`../lib.mjs?manual-metadata=${Date.now()}`, import.meta.url));
  const content = "The NAS backup job runs nightly at 02:00 on the Synology box. Check the log after a power cut.";

  try {
    await db.ensureSchema();

    const blank = await db.captureThought(db.ALL, content, {
      metadata: { title: "", summary: "", kind: "", project: "homelab", topics: [] },
      origin: "user", userConfirmed: true,
    });
    assert.equal(chats, 1);
    assert.equal(blank.metadata.title, "Nightly NAS backup");
    assert.equal(blank.metadata.summary, "The NAS backup job runs nightly at 02:00 on the Synology box.");
    assert.equal(blank.metadata.kind, "procedure");
    assert.equal(blank.metadata.project, "homelab");

    const titled = await db.captureThought(db.ALL, content, {
      metadata: { title: "Backup of the NAS", summary: "", kind: "fact", topics: ["nas"] },
      origin: "user", userConfirmed: true,
    });
    assert.equal(chats, 2);
    assert.equal(titled.metadata.title, "Backup of the NAS");
    assert.equal(titled.metadata.summary, "The NAS backup job runs nightly at 02:00 on the Synology box.");
    assert.equal(titled.metadata.kind, "fact");
    assert.ok(titled.metadata.topics.includes("nas"));

    // Title and summary both given: no model call at all.
    await db.captureThought(db.ALL, content, {
      metadata: { title: "Backup of the NAS", summary: "Runs every night at 02:00.", kind: "fact" },
      origin: "user", userConfirmed: true,
    });
    assert.equal(chats, 2);
  } finally {
    globalThis.fetch = realFetch;
    await db.pool.end();
  }
});
