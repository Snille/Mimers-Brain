// The SQL that decides what is in the base digest and in each context; see
// contexts.mjs for the rules. A file of its own with no imports, because
// lib.mjs needs it at load time and contexts.mjs needs lib.mjs.

export const CONTEXTS_KEY = "digest_contexts";

// Every project of a memory as a jsonb array: `project`, the first one, and,
// when Settings -> Memory policy allows several, all of `projects`. The setting
// is read in the query, once per query, so every place that filters or counts
// agrees. A name can be in the array twice, so a count takes DISTINCT.
export const MULTI_PROJECTS_KEY = "multiple_projects";
export const PROJECTS_SQL = `(CASE WHEN coalesce(metadata->>'project', '') <> '' THEN jsonb_build_array(metadata->>'project') ELSE '[]'::jsonb END
          || CASE WHEN jsonb_typeof(metadata->'projects') = 'array'
                   AND (SELECT value FROM app_settings WHERE key = '${MULTI_PROJECTS_KEY}') = 'true'
                  THEN metadata->'projects' ELSE '[]'::jsonb END)`;

// One of them is a project of the context row `c`.
const PROJECT_OF_C = `(${PROJECTS_SQL} ?| ARRAY(SELECT jsonb_array_elements_text(
                        CASE WHEN jsonb_typeof(c.value->'projects') = 'array' THEN c.value->'projects' ELSE '[]'::jsonb END)))`;

// Trusted enough to be read as an instruction: the same bar as the digest.
export const TRUSTED_SQL = `coalesce(metadata->>'lifecycle', 'current') = 'current'
        AND coalesce(metadata->>'review_status', 'confirmed') = 'confirmed'
        AND coalesce(metadata->>'can_use_as_instruction', 'true') = 'true'`;

const BY_PIN_OR_KIND = `(metadata->>'pinned' = 'true'
             OR (metadata->>'kind' IN ('preference', 'profile') AND coalesce(metadata->>'pinned', '') <> 'false'))`;

const NAMES_CONTEXT = (idSql) =>
  `(jsonb_typeof(metadata->'contexts') = 'array' AND metadata->'contexts' ? ${idSql})`;

// In a context: named in `contexts`, or a standing memory of one of its projects.
export const CONTEXT_MEMBER_SQL = (idArg, projectsArg) => `${TRUSTED_SQL}
        AND (${NAMES_CONTEXT(`$${idArg}`)}
             OR (${PROJECTS_SQL} ?| $${projectsArg}::text[] AND ${BY_PIN_OR_KIND}))`;

// Held by some confirmed context, and so not in the base. Read from
// app_settings in the query itself, so every place that filters on the digest
// (the digest, the Memories filter, the statistics count) agrees without each
// having to load the contexts first.
export const SCOPED_SQL = `EXISTS (
          SELECT 1 FROM app_settings s, jsonb_each(s.value::jsonb) c
           WHERE s.key = '${CONTEXTS_KEY}' AND c.value->>'status' = 'confirmed'
             AND (${NAMES_CONTEXT("c.key")}
                  OR ${PROJECT_OF_C}))`;

// The context row `c` (from jsonb_each over the stored contexts) holds this
// memory: named in `contexts`, or a standing memory of one of its projects.
// No trust check, so a memory waiting for review still shows where it belongs.
const HELD_BY_C = `(${NAMES_CONTEXT("c.key")}
                  OR (${PROJECT_OF_C}
                      AND ${BY_PIN_OR_KIND}))`;

export const CONFIRMED_CONTEXTS_FROM = `app_settings s, jsonb_each(s.value::jsonb) c
           WHERE s.key = '${CONTEXTS_KEY}' AND c.value->>'status' = 'confirmed'`;

// The Memories page's filter: in the confirmed context with this id.
export const IN_CONTEXT_SQL = (idArg) => `EXISTS (
          SELECT 1 FROM ${CONFIRMED_CONTEXTS_FROM} AND c.key = $${idArg} AND ${HELD_BY_C})`;

// How many memories each confirmed context holds, for the sidebar. Used as a
// column of the statistics query, whose rows are in `base`. Current ones only,
// like the list the chip opens: a superseded memory was counted once, so
// Spectrogon showed "2 / 3" over a list of two.
export const CONTEXT_COUNTS_SQL = `(SELECT jsonb_object_agg(c.key, (SELECT count(*) FROM base
            WHERE coalesce(metadata->>'lifecycle', 'current') = 'current' AND ${HELD_BY_C}))
          FROM ${CONFIRMED_CONTEXTS_FROM})`;

export const BASE_DIGEST_SQL = `${TRUSTED_SQL}
        AND ${BY_PIN_OR_KIND}
        AND NOT ${SCOPED_SQL}`;
