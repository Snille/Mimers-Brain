// Lucide icons from Snille's WebUI Kit. kit/icons.js puts the sprite into the
// page; this gives the markup for one icon, sized to the text around it.

export const icon = (name) =>
  `<svg class="lucide inline" aria-hidden="true"><use href="#lucide-${name}"></use></svg>`;

// One icon per kind of tag, the same in the sidebar heading and on a memory.
export const TAG_ICONS = Object.freeze({
  review: "search", digest: "pin", context: "compass", kind: "bookmark",
  lifecycle: "hourglass", task_status: "circle-check", project: "folder",
  topic: "lightbulb", person: "user", system: "settings", vault: "lock",
});
