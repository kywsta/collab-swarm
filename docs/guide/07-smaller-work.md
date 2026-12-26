# Smaller work

Not every change is a feature. In this page you take the shorter paths: a small change with a contract, a defect whose cause is not known yet, a refactoring, a security review, and a question about how the project works.

## Which path

```mermaid
flowchart TD
    START["Something to change or to know"] --> KNOW{"Do you only want to know something?"}
    KNOW -- "yes" --> QUESTION["Ask a question"]
    KNOW -- "no" --> WRONG{"Is something wrong?"}
    WRONG -- "yes, and the cause is not known" --> DEFECT["Find the cause of a defect"]
    WRONG -- "no, or the cause is known" --> BEHAVIOUR{"Does what the product does change?"}
    BEHAVIOUR -- "no, only how the code is built" --> REFACTOR["Refactor"]
    BEHAVIOUR -- "yes" --> SIZE{"Does it fit one ticket, with nothing new to decide?"}
    SIZE -- "yes" --> SMALL["Make a small change"]
    SIZE -- "no" --> FEATURE["Deliver a feature"]
```

| Path | Ends with | On the board? |
| --- | --- | --- |
| A question | An answer, every claim cited | No |
| A defect | A diagnosis and a test that fails, handed to a repair | No |
| A refactoring | The same behaviour, in better structure, on its own branch | No |
| A small change | A reviewed diff, test-first | No |
| A feature | A complete plan and a merged pull request | Yes |

## Ask a question

```text
How does sign-in work?
```

```text
How long does the reset token last, and what overrides it?
```

`quick-question` answers from the project's own records first (the vocabulary, the decision table, the delivery history, the API contract) and then the code, and cites every claim to a line it read. The answer comes first, then a table for a value, numbered steps and a diagram for a flow, or a list of callers for "what calls this?". Where a record says one thing and the code does another, it says so. It changes nothing.

It needs no index. In a large codebase, an optional local [Graphify](https://github.com/Graphify-Labs/graphify) code graph cuts exploration tokens across all six coding tool targets (Claude Code, Google Antigravity, OpenAI Codex, Cursor, OpenCode, and `AGENTS.md` tools).

### Optional local code graph (Graphify)

Whenever `graphify-out/graph.json` exists and `graphify` is on `PATH`, every exploration skill — `quick-question`, `to-spec`, `small-change`, `investigate-defect`, `map-codebase`, `refactor`, `review-implementation`, `security-review`, `to-rules`, and the lead agent before launching read-only `source-reader` sub-agents in `handing-over` — uses it first as a map, then reads every file it cites or edits directly. A value such as a token lifetime is still verified in the code, because a graph records how code connects, not what it is set to.

To add one in a code repository:

```bash
uv tool install graphifyy
graphify extract . --code-only   # tree-sitter only: no model, nothing leaves the machine
echo "graphify-out/" >> .gitignore
```

To enable automatic local graph updates and readiness checks in `npx collab-swarm doctor` and `npx collab-swarm upkeep` (without breaking Node-only continuous integration pipelines), opt in inside `collab-swarm.yml`, run `npx collab-swarm sync`, and install the hooks once per checkout:

```yaml
codeGraph: graphify
```

```bash
npx collab-swarm sync
npx collab-swarm hooks install --worktree
```

- **Automatic updates everywhere (single repositories and hubs, 0 AI tokens):**
  - `npx collab-swarm pull` (called by `whats-next` and new Git worktrees) builds missing maps (`graphify extract . --code-only`) and updates existing maps (`graphify update .`) in the root repository or every checked-out code repository in a hub. When hub hooks are already installed, it also installs missing `post-commit` and `post-checkout` refresh hooks into newly initialized hub worktree submodules (which have their own hooks directory in Git). Pass `--no-graph` to skip for one run.
  - `npx collab-swarm hooks install` installs non-blocking `post-commit` and `post-checkout` refresh hooks in a single repository or in every checked-out hub code repository (chaining cleanly with `--worktree`).
  - If an agent ever hits a moved or deleted file from a stale map mid-session, it runs `graphify update .` once automatically and retries.
- **Fast symbol tracing and clean text search:** the generated `AGENTS.md` / `CLAUDE.md` `## Code graph` section inlines `graphify explain`, `graphify path`, and focused `graphify query` commands (with `--graph` in hubs) so agents do not spend an extra turn looking up syntax, prefers symbol-targeted `explain` / `path` over broad prose queries on large graphs, and tells agents to use `rg` or `grep --exclude-dir=graphify-out` so large graph JSON files never flood search output.
- **Keep `graphify-out/` out of Git**, so each checkout builds the graph for its own branch and `collab-swarm pull` and `refactor` see a clean tree. Automatic updates skip any repository where `graphify-out/` is not in `.gitignore`.
- **Do not install Graphify's own agent or Git hooks** (`graphify claude install`, `graphify hook install`). They steer every skill's searches toward the graph — including `implement` and `code-review`, which must read the code and diffs directly — and conflict with `collab-swarm` hooks.
- **In a hub**, each code repository owns its own `graphify-out/graph.json`. Skills pass `--graph <repository-path>/graphify-out/graph.json` and `--budget 1500` so queries target the right repository and stay within the context budget.

## Make a small change

```text
Show a zero price as Free.
```

`small-change` is for a fix, a tweak, a copy or a configuration change that fits one ticket. It does not pretend a small change needs no contract. Before it writes code, it states one:

| Part of the contract | Example |
| --- | --- |
| What changes, and why | A price of zero shows "Free", because "0.00" reads like an error |
| One to three named acceptance criteria | **Zero price reads Free**, **Other prices unchanged** |
| What is out of scope | Discounts that bring a price to zero at checkout |
| Where it is tested | The price formatting tests |

Then it asks whether to record the contract. **Recorded** is one file, `.docs/changes/<slug>/change.md`, which a later session can resume. **Not recorded** keeps the contract in the conversation and the commit message. Either way it is built test-first and reviewed against the contract.

A change is not small when it adds behaviour no document describes, needs a new secret or permission, a destructive migration, or something another team owes. Then the agent says so and hands it to a plan. A small change that grows mid-way stops and is handed over the same way.

## Find the cause of a defect

```text
The total is 1 cent too low on some orders. Order 4812 shows it.
```

`investigate-defect` finds the cause before anything is fixed, because a fix written before the cause is known hides the problem in one place and leaves it in the others.

| Step | What it produces |
| --- | --- |
| 1. Write down the report | What was expected, with the source that says so, and what happened instead |
| 2. Reproduce it | Numbered steps that show the problem in this session |
| 3. Narrow it down | One place in the code, and the guesses that were ruled out |
| 4. Name the cause | The earliest place the code breaks its contract, and every other place with the same mistake |
| 5. Prove it | One test that fails for that reason |
| 6. Hand over | The diagnosis, and where the repair goes |

- **Nothing is fixed that was not seen.** A problem that cannot be reproduced is reported with what was tried.
- **The investigation changes no product code.** The failing test goes into the same commit as the repair.
- **A defect may be a decision.** When a document describes the behaviour the reporter calls wrong, the question goes to the decision table, not to a repair.

The repair goes to `small-change` when it fits one ticket, and to a plan when it does not. Data the defect already wrote wrongly, and a problem that lets someone see what they must not, go to you first.

## Refactor delivered code

```text
What should we refactor?
```

```text
Clean up the pricing code.
```

`refactor` improves code that is already delivered and leaves its behaviour exactly as it was.

| Rule | What it means for you |
| --- | --- |
| **No evidence, no candidate** | A place is proposed because the history shows a cost: repeated commits, copies, a review finding that returns. Code the agent would only have written another way is left alone |
| **You choose from a ranked list** | Nothing changes before you agree, and your yes covers only the candidates it names |
| **Tests are the proof** | Tests are shown to catch a break first. A test is never edited in the commit that changes the code it protects |
| **A refactoring corrects nothing** | Behaviour that looks wrong is kept and reported, and goes to `investigate-defect` |

The work is on its own branch, one move for each commit, and nothing is pushed or merged without you.

## Review an implemented feature or area

```text
Review the courses and lesson management implementation against the requirements, docs, and mockups.
```

```text
Check the checkout flow for anything broken or falling into slop, and propose fixes.
```

`review-implementation` audits already-built features or application areas end-to-end when you want to verify that finished work actually works and matches the project's requirements, documentation, and UI mockups. It delegates large code slices to read-only `implementation-auditor` sub-agents, checks live local APIs, data, and asset URLs, and runs visual assessment automatically whenever the scope touches user-visible UI.

It hunts common "completed slop" failure modes — hollow screens missing required fields or actions, mockup drift, dead HTTP 404 assets or stub seeds, cross-layer schema mismatches that render blank screens, broken workflows, ignored decisions, and theatrical tests — groups findings by root cause, and proposes ordered fix packages routed to `deliver-change`, `small-change`, `investigate-defect`, `align-mockups`, `to-decision-table`, or `security-review`. It edits nothing until you approve a next step.

## Check that it is safe

```text
Is the refund flow safe?
```

```text
Review the security of the store console.
```

`security-review` checks the code against what your documents say each role must never be able to do, who may see which data, and where the money goes. Each finding is a path someone can take, shown on a local copy or traced line by line. It repairs nothing, never prints a secret, and never tries anything against a system that is not a local copy.

It also runs by itself at feature review, when the diff touches sign-in, permissions, money, personal data, input from outside, secrets, configuration or dependencies.

The sharper your documents say "a customer must never be able to …", the sharper the review. A role with no such lines can only be checked against common mistakes.

Next: [Ship and learn](./08-ship-and-learn.md).
