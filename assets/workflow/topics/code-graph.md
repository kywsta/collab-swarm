# Local Code Graph (Graphify)

Part of the [workflow contract](../WORKFLOW.md). Explains how exploration skills use an optional local [Graphify](https://github.com/Graphify-Labs/graphify) code graph to find the right files with fewer tokens while keeping direct code reads mandatory.

## Map, never truth

A local code graph is a **map**: it tells you *where* to look, never *what* is true.

- **Always optional.** If `graphify-out/graph.json` does not exist in the target repository, or `graphify` is not installed on `PATH`, skip it silently and use normal code search.
- **Read every file you cite, plan against, or edit.** Never answer a question, write a specification, or report a defect from graph output alone. A graph records how code connects, not exact config values, runtime conditions, or current line contents.
- **Updates stay local and zero-token.** Never install `graphify` or run model-based extraction yourself. When `codeGraph: graphify` is set in `collab-swarm.yml`, `npx collab-swarm pull` (called by `whats-next` and the worktree `post-checkout` hook) and the Git hooks installed by `npx collab-swarm hooks install` keep each repository's graph fresh automatically with tree-sitter only (`graphify update .` or `graphify extract . --code-only`), in both single repositories and multi-repository hubs — including newly initialized hub worktree submodules when hub hooks are already installed.

## Commands (single repository and hub)

In a single repository, run from the repository root (the default graph path is `graphify-out/graph.json`). In a [hub](rule-sets-and-repositories.md#code-repositories), each code repository holds its own `graphify-out/graph.json`, so pass `--graph <repository-path>/graphify-out/graph.json` or run inside that repository's directory.

**Prefer `explain` and `path` over broad prose `query` on large graphs.** On repositories with thousands of nodes, a broad sentence in `graphify query` can match hundreds of nodes and truncate aggressively under `--budget 1500`. Start with symbol-focused `explain` or `path`, and keep `query` to a few specific domain or symbol terms:

```bash
# Inspect a symbol or module and everything that calls or depends on it (best first step)
graphify explain "<symbol>" --graph <repository-path>/graphify-out/graph.json

# Trace how one symbol or entry point reaches another
graphify path "<from>" "<to>" --graph <repository-path>/graphify-out/graph.json

# Find a small subgraph for a focused concept or symbol terms (bounded for context budget)
graphify query "<focused domain or symbol terms>" --graph <repository-path>/graphify-out/graph.json --budget 1500
```

Drop `--graph ...` when running inside the owning repository's own directory. Adjust `--budget` only when a focused query truncates a path you still need; if a broad query still truncates heavily, switch to `graphify explain` / `graphify path` or `rg`.

## Text search hygiene

- **Never run unbounded `grep -r` over a repository that contains `graphify-out/`.** `graphify-out/graph.json` and `graphify-out/cache/` can hold tens of megabytes of single-line JSON that `.gitignore` hides from Git and `rg`, but not from `grep`.
- **Use `rg` by default** (it respects `.gitignore` automatically). When falling back to `grep`, always pass `--exclude-dir=graphify-out` (for example, `grep -rn --exclude-dir=graphify-out "<pattern>" <path>`).

## Handling misses and stale graphs

| Signal | What it means | What to do |
| --- | --- | --- |
| Exit code `3` | The symbol name is ambiguous | Retry with a fuller qualified name from the command's output |
| Exit code `4` | No matching node in the graph | Fall back to normal code search |
| Cited file moved or deleted | The local graph is behind the checkout | Run `graphify update .` once in that repository (when `graphify-out/` is ignored by Git) and retry the query; if it still misses or fails, fall back to normal code search |

## Read-only sub-agents

Read-only sub-agents (`source-reader` and review checkers) have no shell command tool on several coding tools (Claude Code, Google Antigravity, OpenCode, Cursor).

- **Lead agent narrows first.** Before sending a `source-reader` sub-agent over a large code area, run `graphify query`, `path`, or `explain` in the lead session to collect the relevant file paths, then pass that narrow path list in the reader brief.
- **Static report fallback.** When `graphify-out/GRAPH_REPORT.md` exists, a read-only sub-agent may read its top summary and hub/god-node section (for example, the first ~150 lines — never the full file on large repositories) for high-level module orientation, then open the source files it cites.

## Where direct code reading still comes first

- **`implement` and `code-review`** always read the exact source files and Git diffs directly. Never substitute graph output for reading edited code or review hunks.
- **Exact values and configuration** (lifetimes, limits, flags, defaults, environment overrides) live in code and config files, not in the graph.
- **Do not install Graphify's own agent hooks** (`graphify claude install`, `graphify amp install`, and similar). They steer every search toward the graph—including `implement` and `code-review`—and add always-loaded text to `AGENTS.md` or `CLAUDE.md`.
- **Keep `graphify-out/` out of Git.** Add `graphify-out/` to `.gitignore` in each repository that builds a graph so working trees stay clean for `collab-swarm pull` and `refactor`. When `codeGraph: graphify` is configured, `npx collab-swarm hooks install` (including `--worktree`) installs and chains the `post-commit` and `post-checkout` refresh hooks automatically in single repositories and every checked-out hub code repository — do not run `graphify hook install` alongside it.
