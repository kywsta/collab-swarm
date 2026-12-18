# collab-swarm

<!-- Single source of repository instructions; CLAUDE.md delegates here via @AGENTS.md. -->

`collab-swarm` is a language- and framework-agnostic spec-driven delivery workflow CLI and skill pack package (TypeScript compiled to `dist/`, Node.js `>=20.11`, ES modules).

## Repository layout

| Path | Role |
| --- | --- |
| `src/` | TypeScript source for the CLI, workflow engine, and target emitters (generated `AGENTS.md` / `CLAUDE.md` block lives in `src/targets/memory.ts`) |
| `assets/` | Built-in core pack skills, rules, workflow contracts, templates, hooks, and bundled packs |
| `test/` | Test suites run with the Node.js built-in test runner against compiled `dist/` output |
| `docs/` | User guide and pack authoring documentation |
| `dist/` | Compiled JavaScript output — edit `src/` and rebuild instead of editing `dist/` directly |

## Commands

```bash
npm run build  # compile TypeScript to dist/ and mark dist/cli.js executable
npm test       # build and run the full test suite (node --test test/*.test.js)
npm run check  # alias for npm test
```

## Working conventions

- **Always build before testing.** Tests import from `dist/`, so run `npm test` (or `npm run build` first) after any change in `src/`.
- **Single source for generated agent guides.** Changes to the managed block written into projects belong in `src/targets/memory.ts`, with matching documentation in `README.md` and coverage in `test/documents.test.js`.
- **Edit repository instructions in `AGENTS.md` only.** `CLAUDE.md` delegates here via `@AGENTS.md`, so do not duplicate repository guidance there.
- **Forward-thinking initiative.** Take initiative to solve problems end to end without constantly waiting for routine instructions. Resolve reversible technical and non-critical questions autonomously (consulting specialist sub-agents when available), finish all workable tasks first, and escalate to the user only for critical or irreversible decisions.
- **No unrequested publishing or destructive Git actions.** Run checks locally and report real test results; never push, publish, or skip hooks without explicit approval.

## Readability and visuals

Applies to all replies, documents, tables, diagrams, comments, and commit messages.

### Structure and visuals (critical)

- NEVER use unstructured blocks of text. Organize with Markdown headers, lists, tables, and ASCII/Mermaid diagrams to compare options, present data, and make answers highly expressive and comprehensive. Write clear B2-level English. Avoid advanced vocabulary, complex idioms, and slang.

### No decoding (critical)

- Always use full words everywhere (headings, tables, labels, IDs, names): *Priority*, not *Pri*; `"BUSINESS-RULE-04", "ADMIN-VOTING-01"`, `"Low / Medium / High"`, not `BR-04`, `ADM-VOT-01`, `L/M/H`. One symbol has one meaning. Keep full words beside unavoidable technical acronyms on first use (e.g. `single sign-on (SSO)`). Exceptions: universal short forms (e.g., i.e., etc., admin, config, ID, PDF, URL, CLI) and terms the user used first.

### Check and repair

- Reread as a first-time reader and fix anything needing decoding. For existing shorthand, write plain words and offer a change list for the old text without editing it unasked.

## Problem solving and next steps

- **Ambiguity:** Ask with interactive pop-up questions when supported (else numbered options), showing proposed solutions and marking the recommended one first. 
- When no questions remain, suggest the next concrete action.
