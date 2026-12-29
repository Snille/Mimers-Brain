// Canonical memory vocabulary and compatibility helpers.
//
// The database intentionally keeps metadata in JSONB so old clients and old
// rows continue to work while the model evolves.  This module is the one place
// that turns free-form model output or UI input into the v2 shape.

export const MEMORY_KINDS = [
  "fact", "reference", "procedure", "decision", "lesson", "incident",
  "task", "idea", "preference", "profile",
];

export const MEMORY_LIFECYCLES = ["current", "superseded", "archived"];
export const TASK_STATUSES = ["pending", "done"];
export const MEMORY_ORIGINS = ["user", "agent", "import", "system", "legacy"];
export const MEMORY_PROVENANCE = [
  "observed", "inferred", "user_confirmed", "imported", "generated", "disputed",
];
export const REVIEW_STATUSES = ["confirmed", "pending", "evidence_only", "rejected", "stale"];
// "restrict" is gone: search never read can_use_as_evidence, so it acted as
// evidence_only, and hiding the memory would have made it reject by another
// name. Memories restricted before keep their flags and are counted as such.
export const REVIEW_ACTIONS = ["confirm", "evidence_only", "stale", "reject"];
// How long one memory may be: it must stay below this many characters. The
// owner sets it under Settings -> Memory policy (stored with the policy, see
// memory-policy.mjs); this module only holds the value, so it stays free of
// the database. A longer memory searches less precisely and leaves less room
// in the start pack, so the range is kept narrow.
export const SMART_INGEST_THRESHOLD = 1200;
export const MEMORY_LIMIT_MIN = 800;
export const MEMORY_LIMIT_MAX = 2000;
let memoryLimitValue = SMART_INGEST_THRESHOLD;
export const memoryLimit = () => memoryLimitValue;

// Whether a memory may belong to several projects, from the same Settings card.
// Off by default: with several projects per memory, a search or a project filter
// returned too many memories.
let multipleProjectsValue = false;
export const multipleProjects = () => multipleProjectsValue;
export const setMultipleProjects = (value) => { multipleProjectsValue = value === true; };

// The projects of a memory that count, the first one first.
export const projectsOf = (m) => dedupe([
  m?.project, ...(multipleProjectsValue && Array.isArray(m?.projects) ? m.projects : [])]);

// A whole number in range, or an error with status 400.
export function checkMemoryLimit(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < MEMORY_LIMIT_MIN || n > MEMORY_LIMIT_MAX) {
    const err = new Error(`The memory limit must be a whole number from ${MEMORY_LIMIT_MIN} to ${MEMORY_LIMIT_MAX}`);
    err.status = 400;
    throw err;
  }
  return n;
}

export function setMemoryLimit(value) {
  memoryLimitValue = checkMemoryLimit(value);
  return memoryLimitValue;
}

// One limit for every write path that takes whole text from a person: a new
// memory, a replacement, an edit and a merge. Longer text goes through
// preview_ingest, which splits it into atomic memories.
export function refuseLong(content) {
  if (String(content ?? "").trim().length < memoryLimit()) return;
  const err = new Error(`Long text must be split into atomic memories below ${memoryLimit()} characters`);
  err.status = 400;
  throw err;
}

export const CANONICAL_TOPICS = [
  "ai", "backup", "database", "deployment", "docker", "esphome", "git",
  "github", "home-assistant", "immich", "mimers-brain", "music", "network",
  "node-red", "open-webui", "photoframe", "powershell", "proxmox", "security",
  "snille-net", "ssh", "storagesystem", "tokentracker", "user-interface", "wsl", "other",
];

const TOPIC_ALIASES = new Map(Object.entries({
  "api key": "security",
  "api keys": "security",
  "backup procedures": "backup",
  "credentials": "security",
  "credentials management": "security",
  "data safety": "security",
  "data security": "security",
  "deploy": "deployment",
  "development workflow": "deployment",
  "docker-compose": "docker",
  "e-ink": "photoframe",
  "home automation": "home-assistant",
  "hacs integration": "home-assistant",
  "hacs": "home-assistant",
  "lan": "network",
  "mcp": "mimers-brain",
  "memory": "mimers-brain",
  "minne": "mimers-brain",
  "mimers valv": "mimers-brain",
  "nätverk": "network",
  "networking": "network",
  "säkerhet": "security",
  "server infrastructure": "network",
  "system access": "security",
  "token tracker": "tokentracker",
  "token-tracker": "tokentracker",
  "token tracking": "tokentracker",
  "user interface": "user-interface",
  "webui": "open-webui",
}));

const TYPE_TO_KIND = {
  observation: "fact",
  reference: "reference",
  project: "reference",
  task: "task",
  idea: "idea",
  person_note: "profile",
};

const KIND_TO_TYPE = {
  fact: "observation",
  reference: "reference",
  procedure: "reference",
  decision: "observation",
  lesson: "observation",
  incident: "observation",
  task: "task",
  idea: "idea",
  preference: "person_note",
  profile: "person_note",
};

export const VAULT_SCOPE =
  "This connection reaches open knowledge and the LAN-only vault. The vault is for sensitive context and SECRET_REF pointers only; never store raw passwords, tokens, API keys, private keys, or other secret values.";

export const OPEN_SCOPE =
  "This connection reaches open knowledge only. Sensitive context and SECRET_REF pointers belong in the LAN-only vault; never store raw secret values in either tier.";

// The read-only listener. Said plainly and early, because the point of that
// listener is a model that cannot be trusted to write: it should stop trying
// rather than spend a turn on a tool call that is not there.
export const READ_ONLY_SCOPE =
  "This connection reaches open knowledge and is READ ONLY. There are no tools to save, replace, review or delete a memory here, so never promise to remember something; ask the user to save it from a writing connection instead.";

export const CAPTURE_GUIDANCE =
  "Write one current, verified, standalone memory with one main purpose only when it can change a future answer or action and is not already represented by repository documentation, history, or source. Project status and completed work belong in README or history/changelog; if either file is missing, propose creating it instead of using memory as a substitute. Never store raw passwords, tokens, API keys, private keys, or other secret values. Use an exact SECRET_REF pointer instead.";

// How a model goes through the Review page's possible contradictions with the
// user; shared by the MCP and OpenAPI tools.
export const CONTRADICTION_GUIDANCE =
  "List the pairs the nightly check calls possible contradictions, newest first, with both texts and the checker's reason. " +
  "For each pair: read both, search the memory for what else bears on the subject, and propose one decision to the user - " +
  "not a contradiction (dismiss_contradiction), one memory wrong or outdated (supersede_thought with a corrected text; the pair then leaves the list), " +
  "or unclear (ask the user what you cannot know). Act only on the user's answer for that pair. The checker errs; its reason is a lead, not a verdict.";

// The same for the Review page's possible duplicates. Merging is left to
// supersede_thought, which writes the merged text with an agent's trust rather
// than the user's, as the page's own Merge does.
export const DUPLICATE_ACTIONS = ["keep_both", "related", "supersede"];
export const DUPLICATE_GUIDANCE =
  "List the pairs of current memories similar enough to be possible duplicates, the closest first, with both texts and the similarity. " +
  "For each pair: read both and propose one decision to the user - not duplicates (resolve_duplicate keep_both), " +
  "overlapping but each with its own purpose (resolve_duplicate related, which links them), one side says it all (resolve_duplicate supersede with canonical_id as the one to keep), " +
  "or both hold something the other lacks (supersede_thought with both ids and one merged text). Act only on the user's answer for that pair. " +
  "Similarity says two texts are alike, not that one is redundant.";

// One pair as a tool returns it: both sides with what is needed to judge them.
const pairSide = (row, prefix) => ({
  id: row[`${prefix}_id`],
  title: row[`${prefix}_metadata`]?.title || null,
  tier: row[`${prefix}_tier`],
  created_at: row[`${prefix}_created_at`],
  text: row[`${prefix}_content`],
});

export function contradictionPair(row) {
  return { left: pairSide(row, "left"), right: pairSide(row, "right"), reason: row.reason, checked_at: row.checked_at };
}

export function duplicatePair(row) {
  return { left: pairSide(row, "left"), right: pairSide(row, "right"), similarity: Number(Number(row.similarity).toFixed(3)) };
}

// The memory policy itself lives in memory-policy.mjs: each instance edits its own.

const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

// Half a year without a check is when a fact about a running system starts to
// deserve a second look. An incident is a record of what happened, so its age
// says nothing about whether it is still true.
export const AGE_NOTE_DAYS = 180;

// A hedge for the reader, not a verdict: "verified 8 months ago - may be
// outdated" lets the model check before it asserts. Counted from verified_at
// when the memory has one, otherwise from when it was written.
export function ageNote(metadata = {}, createdAt = null, now = new Date()) {
  if ((clean(metadata.lifecycle) || "current") !== "current") return null;
  if ((metadata.kind || metadata.type) === "incident") return null;
  const verified = clean(metadata.verified_at);
  const since = new Date(verified || createdAt || NaN);
  if (Number.isNaN(since.getTime())) return null;
  const days = Math.floor((now.getTime() - since.getTime()) / 86400000);
  if (days < AGE_NOTE_DAYS) return null;
  const months = Math.floor(days / 30);
  const age = months >= 24 ? `${Math.floor(months / 12)} years` : `${months} months`;
  return `${verified ? "Verified" : "Written"} ${age} ago (${since.toISOString().slice(0, 10)}) - may be outdated; check before relying on it.`;
}

export function memoryFreshness(metadata = {}, createdAt = null) {
  const age = ageNote(metadata, createdAt);
  const lifecycle = clean(metadata.lifecycle) || "current";
  const supersededBy = clean(metadata.superseded_by) || null;
  const isCurrent = lifecycle === "current";
  return {
    lifecycle,
    superseded_by: supersededBy,
    is_current: isCurrent,
    freshness_instruction: isCurrent
      ? null
      : supersededBy
        ? "Historical memory: fetch superseded_by before treating this as current knowledge."
        : `Historical memory (${lifecycle}): do not treat this as current knowledge.`,
    ...(age ? { age_note: age } : {}),
  };
}

// Media a memory points at: a person, an album or one photo on a media server
// set up under Settings -> Media sources, or a plain web link. Only the pointer
// is stored - the files stay on the server they came from, and the title is
// kept so a model reading a search result knows what it is without a call.
export const MEDIA_TYPES = ["person", "album", "asset"];
export const MEDIA_MAX = 20;
const MEDIA_SOURCE = /^[a-z0-9][a-z0-9-]{0,31}$/;
const MEDIA_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function normaliseMedia(list) {
  const seen = new Set();
  const kept = [];
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== "object") continue;
    const title = clean(raw.title).slice(0, 120);
    let ref = null;
    if (raw.type === "link") {
      const url = clean(raw.url);
      if (/^https?:\/\/[^\s/]+/i.test(url) && url.length <= 2000)
        ref = { type: "link", url, ...(title ? { title } : {}) };
    } else if (MEDIA_TYPES.includes(raw.type)) {
      const source = clean(raw.source).toLowerCase();
      const id = clean(raw.id);
      if (MEDIA_SOURCE.test(source) && MEDIA_ID.test(id))
        ref = { source, type: raw.type, id, ...(title ? { title } : {}) };
    }
    if (!ref) continue;
    const key = ref.type === "link" ? `link|${ref.url}` : `${ref.source}|${ref.type}|${ref.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(ref);
    if (kept.length >= MEDIA_MAX) break;
  }
  return kept;
}

function dedupe(list, { lower = false } = {}) {
  const seen = new Set();
  const kept = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const value = clean(raw);
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(lower ? key : value);
  }
  return kept;
}

// Systems are free text on purpose - a system can be any machine, service or
// script Erik happens to name - so there is no closed vocabulary to check
// against the way topics have one. What there is instead is a spelling: the
// same system written two ways becomes two systems, which double-counts it in
// the statistics and splits every filter that matches on it. This map fixes the
// spelling of the ones already in the memory, keyed by lower case so a new
// variant of a known name lands on the settled form. An unknown system passes
// through untouched, which is the point of the field.
const SYSTEM_SPELLINGS = new Map(Object.entries({
  "bash": "bash",
  "deepseek harness": "DeepSeek Harness",
  "docker": "Docker",
  "esphome": "ESPHome",
  "node": "Node",
  "node-red": "Node-RED",
  "python-collector": "python-collector",
  "tokentracker": "Tokentracker",
}));

export function canonicalSystem(value) {
  const name = clean(value);
  return SYSTEM_SPELLINGS.get(name.toLowerCase()) || name;
}

// Topics are free text, like systems: a reader may file a memory under any
// subject, spaces and all. The list above is the settled vocabulary: a known
// subject or one of its aliases lands on its settled spelling, so "Nätverk"
// and "network" stay one topic. Anything else is kept as written.
export function canonicalTopic(value) {
  const topic = clean(value);
  const key = topic.toLowerCase();
  const canonical = TOPIC_ALIASES.get(key) || key;
  return CANONICAL_TOPICS.includes(canonical) ? canonical : topic || null;
}

export function cleanTitle(value) {
  return clean(value)
    .replace(/^#+\s*/, "")
    .replace(/\s+(?:(?:—|–|-)\s*)?(?:ERSÄTTER|KOMPLETTERAR)\b.*$/iu, "")
    .replace(/[,:;—–-]\s*$/, "")
    .slice(0, 180);
}

const tokenSet = (value) =>
  new Set(String(value ?? "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);

// The people facet is a human index, but the extraction model fills it freely.
// It has produced tools and services (Claude Code, Mimers Brain), the GitHub
// account name, relationship labels, and names invented out of Swedish prose
// ("Erik Bildmak" from "Eriks bildsmak"). The server decides who is a person.
// Erik has one name in this facet. "Erik Pettersson" is the same human, and so
// are the handles "Snille" and "MrSnille"; splitting them made it impossible to
// filter by person. The full name and the handles stay in the memory text, so
// nothing is lost by indexing them under one name.
//
// "Snille" is also a GitHub account and part of repository paths such as
// Snille/glance_clock_ha. The facet decides which it is: in people it means the
// human, and in systems it means the account, which is correct there and is
// left alone.
const KNOWN_PEOPLE = new Map(Object.entries({
  "erik": "Erik",
  "erik pettersson": "Erik",
  "snille": "Erik",
  "mrsnille": "Erik",
  "camilla": "Camilla",
  "timo": "Timo",
  "louise": "Louise",
  "louise sjogren": "Louise",
  "louise sjögren": "Louise",
}));

// A relationship label carries no index value; store the actual name instead.
const RELATION_ALIASES = new Map(Object.entries({
  "eriks fru": "Camilla",
  "erik's wife": "Camilla",
  "eriks bror": "Timo",
  "erik's brother": "Timo",
  "eriks dotter": "Louise",
  "erik's daughter": "Louise",
}));

// Named technical entities that keep turning up in the people facet.
const NON_HUMAN_NAMES = new Map(Object.entries({
  "luba": ["Luba", "Sleipner"],
  "sleipner": ["Sleipner"],
  "mimer": ["Mimer"],
  "mimers valv": ["Mimers Valv"],
  "mimers brain": ["Mimers Brain"],
  "claude": ["Claude"],
  "claude code": ["Claude Code"],
  "claude desktop": ["Claude Desktop"],
  "codex": ["Codex"],
  "home assistant": ["Home Assistant"],
  "node-red": ["Node-RED"],
  "esphome": ["ESPHome"],
  "magicmirror": ["MagicMirror"],
  "glance clock": ["Glance Clock"],
  "music assistant": ["Music Assistant"],
  "open webui": ["Open WebUI"],
  "tokentracker": ["Tokentracker"],
  "immich": ["Immich"],
  "proxmox": ["Proxmox"],
  "portainer": ["Portainer"],
  "authelia": ["Authelia"],
  "comfyui": ["ComfyUI"],
  "docker": ["Docker"],
  "plex": ["Plex"],
}));

// A person the model invented out of prose never appears verbatim in the text.
function namedInContent(name, contentTokens) {
  const tokens = [...tokenSet(name)];
  return tokens.length > 0 && tokens.every((token) => contentTokens.has(token));
}

export function resolvePeople(people, systems, content = "") {
  const contentTokens = tokenSet(content);
  const systemNames = dedupe(systems);
  const systemKeys = new Set(systemNames.map((name) => name.toLowerCase()));
  const keptPeople = [];
  const addedSystems = [];

  for (const raw of dedupe(people)) {
    const key = raw.toLowerCase();
    const name = RELATION_ALIASES.get(key) || KNOWN_PEOPLE.get(key) || raw;
    const nameKey = name.toLowerCase();

    const nonHuman = NON_HUMAN_NAMES.get(nameKey);
    if (nonHuman) {
      addedSystems.push(...nonHuman);
      continue;
    }
    // Already indexed as a system in the same memory, so it is not a person.
    if (systemKeys.has(nameKey)) continue;
    if (KNOWN_PEOPLE.has(nameKey)) {
      keptPeople.push(name);
      continue;
    }
    if (!namedInContent(name, contentTokens)) continue;
    keptPeople.push(name);
  }

  return {
    people: dedupe(keptPeople),
    // Spelled before the dedupe, so "Docker" and "docker" in the same memory
    // collapse to one entry rather than to whichever came first.
    systems: dedupe([...systemNames, ...addedSystems].map(canonicalSystem)),
  };
}

// The extraction model has returned a title and summary belonging to a
// completely different text, which makes the memory unfindable even though the
// content is correct. Such metadata is discarded in favour of the deterministic
// derivation below.
//
// Plain word overlap cannot decide this, because a faithful English summary of
// a Swedish memory shares almost no words with it and this database is
// deliberately bilingual. Anchors are what survive translation: product names,
// identifiers, paths, numbers and long technical terms. A title or summary that
// carries anchors but none of the memory's own is about something else.
const SANITY_MIN_CONTENT_TOKENS = 12;

const SANITY_MIN_ANCHOR_LENGTH = 3;
const SANITY_MIN_ANCHORS = 2;

// A title and summary are always in the same language as the memory. The
// metadata model is told so, but it has still answered an English memory in
// German, and a later rewrite in Swedish. A title or summary whose language can
// be told apart from the memory's is refused, whatever it says.
// German has no word list of its own beyond what sets it apart: "den" and
// "an" are Swedish or English as well, and would only blur the vote.
const LANGUAGE_MARKERS = {
  sv: /[åäö]|\b(och|som|för|inte|att|den|det|är|med|till|från|när|kan|ska|men|här)\b/giu,
  en: /\b(the|and|of|to|is|are|that|with|for|from|when|can|should|not|this|these)\b/giu,
  de: /[ßü]|\b(und|der|die|das|ist|nicht|mit|für|von|auf|wird|werden|eine|einen|wenn|nach|bei|sind|kann)\b/giu,
};

export const LANGUAGE_NAMES = { sv: "Swedish", en: "English", de: "German" };

export function languageOf(text) {
  const scores = Object.entries(LANGUAGE_MARKERS)
    .map(([code, pattern]) => [code, (String(text ?? "").match(pattern) || []).length])
    .sort((a, b) => b[1] - a[1]);
  const [[code, best], [, runnerUp]] = scores;
  return best >= 2 && best > runnerUp ? code : null;
}

// True only when both languages can be told and they differ. A short title
// usually carries too few words to tell, and is then left to the other checks.
export function differsInLanguage(candidate, content) {
  const candidateLanguage = languageOf(candidate);
  const contentLanguage = languageOf(content);
  return Boolean(candidateLanguage && contentLanguage && candidateLanguage !== contentLanguage);
}

function anchors(value) {
  const text = String(value ?? "");
  // Hyphenated compounds are judged whole, because "ESPHome-setup" is one name.
  const compounds = text.match(/[\p{L}\p{N}][\p{L}\p{N}_-]*/gu) || [];
  const picked = compounds
    // The first word is capitalised by sentence case alone, so it proves nothing.
    .filter((word, index) => index > 0 || /\d/.test(word))
    .filter((word) => /\d/.test(word) || /\p{Lu}/u.test(word) || word.length >= 8);
  // They are matched in parts, because the content side is split on hyphens too.
  return [...new Set(picked
    .flatMap((word) => word.toLowerCase().split(/[-_]+/))
    .filter((part) => part.length >= SANITY_MIN_ANCHOR_LENGTH))];
}

function technicalAnchors(value) {
  const text = String(value ?? "");
  const identifiers = (text.match(/[\p{L}\p{N}]+(?:[._][\p{L}\p{N}]+)+/gu) || [])
    // A single prose dot such as Node.js is weak evidence. Underscores, digits,
    // or multiple separators are much stronger signs of a model, version or id.
    .filter((part) => part.includes("_") || /\d/u.test(part) || (part.match(/\./g) || []).length >= 2);
  // A path may end a sentence or a clause ("...\README.md." or "..\_secrets_:").
  // The path characters include . : and -, so that trailing punctuation used to
  // become part of the path, the path was then missing from the content, and a
  // correct summary was silently replaced by the first 500 characters.
  const paths = [...text.matchAll(/[\p{L}\p{N}._:-]+(?:[/\\][\p{L}\p{N}._:-]+){2,}/gu)]
    .map((match) => {
      const path = match[0].replace(/[.:-]+$/u, "");
      // Templates such as root/<project>/<file> stop this match at root.
      // Keep the directory separator: otherwise "_secrets" would appear to
      // match "_secrets_" just because the former is a substring of the latter.
      return path + (/[\/\\]/u.test(text[match.index + match[0].length] || "") ? "/" : "");
    });
  return [...new Set([...identifiers, ...paths]
    .map((part) => part.toLowerCase().replaceAll("\\", "/")))];
}

export function describesContent(candidate, content) {
  const normalisedContent = String(content ?? "").toLowerCase().replaceAll("\\", "/");
  // A translated summary may use entirely different prose, but it must never
  // introduce a model name, file, path, version or identifier from another
  // memory. This is the high-signal case that language detection used to skip.
  if (technicalAnchors(candidate).some((anchor) => !normalisedContent.includes(anchor))) return false;
  if (differsInLanguage(candidate, content)) return false;
  const contentTokens = tokenSet(content);
  if (contentTokens.size < SANITY_MIN_CONTENT_TOKENS) return true;
  const candidateAnchors = anchors(candidate);
  // One unmatched anchor is weak evidence, and a short title carries too little
  // text to detect its language: "Erik's server inventory" is a good title for a
  // Swedish memory, and "inventory" alone must not condemn it.
  if (candidateAnchors.length < SANITY_MIN_ANCHORS) return true;
  return candidateAnchors.some((anchor) => contentTokens.has(anchor));
}

// Shortens prose without cutting a word in half: at the last sentence end that
// keeps at least `keep` characters, otherwise at the last word, marked with an
// ellipsis. A plain slice(0, n) is what produced titles and summaries ending
// in "...ett git-rep" - 69 of 287 memories had one on 2026-10-13.
export function shorten(text, max, { keep = Math.round(max * 0.4) } = {}) {
  const value = clean(text);
  if (value.length <= max) return value;
  const head = value.slice(0, max);
  const sentence = Math.max(...[". ", "! ", "? "].map((end) => head.lastIndexOf(end)));
  if (sentence + 1 >= keep) return head.slice(0, sentence + 1);
  const word = head.slice(0, max - 1).lastIndexOf(" ");
  return `${head.slice(0, word > 0 ? word : max - 1).replace(/[\s,:;—–-]+$/u, "")}…`;
}

export function deriveTitle(content) {
  const line = String(content ?? "").split(/\r?\n/).map(clean).find(Boolean) || "Untitled memory";
  return shorten(cleanTitle(line), 120);
}

export function deriveSummary(content) {
  const paragraphs = String(content ?? "").trim().split(/\r?\n\s*\r?\n/).map(clean).filter(Boolean);
  const title = deriveTitle(content);
  const useful = paragraphs.find((part, index) =>
    index > 0 && part.replace(/^#+\s*/, "") !== title) || paragraphs[0] || content;
  return shorten(useful, 500);
}

function trustDefaults(origin, userConfirmed = false) {
  if (userConfirmed || origin === "user") return {
    provenance: "user_confirmed",
    review_status: "confirmed",
    can_use_as_instruction: true,
    can_use_as_evidence: true,
    requires_user_confirmation: false,
  };
  if (origin === "legacy" || origin === "import") return {
    provenance: "imported",
    review_status: "confirmed",
    can_use_as_instruction: true,
    can_use_as_evidence: true,
    requires_user_confirmation: false,
  };
  return {
    provenance: origin === "system" ? "generated" : "inferred",
    review_status: "pending",
    can_use_as_instruction: false,
    can_use_as_evidence: true,
    requires_user_confirmation: true,
  };
}

// A replacement must never be more trusted than what it replaces. Superseding a
// pending, evidence-only memory used to hand it user_confirmed trust, so a
// rewrite silently promoted it to an instruction the user had never seen and
// removed it from the review queue at the same time. Trust is inherited, and
// only an explicit user_confirmed may raise it.
export function inheritsConfirmedTrust(metadatas = []) {
  const list = (Array.isArray(metadatas) ? metadatas : []).filter(Boolean);
  if (!list.length) return false;
  return list.every((meta) =>
    clean(meta.review_status).toLowerCase() === "confirmed"
    && meta.can_use_as_instruction !== false);
}

export function normaliseMeta(meta = {}, content = "", defaults = {}) {
  const out = { ...meta };

  const proposedTitle = cleanTitle(out.title);
  const placeholderTitle = proposedTitle.toLowerCase() === "untitled memory";
  out.title = proposedTitle && !placeholderTitle && describesContent(proposedTitle, content)
    ? proposedTitle
    : deriveTitle(content);
  const proposedSummary = clean(out.summary);
  out.summary = proposedSummary && describesContent(proposedSummary, content)
    ? proposedSummary
    : deriveSummary(content);

  const proposedKind = clean(out.kind).toLowerCase();
  out.kind = MEMORY_KINDS.includes(proposedKind)
    ? proposedKind
    : (TYPE_TO_KIND[clean(out.type).toLowerCase()] || "fact");

  const proposedLifecycle = clean(out.lifecycle).toLowerCase();
  out.lifecycle = MEMORY_LIFECYCLES.includes(proposedLifecycle)
    ? proposedLifecycle
    : "current";

  if (out.kind === "task") {
    const taskStatus = clean(out.task_status).toLowerCase();
    out.task_status = TASK_STATUSES.includes(taskStatus) ? taskStatus : "pending";
  } else {
    delete out.task_status;
  }

  // Keep the old facet alive for clients released before the v2 model.
  out.type = clean(out.type) || KIND_TO_TYPE[out.kind] || "observation";
  // Any text: only the comma separates values in the editor. Kept as written, spaces and capitals included.
  out.project = clean(out.project) || undefined;
  // `project` is the first and often the only one. `projects` lists them all,
  // and is there only when there are several (Settings -> Memory policy). It is
  // kept while the setting is off, so turning it on again finds it. A `project`
  // that is not in the list was changed on its own, so it replaces the first.
  let projects = dedupe(out.projects || []).slice(0, 20);
  if (out.project) {
    const known = projects.find((name) => name.toLowerCase() === out.project.toLowerCase());
    projects = [out.project, ...(known ? projects.filter((name) => name !== known) : projects.slice(1))];
  } else if (projects.length) out.project = projects[0];
  if (projects.length > 1) out.projects = projects;
  else delete out.projects;
  if (!out.project) delete out.project;

  out.topics = dedupe(dedupe(out.topics || []).map(canonicalTopic).filter(Boolean));
  // legacy_topics is where unknown topics went while the list was closed; what
  // is there stays, and nothing new is added.
  const legacyTopics = dedupe(out.legacy_topics || [], { lower: true });
  if (legacyTopics.length) out.legacy_topics = legacyTopics;
  else delete out.legacy_topics;
  if (!out.topics.length) out.topics = ["other"];
  const resolved = resolvePeople(out.people, out.systems, content);
  out.people = resolved.people;
  out.systems = resolved.systems;

  for (const field of ["verified_at", "valid_for_version"]) {
    const value = clean(out[field]);
    if (value) out[field] = value;
    else delete out[field];
  }

  const proposedOrigin = clean(out.origin || defaults.origin).toLowerCase();
  out.origin = MEMORY_ORIGINS.includes(proposedOrigin) ? proposedOrigin : "legacy";
  const trust = trustDefaults(out.origin, Boolean(defaults.userConfirmed));

  const proposedProvenance = clean(out.provenance).toLowerCase();
  out.provenance = MEMORY_PROVENANCE.includes(proposedProvenance)
    ? proposedProvenance : trust.provenance;
  const proposedReview = clean(out.review_status).toLowerCase();
  out.review_status = REVIEW_STATUSES.includes(proposedReview)
    ? proposedReview : trust.review_status;

  for (const field of ["can_use_as_instruction", "can_use_as_evidence", "requires_user_confirmation"])
    out[field] = typeof out[field] === "boolean" ? out[field] : trust[field];

  // Rejected/restricted memories remain auditable but must never be injected.
  if (out.review_status === "rejected") {
    out.can_use_as_instruction = false;
    out.can_use_as_evidence = false;
    out.requires_user_confirmation = false;
    out.lifecycle = "archived";
  }

  out.source_refs = dedupe(out.source_refs || []);
  out.artifact_refs = dedupe(out.artifact_refs || []);
  // The contexts (contexts.mjs) whose start pack this memory is pinned into.
  const contexts = dedupe(out.contexts || [], { lower: true })
    .filter((id) => /^[a-z0-9][a-z0-9-]{0,31}$/.test(id)).slice(0, 10);
  if (contexts.length) out.contexts = contexts;
  else delete out.contexts;
  const media = normaliseMedia(out.media);
  if (media.length) out.media = media;
  else delete out.media;

  const reviewedAt = clean(out.reviewed_at);
  if (reviewedAt) out.reviewed_at = reviewedAt;
  else delete out.reviewed_at;
  const reviewedBy = clean(out.reviewed_by);
  if (reviewedBy) out.reviewed_by = reviewedBy;
  else delete out.reviewed_by;

  return out;
}

// The memory's own text has to come along. Normalised without it, every title
// or summary naming an identifier or a path - SETTINGS_KEY, a file, a version -
// failed describesContent() against an empty string, and confirming a memory on
// the Review page replaced its title with "Untitled memory" and its summary with
// nothing. Without content the metadata is left as it was rather than guessed at.
export function applyReview(meta, action, { actor = "user", at = new Date().toISOString(), content } = {}) {
  if (!REVIEW_ACTIONS.includes(action)) throw new Error(`Unknown review action "${action}"`);
  const out = typeof content === "string" ? normaliseMeta(meta, content) : { ...meta };
  const changes = {
    confirm: { review_status: "confirmed", provenance: "user_confirmed", can_use_as_instruction: true, can_use_as_evidence: true, requires_user_confirmation: false },
    evidence_only: { review_status: "evidence_only", can_use_as_instruction: false, can_use_as_evidence: true, requires_user_confirmation: false },
    stale: { review_status: "stale", can_use_as_instruction: false, can_use_as_evidence: true, requires_user_confirmation: true },
    reject: { review_status: "rejected", lifecycle: "archived", can_use_as_instruction: false, can_use_as_evidence: false, requires_user_confirmation: false },
  }[action];
  return { ...out, ...changes, reviewed_at: at, reviewed_by: actor };
}

export function embeddingText(content, metadata = {}) {
  const m = normaliseMeta(metadata, content);
  return [m.title, m.summary, content].filter(Boolean).join("\n\n");
}
