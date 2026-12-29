// The Contexts page: every confirmed context with all its memories under it.
// Each context folds away and stays as the reader left it, per browser. The
// one the reader stands on is marked, and a new memory goes into it. On the full
// listener contexts are also added, changed, deleted and, when a model proposed
// them, confirmed here.

import { confirmContext, contextForm, deleteContext } from "./contexts.mjs";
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
// their memories, card() for one memory, newMemory() for the dialog, reload() to
// draw this page again, showError(), and canEdit.
export async function render(root, page) {
  const mine = ++turn;
  const { groups, proposed } = await page.load(LIMIT);
  if (mine !== turn) return;
  if (!groups.some((g) => g.context.id === selected)) selected = "";
  const top = root.scrollTop;

  // One form at a time, in `place`; Save draws the page again, Cancel only
  // takes the form away.
  const openForm = (place, context) => {
    root.querySelector(".context-edit")?.remove();
    const form = contextForm(context, { saved: page.reload, cancelled: () => form.remove() });
    place(form);
    form.querySelector(".c-name").focus();
  };
  const attempt = async (call) => {
    try { await call(); await page.reload(); } catch (error) { page.showError(error.message); }
  };
  const editButtons = `<button type="button" class="ghost small context-change">${esc(t("contexts.edit"))}</button>
        <button type="button" class="ghost small danger context-delete">${esc(t("contexts.delete"))}</button>`;
  const wireEdit = (el, c) => {
    if (!page.canEdit) return;
    el.querySelector(".context-change").onclick = () =>
      openForm((form) => el.querySelector(".context-group-head").after(form), c);
    el.querySelector(".context-delete").onclick = () => {
      if (confirm(t("contexts.deleteConfirm", { name: c.name }))) attempt(() => deleteContext(c.id));
    };
  };
  const about = (c) => [
    c.projects?.length ? `<div class="sub">${icon("folder")} ${esc(c.projects.join(", "))}</div>` : "",
    c.instruction ? `<div class="sub context-instruction">${esc(c.instruction)}</div>` : "",
  ].join("");

  const sections = [];
  const mark = () => {
    for (const { el, id, name } of sections) {
      el.classList.toggle("on", id === selected);
      name.setAttribute("aria-pressed", String(id === selected));
    }
  };

  const head = document.createElement("div");
  head.className = "context-page-head";
  head.innerHTML = `<span class="sub">${esc(t(groups.length ? "contextPage.hint" : "contextPage.none"))}</span>
    ${page.canEdit ? `<button type="button" class="small context-add">${icon("plus")} ${esc(t("contexts.add"))}</button>` : ""}
    <button type="button" class="ghost small" data-all="fold">${esc(t("contextPage.collapseAll"))}</button>
    <button type="button" class="ghost small" data-all="open">${esc(t("contextPage.expandAll"))}</button>`;
  if (page.canEdit) head.querySelector(".context-add").onclick = () => openForm((form) => head.after(form), null);
  for (const b of head.querySelectorAll("[data-all]")) b.onclick = () => {
    for (const s of sections) {
      if (b.dataset.all === "fold") folded.add(s.id); else folded.delete(s.id);
      s.fold();
    }
    keepFolded();
  };

  // A model's proposals wait here for the reader; until then nothing uses them.
  const waiting = proposed.map((c) => {
    const el = document.createElement("section");
    el.className = "context-group proposed";
    el.innerHTML = `
      <div class="context-group-head">
        <h2>${icon("compass")} ${esc(c.name)}</h2>
        <span class="tag vault">${esc(t("contexts.proposed", { by: c.created_by || "agent" }))}</span>
        <span class="sub context-about">${esc(c.description)}</span>
        ${page.canEdit ? `<button type="button" class="small context-confirm">${esc(t("contexts.confirm"))}</button>
        ${editButtons}` : ""}
      </div>${about(c)}`;
    if (page.canEdit) el.querySelector(".context-confirm").onclick = () => attempt(() => confirmContext(c.id));
    wireEdit(el, c);
    return el;
  });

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
        ${page.canEdit ? editButtons : ""}
      </div>
      <div class="context-group-body"></div>`;
    const body = el.querySelector(".context-group-body");
    if (rows.length) body.append(...rows.map(page.card));
    else body.innerHTML = `<div class="sub">${esc(t("contextPage.empty"))}</div>`;
    body.insertAdjacentHTML("afterbegin", about(c));
    wireEdit(el, c);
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
  root.replaceChildren(head, ...waiting, ...sections.map((s) => s.el));
  mark();
  root.scrollTop = top;
}
