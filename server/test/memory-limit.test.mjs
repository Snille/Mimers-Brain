import test from "node:test";
import assert from "node:assert/strict";

import {
  MEMORY_LIMIT_MAX, MEMORY_LIMIT_MIN, SMART_INGEST_THRESHOLD,
  checkMemoryLimit, memoryLimit, refuseLong, setMemoryLimit,
} from "../memory-model.mjs";
import { fallbackAtoms, normalisePreviewCandidates } from "../smart-ingest.mjs";
import { memoryPolicy } from "../memory-policy.mjs";

// Each test sets its own limit and puts the default back.
const withLimit = (n, fn) => { setMemoryLimit(n); try { fn(); } finally { setMemoryLimit(SMART_INGEST_THRESHOLD); } };

test("the memory limit starts at the default and takes whole numbers in range only", () => {
  assert.equal(memoryLimit(), SMART_INGEST_THRESHOLD);
  for (const bad of [MEMORY_LIMIT_MIN - 1, MEMORY_LIMIT_MAX + 1, 1500.5, "abc", null])
    assert.throws(() => checkMemoryLimit(bad), (err) => err.status === 400);
  assert.equal(checkMemoryLimit("1500"), 1500);
  assert.equal(memoryLimit(), SMART_INGEST_THRESHOLD, "checking does not change it");
});

test("a raised limit lets longer text through refuseLong", () => withLimit(2000, () => {
  refuseLong("x".repeat(1999));
  assert.throws(() => refuseLong("x".repeat(2000)), /below 2000 characters/);
}));

test("the policy names the limit in use", () => withLimit(1500, () => {
  assert.match(memoryPolicy(), /longer than 1500 characters/);
}));

test("fallback atoms stay below the limit, even for one long sentence", () => withLimit(800, () => {
  const source = `${"word ".repeat(400)}\n\n${"A sentence. ".repeat(200)}`;
  const atoms = fallbackAtoms(source);
  assert.ok(atoms.length >= 3);
  assert.ok(atoms.every((a) => a.length < 800), atoms.map((a) => a.length).join(","));
}));

test("the preview splits a long candidate; apply refuses one", () => withLimit(800, () => {
  const long = "A durable fact about the network. ".repeat(60);
  const rows = normalisePreviewCandidates([{ content: long, metadata: { kind: "fact" } }], { split: true });
  assert.ok(rows.length >= 2);
  assert.ok(rows.every((r) => r.content.length < 800 && r.metadata.kind === "fact"));
  assert.throws(() => normalisePreviewCandidates([{ content: long }]), (err) => err.status === 400);
}));
