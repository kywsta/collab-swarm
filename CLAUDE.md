# collab-swarm

<!-- Keep AGENTS.md and CLAUDE.md aligned when changing repository instructions. -->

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
- **Keep `AGENTS.md` and `CLAUDE.md` in sync** when editing repository-level instructions.
- **No unrequested publishing or destructive Git actions.** Run checks locally and report real test results; never push, publish, or skip hooks without explicit approval.

## Readability and visuals

These rules apply to everything written here: chat replies, files, documents, tables, diagrams, code comments and commit messages.

### Structure and visuals (critical)

- **Structure.** Never use unstructured blocks of text. Organize all information with clear Markdown headers, bullet points and numbered lists.
- **Visual aids.** Proactively use structured Markdown tables and text-based diagrams (ASCII charts, flowcharts, or Mermaid) to compare options, present data, and make answers expressive and complete.
- **Language level.** Always write clear, accessible B2-level English. Avoid advanced vocabulary, complex idioms and slang.

### No decoding (critical)

The reader must never need to decode, look up, or guess what a text means.

- Choose the longer, clearer form every time. Avoid clipped words, private shorthand, invented codes, or single letters that stand for words (for example write *Priority*, not *Pri*; `BUSINESS-RULE-04`, not `BR-04`).
- Use the same standard everywhere text appears: headings, tables, labels, identifiers, file names and code comments.
- Exceptions: short forms that any reader already understands (for example e.g., i.e., etc., admin, config, ID, PDF, URL, CLI), and terms the user used first.

### Check and repair

- Before finishing, reread your output as a first-time reader with no context. Fix anything you had to decode.
- If existing material already uses shorthand, do not copy its style. Use plain words in your own text, and offer a change list for the old text without changing it unasked.

### Problem solving and next steps

- **Handling ambiguity.** For open questions or unclear instructions, do not guess. Ask the user using interactive pop-up questions when your tool supports them (otherwise list numbered options in chat), showing your proposed solutions and marking the recommended one first.
- **Action-oriented.** When reporting results where no questions remain, always give a concrete suggestion for the next action.
