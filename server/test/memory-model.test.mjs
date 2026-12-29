import test from "node:test";
import assert from "node:assert/strict";

import {
  CAPTURE_GUIDANCE,
  OPEN_SCOPE,
  SMART_INGEST_THRESHOLD,
  VAULT_SCOPE,
  applyReview,
  deriveSummary,
  deriveTitle,
  languageOf,
  shorten,
  describesContent,
  inheritsConfirmedTrust,
  memoryFreshness,
  normaliseMeta,
  canonicalSystem,
  resolvePeople,
  refuseLong,
} from "../memory-model.mjs";

test("the direct-write limit leaves long source material to atomic ingest", () => {
  assert.equal(SMART_INGEST_THRESHOLD, 1200);
});

test("refuseLong lets text under the limit through and refuses the rest with a 400", () => {
  refuseLong("x".repeat(SMART_INGEST_THRESHOLD - 1));
  refuseLong(`  ${"x".repeat(SMART_INGEST_THRESHOLD - 1)}  `);
  assert.throws(() => refuseLong("x".repeat(SMART_INGEST_THRESHOLD)),
    (err) => err.status === 400 && /below 1200 characters/.test(err.message));
});

test("derives a compact title and summary without losing the content", () => {
  const content = "# Home Assistant SSH\n\nUse the root account.\n\nLong incident history.";
  assert.equal(deriveTitle(content), "Home Assistant SSH");
  assert.equal(deriveSummary(content), "Use the root account.");
});

test("a derived title or summary never stops in the middle of a word", () => {
  const sentence = "Eriks interna DNS ligger på gatewayen 10.0.0.1 och har lokala överstyrningar för tjänstenamnen";
  const long = `${sentence} som pekar mot Nginx Proxy Manager på 10.0.0.7, och brain.snille.net saknar en sådan post helt.`;
  const title = deriveTitle(long);
  assert.ok(title.length <= 120, title);
  assert.match(title, /…$/u);
  assert.ok(long.startsWith(title.slice(0, -1)));
  // The kept text ends where a word ends in the original.
  assert.match(long.slice(title.length - 1), /^[\s,]/u);

  const paragraph = Array.from({ length: 12 }, (_, i) => `Mening nummer ${i + 1} beskriver en egen sak i detalj.`).join(" ");
  const summary = deriveSummary(`Rubrik\n\n${paragraph}`);
  assert.ok(summary.length <= 500);
  assert.match(summary, /\.$/u, "cut at the end of a sentence");
  assert.equal(shorten("Kort text.", 500), "Kort text.");
  assert.equal(shorten("ett två tre fyra fem sex sju", 15), "ett två tre…");
});

test("legacy replacement prose is omitted from display titles", () => {
  assert.equal(
    deriveTitle("ERIKS MUSIKSMAK — ERSÄTTER den tidigare posten och en annan notering."),
    "ERIKS MUSIKSMAK",
  );
  assert.equal(
    deriveTitle("Löst nuläge. KOMPLETTERAR id abcdef12 med slutresultatet."),
    "Löst nuläge.",
  );
});

test("fetch freshness tells clients to follow a superseded memory before reading long content", () => {
  assert.deepEqual(memoryFreshness({ lifecycle: "current" }), {
    lifecycle: "current",
    superseded_by: null,
    is_current: true,
    freshness_instruction: null,
  });
  assert.deepEqual(memoryFreshness({
    lifecycle: "superseded",
    superseded_by: "2fe69676-0862-4256-9e37-5ea87655f769",
  }), {
    lifecycle: "superseded",
    superseded_by: "2fe69676-0862-4256-9e37-5ea87655f769",
    is_current: false,
    freshness_instruction: "Historical memory: fetch superseded_by before treating this as current knowledge.",
  });
});

test("normalises topic aliases and keeps the legacy type", () => {
  const meta = normaliseMeta({
    type: "task",
    topics: ["Token Tracker", "token-tracker", "Nätverk"],
  }, "Follow up the collector problem.");
  assert.equal(meta.kind, "task");
  assert.equal(meta.type, "task");
  assert.equal(meta.task_status, "pending");
  assert.deepEqual(meta.topics, ["tokentracker", "network"]);
});

test("a memory can hold several projects, the first one also as project", () => {
  const of = (meta) => { const m = normaliseMeta(meta, "Some text."); return [m.project, m.projects]; };
  assert.deepEqual(of({ projects: ["a", "b", "A"] }), ["a", ["a", "b"]]);
  assert.deepEqual(of({ project: "b", projects: ["a", "b"] }), ["b", ["b", "a"]]);
  // One project is stored as before, without a list.
  assert.deepEqual(of({ project: "a", projects: ["a"] }), ["a", undefined]);
  // A client that knows only `project` replaced the first one.
  assert.deepEqual(of({ project: "c", projects: ["a", "b"] }), ["c", ["c", "b"]]);
  assert.deepEqual(of({ project: "", projects: [] }), [undefined, undefined]);
});

test("topics and projects keep any text a reader writes, spaces included", () => {
  const meta = normaliseMeta({
    topics: ["Very specific device quirk", "very specific device quirk", "Nätverk"],
    project: "  My Home  Lab ",
  }, "A useful detail.");
  assert.deepEqual(meta.topics, ["Very specific device quirk", "network"]);
  assert.equal(meta.project, "My Home Lab");
  assert.equal(meta.legacy_topics, undefined);
  // What was filed away while the list was closed is kept as it was.
  assert.deepEqual(normaliseMeta({ legacy_topics: ["old"] }, "Text.").legacy_topics, ["old"]);
});

test("classifies Luba and Sleipner as systems, never people", () => {
  const meta = normaliseMeta({ people: ["Erik", "Luba"], systems: ["Home Assistant"] },
    "Luba is Erik's Mammotion mower and is named Sleipner in Home Assistant.");
  assert.deepEqual(meta.people, ["Erik"]);
  assert.deepEqual(meta.systems, ["Home Assistant", "Luba", "Sleipner"]);
});

test("tools and services proposed as people are moved to the systems facet", () => {
  const content = "Claude Code and Mimers Brain are two different MCP clients that Erik runs.";
  const meta = normaliseMeta(
    { people: ["Erik", "Claude Code", "Mimers Brain"], systems: ["Docker"] },
    content,
  );
  assert.deepEqual(meta.people, ["Erik"]);
  assert.deepEqual(meta.systems, ["Docker", "Claude Code", "Mimers Brain"]);
});

test("Erik has one name, and his handles resolve to it", () => {
  const content = "Repot Snille/storagesystem-ha ägs av Erik Pettersson, som heter MrSnille på YouTube.";
  const meta = normaliseMeta(
    { people: ["Erik Pettersson", "Snille", "MrSnille", "Erik"], systems: ["Snille"] },
    content,
  );
  assert.deepEqual(meta.people, ["Erik"]);
  // In the systems facet the same word means the GitHub account, and stays.
  assert.deepEqual(meta.systems, ["Snille"]);
});

test("Louise's full name and ASCII spelling resolve to one person", () => {
  const content = "Louise Sjögren använder person.louise_sjogren i Home Assistant.";
  const meta = normaliseMeta({
    people: ["Louise", "Louise Sjögren", "Louise Sjogren"],
  }, content);
  assert.deepEqual(meta.people, ["Louise"]);
});

test("a name invented from prose never reaches the people facet", () => {
  // "Erik Bildmak" was extracted out of the Swedish phrase "Eriks bildsmak".
  const content = "ERIKS BILDSMAK för YouTube-kanalen: DIY-elektronik, inte polerade produktbilder.";
  const meta = normaliseMeta({ people: ["Erik Bildmak"] }, content);
  assert.deepEqual(meta.people, []);
});

test("a real name written in the memory survives even when it is unknown", () => {
  const content = "Anna Svensson på Spectrogon äger mätriggen och bokar tid i den.";
  const meta = normaliseMeta({ people: ["Anna Svensson"] }, content);
  assert.deepEqual(meta.people, ["Anna Svensson"]);
});

test("relationship labels are stored as the actual name", () => {
  const { people } = resolvePeople(["Eriks dotter", "Erik's brother"], [], "");
  assert.deepEqual(people, ["Louise", "Timo"]);
});

test("a name indexed as a system in the same memory is not also a person", () => {
  const { people, systems } = resolvePeople(["Sonos"], ["Sonos"], "Sonos speakers went unavailable.");
  assert.deepEqual(people, []);
  assert.deepEqual(systems, ["Sonos"]);
});

test("a title and summary about a different text are replaced by derived ones", () => {
  const content = [
    "SÅ ANVÄNDS PEOPLE- OCH SYSTEMS-FACETTERNA I MIMERS BRAIN.",
    "",
    "People är reserverat för människor och ska aldrig innehålla namngivna tekniska enheter.",
  ].join("\n");
  const meta = normaliseMeta({
    title: "Mäta och optimera Wi-Fi-nätverket hemma",
    summary: "Chatt om strategier för att förbättra täckning och hastighet med mesh.",
  }, content);
  assert.equal(meta.title, "SÅ ANVÄNDS PEOPLE- OCH SYSTEMS-FACETTERNA I MIMERS BRAIN.");
  assert.match(meta.summary, /^People är reserverat/);
});

test("a faithful title and summary are kept exactly as proposed", () => {
  const content = [
    "SÅ ANVÄNDS PEOPLE- OCH SYSTEMS-FACETTERNA I MIMERS BRAIN.",
    "",
    "People är reserverat för människor och ska aldrig innehålla namngivna tekniska enheter.",
  ].join("\n");
  const meta = normaliseMeta({
    title: "People-facetten i Mimers Brain",
    summary: "People är reserverat för människor; tekniska enheter hör under systems.",
  }, content);
  assert.equal(meta.title, "People-facetten i Mimers Brain");
  assert.match(meta.summary, /tekniska enheter/);
});

test("replaces the generated placeholder title with one derived from content", () => {
  const content = "Home Assistant emits no event when an input boolean is already on.";
  const meta = normaliseMeta({ title: "Untitled memory" }, content);
  assert.equal(meta.title, content);
});

test("short content gives no signal, so proposed metadata is trusted", () => {
  assert.equal(describesContent("Anything at all here", "Too short."), true);
});

test("a summary in another language than the memory is refused, even a faithful one", () => {
  const content = [
    "Eriks ESPHome-miljö. Repot C:\\Users\\eripet\\Coding\\ESPHome redigeras på Windows.",
    "",
    "WSL2 (Ubuntu-24.04) är byggvägen för allt som ska hamna på hårdvara, och Docker är reservvägen.",
  ].join("\n");
  const english = "This document outlines the best practices for building and flashing devices"
    + " in an ESPHome environment using WSL2 and Docker.";
  assert.equal(describesContent(english, content), false);

  const meta = normaliseMeta({ summary: english }, content);
  assert.notEqual(meta.summary, english);
  assert.match(meta.summary, /byggvägen/);
});

test("an English memory keeps neither a Swedish nor a German summary", () => {
  const content = "PBS01 garbage collection on datastore nas must never overlap the 01:00 host backups"
    + " on TowerCube. GC on nas takes about 4 hours, and when it ran at 00:30 it deleted chunks"
    + " that the concurrent backups were using.";
  const swedish = "PBS01:s garbage collection på datastore nas får inte överlappa TowerCubes backuper"
    + " kl. 01:00; GC tar cirka fyra timmar.";
  const german = "Die Garbage Collection von PBS01 auf nas darf nicht mit den Backups um 01:00 auf"
    + " TowerCube überlappen, weil sie vier Stunden dauert.";
  const english = "PBS01 GC on nas must not overlap the 01:00 TowerCube backups, because it takes"
    + " about four hours and deletes chunks in use.";
  assert.equal(describesContent(swedish, content), false);
  assert.equal(describesContent(german, content), false);
  assert.equal(describesContent(english, content), true);
  assert.equal(normaliseMeta({ summary: german }, content).summary.startsWith("PBS01 garbage collection"), true);
});

test("the language of a text is told apart for Swedish, English and German", () => {
  assert.equal(languageOf("Det här är en text som handlar om backuper och när de körs."), "sv");
  assert.equal(languageOf("This is a text that is about backups and when they run."), "en");
  assert.equal(languageOf("Das ist ein Text über Backups und wann sie laufen, nicht mehr."), "de");
  assert.equal(languageOf("PBS01 GC"), null);
});

test("a short title with a single unmatched anchor is left alone", () => {
  const content = "Eriks serverinventarium på 10.0.0.x: Proxmox kör de flesta servrarna som LXC:er,"
    + " och Nginx Proxy Manager står framför dem.";
  assert.equal(describesContent("Erik's server inventory at 10.0.0.x", content), true);
});

test("an English summary of a Swedish memory is refused even without a shared name", () => {
  const content = [
    "EN NOTIS TAR SLOT 0 — andra slots överlever. Verifierat mot hårdvara.",
    "",
    "Håll egna scener borta från slot 0, eftersom scenen där förstörs och inte kommer tillbaka.",
  ].join("\n");
  const english = "Testing revealed that only the first slot is destroyed by notifications,"
    + " and that a decision was made not to implement a cache for this.";
  assert.equal(describesContent(english, content), false);
});

test("a hyphenated name matches the content it was split from", () => {
  const content = "Eriks ESPHome-miljö byggs i WSL2 och redigeras på Windows-laptopen.";
  assert.equal(
    describesContent("Eriks ESPHome-setup: best practices for flashing devices", content),
    true,
  );
});

test("a summary whose anchors are absent belongs to another text", () => {
  const content = [
    "Eriks ESPHome-miljö. Repot redigeras på Windows.",
    "",
    "WSL2 är byggvägen för allt som ska hamna på hårdvara.",
  ].join("\n");
  const foreign = "Chatt om strategier för att förbättra Wi-Fi-täckning hemma, inklusive mesh-system.";
  assert.equal(describesContent(foreign, content), false);
});

test("translated metadata cannot introduce a technical identifier from another memory", () => {
  const content = [
    "MikkoAni sparar arbetsflöden för ComfyUI i projektet comfyui-image-tools.",
    "",
    "Modellen qwen_image_edit används för bildredigering och testas lokalt.",
  ].join("\n");
  const contaminated = "MikkoAni uses zimage_base_better_pussy_v1.0 for image editing workflows.";

  assert.equal(describesContent(contaminated, content), false);
  const meta = normaliseMeta({ summary: contaminated }, content);
  assert.doesNotMatch(meta.summary, /zimage_base_better_pussy_v1\.0/i);
  assert.match(meta.summary, /qwen_image_edit/i);
});

test("natural punctuation is not mistaken for a foreign technical identifier", () => {
  const content = [
    "Kontrollera alltid Home Assistant-versionen innan API-åtgärder.",
    "",
    "Fråga den körande instansen och använd manuell PICK UP / DROP där det behövs.",
  ].join("\n");
  assert.equal(describesContent(
    "Home Assistant:s API:er och en manual pickup/drop mechanism måste verifieras live.",
    content,
  ), true);
});

test("a path at the end of a sentence still matches the content", () => {
  const content = String.raw`Inventeringen ligger i C:\Users\eripet\Coding\_secrets_\README.md och nycklarna i secrets.env per projekt.`;
  assert.equal(describesContent(String.raw`Läs C:\Users\eripet\Coding\_secrets_\README.md.`, content), true);
  assert.equal(describesContent(String.raw`Se C:\Users\eripet\Coding\_secrets_\README.md: den listar allt.`, content), true);
  // A path that really is not in the content is still caught.
  assert.equal(describesContent(String.raw`Läs C:\Users\eripet\Coding\_secrets_\OTHER.md.`, content), false);
});

test("non-task memories cannot carry a task status", () => {
  const meta = normaliseMeta({ kind: "procedure", task_status: "pending" }, "Deploy safely.");
  assert.equal(meta.task_status, undefined);
});

test("agent memories start as evidence while user-confirmed memories may instruct", () => {
  const inferred = normaliseMeta({}, "A model inferred this.", { origin: "agent" });
  assert.equal(inferred.origin, "agent");
  assert.equal(inferred.provenance, "inferred");
  assert.equal(inferred.review_status, "pending");
  assert.equal(inferred.can_use_as_instruction, false);
  assert.equal(inferred.requires_user_confirmation, true);

  const confirmed = normaliseMeta({}, "Erik confirmed this.", {
    origin: "agent", userConfirmed: true,
  });
  assert.equal(confirmed.provenance, "user_confirmed");
  assert.equal(confirmed.review_status, "confirmed");
  assert.equal(confirmed.can_use_as_instruction, true);
});

test("a replacement inherits trust and cannot promote a pending memory", () => {
  const pending = normaliseMeta({}, "A model inferred this.", { origin: "agent" });
  const confirmed = normaliseMeta({}, "Erik confirmed this.", { origin: "agent", userConfirmed: true });

  assert.equal(inheritsConfirmedTrust([confirmed]), true);
  assert.equal(inheritsConfirmedTrust([confirmed, confirmed]), true);
  // One weak source is enough to keep the replacement in the review queue.
  assert.equal(inheritsConfirmedTrust([confirmed, pending]), false);
  assert.equal(inheritsConfirmedTrust([pending]), false);
  assert.equal(inheritsConfirmedTrust([]), false);

  const restricted = applyReview(confirmed, "evidence_only");
  assert.equal(inheritsConfirmedTrust([restricted]), false);
});

test("review actions deterministically control allowed use", () => {
  const pending = normaliseMeta({}, "Needs review.", { origin: "agent" });
  const confirmed = applyReview(pending, "confirm", { actor: "Erik", at: "2026-08-09T12:00:00Z" });
  assert.equal(confirmed.can_use_as_instruction, true);
  assert.equal(confirmed.reviewed_by, "Erik");

  const rejected = applyReview(pending, "reject");
  assert.equal(rejected.review_status, "rejected");
  assert.equal(rejected.lifecycle, "archived");
  assert.equal(rejected.can_use_as_evidence, false);
});

test("a review keeps a title and summary that name an identifier", () => {
  // Confirming a memory titled after SETTINGS_KEY on 2026-10-14 turned its
  // title into "Untitled memory" and emptied its summary: the metadata was
  // normalised without the memory's text, so every identifier looked foreign.
  const content = "Mimers Brains SETTINGS_KEY förseglar de API-nycklar som skrivs in på rutan Modeller. "
    + "Nycklarna ligger krypterade i tabellen app_settings under ai_providers, och rutan ber om dem igen om nyckeln byts.";
  const meta = normaliseMeta({
    title: "SETTINGS_KEY förseglar leverantörsnycklar",
    summary: "SETTINGS_KEY krypterar nycklarna i app_settings.",
  }, content, { origin: "agent" });
  assert.equal(meta.title, "SETTINGS_KEY förseglar leverantörsnycklar");

  const reviewed = applyReview(meta, "confirm", { content });
  assert.equal(reviewed.title, meta.title);
  assert.equal(reviewed.summary, meta.summary);
  assert.equal(applyReview(meta, "confirm").title, meta.title, "without the text, nothing is guessed");
});

test("every public tool description forbids raw secret values", () => {
  for (const text of [CAPTURE_GUIDANCE, OPEN_SCOPE, VAULT_SCOPE]) {
    assert.match(text, /never store raw/i);
  }
  assert.doesNotMatch(VAULT_SCOPE, /vault \(keys, passwords, tokens\)/i);
});

test("a system keeps one spelling, whatever case it arrives in", () => {
  // Free text, so an unknown name must survive exactly as written.
  assert.equal(canonicalSystem("Sleipner"), "Sleipner");
  assert.equal(canonicalSystem("  Sleipner  "), "Sleipner");

  // Known ones settle on the spelling the memory already uses most.
  assert.equal(canonicalSystem("docker"), "Docker");
  assert.equal(canonicalSystem("DOCKER"), "Docker");
  assert.equal(canonicalSystem("ESPhome"), "ESPHome");
  assert.equal(canonicalSystem("node-red"), "Node-RED");
  assert.equal(canonicalSystem("TokenTracker"), "Tokentracker");
  assert.equal(canonicalSystem("Deepseek Harness"), "DeepSeek Harness");
  assert.equal(canonicalSystem("Bash"), "bash");
  assert.equal(canonicalSystem("node"), "Node");
});

test("two spellings of one system in a memory become one entry", () => {
  const { systems } = resolvePeople([], ["Docker", "docker", "ESPhome"], "");
  assert.deepEqual(systems, ["Docker", "ESPHome"]);
});
test("metadata paths preserve significant underscores in directory names", () => {
  const content = String.raw`Use the reference file C:\Users\tester\Coding\_secrets_\<project>\<file> for access; no values belong in memory.`;
  assert.equal(describesContent(String.raw`Read C:\Users\tester\Coding\_secrets_\<project>\<file>.`, content), true);
  assert.equal(describesContent(String.raw`Read C:\Users\tester\Coding\_secrets\<project>\<file>.`, content), false);
});

// A memory stores pointers to media, never the files. Anything that is not a
// clean pointer or an http(s) link is dropped, and repeats count once.
test("media pointers are kept clean and capped", async () => {
  const { normaliseMedia, normaliseMeta, MEDIA_MAX } = await import("../memory-model.mjs");
  const id = "11111111-1111-4111-8111-111111111111";
  assert.deepEqual(normaliseMedia([
    { source: "Immich", type: "person", id, title: "  Camilla  " },
    { source: "immich", type: "person", id },
    { type: "link", url: "https://example.com/a.pdf" },
    { type: "link", url: "javascript:alert(1)" },
    { source: "immich", type: "song", id },
    { source: "immich", type: "asset", id: "../../etc/passwd" },
    "not an object",
  ]), [
    { source: "immich", type: "person", id, title: "Camilla" },
    { type: "link", url: "https://example.com/a.pdf" },
  ]);
  const many = Array.from({ length: 30 }, (_, i) => ({ type: "link", url: `https://example.com/${i}` }));
  assert.equal(normaliseMedia(many).length, MEDIA_MAX);
  assert.equal("media" in normaliseMeta({ title: "A memory", media: [] }, "A memory."), false);
  assert.equal(normaliseMeta({ title: "A memory", media: many.slice(0, 1) }, "A memory.").media.length, 1);
});
