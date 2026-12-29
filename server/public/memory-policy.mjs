// The Memory policy card on the Settings page: the rules this instance gives
// every client, in two texts. The server side is memory-policy.mjs; the full
// listener alone reads and changes it through /api/memory-policy.

import { copy } from "./clipboard.mjs";
import { t } from "./i18n.mjs";
import { setMultiProjects } from "./projects.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let host = null;
let current = null;
// The texts being edited, name -> what is typed. A text not in here is locked,
// so it cannot be changed by mistake; it keeps its draft when the card redraws.
const drafts = new Map();

function field(name, rows, status) {
  const editing = drafts.has(name);
  const custom = current.custom[name];
  return `
    <h4>${esc(t(`memoryPolicy.${name}Title`))}
      <span class="sub">· ${esc(t(custom ? "memoryPolicy.custom" : "memoryPolicy.default"))}</span></h4>
    <p class="sub">${esc(t(`memoryPolicy.${name}Description`))}</p>
    <textarea id="policy-${name}" class="policy-text" rows="${rows}" maxlength="${current.limits[name]}"${editing ? "" : " readonly"}>${esc(editing ? drafts.get(name) : current[name])}</textarea>
    <div class="policy-foot">
      ${editing ? `<button type="button" class="small save" data-save-text="${name}">${esc(t("memoryPolicy.save"))}</button>
      <button type="button" class="ghost small" data-cancel-text="${name}">${esc(t("memoryPolicy.cancel"))}</button>`
      : `<button type="button" class="ghost small" data-edit-text="${name}">${esc(t("memoryPolicy.edit"))}</button>`}
      ${name === "full" ? `<button type="button" class="ghost small" id="policy-copy" title="${esc(t("memoryPolicy.copyHint"))}">${esc(t("memoryPolicy.copy"))}</button>` : ""}
      <span class="sub" id="policy-${name}-count"></span>
      <span class="sub" id="policy-${name}-status">${esc(status)}</span>
    </div>`;
}

// How long one memory may be. Every write path and the splitter use it.
function limitField() {
  const l = current.memoryLimit;
  return `
    <h4>${esc(t("memoryPolicy.limitTitle"))}
      <span class="sub">· ${esc(t(l.value === l.default ? "memoryPolicy.default" : "memoryPolicy.custom"))}</span></h4>
    <p class="sub">${esc(t("memoryPolicy.limitDescription", { default: l.default }))}</p>
    <label class="sub">${esc(t("memoryPolicy.limitLabel", { min: l.min, max: l.max }))}
      <input type="number" id="policy-limit" min="${l.min}" max="${l.max}" step="50" value="${l.value}" style="width:8em" /></label>`;
}

// One project per memory unless the owner wants to try several; the text says why.
function projectsField() {
  return `
    <h4>${esc(t("memoryPolicy.projectsTitle"))}
      <span class="sub">· ${esc(t(current.multipleProjects ? "memoryPolicy.custom" : "memoryPolicy.default"))}</span></h4>
    <label class="choice"><input type="checkbox" id="policy-projects"${current.multipleProjects ? " checked" : ""} /> ${esc(t("memoryPolicy.projectsLabel"))}</label>
    <p class="sub">${esc(t("memoryPolicy.projectsWhy"))}</p>
    <p class="sub">${esc(t("memoryPolicy.projectsDescription"))}</p>`;
}

// `where` is the part the status belongs to: "rules", "full", "short" or "all".
function draw(status = "", where = "rules") {
  const at = (part) => (part === where ? status : "");
  setMultiProjects(current.multipleProjects);
  host.innerHTML = `
    <div class="card models-card">
      <h3>${esc(t("memoryPolicy.title"))}</h3>
      <p class="sub">${esc(t("memoryPolicy.description"))}</p>
      <p class="sub">${esc(t("memoryPolicy.placeholder", { placeholder: current.placeholder }))}</p>
      ${limitField()}
      ${projectsField()}
      <div class="policy-foot">
        <button type="button" class="small save" id="policy-save">${esc(t("memoryPolicy.save"))}</button>
        <span class="sub" id="policy-rules-status">${esc(at("rules"))}</span>
      </div>
      ${field("full", 16, at("full"))}
      ${field("short", 7, at("short"))}
      <div class="actions model-actions">
        <button type="button" class="ghost small" id="policy-reset">${esc(t("memoryPolicy.reset"))}</button>
        <span class="sub" id="policy-all-status">${esc(at("all"))}</span>
      </div>
    </div>`;

  for (const name of ["full", "short"]) {
    const area = host.querySelector(`#policy-${name}`);
    const count = host.querySelector(`#policy-${name}-count`);
    const update = () => { count.textContent = `${area.value.trim().length} / ${current.limits[name]}`; };
    area.oninput = () => { drafts.set(name, area.value); update(); };
    update();
  }

  // The card is drawn again after a change; what is typed or ticked above the
  // texts but not saved must survive that.
  const redraw = (status, where) => {
    const limit = host.querySelector("#policy-limit").value;
    const several = host.querySelector("#policy-projects").checked;
    draw(status, where);
    if (where === "rules") return;
    host.querySelector("#policy-limit").value = limit;
    host.querySelector("#policy-projects").checked = several;
  };
  for (const b of host.querySelectorAll("[data-edit-text]")) b.onclick = () => {
    const name = b.dataset.editText;
    drafts.set(name, current[name]);
    redraw("", name);
    host.querySelector(`#policy-${name}`).focus();
  };
  for (const b of host.querySelectorAll("[data-cancel-text]")) b.onclick = () => {
    drafts.delete(b.dataset.cancelText);
    redraw("", b.dataset.cancelText);
  };
  for (const b of host.querySelectorAll("[data-save-text]")) b.onclick = () => {
    const name = b.dataset.saveText;
    save({ [name]: host.querySelector(`#policy-${name}`).value }, "memoryPolicy.saved", name);
  };

  const save = async (patch, done, where) => {
    try {
      const r = await fetch("/api/memory-policy", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
      current = d;
      for (const name of ["full", "short"]) if (name in patch) drafts.delete(name);
      redraw(t(done), where);
    } catch (error) {
      host.querySelector(`#policy-${where}-status`).textContent = error.message;
    }
  };
  host.querySelector("#policy-save").onclick = () => save({
    memoryLimit: Number(host.querySelector("#policy-limit").value),
    multipleProjects: host.querySelector("#policy-projects").checked,
  }, "memoryPolicy.saved", "rules");
  // For a client that does not take MCP server instructions: paste the full
  // policy into its own global instructions. This used to sit on Connect.
  host.querySelector("#policy-copy").onclick = async (e) => {
    const b = e.currentTarget;
    const was = b.textContent;
    b.textContent = (await copy(host.querySelector("#policy-full").value)) ? t("common.copied") : t("common.copyManual");
    setTimeout(() => { b.textContent = was; }, 1400);
  };
  host.querySelector("#policy-reset").onclick = () => {
    if (confirm(t("memoryPolicy.resetConfirm"))) save({ full: "", short: "" }, "memoryPolicy.restored", "all");
  };
}

export async function renderMemoryPolicy(el) {
  host = el;
  drafts.clear();
  try {
    const r = await fetch("/api/memory-policy");
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    current = await r.json();
    draw();
  } catch (error) {
    host.innerHTML = `<div class="card"><p class="sub">${esc(t("memoryPolicy.fetchError"))} ${esc(error.message)}</p></div>`;
  }
}
