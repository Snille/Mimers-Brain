import test from "node:test";
import assert from "node:assert/strict";
import { freshDatabase, skipWithoutDatabase } from "../testing/db.mjs";

test("the appearance is dark and green by default, stored once for every browser, and checked", {
  skip: skipWithoutDatabase,
}, async () => {
  process.env.DATABASE_URL = await freshDatabase("test_appearance");
  const db = await import("../lib.mjs");
  const appearance = await import("../appearance.mjs");
  try {
    await db.ensureSchema();
    assert.deepEqual(await appearance.appearance(), { theme: "dark", accent: "#95c200", save: "" });

    assert.deepEqual(await appearance.saveAppearance({ theme: "light" }), { theme: "light", accent: "#95c200", save: "" });
    assert.deepEqual(await appearance.saveAppearance({ accent: "#4AA3C7" }), { theme: "light", accent: "#4aa3c7", save: "" });
    assert.deepEqual(await appearance.appearance(), { theme: "light", accent: "#4aa3c7", save: "" }, "a field left out keeps its value");

    // The Save buttons follow the accent until they get a colour of their own.
    assert.equal((await appearance.saveAppearance({ save: "#E0A030" })).save, "#e0a030");
    assert.equal((await appearance.saveAppearance({ accent: "#4aa3c7" })).save, "#e0a030", "the accent leaves it alone");
    await assert.rejects(appearance.saveAppearance({ save: "blue" }), /save must be a colour/);
    assert.equal((await appearance.saveAppearance({ save: "" })).save, "");

    await assert.rejects(appearance.saveAppearance({ theme: "neon" }), /theme must be one of/);
    await assert.rejects(appearance.saveAppearance({ accent: "red" }), /accent must be a colour/);
    await assert.rejects(appearance.saveAppearance({ accent: "#95c200; background: url(x)" }), /accent must be a colour/);

    assert.deepEqual(await appearance.saveAppearance({ theme: "", accent: "" }), { theme: "dark", accent: "#95c200", save: "" },
      "an empty value brings back the default");
    // A damaged stored value never reaches a page as anything but the defaults.
    await db.setSetting("ui_appearance", JSON.stringify({ theme: "x", accent: "</style>" }));
    assert.deepEqual(await appearance.appearance(), { theme: "dark", accent: "#95c200", save: "" });
  } finally {
    await db.pool.end();
  }
});
