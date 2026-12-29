// The Contexts page: every confirmed context with all its memories under it.
// Each context folds away and stays as the reader left it, per browser. The
// one the reader stands on is marked, and a new memory goes into it.

import { t } from "./i18n.mjs";
import { icon } from "./icons.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const FOLD_KEY = "mimers-context-collapsed";
const LIMIT = 200; // the most /api/thoughts returns
let folded = new Set();
try { folded = new Set(JSON.parse(localStorage.getItem(FOLD_KEY) || "[]")); } catch { /* storage unavailable */ }
const keepFolded = () => {
  try { localStorage.setItem(FOLD_KEY, JSON.stringify([...folded])); } catch { /* storage unavailable */ }
};

let selected = "";
export const selectedContext = () => selected;

// Only the latest call may draw: a slow answer must not replace a newer one.
let turn = 0;

// `page` is what index.html lends: load() for the contexts, their counts and
// their memories, card() for one memory, and newMemory() for the dialog.
export async function render(root, page) {
  const mine = ++turn;
  const groups = await page.load(LIMIT);
  if (mine !== turn) return;
  if (!groups.some((g) => g.context.id === selected)) selected = "";
  const top = root.scrollTop;

  if (!groups.length) {
    root.innerHTML = `<div class="empty">${esc(t("contextPage.none"))}</div>`;
    return;
  }

  const sections = [];
  const mark = () => {
    for (const { el, id, name } of sections) {
      el.classList.toggle("on", id === selected);
      name.setAttribute("aria-pressed", String(id === selected));
    }
  };

  const head = document.createElement("div");
  head.className = "context-page-head";
  head.innerHTML = `<span class="sub">${esc(t("contextPage.hint"))}</span>
    <button type="button" class="ghost small" data-all="fold">${esc(t("contextPage.collapseAll"))}</button>
    <button type="button" class="ghost small" data-all="open">${esc(t("contextPage.expandAll"))}</button>`;
  for (const b of head.querySelectorAll("[data-all]")) b.onclick = () => {
    for (const s of sections) {
      if (b.dataset.all === "fold") folded.add(s.id); else folded.delete(s.id);
      s.fold();
    }
    keepFolded();
  };

  for (const { context: c, rows, total } of groups) {
    const el = document.createElement("section");
    el.className = "context-group";
    el.dataset.context = c.id;
    el.innerHTML = `
      <div class="context-group-head">
        <button type="button" class="ghost small context-fold"><svg class="lucide fold" aria-hidden="true"><use href="#lucide-chevron-down"></use></svg></button>
        <button type="button" class="context-name" title="${esc(t("contextPage.select", { name: c.name }))}"><h2>${icon("compass")} ${esc(c.name)}</h2> <span class="tag">${esc(total)}</span></button>
        <span class="sub context-about">${esc(c.description)}</span>
        <button type="button" class="ghost small context-new" title="${esc(t("contextPage.newHint"))}">${icon("plus")} ${esc(t("contextPage.new", { name: c.name }))}</button>
      </div>
      <div class="context-group-body"></div>`;
    const body = el.querySelector(".context-group-body");
    if (rows.length) body.append(...rows.map(page.card));
    else body.innerHTML = `<div class="sub">${esc(t("contextPage.empty"))}</div>`;
    if (total > rows.length)
      body.insertAdjacentHTML("beforeend", `<div class="sub">${esc(t("contextPage.cut", { shown: rows.length, total }))}</div>`);

    const arrow = el.querySelector(".context-fold");
    const fold = () => {
      const closed = folded.has(c.id);
      el.classList.toggle("folded", closed);
      arrow.setAttribute("aria-expanded", String(!closed));
      arrow.title = t(closed ? "contextPage.expand" : "contextPage.collapse", { name: c.name });
      arrow.setAttribute("aria-label", arrow.title);
    };
    arrow.onclick = () => {
      if (folded.has(c.id)) folded.delete(c.id); else folded.add(c.id);
      keepFolded();
      fold();
    };
    // Working anywhere in a context is standing on it.
    el.addEventListener("click", () => { selected = c.id; mark(); });
    el.querySelector(".context-new").onclick = () => { selected = c.id; mark(); page.newMemory(); };
    fold();
    sections.push({ el, id: c.id, name: el.querySelector(".context-name"), fold });
  }
  root.replaceChildren(head, ...sections.map((s) => s.el));
  mark();
  root.scrollTop = top;
}
