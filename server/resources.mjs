// What the brain costs to run: CPU, memory and disk, for the statistics page.
//
// Three views of the same machine, because each answers a different question:
//   - the Node process: what this server itself holds and burns;
//   - the container (cgroup v2): what Docker counts, and the limit it enforces,
//     if one is set - os.totalmem() inside a container still reports the host;
//   - the host: total memory, load and the disk the container writes to.
// The database lives in its own container, so its size comes from PostgreSQL
// itself (pg_database_size) rather than from the file system.
//
// CPU is a rate, so it is measured over a short window inside the request.
// Nothing here reads memory content; the numbers are safe on every listener.

import os from "node:os";
import { readFile, statfs } from "node:fs/promises";
import { pool } from "./lib.mjs";

const SAMPLE_MS = 300;
const CGROUP = "/sys/fs/cgroup";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readCgroup(name) {
  try { return (await readFile(`${CGROUP}/${name}`, "utf8")).trim(); } catch { return null; }
}

// cgroup v2 only; v1 and Windows give null and the page leaves the row out.
async function cgroupCpuUsec() {
  const stat = await readCgroup("cpu.stat");
  const match = stat?.match(/^usage_usec (\d+)$/m);
  return match ? Number(match[1]) : null;
}

async function cgroupCpuLimit() {
  const max = await readCgroup("cpu.max");
  if (!max) return null;
  const [quota, period] = max.split(/\s+/);
  return quota === "max" ? null : Number(quota) / Number(period);
}

async function cgroupMemory() {
  const current = await readCgroup("memory.current");
  if (current == null) return null;
  const max = await readCgroup("memory.max");
  return { used: Number(current), limit: !max || max === "max" ? null : Number(max) };
}

export function cpuPercent(usedMicros, wallMs, cores) {
  if (!(wallMs > 0) || !(cores > 0) || usedMicros == null) return null;
  return Math.round(usedMicros / 1000 / wallMs / cores * 1000) / 10;
}

async function sampleCpu(cores) {
  const startWall = performance.now();
  const startProcess = process.cpuUsage();
  const startGroup = await cgroupCpuUsec();
  await wait(SAMPLE_MS);
  const wall = performance.now() - startWall;
  const used = process.cpuUsage(startProcess);
  const endGroup = await cgroupCpuUsec();
  return {
    process: cpuPercent(used.user + used.system, wall, cores),
    container: startGroup == null || endGroup == null ? null : cpuPercent(endGroup - startGroup, wall, cores),
  };
}

async function disk(path = "/") {
  try {
    const s = await statfs(path);
    return { total: s.blocks * s.bsize, free: s.bavail * s.bsize };
  } catch { return null; }
}

async function database() {
  const [size, tables, connections, version] = await Promise.all([
    pool.query("SELECT pg_database_size(current_database())::bigint AS bytes"),
    pool.query(`SELECT c.relname AS name, pg_total_relation_size(c.oid)::bigint AS bytes
                  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                 WHERE c.relkind = 'r' AND n.nspname = 'public'
                 ORDER BY 2 DESC LIMIT 5`),
    pool.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database()"),
    pool.query("SHOW server_version"),
  ]);
  return {
    bytes: Number(size.rows[0].bytes),
    tables: tables.rows.map((row) => ({ name: row.name, bytes: Number(row.bytes) })),
    connections: connections.rows[0].n,
    pool: { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount },
    version: String(version.rows[0].server_version).split(" ")[0],
  };
}

export async function resourceUsage() {
  const hostCores = os.availableParallelism?.() ?? os.cpus().length;
  const limit = await cgroupCpuLimit();
  // Percent of what the container may use: its CPU limit when set, else every core.
  const cores = limit ? Math.min(limit, hostCores) : hostCores;
  const [cpu, container, diskRoot, db] = await Promise.all([
    sampleCpu(cores), cgroupMemory(), disk("/"), database(),
  ]);
  const mem = process.memoryUsage();
  return {
    at: new Date().toISOString(),
    cpu: { ...cpu, cores, limited: Boolean(limit), load: os.loadavg() },
    memory: {
      process: { rss: mem.rss, heapUsed: mem.heapUsed, heapTotal: mem.heapTotal },
      container,
      host: { total: os.totalmem(), free: os.freemem() },
    },
    disk: diskRoot,
    database: db,
    uptime: { process: Math.round(process.uptime()), host: Math.round(os.uptime()) },
    node: process.version,
  };
}
