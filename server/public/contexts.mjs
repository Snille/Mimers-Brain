// What the pages know about contexts: tags, the memory editor's boxes, and the
// form and calls the Contexts page changes them with.
// The rules are in server/contexts.mjs: a memory is in a context when the
// reader puts it there, or when it is a standing memory of one of the
// context's projects, and either way it leaves the base start pack.

import { t } from "./i18n.mjs";
import { attachProjectToggles, projectsOf } from "./projects.mjs";
import { icon } from "./icons.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function api(path, opts) {
  const r = await fetch(path, opts);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}

let known = [];
let loading = null;

export function loadContexts({ force = false } = {}) {
  if (force || !loading) {
    loading = api("/api/contexts").then((d) => { known = Array.isArray(d) ? d : []; return known; })
      .catch(() => known);
  }
  return loading;
}

const confirmed = () => known.filter((c) => c.status === "confirmed");

// For the sidebar, which filters by id and shows the name.
export const contextName = (id) => known.find((c) => c.id === id)?.name || id;

// The contexts a memory is in, by name or by project. `standing` says whether
// it would be in the start pack at all; only then does a project count.
export function contextsOf(m, { standing = false } = {}) {
  const named = Array.isArray(m.contexts) ? m.contexts : [];
  return confirmed().filter((c) => named.includes(c.id)
    || (standing && projectsOf(m).some((p) => (c.projects || []).includes(p))));
}

// What each context's start pack holds, from /api/stats: { id: { fits: [ids],
// omitted } }. Set before the cards are drawn, so a tag can say whether the
// memory is one a model gets with that context.
let packs = null;
export const setContextPacks = (value) => { packs = value && typeof value === "object" ? value : null; };

// Why a memory of a context is in its start pack or not: "in", "unused" (not
// current, not confirmed, or evidence only) or "full" (no room left).
function packState(c, id, usable) {
  const fits = packs?.[c.id]?.fits;
  if (!Array.isArray(fits)) return "";
  if (fits.includes(id)) return "in";
  return usable ? "full" : "unused";
}

export function contextTags(list, id = "", usable = true) {
  return list.map((c) => {
    const state = packState(c, id, usable);
    const hint = t(state ? `contexts.tagHint_${state}` : "contexts.tagHint", { name: c.name });
    const mark = state === "in" ? ` ${icon("pin")}` : state ? esc(` · ${t(`contexts.tag_${state}`)}`) : "";
    return `<span class="tag context${state && state !== "in" ? " out" : ""}" title="${esc(hint)}">${icon("compass")} ${esc(c.name)}${mark}</span>`;
  }).join("");
}

// The editor's checkboxes. An id that names no confirmed context is kept as it
// is, so a context that is deleted and made again finds its memories.
export function contextEditor(m) {
  const wrap = document.createElement("div");
  wrap.className = "context-editor";
  const named = Array.isArray(m.contexts) ? m.contexts : [];
  const list = confirmed();
  wrap.innerHTML = `
    <div class="edit-label">${esc(t("contexts.editorTitle"))}</div>
    ${list.length ? `<div class="context-boxes">${list.map((c) => `
      <label class="context-box" title="${esc(c.description)}"><input type="checkbox" value="${esc(c.id)}"${named.includes(c.id) ? " checked" : ""} /> ${esc(c.name)}</label>`).join("")}</div>
      <div class="sub">${esc(t("contexts.editorHint"))}</div>`
      : `<div class="sub">${esc(t("contexts.editorNone"))}</div>`}`;
  const hidden = named.filter((id) => !list.some((c) => c.id === id));
  return {
    el: wrap,
    value: () => [...hidden, ...[...wrap.querySelectorAll("input:checked")].map((i) => i.value)],
  };
}

// --- changing them, for the Contexts page ---------------------------------------

const path = (id) => `/api/contexts/${encodeURIComponent(id)}`;
export const confirmContext = (id) => api(`${path(id)}/confirm`, { method: "POST" });
export const deleteContext = (id) => api(path(id), { method: "DELETE" });

// The form for a new context, or for `current`. Calls saved() or cancelled().
export function contextForm(current, { saved, cancelled }) {
  const el = document.createElement("div");
  el.className = "card context-edit";
  el.innerHTML = `
    ${current ? "" : `<h3>${esc(t("contexts.add"))}</h3><p class="sub">${esc(t("contexts.description_card"))}</p>`}
    <div class="context-form">
      <label>${esc(t("contexts.name"))}<input type="text" class="c-name" maxlength="40" value="${esc(current?.name || "")}" /></label>
      <label>${esc(t("contexts.projects"))}<input type="text" class="c-projects" placeholder="${esc(t("contexts.projectsNew"))}" /></label>
      <div class="wide context-projects"><div class="project-picker c-project-chips"></div>
        <span class="sub">${esc(t("contexts.projectsHint"))}</span></div>
      <label class="wide">${esc(t("contexts.description"))}<input type="text" class="c-description" maxlength="200" value="${esc(current?.description || "")}" />
        <span class="sub">${esc(t("contexts.descriptionHint"))}</span></label>
      <label class="wide">${esc(t("contexts.instruction"))}<textarea class="c-instruction" rows="4" maxlength="1200">${esc(current?.instruction || "")}</textarea>
        <span class="sub">${esc(t("contexts.instructionHint"))}</span></label>
    </div>
    <div class="actions">
      <button type="button" class="small save c-save">${esc(t("contexts.save"))}</button>
      <button type="button" class="ghost small c-cancel">${esc(t("contexts.cancel"))}</button>
      <span class="sub c-status"></span>
    </div>`;
  const projects = attachProjectToggles(el.querySelector(".c-projects"), el.querySelector(".c-project-chips"), current?.projects || []);
  el.querySelector(".c-cancel").onclick = cancelled;
  const save = el.querySelector(".c-save");
  save.onclick = async () => {
    save.disabled = true;
    try {
      saved(await api("/api/contexts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(current ? { id: current.id } : {}),
          name: el.querySelector(".c-name").value,
          projects: projects(),
          description: el.querySelector(".c-description").value,
          instruction: el.querySelector(".c-instruction").value,
        }),
      }));
    } catch (error) {
      save.disabled = false;
      el.querySelector(".c-status").textContent = error.message;
    }
  };
  return el;
}
