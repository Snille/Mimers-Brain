// The projects that exist, as chips under a project field: the memory
// editor's (one project) and a context's (several). The chosen ones are
// marked like a chosen filter on the Memories page, and a click chooses or
// drops one. The input only adds a project that does not exist yet; the
// chips save remembering how an old one was spelled, which is how
// "skattjakt" and "skattjakt-2026" ended up apart.

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

import { icon } from "./icons.mjs";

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

// Every project as a chip in `box`, most used first. With `single`, choosing
// one drops the other. Enter (or, for several, a comma) in `input` adds a new
// name; typing also narrows the chips. Returns getValue(): the chosen
// projects as the text the API takes, with anything left in the input.
export function attachProjectToggles(input, box, chosenAtStart = [], { single = false } = {}) {
  let chosen = [...new Set(chosenAtStart.map((p) => p.trim()).filter(Boolean))];
  if (single) chosen = chosen.slice(0, 1);
  let all = [];
  const has = (name) => chosen.some((p) => same(p, name));

  function choose(name) {
    if (has(name)) chosen = chosen.filter((p) => !same(p, name));
    else chosen = single ? [name] : [...chosen, name];
  }

  function draw() {
    const typed = input.value.trim().toLowerCase();
    const list = [...all];
    for (const p of chosen) if (!list.some(([n]) => same(n, p))) list.push([p, 0]);
    box.innerHTML = list.filter(([name]) => has(name) || name.toLowerCase().includes(typed))
      .map(([name, n]) =>
        `<button type="button" class="chip${has(name) ? " on" : ""}" data-project="${esc(name)}" aria-pressed="${has(name)}">${icon("folder")} ${esc(name)}${n ? ` <b>${n}</b>` : ""}</button>`).join("");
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
    all = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    draw();
  });
  // Text still in the input when the form is saved counts as added.
  return () => {
    if (single) return input.value.trim() || chosen[0] || "";
    return [...chosen, ...split(input.value).filter((p) => p && !has(p))].join(", ");
  };
}
