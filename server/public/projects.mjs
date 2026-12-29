// The projects that exist, as chips under a project field: the memory
// editor's (one project, or several when Settings allows it) and a context's
// (several). The chosen ones are
// marked like a chosen filter on the Memories page, and a click chooses or
// drops one. The input only adds a project that does not exist yet; the
// chips save remembering how an old one was spelled, which is how
// "skattjakt" and "skattjakt-2026" ended up apart.

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

import { icon } from "./icons.mjs";
import { t, currentLanguage } from "./i18n.mjs";

// How the chips are ordered, the same choice in every picker, per browser.
// The labels are the sidebar lists' own.
const SORT_KEY = "mimers-project-picker-sort";
const SORTS = ["countDesc", "countAsc", "alphaAsc", "alphaDesc"];
function savedSort() {
  try { const v = localStorage.getItem(SORT_KEY); return SORTS.includes(v) ? v : "countDesc"; }
  catch { return "countDesc"; }
}

export function sortProjects(entries, mode) {
  const alpha = (a, b) => a[0].localeCompare(b[0], currentLanguage(), { sensitivity: "base" });
  const sorted = [...entries];
  if (mode === "countAsc") return sorted.sort((a, b) => a[1] - b[1] || alpha(a, b));
  if (mode === "alphaAsc") return sorted.sort(alpha);
  if (mode === "alphaDesc") return sorted.sort((a, b) => alpha(b, a));
  return sorted.sort((a, b) => b[1] - a[1] || alpha(a, b));
}

// Settings -> Memory policy: may a memory belong to several projects?
let multi = false;
export const setMultiProjects = (value) => { multi = value === true; };

// The projects of a memory that count, the first one first; the same rule as in
// memory-model.mjs.
export const projectsOf = (m) => [...new Set(
  [m.project, ...(multi && Array.isArray(m.projects) ? m.projects : [])].filter(Boolean))];

// A memory's own picker, and what it holds as the fields the memory stores.
export function memoryProjects(input, box, chosenAtStart) {
  const value = attachProjectToggles(input, box, chosenAtStart, { single: !multi });
  if (!multi) return () => (value() ? { project: value() } : { project: "", projects: undefined });
  return () => {
    const projects = split(value()).filter(Boolean);
    return { project: projects[0] || "", projects };
  };
}

let known = null;
let loading = null;

// The Memories page already has the counts from /api/stats and hands them on.
export function setProjects(counts) {
  if (counts && typeof counts === "object") known = counts;
}

function loadProjects() {
  if (known) return Promise.resolve(known);
  loading ||= fetch("/api/stats").then((r) => (r.ok ? r.json() : {}))
    .then((s) => { known = s.projects || {}; return known; })
    .catch(() => ({}))
    .finally(() => { loading = null; });
  return loading;
}

const split = (value) => value.split(",").map((x) => x.trim());
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// Every project as a chip in `box`, in the order chosen above it (most used
// first unless the reader picked another). With `single`, choosing
// one drops the other. Enter (or, for several, a comma) in `input` adds a new
// name; typing also narrows the chips. Returns getValue(): the chosen
// projects as the text the API takes, with anything left in the input.
export function attachProjectToggles(input, box, chosenAtStart = [], { single = false } = {}) {
  let chosen = [...new Set(chosenAtStart.map((p) => p.trim()).filter(Boolean))];
  if (single) chosen = chosen.slice(0, 1);
  let all = [];
  let mode = savedSort();
  // The order, in a small list on its own line above the chips, inside the
  // chip row so it lines up with them in every form's grid.
  const sortRow = document.createElement("div");
  sortRow.className = "project-sort-row";
  const order = document.createElement("select");
  order.className = "facet-sort project-sort";
  order.title = t("filters.sortLabel");
  order.setAttribute("aria-label", order.title);
  order.innerHTML = SORTS.map((m) => `<option value="${m}">${esc(t(`filters.sort.${m}`))}</option>`).join("");
  order.value = mode;
  order.onchange = () => {
    mode = order.value;
    try { localStorage.setItem(SORT_KEY, mode); } catch { /* storage unavailable */ }
    draw();
  };
  sortRow.append(order);
  const has = (name) => chosen.some((p) => same(p, name));

  function choose(name) {
    if (has(name)) chosen = chosen.filter((p) => !same(p, name));
    else chosen = single ? [name] : [...chosen, name];
  }

  function draw() {
    const typed = input.value.trim().toLowerCase();
    const extra = chosen.filter((p) => !all.some(([n]) => same(n, p))).map((p) => [p, 0]);
    const list = sortProjects([...all, ...extra], mode);
    box.innerHTML = list.filter(([name]) => has(name) || name.toLowerCase().includes(typed))
      .map(([name, n]) =>
        `<button type="button" class="chip${has(name) ? " on" : ""}" data-project="${esc(name)}" aria-pressed="${has(name)}">${icon("folder")} ${esc(name)}${n ? ` <b>${n}</b>` : ""}</button>`).join("");
    box.prepend(sortRow);
  }

  function add() {
    for (const name of (single ? [input.value.trim()] : split(input.value)).filter(Boolean)) {
      const existing = all.find(([n]) => same(n, name));
      if (!has(name)) choose(existing ? existing[0] : name);
    }
    input.value = "";
    draw();
  }

  box.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-project]");
    if (!chip) return;
    choose(chip.dataset.project);
    draw();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); add(); }
  });
  input.addEventListener("input", () => (!single && input.value.includes(",") ? add() : draw()));

  draw();
  loadProjects().then((counts) => {
    all = Object.entries(counts);
    draw();
  });
  // Text still in the input when the form is saved counts as added.
  return () => {
    if (single) return input.value.trim() || chosen[0] || "";
    return [...chosen, ...split(input.value).filter((p) => p && !has(p))].join(", ");
  };
}
