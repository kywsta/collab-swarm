# collab-swarm

**Spec-driven delivery for humans and coding agents working as a swarm.**

A team of people and a swarm of agents share one backlog, one plan format, and one set of checks. Git is the only tracker: a branch claims a feature, a completed plan on the default branch marks it done. Everyone — and every agent, in every tool — sees the same board after one fetch.

Language and framework agnostic. Each repository's conventions are researched from its own code into a rule set; packs are optional baselines.

**New here? Read [the collab-swarm guide](docs/guide/README.md).** It takes you through a project one job at a time, with requests to copy and the mistakes to skip. This README is the reference.

## Set up a new project

Paste this to your coding agent at the root of the repository:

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

Or by hand:

```bash
npm install -D github:kywsta/collab-swarm#v0.22.0
npx collab-swarm init
```

collab-swarm is not on npm yet: install a release tag from GitHub, and upgrade by naming a newer one, then run `npx collab-swarm sync`. The package builds itself on install. [Set up collab-swarm](docs/guide/01-set-up.md) explains each step.

## The guide

| Page | What you learn |
| --- | --- |
| 1. [Set up collab-swarm](docs/guide/01-set-up.md) | Install it, answer `init`, make the checks run, upgrade |
| 2. [Work with your agent](docs/guide/02-work-with-your-agent.md) | What to say, which skill answers, how to see what a skill will do |
| 3. [Write the project documents](docs/guide/03-write-the-documents.md) | Business and product requirements, the data model, the decision table, the API contract, the design brief, a map of existing code |
| 4. [Review the documents](docs/guide/04-review-the-documents.md) | The audit, three checkers who wrote none of it, and how a finding ends |
| 5. [Plan the backlog and claim work](docs/guide/05-plan-the-backlog.md) | The delivery plan, the board, a claim, and changed requirements |
| 6. [Deliver a feature](docs/guide/06-deliver-a-feature.md) | One plan from requirements to merged code, by hand or with the delivery loop |
| 7. [Smaller work](docs/guide/07-smaller-work.md) | A small change, a defect, a refactoring, a security review, a question |
| 8. [Ship and learn](docs/guide/08-ship-and-learn.md) | The pull request, the reviewers, the release, and what real users report |
| 9. [Rule sets and packs](docs/guide/09-rule-sets-and-packs.md) | The conventions your code is built by, researched from the code |
| 10. [Work across repositories](docs/guide/10-work-across-repositories.md) | A hub with the code in other repositories |
| 11. [Keep the repository healthy](docs/guide/11-keep-it-healthy.md) | The guard, Git hooks, upkeep, and compacting the history |
| 12. [Recipes and pitfalls](docs/guide/12-recipes-and-pitfalls.md) | Requests to copy, and mistakes to skip |

## What it installs

```text
requirements → specification → tickets → implementation → review → complete
```

One feature is one plan, committed to the repository:

```text
.docs/changes/password-recovery/
├── plan.yml              # stage, status, review base — where to resume
├── requirements.md       # product facts, cited to their source
├── specification.md      # engineering decisions and the test plan
├── tickets/
│   ├── request-reset-email.md
│   └── handle-reset-result.md
├── review.md             # the review's findings, each with a status
└── verification.md       # a result for every acceptance criterion
```

And the skills that produce and consume them, in the place each of your agents already looks. You do not run a skill; you say what you want, and the agent opens the one that fits:

| Say to your agent | What happens | Guide |
| --- | --- | --- |
| *"Write the business requirements for the participant app"* / *"Draw the data model"* | Readers go through your material, the agent interviews you, and a writer with a fresh context writes the document from what you agreed | [3](docs/guide/03-write-the-documents.md) |
| *"Map this codebase"* | For a product built before its documents: every way into the code, as observations you answer one by one | [3](docs/guide/03-write-the-documents.md#a-product-that-already-has-code) |
| *"Review the documents"* | The audit, then three read-only checkers: consistency, the users, the domain (plus the conditional mockup checker when UI is impacted) | [4](docs/guide/04-review-the-documents.md) |
| *"Check if the mockups match the docs"* | Compares configured UI mockups (HTML/CSS/JS or Figma) against domain documentation for UI-impacting changes, asks to align conflicts, and updates approved HTML/CSS/JS mockups | [4](docs/guide/04-review-the-documents.md#align-ui-mockups) |
| *"Review the courses implementation against docs and mockups"* | Audits built features or application areas across code, live APIs/data/assets, and visual UI parity to expose broken behaviour or slop, then proposes ordered fixes without editing files | [7](docs/guide/07-smaller-work.md#review-an-implemented-feature-or-area) |
| *"We need customers to be able to gift a voucher"* | Shapes a capability nobody has written down, writes it into the documents, then adds the rows | [5](docs/guide/05-plan-the-backlog.md#a-feature-nobody-has-written-down) |
| *"Turn these product requirements into a delivery plan"* / *"What's next?"* | Writes the backlog; reads the board and claims a row | [5](docs/guide/05-plan-the-backlog.md) |
| *"Make a plan to implement password recovery"* / *"Deliver password recovery"* | Claims, plans, resolves non-critical blockers with specialist sub-agents, builds test-first, reviews, verifies, records resolutions in project documents, opens the pull request, polls CI, and merges non-stop by default (any gate can be set to `ask`) | [6](docs/guide/06-deliver-a-feature.md) |
| *"Show a zero price as Free"* / *"The total is 1 cent too low"* / *"What should we refactor?"* | A small change with a contract; the cause of a defect before any fix; a refactoring under tests it does not edit | [7](docs/guide/07-smaller-work.md) |
| *"How does auth work?"* / *"Is the refund flow safe?"* | An answer with every claim cited; a security review against your own documents | [7](docs/guide/07-smaller-work.md) |
| *"Answer the review"* / *"Release the next version"* / *"Here is November's feedback"* | Replies to reviewers marked as an agent's; a release in the repository's own way; feedback counted in people and answered by you | [8](docs/guide/08-ship-and-learn.md) |
| *"Research the rule set for api"* | The repository's stack, architecture and conventions, from its code and the official guidance for its versions | [9](docs/guide/09-rule-sets-and-packs.md) |
| *"Look after the repository"* / *"Compact the project history"* | Repairs what went stale; folds finished plans into one short history | [11](docs/guide/11-keep-it-healthy.md) |

[Work with your agent](docs/guide/02-work-with-your-agent.md#which-skill-answers-which-request) lists every skill.

## Why a swarm needs this

Two people and four agent sessions on one repository will, by default, plan the same feature twice and discover it at merge time. collab-swarm removes the coordination problem rather than managing it:

- **The backlog is a Markdown table** your team already maintains. No external tracker to sync.
- **A claim is a pushed branch.** Claiming races are resolved by the Git server, atomically. The loser is told who won and offered the next row.
- **Done is a completed plan on the default branch.** Merging the pull request is what marks a feature done; nothing else to remember.
- **Blocked is derived, not declared.** A row waiting on an unfinished dependency, an open human gate, or an unanswered product decision is never offered to anyone.
- **A maker never approves its own work.** The agent that wrote a document or code is never the one that judges it, and a file — not an agent's word — says what is done.

## Works with the agent you already use

`init` asks which agents work on this repository and writes the files each one reads:

| Target | What is written |
| --- | --- |
| **Claude Code** | `.claude/skills/`, `.claude/rules/` (path-scoped), `.claude/agents/` (read-only sub-agents), `.claude/settings.json`, `CLAUDE.md` |
| **AGENTS.md standard** | `.agents/skills/`, `.agents/rules/`, `AGENTS.md` |
| **OpenAI Codex** | `.agents/skills/`, `.agents/rules/`, `.codex/agents/*.toml` (sub-agents), `.codex/prompts/`, `AGENTS.md` |
| **Cursor** | `.cursor/rules/*.mdc` (`globs` / `alwaysApply`), `.cursor/agents/*.md` (read-only sub-agents), `.cursor/commands/`, `AGENTS.md` |
| **OpenCode** | `.opencode/agents/*.md` (read-only sub-agents), `.opencode/commands/`, `AGENTS.md` — skills are read from `.agents/skills/` |
| **Google Antigravity** | `.agents/rules/`, `.agents/skills/` (invoked directly as `/<name>` slash commands), `.agents/plugins/collab-swarm/` (workspace plugin with read-only sub-agents and model routing hook), `AGENTS.md` |

Targets that read the same directory share one copy of the payload, so picking five agents does not write five copies of every skill.

Your `AGENTS.md` and `CLAUDE.md` are **merged, not overwritten**: only the block between `<!-- collab-swarm:start -->` and `<!-- collab-swarm:end -->` is managed, and everything you write around it survives every upgrade. The block is kept concise to protect your per-turn token budget — carrying the workflow router, the golden rules, your sources of truth, and the readability rules — while internal stage and manual skills use `disable-model-invocation: true` so they cost zero context until invoked.

### Readability rules for every agent

`init` and `sync` write a **Readability and visuals** section into the managed block, so every agent in every tool writes the same way, in chat and in files:

- **Structure and visuals** — headers, lists, tables and text diagrams instead of blocks of text, in clear B2-level English.
- **No decoding** — no clipped words, no codes or single letters that stand for a word, nothing that needs a legend: *Priority*, not *Pri*; `BUSINESS-RULE-04`, not `BR-04`.
- **Check and repair** — reread as a first-time reader before finishing; never copy shorthand from old material, and offer a change list for it instead of changing it unasked.
- **Problem solving** — never guess at an unclear instruction; ask using interactive pop-up questions (with a plain-text fallback when a tool lacks them) showing proposed solutions and the recommended option first.

## Configuration

One file, `collab-swarm.yml`, is the whole contract. Edit it, run `npx collab-swarm sync`, and every agent's instructions are regenerated.

```yaml
version: 1
project: Demo Shop
targets: [claude, agents, cursor]
plans: .docs/changes
backlog: docs/delivery-plan.md

# Where this project's truth lives. Agents cite these; they never invent behaviour.
sources:
  business:
    label: Business requirements
    paths: ["docs/business-requirements/**/*.md"]
    use: Why the project exists, and the business rules and priorities the product answers to
  product:
    label: Product requirements
    paths: ["docs/product-requirements/**/*.md"]
    use: What the feature must do, and how it is judged
    required: true
  data:
    label: Entity relationship document
    paths: ["docs/entity-relationships.md"]
  api:
    label: OpenAPI contract
    paths: ["docs/openapi.yaml"]
    owned: true            # this repository defines it: a missing operation is this feature's work
  decisions:
    label: Decision table
    paths: ["docs/decisions.md"]

# The one check set. A human, an agent and the build pipeline all run exactly these.
checks:
  - { name: format, run: "npm run format", ci: "npm run format:check" }
  - { name: lint, run: "npm run lint" }
  - { name: test, run: "npm test", focus: "npm test -- {path}" }

git: { remote: origin, defaultBranch: main, branchPrefix: "feat/" }
packs: []
```

`init` detects your ecosystem (Node, Laravel, Python, Go, Rust, Flutter/Dart) and prefills `checks`, and detects common source locations. It attaches no pack.

| Key | What it holds | Guide |
| --- | --- | --- |
| `targets` | The coding agents that work on this repository | [1](docs/guide/01-set-up.md#answer-init) |
| `plans`, `backlog` | Where feature plans and the delivery plan live | [5](docs/guide/05-plan-the-backlog.md) |
| `sources` | Where the project's truth lives, one entry per kind of document. `owned: true` marks a contract this repository defines rather than reads; `required: true` must be read before planning | [3](docs/guide/03-write-the-documents.md) |
| `checks` | The commands a person, an agent and the build pipeline all run | [1](docs/guide/01-set-up.md#make-the-checks-run) |
| `git` | The remote, the default branch and the claim prefix | [5](docs/guide/05-plan-the-backlog.md#read-the-board-and-claim-a-row) |
| `repositories` | A hub's code repositories, each with its own default branch and checks | [10](docs/guide/10-work-across-repositories.md) |
| `run` | The command (or per-role `commands.maker` / `commands.checker`) that starts one agent, the four approval gates, the merge method and the round limit | [6](docs/guide/06-deliver-a-feature.md#run-it-without-a-session-open) |
| `models` | Optional per-tool model routing (`reader`, `checker`, `judge`) emitted into native sub-agent files (`.claude/agents/`, `.cursor/agents/`, `.codex/agents/`, `.opencode/agents/`) and Antigravity's workspace plugin hook (`.agents/plugins/collab-swarm/`) | [1](docs/guide/01-set-up.md) |
| `team` | What the document checkers are told: the field, its evidence, and where the users are described | [4](docs/guide/04-review-the-documents.md#tell-the-checkers-about-your-project) |
| `mockups` | Optional UI mockup configuration (`kind: html` for local HTML/CSS/JS files agents may update after alignment and approval, or `kind: figma` for read-only Figma designs; `paths`, optional `url` and `check` command) | [4](docs/guide/04-review-the-documents.md#align-ui-mockups) |
| `codeGraph` | Optional local code graph opt-in (`graphify`) for inline Graphify commands and search hygiene in `AGENTS.md` / `CLAUDE.md`, automatic zero-token graph updates and worktree submodule hook installation during `pull` / `whats-next` and Git `post-commit` / `post-checkout` hooks, plus `doctor` and `upkeep` hygiene checks | [7](docs/guide/07-smaller-work.md#optional-local-code-graph-graphify) |
| `upkeep` | Your stack's own commands for what goes stale, such as outdated dependencies | [11](docs/guide/11-keep-it-healthy.md#upkeep) |
| `packs` | Optional baselines and the answers to their questions | [9](docs/guide/09-rule-sets-and-packs.md#packs-an-optional-starting-point) |

The workflow contract is installed beside the skills as a compact index ([`WORKFLOW.md`](assets/workflow/WORKFLOW.md)) and core document map ([`DOCUMENTS.md`](assets/workflow/DOCUMENTS.md)), backed by focused topic files under [`assets/workflow/topics/`](assets/workflow/topics/) so each skill loads only the sections it needs.

## Commands

```bash
npx collab-swarm init [--models balanced] # install into this repository (optional model routing preset)
npx collab-swarm sync [--check|--force]   # re-apply after an upgrade; --check fails the build when stale
npx collab-swarm models [--preset balanced|frugal|inherit] # configure sub-agent and run model routing, then sync
npx collab-swarm rules [<name>]           # each rule set, and whether it has fallen behind its code; --record after research
npx collab-swarm add <pack> [--repo <n>] # attach a pack as a baseline: a default pack, an npm package, or a path
npx collab-swarm pack list               # the default packs shipped with collab-swarm
npx collab-swarm pack options <pack>     # re-answer what a pack asked, and re-apply it
npx collab-swarm pack new <name>         # scaffold a pack to share a stack across projects
npx collab-swarm packs                   # what each installed pack contributes
npx collab-swarm steps [<skill>]         # what each skill does, step by step, and the rules in force

npx collab-swarm pull [--fresh] [--init] # fast-forward this checkout, and a hub's code repositories, where no work is in the way
npx collab-swarm status [--lane <lane>]  # the board: done, in progress, available, blocked
npx collab-swarm next [--lane <lane>]    # the best unclaimed rows, ranked
npx collab-swarm claim <slug>            # take a row: pushes its branch with a plan skeleton
npx collab-swarm repos [<slug>]          # a hub's code repositories, or one feature's branch in each
npx collab-swarm plan <slug>             # scaffold a plan package by hand
npx collab-swarm run <slug>              # deliver one claimed feature step by step; --next only shows the next step

npx collab-swarm validate                # the workflow contract and every plan
npx collab-swarm audit [<document...>]   # the documents against each other: links, identifiers, decisions
npx collab-swarm reviews [<scope>]       # open document reviews and their findings; --check exits 1 while one blocks approval
npx collab-swarm guard [--checks]        # the contract, the agent files and the documents in one answer; exits 1 when one does not hold
npx collab-swarm hooks [install|remove] [--worktree] # Git hooks in this checkout that run the guard (and optional worktree setup)
npx collab-swarm upkeep [--check]        # what has gone stale: rule sets, documents, findings, dependencies, a package that would publish the workflow's files
npx collab-swarm history                 # what has been delivered, and what can be compacted
npx collab-swarm impact [--since <ref>]  # which rows and plans a change to the sources reaches
npx collab-swarm check [--focus <path>]  # your configured checks, in order; --repo <name> for one code repository
npx collab-swarm doctor                  # what is installed, stale, or missing
```

`pull`, `status`, `next`, `repos`, `rules`, `history`, `impact`, `audit`, `reviews`, `run`, `guard`, `upkeep`, `packs`, `steps` and `validate` accept `--json`. `--no-fetch` reads the board without contacting the remote, and `--working-tree` makes `status` and `next` read this checkout's backlog, to check a draft before it merges.

A help flag never runs a command: `npx collab-swarm <command> --help` shows the help and changes nothing. Versions up to 0.9.0 ran the command instead.

## Packs

None is attached by default. A pack is a rule set somebody has already written for a whole stack — concern skills, path-scoped rules, the architecture they assume, and suggested checks — and where one fits a repository, it is the baseline that repository's rule set builds on. [Rule sets and packs](docs/guide/09-rule-sets-and-packs.md) says when to use one, and [docs/PACKS.md](docs/PACKS.md) how to write one; [`examples/pack-example`](examples/pack-example) is a working pack.

## Programmatic use

```js
import { Board, Register, Claims, validateRepository, loadConfig } from 'collab-swarm';

const { config, root } = loadConfig();
const board = Board.build(
  Register.parse(await readFile(config.backlog, 'utf8')),
  new Claims(root, config.git, config.plans).read(),
  config.git.defaultBranch,
);
console.log(board.proposals({ lane: 'Developer 2' }));
```

## Requirements

Node 20.11 or newer, and Git. One runtime dependency (`yaml`).

## Credits

The `tdd`, `codebase-design`, `domain-modeling` and `writing-for-agents` skills build on ideas from Kent Beck, John Ousterhout's *A Philosophy of Software Design*, Michael Feathers' seams, Eric Evans' domain-driven design, and Martin Fowler's refactoring catalogue.

## License

MIT
