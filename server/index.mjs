// Mimers Brain - entry point.
//
// Three listeners, deliberately:
//
//   PORT_FULL (default 8790)  open + vault, read and write. LAN only. Never
//                                            proxy this one.
//   PORT_OPEN (default 8791)  open only, read and write. This is what Nginx
//                                            Proxy Manager forwards
//                                            brain.example.net to.
//   PORT_READ (default 8792)  open only, READ ONLY. For a model that should be
//                                            allowed to look things up but not
//                                            to keep the memory tidy.
//
// The tier set is a property of the listener, not of the request. There is no
// header, parameter or path that lets a caller on the open port reach a vault
// row - the tools on that port are constructed without the capability. Writing
// works the same way: the read-only listener never builds a write tool, so
// there is nothing to talk it into.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { timingSafeEqual, createHash } from "node:crypto";

import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { buildServer } from "./mcp.mjs";
import { memoryLimit, multipleProjects, refuseLong } from "./memory-model.mjs";
import * as policy from "./memory-policy.mjs";
import { spec, callTool } from "./openapi.mjs";
import * as db from "./lib.mjs";
import * as ai from "./ai.mjs";
import * as models from "./model-settings.mjs";
import * as recall from "./recall-settings.mjs";
import * as contradictionEval from "./contradiction-eval.mjs";
import * as appearanceSettings from "./appearance.mjs";
import * as contexts from "./contexts.mjs";
import * as media from "./media.mjs";
import { resourceUsage } from "./resources.mjs";
import { startMqtt, stopMqtt, mqttStatus, publishNow, publishSoon } from "./mqtt.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(ROOT, "public");
const VERSION = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8")).version;

const PORT_FULL = Number(process.env.PORT_FULL || 8790);
const PORT_OPEN = Number(process.env.PORT_OPEN || 8791);
const PORT_READ = Number(process.env.PORT_READ || 8792);
const ACCESS_KEY = process.env.MCP_ACCESS_KEY || "";
const OPEN_KEY = process.env.MCP_OPEN_KEY || "";
const READ_KEY = process.env.MCP_READ_KEY || "";

// Origins allowed to call the OpenAPI surface from a browser. Empty by default,
// which is the same as "no browser on another origin may call this": a tool
// server reached from a page needs it, curl and server-side callers never do.
// Comma separated, scheme and port included - "https://llm.example.net:8080".
const CORS_ORIGINS = (process.env.CORS_ORIGINS || "")
  .split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function json(res, code, payload, extra) {
  const body = JSON.stringify(payload);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", ...extra });
  res.end(body);
}

// Null unless this particular origin was allowed, so an unlisted one simply gets
// no CORS headers and the browser refuses it - which is the point. The header is
// echoed rather than wildcarded whenever a concrete origin was configured, and
// Vary: Origin keeps a cache from serving one origin's answer to another.
function corsHeaders(req) {
  const origin = req.headers.origin;
  if (!origin || !CORS_ORIGINS.length) return null;
  const any = CORS_ORIGINS.includes("*");
  if (!any && !CORS_ORIGINS.includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": any ? "*" : origin,
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "600",
  };
}

function sameSecret(given, expected) {
  const a = Buffer.from(String(given || ""));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function keyOk(req) {
  if (!ACCESS_KEY) return true;
  const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "")
    || req.headers["x-access-key"] || "";
  return sameSecret(given, ACCESS_KEY);
}

// Some clients cannot send a header at all. Claude Desktop's connector dialog
// takes a URL and nothing else, so a key that is not in the URL cannot be given
// to it. Hence this second key, and it is deliberately a *different* one: a
// credential in a URL ends up in the client's stored config and in every proxy
// access log, which is a downgrade the main key should not have to accept. This
// one is only ever honoured by the open listener, so what a leak costs is open
// tier - readable to anyone who can log in to the web UI anyway - and it can be
// rotated without touching a single existing client.
function openKeyOk(url) {
  if (!OPEN_KEY) return false;
  return sameSecret(url.searchParams.get("key"), OPEN_KEY);
}

// The read-only listener's own key. A third one on purpose: handing a model the
// open key would let it write from 8791 with the same string, which is the whole
// thing we are trying to prevent. This one opens nothing but the read port, so
// it can be pasted into a client of modest judgement and rotated on its own.
// Header or URL, because the clients that need this are the ones with a single
// URL field; what it can reach is read-only anyway.
function readKeyOk(req, url) {
  if (!READ_KEY) return false;
  const given = (req.headers.authorization || "").replace(/^Bearer\s+/i, "")
    || req.headers["x-access-key"] || url.searchParams.get("key") || "";
  return sameSecret(given, READ_KEY);
}

// Browser session. MCP clients send a bearer token, but a browser cannot - so
// the UI trades the access key for an HttpOnly cookie once. Derived from the
// key rather than stored, so there is no session table to keep.
const SESSION_VALUE = ACCESS_KEY
  ? createHash("sha256").update(`${ACCESS_KEY}|valv-session`).digest("hex")
  : "";

function cookieOk(req) {
  if (!ACCESS_KEY) return true;
  const raw = req.headers.cookie || "";
  const m = raw.match(/(?:^|;\s*)valv_session=([a-f0-9]{64})/);
  return Boolean(m) && sameSecret(m[1], SESSION_VALUE);
}

// On the open listener nginx has already run the request past Authelia and set
// Remote-User. Trusting that header is safe *here* and only here: this listener
// cannot reach vault rows at all, so the worst it grants is open-tier data that
// anyone on the LAN could read from 8790 anyway. Never do this on the full one.
function authOk(req, url, { allowAuthelia, allowReadKey }) {
  if (keyOk(req) || cookieOk(req)) return true;
  if (allowReadKey && readKeyOk(req, url)) return true;
  return Boolean(allowAuthelia && req.headers["remote-user"]);
}

// Trades the access key for a browser cookie, so the UI works without one.
async function handleLogin(req, res) {
  const { key } = await body(req);
  if (ACCESS_KEY && !sameSecret(key, ACCESS_KEY))
    return json(res, 401, { error: "Wrong key" });
  res.setHeader(
    "Set-Cookie",
    `valv_session=${SESSION_VALUE}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`,
  );
  return json(res, 200, { ok: true });
}

async function body(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}

// Which of the four ways in the caller actually used. Recorded with each call so
// the statistics can distinguish an MCP client from someone in the web UI.
function authMode(req, url, { allowAuthelia, allowUrlKey, allowReadKey }) {
  if (!ACCESS_KEY && !READ_KEY) return "none";
  if (keyOk(req)) return "bearer";
  if (cookieOk(req)) return "cookie";
  if (allowUrlKey && openKeyOk(url)) return "url-key";
  if (allowReadKey && readKeyOk(req, url)) return "read-key";
  if (allowAuthelia && req.headers["remote-user"]) return "authelia";
  return "none";
}

// --- who is calling ----------------------------------------------------------
//
// MCP hands over `clientInfo` in the initialize handshake and never again. This
// server is stateless - a fresh transport per HTTP request - so by the time a
// tools/call arrives, that name is gone. Hence this small cache: remember what
// initialize said, keyed by source address plus user agent, and reuse it for the
// calls that follow.
//
// Worth being honest about what this can and cannot know: it identifies the
// *client application* (Claude Code, Codex, a ChatGPT connector), never the
// model answering inside it. A model name is simply not on the wire.
const seen = new Map();
const SEEN_TTL = 24 * 60 * 60 * 1000;

function identity(req) {
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim()
    || req.socket.remoteAddress || "";
  return `${ip}|${req.headers["user-agent"] || ""}`;
}

function rememberClient(req, info) {
  if (!info?.name) return;
  if (seen.size > 500) seen.clear();
  seen.set(identity(req), { name: info.name, version: info.version || null, at: Date.now() });
}

function clientOf(req) {
  const hit = seen.get(identity(req));
  if (hit && Date.now() - hit.at < SEEN_TTL) return hit;
  // Nothing remembered: fall back to the user agent's product token, which at
  // least separates one kind of caller from another. "unknown" is the honest
  // answer for a client that sends neither.
  const ua = String(req.headers["user-agent"] || "").trim();
  const product = ua.split(/[\s/]/)[0];
  return { name: product || "unknown", version: null };
}

// The one message we care about in an MCP request body.
function initializeInfo(parsed) {
  for (const msg of Array.isArray(parsed) ? parsed : [parsed])
    if (msg?.method === "initialize") return msg.params?.clientInfo || {};
  return null;
}

// --- learning our own LAN address --------------------------------------------
//
// The Connect page wants to name the LAN address even when you are reading it
// through the proxy, and the open listener has no way to work that out: asking
// the OS returns Docker's bridge address (172.x), and so does the socket, since
// the port is NAT'd. Both would print an address that works for nobody.
//
// The Host header on the LAN listener, though, cannot be wrong in the way that
// matters - it is the address a browser just successfully reached us on. So the
// address is learned from real visits rather than configured, and kept in the
// database so it survives a restart. LAN_URL still overrides it, for the case
// where you would rather it printed a hostname.
let lanSeen = null;

async function loadLearnedLan() {
  lanSeen = await db.getSetting("lan_url").catch(() => null);
}

function learnLan(req) {
  const host = String(req.headers.host || "");
  // A Host of "localhost:8790" is true but useless to hand to another machine,
  // and anything malformed is not worth storing at all.
  if (!/^[A-Za-z0-9._-]+(:\d+)?$/.test(host)) return;
  if (/^(localhost|127\.|\[?::1)/i.test(host)) return;
  const url = `http://${host}`;
  if (url === lanSeen) return;
  lanSeen = url;
  db.setSetting("lan_url", url).catch((e) => console.error("lan_url:", e.message));
}

// --- connection guide --------------------------------------------------------
//
// Everything the "Connect" page needs, filled in from this instance rather than
// from a document that drifts. The key rule is the interesting part: the vault
// key is only ever handed to the LAN listener. Reaching the UI through the proxy
// means Authelia let you in, but showing MCP_ACCESS_KEY there would push the one
// credential that unlocks the vault out through the proxy and into a browser
// cache, every time the page is opened. MCP_OPEN_KEY has no such problem - it is
// designed to travel in URLs and it can only ever reach open knowledge.
function connectInfo(req, { tiers, allowUrlKey }) {
  const full = tiers.includes("vault");
  const host = req.headers.host || `localhost:${PORT_FULL}`;

  // On the LAN listener the address in the browser bar *is* the LAN address.
  // Elsewhere: an explicit override if given, otherwise whatever the LAN
  // listener last learned about itself.
  const lanUrl = full
    ? `http://${host}`
    : (process.env.LAN_URL || "").replace(/\/+$/, "") || lanSeen || "";
  const publicUrl = (process.env.PUBLIC_URL
    || (process.env.CITATION_BASE_URL || "").replace(/\/thoughts\/?$/, "")
    || (full ? "" : `https://${host}`)).replace(/\/+$/, "");

  return {
    version: VERSION,
    listener: full ? "full" : "open",
    lanUrl: lanUrl || null,
    publicUrl: publicUrl || null,
    hasAccessKey: Boolean(ACCESS_KEY),
    hasOpenKey: Boolean(OPEN_KEY),
    hasReadKey: Boolean(READ_KEY),
    urlKeyAccepted: Boolean(allowUrlKey && OPEN_KEY),
    // null means "exists, but not from here" - the UI shows <KEY> and how to
    // fetch it instead of pretending the key is unset.
    accessKey: full ? ACCESS_KEY || null : null,
    openKey: OPEN_KEY || null,
    // Safe to show wherever the open key is: it reaches strictly less - the
    // same tier, minus every tool that writes.
    readKey: READ_KEY || null,
    // The read port sits on the same machine as the LAN address, so it can be
    // named exactly. Its public address cannot be: that is a hostname in the
    // proxy, which this server has no way to know about.
    readUrl: lanUrl ? `${lanUrl.replace(/:\d+$/, "")}:${PORT_READ}` : null,
    memoryPolicy: policy.memoryPolicy(),
    smartIngestThreshold: memoryLimit(),
    tools: [
      { name: "search_thoughts", what: "Search by meaning. The important one." },
      { name: "list_thoughts", what: "Recent memories, filtered by kind, status, project, topic, person, system or time" },
      { name: "capture_thought", what: "Save a new memory" },
      { name: "preview_ingest", what: "Preview atomic memories from a long source" },
      { name: "apply_ingest", what: "Save only user-approved ingest proposals" },
      { name: "report_memory_usage", what: "Report which recalled ids influenced the answer" },
      { name: "thought_stats", what: "Totals, kinds, statuses, projects, topics, people and systems" },
      { name: "search", what: "Search, in the shape ChatGPT and Gemini expect" },
      { name: "fetch", what: "Fetch one memory by id" },
      { name: "get_media", what: "Pictures and links for the media a memory points at" },
      ...(full ? [
        { name: "review_memory", what: "Review trust and allowed use of an agent memory" },
        { name: "propose_context", what: "Suggest a new context; the user confirms it under Contexts" },
        { name: "list_contradictions", what: "Possible contradictions from the Review page, with both texts" },
        { name: "dismiss_contradiction", what: "Mark a pair as not a contradiction, after the user agreed" },
        { name: "list_duplicates", what: "Possible duplicates from the Review page, with both texts" },
        { name: "resolve_duplicate", what: "Keep both, link or supersede a duplicate pair, after the user agreed" },
        { name: "supersede_thought", what: "Replace memories and preserve navigable history" },
        { name: "delete_thought", what: "LAN listener only" },
      ] : []),
    ],
  };
}

function makeListener(tiers, {
  serveUi, allowAuthelia = false, allowUrlKey = false, writable = true,
}) {
  // The usage log's `listener` column says which tier set the call could reach,
  // and the read-only listener reaches the open one - so it files under "open"
  // and is told apart by its auth mode, "read-key". Inventing a third value
  // would need a schema change on every existing database for no new fact.
  const label = tiers.includes("vault") ? "full" : "open";
  const allowReadKey = !writable && Boolean(READ_KEY);

  // Who a request is, for the usage log, for captured_by and for the change
  // log alike - one answer, so the three can never name different writers.
  //
  // A cookie or a forward-auth header means a browser really is on the other
  // end; a bearer token on /api means a script is. Calling both "web-ui" would
  // file every curl and every backup job under a person sitting at the page.
  const whoIsFor = (req, url) => {
    const auth = authMode(req, url, { allowAuthelia, allowUrlKey, allowReadKey });
    const browser = auth === "cookie" || auth === "authelia";
    return browser ? { name: "web-ui", version: VERSION } : clientOf(req);
  };

  // Every write a request causes runs under its writer's name, which is how
  // the change log trigger learns who made a change. See runAs() in lib.mjs.
  return createServer((req, res) =>
    db.runAs(whoIsFor(req, new URL(req.url, "http://localhost")).name, () => handle(req, res)));

  async function handle(req, res) {
    const url = new URL(req.url, "http://localhost");
    const path = url.pathname;

    // The web UI counts as a client too, so "who reads and writes this" has an
    // answer that includes you. Only deliberate actions are logged - searching,
    // creating, editing, deleting - not the list and stats calls the page makes
    // on every keystroke, which would bury everything else.
    const whoIs = () => whoIsFor(req, url);
    const note = (tool, action, extra = {}) => {
      const who = whoIs();
      db.logUsage({
        tool, action, listener: label,
        auth: authMode(req, url, { allowAuthelia, allowUrlKey, allowReadKey }),
        client: who.name, clientVersion: who.version, ...extra,
      });
    };

    // Only the vault listener teaches us this, and only for real page loads:
    // /healthz is hit by monitoring using whatever address is convenient.
    if (tiers.includes("vault") && path !== "/healthz") learnLan(req);

    try {
      if (path === "/healthz")
        return json(res, 200, { ok: true, tier: label, writable });

      // The read-only listener answers on four paths and nothing else. No web
      // UI, no dashboard REST - both of those write, and neither is any use to
      // the kind of caller this port exists for.
      if (!writable && !(path === "/mcp" || path === "/openapi.json"
        || path.startsWith("/tools/")))
        return json(res, 404, { error: "Not found" });

      // --- MCP (stateless: fresh server + transport per request) ------------
      if (path === "/mcp") {
        // The URL key is accepted here and nowhere else. /api keeps the header
        // and the cookie, since the UI has no trouble sending either.
        if (!keyOk(req) && !(allowUrlKey && openKeyOk(url))
          && !(allowReadKey && readKeyOk(req, url)))
          return json(res, 401, { error: "Invalid key" });

        // The body is read here rather than by the transport, so the initialize
        // handshake can be inspected for clientInfo. It is handed on as an
        // already-parsed object - the transport takes one for exactly this
        // reason, since a stream can only be consumed once.
        let parsed;
        if (req.method === "POST") {
          try {
            parsed = await body(req);
          } catch {
            return json(res, 400, {
              jsonrpc: "2.0", id: null,
              error: { code: -32700, message: "Parse error" },
            });
          }
          const info = initializeInfo(parsed);
          if (info) {
            rememberClient(req, info);
            db.logUsage({
              tool: "initialize", action: "connect", listener: label,
              client: info.name || "unknown", clientVersion: info.version || null,
              auth: authMode(req, url, { allowAuthelia, allowUrlKey, allowReadKey }),
            });
          }
        }

        const who = clientOf(req);
        const server = buildServer(tiers, {
          version: VERSION,
          listener: label,
          writable,
          client: who.name,
          clientVersion: who.version,
          auth: authMode(req, url, { allowAuthelia, allowUrlKey, allowReadKey }),
        });
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
        res.on("close", () => { transport.close(); server.close(); });
        await server.connect(transport);
        return transport.handleRequest(req, res, parsed);
      }

      // --- OpenAPI (tool servers that cannot speak MCP) ----------------------
      //
      // Open WebUI and its kind take an OpenAPI document and call plain REST.
      // Same tiers, same key, same usage log as /mcp - only the shape differs.
      // The URL key is deliberately NOT accepted here: it exists for clients
      // whose dialog has nothing but a URL field, and these have a proper one
      // for a bearer token.
      if (path === "/openapi.json" || path.startsWith("/tools/")) {
        const cors = corsHeaders(req);

        if (req.method === "OPTIONS") {
          // No headers to send means the origin was not allowed; 403 says so
          // rather than letting the browser report a vague network failure.
          res.writeHead(cors ? 204 : 403, cors || {});
          return res.end();
        }

        if (path === "/openapi.json") {
          // Unauthenticated on purpose. The document is tool names and argument
          // schemas - all of it already published in the repo - and a client
          // that cannot read it before authenticating cannot be set up at all.
          const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
          const host = req.headers.host || `localhost:${PORT_FULL}`;
          return json(res, 200, spec(tiers, {
            baseUrl: `${proto}://${host}`,
            version: VERSION,
            listener: label,
            writable,
          }), cors);
        }

        if (!authOk(req, url, { allowAuthelia, allowReadKey }))
          return json(res, 401, { error: "Invalid key" }, cors);
        if (req.method !== "POST") return json(res, 405, { error: "Use POST" }, cors);

        let args;
        try {
          args = await body(req);
        } catch {
          return json(res, 400, { error: "Invalid JSON body" }, cors);
        }

        const name = path.slice("/tools/".length);
        const t0 = Date.now();
        try {
          const who = clientOf(req);
          const { tool, out } = await callTool(tiers, name, args, {
            client: who.name, clientVersion: who.version,
          }, { writable });
          note(tool.name, tool.action, {
            results: out?.count ?? null,
            tier: out?.tier ?? null,
            ms: Date.now() - t0,
          });
          return json(res, 200, out, cors);
        } catch (err) {
          if (!err.status) throw err;
          note(name, "read", { ok: false, ms: Date.now() - t0 });
          return json(res, err.status, { error: err.message }, cors);
        }
      }

      // --- REST for the dashboard ------------------------------------------
      if (path.startsWith("/api/")) {
        // Public: the UI needs this before it can be authenticated.
        if (path === "/api/config")
          return json(res, 200, {
            tier: label,
            version: VERSION,
            vault: tiers.includes("vault"),
            authed: authOk(req, url, { allowAuthelia, allowReadKey }),
            needsKey: Boolean(ACCESS_KEY) && !allowAuthelia,
            appearance: await appearanceSettings.appearance(),
            // The memory editors count and warn against the limit in use.
            smartIngestThreshold: memoryLimit(),
            multipleProjects: multipleProjects(),
          });

        if (path === "/api/login" && req.method === "POST")
          return handleLogin(req, res);

        if (!authOk(req, url, { allowAuthelia, allowReadKey }))
          return json(res, 401, { error: "Not signed in" });
        if (path === "/api/stats")
          return json(res, 200, await db.stats(tiers, { lifecycle: url.searchParams.getAll("lifecycle") }));
        if (path === "/api/graph") return json(res, 200, await db.memoryGraph(tiers));

        if (path === "/api/connect")
          return json(res, 200, connectInfo(req, { tiers, allowUrlKey }));

        if (path === "/api/usage")
          return json(res, 200, await db.usageStats(tiers, {
            days: Math.min(Number(url.searchParams.get("days")) || 60, 400),
          }));

        // Retention is a vault-listener decision. The open listener may read the
        // number in the statistics footer, but must not set the policy for rows
        // it is not allowed to see in the first place.
        if (path === "/api/usage/retention" && req.method === "POST") {
          if (!tiers.includes("vault"))
            return json(res, 403, { error: "Retention is set on the full listener" });
          const { days, apply } = await body(req);
          if (!db.RETENTION_CHOICES.includes(Number(days)))
            return json(res, 400, { error: "Unsupported retention" });
          // Without `apply` this only answers what the change would cost, so the
          // page can warn with a real number instead of a vague "some rows".
          if (apply !== true)
            return json(res, 200, { days: Number(days), wouldDelete: await db.countBeyondRetention(days) });
          const retentionDays = await db.setRetentionDays(days);
          // Applied at once, so shortening the window visibly shortens the list
          // instead of waiting for tomorrow's scheduled prune.
          const pruned = await db.pruneUsage();
          note("ui.retention", "write", { results: pruned });
          return json(res, 200, { retentionDays, pruned });
        }

        if (path === "/api/review" && req.method === "GET")
          return json(res, 200, {
            pending: await db.reviewQueue(tiers, {
              limit: Math.min(Number(url.searchParams.get("limit")) || 100, 500),
            }),
            duplicates: await db.duplicateCandidates(tiers, {
              threshold: Number(url.searchParams.get("threshold")) || undefined,
              limit: 50,
            }),
            rarelyUseful: await db.rarelyUseful(tiers),
            // How many receipts to show is the reader's choice, not the
            // server's: the table is a log, and a long one is only in the way.
            recalls: await db.recallTraces(tiers, {
              limit: Math.min(Number(url.searchParams.get("recalls")) || 25, 500),
            }),
            contradictions: await db.contradictions(tiers),
            deleted: await db.deletedThoughts(tiers),
            deletedSnapshotDays: db.DELETED_SNAPSHOT_DAYS,
          });

        // Spends one metadata-model call per pair, so it is a button, not a
        // side effect of opening the page. The nightly run does the same.
        if (path === "/api/contradictions/check" && req.method === "POST") {
          const { limit } = await body(req);
          const out = await db.checkContradictions(tiers, { limit: Math.min(Number(limit) || 20, 50) });
          note("ui.contradictions.check", "read", { results: out.checked });
          return json(res, 200, out);
        }

        if (path === "/api/contradictions/dismiss" && req.method === "POST") {
          const out = await db.dismissContradiction(tiers, await body(req));
          note("ui.contradictions.dismiss", "write", { results: 1 });
          return json(res, 200, out);
        }

        const restore = path.match(/^\/api\/changes\/(\d+)\/restore$/);
        if (restore && req.method === "POST") {
          const row = await db.restoreChange(tiers, restore[1]);
          note("ui.restore", "write", { tier: row?.tier, results: 1 });
          publishSoon();
          return json(res, 200, row);
        }

        const forget = path.match(/^\/api\/thoughts\/([0-9a-f-]{36})\/forget$/i);
        if (forget && req.method === "POST") {
          const out = await db.forgetDeleted(tiers, forget[1]);
          note("ui.forget", "delete", { results: out.forgotten });
          return json(res, 200, out);
        }

        // Theme and accent for every page; read through /api/config above. Like
        // the rest of Settings, only the full listener may change it.
        if (path === "/api/appearance" && req.method === "POST") {
          if (!tiers.includes("vault"))
            return json(res, 403, { error: "Settings are changed on the full listener" });
          const out = await appearanceSettings.saveAppearance(await body(req));
          note("ui.appearance", "write", { results: 1 });
          return json(res, 200, out);
        }

        // The memory policy every client is told to follow. Each instance
        // writes its own; see memory-policy.mjs. Read and changed on the full
        // listener only, like the rest of Settings.
        if (path === "/api/memory-policy") {
          if (!tiers.includes("vault"))
            return json(res, 403, { error: "Settings are changed on the full listener" });
          if (req.method === "GET") return json(res, 200, policy.policySettings());
          if (req.method === "POST") {
            const out = await policy.saveMemoryPolicy(await body(req));
            note("ui.memory_policy", "write", { results: 1 });
            return json(res, 200, out);
          }
        }

        // --- models ---------------------------------------------------------
        //
        // Which provider and model each job uses. A vault-listener decision,
        // like retention, and for a stronger reason: the embedding and metadata
        // models read every memory, vault included, so choosing them chooses
        // where that text is sent. The open listener answers 403 and hides
        // the Settings view that holds the card.
        if (path.startsWith("/api/ai")) {
          if (!tiers.includes("vault"))
            return json(res, 403, { error: "Models are chosen on the full listener" });
          if (path === "/api/ai" && req.method === "GET")
            return json(res, 200, await models.modelSettings());
          if (path === "/api/ai/models" && req.method === "GET")
            return json(res, 200, await ai.listModels(url.searchParams.get("provider"),
              url.searchParams.get("kind") === "embedding" ? "embedding" : "chat"));
          if (path === "/api/ai/test" && req.method === "POST") {
            const { role, provider, model } = await body(req);
            if (!ai.ROLES.includes(role)) return json(res, 400, { error: "Unknown role" });
            try {
              return json(res, 200, await ai.testRole(role, { provider, model: String(model || "").trim() }));
            } catch (error) {
              return json(res, 200, { ok: false, error: String(error.message || error).slice(0, 300) });
            }
          }
          // The key arrives in the body and is sealed before it is stored; it is
          // never logged and never sent back. See secret-box.mjs.
          if (path === "/api/ai/provider" && req.method === "POST") {
            const { id, url: address, name, key, clear } = await body(req);
            const saved = await models.saveProvider(id, { url: address, name, key, clear });
            note("ui.ai.provider", "write", { results: 1 });
            return json(res, 200, saved);
          }
          if (path === "/api/ai/role" && req.method === "POST") {
            const { role, provider, model } = await body(req);
            const saved = await models.saveRole(role, { provider, model });
            note("ui.ai.role", "write", { results: 1 });
            return json(res, 200, saved);
          }
          if (path === "/api/ai/reembed" && req.method === "POST") {
            const out = await models.startReembed(await body(req));
            note("ui.ai.reembed", "write", { results: 1 });
            return json(res, 200, out);
          }
          if (path === "/api/ai/reembed/compare" && req.method === "POST")
            return json(res, 200, await models.compareSearch(tiers, (await body(req)).query));
          if (path === "/api/ai/reembed/switch" && req.method === "POST") {
            const out = await models.switchEmbedding();
            note("ui.ai.switch", "write", { results: 1 });
            return json(res, 200, out);
          }
          if (path === "/api/ai/reembed/cancel" && req.method === "POST") {
            const out = await models.cancelReembed();
            note("ui.ai.cancel", "write", { results: 1 });
            return json(res, 200, out);
          }
          // Recall thresholds and the measurement behind them. See recall-settings.mjs.
          if (path === "/api/ai/recall" && req.method === "GET")
            return json(res, 200, await recall.recallSettings());
          if (path === "/api/ai/recall/thresholds" && req.method === "POST") {
            const out = await recall.saveThresholds(await body(req));
            note("ui.recall.thresholds", "write", { results: 1 });
            return json(res, 200, out);
          }
          if (path === "/api/ai/recall/questions" && req.method === "POST") {
            const out = await recall.saveQuestions(await body(req));
            note("ui.recall.questions", "write", { results: out.questions?.count || 0 });
            return json(res, 200, out);
          }
          if (path === "/api/ai/recall/evaluate" && req.method === "POST") {
            const out = await recall.startEvaluation(tiers, await body(req));
            note("ui.recall.evaluate", "read", { results: 1 });
            return json(res, 200, out);
          }
          // The contradiction measurement. See contradiction-eval.mjs.
          if (path === "/api/ai/contradiction" && req.method === "GET")
            return json(res, 200, await contradictionEval.contradictionSettings());
          if (path === "/api/ai/contradiction/cases" && req.method === "POST") {
            const out = await contradictionEval.saveCases(await body(req));
            note("ui.contradiction.cases", "write", { results: out.cases?.count || 0 });
            return json(res, 200, out);
          }
          if (path === "/api/ai/contradiction/case" && req.method === "GET")
            return json(res, 200, await contradictionEval.caseTexts(tiers, url.searchParams.get("id")));
          if (path === "/api/ai/contradiction/label" && req.method === "POST") {
            const out = await contradictionEval.labelCase(await body(req));
            note("ui.contradiction.label", "write", { results: 1 });
            return json(res, 200, out);
          }
          if (path === "/api/ai/contradiction/cases" && req.method === "GET")
            return json(res, 200, await contradictionEval.exportCases());
          if (path === "/api/ai/contradiction/evaluate" && req.method === "POST") {
            const out = await contradictionEval.startEvaluation(tiers, await body(req));
            note("ui.contradiction.evaluate", "read", { results: 1 });
            return json(res, 200, out);
          }
          return json(res, 404, { error: "Unknown endpoint" });
        }

        // --- contexts --------------------------------------------------------
        //
        // One start pack per kind of work; see contexts.mjs. Every listener
        // may read the confirmed ones, which the Memories page shows as tags.
        // Making, confirming and deleting them is for the full listener only.
        if (path === "/api/contexts" && req.method === "GET") {
          const full = tiers.includes("vault");
          return json(res, 200, await contexts.listContexts({ tiers, all: full, withCounts: full }));
        }
        if (path.startsWith("/api/contexts")) {
          if (!tiers.includes("vault"))
            return json(res, 403, { error: "Contexts are set up on the full listener" });
          if (path === "/api/contexts" && req.method === "POST") {
            const out = await contexts.saveContext(await body(req));
            note("ui.context", "write", { results: 1 });
            return json(res, 200, out);
          }
          const one = path.match(/^\/api\/contexts\/([a-z0-9-]{1,32})(\/confirm)?$/);
          if (one && one[2] && req.method === "POST") {
            const out = await contexts.confirmContext(one[1]);
            note("ui.context", "write", { results: 1 });
            return json(res, 200, out);
          }
          if (one && !one[2] && req.method === "DELETE") {
            const out = await contexts.deleteContext(one[1]);
            note("ui.context", "delete", { results: 1 });
            return json(res, 200, out);
          }
          return json(res, 404, { error: "Unknown endpoint" });
        }

        // --- media sources -------------------------------------------------
        //
        // The servers a memory's pictures, albums and people live on; see
        // media.mjs. Every listener may read the names, to show a memory's
        // media. Setting a source up stores its key, and searching it shows
        // anything on the server, so both are full-listener actions. A
        // thumbnail on the open listener needs an open memory that links it.
        if (path === "/api/media/sources" && req.method === "GET")
          return json(res, 200, await media.listSources({ full: tiers.includes("vault") }));
        if (path.startsWith("/api/media/sources")) {
          if (!tiers.includes("vault"))
            return json(res, 403, { error: "Media sources are set up on the full listener" });
          if (path === "/api/media/sources" && req.method === "POST") {
            const out = await media.saveSource(await body(req));
            note("ui.media.source", "write", { results: 1 });
            return json(res, 200, out);
          }
          const source = path.match(/^\/api\/media\/sources\/([a-z0-9-]{1,32})$/);
          if (source && req.method === "DELETE") {
            const out = await media.deleteSource(source[1]);
            note("ui.media.source", "delete", { results: 1 });
            return json(res, 200, out);
          }
          return json(res, 404, { error: "Unknown endpoint" });
        }
        const mediaSearch = path.match(/^\/api\/media\/([a-z0-9-]{1,32})\/search$/);
        if (mediaSearch && req.method === "GET") {
          if (!tiers.includes("vault"))
            return json(res, 403, { error: "Media is searched on the full listener" });
          const rows = await media.searchSource(mediaSearch[1], url.searchParams.get("type"), url.searchParams.get("q"));
          note("ui.media.search", "read", { results: rows.length });
          return json(res, 200, rows);
        }
        const mediaThumb = path.match(/^\/api\/media\/([a-z0-9-]{1,32})\/(person|album|asset)\/([A-Za-z0-9_-]{1,64})\/thumbnail$/);
        if (mediaThumb && req.method === "GET") {
          const picture = await media.thumbnail(tiers, {
            source: mediaThumb[1], type: mediaThumb[2], id: mediaThumb[3], size: url.searchParams.get("size"),
          }, { full: tiers.includes("vault") });
          // Private: the picture is behind the same sign-in as the page.
          res.writeHead(200, { "Content-Type": picture.contentType, "Cache-Control": "private, max-age=3600" });
          return res.end(picture.data);
        }

        // For the Claude Code hook that brings memories to a prompt unasked.
        // See recallHint() in lib.mjs and tools/hooks/mimer-recall.py.
        if (path === "/api/recall-hint" && req.method === "POST") {
          const t0 = Date.now();
          const { prompt, exclude } = await body(req);
          const out = await db.recallHint(tiers, prompt, { exclude });
          note("hook.recall", "read", { results: out.hits.length, ms: Date.now() - t0 });
          return json(res, 200, out);
        }

        if (path === "/api/ingest/preview" && req.method === "POST") {
          const { content, metadata } = await body(req);
          if (!content?.trim()) return json(res, 400, { error: "Empty source text" });
          const out = await db.previewIngest(content.trim(), { metadata, origin: "user" });
          note("ui.ingest.preview", "read", { results: out.candidates.length });
          return json(res, 200, out);
        }

        if (path === "/api/ingest/apply" && req.method === "POST") {
          const payload = await body(req);
          if (payload.approved !== true)
            return json(res, 400, { error: "The preview must be approved first" });
          const out = await db.applyIngest(tiers, {
            ...payload, origin: "user", user_confirmed: true, client: whoIs().name, readerPins: true,
          });
          note("ui.ingest.apply", "write", { tier: payload.tier || "open", results: out.count + 1 });
          publishSoon();
          return json(res, 200, out);
        }

        if (path === "/api/duplicates/resolve" && req.method === "POST") {
          const out = await db.resolveDuplicate(tiers, { ...(await body(req)), actor: "user" });
          note("ui.duplicate.resolve", "write", { results: 1 });
          publishSoon();
          return json(res, 200, out);
        }

        if (path === "/api/recall-traces" && req.method === "GET")
          return json(res, 200, await db.recallTraces(tiers, { limit: 200 }));

        if (path === "/api/resources" && req.method === "GET")
          return json(res, 200, await resourceUsage());

        if (path === "/api/mqtt" && req.method === "GET")
          return json(res, 200, mqttStatus());

        if (path === "/api/mqtt/publish" && req.method === "POST")
          return json(res, 200, { published: await publishNow(), ...mqttStatus() });

        if (path === "/api/thoughts" && req.method === "GET") {
          // A filter may be given more than once (?system=A&system=B); a
          // missing lifecycle still means current memories only.
          const many = (key, fallback) => {
            const values = url.searchParams.getAll(key).filter(Boolean);
            return values.length ? values : fallback;
          };
          const q = url.searchParams.get("q");
          const rows = q
            ? await db.textSearch(tiers, q, {
                limit: 100,
                kind: url.searchParams.getAll("kind"),
                lifecycle: many("lifecycle", "current"),
                taskStatus: url.searchParams.getAll("task_status"),
                project: url.searchParams.getAll("project"),
                topic: url.searchParams.getAll("topic"),
                person: url.searchParams.getAll("person"),
                system: url.searchParams.getAll("system"),
                context: url.searchParams.get("context") || undefined,
                digest: url.searchParams.get("digest") === "1",
                review: url.searchParams.get("review") === "1",
              })
            : await db.listThoughts(tiers, {
                limit: Number(url.searchParams.get("limit")) || 100,
                type: url.searchParams.get("type") || undefined,
                kind: url.searchParams.getAll("kind"),
                lifecycle: many("lifecycle", "current"),
                task_status: url.searchParams.getAll("task_status"),
                project: url.searchParams.getAll("project"),
                topic: url.searchParams.getAll("topic"),
                person: url.searchParams.getAll("person"),
                system: url.searchParams.getAll("system"),
                context: url.searchParams.get("context") || undefined,
                digest: url.searchParams.get("digest") === "1",
                review: url.searchParams.get("review") === "1",
              });
          return json(res, 200, rows);
        }

        if (path === "/api/thoughts" && req.method === "POST") {
          const { content, tier, metadata } = await body(req);
          if (!content?.trim()) return json(res, 400, { error: "Empty memory" });
          refuseLong(content);
          const saved = await db.captureThought(tiers, content.trim(), {
            tier, metadata, origin: "user", userConfirmed: true, client: whoIs().name, readerPins: true,
          });
          note("ui.capture", "write", { tier: saved.tier, results: 1 });
          publishSoon();
          return json(res, 200, saved);
        }

        if (path === "/api/search" && req.method === "POST") {
          const { query, limit, threshold, kind, lifecycle, task_status, project, topic, person, system } = await body(req);
          if (!query?.trim()) return json(res, 400, { error: "Empty search" });
          const rows = await db.searchThoughts(tiers, query.trim(), {
            limit, threshold, kind, lifecycle, taskStatus: task_status, project, topic, person, system,
          });
          note("ui.search", "read", { results: rows.length });
          return json(res, 200, rows);
        }

        if (path === "/api/thoughts/supersede" && req.method === "POST") {
          const { old_ids, content, tier = "open", metadata } = await body(req);
          if (!Array.isArray(old_ids) || !old_ids.length)
            return json(res, 400, { error: "old_ids is required" });
          if (!content?.trim()) return json(res, 400, { error: "Empty replacement memory" });
          refuseLong(content);
          await db.validateSupersession(tiers, old_ids, tier);
          const saved = await db.captureThought(tiers, content.trim(), {
            tier, metadata, origin: "user", userConfirmed: true, client: whoIs().name,
          });
          // A kind or project the reader chose is not a guess, so it stands.
          const linked = await db.linkSupersession(tiers, saved.id, old_ids, {
            fresh: !metadata?.kind, inheritProject: !metadata?.project,
          });
          note("ui.supersede", "write", { tier: saved.tier, results: old_ids.length + 1 });
          publishSoon();
          return json(res, 200, { ...saved, ...linked });
        }

        const review = path.match(/^\/api\/thoughts\/([0-9a-f-]{36})\/review$/i);
        if (review && req.method === "POST") {
          const { action, note: reviewNote } = await body(req);
          const row = await db.reviewThought(tiers, review[1], action, {
            actor: "user", note: reviewNote,
          });
          note("ui.review", "write", { tier: row.tier, results: 1 });
          publishSoon();
          return json(res, 200, row);
        }

        const changes = path.match(/^\/api\/thoughts\/([0-9a-f-]{36})\/changes$/i);
        if (changes && req.method === "GET")
          return json(res, 200, await db.thoughtChanges(tiers, changes[1]));

        const m = path.match(/^\/api\/thoughts\/([0-9a-f-]{36})$/i);
        if (m && req.method === "GET") {
          const row = await db.getThought(tiers, m[1]);
          if (!row) return json(res, 404, { error: "Not found" });
          return json(res, 200, { ...row, relations: await db.thoughtRelations(tiers, m[1]) });
        }
        if (m && req.method === "PATCH") {
          const row = await db.updateThought(tiers, m[1], await body(req));
          note("ui.edit", "write", { tier: row.tier, results: 1 });
          publishSoon();
          return json(res, 200, row);
        }
        if (m && req.method === "DELETE") {
          const gone = await db.deleteThought(tiers, m[1]);
          note("ui.delete", "delete", { results: 1 });
          publishSoon();
          return json(res, 200, gone);
        }

        return json(res, 404, { error: "Unknown endpoint" });
      }

      // --- static UI (full listener only) -----------------------------------
      if (!serveUi) return json(res, 404, { error: "Not found" });
      const file = path === "/" ? "index.html" : path.replace(/^\/+/, "");
      const full = join(PUBLIC, file);
      if (!full.startsWith(PUBLIC)) return json(res, 403, { error: "Denied" });
      const data = await readFile(full);
      res.writeHead(200, { "Content-Type": MIME[extname(full)] || "application/octet-stream" });
      res.end(data);
    } catch (err) {
      if (err.code === "ENOENT") return json(res, 404, { error: "Not found" });
      // A refusal with a status of its own (the secret gate's 422) is an
      // answer, not a crash: no stack trace in the log, the real status code.
      if (err.status) return json(res, err.status, { error: err.message });
      console.error(`[${label}]`, err);
      json(res, 500, { error: String(err.message || err) });
    }
  }
}

// Boot ------------------------------------------------------------------------

await db.pool.query("SELECT 1");
console.log("Database connected.");

// init.sql only ever runs on an empty volume, so this is what gives an existing
// brain the tables a new version needs.
await db.ensureSchema();
// Before the listeners open: the first save must already use the chosen models.
await models.loadModelSettings();
await models.resumeReembed();
await recall.loadRecallSettings();
await policy.loadMemoryPolicy();
await contradictionEval.loadContradictionSettings();
await loadLearnedLan();

const listeners = [
  makeListener(db.ALL, { serveUi: true }).listen(PORT_FULL, () =>
    console.log(`FULL (open + vault, LAN only)  -> http://0.0.0.0:${PORT_FULL}  [/mcp, /api, UI]`)),

  makeListener(db.OPEN, { serveUi: true, allowAuthelia: true, allowUrlKey: true }).listen(PORT_OPEN, () =>
    console.log(`OPEN (proxy to this one)       -> http://0.0.0.0:${PORT_OPEN}  [/mcp, /api]`)),

  makeListener(db.OPEN, { serveUi: false, writable: false }).listen(PORT_READ, () =>
    console.log(`READ (look, do not touch)      -> http://0.0.0.0:${PORT_READ}  [/mcp, /tools]`)),
];

startMqtt();

// Once a day, and once at boot. The usage log is small - a few hundred bytes a
// call - but it is the one table that grows without anyone deciding to add to it.
//
// The same daily pass forgets the text of memories deleted longer ago than
// CHANGE_LOG_DELETED_DAYS, and checks a small batch of new memory pairs for
// contradictions - twenty a night costs a fraction of a cent, and a backlog
// after an import is worked off without anyone pressing a button.
const prune = async () => {
  await db.pruneUsage()
    .then((n) => n && console.log(`Pruned ${n} telemetry rows past retention.`))
    .catch((e) => console.error("prune:", e.message));
  await db.pruneDeletedSnapshots()
    .then((n) => n && console.log(`Forgot the text of ${n} change log rows for deleted memories.`))
    .catch((e) => console.error("change log prune:", e.message));
  await models.fillMissingEmbeddings()
    .then((n) => n && console.log(`Embedded ${n} current memories that had no vector.`))
    .catch((e) => console.error("fill embeddings:", e.message));
  await db.runAs("contradiction-check", () => db.checkContradictions(db.ALL, { limit: 20 }))
    .then((r) => r.checked && console.log(`Checked ${r.checked} memory pairs, ${r.conflicts} contradictions.`))
    .catch((e) => console.error("contradiction check:", e.message));
};
prune();
setInterval(prune, 24 * 60 * 60 * 1000).unref();

for (const sig of ["SIGTERM", "SIGINT"]) {
  process.on(sig, async () => {
    // Say offline deliberately rather than letting the will fire on a timeout,
    // so a restart shows as a short blip in HA instead of a stuck "online".
    await stopMqtt().catch(() => {});
    for (const l of listeners) l.close();
    await db.pool.end().catch(() => {});
    process.exit(0);
  });
}

if (!ACCESS_KEY) console.log("WARNING: MCP_ACCESS_KEY is empty - no key required.");
if (OPEN_KEY) console.log("MCP_OPEN_KEY set - open listener also accepts /mcp?key=");
if (OPEN_KEY && OPEN_KEY === ACCESS_KEY)
  console.log("WARNING: MCP_OPEN_KEY equals MCP_ACCESS_KEY - the vault key is now in URLs and logs.");
if (READ_KEY) console.log("MCP_READ_KEY set - read-only listener accepts it as a header or /mcp?key=");
else console.log("MCP_READ_KEY is empty - the read-only listener falls back to MCP_ACCESS_KEY.");
if (READ_KEY && (READ_KEY === ACCESS_KEY || READ_KEY === OPEN_KEY))
  console.log("WARNING: MCP_READ_KEY equals another key - a read-only client can then also write.");
if (!ai.roleReady("embedding"))
  console.log(`WARNING: embedding provider "${ai.role("embedding").provider}" is not configured - semantic search disabled.`);
