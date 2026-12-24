# Set up collab-swarm

In this page you install collab-swarm, answer the questions `init` asks, make the project checks run, and commit the result. Setup takes one install, one command and a short review of what was written.

## What you need

| Need | Why |
| --- | --- |
| Node 20.11 or newer | collab-swarm is a Node program with one runtime dependency |
| Git, with a remote | A claim is a pushed branch, so the board needs a remote to read |
| A coding agent | Claude Code, Codex, Cursor, OpenCode, Antigravity, or any agent that reads `AGENTS.md` |

## Let your agent do it

The quickest setup is to hand the whole job to your agent. Paste this at the root of the repository:

```text
Set up collab-swarm (https://github.com/kywsta/collab-swarm) in this repository.

1. Ask me which coding agents work on this repository: claude, agents, codex,
   cursor, opencode, antigravity. Suggest claude and agents if I don't know.
2. Look for an API contract or design specs here. If there is one, ask me
   whether this repository defines it or consumes it from elsewhere. If it has
   Git submodules, tell me init will coordinate them as its code repositories.
3. Install it: npm install -D github:kywsta/collab-swarm#v0.22.0
4. Run init without prompts, passing my answers:
   npx collab-swarm init --yes --target <ids> [--owns api,design]
5. Open collab-swarm.yml and run every command under `checks:`. Fix or remove
   any that does not run here, then run npx collab-swarm sync.
6. Run npx collab-swarm doctor and npx collab-swarm validate, and fix what
   they report.
7. Show me what was written and what to fill in next (the backlog), and ask
   before committing.
8. Offer to research the rule set for this repository with the to-rules skill.
```

Change the version tag to the newest release. The rest of this page explains each step, so you can do it by hand or check what the agent did.

## Install it

```bash
npm install -D github:kywsta/collab-swarm#v0.22.0
```

collab-swarm is not on npm yet. You install a release tag from GitHub, and the package builds itself on install. To upgrade later, install a newer tag the same way: see [Upgrade](#upgrade).

## Answer `init`

```bash
npx collab-swarm init
```

`init` asks four things. Each answer is written into `collab-swarm.yml`, so you can change it later.

| Question | What to answer |
| --- | --- |
| Project name | The name people use for the product |
| Which coding agents work on this repository? | Every agent anyone on the team uses. `claude` and `agents` are chosen for you; add `cursor`, `codex`, `opencode` or `antigravity` as needed |
| Use the usual checks? | Yes, when the detected stack is right. `init` knows Node, Laravel, Python, Go, Rust, and Flutter or Dart |
| Does this repository define the API contract or the design, or read them from elsewhere? | Asked only when it finds one. "Defines" means a gap in it is this feature's work; "reads" means a gap is a gate that another team owns |

When the repository has Git submodules, `init` also asks whether this is a hub: documents and plans here, code in the submodules. [Work across repositories](./10-work-across-repositories.md) covers that case.

Without a terminal, or to skip the questions, pass the answers as flags:

```bash
npx collab-swarm init --yes --target claude,agents,cursor --owns api
```

## What `init` writes

| File or folder | What it is |
| --- | --- |
| `collab-swarm.yml` | The whole contract: your agents, your sources of truth, your checks, the backlog's path |
| `docs/decisions.md` | The decision table, ready for its first row |
| `AGENTS.md`, `CLAUDE.md` | A managed block with the workflow, the golden rules, your sources and the readability rules. Your own text around it is kept |
| `.claude/`, `.agents/`, `.cursor/` and the others | The skills and rules, in the place each of your agents already looks |
| `.collab-swarm/manifest.json` | A record of what was written, so an upgrade can tell your edits from its own files |

Agents that read the same folder share one copy, so choosing five agents does not write five copies of every skill.

## Make the checks run

Open `collab-swarm.yml` and look at `checks:`. These are the commands a person, an agent and the build pipeline all run, so they must work here:

```yaml
checks:
  - { name: format, run: "npm run format", ci: "npm run format:check" }
  - { name: lint, run: "npm run lint" }
  - { name: test, run: "npm test", focus: "npm test -- {path}" }
```

| Field | What it is for |
| --- | --- |
| `run` | The command for a person or an agent |
| `ci` | The command for the build pipeline, where it differs: check the format instead of rewriting it |
| `focus` | The command for one test path, so a ticket runs only its own tests. `{path}` is replaced |

Run them all with `npx collab-swarm check`. Repair or remove any that fails for a reason that is not a real problem. Then run `npx collab-swarm sync`, which rewrites every agent's instructions from the file.

## Tell it where your documents are

`sources:` lists where the project's truth lives. Agents cite these and never invent behaviour. `init` fills in what it finds; you add the rest as the documents appear.

```yaml
sources:
  product:
    label: Product requirements
    paths: ["docs/product-requirements/**/*.md"]
    use: What the feature must do, and how it is judged
    required: true
  decisions:
    label: Decision table
    paths: ["docs/decisions.md"]
    use: Every decision in force and every question still open, one row each
```

Leave out a kind of document the project does not have. A service with no screens has no `design:` source, and that is correct. The skills that write each document add it here for you: see [Write the project documents](./03-write-the-documents.md).

## Configure UI mockups (optional)

If your project keeps visual User Interface (UI) mockups — either local HTML/CSS/JS files in `mockups/` or designs in Figma — declare them under `mockups:` in `collab-swarm.yml` (separate from Markdown design briefs under `sources.design`):

```yaml
# Local HTML/CSS/JS mockups (editable by agents after alignment and approval)
mockups:
  kind: html
  paths: ["mockups/**"]
  check: "python3 mockups/check_click_through.py"   # optional validation command

# Or Figma designs (read-only: agents report contradictions and never edit Figma files)
mockups:
  kind: figma
  url: "https://www.figma.com/design/..."
  paths: ["docs/design/figma-index.md"]             # optional local frame index
```

`init` automatically detects local HTML/CSS/JS files in `mockups/` (or accepts `--mockups html` / `--mockups figma`). Agents check mockup alignment only for changes and reviews that impact the UI.

## Configure a local code graph (optional)

In a large codebase, you can add an optional local [Graphify](https://github.com/Graphify-Labs/graphify) code graph so exploration skills locate files and callers with fewer tokens across all coding tools:

```bash
uv tool install graphifyy
graphify extract . --code-only   # run inside each code repository
echo "graphify-out/" >> .gitignore
```

To enable automatic local graph updates (during `npx collab-swarm pull`, `whats-next`, new worktrees, and Git `post-commit` / `post-checkout` hooks) plus readiness and `.gitignore` hygiene checks in `npx collab-swarm doctor` and `npx collab-swarm upkeep`, add one line to `collab-swarm.yml` (or pass `--code-graph graphify` to `init`), run `npx collab-swarm sync`, and install hooks:

```yaml
codeGraph: graphify
```

```bash
npx collab-swarm sync
npx collab-swarm hooks install --worktree
```

`init` also detects an existing `graphify-out/graph.json` automatically. Do not install Graphify's own agent or Git hooks (`graphify claude install`, `graphify hook install`), so `implement` and `code-review` continue reading exact code and diffs directly and `collab-swarm` manages hook chaining across both single repositories and multi-repository hubs. See [Optional local code graph (Graphify)](./07-smaller-work.md#optional-local-code-graph-graphify) for details.

## Check the installation and commit

```bash
npx collab-swarm doctor      # what is installed, stale, or missing
npx collab-swarm validate    # the workflow contract and every plan
```

Repair what they report, read the diff, and commit. Everything collab-swarm wrote is meant to be committed: a teammate who pulls gets the same skills and the same instructions.

If your repository is an npm package that can be published, `init` and `doctor` also tell you when the workflow's files would go into the package. The repair is a `files` list in `package.json`. It is your decision, because it changes what your users receive.

## What to do next

| Your project has | Do this next |
| --- | --- |
| No documents and no code | [Write the business requirements](./03-write-the-documents.md#start-with-the-business-requirements) |
| Code, and no documents | [Map the codebase](./03-write-the-documents.md#a-product-that-already-has-code) |
| Documents, and no backlog | [Write the delivery plan](./05-plan-the-backlog.md#write-the-delivery-plan) |
| A decided stack | [Research the rule set](./09-rule-sets-and-packs.md#research-a-rule-set) |

## Upgrade

```bash
npm install -D github:kywsta/collab-swarm#v<newer version>
npx collab-swarm sync
```

`sync` uses the manifest to tell three kinds of file apart:

| The file | What `sync` does |
| --- | --- |
| A file you edited | Reports it as drift and leaves it alone. `--force` restores it |
| A file an older version wrote that is no longer needed | Removes it, and any folder it leaves empty |
| Everything else | Rewrites it |

Read the [change log](../../CHANGELOG.md) for what changed in each release.

Next: [Work with your agent](./02-work-with-your-agent.md).
