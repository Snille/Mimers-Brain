// Re-run the display and index facets of normaliseMeta over named memories.
//
//   node scripts/renormalise.mjs --all --dry-run          (npm run audit)
//   node scripts/renormalise.mjs --only <id>[,<id>...] --dry-run
//   node scripts/renormalise.mjs --only <id>[,<id>...] --apply --expected-count N
//   node scripts/renormalise.mjs --only <id> --set '{"topics":["mimers-brain"]}' --dry-run
//
// --all --dry-run is the standing audit: it answers both "which rows were
// written before the current normalisation guards?" and "which current rows
// trigger deterministic quality warnings?" Normalisation changes should
// normally report zero; warnings remain advisory. The pass is idempotent by
// construction and never infers anything from the passage of time.
//
// Use this when a server-side guard is added and existing rows were written
// before it. It rewrites only title, summary, people and systems, and leaves
// every other metadata key byte-identical, so lifecycle, trust and review
// state are never touched by a cleanup pass.
//
// --set additionally applies explicit values for kind, project and topics to
// every named id. Those facets cannot be derived from the text, so a wrong one
// written by the extraction model can only be corrected by stating it. The
// result still passes through normaliseMeta, so the controlled vocabularies
// apply and a typo cannot enter the database.
//
// title and summary are part of embeddingText(), so a changed row is embedded
// again; a stale vector would otherwise keep matching the wrong wording.
//
// The report never prints memory content, titles, summaries or secret values.

import { embeddingText, normaliseMeta } from "../memory-model.mjs";
import { memoryQualityWarnings } from "../memory-quality.mjs";
import { embed, pool, runAs, transaction } from "../lib.mjs";
import { loadModelSettings } from "../model-settings.mjs";

const argv = process.argv.slice(2);
const args = new Set(argv);
const apply = args.has("--apply");
const valueOf = (flag) => {
  const at = argv.indexOf(flag);
  return at >= 0 ? argv[at + 1] : null;
};

const ids = (valueOf("--only") || "").split(",").map((id) => id.trim()).filter(Boolean);
const expectedCount = Number(valueOf("--expected-count"));

const all = args.has("--all");

if (!all && !ids.length) throw new Error("Choose --all or --only <id>[,<id>...]");
if (all && ids.length) throw new Error("Choose either --all or --only, not both");
if (!apply && !args.has("--dry-run")) throw new Error("Choose --dry-run or --apply");
if (apply && (!Number.isInteger(expectedCount) || expectedCount < 1)) {
  throw new Error("--apply requires --expected-count N, the number of rows the dry run reported as changed");
}

const FACETS = ["title", "summary", "people", "systems"];
const SETTABLE = ["kind", "project", "topics"];

const overrides = JSON.parse(valueOf("--set") || "{}");
const unknown = Object.keys(overrides).filter((key) => !SETTABLE.includes(key));
if (unknown.length) throw new Error(`--set only accepts ${SETTABLE.join(", ")}; got ${unknown.join(", ")}`);
// A stated facet describes one memory, so it must never be sprayed over the database.
if (all && Object.keys(overrides).length) throw new Error("--set states a value for named memories; use it with --only");

const { rows } = all
  ? await pool.query("SELECT id, content, metadata, tier FROM thoughts ORDER BY created_at")
  : await pool.query(
    "SELECT id, content, metadata, tier FROM thoughts WHERE id = ANY($1::uuid[])",
    [ids],
  );

const missing = ids.filter((id) => !rows.some((row) => row.id === id));
if (missing.length) throw new Error(`Unknown memory ids: ${missing.join(", ")}`);

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const proposed = rows.map((row) => {
  const old = { ...(row.metadata || {}) };
  // A stated project is the memory's only one.
  if ("project" in overrides) delete old.projects;
  const normalised = normaliseMeta({ ...old, ...overrides }, row.content);
  const next = { ...old };
  const touched = [...FACETS, ...Object.keys(overrides)];
  for (const facet of touched) next[facet] = normalised[facet];
  // normaliseMeta drops an empty project entirely, so mirror that here.
  if (next.project === undefined) delete next.project;
  const fields = touched.filter((facet) => !same(row.metadata?.[facet], next[facet]));
  if (!same(row.metadata?.projects, next.projects)) fields.push("projects");
  return { row, next, fields };
});

const changed = proposed.filter((item) => item.fields.length);
// Inspect the stored snapshot. Normalising first can discard a contaminated
// summary and hide a raw credential or an incorrect path from the audit.
// Proposed changes and warnings both describe the input, even in apply mode.
const qualityWarnings = proposed.flatMap(({ row }) =>
  memoryQualityWarnings(row)
    .map((warning) => ({ id: row.id, ...warning })));
const report = {
  mode: apply ? "apply" : "dry-run",
  scope: all ? "all" : "named",
  requested: rows.length,
  changed: changed.length,
  changes: changed.map(({ row, fields }) => ({ id: row.id, fields })),
  quality_warning_count: qualityWarnings.length,
  quality_warnings: qualityWarnings,
};

if (!apply) {
  console.log(JSON.stringify(report, null, 2));
  await pool.end();
  process.exit(0);
}

if (changed.length !== expectedCount) {
  throw new Error(`Refusing to write: ${changed.length} rows would change, expected ${expectedCount}`);
}

// The embedding model chosen on the Models card, not the one in .env: a vector
// from another model has the wrong size for the column and fails the write.
await loadModelSettings();

for (const { row, next } of changed) {
  const vector = await embed(embeddingText(row.content, next)).catch(() => null);
  // Named in the change log, so a cleanup pass can be told apart from an edit.
  await runAs("renormalise-script", () => transaction((client) => client.query(
    `UPDATE thoughts
        SET metadata = $2::jsonb,
            embedding = COALESCE($3::vector, embedding),
            updated_at = now()
      WHERE id = $1`,
    [row.id, JSON.stringify(next), vector ? JSON.stringify(vector) : null],
  )));
}

console.log(JSON.stringify({ ...report, applied: changed.length }, null, 2));
await pool.end();
