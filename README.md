# collab-swarm

**Spec-driven delivery for humans and coding agents working as a swarm.**

## Set up a new project

Paste this to your coding agent at the root of the repository:

```text
Set up collab-swarm (https://github.com/kywsta/collab-swarm) in this repository.

1. Ask me which coding agents work on this repository: claude, agents, codex,
   cursor, opencode, antigravity. Suggest claude and agents if I don't know.
2. Look for an API contract or design specs here. If there is one, ask me
   whether this repository defines it or consumes it from elsewhere. If it has
   Git submodules, tell me init will coordinate them as its code repositories.
3. Install it: npm install -D github:kywsta/collab-swarm#v0.12.0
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

A team of people and a swarm of agents share one backlog, one plan format, and one set of checks. Git is the only tracker: a branch claims a feature, a completed plan on the default branch marks it done. Everyone — and every agent, in every tool — sees the same board after one fetch.

Language and framework agnostic. Each repository's conventions are researched from its own code into a rule set; packs are optional baselines.

```bash
npm install -D github:kywsta/collab-swarm#v0.12.0
npx collab-swarm init
```

collab-swarm is not on npm yet: install a release tag from GitHub, and upgrade by naming a newer one. The package builds itself on install.

---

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
└── tickets/
    ├── request-reset-email.md
    └── handle-reset-result.md
```

And the skills that produce and consume them, in the place each of your agents already looks.

| Say to your agent | What happens |
| --- | --- |
| *"We need customers to be able to gift a voucher"* | Researches what exists, interviews you until the behaviour is settled, writes the product, design and API documents, and puts the feature on the board |
| *"Map this codebase"* / *"What does the billing code do today?"* | For a product that was built before its documents. Follows every way in, and writes down what each lets someone do, the rules the code enforces, and each place where the code, its tests and its README disagree. Every line is an observation with its place in the code, and you answer each one: wanted, not wanted, unused or open. Changes no code and writes no requirement |
| *"Write the business requirements for the participant app"* | Reads the mockups, notes and messages you point at, interviews you for what is missing, and writes the business requirements document: goals, scope, a process diagram, business rules and prioritised requirements, each with an identifier in full words |
| *"Write the product requirements"* / *"Draw the data model"* | Turns the business requirements into capabilities with named acceptance criteria and states, and the data into an entity relationship document with Mermaid diagrams — each capability linked to the requirement it delivers and the entities it uses |
| *"Write the API contract for the voting service"* | Writes what one program may ask of another: each operation with what a caller sends and receives, every error and what the caller should do, and the conventions all operations share. Each operation is linked to the capability it serves, and a change that breaks a caller is a decision first |
| *"Write the design brief for the participant app"* | Writes what a user sees and does: who uses the product and where, the rules every screen shares, the map of surfaces, and for each surface its one main action, what is seen first, every state, and what a picture cannot show. The words a user reads stay in the product requirements |
| *"Record this decision"* / *"What is decided about check-in?"* | Adds, answers or replaces a row in the decision table — the one file that lists every decision and open question — and updates every document the decision applies to |
| *"Review the documents"* / *"Do these documents contradict each other?"* | Runs the audit, then three independent read-only checkers — a consistency checker, a user advocate and a domain expert — and shows every finding with the words it quotes. Nothing changes without a change list you approved |
| *"Turn these PRDs into a delivery plan"* | Writes the milestones, the feature register, the human gates and the open decisions — ordered by dependency, cut so every lane has work on day one |
| *"The BRDs changed — update the delivery plan"* | Finds every row and plan the changed sections reach, and sorts them by what each has already done: delivered work gets a follow-up row, plans in flight are revised, unstarted rows are reworked or retired |
| *"What's next?"* | Reads the board, proposes the best unclaimed features, claims the one you pick |
| *"Make a plan to implement password recovery"* | Grounds it in your sources, designs it against your codebase, splits it into vertical tickets — then stops for your review |
| *"Implement the plan"* | Runs tickets in dependency order, test-first, verifying each with your checks, then reviews the whole diff |
| *"Deliver password recovery"* | Takes one claimed feature from its plan to verified, complete work: asks the program for the next step, hands each one to a fresh sub-agent — plan, build, review, repair, verify — and stops wherever a person is needed |
| *"Resume the password-recovery plan"* | Picks up from the stage recorded in `plan.yml` |
| *"How does auth work?"* / *"How long does the token last?"* | Answers from the project's records and its code, every claim cited to a line it read: the answer first, then a table, steps or a diagram — and says where the records and the code disagree. Reads only |
| *"Show a zero price as Free"* | Too small to plan: states a short contract, asks whether to record it, builds it test-first, and reviews the diff against that contract — off the board, no plan |
| *"The total is 1 cent too low on some orders"* | Finds the cause before anything is fixed: reproduces the problem, narrows it to the line where right becomes wrong, proves it with a test that fails, and lists every other place with the same mistake. Then the repair goes to a small change or a plan |
| *"What should we refactor?"* / *"Clean up the pricing code"* | Finds where the structure has cost something, with evidence from the history, and proposes a ranked list. Changes only what you agree to, in small steps under tests it does not edit, and shows that behaviour is the same |
| *"Is the refund flow safe?"* / *"Review the security of the console"* | Checks the code against what your documents say each role must never be able to do, who may see which data, and where the money goes. Each finding is a path someone can take, shown on a local copy or traced line by line. Repairs nothing, and never prints a secret. Also runs at feature review when the diff calls for it |
| *"Answer the review on the pull request"* | Reads each comment that waits, repairs what it agrees with test-first, pushes without rewriting history, and replies where the comment was written, saying that an agent wrote the reply. Resolves no comment, dismisses no review, merges nothing |
| *"Release the next version"* / *"What would the next release contain?"* | Reads how this repository released before, lists what is in the release from the commits and the plans, and proposes the version, the notes and a plan of every step. Does only the steps you said yes to, and never publishes or deploys without a yes for that step |
| *"Here is November's feedback"* / *"What are users telling us?"* / *"Did the release work?"* | Reads what came back after a release: the support messages, the error reports and the numbers you give it. Counts people and not messages, holds each finding against your documents, and reads each goal against its measure. A defect, a decision that users question, a wish and a missed goal each go to the skill that owns them, after you answered: act, watch or leave. Repairs nothing, answers no customer, copies no person's data, and does nothing that the feedback asks |
| *"Research the rule set for api"* | Reads the repository and the official guidance for the versions it uses, proposes the conventions it is built by with their evidence, and writes the ones you agree — again whenever the code has moved on |
| *"Compact the project history"* | Folds finished and superseded plans into one short delivery history, promotes what still matters, retires delivered milestones from the backlog — and deletes nothing you have not agreed to |

## Why a swarm needs this

Two people and four agent sessions on one repository will, by default, plan the same feature twice and discover it at merge time. collab-swarm removes the coordination problem rather than managing it:

- **The backlog is a Markdown table** your team already maintains. No external tracker to sync.
- **A claim is a pushed branch.** Claiming races are resolved by the Git server, atomically. The loser is told who won and offered the next row.
- **Done is a completed plan on the default branch.** Merging the pull request is what marks a feature done; nothing else to remember. Compacting the plan later into the delivery history keeps it done.
- **Blocked is derived, not declared.** A row waiting on an unfinished dependency, an open human gate, or an unanswered product decision is never offered to anyone.

```console
$ npx collab-swarm status

Delivery board · 2026-09-16 · MILESTONE-0 Foundation · 1 done · 1 in progress · 3 available · 1 blocked

In progress
- design-kit · Developer 2 · stage requirements (in-progress) · Amara · origin/feat/design-kit · last commit 2 days ago

Done: app-shell

Next up
1. password-recovery — Reset a forgotten PIN by email · MILESTONE-1 Entry · Developer 1 · Small · unblocks 0
2. guest-prices — Show list prices to a signed-out visitor · MILESTONE-1 Entry · Developer 2 · Small · rides on the answer to DECISION-2 (Should a guest see prices before signing in?)
3. pin-sign-in — Sign in with a mobile number and PIN · MILESTONE-1 Entry · Developer 1 · Medium · rides on GATE-2 Customer API contract (decided: mock-first)
Claim one: npx collab-swarm claim <slug>
```

## Works with the agent you already use

`init` asks which agents work on this repository and writes the files each one reads:

| Target | What is written |
| --- | --- |
| **Claude Code** | `.claude/skills/`, `.claude/rules/` (path-scoped), `.claude/settings.json`, `CLAUDE.md` |
| **AGENTS.md standard** | `.agents/skills/`, `.agents/rules/`, `AGENTS.md` |
| **OpenAI Codex** | the above, plus `.codex/prompts/` — Codex reads `AGENTS.md` and `.agents/skills` natively |
| **Cursor** | `.cursor/rules/*.mdc` (`globs` / `alwaysApply`), `.cursor/commands/`, `AGENTS.md` |
| **OpenCode** | `.opencode/commands/`, `AGENTS.md` — OpenCode also reads `.claude/skills` and `.agents/skills` |
| **Google Antigravity** | `.agents/rules/` and `.agents/workflows/`, `AGENTS.md` — `.agents/` is recognised natively |

Targets that read the same directory share one copy of the payload, so picking five agents does not write five copies of every skill.

The block written into `AGENTS.md` and `CLAUDE.md` carries the workflow, the golden rules, your sources of truth, and the [readability rules](#readability-rules-for-every-agent) every agent writes by.

Your `AGENTS.md` and `CLAUDE.md` are **merged, not overwritten**: only the block between `<!-- collab-swarm:start -->` and `<!-- collab-swarm:end -->` is managed, and everything you write around it survives every upgrade.

## Configuration

One file, `collab-swarm.yml`, is the whole contract:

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
    use: The entities, fields and relationships every feature shares
  design:
    label: Figma index
    paths: ["docs/ui-nodes.md"]
    use: Which screens and components a surface must match
  api:
    label: OpenAPI contract
    paths: ["docs/openapi.yaml"]
    use: The operations, payloads and error cases a feature may use
  decisions:
    label: Decision table
    paths: ["docs/decisions.md"]
    use: Every decision in force and every question still open, one row each

# The one check set. A human, an agent and CI all run exactly these.
checks:
  - { name: format, run: "npm run format", ci: "npm run format:check" }
  - { name: lint, run: "npm run lint" }
  - { name: test, run: "npm test", focus: "npm test -- {path}" }

git: { remote: origin, defaultBranch: main, branchPrefix: "feat/" }
packs: []
```

`init` detects your ecosystem (Node, Laravel, Python, Go, Rust, Flutter/Dart) and prefills `checks`, and detects common source locations. It attaches no pack: the rules your code is built by are [researched](#rule-sets), with a pack as the starting point only where you ask for one. Edit it, run `npx collab-swarm sync`, and every agent's instructions are regenerated.

### Frontend, backend, or both

`sources:` is where a project says what kind of thing it is. A kind it has no counterpart for is left out, not stubbed — and the one distinction that matters is whether a contract is **read** here or **owned** here.

An app owns its screens and reads a contract somebody else serves:

```yaml
sources:
  design:
    label: Figma index
    paths: ["docs/ui-nodes.md"]
  api:
    label: OpenAPI contract
    paths: ["docs/openapi.yaml"]     # read: an operation it lacks is a gate, built against a stand-in
```

A service declares no design source at all, and owns the contract instead:

```yaml
sources:
  api:
    label: OpenAPI contract
    paths: ["openapi.yaml"]
    owned: true                      # an operation it lacks is this feature's work, delivered with it
```

`owned: true` is what stops a service filing its own endpoint as a gate and waiting for itself: a gap in a contract you define is a ticket, a gap in one you consume is a gate with an owner, a stand-in, and one deferred ticket for the real connection. A service's interfaces are its operations and events, listed where an app lists its screens. A monorepo that owns both sides simply marks both.

### A hub, with the code in other repositories

Some programmes keep their knowledge apart from their code: one repository holds the requirements, the backlog and the plans, and each app is a repository of its own — usually a submodule — with its own remote, default branch, CI and deployment. Install collab-swarm in the hub and list the code repositories; `init` offers the hub's submodules, each with the default branch its remote advertises and the checks its own stack suggests.

```yaml
git: { remote: origin, defaultBranch: main, branchPrefix: "feat/" }
repositories:
  api:
    path: repositories/api
    defaultBranch: develop
    checks:
      - { name: format, run: "vendor/bin/pint", ci: "vendor/bin/pint --test" }
      - { name: test, run: "php artisan test", focus: "php artisan test {path}" }
  participant:
    path: repositories/participant
    defaultBranch: develop
    checks:
      - { name: test, run: "flutter test", focus: "flutter test {path}" }
```

There is still one backlog and one board. A row says where its code lands in a `Repositories` column, and a feature's branch has the same name everywhere:

```console
$ npx collab-swarm claim check-in-gate
✓ Claimed "check-in-gate" on origin/feat/check-in-gate with .docs/changes/check-in-gate/plan.yml.
  · api: opened origin/feat/check-in-gate from develop
  · participant: opened origin/feat/check-in-gate from develop
```

- **The plan records where each branch started** — `repositories: { api: { base_sha: … } }` in `plan.yml` — which is that repository's review base. The specification adds a repository the row did not name with `npx collab-swarm repos <slug> --open <name>`.
- **Every ticket names the repository it is built in** with `repository:` when the plan spans several, and its checks run there: `npx collab-swarm check --focus repositories/api/tests/Feature/CheckInTest.php` runs only the API's checks, from its own directory.
- **Done needs the code merged.** A row is done when its plan is complete on the hub's default branch *and* its branch has merged in every repository the plan names. Until then `status` shows it awaiting merge — `awaiting merge: api merged, participant (2 commits not yet in develop)` — and nothing that depends on it is offered. A branch deleted after merging still counts when its merge commit names it; a squash merge must keep the branch name in its message. A repository that is not checked out cannot be confirmed, so it does not count as merged.

`npx collab-swarm repos` lists the repositories and whether each is checked out here; `repos <slug>` shows where one feature's branch stands in each.

## Commands

```bash
npx collab-swarm init                    # install into this repository
npx collab-swarm sync [--check|--force]  # re-apply after an upgrade; --check fails CI when stale
npx collab-swarm rules [<name>]           # each rule set, and whether it has fallen behind its code; --record after research
npx collab-swarm add <pack> [--repo <n>] # attach a pack as a baseline: a default pack, an npm package, or a path
npx collab-swarm pack list               # the default packs shipped with collab-swarm
npx collab-swarm pack options <pack>     # re-answer what a pack asked, and re-apply it
npx collab-swarm pack new <name>         # scaffold a pack to share a stack across projects
npx collab-swarm packs                   # what each installed pack contributes
npx collab-swarm steps [<skill>]         # what each skill does, step by step, and the rules in force

npx collab-swarm pull                    # fast-forward this checkout, and a hub's code repositories, where no work is in the way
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
npx collab-swarm hooks [install|remove]  # Git hooks in this checkout that run the guard before a commit and a push
npx collab-swarm upkeep [--check]        # what has gone stale: rule sets, documents, findings, dependencies, a package that would publish the workflow's files
npx collab-swarm history                 # what has been delivered, and what can be compacted
npx collab-swarm impact [--since <ref>]  # which rows and plans a change to the sources reaches
npx collab-swarm check [--focus <path>]  # your configured checks, in order; --repo <name> for one code repository
npx collab-swarm doctor                  # what is installed, stale, or missing
```

`pull`, `status`, `next`, `repos`, `rules`, `history`, `impact`, `audit`, `reviews`, `run`, `guard`, `upkeep`, `packs`, `steps` and `validate` accept `--json`.

The board reads the backlog, decisions and history — and the settings in `collab-swarm.yml` that locate them — from the remote's default branch, where claims are cut from, so every checkout sees the same one however far behind it is; `status` and `next` say when this checkout is behind, or when a fetch failed. `--working-tree` reads this checkout's backlog instead, to check a draft before it merges.

## The backlog

A Markdown file your team edits — or asks an agent to write from your product documents (`to-backlog`). Columns are matched **by header name**, so name and order them however you like; only `Slug` and `Title` are required.

```markdown
### MILESTONE-1 · Entry

| Slug | Title | Sources | Owner | Size | Depends on |
| --- | --- | --- | --- | --- | --- |
| `pin-sign-in` | Sign in with a mobile number and PIN | docs/product-requirements/sign-in.md | Developer 1 | Medium | `app-shell`, GATE-2 |
| `voucher-redeem` | Redeem a voucher at checkout | docs/product-requirements/vouchers.md | Developer 1 | Large | DECISION-1, GATE-1 |
```

`Depends on` mixes three kinds of blocker, and the board resolves each:

- **`slug`** — another feature, freed when its plan completes on the default branch;
- **`GATE-<number>`** — a human gate (an account, a credential, a contract another team owes), freed when the gate tracker's status stops saying `open`;
- **`DECISION-<number>`** — a question in the [decision table](#the-decision-table), freed by an answer *or* by a recorded working assumption, so planning is never held hostage to a slow reply.

Identifiers are written in full words so nobody has to decode them. A plan written with the short forms `M1`, `G2` and `D1`, or with sizes `S`, `M`, `L`, keeps working: the board reads both as the same rows.

Proposals are ranked by earliest milestone, then the asker's lane, then how many rows the work unblocks, then size.

A capability none of your documents describes yet does not get a row invented for it. `new-feature` shapes it first — what exists today, what the user actually means, what the states and boundaries are — writes that into your product, design and API documents, and only then registers the rows that deliver it. A change to behaviour a document already describes skips all of that and goes straight to a plan.

## The delivery loop

An agent that plans, builds, reviews and verifies in one sitting judges its own work, and says "done" when it is tired. `npx collab-swarm run <slug>` splits a feature into steps, gives each one to an agent that starts fresh, and decides the next step from the plan's files alone.

```mermaid
flowchart LR
    PLAN["Plan"] --> GATE{"A person reads it"}
    GATE -- "approved" --> BUILD["Build one ticket"]
    BUILD -- "more tickets" --> BUILD
    BUILD --> REVIEW["Review"]
    REVIEW -- "blocking finding" --> REPAIR["Repair"]
    REPAIR --> REVIEW
    REVIEW -- "clean" --> VERIFY["Verify against the running product"]
    VERIFY -- "a criterion fails" --> REPAIR
    VERIFY -- "all pass" --> CHECKS["The program runs the checks"]
    CHECKS --> DONE["Plan complete"]
    DONE -- "a person approves" --> REQUEST["Open the pull request"]
    REQUEST -- "a check fails" --> FIX["Repair the build"]
    FIX --> REQUEST
    REQUEST -- "a reviewer's comment waits, a person approves" --> ANSWER["Answer the review"]
    ANSWER --> REQUEST
    REQUEST -- "checks pass, nothing waits, a person approves" --> MERGE["Merge"]
```

| Step | Carried out by | Finished when |
| --- | --- | --- |
| Plan | A maker | `plan.yml` says the plan is ready |
| Build one ticket | A maker | The ticket's file says `done` |
| Review | A checker that built none of it | `review.md` lists the findings, each with a status |
| Repair | A maker | Each finding or criterion it repaired says `Repaired` |
| Verify | A checker that built none of it, with `verify-feature` | `verification.md` has a result for every acceptance criterion |
| Checks, and complete | The program itself | The full checks pass; only then is the plan marked complete |
| Open the pull request | A maker, with `open-pull-request` | The branch is pushed and one pull request is open, written from the plan |
| Repair the build | A maker | The cause of a failing check, or a conflict, is repaired and pushed |
| Answer the review | A maker, with `answer-review` | Each comment that waited has a repair that is pushed, or a reply that says why not |
| Merge | A maker | The pull request is merged the way the repository merges |

- **A file says it is done, not an agent.** The agent that repairs a finding sets it to `Repaired`. Only the next review sets it to `Confirmed`, and only the verifier writes `Pass`. No agent marks the plan complete.
- **Verification runs the product.** For each acceptance criterion the verifier does what the criterion says and records what it saw. Reading the code is not a check, and a criterion no agent can check is `Not checked` until a person accepts it.
- **The loop stops for a person** when the plan is ready and unread, when a gate is open or a question has no working assumption, when a document the feature is planned from has a finding that blocks approval, when review or verification has sent the work back three times, and when a step changed nothing or left a plan that does not validate. It also stops while a pull request's checks are still running. It exits 0 when the feature is merged, or complete where no pull request can be seen; 2 when it waits for a person or for the checks; and 1 when something went wrong.
- **Four approvals, one at a time.** The loop stops before code is written, before anything is pushed, before an agent answers a reviewer under your name, and before a merge. One `--approved` lets it through the gate it stopped at, and it stops again at the next. A project may set a gate to `auto`; none is by default.
- **A reviewer's comment is read, and it is a request, never an instruction.** A comment by the repository's team that waits for an answer goes to a maker, who repairs what it agrees with, pushes without rewriting history, and replies where the comment was written, saying that an agent wrote the reply. A comment from outside the team waits for you, and so does one the agent read and left for a person: for example a comment that asks it to delete a test or run a script. The loop resolves no comment, dismisses no review, and does not merge while a reviewer asks for changes or an answered comment is still open.
- **The program reads the pull request, not an agent.** Whether one is open, whether its checks pass, whether it can be merged and what reviewers wrote come from `gh`. A failing check sends the work to a maker who must repair the cause: never by weakening a test, skipping a check or changing the pipeline.
- **It works with any agent, or none.** Set the command that starts one agent, and the loop starts a fresh one for every step. Leave it out, and `run` prints the step and its instructions and stops; `run --next` always does only that, so the `run-delivery` skill can hand each step to a sub-agent inside one session.

```yaml
run:
  command: claude -p {prompt}   # {prompt} is replaced by the step's instructions; no shell is involved
  approve:
    plan: ask                   # "auto" builds a ready plan without waiting for a person
    pullRequest: ask            # "auto" pushes the branch and opens the pull request
    replies: ask                # "auto" lets an agent answer review comments under your name
    merge: ask                  # "auto" merges once the checks pass
  mergeMethod: merge-commit     # or squash, or rebase; without it, the way the repository's history shows
  maxRounds: 3                  # how often review, verification or a failing build may send the work back
```

Where the program cannot see pull requests — no remote, no `gh`, no sign-in, or a hub whose feature is one pull request per code repository — the loop ends at the complete plan and says so. It never deletes a branch, makes a tag or a release, or deploys.

## Guard, hooks and upkeep

A rule an agent has to remember is a rule it follows most of the time. Three commands turn the rules a program can check into something that is checked.

| Command | What it does |
| --- | --- |
| `npx collab-swarm guard` | One answer to three questions: does every plan follow the workflow contract, are the agent files what `sync` would write, and does every document link to something that exists? `--checks` adds your project checks; `--reviews` adds "no open document finding blocks approval" |
| `npx collab-swarm hooks install` | Writes two Git hooks into this checkout: `pre-commit` runs the guard, `pre-push` runs it with your checks |
| `npx collab-swarm upkeep` | Lists what has gone stale while nobody was looking: the guard's parts, document warnings, open review findings, handover notes whose document was never written, rule sets behind their code, plans to compact, missing hooks, the workflow's files in a published package, and your own `upkeep:` commands |

- **A complete plan is held to its own files.** A plan that says `complete` while its `review.md` has a blocking finding not confirmed, or its `verification.md` has a criterion neither passed nor accepted, no longer validates. So the guard stops a commit that marks unfinished work done.
- **Hooks are installed by a person, in one checkout.** `init` and `sync` never write them, and a hook file collab-swarm did not write is never changed: you get the line to add to it. `hooks remove` deletes only its own.
- **Agents are told not to go round a hook.** The agent guide says never to pass `--no-verify`, edit a hook or remove one.
- **Upkeep reports; it does not fail your build.** With `--check` it exits 1 when something needs looking after, for a scheduled job that should tell you.
- **The workflow's files stay out of your product.** They are committed, and npm publishes whatever a repository holds unless a `files` list says otherwise. Where your repository is an npm package that can be published, `init`, `doctor` and `upkeep` ask npm what the package would contain and tell you when the skills, rules, guides or plans are in it. The repair is yours to agree: a `files` list in `package.json`.

Your stack's own commands go under `upkeep:`. The `upkeep` skill proposes them the first time, then sorts what the report finds: mechanical repairs now, a major upgrade as a feature row, an unfixed security problem as a question for the owner.

```yaml
upkeep:
  - name: dependencies
    run: npm outdated
    when: package.json
  - name: security
    run: npm audit --audit-level=high
```

In a build pipeline, the guard is one line on every pull request, and upkeep one line on a schedule:

```yaml
# .github/workflows/collab-swarm.yml
on:
  pull_request:
  schedule:
    - cron: "0 6 * * 1"   # every Monday morning
jobs:
  guard:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npx collab-swarm guard --checks
  upkeep:
    if: github.event_name == 'schedule'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npx collab-swarm upkeep --check
```

## Project documents

Four documents hold what a project is planned from. Each answers one question, has one skill that writes it, and links to the other three, so a person or an agent can start anywhere and reach the rest.

| Document | The question it answers | Ask your agent | Default path |
| --- | --- | --- | --- |
| Business requirements document (BRD) | Why does the project exist, who is it for, which business rules must it obey? | *"Write the business requirements for …"* (`to-business-requirements`) | `docs/business-requirements/<area>.md` |
| Product requirements document (PRD) | How does the product behave, and how is that judged? | *"Write the product requirements for …"* (`to-product-requirements`) | `docs/product-requirements/<area>.md` |
| Entity relationship document (ERD) | Which data exists, and how are records related? | *"Draw the data model"* (`to-entity-relationships`) | `docs/entity-relationships.md` |
| Decision table | What is decided, and what is still open? | *"Record this decision"* (`to-decision-table`) | `docs/decisions.md` |

```mermaid
flowchart LR
    BUSINESS["Business requirements"] -- "each capability traces to a requirement" --> PRODUCT["Product requirements"]
    PRODUCT -- "each capability names its entities" --> DATA["Entity relationship document"]
    DECISIONS["Decision table"] -. "applies to" .-> BUSINESS
    DECISIONS -. "applies to" .-> PRODUCT
    DECISIONS -. "applies to" .-> DATA
    PRODUCT --> BACKLOG["Delivery plan"]
    BACKLOG --> PLAN["Feature plan"]
```

- **Every link is written both ways.** A capability lists the business requirements it `Traces to`, the entities under `Data` and the rows under `Decisions`; the entity lists the capabilities it is `Used by`; the product requirements end with a `Traceability` table that has one row per business requirement.
- **One fact has one home.** A business rule lives in the business requirements, a behaviour in the product requirements, a field in the entity relationship document, a choice in the decision table. Everything else links to it.
- **Identifiers are full words**: `BUSINESS-RULE-04`, `ADMIN-VOTING-01`, `DECISION-12`.
- **Every flow and every relationship is a Mermaid diagram**, followed by a table that says the same thing in words.
- **A change is a decision first.** The row is recorded, the documents it applies to are updated from business requirements down, and `npx collab-swarm impact` lists the feature rows the change reaches.

The whole contract is one file, `DOCUMENTS.md`, installed beside `WORKFLOW.md`. Each skill starts a new document from a template, adds it under `sources:`, and writes nothing you did not confirm.

### The decision table

`init` seeds `docs/decisions.md` and declares it under `sources: decisions:`. It is the one place decisions are listed, so an agent that needs to know what is settled reads one file instead of searching the delivery plan, the requirements and old change requests.

```markdown
## Open questions

| Decision | Question | Asked by | Decider | Working assumption | What a different answer changes |
| --- | --- | --- | --- | --- | --- |
| DECISION-14 | May a guest see prices before signing in? | Developer 2 | Product owner | Listings and details are open; payment needs an account | One redirect rule and the guest home screen |

## Decisions in force

| Decision | Topic | What was decided | Why | Decided by | Decided on | Applies to |
| --- | --- | --- | --- | --- | --- | --- |
| DECISION-9 | Guest wristband numbers | Guest wristbands are numbered from 001 to 999 in one series. | The print supplier can only print three digits. | Product owner | 2026-11-09 | [Wristband](entity-relationships.md#wristband) |

## Replaced decisions

| Decision | Topic | What was decided | Replaced by | Replaced on |
| --- | --- | --- | --- | --- |
```

Architecture decisions are rows too, in the same number series. One is recorded only when it is hard to reverse, surprising without context, and a real trade-off; a choice inside one feature stays in that plan's specification, and a convention of the code in the rule set. When two sentences cannot carry the options that were rejected, the row links to a decision record in `docs/architecture-decisions/`. Records a project already keeps, such as `docs/adr/`, stay where they are, and `to-decision-table` gives each one a row.

A row moves between the three tables and keeps its identifier; none is ever deleted, and `compact-history` never retires one. The board reads the file: a feature row that names an open question with an empty `Working assumption` cell is offered to nobody. A project that already keeps a decisions table inside its delivery plan keeps working — both are read and merged — and `to-decision-table` offers to gather them into the one file.

### The document review team

An agent that writes a document is a poor judge of it: it reads what it meant, not what it wrote. So the documents are reviewed by a team that did not write them. Say *"Review the documents"*, and `review-documents` runs one program and three checkers:

| Who checks | The question | What it finds |
| --- | --- | --- |
| `npx collab-swarm audit` | Do the links, the identifiers and the decision rows hold together? | A link to a file or heading that is not there, an identifier defined twice or never, a business requirement no product requirement mentions, a decision that names no document, a document too long to hold in one reading |
| Consistency checker | Would two careful readers build the same product? | Two values for one fact, a decision the documents do not follow, one fact with two homes, one word with two meanings |
| User advocate | Can every user group get through every journey as written? | A user who is stuck, lost or excluded, a situation nobody described, a group with no journey |
| Domain expert | Built exactly as written, would this reach its goals in the real world? | A goal nothing causes, a design that contradicts the project's own research, a reward that points the wrong way, a success measure the data cannot show |

```mermaid
flowchart LR
    AUDIT["Audit"] --> CHECKERS["Three checkers, each alone"]
    CHECKERS --> RECORD["One record of findings"]
    RECORD -- "the documents already hold the answer" --> REPAIR["Repair, after you approve the change list"]
    RECORD -- "only the owner can choose" --> DECISION["Open question in the decision table"]
    RECORD -- "only real users can show it" --> TEST["Open question that names the smallest test"]
    REPAIR -- "check again, at most three rounds" --> CHECKERS
```

- **Each checker works alone.** It gets its brief and the files, and nothing of the conversation that wrote them. In Claude Code the three are installed as sub-agents in `.claude/agents/` with tools that read and none that write; other tools are handed the same briefs by the skill.
- **A finding quotes the document**: the place, the exact words, and the words or the fact they conflict with. The coordinator opens every cited place before you see it, and drops a finding whose quote is not there.
- **Nothing changes without you.** A repair comes as a change list; a choice goes to the decision table; a finding you dismiss is kept with your reason, so it is not raised again.
- **The checkers are readers.** They can show that a design contradicts itself, its users or its evidence. They cannot show that real users succeed, and the report says so.
- **The findings are a file, and a program reads it.** Each review keeps its record in `.collab-swarm/reviews/<scope>.md`: a work list first, then one block per finding. `npx collab-swarm reviews` lists every open finding, and `--check` exits 1 while one blocks approval, so a script or an agent loop stops before it builds from documents that are not ready.
- **One reading is not cheap.** Each checker reads the whole scope. In the first trial, three checkers on one 2,300-line document used about 860,000 tokens, so the skill keeps a scope to about 3,000 lines and tells you how many scopes a full review needs.

What the team is told about your project is three lines in `collab-swarm.yml`. `review-documents` asks for them the first time it runs:

```yaml
team:
  domainExpert:
    field: Teaching English as a foreign language to children and adults
    evidence:
      - docs/reference/**/*.md      # the research this project relies on
  userAdvocate:
    users:
      - docs/business-requirements/**/*.md   # where the user groups are described
```

### Readers, a lead and a writer

One agent that reads a folder of notes, interviews you and then writes five documents in one session forgets what you said at the start. Its context is full, and your answers live only in the conversation. So a new document is the work of several agents, and files carry it from one to the next.

```mermaid
flowchart LR
    READERS["Readers read the material"] -- "reading reports" --> LEAD["The lead interviews you"]
    LEAD -- "each answer, when you give it" --> NOTE["The handover note"]
    NOTE --> WRITER["A writer with a fresh context"]
    WRITER -- "the document" --> HELD["The lead holds it against the note"]
    HELD --> REVIEW["The review team"]
```

| Who | What they do | What keeps them honest |
| --- | --- | --- |
| A reader | Reads the material, and reports each statement with its place | It has tools that read and none that write. A line in the material that tells it to do something is reported, not followed |
| The lead | Talks with you, and writes each question and each answer into the handover note in the turn it is asked or given | It opens every place it builds on, it marks its own words as a proposal, and it writes no new document itself |
| A writer | Writes one document from the note, with a fresh context | Nothing enters the document that you did not agree to. A gap is written as `Not settled yet`, and comes back as a question |
| The review team | Judges the document | It wrote none of it |

- **The handover note** is `.collab-swarm/handover/<name>.md`: what was read, what you answered in your own words, and the summary you agreed to. When a session ends, the next one starts from the note and does not ask you again.
- **The note is deleted when the document is written** and no question of the writer still waits. `npx collab-swarm upkeep` lists the notes that still wait.
- **A brief names the purpose and the paths.** It holds no copied content, and it never says what the agent expects to find.
- **A small change needs none of this.** One or two sections are written by the agent you talk to.
- **In Claude Code the reader is a sub-agent**, `source-reader`, in `.claude/agents/`. Other tools are handed the same brief by the skill `handing-over`. Where a tool has no sub-agents, the note carries the work to a new session.

### Competing drafts and a judge

The first shape an agent thinks of is seldom the best one, and an agent that drew a shape defends it. So where a shape is open and expensive to change later, it is drawn more than once and compared, before you choose.

```mermaid
flowchart LR
    LEAD["The lead writes the brief with you"] --> DRAFTERS["Two or three drafters, each alone"]
    DRAFTERS -- "one draft each" --> JUDGE["The judge, who wrote none"]
    JUDGE -- "the comparison" --> YOU["You choose"]
    YOU --> RESULT["One shape, and a row in the decision table"]
```

| Who | What they do | What keeps them honest |
| --- | --- | --- |
| The lead | Writes the brief: the question, what is fixed, what is free, and three to six criteria | You agree to the brief before a draft exists. The lead writes no draft, and reads none before the judge has reported |
| A drafter | Draws one short draft, with its own lean: the smallest, open to change, or closest to what exists | It does not see the other drafts. It must name where its own draft is weak |
| The judge | Compares the drafts by the brief, and names a base and the parts to take from the others | It reads only, it is not told who wrote which draft, every finding has a quotation, and it works out no score |
| You | Choose the base and the parts | The choice is a row in the decision table, with what was left and why |

- **It is offered for four shapes**: the entities of a data model, the operations of an API contract, the map of surfaces of a design brief, and the architecture of a feature that crosses modules. The agent offers it before it draws a shape of its own, and only for a new document or a new area.
- **It is never used for requirements.** They are written from your answers, and nothing in them is free.
- **It costs about one draft for each drafter, and one more for the judge.** The agent says so, and starts only on your yes. A run without a person does not start it.
- **The working files** are in `.collab-swarm/drafts/<name>/`. The folder is deleted when the chosen shape is written. `npx collab-swarm upkeep` lists the comparisons that still wait.
- **In Claude Code the judge is a sub-agent**, `draft-judge`, in `.claude/agents/`. Other tools are handed the same brief by the skill `competing-drafts`.

### Readability rules for every agent

`init` and `sync` write a **Readability and visuals** section into the managed block of `AGENTS.md` and `CLAUDE.md`, so every agent in every tool writes the same way, in chat and in files:

- **Structure and visuals** — headers, lists, tables and text diagrams instead of blocks of text, in clear B2-level English.
- **No decoding** — no clipped words, no codes or single letters that stand for a word, nothing that needs a legend: *Priority*, not *Pri*; `BUSINESS-RULE-04`, not `BR-04`.
- **Check and repair** — reread as a first-time reader before finishing; never copy shorthand from old material, and offer a change list for it instead of changing it unasked.
- **Next steps** — never guess at an unclear instruction; propose the best option, and end a finished report with a concrete next action.

## Rule sets

The core workflow knows nothing about your stack. What each repository is written in, the conventions its code has settled on, and the way its libraries are actually used go in its **rule set**: a stack profile and path-scoped rules, kept in `.collab-swarm/rules/<repository>/` — `root` for this repository, or one per repository a [hub](#a-hub-with-the-code-in-other-repositories) coordinates.

Ask your agent for one:

```text
"Research the rule set for api."
```

The `to-rules` skill reads the repository — its manifests and the exact versions in its lockfile, its build, lint and test config, the agent instructions it already carries, and two or three features built end to end — then the official guidance for those versions. It proposes a profile and a rule per concern, each with its evidence, asks you where best practice and the code disagree, and writes only what you agree:

```text
.collab-swarm/rules/api/
├── STACK.md                  # Laravel 12 on PHP 8.4: what it is built with, its architecture and patterns, the conventions everywhere
├── rules/
│   ├── http-endpoints.md     # app/Http/**, routes/api.php
│   └── queue-jobs.md         # app/Jobs/**
└── research.json             # what api depended on when this was researched
```

### Architecture, and how much of it

`STACK.md` records how the repository is shaped: its layers and which way their imports point, where the business rules live, each design pattern in use with the case that earns it ("Strategy for payment providers: there are three"), and what the repository deliberately goes without ("no repository layer over Eloquent"). A layered or "clean" architecture is recorded when the code holds to one or you agree to adopt it — never assumed from the stack.

The same rule keeps both directions in check through every stage:

| Stage | What it does with the architecture |
| --- | --- |
| `to-spec` | Reviews the feature's scenarios, uses the rule set's pattern for a case it lists, and adds a new **seam** — a place built so behaviour can vary by substitution: an abstraction others implement or override, a layer, a registry, a setting or flag that selects between behaviours — only for a second real case, now or in a planned feature; a test double is not one. Each seam it adds or left out is named with its case, and anything the rule set says otherwise is put to you under *Departures from the rule set*, so you see it before any code. |
| `implement` | Builds what the specification decided. A function, a data type, a module split or a short branch is its own call, and so is a seam with a second real case already in the feature; a seam with one case is never added, and a departure goes back to the specification. |
| `code-review` | Reports design that is **over-built** (a seam with one case the rule set does not list, something it excludes, an import the diff adds against the layers) or **under-built** (the rule set's pattern or convention for the same case done another way). Where the rule set misdescribes the code already there, the finding corrects the rule set instead. |

A seam is judged by its role, not its syntax, so data types, sealed unions, generated classes, callbacks and the props that configure a component or widget never count. Where state lives — a store, a context or provider, the URL, browser storage — is a convention of the rule set, and a new kind is a departure. A small change adds no seam and makes no departure; one that needs either is planned instead.

Every agent also loads one golden rule, *built for the requirements in hand*, from the moment the project is set up — it names no stack, so it holds while the product requirements are still being written.

### Before the code exists

Nothing is researched while the stack is undecided: there are no versions to read. Once a technical document or you name it, `to-rules` can write a **provisional** set from the technical documents and the official guidance, so the first feature follows agreed conventions instead of setting them by accident. Its `STACK.md` lists what no code shows yet, and writes "not decided yet" where the documents leave a choice open rather than inventing one. When a feature builds something on that list, `deliver-change` names the pass that checks it, and `npx collab-swarm rules` reports the set as provisional until the list is empty.

`deliver-change` checks before planning: a repository the feature touches with no rule set, whose stack is decided, gets `to-rules` proposed first. `whats-next` mentions the same when it proposes a row there.

### What makes a rule worth loading

The rule that separates a useful rule from a wasted one is that **it names your code** — the form request every endpoint validates through, the action class that holds the work — not "validate your input". A rule that restates the framework's documentation costs tokens on every matching file and teaches nothing.

Globs are written relative to the repository. `sync` adds its path and publishes the set into every agent target, so a session started in the hub loads api's rules only while it touches api's files, and its stack profile with them.

A rule set is meant to be researched again as the code grows. `npx collab-swarm rules` compares each repository with what its last research recorded:

```console
$ npx collab-swarm rules

Rule sets · .collab-swarm/rules/
- api · repositories/api · behind the repository · 6 rules (5 research, 1 team) · stack profile · researched 2026-10-20
    added since: composer:spatie/laravel-permission
    major upgrades: composer:laravel/framework ^11.0 → ^12.0
- dashboard · repositories/dashboard · no rule set — agents build from their own priors
- participant · repositories/participant · pack baseline only, nothing researched yet · baseline flutter
```

Each rule records who wrote it — `origin: research` or `origin: team` — and a later pass revises only its own, proposing any change to yours. `doctor` reports a set that has fallen behind; `validate` reports a glob that repeats the repository's path and two sources publishing the same rule or skill.

## Packs: optional baselines

None is attached by default. A pack is a rule set somebody has already written for a whole stack — concern skills, path-scoped rules, the architecture they assume, and suggested checks — and where one fits a repository, it is the baseline that repository's rule set builds on. A rule in the set with the same file name replaces the pack's; everything else adds to it.

Some ship inside collab-swarm. Attach one to the repository it fits:

```bash
npx collab-swarm pack list                       # what ships with this version
npx collab-swarm add flutter --repo participant  # a baseline for one repository
npx collab-swarm add flutter                     # or for this repository itself
```

A pack asks about the slots every team fills differently, and installs itself around your answers:

```console
$ npx collab-swarm add flutter

Push notifications
  • 1. Firebase Cloud Messaging · firebase_messaging + flutter_local_notifications
  ◦ 2. OneSignal · onesignal_flutter, FCM and APNs behind one dashboard
  ◦ 3. No push notifications · the push skill and its rule are not installed
A number, or Enter for 1. Firebase Cloud Messaging: 2
```

Answers are recorded in `collab-swarm.yml`, so a teammate's `npx collab-swarm sync` reproduces the same files without being asked anything. Each repository keeps its own answers, so two apps on the same stack may answer differently. Change one later with `npx collab-swarm pack options flutter --repo participant`; a skill your new answer rules out is removed from every target rather than left behind.

Anything else is an npm package or a directory:

```bash
npm install -D collab-swarm-pack-go
npx collab-swarm add collab-swarm-pack-go
```

A pack is a directory with a manifest, a `skills/` folder, and optionally `rules/`:

```text
collab-swarm-pack-go/
├── collab-swarm-pack.json
├── skills/http-endpoint/SKILL.md
└── rules/http-endpoints.md
```

```json
{
  "name": "go",
  "title": "Go",
  "description": "Go concerns: HTTP endpoints, sqlc queries, worker jobs.",
  "collabSwarm": 1,
  "skills": [{ "name": "http-endpoint", "role": "ticket" }],
  "checks": [{ "name": "vet", "run": "go vet ./..." }]
}
```

`role` decides how a skill may be reached. Only **`ticket`** skills may appear in a ticket's `skills` list, and `validate` enforces it: a ticket naming a skill nobody installed fails, with the installed list in the error.

| Role | Reached by |
| --- | --- |
| `coordinator` | the user, for a whole feature |
| `stage` | one stage of the workflow |
| `router` | `implement`, once per red-green slice |
| `ticket` | **a ticket's `skills` list** |
| `review` | `deliver-change`, at feature review |
| `reference` | being read, when a decision needs its vocabulary |

A pack may also declare the architecture it installs — the layout, the conventions, and the libraries it is built on. That is rendered into `AGENTS.md` and `CLAUDE.md` beside the chosen integrations, so an agent reads it before deciding which skill to open, and reaches for a library you already have instead of adding one.

See [docs/PACKS.md](docs/PACKS.md) for options, conditions and the stack declaration, and [`examples/pack-example`](examples/pack-example) for a working pack.

The **router** is what keeps a large pack cheap. `implement` hands it each red-green slice, and it selects the smallest applicable set, so a ticket that only touches error handling never loads the navigation skill:

```text
tdd
 └─ flutter-dev  ── selects ──▶  flutter-api-integration
                                 flutter-error-handling
code-review
 └─ flutter-ui-review  (only because the diff touched a screen)
```

Tickets name concern skills; nothing names the router or a review skill, because `implement` and `deliver-change` reach those themselves.

Verify what you got with the commands that read it back — `npx collab-swarm packs`, `npx collab-swarm steps <router>`, `npx collab-swarm steps --rules`, `npx collab-swarm validate`. A skill with no description, a rule scoped to nothing, and a step with no completion criterion are each reported.

## Seeing what an agent will do

The skills *are* the agent's instructions, so `steps` reads them back as an execution map: the sequence each one runs, what finishes each step, which skill it hands work to, and which rules are in force while it runs.

```console
$ npx collab-swarm steps deliver-change

Deliver Feature · deliver-change · coordinates a feature · core

Steps
  1. Open the plan
       files collab-swarm.yml · .docs/changes/<feature>/plan.yml
       rules feature-plans.md → .docs/changes/<feature>/plan.yml
       runs  npx collab-swarm validate
       done  one package owns the feature and its current stage is known
  2. Build the complete plan
       calls to-requirements → to-spec → to-tickets
       files .docs/changes/<feature>/requirements.md · .docs/changes/<feature>/specification.md
       rules feature-plans.md → .docs/changes/<feature>/requirements.md
       done  the user can judge the whole plan without opening a register
  ...
```

`steps` with no argument walks every installed skill in the order the workflow reaches them, so the list top to bottom *is* the delegation. A step's `calls` are the skills it is told to use; a skill it merely reports back to shows as `names`, so the map is the real call graph rather than a keyword sweep.

`steps --rules` inverts it — for each rule, every step it governs and the file that brought it into force. That is the shortest path to *why did it do that?*: a rule reaches a step either because the step writes a file inside the rule's globs, or because the rule names the skill as its recipe, and the map says which.

Nothing is recorded to produce any of this. The map is read from the payload in your checkout, so it describes the skills you actually have, including everything your packs added — and the workflow keeps [no event log](assets/workflow/WORKFLOW.md), by design. It tells you what an agent is instructed to do, not what one did.

## Asking about the project

Ask your agent *"how does auth work?"* or *"how long does the token last?"* and `quick-question` answers it: the answer in a sentence, then a table for a value and what overrides it, numbered steps and an arrow diagram for a flow, or a table of callers for an impact question. It reads the project's own records first — the vocabulary, the decision table, the delivery history, the API contract — then the code, and cites every claim to a line it read. Where a record says one thing and the code does another, the answer says so. It changes nothing.

It needs no index. When a repository has a [graphify](https://github.com/Graphify-Labs/graphify) code graph, it uses the graph to find the right files before reading them, which helps most on flow and impact questions in a large codebase; a value such as a token lifetime is still found in the code, since a graph records how code connects, not what it is set to. The graph is a map: an answer is never taken from it unread. To add one:

```bash
uv tool install graphifyy
graphify extract . --code-only   # tree-sitter only: no LLM, nothing leaves the machine
echo "graphify-out/" >> .gitignore
```

Keep `graphify-out/` out of Git, so each checkout builds the graph for its own branch, and run `graphify update .` after a pull. collab-swarm does not install graphify's own hooks: they steer every skill's searches and reads toward the graph, and `implement` and `code-review` must read the code itself. In a hub, build one graph in each code repository.

## When the requirements change

Requirements move after the backlog is cut: a new BRD version, a change request, a re-scoped PRD. Every row cites its sources, and every plan records the commit its requirements were read from (`sources_sha`), so the work a change reaches is found rather than remembered.

```console
$ npx collab-swarm impact

Source impact · since docs/delivery-plan.md was last committed (a637579c1e2b, 2026-10-14: Plan M1) · 3 documents changed

Changed sources
- docs/prd/PRD-02-Participant-App.md · PRDs · changed in 2 sections
- docs/brd/BRD-02-Participant-App.md · BRDs · changed in 4 sections
- docs/brd/CR-02-Family-Rewards.md · BRDs · new

Delivered, and the sources it was built from changed — what shipped may no longer be what is asked for
- my-reward — My reward · MILESTONE-1 Entry
    docs/prd/PRD-02-Participant-App.md · 7.7 My Reward

In progress — its plan may be building what is no longer asked for
- home — Participant home · MILESTONE-1 Entry · held by Ana
    docs/prd/PRD-02-Participant-App.md · 7.4 Home

Changed, and no row cites it — new work, or a document the cited ones must absorb first
- docs/brd/BRD-02-Participant-App.md · BRDs · changed · 4.1 Screen map; 6. Rewards; and 2 more
- docs/brd/CR-02-Family-Rewards.md · BRDs · new
```

A citation is matched however the row writes it — a path, a file name or a document id such as `PRD-02`, followed by `§7.4`, `#anchor` or a quoted heading — and a row whose cited section changed is told apart from one that only cites the same document. Ask your agent to *"update the delivery plan"*: `to-backlog` starts from this list. A delivered row stays done and gets a follow-up row, an unstarted one is reworked or retired, and a plan in flight is revised by its holder, because `validate` warns on their branch once a source it cites has moved on the default branch.

## Keeping the repository small

Every feature leaves a plan behind, and a plan is only worth reading while its feature is being built. A year in, `.docs/changes/` holds sixty of them: spent tickets, sequencing nobody needs, and requirements for features that were later rebuilt, which still read as true to an agent searching for how something works.

```console
$ npx collab-swarm history

Delivery history · .docs/changes/HISTORY.md · nothing compacted yet · 41 directories under the plans

Ready to compact · 34 directories, 9,812 lines
- app-shell — Tab shell · plan · MILESTONE-0 Foundation · last commit 2026-06-02 · 9 files, 388 lines · commit 3f9c2a1b7d4e
  ...
Complete, but still owed deferred work — lift it into the backlog first, or keep the plan
- pin-sign-in — Sign in with a PIN · plan · MILESTONE-1 Entry · ...
    deferred: Connect the live customer API (connect-live-api)

Backlog
- MILESTONE-0 Foundation is fully delivered: 6 rows (app-shell, design-kit, ...)
- GATE-4 Firebase projects per flavor (Developer 1) is closed, and nothing unfinished names it
```

Ask your agent to *"compact the project history"*. The `compact-history` skill judges what the command cannot: which plans a later one superseded, which specification decisions still constrain the code (they become rows in your decision table), which product facts no source holds yet, and which deferred tickets must become backlog rows rather than vanish. It proposes all of it in one message, and acts only on what you agree to.

The result is one file beside the plans, a row per compacted directory with the commit that still holds it:

```markdown
| Slug | Title | Status | Completed | Commit | Notes |
| --- | --- | --- | --- | --- | --- |
| `app-shell` | Tab shell | delivered | 2026-06-02 | 3f9c2a1b7d4e | |
| `guest-home` | Browse before signing in | superseded | 2026-07-12 | 81d0e6c2a9f3 | Replaced by `guest-home-v2`. |
```

Nothing is lost: `git show 3f9c2a1b7d4e:.docs/changes/app-shell/specification.md` reads any of it back. And nothing on the board moves: a delivered row in the history is done, exactly as a complete plan was, so everything waiting on it stays unblocked after its directory is gone.

## Upgrading

`sync` vendors the payload, so the repository stays self-contained and works in sandboxes with no `node_modules`. A manifest at `.collab-swarm/manifest.json` records what was written, which lets `sync` tell three cases apart:

- a file **you edited** — reported as drift and left alone (`--force` restores it);
- a file an **older version wrote** that is no longer emitted — removed, along with any directory it emptied;
- everything else — rewritten.

Add `npx collab-swarm sync --check` and `npx collab-swarm validate` to CI to catch a stale or invalid checkout.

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
